/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { SPRING_POPOVER } from '@/lib/motionConfig';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

type ShowToastInput = Omit<ToastItem, 'id'> & { durationMs?: number };

type ToastContextValue = {
  showToast: (input: ShowToastInput) => string;
  dismissToast: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ durationMs = 4000, ...input }: ShowToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-2), { ...input, id }]);

      if (durationMs > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }

      return id;
    },
    [dismissToast],
  );

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-20 left-4 z-50 flex flex-col items-end gap-2 lg:bottom-6 lg:left-auto"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={SPRING_POPOVER}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              style={{ boxShadow: 'var(--shadow-elevated)' }}
              className={cn(
                'pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border bg-surface px-4 py-3 text-sm text-text-primary',
                toast.tone === 'error' ? 'border-danger/40' : 'border-border-subtle',
              )}
            >
              {toast.tone === 'success' && (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              {toast.tone === 'error' && (
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-danger"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              {toast.tone === 'info' && (
                <Info
                  className="h-4 w-4 shrink-0 text-text-secondary"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}

              <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>

              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                  className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-accent hover:bg-accent-soft"
                >
                  {toast.actionLabel}
                </button>
              )}

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Đóng thông báo"
                className="shrink-0 cursor-pointer rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text-primary"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast phải được dùng bên trong ToastProvider');
  }
  return ctx;
}
