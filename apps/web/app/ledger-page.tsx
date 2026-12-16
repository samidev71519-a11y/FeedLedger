import { LedgerScreen } from '../src/features/ledger/ledger-screen';
import { requireSession } from '../src/features/auth/session';
import type { Page } from '../src/features/ledger/navigation';

export type LedgerPageProps = { searchParams: Promise<{ date?: string | string[]; month?: string | string[] }> };

export async function LedgerPage({ page, searchParams }: LedgerPageProps & { page: Page }) {
  await requireSession();
  const { date, month } = await searchParams;
  return <LedgerScreen key={page} page={page}
    initialDate={typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''}
    initialMonth={typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : ''} />;
}
