import React, { useEffect, useState } from 'react';
import { CalendarClock, Clock, Plus, Pencil, Trash2, Save, X, ExternalLink, Eye, EyeOff } from 'lucide-react';
import type { TimelineEvent, TimelineRound, TimelineStatus } from '@/lib/types';
import { TIMELINE_ICON_OPTIONS, TimelineIcon, resolveTimelineIconName } from '@/lib/timeline-icons';
import {
  computeTimelineStatus,
  formatDurationShort,
  formatIstDate,
  formatIstDateRange,
  formatIstTime,
  formatIstTimeRange,
  getTimelineStatusLabel,
  isoToIstDatetimeLocal,
  istDatetimeLocalToIso,
} from '@/lib/timeline-status';

type FormState = {
  id?: string;
  round: TimelineRound;
  icon: string;
  title: string;
  start_at: string; // datetime-local YYYY-MM-DDTHH:mm (IST)
  end_at: string;   // datetime-local YYYY-MM-DDTHH:mm (IST)
  event_date: string;
  event_time: string;
  status: TimelineStatus;
  sort_order: number;
  is_visible: boolean;
  description: string;
  instructions: string;
};

const emptyForm = (nextOrder: number): FormState => ({
  round: 'round_2_offline',
  icon: 'CalendarClock',
  title: '',
  start_at: '',
  end_at: '',
  event_date: '',
  event_time: '',
  status: 'upcoming',
  sort_order: nextOrder,
  is_visible: true,
  description: '',
  instructions: '',
});

const statusBadge = (status: TimelineStatus) => {
  if (status === 'completed') return 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]';
  if (status === 'active') return 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300';
  return 'border-yellow-400/50 bg-yellow-400/15 text-yellow-300';
};

