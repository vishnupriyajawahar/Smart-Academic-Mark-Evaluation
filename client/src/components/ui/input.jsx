import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      'flex h-10 w-full rounded-xl border border-input bg-white px-3.5 py-2 text-sm text-navy-900 shadow-sm transition-all file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 hover:border-lavender-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender-500/35 focus-visible:border-lavender-600 disabled:cursor-not-allowed disabled:bg-lavender-50/60 disabled:opacity-60',
      className
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = 'Input';

export { Input };
