import React, { useMemo, useState } from 'react';
import {
  Search, CheckCircle2, XCircle, Download, QrCode,
  Trash2, DoorOpen, Users, Eye, Pencil, Mail, X, Save,
} from 'lucide-react';
import type { EmailOutboxEntry, Room, RoomAllocation, Team, TeamMember } from '@/lib/types';
import { AdminEventQrCard } from './AdminEventQrCard';

type TeamWithSize = Team & { member_count?: number };

export interface AdminOpsProps {
  registrations: {
    id: string;
    registration_code: string;
    team_id: string;
    status: string;
    payment_amount?: number;
    upi_transaction_id?: string;
    payment_verified?: boolean;
    email_sent?: boolean;
    reviewer_notes: string;
    created_at: string;
    team?: Team;
    members: TeamMember[];
  }[];
  shortlist: {
    id: string;
    team_id: string;
    status: string;
    payment_amount?: number;
    upi_transaction_id?: string;
    payment_verified?: boolean;
    email_sent?: boolean;
    reviewer_notes: string;
    is_published: boolean;
    team?: Team;
    submission?: { project_title: string; abstract: string };
    category?: { name: string };
  }[];
  checkIns: {
    id: string;
    registration_code: string;
    registration_status: string;
    qr_token: string;
    status: string;
    venue: string;
    checked_in_at?: string | null;
    team?: Team;
    members: TeamMember[];
  }[];
  rooms: Room[];
  roomAllocations: RoomAllocation[];
  teams: TeamWithSize[];
  canRevertCheckIn: boolean;
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}

