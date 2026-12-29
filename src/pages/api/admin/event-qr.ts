import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { EVENT_QR_CONFIG, isValidEventPassType } from '@/lib/event-qr';

export const GET: APIRoute = async ({ url, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff'])) {
    return forbiddenResponse('Admin or check-in staff role required.');
  }

  const typeParam = url.searchParams.get('type');
  if (!isValidEventPassType(typeParam)) {
    return jsonResponse({ error: 'Invalid QR type. Expected checkin, refreshments, or food.' }, 400);
  }

  const config = EVENT_QR_CONFIG[typeParam];
  const qrDataUrl = await QRCode.toDataURL(config.code, {
    width: 512,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#060B14',
      light: '#FFFFFF',
    },
  });

  return jsonResponse({
    type: config.type,
    label: config.label,
    tokenTitle: config.tokenTitle,
    code: config.code,
    description: config.description,
    qrDataUrl,
  });
};
