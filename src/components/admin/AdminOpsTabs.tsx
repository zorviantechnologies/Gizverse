import React, { useMemo, useState } from 'react';
import {
  Search, CheckCircle2, XCircle, AlertTriangle, Download, QrCode, Plus,
  Trash2, DoorOpen, Users, Eye,
} from 'lucide-react';
import type { Room, RoomAllocation, Team, TeamMember } from '@/lib/types';
import { AdminEventQrCard } from './AdminEventQrCard';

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
  teams: Team[];
  canRevertCheckIn: boolean;
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}

const BADGE: Record<string, string> = {
  approved: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  shortlisted: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  checked_in: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  pending: 'border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-[#38BDF8]',
  under_review: 'border-[#E0F2FE]/40 bg-[#E0F2FE]/10 text-[#7DD3FC]',
  correction_requested: 'border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-[#38BDF8]',
  rejected: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  not_shortlisted: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

export function RegistrationsTab({ registrations, onRefresh, flash }: Pick<AdminOpsProps, 'registrations' | 'onRefresh' | 'flash'>) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectReg, setInspectReg] = useState<AdminOpsProps['registrations'][number] | null>(null);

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
      flash('ok', !currentVerified ? 'Payment marked as Verified.' : 'Payment marked as Pending.');
      await onRefresh();
    }
  };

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
        (r.team?.name ?? '').toLowerCase().includes(q) ||
        (r.team?.college ?? '').toLowerCase().includes(q) ||
        r.members.some((m) => m.full_name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
      );
    });
  }, [registrations, search, statusFilter, collegeFilter]);

  const updateOne = async (id: string, status: string, note?: string) => {
    const res = await fetch('/api/admin/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', registration_id: id, status, reviewer_notes: note }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Update failed.');
    else {
      if (status === 'approved' && j.emailNotification?.to) {
        flash('ok', `Approved! Email sent to ${j.emailNotification.to}: "Your registration completed successfully."`);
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
      flash('ok', `Updated ${j.updated} registrations.`);
      setSelectedIds([]);
      await onRefresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#FFFFFF]">Registration Management</h2>
        <div className="flex flex-wrap gap-2">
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
          <input className="input-cyber pl-9 !py-2" placeholder="Search team, Reg ID, student..." value={search} onChange={(e) => setSearch(e.target.value)} />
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
        <div className="glass-card flex flex-wrap items-center gap-2 rounded-xl border-[#0EA5E9]/50 px-4 py-2.5 text-xs">
          <span className="font-mono text-[#F0F9FF]">{selectedIds.length} selected</span>
          <button onClick={() => bulkAction('approved')} className="cursor-pointer rounded-md bg-[#38BDF8]/20 px-2.5 py-1 text-[#38BDF8]">Approve Selected</button>
          <button onClick={() => bulkAction('rejected')} className="cursor-pointer rounded-md bg-rose-500/20 px-2.5 py-1 text-rose-300">Reject Selected</button>
        </div>
      )}

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322]/90 uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-3 py-3"><input type="checkbox" checked={filtered.length > 0 && selectedIds.length === filtered.length} onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((x) => x.id) : [])} /></th>
                <th className="px-3 py-3 font-mono">Reg ID</th>
                <th className="px-3 py-3">Team</th>
                <th className="px-3 py-3">College / Dept</th>
                <th className="px-3 py-3">Size</th>
                <th className="px-3 py-3">Payment</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#0F1B2E]/40">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={(e) => setSelectedIds((prev) => e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id))}
                    />
                  </td>
                  <td className="px-3 py-3 font-mono text-[#7DD3FC]">{r.registration_code}</td>
                  <td className="px-3 py-3 font-semibold text-[#FFFFFF]">{r.team?.name}</td>
                  <td className="px-3 py-3 text-[#E0F2FE]">{r.team?.college}<span className="block text-[10px] text-[#BAE6FD]">{r.team?.department}</span></td>
                  <td className="px-3 py-3 font-mono">{r.members.length}</td>
                  <td className="px-3 py-3">
                    {(() => {
                      const isPaid = Boolean(r.payment_verified) || r.status === 'approved';
                      return (
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => togglePayment(r.id, isPaid)}
                            className={`badge-mono cursor-pointer rounded-full border px-2.5 py-0.5 transition ${
                              isPaid
                                ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
                                : 'border-[#1E3A5F] bg-[#060B14] text-[#BAE6FD] hover:border-[#38BDF8]/40'
                            }`}
                          >
                            {isPaid ? 'Verified' : 'Verify Pay'}
                          </button>
                          {r.upi_transaction_id && (
                            <span className="block font-mono text-[10px] text-[#7DD3FC]">
                              UPI: {r.upi_transaction_id}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`badge-mono rounded-full border px-2 py-0.5 ${BADGE[r.status] ?? ''}`}>
                      {r.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => setInspectReg(r)} className="cursor-pointer rounded-md border border-[#1E3A5F] p-1.5 text-[#E0F2FE] hover:border-[#E0F2FE]" title="View Team"><Eye className="h-3.5 w-3.5" /></button>
                      <button onClick={() => updateOne(r.id, 'approved')} className="cursor-pointer rounded-md border border-[#38BDF8]/30 p-1.5 text-[#38BDF8] hover:bg-[#38BDF8]/15" title="Approve"><CheckCircle2 className="h-3.5 w-3.5" /></button>
                      <button onClick={() => {
                        const n = prompt('Correction note for team:', r.reviewer_notes || '');
                        if (n !== null) updateOne(r.id, 'correction_requested', n);
                      }} className="cursor-pointer rounded-md border border-[#0EA5E9]/35 p-1.5 text-[#38BDF8] hover:bg-[#0EA5E9]/15" title="Request Corrections"><AlertTriangle className="h-3.5 w-3.5" /></button>
                      <button onClick={() => updateOne(r.id, 'rejected')} className="cursor-pointer rounded-md border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/15" title="Reject"><XCircle className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {inspectReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="glass-card max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#FFFFFF]">{inspectReg.team?.name} ({inspectReg.registration_code})</h3>
              <button onClick={() => setInspectReg(null)} className="cursor-pointer text-xs text-[#BAE6FD] hover:text-white">Close ✕</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {inspectReg.members.map((m) => (
                <div key={m.id} className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/75 p-3 text-xs">
                  <p className="font-bold text-[#FFFFFF]">{m.full_name} {m.is_leader && <span className="text-[#38BDF8]">(Leader)</span>}</p>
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
                <button onClick={() => {
                  const note = prompt('Internal reviewer note:', s.reviewer_notes);
                  if (note !== null) update(s.id, s.status, note);
                }} className="cursor-pointer rounded-lg border border-[#1E3A5F] px-2.5 py-1 text-xs text-[#E0F2FE]">Note</button>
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
          <h2 className="text-xl font-bold text-[#FFFFFF]">Check-in & Attendance</h2>
          <p className="text-xs text-[#BAE6FD]">{checkedCount} / {checkIns.length} teams checked in</p>
        </div>
        <a href="/api/admin/reports?type=attendance&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs"><Download className="h-3.5 w-3.5" /> Export Attendance</a>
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
            placeholder="Paste scanned QR payload, GZVQR-T103-..., or GZV26-0003"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && verify({ query: scanInput })}
          />
          <input className="input-cyber !w-52 text-xs" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Venue" />
          <button onClick={() => verify({ query: scanInput })} className="btn-primary cursor-pointer !py-2">Verify & Check In</button>
        </div>
      </div>

      <input className="input-cyber max-w-md !py-2" placeholder="Search attendance list by name, Reg ID, or QR token..." value={search} onChange={(e) => setSearch(e.target.value)} />

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322]/90 uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-4 py-3 font-mono">Reg ID</th>
                <th className="px-4 py-3">Team</th>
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
                  <td className="px-4 py-3 font-semibold text-[#FFFFFF]">{c.team?.name} <span className="text-[#BAE6FD] font-normal">({c.members.length})</span></td>
                  <td className="px-4 py-3 font-mono text-[#BAE6FD]">{c.qr_token}</td>
                  <td className="px-4 py-3"><span className={`badge-mono rounded-full border px-2 py-0.5 ${BADGE[c.status] ?? ''}`}>{c.status.replace('_', ' ')}</span></td>
                  <td className="px-4 py-3 font-mono text-[#BAE6FD]">{c.checked_in_at ? new Date(c.checked_in_at).toLocaleString('en-IN') : '—'}</td>
                  <td className="px-4 py-3 text-right">
                    {c.status !== 'checked_in' ? (
                      <button onClick={() => verify({ check_in_id: c.id })} className="btn-primary !py-1 !px-3 cursor-pointer text-[11px]">Mark Present</button>
                    ) : canRevertCheckIn ? (
                      <button onClick={() => verify({ check_in_id: c.id, action: 'revert' })} className="cursor-pointer text-[11px] text-[#38BDF8] hover:underline">Revert</button>
                    ) : <span className="text-[#38BDF8]">Verified ✓</span>}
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

export function RoomsTab({ rooms, roomAllocations, teams, onRefresh, flash }: Pick<AdminOpsProps, 'rooms' | 'roomAllocations' | 'teams' | 'onRefresh' | 'flash'>) {
  const [newRoom, setNewRoom] = useState({ room_code: '', name: '', building: 'Innovation Block C', floor: '3rd Floor', capacity: 4 });
  const [assign, setAssign] = useState({ team_id: teams[0]?.id ?? '', room_id: rooms[0]?.id ?? '', seat_label: '' });

  const call = async (payload: Record<string, unknown>, okMsg: string) => {
    const res = await fetch('/api/admin/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Action failed.');
    else { flash('ok', okMsg); await onRefresh(); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#FFFFFF]">Room Allocation</h2>
        <a href="/api/admin/reports?type=room_allocation&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs"><Download className="h-3.5 w-3.5" /> Export CSV</a>
      </div>

      {/* Visual Room Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {rooms.map((rm) => {
          const allocs = roomAllocations.filter((ra) => ra.room_id === rm.id);
          const pct = Math.min(100, Math.round((allocs.length / Math.max(1, rm.capacity)) * 100));
          return (
            <div key={rm.id} className="glass-card space-y-3 rounded-2xl p-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="badge-mono text-[#7DD3FC]">{rm.room_code} · {rm.floor}</span>
                  <h3 className="text-lg font-bold text-[#FFFFFF]">{rm.name}</h3>
                  <p className="text-xs text-[#BAE6FD]">{rm.building}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge-mono rounded-full border px-2 py-0.5 ${rm.status === 'maintenance' ? 'border-[#0EA5E9]/45 text-[#38BDF8]' : rm.status === 'full' ? 'border-rose-500/40 text-rose-300' : 'border-[#38BDF8]/40 text-[#38BDF8]'}`}>{rm.status}</span>
                  {allocs.length === 0 && (
                    <button onClick={() => call({ action: 'delete_room', room_id: rm.id }, 'Room deleted.')} className="cursor-pointer text-rose-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] font-mono text-[#BAE6FD]">
                  <span>Occupancy</span><span>{allocs.length} / {rm.capacity} teams ({pct}%)</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#060B14]">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#E0F2FE]" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {allocs.map((a) => {
                  const t = teams.find((x) => x.id === a.team_id);
                  return (
                    <span key={a.id} className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] bg-[#060B14] px-2.5 py-1 text-xs text-[#E0F2FE]">
                      <Users className="h-3 w-3 text-[#38BDF8]" /> {t?.name} {a.seat_label && `(${a.seat_label})`}
                      <button onClick={() => call({ action: 'unassign_team', team_id: a.team_id }, 'Team unassigned.')} className="cursor-pointer text-rose-400 hover:text-rose-300">×</button>
                    </span>
                  );
                })}
                {allocs.length === 0 && <span className="text-xs text-[#7DD3FC]">No teams assigned</span>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={(e) => { e.preventDefault(); call({ action: 'assign_team', ...assign }, 'Team assigned to room!'); }} className="glass-card space-y-3 rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#FFFFFF]"><DoorOpen className="h-4 w-4 text-[#E0F2FE]" /> Assign / Reassign Team</h3>
          <select className="input-cyber" value={assign.team_id} onChange={(e) => setAssign({ ...assign, team_id: e.target.value })}>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.team_code} — {t.name}</option>)}
          </select>
          <select className="input-cyber" value={assign.room_id} onChange={(e) => setAssign({ ...assign, room_id: e.target.value })}>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.room_code} — {r.name} (Cap: {r.capacity})</option>)}
          </select>
          <input className="input-cyber" placeholder="Seat / Desk Label (e.g. Desk A3)" value={assign.seat_label} onChange={(e) => setAssign({ ...assign, seat_label: e.target.value })} />
          <button type="submit" className="btn-primary cursor-pointer !py-2">Assign Team</button>
        </form>

        <form onSubmit={(e) => { e.preventDefault(); call({ action: 'create_room', ...newRoom }, 'Room created!'); setNewRoom({ room_code: '', name: '', building: 'Innovation Block C', floor: '3rd Floor', capacity: 4 }); }} className="glass-card space-y-3 rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#FFFFFF]"><Plus className="h-4 w-4 text-[#38BDF8]" /> Add New Room</h3>
          <div className="grid grid-cols-2 gap-3">
            <input required className="input-cyber" placeholder="Room Code (INB-401)" value={newRoom.room_code} onChange={(e) => setNewRoom({ ...newRoom, room_code: e.target.value })} />
            <input required type="number" min={1} className="input-cyber" placeholder="Capacity" value={newRoom.capacity} onChange={(e) => setNewRoom({ ...newRoom, capacity: Number(e.target.value) })} />
          </div>
          <input required className="input-cyber" placeholder="Room Name" value={newRoom.name} onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input className="input-cyber" placeholder="Building" value={newRoom.building} onChange={(e) => setNewRoom({ ...newRoom, building: e.target.value })} />
            <input className="input-cyber" placeholder="Floor" value={newRoom.floor} onChange={(e) => setNewRoom({ ...newRoom, floor: e.target.value })} />
          </div>
          <button type="submit" className="btn-primary cursor-pointer !py-2">Create Room</button>
        </form>
      </div>
    </div>
  );
}
