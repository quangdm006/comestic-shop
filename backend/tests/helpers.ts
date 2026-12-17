// Chuẩn bị database riêng cho test (mặc định glowie_test) để không đụng dữ liệu dev.
// Mỗi lần chạy: tạo DB nếu chưa có -> chạy migration -> seed.
import { execSync } from 'node:child_process';
import pg from 'pg';
import { createApp, type AppOptions } from '../src/app.ts';
import { createPool } from '../src/db.ts';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:devpass@localhost:5432/glowie_test';

export async function setupTestDb(options: AppOptions = {}) {
  const url = new URL(TEST_DATABASE_URL);
  const dbName = url.pathname.slice(1);
  const admin = new pg.Client({ connectionString: Object.assign(new URL(url), { pathname: '/postgres' }).toString() });
  await admin.connect();
  const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (!rowCount) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
  await admin.end();

  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL };
  execSync('npm run migrate --silent', { env, stdio: 'ignore' });
  execSync('npm run seed --silent', { env, stdio: 'ignore' });

  const pool = createPool(TEST_DATABASE_URL);
  await resetOrders(pool);
  return { pool, app: createApp(pool, undefined, options) };
}

// Xoá hết đơn hàng giữa các test.
export async function resetOrders(pool: pg.Pool) {
  await pool.query('TRUNCATE order_items, orders RESTART IDENTITY');
}

// Xoá hết tài khoản, phiên (và đơn hàng) giữa các test.
export async function resetUsers(pool: pg.Pool) {
  await pool.query('TRUNCATE order_items, orders, sessions, users RESTART IDENTITY');
}

export const validOrder = (items: { productId: number; quantity: number }[]) => ({
  customerName: 'Nguyễn Thị Lan',
  phone: '0901234567',
  address: '12 Hàng Bài, Hoàn Kiếm, Hà Nội',
  items,
});
