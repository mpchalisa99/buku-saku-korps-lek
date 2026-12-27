import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Palette,
  Power,
  Shield,
  Type,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { SessionUser, TextScaleMode, ThemeMode } from '../lib/types';
import { getThemeDef } from '../lib/themes';
import {
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
} from '../lib/chatNotify';

interface AppMenuSheetProps {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
  textScale: TextScaleMode;
  onChangeTextScale: (scale: TextScaleMode) => void;
  activeTheme: ThemeMode;
  onOpenThemePicker: () => void;
  privacyBlur: boolean;
  onTogglePrivacy: () => void;
  soundMuted: boolean;
  onToggleSoundMute: () => void;
  onOpenDirectory: () => void;
  onOpenSecurity: () => void;
  onLockNow: () => void;
  onRequestLogout: () => void;
  onRequestExit: () => void;
  isNativeApp: boolean;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AppMenuSheet: React.FC<AppMenuSheetProps> = ({
  open,
  onClose,
  user,
  textScale,
  onChangeTextScale,
  activeTheme,
  onOpenThemePicker,
  privacyBlur,
  onTogglePrivacy,
  soundMuted,
  onToggleSoundMute,
  onOpenDirectory,
  onOpenSecurity,
  onLockNow,
  onRequestLogout,
  onRequestExit,
  isNativeApp,
  onToast,
}) => {
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );

  useEffect(() => {
    if (open) {
      setNotifPermission(getBrowserNotificationPermission());
    }
  }, [open]);

  if (!open) return null;

  const themeDef = getThemeDef(activeTheme);

  const handleRequestBrowserNotifications = async () => {
    if (!isBrowserNotificationSupported()) {
      onToast('info', 'Browser ini tidak mendukung notifikasi sistem.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        onToast('success', 'Notifikasi browser diaktifkan untuk pesan masuk.');
      } else if (result === 'denied') {
        onToast(
          'info',
          'Izin notifikasi ditolak di browser. Anda tetap mendapat notifikasi di dalam aplikasi.'
        );
      }
    } catch {
      onToast('error', 'Gagal meminta izin notifikasi browser.');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-start sm:justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Menu Aplikasi"
      onClick={onClose}
    >
      <div
        className="surface-elevated w-full sm:w-[420px] sm:mt-16 sm:mr-5 max-h-[90dvh] sm:max-h-[calc(100dvh-5rem)] rounded-t-3xl sm:rounded-2xl shadow-2xl border flex flex-col overflow-hidden safe-pb"
        style={{ borderColor: 'var(--border-accent)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="w-10 h-1.5 rounded-full mx-auto mt-3 sm:hidden"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        />

        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <h3
              className="font-display text-2xl font-bold tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Menu &amp; Pengaturan
            </h3>
            <p className="text-xs font-mono-tabular truncate" style={{ color: 'var(--accent-gold)' }}>
              NRP {user.nrp} · {user.nama}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 hover:opacity-80"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="w-4 h-4" />
            <span>Tutup</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 1. Mode Teks: Normal | Besar */}
          <div
            className="surface-card rounded-2xl p-4 space-y-3"
            style={{ borderColor: 'var(--border-accent)' }}
          >
            <div className="flex items-center gap-2.5">
              <Type className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
              <div>
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Mode Teks &amp; Tampilan
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Pilih ukuran huruf dan tombol yang paling nyaman dibaca.
                </p>
              </div>
            </div>

            <div
              className="grid grid-cols-2 gap-2 p-1 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => onChangeTextScale('normal')}
                className="min-h-[46px] px-3 rounded-lg text-sm font-semibold transition"
                style={{
                  backgroundColor: textScale === 'normal' ? 'var(--accent-gold)' : 'transparent',
                  color: textScale === 'normal' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                }}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => onChangeTextScale('besar')}
                className="min-h-[46px] px-3 rounded-lg text-sm font-semibold transition"
                style={{
                  backgroundColor: textScale === 'besar' ? 'var(--accent-gold)' : 'transparent',
                  color: textScale === 'besar' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                }}
              >
                Besar (Nyaman)
              </button>
            </div>
          </div>

          {/* 2. Tampilan, Tema & Direktori */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenThemePicker();
              }}
              className="surface-card w-full min-h-[52px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Palette className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Pilih Tema Warna (7 Tema)
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    Aktif: {themeDef.name}
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 shrink-0">
                {themeDef.swatches.map((hex, i) => (
                  <span
                    key={i}
                    className="w-3.5 h-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDirectory();
              }}
              className="surface-card w-full min-h-[52px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Users className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Direktori 4.200 Personel
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    Cari NRP, nama prajurit, atau mulai pesan langsung
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSecurity();
              }}
              className="surface-card w-full min-h-[52px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Shield className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Ganti PIN, Cadangan &amp; Alat Bantu
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    Ubah PIN 4–6 digit, cadangan AES-256, dan fitur lainnya
                  </p>
                </div>
              </div>
            </button>
          </div>

