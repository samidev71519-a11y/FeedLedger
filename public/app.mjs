import { summarizeDay } from './reports.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const notice = document.querySelector('#notice');
const icons = {
  logo: '<path d="M12 22V7m0 3C8 10 6 7 6 3c4 0 6 3 6 7Zm0 5c4 0 6-3 6-7-4 0-6 3-6 7Zm0 5c-4 0-6-3-6-7 4 0 6 3 6 7Z"/>',
  home: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  cart: '<path d="M3 4h2l2.4 11h11L21 7H6m2 12h.01m10 0h.01"/>',
  bag: '<path d="M5 8h14l1 13H4L5 8Zm4 2V6a3 3 0 0 1 6 0v4"/>',
  box: '<path d="m12 3 9 5v8l-9 5-9-5V8l9-5Zm0 9 9-4m-9 4-9-4m9 4v9M7.5 5.5l9 5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m2-15a3 3 0 0 1 0 6m1 2a5 5 0 0 1 3 5v2"/>',
  chart: '<path d="M4 4v16h16M8 15v-3m5 3V8m5 7V5"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  wallet: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18m-14 6h3"/>',
  trend: '<path d="m3 17 6-6 4 4 7-8m-5 0h5v5"/>',
  loss: '<path d="m3 7 6 6 4-4 7 8m-5 0h5v-5"/>',
  arrow: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  logout: '<path d="M10 4H5v16h5m3-8h8m-4-4 4 4-4 4"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm3 5h8m-8 4h8m-8 4h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
};
const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[key] + '</svg>';
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const currency = new Intl.NumberFormat('ar-SA-u-nu-latn', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantities = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 3 });
const dateFormat = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'full', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const cash = value => '<bdi>' + currency.format(value / 100) + '</bdi><small class="currency"> ر.س</small>';
const qty = value => '<bdi>' + quantities.format(value / 1000) + '</bdi>';
const signed = value => '<span class="' + (value < 0 ? 'negative' : value > 0 ? 'positive' : '') + '">' + cash(value) + '</span>';
const dateLabel = date => dateFormat.format(new Date(date + 'T12:00:00Z'));
const state = { ledger: null, account: null, today: '', date: '', month: '', page: 'dashboard', query: '', filter: '', menu: false, hosted: false };
const pages = {
  dashboard: ['لوحة اليوم', 'home'],
  sales: ['المبيعات', 'cart'],
  purchases: ['المشتريات', 'bag'],
  inventory: ['الأصناف والمخزون', 'box'],
  accounts: ['العملاء والموردون', 'users'],
  activity: ['سجل الحركة', 'history'],
  reports: ['الأرباح والتقارير', 'chart'],
  settings: ['الإعدادات', 'settings']
};
const labels = { sale: 'بيع', purchase: 'شراء', openingStock: 'مخزون افتتاحي', expense: 'مصروف', stockLoss: 'تالف', settlement: 'تسوية', openingDebt: 'رصيد افتتاحي', openingCash: 'رصيد الصندوق', return: 'مرتجع' };
const payments = { cash: 'نقدًا', transfer: 'تحويل', card: 'بطاقة' };
const invoiceTypes = ['sale', 'purchase', 'openingDebt'];
const party = id => state.ledger.parties.find(item => item.id === id);
const product = id => state.ledger.products.find(item => item.id === id);
const entry = id => state.ledger.entries.find(item => item.id === id);
const balance = item => item.total - item.returned - item.paid;
const closure = () => state.ledger.closures[state.date];
const currentDay = () => closure()?.summary ?? summarizeDay(state.ledger, state.date);
const dateEntries = () => state.ledger.entries.filter(item => item.date === state.date);
const typeLabel = item => item.type === 'settlement' ? (item.flow === 'received' ? 'تحصيل من عميل' : 'سداد لمورد') : labels[item.type];
const lineLabel = item => safe(product(item.productId)?.name ?? 'صنف');
const button = (label, iconName, action, style = 'secondary', attrs = '') =>
  '<button type="button" class="button ' + style + '" data-action="' + action + '" ' + attrs + '>' + (iconName ? icon(iconName) : '') + '<span>' + label + '</span></button>';
