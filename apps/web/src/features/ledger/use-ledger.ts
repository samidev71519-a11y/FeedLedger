import { useEffect, useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { pages, type Page } from './navigation';
import type { Account, Day, Month, Operation, Role, Statement } from './ledger-model';
import { titles } from './operations/operation-labels';

const dayEndpoint = (date: string) => date ? '/day/' + date : '/day';

export function useLedger({ page, initialDate, initialMonth }: {
  page: Page; initialDate: string; initialMonth: string;
}) {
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
  const readyDay = day && (!date || day.date === date) ? day : undefined;
  const currentMonth = month || day?.date.slice(0, 7) || '';
  const isClosed = !!day?.closedAt;
  const cashEntry = day?.movements.find(movement => movement.type === 'cash');
  const cashLabel = cashEntry ? 'تعديل إجمالي الكاش' : titles.cash;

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


  function reset() {
    setPageError('');
    setDate('');
    setMonth('');
    setReload(value => value + 1);
    window.history.replaceState(null, '', pages[page].path);
  }

  return {
    date, day, readyDay, currentMonth, isClosed, cashLabel, accounts, report, operation, initialRole,
    statement, statementId, statementError, pageError, formError, busy, notice, formKey,
    changeDate, changeMonth, open, showStatement, save, reset,
    dismissOperation: () => setOperation(undefined),
    dismissStatement: () => setStatementId(''),
    dismissNotice: () => setNotice(''),
    addAccount: (role?: Role) => { setInitialRole(role); setResume(operation); setOperation('account'); },
  };
}
