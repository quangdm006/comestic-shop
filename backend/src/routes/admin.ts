// API quản trị: tổng quan, đơn hàng, sản phẩm. Tất cả nằm dưới /api/admin
// và đi qua requireAdmin (xem adminAuth.ts).
// Lưu ý log: API này trả SĐT và địa chỉ cho admin, nhưng KHÔNG ghi chúng vào log.
import { Router } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { requireAdmin } from '../adminAuth.ts';
import type { Pool } from '../db.ts';
import { HttpError } from '../errors.ts';
import { log } from '../logger.ts';

const P = '/api/admin';

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'] as const;
type OrderStatus = (typeof ORDER_STATUSES)[number];

// Vòng đời đơn hàng: từ trạng thái bên trái được phép chuyển sang các trạng thái bên phải.
//   pending -> confirmed -> shipping -> completed
//   pending / confirmed / shipping -> cancelled (khách huỷ, giao không thành công...)
// completed và cancelled là trạng thái cuối, không đổi được nữa.
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

// Ngày dạng 2026-12-17. So sánh chuỗi YYYY-MM-DD cũng đúng thứ tự thời gian.
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày dạng YYYY-MM-DD')
  .refine(d => !Number.isNaN(Date.parse(d)), 'Ngày không hợp lệ');

// Ngưỡng "sắp hết hàng" của bộ lọc tồn kho, bằng mặc định của trang Tổng quan.
const LOW_STOCK = 10;

const idParam = z.object({ id: z.coerce.number().int().positive() });

const summaryQuery = z.object({
  // Sản phẩm có tồn kho <= ngưỡng này được coi là "sắp hết hàng".
  lowStock: z.coerce.number().int().min(0).max(1000).default(10),
});

const ordersQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  // Tìm đúng cả số (10 chữ số) để dùng được index idx_orders_phone.
  phone: z.string().trim().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0').optional(),
  // Khoảng ngày đặt hàng (giờ Việt Nam), lấy cả ngày đầu và ngày cuối.
  from: isoDate.optional(),
  to: isoDate.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine(f => !f.from || !f.to || f.from <= f.to,
  { message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc', path: ['from'] });

const statusBody = z.object({ status: z.enum(ORDER_STATUSES) });

const productsQuery = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(100).optional(),   // slug, gồm cả danh mục con
  brand: z.coerce.number().int().positive().optional(),     // id thương hiệu
  // out = hết hàng (0), low = sắp hết (1..LOW_STOCK), in = còn nhiều (> LOW_STOCK)
  stock: z.enum(['out', 'low', 'in']).optional(),
  flash: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const money = z.number().int('Phải là số nguyên (VND)').min(0, 'Không được âm').max(2_000_000_000);

const productBody = z.object({
  price: money.optional(),
  oldPrice: money.nullable().optional(),       // null = bỏ giá gạch ngang
  stock: z.number().int().min(0, 'Tồn kho không được âm').max(1_000_000).optional(),
  // Tồn kho mà admin THẤY trước khi sửa. Bắt buộc khi sửa stock: nếu trong lúc đó
  // có khách vừa mua (stock đã khác), server từ chối thay vì ghi đè mất đơn của khách.
  expectedStock: z.number().int().min(0).optional(),
  isFlashSale: z.boolean().optional(),
}).strict()
  .refine(b => b.price !== undefined || b.oldPrice !== undefined || b.stock !== undefined || b.isFlashSale !== undefined,
    'Không có gì để cập nhật')
  .refine(b => b.stock === undefined || b.expectedStock !== undefined,
    { message: 'Sửa tồn kho thì phải gửi kèm expectedStock', path: ['expectedStock'] });

// Lỗi CHECK của bảng products -> thông báo dễ hiểu (mã lỗi Postgres 23514 = vi phạm CHECK).
const CHECK_MESSAGES: Record<string, string> = {
  // CHECK old_price >= price dùng 2 cột nên Postgres tự đặt tên là "products_check".
  products_check: 'Giá gốc phải lớn hơn hoặc bằng giá bán',
  products_price_check: 'Giá bán không được âm',
  products_stock_check: 'Tồn kho không được âm',
  products_image_url_check: 'Ảnh phải là đường dẫn bắt đầu bằng / hoặc https://',
};

// Thêm sản phẩm mới. sold và rating bắt đầu từ 0 (chưa ai mua, chưa ai đánh giá).
const createProductBody = z.object({
  categoryId: z.number().int().positive('Chọn danh mục'),
  brandId: z.number().int().positive('Chọn thương hiệu'),
  name: z.string().trim().min(1, 'Nhập tên sản phẩm').max(200),
  emoji: z.string().trim().max(8).optional().transform(v => v || null),
  // Cùng quy tắc với CHECK trong DB: bắt đầu bằng "/" hoặc https://. Trống = không có ảnh.
  imageUrl: z.string().trim().max(500)
    .refine(v => v === '' || /^(\/|https:\/\/)/.test(v), 'Ảnh phải là đường dẫn bắt đầu bằng / hoặc https://')
    .optional().transform(v => v || null),
  price: money,
  oldPrice: money.nullable().optional().transform(v => v ?? null),
  stock: z.number().int().min(0, 'Tồn kho không được âm').max(1_000_000),
  isFlashSale: z.boolean().default(false),
}).strict()
  .refine(b => b.oldPrice === null || b.oldPrice >= b.price,
    { message: 'Giá gốc phải lớn hơn hoặc bằng giá bán', path: ['oldPrice'] });

const ORDER_DETAIL_SQL = `
  SELECT o.id, o.customer_name AS "customerName", o.phone, o.address, o.total, o.status,
         o.created_at AS "createdAt",
         json_agg(json_build_object(
           'productId', oi.product_id, 'name', p.name, 'emoji', p.emoji, 'imageUrl', p.image_url,
           'quantity', oi.quantity, 'unitPrice', oi.unit_price
         ) ORDER BY oi.id) AS items
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  JOIN products p     ON p.id = oi.product_id
  WHERE o.id = $1
  GROUP BY o.id`;

const PRODUCT_SQL = `
  SELECT p.id, p.name, p.emoji, p.image_url AS "imageUrl", p.price, p.old_price AS "oldPrice",
         p.stock, p.sold, p.is_flash_sale AS "isFlashSale", b.name AS "brandName",
         c.name AS "categoryName"
  FROM products p
  JOIN brands b     ON b.id = p.brand_id
  JOIN categories c ON c.id = p.category_id`;

async function orderDetail(db: Pool | pg.PoolClient, id: number) {
  const { rows: [order] } = await db.query(ORDER_DETAIL_SQL, [id]);
  if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng');
  return order;
}

export function adminRouter(pool: Pool, adminToken: string) {
  const router = Router();
  // Ghi đường dẫn đầy đủ (giống catalog/orders) thay vì mount router ở '/api/admin':
  // khi route trả lỗi, Express đã xoá baseUrl trước lúc ghi metrics, nhãn route
  // sẽ thành "/orders/:id" thay vì "/api/admin/orders/:id".
  router.use(P, requireAdmin(adminToken));

  // Kiểm tra mã quản trị (trang admin gọi khi đăng nhập).
  router.get(`${P}/me`, (_req, res) => { res.json({ ok: true }); });

  // ---------- Tổng quan ----------
  router.get(`${P}/summary`, async (req, res) => {
    const { lowStock } = summaryQuery.parse(req.query);
    const [{ rows: byStatus }, { rows: low }] = await Promise.all([
      pool.query<{ status: OrderStatus; count: number; total: number }>(
        `SELECT status, count(*) AS count, coalesce(sum(total), 0) AS total FROM orders GROUP BY status`,
      ),
      pool.query(`${PRODUCT_SQL} WHERE p.stock <= $1 ORDER BY p.stock, p.id LIMIT 20`, [lowStock]),
    ]);
    const ordersByStatus = Object.fromEntries(ORDER_STATUSES.map(s => [s, 0])) as Record<OrderStatus, number>;
    for (const r of byStatus) ordersByStatus[r.status] = r.count;
    res.json({
      ordersByStatus,
      totalOrders: byStatus.reduce((n, r) => n + r.count, 0),
      // Doanh thu chỉ tính đơn đã hoàn thành (đã giao, đã thu tiền).
      revenueCompleted: byStatus.find(r => r.status === 'completed')?.total ?? 0,
      lowStockThreshold: lowStock,
      lowStockProducts: low,
    });
  });

  // ---------- Đơn hàng ----------
  router.get(`${P}/orders`, async (req, res) => {
    const f = ordersQuery.parse(req.query);
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (v: unknown) => { params.push(v); return `$${params.length}`; };
    if (f.status) where.push(`o.status = ${add(f.status)}`);
    if (f.phone) where.push(`o.phone = ${add(f.phone)}`);
    // "Ngày 17" = từ 00:00 ngày 17 tới trước 00:00 ngày 18, giờ Việt Nam (server/DB chạy giờ UTC).
    // Để nguyên cột created_at bên trái (không bọc trong hàm) để sau này thêm index
    // cho orders(created_at) là truy vấn dùng được ngay.
    // Ép về timestamp (KHÔNG có múi giờ) trước: "2026-01-10 00:00" AT TIME ZONE 'Asia/Ho_Chi_Minh'
    // = 00:00 giờ VN = 17:00 UTC ngày 09. Nếu để kiểu date, Postgres tự hiểu là 00:00 UTC
    // rồi đổi theo chiều ngược lại, lệch 14 tiếng.
    if (f.from) where.push(`o.created_at >= (${add(f.from)}::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`);
    if (f.to) where.push(`o.created_at < ((${add(f.to)}::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`);

    const { rows } = await pool.query(
      `SELECT o.id, o.customer_name AS "customerName", o.phone, o.total, o.status,
              o.created_at AS "createdAt",
              (SELECT sum(quantity) FROM order_items oi WHERE oi.order_id = o.id) AS "itemCount",
              count(*) OVER () AS "totalCount"
       FROM orders o
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT ${add(f.limit)} OFFSET ${add((f.page - 1) * f.limit)}`,
      params,
    );
    const total = rows[0]?.totalCount ?? 0;
    res.json({
      items: rows.map(({ totalCount, ...o }) => o),
      page: f.page, limit: f.limit, total, totalPages: Math.ceil(total / f.limit),
    });
  });

  router.get(`${P}/orders/:id`, async (req, res) => {
    const { id } = idParam.parse(req.params);
    res.json(await orderDetail(pool, id));
  });

  // Đổi trạng thái đơn. Huỷ đơn thì hoàn lại tồn kho, giảm số đã bán,
  // tất cả trong MỘT transaction: hoặc làm hết, hoặc không làm gì.
  router.patch(`${P}/orders/:id/status`, async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { status: next } = statusBody.parse(req.body);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Khoá dòng đơn hàng: 2 admin cùng bấm "Huỷ" thì người thứ hai phải chờ,
      // và khi tới lượt sẽ thấy đơn đã huỷ -> 409, không hoàn kho 2 lần.
      const { rows: [order] } = await client.query<{ status: OrderStatus }>(
        `SELECT status FROM orders WHERE id = $1 FOR UPDATE`, [id],
      );
      if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng');
      if (!NEXT_STATUS[order.status].includes(next)) {
        throw new HttpError(409, `Không thể chuyển đơn từ "${order.status}" sang "${next}"`,
          { from: order.status, allowed: NEXT_STATUS[order.status] });
      }

      if (next === 'cancelled') {
        // Hoàn kho. Khoá các dòng sản phẩm theo thứ tự id, giống lúc đặt hàng,
        // để không xảy ra deadlock với một đơn mới đang mua cùng sản phẩm.
        await client.query(
          `SELECT p.id FROM products p JOIN order_items oi ON oi.product_id = p.id
           WHERE oi.order_id = $1 ORDER BY p.id FOR UPDATE OF p`, [id],
        );
        // GREATEST(..., 0): phòng khi số "đã bán" bị sửa tay thấp hơn số lượng hoàn,
        // tránh vi phạm CHECK sold >= 0 làm hỏng cả lần huỷ.
        await client.query(
          `UPDATE products p SET stock = p.stock + oi.quantity, sold = GREATEST(p.sold - oi.quantity, 0)
           FROM order_items oi
           WHERE oi.order_id = $1 AND oi.product_id = p.id`, [id],
        );
      }

      await client.query(`UPDATE orders SET status = $2 WHERE id = $1`, [id, next]);
      const updated = await orderDetail(client, id);
      await client.query('COMMIT');

      // Nhật ký thao tác quản trị: chỉ mã đơn và trạng thái, không có thông tin khách.
      log.info('admin: đổi trạng thái đơn', { orderId: id, from: order.status, to: next });
      res.json(updated);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });

  // ---------- Sản phẩm ----------
  router.get(`${P}/products`, async (req, res) => {
    const f = productsQuery.parse(req.query);
    const params: unknown[] = [];
    const add = (v: unknown) => { params.push(v); return `$${params.length}`; };
    const where: string[] = [];
    if (f.q) {
      // Cùng cách tìm như trang khách (không dấu, không phân biệt hoa thường), dùng index pg_trgm.
      const ph = add(`%${f.q.replace(/[\\%_]/g, m => '\\' + m)}%`);
      where.push(`(immutable_unaccent(lower(p.name)) LIKE immutable_unaccent(lower(${ph}))
                  OR immutable_unaccent(lower(b.name)) LIKE immutable_unaccent(lower(${ph})))`);
    }
    if (f.category) {
      // Danh mục được chọn và mọi danh mục con cháu (giống bộ lọc trang khách).
      where.push(`p.category_id IN (
        WITH RECURSIVE tree AS (
          SELECT id FROM categories WHERE slug = ${add(f.category)}
          UNION ALL
          SELECT c2.id FROM categories c2 JOIN tree t ON c2.parent_id = t.id
        ) SELECT id FROM tree)`);
    }
    if (f.brand) where.push(`p.brand_id = ${add(f.brand)}`);
    if (f.stock === 'out') where.push('p.stock = 0');
    if (f.stock === 'low') where.push(`p.stock BETWEEN 1 AND ${LOW_STOCK}`);
    if (f.stock === 'in') where.push(`p.stock > ${LOW_STOCK}`);
    if (f.flash) where.push(`p.is_flash_sale = ${add(f.flash === 'true')}`);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT x.*, count(*) OVER () AS "totalCount"
       FROM (${PRODUCT_SQL} ${whereSql}) x
       ORDER BY x.id LIMIT ${add(f.limit)} OFFSET ${add((f.page - 1) * f.limit)}`,
      params,
    );
    const total = rows[0]?.totalCount ?? 0;
    res.json({
      items: rows.map(({ totalCount, ...p }) => p),
      page: f.page, limit: f.limit, total, totalPages: Math.ceil(total / f.limit),
    });
  });

  router.post(`${P}/products`, async (req, res) => {
    const b = createProductBody.parse(req.body);

    let id: number;
    try {
      ({ rows: [{ id }] } = await pool.query<{ id: number }>(
        `INSERT INTO products (category_id, brand_id, name, emoji, image_url, price, old_price, stock, is_flash_sale)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [b.categoryId, b.brandId, b.name, b.emoji, b.imageUrl, b.price, b.oldPrice, b.stock, b.isFlashSale],
      ));
    } catch (err) {
      const e = err as { code?: string; constraint?: string };
      // Dựa vào ràng buộc của DB thay vì SELECT kiểm tra trước: 2 admin thêm cùng lúc vẫn đúng.
      // 23505 = trùng UNIQUE (brand_id, name); 23503 = danh mục/thương hiệu không tồn tại (khoá ngoại).
      if (e.code === '23505') throw new HttpError(409, 'Thương hiệu này đã có sản phẩm cùng tên');
      if (e.code === '23503') throw new HttpError(400, 'Danh mục hoặc thương hiệu không tồn tại');
      if (e.code === '23514' && e.constraint && CHECK_MESSAGES[e.constraint]) {
        throw new HttpError(400, CHECK_MESSAGES[e.constraint]);
      }
      throw err;
    }

    log.info('admin: thêm sản phẩm', { productId: id });
    const { rows: [product] } = await pool.query(`${PRODUCT_SQL} WHERE p.id = $1`, [id]);
    res.status(201).json(product);
  });

  router.patch(`${P}/products/:id`, async (req, res) => {
    const { id } = idParam.parse(req.params);
    const b = productBody.parse(req.body);

    let rows;
    try {
      // Trường nào không gửi thì giữ nguyên (COALESCE). oldPrice phân biệt
      // "không gửi" (giữ nguyên) với "gửi null" (xoá giá gốc) bằng cờ $4.
      // Điều kiện stock = expectedStock: chỉ ghi khi tồn kho chưa bị ai đổi.
      // Ràng buộc CHECK (old_price >= price, stock >= 0...) vẫn do DB kiểm tra.
      ({ rows } = await pool.query(
        `UPDATE products SET
           price         = COALESCE($2, price),
           old_price     = CASE WHEN $4::boolean THEN $3 ELSE old_price END,
           stock         = COALESCE($5, stock),
           is_flash_sale = COALESCE($6, is_flash_sale)
         WHERE id = $1 AND ($7::int IS NULL OR stock = $7)
         RETURNING id`,
        [id, b.price ?? null, b.oldPrice ?? null, b.oldPrice !== undefined, b.stock ?? null,
          b.isFlashSale ?? null, b.stock !== undefined ? b.expectedStock : null],
      ));
    } catch (err) {
      const e = err as { code?: string; constraint?: string };
      if (e.code === '23514' && e.constraint && CHECK_MESSAGES[e.constraint]) {
        throw new HttpError(400, CHECK_MESSAGES[e.constraint]);
      }
      throw err;
    }

    if (!rows.length) {
      const { rows: [cur] } = await pool.query<{ stock: number }>(`SELECT stock FROM products WHERE id = $1`, [id]);
      if (!cur) throw new HttpError(404, 'Không tìm thấy sản phẩm');
      throw new HttpError(409, `Tồn kho vừa thay đổi (hiện còn ${cur.stock}). Tải lại rồi sửa lại.`,
        { currentStock: cur.stock });
    }

    log.info('admin: sửa sản phẩm', { productId: id, fields: Object.keys(b).filter(k => k !== 'expectedStock') });
    const { rows: [product] } = await pool.query(`${PRODUCT_SQL} WHERE p.id = $1`, [id]);
    res.json(product);
  });

  return router;
}
