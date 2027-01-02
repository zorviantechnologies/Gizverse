import type { APIRoute } from 'astro';
import { generateId, getStore, persistStore } from '@/lib/store';
import { hydrateStoreFromSupabase, saveStateSlice } from '@/lib/supabase-state';
import { checkRateLimit, hashIp } from '@/lib/security';
import { jsonResponse } from '@/lib/auth';
import { contactSchema, formatZodError } from '@/lib/validation';

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ipHash = hashIp(clientAddress || 'local');
  if (!checkRateLimit(`contact:${ipHash}`, 8, 60_000)) {
    return jsonResponse({ error: 'Rate limit reached. Please wait a minute before sending another message.' }, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: formatZodError(parsed.error) }, 400);
  }

  const now = new Date().toISOString();
  const db = getStore();
  await hydrateStoreFromSupabase(db);
  const record = {
    id: generateId('msg'),
    full_name: parsed.data.full_name,
    email: parsed.data.email.toLowerCase(),
    subject: parsed.data.subject,
    message: parsed.data.message,
    status: 'new' as const,
    ip_hash: ipHash,
    created_at: now,
    updated_at: now,
  };
  db.contact_messages.unshift(record);
  persistStore(db);
  await saveStateSlice('contact_messages', db.contact_messages);

  return jsonResponse({
    ok: true,
    id: record.id,
    message: 'Thank you! Your inquiry has been received by the Tech Titans Association team.',
  }, 201);
};
