import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogIn, LogOut, KeyRound, Loader2, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';

export default function ScheduleTeamLoginButton({
  initialTeam = null,
}: {
  initialTeam?: ScheduleTeamInfo | null;
}) {
  const [team, setTeam] = useState<ScheduleTeamInfo | null>(initialTeam);
  const [open, setOpen] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onAuth = (ev: Event) => {
      const custom = ev as CustomEvent<ScheduleTeamInfo | null>;
      setTeam(custom.detail ?? null);
    };
    window.addEventListener(TEAM_AUTH_EVENT, onAuth);
    return () => window.removeEventListener(TEAM_AUTH_EVENT, onAuth);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/event-pass/team-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginId.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Invalid Team Login ID.');
        return;
      }
      const nextTeam = json.team as ScheduleTeamInfo;
      setTeam(nextTeam);
      setOpen(false);
      setLoginId('');
      window.dispatchEvent(new CustomEvent<ScheduleTeamInfo | null>(TEAM_AUTH_EVENT, { detail: nextTeam }));
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/event-pass/team-logout', { method: 'POST' }).catch(() => {});
    setTeam(null);
    window.dispatchEvent(new CustomEvent<ScheduleTeamInfo | null>(TEAM_AUTH_EVENT, { detail: null }));
  };

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E3A5F]/70 pt-3.5">
        {!team ? (
          <>
            <span className="text-[11px] text-[#BAE6FD]/80">
              Log in with your Team ID to unlock PPT upload &amp; QR scan
            </span>
            <button
              type="button"
              onClick={() => {
                setError('');
                setOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#0EA5E9]/15 px-3.5 py-2 text-xs font-semibold text-[#7DD3FC] shadow-[0_0_20px_-8px_rgba(56,189,248,0.65)] transition hover:bg-[#0EA5E9]/25 hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              Login
            </button>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-1 font-medium text-[#7DD3FC]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                {team.teamName}
              </span>
              {team.isTestAccount && (
                <span className="badge-mono rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[10px] text-amber-200">
                  Unlimited QR · Anytime PPT
                </span>
              )}
              <span className="font-mono text-[11px] text-[#BAE6FD]/85">{team.loginId}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1E3A5F] bg-[#0B1322] px-3 py-1.5 text-xs font-medium text-[#BAE6FD] transition hover:border-rose-400/50 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </>
        )}
      </div>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Team Login"
        >
          <div className="glass-card relative w-full max-w-md space-y-4 rounded-2xl border border-[#38BDF8]/40 p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#0EA5E9]/15 text-[#38BDF8]">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">Team Login</h3>
                  <p className="text-[11px] text-[#BAE6FD]">
                    Unlocks PPT Upload &amp; one-time QR scanners
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close login modal"
                className="cursor-pointer rounded-xl border border-[#1E3A5F] bg-[#0B1322] p-2 text-[#BAE6FD] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">
                  Team Login ID
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  className="input-cyber font-mono text-sm tracking-wide uppercase"
                  placeholder="Enter your Team Login ID"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full cursor-pointer"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                {loading ? 'Verifying...' : 'Login to Unlock'}
              </button>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
