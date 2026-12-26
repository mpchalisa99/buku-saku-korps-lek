import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Pin,
  Plus,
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
import { CATEGORY_COLORS, formatDateID, toLocalDateString } from '../lib/format';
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
  quickInputRef?: React.RefObject<HTMLInputElement | null>;
}

const QUICK_CATEGORIES: AgendaCategory[] = ['CATATAN', 'LOG', 'RAPAT', 'OPS'];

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
  quickInputRef,
}) => {
  const today = toLocalDateString();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AgendaCategory>('CATATAN');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleTextareaChange = (val: string) => {
    setContent(val);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 260)}px`;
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
    <div className="space-y-5">
      {/* Compact Greeting */}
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

      {/* 1. Tulis Catatan Cepat */}
      <section className="surface-card rounded-2xl p-4 sm:p-6">
        <h2
          className="font-display text-2xl sm:text-3xl font-bold tracking-wide mb-3.5"
          style={{ color: 'var(--text-primary)' }}
        >
          Tulis Catatan Cepat
        </h2>

        <form onSubmit={handleQuickSubmit} className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {QUICK_CATEGORIES.map((cat) => {
              const active = category === cat;
              const dotColor = CATEGORY_COLORS[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition active:scale-95"
                  style={{
                    backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                    color: active ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? 'var(--accent-on-gold)' : dotColor }}
                    aria-hidden="true"
                  />
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          <input
            ref={quickInputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul catatan atau agenda..."
            className="input-field w-full min-h-[46px] px-4 rounded-xl text-sm font-medium"
          />

          <textarea
            ref={textareaRef}
            rows={2}
            value={content}
            onChange={(e) => handleTextareaChange(e.target.value)}
            placeholder="Tulis isi catatan di sini..."
            className="input-field w-full min-h-[76px] p-4 rounded-xl text-sm leading-relaxed resize-none"
          />

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
            <div className="sm:w-44">
              <label className="sr-only" htmlFor="quick-date">Tanggal Agenda</label>
              <input
                id="quick-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field w-full min-h-[44px] px-3 rounded-xl text-xs font-mono-tabular"
              />
            </div>
            <div className="sm:w-32">
              <label className="sr-only" htmlFor="quick-time">Jam Agenda</label>
              <input
                id="quick-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="input-field w-full min-h-[44px] px-3 rounded-xl text-xs font-mono-tabular"
              />
            </div>
            <button
              type="submit"
              disabled={!title.trim() && !content.trim()}
              className="btn-gold col-span-2 sm:flex-1 min-h-[46px] px-5 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Agenda Hari Ini & Terdekat */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3
            className="font-display text-2xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            Agenda Hari Ini &amp; Terdekat
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('kalender')}
            className="min-h-[36px] px-2 text-xs font-medium inline-flex items-center gap-1 hover:opacity-80 whitespace-nowrap"
            style={{ color: 'var(--accent-gold)' }}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Buka Kalender</span>
          </button>
        </div>

        {upcomingAgenda.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              Belum ada catatan. Tulis catatan pertama Anda di atas.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {upcomingAgenda.map((entry) => {
              const done = entry.checklist.filter((c) => c.done).length;
              const total = entry.checklist.length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const isToday = entry.date === today;
              const color = CATEGORY_COLORS[entry.category];

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onOpenAgenda(entry.id)}
                  className="surface-card rounded-2xl p-4 text-left hover:border-[var(--border-accent)] active:scale-[0.99] transition flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-mono-tabular font-semibold inline-flex items-center gap-1.5"
                      style={{ color }}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      {entry.category}
                    </span>
                    <span
                      className="font-mono-tabular inline-flex items-center gap-1.5"
                      style={{ color: isToday ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                    >
                      <span>{isToday ? 'Hari Ini' : formatDateID(entry.date)}</span>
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
                    className="text-base font-semibold leading-snug line-clamp-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {entry.title}
                  </p>

                  {entry.content && (
                    <p
                      className="text-xs leading-relaxed line-clamp-2"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {entry.content}
                    </p>
                  )}

                  {total > 0 && (
                    <div className="pt-1 space-y-1.5">
                      <div
                        className="flex items-center justify-between text-[11px] font-mono-tabular"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            style={{ color: pct === 100 ? 'var(--success)' : 'var(--accent-gold)' }}
                          />
                          Checklist
                        </span>
                        <span>
                          {done}/{total} ({pct}%)
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct === 100 ? 'var(--success)' : color,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. One-row compact Berita Terbaru */}
      <button
        type="button"
        onClick={() => onNavigate('berita')}
        className="surface-card w-full rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-[var(--border-accent)] active:scale-[0.99] transition"
      >
        <div className="min-w-0 flex items-center gap-2.5">
          {latestNewsItem?.pinned && (
            <Pin className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          )}
          <span
            className="text-[11px] font-semibold whitespace-nowrap shrink-0"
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
  );
};
