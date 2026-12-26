import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCheck,
  ExternalLink,
  Globe,
  Newspaper,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  NewsCategory,
  NewsItem,
  RssCacheEntry,
  RssCategory,
  RssNewsItem,
  SessionUser,
  SocialChannel,
} from '../lib/types';
import { createId } from '../lib/crypto';
import { formatDateTimeID } from '../lib/format';
import { sanitizeHttpUrl, sanitizePlainText } from '../lib/sanitize';
import { loadRssCache, saveRssCache } from '../lib/storage';

interface BeritaTabProps {
  user: SessionUser;
  news: NewsItem[];
  loadingNews?: boolean;
  readIds: Set<string>;
  socialChannels: SocialChannel[];
  onPublish: (input: {
    title: string;
    category: NewsCategory;
    body: string;
    pinned: boolean;
  }) => Promise<boolean>;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleRead: (id: string) => void;
  onSaveArticleToNote: (article: RssNewsItem) => void;
  onSaveSocialChannels: (channels: SocialChannel[]) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  }) => void;
}

type BeritaSubTab = 'korps' | 'umum';

const CATEGORIES: NewsCategory[] = ['INSTRUKSI', 'OPERASI', 'PEMELIHARAAN', 'UMUM'];

const RSS_CATEGORIES: Array<{ id: RssCategory; label: string }> = [
  { id: 'tniau', label: 'TNI AU' },
  { id: 'tni', label: 'TNI' },
  { id: 'global', label: 'Militer Dunia' },
];

