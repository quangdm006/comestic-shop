import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import type { Express } from 'express';
import type pg from 'pg';
import { resetOrders, setupTestDb, validOrder } from './helpers.ts';

let app: Express;
let pool: pg.Pool;

before(async () => ({ app, pool } = await setupTestDb()));
after(async () => pool.end());

const product = async (id: number) =>
  (await pool.query('SELECT price, stock, sold FROM products WHERE id = $1', [id])).rows[0];
const setStock = (id: number, stock: number) =>
  pool.query('UPDATE products SET stock = $2 WHERE id = $1', [id, stock]);
const orderCount = async () => (await pool.query('SELECT count(*)::int AS n FROM orders')).rows[0].n;

beforeEach(async () => {
  await resetOrders(pool);
  await setStock(1, 50);
  await setStock(3, 50);
});

describe('đặt hàng', () => {
  test('thành công: tính tiền từ DB, trừ tồn kho, cộng đã bán', async () => {
    const before1 = await product(1);
    const res = await request(app).post('/api/orders')
      .send(validOrder([{ productId: 1, quantity: 2 }, { productId: 3, quantity: 1 }]))
      .expect(201);

    assert.equal(res.body.total, 189000 * 2 + 99000);
    assert.equal(res.body.status, 'pending');
    assert.equal(res.body.items.length, 2);

    const after1 = await product(1);
    assert.equal(after1.stock, before1.stock - 2);
    assert.equal(after1.sold, before1.sold + 2);
  });

  test('bỏ qua giá do frontend gửi lên', async () => {
    const body = { ...validOrder([{ productId: 1, quantity: 1 }]), total: 1 };
    (body.items[0] as Record<string, unknown>).price = 1;
    const res = await request(app).post('/api/orders').send(body).expect(201);
    assert.equal(res.body.total, 189000);
  });

  test('gộp các dòng trùng sản phẩm', async () => {
    const res = await request(app).post('/api/orders')
      .send(validOrder([{ productId: 1, quantity: 1 }, { productId: 1, quantity: 2 }]))
      .expect(201);
    assert.deepEqual(res.body.items.map((i: { quantity: number }) => i.quantity), [3]);
  });

  test('hết hàng: trả 409, ROLLBACK toàn bộ (không có đơn, tồn kho không đổi)', async () => {
    await setStock(1, 1);
    const res = await request(app).post('/api/orders')
      .send(validOrder([{ productId: 3, quantity: 1 }, { productId: 1, quantity: 2 }]))
      .expect(409);

    assert.match(res.body.error, /Không đủ hàng/);
    assert.deepEqual(res.body.details[0], {
      productId: 1, name: 'Son kem lì Velvet Kiss Matte Lip Tint #05 Rose Brick 4g', requested: 2, available: 1,
    });
    assert.equal(await orderCount(), 0);
    assert.equal((await product(1)).stock, 1);
    assert.equal((await product(3)).stock, 50); // sản phẩm còn hàng cũng không bị trừ
  });

  test('2 đơn cùng lúc tranh món cuối cùng: chỉ 1 đơn thành công', async () => {
    await setStock(1, 1);
    const send = () => request(app).post('/api/orders').send(validOrder([{ productId: 1, quantity: 1 }]));
    const results = await Promise.all([send(), send()]);

    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    assert.equal(await orderCount(), 1);
    assert.equal((await product(1)).stock, 0);
  });

  test('nhiều đơn đồng thời không làm tồn kho sai', async () => {
    await setStock(1, 5);
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app).post('/api/orders').send(validOrder([{ productId: 1, quantity: 1 }]))),
    );
    assert.equal(results.filter(r => r.status === 201).length, 5);
    assert.equal(results.filter(r => r.status === 409).length, 3);
    assert.equal((await product(1)).stock, 0);
  });

  test('sản phẩm không tồn tại trả 400', async () => {
    await request(app).post('/api/orders').send(validOrder([{ productId: 999999, quantity: 1 }])).expect(400);
    assert.equal(await orderCount(), 0);
  });

  test('dữ liệu sai trả 400 kèm từng lỗi', async () => {
    const res = await request(app).post('/api/orders')
      .send({ customerName: '', phone: '123', address: 'x', items: [] })
      .expect(400);
    assert.deepEqual(res.body.details.map((d: { field: string }) => d.field).sort(),
      ['address', 'customerName', 'items', 'phone']);
  });

  test('JSON sai cú pháp trả 400', async () => {
    await request(app).post('/api/orders').set('content-type', 'application/json').send('{bad').expect(400);
  });
});

describe('tra cứu đơn', () => {
  test('đúng mã đơn và SĐT thì xem được, sai SĐT trả 404', async () => {
    const created = await request(app).post('/api/orders')
      .send(validOrder([{ productId: 3, quantity: 2 }])).expect(201);
    const id = created.body.id;

    const res = await request(app).get(`/api/orders/${id}?phone=0901234567`).expect(200);
    assert.equal(res.body.items[0].quantity, 2);
    assert.equal(res.body.items[0].unitPrice, 99000);

    await request(app).get(`/api/orders/${id}?phone=0999999999`).expect(404);
    await request(app).get(`/api/orders/${id}`).expect(400);
  });

  test('unit_price giữ giá lúc mua khi sản phẩm đổi giá', async () => {
    const created = await request(app).post('/api/orders')
      .send(validOrder([{ productId: 3, quantity: 1 }])).expect(201);
    await pool.query('UPDATE products SET price = 120000 WHERE id = 3');
    try {
      const res = await request(app).get(`/api/orders/${created.body.id}?phone=0901234567`).expect(200);
      assert.equal(res.body.items[0].unitPrice, 99000);
    } finally {
      await pool.query('UPDATE products SET price = 99000 WHERE id = 3');
    }
  });
});
