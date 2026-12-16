import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { currencyName, currencySymbol, formatMoney, type Money as Amount } from './format';

export function Money({ value }: { value: Amount }) {
  return <span className="money"><bdi>{formatMoney(value)}</bdi><small title={currencyName}> {currencySymbol}</small></span>;
}

export function Panel({ title, children, action, className = '' }: {
  title: string; children: ReactNode; action?: ReactNode; className?: string;
}) {
  return <section className={'panel ' + className}><header className="panel-head"><h2>{title}</h2>{action}</header>{children}</section>;
}

export function Table({ headers, rows, empty = 'لا توجد حركات مسجلة.' }: {
  headers: string[]; rows: { key: string | number; cells: ReactNode[] }[]; empty?: string;
}) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  return <div className="table-responsive table-scroll"><table className="table align-middle"><thead><tr>{headers.map(header => <th key={header} scope="col">{header}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.key}>{row.cells.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function Modal({ title, onDismiss, children, wide = false, busy = false }: {
  title: string; onDismiss: () => void; children: ReactNode; wide?: boolean; busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={wide ? 'wide' : ''} aria-labelledby="dialog-title" onCancel={event => {
    event.preventDefault();
    if (!busy) onDismiss();
  }}>
    <header className="dialog-head"><h2 id="dialog-title">{title}</h2><button type="button" className="icon-button" aria-label="إغلاق النافذة" onClick={onDismiss} disabled={busy}><X /></button></header>
    <div className="dialog-body">{children}</div>
  </dialog>;
}
