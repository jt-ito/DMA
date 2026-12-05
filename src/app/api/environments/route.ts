import { NextResponse } from 'next/server';
import { getEnvironments, getEnvironment, saveEnvironment, deleteEnvironment } from '@/lib/store';
import type { Environment } from '@/lib/executor';
import { EnvironmentSchema, EnvIdSchema } from '@/lib/validations';
import { z } from 'zod';

// SSH secrets stay on the server
function withoutSecrets({ password, privateKey, ...rest }: Environment) {
  return rest;
}

export async function GET() {
  return NextResponse.json(getEnvironments().map(withoutSecrets));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedData = EnvironmentSchema.parse(body);
    // The browser never receives secrets, so keep the saved ones unless new ones are sent. Not when the
    // server or user changes: that would hand the saved password to a different machine.
    const existing = getEnvironment(validatedData.id);
    const sameTarget = existing && existing.host === validatedData.host && existing.username === validatedData.username;
    const merged: Environment = {
      ...(existing && withoutSecrets(existing)),
      ...(sameTarget && { password: existing.password, privateKey: existing.privateKey }),
      ...validatedData,
    };
    saveEnvironment(merged);
    return NextResponse.json({ success: true, environment: withoutSecrets(merged) });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.issues }, { status: 400 });
    }
    console.error('Error saving environment:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawId = searchParams.get('id');
  
  if (!rawId) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  try {
    const id = EnvIdSchema.parse(rawId);
    deleteEnvironment(id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.issues }, { status: 400 });
    }
    console.error('Error deleting environment:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
