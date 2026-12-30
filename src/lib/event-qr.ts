import crypto from 'node:crypto';

export type EventPassType = 'checkin' | 'refreshments' | 'food';

export interface EventQrConfig {
  type: EventPassType;
  label: string;
  tokenTitle: string;
  tokenPrefix: string;
  code: string;
  description: string;
  locationNote: string;
}

/**
 * SERVER-ONLY permanent event QR configuration.
 * Do NOT import this module from client-side React components so the
 * permanent QR codes are never leaked to public browser bundles.
 */
export const EVENT_QR_CONFIG: Record<EventPassType, EventQrConfig> = {
  checkin: {
    type: 'checkin',
    label: 'Check-in',
    tokenTitle: 'CHECK-IN TOKEN',
    tokenPrefix: 'CHK',
    code: 'GZV-CHK-2K27',
    description: 'Permanent QR for participant on-campus check-in verification.',
    locationNote: 'Main Auditorium Lobby · PPG Institute of Technology',
  },
  refreshments: {
    type: 'refreshments',
    label: 'Refreshments',
    tokenTitle: 'REFRESHMENTS TOKEN',
    tokenPrefix: 'REF',
    code: 'GZV-REF-2K27',
    description: 'Permanent QR for beverage & snacks counter redemption.',
    locationNote: 'Refreshments Counter · Event Arena',
  },
  food: {
    type: 'food',
    label: 'Food',
    tokenTitle: 'FOOD TOKEN',
    tokenPrefix: 'FOD',
    code: 'GZV-FOD-2K27',
    description: 'Permanent QR for dining hall meal pass verification.',
    locationNote: 'Dining Hall · PPG Institute of Technology',
  },
};

export const PASS_TOKEN_DURATION_SECONDS = 20;

export function isValidEventPassType(value: unknown): value is EventPassType {
  return value === 'checkin' || value === 'refreshments' || value === 'food';
}

export function generateDisplayTokenCode(prefix: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}-${suffix}`;
}

export function getQrUnlockVersions(db: {
  event_settings: { qr_unlock_versions?: Partial<Record<EventPassType, number>> };
}): Record<EventPassType, number> {
  const v = db.event_settings.qr_unlock_versions ?? {};
  return {
    checkin: Math.max(1, Number(v.checkin) || 1),
    refreshments: Math.max(1, Number(v.refreshments) || 1),
    food: Math.max(1, Number(v.food) || 1),
  };
}

export function getUnlockVersion(
  db: { event_settings: { qr_unlock_versions?: Partial<Record<EventPassType, number>> } },
  type: EventPassType,
): number {
  return getQrUnlockVersions(db)[type];
}

export function bumpUnlockVersion(
  db: { event_settings: { qr_unlock_versions?: Partial<Record<EventPassType, number>>; updated_at?: string } },
  type: EventPassType,
): number {
  const current = getQrUnlockVersions(db);
  const next = current[type] + 1;
  db.event_settings.qr_unlock_versions = {
    ...current,
    [type]: next,
  };
  db.event_settings.updated_at = new Date().toISOString();
  return next;
}
