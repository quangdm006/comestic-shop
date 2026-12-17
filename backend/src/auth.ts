// Tài khoản khách hàng: băm mật khẩu, phiên đăng nhập, cookie.
//
// Luồng:
//   Đăng nhập đúng -> tạo chuỗi ngẫu nhiên (token) -> lưu SHA-256(token) vào bảng sessions
//   -> gửi token cho trình duyệt trong cookie httpOnly "glowie_session".
//   Request sau: đọc cookie -> băm -> tìm trong sessions (còn hạn) -> biết là ai.
// Phiên nằm trong DB, không nằm trong bộ nhớ pod: backend vẫn stateless, pod nào cũng kiểm tra được.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { Request, Response } from 'express';
import type pg from 'pg';
import { config } from './config.ts';
import type { Pool } from './db.ts';

const scrypt = (pw: string, salt: Buffer, keylen: number, opts: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(pw, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))));

// Tham số scrypt: N càng lớn càng chậm (khó dò mật khẩu hơn) nhưng tốn CPU/RAM hơn.
// N=16384, r=8 dùng khoảng 16 MB RAM và vài chục ms CPU mỗi lần đăng nhập: đủ chậm với
// kẻ dò mật khẩu, đủ nhẹ với pod backend (limit 256Mi).
const N = 16384, R = 8, P = 1, KEYLEN = 32;

// Kết quả lưu vào DB: "scrypt$N$r$p$<muối>$<kết quả>" (base64url).
// Lưu kèm tham số để sau này tăng N vẫn kiểm tra được mật khẩu cũ.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return ['scrypt', N, R, P, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, salt, key] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64url');
  const actual = await scrypt(password, Buffer.from(salt, 'base64url'), expected.length,
    { N: Number(n), r: Number(r), p: Number(p) });
  // So sánh thời gian cố định: không đoán được đúng bao nhiêu byte qua thời gian phản hồi.
  return timingSafeEqual(actual, expected);
}

// Dùng khi SĐT không có tài khoản: vẫn chạy scrypt một lần để thời gian phản hồi giống
// trường hợp sai mật khẩu, kẻ dò không phân biệt được "SĐT chưa đăng ký" qua tốc độ.
const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'));
export const burnPasswordCheck = (password: string) => verifyPassword(password, DUMMY_HASH);

// ---------- Phiên ----------
export const COOKIE_NAME = 'glowie_session';
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export type SessionUser = { id: number; phone: string; fullName: string };

export async function createSession(db: Pool | pg.PoolClient, userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url'); // 256 bit ngẫu nhiên, không đoán được
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), userId, config.SESSION_TTL_DAYS],
  );
  return token;
}

export async function deleteSession(pool: Pool, token: string) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
}

// Đọc cookie "glowie_session" từ header (không cần thêm thư viện cookie-parser).
export function sessionToken(req: Request): string | null {
  for (const part of (req.get('cookie') ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE_NAME) {
      const v = part.slice(i + 1).trim();
      // Token hợp lệ là 43 ký tự base64url; chuỗi khác thì khỏi hỏi DB.
      return /^[A-Za-z0-9_-]{43}$/.test(v) ? v : null;
    }
  }
  return null;
}

// Ai đang đăng nhập? null = khách vãng lai hoặc phiên hết hạn/không tồn tại.
// Chỉ gọi ở những API cần biết người dùng, các API xem sản phẩm không tốn thêm truy vấn.
export async function currentUser(pool: Pool, req: Request): Promise<SessionUser | null> {
  const token = sessionToken(req);
  if (!token) return null;
  const { rows: [user] } = await pool.query<SessionUser>(
    `SELECT u.id, u.phone, u.full_name AS "fullName"
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return user ?? null;
}

// HttpOnly: JavaScript trên trang không đọc được cookie (mã độc chèn vào trang cũng không lấy được).
// SameSite=Lax: trang web khác không gửi kèm cookie khi POST sang shop (chống CSRF).
// Secure: chỉ gửi qua HTTPS, bật bằng COOKIE_SECURE=true khi đã có TLS.
const cookieAttrs = (maxAgeSec: number) =>
  [`Path=/`, `HttpOnly`, `SameSite=Lax`, `Max-Age=${maxAgeSec}`, ...(config.COOKIE_SECURE ? ['Secure'] : [])].join('; ');

export function setSessionCookie(res: Response, token: string) {
  res.append('Set-Cookie', `${COOKIE_NAME}=${token}; ${cookieAttrs(config.SESSION_TTL_DAYS * 86400)}`);
}

export function clearSessionCookie(res: Response) {
  res.append('Set-Cookie', `${COOKIE_NAME}=; ${cookieAttrs(0)}`);
}
