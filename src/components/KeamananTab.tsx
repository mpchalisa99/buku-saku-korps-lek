import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  ChevronDown,
  Download,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Palette,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCog,
} from 'lucide-react';
import type {
  AppDataSnapshot,
  AppSettings,
  BackupEnvelope,
  KanbanPriority,
  KanbanStatus,
  KanbanTask,
  PocketRefItem,
  SavedSketch,
  SecurityLogItem,
  SessionUser,
  TextScaleMode,
  ThemeMode,
} from '../lib/types';
import {
  createId,
  decryptTextAES,
  encryptTextAES,
  generateRandomHex,
  hashPin,
} from '../lib/crypto';
import { formatDateTimeID } from '../lib/format';
import { getThemeDef } from '../lib/themes';
import { sanitizePlainText } from '../lib/sanitize';
import { TacticalSketch } from './TacticalSketch';
import { ThemePickerGrid } from './ThemePicker';
import { AdminResetPasswordCard } from './AdminResetPasswordCard';

type SecSubTab = 'keamanan' | 'backup' | 'kanban' | 'sketsa' | 'referensi';

interface KeamananTabProps {
  user: SessionUser;
  settings: AppSettings;
  textScale: TextScaleMode;
  onChangeTextScale: (scale: TextScaleMode) => void;
  syncStatusLabel: string;
  logs: SecurityLogItem[];
  kanban: KanbanTask[];
  sketches: SavedSketch[];
  refs: PocketRefItem[];
  snapshot: AppDataSnapshot;
  privacyBlur: boolean;
  onSelectTheme: (theme: ThemeMode) => void;
  onTogglePrivacy: () => void;
  onLockNow: () => void;
  onLogout: () => void;
  onRequestExit?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>, logMsg?: string) => void;
  onRestoreSnapshot: (snap: AppDataSnapshot) => void;
  onSaveKanban: (items: KanbanTask[]) => void;
  onSaveSketch: (sketch: SavedSketch) => void;
  onDeleteSketch: (id: string) => void;
  onSaveRefs: (items: PocketRefItem[]) => void;
  onClearLogs: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
  }) => void;
}

const KANBAN_COLS: KanbanStatus[] = ['RENCANA', 'PROSES', 'SELESAI'];
const REF_GROUPS: PocketRefItem['group'][] = [
  'ALUTSISTA',
  'FREKUENSI',
  'FONETIK',
  'RUMUS',
  'KEAMANAN',
];

