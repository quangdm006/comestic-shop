import { ProductImage } from '../components/ProductImage.tsx';
// Tra cứu đơn hàng bằng mã đơn + số điện thoại đặt hàng.
import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router';
import { ApiError, api, type Order } from '../api.ts';
import { STATUS_LABEL, formatDate, money } from '../format.ts';

export function OrderLookup() {
  // Mở từ trang "Đặt hàng thành công": mã đơn và SĐT đến qua state của router
  // (không nằm trên URL).
  const initial = (useLocation().state ?? {}) as { id?: string; phone?: string };
  const [id, setId] = useState(initial.id ?? '');
  const [phone, setPhone] = useState(initial.phone ?? '');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const lookup = async (orderId: string, orderPhone: string) => {
    if (!/^\d+$/.test(orderId) || !/^0\d{9}$/.test(orderPhone)) {
      setError('Nhập mã đơn (số) và số điện thoại 10 chữ số');
      return;
    }
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      setOrder(await api.order(Number(orderId), orderPhone));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404
        ? 'Không tìm thấy đơn hàng. Kiểm tra lại mã đơn và số điện thoại.'
        : err instanceof Error ? err.message : 'Tra cứu thất bại');
    } finally {
      setLoading(false);
    }
  };

  // Có sẵn mã đơn và SĐT thì tra cứu luôn.
  useEffect(() => {
    if (initial.id && initial.phone) void lookup(initial.id, initial.phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(id.trim(), phone.trim());
  };

  return (
    <div className="container lookup">
      <form className="section lookup__form" onSubmit={submit} noValidate>
        <div className="section__head"><h2>Tra cứu đơn hàng</h2></div>
        <label className="field"><span>Mã đơn hàng</span>
          <input value={id} inputMode="numeric" placeholder="Ví dụ: 12" onChange={e => setId(e.target.value)} />
        </label>
        <label className="field"><span>Số điện thoại đặt hàng</span>
          <input value={phone} inputMode="numeric" maxLength={10} placeholder="0901234567" onChange={e => setPhone(e.target.value)} />
        </label>
        <button type="submit" className="btn-primary block" disabled={loading}>{loading ? 'Đang tra cứu...' : 'Tra cứu'}</button>
        {error && <div className="alert"><b>{error}</b></div>}
      </form>

      {order && <OrderDetail order={order} />}
    </div>
  );
}

// Chi tiết một đơn: dùng ở trang tra cứu và trang "Đơn hàng của tôi".
export function OrderDetail({ order }: { order: Order }) {
  return (
    <section className="section order">
      <div className="section__head">
        <h2>Đơn hàng #{order.id}</h2>
        <span className={`status status--${order.status}`}>{STATUS_LABEL[order.status]}</span>
      </div>
      <div className="order__meta">
        <div><span>Người nhận</span><b>{order.customerName}</b></div>
        <div><span>Điện thoại</span><b>{order.phone}</b></div>
        <div><span>Địa chỉ</span><b>{order.address}</b></div>
        <div><span>Ngày đặt</span><b>{formatDate(order.createdAt)}</b></div>
      </div>
      <table className="order__items">
        <thead><tr><th>Sản phẩm</th><th>Đơn giá</th><th>SL</th><th>Thành tiền</th></tr></thead>
        <tbody>
          {order.items.map(i => (
            <tr key={i.productId}>
              <td className="order__product"><span className="order__thumb"><ProductImage src={i.imageUrl} emoji={i.emoji} alt={i.name} /></span>{i.name}</td>
              <td>{money(i.unitPrice)}</td>
              <td>{i.quantity}</td>
              <td>{money(i.unitPrice * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={3}>Tổng cộng</td><td><b>{money(order.total)}</b></td></tr></tfoot>
      </table>
    </section>
  );
}
