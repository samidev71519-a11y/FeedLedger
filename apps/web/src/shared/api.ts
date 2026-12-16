export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api' + path, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (response.status === 401 && path !== '/auth/login' && typeof window !== 'undefined') {
    window.location.replace('/login');
  }
  if (!response.ok || !data) {
    throw new ApiError(response.status < 500 && data?.message ? data.message : 'تعذّر الاتصال بدفتر الأعلاف. حاول مجددًا.', response.status);
  }
  return data;
}
