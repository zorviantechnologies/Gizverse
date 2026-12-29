import React from 'react';
import {
  ClipboardList,
  Lightbulb,
  CheckSquare,
  QrCode,
  Coffee,
  DoorOpen,
  UtensilsCrossed,
  Trophy,
  MessageSquareHeart,
  CalendarClock,
  Clock,
  Sparkles,
  Megaphone,
  FileCode2,
  Users,
  Scale,
} from 'lucide-react';

export const TIMELINE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  ClipboardList,
  Lightbulb,
  CheckSquare,
  QrCode,
  Coffee,
  DoorOpen,
  UtensilsCrossed,
  Trophy,
  MessageSquareHeart,
  CalendarClock,
  Clock,
  Sparkles,
  Megaphone,
  FileCode2,
  Users,
  Scale,
};

export const TIMELINE_ICON_OPTIONS: { value: string; label: string }[] = [
  { value: 'ClipboardList', label: 'Registration & Payment' },
  { value: 'Lightbulb', label: 'Problem Statements' },
  { value: 'CheckSquare', label: 'Shortlisting Results' },
  { value: 'QrCode', label: 'Check-in' },
  { value: 'Coffee', label: 'Refreshments' },
  { value: 'DoorOpen', label: 'Room Allocation' },
  { value: 'UtensilsCrossed', label: 'Food' },
  { value: 'Trophy', label: 'Final Results' },
  { value: 'MessageSquareHeart', label: 'Feedback' },
  { value: 'FileCode2', label: 'Submissions' },
  { value: 'Users', label: 'Judges / Teams' },
  { value: 'Scale', label: 'Evaluation' },
  { value: 'Megaphone', label: 'Announcement' },
  { value: 'Sparkles', label: 'Highlight' },
  { value: 'Clock', label: 'Clock' },
  { value: 'CalendarClock', label: 'Schedule' },
];

export function resolveTimelineIconName(icon?: string, title?: string): string {
  if (icon && TIMELINE_ICON_MAP[icon]) return icon;
  const lower = (title ?? '').toLowerCase();
  if (lower.includes('regist') || lower.includes('payment')) return 'ClipboardList';
  if (lower.includes('problem')) return 'Lightbulb';
  if (lower.includes('shortlist')) return 'CheckSquare';
  if (lower.includes('check-in') || lower.includes('check in') || lower.includes('checkin')) return 'QrCode';
  if (lower.includes('refresh')) return 'Coffee';
  if (lower.includes('room')) return 'DoorOpen';
  if (lower.includes('food') || lower.includes('lunch') || lower.includes('breakfast') || lower.includes('dinner') || lower.includes('meal')) return 'UtensilsCrossed';
  if (lower.includes('result') || lower.includes('winner') || lower.includes('prize')) return 'Trophy';
  if (lower.includes('feedback') || lower.includes('valedictory')) return 'MessageSquareHeart';
  if (lower.includes('submi')) return 'FileCode2';
  if (lower.includes('eval') || lower.includes('judg')) return 'Scale';
  if (lower.includes('mentor') || lower.includes('brief')) return 'Users';
  if (lower.includes('inaug') || lower.includes('announc')) return 'Megaphone';
  return 'CalendarClock';
}

export function TimelineIcon({
  icon,
  title,
  className = 'h-4 w-4',
}: {
  icon?: string;
  title?: string;
  className?: string;
}) {
  const name = resolveTimelineIconName(icon, title);
  const Icon = TIMELINE_ICON_MAP[name] ?? CalendarClock;
  return <Icon className={className} />;
}
