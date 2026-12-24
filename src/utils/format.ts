/**
 * Shared Formatting & Pure Utility Helpers
 */
export function formatShortDate(iso: string, timeZone = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function sanitizeVenueAddress(address: string): string {
  return (address || '')
    .replace(/Innovation Block C,\s*/gi, '')
    .replace(/PPG Institute of Technology,\s*/gi, '')
    .trim();
}
