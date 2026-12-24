import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, FileCode2, QrCode, LogOut, Plus, Trash2,
  CheckCircle2, Clock, Megaphone, Upload, Eye, Save, Send, MapPin, Loader2, Download,
} from 'lucide-react';
import type {
  Announcement, CheckIn, ProblemStatement, Registration, Submission,
  SubmissionFile, Team, TeamMember,
} from '@/lib/types';

interface DashboardData {
  user: { id: string; full_name: string; email: string; college: string; department: string; roles: string[] };
  settings: {
    min_team_size: number;
    max_team_size: number;
    registrations_open: boolean;
    submissions_open: boolean;
    check_in_open: boolean;
    allow_problem_change: boolean;
    registration_deadline: string;
  };
  team: Team | null;
  members: TeamMember[];
  registration: Registration | null;
  selectedProblem: ProblemStatement | null;
  problems: ProblemStatement[];
  submission: Submission | null;
  files: SubmissionFile[];
  checkIn: (CheckIn & { qrDataUrl?: string | null }) | null;
  room: { room_code: string; name: string; building: string; floor: string; seat_label: string } | null;
  announcements: Announcement[];
  isLeader: boolean;
}

const STATUS_STYLE: Record<string, string> = {
  approved: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  shortlisted: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  checked_in: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  submitted: 'border-[#E0F2FE]/40 bg-[#E0F2FE]/10 text-[#7DD3FC]',
  under_review: 'border-[#0EA5E9]/40 bg-[#0EA5E9]/15 text-[#F0F9FF]',
  pending: 'border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-[#38BDF8]',
  draft: 'border-[#7DD3FC]/40 bg-[#334155]/25 text-[#E0F2FE]',
  correction_requested: 'border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-[#38BDF8]',
  rejected: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  closed: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

export default function ParticipantDashboard() {
  const [tab, setTab] = useState<'overview' | 'team' | 'submission' | 'checkin'>('overview');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Team creation / member forms
  const [newTeam, setNewTeam] = useState({ name: '', college: '', department: '', tagline: '' });
  const [newMember, setNewMember] = useState({
    full_name: '', email: '', phone: '', college: '', department: '', year_of_study: '3rd Year', student_id: '',
  });

  // Submission form
  const [subForm, setSubForm] = useState({
    problem_statement_id: '',
    project_title: '',
    abstract: '',
    proposed_solution: '',
    tech_stack: '',
    implementation_details: '',
    expected_impact: '',
    github_url: '',
    demo_video_url: '',
  });
  const [presFile, setPresFile] = useState<File | null>(null);
  const [suppFile, setSuppFile] = useState<File | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/participant/dashboard');
      if (res.status === 401) {
        window.location.href = '/login?next=/dashboard';
        return;
      }
      const d = (await res.json()) as DashboardData;
      setData(d);
      setNewTeam((prev) => ({
        ...prev,
        college: d.user.college || prev.college,
        department: d.user.department || prev.department,
      }));
      setNewMember((prev) => ({
        ...prev,
        college: d.team?.college || d.user.college || '',
        department: d.team?.department || d.user.department || '',
      }));
      setSubForm({
        problem_statement_id: d.submission?.problem_statement_id || d.selectedProblem?.id || d.problems[0]?.id || '',
        project_title: d.submission?.project_title || '',
        abstract: d.submission?.abstract || '',
        proposed_solution: d.submission?.proposed_solution || '',
        tech_stack: d.submission?.tech_stack || '',
        implementation_details: d.submission?.implementation_details || '',
        expected_impact: d.submission?.expected_impact || '',
        github_url: d.submission?.github_url || '',
        demo_video_url: d.submission?.demo_video_url || '',
      });
    } catch {
      flash('err', 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/participant/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_team', ...newTeam }),
      });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Could not create team.');
      else {
        flash('ok', 'Team created and Registration ID generated!');
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/participant/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_member', member: newMember }),
      });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Could not add member.');
      else {
        flash('ok', 'Team member added.');
        setNewMember({
          full_name: '', email: '', phone: '',
          college: data?.team?.college || '', department: data?.team?.department || '',
          year_of_study: '3rd Year', student_id: '',
        });
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('Remove this team member?')) return;
    setBusy(true);
    try {
      const res = await fetch('/api/participant/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_member', member_id: memberId }),
      });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Could not remove member.');
      else {
        flash('ok', 'Member removed.');
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSubmission = async (mode: 'draft' | 'submit') => {
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(subForm).forEach(([k, v]) => fd.append(k, v));
      fd.append('mode', mode);
      if (presFile) fd.append('presentation_file', presFile);
      if (suppFile) fd.append('supporting_file', suppFile);

      const res = await fetch('/api/participant/submission', { method: 'POST', body: fd });
      const j = await res.json();
      if (!res.ok) flash('err', j.error || 'Submission failed.');
      else {
        flash('ok', mode === 'submit' ? 'Final project submitted successfully!' : 'Draft saved successfully!');
        setPresFile(null);
        setSuppFile(null);
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#0EA5E9]" />
      </div>
    );
  }

  if (!data) return null;

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'team', label: 'Team Profile', icon: Users },
    { id: 'submission', label: 'Idea Submission', icon: FileCode2 },
    { id: 'checkin', label: 'Check-in & QR', icon: QrCode },
  ] as const;

  const subStatusLabel = data.submission?.status ?? 'not_started';

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
      {/* Sidebar */}
      <aside className="glass-card h-fit w-full shrink-0 rounded-2xl p-4 lg:w-64">
        <div className="mb-4 border-b border-[#1E3A5F] pb-4">
          <p className="badge-mono text-[#E0F2FE]">Participant Portal</p>
          <p className="mt-1 truncate text-base font-bold text-[#FFFFFF]">{data.user.full_name}</p>
          <p className="truncate text-xs text-[#BAE6FD]">{data.user.email}</p>
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-[#0EA5E9]/25 to-[#E0F2FE]/15 text-[#FFFFFF] shadow-[inset_0_0_0_1px_rgba(229, 193, 88,0.45)]'
                    : 'text-[#BAE6FD] hover:bg-[#0B1322] hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="h-4 w-4 text-[#7DD3FC]" />
                {item.label}
              </button>
            );
          })}
          <button
            onClick={logout}
            className="mt-3 flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 space-y-6">
        {toast && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              toast.type === 'ok'
                ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="glass-card glow-border rounded-2xl p-6">
              <p className="badge-mono text-[#38BDF8]">Welcome Back</p>
              <h1 className="mt-1 text-2xl font-bold text-[#FFFFFF] sm:text-3xl">
                Hello, {data.user.full_name}
              </h1>
              <p className="mt-1 text-sm text-[#BAE6FD]">
                {data.team
                  ? `Team ${data.team.name} (${data.team.team_code}) · ${data.members.length}/${data.settings.max_team_size} Members`
                  : 'Create your team profile to unlock your Registration ID, problem selection, and project submission.'}
              </p>
              {!data.team && (
                <button onClick={() => setTab('team')} className="btn-primary mt-4 cursor-pointer">
                  <Plus className="h-4 w-4" /> Create Your Team
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="glass-card rounded-2xl p-5">
                <p className="badge-mono text-[#BAE6FD]">Registration ID</p>
                <p className="mt-2 font-mono text-lg font-bold text-[#7DD3FC]">
                  {data.registration?.registration_code ?? 'Not Created'}
                </p>
                <span className={`badge-mono mt-2 inline-block rounded-full border px-2 py-0.5 ${STATUS_STYLE[data.registration?.status ?? 'pending']}`}>
                  {data.registration?.status?.replace('_', ' ') ?? 'pending'}
                </span>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <p className="badge-mono text-[#BAE6FD]">Problem Statement</p>
                <p className="mt-2 truncate text-sm font-bold text-[#FFFFFF]">
                  {data.selectedProblem?.problem_code ?? 'Not Selected'}
                </p>
                <p className="mt-1 truncate text-xs text-[#BAE6FD]">
                  {data.selectedProblem?.title ?? 'Explore tracks to pick'}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <p className="badge-mono text-[#BAE6FD]">Submission Status</p>
                <span className={`badge-mono mt-2 inline-block rounded-full border px-2.5 py-0.5 ${STATUS_STYLE[subStatusLabel] ?? STATUS_STYLE.draft}`}>
                  {subStatusLabel.replace('_', ' ')}
                </span>
                <p className="mt-2 text-xs text-[#BAE6FD]">
                  {data.submission ? `Version v${data.submission.version}` : 'No draft yet'}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <p className="badge-mono text-[#BAE6FD]">Check-in Status</p>
                <span className={`badge-mono mt-2 inline-block rounded-full border px-2.5 py-0.5 ${STATUS_STYLE[data.checkIn?.status ?? 'pending']}`}>
                  {data.checkIn?.status === 'checked_in' ? 'Checked In' : data.checkIn?.status ?? 'pending'}
                </span>
                <p className="mt-2 text-xs text-[#BAE6FD]">
                  {data.room ? `${data.room.room_code} · ${data.room.seat_label || 'Assigned'}` : 'Room pending'}
                </p>
              </div>
            </div>

            {data.registration?.reviewer_notes && (
              <div className="glass-card rounded-2xl border-[#0EA5E9]/45 p-5">
                <p className="badge-mono text-[#38BDF8]">Registration Reviewer Note</p>
                <p className="mt-1 text-sm text-[#E0F2FE]">{data.registration.reviewer_notes}</p>
              </div>
            )}

            <div className="glass-card rounded-2xl p-6">
              <div className="mb-4 flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-[#0EA5E9]" />
                <h2 className="text-lg font-bold text-[#FFFFFF]">Important Announcements</h2>
              </div>
              <div className="space-y-3">
                {data.announcements.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#FFFFFF]">{a.title}</h3>
                      <span className="badge-mono text-[#7DD3FC]">{a.priority}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#BAE6FD]">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TEAM PROFILE */}
        {tab === 'team' && (
          <div className="space-y-6">
            {!data.team ? (
              <form onSubmit={handleCreateTeam} className="glass-card space-y-4 rounded-2xl p-6">
                <h2 className="text-xl font-bold text-[#FFFFFF]">Create Your Team</h2>
                <p className="text-xs text-[#BAE6FD]">
                  Team size policy: {data.settings.min_team_size} to {data.settings.max_team_size} members.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Team Name</label>
                    <input required className="input-cyber" value={newTeam.name} onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Team Tagline</label>
                    <input className="input-cyber" placeholder="Building the future..." value={newTeam.tagline} onChange={(e) => setNewTeam({ ...newTeam, tagline: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">College</label>
                    <input required className="input-cyber" value={newTeam.college} onChange={(e) => setNewTeam({ ...newTeam, college: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Primary Department</label>
                    <input required className="input-cyber" value={newTeam.department} onChange={(e) => setNewTeam({ ...newTeam, department: e.target.value })} />
                  </div>
                </div>
                <button disabled={busy} type="submit" className="btn-primary cursor-pointer">
                  <Plus className="h-4 w-4" /> Create Team & Get Reg ID
                </button>
              </form>
            ) : (
              <>
                <div className="glass-card rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="badge-mono text-[#7DD3FC]">{data.team.team_code} · Reg: {data.registration?.registration_code}</span>
                      <h2 className="mt-1 text-2xl font-bold text-[#FFFFFF]">{data.team.name}</h2>
                      <p className="text-xs text-[#BAE6FD]">{data.team.college} · {data.team.department}</p>
                    </div>
                    <span className="badge-mono rounded-full border border-[#0EA5E9]/40 bg-[#0EA5E9]/15 px-3 py-1 text-[#F0F9FF]">
                      {data.members.length} / {data.settings.max_team_size} Members
                    </span>
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-2">
                    {data.members.map((m) => (
                      <div key={m.id} className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/75 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#FFFFFF]">
                              {m.full_name}{' '}
                              {m.is_leader && (
                                <span className="badge-mono ml-1 rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[#38BDF8]">
                                  Leader
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#7DD3FC]">{m.email}</p>
                          </div>
                          {data.isLeader && !m.is_leader && !data.team?.is_locked && (
                            <button
                              onClick={() => handleRemoveMember(m.id)}
                              className="cursor-pointer rounded-lg p-1.5 text-[#BAE6FD] hover:bg-rose-500/15 hover:text-rose-400"
                              title="Remove member"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-[#BAE6FD]">
                          <span>ID: {m.student_id}</span>
                          <span>{m.year_of_study}</span>
                          <span>{m.department}</span>
                          <span>{m.phone}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {data.isLeader && !data.team.is_locked && data.members.length < data.settings.max_team_size && (
                  <form onSubmit={handleAddMember} className="glass-card space-y-4 rounded-2xl p-6">
                    <h3 className="text-lg font-bold text-[#FFFFFF]">Add Team Member</h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <input required className="input-cyber" placeholder="Full Name" value={newMember.full_name} onChange={(e) => setNewMember({ ...newMember, full_name: e.target.value })} />
                      <input required type="email" className="input-cyber" placeholder="Email" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} />
                      <input required className="input-cyber" placeholder="Phone Number" value={newMember.phone} onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })} />
                      <input required className="input-cyber" placeholder="College" value={newMember.college} onChange={(e) => setNewMember({ ...newMember, college: e.target.value })} />
                      <input required className="input-cyber" placeholder="Department" value={newMember.department} onChange={(e) => setNewMember({ ...newMember, department: e.target.value })} />
                      <input required className="input-cyber" placeholder="Student ID" value={newMember.student_id} onChange={(e) => setNewMember({ ...newMember, student_id: e.target.value })} />
                      <select className="input-cyber" value={newMember.year_of_study} onChange={(e) => setNewMember({ ...newMember, year_of_study: e.target.value })}>
                        <option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option><option>Postgraduate</option>
                      </select>
                    </div>
                    <button disabled={busy} type="submit" className="btn-primary cursor-pointer">
                      <Plus className="h-4 w-4" /> Add Member
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: IDEA SUBMISSION */}
        {tab === 'submission' && (
          <div className="space-y-6">
            {!data.team ? (
              <div className="glass-card rounded-2xl p-8 text-center">
                <p className="font-semibold text-[#FFFFFF]">Create your team first to submit a project.</p>
                <button onClick={() => setTab('team')} className="btn-primary mt-4 cursor-pointer">Go to Team Profile</button>
              </div>
            ) : (
              <div className="glass-card space-y-5 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-[#FFFFFF]">Project & Idea Submission</h2>
                    <p className="text-xs text-[#BAE6FD]">
                      {data.submission
                        ? `Current Version: v${data.submission.version} · Updated ${new Date(data.submission.updated_at).toLocaleString('en-IN')}`
                        : 'Save a draft anytime; finalize before the submission deadline.'}
                    </p>
                  </div>
                  <span className={`badge-mono rounded-full border px-3 py-1 ${STATUS_STYLE[subStatusLabel] ?? STATUS_STYLE.draft}`}>
                    {subStatusLabel.replace('_', ' ')}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Problem Statement</label>
                    <select className="input-cyber" value={subForm.problem_statement_id} onChange={(e) => setSubForm({ ...subForm, problem_statement_id: e.target.value })}>
                      {data.problems.map((p) => (
                        <option key={p.id} value={p.id}>{p.problem_code} — {p.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Project Title</label>
                    <input className="input-cyber" placeholder="e.g. CampusPilot AI" value={subForm.project_title} onChange={(e) => setSubForm({ ...subForm, project_title: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Project Abstract</label>
                    <textarea rows={3} className="input-cyber" value={subForm.abstract} onChange={(e) => setSubForm({ ...subForm, abstract: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Proposed Solution</label>
                    <textarea rows={3} className="input-cyber" value={subForm.proposed_solution} onChange={(e) => setSubForm({ ...subForm, proposed_solution: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Technology Stack</label>
                    <input className="input-cyber" placeholder="Astro, React, Supabase..." value={subForm.tech_stack} onChange={(e) => setSubForm({ ...subForm, tech_stack: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Expected Impact</label>
                    <input className="input-cyber" value={subForm.expected_impact} onChange={(e) => setSubForm({ ...subForm, expected_impact: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Implementation Details</label>
                    <textarea rows={3} className="input-cyber" value={subForm.implementation_details} onChange={(e) => setSubForm({ ...subForm, implementation_details: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">GitHub Repository URL</label>
                    <input type="url" className="input-cyber" placeholder="https://github.com/..." value={subForm.github_url} onChange={(e) => setSubForm({ ...subForm, github_url: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#E0F2FE]">Demo Video URL</label>
                    <input type="url" className="input-cyber" placeholder="https://youtube.com/..." value={subForm.demo_video_url} onChange={(e) => setSubForm({ ...subForm, demo_video_url: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs text-[#E0F2FE]">
                      <Upload className="h-3.5 w-3.5 text-[#7DD3FC]" /> Presentation File (.pdf/.ppt/.pptx, max 15MB)
                    </label>
                    <input type="file" accept=".pdf,.ppt,.pptx" className="input-cyber text-xs" onChange={(e) => setPresFile(e.target.files?.[0] ?? null)} />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs text-[#E0F2FE]">
                      <Upload className="h-3.5 w-3.5 text-[#0EA5E9]" /> Supporting Docs (.pdf/.zip/.png/.txt)
                    </label>
                    <input type="file" accept=".pdf,.zip,.txt,.png,.jpg,.jpeg" className="input-cyber text-xs" onChange={(e) => setSuppFile(e.target.files?.[0] ?? null)} />
                  </div>
                </div>

                {data.files.length > 0 && (
                  <div className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/75 p-4">
                    <p className="badge-mono mb-2 text-[#BAE6FD]">Uploaded Files</p>
                    <div className="space-y-2">
                      {data.files.map((f) => (
                        <a key={f.id} href={`/api/files/${f.id}`} className="flex items-center justify-between rounded-lg border border-[#1E3A5F] px-3 py-2 text-xs text-[#E0F2FE] hover:border-[#E0F2FE]">
                          <span className="truncate">{f.original_name} ({f.file_kind})</span>
                          <Download className="h-3.5 w-3.5 text-[#7DD3FC]" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  <button disabled={busy} onClick={() => handleSaveSubmission('draft')} className="btn-secondary cursor-pointer">
                    <Save className="h-4 w-4" /> Save Draft
                  </button>
                  <button onClick={() => setPreviewOpen(true)} className="btn-secondary cursor-pointer">
                    <Eye className="h-4 w-4" /> Preview
                  </button>
                  <button disabled={busy} onClick={() => handleSaveSubmission('submit')} className="btn-primary cursor-pointer">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Final Submit
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CHECK-IN & QR */}
        {tab === 'checkin' && (
          <div className="glass-card rounded-2xl p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#FFFFFF]">Event-Day Check-in Pass</h2>
            {!data.checkIn ? (
              <p className="mt-3 text-sm text-[#BAE6FD]">Create your team first to generate your signed QR check-in pass.</p>
            ) : (
              <div className="mt-6 grid items-center gap-8 md:grid-cols-2">
                <div className="flex flex-col items-center rounded-2xl border border-[#1E3A5F] bg-[#060B14]/85 p-6 text-center">
                  {data.checkIn.qrDataUrl ? (
                    <img src={data.checkIn.qrDataUrl} alt="Team Check-in QR Pass" className="h-52 w-52 rounded-xl border border-white/10 p-2 bg-[#FFFFFF]" />
                  ) : (
                    <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-dashed border-[#1E3A5F] text-xs text-[#BAE6FD]">
                      QR Ready
                    </div>
                  )}
                  <p className="badge-mono mt-4 text-[#7DD3FC]">{data.checkIn.qr_token}</p>
                  <p className="mt-1 font-mono text-xs text-[#BAE6FD]">Reg ID: {data.registration?.registration_code}</p>
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/70 p-4">
                    <p className="badge-mono text-[#BAE6FD]">Attendance Status</p>
                    <div className="mt-2 flex items-center gap-2 text-lg font-bold">
                      {data.checkIn.status === 'checked_in' ? (
                        <>
                          <CheckCircle2 className="h-5 w-5 text-[#38BDF8]" />
                          <span className="text-[#38BDF8]">Successfully Checked In</span>
                        </>
                      ) : (
                        <>
                          <Clock className="h-5 w-5 text-[#38BDF8]" />
                          <span className="text-[#38BDF8]">{data.checkIn.status === 'closed' ? 'Check-in Closed' : 'Check-in Pending'}</span>
                        </>
                      )}
                    </div>
                    {data.checkIn.checked_in_at && (
                      <p className="mt-1 font-mono text-xs text-[#BAE6FD]">
                        Verified at: {new Date(data.checkIn.checked_in_at).toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/70 p-4 text-sm text-[#E0F2FE]">
                    <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#E0F2FE]" /> <strong>Check-in Venue:</strong> {data.checkIn.venue}</p>
                    {data.room && (
                      <p className="mt-2 text-xs text-[#38BDF8]">
                        Allocated Lab: {data.room.room_code} — {data.room.name} ({data.room.building}, {data.room.floor}) {data.room.seat_label && `· ${data.room.seat_label}`}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-[#BAE6FD]">
                    Present this QR code and your physical College ID card at the registration desk. Only authorized check-in staff can mark attendance.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-card max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-[#FFFFFF]">Submission Preview</h3>
              <button onClick={() => setPreviewOpen(false)} className="cursor-pointer text-sm text-[#BAE6FD] hover:text-white">Close ✕</button>
            </div>
            <p className="text-lg font-bold text-[#7DD3FC]">{subForm.project_title || 'Untitled Project'}</p>
            <div><strong className="text-xs text-[#BAE6FD] uppercase">Abstract</strong><p className="mt-1 text-sm text-[#E0F2FE]">{subForm.abstract || '—'}</p></div>
            <div><strong className="text-xs text-[#BAE6FD] uppercase">Proposed Solution</strong><p className="mt-1 text-sm text-[#E0F2FE]">{subForm.proposed_solution || '—'}</p></div>
            <div><strong className="text-xs text-[#BAE6FD] uppercase">Tech Stack</strong><p className="mt-1 font-mono text-xs text-[#38BDF8]">{subForm.tech_stack || '—'}</p></div>
            <div><strong className="text-xs text-[#BAE6FD] uppercase">Expected Impact</strong><p className="mt-1 text-sm text-[#E0F2FE]">{subForm.expected_impact || '—'}</p></div>
          </div>
        </div>
      )}
    </div>
  );
}
