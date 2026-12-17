// Lắp ráp ứng dụng Express. Tách khỏi server.ts để test gọi thẳng app
// mà không cần mở cổng mạng.
import express from 'express';
import { config } from './config.ts';
import type { Pool } from './db.ts';
import { errorHandler, notFound } from './errors.ts';
import { log } from './logger.ts';
import { createMetrics, routeOf } from './metrics.ts';
import { adminRouter } from './routes/admin.ts';
import { authRouter } from './routes/auth.ts';
import { catalogRouter } from './routes/catalog.ts';
import { ordersRouter } from './routes/orders.ts';

export type AppState = { shuttingDown: boolean };
// adminToken mặc định lấy từ biến môi trường ADMIN_TOKEN; test truyền giá trị riêng.
export type AppOptions = { adminToken?: string };

export function createApp(
  pool: Pool,
  state: AppState = { shuttingDown: false },
  { adminToken = config.ADMIN_TOKEN }: AppOptions = {},
) {
  const app = express();
  const metrics = createMetrics(pool);

  app.disable('x-powered-by'); // không quảng cáo "Express" trong header
  app.use(express.json({ limit: '100kb' }));
  app.use(metrics.middleware);

  // Log mỗi request một dòng. Chỉ ghi đường dẫn (không ghi query string, body)
  // để tránh lộ SĐT trong /api/orders/:id?phone=...
  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      if (req.path === '/healthz' || req.path === '/readyz' || req.path === '/metrics') return; // bớt nhiễu
      log.info('request', {
        method: req.method,
        path: req.originalUrl.split('?')[0],
        route: routeOf(req),
        status: res.statusCode,
        durationMs: Math.round(Number(process.hrtime.bigint() - start) / 1e5) / 10,
      });
    });
    next();
  });

  // Liveness: tiến trình còn sống, còn trả lời được. KHÔNG kiểm tra DB ở đây:
  // DB chết mà liveness fail thì K8s restart mọi pod API vô ích.
  app.get('/healthz', (_req, res) => { res.json({ status: 'ok' }); });

  // Readiness: sẵn sàng nhận traffic chưa. DB lỗi hoặc đang tắt -> 503,
  // K8s tạm ngừng gửi traffic vào pod này (không restart).
  app.get('/readyz', async (_req, res) => {
    if (state.shuttingDown) { res.status(503).json({ status: 'shutting_down' }); return; }
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ready' });
    } catch (err) {
      log.warn('readyz: không kết nối được DB', { error: err instanceof Error ? err.message : String(err) });
      res.status(503).json({ status: 'db_unavailable' });
    }
  });

  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', metrics.registry.contentType);
    res.send(await metrics.registry.metrics());
  });

  app.use(catalogRouter(pool));
  app.use(ordersRouter(pool));
  app.use(authRouter(pool));
  // API quản trị: tắt khi ADMIN_TOKEN trống, xem adminAuth.ts.
  app.use(adminRouter(pool, adminToken));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
