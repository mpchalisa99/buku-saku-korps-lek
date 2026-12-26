import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  LogOut,
  Pin,
  Plus,
  Power,
  Search,
} from 'lucide-react';
import type {
  AgendaCategory,
  AgendaEntry,
  NavTab,
  NewsItem,
  RssNewsItem,
  SessionUser,
} from '../lib/types';
import { createId } from '../lib/crypto';
import { formatDateID, toLocalDateString } from '../lib/format';
import { sanitizePlainText } from '../lib/sanitize';
import { PWAInstallButton } from './PWAInstallButton';

interface BerandaTabProps {
  user: SessionUser;
  isAdmin: boolean;
  personnelCount: number;
  loadingPersonnel?: boolean;
  news: NewsItem[];
  latestRssTitle: RssNewsItem | null;
  agenda: AgendaEntry[];
  syncStatusLabel: string;
  usingDefaultPin: boolean;
  onNavigate: (tab: NavTab) => void;
  onOpenAgenda: (id: string) => void;
  onQuickSaveAgenda: (entry: AgendaEntry) => void;
  onOpenDirectory: () => void;
  onOpenSecuritySettings: () => void;
  isNativeApp?: boolean;
  onRequestLogout?: () => void;
  onRequestExit?: () => void;
  quickInputRef?: React.RefObject<HTMLInputElement | null>;
}

const QUICK_CATEGORIES: AgendaCategory[] = ['CATATAN', 'LOG', 'RAPAT', 'OPS'];

// High-contrast ink & dot palette tuned for crisp cream/white agenda paper
const PAPER_CATEGORY_META: Record<
  AgendaCategory,
  { dot: string; activeDot: string; ink: string }
> = {
  CATATAN: { dot: '#d4af37', activeDot: '#f0cf65', ink: '#856410' },
  LOG: { dot: '#e5a432', activeDot: '#fcd374', ink: '#945d0b' },
  RAPAT: { dot: '#e06343', activeDot: '#ff9b80', ink: '#a53a20' },
  OPS: { dot: '#287dd6', activeDot: '#8cc6ff', ink: '#17579c' },
};

