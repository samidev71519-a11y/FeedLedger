import { applyAction, emptyLedger, LedgerError, summarizeDay, today } from '../ledger.mjs';
import { loadLedger, saveLedger } from './storage.mjs';
import { pageForPath } from '../public/routes.mjs';

const responseHeaders = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin'
};

function json(body, status = 200, extra = {}) {
  return Response.json(body, { status, headers: { ...responseHeaders, ...extra } });
}

function signedInUser(request) {
  const id = request.headers.get('oai-authenticated-user-id');
  if (!id) return null;
  let display = request.headers.get('oai-authenticated-user-full-name');
  if (display && request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { display = decodeURIComponent(display); } catch { display = null; }
  }
  return { id, name: display?.trim().slice(0, 100) || 'حساب الإدارة' };
}

async function readAction(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') throw new LedgerError('صيغة الطلب غير صالحة.');
  const input = request.body?.getReader();
  if (!input) throw new LedgerError('صيغة الطلب غير صالحة.');
  let size = 0;
  let data = '';
  const decoder = new TextDecoder();
  while (true) {
    const part = await input.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 65_536) {
      await input.cancel();
      throw new LedgerError('الطلب أكبر من الحد المسموح.');
    }
    data += decoder.decode(part.value, { stream: true });
  }
  try {
    const body = JSON.parse(data + decoder.decode());
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch { throw new LedgerError('تعذّر قراءة الطلب.'); }
}

export function makeWorker(assets) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      const { pathname } = url;
      const user = signedInUser(request);
      const read = request.method === 'GET';
      const assetPath = pageForPath(pathname) ? '/' : pathname;
      if (read && Object.hasOwn(assets, assetPath)) {
        const [content, mime] = assets[assetPath];
        return new Response(content, { headers: { ...responseHeaders, 'Content-Type': `${mime}; charset=utf-8` } });
      }
      if (!user) return json({ error: 'سجّل الدخول بحساب ChatGPT.' }, 401);
      if (read && pathname === '/api/session') return json({ account: user.name, hosted: true, today: today() });
      try {
        const db = env.DB.withSession('first-primary');
        if (read && ['/api/ledger', '/api/backup', '/api/day'].includes(pathname)) {
          const { ledger } = await loadLedger(db, user.id, emptyLedger);
          if (pathname === '/api/day') {
            const date = url.searchParams.get('date');
            return json(ledger.closures[date]?.summary ?? summarizeDay(ledger, date));
          }
          const headers = pathname === '/api/backup' ? { 'Content-Disposition': `attachment; filename="feedledger-${today()}.json"` } : {};
          return json({ ledger, today: today() }, 200, headers);
        }
        if (request.method === 'POST' && pathname === '/api/action') {
          if (request.headers.get('origin') !== url.origin) return json({ error: 'مصدر الطلب غير مسموح.' }, 403);
          const action = await readAction(request);
          for (let attempt = 0; attempt < 3; attempt++) {
            const snapshot = await loadLedger(db, user.id, emptyLedger);
            const record = applyAction(snapshot.ledger, action, user.name);
            if (await saveLedger(db, user.id, snapshot)) return json({ ledger: snapshot.ledger, record }, 201);
          }
          return json({ error: 'تزامن الحفظ مع تعديل آخر. حاول مرة أخرى.' }, 409);
        }
        return json({ error: 'الصفحة غير موجودة.' }, 404);
      } catch (error) {
        if (error instanceof LedgerError) return json({ error: error.message }, 400);
        console.error(error);
        return json({ error: 'حدث خطأ أثناء حفظ البيانات أو قراءتها.' }, 500);
      }
    }
  };
}
