import fs from 'fs';
import path from 'path';
import os from 'os';
import { isComposeFileName } from './request-guards';
import type { Environment } from './executor';

export class ForbiddenPathError extends Error {}

// Resolves symlinks and Windows short names, including for files that do not exist yet.
function realPath(p: string): string {
  try {
    return fs.realpathSync.native(/*turbopackIgnore: true*/ p);
  } catch {
    const parent = path.dirname(p);
    return parent === p ? p : path.join(/*turbopackIgnore: true*/ realPath(parent), path.basename(p));
  }
}

// Throws unless the path is a compose/env file outside this app's own data folder (login hash, signing key, SSH secrets).
export function assertComposeFile(env: Environment, filePath: string): void {
  const refuse = () => {
    throw new ForbiddenPathError('Only .yml, .yaml and .env files (and their .bak copies) can be accessed.');
  };
  if (/[\0\r\n]/.test(filePath) || !isComposeFileName(filePath)) refuse();
  if (env.type !== 'local') return;

  const actual = realPath(path.resolve(/*turbopackIgnore: true*/ filePath.replace(/^~/, os.homedir())));
  const appData = realPath(path.join(/*turbopackIgnore: true*/ os.homedir(), '.docker-manager'));
  const relative = path.relative(appData.toLowerCase(), actual.toLowerCase());
  const insideAppData = !relative.startsWith('..') && !path.isAbsolute(relative);
  if (insideAppData || !isComposeFileName(actual)) refuse();
}
