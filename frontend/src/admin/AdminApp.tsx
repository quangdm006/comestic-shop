// Trang quản trị /admin: màn hình nhập mã quản trị, rồi khung chung
// (thanh trên + menu Tổng quan / Đơn hàng / Sản phẩm) và nội dung từng mục.
import { LayoutDashboard, LogOut, Package, ReceiptText } from 'lucide-react';
import { createContext, useContext, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router';
import { ApiError } from '../api.ts';
import { adminApi, clearToken, getToken, setToken } from './adminApi.ts';
import { Dashboard } from './Dashboard.tsx';
import { Orders } from './Orders.tsx';
import { Products } from './Products.tsx';
import '../styles/admin.css';

// Mọi trang con dùng errorText(): lỗi 401 (mã sai / đã đổi trên server) thì tự đăng xuất.
const AdminCtx = createContext<{ errorText: (e: unknown) => string }>({ errorText: () => '' });
export const useAdmin = () => useContext(AdminCtx);

export default function AdminApp() {
  const [authed, setAuthed] = useState(() => getToken() !== '');
  const logout = () => { clearToken(); setAuthed(false); };

  const errorText = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) logout();
    return e instanceof Error ? e.message : String(e);
  };

  if (!authed) return <Login onDone={() => setAuthed(true)} />;

  return (
    <AdminCtx.Provider value={{ errorText }}>
      <header className="header admin-header">
        <div className="container header__inner">
          <Link to="/admin" className="logo">GLOW<span>IE</span> <small className="admin-tag">Admin</small></Link>
          <nav className="admin-nav">
            <NavLink to="/admin" end><LayoutDashboard size={17} /> Tổng quan</NavLink>
            <NavLink to="/admin/orders"><ReceiptText size={17} /> Đơn hàng</NavLink>
            <NavLink to="/admin/products"><Package size={17} /> Sản phẩm</NavLink>
          </nav>
          <div className="admin-header__right">
            <Link to="/" className="admin-link">Về shop</Link>
            <button className="admin-link" onClick={logout}><LogOut size={16} /> Thoát</button>
          </div>
        </div>
      </header>
      <main className="container admin-main">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="products" element={<Products />} />
          <Route path="*" element={<div className="section empty">Không tìm thấy trang quản trị</div>} />
        </Routes>
      </main>
    </AdminCtx.Provider>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [token, setTokenInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await adminApi.check(token.trim());
      setToken(token.trim());
      onDone();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Mã quản trị không đúng'
        : err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login">
      <form className="section admin-login__box" onSubmit={submit}>
        <div className="logo admin-login__logo">GLOW<span>IE</span></div>
        <div className="section__head"><h2>Quản trị</h2></div>
        <label className="field"><span>Mã quản trị (ADMIN_TOKEN)</span>
          <input type="password" autoComplete="current-password" value={token} autoFocus
            onChange={e => setTokenInput(e.target.value)} />
        </label>
        <button type="submit" className="btn-primary block" disabled={loading || !token.trim()}>
          {loading ? 'Đang kiểm tra...' : 'Vào trang quản trị'}
        </button>
        {error && <div className="alert"><b>{error}</b></div>}
        <Link to="/" className="admin-login__back">← Về shop</Link>
      </form>
    </div>
  );
}
