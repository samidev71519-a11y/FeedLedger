import { getLedgerSession, needsLedgerSetup, sessionCookieName } from '@feedledger/api/http';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';

const api = process.env.FEEDLEDGER_API_URL ?? 'http://127.0.0.1:4000';
const embedded = process.env.FEEDLEDGER_BACKEND_EMBEDDED === '1';

export const getSession = cache(async () => {
  const token = (await cookies()).get(sessionCookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const cookie = sessionCookieName + '=' + token;
  if (embedded) return getLedgerSession(cookie);

  const response = await fetch(api + '/api/auth/session', { headers: { cookie }, cache: 'no-store' });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Could not verify the ledger session.');
  return response.json() as Promise<{ id: string; username: string } | null>;
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect('/login');
  return session;
}

export async function setupRequired() {
  await connection();
  if (embedded) return needsLedgerSetup();
  const response = await fetch(api + '/api/auth/setup', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not verify ledger setup.');
  return (await response.json() as { required: boolean }).required;
}
