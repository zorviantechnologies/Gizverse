import type { APIRoute } from 'astro';
import { getPublicStats, getStore } from '@/lib/store';
import { jsonResponse } from '@/lib/auth';

export const GET: APIRoute = async () => {
  const db = getStore();
  const publicSettings = {
    ...db.event_settings,
    contact_info: {
      ...db.event_settings.contact_info,
      coordinators: db.event_settings.contact_info.coordinators.filter((c) => c.isPublic),
    },
  };
  return jsonResponse({
    settings: publicSettings,
    stats: getPublicStats(db),
    announcements: db.announcements.filter((a) => a.is_published && a.audience === 'all'),
  });
};
