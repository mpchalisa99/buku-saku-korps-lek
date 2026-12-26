import React from 'react';
import { CheckCircle2, AlertTriangle, Info, MessageSquareLock, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'message';

export interface ToastMessage {
  id: string;
  type: ToastType;
  text: string;
  title?: string;
  onClick?: () => void;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none safe-pt"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isClickable = Boolean(toast.onClick);
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--success)' }} />
          ) : toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--danger)' }} />
          ) : toast.type === 'message' ? (
            <MessageSquareLock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          ) : (
            <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          );

        const borderColor =
          toast.type === 'error'
            ? 'var(--danger)'
            : toast.type === 'success'
              ? 'var(--success)'
              : 'var(--border-accent)';

        return (
          <div
            key={toast.id}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onClick={
              isClickable
                ? () => {
                    toast.onClick?.();
                    onDismiss(toast.id);
                  }
                : undefined
            }
            onKeyDown={
              isClickable
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toast.onClick?.();
                      onDismiss(toast.id);
                    }
                  }
                : undefined
            }
            className={`pointer-events-auto surface-elevated rounded-xl px-4 py-3 shadow-xl flex items-start gap-3 text-sm transition ${
              isClickable ? 'cursor-pointer hover:brightness-105 active:scale-[0.99]' : ''
            }`}
            style={{ borderColor }}
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0 leading-snug">
              {toast.title && (
                <p
                  className="text-xs font-bold mb-0.5 truncate"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  {toast.title}
                </p>
              )}
              <p style={{ color: 'var(--text-primary)' }}>{toast.text}</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(toast.id);
              }}
              aria-label="Tutup notifikasi"
              className="p-0.5 rounded hover:opacity-70 transition-opacity shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
