// Environment helpers (server-only keys are never exported to client code)
export function getEnv(key: string, fallback = ''): string {
  if (typeof process !== 'undefined' && process.env && process.env[key] !== undefined) {
    return process.env[key] as string;
  }
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  if (metaEnv && metaEnv[key] !== undefined) {
    return metaEnv[key] as string;
  }
  return fallback;
}

export function isSupabaseConfigured(): boolean {
  const url = getEnv('PUBLIC_SUPABASE_URL');
  const anon = getEnv('PUBLIC_SUPABASE_ANON_KEY');
  return Boolean(url && anon && url.startsWith('http'));
}

export function getSupabaseConfig() {
  return {
    url: getEnv('PUBLIC_SUPABASE_URL'),
    anonKey: getEnv('PUBLIC_SUPABASE_ANON_KEY'),
    serviceRoleKey: getEnv('SUPABASE_SERVICE_ROLE_KEY'),
  };
}

export function getSessionSecret(): string {
  const s = getEnv('SESSION_SECRET', 'gizverse-dev-secret-change-in-production-2026');
  return s.length >= 16 ? s : `${s}-gizverse-2026-pad`;
}

export function getMaxUploadBytes(): number {
  const raw = Number(getEnv('MAX_UPLOAD_BYTES', String(15 * 1024 * 1024)));
  return Number.isFinite(raw) && raw > 0 ? raw : 15 * 1024 * 1024;
}

export function getLocalUploadDir(): string {
  return getEnv('LOCAL_UPLOAD_DIR', './data/uploads');
}
