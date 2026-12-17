// Gọi API quản trị (/api/admin/...). Mỗi request gửi kèm mã quản trị trong header
// "Authorization: Bearer <mã>". Mã lưu trong sessionStorage: đóng tab là mất,
// không nằm lại trên máy dùng chung lâu dài.
import { request, type OrderStatus } from '../api.ts';

const KEY = 'glowie_admin_token';
export const getToken = () => sessionStorage.getItem(KEY) ?? '';
export const setToken = (t: string) => sessionStorage.setItem(KEY, t);
export const clearToken = () => sessionStorage.removeItem(KEY);

export type Page<T> = { items: T[]; page: number; limit: number; total: number; totalPages: number };

export type AdminOrderRow = {
  id: number; customerName: string; phone: string; total: number;
  status: OrderStatus; createdAt: string; itemCount: number;
};

export type AdminOrder = {
  id: number; customerName: string; phone: string; address: string; total: number;
  status: OrderStatus; createdAt: string;
  items: { productId: number; name: string; emoji: string | null; imageUrl: string | null; quantity: number; unitPrice: number }[];
};

export type AdminProduct = {
  id: number; name: string; emoji: string | null; imageUrl: string | null; brandName: string;
  price: number; oldPrice: number | null; stock: number; sold: number; isFlashSale: boolean;
  categoryName: string;
};

export type StockFilter = 'out' | 'low' | 'in';
export type ProductFilter = { q?: string; category?: string; brand?: number; stock?: StockFilter; flash?: 'true' | 'false'; page?: number };
export type OrderFilter = { status?: OrderStatus; phone?: string; from?: string; to?: string; page?: number };

export type NewProduct = {
  categoryId: number; brandId: number; name: string; emoji?: string; imageUrl?: string;
  price: number; oldPrice: number | null; stock: number; isFlashSale: boolean;
};

export type Summary = {
  ordersByStatus: Record<OrderStatus, number>;
  totalOrders: number;
  revenueCompleted: number;
  lowStockThreshold: number;
  lowStockProducts: AdminProduct[];
};

export type ProductPatch = {
  price?: number; oldPrice?: number | null; stock?: number; expectedStock?: number; isFlashSale?: boolean;
};

// Ô nhập số: chuỗi rỗng = null, còn lại phải là số nguyên không âm.
export const parseInt0 = (s: string): number | null | 'invalid' => {
  const t = s.trim().replace(/[.,\s]/g, '');
  if (t === '') return null;
  return /^\d+$/.test(t) ? Number(t) : 'invalid';
};

// Trạng thái kế tiếp hợp lệ, khớp với NEXT_STATUS ở backend (backend vẫn kiểm tra lại).
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const call = <T,>(path: string, init?: RequestInit, token = getToken()) =>
  request<T>(`/admin${path}`, { ...init, headers: { Authorization: `Bearer ${token}` } });

const qs = (p: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== '') s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const adminApi = {
  check: (token: string) => call<{ ok: true }>('/me', undefined, token),
  summary: () => call<Summary>('/summary'),
  orders: (f: OrderFilter) => call<Page<AdminOrderRow>>(`/orders${qs(f)}`),
  order: (id: number) => call<AdminOrder>(`/orders/${id}`),
  setStatus: (id: number, status: OrderStatus) =>
    call<AdminOrder>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  products: (f: ProductFilter) => call<Page<AdminProduct>>(`/products${qs(f)}`),
  createProduct: (p: NewProduct) =>
    call<AdminProduct>('/products', { method: 'POST', body: JSON.stringify(p) }),
  updateProduct: (id: number, patch: ProductPatch) =>
    call<AdminProduct>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
};
