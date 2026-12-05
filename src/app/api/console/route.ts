import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getEnvironment } from '@/lib/store';
import { executeCommand } from '@/lib/executor';
import { DebugCommandSchema } from '@/lib/validations';
import { logAudit } from '@/lib/audit';
import { parseDockerCommand } from '@/lib/docker-command';
import { composeFileArgs } from '@/lib/docker';

export const dynamic = 'force-dynamic';

// Runs a docker command on the environment's host. No shell is involved, but docker itself is still root-equivalent. Login is enforced by proxy.ts.
export async function POST(request: Request) {
  // SameSite cookies treat other ports on this host (e.g. a container's web UI) as same-site. Requiring a JSON
  // content type forces a CORS preflight on any cross-origin attempt, which then fails.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 });
  }

  try {
    const { envId, command, cwd, configFiles, environmentFiles } = DebugCommandSchema.parse(await request.json());
    const env = getEnvironment(envId);
    if (!env) return NextResponse.json({ error: 'Environment not found' }, { status: 404 });

    logAudit('console_exec', 'admin', request.headers.get('x-forwarded-for') || 'unknown', { envId, cwd, command });

    const args = parseDockerCommand(command);
    // In a project console, use the same compose and env files as Update, unless options like -f were typed
    if (cwd && args[0] === 'compose' && !args[1]?.startsWith('-')) {
      args.splice(1, 0, ...await composeFileArgs(env, cwd, configFiles, environmentFiles));
    }

    const { stdout, stderr } = await executeCommand(env, 'docker', args, cwd, 60_000);
    return NextResponse.json({ result: { stdout, stderr } });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.issues }, { status: 400 });
    }
    // A failing command is a normal console result, so return its output rather than an HTTP error.
    const stderr = error.killed ? 'Command timed out after 60 seconds.' : error.stderr || error.message || String(error);
    return NextResponse.json({ result: { stdout: error.stdout || '', stderr, code: error.code } });
  }
}
