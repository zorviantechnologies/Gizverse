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
