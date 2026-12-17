// Đọc toàn bộ cấu hình từ biến môi trường, kiểm tra một lần lúc khởi động.
// Thiếu hoặc sai biến bắt buộc -> dừng ngay với thông báo rõ ràng
// (trên K8s pod sẽ CrashLoopBackOff, xem log là biết thiếu biến nào).
import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'Thiếu DATABASE_URL'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  // Số kết nối tối đa MỖI pod mở tới Postgres.
  // Tổng = DB_POOL_MAX x số replica, phải nhỏ hơn max_connections của Postgres.
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  // Chờ lấy kết nối quá lâu thì báo lỗi thay vì treo request.
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  // Kết nối rảnh quá lâu thì đóng bớt.
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  // Một câu SQL chạy quá lâu thì Postgres tự huỷ.
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  // Thời gian tối đa để tắt an toàn sau SIGTERM. Nên nhỏ hơn
  // terminationGracePeriodSeconds của pod (mặc định 30 giây).
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  // Mã bí mật để vào trang quản trị (/api/admin). Là secret, giống DATABASE_URL.
  // Để trống (mặc định) = TẮT hẳn API quản trị. Nếu đặt thì ít nhất 16 ký tự,
  // để không đoán mò được. Tạo ngẫu nhiên: openssl rand -hex 24
  ADMIN_TOKEN: z.string().trim().default('')
    .refine(v => v === '' || v.length >= 16, 'ADMIN_TOKEN phải để trống hoặc dài ít nhất 16 ký tự'),
  // Phiên đăng nhập của khách hết hạn sau bao nhiêu ngày.
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // true = cookie đăng nhập chỉ gửi qua HTTPS. Bật khi site chạy HTTPS (Ingress + TLS).
  // Đang chạy HTTP (NodePort) mà bật thì trình duyệt không gửi cookie -> không đăng nhập được.
  COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform(v => v === 'true'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
  console.error(JSON.stringify({ level: 'error', msg: 'cấu hình không hợp lệ', problems }));
  process.exit(1);
}

export const config = parsed.data;
export type Config = typeof config;
