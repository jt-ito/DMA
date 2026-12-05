'use client';

// Sends the user to the login page when any API call says the session is gone. Patched at module
// load (not in an effect) so it is in place before other components make their first request.
if (typeof window !== 'undefined') {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const res = await originalFetch(...args);
    const { origin, pathname } = new URL(res.url || '/', window.location.href);
    // /api/auth is excluded: its 401 means a wrong password, which the login form shows itself
    if (res.status === 401 && origin === window.location.origin && pathname.startsWith('/api/') && !pathname.startsWith('/api/auth')) {
      window.location.replace('/login');
      return new Promise<Response>(() => {}); // never settles, so no error popup flashes while leaving
    }
    return res;
  };
}

export function SessionGuard() {
  return null;
}
