import { LedgerPage, type LedgerPageProps } from '../ledger-page';

export default function Page(props: LedgerPageProps) {
  return <LedgerPage page="purchases" {...props} />;
}
