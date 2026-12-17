import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import type { Express } from 'express';
import type pg from 'pg';
import { createApp } from '../src/app.ts';
import { resetOrders, setupTestDb, validOrder } from './helpers.ts';

const TOKEN = 'test-admin-token-1234567890';
const auth = { Authorization: `Bearer ${TOKEN}` };

let app: Express;
let pool: pg.Pool;

before(async () => ({ app, pool } = await setupTestDb({ adminToken: TOKEN })));
after(async () => pool.end());

const product = async (id: number) =>
  (await pool.query('SELECT price, old_price, stock, sold, is_flash_sale FROM products WHERE id = $1', [id])).rows[0];
const setProduct = (id: number, stock: number, sold: number) =>
  pool.query('UPDATE products SET stock = $2, sold = $3 WHERE id = $1', [id, stock, sold]);

// Đặt một đơn qua API công khai, trả về mã đơn.
const placeOrder = async (items: { productId: number; quantity: number }[], phone = '0901234567') =>
  (await request(app).post('/api/orders').send({ ...validOrder(items), phone }).expect(201)).body.id as number;

const setStatus = (id: number, status: string) =>
  request(app).patch(`/api/admin/orders/${id}/status`).set(auth).send({ status });

beforeEach(async () => {
  await resetOrders(pool);
  await setProduct(1, 50, 100);
  await setProduct(3, 50, 100);
});

describe('bảo vệ API quản trị', () => {
  test('thiếu token: 401', async () => {
    await request(app).get('/api/admin/summary').expect(401);
  });
  test('sai token: 401', async () => {
    await request(app).get('/api/admin/summary').set('Authorization', 'Bearer sai-roi-sai-roi-sai-roi').expect(401);
  });
  test('đúng token: 200', async () => {
    await request(app).get('/api/admin/me').set(auth).expect(200, { ok: true });
  });
  test('ADMIN_TOKEN trống: API quản trị tắt (404), kể cả khi gửi token', async () => {
    const off = createApp(pool, undefined, { adminToken: '' });
    await request(off).get('/api/admin/summary').set('Authorization', 'Bearer ').expect(404);
    await request(off).get('/api/admin/summary').set(auth).expect(404);
  });
});

