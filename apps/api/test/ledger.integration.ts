import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

test('مسار يوم كامل في PostgreSQL مع تحصيل لاحق وإقفال دائم', async () => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url, 'Set TEST_DATABASE_URL to a freshly migrated, empty test database.');
  const database = new URL(url);
  assert.match(database.pathname, /test/i, 'Use a dedicated test database.');
  process.env.DATABASE_URL = url;

  async function start() {
    const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    return app;
  }

  let app = await start();
  let cookie = '';
  const request = async (path: string, body?: object, session = cookie) => fetch(await app.getUrl() + '/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { cookie: session, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const get = async (path: string) => {
    const response = await request(path);
    assert.equal(response.status, 200, await response.clone().text());
    return response.json();
  };
  const post = async (path: string, body: object, status = 201) => {
    const response = await request(path, body);
    assert.equal(response.status, status, await response.clone().text());
    return response.json();
  };
  const lossDay = '2026-01-10';
  const evenDay = '2026-01-11';
  const gainDay = '2026-01-12';
  const openDay = '2026-01-13';
  const action = (type: string, date: string, body: object = {}, status = 201) => post('/actions', { ...body, type, date }, status);
  const day = (date: string) => get('/day/' + date);
  const close = async (date: string) => action('close', date, { confirmed: true, expectedRevision: (await day(date)).revision });

  try {
    assert.equal((await request('/day')).status, 401);
    assert.deepEqual(await get('/auth/setup'), { required: true });
    const first = { username: 'admin', password: 'demo-password-1' };
    await post('/auth/setup', first);
    await post('/auth/setup', { ...first, username: 'another' }, 409);
    const rejected = await request('/auth/login', { ...first, password: 'bad-password' });
    assert.equal(rejected.status, 401);
    assert.equal(rejected.headers.get('set-cookie'), null);
    const login = await request('/auth/login', first);
    assert.equal(login.status, 200);
    const header = login.headers.get('set-cookie') ?? '';
    assert.match(header, /HttpOnly; SameSite=Strict/);
    cookie = header.split(';')[0];
    assert.equal((await get('/auth/session')).username, first.username);
    const second = { username: 'employee', password: 'demo-password-2' };
    assert.equal((await request('/auth/users', second, '')).status, 401);
    await post('/auth/users', second);
    const secondLogin = await request('/auth/login', second, '');
    assert.equal(secondLogin.status, 200);
    const secondCookie = (secondLogin.headers.get('set-cookie') ?? '').split(';')[0];
    assert.equal((await request('/day', undefined, secondCookie)).status, 200);
    assert.equal((await request('/auth/logout', {}, secondCookie)).status, 200);
    assert.equal((await request('/day', undefined, secondCookie)).status, 401);

    assert.deepEqual(await get('/accounts'), [], 'The test database must be empty.');
    assert.equal(await app.get(PrismaService).businessDay.count(), 0, 'The test database must have no business days.');
    const supplier = await post('/accounts', { name: 'مورد الوادي', role: 'supplier' });
    const customer = await post('/accounts', { name: 'مزرعة الوادي', role: 'customer' });

    await action('purchase', lossDay, { partyId: customer.id, quantity: '100', amount: '4000' }, 400);
    await action('purchase', lossDay, { partyId: supplier.id, quantity: '100', amount: '4000', payment: '4000.01' }, 400);
    const purchase = await action('purchase', lossDay, { partyId: supplier.id, quantity: '100', amount: '٤٠٠٠', payment: '1000', method: 'transfer' });
    assert.equal(purchase.balance, '300000');
    const cash = await action('cash', lossDay, { amount: '2000' });
    const stale = (await day(lossDay)).revision;
    const replacement = await action('cash', lossDay, { amount: '2500' });
    assert.equal(replacement.number, cash.number);
    assert.equal((await day(lossDay)).movements.filter((movement: { type: string }) => movement.type === 'cash').length, 1);
    const credit = await action('credit', lossDay, { partyId: customer.id, quantity: '٢٠', rate: '۵۰' });
    assert.equal(credit.amount, '100000');
    await action('expense', lossDay, { label: 'نقل القضب', amount: '100' });
    await action('close', lossDay, { confirmed: true, expectedRevision: stale }, 409);
    assert.deepEqual((await close(lossDay)).summary, {
      sales: '350000', cash: '250000', credit: '100000', purchases: '400000', expenses: '10000', net: '-60000', outcome: 'loss',
    });
    await action('cash', lossDay, { amount: '3000' }, 409);

    const collection = await action('settlement', evenDay, { partyId: customer.id, amount: '400', invoiceNumber: credit.number });
    assert.deepEqual(collection.applications, [{ invoiceNumber: credit.number, amount: '40000' }]);
    await action('settlement', evenDay, { partyId: supplier.id, amount: '500', invoiceNumber: purchase.number });
    assert.equal((await get('/accounts/' + customer.id)).balance, '60000');
    assert.equal((await get('/accounts/' + supplier.id)).balance, '250000');
    assert.equal((await day(evenDay)).summary.sales, '0');
    assert.equal((await day(evenDay)).summary.purchases, '0');
    assert.equal((await close(evenDay)).summary.outcome, 'even');

    const full = await action('purchase', gainDay, { partyId: supplier.id, quantity: '20', amount: '1000' });
    assert.equal(full.initialPaid, '100000');
    const updates = await Promise.all([
      action('cash', gainDay, { amount: '1800' }),
      action('cash', gainDay, { amount: '1800' }),
    ]);
    assert.equal(updates[0].number, updates[1].number);
    const revision = (await day(gainDay)).revision;
    const race = await Promise.all([
      request('/actions', { type: 'close', date: gainDay, confirmed: true, expectedRevision: revision }),
      request('/actions', { type: 'close', date: gainDay, confirmed: true, expectedRevision: revision }),
    ]);
    assert.deepEqual(race.map(response => response.status).sort(), [201, 409]);
    assert.equal((await day(gainDay)).summary.net, '80000');

    await action('cash', openDay, { amount: '149.98' });
    const fractional = await action('credit', openDay, { partyId: customer.id, quantity: '1.5', rate: '0.01' });
    assert.equal(fractional.amount, '2');
    const collections = await Promise.all([
      request('/actions', { type: 'settlement', date: openDay, partyId: customer.id, amount: '400', invoiceNumber: credit.number }),
      request('/actions', { type: 'settlement', date: openDay, partyId: customer.id, amount: '400', invoiceNumber: credit.number }),
    ]);
    assert.deepEqual(collections.map(response => response.status).sort(), [201, 400]);
    const open = await day(openDay);
    assert.equal(open.movements.filter((movement: { type: string }) => movement.type === 'collection').length, 1);
    const report = await get('/reports/2026-01');
    assert.equal(report.profits, '80000');
    assert.equal(report.losses, '60000');
    assert.equal(report.net, '20000');
    assert.equal(report.provisional, '15000');
    assert.deepEqual(report.closed.map((row: { date: string }) => row.date), [gainDay, evenDay, lossDay]);
    assert.deepEqual(report.open.map((row: { date: string }) => row.date), [openDay]);

    await app.close();
    app = await start();
    assert.equal((await get('/auth/session')).username, first.username);
    assert.deepEqual(await get('/reports/2026-01'), report);
    assert.equal((await get('/accounts/' + customer.id)).balance, '20002');
    assert.equal((await get('/accounts/' + supplier.id)).balance, '250000');
    assert.ok((await day(lossDay)).closedAt);
  } finally {
    await app.close();
  }
});
