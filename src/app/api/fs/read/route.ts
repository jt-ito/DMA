import { NextResponse } from 'next/server';
import { getEnvironment } from '@/lib/store';
import { executeCommand } from '@/lib/executor';
import { FsReadSchema } from '@/lib/validations';
import { z } from 'zod';
import { assertComposeFile, ForbiddenPathError } from '@/lib/file-guard';

const missCounts = new Map<string, number>();

export async function POST(request: Request) {
  let key = '';
  try {
    const body = await request.json();
    const validatedData = FsReadSchema.parse(body);
    const { envId, path } = validatedData;
    key = `${envId}:${path}`;

    const env = getEnvironment(envId);
    if (!env) {
      return NextResponse.json({ error: 'Environment not found' }, { status: 404 });
    }
    
    assertComposeFile(env, path);
    
    if (env.type === 'local') {
      const fs = await import('fs/promises');
      const pathModule = await import('path');
      const os = await import('os');
      const expandedPath = path.startsWith('~') ? path.replace(/^~/, os.homedir()) : path;
      const actualPath = pathModule.resolve(expandedPath);
      const content = await fs.readFile(actualPath, 'utf8');
      missCounts.delete(key);
      return NextResponse.json({ content });
    }

    // Replace leading ~ with $HOME
    const expandedPath = path.replace(/^~/, '$HOME');
    
    // Read file contents
    const command = `bash -c 'cat "${expandedPath}"'`;
    const { stdout } = await executeCommand(env, command);
    missCounts.delete(key);
    return NextResponse.json({ content: stdout });
  } catch (error: any) {
    if (error instanceof ForbiddenPathError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.issues }, { status: 400 });
    }
    
    // Missing file: local gives ENOENT, remote `cat` gives code 1 + "No such file"
    if (error.code === 'ENOENT' || /No such file or directory/.test(error.stderr || '')) {
      // The editor polls every 2s; log the first miss, then only every 30th, with a running count.
      if (missCounts.size > 1000) missCounts.clear(); // bound memory; paths come from user input
      const n = (missCounts.get(key) || 0) + 1;
      missCounts.set(key, n);
      if (n === 1 || n % 30 === 0) console.warn(`File not found: ${key} (x${n})`);
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    console.error('Error reading fs:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
