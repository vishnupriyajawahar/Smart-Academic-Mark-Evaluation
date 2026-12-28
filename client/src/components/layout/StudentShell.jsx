import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  FileBadge2,
  MessageSquareWarning,
  GraduationCap,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, getInitials } from '@/lib/utils';

const STUDENT_NAV = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard },
  { label: 'My Marks', to: '/student/marks', icon: ClipboardList },
  { label: 'Marksheet & PDF', to: '/student/marksheet', icon: FileBadge2 },
  { label: 'My Correction Requests', to: '/student/requests', icon: MessageSquareWarning, showBadge: true },
];

export function StudentShell({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadUpdates, setUnreadUpdates] = useState(0);

  useEffect(() => {
    api
      .get('/correction-requests/student/mine')
      .then((res) => setUnreadUpdates(res.data?.counts?.unreadUpdatesCount || 0))
      .catch(() => {});
  }, [title]);

  const navContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-white via-white to-lavender-50/70 border-r border-lavender-200/75">
      <div className="flex items-center justify-between px-4 h-16 border-b border-lavender-200/70 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-lavender-800 via-lavender-700 to-erpblue-600 text-white shadow-button">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold tracking-tight text-navy-900 truncate leading-tight">
              CampusMarks
            </p>
            <p className="text-[10px] font-semibold tracking-wide text-lavender-700 truncate">
              Student Portal
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-navy-700 hover:bg-lavender-100"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {STUDENT_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/student'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-gradient-to-r from-lavender-800 via-lavender-700 to-lavender-600 text-white font-semibold shadow-button'
                    : 'text-navy-700 hover:bg-lavender-100/80 hover:text-lavender-800'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive
                        ? 'text-white'
                        : 'text-lavender-600/75 group-hover:text-lavender-700'
                    )}
                  />
                  <span className="truncate flex-1">{item.label}</span>
                  {item.showBadge && unreadUpdates > 0 && (
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums',
                        isActive
                          ? 'bg-white text-lavender-800'
                          : 'bg-lavender-700 text-white'
                      )}
                    >
                      {unreadUpdates}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-lavender-200/70 shrink-0">
        <div className="flex items-center gap-2.5 rounded-xl bg-lavender-50 border border-lavender-200/75 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-lavender-800 to-lavender-600 text-xs font-bold text-white shadow-sm">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-navy-900 truncate">{user?.name}</p>
            <p className="text-[11px] font-mono font-semibold text-lavender-700 truncate">
              {user?.registerNumber}
            </p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="rounded-lg p-1.5 text-navy-700/70 hover:bg-white hover:text-rose-600 transition-colors"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 no-print">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-navy-900/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-64 flex flex-col min-h-screen print-full">
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-lavender-200/75 no-print">
          <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-lg p-2 text-navy-700 hover:bg-lavender-100"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-navy-900 truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block text-xs text-muted-foreground truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {user?.registerNumber && (
                <Badge variant="lavender" className="font-mono py-1 px-3">
                  {user.registerNumber}
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                className="hidden sm:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto print-full">
          {children}
        </main>
      </div>
    </div>
  );
}

