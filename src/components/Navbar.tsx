import React, { useState } from 'react';
import { Menu, X, LayoutDashboard, LogOut, ShieldCheck, Scale, ArrowLeft } from 'lucide-react';
import type { SessionUser } from '@/lib/types';

interface NavbarProps {
  currentPath: string;
  eventTitle: string;
  techTitansLogoUrl?: string;
  user: SessionUser | null;
}

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/problems', label: 'Problem Statements' },
  { href: '/ppt-submission', label: 'PPT Submission' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/results', label: 'Results' },
  { href: '/contact', label: 'Contact' },
];

export default function Navbar({ currentPath, eventTitle, techTitansLogoUrl, user }: NavbarProps) {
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

  const isHome = currentPath === '/';

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = '/';
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#1E3A5F]/75 bg-[#060B14]/85 backdrop-blur-xl no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          {!isHome && (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#1E3A5F] bg-[#0B1322] text-[#7DD3FC] transition hover:border-[#38BDF8] hover:text-white"
              title="Go Back"
              aria-label="Go Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          {/* Brand -> clicking GIZVERSE opens Admin Login */}
          <a href="/login" className="flex items-center gap-2.5 group" title="Admin Login">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#38BDF8] to-[#FFFFFF] p-[1.5px] shadow-[0_0_20px_-4px_rgba(56,189,248,0.65)]">
            <img
              src={techTitansLogoUrl}
              alt="Tech Titans"
              className="h-full w-full rounded-[10px] bg-black object-cover transition-transform group-hover:scale-105"
            />
          </div>
          <div className="leading-tight">
            <span className="block font-display text-base font-bold tracking-tight text-white">
              {eventTitle.split(' ')[0] || 'GIZVERSE'}
            </span>
            <span className="block font-mono text-[10px] tracking-wider text-[#7DD3FC] uppercase">
              Tech Titans
            </span>
          </div>
          </a>
        </div>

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
                    ? 'bg-[#0F1B2E] text-[#38BDF8] shadow-[inset_0_0_0_1px_rgba(56,189,248,0.45)]'
                    : 'text-[#BAE6FD] hover:bg-[#0B1322] hover:text-white'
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
                  <ShieldCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
                ) : isJudge ? (
                  <Scale className="h-3.5 w-3.5 text-white" />
                ) : (
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#7DD3FC]" />
                )}
                {dashboardLabel}
              </a>
              <button
                onClick={handleLogout}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#1E3A5F] text-[#BAE6FD] transition hover:border-rose-500/50 hover:text-rose-400"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <a href="/register" className="btn-primary !py-2 !px-4 !text-sm">
                Register Now
              </a>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1E3A5F] text-white lg:hidden"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="border-t border-[#1E3A5F] bg-[#060B14]/95 px-4 py-4 backdrop-blur-xl lg:hidden">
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
                    active ? 'bg-[#0F1B2E] text-[#38BDF8]' : 'text-[#BAE6FD] hover:bg-[#0B1322] hover:text-white'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-[#1E3A5F] pt-3">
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
