// Run: node src/lib/docker-command.check.mjs  (needs Node 22.18+)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseDockerCommand as p } from "./docker-command.ts";
assert.deepEqual(p('docker compose ps'), ['compose', 'ps']);
assert.deepEqual(p('docker ps --format "{{.Names}} {{.Status}}"'), ['ps', '--format', '{{.Names}} {{.Status}}']);
assert.deepEqual(p("docker exec web sh -c 'ls /'"), ['exec', 'web', 'sh', '-c', 'ls /']);
assert.deepEqual(p('docker ps; rm -rf /'), ['ps;', 'rm', '-rf', '/']);
for (const bad of ['rm -rf /', 'dockerx ps', '/tmp/docker ps', '', 'docker ps "oops']) assert.throws(() => p(bad), undefined, bad);
console.log('parser ok');
