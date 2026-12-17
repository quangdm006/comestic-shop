// Tổng quan: số đơn theo trạng thái, doanh thu đơn hoàn thành, sản phẩm sắp hết hàng.
import { Link } from 'react-router';
import type { OrderStatus } from '../api.ts';
import { ProductImage } from '../components/ProductImage.tsx';
import { STATUS_LABEL, money } from '../format.ts';
import { useApi } from '../useApi.ts';
import { adminApi } from './adminApi.ts';
import { useAdmin } from './AdminApp.tsx';

const ORDER: OrderStatus[] = ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'];

export function Dashboard() {
  const { errorText } = useAdmin();
  const { data, error, loading, retry } = useApi(() => adminApi.summary(), []);

  if (loading && !data) return <div className="section skeleton" />;
  if (error || !data) {
    return <div className="section error-box">{errorText(error)}<button className="btn-outline" onClick={retry}>Thử lại</button></div>;
  }

  return (
    <>
      <div className="admin-stats">
        <div className="admin-stat admin-stat--accent">
          <span>Doanh thu (đơn hoàn thành)</span>
          <b>{money(data.revenueCompleted)}</b>
        </div>
        <div className="admin-stat"><span>Tổng số đơn</span><b>{data.totalOrders}</b></div>
        {ORDER.map(s => (
          <Link key={s} to={`/admin/orders?status=${s}`} className="admin-stat">
            <span className={`status status--${s}`}>{STATUS_LABEL[s]}</span>
            <b>{data.ordersByStatus[s]}</b>
          </Link>
        ))}
      </div>

      <section className="section">
        <div className="section__head">
          <h2>Sắp hết hàng</h2>
          <span className="muted">Tồn kho ≤ {data.lowStockThreshold}</span>
        </div>
        {data.lowStockProducts.length === 0 ? (
          <div className="empty">Không có sản phẩm nào sắp hết hàng</div>
        ) : (
          <table className="admin-table">
            <thead><tr><th>Sản phẩm</th><th>Thương hiệu</th><th>Đã bán</th><th>Tồn kho</th></tr></thead>
            <tbody>
              {data.lowStockProducts.map(p => (
                <tr key={p.id}>
                  <td className="order__product">
                    <span className="order__thumb"><ProductImage src={p.imageUrl} emoji={p.emoji} alt={p.name} /></span>{p.name}
                  </td>
                  <td>{p.brandName}</td>
                  <td>{p.sold}</td>
                  <td><b className={p.stock === 0 ? 'admin-out' : 'admin-low'}>{p.stock}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="center"><Link to="/admin/products" className="btn-outline">Quản lý sản phẩm</Link></div>
      </section>
    </>
  );
}
