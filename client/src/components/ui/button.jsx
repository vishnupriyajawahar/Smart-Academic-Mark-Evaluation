import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender-500/60 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-r from-lavender-800 via-lavender-700 to-lavender-600 text-white shadow-button hover:from-lavender-900 hover:via-lavender-800 hover:to-lavender-700 active:scale-[0.99]',
        solid:
          'bg-lavender-700 text-white shadow-sm hover:bg-lavender-800',
        destructive:
          'bg-rose-600 text-white shadow-sm hover:bg-rose-700',
        outline:
          'border border-lavender-200 bg-white text-navy-800 shadow-sm hover:bg-lavender-50 hover:border-lavender-300 hover:text-lavender-800',
        secondary:
          'bg-lavender-100 text-lavender-800 border border-lavender-200/70 hover:bg-lavender-200/75',
        ghost:
          'text-navy-700 hover:bg-lavender-100/70 hover:text-lavender-800',
        link: 'text-lavender-700 underline-offset-4 hover:underline hover:text-lavender-900',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 px-3 py-1.5 text-xs rounded-lg',
        lg: 'h-11 px-6 text-base',
        icon: 'h-9 w-9 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