const BADGE: Record<string, string> = {
  approved: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  shortlisted: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  checked_in: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  pending: 'border-yellow-400/45 bg-yellow-400/10 text-yellow-300',
  under_review: 'border-[#E0F2FE]/40 bg-[#E0F2FE]/10 text-[#7DD3FC]',
  correction_requested: 'border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-[#38BDF8]',
  rejected: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  not_shortlisted: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

function makeMailto(entry: EmailOutboxEntry): string {
  return `mailto:${encodeURIComponent(entry.to_email)}?subject=${encodeURIComponent(entry.subject)}&body=${encodeURIComponent(entry.body)}`;
}

export function RegistrationsTab({ registrations, onRefresh, flash }: Pick<AdminOpsProps, 'registrations' | 'onRefresh' | 'flash'>) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectReg, setInspectReg] = useState<AdminOpsProps['registrations'][number] | null>(null);
  const [editReg, setEditReg] = useState<{
    registration_id: string;
    team_name: string;
    college: string;
    department: string;
    upi_transaction_id: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [emailModal, setEmailModal] = useState<{
    teamName?: string;
    teamCode?: string;
    leaderEmail: EmailOutboxEntry | null;
    memberEmails: EmailOutboxEntry[];
    totalQueued: number;
    groups?: {
      teamName: string;
      teamCode: string;
      leaderEmail: EmailOutboxEntry | null;
      memberEmails: EmailOutboxEntry[];
      totalQueued: number;
    }[];
  } | null>(null);

  const colleges = useMemo(
    () => Array.from(new Set(registrations.map((r) => r.team?.college).filter(Boolean) as string[])).sort(),
    [registrations],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (collegeFilter !== 'all' && r.team?.college !== collegeFilter) return false;
      if (!q) return true;
      return (
        r.registration_code.toLowerCase().includes(q) ||
        (r.team?.team_code ?? '').toLowerCase().includes(q) ||
        (r.team?.name ?? '').toLowerCase().includes(q) ||
        (r.team?.college ?? '').toLowerCase().includes(q) ||
        (r.upi_transaction_id ?? '').toLowerCase().includes(q) ||
        r.members.some((m) => m.full_name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
      );
    });
  }, [registrations, search, statusFilter, collegeFilter]);

  const togglePayment = async (regId: string, currentVerified: boolean) => {
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify_payment',
        registration_id: regId,
        payment_verified: !currentVerified,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      flash('err', j.error || 'Payment verification update failed.');
    } else {
      if (!currentVerified && j.emailNotifications) {
        setEmailModal(j.emailNotifications);
        flash(
          'ok',
          `Payment verified! Queued ${j.emailNotifications.totalQueued} email(s): Leader WITH Team ID, Members WITHOUT Team ID.`,
        );
      } else {
        flash('ok', !currentVerified ? 'Payment marked as Verified.' : 'Payment marked as Pending.');
      }
      await onRefresh();
    }
  };

  const updateOne = async (id: string, status: string, note?: string) => {
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', registration_id: id, status, reviewer_notes: note }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Update failed.');
    else {
      if (status === 'approved' && j.emailNotifications) {
        setEmailModal(j.emailNotifications);
        flash(
          'ok',
          `Approved! Queued ${j.emailNotifications.totalQueued} email(s) (Leader WITH Team ID, Members WITHOUT Team ID).`,
        );
      } else {
        flash('ok', `Registration updated to ${status}.`);
      }
      await onRefresh();
    }
  };

  const bulkAction = async (status: string) => {
    if (!selectedIds.length) return;
    if (!confirm(`Update ${selectedIds.length} selected registration(s) to "${status}"?`)) return;
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_status', registration_ids: selectedIds, status }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Bulk update failed.');
    else {
      flash('ok', `Updated ${j.updated} registration(s).`);
      setSelectedIds([]);
      await onRefresh();
    }
  };

  const deleteOne = async (r: AdminOpsProps['registrations'][number]) => {
    if (!confirm(`Delete team "${r.team?.name ?? r.registration_code}" and all its records?`)) return;
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_team', registration_id: r.id }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Delete failed.');
    else {
      flash('ok', `Team "${r.team?.name ?? r.registration_code}" deleted.`);
      setSelectedIds((prev) => prev.filter((id) => id !== r.id));
      await onRefresh();
    }
  };

  const bulkDelete = async () => {
    if (!selectedIds.length) return;
    if (!confirm(`Permanently delete ${selectedIds.length} selected team(s) and their records?`)) return;
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_delete', registration_ids: selectedIds }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Bulk delete failed.');
    else {
      flash('ok', `Deleted ${j.deleted} team(s).`);
      setSelectedIds([]);
      await onRefresh();
    }
  };

  const sendEmailsFor = async (payload: { registration_id?: string; registration_ids?: string[] }) => {
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send_emails', ...payload }),
    });
    const j = await res.json();
    if (!res.ok) {
      flash('err', j.error || 'Failed to prepare verification emails.');
      return;
    }
    setEmailModal({
      leaderEmail: j.leaderEmail ?? null,
      memberEmails: j.memberEmails ?? [],
      totalQueued: j.totalQueued ?? 0,
      groups: j.groups ?? [],
    });
    flash(
      'ok',
      `Prepared ${j.totalQueued} email(s) for ${j.totalTeams} team(s): Leader WITH Team ID, Members WITHOUT Team ID.`,
    );
    await onRefresh();
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReg) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/admin/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_team', ...editReg }),
      });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Team update failed.');
      else {
        flash('ok', 'Team details updated successfully.');
        setEditReg(null);
        await onRefresh();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF]">Registration &amp; Payment</h2>
          <p className="text-xs text-[#BAE6FD]">
            Total Available Teams: <span className="font-mono font-bold text-[#7DD3FC]">{registrations.length}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => sendEmailsFor({})}
            className="btn-primary cursor-pointer !py-1.5 !px-3 text-xs"
            title="Prepare verification emails for all already-registered teams"
          >
            <Mail className="h-3.5 w-3.5" /> Mail All Teams
          </button>
          <a href="/api/admin/reports?type=teams&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs">
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
          <a href="/api/admin/reports?type=teams&format=xlsx" className="btn-secondary !py-1.5 !px-3 text-xs">
            <Download className="h-3.5 w-3.5" /> Excel
          </a>
        </div>
      </div>

      <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7DD3FC]" />
          <input
            className="input-cyber pl-9 !py-2"
            placeholder="Search team code, name, college, transaction ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input-cyber !w-auto !py-2" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="correction_requested">Correction Requested</option>
          <option value="rejected">Rejected</option>
        </select>
        <select className="input-cyber !w-auto max-w-[220px] !py-2" value={collegeFilter} onChange={(e) => setCollegeFilter(e.target.value)}>
          <option value="all">All Colleges</option>
          {colleges.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className="glass-card flex flex-wrap items-center gap-2 rounded-xl border border-[#38BDF8]/45 px-4 py-2.5 text-xs">
          <span className="font-mono font-bold text-[#F0F9FF]">{selectedIds.length} selected</span>
          <button
            type="button"
            onClick={() => bulkAction('approved')}
            className="cursor-pointer rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-300"
          >
            Approve Selected
          </button>
          <button
            type="button"
            onClick={() => bulkAction('rejected')}
            className="cursor-pointer rounded-md border border-yellow-400/40 bg-yellow-400/15 px-2.5 py-1 text-yellow-300"
          >
            Reject Selected
          </button>
          <button
            type="button"
            onClick={() => sendEmailsFor({ registration_ids: selectedIds })}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-2.5 py-1 text-[#7DD3FC]"
          >
            <Mail className="h-3 w-3" /> Send Mail ({selectedIds.length})
          </button>
          <button
            type="button"
            onClick={bulkDelete}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/20 px-2.5 py-1 text-rose-300"
          >
            <Trash2 className="h-3 w-3" /> Delete Selected
          </button>
        </div>
      )}

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322]/90 uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-3 py-3">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((x) => x.id) : [])}
                  />
                </th>
                <th className="px-3 py-3 font-mono">Team Code</th>
                <th className="px-3 py-3">Team Name</th>
                <th className="px-3 py-3 text-center font-mono">Team Size</th>
                <th className="px-3 py-3">College</th>
                <th className="px-3 py-3 font-mono">Transaction ID</th>
                <th className="px-3 py-3">Payment / Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {filtered.map((r) => {
                const isPaid = Boolean(r.payment_verified) || r.status === 'approved';
                return (
                  <tr key={r.id} className="hover:bg-[#0F1B2E]/40">
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id),
                          )
                        }
                      />
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-[#38BDF8]">
                      {r.team?.team_code ?? r.registration_code}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#FFFFFF]">{r.team?.name ?? '—'}</td>
                    <td className="px-3 py-3 text-center font-mono text-[#7DD3FC]">{r.members.length}</td>
                    <td className="px-3 py-3 text-[#E0F2FE]">{r.team?.college ?? '—'}</td>
                    <td className="px-3 py-3 font-mono text-[#BAE6FD]">
                      {r.upi_transaction_id || '—'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePayment(r.id, isPaid)}
                          className={`badge-mono cursor-pointer rounded-full border px-2.5 py-0.5 transition ${
                            isPaid
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                              : 'border-yellow-400/45 bg-yellow-400/10 text-yellow-300 hover:border-[#38BDF8]/50'
                          }`}
                        >
                          {isPaid ? 'Verified' : 'Verify Pay'}
                        </button>
                        <span className={`badge-mono rounded-full border px-2 py-0.5 text-[10px] ${BADGE[r.status] ?? ''}`}>
                          {r.status.replace('_', ' ')}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectReg(r)}
                          className="cursor-pointer rounded-md border border-[#1E3A5F] p-1.5 text-[#7DD3FC] hover:border-[#38BDF8] hover:text-white"
                          title="View Team Members"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditReg({
                              registration_id: r.id,
                              team_name: r.team?.name ?? '',
                              college: r.team?.college ?? '',
                              department: r.team?.department ?? '',
                              upi_transaction_id: r.upi_transaction_id ?? '',
                            })
                          }
                          className="cursor-pointer rounded-md border border-[#38BDF8]/35 p-1.5 text-[#7DD3FC] hover:bg-[#38BDF8]/15"
                          title="Edit Team"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => sendEmailsFor({ registration_id: r.id })}
                          className="cursor-pointer rounded-md border border-[#38BDF8]/35 p-1.5 text-[#38BDF8] hover:bg-[#38BDF8]/15"
                          title="Send / Verify Emails (Leader with ID, Members without ID)"
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOne(r.id, 'approved')}
                          className="cursor-pointer rounded-md border border-emerald-400/35 p-1.5 text-emerald-300 hover:bg-emerald-500/15"
                          title="Approve & Prepare Emails"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOne(r.id, 'rejected')}
                          className="cursor-pointer rounded-md border border-yellow-400/35 p-1.5 text-yellow-300 hover:bg-yellow-400/15"
                          title="Reject"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOne(r)}
                          className="cursor-pointer rounded-md border border-rose-500/35 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          title="Delete Team"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-[#BAE6FD]">
                    No teams match your search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Team Members Modal */}
      {inspectReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="glass-card max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#FFFFFF]">
                {inspectReg.team?.name} ({inspectReg.team?.team_code ?? inspectReg.registration_code})
              </h3>
              <button onClick={() => setInspectReg(null)} className="cursor-pointer text-xs text-[#BAE6FD] hover:text-white">
                Close ✕
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {inspectReg.members.map((m) => (
                <div key={m.id} className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/75 p-3 text-xs">
                  <p className="font-bold text-[#FFFFFF]">
                    {m.full_name} {m.is_leader && <span className="text-[#38BDF8]">(Leader)</span>}
                  </p>
                  <p className="text-[#7DD3FC]">{m.email}</p>
                  <p className="text-[#BAE6FD]">{m.phone} · Roll: {m.student_id}</p>
                  <p className="text-[#BAE6FD]">{m.degree ? `${m.degree} · ` : ''}{m.department} · {m.year_of_study}</p>
                  <p className="text-[#7DD3FC]">{m.college}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Team Modal */}
      {editReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={submitEdit} className="glass-card w-full max-w-lg space-y-4 rounded-2xl border border-[#38BDF8]/45 p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Edit Team Details</h3>
              <button type="button" onClick={() => setEditReg(null)} className="cursor-pointer text-[#BAE6FD] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[#BAE6FD]">Team Name</label>
                <input
                  required
                  className="input-cyber text-xs"
                  value={editReg.team_name}
                  onChange={(e) => setEditReg({ ...editReg, team_name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#BAE6FD]">College</label>
                <input
                  required
                  className="input-cyber text-xs"
                  value={editReg.college}
                  onChange={(e) => setEditReg({ ...editReg, college: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#BAE6FD]">Department</label>
                <input
                  className="input-cyber text-xs"
                  value={editReg.department}
                  onChange={(e) => setEditReg({ ...editReg, department: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#BAE6FD]">Transaction ID (UPI)</label>
                <input
                  className="input-cyber font-mono text-xs"
                  value={editReg.upi_transaction_id}
                  onChange={(e) => setEditReg({ ...editReg, upi_transaction_id: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditReg(null)} className="btn-secondary cursor-pointer !py-2 !px-4 text-xs">
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} className="btn-primary cursor-pointer !py-2 !px-4 text-xs">
                <Save className="h-3.5 w-3.5" /> {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Verification Emails Modal (Leader WITH Team ID, Members WITHOUT Team ID) */}
      {emailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="glass-card max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-emerald-400/45 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-emerald-300" />
                <h3 className="text-lg font-bold text-white">
                  Verification Emails Prepared ({emailModal.totalQueued})
                </h3>
              </div>
              <button type="button" onClick={() => setEmailModal(null)} className="cursor-pointer text-[#BAE6FD] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="rounded-xl border border-yellow-400/35 bg-yellow-400/10 p-3 text-xs text-yellow-200">
              Saved in database outbox (<code className="text-white">email_outbox</code>). Because no SMTP / Resend credentials are configured in <code className="text-white">.env</code>, emails are <strong>not auto-sent in the background</strong> — use the buttons below to send directly from your email client.
            </p>

            {(emailModal.groups && emailModal.groups.length > 0
              ? emailModal.groups
              : [{
                  teamName: emailModal.teamName || 'Team',
                  teamCode: emailModal.teamCode || '',
                  leaderEmail: emailModal.leaderEmail,
                  memberEmails: emailModal.memberEmails,
                  totalQueued: emailModal.totalQueued,
                }]
            ).map((grp, idx) => (
              <div key={`${grp.teamCode}-${idx}`} className="space-y-3 rounded-2xl border border-[#1E3A5F] bg-[#060B14]/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A5F]/60 pb-2">
                  <p className="text-sm font-bold text-white">{grp.teamName}</p>
                  {grp.teamCode && (
                    <span className="badge-mono text-[#38BDF8]">{grp.teamCode}</span>
                  )}
                </div>

                {grp.leaderEmail && (
                  <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/10 p-3.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge-mono text-emerald-300">Team Leader · WITH Team ID</span>
                      <a href={makeMailto(grp.leaderEmail)} className="btn-primary !py-1 !px-3 text-[11px]">
                        <Mail className="h-3 w-3" /> Send to Leader
                      </a>
                    </div>
                    <p className="font-semibold text-white">
                      {grp.leaderEmail.to_name} ({grp.leaderEmail.to_email})
                    </p>
                    <pre className="whitespace-pre-wrap rounded-lg bg-[#060B14] p-2.5 font-mono text-[11px] text-[#E0F2FE]">
                      {grp.leaderEmail.body}
                    </pre>
                  </div>
                )}

                {grp.memberEmails.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="badge-mono text-[#7DD3FC]">Other Team Members · WITHOUT Team ID</p>
                      <a
                        href={`mailto:?bcc=${encodeURIComponent(grp.memberEmails.map((m) => m.to_email).join(','))}&subject=${encodeURIComponent(grp.memberEmails[0].subject)}&body=${encodeURIComponent(grp.memberEmails[0].body.replace(grp.memberEmails[0].to_name, 'Team Member'))}`}
                        className="btn-secondary !py-1 !px-3 text-[11px]"
                      >
                        <Mail className="h-3 w-3" /> Mail All Members (BCC)
                      </a>
                    </div>
                    {grp.memberEmails.map((m) => (
                      <div key={m.id} className="rounded-xl border border-[#1E3A5F] bg-[#0B1322]/70 p-3 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-white">{m.to_name}</p>
                            <p className="font-mono text-[11px] text-[#7DD3FC]">{m.to_email}</p>
                          </div>
                          <a href={makeMailto(m)} className="btn-secondary !py-1 !px-2.5 text-[11px]">
                            <Mail className="h-3 w-3" /> Send
                          </a>
                        </div>
                        <pre className="whitespace-pre-wrap rounded-lg bg-[#060B14] p-2 font-mono text-[10px] text-[#BAE6FD]">
                          {m.body}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ShortlistTab({ shortlist, onRefresh, flash }: Pick<AdminOpsProps, 'shortlist' | 'onRefresh' | 'flash'>) {
  const [catFilter, setCatFilter] = useState('all');
  const [selected, setSelected] = useState<string[]>([]);
  const cats = Array.from(new Set(shortlist.map((s) => s.category?.name).filter(Boolean) as string[]));
  const visible = shortlist.filter((s) => catFilter === 'all' || s.category?.name === catFilter);

  const update = async (id: string, status: string, note?: string) => {
    const res = await fetch('/api/admin/shortlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update', shortlist_id: id, status, reviewer_notes: note }),
    });
    if (!res.ok) flash('err', 'Failed to update shortlist.');
    else { flash('ok', 'Shortlist updated.'); await onRefresh(); }
  };

  const bulk = async (status: string) => {
    if (!selected.length) return;
    if (!confirm(`Mark ${selected.length} teams as "${status}"?`)) return;
    await fetch('/api/admin/shortlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk', shortlist_ids: selected, status }),
    });
    setSelected([]);
    flash('ok', 'Bulk shortlist completed.');
    await onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#FFFFFF]">Team Shortlisting</h2>
        <div className="flex flex-wrap gap-2">
          <select className="input-cyber !w-auto !py-1.5 text-xs" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">All Categories</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <a href="/api/admin/reports?type=shortlisting&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs"><Download className="h-3.5 w-3.5" /> Export CSV</a>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="glass-card flex items-center gap-2 rounded-xl px-4 py-2 text-xs">
          <span className="font-mono text-[#F0F9FF]">{selected.length} selected</span>
          <button onClick={() => bulk('shortlisted')} className="cursor-pointer rounded bg-[#38BDF8]/20 px-2.5 py-1 text-[#38BDF8]">Bulk Shortlist</button>
          <button onClick={() => bulk('not_shortlisted')} className="cursor-pointer rounded bg-rose-500/20 px-2.5 py-1 text-rose-300">Bulk Reject</button>
        </div>
      )}

      <div className="space-y-3">
        {visible.map((s) => (
          <div key={s.id} className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selected.includes(s.id)}
                  onChange={(e) => setSelected((p) => e.target.checked ? [...p, s.id] : p.filter((x) => x !== s.id))}
                />
                <div>
                  <span className="badge-mono text-[#7DD3FC]">{s.team?.team_code} · {s.category?.name ?? 'Track'}</span>
                  <h3 className="text-base font-bold text-[#FFFFFF]">{s.team?.name} — {s.submission?.project_title}</h3>
                  <p className="mt-1 max-w-2xl text-xs text-[#BAE6FD]">{s.submission?.abstract}</p>
                  {s.reviewer_notes && <p className="mt-2 font-mono text-[11px] text-[#38BDF8]">Note: {s.reviewer_notes}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge-mono rounded-full border px-2.5 py-0.5 ${BADGE[s.status] ?? ''}`}>{s.status.replace('_', ' ')}</span>
                <button onClick={() => update(s.id, 'shortlisted')} className="cursor-pointer rounded-lg border border-[#38BDF8]/40 px-2.5 py-1 text-xs text-[#38BDF8] hover:bg-[#38BDF8]/15">Shortlist</button>
                <button onClick={() => update(s.id, 'under_review')} className="cursor-pointer rounded-lg border border-[#E0F2FE]/40 px-2.5 py-1 text-xs text-[#7DD3FC]">Review</button>
                <button onClick={() => update(s.id, 'not_shortlisted')} className="cursor-pointer rounded-lg border border-rose-500/40 px-2.5 py-1 text-xs text-rose-300">Reject</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CheckInTab({ checkIns, canRevertCheckIn, onRefresh, flash }: Pick<AdminOpsProps, 'checkIns' | 'canRevertCheckIn' | 'onRefresh' | 'flash'>) {
  const [scanInput, setScanInput] = useState('');
  const [search, setSearch] = useState('');
  const [venue, setVenue] = useState('Main Auditorium Lobby');

  const verify = async (payload: { query?: string; check_in_id?: string; action?: 'check_in' | 'revert' }) => {
    const res = await fetch('/api/admin/check-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, venue }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Check-in failed.');
    else {
      flash('ok', payload.action === 'revert' ? 'Check-in reverted.' : `Verified! ${j.team?.name ?? 'Team'} checked in.`);
      setScanInput('');
      await onRefresh();
    }
  };

  const filtered = checkIns.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.registration_code.toLowerCase().includes(q) ||
      c.qr_token.toLowerCase().includes(q) ||
      (c.team?.name ?? '').toLowerCase().includes(q)
    );
  });

  const checkedCount = checkIns.filter((c) => c.status === 'checked_in').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF]">Check-in &amp; Attendance</h2>
          <p className="text-xs text-[#BAE6FD]">
            Total Available Teams: <span className="font-mono font-bold text-[#7DD3FC]">{checkIns.length}</span> ·{' '}
            Checked In: <span className="font-mono font-bold text-emerald-300">{checkedCount} / {checkIns.length}</span>
          </p>
        </div>
        <a href="/api/admin/reports?type=attendance&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs">
          <Download className="h-3.5 w-3.5" /> Export Attendance
        </a>
      </div>

      {/* Permanent Admin-Only Check-in QR Code */}
      <AdminEventQrCard type="checkin" />

      {/* QR Scanner / Manual Verification */}
      <div className="glass-card glow-border rounded-2xl p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#7DD3FC]">
          <QrCode className="h-5 w-5" /> Scan QR Payload or Enter Reg ID / Token
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            className="input-cyber flex-1 min-w-[240px] font-mono text-xs"
            placeholder="Paste scanned QR payload, GZVQR-T103-..., or GZV27-0003"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && verify({ query: scanInput })}
          />
          <input className="input-cyber !w-52 text-xs" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Venue" />
          <button onClick={() => verify({ query: scanInput })} className="btn-primary cursor-pointer !py-2">
            Verify &amp; Check In
          </button>
        </div>
      </div>

      <input
        className="input-cyber max-w-md !py-2"
        placeholder="Search attendance list by name, Reg ID, or QR token..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322]/90 uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-4 py-3 font-mono">Reg ID</th>
                <th className="px-4 py-3">Team Name</th>
                <th className="px-4 py-3 text-center font-mono">Team Size</th>
                <th className="px-4 py-3 font-mono">QR Token</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Checked In At</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#0F1B2E]/40">
                  <td className="px-4 py-3 font-mono text-[#7DD3FC]">{c.registration_code}</td>
                  <td className="px-4 py-3 font-semibold text-[#FFFFFF]">{c.team?.name}</td>
                  <td className="px-4 py-3 text-center font-mono text-[#7DD3FC]">{c.members.length}</td>
                  <td className="px-4 py-3 font-mono text-[#BAE6FD]">{c.qr_token}</td>
                  <td className="px-4 py-3">
                    <span className={`badge-mono rounded-full border px-2 py-0.5 ${BADGE[c.status] ?? ''}`}>
                      {c.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#BAE6FD]">
                    {c.checked_in_at ? new Date(c.checked_in_at).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {c.status !== 'checked_in' ? (
                      <button onClick={() => verify({ check_in_id: c.id })} className="btn-primary !py-1 !px-3 cursor-pointer text-[11px]">
                        Mark Present
                      </button>
                    ) : canRevertCheckIn ? (
                      <button onClick={() => verify({ check_in_id: c.id, action: 'revert' })} className="cursor-pointer text-[11px] text-[#38BDF8] hover:underline">
                        Revert
                      </button>
                    ) : (
                      <span className="text-emerald-300">Verified ✓</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function RoomsTab({
  rooms,
  roomAllocations,
  teams,
  onRefresh,
  flash,
}: Pick<AdminOpsProps, 'rooms' | 'roomAllocations' | 'teams' | 'onRefresh' | 'flash'>) {
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [allocating, setAllocating] = useState(false);
  const [editingRoom, setEditingRoom] = useState<{ room_id: string; room_code: string; name: string } | null>(null);
  const [savingRename, setSavingRename] = useState(false);

  const allocateSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeamIds.length) {
      flash('err', 'Please select at least one team.');
      return;
    }
    if (!roomCodeInput.trim()) {
      flash('err', 'Please enter a room number.');
      return;
    }
    setAllocating(true);
    try {
      const res = await fetch('/api/admin/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'bulk_assign',
          room_code: roomCodeInput.trim(),
          team_ids: selectedTeamIds,
        }),
      });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Allocation failed.');
      else {
        flash('ok', `Allocated ${j.assigned} team(s) to Room ${j.room?.room_code}!`);
        setSelectedTeamIds([]);
        setRoomCodeInput('');
        await onRefresh();
      }
    } finally {
      setAllocating(false);
    }
  };

  const unassignTeam = async (teamId: string) => {
    const res = await fetch('/api/admin/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'unassign_team', team_id: teamId }),
    });
    if (!res.ok) flash('err', 'Failed to remove team from room.');
    else {
      flash('ok', 'Team removed from room.');
      await onRefresh();
    }
  };

  const deleteRoom = async (room: Room) => {
    if (!confirm(`Delete Room "${room.room_code}"? Any teams assigned to this room will be unassigned.`)) {
      return;
    }
    const res = await fetch('/api/admin/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_room', room_id: room.id }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) flash('err', j.error || 'Failed to delete room.');
    else {
      flash('ok', `Room "${room.room_code}" deleted.`);
      if (editingRoom?.room_id === room.id) setEditingRoom(null);
      await onRefresh();
    }
  };

  const saveRoomRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom) return;
    setSavingRename(true);
    try {
      const res = await fetch('/api/admin/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'rename_room',
          room_id: editingRoom.room_id,
          room_code: editingRoom.room_code,
          name: editingRoom.name,
        }),
      });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Failed to update room number.');
      else {
        flash('ok', `Room updated to ${j.room?.room_code}!`);
        setEditingRoom(null);
        await onRefresh();
      }
    } finally {
      setSavingRename(false);
    }
  };

  const allocatedRooms = rooms
    .map((rm) => ({
      room: rm,
      allocs: roomAllocations.filter((ra) => ra.room_id === rm.id),
    }))
    .filter((entry) => entry.allocs.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF]">Room Allocation</h2>
          <p className="text-xs text-[#BAE6FD]">
            Total Available Teams: <span className="font-mono font-bold text-[#7DD3FC]">{teams.length}</span> ·{' '}
            Allocated Rooms: <span className="font-mono font-bold text-emerald-300">{allocatedRooms.length}</span>
          </p>
        </div>
        <a href="/api/admin/reports?type=room_allocation&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs">
          <Download className="h-3.5 w-3.5" /> Export CSV
        </a>
      </div>

      {/* Allocated Room Cards (click card to edit room number) */}
      {allocatedRooms.length > 0 && (
        <div className="space-y-3">
          <p className="badge-mono text-[#7DD3FC]">Allocated Rooms (Click a card to edit room number)</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {allocatedRooms.map(({ room, allocs }) => (
              <div
                key={room.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setEditingRoom({ room_id: room.id, room_code: room.room_code, name: room.name })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEditingRoom({ room_id: room.id, room_code: room.room_code, name: room.name });
                  }
                }}
                className="glass-card cursor-pointer space-y-3 rounded-2xl border border-[#38BDF8]/40 p-5 transition hover:border-[#7DD3FC] hover:bg-[#0F1B2E]/80"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="badge-mono text-[#38BDF8]">Room Number</span>
                    <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                      <DoorOpen className="h-5 w-5 text-[#7DD3FC]" />
                      {room.room_code}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#1E3A5F] bg-[#060B14] px-2.5 py-0.5 font-mono text-[11px] text-[#7DD3FC]">
                      <Pencil className="h-3 w-3" /> Edit
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteRoom(room);
                      }}
                      className="inline-flex cursor-pointer items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/25"
                      title={`Delete Room ${room.room_code}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="font-mono text-[11px] text-emerald-300">{allocs.length} Team(s) Allocated</p>
                <div className="flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {allocs.map((a) => {
                    const t = teams.find((x) => x.id === a.team_id);
                    return (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] bg-[#060B14] px-2.5 py-1 text-xs text-[#E0F2FE]"
                      >
                        <Users className="h-3 w-3 text-[#38BDF8]" />
                        {t?.name ?? 'Team'}
                        <button
                          type="button"
                          onClick={() => unassignTeam(a.team_id)}
                          className="cursor-pointer text-rose-400 hover:text-rose-300"
                          title="Remove from room"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Select Allocation Toolbar */}
      <form
        onSubmit={allocateSelected}
        className="glass-card glow-border flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[#7DD3FC]">
            {selectedTeamIds.length} Team(s) Selected
          </span>
          <input
            required
            className="input-cyber !w-48 font-mono text-xs uppercase"
            placeholder="Room No. (e.g. A-201)"
            value={roomCodeInput}
            onChange={(e) => setRoomCodeInput(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={allocating || selectedTeamIds.length === 0}
          className="btn-primary cursor-pointer !py-2 !px-4 text-xs disabled:opacity-50"
        >
          <DoorOpen className="h-4 w-4" />
          {allocating ? 'Allocating...' : 'Allocate Room'}
        </button>
      </form>

      {/* All Available Teams (One by One with Checkboxes) */}
      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322]/90 uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={teams.length > 0 && selectedTeamIds.length === teams.length}
                    onChange={(e) =>
                      setSelectedTeamIds(e.target.checked ? teams.map((t) => t.id) : [])
                    }
                  />
                </th>
                <th className="px-4 py-3 font-mono">Team Code</th>
                <th className="px-4 py-3">Team Name</th>
                <th className="px-4 py-3 text-center font-mono">Team Size</th>
                <th className="px-4 py-3">College</th>
                <th className="px-4 py-3">Allocated Room</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {teams.map((t) => {
                const alloc = roomAllocations.find((ra) => ra.team_id === t.id);
                const rm = alloc ? rooms.find((r) => r.id === alloc.room_id) : undefined;
                const checked = selectedTeamIds.includes(t.id);
                return (
                  <tr
                    key={t.id}
                    onClick={() =>
                      setSelectedTeamIds((prev) =>
                        prev.includes(t.id) ? prev.filter((id) => id !== t.id) : [...prev, t.id],
                      )
                    }
                    className={`cursor-pointer transition ${
                      checked ? 'bg-[#0EA5E9]/15' : 'hover:bg-[#0F1B2E]/50'
                    }`}
                  >
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedTeamIds((prev) =>
                            e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id),
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-[#38BDF8]">{t.team_code}</td>
                    <td className="px-4 py-3 font-semibold text-white">{t.name}</td>
                    <td className="px-4 py-3 text-center font-mono text-[#7DD3FC]">
                      {t.member_count ?? 0}
                    </td>
                    <td className="px-4 py-3 text-[#E0F2FE]">{t.college}</td>
                    <td className="px-4 py-3">
                      {rm ? (
                        <span className="badge-mono rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300">
                          {rm.room_code}
                        </span>
                      ) : (
                        <span className="text-[#BAE6FD]/60">Not Allocated</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Room Number Modal */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={saveRoomRename}
            className="glass-card w-full max-w-sm space-y-4 rounded-2xl border border-[#38BDF8]/45 p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Edit Room Number</h3>
              <button type="button" onClick={() => setEditingRoom(null)} className="cursor-pointer text-[#BAE6FD] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#BAE6FD]">Room Number / Code</label>
              <input
                required
                className="input-cyber font-mono text-sm uppercase"
                value={editingRoom.room_code}
                onChange={(e) =>
                  setEditingRoom({
                    ...editingRoom,
                    room_code: e.target.value,
                    name: `Room ${e.target.value.toUpperCase()}`,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = rooms.find((r) => r.id === editingRoom.room_id);
                  if (target) deleteRoom(target);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditingRoom(null)} className="btn-secondary cursor-pointer !py-2 !px-4 text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={savingRename} className="btn-primary cursor-pointer !py-2 !px-4 text-xs">
                  <Save className="h-3.5 w-3.5" /> {savingRename ? 'Saving...' : 'Save Room'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
