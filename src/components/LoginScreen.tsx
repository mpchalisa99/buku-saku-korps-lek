import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Palette,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { ThemeMode } from '../lib/types';
import { getThemeDef } from '../lib/themes';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePickerModal } from './ThemePicker';

interface LoginScreenProps {
  theme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  onLogin: (nrp: string, password: string) => Promise<void>;
  onRegister: (nrp: string, password: string) => Promise<'signed_in' | 'registered'>;
  authChecking?: boolean;
}

type AuthMode = 'login' | 'register';

const COVER_IMAGE_URL = '/assets/aistudio/1798198774152_f8dc9fc1.jpg';
const LOGO_URL = '/logo-sbp.png';
const KORPS_EMBLEM_URL = '/assets/aistudio/1794622160588_bf320b0e-picsay__1__166e4b0f.png';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onSelectTheme,
  onLogin,
  onRegister,
  authChecking = false,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [nrpInput, setNrpInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
    setPasswordInput('');
    setConfirmPasswordInput('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNrp = nrpInput.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanNrp)) {
      setErrorMsg('NRP harus terdiri dari 6 digit angka.');
      return;
    }
    if (!passwordInput) {
      setErrorMsg('Masukkan kata sandi pribadi Anda.');
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await onLogin(cleanNrp, passwordInput);
      setPasswordInput('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal masuk. Periksa kembali NRP dan kata sandi Anda.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNrp = nrpInput.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanNrp)) {
      setErrorMsg('NRP harus terdiri dari 6 digit angka.');
      return;
    }
    if (passwordInput.length < 8) {
      setErrorMsg('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setErrorMsg('Ulangi kata sandi tidak cocok. Periksa kembali.');
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const outcome = await onRegister(cleanNrp, passwordInput);
      if (outcome === 'registered') {
        setMode('login');
        setPasswordInput('');
        setConfirmPasswordInput('');
        setShowPassword(false);
        setShowConfirmPassword(false);
        setSuccessMsg(
          `Akun untuk NRP ${cleanNrp} berhasil diaktifkan. Silakan masuk dengan kata sandi baru Anda.`
        );
      } else {
        setPasswordInput('');
        setConfirmPasswordInput('');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Pendaftaran akun gagal. Pastikan NRP terdaftar dan coba kembali.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-dvh w-full flex flex-col lg:grid lg:grid-cols-12 relative overflow-x-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Cover Visual Panel: 9:16 artwork */}
      <div className="relative lg:col-span-6 xl:col-span-7 min-h-[48dvh] lg:min-h-dvh flex items-end overflow-hidden bg-[#08152b]">
        <img
          src={COVER_IMAGE_URL}
          alt="Sampul Buku Agenda Prajurit Korps Elektronika TNI AU — Radar GM 403, Rafale, HQ-9BE, Drone CH-4"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-top"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(9,22,45,0.95) 0%, rgba(9,22,45,0.34) 44%, rgba(9,22,45,0.22) 100%)',
          }}
        />

        {/* Mobile theme button */}
        <button
          type="button"
          onClick={() => setThemeOpen(true)}
          aria-label="Pilih tema warna"
          className="lg:hidden absolute top-4 right-4 z-10 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-[#0d1f3c]/80 backdrop-blur-md border border-[#d4af37]/40 text-[#d4af37]"
          style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <Palette className="w-5 h-5" />
        </button>

        {/* Desktop overlay copy */}
        <div className="relative z-10 w-full p-6 sm:p-10 hidden lg:block">
          <div className="max-w-lg">
            <div className="flex items-center gap-2.5 text-xs font-mono-tabular tracking-widest uppercase text-[#d4af37]">
              <img
                src={KORPS_EMBLEM_URL}
                alt="Lambang Korps Elektronika"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover border border-[#d4af37]/50"
              />
              <span>Swa Bhuwana Paksa · Korps Elektronika</span>
            </div>
            <h1 className="mt-3 font-display text-4xl xl:text-5xl font-bold text-[#f4f1ea] leading-tight">
              Buku Agenda Prajurit Korps Elektronika TNI AU
            </h1>
            <p className="mt-3 text-sm text-[#c5d1e3] leading-relaxed">
              Aplikasi catatan, kalender agenda, berita resmi Korps, pesan terenkripsi, dan direktori personel yang terlindungi autentikasi NRP pribadi.
            </p>
          </div>
        </div>
      </div>

      {/* Login / Register Form Panel */}
      <div
        className="relative lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-5 sm:px-10 lg:px-12 py-6 sm:py-10 safe-pb -mt-6 lg:mt-0 rounded-t-3xl lg:rounded-none z-10"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        {/* Top bar (desktop) */}
        <div className="hidden lg:flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={LOGO_URL}
              alt="Logo Swa Bhuwana Paksa"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover"
            />
            <span
              className="font-display text-xl font-bold tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Buku Agenda Lek
            </span>
          </div>
          <button
            type="button"
            onClick={() => setThemeOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Palette className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
            <span>{getThemeDef(theme).name}</span>
          </button>
        </div>

        {/* Center form */}
        <div className="w-full max-w-md mx-auto my-auto py-4">
          <div className="flex items-center gap-3 lg:hidden mb-4">
            <img
              src={LOGO_URL}
              alt="Logo Swa Bhuwana Paksa"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h1
                className="font-display text-2xl font-bold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                Buku Agenda Lek
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Korps Elektronika TNI AU
              </p>
            </div>
            <img
              src={KORPS_EMBLEM_URL}
              alt="Lambang Korps Elektronika"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 border"
              style={{ borderColor: 'var(--border-accent)' }}
            />
          </div>

          {/* Auth Mode Tabs: Masuk / Daftar Akun */}
          <div
            role="tablist"
            aria-label="Pilihan autentikasi akun"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border mb-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              disabled={submitting}
              className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition active:scale-[0.98]"
              style={{
                backgroundColor: mode === 'login' ? 'var(--accent-gold)' : 'transparent',
                color: mode === 'login' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
              }}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Masuk</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              disabled={submitting}
              className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition active:scale-[0.98]"
              style={{
                backgroundColor: mode === 'register' ? 'var(--accent-gold)' : 'transparent',
                color: mode === 'register' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
              }}
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>Daftar Akun</span>
            </button>
          </div>

          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            {mode === 'login' ? 'Masuk Akun Prajurit' : 'Aktifkan Akun Prajurit'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {mode === 'login'
              ? 'Masukkan 6 digit NRP dan kata sandi pribadi Anda untuk membuka aplikasi.'
              : 'Aktifkan akun menggunakan 6 digit NRP terdaftar dan buat kata sandi pribadi Anda sendiri.'}
          </p>

          {authChecking ? (
            <div
              className="mt-6 surface-card rounded-2xl p-6 flex items-center justify-center gap-3 text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent-gold)' }} />
              <span>Memeriksa sesi masuk...</span>
            </div>
          ) : mode === 'login' ? (
            /* ================= TAB: MASUK ================= */
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="mt-5 space-y-4">
              {successMsg && (
                <div
                  className="p-3 rounded-xl flex items-start gap-2 text-xs font-medium border"
                  style={{
                    backgroundColor: 'var(--success-soft)',
                    borderColor: 'var(--success)',
                    color: 'var(--success)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-nrp-input"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  NRP (6 digit)
                </label>
                <input
                  id="login-nrp-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="username"
                  value={nrpInput}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setNrpInput(val);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Masukkan 6 digit NRP"
                  className="input-field w-full min-h-[50px] px-4 rounded-xl text-base font-mono-tabular tracking-widest"
                  disabled={submitting}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password-input"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Kata Sandi Pribadi
                </label>
                <div className="relative">
                  <input
                    id="login-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Masukkan kata sandi pribadi"
                    className="input-field w-full min-h-[50px] pl-4 pr-12 rounded-xl text-sm"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  className="p-3 rounded-xl flex items-start gap-2 text-xs font-medium"
                  style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || nrpInput.length !== 6 || !passwordInput}
                className="btn-gold w-full min-h-[50px] rounded-xl text-sm flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Buku Agenda</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Belum mengaktifkan akun?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold underline underline-offset-2"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  Daftar Akun
                </button>
              </p>
            </form>
          ) : (
            /* ================= TAB: DAFTAR AKUN ================= */
            <form onSubmit={(e) => void handleRegisterSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="register-nrp-input"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  NRP (6 digit)
                </label>
                <input
                  id="register-nrp-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="username"
                  value={nrpInput}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setNrpInput(val);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Masukkan 6 digit NRP"
                  className="input-field w-full min-h-[50px] px-4 rounded-xl text-base font-mono-tabular tracking-widest"
                  disabled={submitting}
                />
              </div>

              <div>
                <label
                  htmlFor="register-password-input"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Buat Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    id="register-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Minimal 8 karakter"
                    className="input-field w-full min-h-[50px] pl-4 pr-12 rounded-xl text-sm"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Minimal 8 karakter. Simpan kata sandi Anda dengan aman.
                </p>
              </div>

              <div>
                <label
                  htmlFor="register-confirm-input"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Ulangi Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="register-confirm-input"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPasswordInput}
                    onChange={(e) => {
                      setConfirmPasswordInput(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Ketik ulang kata sandi baru"
                    className="input-field w-full min-h-[50px] pl-4 pr-12 rounded-xl text-sm"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'Sembunyikan ulangan kata sandi' : 'Tampilkan ulangan kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  className="p-3 rounded-xl flex items-start gap-2 text-xs font-medium"
                  style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  nrpInput.length !== 6 ||
                  passwordInput.length < 8 ||
                  !confirmPasswordInput
                }
                className="btn-gold w-full min-h-[50px] rounded-xl text-sm flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengaktifkan Akun...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Aktifkan Akun</span>
                  </>
                )}
              </button>

              <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Sudah punya akun aktif?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold underline underline-offset-2"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  Masuk
                </button>
              </p>
            </form>
          )}

          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <PWAInstallButton />
          </div>

          <div
            className="mt-6 pt-5 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
              Autentikasi Aman &amp; Pesan Terenkripsi
            </span>
            <span aria-hidden="true">·</span>
            <span>Data personel hanya tampil setelah login</span>
          </div>
        </div>

        {/* Footer */}
        <p className="text-xs text-center lg:text-left" style={{ color: 'var(--text-muted)' }}>
          Buku Agenda Prajurit Korps Elektronika TNI AU · Swa Bhuwana Paksa
        </p>
      </div>

      <ThemePickerModal
        open={themeOpen}
        activeTheme={theme}
        onSelectTheme={onSelectTheme}
        onClose={() => setThemeOpen(false)}
      />
    </div>
  );
};
