import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Clock,
  Copy,
  FileText,
  Link2,
  ListChecks,
  Plus,
  Printer,
  Search,
  Send,
  Square,
  Trash2,
  Users,
  ClipboardList,
  X,
} from 'lucide-react';
import type { AgendaCategory, AgendaEntry, ChecklistItem, SessionUser } from '../lib/types';
import { createId } from '../lib/crypto';
import {
  CATEGORY_COLORS,
  copyToClipboard,
  extractWikiLinks,
  formatDateID,
  formatWhatsAppAgenda,
  toLocalDateString,
} from '../lib/format';

interface BukuDinasTabProps {
  user: SessionUser;
  agenda: AgendaEntry[];
  initialSelectedId: string | null;
  openEditorSignal: number;
  onClearInitialSelection: () => void;
  onSaveEntry: (entry: AgendaEntry) => void;
  onDeleteEntry: (id: string) => void;
  onSendToChat: (text: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  }) => void;
}

const DIVIDERS: AgendaCategory[] = ['LOG', 'RAPAT', 'OPS', 'CATATAN'];

interface NoteTemplate {
  id: string;
  label: string;
  category: AgendaCategory;
  title: string;
  content: string;
  tags: string[];
  checklist: string[];
  icon: typeof FileText;
}

const TEMPLATES: NoteTemplate[] = [
  {
    id: 'tpl-bebas',
    label: 'Catatan Bebas',
    category: 'CATATAN',
    title: 'Catatan Baru',
    content: '',
    tags: [],
    checklist: [],
    icon: FileText,
  },
  {
    id: 'tpl-rapat',
    label: 'Notulen Rapat',
    category: 'RAPAT',
    title: 'Notulen Rapat Koordinasi',
    content:
      'Pimpinan Rapat:\nPeserta:\nLokasi/Kanal:\n\nPokok Bahasan:\n1. \n2. \n\nKeputusan & Tindak Lanjut:\n- ',
    tags: ['rapat', 'notulen'],
    checklist: ['Susun daftar hadir & bahan paparan', 'Kirim ringkasan notulen ke tim'],
    icon: Users,
  },
  {
    id: 'tpl-log',
    label: 'Log Apel/Tugas',
    category: 'LOG',
    title: 'Log Apel & Pelaksanaan Tugas',
    content:
      'Status Kesiapan Personel:\nKondisi Peralatan Utama:\n\nUraian Kegiatan:\n- \n\nKendala / Catatan Khusus:\n- ',
    tags: ['log', 'apel', 'tugas'],
    checklist: ['Verifikasi kesiapan catu daya', 'Cek komunikasi & datalink', 'Laporan akhir shift'],
    icon: ClipboardList,
  },
  {
    id: 'tpl-ops',
    label: 'Checklist Ops',
    category: 'OPS',
    title: 'Checklist Kesiapan Operasi',
    content:
      'Sektor / Satuan:\nTujuan Kegiatan:\nRujukan Terkait: [[Prosedur Kalibrasi Antena]]',
    tags: ['ops', 'checklist'],
    checklist: [
      'Cek kesiapan alat utama & cadangan',
      'Konfirmasi kunci enkripsi ruang Chat AES',
      'Uji komunikasi radio / datalink',
      'Backup catatan harian',
    ],
    icon: ListChecks,
  },
];

