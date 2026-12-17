// API đơn hàng: đặt hàng (có transaction) và tra cứu đơn.
import { Router } from 'express';
import { z } from 'zod';
import { currentUser } from '../auth.ts';
import type { Pool } from '../db.ts';
import { HttpError } from '../errors.ts';

const createOrderBody = z.object({
  customerName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100),
  phone: z.string().trim().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0'),
  address: z.string().trim().min(5, 'Vui lòng nhập địa chỉ').max(300),
  // Frontend chỉ gửi id + số lượng. KHÔNG nhận giá: giá luôn lấy từ DB.
  items: z.array(z.object({
    productId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(99),
  })).min(1, 'Giỏ hàng trống').max(50),
});

const lookupParams = z.object({ id: z.coerce.number().int().positive() });
const lookupQuery = z.object({ phone: z.string().trim().regex(/^0\d{9}$/, 'Số điện thoại không hợp lệ') });

type LockedProduct = { id: number; name: string; price: number; stock: number };

export function ordersRouter(pool: Pool) {
  const router = Router();

  router.post('/api/orders', async (req, res) => {
    const body = createOrderBody.parse(req.body);

    // Gộp dòng trùng sản phẩm: [{1, 2}, {1, 1}] -> {1: 3}.
    const wanted = new Map<number, number>();
    for (const it of body.items) wanted.set(it.productId, (wanted.get(it.productId) ?? 0) + it.quantity);
    const ids = [...wanted.keys()];

    // Đã đăng nhập thì gắn đơn vào tài khoản (xem ở "Đơn hàng của tôi"); khách vãng lai: NULL.
    // Tên/SĐT/địa chỉ vẫn lấy từ form, vì khách có thể đặt giao cho người khác.
    // Tra phiên TRƯỚC khi mở transaction, để không giữ khoá sản phẩm lâu hơn cần thiết.
    const user = await currentUser(pool, req);

    // Transaction phải chạy trên MỘT kết nối, nên mượn riêng 1 kết nối từ pool.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Khoá các dòng sản phẩm trong đơn. Request khác muốn mua cùng sản phẩm
      // sẽ phải chờ tới khi transaction này COMMIT/ROLLBACK.
      // ORDER BY id: mọi đơn khoá theo cùng thứ tự -> tránh 2 đơn chờ nhau mãi (deadlock).
      const { rows: products } = await client.query<LockedProduct>(
        `SELECT id, name, price, stock FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE`,
        [ids],
      );

      const missing = ids.filter(id => !products.some(p => p.id === id));
      if (missing.length) {
        throw new HttpError(400, 'Có sản phẩm không tồn tại', { productIds: missing });
      }

      const shortages = products
        .filter(p => p.stock < wanted.get(p.id)!)
        .map(p => ({ productId: p.id, name: p.name, requested: wanted.get(p.id)!, available: p.stock }));
      if (shortages.length) {
        throw new HttpError(409, `Không đủ hàng: ${shortages.map(s => s.name).join(', ')}`, shortages);
      }

      // Tổng tiền tính từ giá trong DB.
      const total = products.reduce((sum, p) => sum + p.price * wanted.get(p.id)!, 0);

      const { rows: [order] } = await client.query(
        `INSERT INTO orders (customer_name, phone, address, total, user_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, total, status, created_at AS "createdAt"`,
        [body.customerName, body.phone, body.address, total, user?.id ?? null],
      );

      // Ghi tất cả dòng hàng bằng một câu lệnh: unnest biến các mảng thành nhiều dòng.
      // unit_price = giá lúc mua, giữ nguyên dù sau này giá sản phẩm thay đổi.
      const quantities = products.map(p => wanted.get(p.id)!);
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
         SELECT $1, * FROM unnest($2::int[], $3::int[], $4::int[])`,
        [order.id, products.map(p => p.id), quantities, products.map(p => p.price)],
      );

      // Trừ tồn kho, cộng số đã bán.
      await client.query(
        `UPDATE products p SET stock = p.stock - x.qty, sold = p.sold + x.qty
         FROM unnest($1::int[], $2::int[]) AS x(id, qty)
         WHERE p.id = x.id`,
        [products.map(p => p.id), quantities],
      );

      await client.query('COMMIT');

      res.status(201).json({
        ...order,
        items: products.map(p => ({
          productId: p.id, name: p.name, quantity: wanted.get(p.id)!, unitPrice: p.price,
        })),
      });
    } catch (err) {
      // Bất kỳ lỗi nào ở trên: huỷ toàn bộ, DB quay về như trước khi đặt.
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      // Luôn trả kết nối về pool, kể cả khi lỗi. Quên bước này -> pool cạn dần.
      client.release();
    }
  });

  // Tra cứu đơn: phải đúng cả mã đơn và SĐT, để người khác không đoán mã đơn mà xem được.
  router.get('/api/orders/:id', async (req, res) => {
    const { id } = lookupParams.parse(req.params);
    const { phone } = lookupQuery.parse(req.query);
    const { rows: [order] } = await pool.query(
      `SELECT o.id, o.customer_name AS "customerName", o.phone, o.address, o.total, o.status,
              o.created_at AS "createdAt",
              json_agg(json_build_object(
                'productId', oi.product_id, 'name', p.name, 'emoji', p.emoji, 'imageUrl', p.image_url,
                'quantity', oi.quantity, 'unitPrice', oi.unit_price
              ) ORDER BY oi.id) AS items
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       JOIN products p     ON p.id = oi.product_id
       WHERE o.id = $1 AND o.phone = $2
       GROUP BY o.id`,
      [id, phone],
    );
    // Sai SĐT cũng trả 404 (không nói "sai SĐT"), để không lộ là mã đơn có tồn tại.
    if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng');
    res.json(order);
  });

  return router;
}
