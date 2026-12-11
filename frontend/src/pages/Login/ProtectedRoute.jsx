import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { HOME_BY_ROLE } from './roles.js';

// Asks the server who is signed in (cookie is httpOnly, so JS can't read it).
// roles: which account roles may open this section. Others are sent to their own home.
export default function ProtectedRoute({ roles = ['admin', 'staff'] }) {
  const [auth, setAuth] = useState({ status: 'loading', user: null });

  useEffect(() => {
    let alive = true;
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) return alive && setAuth({ status: 'denied', user: null });
        const data = await res.json();
        if (alive) setAuth({ status: 'ok', user: data.user });
      })
      .catch(() => alive && setAuth({ status: 'denied', user: null }));
    return () => { alive = false; };
  }, []);

  if (auth.status === 'loading') return null;
  if (auth.status === 'denied' || !auth.user) return <Navigate to="/login" replace />;
  if (!roles.includes(auth.user.role)) return <Navigate to={HOME_BY_ROLE[auth.user.role] || '/login'} replace />;
  return <Outlet context={{ user: auth.user }} />;
}