// Gọi backend. Luôn dùng đường dẫn tương đối /api:
// - khi dev: Vite proxy chuyển sang backend (xem vite.config.ts)
// - khi chạy thật: Ingress/nginx định tuyến /api tới service backend
// Nhờ vậy cùng một bản build chạy được ở mọi môi trường (dev, prod).

export type Brand = {
  id: number; name: string; note: string | null; emoji: string | null; bg: string | null;
  coverImage: string | null; // ảnh sản phẩm bán chạy nhất của hãng
};
export type CategoryNode = { id: number; name: string; slug: string; children: CategoryNode[] };

export type Product = {
  id: number;
  name: string;
  emoji: string | null;
  imageUrl: string | null;
  price: number;
  oldPrice: number | null;
  stock: number;
  rating: number;
  sold: number;
  isFlashSale: boolean;
  createdAt: string;
  brand: { id: number; name: string };
  category: { id: number; name: string; slug: string };
};

export type ProductPage = { items: Product[]; page: number; limit: number; total: number; totalPages: number };

export type ProductQuery = {
  category?: string;
  brand?: number;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'best_selling';
  page?: number;
  limit?: number;
};

export type OrderInput = {
  customerName: string;
  phone: string;
  address: string;
  items: { productId: number; quantity: number }[];
};

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled';

export type Order = {
  id: number;
  customerName?: string;
  phone?: string;
  address?: string;
  total: number;
  status: OrderStatus;
  createdAt: string;
  items: { productId: number; name: string; emoji?: string; imageUrl?: string | null; quantity: number; unitPrice: number }[];
};

export type Shortage = { productId: number; name: string; requested: number; available: number };

// Lỗi từ API, giữ lại mã HTTP và chi tiết để giao diện hiển thị đúng
// (ví dụ 409 hết hàng kèm danh sách sản phẩm thiếu).
export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ. Vui lòng thử lại.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, body?.error ?? `Lỗi máy chủ (${res.status})`, body?.details);
  }
  return body as T;
}

const toQuery = (params: Record<string, unknown>) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
};

export const api = {
  categories: () => request<CategoryNode[]>('/categories'),
  brands: () => request<Brand[]>('/brands'),
  products: (q: ProductQuery = {}) => request<ProductPage>(`/products${toQuery(q)}`),
  flashSale: () => request<Product[]>('/products/flash-sale'),
  product: (id: number) => request<Product>(`/products/${id}`),
  createOrder: (input: OrderInput) => request<Order>('/orders', { method: 'POST', body: JSON.stringify(input) }),
  order: (id: number, phone: string) => request<Order>(`/orders/${id}${toQuery({ phone })}`),

  // Tài khoản. Phiên nằm trong cookie httpOnly do backend đặt: trình duyệt tự gửi kèm
  // (cùng tên miền), JavaScript không đọc được và không cần tự lưu token.
  me: () => request<{ user: User | null }>('/auth/me'),
  register: (input: { fullName: string; phone: string; password: string }) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  login: (input: { phone: string; password: string }) =>
    request<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
  logout: () => fetch('/api/auth/logout', { method: 'POST' }).then(() => undefined),
  myOrders: (page = 1) => request<MyOrdersPage>(`/me/orders${toQuery({ page })}`),
};

export type User = { id: number; phone: string; fullName: string };
export type MyOrdersPage = { items: Order[]; page: number; limit: number; total: number; totalPages: number };
