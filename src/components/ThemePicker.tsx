import React from 'react';
import { Check, Palette, X } from 'lucide-react';
import type { ThemeMode } from '../lib/types';
import { THEMES } from '../lib/themes';

interface ThemePickerGridProps {
  activeTheme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  compact?: boolean;
}

export const ThemePickerGrid: React.FC<ThemePickerGridProps> = ({
  activeTheme,
  onSelectTheme,
  compact = false,
}) => {
  return (
    <div
      className={`grid gap-2.5 ${
        compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      }`}
    >
      {THEMES.map((theme) => {
        const active = activeTheme === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            onClick={() => onSelectTheme(theme.id)}
            aria-pressed={active}
            className="surface-elevated rounded-xl p-3.5 text-left transition active:scale-[0.98] flex items-center gap-3.5 border"
            style={{
              borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
              boxShadow: active ? '0 0 0 1px var(--accent-gold)' : 'none',
            }}
          >
            {/* 3-color Swatch Preview */}
            <div className="flex items-center -space-x-1.5 shrink-0" aria-hidden="true">
              {theme.swatches.map((hex, idx) => (
                <span
                  key={idx}
                  className="w-6 h-6 rounded-full border border-white/40 shadow-sm"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="min-w-0 flex-1">
              <p
                className="text-sm font-semibold truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {theme.name}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {theme.subtitle}
              </p>
            </div>

            {active && (
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--accent-on-gold)',
                }}
              >
                <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

interface ThemePickerModalProps {
  open: boolean;
  activeTheme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  open,
  activeTheme,
  onSelectTheme,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Tema Warna"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 safe-pb max-h-[88dvh] overflow-y-auto">
        <div
          className="w-10 h-1.5 rounded-full mx-auto sm:hidden"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            <div>
              <h3
                className="font-display text-2xl font-bold tracking-wide"
                style={{ color: 'var(--text-primary)' }}
              >
                Pilih Tema Warna (7 Tema)
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Pilihan tema tersimpan otomatis di perangkat Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih tema"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ThemePickerGrid
          compact
          activeTheme={activeTheme}
          onSelectTheme={(id) => {
            onSelectTheme(id);
          }}
        />
      </div>
    </div>
  );
};