describe('đơn hàng', () => {
  test('danh sách lọc theo trạng thái và SĐT', async () => {
    const a = await placeOrder([{ productId: 1, quantity: 1 }], '0901111111');
    await placeOrder([{ productId: 3, quantity: 2 }], '0902222222');
    await setStatus(a, 'confirmed').expect(200);

    const all = await request(app).get('/api/admin/orders').set(auth).expect(200);
    assert.equal(all.body.total, 2);

    const confirmed = await request(app).get('/api/admin/orders?status=confirmed').set(auth).expect(200);
    assert.deepEqual(confirmed.body.items.map((o: { id: number }) => o.id), [a]);

    const byPhone = await request(app).get('/api/admin/orders?phone=0902222222').set(auth).expect(200);
    assert.equal(byPhone.body.total, 1);
    assert.equal(byPhone.body.items[0].itemCount, 2);

    await request(app).get('/api/admin/orders?status=shiping').set(auth).expect(400);
  });

  test('chi tiết đơn giữ unit_price lúc mua dù giá sản phẩm đổi sau đó', async () => {
    const id = await placeOrder([{ productId: 1, quantity: 2 }]);
    const oldPrice = (await product(1)).price;
    await pool.query('UPDATE products SET price = price + 1000 WHERE id = 1');
    try {
      const res = await request(app).get(`/api/admin/orders/${id}`).set(auth).expect(200);
      assert.equal(res.body.items[0].unitPrice, oldPrice);
      assert.equal(res.body.total, oldPrice * 2);
      assert.equal(res.body.phone, '0901234567');
    } finally {
      await pool.query('UPDATE products SET price = price - 1000 WHERE id = 1');
    }
  });

  test('đi hết vòng đời pending -> confirmed -> shipping -> completed', async () => {
    const id = await placeOrder([{ productId: 1, quantity: 1 }]);
    for (const s of ['confirmed', 'shipping', 'completed']) {
      const res = await setStatus(id, s).expect(200);
      assert.equal(res.body.status, s);
    }
    // Đã hoàn thành thì không huỷ được nữa.
    const res = await setStatus(id, 'cancelled').expect(409);
    assert.deepEqual(res.body.details, { from: 'completed', allowed: [] });
  });

  test('không cho nhảy cóc hoặc quay lui trạng thái', async () => {
    const id = await placeOrder([{ productId: 1, quantity: 1 }]);
    await setStatus(id, 'shipping').expect(409);
    await setStatus(id, 'confirmed').expect(200);
    await setStatus(id, 'pending').expect(409);
  });

  test('huỷ đơn: hoàn tồn kho, giảm số đã bán', async () => {
    const id = await placeOrder([{ productId: 1, quantity: 2 }, { productId: 3, quantity: 3 }]);
    assert.equal((await product(1)).stock, 48);
    await setStatus(id, 'confirmed').expect(200);

    const res = await setStatus(id, 'cancelled').expect(200);
    assert.equal(res.body.status, 'cancelled');
    assert.equal((await product(1)).stock, 50);
    assert.equal((await product(1)).sold, 100);
    assert.equal((await product(3)).stock, 50);
    assert.equal((await product(3)).sold, 100);
  });

  test('2 admin huỷ cùng lúc: chỉ hoàn kho 1 lần', async () => {
    const id = await placeOrder([{ productId: 1, quantity: 5 }]);
    const results = await Promise.all([setStatus(id, 'cancelled'), setStatus(id, 'cancelled')]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    assert.equal((await product(1)).stock, 50);
  });

  test('đơn không tồn tại: 404', async () => {
    await setStatus(999999, 'confirmed').expect(404);
    await request(app).get('/api/admin/orders/999999').set(auth).expect(404);
  });
});

describe('sản phẩm', () => {
  test('danh sách có tìm kiếm', async () => {
    const res = await request(app).get('/api/admin/products?q=son&limit=5').set(auth).expect(200);
    assert.ok(res.body.total > 0);
    assert.ok(res.body.items.length <= 5);
    assert.ok('stock' in res.body.items[0] && 'brandName' in res.body.items[0]);
  });

  test('sửa giá, giá cũ, tồn kho, flash sale', async () => {
    const before = await product(3);
    try {
      const res = await request(app).patch('/api/admin/products/3').set(auth)
        .send({ price: 90000, oldPrice: 120000, stock: 70, expectedStock: 50, isFlashSale: true })
        .expect(200);
      assert.equal(res.body.price, 90000);
      assert.equal(res.body.oldPrice, 120000);
      assert.equal(res.body.stock, 70);
      assert.equal(res.body.isFlashSale, true);

      // oldPrice: null = bỏ giá gạch ngang; các trường khác giữ nguyên.
      const res2 = await request(app).patch('/api/admin/products/3').set(auth).send({ oldPrice: null }).expect(200);
      assert.equal(res2.body.oldPrice, null);
      assert.equal(res2.body.price, 90000);
    } finally {
      await pool.query('UPDATE products SET price = $2, old_price = $3, is_flash_sale = $4 WHERE id = $1',
        [3, before.price, before.old_price, before.is_flash_sale]);
    }
  });

  test('vi phạm ràng buộc CHECK: 400 với thông báo dễ hiểu, không đổi gì', async () => {
    const before = await product(1);
    const res = await request(app).patch('/api/admin/products/1').set(auth)
      .send({ price: 500000, oldPrice: 100000 }).expect(400);
    assert.equal(res.body.error, 'Giá gốc phải lớn hơn hoặc bằng giá bán');
    assert.deepEqual(await product(1), before);

    await request(app).patch('/api/admin/products/1').set(auth).send({ price: -1 }).expect(400);
    await request(app).patch('/api/admin/products/1').set(auth).send({ price: 1.5 }).expect(400);
    await request(app).patch('/api/admin/products/1').set(auth).send({}).expect(400);
    await request(app).patch('/api/admin/products/1').set(auth).send({ sold: 0 }).expect(400); // trường lạ
  });

  test('sửa tồn kho mà thiếu expectedStock: 400', async () => {
    await request(app).patch('/api/admin/products/1').set(auth).send({ stock: 10 }).expect(400);
  });

  test('tồn kho vừa bị khách mua mất: 409, không ghi đè', async () => {
    await placeOrder([{ productId: 1, quantity: 2 }]); // 50 -> 48
    const res = await request(app).patch('/api/admin/products/1').set(auth)
      .send({ stock: 60, expectedStock: 50 }).expect(409);
    assert.equal(res.body.details.currentStock, 48);
    assert.equal((await product(1)).stock, 48);
  });

  test('sản phẩm không tồn tại: 404', async () => {
    await request(app).patch('/api/admin/products/999999').set(auth).send({ isFlashSale: true }).expect(404);
  });
});

describe('tổng quan', () => {
  test('đếm đơn theo trạng thái, doanh thu đơn hoàn thành, sản phẩm sắp hết', async () => {
    const a = await placeOrder([{ productId: 1, quantity: 1 }]);
    const b = await placeOrder([{ productId: 3, quantity: 1 }]);
    await placeOrder([{ productId: 3, quantity: 1 }]);
    for (const s of ['confirmed', 'shipping', 'completed']) await setStatus(a, s).expect(200);
    await setStatus(b, 'cancelled').expect(200);
    await setProduct(1, 2, 100);

    const res = await request(app).get('/api/admin/summary?lowStock=5').set(auth).expect(200);
    assert.deepEqual(res.body.ordersByStatus, { pending: 1, confirmed: 0, shipping: 0, completed: 1, cancelled: 1 });
    assert.equal(res.body.totalOrders, 3);
    assert.equal(res.body.revenueCompleted, 189000);
    assert.ok(res.body.lowStockProducts.some((p: { id: number; stock: number }) => p.id === 1 && p.stock === 2));
    assert.ok(res.body.lowStockProducts.every((p: { stock: number }) => p.stock <= 5));
  });
});

describe('metrics và log', () => {
  test('metrics ghi route quản trị theo mẫu, không theo id thật', async () => {
    await request(app).get('/api/admin/orders/999999').set(auth);
    const res = await request(app).get('/metrics').expect(200);
    assert.match(res.text, /route="\/api\/admin\/orders\/:id",status="404"/);
  });
});

describe('lọc sản phẩm', () => {
  const ids = async (qs: string) => {
    const res = await request(app).get(`/api/admin/products?limit=100&${qs}`).set(auth).expect(200);
    return res.body.items as { id: number; stock: number; isFlashSale: boolean; brandName: string }[];
  };

  test('theo tồn kho: hết hàng, sắp hết (1..10), còn nhiều', async () => {
    await setProduct(1, 0, 100);
    await setProduct(3, 5, 100);
    const out = await ids('stock=out');
    assert.ok(out.some(p => p.id === 1) && out.every(p => p.stock === 0));
    const low = await ids('stock=low');
    assert.ok(low.some(p => p.id === 3) && low.every(p => p.stock >= 1 && p.stock <= 10));
    assert.ok((await ids('stock=in')).every(p => p.stock > 10));
  });

  test('theo flash sale và thương hiệu', async () => {
    const flash = await ids('flash=true');
    assert.ok(flash.length > 0 && flash.every(p => p.isFlashSale));
    assert.ok((await ids('flash=false')).every(p => !p.isFlashSale));
    const brand2 = await ids('brand=2');
    assert.ok(brand2.length > 0 && brand2.every(p => p.brandName === 'VELVET KISS'));
  });

  test('theo danh mục: gồm cả danh mục con, khớp với số đếm trong DB', async () => {
    const got = await ids('category=son-moi');
    const { rows: [{ n }] } = await pool.query(
      `WITH RECURSIVE t AS (SELECT id FROM categories WHERE slug = 'son-moi'
         UNION ALL SELECT c.id FROM categories c JOIN t ON c.parent_id = t.id)
       SELECT count(*)::int AS n FROM products WHERE category_id IN (SELECT id FROM t)`);
    assert.ok(n > 0);
    assert.equal(got.length, n);
  });

  test('kết hợp nhiều bộ lọc, giá trị sai: 400', async () => {
    assert.ok((await ids('flash=true&brand=2&q=son')).every(p => p.isFlashSale && p.brandName === 'VELVET KISS'));
    await request(app).get('/api/admin/products?stock=abc').set(auth).expect(400);
  });
});

describe('lọc đơn theo ngày (giờ Việt Nam)', () => {
  test('ngày đặt tính theo giờ VN, lấy cả ngày đầu và cuối', async () => {
    const a = await placeOrder([{ productId: 1, quantity: 1 }]);
    const b = await placeOrder([{ productId: 3, quantity: 1 }]);
    // 23:30 ngày 10/01 giờ VN = 16:30 UTC cùng ngày: vẫn là "ngày 10".
    await pool.query(`UPDATE orders SET created_at = '2026-01-10 23:30+07' WHERE id = $1`, [a]);
    // 00:10 ngày 11/01 giờ VN = 17:10 UTC ngày 10: theo giờ VN là "ngày 11".
    await pool.query(`UPDATE orders SET created_at = '2026-01-11 00:10+07' WHERE id = $1`, [b]);

    const list = async (qs: string) =>
      (await request(app).get(`/api/admin/orders?${qs}`).set(auth).expect(200)).body.items.map((o: { id: number }) => o.id);
    assert.deepEqual(await list('from=2026-01-10&to=2026-01-10'), [a]);
    assert.deepEqual(await list('from=2026-01-11&to=2026-01-11'), [b]);
    assert.deepEqual((await list('from=2026-01-10&to=2026-01-11')).sort(), [a, b].sort());
    assert.deepEqual(await list('to=2026-01-09'), []);
  });

  test('ngày sai hoặc bắt đầu sau kết thúc: 400', async () => {
    await request(app).get('/api/admin/orders?from=2026-13-40').set(auth).expect(400);
    await request(app).get('/api/admin/orders?from=2026-02-01&to=2026-01-01').set(auth).expect(400);
  });
});

describe('thêm sản phẩm', () => {
  // Tên riêng cho mỗi lần chạy, xoá sau khi test xong: không để rác trong DB test.
  const NAME = `TEST sản phẩm mới ${Date.now()}`;
  const valid = { categoryId: 11, brandId: 2, name: NAME, emoji: '💄', price: 150000, oldPrice: 200000, stock: 30, isFlashSale: true };
  after(async () => { await pool.query(`DELETE FROM products WHERE name LIKE 'TEST sản phẩm mới %'`); });

  test('thành công: 201, sold = 0, khách xem được ngay', async () => {
    const res = await request(app).post('/api/admin/products').set(auth).send(valid).expect(201);
    assert.equal(res.body.name, NAME);
    assert.equal(res.body.price, 150000);
    assert.equal(res.body.oldPrice, 200000);
    assert.equal(res.body.stock, 30);
    assert.equal(res.body.sold, 0);
    assert.equal(res.body.isFlashSale, true);
    assert.equal(res.body.brandName, 'VELVET KISS');
    const pub = await request(app).get(`/api/products/${res.body.id}`).expect(200);
    assert.equal(pub.body.name, NAME);
  });

  test('trùng tên trong cùng thương hiệu: 409', async () => {
    await request(app).post('/api/admin/products').set(auth).send({ ...valid, name: `${NAME} B` }).expect(201);
    const res = await request(app).post('/api/admin/products').set(auth).send({ ...valid, name: `${NAME} B` }).expect(409);
    assert.match(res.body.error, /cùng tên/);
  });

  test('dữ liệu sai: 400 kèm lý do', async () => {
    const bad = async (patch: object) =>
      (await request(app).post('/api/admin/products').set(auth).send({ ...valid, name: `${NAME} X`, ...patch }).expect(400)).body;
    assert.match(JSON.stringify(await bad({ oldPrice: 100000 })), /Giá gốc/);
    assert.match((await bad({ categoryId: 999999 })).error, /không tồn tại/);
    assert.match((await bad({ brandId: 999999 })).error, /không tồn tại/);
    assert.match(JSON.stringify(await bad({ imageUrl: 'http://x.com/a.jpg' })), /https/);
    await bad({ price: 1.5 });
    await bad({ stock: -1 });
    await bad({ name: '   ' });
    await bad({ sold: 999 }); // trường lạ (tự đặt số đã bán) bị từ chối
  });

  test('không có mã quản trị: 401', async () => {
    await request(app).post('/api/admin/products').send(valid).expect(401);
  });
});
