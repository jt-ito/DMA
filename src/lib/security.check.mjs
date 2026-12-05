// Run: node src/lib/security.check.mjs  (needs Node 22.18+)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isCrossOrigin, isComposeFileName } from './request-guards.ts';
import { checkHostKey } from './known-hosts.ts';

const cross = h => isCrossOrigin(new Headers({ host: 'box:3000', ...h }));
assert.equal(cross({}), false);
assert.equal(cross({ origin: 'http://box:3000', 'sec-fetch-site': 'same-origin' }), false);
for (const h of [{ origin: 'http://box:8080' }, { origin: 'null' }, { 'sec-fetch-site': 'same-site' }]) assert.equal(cross(h), true);

for (const ok of ['/a/docker-compose.yml', 'C:\a\.env', '/a/.env.local', '/a/stack.env', '/a/x.yaml.bak']) assert.equal(isComposeFileName(ok), true, ok);
for (const bad of ['/a/run.bat', '/a/authorized_keys', '/a/x.yml/evil.sh', '/a/environment']) assert.equal(isComposeFileName(bad), false, bad);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hosts-'));
const file = path.join(dir, 'known.json');
assert.equal(checkHostKey('h:22', 'one', file), true);
assert.equal(checkHostKey('h:22', 'one', file), true);
assert.equal(checkHostKey('h:22', 'two', file), false);
fs.writeFileSync(file, 'corrupt');
assert.equal(checkHostKey('h:22', 'one', file), false);
fs.rmSync(dir, { recursive: true });
console.log('security checks ok');
