// Trang tài khoản khách hàng: đăng nhập, đăng ký, đơn hàng của tôi.
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api, type MyOrdersPage } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { OrderDetail } from './OrderLookup.tsx';

const PHONE_RE = /^0\d{9}$/;

// Sau khi đăng nhập/đăng ký: quay lại trang đang xem dở (ví dụ trang thanh toán), mặc định là trang chủ.
function useBackTo() {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return from && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

export function Login() {
  const { user, ready, login } = useAuth();
  const navigate = useNavigate();
  const backTo = useBackTo();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (ready && user) return <Navigate to={backTo} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!PHONE_RE.test(phone.trim()) || !password) {
      setError('Nhập số điện thoại 10 chữ số và mật khẩu');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(phone.trim(), password);
      navigate(backTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container auth">
      <form className="section" onSubmit={submit} noValidate>
        <div className="section__head"><h2>Đăng nhập</h2></div>
        <label className="field"><span>Số điện thoại</span>
          <input value={phone} autoComplete="tel" inputMode="numeric" maxLength={10} placeholder="0901234567"
            onChange={e => setPhone(e.target.value)} />
        </label>
        <label className="field"><span>Mật khẩu</span>
          <input type="password" value={password} autoComplete="current-password" maxLength={200}
            onChange={e => setPassword(e.target.value)} />
        </label>
        {error && <div className="alert"><b>{error}</b></div>}
        <button type="submit" className="btn-primary block" disabled={submitting}>
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
        <p className="auth__switch">Chưa có tài khoản? <Link to="/register" state={{ from: backTo }}>Đăng ký</Link></p>
      </form>
    </div>
  );
}

type RegisterForm = { fullName: string; phone: string; password: string; confirm: string };
type RegisterErrors = Partial<Record<keyof RegisterForm, string>>;

function validateRegister(f: RegisterForm): RegisterErrors {
  const e: RegisterErrors = {};
  if (!f.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên';
  if (!PHONE_RE.test(f.phone.trim())) e.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0';
  if (f.password.length < 8) e.password = 'Mật khẩu ít nhất 8 ký tự';
  if (f.confirm !== f.password) e.confirm = 'Mật khẩu nhập lại không khớp';
  return e;
}

export function Register() {
  const { user, ready, register } = useAuth();
  const navigate = useNavigate();
  const backTo = useBackTo();
  const [form, setForm] = useState<RegisterForm>({ fullName: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (ready && user) return <Navigate to={backTo} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateRegister(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    setApiError(null);
    try {
      await register(form.fullName.trim(), form.phone.trim(), form.password);
      navigate(backTo, { replace: true });
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Đăng ký thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name: keyof RegisterForm, label: string, props: Record<string, unknown> = {}) => (
    <label className={`field ${errors[name] ? 'invalid' : ''}`}>
      <span>{label}</span>
      <input value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} {...props} />
      {errors[name] && <small>{errors[name]}</small>}
    </label>
  );

  return (
    <div className="container auth">
      <form className="section" onSubmit={submit} noValidate>
        <div className="section__head"><h2>Đăng ký</h2></div>
        {field('fullName', 'Họ và tên', { autoComplete: 'name', maxLength: 100 })}
        {field('phone', 'Số điện thoại', { autoComplete: 'tel', inputMode: 'numeric', maxLength: 10, placeholder: '0901234567' })}
        {field('password', 'Mật khẩu (ít nhất 8 ký tự)', { type: 'password', autoComplete: 'new-password', maxLength: 200 })}
        {field('confirm', 'Nhập lại mật khẩu', { type: 'password', autoComplete: 'new-password', maxLength: 200 })}
        {apiError && <div className="alert"><b>{apiError}</b></div>}
        <button type="submit" className="btn-primary block" disabled={submitting}>
          {submitting ? 'Đang đăng ký...' : 'Đăng ký'}
        </button>
        <p className="auth__switch">Đã có tài khoản? <Link to="/login" state={{ from: backTo }}>Đăng nhập</Link></p>
      </form>
    </div>
  );
}

export function MyOrders() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MyOrdersPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setError(null);
    api.myOrders(page)
      .then(r => { if (active) setData(r); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Không tải được đơn hàng'); });
    return () => { active = false; };
  }, [user, page]);

  if (!ready) return null;
  if (!user) return <Navigate to="/login" state={{ from: '/account/orders' }} replace />;

  // Rời trang trước rồi mới đăng xuất: nếu đăng xuất trước, trang này thấy user = null
  // và tự chuyển sang /login.
  const signOut = async () => {
    navigate('/', { replace: true });
    await logout();
  };

  return (
    <div className="container my-orders">
      <section className="section">
        <div className="section__head">
          <h2>Đơn hàng của tôi</h2>
          <button className="btn-outline" onClick={signOut}>Đăng xuất</button>
        </div>
        <p className="muted">Xin chào <b>{user.fullName}</b> ({user.phone}). Các đơn bạn đặt khi đã đăng nhập hiện ở đây.</p>
        {error && <div className="alert"><b>{error}</b></div>}
        {data && data.total === 0 && (
          <div className="page-state">
            <div className="page-state__icon">📦</div>
            <p>Bạn chưa có đơn hàng nào</p>
            <Link to="/products" className="btn-primary">Mua sắm ngay</Link>
          </div>
        )}
      </section>

      {data?.items.map(o => <OrderDetail key={o.id} order={o} />)}

      {data && data.totalPages > 1 && (
        <div className="pagination">
          {Array.from({ length: data.totalPages }, (_, i) => i + 1).map(p => (
            <button key={p} className={p === page ? 'active' : ''} onClick={() => { setPage(p); window.scrollTo({ top: 0 }); }}>{p}</button>
          ))}
        </div>
      )}
    </div>
  );
}
