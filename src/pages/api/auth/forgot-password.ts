import type { APIRoute } from 'astro';
import { getStore, persistStore } from '@/lib/store';
import { randomToken, sha256 } from '@/lib/security';
import { jsonResponse } from '@/lib/auth';
import { z } from 'zod';

const schema = z.object({ email: z.string().trim().email() });

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: 'Enter a valid email address.' }, 400);
  }

  const db = getStore();
  const profile = db.profiles.find((p) => p.email.toLowerCase() === parsed.data.email.toLowerCase());
  let demoResetToken: string | undefined;
  if (profile) {
    const raw = randomToken(16);
    db.reset_tokens.push({
      token_hash: sha256(raw),
      user_id: profile.id,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    });
    persistStore(db);
    // In production, send `raw` strictly via email service (never return in JSON)
    if (process.env.NODE_ENV !== 'production') {
      demoResetToken = raw;
    }
  }

  return jsonResponse({
    ok: true,
    message: 'If an account matches that email, password reset instructions have been issued.',
    ...(demoResetToken ? { demoResetUrl: `/reset-password?token=${demoResetToken}` } : {}),
  });
};