export const BukuDinasTab: React.FC<BukuDinasTabProps> = ({
  user,
  agenda,
  initialSelectedId,
  openEditorSignal,
  onClearInitialSelection,
  onSaveEntry,
  onDeleteEntry,
  onSendToChat,
  onToast,
  onRequestConfirm,
}) => {
  const [activeDivider, setActiveDivider] = useState<'ALL' | AgendaCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? agenda[0]?.id ?? null
  );
  const [mobileShowEditor, setMobileShowEditor] = useState(Boolean(initialSelectedId));
  const [showTemplates, setShowTemplates] = useState(false);

  const [newChecklistText, setNewChecklistText] = useState('');
  const [newTagText, setNewTagText] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('saved');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialSelectedId) {
      setActiveDivider('ALL');
      setSelectedId(initialSelectedId);
      setMobileShowEditor(true);
      onClearInitialSelection();
    }
  }, [initialSelectedId, openEditorSignal, onClearInitialSelection]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return agenda
      .filter((entry) => {
        if (activeDivider !== 'ALL' && entry.category !== activeDivider) return false;
        if (q) {
          const wiki = extractWikiLinks(entry.content).map((w) => w.toLowerCase());
          return (
            entry.title.toLowerCase().includes(q) ||
            entry.content.toLowerCase().includes(q) ||
            entry.tags.some((t) => t.toLowerCase().includes(q) || `#${t}`.toLowerCase().includes(q)) ||
            wiki.some((w) => w.includes(q) || `[[${w}]]`.includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [agenda, activeDivider, searchQuery]);

  const selectedEntry = useMemo(
    () => agenda.find((a) => a.id === selectedId) ?? null,
    [agenda, selectedId]
  );

  const triggerAutoSaveFeedback = () => {
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      setSaveState('saved');
    }, 350);
  };

  const createFromTemplate = (tpl: NoteTemplate, dateOverride?: string, titleOverride?: string) => {
    const now = new Date();
    const entry: AgendaEntry = {
      id: createId('agenda'),
      title: titleOverride || tpl.title,
      category: activeDivider !== 'ALL' && tpl.id === 'tpl-bebas' ? activeDivider : tpl.category,
      date: dateOverride || toLocalDateString(now),
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      content: tpl.content,
      tags: [...tpl.tags],
      checklist: tpl.checklist.map((text) => ({ id: createId('chk'), text, done: false })),
      authorNrp: user.nrp,
      authorName: user.nama,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    onSaveEntry(entry);
    setActiveDivider('ALL');
    setSelectedId(entry.id);
    setMobileShowEditor(true);
    setShowTemplates(false);
    setSaveState('saved');
    onToast('success', `Catatan dibuat dari template ${tpl.label}.`);
  };

  const updateSelected = (patch: Partial<AgendaEntry>) => {
    if (!selectedEntry) return;
    triggerAutoSaveFeedback();
    onSaveEntry({
      ...selectedEntry,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddChecklist = () => {
    if (!selectedEntry || !newChecklistText.trim()) return;
    const item: ChecklistItem = {
      id: createId('chk'),
      text: newChecklistText.trim(),
      done: false,
    };
    updateSelected({ checklist: [...selectedEntry.checklist, item] });
    setNewChecklistText('');
  };

  const handleAddTag = () => {
    if (!selectedEntry || !newTagText.trim()) return;
    const clean = newTagText.trim().replace(/^#/, '').toLowerCase();
    if (!clean || selectedEntry.tags.includes(clean)) {
      setNewTagText('');
      return;
    }
    updateSelected({ tags: [...selectedEntry.tags, clean] });
    setNewTagText('');
  };

  const handleCopyWA = async () => {
    if (!selectedEntry) return;
    const ok = await copyToClipboard(formatWhatsAppAgenda(selectedEntry));
    onToast(
      ok ? 'success' : 'error',
      ok ? 'Format WhatsApp berhasil disalin.' : 'Gagal menyalin otomatis.'
    );
  };

  const handleWikiLinkClick = (linkTitle: string) => {
    const match = agenda.find(
      (a) => a.title.trim().toLowerCase() === linkTitle.trim().toLowerCase()
    );
    if (match) {
      setActiveDivider('ALL');
      setSelectedId(match.id);
      setMobileShowEditor(true);
      onToast('info', `Membuka tautan [[${match.title}]].`);
    } else {
      onRequestConfirm({
        title: 'Buat Catatan dari Tautan?',
        message: `Catatan berjudul "${linkTitle}" belum ada. Ingin membuatnya sekarang?`,
        confirmLabel: 'Buat Catatan',
        onConfirm: () => createFromTemplate(TEMPLATES[0], undefined, linkTitle),
      });
    }
  };

  const wikiLinks = useMemo(
    () => (selectedEntry ? extractWikiLinks(selectedEntry.content) : []),
    [selectedEntry]
  );

  const doneCount = selectedEntry
    ? selectedEntry.checklist.filter((c) => c.done).length
    : 0;
  const totalCount = selectedEntry ? selectedEntry.checklist.length : 0;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className={`no-print flex-col sm:flex-row sm:items-end justify-between gap-3 ${mobileShowEditor ? 'hidden lg:flex' : 'flex'}`}>
        <div>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            Catatan
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Pembatas LOG, RAPAT, OPS, CATATAN — tersinkron langsung dengan Kalender.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTemplates((v) => !v)}
          className="btn-gold min-h-[44px] px-5 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          {showTemplates ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showTemplates ? 'Tutup Template' : 'Catatan Baru'}</span>
        </button>
      </div>

      {/* Quick 1-Tap Templates Panel */}
      {showTemplates && (
        <div className={`no-print surface-card rounded-2xl p-4 sm:p-5 space-y-3 ${mobileShowEditor ? 'hidden lg:block' : 'block'}`}>
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
            Pilih Template Cepat (1 ketuk)
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {TEMPLATES.map((tpl) => {
              const Icon = tpl.icon;
              const col = CATEGORY_COLORS[tpl.category];
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => createFromTemplate(tpl)}
                  className="surface-elevated rounded-xl p-3.5 text-left hover:border-[var(--border-accent)] active:scale-95 transition flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="w-4 h-4" style={{ color: col }} />
                    <span className="text-[10px] font-mono-tabular font-semibold" style={{ color: col }}>
                      {tpl.category}
                    </span>
                  </div>
                  <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {tpl.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Divider Filter Tabs (hidden on mobile while editing full screen) */}
      <div className={`no-print items-center gap-2 overflow-x-auto pb-1 ${mobileShowEditor ? 'hidden lg:flex' : 'flex'}`}>
        {(['ALL', ...DIVIDERS] as const).map((div) => {
          const active = activeDivider === div;
          const count =
            div === 'ALL' ? agenda.length : agenda.filter((a) => a.category === div).length;
          return (
            <button
              key={div}
              type="button"
              onClick={() => setActiveDivider(div)}
              className="min-h-[42px] px-4 rounded-xl text-xs font-semibold tracking-wider border whitespace-nowrap shrink-0 transition active:scale-95 inline-flex items-center gap-2"
              style={{
                backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-surface)',
                color: active ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
              }}
            >
              {div !== 'ALL' && (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: active ? 'var(--accent-on-gold)' : CATEGORY_COLORS[div] }}
                  aria-hidden="true"
                />
              )}
              <span>
                {div === 'ALL' ? 'SEMUA' : div} ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split-View Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Note List (Full width on mobile list mode, left column on desktop) */}
        <aside
          className={`no-print lg:col-span-4 surface-card rounded-2xl overflow-hidden flex-col lg:max-h-[74vh] ${
            mobileShowEditor ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, isi, #tag, [[tautan]]..."
                className="input-field w-full min-h-[44px] pl-10 pr-9 rounded-xl text-xs sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {filtered.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {agenda.length === 0
                    ? 'Belum ada catatan. Tulis catatan pertama Anda di atas.'
                    : 'Tidak ada catatan yang cocok.'}
                </p>
              </div>
            ) : (
              filtered.map((entry) => {
                const isActive = selectedEntry?.id === entry.id;
                const d = entry.checklist.filter((c) => c.done).length;
                const t = entry.checklist.length;
                const col = CATEGORY_COLORS[entry.category];

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(entry.id);
                      setMobileShowEditor(true);
                    }}
                    className="w-full p-4 text-left transition-colors border-b active:opacity-80"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isActive ? 'var(--accent-gold-soft)' : 'transparent',
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span
                        className="font-semibold inline-flex items-center gap-1.5"
                        style={{ color: col }}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: col }}
                          aria-hidden="true"
                        />
                        {entry.category}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {entry.date}
                        {entry.time ? ` · ${entry.time}` : ''}
                      </span>
                    </div>
                    <p
                      className="mt-1.5 text-sm font-semibold truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {entry.title}
                    </p>
                    {entry.content && (
                      <p
                        className="mt-0.5 text-xs line-clamp-1"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {entry.content}
                      </p>
                    )}
                    <div
                      className="mt-1.5 flex items-center justify-between gap-2 text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span className="truncate font-mono-tabular">
                        {entry.tags.length > 0
                          ? entry.tags.map((tag) => `#${tag}`).join(' ')
                          : 'Tanpa tag'}
                      </span>
                      {t > 0 && (
                        <span className="font-mono-tabular shrink-0">
                          {d}/{t}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Full Editor & Print Sheet */}
        <section
          className={`lg:col-span-8 surface-card rounded-2xl p-4 sm:p-6 print-sheet ${
            mobileShowEditor ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedEntry ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                Pilih catatan di sebelah kiri atau buat catatan baru menggunakan template.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => createFromTemplate(tpl)}
                    className="min-h-[40px] px-4 rounded-xl border text-xs font-medium hover:border-[var(--border-accent)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Mobile Back Button + Auto-save Indicator */}
              <div
                className="no-print flex items-center justify-between gap-3 pb-3 border-b lg:border-b-0 lg:pb-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => setMobileShowEditor(false)}
                  className="lg:hidden min-h-[42px] px-3 -ml-1 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 active:scale-95 transition"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>

                <span
                  className="text-xs font-mono-tabular inline-flex items-center gap-1.5 ml-auto"
                  style={{ color: saveState === 'saved' ? 'var(--success)' : 'var(--accent-gold)' }}
                >
                  {saveState === 'saved' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersimpan otomatis</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>Menyimpan...</span>
                    </>
                  )}
                </span>
              </div>

              {/* Official Print Letterhead (only visible when printing) */}
              <div className="print-only pb-4 mb-4 border-b-2 border-black">
                <div className="flex items-center gap-4">
                  <img src="/logo-sbp.png" alt="Logo" className="w-14 h-14 rounded-full" />
                  <div>
                    <p className="text-xs font-bold tracking-widest uppercase">
                      Tentara Nasional Indonesia Angkatan Udara · Korps Elektronika
                    </p>
                    <h1 className="text-2xl font-bold mt-0.5">{selectedEntry.title}</h1>
                    <p className="text-xs mt-0.5">
                      Pembatas: {selectedEntry.category} · Tanggal: {formatDateID(selectedEntry.date)}
                      {selectedEntry.time ? ` · ${selectedEntry.time} WIB` : ''} · Pencatat: {selectedEntry.authorName} (NRP {selectedEntry.authorNrp})
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Toolbar */}
              <div
                className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyWA()}
                    className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                    style={{
                      borderColor: 'var(--border-accent)',
                      color: 'var(--accent-gold)',
                      backgroundColor: 'var(--accent-gold-soft)',
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Format WA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToChat(formatWhatsAppAgenda(selectedEntry))}
                    className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim ke Pesan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak / PDF</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onRequestConfirm({
                      title: 'Hapus Catatan?',
                      message: `Catatan "${selectedEntry.title}" akan dihapus permanen.`,
                      confirmLabel: 'Hapus',
                      destructive: true,
                      onConfirm: () => {
                        onDeleteEntry(selectedEntry.id);
                        setSelectedId(null);
                        setMobileShowEditor(false);
                      },
                    })
                  }
                  className="min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>

              {/* Editor Fields */}
              <div className="no-print space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                    Judul Catatan
                  </label>
                  <input
                    type="text"
                    value={selectedEntry.title}
                    onChange={(e) => updateSelected({ title: e.target.value })}
                    className="input-field w-full min-h-[48px] px-4 rounded-xl text-base font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      Pembatas
                    </label>
                    <select
                      value={selectedEntry.category}
                      onChange={(e) =>
                        updateSelected({ category: e.target.value as AgendaCategory })
                      }
                      className="input-field w-full min-h-[44px] px-3.5 rounded-xl text-sm"
                    >
                      {DIVIDERS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      Tanggal Dinas
                    </label>
                    <input
                      type="date"
                      value={selectedEntry.date}
                      onChange={(e) => updateSelected({ date: e.target.value })}
                      className="input-field w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      Jam (Opsional)
                    </label>
                    <input
                      type="time"
                      value={selectedEntry.time || ''}
                      onChange={(e) => updateSelected({ time: e.target.value || undefined })}
                      className="input-field w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono-tabular"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                    Isi Catatan (gunakan [[Judul Catatan]] untuk tautan silang)
                  </label>
                  <textarea
                    rows={8}
                    value={selectedEntry.content}
                    onChange={(e) => updateSelected({ content: e.target.value })}
                    placeholder="Tulis laporan kegiatan, notulen rapat, atau tautan [[Judul Catatan Lain]]..."
                    className="input-field w-full p-4 rounded-xl text-sm leading-relaxed"
                  />
                </div>
              </div>

              {/* Print-only body */}
              <div className="print-only text-sm whitespace-pre-line leading-relaxed">
                {selectedEntry.content}
              </div>

              {/* Detected Wikilinks */}
              {wikiLinks.length > 0 && (
                <div className="no-print flex flex-wrap items-center gap-2 pt-1">
                  <span
                    className="text-xs font-medium inline-flex items-center gap-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Tautan Silang:
                  </span>
                  {wikiLinks.map((lnk) => (
                    <button
                      key={lnk}
                      type="button"
                      onClick={() => handleWikiLinkClick(lnk)}
                      className="text-xs font-medium underline underline-offset-4 hover:opacity-80"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      [[{lnk}]]
                    </button>
                  ))}
                </div>
              )}

              {/* Checklist with Progress Bar */}
              <div
                className="pt-4 border-t space-y-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className="font-display text-xl font-bold tracking-wide"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Checklist Tindak Lanjut
                  </h4>
                  <span
                    className="text-xs font-mono-tabular font-semibold"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {doneCount}/{totalCount} ({progressPct}%)
                  </span>
                </div>

                <div
                  className="h-2.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: progressPct === 100 ? 'var(--success)' : 'var(--accent-gold)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  {selectedEntry.checklist.map((item) => (
                    <div key={item.id} className="flex items-center gap-2.5 py-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateSelected({
                            checklist: selectedEntry.checklist.map((c) =>
                              c.id === item.id ? { ...c, done: !c.done } : c
                            ),
                          })
                        }
                        className="flex items-center gap-2.5 flex-1 text-left min-h-[40px]"
                      >
                        {item.done ? (
                          <CheckSquare className="w-5 h-5 shrink-0" style={{ color: 'var(--success)' }} />
                        ) : (
                          <Square className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                        )}
                        <span
                          className={`text-sm ${item.done ? 'line-through opacity-60' : ''}`}
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelected({
                            checklist: selectedEntry.checklist.filter((c) => c.id !== item.id),
                          })
                        }
                        aria-label="Hapus item checklist"
                        className="no-print min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:opacity-75"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="no-print flex gap-2">
                  <input
                    type="text"
                    value={newChecklistText}
                    onChange={(e) => setNewChecklistText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklist();
                      }
                    }}
                    placeholder="Tambah tugas checklist..."
                    className="input-field flex-1 min-h-[44px] px-3.5 rounded-xl text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddChecklist}
                    className="btn-gold min-h-[44px] px-4 rounded-xl text-xs whitespace-nowrap"
                  >
                    Tambah
                  </button>
                </div>
              </div>

              {/* Tags */}
              <div
                className="no-print pt-4 border-t space-y-2.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Tag:</span>
                  {selectedEntry.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 font-mono-tabular"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() =>
                          updateSelected({
                            tags: selectedEntry.tags.filter((t) => t !== tag),
                          })
                        }
                        aria-label={`Hapus tag ${tag}`}
                        className="hover:opacity-70"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTagText}
                    onChange={(e) => setNewTagText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Tambah tag (mis. radar, hanud)..."
                    className="input-field flex-1 min-h-[42px] px-3.5 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="min-h-[42px] px-4 rounded-xl border text-xs font-medium whitespace-nowrap"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    + Tag
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
