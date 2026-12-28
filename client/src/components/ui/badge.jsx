import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-erpblue-50 text-erpblue-700 border border-erpblue-200/80',
        lavender: 'bg-lavender-100 text-lavender-800 border border-lavender-200/80',
        solid: 'bg-lavender-700 text-white border border-lavender-700',
        success: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
        warning: 'bg-amber-50 text-amber-700 border border-amber-200/80',
        danger: 'bg-rose-50 text-rose-700 border border-rose-200/80',
        muted: 'bg-lavender-50 text-muted-foreground border border-lavender-200/60',
        outline: 'border border-lavender-200 text-navy-700 bg-white',
      },
    },
    defaultVariants: {
      variant: 'lavender',
    },
  }
);

function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
