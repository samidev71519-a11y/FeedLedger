import { useState, type FormEvent, type ReactNode } from 'react';
import { Money } from './components';
import { dateLabel, decimalInput, methods, outcomes, type Account, type Day, type Operation, type Role } from './model';

export const titles: Record<Operation, string> = {
  account: 'إضافة عميل أو مورد', purchase: 'شراء قضب', credit: 'بيع آجل', cash: 'تسجيل إجمالي الكاش',
  expense: 'تسجيل مصروف', settlement: 'تحصيل أو سداد', close: 'إقفال اليوم',
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function PaymentMethod() {
  return <Field label="طريقة الدفع"><select className="form-select" name="method">{Object.entries(methods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>;
}

export function OperationForm({ operation, day, accounts, initialRole, busy, error, onSubmit, onDismiss, onAddAccount }: {
  operation: Operation; day: Day; accounts: Account[]; initialRole?: Role; busy: boolean; error: string;
  onSubmit: (body: object, date?: string) => void; onDismiss: () => void; onAddAccount: (role?: Role) => void;
}) {
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [accountId, setAccountId] = useState('');
  const role = operation === 'purchase' ? 'supplier' : operation === 'credit' ? 'customer' : undefined;
  const parties = accounts.filter(account => !role || role === account.role);
  const selected = parties.find(account => account.id === accountId);
  const amountValue = decimalInput(amount, 2);
  const paidValue = payment === '' ? amountValue : decimalInput(payment, 2);
  const units = decimalInput(quantity, 3);
  const rate = decimalInput(price, 2);
  const credit = units !== null && rate !== null ? (units * rate + 500n) / 1000n : null;
  const due = amountValue !== null && paidValue !== null && paidValue <= amountValue ? amountValue - paidValue : null;
  const cashEntry = day.movements.find(movement => movement.type === 'cash');
  const cashAmount = BigInt(cashEntry?.amount ?? '0');
  const cashDefault = cashEntry ? String(cashAmount / 100n) + '.' + String(cashAmount % 100n).padStart(2, '0') : '';
  const requiresParty = operation === 'purchase' || operation === 'credit' || operation === 'settlement';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (operation === 'account') {
      onSubmit(fields);
      return;
    }
    const date = typeof fields.date === 'string' ? fields.date : day.date;
    if (operation === 'close') {
      onSubmit({ type: operation, date, confirmed: fields.confirmed === 'on', expectedRevision: day.revision }, date);
      return;
    }
    for (const name of ['payment', 'dueDate']) if (fields[name] === '') delete fields[name];
    onSubmit({ ...fields, date, type: operation }, date);
  }

  if (requiresParty && parties.length === 0) {
    const label = role === 'supplier' ? 'المورد' : role === 'customer' ? 'العميل' : 'الحساب';
    return <><p className="form-help">أضف {label} قبل تسجيل هذه العملية.</p>
      <button className="btn btn-primary" onClick={() => onAddAccount(role)}>إضافة {label}</button></>;
  }

  return <form onSubmit={submit} className="operation-form">
    {operation === 'close' ? <>
      <p className="form-total">{dateLabel(day.date)}</p>
      <dl className="review">
        {([['مبيعات الكاش', 'cash'], ['المبيعات الآجلة', 'credit'], ['صافي المبيعات', 'sales'], ['تكلفة اليوم', 'purchases'], ['المصروفات', 'expenses'], [outcomes[day.summary.outcome], 'net']] as const)
          .map(([label, key]) => <div key={key}><dt>{label}</dt><dd className={key === 'net' ? day.summary.outcome : ''}><Money value={day.summary[key]} /></dd></div>)}
      </dl>
      <label className="confirm"><input className="form-check-input" type="checkbox" name="confirmed" required /><span>راجعت الأرقام وأؤكد احتساب كامل تكلفة شراء اليوم، بما فيها تكلفة القضب غير المباع.</span></label>
    </> : operation === 'account' ? <div className="form-grid">
      <Field label="نوع الحساب"><select className="form-select" name="role" defaultValue={initialRole ?? 'customer'}><option value="customer">عميل</option><option value="supplier">مورد</option></select></Field>
      <Field label="الاسم"><input className="form-control" name="name" required maxLength={120} /></Field>
      <Field label="الهاتف"><input className="form-control" name="phone" type="tel" maxLength={40} /></Field>
    </div> : operation === 'cash' ? <>
      <p className="form-total">{dateLabel(day.date)}</p>
      <Field label="إجمالي مبيعات الكاش"><input className="form-control" name="amount" inputMode="decimal" defaultValue={cashDefault} required /></Field>
      <p className="form-help">استخدم «تحصيل أو سداد» لدفعات العملاء على المبيعات الآجلة.</p>
    </> : <>
      <div className="form-grid">
        <Field label="تاريخ الحركة"><input className="form-control" name="date" type="date" defaultValue={day.date} max={day.today} required /></Field>
        {requiresParty && <Field label={role === 'supplier' ? 'المورد' : role === 'customer' ? 'العميل' : 'الحساب'}>
          <select className="form-select" name="partyId" value={accountId} onChange={event => setAccountId(event.target.value)} required>
            <option value="">اختر الحساب</option>
            {parties.map(account => <option value={account.id} key={account.id}>{account.name}{!role && (account.role === 'supplier' ? ' · مورد' : ' · عميل')}</option>)}
          </select>
        </Field>}
        {(operation === 'purchase' || operation === 'credit') && <Field label="عدد حلق القضب">
          <input className="form-control" name="quantity" inputMode="decimal" value={quantity} onChange={event => setQuantity(event.target.value)} required />
        </Field>}
        {operation === 'credit' && <Field label="سعر الحلقة">
          <input className="form-control" name="rate" inputMode="decimal" value={price} onChange={event => setPrice(event.target.value)} required />
        </Field>}
        {operation === 'purchase' && <>
          <Field label="إجمالي الشراء"><input className="form-control" name="amount" inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} required /></Field>
          <Field label="المدفوع للمورد"><input className="form-control" name="payment" inputMode="decimal" value={payment} onChange={event => setPayment(event.target.value)} placeholder="فارغ للدفع الكامل" /></Field>
          <PaymentMethod />
        </>}
        {operation === 'credit' && <Field label="تاريخ الاستحقاق"><input className="form-control" name="dueDate" type="date" /></Field>}
        {operation === 'expense' && <Field label="وصف المصروف"><input className="form-control" name="label" required maxLength={120} /></Field>}
        {(operation === 'expense' || operation === 'settlement') && <>
          <Field label={operation === 'expense' ? 'قيمة المصروف' : 'قيمة الدفعة'}><input className="form-control" name="amount" inputMode="decimal" required /></Field>
          <PaymentMethod />
        </>}
        <Field label="ملاحظات"><input className="form-control" name="note" maxLength={240} /></Field>
      </div>
      {operation === 'credit' && <div className="form-total"><span>إجمالي البيع الآجل</span><output>{credit === null ? '—' : <Money value={String(credit)} />}</output></div>}
      {operation === 'purchase' && <div className="form-total"><span>المتبقي للمورد</span><output>{due === null ? '—' : <Money value={String(due)} />}</output></div>}
      {operation === 'settlement' && selected && <div className="form-total"><span>الرصيد الحالي</span><Money value={selected.balance} /></div>}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="form-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : operation === 'close' ? 'اعتماد الإقفال' : 'حفظ العملية'}</button>
      <button type="button" className="btn btn-outline-secondary" onClick={onDismiss} disabled={busy}>رجوع</button></div>
  </form>;
}