const pill = (label, tone = '') => '<span class="pill ' + tone + '">' + label + '</span>';
const empty = (label, symbol = 'receipt') => '<div class="empty"><span class="empty-icon">' + icon(symbol) + '</span><p>' + label + '</p></div>';
const table = (headers, rows, blank = 'لا توجد حركات مسجلة.') => rows.length
  ? '<div class="table-scroll"><table><thead><tr>' + headers.map(title => '<th scope="col">' + title + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'
  : empty(blank);
const panel = (title, action, body, extra = '') => '<section class="panel ' + extra + '"><div class="panel-head"><h2>' + title + '</h2>' + action + '</div>' + body + '</section>';
const statusPill = day => state.ledger.closures[day] ? pill('مقفل', 'mint') : pill('مفتوح', 'amber');
const invoiceLink = item => '<button class="text-button" data-action="detail" data-id="' + safe(item.id) + '">#' + item.number + '</button>';
const accountLink = item => item.partyId
  ? '<button class="text-button" data-action="statement" data-id="' + safe(item.partyId) + '">' + safe(party(item.partyId)?.name ?? '—') + '</button>'
  : '—';

async function api(path, body) {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function flash(message) {
  clearTimeout(flash.timer);
  notice.textContent = message;
  notice.hidden = false;
  flash.timer = setTimeout(() => { notice.hidden = true; }, 3600);
}

function brand() {
  return '<div class="brand"><span class="brand-icon">' + icon('logo') + '</span><div><strong>دفتر الأعلاف</strong><span dir="ltr">FeedLedger</span></div></div>';
}

function renderAuth(setup) {
  app.innerHTML = '<main class="auth-layout"><aside class="auth-brand">' + brand() +
    '<div><h1>حركة الأعلاف،<br>يومًا بيوم.</h1><p>تابع المبيعات والمخزون، واعرف نتيجة كل يوم عند الإقفال.</p></div><span class="auth-foot">دفتر الأعلاف · FeedLedger</span></aside><section class="auth-main"><form class="auth-form" data-form="' + (setup ? 'setup' : 'login') + '">' +
    '<span class="auth-icon">' + icon('lock') + '</span><h2>' + (setup ? 'إنشاء حساب الإدارة' : 'تسجيل الدخول') + '</h2>' +
    (setup ? '<p>أنشئ حسابك لبدء تسجيل حركة الأعلاف.</p>' : '') +
    field('اسم المستخدم', 'username', 'text', 'required minlength="2" maxlength="60" autocomplete="username"') +
    field('كلمة المرور', 'password', 'password', 'required maxlength="128" ' + (setup ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"')) +
    '<p class="error" role="alert" hidden></p><button class="button primary" type="submit">' + (setup ? 'إنشاء الحساب' : 'دخول') + icon('arrow') + '</button></form></section></main>';
}

function navigation(key) {
  return '<button class="nav-item' + (state.page === key ? ' active' : '') + '" data-action="page" data-page="' + key + '" ' +
    (state.page === key ? 'aria-current="page"' : '') + '>' + icon(pages[key][1]) + '<span>' + pages[key][0] + '</span></button>';
}

function dateControl() {
  return '<label class="date-control">' + icon('calendar') + '<span class="sr-only">تاريخ الحركة</span><input aria-label="تاريخ الحركة" type="date" data-control="date" value="' + state.date + '" max="' + state.today + '"></label>';
}

function render() {
  const [, pageIcon] = pages[state.page];
  const views = { dashboard, sales: () => invoices('sale'), purchases: () => invoices('purchase'), inventory, accounts, activity, reports, settings };
  app.innerHTML = '<div class="shell"><aside id="sidebar" class="sidebar' + (state.menu ? ' menu-open' : '') + '">' + brand() +
    '<nav aria-label="التنقل الرئيسي"><div class="nav-group"><span>المتابعة</span>' + ['dashboard', 'activity', 'reports'].map(navigation).join('') +
    '</div><div class="nav-group"><span>العمليات</span>' + ['sales', 'purchases', 'inventory', 'accounts'].map(navigation).join('') +
    '</div></nav><div class="sidebar-bottom">' + navigation('settings') +
    '<div class="profile"><span class="avatar">' + safe([...state.account][0]) + '</span><span><strong>' + safe(state.account) + '</strong><small>حساب الإدارة</small></span><button class="icon-button" title="تسجيل الخروج" aria-label="تسجيل الخروج" data-action="logout">' + icon('logout') +
    '</button></div></div></aside><div class="workspace"><header class="topbar"><div class="breadcrumb"><button data-action="menu" class="icon-button menu-button" aria-label="القائمة" aria-controls="sidebar" aria-expanded="' + state.menu + '">' + icon('menu') +
    '</button>' + icon(pageIcon) + '<span>' + pages[state.page][0] + '</span></div><span class="top-date">' + icon('calendar') + '<span>' + dateLabel(state.today) +
    '</span></span></header><main class="content" id="main">' + views[state.page]() + '</main><footer class="footer"><span>دفتر الأعلاف</span><span>توقيت الرياض</span></footer></div></div>';
  if (state.page === 'dashboard') drawWeek();
}

function heading(title, subtitle, actions = '') {
  return '<div class="page-heading"><div><h1>' + title + '</h1>' + (subtitle ? '<p>' + subtitle + '</p>' : '') + '</div><div class="heading-actions">' + actions + '</div></div>';
}

function metric(label, value, symbol, tone, description = '') {
  return '<article class="metric"><div class="metric-top"><span>' + label + '</span><span class="metric-icon ' + tone + '">' + icon(symbol) + '</span></div><strong>' + cash(value) +
    '</strong>' + (description ? '<small class="metric-note">' + description + '</small>' : '') + '</article>';
}

function dashboard() {
  const day = currentDay();
  const closed = closure();
  const open = !closed;
  const dayActions = dateControl() + (open ? button('إقفال اليوم', 'lock', 'closeDay', 'primary') : statusPill(state.date));
  const breakdown = [['صافي المبيعات', day.sales], ['تكلفة الأعلاف المباعة', day.costSold], ['المتبقي والتالف', day.waste + day.stockLoss], ['المصروفات', day.expenses]];
  const operations = open ? '<div class="quick-actions">' + button('بيع جديد', 'plus', 'form:sale', 'primary') +
    button('شراء جديد', 'bag', 'form:purchase') + button('تسجيل مصروف', 'wallet', 'form:expense') + button('تحصيل أو سداد', 'receipt', 'form:settlement') + '</div>' : '';
  return heading('لوحة اليوم', dateLabel(state.date), dayActions) + operations +
    '<div class="metric-grid">' + metric('صافي المبيعات', day.sales, 'cart', 'mint', 'النقد والآجل بعد المرتجعات') +
    metric('المشتريات', day.purchases, 'bag', 'sand', 'تكلفة مشتريات اليوم') +
    metric('المصروفات', day.expenses, 'wallet', 'rose', 'المصروفات المسجلة اليوم') +
    metric('تكلفة المتبقي', day.waste, 'box', 'amber', open ? 'تُسجّل خسارة عند الإقفال' : 'سُجّلت خسارة عند الإقفال') + '</div>' +
    '<div class="dashboard-columns"><section class="result-card"><div class="result-title"><span class="result-icon">' + icon(day.net < 0 ? 'loss' : 'trend') + '</span><div><h2>نتيجة اليوم</h2><p>' +
    (open ? 'مبدئية حتى إقفال اليوم' : 'النتيجة النهائية عند الإقفال') + '</p></div>' + (open ? pill('مفتوح', 'dark') : pill('مقفل', 'dark')) +
    '</div><div class="result-number ' + (day.net < 0 ? 'result-loss' : '') + '"><strong>' + cash(day.net) + '</strong><span>' +
    (day.net < 0 ? 'خسارة صافية' : day.net > 0 ? 'ربح صافٍ' : 'تعادل') + '</span></div><div class="result-breakdown">' +
    breakdown.map(([label, value]) => '<div><span>' + label + '</span><strong>' + cash(value) + '</strong></div>').join('') + '</div></section>' +
    panel('نتائج آخر 7 أيام', button('التقارير', 'arrow', 'page', 'plain', 'data-page="reports"'),
      '<div class="week-chart" id="week-chart" aria-label="الربح والخسارة خلال سبعة أيام"></div><div class="legend"><span><i></i>ربح</span><span><i></i>خسارة</span><span><i></i>يوم مفتوح</span></div>', 'chart-panel') + '</div>' +
    '<div class="dashboard-columns lower">' +
    panel('آخر حركات اليوم', button('عرض الكل', 'arrow', 'page', 'plain', 'data-page="activity"'), movementTable(dateEntries().slice(-5).reverse()), 'movements') +
    panel('المتبقي من الأعلاف', '', leftoverTable(day.leftovers, Boolean(closed))) + '</div>';
}

function drawWeek() {
  const host = document.querySelector('#week-chart');
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(state.date + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() - index);
    const key = date.toISOString().slice(0, 10);
    const closed = state.ledger.closures[key];
    const actual = closed || state.ledger.entries.some(item => item.date === key);
    return { key, label: key.slice(8), value: actual ? (closed?.summary ?? summarizeDay(state.ledger, key)).net : 0, closed, actual };
  });
  const maximum = Math.max(...week.map(day => Math.abs(day.value)), 1);
  host.innerHTML = week.map(day => {
    const level = Math.ceil(Math.abs(day.value) * 8 / maximum);
    const tone = !day.actual || day.value === 0 ? 'none' : day.value < 0 ? 'loss' : 'profit';
    const title = dateLabel(day.key) + ' · ' + currency.format(day.value / 100) + ' ر.س' + (day.actual && !day.closed ? ' · مبدئي' : '');
    return '<button class="chart-day" data-action="showDay" data-date="' + day.key + '" aria-label="' + safe(title) + '" title="' + safe(title) +
      '"><span class="bar-area"><span class="bar ' + tone + ' level-' + level + (day.actual && !day.closed ? ' provisional' : '') +
      '"></span></span><span>' + day.label + '</span></button>';
  }).join('');
}

function leftoverTable(leftovers, closed = false) {
  return table(['الصنف / المورد', 'الكمية', closed ? 'خسارة المتبقي' : 'تكلفة المتبقي'], leftovers.map(line => [
    '<strong>' + lineLabel(line) + '</strong><small class="cell-note">' + safe(party(line.partyId)?.name ?? 'مخزون افتتاحي') + ' · #' + line.invoice + '</small>',
    qty(line.quantity) + ' ' + safe(product(line.productId)?.unit), cash(line.cost)
  ]), 'لا توجد كميات متبقية لهذا اليوم.');
}

function movementTable(items) {
  return table(['العملية', 'الحساب / الوصف', 'القيمة', 'المستند'], items.map(item => [
    pill(typeLabel(item), item.type === 'sale' ? 'mint' : item.type === 'expense' ? 'rose' : ''), item.partyId ? accountLink(item) : safe(item.label || item.note || '—'), cash(item.total), invoiceLink(item)
  ]));
}

function invoices(type) {
  const sale = type === 'sale';
  const rows = dateEntries().filter(item => item.type === type).reverse();
  return heading(sale ? 'المبيعات' : 'المشتريات', dateLabel(state.date), dateControl() +
    (closure() ? statusPill(state.date) : button(sale ? 'بيع جديد' : 'شراء جديد', 'plus', 'form:' + type, 'primary'))) +
    panel(sale ? 'فواتير البيع' : 'فواتير الشراء', '', table(['الفاتورة', sale ? 'العميل' : 'المورد', 'الصافي', sale ? 'المقبوض' : 'المدفوع', 'المتبقي', sale ? 'مجمل الربح' : 'ربح الكميات المباعة'], rows.map(item => [
      invoiceLink(item), item.partyId ? accountLink(item) : 'عميل نقدي', cash(item.total - item.returned), cash(item.paid), cash(balance(item)),
      signed(sale ? saleProfit(item) : batchStats(item).profit)
    ]), sale ? 'لا توجد مبيعات في التاريخ المحدد.' : 'لا توجد مشتريات في التاريخ المحدد.'));
}

function inventory() {
  const day = currentDay();
  return heading('الأصناف والمخزون', dateLabel(state.date), dateControl() + button('إضافة صنف', 'plus', 'form:product', 'primary')) +
    panel(closure() ? 'الأصناف ورصيدها عند الإقفال' : 'الأصناف المتاحة للبيع اليوم',
      closure() ? statusPill(state.date) : '<div class="heading-actions">' + button('مخزون افتتاحي', 'plus', 'form:openingStock', 'plain') +
        button('تسجيل تالف', 'box', 'form:stockLoss', 'plain') + '</div>',
      table(['الصنف', 'الوحدة', closure() ? 'كمية سُجلت خسارة' : 'الكمية المتاحة', 'تكلفة الكمية'], state.ledger.products.map(item => {
        const lots = day.leftovers.filter(line => line.productId === item.id);
        return [safe(item.name), safe(item.unit), qty(lots.reduce((total, lot) => total + lot.quantity, 0)), cash(lots.reduce((total, lot) => total + lot.cost, 0))];
      }), 'أضف صنفًا قبل تسجيل أول دفعة شراء.')) + panel('تفاصيل الدفعات المتبقية', '', leftoverTable(day.leftovers, Boolean(closure())));
}

function accounts() {
  const list = state.ledger.parties.map(item => {
    const invoices = state.ledger.entries.filter(invoice => invoice.partyId === item.id && invoiceTypes.includes(invoice.type));
    return { ...item, total: invoices.reduce((sum, invoice) => sum + balance(invoice), 0),
      overdue: invoices.filter(invoice => invoice.dueDate && invoice.dueDate < state.today).reduce((sum, invoice) => sum + balance(invoice), 0) };
  });
  const sum = role => list.filter(item => item.role === role).reduce((total, item) => total + item.total, 0);
  const actions = button('إضافة عميل أو مورد', 'plus', 'form:party', 'primary') + button('رصيد افتتاحي', 'receipt', 'form:openingDebt') + button('تحصيل أو سداد', 'wallet', 'form:settlement');
  const group = (role, title) => panel(title, '', table(['الاسم', 'الهاتف', 'المتبقي', 'المتأخر', 'كشف الحساب'], list.filter(item => item.role === role).map(item => [
    safe(item.name), safe(item.phone || '—'), cash(item.total), cash(item.overdue), button('كشف الحساب', 'arrow', 'statement', 'plain', 'data-id="' + item.id + '"')
  ]), 'لا توجد حسابات مسجلة.'));
  return heading('العملاء والموردون', '', actions) + '<div class="metric-grid two">' +
    metric('إجمالي ما لك على العملاء', sum('customer'), 'users', 'mint') + metric('إجمالي ما عليك للموردين', sum('supplier'), 'bag', 'sand') +
    '</div>' + group('customer', 'العملاء') + group('supplier', 'الموردون');
}

function activity() {
  const query = state.query.trim().toLowerCase();
  const list = dateEntries().filter(item => (!state.filter || item.type === state.filter) &&
    (!query || [item.number, item.label, item.note, party(item.partyId)?.name, ...((item.items ?? []).map(line => product(line.productId)?.name))]
      .some(value => String(value ?? '').toLowerCase().includes(query)))).reverse();
  const filters = '<form class="filters" data-form="filter"><label>' + icon('search') + '<input name="query" aria-label="بحث في الحركة" placeholder="ابحث برقم المستند أو الاسم" value="' +
    safe(state.query) + '"></label><select name="type" aria-label="نوع الحركة"><option value="">كل العمليات</option>' +
    Object.entries(labels).map(([key, label]) => option(key, label, state.filter === key)).join('') + '</select><button class="button secondary">بحث</button></form>';
  const day = currentDay();
  const opening = state.ledger.entries.find(item => item.type === 'openingCash' && item.date <= state.date)?.total ?? 0;
  const cashBalance = state.ledger.entries.filter(item => item.date <= state.date && item.method === 'cash')
    .reduce((sum, item) => sum + (item.flow === 'received' ? item.payment : -item.payment), opening);
  return heading('سجل الحركة', dateLabel(state.date), dateControl() + (closure() ? statusPill(state.date) : button('تسجيل مصروف', 'plus', 'form:expense', 'primary'))) +
    '<div class="metric-grid three">' + metric('إجمالي المقبوضات', day.received, 'trend', 'mint') + metric('إجمالي المدفوعات', day.paid, 'loss', 'rose') +
    metric('رصيد الصندوق النقدي', cashBalance, 'wallet', 'sand') + '</div>' +
    panel('طرق الدفع', '', table(['طريقة الدفع', 'المقبوضات', 'المدفوعات'], Object.entries(day.cashByMethod).map(([key, values]) => [payments[key], cash(values.received), cash(values.paid)]))) +
    panel('جميع حركات اليوم', filters, movementTable(list));
}

function reports() {
  const dates = Array.from(new Set([...Object.keys(state.ledger.closures), ...state.ledger.entries.map(item => item.date)]))
    .filter(date => date.startsWith(state.month + '-')).sort().reverse();
  const charts = dates.map(date => ({ date, closed: state.ledger.closures[date], day: state.ledger.closures[date]?.summary ?? summarizeDay(state.ledger, date) }));
  const final = charts.filter(row => row.closed);
  const pending = charts.filter(row => !row.closed);
  const sum = (rows, key) => rows.reduce((total, item) => total + item.day[key], 0);
  return heading('الأرباح والتقارير', monthFormat.format(new Date(state.month + '-01T12:00:00Z')),
    '<label class="date-control">' + icon('calendar') + '<input type="month" aria-label="شهر التقرير" data-control="month" max="' + state.today.slice(0, 7) + '" value="' + state.month + '"></label>') +
    '<div class="metric-grid">' + metric('صافي نتائج الأيام المقفلة', sum(final, 'net'), 'trend', 'mint', final.length + ' يوم مقفل') +
    metric('خسارة المتبقي والتالف', sum(final, 'waste') + sum(final, 'stockLoss'), 'box', 'amber', 'الأيام المقفلة') +
    metric('مصروفات الأيام المقفلة', sum(final, 'expenses'), 'wallet', 'rose') +
    metric('نتيجة الأيام المفتوحة', sum(pending, 'net'), 'history', 'sand', pending.length + ' يوم بانتظار الإقفال') + '</div>' +
    panel('تفاصيل كل يوم', '', table(['اليوم', 'الحالة', 'صافي المبيعات', 'تكلفة المبيع', 'المتبقي والتالف', 'المصروفات', 'النتيجة'], charts.map(({date, day}) => [
      button(dateLabel(date), '', 'showDay', 'plain', 'data-date="' + date + '"'), statusPill(date), cash(day.sales), cash(day.costSold), cash(day.waste + day.stockLoss), cash(day.expenses), signed(day.net)
    ]), 'لا توجد حركات مسجلة في هذا الشهر.'));
}

function settings() {
  const opening = state.ledger.entries.find(item => item.type === 'openingCash');
  return heading('الإعدادات', '') + panel('النسخ الاحتياطي', '<a class="button primary" href="/api/backup" download>' + icon('download') +
    'تنزيل نسخة البيانات</a>', '<p class="panel-copy">تحتوي النسخة على الأصناف والحسابات والحركات ونتائج الإقفال.</p>') +
    panel('الأرصدة الافتتاحية', '', '<div class="settings-actions">' + button('مخزون افتتاحي', 'box', 'form:openingStock') +
    button('رصيد عميل أو مورد', 'users', 'form:openingDebt') + (opening ? '<span>رصيد الصندوق الافتتاحي ' + cash(opening.total) + '</span>' : button('رصيد الصندوق', 'wallet', 'form:openingCash')) + '</div>');
}

const option = (value, label, selected = false) => '<option value="' + safe(value) + '"' + (selected ? ' selected' : '') + '>' + safe(label) + '</option>';
const field = (label, key, type = 'text', attrs = '') => '<label class="field"><span>' + label + '</span><input name="' + key + '" type="' + type + '" ' + attrs + '></label>';
const select = (label, key, options, attrs = 'required') => '<label class="field"><span>' + label + '</span><select name="' + key + '" ' + attrs + '>' + options + '</select></label>';
const noteField = () => field('ملاحظات', 'note', 'text', 'maxlength="240"');
const moneyAttrs = 'min="0" max="1000000" step="0.01" inputmode="decimal"';
const quantityAttrs = 'required min="0.001" max="100000" step="0.001" inputmode="decimal"';
const methods = () => select('طريقة الدفع', 'method', Object.entries(payments).map(([key, label]) => option(key, label)).join(''));
const dateField = () => field('تاريخ الحركة', 'date', 'date', 'required max="' + state.today + '" value="' + state.date + '"');
const dueField = () => field('تاريخ الاستحقاق', 'dueDate', 'date');
const partyOptions = role => state.ledger.parties.filter(item => !role || item.role === role)
  .map(item => option(item.id, item.name + (!role ? ' · ' + (item.role === 'customer' ? 'عميل' : 'مورد') : ''))).join('');
const productOptions = () => state.ledger.products.map(item => option(item.id, item.name + ' · ' + item.unit)).join('');
const saleProfit = item => item.total - item.returned - item.items.reduce((sum, line) => sum + line.cost - line.returnedCost, 0);

function batchStats(invoice) {
  const ids = new Set(invoice.items.map(line => line.id));
  let profit = 0;
  let sold = 0;
  for (const sale of state.ledger.entries.filter(item => item.date === invoice.date && item.type === 'sale')) {
    for (const line of sale.items) {
      const total = line.total - line.returnedValue;
      const quantity = line.quantity - line.returnedQuantity;
      if (!quantity) continue;
      let allocated = 0;
      let previousRevenue = 0;
      for (const part of line.allocations) {
        allocated += part.quantity;
        const numerator = BigInt(total) * BigInt(allocated);
        const revenue = Number((numerator * 2n + BigInt(quantity)) / (BigInt(quantity) * 2n));
        if (ids.has(part.batchId)) {
          profit += revenue - previousRevenue - part.cost;
          sold += part.quantity;
        }
        previousRevenue = revenue;
      }
    }
  }
  return { profit, sold };
}

function modal(title, body, wide = false) {
  dialog.className = wide ? 'wide' : '';
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + title +
    '</h2><button class="icon-button" data-action="dismiss" aria-label="إغلاق النافذة">' + icon('close') +
    '</button></div><div class="dialog-body">' + body + '</div>';
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('input,select,button')?.focus();
}

function formBody(type, fields, submitLabel = 'حفظ العملية') {
  return '<form data-form="' + type + '" class="operation-form">' + fields + '<p class="error" role="alert" hidden></p>' +
    '<div class="form-actions"><button type="submit" class="button primary">' + submitLabel + '</button>' + button('رجوع', '', 'dismiss') + '</div></form>';
}

function invoiceRow(type) {
  return '<div class="invoice-row">' + select('الصنف', 'productId', option('', 'اختر الصنف') + productOptions()) +
    field('الكمية', 'quantity', 'number', quantityAttrs) +
    field(type === 'sale' ? 'سعر البيع' : 'تكلفة الوحدة', 'rate', 'number', 'required ' + moneyAttrs) +
    (type === 'sale' ? field('الخصم', 'discount', 'number', moneyAttrs + ' value="0"') : '') +
    '<button class="icon-button remove-line" type="button" data-action="removeLine" aria-label="حذف البند" title="حذف البند">' + icon('close') + '</button></div>';
}

function formDialog(type) {
  if (['sale', 'purchase', 'openingStock'].includes(type)) {
    if (!state.ledger.products.length) {
      return modal('أضف صنفًا أولًا', '<p>أضف الصنف ووحدة قياسه قبل تسجيل الكميات.</p>' + button('إضافة صنف', 'plus', 'form:product', 'primary'));
    }
    if (type === 'purchase' && !state.ledger.parties.some(item => item.role === 'supplier')) {
      return modal('أضف المورد أولًا', '<p>سجّل اسم المورد قبل إنشاء فاتورة الشراء.</p>' + button('إضافة مورد', 'plus', 'newSupplier', 'primary'));
    }
    const sale = type === 'sale';
    const title = sale ? 'فاتورة بيع جديدة' : type === 'purchase' ? 'فاتورة شراء جديدة' : 'إدخال مخزون افتتاحي';
    let fields = '<div class="form-grid">' + dateField();
    if (type !== 'openingStock') fields += select(sale ? 'العميل' : 'المورد', 'partyId',
      option('', sale ? 'عميل نقدي' : 'اختر المورد') + partyOptions(sale ? 'customer' : 'supplier'), sale ? '' : 'required');
    fields += '</div><div class="invoice-lines">' + invoiceRow(type) + '</div>' + button('إضافة بند', 'plus', 'addLine', 'plain') +
      '<div class="invoice-total"><span>إجمالي الفاتورة</span><strong data-invoice-total>' + cash(0) + '</strong></div>';
    if (type !== 'openingStock') fields += '<div class="form-grid">' +
      field(sale ? 'المقبوض الآن' : 'المدفوع الآن', 'payment', 'number', moneyAttrs + ' value="0"') + methods() + dueField() + noteField() +
      '</div>' + button('دفع كامل القيمة', 'check', 'payFull', 'plain') +
      '<p class="field-help">المبلغ غير المدفوع يُسجّل آجلًا على الحساب المحدد.</p>';
    else fields += noteField();
    return modal(title, formBody(type, fields), true);
  }
  const parties = option('', 'اختر الحساب') + partyOptions();
  const types = {
    product: ['إضافة صنف', field('اسم الصنف', 'name', 'text', 'required maxlength="120"') +
      field('وحدة القياس', 'unit', 'text', 'required maxlength="120" placeholder="كيس أو كيلو"')],
    party: ['إضافة عميل أو مورد', select('نوع الحساب', 'role', option('customer', 'عميل') + option('supplier', 'مورد')) +
      field('الاسم', 'name', 'text', 'required maxlength="120"') + field('الهاتف', 'phone', 'tel', 'maxlength="40"')],
    expense: ['تسجيل مصروف', dateField() + field('وصف المصروف', 'label', 'text', 'required maxlength="120"') +
      field('القيمة', 'amount', 'number', 'required ' + moneyAttrs) + methods() + noteField()],
    stockLoss: ['تسجيل تالف', dateField() + select('الصنف', 'productId', option('', 'اختر الصنف') + productOptions()) +
      field('كمية التالف', 'quantity', 'number', quantityAttrs) + field('السبب', 'note', 'text', 'required maxlength="120"')],
    settlement: ['تحصيل أو سداد', dateField() + select('الحساب', 'partyId', parties) +
      select('تخصيص الدفعة', 'invoiceId', option('', 'توزيع على أقدم الفواتير'), '') +
      field('قيمة الدفعة', 'amount', 'number', 'required ' + moneyAttrs) + methods() + noteField()],
    openingDebt: ['إدخال رصيد افتتاحي', dateField() + select('الحساب', 'partyId', parties) +
      field('الرصيد المستحق', 'amount', 'number', 'required ' + moneyAttrs) + dueField() + noteField()],
    openingCash: ['إدخال رصيد الصندوق', dateField() + field('الرصيد النقدي الافتتاحي', 'amount', 'number', 'required ' + moneyAttrs) + noteField()]
  };
  const [title, fields] = types[type];
  modal(title, formBody(type, '<div class="form-grid">' + fields + '</div>'));
}

function reviewClose() {
  const day = currentDay();
  const fields = '<div class="closing-date">' + icon('calendar') + '<strong>' + dateLabel(state.date) + '</strong></div>' +
    '<div class="close-summary"><div><span>صافي المبيعات</span><strong>' + cash(day.sales) + '</strong></div>' +
    '<div><span>تكلفة الأعلاف المباعة</span><strong>' + cash(day.costSold) + '</strong></div>' +
    '<div><span>خسارة الكمية المتبقية</span><strong>' + cash(day.waste) + '</strong></div>' +
    (day.stockLoss ? '<div><span>خسارة التالف المسجّل</span><strong>' + cash(day.stockLoss) + '</strong></div>' : '') +
    '<div><span>المصروفات</span><strong>' + cash(day.expenses) + '</strong></div>' +
    '<div class="close-net"><span>النتيجة النهائية</span><strong>' + signed(day.net) + '</strong></div></div>' +
    '<h3>مراجعة الكميات المتبقية</h3>' + leftoverTable(day.leftovers, true) +
    '<label class="check"><input type="checkbox" name="confirmed" required><span>راجعت الكميات المتبقية وأؤكد تسجيل تكلفتها خسارة وإقفال اليوم.</span></label>' +
    '<input type="hidden" name="date" value="' + state.date + '"><input type="hidden" name="expectedVersion" value="' + state.ledger.entries.length + '">';
  modal('إقفال اليوم', formBody('close', fields, 'اعتماد الإقفال'), true);
}

function detail(item) {
  if (!item) return;
  const isSale = item.type === 'sale';
  const invoice = invoiceTypes.includes(item.type);
  const lot = item.type === 'purchase' || item.type === 'openingStock';
  const open = !state.ledger.closures[item.date];
  const invoiceFields = invoice ? [['المدفوع / المقبوض', cash(item.paid)], ['الرصيد المتبقي', cash(balance(item))],
    ['الاستحقاق', item.dueDate ? safe(item.dueDate) : '—']] : [];
  const profitRow = isSale || lot ? [['ربح ' + (lot ? 'الكميات المباعة' : 'الفاتورة'), signed(isSale ? saleProfit(item) : batchStats(item).profit)]] : [];
  const applied = item.applied?.map(row => [invoiceLink(entry(row.invoiceId)), cash(row.amount)]);
  const returnRows = state.ledger.entries.filter(row => row.invoiceId === item.id);
  const lines = item.items?.map(line => [
    lineLabel(line), qty(line.quantity) + ' ' + safe(product(line.productId)?.unit), cash(line.rate), cash(line.total - line.returnedValue),
    isSale ? signed(line.total - line.returnedValue - line.cost + line.returnedCost) : qty(line.remaining)
  ]);
  const actions = open && (isSale || item.type === 'purchase') && item.items.some(line => isSale ? line.quantity > line.returnedQuantity : line.remaining)
    ? '<div class="form-actions">' + button('تسجيل مرتجع', 'receipt', 'return', 'secondary', 'data-id="' + item.id + '"') + '</div>' : '';
  modal(typeLabel(item) + ' #' + item.number, '<div class="close-summary">' +
    [['التاريخ', dateLabel(item.date)], ['الحساب', accountLink(item)], ['المبلغ', cash(item.total - (item.returned ?? 0))],
      ...(item.productId && item.quantity ? [['الصنف والكمية', lineLabel(item) + ' · ' + qty(item.quantity) + ' ' + safe(product(item.productId)?.unit)]] : []),
      ...invoiceFields, ...profitRow, ['طريقة الدفع', payments[item.method] ?? '—'], ['سجّله', safe(item.actor)],
      ['ملاحظات', safe(item.note || item.label || '—')]].map(([label, value]) => '<div><span>' + label + '</span><strong>' + value + '</strong></div>').join('') +
    '</div>' + (lines ? table(['الصنف', 'الكمية الأصلية', 'سعر الوحدة', 'الصافي', isSale ? 'الربح' : 'الكمية المتبقية'], lines) : '') +
    (applied ? table(['الفاتورة المسددة', 'قيمة الدفعة'], applied) : '') +
    (returnRows.length ? table(['المرتجع', 'الكمية', 'القيمة'], returnRows.map(row => [invoiceLink(row), qty(row.quantity), cash(row.total)])) : '') + actions, true);
}

function returnDialog(invoice) {
  const lines = invoice.items.filter(line => invoice.type === 'sale' ? line.quantity > line.returnedQuantity : line.remaining);
  modal('مرتجع للفاتورة #' + invoice.number, formBody('return', '<input name="date" type="hidden" value="' + invoice.date +
    '"><input name="invoiceId" type="hidden" value="' + invoice.id + '"><div class="form-grid">' +
    select('البند', 'lineId', lines.map(line => option(line.id, product(line.productId)?.name + ' · المتاح ' +
      quantities.format((invoice.type === 'sale' ? line.quantity - line.returnedQuantity : line.remaining) / 1000))).join('')) +
    field('الكمية المرتجعة', 'quantity', 'number', quantityAttrs) + methods() +
    field('سبب المرتجع', 'note', 'text', 'required maxlength="120"') +
    '</div><p class="field-help">تُخصم قيمة المرتجع من الرصيد المفتوح أولًا، ويُسجّل الباقي دفعة مستردة بالطريقة المختارة.</p>'));
}

function statement(account) {
  if (!account) return;
  let running = 0;
  const rows = state.ledger.entries.filter(item => item.partyId === account.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number)
    .map(item => {
      const change = item.type === 'settlement' ? -item.payment : item.type === 'return' ? item.payment - item.total : item.total - (item.payment ?? 0);
      running += change;
      return [safe(item.date), typeLabel(item) + ' ' + invoiceLink(item), cash(item.total), signed(change), cash(running)];
    });
  modal('كشف حساب · ' + safe(account.name), '<div class="statement-total"><span>الرصيد المستحق</span><strong>' +
    cash(running) + '</strong></div>' + table(['التاريخ', 'الحركة', 'القيمة', 'تغير الرصيد', 'الرصيد'], rows) +
    table(['فاتورة مفتوحة', 'تاريخ الاستحقاق', 'المبلغ المتبقي'], state.ledger.entries
      .filter(item => item.partyId === account.id && invoiceTypes.includes(item.type) && balance(item) > 0)
      .map(item => [invoiceLink(item), safe(item.dueDate ?? '—'), cash(balance(item))]), 'لا توجد فواتير مفتوحة لهذا الحساب.'), true);
}

function readLines(form) {
  return Array.from(form.querySelectorAll('.invoice-row'), row => Object.fromEntries(
    Array.from(row.querySelectorAll('[name]'), input => [input.name, input.value])));
}

function formTotal(form) {
  return readLines(form).reduce((sum, line) => {
    const gross = Math.round(Math.round(Number(line.quantity) * 1000) * Math.round(Number(line.rate) * 100) / 1000);
    return sum + Math.max(0, gross - Math.round(Number(line.discount || 0) * 100));
  }, 0);
}

function refreshSettlement(form) {
  const target = form.elements.invoiceId;
  target.innerHTML = option('', 'توزيع على أقدم الفواتير') + state.ledger.entries.filter(item =>
    item.partyId === form.elements.partyId.value && item.date <= form.elements.date.value && invoiceTypes.includes(item.type) && balance(item) > 0)
    .map(item => option(item.id, '#' + item.number + ' · ' + currency.format(balance(item) / 100) + ' ر.س')).join('');
}

function go(page, date) {
  if (!Object.hasOwn(pages, page)) return;
  state.page = page;
  if (date) { state.date = date; state.month = date.slice(0, 7); }
  state.menu = false;
  if (dialog.open) dialog.close();
  render();
  window.scrollTo({ top: 0 });
}

document.addEventListener('click', async event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, page, date, id } = control.dataset;
  if (action === 'page') go(page);
  else if (action === 'showDay') go('dashboard', date);
  else if (action === 'menu') {
    state.menu = !state.menu;
    document.querySelector('#sidebar').classList.toggle('menu-open', state.menu);
    control.setAttribute('aria-expanded', state.menu);
  }
  else if (action === 'dismiss') dialog.close();
  else if (action === 'detail') detail(entry(id));
  else if (action === 'statement') statement(party(id));
  else if (action === 'return') returnDialog(entry(id));
  else if (action === 'closeDay') reviewClose();
  else if (action === 'newSupplier') { formDialog('party'); dialog.querySelector('[name="role"]').value = 'supplier'; }
  else if (action.startsWith('form:')) formDialog(action.slice(5));
  else if (action === 'addLine') {
    const form = control.form;
    const lines = form.querySelector('.invoice-lines');
    if (lines.children.length < 50) {
      lines.insertAdjacentHTML('beforeend', invoiceRow(form.dataset.form));
      lines.lastElementChild.querySelector('select').focus();
    }
  } else if (action === 'removeLine') {
    const form = control.form;
    const row = control.closest('.invoice-row');
    if (row.parentElement.children.length > 1) row.remove();
    form.querySelector('[data-invoice-total]').innerHTML = cash(formTotal(form));
  } else if (action === 'payFull') control.form.elements.payment.value = (formTotal(control.form) / 100).toFixed(2);
  else if (action === 'logout') {
    if (state.hosted) { window.location.assign('/signout-with-chatgpt?return_to=%2F'); return; }
    try { await api('/api/logout', {}); state.account = null; state.ledger = null; renderAuth(false); }
    catch (error) { flash(error.message); }
  }
});

