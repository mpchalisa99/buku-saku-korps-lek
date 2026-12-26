import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from 'lucide-react';
import { resetSoldierPasswordByAdmin } from '../lib/supabase';

interface AdminResetPasswordCardProps {
  onSuccessLog?: (nrp: string) => void;
}

export const AdminResetPasswordCard: React.FC<AdminResetPasswordCardProps> = ({
  onSuccessLog,
}) => {
  const [nrpInput, setNrpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNrp = nrpInput.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanNrp)) {
      setFeedback({
        type: 'error',
        text: 'NRP prajurit harus terdiri dari 6 digit angka.',
      });
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({
        type: 'error',
        text: 'Kata sandi baru minimal 8 karakter.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await resetSoldierPasswordByAdmin(cleanNrp, newPassword);
      setFeedback({
        type: 'success',
        text: result.message,
      });
      setNrpInput('');
      setNewPassword('');
      setShowPassword(false);
      onSuccessLog?.(result.nrp);
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mereset kata sandi prajurit.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="surface-card rounded-2xl p-4 sm:p-5 space-y-3.5"
      style={{ borderColor: 'var(--border-accent)' }}
    >
      <div className="flex items-start gap-2.5">
        <KeyRound className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
        <div>
          <h3
            className="font-display text-xl sm:text-2xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            Reset Sandi Prajurit
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Khusus Admin Korps untuk membantu prajurit yang lupa kata sandi tanpa memerlukan email.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="admin-reset-nrp"
            className="block text-xs font-medium mb-1.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            NRP Prajurit (6 digit)
          </label>
          <input
            id="admin-reset-nrp"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={nrpInput}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 6);
              setNrpInput(val);
              if (feedback) setFeedback(null);
            }}
            placeholder="Masukkan 6 digit NRP"
            className="input-field w-full min-h-[46px] px-4 rounded-xl text-sm font-mono-tabular tracking-widest"
            disabled={submitting}
          />
        </div>

        <div>
          <label
            htmlFor="admin-reset-password"
            className="block text-xs font-medium mb-1.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            Kata Sandi Baru (minimal 8 karakter)
          </label>
          <div className="relative">
            <input
              id="admin-reset-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder="Minimal 8 karakter"
              className="input-field w-full min-h-[46px] pl-4 pr-11 rounded-xl text-sm"
              disabled={submitting}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
              style={{ color: 'var(--text-muted)' }}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className="p-3 rounded-xl flex items-start gap-2 text-xs font-medium border"
          style={{
            backgroundColor:
              feedback.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
            borderColor:
              feedback.type === 'success' ? 'var(--success)' : 'var(--danger)',
            color: feedback.type === 'success' ? 'var(--success)' : 'var(--danger)',
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting || nrpInput.length !== 6 || newPassword.length < 8}
          className="btn-gold w-full sm:w-auto min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memproses Reset...</span>
            </>
          ) : (
            <>
              <KeyRound className="w-4 h-4" />
              <span>Reset Kata Sandi</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
