import { ProductImage } from './ProductImage.tsx';
import type { Product } from '../api.ts';
import { discountPct, isFastShip, isNew, money, soldText, stars, thumbBg } from '../format.ts';
import { useStore } from '../store.tsx';

export function ProductCard({ p, flash = false }: { p: Product; flash?: boolean }) {
  const { addToCart, openQuickView } = useStore();
  const pct = discountPct(p);
  const outOfStock = p.stock <= 0;
  // Thanh "đã bán" của flash sale: tỉ lệ đã bán trên (đã bán + còn lại).
  const soldRatio = Math.round((p.sold / (p.sold + p.stock || 1)) * 100);

  return (
    <div className="card">
      <div className="thumb" style={{ background: thumbBg(p.id) }} onClick={() => openQuickView(p.id)}>
        <ProductImage src={p.imageUrl} emoji={p.emoji} alt={p.name} />
        {pct > 0 && <span className="card__badge">-{pct}%</span>}
        {outOfStock ? <span className="card__tag">Hết hàng</span>
          : isFastShip(p) ? <span className="card__tag">Giao 2h</span>
          : isNew(p) ? <span className="card__tag">Mới</span> : null}
        <span className="card__quick">Xem nhanh</span>
      </div>
      <div className="card__body">
        <div className="card__price">
          <b>{money(p.price)}</b>
          {p.oldPrice ? <s>{money(p.oldPrice)}</s> : null}
        </div>
        <div className="card__brand">{p.brand.name}</div>
        <div className="card__name" title={p.name}>{p.name}</div>
        {flash ? (
          <div className="sold-bar">
            <i style={{ width: `${soldRatio}%` }} />
            <span>{p.stock <= 20 ? 'Sắp cháy hàng' : 'Đã bán ' + soldText(p.sold)}</span>
          </div>
        ) : (
          <div className="card__meta">
            <span className="stars">{stars(p.rating)}</span>
            <span>Đã bán {soldText(p.sold)}</span>
          </div>
        )}
        <button className="add-btn" disabled={outOfStock} onClick={() => addToCart(p)}>
          {outOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}
        </button>
      </div>
    </div>
  );
}

// Lưới / hàng sản phẩm kèm trạng thái đang tải và lỗi.
export function ProductList({ items, loading, error, retry, flash, row, skeleton = 10 }: {
  items: Product[] | null | undefined;
  loading: boolean;
  error: string | null;
  retry?: () => void;
  flash?: boolean;
  row?: boolean;
  skeleton?: number;
}) {
  const cls = row ? 'product-row' : 'product-grid';
  if (error) return <ErrorBox message={error} retry={retry} />;
  if (loading && !items) {
    return <div className={cls}>{Array.from({ length: skeleton }, (_, i) => <div key={i} className="card skeleton" />)}</div>;
  }
  if (!items?.length) return <div className="empty">Không có sản phẩm phù hợp</div>;
  return <div className={cls}>{items.map(p => <ProductCard key={p.id} p={p} flash={flash} />)}</div>;
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="error-box">
      <span>⚠️ {message}</span>
      {retry && <button className="btn-outline" onClick={retry}>Thử lại</button>}
    </div>
  );
}
