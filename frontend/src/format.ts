// Hàm định dạng hiển thị, giữ nguyên cách hiển thị của giao diện gốc.
import type { OrderStatus, Product } from './api.ts';

export const money = (n: number) => n.toLocaleString('vi-VN') + 'đ';

// % giảm giá so với giá gốc. Không có giá gốc thì không hiện nhãn giảm.
export const discountPct = (p: Pick<Product, 'price' | 'oldPrice'>) =>
  p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;

export const stars = (r: number) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

export const soldText = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n));

// Màu nền ô ảnh sản phẩm, xoay vòng như giao diện gốc.
const BG = ['#fde8ef', '#eef4ff', '#f0fbf4', '#fff6e5', '#f4eefe', '#e9f8fb'];
export const thumbBg = (id: number) => BG[(id - 1) % BG.length];

// Nhãn trên thẻ sản phẩm (chỉ để trình bày, giống giao diện gốc):
// "Giao 2h" theo quy tắc cũ, "Mới" nếu sản phẩm thêm trong 7 ngày gần đây.
const WEEK_MS = 7 * 24 * 3600 * 1000;
export const isFastShip = (p: Product) => (p.id - 1) % 3 === 0;
export const isNew = (p: Product) => Date.now() - new Date(p.createdAt).getTime() < WEEK_MS;

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã huỷ',
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
