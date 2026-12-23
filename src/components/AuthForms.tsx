import React, { useState } from 'react';
import { Loader2, LogIn, UserPlus, CheckCircle2, Printer, Users, User, ShieldCheck, KeyRound, ArrowRight } from 'lucide-react';

/**
 * Admin-Only Login Form.
 * Participant/Judge/Staff logins and signup links have been completely removed.
 */
export function LoginForm({ nextUrl = '' }: { nextUrl?: string; showDemoHint?: boolean }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid admin credentials.');
      } else {
        window.location.href = nextUrl && nextUrl.startsWith('/admin') ? nextUrl : '/admin';
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <form onSubmit={submit} className="glass-card glow-border space-y-5 rounded-2xl p-7 sm:p-9">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5C158]/45 bg-[#E5C158]/10 text-[#F5D061]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="badge-mono text-[#F5D061]">Restricted Access</p>
          <h1 className="text-gradient-brand mt-1 text-2xl font-bold">Admin Login</h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Authorized administrator access only. Participants do not need to log in to register.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Admin Username</label>
          <input
            required
            type="text"
            autoComplete="username"
            className="input-cyber"
            placeholder="Enter admin username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Password</label>
          <input
            required
            type="password"
            autoComplete="current-password"
            className="input-cyber"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Sign In to Admin Console
        </button>
      </form>
    </div>
  );
}

interface RegisterProblemOption {
  id: string;
  code: string;
  title: string;
}

interface RegisterFormProps {
  problems?: RegisterProblemOption[];
  eventTitle?: string;
}

interface MemberDraft {
  full_name: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  department: string;
  year_of_study: string;
  student_id: string;
}

interface RegistrationSuccess {
  participation_type: 'solo' | 'team';
  registration_code: string;
  team_code: string;
  team_name: string;
  leader_name: string;
  leader_email: string;
  degree: string;
  department: string;
  student_id: string;
  members_count: number;
  selected_problem: string | null;
  qr_token: string;
  qrDataUrl: string | null;
  synced_to_supabase?: boolean;
}

const DEGREE_OPTIONS = ['B.E.', 'B.Tech', 'M.E.', 'M.Tech', 'B.Sc', 'M.Sc', 'BCA', 'MCA', 'Other'];
const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'];

function makeEmptyMember(defaults: Partial<MemberDraft> = {}): MemberDraft {
  return {
    full_name: '',
    email: '',
    phone: '',
    college: defaults.college ?? '',
    degree: defaults.degree ?? 'B.Tech',
    department: defaults.department ?? '',
    year_of_study: defaults.year_of_study ?? '3rd Year',
    student_id: '',
  };
}

/**
 * Direct Event Registration Form (Solo or Team up to 5 members).
 * ZERO signup, ZERO login, ZERO password required!
 */
