import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');

async function moduleBody(file) {
  return (await read(file))
    .replace(/^import [^\r\n]+;\r?\n/gm, '')
    .replace(/^export \{[^\r\n]+\};\r?\n/gm, '')
    .replace(/^export (?=(?:async )?(?:function|class|const) )/gm, '');
}

const paths = {
  '/': ['index.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'],
  '/app.mjs': ['app.mjs', 'text/javascript'],
  '/routes.mjs': ['routes.mjs', 'text/javascript'],
  '/reports.mjs': ['reports.mjs', 'text/javascript']
};
const assets = {};
for (const [route, [file, contentType]] of Object.entries(paths)) assets[route] = [await read(`public/${file}`), contentType];

const source = `
const { dayReviewVersion, summarizeDay } = (() => {
${await moduleBody('public/reports.mjs')}
return { dayReviewVersion, summarizeDay };
})();
const { applyAction, emptyLedger, LedgerError, today } = (() => {
${await moduleBody('ledger.mjs')}
return { applyAction, emptyLedger, LedgerError, today };
})();
${await moduleBody('hosting/storage.mjs')}
${await moduleBody('public/routes.mjs')}
${await moduleBody('hosting/worker.mjs')}
const assets = ${JSON.stringify(assets)};
export default makeWorker(assets);
`;

const dist = new URL('dist/', root);
await mkdir(new URL('server/', dist), { recursive: true });
await mkdir(new URL('.openai/', dist), { recursive: true });
await writeFile(new URL('server/index.js', dist), source);
await cp(new URL('.openai/hosting.json', root), new URL('.openai/hosting.json', dist));
console.log(`Built ${fileURLToPath(new URL('server/index.js', dist))}`);
