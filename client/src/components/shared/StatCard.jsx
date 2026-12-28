import React from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  purple: {
    iconBg: 'bg-lavender-100 text-lavender-700 border-lavender-200',
    accent: 'from-lavender-700 via-lavender-500 to-lavender-300',
  },
  violet: {
    iconBg: 'bg-erpblue-50 text-erpblue-700 border-erpblue-200',
    accent: 'from-erpblue-600 via-lavender-500 to-lavender-200',
  },
  lavender: {
    iconBg: 'bg-lavender-100 text-lavender-800 border-lavender-200',
    accent: 'from-lavender-600 via-lavender-400 to-lavender-200',
  },
  blue: {
    iconBg: 'bg-erpblue-50 text-erpblue-700 border-erpblue-200',
    accent: 'from-erpblue-600 via-erpblue-400 to-lavender-200',
  },
  emerald: {
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    accent: 'from-emerald-500 via-emerald-300 to-transparent',
  },
  amber: {
    iconBg: 'bg-amber-50 text-amber-700 border-amber-200/80',
    accent: 'from-amber-500 via-amber-300 to-transparent',
  },
  rose: {
    iconBg: 'bg-rose-50 text-rose-700 border-rose-200/80',
    accent: 'from-rose-500 via-rose-300 to-transparent',
  },
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'purple', badge }) {
  const styles = TONES[tone] || TONES.purple;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-lavender-200/75 bg-white p-5 shadow-card transition-all duration-150 hover:shadow-soft hover:border-lavender-300/80">
      <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', styles.accent)} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">{title}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-muted-foreground truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
              styles.iconBg
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {badge && <div className="mt-3">{badge}</div>}
    </div>
  );
}
