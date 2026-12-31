import React, { useState } from 'react';
import { Menu, X, ArrowLeft } from 'lucide-react';
import type { SessionUser } from '@/lib/types';

interface NavbarProps {
  currentPath: string;
  eventTitle: string;
  techTitansLogoUrl?: string;
  user?: SessionUser | null;
}

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/contact', label: 'Contact' },
];

const ADMIN_MENU_LINKS = [
  { id: 'overview', label: 'Dashboard Overview' },
  { id: 'registrations', label: 'Registration & Payment' },
  { id: 'problems', label: 'Problem Statements' },
  { id: 'checkin', label: 'Check-in' },
  { id: 'refreshments', label: 'Refreshments' },
  { id: 'rooms', label: 'Room Allocation' },
  { id: 'food', label: 'Food' },
  { id: 'feedback', label: 'Feedback' },
];

export default function Navbar({ currentPath, eventTitle, techTitansLogoUrl }: NavbarProps) {
  const [open, setOpen] = useState(false);

  const isHome = currentPath === '/';
  const isAdminPage = currentPath.startsWith('/admin');

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = '/';
    }
  };

  const handleAdminTabSelect = (tabId: string) => {
    setOpen(false);
    window.dispatchEvent(new CustomEvent('gizverse:admin-tab', { detail: tabId }));
  };

  const handleAdminLogout = async () => {
    setOpen(false);
    await fetch('/api/auth/logout', { method: 'POST' });
    (window as unknown as { __GIZVERSE_SPLASH_SHOWN__?: boolean }).__GIZVERSE_SPLASH_SHOWN__ = false;
    window.location.href = '/';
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
                alt="GIZVERSE"
                className="h-full w-full rounded-[10px] bg-black object-cover transition-transform group-hover:scale-105"
              />
            </div>
            <div className="leading-tight">
              <span className="block font-display text-base font-bold tracking-tight text-white">
                {eventTitle.split(' ')[0] || 'GIZVERSE'}{' '}
                <span className="text-[#38BDF8]">2K27</span>
              </span>
              <span className="block font-mono text-[10px] tracking-wider text-[#7DD3FC] uppercase">
                Tech Titans
              </span>
            </div>
          </a>
        </div>

        {/* Desktop Links (Hidden on Admin Page) */}
        {!isAdminPage && (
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
        )}

        {/* Actions (Hidden on Admin Page) */}
        {!isAdminPage && (
          <div className="hidden items-center gap-2.5 lg:flex">
            <a href="/register" className="btn-primary !py-2 !px-4 !text-sm">
              Register Now
            </a>
          </div>
        )}

        {/* Menu Toggle (Mobile on public pages, always available on Admin page for Admin Menu) */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#1E3A5F] text-white ${isAdminPage ? '' : 'lg:hidden'}`}
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Menu Drawer */}
      {open && (
        <div className={`border-t border-[#1E3A5F] bg-[#060B14]/95 px-4 py-4 backdrop-blur-xl ${isAdminPage ? '' : 'lg:hidden'}`}>
          {isAdminPage ? (
            <div className="mx-auto flex max-w-7xl flex-col gap-1.5">
              <p className="badge-mono px-3 pb-1 text-[#38BDF8]">Admin Menu</p>
              {ADMIN_MENU_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAdminTabSelect(item.id)}
                  className="cursor-pointer rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#BAE6FD] hover:bg-[#0B1322] hover:text-white"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleAdminLogout}
                className="mt-2 cursor-pointer rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-left text-sm font-medium text-rose-300 hover:bg-rose-500/20"
              >
                Logout
              </button>
            </div>
          ) : (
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
                <a href="/register" className="btn-primary w-full !py-2.5">
                  Register Now
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
