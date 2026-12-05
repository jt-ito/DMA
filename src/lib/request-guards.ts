// Pure checks on incoming requests and input, kept import-free so they can be tested directly.

// True when a browser on another origin sent the request. SameSite cookies do not stop this for other
// ports on the same host. Requests without these headers are not from a browser page.
export function isCrossOrigin(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return true;
  const origin = headers.get('origin');
  if (!origin) return false;
  try {
    const { host } = new URL(origin);
    return host !== headers.get('host') && host !== headers.get('x-forwarded-host');
  } catch {
    return true; // "null" or garbage
  }
}

// The file endpoints only exist to edit compose projects.
export function isComposeFileName(filePath: string): boolean {
  const name = filePath.split(/[\\/]/).pop() || '';
  return /(\.(ya?ml|env)|^\.env(\.[\w-]+)*)(\.bak)?$/i.test(name);
}
