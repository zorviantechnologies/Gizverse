import type { APIRoute } from 'astro';
import { clearSessionCookie, jsonResponse } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseServerClient } from '@/lib/supabase';

export const POST: APIRoute = async ({ request, cookies }) => {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient(request, cookies);
    if (supabase) await supabase.auth.signOut().catch(() => {});
  }
  clearSessionCookie(cookies);
  return jsonResponse({ ok: true, redirectTo: '/' });
};
