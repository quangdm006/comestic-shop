import { ProductImage } from '../components/ProductImage.tsx';
// Trang thanh toán: form thông tin giao hàng + tóm tắt giỏ hàng.
// Tổng tiền hiển thị ở đây chỉ là tạm tính; backend tính lại từ giá trong DB.
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, api, type Order, type Shortage } from '../api.ts';
import { money, thumbBg } from '../format.ts';
import { useAuth } from '../auth.tsx';
import { useStore } from '../store.tsx';

type Form = { customerName: string; phone: string; address: string };
type Errors = Partial<Record<keyof Form, string>>;

// Kiểm tra ngay trên trình duyệt cho khách thấy lỗi nhanh.
// Backend vẫn kiểm tra lại (không bao giờ chỉ tin dữ liệu từ trình duyệt).
function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.customerName.trim()) e.customerName = 'Vui lòng nhập họ tên';
  if (!/^0\d{9}$/.test(f.phone.trim())) e.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0';
  if (f.address.trim().length < 5) e.address = 'Vui lòng nhập địa chỉ';
  return e;
}

export function Checkout() {
  const { cart, cartTotal, setQty, clearCart } = useStore();
  const [form, setForm] = useState<Form>({ customerName: '', phone: '', address: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [placed, setPlaced] = useState<{ order: Order; phone: string } | null>(null);
  const { user } = useAuth();

  // Đã đăng nhập: điền sẵn họ tên và SĐT (chỉ điền ô còn trống, khách vẫn sửa được
  // nếu muốn giao cho người khác). Địa chỉ không lưu trong tài khoản nên khách tự nhập.
  useEffect(() => {
    if (!user) return;
    setForm(f => ({ ...f, customerName: f.customerName || user.fullName, phone: f.phone || user.phone }));
  }, [user]);

  if (placed) return <Success order={placed.order} phone={placed.phone} loggedIn={!!user} />;

  if (!cart.length) {
    return (
      <div className="container section page-state">
        <div className="page-state__icon">🛒</div>
        <p>Giỏ hàng của bạn đang trống</p>
        <Link to="/products" className="btn-primary">Tiếp tục mua sắm</Link>
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setApiError(null);
    setShortages([]);
    try {
      const order = await api.createOrder({
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        items: cart.map(i => ({ productId: i.id, quantity: i.qty })),
      });
      clearCart();
      setPlaced({ order, phone: form.phone.trim() });
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && Array.isArray(err.details)) {
        setShortages(err.details as Shortage[]);
      }
      setApiError(err instanceof Error ? err.message : 'Đặt hàng thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  // Giảm số lượng trong giỏ về đúng số còn hàng (0 thì xoá khỏi giỏ).
  const fixShortages = () => {
    for (const s of shortages) setQty(s.productId, s.available);
    setShortages([]);
    setApiError(null);
  };

  const field = (name: keyof Form, label: string, props: Record<string, unknown> = {}) => (
    <label className={`field ${errors[name] ? 'invalid' : ''}`}>
      <span>{label}</span>
      {name === 'address'
        ? <textarea rows={3} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} {...props} />
        : <input value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} {...props} />}
      {errors[name] && <small>{errors[name]}</small>}
    </label>
  );

  return (
    <div className="container checkout">
      <form className="section checkout__form" onSubmit={submit} noValidate>
        <div className="section__head"><h2>Thông tin giao hàng</h2></div>
        <p className="muted checkout__account">
          {user
            ? <>Đơn hàng sẽ lưu vào tài khoản <b>{user.fullName}</b>.</>
            : <><Link to="/login" state={{ from: '/checkout' }}>Đăng nhập</Link> để lưu đơn vào tài khoản, hoặc đặt hàng không cần tài khoản.</>}
        </p>
        {field('customerName', 'Họ và tên', { autoComplete: 'name', maxLength: 100 })}
        {field('phone', 'Số điện thoại', { autoComplete: 'tel', inputMode: 'numeric', maxLength: 10, placeholder: '0901234567' })}
        {field('address', 'Địa chỉ nhận hàng', { autoComplete: 'street-address', maxLength: 300 })}
        <p className="muted">Thanh toán khi nhận hàng (COD).</p>

        {apiError && (
          <div className="alert">
            <b>{apiError}</b>
            {shortages.length > 0 && (
              <>
                <ul>
                  {shortages.map(s => (
                    <li key={s.productId}>{s.name}: bạn đặt {s.requested}, chỉ còn {s.available}</li>
                  ))}
                </ul>
                <button type="button" className="btn-outline" onClick={fixShortages}>Cập nhật giỏ theo số còn hàng</button>
              </>
            )}
          </div>
        )}

        <button type="submit" className="btn-primary block" disabled={submitting}>
          {submitting ? 'Đang đặt hàng...' : `Đặt hàng · ${money(cartTotal)}`}
        </button>
      </form>

      <aside className="section checkout__summary">
        <div className="section__head"><h2>Đơn hàng</h2></div>
        {cart.map(i => (
          <div className="cart-item" key={i.id}>
            <div className="thumb" style={{ background: thumbBg(i.id) }}><ProductImage src={i.imageUrl} emoji={i.emoji} alt={i.name} /></div>
            <div>
              <div className="cart-item__name">{i.name}</div>
              <div className="qty">
                <button type="button" onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                <span>{i.qty}</span>
                <button type="button" onClick={() => setQty(i.id, Math.min(99, i.qty + 1))}>+</button>
              </div>
            </div>
            <div className="cart-item__price">{money(i.price * i.qty)}</div>
          </div>
        ))}
        <div className="cart__total"><span>Tạm tính</span><b>{money(cartTotal)}</b></div>
      </aside>
    </div>
  );
}

function Success({ order, phone, loggedIn }: { order: Order; phone: string; loggedIn: boolean }) {
  return (
    <div className="container section page-state">
      <div className="page-state__icon">🎉</div>
      <h2>Đặt hàng thành công!</h2>
      <p>Mã đơn hàng của bạn: <b>#{order.id}</b> · Tổng tiền <b>{money(order.total)}</b></p>
      <p className="muted">Lưu lại mã đơn và số điện thoại để tra cứu trạng thái đơn hàng.</p>
      <div className="page-state__actions">
        {/* SĐT truyền qua "state" của router, KHÔNG đặt lên URL: URL có thể bị lưu
            trong lịch sử trình duyệt và log truy cập của nginx/Ingress. */}
        {loggedIn
          ? <Link to="/account/orders" className="btn-primary">Đơn hàng của tôi</Link>
          : <Link to="/orders/lookup" state={{ id: String(order.id), phone }} className="btn-primary">Xem đơn hàng</Link>}
        <Link to="/" className="btn-outline">Về trang chủ</Link>
      </div>
    </div>
  );
}
