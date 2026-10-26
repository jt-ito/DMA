// localStorage stays as a synchronous cache; every write is mirrored to /api/ui-state so all browsers share it.
const SHARED = /^(knownProjects:|projectOrder:|collapsedProjects$)/;

export function persist(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  fetch('/api/ui-state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
  }).catch(() => {});
}

// Pull the server copy into localStorage; push up anything only this browser has (first-run migration).
export async function hydrate(): Promise<void> {
  try {
    const res = await fetch('/api/ui-state');
    if (!res.ok) return;
    const server: Record<string, any> = await res.json();

    for (const [key, value] of Object.entries(server)) {
      if (!SHARED.test(key)) continue;
      if (key.startsWith('knownProjects:')) {
        // Union by WorkingDir; this browser's entries win so a fresh scan isn't lost.
        const local = JSON.parse(localStorage.getItem(key) || '[]');
        const merged = new Map<string, any>();
        [...value, ...local].forEach((p: any) => merged.set(p.WorkingDir, p));
        persist(key, [...merged.values()]);
      } else {
        localStorage.setItem(key, JSON.stringify(value));
      }
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      if (SHARED.test(key) && !(key in server)) {
        try { persist(key, JSON.parse(localStorage.getItem(key)!)); } catch {}
      }
    }
  } catch {}
}
