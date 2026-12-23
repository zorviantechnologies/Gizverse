import type { APIRoute } from 'astro';
import { jsonResponse } from '@/lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  return jsonResponse({ user: locals.user ?? null });
};
