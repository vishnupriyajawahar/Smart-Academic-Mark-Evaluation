import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardEdit,
  Users,
  BookOpen,
  CalendarRange,
  UserCog,
  FileSpreadsheet,
  FileBadge2,
  MessageSquareWarning,
  History,
  Settings,
  GraduationCap,
  X,
  LogOut,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, roles: ['admin', 'staff'] },
  { label: 'Marks Entry', to: '/marks-entry', icon: ClipboardEdit, roles: ['admin', 'staff'] },
  { label: 'Correction Requests', to: '/correction-requests', icon: MessageSquareWarning, roles: ['admin', 'staff'], showPendingBadge: true },
  { label: 'Student Marksheet', to: '/marksheet', icon: FileBadge2, roles: ['admin', 'staff'] },
  { label: 'Reports & Export', to: '/reports', icon: FileSpreadsheet, roles: ['admin', 'staff'] },
  { divider: true, label: 'Academic Setup', roles: ['admin', 'staff'] },
  { label: 'Students', to: '/students', icon: Users, roles: ['admin', 'staff'] },
  { label: 'Subjects', to: '/subjects', icon: BookOpen, roles: ['admin', 'staff'] },
  { label: 'Years & Semesters', to: '/academic', icon: CalendarRange, roles: ['admin'] },
  { label: 'Staff Management', to: '/staff', icon: UserCog, roles: ['admin'] },
  { divider: true, label: 'Governance', roles: ['admin', 'staff'] },
  { label: 'Audit History', to: '/audit-logs', icon: History, roles: ['admin', 'staff'] },
  { label: 'Settings & Backup', to: '/settings', icon: Settings, roles: ['admin'] },
];

export function Sidebar({ mobileOpen, onClose }) {
  const { user, logout } = useAuth();
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    if (!user || !['admin', 'staff'].includes(user.role)) return;
    api
      .get('/correction-requests?status=pending')
      .then((res) => setPendingRequests(res.data?.counts?.pending || 0))
      .catch(() => {});
  }, [user]);

  const items = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user?.role || 'staff')
  );

  const navContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-white via-white to-lavender-50/60 border-r border-lavender-200/75">
      {/* Brand Header */}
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
              Internal Assessment Portal
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden rounded-lg p-1.5 text-navy-700 hover:bg-lavender-100 transition-colors"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {items.map((item, idx) => {
          if (item.divider) {
            return (
              <div key={`div-${idx}`} className="pt-4 pb-1.5 px-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-lavender-700/60">
                  {item.label}
                </p>
              </div>
            );
          }
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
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
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive
                        ? 'text-white'
                        : 'text-lavender-600/75 group-hover:text-lavender-700'
                    )}
                  />
                  <span className="truncate flex-1">{item.label}</span>
                  {item.showPendingBadge && pendingRequests > 0 && (
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums',
                        isActive ? 'bg-white text-lavender-800' : 'bg-amber-500 text-white'
                      )}
                    >
                      {pendingRequests}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Signed-in User Card */}
      <div className="p-3 border-t border-lavender-200/70 shrink-0">
        <div className="flex items-center gap-2.5 rounded-xl bg-lavender-50 border border-lavender-200/75 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-lavender-800 to-lavender-600 text-xs font-bold text-white shadow-sm">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-navy-900 truncate">{user?.name}</p>
            <p className="text-[11px] font-semibold text-lavender-700 capitalize truncate">
              {user?.role === 'admin' ? 'Administrator' : 'Faculty Staff'}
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
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 no-print">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-navy-900/45 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
