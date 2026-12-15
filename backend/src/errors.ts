// Xử lý lỗi tập trung: mọi lỗi trong route đều đi qua đây và trả JSON thống nhất.
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { log } from './logger.ts';
import { routeOf } from './metrics.ts';

// Lỗi "có chủ đích", ví dụ 404 không tìm thấy, 409 hết hàng.
export class HttpError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Không tìm thấy đường dẫn' });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Dữ liệu không hợp lệ',
      details: err.issues.map(i => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
    return;
  }
  // Body JSON sai cú pháp.
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'JSON không hợp lệ' });
    return;
  }
  // Lỗi không lường trước: ghi log để điều tra, nhưng không trả chi tiết cho client
  // (tránh lộ tên bảng, câu SQL...).
  log.error('lỗi không xử lý được', {
    method: req.method,
    route: routeOf(req),
    error: err instanceof Error ? err.message : String(err),
    code: (err as { code?: string }).code, // mã lỗi Postgres, ví dụ 57014 = quá statement_timeout
  });
  res.status(500).json({ error: 'Lỗi máy chủ' });
}
