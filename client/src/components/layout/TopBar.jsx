import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search, Calendar, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useAcademic } from '@/context/AcademicContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function TopBar({ onOpenMobileNav, title, subtitle }) {
  const { user, logout } = useAuth();
  const { currentYear, currentSemester } = useAcademic();
  const [quickReg, setQuickReg] = useState('');
  const navigate = useNavigate();

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const reg = quickReg.trim().toUpperCase();
    if (!reg) return;
    navigate(`/marksheet/${encodeURIComponent(reg)}`);
    setQuickReg('');
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-lavender-200/75 no-print">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileNav}
            className="lg:hidden rounded-lg p-2 text-navy-700 hover:bg-lavender-100 transition-colors"
            aria-label="Open navigation menu"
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

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <form onSubmit={handleQuickSearch} className="hidden md:flex items-center relative">
            <Search className="h-3.5 w-3.5 text-lavender-600/70 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={quickReg}
              onChange={(e) => setQuickReg(e.target.value)}
              placeholder="Lookup Reg No (e.g. 24CS001)"
              className="h-9 w-52 lg:w-60 rounded-full border border-lavender-200 bg-lavender-50/70 pl-8 pr-3 text-xs text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-lavender-500/35 focus:border-lavender-500 focus:bg-white transition-all"
            />
          </form>

          {currentYear && currentSemester && (
            <Badge variant="lavender" className="hidden sm:inline-flex py-1 px-3">
              <Calendar className="h-3 w-3 text-lavender-700" />
              <span>
                {currentYear.name} · {currentSemester.name}
              </span>
            </Badge>
          )}

          <Badge
            variant={user?.role === 'admin' ? 'default' : 'muted'}
            className="hidden xl:inline-flex py-1 px-2.5 capitalize"
          >
            {user?.role}
          </Badge>

          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            className="sm:hidden text-navy-700"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
