import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import type { Express } from 'express';
import type pg from 'pg';
import { resetUsers, setupTestDb, validOrder } from './helpers.ts';

let app: Express;
let pool: pg.Pool;

before(async () => ({ app, pool } = await setupTestDb()));
after(async () => pool.end());
beforeEach(async () => {
  await resetUsers(pool);
  await pool.query('UPDATE products SET stock = 50 WHERE id IN (1, 3)');
});

const account = { fullName: 'Nguyễn Thị Lan', phone: '0901234567', password: 'matkhau-an-toan' };
// agent giữ cookie giữa các request, giống một trình duyệt.
const registered = async () => {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send(account).expect(201);
  return agent;
};
const sessionCookie = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).find(c => c.startsWith('glowie_session='));

describe('đăng ký', () => {
  test('thành công: trả user, đặt cookie httpOnly, đã đăng nhập luôn', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send(account).expect(201);
    assert.deepEqual(res.body.user, { id: 1, phone: account.phone, fullName: account.fullName });

    const cookie = sessionCookie(res)!;
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.doesNotMatch(cookie, /Secure/); // COOKIE_SECURE mặc định false (đang chạy HTTP)

    const me = await agent.get('/api/auth/me').expect(200);
    assert.equal(me.body.user.phone, account.phone);
  });

  test('mật khẩu không lưu dạng thô, phiên chỉ lưu bản băm', async () => {
    const res = await request(app).post('/api/auth/register').send(account).expect(201);
    const { rows: [u] } = await pool.query('SELECT password_hash FROM users');
    assert.match(u.password_hash, /^scrypt\$/);
    assert.ok(!u.password_hash.includes(account.password));

    const token = sessionCookie(res)!.split(';')[0].split('=')[1];
    const { rows: [s] } = await pool.query('SELECT token_hash FROM sessions');
    assert.notEqual(s.token_hash, token);
    assert.equal(s.token_hash.length, 64);
  });

  test('SĐT đã có tài khoản: 409', async () => {
    await request(app).post('/api/auth/register').send(account).expect(201);
    const res = await request(app).post('/api/auth/register').send({ ...account, fullName: 'Người khác' }).expect(409);
    assert.match(res.body.error, /đã có tài khoản/);
  });

  test('2 người đăng ký cùng SĐT cùng lúc: chỉ 1 thành công', async () => {
    const results = await Promise.all([1, 2].map(() => request(app).post('/api/auth/register').send(account)));
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n, 1);
  });

  test('dữ liệu sai: 400', async () => {
    await request(app).post('/api/auth/register').send({ ...account, password: 'ngan' }).expect(400);
    await request(app).post('/api/auth/register').send({ ...account, phone: '12345' }).expect(400);
    await request(app).post('/api/auth/register').send({ ...account, fullName: '  ' }).expect(400);
  });
});

describe('đăng nhập / đăng xuất', () => {
  test('đúng mật khẩu: đăng nhập được', async () => {
    await request(app).post('/api/auth/register').send(account).expect(201);
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ phone: account.phone, password: account.password }).expect(200);
    assert.equal(res.body.user.fullName, account.fullName);
    assert.equal((await agent.get('/api/auth/me')).body.user.id, 1);
  });

  test('sai mật khẩu và SĐT chưa đăng ký: cùng 401, cùng thông báo', async () => {
    await request(app).post('/api/auth/register').send(account).expect(201);
    const wrong = await request(app).post('/api/auth/login').send({ phone: account.phone, password: 'sai-mat-khau' }).expect(401);
    const unknown = await request(app).post('/api/auth/login').send({ phone: '0999999999', password: 'sai-mat-khau' }).expect(401);
    assert.equal(wrong.body.error, unknown.body.error);
    assert.equal(sessionCookie(wrong), undefined);
  });

  test('đăng xuất: xoá phiên trong DB, cookie cũ hết tác dụng', async () => {
    const agent = await registered();
    const login = await request(app).post('/api/auth/login').send({ phone: account.phone, password: account.password });
    const oldCookie = sessionCookie(login)!.split(';')[0];

    await request(app).post('/api/auth/logout').set('Cookie', oldCookie).expect(204);
    const me = await request(app).get('/api/auth/me').set('Cookie', oldCookie).expect(200);
    assert.equal(me.body.user, null);
    // Phiên khác (thiết bị khác) vẫn còn.
    assert.notEqual((await agent.get('/api/auth/me')).body.user, null);
  });

  test('phiên hết hạn: coi như chưa đăng nhập', async () => {
    const agent = await registered();
    await pool.query(`UPDATE sessions SET created_at = now() - interval '2 days', expires_at = now() - interval '1 day'`);
    assert.equal((await agent.get('/api/auth/me')).body.user, null);
    await agent.get('/api/me/orders').expect(401);
  });

  test('chưa đăng nhập: me trả user null (200), cookie rác bị bỏ qua', async () => {
    assert.equal((await request(app).get('/api/auth/me').expect(200)).body.user, null);
    await request(app).get('/api/auth/me').set('Cookie', 'glowie_session=abc; other=1').expect(200);
  });
});

describe('đơn hàng gắn với tài khoản', () => {
  test('đã đăng nhập: đơn có user_id, hiện trong Đơn hàng của tôi', async () => {
    const agent = await registered();
    // Giao cho người khác (SĐT khác): vẫn là đơn của tài khoản này.
    const order = await agent.post('/api/orders')
      .send({ ...validOrder([{ productId: 1, quantity: 2 }]), phone: '0912345678', customerName: 'Mẹ' })
      .expect(201);

    const { rows: [o] } = await pool.query('SELECT user_id FROM orders WHERE id = $1', [order.body.id]);
    assert.equal(o.user_id, 1);

    const mine = await agent.get('/api/me/orders').expect(200);
    assert.equal(mine.body.total, 1);
    assert.equal(mine.body.items[0].id, order.body.id);
    assert.equal(mine.body.items[0].items[0].quantity, 2);
  });

  test('khách vãng lai vẫn đặt được, user_id NULL, không lẫn vào đơn của người khác', async () => {
    const agent = await registered();
    const guest = await request(app).post('/api/orders').send(validOrder([{ productId: 3, quantity: 1 }])).expect(201);
    const { rows: [o] } = await pool.query('SELECT user_id FROM orders WHERE id = $1', [guest.body.id]);
    assert.equal(o.user_id, null);
    assert.equal((await agent.get('/api/me/orders')).body.total, 0);
  });

  test('chưa đăng nhập: Đơn hàng của tôi trả 401', async () => {
    await request(app).get('/api/me/orders').expect(401);
  });

  test('xoá tài khoản: đơn hàng vẫn còn, chỉ mất liên kết', async () => {
    const agent = await registered();
    const order = await agent.post('/api/orders').send(validOrder([{ productId: 1, quantity: 1 }])).expect(201);
    await pool.query('DELETE FROM users WHERE id = 1');
    const { rows: [o] } = await pool.query('SELECT user_id FROM orders WHERE id = $1', [order.body.id]);
    assert.equal(o.user_id, null);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n, 0);
  });
});
