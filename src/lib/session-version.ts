import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

const epochFile = path.join(/*turbopackIgnore: true*/ os.homedir(), '.docker-manager', 'session-epoch');

// Stored in each session token. Changes when the password changes or someone logs out, ending old sessions.
export function sessionVersion(): string {
  let epoch = '';
  try { epoch = fs.readFileSync(epochFile, 'utf-8'); } catch { /* nobody has logged out yet */ }
  return crypto.createHash('sha256').update(`${process.env.ADMIN_PASSWORD_HASH}|${epoch}`).digest('hex');
}

export function revokeSessions(): void {
  fs.mkdirSync(path.dirname(epochFile), { recursive: true });
  fs.writeFileSync(epochFile, crypto.randomUUID(), { mode: 0o600 });
}
