import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export function LoadingState({ rows = 5, showCards = false }) {
  return (
    <div className="space-y-4">
      {showCards && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      )}
      <div className="rounded-xl border border-border/70 bg-white p-5 space-y-3">
        <Skeleton className="h-6 w-48" />
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

