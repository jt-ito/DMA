import fs from 'fs';
import path from 'path';
import os from 'os';

export const knownHostsFile = path.join(/*turbopackIgnore: true*/ os.homedir(), '.docker-manager', 'known_hosts.json');

// Trust on first use: remember each server's key fingerprint and refuse the connection if it changes.
export function checkHostKey(host: string, fingerprint: string, file = knownHostsFile): boolean {
  let known: Record<string, string> = {};
  try {
    known = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, 'utf-8'));
  } catch (e: any) {
    if (e.code !== 'ENOENT') return false; // unreadable or corrupt: do not silently re-trust
  }
  if (known[host]) return known[host] === fingerprint;
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  fs.writeFileSync(/*turbopackIgnore: true*/ file, JSON.stringify({ ...known, [host]: fingerprint }, null, 2), { mode: 0o600 });
  return true;
}
