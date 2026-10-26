import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { z } from 'zod';

// UI preferences (project order, collapsed panels, remembered projects), shared by every browser/app window.
const dir = path.join(os.homedir(), '.docker-manager');
const file = path.join(dir, 'ui-state.json');

const Body = z.object({
  key: z.string().regex(/^(knownProjects:[A-Za-z0-9_-]{1,50}|projectOrder:[A-Za-z0-9_-]{1,50}|collapsedProjects)$/),
  value: z.unknown().refine(v => JSON.stringify(v).length < 200_000, 'Too large'),
});

function read(): Record<string, unknown> {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { return {}; }
}

export async function GET() {
  return NextResponse.json(read());
}

export async function POST(request: Request) {
  try {
    const { key, value } = Body.parse(await request.json());
    fs.mkdirSync(dir, { recursive: true });
    // ponytail: read-modify-write without a lock; fine for one user, add a lock if multiple writers appear
    fs.writeFileSync(file, JSON.stringify({ ...read(), [key]: value }, null, 2));
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
