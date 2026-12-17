// Form thêm sản phẩm mới. Kiểm tra nhanh trên trình duyệt cho admin thấy lỗi ngay;
// backend vẫn kiểm tra lại (zod + ràng buộc CHECK/UNIQUE của DB).
import { useState, type FormEvent } from 'react';
import { ApiError, type Brand } from '../api.ts';
import { adminApi, parseInt0, type AdminProduct } from './adminApi.ts';
import { useAdmin } from './AdminApp.tsx';

type Form = {
  name: string; categoryId: string; brandId: string; emoji: string; imageUrl: string;
  price: string; oldPrice: string; stock: string; isFlashSale: boolean;
};
type Errors = Partial<Record<keyof Form, string>>;

const EMPTY: Form = {
  name: '', categoryId: '', brandId: '', emoji: '', imageUrl: '',
  price: '', oldPrice: '', stock: '0', isFlashSale: false,
};

function validate(f: Form): Errors {
  const e: Errors = {};
  const price = parseInt0(f.price), old = parseInt0(f.oldPrice), stock = parseInt0(f.stock);
  if (!f.name.trim()) e.name = 'Nhập tên sản phẩm';
  if (!f.categoryId) e.categoryId = 'Chọn danh mục';
  if (!f.brandId) e.brandId = 'Chọn thương hiệu';
  if (price === null || price === 'invalid') e.price = 'Nhập giá bán (số nguyên, đồng)';
  if (old === 'invalid') e.oldPrice = 'Giá gốc là số nguyên, hoặc để trống';
  else if (old !== null && typeof price === 'number' && old < price) e.oldPrice = 'Giá gốc phải lớn hơn hoặc bằng giá bán';
  if (stock === null || stock === 'invalid') e.stock = 'Nhập tồn kho (số nguyên không âm)';
  if (f.imageUrl.trim() && !/^(\/|https:\/\/)/.test(f.imageUrl.trim())) e.imageUrl = 'Đường dẫn bắt đầu bằng / hoặc https://';
  return e;
}

export function NewProductForm({ categories, brands, onCancel, onCreated }: {
  categories: { id: number; label: string }[];
  brands: Brand[];
  onCancel: () => void;
  onCreated: (p: AdminProduct) => void;
}) {
  const { errorText } = useAdmin();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setApiError(null);
    try {
      const created = await adminApi.createProduct({
        name: form.name.trim(),
        categoryId: Number(form.categoryId),
        brandId: Number(form.brandId),
        emoji: form.emoji.trim() || undefined,
        imageUrl: form.imageUrl.trim() || undefined,
        price: parseInt0(form.price) as number,
        oldPrice: parseInt0(form.oldPrice) as number | null,
        stock: parseInt0(form.stock) as number,
        isFlashSale: form.isFlashSale,
      });
      onCreated(created);
    } catch (err) {
      // Lỗi 400 từ zod có danh sách lỗi từng trường: hiện ngay dưới ô tương ứng.
      if (err instanceof ApiError && Array.isArray(err.details)) {
        const byField: Errors = {};
        for (const d of err.details as { field: string; message: string }[]) {
          if (d.field in EMPTY) byField[d.field as keyof Form] = d.message;
        }
        setErrors(byField);
      }
      setApiError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (k: Exclude<keyof Form, 'isFlashSale' | 'categoryId' | 'brandId'>, label: string,
    props: Record<string, unknown> = {}) => (
    <label className={`field ${errors[k] ? 'invalid' : ''}`}>
      <span>{label}</span>
      <input value={form[k]} onChange={e => set(k, e.target.value)} {...props} />
      {errors[k] && <small>{errors[k]}</small>}
    </label>
  );

  return (
    <form className="admin-new" onSubmit={submit} noValidate>
      <h3>Thêm sản phẩm mới</h3>
      <div className="admin-new__grid">
        <div className="admin-new__wide">{field('name', 'Tên sản phẩm', { maxLength: 200, autoFocus: true })}</div>
        <label className={`field ${errors.categoryId ? 'invalid' : ''}`}>
          <span>Danh mục</span>
          <select value={form.categoryId} onChange={e => set('categoryId', e.target.value)}>
            <option value="">Chọn danh mục</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          {errors.categoryId && <small>{errors.categoryId}</small>}
        </label>
        <label className={`field ${errors.brandId ? 'invalid' : ''}`}>
          <span>Thương hiệu</span>
          <select value={form.brandId} onChange={e => set('brandId', e.target.value)}>
            <option value="">Chọn thương hiệu</option>
            {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          {errors.brandId && <small>{errors.brandId}</small>}
        </label>
        {field('price', 'Giá bán (đồng)', { inputMode: 'numeric', placeholder: '189000' })}
        {field('oldPrice', 'Giá gốc (để trống nếu không giảm giá)', { inputMode: 'numeric', placeholder: '—' })}
        {field('stock', 'Tồn kho', { inputMode: 'numeric' })}
        {field('emoji', 'Emoji (hiện khi chưa có ảnh)', { maxLength: 8, placeholder: '💄' })}
        <div className="admin-new__wide">{field('imageUrl', 'Ảnh (đường dẫn, không bắt buộc)', { maxLength: 500, placeholder: '/images/products/ten-anh.jpg hoặc https://...' })}</div>
        <label className="admin-new__check">
          <input type="checkbox" checked={form.isFlashSale} onChange={e => set('isFlashSale', e.target.checked)} />
          Đưa vào Flash sale
        </label>
      </div>
      {apiError && <div className="alert"><b>{apiError}</b></div>}
      <div className="admin-new__actions">
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Đang lưu...' : 'Thêm sản phẩm'}</button>
        <button type="button" className="btn-outline" onClick={onCancel} disabled={busy}>Huỷ</button>
      </div>
    </form>
  );
}
