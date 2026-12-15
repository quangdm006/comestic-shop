// Pool kết nối tới PostgreSQL.
// "Pool" = một nhóm kết nối mở sẵn, dùng xong trả lại để request sau dùng tiếp,
// thay vì mỗi request mở/đóng kết nối mới (chậm và tốn tài nguyên Postgres).
import pg from 'pg';
import { config } from './config.ts';
import { log } from './logger.ts';

// Postgres trả BIGINT (ví dụ orders.total) và NUMERIC (products.rating) dạng chuỗi
// để tránh mất độ chính xác. Giá trị của shop nhỏ nên đổi sang number cho tiện.
pg.types.setTypeParser(pg.types.builtins.INT8, v => Number(v));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, v => Number(v));

export function createPool(connectionString = config.DATABASE_URL) {
  const pool = new pg.Pool({
    connectionString,
    max: config.DB_POOL_MAX,
    connectionTimeoutMillis: config.DB_CONNECT_TIMEOUT_MS,
    idleTimeoutMillis: config.DB_IDLE_TIMEOUT_MS,
    statement_timeout: config.DB_STATEMENT_TIMEOUT_MS,
    application_name: 'glowie-backend', // hiện trong pg_stat_activity, dễ biết kết nối của ai
  });
  // Kết nối rảnh bị Postgres cắt (DB restart, failover): ghi log, pool tự mở kết nối mới.
  pool.on('error', err => log.error('lỗi kết nối DB rảnh', { error: err.message }));
  return pool;
}

export type Pool = pg.Pool;
