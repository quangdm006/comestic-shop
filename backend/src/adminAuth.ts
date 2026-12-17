// Bảo vệ API quản trị bằng một mã bí mật (ADMIN_TOKEN) gửi trong header:
//   Authorization: Bearer <ADMIN_TOKEN>
//
// - ADMIN_TOKEN trống  -> API quản trị tắt, mọi request /api/admin trả 404.
// - Thiếu / sai mã     -> 401.
// Không lưu phiên đăng nhập ở server (backend vẫn stateless): mỗi request tự
// mang mã, nên chạy bao nhiêu replica cũng được, pod nào nhận request cũng kiểm tra được.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './errors.ts';

// Băm SHA-256 để hai chuỗi luôn cùng độ dài, rồi so sánh bằng timingSafeEqual:
// thời gian so sánh không phụ thuộc vào việc đúng bao nhiêu ký tự đầu,
// nên kẻ tấn công không đo thời gian phản hồi để đoán dần từng ký tự được.
const digest = (s: string) => createHash('sha256').update(s).digest();

export function requireAdmin(adminToken: string) {
  const expected = adminToken ? digest(adminToken) : null;

  return (req: Request, _res: Response, next: NextFunction) => {
    if (!expected) {
      next(new HttpError(404, 'API quản trị đang tắt (chưa đặt ADMIN_TOKEN)'));
      return;
    }
    const header = req.get('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || !timingSafeEqual(digest(token), expected)) {
      next(new HttpError(401, 'Sai hoặc thiếu mã quản trị'));
      return;
    }
    next();
  };
}
