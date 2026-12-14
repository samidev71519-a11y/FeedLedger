'use client';

import Link from 'next/link';
import {
  ArrowDownLeft, ArrowLeft, BarChart3, CalendarDays, Clock, LayoutDashboard, LockKeyhole, Plus,
  ReceiptText, ShoppingBag, ShoppingCart, TrendingDown, TrendingUp, UsersRound, Wallet, Wheat,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Money, Panel, Table } from './components';
import { OperationForm, titles } from './operation-form';
import {
  api, ApiError, dateLabel, formatMoney, labels, methods, monthLabel, outcomes, pages, quantityLabel,
  type Account, type Day, type Month, type Movement, type Operation, type Page, type Role, type Statement,
} from './model';

const icons = {
  dashboard: LayoutDashboard, activity: Clock, reports: BarChart3, sales: ShoppingCart, purchases: ShoppingBag, accounts: UsersRound,
};
const actionIcons = { account: Plus, cash: Wallet, purchase: ShoppingBag, credit: Plus, expense: ReceiptText, settlement: ArrowDownLeft, close: LockKeyhole };
const tone = (value: string) => BigInt(value) > 0n ? 'profit' : BigInt(value) < 0n ? 'loss' : 'even';
const dayEndpoint = (date: string) => date ? '/day/' + date : '/day';

function Status({ closed }: { closed: boolean }) {
  return <span className={'badge rounded-pill pill ' + (closed ? 'mint' : 'sand')}>{closed ? 'مقفل' : 'مفتوح'}</span>;
}

function Metric({ label, value, icon, color = 'mint', note }: {
  label: string; value: string; icon: ReactNode; color?: string; note?: string;
}) {
  return <article className="metric"><div className="metric-head"><span>{label}</span><span className={'metric-icon ' + color}>{icon}</span></div>
    <strong><Money value={value} /></strong>{note && <small className="metric-note">{note}</small>}
  </article>;
}

function ResultCard({ day }: { day: Day }) {
  const { summary, closedAt } = day;
  return <section className="result-card">
    <div className="result-title"><span className="metric-icon">{summary.outcome === 'loss' ? <TrendingDown /> : <TrendingUp />}</span>
      <div><h2>ربح أو خسارة اليوم</h2><small>{closedAt ? 'النتيجة النهائية عند الإقفال' : 'مبدئية حتى إقفال اليوم'}</small></div><Status closed={!!closedAt} />
    </div>
    <div className={'result-number ' + summary.outcome}><strong><Money value={summary.net} /></strong><span>{outcomes[summary.outcome]}</span></div>
    <dl className="result-breakdown">
      <div><dt>صافي المبيعات</dt><dd><Money value={summary.sales} /></dd></div>
      <div><dt>تكلفة اليوم</dt><dd><Money value={summary.purchases} /></dd></div>
      <div><dt>المصروفات</dt><dd><Money value={summary.expenses} /></dd></div>
    </dl>
  </section>;
}

function Week({ day, onSelect }: { day: Day; onSelect: (date: string) => void }) {
  const maximum = day.week.reduce((max, point) => Math.max(max, Math.abs(Number(point.summary?.net ?? 0))), 1);
  return <Panel title="نتائج آخر ٧ أيام" className="chart-panel" action={<Link className="text-link" href={'/reports?month=' + day.date.slice(0, 7)}>التقارير <ArrowLeft /></Link>}>
    <div className="chart" aria-label="نتائج آخر سبعة أيام">
      {day.week.map(point => {
        const value = Number(point.summary?.net ?? 0);
        const height = Math.max(2, Math.round(Math.abs(value) / maximum * 44));
        const label = dateLabel(point.date) + (point.summary
          ? ' · ' + outcomes[point.summary.outcome] + ' · ' + formatMoney(point.summary.net) + ' ر.س' + (point.closed ? ' · مقفل' : ' · مفتوح')
          : ' · لا توجد حركات');
        return <button key={point.date} onClick={() => onSelect(point.date)} aria-label={label} title={label} aria-pressed={point.date === day.date}>
          <span className="bar-area"><span className={'bar ' + (value < 0 ? 'loss' : value > 0 ? 'profit' : 'even') + (point.summary && !point.closed ? ' provisional' : '')}
            style={{ height }} /></span><bdi>{point.date.slice(-2)}</bdi>
        </button>;
      })}
    </div>
    <div className="legend"><span>ربح</span><span>خسارة</span><span>يوم مفتوح</span></div>
  </Panel>;
}

