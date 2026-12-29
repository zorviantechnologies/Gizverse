export type PassEventType = 'checkin' | 'refreshments' | 'food';

/**
 * Client-safe helper to detect whether a timeline event card should display
 * the one-time QR scanner button. Contains NO secret QR codes.
 */
export function detectPassEventType(title?: string, icon?: string): PassEventType | null {
  const lowerTitle = (title ?? '').toLowerCase();
  if (icon === 'QrCode' || lowerTitle.includes('check-in') || lowerTitle.includes('check in') || lowerTitle.includes('checkin')) {
    return 'checkin';
  }
  if (icon === 'Coffee' || lowerTitle.includes('refreshment')) {
    return 'refreshments';
  }
  if (
    icon === 'UtensilsCrossed' ||
    lowerTitle.includes('food') ||
    lowerTitle.includes('meal') ||
    lowerTitle.includes('lunch') ||
    lowerTitle.includes('breakfast') ||
    lowerTitle.includes('dinner')
  ) {
    return 'food';
  }
  return null;
}
