import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { emptyLedger } from '../ledger.mjs';
import { loadLedger, saveLedger } from './storage.mjs';
import { makeWorker } from './worker.mjs';

const { DatabaseSync } = await import('node:sqlite').catch(() => ({}));
const sqliteRequired = { skip: !DatabaseSync && 'Requires Node.js with node:sqlite support.' };

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_feedledger.sql', import.meta.url), 'utf8'));
  const db = {
    withSession() { return db; },
    prepare(sql) {
      return { bind(...params) {
        return {
          all() { return { results: sqlite.prepare(sql).all(...params) }; },
          run() { return { meta: sqlite.prepare(sql).run(...params) }; }
        };
      } };
    },
    batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
  return db;
}

test('hosted edits use account-scoped rows and reject a stale write atomically', sqliteRequired, async () => {
  const db = database();
  const older = await loadLedger(db, 'owner-one', emptyLedger);
  const fresh = await loadLedger(db, 'owner-one', emptyLedger);
  fresh.ledger.products.push({ id: 'first', name: 'شعير' });
  older.ledger.products.push({ id: 'second', name: 'قمح' });
  assert.equal(await saveLedger(db, 'owner-one', fresh), true);
  assert.equal(await saveLedger(db, 'owner-one', older), false);
  assert.deepEqual((await loadLedger(db, 'owner-one', emptyLedger)).ledger.products, fresh.ledger.products);
  assert.deepEqual((await loadLedger(db, 'owner-two', emptyLedger)).ledger.products, []);
});

test('the hosted API checks identity and origin before persisting a signed-in edit', sqliteRequired, async () => {
  const db = database();
  const worker = makeWorker({});
  const site = 'https://feedledger.example';
  const request = (path, headers = {}, body) => worker.fetch(new Request(site + path, {
    method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body)
  }), { DB: db });
  const headers = { 'oai-authenticated-user-id': 'owner', 'content-type': 'application/json', origin: site };
  const item = { type: 'product', name: 'ذرة', unit: 'كيس' };
  assert.equal((await request('/api/ledger')).status, 401);
  assert.equal((await request('/api/action', { ...headers, origin: 'https://outside.example' }, item)).status, 403);
  assert.equal((await request('/api/action', headers, item)).status, 201);
  assert.equal((await (await request('/api/session', headers)).json()).hosted, true);
  assert.equal((await (await request('/api/ledger', headers)).json()).ledger.products[0].name, 'ذرة');
});

test('the hosted app serves the same app shell on direct desktop page links', sqliteRequired, async () => {
  const worker = makeWorker({ '/': ['<main>دفتر الأعلاف</main>', 'text/html'] });
  const db = database();
  const headers = { 'oai-authenticated-user-id': 'owner' };
  const request = path => worker.fetch(new Request('https://feedledger.example' + path, { headers }), { DB: db });
  for (const path of ['/sales', '/purchases', '/inventory', '/accounts', '/activity', '/reports', '/settings']) {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), '<main>دفتر الأعلاف</main>');
  }
  assert.equal((await request('/unknown-page')).status, 404);
});