export const BeritaTab: React.FC<BeritaTabProps> = ({
  user,
  news,
  loadingNews = false,
  readIds,
  socialChannels,
  onPublish,
  onTogglePin,
  onDelete,
  onToggleRead,
  onSaveArticleToNote,
  onSaveSocialChannels,
  onToast,
  onRequestConfirm,
}) => {
  const isAdmin = user.role === 'admin';
  const [subTab, setSubTab] = useState<BeritaSubTab>('korps');

  // Korps news state
  const [filter, setFilter] = useState<'ALL' | 'PINNED' | 'UNREAD' | NewsCategory>('ALL');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NewsCategory>('INSTRUKSI');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [formError, setFormError] = useState('');

  // Public & global RSS news state
  const [rssCategory, setRssCategory] = useState<RssCategory>('tniau');
  const [rssCache, setRssCache] = useState<Partial<Record<RssCategory, RssCacheEntry>>>(() =>
    loadRssCache()
  );
  const [rssLoading, setRssLoading] = useState(false);
  const [rssError, setRssError] = useState('');

  // Official social channels editor (Admin only)
  const [showSocialForm, setShowSocialForm] = useState(false);
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [socName, setSocName] = useState('');
  const [socPlatform, setSocPlatform] = useState('Instagram');
  const [socHandle, setSocHandle] = useState('');
  const [socUrl, setSocUrl] = useState('');

  const fetchRssCategory = useCallback(async (cat: RssCategory, force = false) => {
    const cached = loadRssCache()[cat];
    const isFresh =
      cached && Date.now() - Date.parse(cached.fetchedAt) < 10 * 60 * 1000;
    if (isFresh && !force) {
      setRssError('');
      return;
    }

    setRssLoading(true);
    setRssError('');
    try {
      const res = await fetch(`/api/news?category=${encodeURIComponent(cat)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Layanan berita otomatis aktif setelah deploy ke Vercel.');
      }

      const payload = (await res.json()) as {
        items?: RssNewsItem[];
        fetchedAt?: string;
        error?: string;
      };

      if (!res.ok || !Array.isArray(payload.items)) {
        throw new Error(
          payload.error || 'Gagal memuat berita publik saat ini.'
        );
      }

      const cleanItems: RssNewsItem[] = payload.items
        .map((item) => {
          const safeUrl = sanitizeHttpUrl(item.url);
          if (!safeUrl) return null;
          return {
            id: String(item.id || createId('rss')),
            title: sanitizePlainText(item.title),
            source: sanitizePlainText(item.source || 'Sumber Publik'),
            publishedAt: item.publishedAt || new Date().toISOString(),
            summary: sanitizePlainText(item.summary || ''),
            url: safeUrl,
            category: cat,
          };
        })
        .filter((item): item is RssNewsItem => Boolean(item && item.title));

      const entry: RssCacheEntry = {
        fetchedAt: payload.fetchedAt || new Date().toISOString(),
        items: cleanItems,
      };
      setRssCache(saveRssCache(cat, entry));
      if (cleanItems.length === 0) {
        setRssError(payload.error || 'Belum ada berita terbaru untuk kategori ini.');
      }
    } catch (err) {
      setRssError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat memuat berita saat ini. Menampilkan berita tersimpan jika ada.'
      );
    } finally {
      setRssLoading(false);
    }
  }, []);

  useEffect(() => {
    if (subTab === 'umum') {
      void fetchRssCategory(rssCategory, false);
    }
  }, [subTab, rssCategory, fetchRssCategory]);

  const filteredNews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...news]
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .filter((item) => {
        if (filter === 'PINNED' && !item.pinned) return false;
        if (filter === 'UNREAD' && readIds.has(item.id)) return false;
        if (
          filter !== 'ALL' &&
          filter !== 'PINNED' &&
          filter !== 'UNREAD' &&
          item.category !== filter
        ) {
          return false;
        }
        if (q) {
          return (
            item.title.toLowerCase().includes(q) ||
            item.body.toLowerCase().includes(q) ||
            item.authorName.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [news, filter, query, readIds]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || publishing) return;
    const cleanTitle = sanitizePlainText(title);
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) {
      setFormError('Judul dan isi berita wajib diisi.');
      return;
    }
    setPublishing(true);
    try {
      const ok = await onPublish({
        title: cleanTitle,
        category,
        body: cleanBody,
        pinned,
      });
      if (ok) {
        setTitle('');
        setBody('');
        setPinned(false);
        setFormError('');
        setShowForm(false);
      }
    } finally {
      setPublishing(false);
    }
  };

  const resetSocialForm = () => {
    setEditingSocialId(null);
    setSocName('');
    setSocPlatform('Instagram');
    setSocHandle('');
    setSocUrl('');
    setShowSocialForm(false);
  };

  const handleSaveSocial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const safeUrl = sanitizeHttpUrl(socUrl);
    const cleanName = sanitizePlainText(socName);
    if (!cleanName || !safeUrl) {
      onToast('error', 'Masukkan nama kanal dan tautan https:// yang valid.');
      return;
    }
    const item: SocialChannel = {
      id: editingSocialId || createId('soc'),
      name: cleanName,
      platform: sanitizePlainText(socPlatform) || 'Tautan',
      handle: sanitizePlainText(socHandle) || safeUrl.replace(/^https?:\/\//, ''),
      url: safeUrl,
    };
    const next = editingSocialId
      ? socialChannels.map((c) => (c.id === editingSocialId ? item : c))
      : [...socialChannels, item];
    onSaveSocialChannels(next);
    resetSocialForm();
    onToast('success', 'Kanal resmi media sosial diperbarui.');
  };

  const unreadCount = news.filter((n) => !readIds.has(n.id)).length;
  const activeRssEntry = rssCache[rssCategory];
  const activeRssItems = activeRssEntry?.items ?? [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            Berita
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Baca pengumuman resmi Korps Elektronika serta berita TNI AU, TNI, dan militer dunia.
          </p>
        </div>

        {subTab === 'korps' && isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="btn-gold min-h-[44px] px-5 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Tutup Form' : 'Tulis Berita'}</span>
          </button>
        )}
      </div>

      {/* 2 Main Sub-Tabs */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('korps')}
          className="min-h-[46px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition active:scale-[0.99]"
          style={{
            backgroundColor: subTab === 'korps' ? 'var(--accent-gold)' : 'var(--bg-surface)',
            color: subTab === 'korps' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
            borderColor: subTab === 'korps' ? 'var(--accent-gold)' : 'var(--border-subtle)',
          }}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="truncate">
            Berita Korps{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('umum')}
          className="min-h-[46px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition active:scale-[0.99]"
          style={{
            backgroundColor: subTab === 'umum' ? 'var(--accent-gold)' : 'var(--bg-surface)',
            color: subTab === 'umum' ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
            borderColor: subTab === 'umum' ? 'var(--accent-gold)' : 'var(--border-subtle)',
          }}
        >
          <Globe className="w-4 h-4 shrink-0" />
          <span className="truncate">Berita Umum &amp; Dunia</span>
        </button>
      </div>

      {/* ================= SUB-TAB 1: BERITA KORPS ================= */}
      {subTab === 'korps' && (
        <div className="space-y-4">
          {/* Admin Compose Form */}
          {isAdmin && showForm && (
            <form onSubmit={(e) => void handleCreate(e)} className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
              <h3
                className="font-display text-2xl font-bold tracking-wide"
                style={{ color: 'var(--text-primary)' }}
              >
                Terbitkan Berita Resmi Korps
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                    Judul Berita
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Tulis judul pengumuman atau berita..."
                    className="input-field w-full min-h-[46px] px-4 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NewsCategory)}
                    className="input-field w-full min-h-[46px] px-3.5 rounded-xl text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Isi Berita / Pengumuman
                </label>
                <textarea
                  rows={5}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Tuliskan isi berita untuk seluruh prajurit Korps Elektronika..."
                  className="input-field w-full p-4 rounded-xl text-sm leading-relaxed"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="w-4 h-4"
                    style={{ accentColor: 'var(--accent-gold)' }}
                  />
                  <span style={{ color: 'var(--text-secondary)' }}>
                    Sematkan di bagian paling atas
                  </span>
                </label>

                <div className="flex items-center gap-3">
                  {formError && (
                    <span className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                      {formError}
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={publishing}
                    className="btn-gold min-h-[44px] px-6 rounded-xl text-sm whitespace-nowrap"
                  >
                    {publishing ? 'Menerbitkan...' : 'Publikasikan'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Search & Filter */}
          {news.length > 0 && (
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari berita resmi..."
                  className="input-field w-full min-h-[44px] pl-10 pr-4 rounded-xl text-sm"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                {(
                  [
                    ['ALL', 'Semua'],
                    ['PINNED', 'Disematkan'],
                    ['UNREAD', 'Belum Dibaca'],
                    ['INSTRUKSI', 'Instruksi'],
                    ['OPERASI', 'Operasi'],
                    ['PEMELIHARAAN', 'Harlek'],
                  ] as const
                ).map(([val, label]) => {
                  const active = filter === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilter(val)}
                      className="min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors border"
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
            </div>
          )}

          {/* News List */}
          <div className="space-y-4">
            {loadingNews && news.length === 0 ? (
              <div className="surface-card rounded-2xl p-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                Memuat berita Korps...
              </div>
            ) : filteredNews.length === 0 ? (
              <div className="surface-card rounded-2xl p-10 text-center space-y-2">
                <Newspaper
                  className="w-9 h-9 mx-auto opacity-75"
                  style={{ color: 'var(--accent-gold)' }}
                />
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {news.length === 0
                    ? 'Belum ada berita resmi Korps.'
                    : 'Tidak ada berita yang cocok dengan pencarian.'}
                </p>
                <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--text-muted)' }}>
                  {isAdmin
                    ? 'Ketuk tombol "Tulis Berita" di atas untuk menerbitkan informasi resmi.'
                    : 'Berita resmi akan tampil di sini setelah diterbitkan oleh Admin Korps.'}
                </p>
              </div>
            ) : (
              filteredNews.map((item) => {
                const isRead = readIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    className="surface-card rounded-2xl p-5 sm:p-6 transition-colors"
                    style={{
                      borderColor: item.pinned ? 'var(--border-accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="font-mono-tabular font-bold tracking-wider px-2 py-0.5 rounded-md text-[10px]"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            color: 'var(--accent-gold)',
                          }}
                        >
                          RESMI KORPS
                        </span>
                        {item.pinned && (
                          <span
                            className="inline-flex items-center gap-1 font-semibold"
                            style={{ color: 'var(--accent-gold)' }}
                          >
                            <Pin className="w-3.5 h-3.5" />
                            Disematkan
                          </span>
                        )}
                        <span style={{ color: 'var(--text-muted)' }}>{item.category}</span>
                        <span style={{ color: 'var(--text-muted)' }} aria-hidden="true">·</span>
                        <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                          {formatDateTimeID(item.createdAt)}
                        </span>
                      </div>

                      <span
                        className="text-xs font-medium inline-flex items-center gap-1"
                        style={{ color: isRead ? 'var(--success)' : 'var(--accent-gold)' }}
                      >
                        {isRead ? <CheckCheck className="w-3.5 h-3.5" /> : null}
                        {isRead ? 'Sudah Dibaca' : 'Belum Dibaca'}
                      </span>
                    </div>

                    <h3
                      className="mt-2.5 font-display text-2xl sm:text-3xl font-bold leading-tight"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </h3>

                    <p
                      className="mt-3 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line break-words"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.body}
                    </p>

                    <div
                      className="mt-5 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                        Diterbitkan oleh: {item.authorName} · NRP {item.authorNrp}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleRead(item.id)}
                          className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          style={{
                            borderColor: isRead ? 'var(--border-subtle)' : 'var(--border-accent)',
                            color: isRead ? 'var(--text-secondary)' : 'var(--accent-gold)',
                            backgroundColor: isRead ? 'transparent' : 'var(--accent-gold-soft)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isRead ? 'Tandai Belum Dibaca' : 'Tandai Dibaca'}</span>
                        </button>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => onTogglePin(item.id)}
                              className="min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {item.pinned ? (
                                <>
                                  <PinOff className="w-3.5 h-3.5" />
                                  <span>Lepas Semat</span>
                                </>
                              ) : (
                                <>
                                  <Pin className="w-3.5 h-3.5" />
                                  <span>Sematkan</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRequestConfirm({
                                  title: 'Hapus Berita?',
                                  message: `Berita "${item.title}" akan dihapus dari perangkat ini.`,
                                  confirmLabel: 'Hapus',
                                  destructive: true,
                                  onConfirm: () => onDelete(item.id),
                                })
                              }
                              className="min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--danger)',
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: BERITA UMUM & DUNIA (RSS) ================= */}
      {subTab === 'umum' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
              {RSS_CATEGORIES.map((cat) => {
                const active = rssCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setRssCategory(cat.id)}
                    className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition active:scale-95"
                    style={{
                      backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-surface)',
                      color: active ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={rssLoading}
              onClick={() => void fetchRssCategory(rssCategory, true)}
              className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition disabled:opacity-50"
              style={{
                borderColor: 'var(--border-accent)',
                color: 'var(--accent-gold)',
                backgroundColor: 'var(--accent-gold-soft)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rssLoading ? 'animate-spin' : ''}`} />
              <span>{rssLoading ? 'Memuat...' : 'Muat Ulang'}</span>
            </button>
          </div>

          {activeRssEntry?.fetchedAt && (
            <p className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              Pembaruan terakhir tersimpan: {formatDateTimeID(activeRssEntry.fetchedAt)} (tersedia offline)
            </p>
          )}

          {rssError && (
            <div
              className="surface-card rounded-2xl p-4 flex items-start gap-3 text-xs"
              style={{ borderColor: 'var(--border-accent)', color: 'var(--text-secondary)' }}
            >
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
              <div className="space-y-0.5">
                <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {activeRssItems.length > 0 ? 'Menampilkan berita tersimpan offline' : 'Berita publik belum dapat dimuat'}
                </p>
                <p>{rssError}</p>
              </div>
            </div>
          )}

          {rssLoading && activeRssItems.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              Sedang mengambil berita terbaru...
            </div>
          ) : activeRssItems.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center space-y-2">
              <Globe className="w-9 h-9 mx-auto opacity-70" style={{ color: 'var(--accent-gold)' }} />
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Belum ada berita tersimpan untuk kategori ini.
              </p>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--text-muted)' }}>
                Pastikan perangkat terhubung internet lalu tekan tombol &ldquo;Muat Ulang&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeRssItems.map((article) => {
                const safeHref = sanitizeHttpUrl(article.url);
                return (
                  <article
                    key={article.id}
                    className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span
                        className="font-semibold px-2 py-0.5 rounded-md truncate max-w-[65%]"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        {article.source}
                      </span>
                      <span className="font-mono-tabular shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {formatDateTimeID(article.publishedAt)}
                      </span>
                    </div>

                    <h3
                      className="text-base font-semibold leading-snug break-words"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {article.title}
                    </h3>

                    {article.summary && (
                      <p
                        className="text-xs leading-relaxed line-clamp-3 break-words"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {article.summary}
                      </p>
                    )}

                    <div
                      className="mt-auto pt-3 border-t flex flex-wrap items-center gap-2"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                          style={{
                            borderColor: 'var(--border-accent)',
                            color: 'var(--accent-gold)',
                            backgroundColor: 'var(--accent-gold-soft)',
                          }}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka Sumber</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onSaveArticleToNote(article)}
                        className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Simpan ke Catatan</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= KANAL RESMI MEDIA SOSIAL ================= */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3
              className="font-display text-xl font-bold tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Kanal Resmi Media Sosial
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Tautan resmi TNI AU untuk informasi langsung dari sumber tepercaya.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (showSocialForm) {
                  resetSocialForm();
                } else {
                  setShowSocialForm(true);
                }
              }}
              className="min-h-[36px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={{
                borderColor: 'var(--border-accent)',
                color: 'var(--accent-gold)',
              }}
            >
              {showSocialForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showSocialForm ? 'Batal' : 'Tambah Kanal'}</span>
            </button>
          )}
        </div>

        {isAdmin && showSocialForm && (
          <form
            onSubmit={handleSaveSocial}
            className="surface-elevated rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
          >
            <input
              type="text"
              value={socName}
              onChange={(e) => setSocName(e.target.value)}
              placeholder="Nama kanal (mis. IG TNI AU)"
              className="input-field min-h-[40px] px-3 rounded-xl text-xs"
            />
            <input
              type="text"
              value={socPlatform}
              onChange={(e) => setSocPlatform(e.target.value)}
              placeholder="Platform (Instagram/X/YouTube)"
              className="input-field min-h-[40px] px-3 rounded-xl text-xs"
            />
            <input
              type="text"
              value={socHandle}
              onChange={(e) => setSocHandle(e.target.value)}
              placeholder="Akun (mis. @militer.udara)"
              className="input-field min-h-[40px] px-3 rounded-xl text-xs"
            />
            <div className="flex gap-2">
              <input
                type="url"
                value={socUrl}
                onChange={(e) => setSocUrl(e.target.value)}
                placeholder="https://..."
                className="input-field flex-1 min-h-[40px] px-3 rounded-xl text-xs"
              />
              <button
                type="submit"
                className="btn-gold min-h-[40px] px-3.5 rounded-xl text-xs whitespace-nowrap"
              >
                Simpan
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {socialChannels.map((ch) => {
            const safeUrl = sanitizeHttpUrl(ch.url);
            if (!safeUrl) return null;
            return (
              <div
                key={ch.id}
                className="surface-elevated rounded-xl p-3 flex items-center justify-between gap-2"
              >
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 hover:opacity-80 transition"
                >
                  <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                    {ch.name}
                  </p>
                  <p className="text-[11px] truncate font-mono-tabular" style={{ color: 'var(--accent-gold)' }}>
                    {ch.platform} · {ch.handle}
                  </p>
                </a>
                <div className="flex items-center gap-1 shrink-0">
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit ${ch.name}`}
                        onClick={() => {
                          setEditingSocialId(ch.id);
                          setSocName(ch.name);
                          setSocPlatform(ch.platform);
                          setSocHandle(ch.handle);
                          setSocUrl(ch.url);
                          setShowSocialForm(true);
                        }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-75"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${ch.name}`}
                        onClick={() =>
                          onSaveSocialChannels(socialChannels.filter((s) => s.id !== ch.id))
                        }
                        className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-75"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Buka ${ch.name}`}
                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-80"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
