import { Money, Table } from '../../../shared/components';
import { quantityLabel } from '../../../shared/format';
import { labels, methods, type Day, type Movement } from '../ledger-model';

export function CreditTable({ day, onAccount }: { day: Day; onAccount: (id: string) => void }) {
  return <Table headers={['العميل', 'حلق القضب', 'سعر الحلقة', 'إجمالي البيع']} empty="لا توجد مبيعات آجلة لهذا اليوم."
    rows={day.movements.filter(item => item.type === 'credit').map(item => ({
      key: item.number,
      cells: [item.party && <button className="text-link" onClick={() => onAccount(item.party!.id)}>{item.party.name}</button>,
        <bdi>{quantityLabel(item.quantity)}</bdi>, <Money value={item.rate ?? '0'} />, <Money value={item.amount} />],
    }))} />;
}

export function MovementList({ records, compact = false, empty }: { records: Movement[]; compact?: boolean; empty?: string }) {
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
