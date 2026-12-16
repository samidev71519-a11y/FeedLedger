'use client';

import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../shared/api';

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function logout() {
    setBusy(true);
    setError(false);
    try {
      await api('/auth/logout', {});
      window.location.replace('/login');
    } catch {
      setBusy(false);
      setError(true);
    }
  }

  return <>
    <button type="button" className="nav-item logout-button" onClick={logout} disabled={busy}>
      <LogOut aria-hidden />{busy ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}
    </button>
    {error && <p role="alert">تعذّر تسجيل الخروج. حاول مرة أخرى.</p>}
  </>;
}
