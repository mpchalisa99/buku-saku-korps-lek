import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  text: string;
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
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--success)' }} />
          ) : toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--danger)' }} />
          ) : (
            <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto surface-elevated rounded-xl px-4 py-3 shadow-lg flex items-start gap-3 text-sm"
            style={{
              borderColor:
                toast.type === 'error'
                  ? 'var(--danger)'
                  : toast.type === 'success'
                    ? 'var(--success)'
                    : 'var(--border-accent)',
            }}
          >
            <div className="mt-0.5">{icon}</div>
            <p className="flex-1 leading-snug" style={{ color: 'var(--text-primary)' }}>
              {toast.text}
            </p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-0.5 rounded hover:opacity-70 transition-opacity"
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
