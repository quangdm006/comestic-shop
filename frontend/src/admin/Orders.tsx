// Quản lý đơn hàng: lọc theo trạng thái, tìm theo SĐT, xem chi tiết và chuyển trạng thái.
// Bộ lọc nằm trên URL (?status=&phone=&from=&to=&page=) để link từ trang Tổng quan mở đúng danh sách,
// và F5 không mất bộ lọc.
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import type { OrderStatus } from '../api.ts';
import { ProductImage } from '../components/ProductImage.tsx';
import { STATUS_LABEL, formatDate, money } from '../format.ts';
import { useApi } from '../useApi.ts';
import { NEXT_STATUS, adminApi, type AdminOrder } from './adminApi.ts';
import { useAdmin } from './AdminApp.tsx';
import { Pager } from './Pager.tsx';

// Ngày theo giờ Việt Nam dạng YYYY-MM-DD (máy admin có thể để múi giờ khác).
const vnDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const todayVN = () => vnDate(new Date());
const daysAgoVN = (n: number) => vnDate(new Date(Date.now() - n * 86_400_000));

const STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'];
const isStatus = (s: string | null): s is OrderStatus => STATUSES.includes(s as OrderStatus);

// Chữ trên nút chuyển trạng thái.
const ACTION_LABEL: Record<OrderStatus, string> = {
  pending: '',
  confirmed: 'Xác nhận đơn',
  shipping: 'Bắt đầu giao',
  completed: 'Đã giao xong',
  cancelled: 'Huỷ đơn',
};

