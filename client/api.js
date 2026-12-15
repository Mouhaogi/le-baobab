import { useEffect, useState } from 'react';

// The browser automatically sends our HttpOnly session cookie to the same server.
export async function api(path, method = 'GET', data) {
  const response = await fetch('/api' + path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error);
    if (response.status === 401 && path !== '/auth/login') {
      window.dispatchEvent(new Event('signed-out'));
    }
    throw error;
  }
  return result;
}

// Reload on a route change and ignore a late answer for a previous date or page.
export function useData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    setData(null);
    setError('');
    api(path)
      .then(result => { if (current) setData(result); })
      .catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [path, version]);
  return { data, error, refresh: () => setVersion(v => v + 1) };
}
