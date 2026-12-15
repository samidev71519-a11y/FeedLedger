'use client';

import { ArrowDownLeft, CalendarDays, LockKeyhole, Plus, ReceiptText, ShoppingBag, Wallet } from 'lucide-react';
import { Modal } from '../../shared/components';
import { dateLabel, monthLabel } from '../../shared/format';
import { Accounts, AccountStatement } from './accounts/accounts';
import { Dashboard } from './dashboard/dashboard';
import type { Operation } from './ledger-model';
import { LedgerShell } from './ledger-shell';
import { Status } from './ledger-ui';
import { Activity } from './movements/activity';
import { Purchases } from './movements/purchases';
import { Sales } from './movements/sales';
import { pages, type Page } from './navigation';
import { OperationForm } from './operations/operation-form';
import { titles } from './operations/operation-labels';
import { MonthlyReport } from './reports/monthly-report';
import { useLedger } from './use-ledger';

const actionIcons = { account: Plus, cash: Wallet, purchase: ShoppingBag, credit: Plus, expense: ReceiptText, settlement: ArrowDownLeft, close: LockKeyhole };

export function LedgerScreen(props: { page: Page; initialDate: string; initialMonth: string }) {
  const { page } = props;
  const {
    date, day, readyDay, currentMonth, isClosed, cashLabel, accounts, report, operation, initialRole,
    statement, statementId, statementError, pageError, formError, busy, notice, formKey,
    changeDate, changeMonth, open, showStatement, save, reset, dismissOperation, dismissStatement, dismissNotice, addAccount,
  } = useLedger(props);

  function action(type: Operation, label = titles[type], primary = false) {
    const ActionIcon = actionIcons[type];
    return <button className={'btn ' + (primary ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => open(type)}><ActionIcon />{label}</button>;
  }

  function renderDate() {
    return day && <label className="date-control"><CalendarDays /><input aria-label="تاريخ الحركة" type="date" max={day.today} value={date || day.date}
      onChange={event => { if (event.currentTarget.validity.valid) changeDate(event.currentTarget.value); }} /></label>;
  }

  return <>
    <LedgerShell page={page} query={date || day?.date} today={day?.today}>
      <header className="page-heading">
        <div><h1>{pages[page].title}</h1>{page !== 'accounts' && (page === 'reports' ? currentMonth && <p>{monthLabel(currentMonth)}</p> : readyDay && <p>{dateLabel(readyDay.date)}</p>)}</div>
        <div className="actions">
          {page === 'reports' && day && <label className="date-control"><CalendarDays /><input type="month" aria-label="شهر التقرير"
            max={day.today.slice(0, 7)} value={currentMonth} onChange={event => { if (event.currentTarget.validity.valid) changeMonth(event.currentTarget.value); }} /></label>}
          {page !== 'reports' && page !== 'accounts' && renderDate()}

      {pageError && <div className="page-error" role="alert">{pageError}<button className="btn btn-outline-secondary" onClick={reset}>عرض اليوم الحالي</button></div>}
      {!pageError && (!readyDay || (page === 'reports' && !report)) && <p className="empty" role="status">جارٍ تحميل الدفتر…</p>}
      {readyDay && page !== 'accounts' && page !== 'reports' && isClosed && <Status closed />}
            {readyDay && page === 'dashboard' && !isClosed && action('close', titles.close, true)}
            {readyDay && page === 'sales' && !isClosed && <>{action('cash', cashLabel)}{action('credit', titles.credit, true)}</>}
            {readyDay && page === 'purchases' && !isClosed && action('purchase', titles.purchase, true)}
            {readyDay && page === 'activity' && !isClosed && action('expense', titles.expense, true)}
            {readyDay && page === 'accounts' && <>{action('account', titles.account, true)}{action('settlement')}</>}
          </div>
        </header>
      {readyDay && page === 'dashboard' && <Dashboard day={readyDay} onSelect={changeDate} onAccount={showStatement}
        actions={!isClosed && <div className="actions quick-actions">{action('purchase', titles.purchase, true)}{action('cash', cashLabel)}{action('credit')}{action('expense')}{action('settlement')}</div>} />}
      {readyDay && page === 'sales' && <Sales day={readyDay} onAccount={showStatement} />}
      {readyDay && page === 'purchases' && <Purchases day={readyDay} onAccount={showStatement} />}
      {readyDay && page === 'activity' && <Activity records={readyDay.movements} />}
      {readyDay && page === 'accounts' && <Accounts accounts={accounts} onAccount={showStatement} />}
      {page === 'reports' && report && <MonthlyReport month={report} />}
    </LedgerShell>
    {notice && <div className="notice" role="status" onAnimationEnd={dismissNotice}>{notice}</div>}
    {operation && day && <Modal title={operation === 'cash' ? cashLabel : titles[operation]} onDismiss={dismissOperation} busy={busy}>
      <OperationForm key={operation + ':' + formKey} operation={operation} day={day} accounts={accounts} initialRole={initialRole} busy={busy} error={formError}
        onSubmit={save} onDismiss={dismissOperation} onAddAccount={addAccount} />
    </Modal>}
    {statementId && <AccountStatement statement={statement} error={statementError} onDismiss={dismissStatement} />}
  </>;
}
