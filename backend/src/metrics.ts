// Metrics cho Prometheus, đọc tại GET /metrics.
import type { NextFunction, Request, Response } from 'express';
import client from 'prom-client';
import type { Pool } from './db.ts';

export function createMetrics(pool: Pool) {
  const registry = new client.Registry();
  // CPU, RAM, event loop lag... của tiến trình Node.
  client.collectDefaultMetrics({ register: registry });

  const httpRequests = new client.Counter({
    name: 'http_requests_total',
    help: 'Tổng số request HTTP',
    labelNames: ['method', 'route', 'status'] as const,
    registers: [registry],
  });

  // Histogram: chia độ trễ vào các "xô" để tính p95, p99.
  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Thời gian xử lý request HTTP (giây)',
    labelNames: ['method', 'route', 'status'] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  // Trạng thái pool DB, lấy giá trị mỗi lần Prometheus đọc.
  // waiting > 0 kéo dài nghĩa là pool không đủ kết nối (cân nhắc tăng DB_POOL_MAX).
  new client.Gauge({
    name: 'db_pool_connections',
    help: 'Kết nối trong pool DB theo trạng thái',
    labelNames: ['state'] as const,
    registers: [registry],
    collect() {
      this.set({ state: 'total' }, pool.totalCount);
      this.set({ state: 'idle' }, pool.idleCount);
      this.set({ state: 'waiting' }, pool.waitingCount);
    },
  });

  // Ghi metrics cho mọi request khi response gửi xong.
  function middleware(req: Request, res: Response, next: NextFunction) {
    const end = httpDuration.startTimer();
    res.on('finish', () => {
      const labels = { method: req.method, route: routeOf(req), status: String(res.statusCode) };
      httpRequests.inc(labels);
      end(labels);
    });
    next();
  }

  return { registry, middleware };
}

// Dùng mẫu route ("/api/products/:id") chứ không dùng đường dẫn thật ("/api/products/17").
// Nếu dùng đường dẫn thật, mỗi id tạo một chuỗi metrics mới -> Prometheus phình to
// (lỗi "high cardinality" rất hay gặp).
export function routeOf(req: Request): string {
  const path = req.route?.path;
  if (typeof path !== 'string') return 'unmatched';
  return (req.baseUrl || '') + path;
}
