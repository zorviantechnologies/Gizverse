import React, { useState } from 'react';
import { Download, Printer, Megaphone, Trash2, Settings, ShieldCheck, MessageSquare } from 'lucide-react';
import type { Announcement, AuditLog, ContactMessage, EventSettings, UserRole } from '@/lib/types';

const REPORT_TYPES = [
  { id: 'participants', label: 'Participant Registration Report' },
  { id: 'teams', label: 'Team Registration Report' },
  { id: 'colleges', label: 'College-wise Participation' },
  { id: 'departments', label: 'Department-wise Participation' },
  { id: 'problem_selections', label: 'Problem Statement Selection' },
  { id: 'submissions', label: 'Submission Report' },
  { id: 'shortlisting', label: 'Shortlisting Report' },
  { id: 'attendance', label: 'Attendance Report' },
  { id: 'room_allocation', label: 'Room Allocation Report' },
  { id: 'evaluations', label: 'Judge Evaluation Report' },
  { id: 'final_results', label: 'Final Results Report' },
];

export function ReportsTab() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const qs = (type: string, fmt: string) =>
    `/api/admin/reports?type=${type}&format=${fmt}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#F1F5F9]">Reports & Exports</h2>
        <button onClick={() => window.print()} className="btn-secondary !py-1.5 !px-3 cursor-pointer text-xs no-print">
          <Printer className="h-3.5 w-3.5" /> Print Current View
        </button>
      </div>

      <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4 no-print">
        <span className="text-xs text-[#94A3B8]">Optional Date Range Filter:</span>
        <input type="date" className="input-cyber !w-auto !py-1.5 text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span className="text-xs text-[#64748B]">to</span>
        <input type="date" className="input-cyber !w-auto !py-1.5 text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {REPORT_TYPES.map((rep) => (
          <div key={rep.id} className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5">
            <div>
              <span className="badge-mono text-[#CBD5E1]">{rep.id.replace('_', ' ')}</span>
              <h3 className="mt-1 text-base font-bold text-[#F1F5F9]">{rep.label}</h3>
            </div>
            <div className="flex gap-2">
              <a href={qs(rep.id, 'csv')} className="btn-secondary flex-1 !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> CSV</a>
              <a href={qs(rep.id, 'xlsx')} className="btn-primary flex-1 !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Excel</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnnouncementsTab({
  announcements,
  onRefresh,
  flash,
}: {
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}) {
  const [form, setForm] = useState({ title: '', body: '', audience: 'all', priority: 'normal', is_pinned: false });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create', ...form }),
    });
    if (!res.ok) flash('err', 'Failed to post announcement.');
    else { flash('ok', 'Announcement published!'); setForm({ title: '', body: '', audience: 'all', priority: 'normal', is_pinned: false }); await onRefresh(); }
  };

  const del = async (id: string) => {
    await fetch('/api/admin/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <h2 className="flex items-center gap-2 text-xl font-bold text-[#F1F5F9]"><Megaphone className="h-5 w-5 text-[#E5C158]" /> Announcements</h2>

      <form onSubmit={create} className="glass-card space-y-3 rounded-2xl p-5">
        <input required className="input-cyber" placeholder="Announcement Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea required rows={3} className="input-cyber" placeholder="Write message..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        <div className="flex flex-wrap items-center gap-3">
          <select className="input-cyber !w-auto !py-2 text-xs" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
            <option value="all">Audience: Everyone</option>
            <option value="participants">Participants Only</option>
            <option value="judges">Judges Only</option>
            <option value="admins">Admins Only</option>
          </select>
          <select className="input-cyber !w-auto !py-2 text-xs" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            <option value="normal">Priority: Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </select>
          <label className="flex items-center gap-1.5 text-xs text-[#CBD5E1]">
            <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} /> Pin to top
          </label>
          <button type="submit" className="btn-primary ml-auto cursor-pointer !py-2 text-xs">Post Announcement</button>
        </div>
      </form>

      <div className="space-y-3">
        {announcements.map((a) => (
          <div key={a.id} className="glass-card flex items-start justify-between gap-4 rounded-2xl p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge-mono text-[#FDE68A]">{a.audience}</span>
                <span className="badge-mono text-[#F5D061]">{a.priority}</span>
                {a.is_pinned && <span className="badge-mono text-[#F5D061]">Pinned</span>}
              </div>
              <h3 className="mt-1 font-bold text-[#F1F5F9]">{a.title}</h3>
              <p className="mt-1 text-xs text-[#94A3B8]">{a.body}</p>
            </div>
            <button onClick={() => del(a.id)} className="cursor-pointer text-rose-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsTab({
  settings,
  contactMessages,
  auditLogs,
  users,
  isSuper,
  onRefresh,
  flash,
}: {
  settings: EventSettings;
  contactMessages: ContactMessage[];
  auditLogs: AuditLog[];
  users: { id: string; full_name: string; email: string; college: string; roles: UserRole[]; is_active: boolean }[];
  isSuper: boolean;
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}) {
  const [form, setForm] = useState(settings);
  const [rulesText, setRulesText] = useState((settings.rules ?? []).join('\n'));

  const save = async () => {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_settings',
        settings: {
          ...form,
          rules: rulesText.split('\n').map((r) => r.trim()).filter(Boolean),
        },
      }),
    });
    if (!res.ok) flash('err', 'Failed to update settings.');
    else { flash('ok', 'Event settings saved!'); await onRefresh(); }
  };

  const updateMsg = async (id: string, status: string) => {
    await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_contact_status', id, status }),
    });
    await onRefresh();
  };

  const updateRole = async (userId: string, role: UserRole) => {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_user_roles', user_id: userId, roles: [role] }),
    });
    if (!res.ok) flash('err', 'Super Admin permission required.');
    else { flash('ok', 'User role updated.'); await onRefresh(); }
  };

  return (
    <div className="space-y-6">
      <h2 className="flex items-center gap-2 text-xl font-bold text-[#F1F5F9]"><Settings className="h-5 w-5 text-[#FDE68A]" /> Event Settings, Inquiries & Audit Log</h2>

      <div className="glass-card space-y-4 rounded-2xl p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Event Title</label><input className="input-cyber" value={form.event_title} onChange={(e) => setForm({ ...form, event_title: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Event Tagline</label><input className="input-cyber" value={form.event_tagline} onChange={(e) => setForm({ ...form, event_tagline: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">College Name</label><input className="input-cyber" value={form.college_name} onChange={(e) => setForm({ ...form, college_name: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Department Name</label><input className="input-cyber" value={form.department_name} onChange={(e) => setForm({ ...form, department_name: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Association Name</label><input className="input-cyber" value={form.association_name} onChange={(e) => setForm({ ...form, association_name: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Prize Pool Label</label><input className="input-cyber" value={form.prize_pool_label} onChange={(e) => setForm({ ...form, prize_pool_label: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#CBD5E1]">Registration Deadline (ISO)</label><input className="input-cyber font-mono text-xs" value={form.registration_deadline} onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#CBD5E1]">Event Start Date — Eval Opens (ISO)</label><input className="input-cyber font-mono text-xs" value={form.hackathon_start_date} onChange={(e) => setForm({ ...form, hackathon_start_date: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#CBD5E1]">Event End Date — Eval Closes (ISO)</label><input className="input-cyber font-mono text-xs" value={form.hackathon_end_date ?? ''} onChange={(e) => setForm({ ...form, hackathon_end_date: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#CBD5E1]">Duration (Hours)</label><input type="number" min={1} max={72} className="input-cyber font-mono text-xs" value={form.hackathon_duration_hours ?? 8} onChange={(e) => setForm({ ...form, hackathon_duration_hours: Number(e.target.value) })} /></div>
          <div><label className="mb-1 block text-xs text-[#CBD5E1]">Timezone</label><input className="input-cyber font-mono text-xs" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Min Team Size</label><input type="number" className="input-cyber" value={form.min_team_size} onChange={(e) => setForm({ ...form, min_team_size: Number(e.target.value) })} /></div>
          <div><label className="mb-1 block text-xs text-[#94A3B8]">Max Team Size</label><input type="number" className="input-cyber" value={form.max_team_size} onChange={(e) => setForm({ ...form, max_team_size: Number(e.target.value) })} /></div>
        </div>

        <div className="flex flex-wrap gap-5 pt-2 text-xs text-[#CBD5E1]">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.show_splash_screen} onChange={(e) => setForm({ ...form, show_splash_screen: e.target.checked })} /> Enable Splash Screen</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.registrations_open} onChange={(e) => setForm({ ...form, registrations_open: e.target.checked })} /> Registrations Open</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.submissions_open} onChange={(e) => setForm({ ...form, submissions_open: e.target.checked })} /> Submissions Open</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.allow_problem_change} onChange={(e) => setForm({ ...form, allow_problem_change: e.target.checked })} /> Allow Problem Changes</label>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#94A3B8]">Rules & Regulations (one per line)</label>
          <textarea rows={6} className="input-cyber text-xs" value={rulesText} onChange={(e) => setRulesText(e.target.value)} />
        </div>
        <button onClick={save} className="btn-primary cursor-pointer !py-2">Save Event Settings</button>
      </div>

      {/* Contact Inquiries */}
      <div className="glass-card space-y-3 rounded-2xl p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-[#F1F5F9]"><MessageSquare className="h-4 w-4 text-[#CBD5E1]" /> Contact Inquiries ({contactMessages.length})</h3>
        {contactMessages.map((m) => (
          <div key={m.id} className="rounded-xl border border-[#2F3545] bg-[#08090E]/70 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#F1F5F9]">{m.subject} <span className="font-normal text-[#94A3B8]">— {m.full_name} ({m.email})</span></p>
              <select className="input-cyber !w-auto !py-1 text-[11px]" value={m.status} onChange={(e) => updateMsg(m.id, e.target.value)}>
                <option value="new">new</option><option value="in_progress">in_progress</option><option value="resolved">resolved</option><option value="spam">spam</option>
              </select>
            </div>
            <p className="mt-1.5 text-[#CBD5E1]">{m.message}</p>
          </div>
        ))}
      </div>

      {/* Super Admin Role Management */}
      {isSuper && users.length > 0 && (
        <div className="glass-card space-y-3 rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#F5D061]"><ShieldCheck className="h-4 w-4" /> Role Management (Super Admin Only)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[#94A3B8] uppercase">
                <tr><th className="py-2">Name</th><th className="py-2">Email</th><th className="py-2">Role</th></tr>
              </thead>
              <tbody className="divide-y divide-[#2F3545]/60">
                {users.slice(0, 20).map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 font-medium text-[#F1F5F9]">{u.full_name}</td>
                    <td className="py-2 text-[#94A3B8]">{u.email}</td>
                    <td className="py-2">
                      <select className="input-cyber !w-auto !py-1 text-[11px]" value={u.roles[0] ?? 'participant'} onChange={(e) => updateRole(u.id, e.target.value as UserRole)}>
                        <option value="super_admin">super_admin</option>
                        <option value="admin">admin</option>
                        <option value="registration_manager">registration_manager</option>
                        <option value="check_in_staff">check_in_staff</option>
                        <option value="judge">judge</option>
                        <option value="participant">participant</option>
                        <option value="team_member">team_member</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Logs */}
      <div className="glass-card rounded-2xl p-5">
        <h3 className="mb-3 text-base font-bold text-[#F1F5F9]">Audit Trail (Latest 80 Events)</h3>
        <div className="max-h-64 space-y-1.5 overflow-y-auto font-mono text-[11px]">
          {auditLogs.map((l) => (
            <div key={l.id} className="flex flex-wrap justify-between gap-2 rounded border border-[#2F3545]/60 bg-[#08090E]/70 px-3 py-1.5">
              <span><strong className="text-[#FDE68A]">{l.action}</strong> · {l.actor_email} · {l.entity_type}</span>
              <span className="text-[#64748B]">{new Date(l.created_at).toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
