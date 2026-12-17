// API tài khoản khách hàng: đăng ký, đăng nhập, đăng xuất, thông tin của tôi, đơn hàng của tôi.
// Log chỉ ghi mã tài khoản (userId), không ghi SĐT, tên, mật khẩu.
import { Router } from 'express';
import { z } from 'zod';
import {
  burnPasswordCheck, clearSessionCookie, createSession, currentUser, deleteSession, hashPassword,
  sessionToken, setSessionCookie, verifyPassword,
} from '../auth.ts';
import type { Pool } from '../db.ts';
import { HttpError } from '../errors.ts';
import { log } from '../logger.ts';

const phone = z.string().trim().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0');

const registerBody = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100),
  phone,
  // Giới hạn trên để không ai gửi mật khẩu dài hàng MB làm tốn CPU khi băm.
  password: z.string().min(8, 'Mật khẩu ít nhất 8 ký tự').max(200),
});

const loginBody = z.object({
  phone,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu').max(200),
});

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export function authRouter(pool: Pool) {
  const router = Router();

  router.post('/api/auth/register', async (req, res) => {
    const body = registerBody.parse(req.body);
    const passwordHash = await hashPassword(body.password);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [user] } = await client.query(
        `INSERT INTO users (phone, full_name, password_hash) VALUES ($1, $2, $3)
         RETURNING id, phone, full_name AS "fullName"`,
        [body.phone, body.fullName, passwordHash],
      );
      const token = await createSession(client, user.id);
      await client.query('COMMIT');

      setSessionCookie(res, token);
      log.info('auth: đăng ký', { userId: user.id });
      res.status(201).json({ user });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      // 23505 = vi phạm UNIQUE: SĐT đã có tài khoản. Dựa vào DB (không SELECT trước) nên
      // 2 người cùng đăng ký 1 SĐT cùng lúc cũng chỉ 1 người thành công.
      if ((err as { code?: string }).code === '23505') {
        throw new HttpError(409, 'Số điện thoại này đã có tài khoản. Vui lòng đăng nhập.');
      }
      throw err;
    } finally {
      client.release();
    }
  });

  router.post('/api/auth/login', async (req, res) => {
    const body = loginBody.parse(req.body);
    const { rows: [user] } = await pool.query<{ id: number; phone: string; fullName: string; passwordHash: string }>(
      `SELECT id, phone, full_name AS "fullName", password_hash AS "passwordHash" FROM users WHERE phone = $1`,
      [body.phone],
    );

    const ok = user ? await verifyPassword(body.password, user.passwordHash) : await burnPasswordCheck(body.password);
    // Cùng một thông báo cho "chưa có tài khoản" và "sai mật khẩu": không lộ SĐT nào đã đăng ký.
    if (!user || !ok) {
      log.info('auth: đăng nhập sai');
      throw new HttpError(401, 'Sai số điện thoại hoặc mật khẩu');
    }

    // Dọn phiên hết hạn (dùng index idx_sessions_expires_at), giữ bảng sessions nhỏ.
    await pool.query('DELETE FROM sessions WHERE expires_at < now()');
    const token = await createSession(pool, user.id);
    setSessionCookie(res, token);
    log.info('auth: đăng nhập', { userId: user.id });
    res.json({ user: { id: user.id, phone: user.phone, fullName: user.fullName } });
  });

  router.post('/api/auth/logout', async (req, res) => {
    const token = sessionToken(req);
    if (token) await deleteSession(pool, token); // xoá trong DB: hết hiệu lực ngay trên mọi pod
    clearSessionCookie(res);
    res.status(204).end();
  });

  // Trang web gọi lúc mở để biết đã đăng nhập chưa. Chưa đăng nhập trả 200 với user = null
  // (không phải 401), để metrics/log không đầy lỗi giả.
  router.get('/api/auth/me', async (req, res) => {
    const user = await currentUser(pool, req);
    if (!user && sessionToken(req)) clearSessionCookie(res); // cookie cũ đã hết hạn: xoá luôn
    res.json({ user });
  });

  // Đơn hàng của tài khoản đang đăng nhập (kể cả đơn giao tới SĐT khác).
  router.get('/api/me/orders', async (req, res) => {
    const user = await currentUser(pool, req);
    if (!user) throw new HttpError(401, 'Vui lòng đăng nhập');
    const { page, limit } = pageQuery.parse(req.query);

    const { rows } = await pool.query(
      `SELECT o.id, o.customer_name AS "customerName", o.phone, o.address, o.total, o.status,
              o.created_at AS "createdAt",
              (SELECT json_agg(json_build_object(
                        'productId', oi.product_id, 'name', p.name, 'emoji', p.emoji, 'imageUrl', p.image_url,
                        'quantity', oi.quantity, 'unitPrice', oi.unit_price) ORDER BY oi.id)
               FROM order_items oi JOIN products p ON p.id = oi.product_id
               WHERE oi.order_id = o.id) AS items,
              count(*) OVER () AS "totalCount"
       FROM orders o
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT $2 OFFSET $3`,
      [user.id, limit, (page - 1) * limit],
    );
    const total = rows[0]?.totalCount ?? 0;
    res.json({
      items: rows.map(({ totalCount, ...o }) => o),
      page, limit, total, totalPages: Math.ceil(total / limit),
    });
  });

  return router;
}