export function Orders() {
  const { errorText } = useAdmin();
  const [params, setParams] = useSearchParams();
  const status = isStatus(params.get('status')) ? (params.get('status') as OrderStatus) : undefined;
  const phone = params.get('phone') ?? '';
  // Khoảng ngày đặt (YYYY-MM-DD, giờ Việt Nam). Ô <input type="date"> trả đúng định dạng này.
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const page = Number(params.get('page')) || 1;

  const [phoneInput, setPhoneInput] = useState(phone);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  // Tăng lên sau mỗi lần đổi trạng thái để tải lại danh sách.
  const [version, setVersion] = useState(0);

  const { data, error, loading, retry } = useApi(
    () => adminApi.orders({ status, phone: phone || undefined, from: from || undefined, to: to || undefined, page }),
    [status, phone, from, to, page, version],
  );

  const setFilter = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v); else p.delete(k);
    if (!('page' in next)) p.delete('page');
    setParams(p);
  };

  const searchPhone = (e: FormEvent) => {
    e.preventDefault();
    const v = phoneInput.trim();
    if (v && !/^0\d{9}$/.test(v)) { setPhoneError('Nhập đủ 10 chữ số, bắt đầu bằng 0'); return; }
    setPhoneError(null);
    setFilter({ phone: v || undefined });
  };

  return (
    <div className="admin-split">
      <section className="section">
        <div className="section__head">
          <h2>Đơn hàng</h2>
          <form className="admin-search" onSubmit={searchPhone} noValidate>
            <input value={phoneInput} inputMode="numeric" maxLength={10} placeholder="Tìm theo SĐT"
              onChange={e => setPhoneInput(e.target.value)} />
            <button type="submit" className="btn-outline">Tìm</button>
            {phone && <button type="button" className="admin-link" onClick={() => { setPhoneInput(''); setFilter({ phone: undefined }); }}>Xoá</button>}
          </form>
        </div>
        {phoneError && <div className="alert">{phoneError}</div>}

        <div className="admin-filters">
          <label>Từ ngày <input type="date" value={from} max={to || undefined} onChange={e => setFilter({ from: e.target.value || undefined })} /></label>
          <label>đến <input type="date" value={to} min={from || undefined} onChange={e => setFilter({ to: e.target.value || undefined })} /></label>
          <button type="button" className="admin-link" onClick={() => { const d = todayVN(); setFilter({ from: d, to: d }); }}>Hôm nay</button>
          <button type="button" className="admin-link" onClick={() => setFilter({ from: daysAgoVN(6), to: todayVN() })}>7 ngày qua</button>
          {(from || to) && <button type="button" className="admin-link" onClick={() => setFilter({ from: undefined, to: undefined })}>Xoá ngày</button>}
          {data && <span className="muted admin-count">{data.total} đơn</span>}
        </div>

        <div className="admin-tabs">
          <button className={!status ? 'active' : ''} onClick={() => setFilter({ status: undefined })}>Tất cả</button>
          {STATUSES.map(s => (
            <button key={s} className={status === s ? 'active' : ''} onClick={() => setFilter({ status: s })}>{STATUS_LABEL[s]}</button>
          ))}
        </div>

        {loading && !data ? <div className="skeleton" /> : error || !data ? (
          <div className="error-box">{errorText(error)}<button className="btn-outline" onClick={retry}>Thử lại</button></div>
        ) : data.items.length === 0 ? (
          <div className="empty">Không có đơn hàng nào</div>
        ) : (
          <>
            <table className="admin-table admin-table--click">
              <thead><tr><th>Mã</th><th>Khách hàng</th><th>SĐT</th><th>SL</th><th>Tổng tiền</th><th>Ngày đặt</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {data.items.map(o => (
                  <tr key={o.id} className={selected === o.id ? 'selected' : ''} onClick={() => setSelected(o.id)}>
                    <td><b>#{o.id}</b></td>
                    <td>{o.customerName}</td>
                    <td>{o.phone}</td>
                    <td>{o.itemCount}</td>
                    <td>{money(o.total)}</td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td><span className={`status status--${o.status}`}>{STATUS_LABEL[o.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={data.page} totalPages={data.totalPages} onChange={p => setFilter({ page: String(p) })} />
          </>
        )}
      </section>

      {selected !== null && (
        <OrderDetail key={selected} id={selected} onClose={() => setSelected(null)} onChanged={() => setVersion(v => v + 1)} />
      )}
    </div>
  );
}

function OrderDetail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { errorText } = useAdmin();
  const { data, error, loading, retry } = useApi(() => adminApi.order(id), [id]);
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const current = order ?? data;

  const change = async (next: OrderStatus) => {
    if (next === 'cancelled' && !window.confirm(`Huỷ đơn #${id}? Tồn kho sẽ được hoàn lại và không thể khôi phục đơn.`)) return;
    setBusy(true);
    setActionError(null);
    try {
      setOrder(await adminApi.setStatus(id, next));
      onChanged();
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="section order admin-detail">
      <div className="section__head">
        <h2>Đơn #{id}</h2>
        <button className="admin-link" onClick={onClose}>Đóng ✕</button>
      </div>
      {loading && !current ? <div className="skeleton" /> : error || !current ? (
        <div className="error-box">{errorText(error)}<button className="btn-outline" onClick={retry}>Thử lại</button></div>
      ) : (
        <>
          <div className="admin-detail__status">
            <span className={`status status--${current.status}`}>{STATUS_LABEL[current.status]}</span>
            <div className="admin-actions">
              {NEXT_STATUS[current.status].map(s => (
                <button key={s} disabled={busy} onClick={() => change(s)}
                  className={s === 'cancelled' ? 'btn-outline admin-danger' : 'btn-primary'}>{ACTION_LABEL[s]}</button>
              ))}
            </div>
          </div>
          {actionError && <div className="alert"><b>{actionError}</b></div>}
          <div className="order__meta">
            <div><span>Người nhận</span><b>{current.customerName}</b></div>
            <div><span>Điện thoại</span><b>{current.phone}</b></div>
            <div><span>Địa chỉ</span><b>{current.address}</b></div>
            <div><span>Ngày đặt</span><b>{formatDate(current.createdAt)}</b></div>
          </div>
          <table className="order__items">
            <thead><tr><th>Sản phẩm</th><th>Đơn giá</th><th>SL</th><th>Thành tiền</th></tr></thead>
            <tbody>
              {current.items.map(i => (
                <tr key={i.productId}>
                  <td className="order__product"><span className="order__thumb"><ProductImage src={i.imageUrl} emoji={i.emoji} alt={i.name} /></span>{i.name}</td>
                  <td>{money(i.unitPrice)}</td>
                  <td>{i.quantity}</td>
                  <td>{money(i.unitPrice * i.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={3}>Tổng cộng</td><td><b>{money(current.total)}</b></td></tr></tfoot>
          </table>
        </>
      )}
    </aside>
  );
}
