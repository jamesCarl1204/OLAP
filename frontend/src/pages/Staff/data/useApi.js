import { useCallback, useEffect, useState } from 'react';

// Small GET helper for staff pages (cookie auth, redirects to /login on 401).
export function useApi(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch(path, { credentials: 'include' });
      if (res.status === 401) { window.location.assign('/login'); return; }
      if (!res.ok) throw new Error('failed');
      setData(await res.json());
      setError('');
    } catch {
      setError('Cannot load data from the server.');
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load };
}