// Quản lý sản phẩm: tìm kiếm, sửa giá bán, giá gốc, tồn kho, flash sale ngay trên dòng.
// Chỉ gửi những ô đã sửa. Sửa tồn kho thì gửi kèm tồn kho lúc tải trang (expectedStock):
// nếu trong lúc đó khách vừa mua, server trả 409 thay vì ghi đè.
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { ProductImage } from '../components/ProductImage.tsx';
import { money } from '../format.ts';
import { useApi } from '../useApi.ts';
import { adminApi, type AdminProduct, type ProductPatch } from './adminApi.ts';
import { useAdmin } from './AdminApp.tsx';
import { Pager } from './Pager.tsx';

export function Products() {
  const { errorText } = useAdmin();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Number(params.get('page')) || 1;
  const [qInput, setQInput] = useState(q);
  const [version, setVersion] = useState(0);

  const { data, error, loading, retry } = useApi(() => adminApi.products({ q: q || undefined, page }), [q, page, version]);

  const search = (e: FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (qInput.trim()) p.set('q', qInput.trim());
    setParams(p);
  };

  return (
    <section className="section">
      <div className="section__head">
        <h2>Sản phẩm</h2>
        <form className="admin-search" onSubmit={search}>
          <input value={qInput} placeholder="Tên sản phẩm hoặc thương hiệu" onChange={e => setQInput(e.target.value)} />
          <button type="submit" className="btn-outline">Tìm</button>
        </form>
      </div>
      <p className="muted admin-hint">Giá tính bằng đồng, số nguyên. Để trống "Giá gốc" để bỏ giá gạch ngang.</p>

      {loading && !data ? <div className="skeleton" /> : error || !data ? (
        <div className="error-box">{errorText(error)}<button className="btn-outline" onClick={retry}>Thử lại</button></div>
      ) : data.items.length === 0 ? (
        <div className="empty">Không tìm thấy sản phẩm</div>
      ) : (
        <>
          <table className="admin-table admin-table--edit">
            <thead><tr><th>Sản phẩm</th><th>Giá bán</th><th>Giá gốc</th><th>Tồn kho</th><th>Đã bán</th><th>Flash sale</th><th /></tr></thead>
            <tbody>
              {data.items.map(p => <ProductRow key={`${p.id}-${version}`} product={p} onReload={() => setVersion(v => v + 1)} />)}
            </tbody>
          </table>
          <Pager page={data.page} totalPages={data.totalPages}
            onChange={n => { const p = new URLSearchParams(params); p.set('page', String(n)); setParams(p); }} />
        </>
      )}
    </section>
  );
}

// Ô nhập số: chuỗi rỗng = null, còn lại phải là số nguyên không âm.
const parseInt0 = (s: string): number | null | 'invalid' => {
  const t = s.trim().replace(/[.,\s]/g, '');
  if (t === '') return null;
  return /^\d+$/.test(t) ? Number(t) : 'invalid';
};

function ProductRow({ product, onReload }: { product: AdminProduct; onReload: () => void }) {
  const { errorText } = useAdmin();
  const [p, setP] = useState(product);
  const [price, setPrice] = useState(String(product.price));
  const [oldPrice, setOldPrice] = useState(product.oldPrice === null ? '' : String(product.oldPrice));
  const [stock, setStock] = useState(String(product.stock));
  const [flash, setFlash] = useState(product.isFlashSale);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const patch: ProductPatch = {};
  const nPrice = parseInt0(price), nOld = parseInt0(oldPrice), nStock = parseInt0(stock);
  const invalid = nPrice === 'invalid' || nPrice === null || nOld === 'invalid' || nStock === 'invalid' || nStock === null;
  if (!invalid) {
    if (nPrice !== p.price) patch.price = nPrice;
    if (nOld !== p.oldPrice) patch.oldPrice = nOld;
    if (nStock !== p.stock) { patch.stock = nStock; patch.expectedStock = p.stock; }
    if (flash !== p.isFlashSale) patch.isFlashSale = flash;
  }
  const dirty = Object.keys(patch).length > 0;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const saved = await adminApi.updateProduct(p.id, patch);
      setP(saved);
      setPrice(String(saved.price));
      setOldPrice(saved.oldPrice === null ? '' : String(saved.oldPrice));
      setStock(String(saved.stock));
      setFlash(saved.isFlashSale);
      setMsg({ ok: true, text: 'Đã lưu' });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <tr className={dirty ? 'dirty' : ''}>
        <td className="order__product">
          <span className="order__thumb"><ProductImage src={p.imageUrl} emoji={p.emoji} alt={p.name} /></span>
          <span><b>{p.name}</b><br /><small className="muted">{p.brandName} · #{p.id}</small></span>
        </td>
        <td><input className={nPrice === 'invalid' || nPrice === null ? 'invalid' : ''} value={price} inputMode="numeric" onChange={e => setPrice(e.target.value)} /></td>
        <td><input className={nOld === 'invalid' ? 'invalid' : ''} value={oldPrice} inputMode="numeric" placeholder="—" onChange={e => setOldPrice(e.target.value)} /></td>
        <td><input className={nStock === 'invalid' || nStock === null ? 'invalid' : ''} value={stock} inputMode="numeric" onChange={e => setStock(e.target.value)} /></td>
        <td>{p.sold}</td>
        <td><input type="checkbox" checked={flash} onChange={e => setFlash(e.target.checked)} /></td>
        <td>
          <button className="btn-primary admin-save" disabled={!dirty || busy || invalid} onClick={save}>{busy ? '...' : 'Lưu'}</button>
        </td>
      </tr>
      {(msg || dirty) && (
        <tr className="admin-row-note">
          <td colSpan={7}>
            {msg && <span className={msg.ok ? 'admin-ok' : 'admin-err'}>{msg.text}</span>}
            {msg && !msg.ok && <button className="admin-link" onClick={onReload}>Tải lại</button>}
            {!msg && dirty && <span className="muted">Chưa lưu{patch.price !== undefined && ` · giá bán mới ${money(patch.price)}`}</span>}
          </td>
        </tr>
      )}
    </>
  );
}
