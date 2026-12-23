import React, { useState } from 'react';
import { Menu, X, Cpu, LayoutDashboard, LogOut, ShieldCheck, Scale } from 'lucide-react';
import type { SessionUser } from '@/lib/types';

interface NavbarProps {
  currentPath: string;
  eventTitle: string;
  associationName: string;
  user: SessionUser | null;
}

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/problems', label: 'Problem Statements' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/results', label: 'Results' },
  { href: '/contact', label: 'Contact' },
];

export default function Navbar({ currentPath, eventTitle, associationName, user }: NavbarProps) {
  const [open, setOpen] = useState(false);

  const isAdmin = user?.roles.some((r) =>
    ['super_admin', 'admin', 'registration_manager', 'check_in_staff'].includes(r),
  );
  const isJudge = user?.roles.includes('judge');
  const dashboardHref = isAdmin ? '/admin' : isJudge ? '/judge' : '/dashboard';
  const dashboardLabel = isAdmin ? 'Admin Console' : isJudge ? 'Judge Portal' : 'Dashboard';

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#2F3545]/70 bg-[#08090E]/80 backdrop-blur-xl no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E5C158] to-[#CBD5E1] p-[1.5px] shadow-[0_0_20px_-4px_rgba(229, 193, 88,0.65)]">
            <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#08090E]">
              <Cpu className="h-4.5 w-4.5 text-[#FDE68A] transition-transform group-hover:rotate-12" />
            </div>
          </div>
          <div className="leading-tight">
            <span className="block font-display text-base font-bold tracking-tight text-[#F1F5F9]">
              {eventTitle.split(' ')[0] || 'GIZVERSE'}
            </span>
            <span className="block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
              {associationName.split(' ').slice(0, 2).join(' ')}
            </span>
          </div>
        </a>

        {/* Desktop Links */}
        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === '/' ? currentPath === '/' : currentPath.startsWith(link.href);
            return (
              <a
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#161B29] text-[#FDE68A] shadow-[inset_0_0_0_1px_rgba(203, 213, 225,0.35)]'
                    : 'text-[#94A3B8] hover:bg-[#0F131D] hover:text-[#F1F5F9]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {user ? (
            <>
              <a
                href={dashboardHref}
                className="btn-secondary !py-2 !px-3.5 !text-xs"
              >
                {isAdmin ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#F5D061]" />
                ) : isJudge ? (
                  <Scale className="h-3.5 w-3.5 text-[#CBD5E1]" />
                ) : (
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#E5C158]" />
                )}
                {dashboardLabel}
              </a>
              <button
                onClick={handleLogout}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#2F3545] text-[#94A3B8] transition hover:border-rose-500/50 hover:text-rose-400"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <a
                href="/login"
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition hover:text-[#F5D061]"
              >
                Admin Login
              </a>
              <a href="/register" className="btn-primary !py-2 !px-4 !text-sm">
                Register Now
              </a>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#2F3545] text-[#F1F5F9] lg:hidden"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="border-t border-[#2F3545] bg-[#08090E]/95 px-4 py-4 backdrop-blur-xl lg:hidden">
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((link) => {
              const active =
                link.href === '/' ? currentPath === '/' : currentPath.startsWith(link.href);
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active ? 'bg-[#161B29] text-[#FDE68A]' : 'text-[#94A3B8] hover:bg-[#0F131D]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-[#2F3545] pt-3">
              {user ? (
                <>
                  <a href={dashboardHref} className="btn-primary w-full !py-2.5">
                    {dashboardLabel}
                  </a>
                  <button onClick={handleLogout} className="btn-secondary w-full !py-2.5">
                    Logout ({user.email})
                  </button>
                </>
              ) : (
                <>
                  <a href="/login" className="btn-secondary w-full !py-2.5">
                    Admin Login
                  </a>
                  <a href="/register" className="btn-primary w-full !py-2.5">
                    Register Now
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