          {/* 3. Privasi & Notifikasi */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onTogglePrivacy();
                onClose();
              }}
              className="surface-card w-full min-h-[52px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                {privacyBlur ? (
                  <Eye className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                ) : (
                  <EyeOff className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {privacyBlur ? 'Matikan Blur Layar' : 'Blur Layar (Mode Privasi)'}
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    Kaburkan isi layar sementara di tempat umum
                  </p>
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: privacyBlur ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                  color: privacyBlur ? 'var(--accent-on-gold)' : 'var(--text-muted)',
                }}
              >
                {privacyBlur ? 'Aktif' : 'Mati'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSoundMute}
              className="surface-card w-full min-h-[52px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                {soundMuted ? (
                  <VolumeX className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                ) : (
                  <Volume2 className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Suara Notifikasi Pesan
                  </p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {soundMuted ? 'Sedang dibisukan' : 'Bunyi lembut aktif saat pesan masuk'}
                  </p>
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: !soundMuted ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                  color: !soundMuted ? 'var(--accent-on-gold)' : 'var(--text-muted)',
                }}
              >
                {soundMuted ? 'Mati' : 'Aktif'}
              </span>
            </button>

            {notifPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleRequestBrowserNotifications()}
                disabled={notifPermission === 'granted'}
                className="surface-card w-full min-h-[52px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] transition disabled:opacity-90"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {notifPermission === 'granted' ? (
                    <BellRing className="w-5 h-5 shrink-0" style={{ color: 'var(--success)' }} />
                  ) : (
                    <Bell className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {notifPermission === 'granted'
                        ? 'Notifikasi Browser Aktif'
                        : 'Aktifkan Notifikasi Browser'}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {notifPermission === 'granted'
                        ? 'Muncul saat tab sedang diminimize'
                        : 'Ketuk untuk izinkan pemberitahuan pesan'}
                    </p>
                  </div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor:
                      notifPermission === 'granted' ? 'var(--success-soft)' : 'var(--accent-gold-soft)',
                    color: notifPermission === 'granted' ? 'var(--success)' : 'var(--accent-gold)',
                  }}
                >
                  {notifPermission === 'granted' ? 'Aktif' : 'Izinkan'}
                </span>
              </button>
            )}
          </div>

          {/* 4. Kunci, Keluar & Exit */}
          <div
            className="pt-2 border-t space-y-2.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onLockNow();
              }}
              className="btn-gold w-full min-h-[50px] px-4 rounded-xl text-sm inline-flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>Kunci Layar Sekarang</span>
            </button>

            <div className={`grid gap-2.5 ${isNativeApp ? 'grid-cols-2' : 'grid-cols-2'}`}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestLogout();
                }}
                className="min-h-[48px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition hover:border-[var(--danger)] hover:bg-[var(--danger-soft)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--danger)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestExit();
                }}
                className="min-h-[48px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition hover:border-[var(--danger)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--danger)',
                  backgroundColor: 'var(--danger-soft)',
                }}
              >
                <Power className="w-4 h-4" />
                <span>Tutup (Exit)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
