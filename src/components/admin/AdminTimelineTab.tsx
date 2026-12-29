import React, { useState } from 'react';
import { CalendarClock, Plus, Pencil, Trash2, Save, X, ExternalLink, Eye, EyeOff } from 'lucide-react';
import type { TimelineEvent, TimelineRound, TimelineStatus } from '@/lib/types';
import { TIMELINE_ICON_OPTIONS, TimelineIcon, resolveTimelineIconName } from '@/lib/timeline-icons';

type FormState = {
  id?: string;
  round: TimelineRound;
  icon: string;
  title: string;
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
  event_date: '',
  event_time: '',
  status: 'upcoming',
  sort_order: nextOrder,
  is_visible: true,
  description: '',
  instructions: '',
});

const statusBadge = (status: TimelineStatus) => {
  if (status === 'completed') return 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]';
  if (status === 'active') return 'border-[#E0F2FE]/50 bg-[#E0F2FE]/15 text-[#7DD3FC]';
  return 'border-[#1E3A5F] bg-[#0B1322] text-[#BAE6FD]';
};

export function TimelineTab({
  timeline,
  onRefresh,
  flash,
}: {
  timeline: TimelineEvent[];
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}) {
  const sorted = [...timeline].sort((a, b) => a.sort_order - b.sort_order);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  const startEdit = (ev: TimelineEvent) => {
    setEditingId(ev.id);
    setForm({
      id: ev.id,
      round: ev.round,
      icon: resolveTimelineIconName(ev.icon, ev.title),
      title: ev.title,
      event_date: ev.event_date,
      event_time: ev.event_time,
      status: ev.status,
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
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_timeline', event: form }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        flash('err', err.error || 'Failed to save timeline event.');
      } else {
        flash('ok', 'Event schedule timeline updated! Public /timeline page is now in sync.');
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
      flash('ok', `"${ev.title}" marked as ${status}.`);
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
    return (
      <form onSubmit={save} className="glass-card space-y-4 rounded-2xl border border-[#38BDF8]/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#0F1B2E] text-[#38BDF8]">
              <TimelineIcon icon={form.icon} title={form.title} className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-bold text-white">
              {form.id ? `Edit: ${form.title || 'Timeline Event'}` : 'Add New Timeline Event'}
            </h3>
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
              placeholder="e.g. Registration & Payment"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Event Date</label>
            <input
              required
              className="input-cyber text-xs"
              placeholder="e.g. Mar 06, 2027"
              value={form.event_date}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Event Time</label>
            <input
              className="input-cyber text-xs"
              placeholder="e.g. 08:00 AM IST"
              value={form.event_time}
              onChange={(e) => setForm({ ...form, event_time: e.target.value })}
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
            <label className="mb-1 block text-xs text-[#BAE6FD]">Status</label>
            <select
              className="input-cyber text-xs"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as TimelineStatus })}
            >
              <option value="upcoming">upcoming</option>
              <option value="active">active</option>
              <option value="completed">completed</option>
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
          <label className="mb-1 block text-xs text-[#BAE6FD]">Instructions / Note</label>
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
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <CalendarClock className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Event Schedule Timeline</h2>
            <p className="text-xs text-[#BAE6FD]">
              Changes made here immediately update the public Event Schedule page (<code className="text-[#7DD3FC]">/timeline</code>).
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
        {sorted.map((ev, idx) => (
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
                      <span className="badge-mono rounded border border-[#1E3A5F] bg-[#060B14] px-1.5 py-0.5 text-[10px] text-[#38BDF8]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="badge-mono text-[10px] text-[#7DD3FC]">
                        {ev.round === 'round_1_online' ? 'Round 1 · Online' : 'Round 2 · Offline'}
                      </span>
                      <span className="font-mono text-[11px] text-[#BAE6FD]">
                        {ev.event_date} · {ev.event_time}
                      </span>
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
                  <select
                    aria-label={`Status for ${ev.title}`}
                    className={`input-cyber !w-auto !py-1 !px-2 text-[11px] ${statusBadge(ev.status)}`}
                    value={ev.status}
                    onChange={(e) => quickStatus(ev, e.target.value as TimelineStatus)}
                  >
                    <option value="upcoming">upcoming</option>
                    <option value="active">active</option>
                    <option value="completed">completed</option>
                  </select>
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
                    title="Edit timeline event"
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
        ))}
      </div>
    </div>
  );
}
