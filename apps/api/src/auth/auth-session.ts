import { createHash } from 'node:crypto';

export const sessionCookieName = 'feedledger_session';
export const sessionSeconds = 60 * 60 * 12;

export function tokenHash(cookie?: string) {
  const token = cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith(sessionCookieName + '='))?.slice(sessionCookieName.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookie(token: string, maxAge: number) {
  const secure = process.env.VERCEL === '1' || process.env.AUTH_COOKIE_SECURE === '1' ? '; Secure' : '';
  return sessionCookieName + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + secure;
}
