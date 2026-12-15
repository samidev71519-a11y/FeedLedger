import { Money, Panel, Table } from '../../../shared/components';
import { quantityLabel } from '../../../shared/format';
import type { Day } from '../ledger-model';

export function Purchases({ day, onAccount }: { day: Day; onAccount: (id: string) => void }) {
  return <Panel title="مشتريات القضب">
    <Table headers={['المستند', 'المورد', 'حلق القضب', 'إجمالي الشراء', 'المدفوع عند الشراء', 'المتبقي للمورد']} empty="لا توجد مشتريات قضب لهذا اليوم."
      rows={day.movements.filter(item => item.type === 'purchase').map(item => ({ key: item.number, cells: [
        <bdi>#{item.number}</bdi>, item.party && <button className="text-link" onClick={() => onAccount(item.party!.id)}>{item.party.name}</button>,
        <bdi>{quantityLabel(item.quantity)}</bdi>, <Money value={item.amount} />, <Money value={item.initialPaid} />, <Money value={item.balance ?? '0'} />,
      ] }))} />
  </Panel>;
}
