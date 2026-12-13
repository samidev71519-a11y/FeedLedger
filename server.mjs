import { createServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, constants } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyAction, emptyLedger, LedgerError, summarizeDay, today } from './ledger.mjs';
import { pageForPath } from './public/routes.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = resolve(process.env.FEEDLEDGER_DATA_DIR || resolve(root, 'data'));
const file = resolve(dataDir, 'ledger.json');
const port = Number(process.env.FEEDLEDGER_PORT || 4173);
const host = '127.0.0.1';
const sessionLength = 12 * 60 * 60;
const sessions = new Map();
let loginFailures = 0;
let loginBlockedUntil = 0;
mkdirSync(dataDir, { recursive: true });
let database = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { account: null, ledger: emptyLedger() };

function save(next) {
  const temp = resolve(dataDir, `ledger-${randomBytes(8).toString('hex')}.tmp`);
  try {
    if (existsSync(file)) {
      const backups = resolve(dataDir, 'backups');
      mkdirSync(backups, { recursive: true });
      try { copyFileSync(file, resolve(backups, `before-${today()}.json`), constants.COPYFILE_EXCL); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
    }
    writeFileSync(temp, JSON.stringify(next, null, 2), { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
    database = next;
  } finally {
    if (existsSync(temp)) unlinkSync(temp);
  }
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') throw new LedgerError('صيغة الطلب غير صالحة.');
  let data = '';
  for await (const chunk of request) {
    data += chunk;
    if (data.length > 64_000) throw new LedgerError('الطلب أكبر من الحد المسموح.');
  }
  try {
    const body = JSON.parse(data);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch { throw new LedgerError('تعذّر قراءة الطلب.'); }
}

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/routes.mjs', ['routes.mjs', 'text/javascript']],
  ['/reports.mjs', ['reports.mjs', 'text/javascript']],
  ['/styles.css', ['styles.css', 'text/css']]
]);

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const localHosts = [`${host}:${port}`, `localhost:${port}`, `127.0.0.1`, 'localhost'];
  if (!localHosts.includes(request.headers.host)) return json(response, 403, { error: 'العنوان غير مسموح.' });
  const url = new URL(request.url, `http://${request.headers.host}`);
  const token = request.headers.cookie?.match(/(?:^|;\s*)feed_session=([0-9a-f]{64})(?:;|$)/)?.[1];
  const authenticated = token && sessions.get(token) > Date.now() && database.account;
  try {
    const assetPath = pageForPath(url.pathname) ? '/' : url.pathname;
    if (request.method === 'GET' && assets.has(assetPath)) {
      const [asset, mime] = assets.get(assetPath);
      response.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8` });
      return response.end(readFileSync(resolve(root, 'public', asset)));
    }
    if (request.method === 'GET' && url.pathname === '/api/session') {
      return json(response, 200, { setup: !database.account, account: authenticated ? database.account.username : null, today: today() });
    }
    if (request.method === 'POST') {
      if (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) return json(response, 403, { error: 'مصدر الطلب غير مسموح.' });
      const body = await readBody(request);
      if (['/api/setup', '/api/login'].includes(url.pathname)) {
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        if (url.pathname === '/api/setup') {
          if (database.account) return json(response, 409, { error: 'الحساب موجود. حدّث الصفحة لتسجيل الدخول.' });
          if (username.length < 2 || username.length > 60 || password.length < 8 || password.length > 128) throw new LedgerError('أدخل اسمًا من حرفين على الأقل وكلمة مرور من 8 إلى 128 حرفًا.');
          const salt = randomBytes(16).toString('hex');
          save({ ...database, account: { username, salt, hash: scryptSync(password, salt, 64).toString('hex') } });
        } else {
          if (loginBlockedUntil > Date.now()) return json(response, 429, { error: 'انتظر دقيقة قبل محاولة تسجيل الدخول مجددًا.' });
          const account = database.account;
          if (!account || password.length > 128 || account.username !== username
            || !timingSafeEqual(scryptSync(password, account.salt, 64), Buffer.from(account.hash, 'hex'))) {
            if (++loginFailures >= 5) { loginBlockedUntil = Date.now() + 60_000; loginFailures = 0; }
            return json(response, 401, { error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
          }
          loginFailures = 0;
        }
        for (const [key, expires] of sessions) if (expires <= Date.now()) sessions.delete(key);
        const session = randomBytes(32).toString('hex');
        sessions.set(session, Date.now() + sessionLength * 1000);
        response.setHeader('Set-Cookie', `feed_session=${session}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLength}`);
        return json(response, 200, { account: database.account.username, today: today() });
      }
      if (url.pathname === '/api/logout') {
        sessions.delete(token);
        response.setHeader('Set-Cookie', 'feed_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return json(response, 200, {});
      }
      if (url.pathname === '/api/action') {
        if (!authenticated || !(sessions.get(token) > Date.now())) return json(response, 401, { error: 'سجّل الدخول مجددًا.' });
        const ledger = structuredClone(database.ledger);
        const record = applyAction(ledger, body, database.account.username);
        save({ ...database, ledger });
        return json(response, 201, { ledger, record });
      }
    }
    if (request.method === 'GET' && ['/api/ledger', '/api/backup'].includes(url.pathname)) {
      if (!authenticated) return json(response, 401, { error: 'سجّل الدخول مجددًا.' });
      if (url.pathname === '/api/backup') response.setHeader('Content-Disposition', `attachment; filename="feedledger-${today()}.json"`);
      return json(response, 200, { ledger: database.ledger, today: today() });
    }
    if (request.method === 'GET' && url.pathname === '/api/day') {
      if (!authenticated) return json(response, 401, { error: 'سجّل الدخول مجددًا.' });
      const date = url.searchParams.get('date');
      return json(response, 200, database.ledger.closures[date]?.summary ?? summarizeDay(database.ledger, date));
    }
    return json(response, 404, { error: 'الصفحة غير موجودة.' });
  } catch (error) {
    if (error instanceof LedgerError) return json(response, 400, { error: error.message });
    console.error(error);
    return json(response, 500, { error: 'حدث خطأ أثناء حفظ البيانات أو قراءتها.' });
  }
});

server.listen(port, host, () => console.log(`FeedLedger is running at http://${host}:${port}`));
