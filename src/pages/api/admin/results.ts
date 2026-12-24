import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { PrizeCategory } from '@/lib/types';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'upsert_winner' | 'delete_winner' | 'publish_shortlist' | 'publish_winners';
    winner_id?: string;
    team_id?: string;
    prize_category?: PrizeCategory;
    award_title?: string;
    prize_amount?: string;
    project_description?: string;
    publish?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const now = new Date().toISOString();

  if (body.action === 'publish_shortlist') {
    const nextPub = Boolean(body.publish);
    db.event_settings.shortlist_published = nextPub;
    for (const sh of db.shortlisted_teams) {
      sh.is_published = nextPub && sh.status === 'shortlisted';
      sh.updated_by = user.id;
      sh.updated_at = now;
    }
    logAudit(db, user, nextPub ? 'SHORTLIST_PUBLISHED' : 'SHORTLIST_UNPUBLISHED', 'event_settings', 'shortlist', {
      published: nextPub,
    });
    persistStore(db);
    return jsonResponse({ ok: true, shortlist_published: nextPub });
  }

  if (body.action === 'publish_winners') {
    const nextPub = Boolean(body.publish);
    db.event_settings.winners_published = nextPub;
    for (const w of db.winners) {
      w.is_published = nextPub;
      if (nextPub && !w.approved_by) {
        w.approved_by = user.id;
        w.approved_at = now;
      }
      w.updated_at = now;
    }
    logAudit(db, user, nextPub ? 'WINNERS_PUBLISHED' : 'WINNERS_UNPUBLISHED', 'event_settings', 'winners', {
      published: nextPub,
    });
    persistStore(db);
    return jsonResponse({ ok: true, winners_published: nextPub });
  }

  if (body.action === 'upsert_winner' && body.team_id && body.prize_category && body.award_title) {
    let w = db.winners.find((x) => x.id === body.winner_id || x.team_id === body.team_id);
    if (w) {
      w.prize_category = body.prize_category;
      w.award_title = body.award_title.trim();
      w.prize_amount = String(body.prize_amount ?? '').trim();
      w.project_description = String(body.project_description ?? '').trim();
      w.approved_by = user.id;
      w.approved_at = now;
      w.updated_at = now;
    } else {
      w = {
        id: generateId('win'),
        team_id: body.team_id,
        prize_category: body.prize_category,
        award_title: body.award_title.trim(),
        prize_amount: String(body.prize_amount ?? '').trim(),
        project_description: String(body.project_description ?? '').trim(),
        project_image_url: null,
        is_published: db.event_settings.winners_published,
        approved_by: user.id,
        approved_at: now,
        created_at: now,
        updated_at: now,
      };
      db.winners.push(w);
    }
    logAudit(db, user, 'WINNER_APPROVED', 'winners', w.id, { team_id: w.team_id, award: w.award_title });
    persistStore(db);
    return jsonResponse({ ok: true, winner: w });
  }

  if (body.action === 'delete_winner' && body.winner_id) {
    db.winners = db.winners.filter((w) => w.id !== body.winner_id);
    logAudit(db, user, 'WINNER_REMOVED', 'winners', body.winner_id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Invalid results action.' }, 400);
};
