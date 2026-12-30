export interface ScheduleTeamInfo {
  teamId: string;
  teamName: string;
  teamCode: string;
  registrationCode: string;
  loginId: string;
  memberCount: number;
  isTestAccount?: boolean;
}

export const TEAM_AUTH_EVENT = 'gizverse:team-auth';

export function isRegistrationCard(title?: string, icon?: string): boolean {
  const lower = (title ?? '').toLowerCase();
  return icon === 'ClipboardList' || lower.includes('registrat') || lower.includes('payment');
}

export function isProblemStatementsCard(title?: string, icon?: string): boolean {
  const lower = (title ?? '').toLowerCase();
  return icon === 'Lightbulb' || lower.includes('problem');
}
