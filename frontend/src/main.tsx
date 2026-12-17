import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { AuthProvider } from './auth.tsx';
import { Layout } from './components/Layout.tsx';
import { Login, MyOrders, Register } from './pages/Account.tsx';
import { Checkout } from './pages/Checkout.tsx';
import { Home } from './pages/Home.tsx';
import { OrderLookup } from './pages/OrderLookup.tsx';
import { Products } from './pages/Products.tsx';
import { StoreProvider } from './store.tsx';
import './styles/base.css';
import './styles/pages.css';

// Trang quản trị tách thành file JS riêng, chỉ tải khi mở /admin:
// khách mua hàng không phải tải code quản trị.
const AdminApp = lazy(() => import('./admin/AdminApp.tsx'));

function NotFound() {
  return (
    <div className="container section page-state">
      <div className="page-state__icon">🔍</div>
      <h2>Không tìm thấy trang</h2>
      <Link to="/" className="btn-primary">Về trang chủ</Link>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <Routes>
          <Route path="admin/*" element={<Suspense fallback={null}><AdminApp /></Suspense>} />
          <Route element={<AuthProvider><Layout /></AuthProvider>}>
            <Route index element={<Home />} />
            <Route path="products" element={<Products />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders/lookup" element={<OrderLookup />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="account/orders" element={<MyOrders />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
);
