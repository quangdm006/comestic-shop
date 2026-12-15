// API đọc dữ liệu: danh mục, thương hiệu, sản phẩm.
import { Router } from 'express';
import { z } from 'zod';
import type { Pool } from '../db.ts';
import { HttpError } from '../errors.ts';

// Cột trả về cho một sản phẩm. JOIN để lấy luôn tên thương hiệu và danh mục,
// thay vì frontend phải gọi thêm API.
const PRODUCT_COLUMNS = `
  p.id, p.name, p.emoji, p.image_url AS "imageUrl", p.price, p.old_price AS "oldPrice", p.stock, p.rating, p.sold,
  p.is_flash_sale AS "isFlashSale", p.created_at AS "createdAt",
  json_build_object('id', b.id, 'name', b.name) AS brand,
  json_build_object('id', c.id, 'name', c.name, 'slug', c.slug) AS category`;
const PRODUCT_FROM = `
  FROM products p
  JOIN brands b     ON b.id = p.brand_id
  JOIN categories c ON c.id = p.category_id`;

// Tên kiểu sắp xếp -> câu ORDER BY. Chỉ cho phép các giá trị trong danh sách này,
// không bao giờ ghép chữ người dùng gửi lên vào SQL (chống SQL injection).
const SORTS = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id',
  price_desc: 'p.price DESC, p.id',
  best_selling: 'p.sold DESC, p.id',
} as const;

const listQuery = z.object({
  category: z.string().trim().min(1).optional(),            // slug danh mục
  brand: z.coerce.number().int().positive().optional(),     // id thương hiệu
  q: z.string().trim().min(1).max(100).optional(),          // từ khoá tìm kiếm
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(Object.keys(SORTS) as [keyof typeof SORTS]).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const idParam = z.object({ id: z.coerce.number().int().positive() });

type CategoryRow = { id: number; name: string; slug: string; parentId: number | null };
type CategoryNode = Omit<CategoryRow, 'parentId'> & { children: CategoryNode[] };

export function catalogRouter(pool: Pool) {
  const router = Router();

  // Danh mục dạng cây: gốc -> nhóm -> mục con.
  router.get('/api/categories', async (_req, res) => {
    const { rows } = await pool.query<CategoryRow>(
      `SELECT id, name, slug, parent_id AS "parentId" FROM categories ORDER BY sort_order, id`,
    );
    const nodes = new Map<number, CategoryNode>();
    for (const r of rows) nodes.set(r.id, { id: r.id, name: r.name, slug: r.slug, children: [] });
    const roots: CategoryNode[] = [];
    for (const r of rows) {
      const node = nodes.get(r.id)!;
      if (r.parentId === null) roots.push(node);
      else nodes.get(r.parentId)?.children.push(node);
    }
    res.json(roots);
  });

  router.get('/api/brands', async (_req, res) => {
    // coverImage: ảnh của sản phẩm bán chạy nhất thuộc thương hiệu, dùng làm ảnh đại diện.
    // Lấy từ dữ liệu có sẵn nên không cần thêm cột; đổi sản phẩm bán chạy thì ảnh tự đổi theo.
    const { rows } = await pool.query(
      `SELECT b.id, b.name, b.note, b.emoji, b.bg, top.image_url AS "coverImage"
       FROM brands b
       LEFT JOIN LATERAL (
         SELECT image_url FROM products p
         WHERE p.brand_id = b.id AND p.image_url IS NOT NULL
         ORDER BY p.sold DESC, p.id LIMIT 1
       ) top ON true
       ORDER BY b.id`,
    );
    res.json(rows);
  });

  // Danh sách sản phẩm có lọc, tìm kiếm, sắp xếp, phân trang.
  router.get('/api/products', async (req, res) => {
    const f = listQuery.parse(req.query);
    if (f.minPrice !== undefined && f.maxPrice !== undefined && f.minPrice > f.maxPrice) {
      throw new HttpError(400, 'minPrice phải nhỏ hơn hoặc bằng maxPrice');
    }

    // Ghép điều kiện WHERE. Giá trị người dùng luôn đi qua tham số $1, $2...
    // (Postgres tự xử lý dấu nháy, ký tự đặc biệt) chứ không cộng chuỗi vào SQL.
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (value: unknown) => { params.push(value); return `$${params.length}`; };

    if (f.category) {
      // Lấy danh mục được chọn VÀ mọi danh mục con cháu của nó (truy vấn đệ quy).
      where.push(`p.category_id IN (
        WITH RECURSIVE tree AS (
          SELECT id FROM categories WHERE slug = ${add(f.category)}
          UNION ALL
          SELECT c.id FROM categories c JOIN tree t ON c.parent_id = t.id
        ) SELECT id FROM tree)`);
    }
    if (f.brand) where.push(`p.brand_id = ${add(f.brand)}`);
    if (f.minPrice !== undefined) where.push(`p.price >= ${add(f.minPrice)}`);
    if (f.maxPrice !== undefined) where.push(`p.price <= ${add(f.maxPrice)}`);
    if (f.q) {
      // Bỏ dấu + chữ thường ở cả hai phía, khớp index idx_products_name_search.
      // Ký tự % và _ trong từ khoá được "escape" để không bị hiểu là ký tự đại diện.
      const pattern = `%${f.q.replace(/[\\%_]/g, m => '\\' + m)}%`;
      const ph = add(pattern);
      where.push(`(immutable_unaccent(lower(p.name)) LIKE immutable_unaccent(lower(${ph}))
                   OR immutable_unaccent(lower(b.name)) LIKE immutable_unaccent(lower(${ph})))`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    // count(*) OVER (): đếm tổng số dòng khớp ngay trong cùng một câu truy vấn,
    // để frontend biết có bao nhiêu trang.
    const { rows } = await pool.query(
      `SELECT ${PRODUCT_COLUMNS}, count(*) OVER () AS "totalCount"
       ${PRODUCT_FROM}
       ${whereSql}
       ORDER BY ${SORTS[f.sort]}
       LIMIT ${add(f.limit)} OFFSET ${add((f.page - 1) * f.limit)}`,
      params,
    );
    const total = rows[0]?.totalCount ?? 0;
    res.json({
      items: rows.map(({ totalCount, ...p }) => p),
      page: f.page,
      limit: f.limit,
      total,
      totalPages: Math.ceil(total / f.limit),
    });
  });

  // Phải khai báo TRƯỚC /api/products/:id, nếu không "flash-sale" bị hiểu là một id.
  router.get('/api/products/flash-sale', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM}
       WHERE p.is_flash_sale
       ORDER BY (1 - p.price::numeric / NULLIF(p.old_price, 0)) DESC NULLS LAST, p.id`,
    );
    res.json(rows);
  });

  router.get('/api/products/:id', async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { rows } = await pool.query(`SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM} WHERE p.id = $1`, [id]);
    if (!rows[0]) throw new HttpError(404, 'Không tìm thấy sản phẩm');
    res.json(rows[0]);
  });

  return router;
}
