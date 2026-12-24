import type { APIRoute } from 'astro';
import { getStore, persistStore } from '@/lib/store';
import { hashPassword, sha256 } from '@/lib/security';
import { jsonResponse } from '@/lib/auth';
import { z } from 'zod';

const schema = z.object({
  token: z.string().min(10),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: parsed.error.issues[0]?.message ?? 'Invalid input.' }, 400);
  }

  const db = getStore();
  const tokenHash = sha256(parsed.data.token);
  const idx = db.reset_tokens.findIndex(
    (t) => t.token_hash === tokenHash && new Date(t.expires_at).getTime() > Date.now(),
  );
  if (idx === -1) {
    return jsonResponse({ error: 'Reset token is invalid or has expired.' }, 400);
  }

  const entry = db.reset_tokens[idx];
  const profile = db.profiles.find((p) => p.id === entry.user_id);
  if (!profile) {
    return jsonResponse({ error: 'Account not found.' }, 404);
  }

  profile.password_hash = hashPassword(parsed.data.password);
  profile.updated_at = new Date().toISOString();
  db.reset_tokens.splice(idx, 1);
  persistStore(db);

  return jsonResponse({ ok: true, message: 'Password updated successfully. You may now sign in.' });
};
