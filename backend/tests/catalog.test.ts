import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import request from 'supertest';
import type { Express } from 'express';
import type pg from 'pg';
import { setupTestDb } from './helpers.ts';

let app: Express;
let pool: pg.Pool;

before(async () => ({ app, pool } = await setupTestDb()));
after(async () => pool.end());

describe('health', () => {
  test('/healthz trả 200', async () => {
    await request(app).get('/healthz').expect(200, { status: 'ok' });
  });
  test('/readyz trả 200 khi kết nối được DB', async () => {
    await request(app).get('/readyz').expect(200, { status: 'ready' });
  });
  test('/metrics có metrics HTTP và pool DB', async () => {
    await request(app).get('/api/products/999999');
    const res = await request(app).get('/metrics').expect(200);
    assert.match(res.text, /http_requests_total\{method="GET",route="\/api\/products\/:id",status="404"\}/);
    assert.match(res.text, /db_pool_connections\{state="total"\}/);
  });
});

describe('danh mục và thương hiệu', () => {
  test('danh mục trả dạng cây 3 cấp', async () => {
    const res = await request(app).get('/api/categories').expect(200);
    assert.equal(res.body.length, 12);
    const makeup = res.body.find((c: { slug: string }) => c.slug === 'trang-diem');
    assert.deepEqual(makeup.children.map((g: { name: string }) => g.name), ['Trang điểm mặt', 'Trang điểm mắt']);
    assert.ok(makeup.children[0].children.length > 0);
  });
  test('thương hiệu', async () => {
    const res = await request(app).get('/api/brands').expect(200);
    assert.equal(res.body.length, 6);
  });
});

describe('sản phẩm', () => {
  test('phân trang', async () => {
    const res = await request(app).get('/api/products?limit=5&page=2').expect(200);
    assert.equal(res.body.items.length, 5);
    assert.equal(res.body.total, 20);
    assert.equal(res.body.totalPages, 4);
  });

  test('lọc theo danh mục và sắp xếp giá tăng dần', async () => {
    const res = await request(app).get('/api/products?category=son-moi&sort=price_asc').expect(200);
    assert.equal(res.body.total, 5);
    const prices = res.body.items.map((p: { price: number }) => p.price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
    assert.ok(res.body.items.every((p: { category: { slug: string } }) => p.category.slug === 'son-moi'));
  });

  test('tìm kiếm không dấu ra sản phẩm có dấu', async () => {
    const res = await request(app).get('/api/products?q=chong%20nang').expect(200);
    assert.equal(res.body.total, 1);
    assert.match(res.body.items[0].name, /chống nắng/);
  });

  test('tìm theo tên thương hiệu', async () => {
    const res = await request(app).get('/api/products?q=derma').expect(200);
    assert.ok(res.body.total >= 3);
  });

  test('ký tự % trong từ khoá không bị hiểu là "khớp tất cả"', async () => {
    const res = await request(app).get('/api/products?q=%25').expect(200);
    assert.equal(res.body.total, 0);
  });

  test('lọc theo khoảng giá', async () => {
    const res = await request(app).get('/api/products?minPrice=200000&maxPrice=300000&limit=50').expect(200);
    assert.ok(res.body.total > 0);
    assert.ok(res.body.items.every((p: { price: number }) => p.price >= 200000 && p.price <= 300000));
  });

  test('tham số sai trả 400', async () => {
    await request(app).get('/api/products?sort=abc').expect(400);
    await request(app).get('/api/products?limit=500').expect(400);
    await request(app).get('/api/products?minPrice=5&maxPrice=1').expect(400);
  });

  test('flash sale có 10 sản phẩm', async () => {
    const res = await request(app).get('/api/products/flash-sale').expect(200);
    assert.equal(res.body.length, 10);
    assert.ok(res.body.every((p: { isFlashSale: boolean }) => p.isFlashSale));
  });

  test('chi tiết sản phẩm, kèm thương hiệu và danh mục', async () => {
    const res = await request(app).get('/api/products/1').expect(200);
    assert.equal(res.body.brand.name, 'VELVET KISS');
    assert.equal(typeof res.body.rating, 'number');
    await request(app).get('/api/products/999999').expect(404);
    await request(app).get('/api/products/abc').expect(400);
  });
});

describe('ảnh sản phẩm', () => {
  test('seed điền imageUrl cho mọi sản phẩm', async () => {
    const res = await request(app).get('/api/products?limit=50').expect(200);
    for (const p of res.body.items) assert.match(p.imageUrl, /^\/images\/products\/[a-z0-9-]+\.jpg$/);
  });
  test('DB từ chối đường dẫn ảnh không an toàn', async () => {
    for (const bad of ['javascript:alert(1)', 'http://example.com/a.jpg']) {
      await assert.rejects(
        pool.query('UPDATE products SET image_url = $1 WHERE id = 1', [bad]),
        /products_image_url_check/,
      );
    }
  });
});
