// Đưa dữ liệu khởi tạo (danh mục, thương hiệu, sản phẩm) vào DB.
// Chạy lại nhiều lần không tạo trùng: mọi lệnh INSERT dùng ON CONFLICT dựa trên
// các cột UNIQUE (categories.slug, brands.name, products(brand_id, name)).
// Dữ liệu đã có thì giữ nguyên (không ghi đè tồn kho, số đã bán...). Riêng ảnh:
// sản phẩm cũ chưa có ảnh (image_url NULL) thì được điền ảnh mặc định.
import 'dotenv/config';
import pg from 'pg';
import { BRANDS, CATEGORIES, PRODUCTS } from './data.ts';

// "Chăm Sóc Da 🔥" -> "cham-soc-da"
const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const FLASH_SALE_COUNT = 10;

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Thiếu biến môi trường DATABASE_URL');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    // Một transaction: lỗi giữa chừng thì không để lại dữ liệu dở dang.
    await client.query('BEGIN');

    const upsertCategory = async (name: string, slug: string, parentId: number | null, order: number) => {
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO categories (name, slug, parent_id, sort_order) VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug
         RETURNING id`,
        [name, slug, parentId, order],
      );
      return rows[0].id;
    };

    // 3 cấp: danh mục gốc -> nhóm -> mục con. Slug của cấp dưới ghép với slug cha
    // để tránh trùng (ví dụ nhóm "Son môi" nằm trong danh mục "Son Môi").
    // Bỏ dấu có thể làm 2 tên khác nhau thành cùng slug ("Trang điểm mặt" và
    // "Trang điểm mắt" -> "trang-diem-mat"). Gặp trùng thì thêm -2, -3...
    // Thứ tự duyệt dữ liệu cố định nên mỗi lần seed đều ra cùng slug.
    const usedSlugs = new Set<string>();
    const uniqueSlug = (base: string) => {
      let slug = base;
      for (let n = 2; usedSlugs.has(slug); n++) slug = `${base}-${n}`;
      usedSlugs.add(slug);
      return slug;
    };

    const rootIds = new Map<string, number>();
    for (const [i, cat] of CATEGORIES.entries()) {
      const rootSlug = uniqueSlug(slugify(cat.name));
      const rootId = await upsertCategory(cat.name, rootSlug, null, i);
      rootIds.set(cat.name, rootId);
      for (const [j, group] of cat.groups.entries()) {
        const groupSlug = uniqueSlug(`${rootSlug}-${slugify(group.title)}`);
        const groupId = await upsertCategory(group.title, groupSlug, rootId, j);
        for (const [k, item] of group.items.entries()) {
          await upsertCategory(item, uniqueSlug(`${groupSlug}-${slugify(item)}`), groupId, k);
        }
      }
    }

    const brandIds = new Map<string, number>();
    for (const b of BRANDS) {
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO brands (name, note, emoji, bg) VALUES ($1, $2, $3, $4)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [b.name, b.note, b.emoji, b.bg],
      );
      brandIds.set(b.name, rows[0].id);
    }

    // Flash sale = 10 sản phẩm giảm giá nhiều nhất (giống giao diện gốc).
    const discount = (p: (typeof PRODUCTS)[number]) => 1 - p[3] / p[4];
    const flashNames = new Set(
      [...PRODUCTS].sort((a, b) => discount(b) - discount(a)).slice(0, FLASH_SALE_COUNT).map(p => p[1]),
    );

    let inserted = 0;
    for (const [i, [brand, name, emoji, price, oldPrice, category, rating, sold, image]] of PRODUCTS.entries()) {
      const categoryId = rootIds.get(category);
      const brandId = brandIds.get(brand);
      if (!categoryId || !brandId) throw new Error(`Không tìm thấy danh mục/thương hiệu cho "${name}"`);
      // Tồn kho 20–200, tính theo thứ tự nên lần nào seed cũng ra cùng kết quả.
      const stock = 20 + ((i * 37) % 181);
      // Sản phẩm sau trong danh sách được coi là mới hơn (giống mục "Hàng mới về" gốc).
      const daysAgo = PRODUCTS.length - i;
      const imageUrl = `/images/products/${image}.jpg`;
      // Đã có sản phẩm: chỉ điền ảnh khi đang trống, không đè ảnh đã được đổi sau này.
      // "xmax = 0" là cách PostgreSQL cho biết dòng vừa được INSERT (không phải UPDATE).
      const { rows: res } = await client.query<{ inserted: boolean }>(
        `INSERT INTO products (category_id, brand_id, name, emoji, price, old_price, stock,
                               rating, sold, is_flash_sale, created_at, image_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() - make_interval(days => $11), $12)
         ON CONFLICT (brand_id, name) DO UPDATE SET image_url = EXCLUDED.image_url
           WHERE products.image_url IS NULL
         RETURNING (xmax = 0) AS inserted`,
        [categoryId, brandId, name, emoji, price, oldPrice, stock, rating, sold, flashNames.has(name), daysAgo, imageUrl],
      );
      if (res[0]?.inserted) inserted++;
    }

    await client.query('COMMIT');

    const { rows } = await client.query(
      `SELECT (SELECT count(*) FROM categories) AS categories,
              (SELECT count(*) FROM brands)     AS brands,
              (SELECT count(*) FROM products)   AS products`,
    );
    console.log(JSON.stringify({ msg: 'seed xong', newProducts: inserted, totals: rows[0] }));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch(err => {
  console.error(JSON.stringify({ msg: 'seed lỗi', error: String(err) }));
  process.exit(1);
});
