import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, ClipboardList, QrCode, DoorOpen, LogOut, Loader2,
  Lightbulb, Coffee, UtensilsCrossed, MessageSquareHeart, CalendarClock, AlertTriangle, RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { RegistrationsTab, CheckInTab, RoomsTab } from './AdminOpsTabs';
import { ProblemStatementsTab, RefreshmentsTab, FoodTab, FeedbackTab } from './AdminExtraTabs';
import { TimelineTab } from './AdminTimelineTab';

type TabKey =
  | 'overview' | 'registrations' | 'problems' | 'checkin'
  | 'refreshments' | 'rooms' | 'food' | 'feedback' | 'timeline';

class AdminErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }
  componentDidCatch(error: Error) {
    console.error('[AdminDashboard] Render error:', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-lg glass-card space-y-4 rounded-2xl border border-rose-500/40 p-6 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-300" />
          <h2 className="text-lg font-bold text-white">Admin Panel Error</h2>
          <p className="font-mono text-xs text-rose-200">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary cursor-pointer !py-2 !px-4 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AdminDashboardInner() {
  const [tab, setTab] = useState<TabKey>('overview');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const load = async () => {
    setLoadError(null);
    try {
      const res = await fetch('/api/admin/bootstrap', { cache: 'no-store' });
      if (res.status === 401) { window.location.href = '/login?next=/admin'; return; }
      if (res.status === 403) { window.location.href = '/dashboard'; return; }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        setLoadError(`Server returned ${res.status}${text ? `: ${text.slice(0, 160)}` : ''}`);
        return;
      }
      const d = await res.json();
      if (!d || !d.permissions || !d.stats || !d.charts) {
        setLoadError('Admin API returned incomplete data. Please restart the server and reload.');
        return;
      }
      setData(d);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach /api/admin/bootstrap.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const onAdminTab = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail as TabKey | undefined;
      if (detail) setTab(detail);
    };
    window.addEventListener('gizverse:admin-tab', onAdminTab);
    return () => window.removeEventListener('gizverse:admin-tab', onAdminTab);
  }, []);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    (window as unknown as { __GIZVERSE_SPLASH_SHOWN__?: boolean }).__GIZVERSE_SPLASH_SHOWN__ = false;
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#0EA5E9]" />
      </div>
    );
  }
  if (loadError || !data) {
    return (
      <div className="mx-auto my-12 max-w-lg glass-card space-y-4 rounded-2xl border border-rose-500/40 p-6 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-300" />
        <h2 className="text-lg font-bold text-white">Unable to Load Admin Panel</h2>
        <p className="font-mono text-xs text-rose-200">
          {loadError || 'Admin data could not be loaded.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            load();
          }}
          className="btn-primary cursor-pointer !py-2 !px-4 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  const perms = data.permissions as { isSuper: boolean; isAdmin: boolean; isRegMgr: boolean; isCheckIn: boolean };
  const menu: { id: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard, visible: true },
    { id: 'registrations', label: 'Registration & Payment', icon: ClipboardList, visible: perms.isRegMgr },
    { id: 'problems', label: 'Problem Statements', icon: Lightbulb, visible: perms.isAdmin },
    { id: 'checkin', label: 'Check-in', icon: QrCode, visible: perms.isCheckIn },
    { id: 'refreshments', label: 'Refreshments', icon: Coffee, visible: perms.isCheckIn },
    { id: 'rooms', label: 'Room Allocation', icon: DoorOpen, visible: perms.isAdmin },
    { id: 'food', label: 'Food', icon: UtensilsCrossed, visible: perms.isCheckIn },
    { id: 'feedback', label: 'Feedback', icon: MessageSquareHeart, visible: perms.isAdmin },
    { id: 'timeline', label: 'Event Timeline', icon: CalendarClock, visible: perms.isAdmin },
  ];

  const st = data.stats;
  const kpis = [
    { label: 'Total Teams', value: st.totalTeams, color: 'text-[#F0F9FF]' },
    { label: 'Total Participants', value: st.totalParticipants, color: 'text-[#7DD3FC]' },
    { label: 'Approved Registered', value: st.approvedRegistrations, color: 'text-emerald-300' },
    { label: 'Pending Register', value: st.pendingRegistrations, color: 'text-yellow-300' },
    { label: 'Check-in Teams', value: st.checkedInTeams, color: 'text-[#38BDF8]' },
    { label: 'Refreshment Collected', value: st.refreshmentCollected ?? 0, color: 'text-[#FCD34D]' },
    { label: 'Food Collected', value: st.foodCollected ?? 0, color: 'text-emerald-300' },
    { label: 'Feedback Submitted', value: st.feedbackSubmitted ?? 0, color: 'text-[#7DD3FC]' },
  ];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
      {/* Admin Sidebar (all 13 sections including Logout) */}
      <aside className="glass-card h-fit w-full shrink-0 rounded-2xl p-4 lg:sticky lg:top-20 lg:w-64 no-print">
        <div className="mb-4 border-b border-[#1E3A5F] pb-3.5">
          <p className="badge-mono text-[#38BDF8]">Admin Console</p>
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
                    ? 'bg-gradient-to-r from-[#0EA5E9]/25 to-[#E0F2FE]/15 text-[#FFFFFF] shadow-[inset_0_0_0_1px_rgba(229, 193, 88,0.45)]'
                    : 'text-[#BAE6FD] hover:bg-[#0B1322] hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="h-4 w-4 text-[#7DD3FC]" />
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
          <div className={`rounded-xl border px-4 py-3 text-sm ${toast.type === 'ok' ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]' : 'border-rose-500/40 bg-rose-500/10 text-rose-300'}`}>
            {toast.text}
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-6">
            <div>
              <p className="badge-mono text-[#E0F2FE]">Command Center</p>
              <h1 className="text-2xl font-bold text-[#FFFFFF] sm:text-3xl">GIZVERSE Admin Overview</h1>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {kpis.map((k) => (
                <div key={k.label} className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] text-[#BAE6FD]">{k.label}</p>
                  <p className={`mt-1.5 font-display text-3xl font-bold tabular-nums ${k.color}`}>{k.value}</p>
                </div>
              ))}
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h3 className="mb-4 text-sm font-bold text-[#FFFFFF]">Registration Growth (Teams &amp; Participants)</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.growthChart}>
                    <CartesianGrid stroke="#1E3A5F" strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="#BAE6FD" fontSize={11} />
                    <YAxis stroke="#BAE6FD" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0B1322', border: '1px solid #1E3A5F', borderRadius: 10 }} />
                    <Area type="monotone" dataKey="participants" stroke="#E0F2FE" fill="#E0F2FE" fillOpacity={0.22} />
                    <Area type="monotone" dataKey="teams" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.32} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {tab === 'registrations' && <RegistrationsTab registrations={data.registrations} onRefresh={load} flash={flash} />}
        {tab === 'problems' && (
          <ProblemStatementsTab
            problems={data.problems || []}
            categories={data.categories || []}
            teams={data.teams || []}
            teamProblemSelections={data.teamProblemSelections || []}
            onRefresh={load}
            flash={flash}
          />
        )}
        {tab === 'checkin' && <CheckInTab checkIns={data.checkIns} canRevertCheckIn={perms.isAdmin} onRefresh={load} flash={flash} />}
        {tab === 'refreshments' && (
          <RefreshmentsTab
            teams={data.teams || []}
            initialClaims={data.refreshmentClaims || {}}
            flash={flash}
          />
        )}
        {tab === 'rooms' && <RoomsTab rooms={data.rooms} roomAllocations={data.roomAllocations} teams={data.teams} onRefresh={load} flash={flash} />}
        {tab === 'food' && (
          <FoodTab
            teams={data.teams || []}
            initialClaims={data.foodClaims || {}}
            flash={flash}
          />
        )}
        {tab === 'feedback' && <FeedbackTab messages={data.contactMessages || []} />}
        {tab === 'timeline' && (
          <TimelineTab
            timeline={data.timeline || []}
            homeDeadline={data.settings?.registration_deadline || ''}
            onRefresh={load}
            flash={flash}
          />
        )}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <AdminErrorBoundary>
      <AdminDashboardInner />
    </AdminErrorBoundary>
  );
}
