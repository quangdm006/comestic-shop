// Trang danh sách sản phẩm: lọc theo danh mục, thương hiệu, khoảng giá, tìm kiếm,
// sắp xếp và phân trang. Mọi bộ lọc nằm trên URL (?category=...&page=2), nên
// gửi link cho người khác hoặc bấm "Quay lại" đều giữ đúng bộ lọc.
import { Link, useSearchParams } from 'react-router';
import { api, type ProductQuery } from '../api.ts';
import { ProductList } from '../components/ProductCard.tsx';
import { useApi } from '../useApi.ts';

const SORTS: { value: NonNullable<ProductQuery['sort']>; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'best_selling', label: 'Bán chạy' },
  { value: 'price_asc', label: 'Giá tăng dần' },
  { value: 'price_desc', label: 'Giá giảm dần' },
];

const PRICE_RANGES = [
  { label: 'Dưới 150.000đ', max: 149999 },
  { label: '150.000đ – 300.000đ', min: 150000, max: 300000 },
  { label: '300.000đ – 500.000đ', min: 300000, max: 500000 },
  { label: 'Trên 500.000đ', min: 500000 },
];

const PAGE_SIZE = 12;
const num = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : undefined);

export function Products() {
  const [params, setParams] = useSearchParams();
  const query: ProductQuery = {
    category: params.get('category') ?? undefined,
    brand: num(params.get('brand')),
    q: params.get('q') ?? undefined,
    minPrice: num(params.get('minPrice')),
    maxPrice: num(params.get('maxPrice')),
    sort: (SORTS.find(s => s.value === params.get('sort'))?.value) ?? 'newest',
    page: num(params.get('page')) ?? 1,
    limit: PAGE_SIZE,
  };

  const { data: categories } = useApi(() => api.categories(), []);
  const { data: brands } = useApi(() => api.brands(), []);
  const { data, error, loading, retry } = useApi(() => api.products(query), [params.toString()]);

  // Đổi một bộ lọc: cập nhật URL và quay về trang 1.
  const update = (changes: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === undefined || v === '') next.delete(k); else next.set(k, String(v));
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const activeCategory = categories?.flatMap(c => [c, ...c.children, ...c.children.flatMap(g => g.children)])
    .find(c => c.slug === query.category);
  const activeBrand = brands?.find(b => b.id === query.brand);
  const title = query.q ? `Kết quả cho "${query.q}"` : activeCategory?.name ?? activeBrand?.name ?? 'Tất cả sản phẩm';

  return (
    <div className="container listing">
      <aside className="filters">
        <div className="filters__group">
          <h4>Danh mục</h4>
          <button className={!query.category ? 'active' : ''} onClick={() => update({ category: undefined })}>Tất cả</button>
          {categories?.map(c => (
            <button key={c.id} className={query.category === c.slug ? 'active' : ''} onClick={() => update({ category: c.slug })}>
              {c.name}
            </button>
          ))}
        </div>
        <div className="filters__group">
          <h4>Thương hiệu</h4>
          <button className={!query.brand ? 'active' : ''} onClick={() => update({ brand: undefined })}>Tất cả</button>
          {brands?.map(b => (
            <button key={b.id} className={query.brand === b.id ? 'active' : ''} onClick={() => update({ brand: b.id })}>
              {b.name}
            </button>
          ))}
        </div>
        <div className="filters__group">
          <h4>Khoảng giá</h4>
          <button className={query.minPrice === undefined && query.maxPrice === undefined ? 'active' : ''}
            onClick={() => update({ minPrice: undefined, maxPrice: undefined })}>Tất cả</button>
          {PRICE_RANGES.map(r => (
            <button key={r.label}
              className={query.minPrice === r.min && query.maxPrice === r.max ? 'active' : ''}
              onClick={() => update({ minPrice: r.min, maxPrice: r.max })}>{r.label}</button>
          ))}
        </div>
      </aside>

      <section className="section listing__main">
        <div className="section__head">
          <h2>{title}</h2>
          <label className="sort">
            Sắp xếp:
            <select value={query.sort} onChange={e => update({ sort: e.target.value })}>
              {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <div className="listing__info">
          {data && <span>{data.total} sản phẩm</span>}
          {(query.q || query.category || query.brand || query.minPrice !== undefined || query.maxPrice !== undefined) && (
            <Link to="/products" className="see-all">Xoá bộ lọc</Link>
          )}
        </div>
        <ProductList items={data?.items} loading={loading} error={error} retry={retry} skeleton={PAGE_SIZE} />
        {data && data.totalPages > 1 && (
          <Pagination page={data.page} totalPages={data.totalPages} onChange={p => update({ page: p })} />
        )}
      </section>
    </div>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  return (
    <nav className="pagination">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>‹</button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
        <button key={p} className={p === page ? 'active' : ''} onClick={() => onChange(p)}>{p}</button>
      ))}
      <button disabled={page >= totalPages} onClick={() => onChange(page + 1)}>›</button>
    </nav>
  );
}
