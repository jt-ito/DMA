import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getEnvironment } from '@/lib/store';
import { writeTextFile } from '@/lib/executor';
import { FsWriteSchema } from '@/lib/validations';
import { assertComposeFile, ForbiddenPathError } from '@/lib/file-guard';

export async function POST(request: Request) {
  try {
    const { envId, path, content } = FsWriteSchema.parse(await request.json());
    const env = getEnvironment(envId);
    if (!env) {
      return NextResponse.json({ error: 'Environment not found' }, { status: 404 });
    }

    assertComposeFile(env, path);
    await writeTextFile(env, path, content);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e instanceof ForbiddenPathError) return NextResponse.json({ error: e.message }, { status: 403 });
    if (e instanceof z.ZodError) return NextResponse.json({ error: 'Invalid input', details: e.issues }, { status: 400 });
    return NextResponse.json({ error: e.message || String(e) }, { status: 500 });
  }
}
