import { ArrowLeft, ShoppingBag, UsersRound } from 'lucide-react';
import { Modal, Money, Panel, Table } from '../../../shared/components';
import { labels, type Account, type Role, type Statement } from '../ledger-model';
import { Metric } from '../ledger-ui';

export function Accounts({ accounts, onAccount }: { accounts: Account[]; onAccount: (id: string) => void }) {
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

const tone = (value: string) => BigInt(value) > 0n ? 'profit' : BigInt(value) < 0n ? 'loss' : 'even';

export function AccountStatement({ statement, error, onDismiss }: {
  statement?: Statement; error: string; onDismiss: () => void;
}) {
  return <Modal title={statement ? 'كشف حساب · ' + statement.name : 'كشف الحساب'} onDismiss={onDismiss} wide>
      {error ? <p className="error" role="alert">{error}</p> : !statement ? <p role="status">جارٍ تحميل كشف الحساب…</p> : <>
        <div className="form-total"><span>الرصيد المستحق</span><Money value={statement.balance} /></div>
        <Table headers={['التاريخ', 'الحركة', 'القيمة', 'تغيّر الرصيد', 'الرصيد']} rows={statement.movements.map(item => ({
          key: item.number, cells: [<bdi>{item.date}</bdi>, <>{labels[item.type]} <bdi>#{item.number}</bdi>{item.applications.length > 0 &&
            <small className="cell-note">الفواتير: {item.applications.map(application => '#' + application.invoiceNumber).join('، ')}</small>}</>,
            <Money value={item.amount} />, <span className={tone(item.change)}><Money value={item.change} /></span>, <Money value={item.runningBalance} />],
        }))} />
      </>}
    </Modal>;
}
