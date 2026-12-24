import type { EventSettings } from './types';

export type EvaluationWindowState = 'not_started' | 'open' | 'ended';

export interface EvaluationWindowInfo {
  state: EvaluationWindowState;
  isOpen: boolean;
  startIso: string;
  endIso: string;
  durationHours: number;
  nowMs: number;
  startMs: number;
  endMs: number;
  message: string;
}

/**
 * Evaluates whether the Evaluation & Evaluation Result portals are currently open.
 * They open strictly at `hackathon_start_date` and automatically close once the
 * configured hackathon duration (default: 8 hours) / `hackathon_end_date` ends.
 */
export function getEvaluationWindow(settings: EventSettings, nowMs = Date.now()): EvaluationWindowInfo {
  const durationHours = Number(settings.hackathon_duration_hours) > 0
    ? Number(settings.hackathon_duration_hours)
    : 8;

  const startMs = new Date(settings.hackathon_start_date).getTime();
  const explicitEndMs = settings.hackathon_end_date
    ? new Date(settings.hackathon_end_date).getTime()
    : NaN;
  const endMs = Number.isFinite(explicitEndMs) && explicitEndMs > startMs
    ? explicitEndMs
    : startMs + durationHours * 60 * 60 * 1000;

  const endIso = Number.isFinite(endMs)
    ? new Date(endMs).toISOString()
    : settings.hackathon_end_date || settings.hackathon_start_date;

  if (!Number.isFinite(startMs) || nowMs < startMs) {
    return {
      state: 'not_started',
      isOpen: false,
      startIso: settings.hackathon_start_date,
      endIso,
      durationHours,
      nowMs,
      startMs,
      endMs,
      message: `The Evaluation & Results portal opens strictly on the event start date and runs for ${durationHours} hours.`,
    };
  }

  if (nowMs > endMs) {
    return {
      state: 'ended',
      isOpen: false,
      startIso: settings.hackathon_start_date,
      endIso,
      durationHours,
      nowMs,
      startMs,
      endMs,
      message: `The ${durationHours}-hour event evaluation window has ended. Score submissions are now locked.`,
    };
  }

  return {
    state: 'open',
    isOpen: true,
    startIso: settings.hackathon_start_date,
    endIso,
    durationHours,
    nowMs,
    startMs,
    endMs,
    message: `Event is live! Evaluation portal is open until the ${durationHours}-hour timer ends.`,
  };
}
