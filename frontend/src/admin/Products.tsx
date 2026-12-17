// Quản lý sản phẩm: lọc, tìm kiếm, thêm sản phẩm mới, sửa giá bán, giá gốc, tồn kho,
// flash sale ngay trên dòng. Bộ lọc nằm trên URL (?q=&category=&brand=&stock=&flash=&page=)
// để F5 hay gửi link cho người khác vẫn giữ đúng danh sách.
// Chỉ gửi những ô đã sửa. Sửa tồn kho thì gửi kèm tồn kho lúc tải trang (expectedStock):
// nếu trong lúc đó khách vừa mua, server trả 409 thay vì ghi đè.
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { api, type CategoryNode } from '../api.ts';
import { ProductImage } from '../components/ProductImage.tsx';
import { money } from '../format.ts';
import { useApi } from '../useApi.ts';
import { adminApi, parseInt0, type AdminProduct, type ProductPatch, type StockFilter } from './adminApi.ts';
import { useAdmin } from './AdminApp.tsx';
import { NewProductForm } from './NewProduct.tsx';
import { Pager } from './Pager.tsx';

// Cây danh mục -> danh sách phẳng, thụt lề theo cấp để hiện trong <select>.
const flattenCategories = (nodes: CategoryNode[], depth = 0): { id: number; slug: string; label: string }[] =>
  nodes.flatMap(n => [
    { id: n.id, slug: n.slug, label: `${'\u00a0\u00a0\u00a0'.repeat(depth)}${n.name}` },
    ...flattenCategories(n.children, depth + 1),
  ]);

const STOCK_LABEL: Record<StockFilter, string> = { out: 'Hết hàng', low: 'Sắp hết (1–10)', in: 'Còn nhiều (> 10)' };
const isStock = (s: string | null): s is StockFilter => s === 'out' || s === 'low' || s === 'in';

export function Products() {
  const { errorText } = useAdmin();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const brand = Number(params.get('brand')) || undefined;
  const stockParam = params.get('stock');
  const stock = isStock(stockParam) ? stockParam : undefined;
  const flashParam = params.get('flash');
  const flash = flashParam === 'true' || flashParam === 'false' ? flashParam : undefined;
  const page = Number(params.get('page')) || 1;
  const [qInput, setQInput] = useState(q);
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<AdminProduct | null>(null);

  // Danh mục và thương hiệu cho ô lọc và form thêm: dùng lại API công khai của shop.
  const { data: categories } = useApi(() => api.categories(), []);
  const { data: brands } = useApi(() => api.brands(), []);
  const catOptions = flattenCategories(categories ?? []);

  const { data, error, loading, retry } = useApi(
    () => adminApi.products({ q: q || undefined, category: category || undefined, brand, stock, flash, page }),
    [q, category, brand, stock, flash, page, version],
  );

  // Đổi một bộ lọc thì về trang 1.
  const setFilter = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v); else p.delete(k);
    if (!('page' in next)) p.delete('page');
    setParams(p);
  };
  const hasFilter = Boolean(q || category || brand || stock || flash);

  const search = (e: FormEvent) => {
    e.preventDefault();
    setFilter({ q: qInput.trim() || undefined });
  };

  return (
    <section className="section">
      <div className="section__head">
        <h2>Sản phẩm</h2>
        <div className="admin-head-actions">
          <form className="admin-search" onSubmit={search}>
            <input value={qInput} placeholder="Tên sản phẩm hoặc thương hiệu" onChange={e => setQInput(e.target.value)} />
            <button type="submit" className="btn-outline">Tìm</button>
          </form>
          {!adding && <button className="btn-primary admin-add" onClick={() => { setAdding(true); setAdded(null); }}><Plus size={16} /> Thêm sản phẩm</button>}
        </div>
      </div>

      {adding && (
        <NewProductForm categories={catOptions} brands={brands ?? []}
          onCancel={() => setAdding(false)}
          onCreated={p => { setAdding(false); setAdded(p); setVersion(v => v + 1); }} />
      )}
      {added && (
        <div className="admin-notice">
          Đã thêm <b>{added.name}</b> (#{added.id}). Sản phẩm mới nằm ở trang cuối danh sách.
          <button className="admin-link" onClick={() => setAdded(null)}>Đóng</button>
        </div>
      )}

      <div className="admin-filters">
        <select value={category} onChange={e => setFilter({ category: e.target.value || undefined })} aria-label="Danh mục">
          <option value="">Tất cả danh mục</option>
          {catOptions.map(c => <option key={c.id} value={c.slug}>{c.label}</option>)}
        </select>
        <select value={brand ?? ''} onChange={e => setFilter({ brand: e.target.value || undefined })} aria-label="Thương hiệu">
          <option value="">Tất cả thương hiệu</option>
          {(brands ?? []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select value={stock ?? ''} onChange={e => setFilter({ stock: e.target.value || undefined })} aria-label="Tồn kho">
          <option value="">Mọi mức tồn kho</option>
          {(Object.keys(STOCK_LABEL) as StockFilter[]).map(s => <option key={s} value={s}>{STOCK_LABEL[s]}</option>)}
        </select>
        <select value={flash ?? ''} onChange={e => setFilter({ flash: e.target.value || undefined })} aria-label="Flash sale">
          <option value="">Flash sale: tất cả</option>
          <option value="true">Đang flash sale</option>
          <option value="false">Không flash sale</option>
        </select>
        {hasFilter && <button className="admin-link" onClick={() => { setQInput(''); setParams(new URLSearchParams()); }}>Xoá bộ lọc</button>}
        {data && <span className="muted admin-count">{data.total} sản phẩm</span>}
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
          <Pager page={data.page} totalPages={data.totalPages} onChange={n => setFilter({ page: String(n) })} />
        </>
      )}
    </section>
  );
}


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
          <span><b>{p.name}</b><br /><small className="muted">{p.brandName} · {p.categoryName} · #{p.id}</small></span>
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
