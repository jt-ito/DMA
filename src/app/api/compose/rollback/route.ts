import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getEnvironment } from '@/lib/store';
import { executeCommand } from '@/lib/executor';
import { EnvIdSchema } from '@/lib/validations';

const ImageId = z.string().regex(/^sha256:[a-f0-9]{64}$/);
// Must not start with '-' or it would be parsed as a docker option.
const ImageRef = z.string().min(1).max(512).regex(/^[a-zA-Z0-9_][a-zA-Z0-9_:\/\.\-\@]*$/);

const Schema = z.discriminatedUnion('action', [
  z.object({
    envId: EnvIdSchema,
    action: z.literal('snapshot'),
    containerIds: z.array(z.string().regex(/^[a-fA-F0-9]+$/)).min(1).max(500),
  }),
  z.object({
    envId: EnvIdSchema,
    action: z.literal('restore'),
    images: z.array(z.object({ image: ImageRef, id: ImageId })).min(1).max(500),
  }),
]);

export async function POST(request: Request) {
  try {
    const body = Schema.parse(await request.json());
    const env = getEnvironment(body.envId);
    if (!env) return NextResponse.json({ error: 'Environment not found' }, { status: 404 });

    if (body.action === 'snapshot') {
      // Config.Image is the reference compose uses (e.g. foo:latest); .Image is the image ID it currently points to.
      const { stdout } = await executeCommand(env, 'docker', ['inspect', '--format', '{{.Config.Image}} {{.Image}}', ...body.containerIds]);
      const seen = new Map<string, string>();
      for (const line of stdout.trim().split('\n')) {
        const [image, id] = line.trim().split(' ');
        // Skip images referenced by ID or digest: there is no tag to move back.
        if (!image || !id || image.startsWith('sha256:') || image.includes('@')) continue;
        seen.set(image, id);
      }
      return NextResponse.json({ images: [...seen].map(([image, id]) => ({ image, id })) });
    }

    // restore: point each tag back at the old image so `compose up -d` uses it without pulling
    for (const { image, id } of body.images) {
      await executeCommand(env, 'docker', ['tag', id, image]);
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: String(error?.stderr?.trim() || error?.message || 'Internal Server Error').slice(0, 4000) }, { status: 500 });
  }
}
