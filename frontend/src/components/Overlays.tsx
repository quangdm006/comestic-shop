import { ShoppingBag, X } from 'lucide-react';
import { ProductImage } from './ProductImage.tsx';
// Các lớp nổi: giỏ hàng, menu mobile, xem nhanh sản phẩm, thông báo.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, type CategoryNode } from '../api.ts';
import { NAV_LINKS } from '../content.ts';
import { discountPct, isFastShip, money, soldText, stars, thumbBg } from '../format.ts';
import { useStore } from '../store.tsx';
import { useApi } from '../useApi.ts';
import { ErrorBox } from './ProductCard.tsx';

export function Overlays({ categories }: { categories: CategoryNode[] }) {
  const { drawer, quickViewId, closeAll, toastMsg } = useStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAll(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closeAll]);

  return (
    <>
      <div className={`overlay ${drawer ? 'show' : ''}`} onClick={closeAll} />
      <MobileMenu categories={categories} />
      <CartDrawer />
      {quickViewId !== null && <QuickView id={quickViewId} />}
      <div className={`toast ${toastMsg ? 'show' : ''}`}>{toastMsg}</div>
    </>
  );
}

function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const { drawer, closeAll } = useStore();
  return (
    <aside className={`mobile-menu ${drawer === 'menu' ? 'open' : ''}`}>
      <div className="drawer__head"><b>Danh mục</b><button className="icon-btn" aria-label="Đóng" onClick={closeAll}><X size={20} /></button></div>
      <ul>
        {categories.map(c => (
          <li key={c.id}><Link to={`/products?category=${c.slug}`} onClick={closeAll}>{c.name}</Link></li>
        ))}
        {NAV_LINKS.map(l => <li key={l.label}><Link to={l.to} onClick={closeAll}>{l.label}</Link></li>)}
      </ul>
    </aside>
  );
}

function CartDrawer() {
  const { drawer, closeAll, cart, cartCount, cartTotal, setQty, removeFromCart, toast } = useStore();
  const navigate = useNavigate();
  return (
    <aside className={`cart ${drawer === 'cart' ? 'open' : ''}`}>
      <div className="drawer__head">
        <b>Giỏ hàng ({cartCount})</b>
        <button className="icon-btn" aria-label="Đóng" onClick={closeAll}><X size={20} /></button>
      </div>
      <div className="cart__items">
        {cart.length ? cart.map(i => (
          <div className="cart-item" key={i.id}>
            <div className="thumb" style={{ background: thumbBg(i.id) }}><ProductImage src={i.imageUrl} emoji={i.emoji} alt={i.name} /></div>
            <div>
              <div className="cart-item__name">{i.name}</div>
              <div className="cart-item__price">{money(i.price)}</div>
              <div className="qty">
                <button onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                <span>{i.qty}</span>
                <button onClick={() => setQty(i.id, Math.min(99, i.qty + 1))}>+</button>
              </div>
            </div>
            <button className="cart-item__remove" title="Xóa" onClick={() => removeFromCart(i.id)}>🗑</button>
          </div>
        )) : <div className="cart__empty"><div><ShoppingBag size={48} strokeWidth={1.4} /></div>Giỏ hàng của bạn đang trống</div>}
      </div>
      <div className="cart__foot">
        <div className="cart__total"><span>Tạm tính</span><b>{money(cartTotal)}</b></div>
        <button className="btn-primary block" onClick={() => {
          if (!cart.length) { toast('Giỏ hàng đang trống'); return; }
          closeAll();
          navigate('/checkout');
        }}>Thanh toán</button>
      </div>
    </aside>
  );
}

function QuickView({ id }: { id: number }) {
  const { closeAll, addToCart } = useStore();
  const { data: p, error, loading, retry } = useApi(() => api.product(id), [id]);
  const [qty, setQty] = useState(1);

  return (
    <div className="modal show" onClick={e => { if (e.target === e.currentTarget) closeAll(); }}>
      <div className="modal__box">
        <button className="icon-btn modal__close" aria-label="Đóng" onClick={closeAll}><X size={20} /></button>
        {error ? <div className="modal__state"><ErrorBox message={error} retry={retry} /></div>
          : loading || !p ? <div className="modal__state">Đang tải...</div>
          : (
            <div className="modal__body">
              <div className="thumb" style={{ background: thumbBg(p.id) }}><ProductImage src={p.imageUrl} emoji={p.emoji} alt={p.name} /></div>
              <div>
                <div className="card__brand">{p.brand.name}</div>
                <h3>{p.name}</h3>
                <div className="card__meta" style={{ justifyContent: 'flex-start', gap: 12 }}>
                  <span className="stars">{stars(p.rating)}</span><span>{p.rating}/5</span>
                  <span>Đã bán {soldText(p.sold)}</span>
                </div>
                <div className="card__price" style={{ marginTop: 12 }}>
                  <b>{money(p.price)}</b>
                  {p.oldPrice ? <s>{money(p.oldPrice)}</s> : null}
                  {discountPct(p) > 0 && <span className="card__badge" style={{ position: 'static' }}>-{discountPct(p)}%</span>}
                </div>
                <p>
                  Sản phẩm chính hãng thuộc danh mục <b>{p.category.name}</b>.{' '}
                  {isFastShip(p) ? 'Hỗ trợ giao nhanh 2h nội thành.' : 'Giao hàng toàn quốc 2–4 ngày.'} Đổi trả trong 30 ngày.{' '}
                  {p.stock > 0 ? <>Còn <b>{p.stock}</b> sản phẩm.</> : <b>Tạm hết hàng.</b>}
                </p>
                <div className="row">
                  <div className="qty">
                    <button onClick={() => setQty(q => Math.max(1, q - 1))}>−</button>
                    <span>{qty}</span>
                    <button onClick={() => setQty(q => Math.min(p.stock, 99, q + 1))}>+</button>
                  </div>
                  <button className="btn-primary" disabled={p.stock <= 0}
                    onClick={() => { addToCart(p, qty); closeAll(); }}>
                    {p.stock > 0 ? 'Thêm vào giỏ hàng' : 'Hết hàng'}
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
