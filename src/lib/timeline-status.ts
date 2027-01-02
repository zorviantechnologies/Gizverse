import type { TimelineEvent, TimelineStatus } from './types';

const IST_OFFSET = '+05:30';
const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Automatically derives a timeline event's status from its start_at / end_at timestamps.
 * Falls back to the stored manual status if neither timestamp is set.
 */
export function computeTimelineStatus(
  ev: Pick<TimelineEvent, 'start_at' | 'end_at' | 'status'>,
  nowMs: number = Date.now(),
): TimelineStatus {
  const startMs = ev.start_at ? new Date(ev.start_at).getTime() : NaN;
  const endMs = ev.end_at ? new Date(ev.end_at).getTime() : NaN;
  const hasStart = Number.isFinite(startMs);
  const hasEnd = Number.isFinite(endMs);

  if (hasStart && hasEnd) {
    if (nowMs < startMs) return 'upcoming';
    if (nowMs <= endMs) return 'active';
    return 'completed';
  }
  if (hasStart) {
    return nowMs < startMs ? 'upcoming' : 'active';
  }
  if (hasEnd) {
    return nowMs <= endMs ? 'active' : 'completed';
  }
  return ev.status;
}

/**
 * Human-readable status label ("Active" is renamed to "Live" everywhere).
 */
export function getTimelineStatusLabel(status: TimelineStatus | string): string {
  if (status === 'active') return 'Live';
  if (status === 'completed') return 'Completed';
  return 'Upcoming';
}

/**
 * Converts an ISO timestamp string to `YYYY-MM-DDTHH:mm` in Asia/Kolkata (IST)
 * for use with HTML `<input type="datetime-local">`.
 */
export function isoToIstDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: IST_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
  } catch {
    return '';
  }
}

/**
 * Converts a `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`)
 * into a full ISO string in IST (`+05:30`).
 */
export function istDatetimeLocalToIso(localValue?: string | null): string | null {
  if (!localValue) return null;
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  // Already has timezone offset or Z
  if (/([+-]\d{2}:\d{2}|Z)$/i.test(trimmed)) {
    const d = new Date(trimmed);
    return Number.isFinite(d.getTime()) ? trimmed : null;
  }
  // Standard datetime-local: YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss
  const normalized = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  const withOffset = `${normalized}${IST_OFFSET}`;
  const d = new Date(withOffset);
  return Number.isFinite(d.getTime()) ? withOffset : null;
}

export function formatIstDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: IST_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}

export function formatIstTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '';
  }
}

export function formatIstDateRange(
  ev: Pick<TimelineEvent, 'start_at' | 'end_at' | 'event_date'>,
): string {
  const s = formatIstDate(ev.start_at);
  const e = formatIstDate(ev.end_at);
  if (s && e) return s === e ? s : `${s} – ${e}`;
  if (s) return s;
  if (e) return e;
  return ev.event_date;
}

export function formatIstTimeRange(
  ev: Pick<TimelineEvent, 'start_at' | 'end_at' | 'event_time'>,
): string {
  const s = formatIstTime(ev.start_at);
  const e = formatIstTime(ev.end_at);
  if (s && e) return `${s} – ${e} IST`;
  if (s) return `${s} IST`;
  if (e) return `Ends ${e} IST`;
  return ev.event_time;
}

export function formatDurationShort(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export type WindowState = 'before' | 'open' | 'ended';

export function getWindowState(
  startAt?: string | null,
  endAt?: string | null,
  nowMs: number = Date.now(),
): { state: WindowState; remainingMs: number } {
  const startMs = startAt ? new Date(startAt).getTime() : NaN;
  const endMs = endAt ? new Date(endAt).getTime() : NaN;
  const hasStart = Number.isFinite(startMs);
  const hasEnd = Number.isFinite(endMs);

  if (hasStart && nowMs < startMs) {
    return { state: 'before', remainingMs: startMs - nowMs };
  }
  if (hasEnd && nowMs > endMs) {
    return { state: 'ended', remainingMs: 0 };
  }
  return {
    state: 'open',
    remainingMs: hasEnd ? Math.max(0, endMs - nowMs) : 0,
  };
}
