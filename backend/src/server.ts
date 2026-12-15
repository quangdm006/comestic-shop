// Điểm khởi động: mở cổng, và tắt an toàn khi nhận SIGTERM.
import { config } from './config.ts';
import { createApp, type AppState } from './app.ts';
import { createPool } from './db.ts';
import { log } from './logger.ts';

const pool = createPool();
const state: AppState = { shuttingDown: false };
const app = createApp(pool, state);

const server = app.listen(config.PORT, () => {
  log.info('server đã chạy', { port: config.PORT, env: config.NODE_ENV, dbPoolMax: config.DB_POOL_MAX });
});

// Tắt an toàn (graceful shutdown). Khi K8s xoá pod (deploy bản mới, scale xuống,
// drain node), nó gửi SIGTERM, chờ terminationGracePeriodSeconds rồi mới SIGKILL.
// Trong khoảng đó ta:
//   1. Đánh dấu đang tắt -> /readyz trả 503 -> K8s ngừng gửi request mới.
//   2. Ngừng nhận kết nối mới, chờ các request đang chạy xử lý xong.
//   3. Đóng pool DB (trả kết nối cho Postgres), rồi thoát.
// Không làm vậy -> khách đang đặt hàng dở bị cắt ngang mỗi lần deploy.
function shutdown(signal: string) {
  if (state.shuttingDown) return;
  state.shuttingDown = true;
  log.info('nhận tín hiệu tắt', { signal });

  // Quá thời gian thì thoát cưỡng bức, tránh treo mãi.
  setTimeout(() => {
    log.error('tắt quá thời gian, thoát cưỡng bức', { timeoutMs: config.SHUTDOWN_TIMEOUT_MS });
    process.exit(1);
  }, config.SHUTDOWN_TIMEOUT_MS).unref();

  server.close(async err => {
    if (err) log.error('lỗi khi đóng server', { error: err.message });
    await pool.end().catch(e => log.error('lỗi khi đóng pool DB', { error: String(e) }));
    log.info('đã tắt an toàn');
    process.exit(err ? 1 : 0);
  });
  // Đóng các kết nối keep-alive đang rảnh để server.close() không phải chờ chúng.
  server.closeIdleConnections();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