function formatAgendaRibbonDate(dateStr: string): string {
  try {
    const d = new Date(`${dateStr}T00:00:00`);
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export const BerandaTab: React.FC<BerandaTabProps> = ({
  user,
  isAdmin,
  personnelCount,
  loadingPersonnel = false,
  news,
  latestRssTitle,
  agenda,
  syncStatusLabel,
  usingDefaultPin,
  onNavigate,
  onOpenAgenda,
  onQuickSaveAgenda,
  onOpenDirectory,
  onOpenSecuritySettings,
  isNativeApp = false,
  onRequestLogout,
  onRequestExit,
  quickInputRef,
}) => {
  const today = toLocalDateString();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AgendaCategory>('CATATAN');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const ribbonDateLabel = useMemo(() => formatAgendaRibbonDate(today), [today]);

  const handleTextareaChange = (val: string) => {
    setContent(val);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 240)}px`;
    }
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(title);
    const cleanContent = content.trim();
    if (!cleanTitle && !cleanContent) return;

    const now = new Date().toISOString();
    const entry: AgendaEntry = {
      id: createId('agenda'),
      title: cleanTitle || sanitizePlainText(cleanContent).slice(0, 48),
      category,
      date: date || today,
      time: time || undefined,
      content: cleanContent,
      tags: [],
      checklist: [],
      authorNrp: user.nrp,
      authorName: user.nama,
      createdAt: now,
      updatedAt: now,
    };

    onQuickSaveAgenda(entry);
    setTitle('');
    setContent('');
    setTime('');
    setDate(today);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const upcomingAgenda = useMemo(() => {
    return [...agenda]
      .sort((a, b) => {
        const aToday = a.date === today ? 0 : a.date > today ? 1 : 2;
        const bToday = b.date === today ? 0 : b.date > today ? 1 : 2;
        if (aToday !== bToday) return aToday - bToday;
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return aToday === 2 ? -dateCmp : dateCmp;
        return (a.time || '23:59').localeCompare(b.time || '23:59');
      })
      .slice(0, 6);
  }, [agenda, today]);

  const latestNewsItem = useMemo(() => {
    if (news.length > 0) {
      const sorted = [...news].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
      return {
        kind: 'korps' as const,
        title: sorted[0].title,
        pinned: sorted[0].pinned,
      };
    }
    if (latestRssTitle) {
      return {
        kind: 'umum' as const,
        title: latestRssTitle.title,
        pinned: false,
      };
    }
    return null;
  }, [news, latestRssTitle]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Profile Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo-sbp.png"
            alt="Logo Swa Bhuwana Paksa"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-mono-tabular truncate" style={{ color: 'var(--accent-gold)' }}>
              NRP {user.nrp} · {user.nama}
              {user.unit ? ` · ${user.unit}` : ''}
              {isAdmin ? ' · Admin' : ''}
            </p>
            <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span>{syncStatusLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {loadingPersonnel
                  ? 'Memuat direktori...'
                  : `${personnelCount.toLocaleString('id-ID')} personel`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onOpenDirectory}
            className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
            style={{
              borderColor: 'var(--border-accent)',
              color: 'var(--accent-gold)',
              backgroundColor: 'var(--accent-gold-soft)',
            }}
          >
            <Search className="w-4 h-4" />
            <span>Direktori</span>
          </button>

          {onRequestLogout && (
            <button
              type="button"
              onClick={onRequestLogout}
              title="Keluar dari akun NRP"
              aria-label="Keluar dari akun NRP"
              className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition hover:border-[var(--danger)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          )}

          {isNativeApp && onRequestExit && (
            <button
              type="button"
              onClick={onRequestExit}
              title="Tutup aplikasi"
              aria-label="Tutup aplikasi"
              className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition hover:border-[var(--danger)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--danger)',
                backgroundColor: 'var(--danger-soft)',
              }}
            >
              <Power className="w-4 h-4" />
              <span>Exit</span>
            </button>
          )}
        </div>
      </section>

      {/* Default PIN Security Reminder */}
      {usingDefaultPin && (
        <section
          className="surface-card rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-accent)' }}
        >
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: 'var(--accent-gold)' }}
            />
            <p style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Pengingat keamanan:</strong> Anda masih memakai PIN awal. Segera ganti PIN keamanan (4–6 digit) agar catatan tetap terlindungi.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSecuritySettings}
            className="btn-gold min-h-[38px] px-4 rounded-xl text-xs whitespace-nowrap shrink-0"
          >
            Ganti PIN
          </button>
        </section>
      )}

      {/* Outer Leather Desk Cover Frame (Upright Open Agenda Book) */}
      <div className="agenda-desk-cover-bg px-2 py-4 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
        <div className="max-w-4xl mx-auto">
          {/* Stitched Leather Outer Cover */}
          <div className="agenda-leather-frame rounded-[1.5rem] p-2 sm:p-3">
            <div className="agenda-leather-stitch rounded-[1.15rem] p-1.5 sm:p-2.5">
              {/* Layered Paper Stack Effect (1–2 thin sheets behind main page, upright) */}
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-y-2.5 -left-1.5 -right-1.5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--paper-edge-2)',
                    borderColor: 'var(--paper-border)',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-y-1 -left-0.5 -right-0.5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--paper-edge-1)',
                    borderColor: 'var(--paper-border)',
                  }}
                />

                {/* Bookmark Silk Ribbon (Top-Right Edge) */}
                <div aria-hidden="true" className="agenda-ribbon hidden sm:block" />

                {/* Main Cream/White Upright Paper Sheet */}
                <div className="agenda-paper-sheet rounded-2xl overflow-hidden">
                  <div className="relative z-10 px-4 py-5 sm:px-7 sm:py-7 lg:px-9 lg:py-8 space-y-6">
                    {/* PART 1: Tulis Catatan Cepat */}
                    <section>
                      <div className="flex flex-wrap items-start justify-between gap-2.5 mb-4">
                        <h2
                          className="font-display text-2xl sm:text-3xl font-bold tracking-wide leading-tight"
                          style={{ color: 'var(--paper-ink)' }}
                        >
                          Tulis Catatan Cepat
                        </h2>

                        <span
                          className="inline-flex items-center px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: 'var(--paper-date-bg)',
                            borderColor: 'var(--paper-date-border)',
                            color: 'var(--paper-date-text)',
                          }}
                        >
                          {ribbonDateLabel}
                        </span>
                      </div>

                      <form onSubmit={handleQuickSubmit} className="space-y-3.5">
                        {/* Category Pills */}
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {QUICK_CATEGORIES.map((cat) => {
                            const active = category === cat;
                            const meta = PAPER_CATEGORY_META[cat];
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setCategory(cat)}
                                className="min-h-[38px] px-4 rounded-full border text-xs font-bold tracking-wide inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition active:scale-95"
                                style={{
                                  backgroundColor: active
                                    ? 'var(--paper-pill-active-bg)'
                                    : 'var(--paper-pill-bg)',
                                  color: active
                                    ? 'var(--paper-pill-active-text)'
                                    : 'var(--paper-ink)',
                                  borderColor: active
                                    ? 'var(--paper-pill-active-bg)'
                                    : 'var(--paper-border)',
                                  boxShadow: active
                                    ? '0 4px 10px -4px rgba(0, 0, 0, 0.35)'
                                    : '0 1px 2px rgba(0, 0, 0, 0.04)',
                                }}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{
                                    backgroundColor: active ? meta.activeDot : meta.dot,
                                  }}
                                  aria-hidden="true"
                                />
                                <span>{cat}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Title Input */}
                        <input
                          ref={quickInputRef}
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Judul catatan atau agenda..."
                          className="agenda-paper-input w-full min-h-[48px] px-4 rounded-xl text-sm font-medium"
                        />

                        {/* Note Body Textarea */}
                        <textarea
                          ref={textareaRef}
                          rows={3}
                          value={content}
                          onChange={(e) => handleTextareaChange(e.target.value)}
                          placeholder="Tulis isi catatan di sini..."
                          className="agenda-paper-input w-full min-h-[96px] p-4 rounded-xl text-sm leading-relaxed resize-y"
                        />

                        {/* Date / Time / Save Row */}
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 pt-0.5">
                          <div className="sm:w-44">
                            <label className="sr-only" htmlFor="quick-date">
                              Tanggal Agenda
                            </label>
                            <input
                              id="quick-date"
                              type="date"
                              value={date}
                              onChange={(e) => setDate(e.target.value)}
                              className="agenda-paper-input w-full min-h-[46px] px-3 rounded-xl text-xs font-mono-tabular"
                            />
                          </div>

                          <div className="sm:w-32">
                            <label className="sr-only" htmlFor="quick-time">
                              Jam Agenda
                            </label>
                            <input
                              id="quick-time"
                              type="time"
                              value={time}
                              onChange={(e) => setTime(e.target.value)}
                              className="agenda-paper-input w-full min-h-[46px] px-3 rounded-xl text-xs font-mono-tabular"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={!title.trim() && !content.trim()}
                            className="agenda-paper-btn col-span-2 sm:flex-1 min-h-[46px] px-6 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4" strokeWidth={2.5} />
                            <span>Simpan</span>
                          </button>
                        </div>
                      </form>
                    </section>

                    {/* Delicate Paper Divider */}
                    <hr style={{ borderColor: 'var(--paper-rule)' }} />

                    {/* PART 2: Agenda Hari Ini & Terdekat (Ruled Notebook Lines) */}
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3
                          className="font-display text-2xl font-bold tracking-wide leading-tight"
                          style={{ color: 'var(--paper-ink)' }}
                        >
                          Agenda Hari Ini &amp; Terdekat
                        </h3>

                        <button
                          type="button"
                          onClick={() => onNavigate('kalender')}
                          className="min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-80 transition whitespace-nowrap"
                          style={{ color: 'var(--paper-link)' }}
                        >
                          <Calendar className="w-4 h-4" />
                          <span>Buka Kalender</span>
                        </button>
                      </div>

                      {upcomingAgenda.length === 0 ? (
                        <div className="agenda-ruled-area relative rounded-xl min-h-[180px] flex items-center justify-center">
                          {/* Subtle Left Margin Circles along the Ruled Lines */}
                          <div
                            aria-hidden="true"
                            className="hidden sm:flex flex-col justify-between py-2.5 absolute left-1 top-0 bottom-0 pointer-events-none"
                          >
                            {[0, 1, 2, 3, 4].map((idx) => (
                              <span
                                key={idx}
                                className="w-3 h-3 rounded-full border"
                                style={{ borderColor: 'var(--paper-border)' }}
                              />
                            ))}
                          </div>

                          <p
                            className="text-sm font-medium text-center px-6 py-4 rounded-lg"
                            style={{
                              color: 'var(--paper-ink-secondary)',
                              backgroundColor: 'color-mix(in srgb, var(--paper-bg) 88%, transparent)',
                            }}
                          >
                            Halaman hari ini masih kosong. Tulis catatan pertama Anda di atas.
                          </p>
                        </div>
                      ) : (
                        <div
                          className="divide-y rounded-xl border overflow-hidden"
                          style={{
                            borderColor: 'var(--paper-rule)',
                            backgroundColor: 'color-mix(in srgb, var(--paper-bg) 96%, #ffffff)',
                          }}
                        >
                          {upcomingAgenda.map((entry) => {
                            const done = entry.checklist.filter((c) => c.done).length;
                            const total = entry.checklist.length;
                            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                            const isToday = entry.date === today;
                            const isAllDone = total > 0 && pct === 100;
                            const catMeta = PAPER_CATEGORY_META[entry.category];

                            return (
                              <button
                                key={entry.id}
                                type="button"
                                onClick={() => onOpenAgenda(entry.id)}
                                className="w-full px-3 py-3.5 sm:px-4 text-left flex items-start gap-3 transition hover:bg-black/[0.025] active:bg-black/[0.04]"
                                style={{ borderColor: 'var(--paper-rule)' }}
                              >
                                {/* Notebook Circle Check Indicator */}
                                <span className="mt-0.5 shrink-0" aria-hidden="true">
                                  {isAllDone ? (
                                    <CheckCircle2
                                      className="w-5 h-5"
                                      style={{ color: '#067647' }}
                                    />
                                  ) : (
                                    <Circle
                                      className="w-5 h-5"
                                      strokeWidth={1.75}
                                      style={{
                                        color: isToday
                                          ? 'var(--paper-link)'
                                          : 'var(--paper-border)',
                                      }}
                                    />
                                  )}
                                </span>

                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]">
                                    <span
                                      className="font-mono-tabular font-bold inline-flex items-center gap-1.5"
                                      style={{ color: catMeta.ink }}
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full"
                                        style={{ backgroundColor: catMeta.dot }}
                                        aria-hidden="true"
                                      />
                                      {entry.category}
                                    </span>

                                    <span
                                      className="font-mono-tabular inline-flex items-center gap-1"
                                      style={{
                                        color: isToday
                                          ? 'var(--paper-link)'
                                          : 'var(--paper-ink-muted)',
                                        fontWeight: isToday ? 600 : 400,
                                      }}
                                    >
                                      <span>
                                        {isToday ? 'Hari Ini' : formatDateID(entry.date)}
                                      </span>
                                      {entry.time && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <Clock className="w-3 h-3" />
                                          <span>{entry.time}</span>
                                        </>
                                      )}
                                    </span>
                                  </div>

                                  <p
                                    className="text-sm sm:text-[15px] font-semibold leading-snug line-clamp-1"
                                    style={{ color: 'var(--paper-ink)' }}
                                  >
                                    {entry.title}
                                  </p>

                                  {entry.content && (
                                    <p
                                      className="text-xs leading-relaxed line-clamp-2"
                                      style={{ color: 'var(--paper-ink-secondary)' }}
                                    >
                                      {entry.content}
                                    </p>
                                  )}

                                  {total > 0 && (
                                    <div className="pt-1 flex items-center gap-2.5">
                                      <div
                                        className="h-1.5 flex-1 max-w-[160px] rounded-full overflow-hidden"
                                        style={{ backgroundColor: 'var(--paper-rule)' }}
                                      >
                                        <div
                                          className="h-full rounded-full transition-all duration-200"
                                          style={{
                                            width: `${pct}%`,
                                            backgroundColor: isAllDone
                                              ? '#067647'
                                              : catMeta.dot,
                                          }}
                                        />
                                      </div>
                                      <span
                                        className="text-[11px] font-mono-tabular shrink-0"
                                        style={{ color: 'var(--paper-ink-muted)' }}
                                      >
                                        {done}/{total} ({pct}%)
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inset Bookmark Strip: Berita Terbaru */}
      <div className="max-w-4xl mx-auto px-0 sm:px-1">
        <button
          type="button"
          onClick={() => onNavigate('berita')}
          className="agenda-bookmark-strip w-full rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] active:scale-[0.99] transition"
        >
          <div className="min-w-0 flex items-center gap-2.5">
            {latestNewsItem?.pinned && (
              <Pin className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
            )}
            <span
              className="text-[11px] font-bold tracking-wide whitespace-nowrap shrink-0"
              style={{ color: 'var(--accent-gold)' }}
            >
              Berita Terbaru
            </span>
            <span className="text-sm truncate" style={{ color: 'var(--text-primary)' }}>
              {latestNewsItem ? latestNewsItem.title : 'Lihat berita resmi & berita dunia'}
            </span>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
        </button>
      </div>
    </div>
  );
};