function CreditTable({ day, onAccount }: { day: Day; onAccount: (id: string) => void }) {
  return <Table headers={['العميل', 'حلق القضب', 'سعر الحلقة', 'إجمالي البيع']} empty="لا توجد مبيعات آجلة لهذا اليوم."
    rows={day.movements.filter(item => item.type === 'credit').map(item => ({
      key: item.number,
      cells: [item.party && <button className="text-link" onClick={() => onAccount(item.party!.id)}>{item.party.name}</button>,
        <bdi>{quantityLabel(item.quantity)}</bdi>, <Money value={item.rate ?? '0'} />, <Money value={item.amount} />],
    }))} />;
}

function MovementList({ records, compact = false, empty }: { records: Movement[]; compact?: boolean; empty?: string }) {
  return <Table headers={compact ? ['العملية', 'القيمة'] : ['المستند', 'العملية', 'الحساب / الوصف', 'طريقة الدفع', 'القيمة', 'ملاحظات']}
    empty={empty}
    rows={records.map(item => {
      const label = <span className={'badge rounded-pill pill ' + (item.type === 'expense' ? 'rose' : ['cash', 'credit', 'collection'].includes(item.type) ? 'mint' : '')}>{labels[item.type]}</span>;
      const amount = <Money value={item.amount} />;
      return { key: item.number, cells: compact ? [label, amount] : [
        <bdi>#{item.number}</bdi>, label, item.party?.name ?? item.label ?? '—', item.method ? methods[item.method] : '—', amount, item.note || '—',
      ] };
    })} />;
}

function searchText(value: string | number | null | undefined) {
  return String(value ?? '').normalize('NFKC').toLowerCase()
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[أإآٱ]/g, 'ا').replace(/[\p{M}ـ]/gu, '').replace(/\s+/g, ' ').trim();
}

