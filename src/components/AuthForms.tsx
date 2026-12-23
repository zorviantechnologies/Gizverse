import React, { useState } from 'react';
import { Loader2, LogIn, UserPlus, KeyRound, ArrowRight } from 'lucide-react';

interface LoginProps {
  nextUrl?: string;
  showDemoHint?: boolean;
}

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@gizverse.edu' },
  { label: 'Admin', email: 'admin@gizverse.edu' },
  { label: 'Reg Manager', email: 'registrations@gizverse.edu' },
  { label: 'Check-in Staff', email: 'checkin@gizverse.edu' },
  { label: 'Judge', email: 'judge2@gizverse.edu' },
  { label: 'Participant', email: 'participant@gizverse.edu' },
];

export function LoginForm({ nextUrl = '', showDemoHint = true }: LoginProps) {
  const [email, setEmail] = useState('');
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
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed.');
      } else {
        window.location.href = nextUrl || data.redirectTo || '/dashboard';
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <form onSubmit={submit} className="glass-card glow-border space-y-4 rounded-2xl p-6 sm:p-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#F1F5F9]">Welcome Back</h1>
          <p className="mt-1 text-xs text-[#94A3B8]">Sign in to access your GIZVERSE 2026 workspace</p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Email Address</label>
          <input
            required
            type="email"
            className="input-cyber"
            placeholder="you@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-[#CBD5E1]">Password</label>
            <a href="/forgot-password" className="text-xs text-[#FDE68A] hover:underline">Forgot?</a>
          </div>
          <input
            required
            type="password"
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
          Sign In
        </button>

        <p className="text-center text-xs text-[#94A3B8]">
          New to GIZVERSE?{' '}
          <a href="/register" className="font-semibold text-[#FDE68A] hover:underline">
            Register an account
          </a>
        </p>
      </form>

      {showDemoHint && (
        <div className="glass-card rounded-2xl p-4">
          <p className="badge-mono mb-2.5 text-[#F5D061]">Local Demo Quick-Fill (Password: Password@2026)</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('Password@2026');
                }}
                className="cursor-pointer rounded-lg border border-[#2F3545] bg-[#08090E]/70 px-2.5 py-1.5 text-[11px] font-medium text-[#CBD5E1] transition hover:border-[#E5C158] hover:text-white"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function RegisterForm() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    college: '',
    department: '',
    year_of_study: '3rd Year',
    student_id: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
      } else {
        window.location.href = data.redirectTo || '/dashboard';
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass-card glow-border mx-auto max-w-2xl space-y-4 rounded-2xl p-6 sm:p-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-[#F1F5F9]">Participant Registration</h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Create your Team Leader account first, then form your team of 2–4 members in the dashboard.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Full Name</label>
          <input required className="input-cyber" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Email Address</label>
          <input required type="email" className="input-cyber" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Password (min 8 chars)</label>
          <input required type="password" minLength={8} className="input-cyber" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Phone Number</label>
          <input required className="input-cyber" placeholder="+91 98450 00000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">College / Institution</label>
          <input required className="input-cyber" value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Department</label>
          <input required className="input-cyber" placeholder="CSE, IT, AI & DS..." value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Year of Study</label>
          <select className="input-cyber" value={form.year_of_study} onChange={(e) => setForm({ ...form, year_of_study: e.target.value })}>
            <option>1st Year</option>
            <option>2nd Year</option>
            <option>3rd Year</option>
            <option>4th Year</option>
            <option>Postgraduate</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Student ID / Roll Number</label>
          <input required className="input-cyber" placeholder="e.g. NIAE24CS042" value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        Create Account & Continue
      </button>

      <p className="text-center text-xs text-[#94A3B8]">
        Already registered?{' '}
        <a href="/login" className="font-semibold text-[#FDE68A] hover:underline">Sign in here</a>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || 'Error');
      else {
        setMsg(data.message);
        if (data.demoResetUrl) setDemoUrl(data.demoResetUrl);
      }
    } catch {
      setErr('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass-card mx-auto max-w-md space-y-4 rounded-2xl p-6 sm:p-8">
      <h1 className="text-xl font-bold text-[#F1F5F9]">Reset Password</h1>
      <p className="text-xs text-[#94A3B8]">Enter your registered email to receive a reset link.</p>
      <input required type="email" className="input-cyber" placeholder="you@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
      {err && <p className="text-xs text-rose-400">{err}</p>}
      {msg && (
        <div className="rounded-xl border border-[#CBD5E1]/40 bg-[#CBD5E1]/10 p-3 text-xs text-[#FDE68A]">
          <p>{msg}</p>
          {demoUrl && (
            <a href={demoUrl} className="mt-2 inline-flex items-center gap-1 font-semibold text-[#F5D061] underline">
              Open local demo reset link <ArrowRight className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
      <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer">
        <KeyRound className="h-4 w-4" /> Send Reset Link
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || 'Error');
      else setMsg(data.message);
    } catch {
      setErr('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass-card mx-auto max-w-md space-y-4 rounded-2xl p-6 sm:p-8">
      <h1 className="text-xl font-bold text-[#F1F5F9]">Choose a New Password</h1>
      <input required type="password" minLength={8} className="input-cyber" placeholder="New password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} />
      {err && <p className="text-xs text-rose-400">{err}</p>}
      {msg && (
        <div className="rounded-xl border border-[#F5D061]/40 bg-[#F5D061]/10 p-3 text-xs text-[#F5D061]">
          {msg} <a href="/login" className="underline font-semibold">Sign in</a>
        </div>
      )}
      <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer">
        Update Password
      </button>
    </form>
  );
}
