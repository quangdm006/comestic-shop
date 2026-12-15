// Trạng thái dùng chung cho cả ứng dụng: giỏ hàng, thông báo (toast),
// cửa sổ xem nhanh, ngăn kéo giỏ hàng / menu mobile.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Product } from './api.ts';

// Giỏ hàng lưu ở trình duyệt (localStorage), giống giao diện gốc.
// Lưu kèm tên, giá, emoji để hiển thị ngay không cần gọi API.
// Giá ở đây chỉ để xem trước: khi đặt hàng, backend tính lại giá từ DB.
export type CartItem = { id: number; name: string; emoji: string | null; imageUrl?: string | null; price: number; brand: string; qty: number };

const CART_KEY = 'glowie_cart_v2';

function loadCart(): CartItem[] {
  try {
    const data = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]');
    return Array.isArray(data) ? data.filter(i => Number.isInteger(i?.id) && i.qty > 0) : [];
  } catch {
    return [];
  }
}

type Store = {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  addToCart: (p: Product, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  removeFromCart: (id: number) => void;
  clearCart: () => void;
  toast: (msg: string) => void;
  toastMsg: string | null;
  bump: number; // tăng mỗi lần thêm vào giỏ, để chạy hiệu ứng nảy trên số đếm
  drawer: 'cart' | 'menu' | null;
  openDrawer: (d: 'cart' | 'menu') => void;
  quickViewId: number | null;
  openQuickView: (id: number) => void;
  closeAll: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  const [drawer, setDrawer] = useState<'cart' | 'menu' | null>(null);
  const [quickViewId, setQuickViewId] = useState<number | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }, [cart]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const addToCart = useCallback((p: Product, qty = 1) => {
    setCart(prev => {
      const found = prev.find(i => i.id === p.id);
      if (found) return prev.map(i => (i.id === p.id ? { ...i, qty: i.qty + qty, price: p.price } : i));
      return [...prev, { id: p.id, name: p.name, emoji: p.emoji, imageUrl: p.imageUrl, price: p.price, brand: p.brand.name, qty }];
    });
    setBump(b => b + 1);
    toast('✓ Đã thêm vào giỏ hàng');
  }, [toast]);

  const setQty = useCallback((id: number, qty: number) => {
    setCart(prev => (qty <= 0 ? prev.filter(i => i.id !== id) : prev.map(i => (i.id === id ? { ...i, qty } : i))));
  }, []);

  const value = useMemo<Store>(() => ({
    cart,
    cartCount: cart.reduce((s, i) => s + i.qty, 0),
    cartTotal: cart.reduce((s, i) => s + i.price * i.qty, 0),
    addToCart,
    setQty,
    removeFromCart: id => setQty(id, 0),
    clearCart: () => setCart([]),
    toast,
    toastMsg,
    bump,
    drawer,
    openDrawer: d => setDrawer(d),
    quickViewId,
    openQuickView: id => { setDrawer(null); setQuickViewId(id); },
    closeAll: () => { setDrawer(null); setQuickViewId(null); },
  }), [cart, addToCart, setQty, toast, toastMsg, bump, drawer, quickViewId]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore phải dùng bên trong <StoreProvider>');
  return ctx;
}
