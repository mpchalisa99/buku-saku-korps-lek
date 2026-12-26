import React, { useEffect, useState } from 'react';
import { Delete, Lock, LogOut, ShieldAlert } from 'lucide-react';

interface PinLockScreenProps {
  open: boolean;
  userName: string;
  userNrp: string;
  pinLength: number;
  usingDefaultPin: boolean;
  failedAttempts: number;
  lockoutUntil: number;
  onSubmitPin: (pin: string) => Promise<boolean>;
  onLogout: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLEAR', '0', 'BACK'];

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  open,
  userName,
  userNrp,
  pinLength,
  usingDefaultPin,
  failedAttempts,
  lockoutUntil,
  onSubmitPin,
  onLogout,
}) => {
  const safeLen = Math.min(6, Math.max(4, pinLength || 4));
  const [pin, setPin] = useState('');
  const [errorText, setErrorText] = useState('');
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(Date.now());

  const remainingSec = Math.max(0, Math.ceil((lockoutUntil - now) / 1000));
  const isLockedOut = remainingSec > 0;

  useEffect(() => {
    if (!open || lockoutUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 250);
    return () => window.clearInterval(timer);
  }, [open, lockoutUntil]);

  useEffect(() => {
    if (!open) {
      setPin('');
      setErrorText('');
    }
  }, [open]);

  const handleDigit = async (digit: string) => {
    if (checking || isLockedOut) return;
    if (digit === 'CLEAR') {
      setPin('');
      setErrorText('');
      return;
    }
    if (digit === 'BACK') {
      setPin((prev) => prev.slice(0, -1));
      setErrorText('');
      return;
    }
    if (pin.length >= safeLen) return;
    const next = `${pin}${digit}`;
    setPin(next);
    setErrorText('');

    if (next.length === safeLen) {
      setChecking(true);
      const ok = await onSubmitPin(next);
      setChecking(false);
      if (!ok) {
        setPin('');
        setNow(Date.now());
        setErrorText(`PIN salah. Periksa kembali ${safeLen} digit PIN Anda.`);
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex flex-col items-center justify-center p-6 backdrop-blur-md safe-pt safe-pb"
      style={{ backgroundColor: 'rgba(8, 21, 43, 0.96)', color: '#f4f1ea' }}
      role="dialog"
      aria-modal="true"
      aria-label="Kunci PIN"
    >
      <div className="w-full max-w-xs text-center">
        <img
          src="/logo-sbp.png"
          alt="Logo Swa Bhuwana Paksa"
          referrerPolicy="no-referrer"
          className="w-16 h-16 rounded-full mx-auto object-cover"
        />

        <div className="mt-4 flex items-center justify-center gap-2 text-[#d4af37]">
          <Lock className="w-4 h-4" />
          <span className="font-display text-xl font-bold tracking-wider uppercase">
            Aplikasi Terkunci
          </span>
        </div>

        <p className="mt-1 text-sm font-medium text-[#f4f1ea] truncate">{userName}</p>
        <p className="text-xs font-mono-tabular text-[#8ea3c2]">NRP {userNrp}</p>

        {/* PIN dots */}
        <div
          className="mt-7 flex items-center justify-center gap-3.5"
          aria-label={`PIN ${pin.length} dari ${safeLen} digit`}
        >
          {Array.from({ length: safeLen }).map((_, i) => (
            <div
              key={i}
              className="w-4 h-4 rounded-full border-2 transition-transform duration-150"
              style={{
                borderColor: isLockedOut ? '#f97066' : '#d4af37',
                backgroundColor:
                  i < pin.length ? (isLockedOut ? '#f97066' : '#d4af37') : 'transparent',
                transform: i < pin.length ? 'scale(1.12)' : 'scale(1)',
              }}
            />
          ))}
        </div>

        {/* Status / Error / Cooldown */}
        <div className="mt-5 min-h-[44px] flex items-center justify-center">
          {isLockedOut ? (
            <div className="flex items-center gap-2 text-xs font-medium text-[#f97066] bg-[#f97066]/15 border border-[#f97066]/35 rounded-xl px-3 py-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="font-mono-tabular">
                Terlalu banyak percobaan. Tunggu {remainingSec} detik.
              </span>
            </div>
          ) : errorText ? (
            <p className="text-xs text-[#f97066]">
              {errorText} ({failedAttempts}/5)
            </p>
          ) : (
            <p className="text-xs text-[#8ea3c2] leading-relaxed">
              Masukkan {safeLen} digit PIN keamanan Anda.
              {usingDefaultPin ? ' Segera ubah PIN awal di menu Pengaturan.' : ''}
            </p>
          )}
        </div>

        {/* Keypad */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          {KEYS.map((key) => {
            if (key === 'CLEAR') {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => void handleDigit(key)}
                  disabled={isLockedOut || checking}
                  className="min-h-[60px] rounded-2xl text-xs font-semibold tracking-wider text-[#8ea3c2] hover:bg-white/10 active:scale-95 transition disabled:opacity-35"
                >
                  HAPUS
                </button>
              );
            }
            if (key === 'BACK') {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => void handleDigit(key)}
                  disabled={isLockedOut || checking}
                  aria-label="Hapus satu digit"
                  className="min-h-[60px] rounded-2xl flex items-center justify-center text-[#c5d1e3] hover:bg-white/10 active:scale-95 transition disabled:opacity-35"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => void handleDigit(key)}
                disabled={isLockedOut || checking}
                className="min-h-[60px] rounded-2xl text-2xl font-mono-tabular font-semibold bg-[#132a4f] border border-[#d4af37]/20 text-[#f4f1ea] hover:bg-[#1b3a6c] active:scale-95 transition disabled:opacity-35"
              >
                {key}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="mt-6 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 text-xs font-medium text-[#8ea3c2] hover:text-[#f4f1ea] transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Ganti NRP / Keluar</span>
        </button>
      </div>
    </div>
  );
};
