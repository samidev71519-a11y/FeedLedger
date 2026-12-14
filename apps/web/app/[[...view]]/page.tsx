import { notFound } from 'next/navigation';
import { LedgerScreen } from '../ledger-screen';
import { pages, type Page } from '../model';

export default async function PageRoute({ params, searchParams }: {
  params: Promise<{ view?: string[] }>;
  searchParams: Promise<{ date?: string | string[]; month?: string | string[] }>;
}) {
  const { view = [] } = await params;
  const path = '/' + view.join('/');
  const page = (Object.keys(pages) as Page[]).find(key => pages[key].path === path);
  if (!page) notFound();
  const { date, month } = await searchParams;
  return <LedgerScreen key={path} page={page}
    initialDate={typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''}
    initialMonth={typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : ''} />;
}