document.addEventListener('change', event => {
  const control = event.target;
  if (control.dataset.control === 'date' && control.value && control.checkValidity()) {
    state.date = control.value;
    state.month = state.date.slice(0, 7);
    render();
  } else if (control.dataset.control === 'month' && control.value && control.checkValidity()) {
    state.month = control.value;
    render();
  } else if (control.form?.dataset.form === 'settlement' && ['partyId', 'date'].includes(control.name)) refreshSettlement(control.form);
});

document.addEventListener('input', event => {
  const form = event.target.form;
  if (form?.querySelector('[data-invoice-total]')) form.querySelector('[data-invoice-total]').innerHTML = cash(formTotal(form));
});

document.addEventListener('submit', async event => {
  const form = event.target;
  const type = form.dataset.form;
  if (!type) return;
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (type === 'filter') {
    state.query = data.query;
    state.filter = data.type;
    render();
    return;
  }
  const button = form.querySelector('button[type="submit"], button:not([type])');
  const error = form.querySelector('.error');
  if (button.disabled) return;
  button.disabled = true;
  error.hidden = true;
  try {
    if (type === 'login' || type === 'setup') {
      const session = await api('/api/' + type, data);
      await loadLedger(session);
      return;
    }
    if (form.querySelector('.invoice-row')) data.items = readLines(form);
    if (type === 'close') {
      data.confirmed = data.confirmed === 'on';
      data.expectedVersion = Number(data.expectedVersion);
    }
    const result = await api('/api/action', { ...data, type });
    state.ledger = result.ledger;
    if (data.date) { state.date = data.date; state.month = data.date.slice(0, 7); }
    dialog.close();
    render();
    flash(type === 'close' ? 'تم إقفال اليوم وحفظ نتيجته.' : 'تم حفظ العملية.');
  } catch (failure) {
    if (type === 'close' && failure.message === 'تغيّرت حركة الدفتر. راجع الأرقام المحدثة قبل الإقفال.') {
      state.ledger = (await api('/api/ledger')).ledger;
      render();
      if (closure()) dialog.close();
      else reviewClose();
      flash(failure.message);
    } else {
      error.textContent = failure.message;
      error.hidden = false;
    }
  } finally { button.disabled = false; }
});

async function loadLedger(session) {
  const { ledger, today } = await api('/api/ledger');
  Object.assign(state, { ledger, account: session.account, hosted: Boolean(session.hosted), today, date: today, month: today.slice(0, 7), page: 'dashboard', query: '', filter: '' });
  render();
}

try {
  const session = await api('/api/session');
  if (session.account) await loadLedger(session);
  else renderAuth(session.setup);
} catch {
  app.innerHTML = '<main class="loading">تعذّر الاتصال بدفتر الأعلاف. حدّث الصفحة للمحاولة مرة أخرى.</main>';
}