export function RegisterForm({ problems = [], eventTitle = 'GIZVERSE 2027' }: RegisterFormProps) {
  const [participationType, setParticipationType] = useState<'solo' | 'team'>('team');
  const [teamSize, setTeamSize] = useState<number>(2);
  const [teamName, setTeamName] = useState('');
  const [problemId, setProblemId] = useState(problems[0]?.id ?? '');
  const [customProblem, setCustomProblem] = useState('');

  const [leader, setLeader] = useState<MemberDraft>({
    full_name: '',
    email: '',
    phone: '',
    college: '',
    degree: 'B.Tech',
    department: '',
    year_of_study: '3rd Year',
    student_id: '',
  });

  const [extraMembers, setExtraMembers] = useState<MemberDraft[]>([makeEmptyMember()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<RegistrationSuccess | null>(null);

  const handleSelectType = (type: 'solo' | 'team') => {
    setParticipationType(type);
    if (type === 'solo') {
      setTeamSize(1);
    } else {
      const nextSize = Math.max(2, Math.min(5, teamSize || 2));
      setTeamSize(nextSize);
      const needed = nextSize - 1;
      setExtraMembers((prev) => {
        const copy = prev.slice(0, needed);
        while (copy.length < needed) copy.push(makeEmptyMember(leader));
        return copy;
      });
    }
  };

  const handleTeamSizeChange = (size: number) => {
    const clamped = Math.max(2, Math.min(5, size));
    setTeamSize(clamped);
    const needed = clamped - 1;
    setExtraMembers((prev) => {
      const copy = prev.slice(0, needed);
      while (copy.length < needed) copy.push(makeEmptyMember(leader));
      return copy;
    });
  };

  const updateMember = (idx: number, field: keyof MemberDraft, value: string) => {
    setExtraMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = {
        participation_type: participationType,
        team_size: participationType === 'solo' ? 1 : teamSize,
        team_name: participationType === 'team' ? teamName : '',
        problem_statement_id: problemId === '__custom__' ? '' : problemId,
        custom_problem: problemId === '__custom__' ? customProblem : customProblem,
        ...leader,
        members: participationType === 'team' ? extraMembers : [],
      };
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
      } else {
        setConfirmation(data as RegistrationSuccess);
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  if (confirmation) {
    return (
      <div className="glass-card glow-border mx-auto max-w-2xl space-y-6 rounded-2xl p-6 text-center sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5D061]/50 bg-[#F5D061]/15 text-[#F5D061]">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div>
          <p className="badge-mono text-[#F5D061]">{eventTitle} · Registration Confirmed</p>
          <h1 className="text-gradient-brand mt-1 text-3xl font-bold">Successfully Registered!</h1>
          <p className="mt-1.5 text-sm text-[#CBD5E1]">
            {confirmation.synced_to_supabase
              ? 'Stored directly in Supabase PostgreSQL ✓. Save or print your Registration ID & QR Pass for event-day check-in.'
              : 'Your details have been saved. Save or print your Registration ID & QR Pass for event-day check-in.'}
          </p>
        </div>

        <div className="grid gap-3 rounded-2xl border border-[#2F3545] bg-[#08090E]/80 p-5 text-left sm:grid-cols-2">
          <div>
            <p className="badge-mono text-[#94A3B8]">Registration ID</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#F5D061]">{confirmation.registration_code}</p>
          </div>
          <div>
            <p className="badge-mono text-[#94A3B8]">Team / Entry Code</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#E2E8F0]">{confirmation.team_code}</p>
          </div>
          <div>
            <p className="badge-mono text-[#94A3B8]">
              {confirmation.participation_type === 'solo' ? 'Participant' : 'Team Name'}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">{confirmation.team_name}</p>
          </div>
          <div>
            <p className="badge-mono text-[#94A3B8]">Type &amp; Members</p>
            <p className="mt-1 text-sm font-semibold text-[#F1F5F9] uppercase">
              {confirmation.participation_type} · {confirmation.members_count}
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="badge-mono text-[#94A3B8]">Academic Info</p>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              {confirmation.leader_name} · {confirmation.degree} ({confirmation.department}) · Roll/Reg No: {confirmation.student_id}
            </p>
          </div>
          {confirmation.selected_problem && (
            <div className="sm:col-span-2">
              <p className="badge-mono text-[#94A3B8]">Problem Statement</p>
              <p className="mt-1 text-xs font-medium text-[#FDE68A]">{confirmation.selected_problem}</p>
            </div>
          )}
        </div>

        {confirmation.qrDataUrl && (
          <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-[#E5C158]/40 bg-[#08090E]/90 p-5">
            <img
              src={confirmation.qrDataUrl}
              alt="Event Check-in QR Pass"
              className="h-44 w-44 rounded-xl bg-[#F1F5F9] p-2"
            />
            <p className="badge-mono mt-3 text-[#FDE68A]">{confirmation.qr_token}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 no-print">
          <button type="button" onClick={() => window.print()} className="btn-primary cursor-pointer">
            <Printer className="h-4 w-4" /> Print / Save Pass
          </button>
          <a href="/problems" className="btn-secondary">Explore Problem Statements</a>
          <button
            type="button"
            onClick={() => {
              setConfirmation(null);
              setTeamName('');
              setCustomProblem('');
              setLeader(makeEmptyMember());
              setExtraMembers([makeEmptyMember()]);
              setTeamSize(2);
            }}
            className="btn-secondary cursor-pointer"
          >
            Register Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="glass-card glow-border mx-auto max-w-3xl space-y-6 rounded-2xl p-6 sm:p-8">
      <div className="text-center">
        <p className="badge-mono text-[#F5D061]">{eventTitle} · Direct Registration</p>
        <h1 className="text-gradient-brand mt-1 text-3xl font-bold">Register Now</h1>
        <p className="mt-1.5 text-xs text-[#CBD5E1]">
          No sign-up or sign-in required. Choose Solo or Team, fill in your details, and submit directly into the database.
        </p>
      </div>

      {/* Step 1: Solo or Team Selector */}
      <div className="space-y-4 rounded-xl border border-[#2F3545] bg-[#08090E]/55 p-4 sm:p-5">
        <h2 className="badge-mono text-[#FDE68A]">1. Participation Type</h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSelectType('solo')}
            className={`flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-4 py-4 text-sm font-bold transition ${
              participationType === 'solo'
                ? 'border-[#F5D061] bg-[#F5D061]/15 text-[#F5D061] shadow-[0_0_20px_-6px_rgba(245,208,97,0.45)]'
                : 'border-[#2F3545] bg-[#0F131D]/80 text-[#CBD5E1] hover:border-[#E5C158]/50'
            }`}
          >
            <User className="h-5 w-5" /> Solo Participant
          </button>
          <button
            type="button"
            onClick={() => handleSelectType('team')}
            className={`flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-4 py-4 text-sm font-bold transition ${
              participationType === 'team'
                ? 'border-[#F5D061] bg-[#F5D061]/15 text-[#F5D061] shadow-[0_0_20px_-6px_rgba(245,208,97,0.45)]'
                : 'border-[#2F3545] bg-[#0F131D]/80 text-[#CBD5E1] hover:border-[#E5C158]/50'
            }`}
          >
            <Users className="h-5 w-5" /> Team (Max 5)
          </button>
        </div>

        {/* Team Options when Team is selected */}
        {participationType === 'team' && (
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Number of Team Members (Max 5)</label>
              <select
                className="input-cyber"
                value={teamSize}
                onChange={(e) => handleTeamSizeChange(Number(e.target.value))}
              >
                <option value={2}>2 Members (Leader + 1)</option>
                <option value={3}>3 Members (Leader + 2)</option>
                <option value={4}>4 Members (Leader + 3)</option>
                <option value={5}>5 Members (Leader + 4)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Team Name</label>
              <input
                required
                className="input-cyber"
                placeholder="e.g. Titan Builders"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Problem Statement */}
        <div className="space-y-2 pt-1">
          <label className="block text-xs font-medium text-[#CBD5E1]">Problem Statement</label>
          <select
            className="input-cyber"
            value={problemId}
            onChange={(e) => setProblemId(e.target.value)}
          >
            {problems.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.title}
              </option>
            ))}
            <option value="__custom__">Enter Custom Problem Statement</option>
          </select>
          {problemId === '__custom__' && (
            <input
              required
              className="input-cyber"
              placeholder="Enter your problem statement title or topic"
              value={customProblem}
              onChange={(e) => setCustomProblem(e.target.value)}
            />
          )}
        </div>
      </div>

      {/* Step 2: Team Leader / Solo Participant Details */}
      <div className="space-y-4 rounded-xl border border-[#2F3545] bg-[#08090E]/55 p-4 sm:p-5">
        <h2 className="badge-mono text-[#FDE68A]">
          {participationType === 'solo' ? '2. Participant Details' : '2. Team Leader Details (Member 1)'}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Full Name</label>
            <input required className="input-cyber" value={leader.full_name} onChange={(e) => setLeader({ ...leader, full_name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Email Address</label>
            <input required type="email" className="input-cyber" placeholder="you@college.edu" value={leader.email} onChange={(e) => setLeader({ ...leader, email: e.target.value })} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Phone Number</label>
            <input required className="input-cyber" placeholder="+91 98450 00000" value={leader.phone} onChange={(e) => setLeader({ ...leader, phone: e.target.value })} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Roll Number / Register Number</label>
            <input required className="input-cyber" placeholder="e.g. 712524205001" value={leader.student_id} onChange={(e) => setLeader({ ...leader, student_id: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">College Name</label>
            <input required className="input-cyber" placeholder="PPG Institute of Technology" value={leader.college} onChange={(e) => setLeader({ ...leader, college: e.target.value })} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Degree</label>
            <select className="input-cyber" value={leader.degree} onChange={(e) => setLeader({ ...leader, degree: e.target.value })}>
              {DEGREE_OPTIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Department</label>
            <input required className="input-cyber" placeholder="Information Technology, CSE..." value={leader.department} onChange={(e) => setLeader({ ...leader, department: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Year of Study</label>
            <select className="input-cyber" value={leader.year_of_study} onChange={(e) => setLeader({ ...leader, year_of_study: e.target.value })}>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Step 3: Team Members (auto-matched to Team Size 2..5) */}
      {participationType === 'team' && extraMembers.length > 0 && (
        <div className="space-y-4 rounded-xl border border-[#2F3545] bg-[#08090E]/55 p-4 sm:p-5">
          <h2 className="badge-mono text-[#E2E8F0]">
            3. Additional Team Members ({extraMembers.length} more · Total {teamSize} / 5)
          </h2>
          {extraMembers.map((m, idx) => (
            <div key={idx} className="space-y-3 rounded-xl border border-[#2F3545] bg-[#0F131D]/75 p-4">
              <span className="badge-mono text-[#F5D061]">Member {idx + 2} Details</span>
              <div className="grid gap-3 sm:grid-cols-2">
                <input required className="input-cyber text-xs" placeholder="Full Name" value={m.full_name} onChange={(e) => updateMember(idx, 'full_name', e.target.value)} />
                <input required type="email" className="input-cyber text-xs" placeholder="Email Address" value={m.email} onChange={(e) => updateMember(idx, 'email', e.target.value)} />
                <input required className="input-cyber text-xs" placeholder="Phone Number" value={m.phone} onChange={(e) => updateMember(idx, 'phone', e.target.value)} />
                <input required className="input-cyber text-xs" placeholder="Roll / Register Number" value={m.student_id} onChange={(e) => updateMember(idx, 'student_id', e.target.value)} />
                <input className="input-cyber text-xs" placeholder={`College (${leader.college || 'same as leader'})`} value={m.college} onChange={(e) => updateMember(idx, 'college', e.target.value)} />
                <select className="input-cyber text-xs" value={m.degree} onChange={(e) => updateMember(idx, 'degree', e.target.value)}>
                  {DEGREE_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input className="input-cyber text-xs" placeholder={`Department (${leader.department || 'same as leader'})`} value={m.department} onChange={(e) => updateMember(idx, 'department', e.target.value)} />
                <select className="input-cyber text-xs" value={m.year_of_study} onChange={(e) => updateMember(idx, 'year_of_study', e.target.value)}>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer py-3.5 text-base">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        {loading ? 'Submitting Registration...' : `Register ${participationType === 'solo' ? 'Now' : `Team (${teamSize} Members)`}`}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  return (
    <div className="glass-card mx-auto max-w-md space-y-4 rounded-2xl p-6 text-center sm:p-8">
      <KeyRound className="mx-auto h-8 w-8 text-[#F5D061]" />
      <h1 className="text-xl font-bold text-[#F1F5F9]">Admin-Managed Access</h1>
      <p className="text-xs text-[#CBD5E1]">
        Self-service password resets are disabled. Participants can register directly without an account.
      </p>
      <a href="/register" className="btn-primary w-full">
        Go to Direct Registration <ArrowRight className="h-4 w-4" />
      </a>
    </div>
  );
}

export function ResetPasswordForm(_props: { token: string }) {
  return <ForgotPasswordForm />;
}
