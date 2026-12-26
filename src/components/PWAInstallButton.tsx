import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={`btn-gold inline-flex items-center justify-center gap-2 rounded-xl whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-5 text-sm'
        }`}
      >
        <Download className="w-4 h-4" />
        <span>{compact ? 'Pasang' : 'Pasang Aplikasi (PWA)'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border font-medium whitespace-nowrap shrink-0 transition-colors ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
          }`}
          style={{
            borderColor: 'var(--border-accent)',
            color: 'var(--accent-gold)',
            backgroundColor: 'var(--accent-gold-soft)',
          }}
        >
          <Share className="w-4 h-4" />
          <span>{compact ? 'Pasang iOS' : 'Cara Pasang di iPhone/iPad'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="surface-elevated w-full max-w-sm rounded-2xl p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <h3
                  className="font-display text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Pasang di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol
                className="mt-4 space-y-3 text-sm leading-relaxed list-decimal list-inside"
                style={{ color: 'var(--text-secondary)' }}
              >
                <li>Ketuk ikon <strong>Bagikan (Share)</strong> pada bilah Safari.</li>
                <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
                <li>Konfirmasi dengan mengetuk <strong>Tambah</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn-gold mt-6 w-full min-h-[44px] rounded-xl text-sm"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
