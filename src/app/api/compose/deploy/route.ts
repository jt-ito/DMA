import { NextResponse } from 'next/server';
import { getEnvironment, saveEnvironment } from '@/lib/store';
import { deployCompose } from '@/lib/docker';
import { DeploySchema } from '@/lib/validations';
import { assertComposeFile, ForbiddenPathError } from '@/lib/file-guard';
import { z } from 'zod';

export async function POST(request: Request) {
  try {
    const { envId, yamlContent, composeFilePath, pruneImages, envFilePath } = DeploySchema.parse(await request.json());

    const env = getEnvironment(envId);
    if (!env) {
      return NextResponse.json({ error: 'Environment not found' }, { status: 404 });
    }

    // Checked before saving, including paths saved earlier
    for (const p of [composeFilePath ?? env.composeFilePath, envFilePath ?? env.envFilePath]) {
      if (p) assertComposeFile(env, p);
    }

    // Save the compose yaml to the environment settings
    env.composeYaml = yamlContent;
    if (composeFilePath !== undefined) {
      env.composeFilePath = composeFilePath;
    }
    if (pruneImages !== undefined) {
      env.pruneImagesOnDeploy = pruneImages;
    }
    if (envFilePath !== undefined) {
      env.envFilePath = envFilePath;
    }
    saveEnvironment(env);

    // Deploy the compose file
    await deployCompose(env, yamlContent, env.composeFilePath, pruneImages, env.envFilePath);

    return NextResponse.json({ success: true });
  } catch (e: any) {
    if (e instanceof ForbiddenPathError) return NextResponse.json({ error: e.message }, { status: 403 });
    if (e instanceof z.ZodError) return NextResponse.json({ error: 'Invalid input', details: e.issues }, { status: 400 });
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
