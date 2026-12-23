import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, ClipboardList, CheckSquare, QrCode, DoorOpen, FileCode2,
  Users, Scale, Trophy, FileSpreadsheet, Megaphone, Settings, LogOut, Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, PieChart, Pie, Cell,
} from 'recharts';
import { RegistrationsTab, ShortlistTab, CheckInTab, RoomsTab } from './AdminOpsTabs';
import { SubmissionsTab, JudgesTab, EvaluationTab, ResultsTab } from './AdminJudgingTabs';
import { ReportsTab, AnnouncementsTab, SettingsTab } from './AdminConfigTabs';

type TabKey =
  | 'overview' | 'registrations' | 'shortlisting' | 'checkin' | 'rooms'
  | 'submissions' | 'judges' | 'evaluation' | 'results' | 'reports'
  | 'announcements' | 'settings';

export default function AdminDashboard() {
  const [tab, setTab] = useState<TabKey>('overview');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const load = async () => {
    try {
      const res = await fetch('/api/admin/bootstrap');
      if (res.status === 401) { window.location.href = '/login?next=/admin'; return; }
      if (res.status === 403) { window.location.href = '/dashboard'; return; }
      const d = await res.json();
      setData(d);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#E5C158]" />
      </div>
    );
  }
  if (!data) return null;

  const perms = data.permissions as { isSuper: boolean; isAdmin: boolean; isRegMgr: boolean; isCheckIn: boolean };
  const menu: { id: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard, visible: true },
    { id: 'registrations', label: 'Registration Mgmt', icon: ClipboardList, visible: perms.isRegMgr },
    { id: 'shortlisting', label: 'Shortlisting', icon: CheckSquare, visible: perms.isAdmin },
    { id: 'checkin', label: 'Check-in', icon: QrCode, visible: perms.isCheckIn },
    { id: 'rooms', label: 'Room Allocation', icon: DoorOpen, visible: perms.isAdmin },
    { id: 'submissions', label: 'Submission Mgmt', icon: FileCode2, visible: perms.isAdmin },
    { id: 'judges', label: 'Judge Management', icon: Users, visible: perms.isAdmin },
    { id: 'evaluation', label: 'Evaluation', icon: Scale, visible: perms.isAdmin },
    { id: 'results', label: 'Results', icon: Trophy, visible: perms.isAdmin },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet, visible: perms.isRegMgr },
    { id: 'announcements', label: 'Announcements', icon: Megaphone, visible: perms.isAdmin },
    { id: 'settings', label: 'Event Settings', icon: Settings, visible: perms.isAdmin },
  ];

  const st = data.stats;
  const kpis = [
    { label: 'Total Participants', value: st.totalParticipants, color: 'text-[#FDE68A]' },
    { label: 'Registered Teams', value: st.totalTeams, color: 'text-[#E2E8F0]' },
    { label: 'Pending Regs', value: st.pendingRegistrations, color: 'text-[#F5D061]' },
    { label: 'Approved Regs', value: st.approvedRegistrations, color: 'text-[#F5D061]' },
    { label: 'Shortlisted Teams', value: st.shortlistedTeams, color: 'text-[#F5D061]' },
    { label: 'Total Submissions', value: st.totalSubmissions, color: 'text-[#FDE68A]' },
    { label: 'Pending Evaluations', value: st.pendingEvaluations, color: 'text-[#F5D061]' },
    { label: 'Checked-in Teams', value: st.checkedInTeams, color: 'text-[#F5D061]' },
    { label: 'Active Judges', value: st.totalJudges, color: 'text-[#E2E8F0]' },
    { label: 'Published Results', value: st.publishedResults, color: 'text-[#F1F5F9]' },
  ];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
      {/* Admin Sidebar (all 13 sections including Logout) */}
      <aside className="glass-card h-fit w-full shrink-0 rounded-2xl p-4 lg:sticky lg:top-20 lg:w-64 no-print">
        <div className="mb-4 border-b border-[#2F3545] pb-3.5">
          <p className="badge-mono text-[#F5D061]">{data.user.roles[0]?.replace('_', ' ')}</p>
          <p className="mt-1 truncate text-sm font-bold text-[#F1F5F9]">{data.user.full_name}</p>
          <p className="truncate text-[11px] text-[#94A3B8]">{data.user.email}</p>
        </div>
        <nav className="space-y-1">
          {menu.filter((m) => m.visible).map((m) => {
            const Icon = m.icon;
            const active = tab === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setTab(m.id)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-[#E5C158]/25 to-[#CBD5E1]/15 text-[#F1F5F9] shadow-[inset_0_0_0_1px_rgba(229, 193, 88,0.45)]'
                    : 'text-[#94A3B8] hover:bg-[#0F131D] hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="h-4 w-4 text-[#FDE68A]" />
                {m.label}
              </button>
            );
          })}
          <button onClick={logout} className="mt-3 flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </nav>
      </aside>

      <div className="min-w-0 flex-1 space-y-6">
        {toast && (
          <div className={`rounded-xl border px-4 py-3 text-sm ${toast.type === 'ok' ? 'border-[#F5D061]/40 bg-[#F5D061]/10 text-[#F5D061]' : 'border-rose-500/40 bg-rose-500/10 text-rose-300'}`}>
            {toast.text}
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-6">
            <div>
              <p className="badge-mono text-[#CBD5E1]">Command Center</p>
              <h1 className="text-2xl font-bold text-[#F1F5F9] sm:text-3xl">GIZVERSE Admin Overview</h1>
            </div>

            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {kpis.map((k) => (
                <div key={k.label} className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] text-[#94A3B8]">{k.label}</p>
                  <p className={`mt-1.5 font-display text-3xl font-bold tabular-nums ${k.color}`}>{k.value}</p>
                </div>
              ))}
            </div>

            {/* Recharts Analytics */}
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="glass-card rounded-2xl p-5 lg:col-span-2">
                <h3 className="mb-4 text-sm font-bold text-[#F1F5F9]">Registration Growth (Teams & Participants)</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.charts.growthChart}>
                      <CartesianGrid stroke="#2F3545" strokeDasharray="3 3" />
                      <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                      <YAxis stroke="#94A3B8" fontSize={11} />
                      <Tooltip contentStyle={{ background: '#0F131D', border: '1px solid #2F3545', borderRadius: 10 }} />
                      <Area type="monotone" dataKey="participants" stroke="#CBD5E1" fill="#CBD5E1" fillOpacity={0.22} />
                      <Area type="monotone" dataKey="teams" stroke="#E5C158" fill="#E5C158" fillOpacity={0.32} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5">
                <h3 className="mb-4 text-sm font-bold text-[#F1F5F9]">Check-in Analytics</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.charts.checkInChart} dataKey="count" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                        {data.charts.checkInChart.map((entry: { color: string }, i: number) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#0F131D', border: '1px solid #2F3545', borderRadius: 10 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="glass-card rounded-2xl p-5">
                <h3 className="mb-4 text-sm font-bold text-[#F1F5F9]">Submission Status Distribution</h3>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.submissionStatusChart}>
                      <CartesianGrid stroke="#2F3545" strokeDasharray="3 3" />
                      <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} />
                      <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                      <Tooltip contentStyle={{ background: '#0F131D', border: '1px solid #2F3545', borderRadius: 10 }} />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {data.charts.submissionStatusChart.map((entry: { color: string }, i: number) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5">
                <h3 className="mb-3 text-sm font-bold text-[#F1F5F9]">Pending Tasks & Recent Activity</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between rounded-lg border border-[#E5C158]/35 bg-[#E5C158]/10 px-3 py-2 text-[#FDE68A]">
                    <span>Pending Registrations to review</span><span className="font-mono font-bold">{st.pendingRegistrations}</span>
                  </div>
                  <div className="flex justify-between rounded-lg border border-[#CBD5E1]/30 bg-[#CBD5E1]/10 px-3 py-2 text-[#FDE68A]">
                    <span>Pending Judge Evaluations</span><span className="font-mono font-bold">{st.pendingEvaluations}</span>
                  </div>
                  <div className="pt-2 space-y-1.5 font-mono text-[11px] text-[#94A3B8]">
                    {(data.auditLogs || []).slice(0, 4).map((l: { id: string; action: string; actor_email: string }) => (
                      <div key={l.id} className="truncate">• <span className="text-[#CBD5E1]">{l.action}</span> — {l.actor_email}</div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'registrations' && <RegistrationsTab registrations={data.registrations} onRefresh={load} flash={flash} />}
        {tab === 'shortlisting' && <ShortlistTab shortlist={data.shortlist} onRefresh={load} flash={flash} />}
        {tab === 'checkin' && <CheckInTab checkIns={data.checkIns} canRevertCheckIn={perms.isAdmin} onRefresh={load} flash={flash} />}
        {tab === 'rooms' && <RoomsTab rooms={data.rooms} roomAllocations={data.roomAllocations} teams={data.teams} onRefresh={load} flash={flash} />}
        {tab === 'submissions' && <SubmissionsTab submissions={data.submissions} judges={data.judges} onRefresh={load} flash={flash} />}
        {tab === 'judges' && <JudgesTab judges={data.judges} onRefresh={load} flash={flash} />}
        {tab === 'evaluation' && <EvaluationTab criteria={data.criteria} rankings={data.rankings} tieBreakerPolicy={data.settings.tie_breaker_policy ?? ''} onRefresh={load} flash={flash} />}
        {tab === 'results' && <ResultsTab winners={data.winners} teams={data.teams} shortlistPublished={data.settings.shortlist_published} winnersPublished={data.settings.winners_published} onRefresh={load} flash={flash} />}
        {tab === 'reports' && <ReportsTab />}
        {tab === 'announcements' && <AnnouncementsTab announcements={data.announcements} onRefresh={load} flash={flash} />}
        {tab === 'settings' && (
          <SettingsTab
            settings={data.settings}
            contactMessages={data.contactMessages}
            auditLogs={data.auditLogs}
            users={data.users}
            isSuper={perms.isSuper}
            onRefresh={load}
            flash={flash}
          />
        )}
      </div>
    </div>
  );
}