export const KeamananTab: React.FC<KeamananTabProps> = ({
  user,
  settings,
  textScale,
  onChangeTextScale,
  syncStatusLabel,
  logs,
  kanban,
  sketches,
  refs,
  snapshot,
  privacyBlur,
  onSelectTheme,
  onTogglePrivacy,
  onLockNow,
  onLogout,
  onRequestExit,
  onUpdateSettings,
  onRestoreSnapshot,
  onSaveKanban,
  onSaveSketch,
  onDeleteSketch,
  onSaveRefs,
  onClearLogs,
  onToast,
  onRequestConfirm,
}) => {
  const [subTab, setSubTab] = useState<SecSubTab>('keamanan');

  // PIN change form (4-6 digits)
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  // Backup/Restore
  const [backupPassword, setBackupPassword] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [busyBackup, setBusyBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Kanban
  const [kbTitle, setKbTitle] = useState('');
  const [kbNote, setKbNote] = useState('');
  const [kbPriority, setKbPriority] = useState<KanbanPriority>('SEDANG');

  // Custom Reference Cards (starts empty, zero dummy data)
  const [refQuery, setRefQuery] = useState('');
  const [refGroup, setRefGroup] = useState<string>('ALL');
  const [newRefTitle, setNewRefTitle] = useState('');
  const [newRefGroup, setNewRefGroup] = useState<PocketRefItem['group']>('ALUTSISTA');
  const [newRefSummary, setNewRefSummary] = useState('');
  const [showRefForm, setShowRefForm] = useState(false);

  const filteredRefs = useMemo(() => {
    const q = refQuery.trim().toLowerCase();
    return refs.filter((item) => {
      if (refGroup !== 'ALL' && item.group !== refGroup) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.details.some(
          (d) => d.label.toLowerCase().includes(q) || d.value.toLowerCase().includes(q)
        )
      );
    });
  }, [refs, refQuery, refGroup]);

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) {
      onToast('error', 'PIN keamanan harus terdiri dari 4 hingga 6 digit angka.');
      return;
    }
    if (newPin !== confirmPin) {
      onToast('error', 'Ulangan PIN tidak cocok.');
      return;
    }
    const salt = generateRandomHex(16);
    const pinHash = await hashPin(newPin, salt);
    onUpdateSettings(
      {
        pinSalt: salt,
        pinHash,
        pinLength: newPin.length,
        usingDefaultPin: false,
        failedPinAttempts: 0,
        lockoutUntil: 0,
      },
      `PIN keamanan diperbarui (${newPin.length} digit).`
    );
    setNewPin('');
    setConfirmPin('');
    onToast('success', 'PIN keamanan baru berhasil disimpan.');
  };

  const handleExportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (backupPassword.length < 6) {
      onToast('error', 'Kata sandi cadangan minimal 6 karakter.');
      return;
    }
    setBusyBackup(true);
    try {
      const jsonText = JSON.stringify(snapshot);
      const encrypted = await encryptTextAES(jsonText, backupPassword);
      const envelope: BackupEnvelope = {
        app: 'buku-agenda-lek',
        version: 2,
        exportedAt: new Date().toISOString(),
        exportedByNrp: user.nrp,
        encrypted,
      };
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cadangan-buku-agenda-lek-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupPassword('');
      onUpdateSettings({}, 'Cadangan data terenkripsi berhasil diunduh.');
      onToast('success', 'File cadangan berhasil diunduh.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal membuat file cadangan.');
    } finally {
      setBusyBackup(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!restorePassword) {
      onToast('error', 'Masukkan kata sandi cadangan terlebih dahulu.');
      e.target.value = '';
      return;
    }
    setBusyBackup(true);
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as BackupEnvelope;
      if (!parsed || parsed.app !== 'buku-agenda-lek' || !parsed.encrypted) {
        throw new Error('Format file cadangan tidak dikenali.');
      }
      const decrypted = await decryptTextAES(parsed.encrypted, restorePassword);
      const snap = JSON.parse(decrypted) as AppDataSnapshot;
      onRestoreSnapshot(snap);
      setRestorePassword('');
      onToast('success', 'Data berhasil dipulihkan dari file cadangan.');
    } catch {
      onToast('error', 'Gagal memulihkan: kata sandi salah atau file rusak.');
    } finally {
      setBusyBackup(false);
      e.target.value = '';
    }
  };

  const handleAddKanban = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(kbTitle);
    if (!cleanTitle) return;
    const task: KanbanTask = {
      id: createId('kb'),
      title: cleanTitle,
      note: sanitizePlainText(kbNote),
      status: 'RENCANA',
      priority: kbPriority,
      dueDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    onSaveKanban([task, ...kanban]);
    setKbTitle('');
    setKbNote('');
    onToast('success', 'Tugas ditambahkan.');
  };

  const moveKanban = (id: string, dir: -1 | 1) => {
    onSaveKanban(
      kanban.map((t) => {
        if (t.id !== id) return t;
        const idx = KANBAN_COLS.indexOf(t.status);
        const nextIdx = Math.max(0, Math.min(KANBAN_COLS.length - 1, idx + dir));
        return { ...t, status: KANBAN_COLS[nextIdx] };
      })
    );
  };

  const handleAddRef = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newRefTitle);
    const cleanSummary = sanitizePlainText(newRefSummary);
    if (!cleanTitle) {
      onToast('error', 'Judul referensi wajib diisi.');
      return;
    }
    const item: PocketRefItem = {
      id: createId('ref'),
      group: newRefGroup,
      title: cleanTitle,
      summary: cleanSummary,
      details: [],
    };
    onSaveRefs([item, ...refs]);
    setNewRefTitle('');
    setNewRefSummary('');
    setShowRefForm(false);
    onToast('success', 'Kartu referensi disimpan.');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2
          className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
          style={{ color: 'var(--text-primary)' }}
        >
          Pengaturan &amp; Keamanan
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Status data: <strong>{syncStatusLabel}</strong> · Atur ukuran teks, tema, PIN, cadangan data, dan alat bantu.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['keamanan', 'Keamanan & Tema'],
            ['backup', 'Cadangan & Riwayat'],
            ['kanban', 'Tugas'],
            ['sketsa', 'Sketsa'],
            ['referensi', 'Referensi'],
          ] as Array<[SecSubTab, string]>
        ).map(([key, label]) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className="min-h-[42px] px-4 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-surface)',
                color: active ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: KEAMANAN & TEMA */}
      {subTab === 'keamanan' && (
        <div className="space-y-5">
          {/* Mode Teks: Normal | Besar */}
          <section className="surface-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3
                className="font-display text-2xl font-bold tracking-wide"
                style={{ color: 'var(--text-primary)' }}
              >
                Mode Teks &amp; Kenyamanan Baca
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Mode Besar memperbesar huruf (17–18px) dan tinggi tombol (48–52px) agar nyaman disentuh satu jempol.
              </p>
            </div>
            <div
              className="grid grid-cols-2 gap-2 p-1 rounded-xl border shrink-0 sm:w-64"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => onChangeTextScale('normal')}
                className="min-h-[42px] px-3 rounded-lg text-xs font-semibold transition"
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
                className="min-h-[42px] px-3 rounded-lg text-xs font-semibold transition"
                style={{
                  backgroundColor: textScale === 'besar' ? 'var(--accent-gold)' : 'transparent',
                  color: textScale === 'besar' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                }}
              >
                Besar
              </button>
            </div>
          </section>

          {/* 7 Color Themes Visual Grid */}
          <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Palette className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              <div>
                <h3
                  className="font-display text-2xl font-bold tracking-wide"
                  style={{ color: 'var(--text-primary)' }}
                >
                  7 Pilihan Tema Warna
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Aktif: {getThemeDef(settings.theme).name}
                </p>
              </div>
            </div>
            <ThemePickerGrid activeTheme={settings.theme} onSelectTheme={onSelectTheme} />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Session & Privacy */}
            <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                <h3
                  className="font-display text-2xl font-bold tracking-wide"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Privasi &amp; Kunci Layar
                </h3>
              </div>

              <div className="space-y-3">
                <div
                  className="flex items-center justify-between gap-3 py-2 border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      Blur Layar (Privasi)
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Kaburkan isi layar saat di tempat umum.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onTogglePrivacy}
                    className="min-h-[40px] px-4 rounded-xl border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap"
                    style={{
                      borderColor: privacyBlur ? 'var(--accent-gold)' : 'var(--border-subtle)',
                      color: privacyBlur ? 'var(--accent-on-gold)' : 'var(--text-primary)',
                      backgroundColor: privacyBlur ? 'var(--accent-gold)' : 'transparent',
                    }}
                  >
                    <EyeOff className="w-4 h-4" />
                    <span>{privacyBlur ? 'Aktif' : 'Aktifkan'}</span>
                  </button>
                </div>

                <div
                  className="flex items-center justify-between gap-3 py-2 border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      Kunci Otomatis
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Kunci layar dengan PIN bila tidak digunakan.
                    </p>
                  </div>
                  <select
                    value={settings.autoLockMinutes}
                    onChange={(e) =>
                      onUpdateSettings(
                        { autoLockMinutes: Number(e.target.value) },
                        `Kunci otomatis diatur ke ${e.target.value === '0' ? 'Mati' : `${e.target.value} menit`}.`
                      )
                    }
                    className="input-field min-h-[40px] px-3 rounded-xl text-xs font-medium"
                  >
                    <option value={0}>Mati</option>
                    <option value={1}>1 Menit</option>
                    <option value={5}>5 Menit</option>
                    <option value={15}>15 Menit</option>
                    <option value={30}>30 Menit</option>
                  </select>
                </div>

                <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      Blur Saat Pindah Aplikasi
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Sembunyikan layar otomatis saat diminimize.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blurOnHide}
                    onChange={(e) => onUpdateSettings({ blurOnHide: e.target.checked })}
                    className="w-4 h-4"
                    style={{ accentColor: 'var(--accent-gold)' }}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onLockNow}
                  className="btn-gold min-h-[44px] px-5 rounded-xl text-xs inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Lock className="w-4 h-4" />
                  <span>Kunci Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRequestConfirm({
                      title: 'Keluar dari Akun?',
                      message: 'Keluar dari akun NRP saat ini?',
                      cancelLabel: 'Batal',
                      confirmLabel: 'Ya, Keluar',
                      destructive: true,
                      onConfirm: onLogout,
                    })
                  }
                  className="min-h-[44px] px-4 rounded-xl border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition hover:border-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
                {onRequestExit && (
                  <button
                    type="button"
                    onClick={onRequestExit}
                    className="min-h-[44px] px-4 rounded-xl border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition hover:border-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    <Power className="w-4 h-4" style={{ color: 'var(--danger)' }} />
                    <span>Exit</span>
                  </button>
                )}
              </div>
            </section>

            {/* PIN & Admin NRP */}
            <div className="space-y-5">
              <form
                onSubmit={handleChangePin}
                className="surface-card rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                  <h3
                    className="font-display text-2xl font-bold tracking-wide"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Ganti PIN Keamanan (4–6 Digit)
                  </h3>
                </div>

                {settings.usingDefaultPin && (
                  <div
                    className="rounded-xl p-3 flex items-start gap-2.5 text-xs border"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor: 'var(--border-accent)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <AlertTriangle
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--accent-gold)' }}
                    />
                    <span>
                      Anda masih menggunakan PIN awal. Demi keamanan, segera buat PIN baru 4–6 digit angka yang hanya Anda ketahui.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="PIN Baru (4–6 digit)"
                    className="input-field min-h-[46px] px-4 rounded-xl text-sm font-mono-tabular tracking-widest"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Ulangi PIN"
                    className="input-field min-h-[46px] px-4 rounded-xl text-sm font-mono-tabular tracking-widest"
                  />
                </div>
                <button type="submit" className="btn-gold min-h-[42px] px-5 rounded-xl text-xs">
                  Simpan PIN Baru
                </button>
              </form>

              <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2.5">
                  <UserCog className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                  <h3
                    className="font-display text-2xl font-bold tracking-wide"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Profil &amp; Hak Akses Akun
                  </h3>
                </div>
                <div className="surface-elevated rounded-xl p-3.5 text-xs space-y-1.5">
                  <p style={{ color: 'var(--text-primary)' }}>
                    <strong>{user.nama}</strong> · NRP <span className="font-mono-tabular">{user.nrp}</span>
                  </p>
                  {user.unit && (
                    <p style={{ color: 'var(--text-secondary)' }}>Satuan: {user.unit}</p>
                  )}
                  <p style={{ color: user.role === 'admin' ? 'var(--success)' : 'var(--accent-gold)' }}>
                    Peran akun: <strong>{user.role === 'admin' ? 'Admin Korps (Dapat mengelola Berita Korps)' : 'Prajurit / Pengguna'}</strong>
                  </p>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Demi keamanan, perubahan peran Admin hanya dikelola langsung di server database (bukan dari layar aplikasi).
                </p>
              </div>

              {user.role === 'admin' && (
                <AdminResetPasswordCard
                  onSuccessLog={(nrp) =>
                    onUpdateSettings({}, `Mereset kata sandi akun NRP ${nrp}.`)
                  }
                />
              )}
            </div>
          </div>

          {/* Collapsible Technical & Sync Info Panel */}
          <details className="surface-card rounded-2xl p-5 sm:p-6 group">
            <summary className="list-none cursor-pointer flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Info className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                <div>
                  <h3
                    className="font-display text-xl font-bold tracking-wide"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Info Teknis &amp; Keamanan
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Rincian enkripsi, sinkronisasi cloud opsional, dan penyimpanan lokal.
                  </p>
                </div>
              </div>
              <ChevronDown
                className="w-5 h-5 transition-transform group-open:rotate-180 shrink-0"
                style={{ color: 'var(--text-muted)' }}
              />
            </summary>

            <div
              className="mt-4 pt-4 border-t space-y-4 text-xs"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="surface-elevated rounded-xl p-3.5 space-y-1">
                  <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Enkripsi Pesan &amp; Cadangan
                  </p>
                  <p className="font-mono-tabular">
                    AES-256-GCM · PBKDF2 SHA-256 (100.000 iterasi) · Random Salt (16 byte) &amp; IV (12 byte)
                  </p>
                </div>
                <div className="surface-elevated rounded-xl p-3.5 space-y-1">
                  <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Status Sinkronisasi
                  </p>
                  <p>
                    {syncStatusLabel} — terhubung langsung ke server Supabase Auth, PostgreSQL RLS, dan Realtime untuk Berita Korps serta Pesan terenkripsi.
                  </p>
                </div>
              </div>
              <p style={{ color: 'var(--text-muted)' }}>
                Catatan, agenda, tugas, sketsa, dan referensi pribadi disimpan lokal di perangkat Anda dan dapat dicadangkan kapan saja dalam bentuk file terenkripsi AES-256-GCM.
              </p>
            </div>
          </details>
        </div>
      )}

      {/* SUBTAB: CADANGAN & RIWAYAT */}
      {subTab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleExportBackup}
              className="surface-card rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <Download className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                <h3
                  className="font-display text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Simpan Cadangan Data
                </h3>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Unduh seluruh catatan, berita, pesan, tugas, sketsa, dan referensi dalam satu file terkunci kata sandi.
              </p>
              <input
                type="password"
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder="Buat kata sandi cadangan (min. 6 karakter)"
                className="input-field w-full min-h-[44px] px-4 rounded-xl text-sm"
              />
              <button
                type="submit"
                disabled={busyBackup}
                className="btn-gold w-full min-h-[44px] rounded-xl text-xs inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>{busyBackup ? 'Memproses...' : 'Unduh File Cadangan'}</span>
              </button>
            </form>

            <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Upload className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                <h3
                  className="font-display text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Pulihkan dari Cadangan
                </h3>
              </div>
              <input
                type="password"
                value={restorePassword}
                onChange={(e) => setRestorePassword(e.target.value)}
                placeholder="Kata sandi file cadangan"
                className="input-field w-full min-h-[44px] px-4 rounded-xl text-sm"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleRestoreFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={busyBackup}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[44px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                style={{
                  borderColor: 'var(--border-accent)',
                  color: 'var(--accent-gold)',
                  backgroundColor: 'var(--accent-gold-soft)',
                }}
              >
                <Upload className="w-4 h-4" />
                <span>Pilih File Cadangan</span>
              </button>
            </div>
          </div>

          <section className="lg:col-span-7 surface-card rounded-2xl p-5 sm:p-6 flex flex-col max-h-[560px]">
            <div
              className="flex items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <h3
                  className="font-display text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Riwayat Aktivitas
                </h3>
                <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {logs.length} catatan aktivitas lokal
                </p>
              </div>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestConfirm({
                      title: 'Hapus Riwayat Aktivitas?',
                      message: 'Seluruh riwayat aktivitas pada perangkat ini akan dikosongkan.',
                      confirmLabel: 'Kosongkan',
                      destructive: true,
                      onConfirm: onClearLogs,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-lg border text-xs font-medium"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
                >
                  Bersihkan
                </button>
              )}
            </div>

            <div
              className="overflow-y-auto divide-y mt-2 flex-1"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {logs.length === 0 ? (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  Belum ada aktivitas tercatat.
                </p>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="py-3 text-xs space-y-1">
                    <div
                      className="flex flex-wrap items-center gap-2 font-mono-tabular"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span
                        className="font-semibold"
                        style={{
                          color:
                            log.severity === 'danger'
                              ? 'var(--danger)'
                              : log.severity === 'warning'
                                ? 'var(--accent-gold)'
                                : 'var(--success)',
                        }}
                      >
                        {log.type}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>NRP {log.actorNrp}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTimeID(log.timestamp)}</span>
                    </div>
                    <p style={{ color: 'var(--text-primary)' }}>{log.message}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB: TUGAS (KANBAN) */}
      {subTab === 'kanban' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddKanban}
            className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row gap-3"
          >
            <input
              type="text"
              value={kbTitle}
              onChange={(e) => setKbTitle(e.target.value)}
              placeholder="Tulis judul tugas baru..."
              className="input-field flex-1 min-h-[44px] px-4 rounded-xl text-sm"
            />
            <input
              type="text"
              value={kbNote}
              onChange={(e) => setKbNote(e.target.value)}
              placeholder="Keterangan singkat (opsional)"
              className="input-field md:w-56 min-h-[44px] px-4 rounded-xl text-sm"
            />
            <select
              value={kbPriority}
              onChange={(e) => setKbPriority(e.target.value as KanbanPriority)}
              className="input-field md:w-32 min-h-[44px] px-3 rounded-xl text-xs font-medium"
            >
              <option value="TINGGI">Tinggi</option>
              <option value="SEDANG">Sedang</option>
              <option value="RENDAH">Rendah</option>
            </select>
            <button
              type="submit"
              className="btn-gold min-h-[44px] px-5 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {KANBAN_COLS.map((col, colIdx) => {
              const items = kanban.filter((k) => k.status === col);
              return (
                <section
                  key={col}
                  className="surface-card rounded-2xl p-4 space-y-3 min-h-[220px]"
                >
                  <div
                    className="flex items-center justify-between border-b pb-2.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <h4
                      className="font-display text-xl font-bold tracking-wider"
                      style={{ color: col === 'SELESAI' ? 'var(--success)' : 'var(--accent-gold)' }}
                    >
                      {col}
                    </h4>
                    <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {items.length === 0 ? (
                      <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                        Belum ada tugas
                      </p>
                    ) : (
                      items.map((task) => (
                        <div key={task.id} className="surface-elevated rounded-xl p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                            <span
                              style={{
                                color:
                                  task.priority === 'TINGGI'
                                    ? 'var(--danger)'
                                    : task.priority === 'SEDANG'
                                      ? 'var(--accent-gold)'
                                      : 'var(--text-muted)',
                              }}
                            >
                              Prioritas {task.priority}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSaveKanban(kanban.filter((k) => k.id !== task.id))}
                              aria-label="Hapus tugas"
                              className="hover:opacity-70"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p
                            className="text-sm font-semibold leading-snug"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {task.title}
                          </p>
                          {task.note && (
                            <p
                              className="text-xs leading-relaxed"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {task.note}
                            </p>
                          )}
                          <div className="flex items-center gap-2 pt-1">
                            {colIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => moveKanban(task.id, -1)}
                                className="min-h-[32px] px-2.5 rounded-lg border text-[11px] inline-flex items-center gap-1"
                                style={{
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <ArrowLeft className="w-3 h-3" />
                                <span>Mundur</span>
                              </button>
                            )}
                            {colIdx < KANBAN_COLS.length - 1 && (
                              <button
                                type="button"
                                onClick={() => moveKanban(task.id, 1)}
                                className="min-h-[32px] px-2.5 rounded-lg border text-[11px] inline-flex items-center gap-1 ml-auto"
                                style={{
                                  borderColor: 'var(--border-accent)',
                                  color: 'var(--accent-gold)',
                                }}
                              >
                                <span>Lanjut</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB: SKETSA */}
      {subTab === 'sketsa' && (
        <TacticalSketch
          sketches={sketches}
          onSaveSketch={onSaveSketch}
          onDeleteSketch={onDeleteSketch}
          onToast={onToast}
        />
      )}

      {/* SUBTAB: REFERENSI PRIBADI (MULAI KOSONG) */}
      {subTab === 'referensi' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={refQuery}
                onChange={(e) => setRefQuery(e.target.value)}
                placeholder="Cari referensi tersimpan..."
                className="input-field w-full min-h-[44px] pl-10 pr-4 rounded-xl text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowRefForm((v) => !v)}
              className="btn-gold min-h-[44px] px-4 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{showRefForm ? 'Tutup Form' : 'Tambah Referensi'}</span>
            </button>
          </div>

          {showRefForm && (
            <form onSubmit={handleAddRef} className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newRefTitle}
                  onChange={(e) => setNewRefTitle(e.target.value)}
                  placeholder="Judul kartu referensi..."
                  className="input-field sm:col-span-2 min-h-[44px] px-4 rounded-xl text-sm"
                />
                <select
                  value={newRefGroup}
                  onChange={(e) => setNewRefGroup(e.target.value as PocketRefItem['group'])}
                  className="input-field min-h-[44px] px-3 rounded-xl text-xs font-medium"
                >
                  {REF_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={3}
                value={newRefSummary}
                onChange={(e) => setNewRefSummary(e.target.value)}
                placeholder="Tulis isi referensi, rumus, frekuensi, atau prosedur singkat..."
                className="input-field w-full p-3.5 rounded-xl text-sm"
              />
              <button type="submit" className="btn-gold min-h-[42px] px-5 rounded-xl text-xs">
                Simpan Referensi
              </button>
            </form>
          )}

          {refs.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['ALL', ...REF_GROUPS].map((g) => {
                const active = refGroup === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setRefGroup(g)}
                    className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-surface)',
                      color: active ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    }}
                  >
                    {g === 'ALL' ? 'Semua' : g}
                  </button>
                );
              })}
            </div>
          )}

          {filteredRefs.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center space-y-2">
              <BookMarked
                className="w-9 h-9 mx-auto opacity-75"
                style={{ color: 'var(--accent-gold)' }}
              />
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Belum ada kartu referensi tersimpan.
              </p>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--text-muted)' }}>
                Ketuk &ldquo;Tambah Referensi&rdquo; untuk menyimpan catatan saku pribadi Anda secara offline.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRefs.map((item) => (
                <article key={item.id} className="surface-card rounded-2xl p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-mono-tabular font-semibold"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      {item.group}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSaveRefs(refs.filter((r) => r.id !== item.id))}
                      aria-label="Hapus referensi"
                      className="hover:opacity-75"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3
                    className="font-display text-2xl font-bold leading-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.title}
                  </h3>
                  {item.summary && (
                    <p
                      className="text-xs leading-relaxed whitespace-pre-line break-words"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.summary}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
