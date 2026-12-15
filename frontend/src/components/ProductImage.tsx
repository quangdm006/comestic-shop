// Ảnh sản phẩm, đặt bên trong khung .thumb.
// Chưa có ảnh (imageUrl null) hoặc ảnh tải lỗi (file thiếu, CDN lỗi) thì hiện emoji
// như giao diện gốc, để trang không bao giờ có ô ảnh vỡ.
import { useState } from 'react';

export function ProductImage({ src, emoji, alt }: { src?: string | null; emoji?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <>{emoji}</>;
  return (
    <img
      className="thumb__img" src={src} alt={alt}
      loading="lazy" decoding="async" onError={() => setFailed(true)}
    />
  );
}