function Activity({ records }: { records: Movement[] }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const term = searchText(query).replace(/^#\s*(?=\d)/, '');
  const matching = records.filter(item => {
    if (type && item.type !== type) return false;
    const fields = [item.number, item.party?.name, item.label, item.note, labels[item.type], ...item.applications.map(row => row.invoiceNumber)];
    return !term || fields.some(value => searchText(value).includes(term));
  });
  const filters = <div className="activity-filters">
    <input type="search" className="form-control form-control-sm" aria-label="بحث في الحركة" placeholder="رقم المستند أو الاسم"
      value={query} onChange={event => setQuery(event.target.value)} />
    <select className="form-select form-select-sm" aria-label="نوع الحركة" value={type} onChange={event => setType(event.target.value)}>
      <option value="">كل العمليات</option>{Object.entries(labels).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
    </select>
  </div>;
  return <Panel title="حركات اليوم" action={filters}><MovementList records={matching}
    empty={term || type ? 'لا توجد حركات تطابق البحث أو التصفية.' : undefined} /></Panel>;
}

function Report({ month }: { month: Month }) {
  const results = (rows: Month['closed'], closed: boolean) => <Table headers={['اليوم', 'الحالة', 'صافي المبيعات', 'تكلفة اليوم', 'المصروفات', 'الربح أو الخسارة']}
    empty={closed ? 'لا توجد أيام مقفلة في هذا الشهر.' : 'لا توجد حركات بانتظار الإقفال.'}
    rows={rows.map(({ date, summary }) => ({ key: date, cells: [
      <Link className="text-link" href={'/?date=' + date}>{dateLabel(date)}</Link>, <Status closed={closed} />,
      <Money value={summary.sales} />, <Money value={summary.purchases} />, <Money value={summary.expenses} />,
      <span className={summary.outcome}><Money value={summary.net} /><small className="cell-note">{outcomes[summary.outcome]}</small></span>,
    ] }))} />;
  return <>
    <div className="metrics">
      <Metric label="صافي نتائج الأيام المقفلة" value={month.net} icon={<BarChart3 />} note={month.closed.length + ' يوم مقفل'} />
      <Metric label="أرباح الأيام الرابحة" value={month.profits} icon={<TrendingUp />} note="الأيام المقفلة" />
      <Metric label="خسائر الأيام الخاسرة" value={month.losses} icon={<TrendingDown />} color="rose" note="الأيام المقفلة" />
      <Metric label="نتيجة الأيام المفتوحة" value={month.provisional} icon={<Clock />} color="sand" note={month.open.length + ' يوم بانتظار الإقفال'} />
    </div>
    <Panel title="تفاصيل الأيام المقفلة">{results(month.closed, true)}</Panel>
    <Panel title="تفاصيل الأيام المفتوحة">{results(month.open, false)}</Panel>
  </>;
}

function Accounts({ accounts, onAccount }: { accounts: Account[]; onAccount: (id: string) => void }) {
  const group = (role: Role, title: string) => {
    const parties = accounts.filter(account => account.role === role);
    return <Panel title={title}><Table headers={['الاسم', 'الهاتف', 'المتبقي', 'كشف الحساب']} empty="لا توجد حسابات مسجلة."
      rows={parties.map(account => ({ key: account.id, cells: [account.name, account.phone || '—', <Money value={account.balance} />,
        <button className="text-link" onClick={() => onAccount(account.id)}>كشف الحساب <ArrowLeft /></button>] }))}
    /></Panel>;
  };
  const totals = accounts.reduce((sum, account) => ({ ...sum, [account.role]: sum[account.role] + BigInt(account.balance) }), { customer: 0n, supplier: 0n });
  return <><div className="metrics two"><Metric label="إجمالي ما لك على العملاء" value={String(totals.customer)} icon={<UsersRound />} />
    <Metric label="إجمالي ما عليك للموردين" value={String(totals.supplier)} icon={<ShoppingBag />} color="sand" /></div>
    {group('customer', 'العملاء')}{group('supplier', 'الموردون')}</>;
}

export function LedgerScreen({ page, initialDate, initialMonth }: { page: Page; initialDate: string; initialMonth: string }) {
  const [date, setDate] = useState(initialDate);
  const [month, setMonth] = useState(initialMonth);
  const [day, setDay] = useState<Day>();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [report, setReport] = useState<Month>();
  const [operation, setOperation] = useState<Operation>();
  const [resume, setResume] = useState<Operation>();
  const [initialRole, setInitialRole] = useState<Role>();
  const [statement, setStatement] = useState<Statement>();
  const [statementId, setStatementId] = useState('');
  const [statementError, setStatementError] = useState('');
  const [pageError, setPageError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const dayReady = day && (!date || day.date === date);
  const currentMonth = month || day?.date.slice(0, 7) || '';
  const isClosed = !!day?.closedAt;
  const cashEntry = day?.movements.find(movement => movement.type === 'cash');
  const cashLabel = cashEntry ? 'تعديل إجمالي الكاش' : titles.cash;
  const Icon = icons[page];

  useEffect(() => {
    let active = true;
    Promise.all([api<Day>(dayEndpoint(date)), api<Account[]>('/accounts')]).then(([nextDay, nextAccounts]) => {
      if (active) { setDay(nextDay); setAccounts(nextAccounts); }
    }).catch((error: Error) => { if (active) setPageError(error.message); });
    return () => { active = false; };
  }, [date, reload]);

  useEffect(() => {
    if (page !== 'reports' || !currentMonth) return;
    let active = true;
    api<Month>('/reports/' + currentMonth).then(data => { if (active) setReport(data); })
      .catch((error: Error) => { if (active) setPageError(error.message); });
    return () => { active = false; };
  }, [page, currentMonth, reload]);

  useEffect(() => {
    if (!statementId) return;
    let active = true;
    api<Statement>('/accounts/' + statementId).then(data => { if (active) setStatement(data); })
      .catch((error: Error) => { if (active) setStatementError(error.message); });
    return () => { active = false; };
  }, [statementId]);

  function changeDate(value: string) {
    if (!value) return;
    setPageError('');
    setDate(value);
    window.history.replaceState(null, '', pages[page].path + '?date=' + value);
  }

  function changeMonth(value: string) {
    if (!value) return;
    setPageError('');
    setReport(undefined);
    setMonth(value);
    window.history.replaceState(null, '', '/reports?month=' + value);
  }

  function open(type: Operation) {
    setFormError('');
    setInitialRole(undefined);
    setResume(undefined);
    setOperation(type);
  }

  function showStatement(id: string) {
    setStatement(undefined);
    setStatementError('');
    setStatementId(id);
  }

  async function save(body: object, target?: string) {
    if (!operation || busy) return;
    setBusy(true);
    setFormError('');
    try {
      await api(operation === 'account' ? '/accounts' : '/actions', body);
      setNotice(operation === 'close' ? 'تم إقفال اليوم وحفظ نتيجته.' : 'تم حفظ العملية.');
      setReload(value => value + 1);
      if (target) changeDate(target);
      setOperation(resume);
      setResume(undefined);
    } catch (error) {
      if (operation === 'close' && error instanceof ApiError && error.status === 409 && day) {
        try {
          const refreshed = await api<Day>(dayEndpoint(day.date));
          setDay(refreshed);
          if (refreshed.closedAt) { setOperation(undefined); setNotice(error.message); }
          else { setFormKey(value => value + 1); setFormError(error.message); }
        } catch (refreshError) { setFormError((refreshError as Error).message); }
      } else setFormError((error as Error).message);
    } finally { setBusy(false); }
  }

  function action(type: Operation, label = titles[type], primary = false) {
    const ActionIcon = actionIcons[type];
    return <button className={'btn ' + (primary ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => open(type)}><ActionIcon />{label}</button>;
  }

  function renderDate() {
    return day && <label className="date-control"><CalendarDays /><input aria-label="تاريخ الحركة" type="date" max={day.today} value={date || day.date}
      onChange={event => { if (event.currentTarget.validity.valid) changeDate(event.currentTarget.value); }} /></label>;
  }

  const query = date || day?.date;
  const navLink = (key: Page) => {
    const NavIcon = icons[key];
    const suffix = query ? key === 'reports' ? '?month=' + query.slice(0, 7) : '?date=' + query : '';
    return <Link key={key} className={'nav-item' + (page === key ? ' active' : '')} aria-current={page === key ? 'page' : undefined}
      href={pages[key].path + suffix}><NavIcon /><span>{pages[key].title}</span></Link>;
  };

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Wheat /></span><div><strong>دفتر الأعلاف</strong><small dir="ltr">FeedLedger</small></div></div>
      <nav aria-label="التنقل الرئيسي">
        <div className="nav-group"><span>المتابعة</span>{(['dashboard', 'activity', 'reports'] as const).map(navLink)}</div>
        <div className="nav-group"><span>العمليات</span>{(['sales', 'purchases', 'accounts'] as const).map(navLink)}</div>
      </nav>
    </aside>
    <div className="workspace">
      <header className="topbar"><span><Icon />{pages[page].title}</span>{day && <span><CalendarDays />{dateLabel(day.today)}</span>}</header>
      <main className="content">
        <header className="page-heading">
          <div><h1>{pages[page].title}</h1>{page !== 'accounts' && (page === 'reports' ? currentMonth && <p>{monthLabel(currentMonth)}</p> : dayReady && <p>{dateLabel(day.date)}</p>)}</div>
          <div className="actions">
            {page === 'reports' && day && <label className="date-control"><CalendarDays /><input type="month" aria-label="شهر التقرير"
              max={day.today.slice(0, 7)} value={currentMonth} onChange={event => { if (event.currentTarget.validity.valid) changeMonth(event.currentTarget.value); }} /></label>}
            {page !== 'reports' && page !== 'accounts' && renderDate()}
            {dayReady && page !== 'accounts' && page !== 'reports' && isClosed && <Status closed />}
            {dayReady && page === 'dashboard' && !isClosed && action('close', titles.close, true)}
            {dayReady && page === 'sales' && !isClosed && <>{action('cash', cashLabel)}{action('credit', titles.credit, true)}</>}
            {dayReady && page === 'purchases' && !isClosed && action('purchase', titles.purchase, true)}
            {dayReady && page === 'activity' && !isClosed && action('expense', titles.expense, true)}
            {dayReady && page === 'accounts' && <>{action('account', titles.account, true)}{action('settlement')}</>}
          </div>
        </header>
        {pageError && <div className="page-error" role="alert">{pageError}<button className="btn btn-outline-secondary" onClick={() => {
          setPageError(''); setDate(''); setMonth(''); setReload(value => value + 1);
          window.history.replaceState(null, '', pages[page].path);
        }}>عرض اليوم الحالي</button></div>}
        {!pageError && (!dayReady || (page === 'reports' && !report)) && <p className="empty" role="status">جارٍ تحميل الدفتر…</p>}
        {dayReady && page === 'dashboard' && <>
          {!isClosed && <div className="actions quick-actions">{action('purchase', titles.purchase, true)}{action('cash', cashLabel)}{action('credit')}{action('expense')}{action('settlement')}</div>}
          <div className="metrics">
            <Metric label="مبيعات الكاش" value={day.summary.cash} icon={<ShoppingCart />} note="إجمالي البيع الكاش لليوم" />
            <Metric label="المبيعات الآجلة" value={day.summary.credit} icon={<UsersRound />} color="sand" note="إجمالي المسجّل على العملاء" />
            <Metric label="مشتريات القضب" value={day.summary.purchases} icon={<ShoppingBag />} color="amber" note="تكلفة مشتريات اليوم كاملة" />
            <Metric label="المصروفات" value={day.summary.expenses} icon={<Wallet />} color="rose" note="المصروفات المسجّلة اليوم" />
          </div>
          <div className="dashboard-grid"><ResultCard day={day} /><Week day={day} onSelect={changeDate} /></div>
          <div className="dashboard-grid lower">
            <Panel title="آخر حركات اليوم" action={<Link className="text-link" href={'/activity?date=' + day.date}>عرض الكل <ArrowLeft /></Link>}>
              <MovementList records={day.movements.slice(0, 5)} compact />
            </Panel>
            <Panel title="المبيعات الآجلة اليوم"><CreditTable day={day} onAccount={showStatement} /></Panel>
          </div>
        </>}
        {dayReady && page === 'sales' && <>
          <div className="metrics two"><Metric label="مبيعات الكاش" value={day.summary.cash} icon={<Wallet />} />
            <Metric label="المبيعات الآجلة" value={day.summary.credit} icon={<UsersRound />} color="sand" /></div>
          <Panel title="إجمالي الكاش المسجّل"><p className="panel-copy">{cashEntry ? <Money value={cashEntry.amount} /> : 'لم يُسجّل إجمالي الكاش لهذا اليوم.'}</p></Panel>
          <Panel title="المبيعات الآجلة"><CreditTable day={day} onAccount={showStatement} /></Panel>
        </>}
        {dayReady && page === 'purchases' && <Panel title="مشتريات القضب">
          <Table headers={['المستند', 'المورد', 'حلق القضب', 'إجمالي الشراء', 'المدفوع عند الشراء', 'المتبقي للمورد']} empty="لا توجد مشتريات قضب لهذا اليوم."
            rows={day.movements.filter(item => item.type === 'purchase').map(item => ({ key: item.number, cells: [
              <bdi>#{item.number}</bdi>, item.party && <button className="text-link" onClick={() => showStatement(item.party!.id)}>{item.party.name}</button>,
              <bdi>{quantityLabel(item.quantity)}</bdi>, <Money value={item.amount} />, <Money value={item.initialPaid} />, <Money value={item.balance ?? '0'} />,
            ] }))} />
        </Panel>}
        {dayReady && page === 'activity' && <Activity records={day.movements} />}
        {dayReady && page === 'accounts' && <Accounts accounts={accounts} onAccount={showStatement} />}
        {page === 'reports' && report && <Report month={report} />}
      </main>
      <footer className="footer"><span>دفتر الأعلاف</span><span>توقيت الرياض</span></footer>
    </div>
    {notice && <div className="notice" role="status" onAnimationEnd={() => setNotice('')}>{notice}</div>}
    {operation && day && <Modal title={operation === 'cash' ? cashLabel : titles[operation]} onDismiss={() => setOperation(undefined)} busy={busy}>
      <OperationForm key={operation + ':' + formKey} operation={operation} day={day} accounts={accounts} initialRole={initialRole} busy={busy} error={formError}
        onSubmit={save} onDismiss={() => setOperation(undefined)} onAddAccount={role => { setInitialRole(role); setResume(operation); setOperation('account'); }} />
    </Modal>}
    {statementId && <Modal title={statement ? 'كشف حساب · ' + statement.name : 'كشف الحساب'} onDismiss={() => setStatementId('')} wide>
      {statementError ? <p className="error" role="alert">{statementError}</p> : !statement ? <p role="status">جارٍ تحميل كشف الحساب…</p> : <>
        <div className="form-total"><span>الرصيد المستحق</span><Money value={statement.balance} /></div>
        <Table headers={['التاريخ', 'الحركة', 'القيمة', 'تغيّر الرصيد', 'الرصيد']} rows={statement.movements.map(item => ({
          key: item.number, cells: [<bdi>{item.date}</bdi>, <>{labels[item.type]} <bdi>#{item.number}</bdi>{item.applications.length > 0 &&
            <small className="cell-note">الفواتير: {item.applications.map(application => '#' + application.invoiceNumber).join('، ')}</small>}</>,
            <Money value={item.amount} />, <span className={tone(item.change)}><Money value={item.change} /></span>, <Money value={item.runningBalance} />],
        }))} />
      </>}
    </Modal>}
  </div>;
}
