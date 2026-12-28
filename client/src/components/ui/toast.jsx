import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const ToastContext = createContext(null);

let toastCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({ title, description, variant = 'default', duration = 3800 }) => {
      toastCounter += 1;
      const id = toastCounter;
      setToasts((prev) => [...prev.slice(-4), { id, title, description, variant }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  toast.success = (title, description) =>
    toast({ title, description, variant: 'success' });
  toast.error = (title, description) =>
    toast({ title, description, variant: 'error', duration: 5000 });
  toast.info = (title, description) =>
    toast({ title, description, variant: 'info' });

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm pointer-events-none no-print px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const Icon =
            t.variant === 'success'
              ? CheckCircle2
              : t.variant === 'error'
                ? AlertCircle
                : Info;
          return (
            <div
              key={t.id}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-soft transition-all',
                t.variant === 'success' && 'border-emerald-200',
                t.variant === 'error' && 'border-rose-200',
                t.variant === 'info' && 'border-lavender-200',
                t.variant === 'default' && 'border-lavender-200'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 mt-0.5 shrink-0',
                  t.variant === 'success' && 'text-emerald-600',
                  t.variant === 'error' && 'text-rose-600',
                  (t.variant === 'info' || t.variant === 'default') && 'text-lavender-700'
                )}
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-navy-900">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="text-slate-400 hover:text-lavender-800 p-0.5 rounded"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.toast;
}