export function TimelineTab({
  timeline,
  homeDeadline = '',
  onRefresh,
  flash,
}: {
  timeline: TimelineEvent[];
  homeDeadline?: string;
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}) {
  const sorted = [...timeline].sort((a, b) => a.sort_order - b.sort_order);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  // Home screen countdown date & time editor
  const [deadlineLocal, setDeadlineLocal] = useState(() => isoToIstDatetimeLocal(homeDeadline));
  const [savingDeadline, setSavingDeadline] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    setDeadlineLocal(isoToIstDatetimeLocal(homeDeadline));
  }, [homeDeadline]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const savedDeadlineIso = homeDeadline || '';
  const savedDeadlineMs = savedDeadlineIso ? new Date(savedDeadlineIso).getTime() : NaN;
  const savedDeadlineExpired = Number.isFinite(savedDeadlineMs) && savedDeadlineMs <= nowTick;
  const savedDeadlineFormatted =
    savedDeadlineIso && Number.isFinite(savedDeadlineMs)
      ? `${formatIstDate(savedDeadlineIso)} · ${formatIstTime(savedDeadlineIso)} IST`
      : 'Not set';

  const previewDeadlineIso = istDatetimeLocalToIso(deadlineLocal);
  const previewDeadlineMs = previewDeadlineIso ? new Date(previewDeadlineIso).getTime() : NaN;
  const previewIsPast = Number.isFinite(previewDeadlineMs) && previewDeadlineMs <= nowTick;
  const previewFormatted =
    previewDeadlineIso && Number.isFinite(previewDeadlineMs)
      ? `${formatIstDate(previewDeadlineIso)} · ${formatIstTime(previewDeadlineIso)} IST`
      : '';

  const saveHomeDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    const iso = istDatetimeLocalToIso(deadlineLocal);
    if (!iso) {
      flash('err', 'Please select a valid date and time for the home countdown.');
      return;
    }
    setSavingDeadline(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          action: 'update_settings',
          settings: { registration_deadline: iso },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        flash('err', err.error || 'Failed to update home countdown timer.');
      } else {
        const savedText = `${formatIstDate(iso)} · ${formatIstTime(iso)} IST`;
        const isPast = new Date(iso).getTime() <= Date.now();
        flash(
          'ok',
          isPast
            ? `Home timer saved as ${savedText} (already passed — Home shows Event Schedule).`
            : `Home timer updated to ${savedText}! Refresh Home to see it live.`,
        );
        await onRefresh();
      }
    } catch {
      flash('err', 'Network error while updating home countdown timer.');
    } finally {
      setSavingDeadline(false);
    }
  };

  const startEdit = (ev: TimelineEvent) => {
    setEditingId(ev.id);
    setForm({
      id: ev.id,
      round: ev.round,
      icon: resolveTimelineIconName(ev.icon, ev.title),
      title: ev.title,
      start_at: isoToIstDatetimeLocal(ev.start_at),
      end_at: isoToIstDatetimeLocal(ev.end_at),
      event_date: ev.event_date,
      event_time: ev.event_time,
      status: computeTimelineStatus(ev),
      sort_order: ev.sort_order,
      is_visible: ev.is_visible,
      description: ev.description,
      instructions: ev.instructions ?? '',
    });
  };

  const startCreate = () => {
    const nextOrder = sorted.reduce((m, e) => Math.max(m, e.sort_order), 0) + 1;
    setEditingId('__new__');
    setForm(emptyForm(nextOrder));
  };

  const cancel = () => {
    setEditingId(null);
    setForm(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.start_at && form.end_at && form.end_at < form.start_at) {
      flash('err', 'End time must be after start time.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        start_at: form.start_at ? istDatetimeLocalToIso(form.start_at) : null,
        end_at: form.end_at ? istDatetimeLocalToIso(form.end_at) : null,
      };
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_timeline', event: payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        flash('err', err.error || 'Failed to save timeline event.');
      } else {
        flash('ok', 'Event schedule timeline updated! Status & timers synced automatically.');
        cancel();
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (ev: TimelineEvent, status: TimelineStatus) => {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'upsert_timeline',
        event: { ...ev, status },
      }),
    });
    if (!res.ok) flash('err', 'Failed to update status.');
    else {
      flash('ok', `"${ev.title}" marked as ${getTimelineStatusLabel(status)}.`);
      await onRefresh();
    }
  };

  const toggleVisibility = async (ev: TimelineEvent) => {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'upsert_timeline',
        event: { ...ev, is_visible: !ev.is_visible },
      }),
    });
    if (!res.ok) flash('err', 'Failed to update visibility.');
    else {
      flash('ok', `"${ev.title}" is now ${!ev.is_visible ? 'visible' : 'hidden'} on the Event Schedule.`);
      await onRefresh();
    }
  };

  const remove = async (ev: TimelineEvent) => {
    if (!confirm(`Delete timeline event "${ev.title}"?`)) return;
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_timeline', id: ev.id }),
    });
    if (!res.ok) flash('err', 'Failed to delete timeline event.');
    else {
      flash('ok', `Deleted "${ev.title}".`);
      if (editingId === ev.id) cancel();
      await onRefresh();
    }
  };

  const renderForm = () => {
    if (!form) return null;
    const previewStatus =
      form.start_at || form.end_at
        ? computeTimelineStatus({
            start_at: istDatetimeLocalToIso(form.start_at),
            end_at: istDatetimeLocalToIso(form.end_at),
            status: form.status,
          })
        : form.status;

    return (
      <form onSubmit={save} className="glass-card space-y-4 rounded-2xl border border-[#38BDF8]/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#0F1B2E] text-[#38BDF8]">
              <TimelineIcon icon={form.icon} title={form.title} className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">
                {form.id ? `Edit: ${form.title || 'Timeline Event'}` : 'Add New Timeline Event'}
              </h3>
              <p className="text-[11px] text-[#BAE6FD]">
                Status updates automatically from Start &amp; End time:{' '}
                <span className={`ml-1 inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${statusBadge(previewStatus)}`}>
                  {getTimelineStatusLabel(previewStatus)}
                </span>
              </p>
            </div>
          </div>
          <button type="button" onClick={cancel} className="cursor-pointer text-[#BAE6FD] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Title</label>
            <input
              required
              className="input-cyber text-xs"
              placeholder="e.g. Inauguration"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-emerald-300">Start Date &amp; Time (IST)</label>
            <input
              type="datetime-local"
              className="input-cyber font-mono text-xs"
              value={form.start_at}
              onChange={(e) => setForm({ ...form, start_at: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#7DD3FC]">End Date &amp; Time (IST)</label>
            <input
              type="datetime-local"
              className="input-cyber font-mono text-xs"
              value={form.end_at}
              onChange={(e) => setForm({ ...form, end_at: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Round</label>
            <select
              className="input-cyber text-xs"
              value={form.round}
              onChange={(e) => setForm({ ...form, round: e.target.value as TimelineRound })}
            >
              <option value="round_1_online">Round 1 — Online</option>
              <option value="round_2_offline">Round 2 — Offline</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">
              Status {form.start_at || form.end_at ? '(Auto from Time)' : ''}
            </label>
            <select
              className="input-cyber text-xs"
              value={previewStatus}
              disabled={Boolean(form.start_at || form.end_at)}
              onChange={(e) => setForm({ ...form, status: e.target.value as TimelineStatus })}
            >
              <option value="upcoming">Upcoming</option>
              <option value="active">Live</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Icon</label>
            <select
              className="input-cyber text-xs"
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
            >
              {TIMELINE_ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.value})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-[#BAE6FD]">Description</label>
            <textarea
              rows={2}
              className="input-cyber text-xs"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-[#BAE6FD]">Sort Order</label>
              <input
                type="number"
                min={1}
                className="input-cyber font-mono text-xs"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) || 1 })}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#E0F2FE]">
              <input
                type="checkbox"
                checked={form.is_visible}
                onChange={(e) => setForm({ ...form, is_visible: e.target.checked })}
              />
              Visible on Event Schedule
            </label>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#BAE6FD]">Instructions / Note (Optional)</label>
          <input
            className="input-cyber text-xs"
            placeholder="Optional note displayed below the event description"
            value={form.instructions}
            onChange={(e) => setForm({ ...form, instructions: e.target.value })}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className="btn-primary cursor-pointer !py-2 !px-4 text-xs">
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button type="button" onClick={cancel} className="btn-secondary cursor-pointer !py-2 !px-4 text-xs">
            Cancel
          </button>
        </div>
      </form>
    );
  };

  return (
    <div className="space-y-5">
      {/* Home Screen Countdown Timer Editor */}
      <form
        onSubmit={saveHomeDeadline}
        className="glass-card glow-border space-y-4 rounded-2xl p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Clock className="h-4 w-4 text-[#38BDF8]" />
              <span className="badge-mono text-[#38BDF8]">Home Screen Countdown Timer</span>
              {Number.isFinite(savedDeadlineMs) && (
                <span
                  className={`badge-mono rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    savedDeadlineExpired
                      ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
                      : 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {savedDeadlineExpired
                    ? 'Ended · Showing Schedule'
                    : `Live · ${formatDurationShort(savedDeadlineMs - nowTick)} left`}
                </span>
              )}
            </div>
            <p className="text-xs text-[#BAE6FD]">
              Currently saved: <span className="font-mono font-semibold text-white">{savedDeadlineFormatted}</span>
            </p>
            <p className="text-[11px] text-[#BAE6FD]/80">
              Double-check <span className="font-semibold text-[#E0F2FE]">AM / PM</span> when selecting the time (IST). When this countdown finishes, the Home screen plays the celebration and shows the Event Schedule.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#E0F2FE]">
                Target Date &amp; Time (IST)
              </label>
              <input
                required
                type="datetime-local"
                className="input-cyber !w-auto font-mono text-xs"
                value={deadlineLocal}
                onChange={(e) => setDeadlineLocal(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={savingDeadline}
              className="btn-primary cursor-pointer !py-2 !px-4 text-xs"
            >
              <Save className="h-3.5 w-3.5" /> {savingDeadline ? 'Saving...' : 'Update Timer'}
            </button>
          </div>
        </div>

        {previewFormatted && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 font-mono text-[11px] ${
              previewIsPast
                ? 'border-yellow-400/45 bg-yellow-400/10 text-yellow-200'
                : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <span>
              Selected: <strong>{previewFormatted}</strong>
            </span>
            <span>
              {previewIsPast
                ? 'In the past (check AM/PM if unintentional)'
                : `Starts countdown: ${formatDurationShort(previewDeadlineMs - nowTick)} remaining`}
            </span>
          </div>
        )}
      </form>

      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <CalendarClock className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Event Schedule Timeline</h2>
            <p className="text-xs text-[#BAE6FD]">
              Start &amp; End times automatically set status (<span className="text-yellow-300">Upcoming</span> /{' '}
              <span className="text-emerald-300">Live</span> / <span className="text-[#38BDF8]">Completed</span>) and control QR Scanner &amp; PPT timers.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/timeline" target="_blank" rel="noreferrer" className="btn-secondary !py-1.5 !px-3 text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> View Public Schedule
          </a>
          <button type="button" onClick={startCreate} className="btn-primary cursor-pointer !py-1.5 !px-3 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Event
          </button>
        </div>
      </div>

      {editingId === '__new__' && renderForm()}

      <div className="space-y-3">
        {sorted.map((ev) => {
          const liveStatus = computeTimelineStatus(ev);
          const hasAutoTime = Boolean(ev.start_at || ev.end_at);
          const dateText = formatIstDateRange(ev);
          const timeText = formatIstTimeRange(ev);

          return (
            <div key={ev.id} className="space-y-3">
              {editingId === ev.id ? (
                renderForm()
              ) : (
                <div className={`glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${!ev.is_visible ? 'opacity-60' : ''}`}>
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#0F1B2E] text-[#38BDF8]">
                      <TimelineIcon icon={ev.icon} title={ev.title} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge-mono text-[10px] text-[#7DD3FC]">
                          {ev.round === 'round_1_online' ? 'Round 1 · Online' : 'Round 2 · Offline'}
                        </span>
                        <span className="font-mono text-[11px] text-[#BAE6FD]">
                          {dateText} · {timeText}
                        </span>
                        {hasAutoTime && (
                          <span className="badge-mono rounded border border-[#1E3A5F] bg-[#060B14] px-1.5 py-0.5 text-[9px] text-[#7DD3FC]">
                            auto timer
                          </span>
                        )}
                        {!ev.is_visible && (
                          <span className="badge-mono rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] text-rose-300">
                            hidden
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white">{ev.title}</h3>
                      <p className="text-xs text-[#BAE6FD]">{ev.description}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {hasAutoTime ? (
                      <span
                        title="Status is automatically set from Start & End time"
                        className={`badge-mono rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusBadge(liveStatus)}`}
                      >
                        {getTimelineStatusLabel(liveStatus)}
                      </span>
                    ) : (
                      <select
                        aria-label={`Status for ${ev.title}`}
                        className={`input-cyber !w-auto !py-1 !px-2 text-[11px] ${statusBadge(liveStatus)}`}
                        value={liveStatus}
                        onChange={(e) => quickStatus(ev, e.target.value as TimelineStatus)}
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="active">Live</option>
                        <option value="completed">Completed</option>
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleVisibility(ev)}
                      title={ev.is_visible ? 'Hide from public schedule' : 'Show on public schedule'}
                      className="btn-secondary cursor-pointer !py-1.5 !px-2.5 text-xs"
                    >
                      {ev.is_visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(ev)}
                      title="Edit start/end time & details"
                      className="btn-secondary cursor-pointer !py-1.5 !px-2.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(ev)}
                      title="Delete timeline event"
                      className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
