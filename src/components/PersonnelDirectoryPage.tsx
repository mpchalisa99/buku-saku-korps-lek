import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  MessageSquareLock,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { PersonnelRecord } from '../lib/types';
import { filterAndSortPersonnel, type PersonnelSortKey } from '../lib/personnel';
import { copyToClipboard } from '../lib/format';
import { AdminResetPasswordCard } from './AdminResetPasswordCard';

interface PersonnelDirectoryPageProps {
  personnel: PersonnelRecord[];
  loading?: boolean;
  isAdmin?: boolean;
  onPasswordResetSuccess?: (nrp: string) => void;
  onStartDm: (record: PersonnelRecord) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onBack?: () => void;
  embedded?: boolean;
}

const PAGE_SIZE = 50;

const SORT_OPTIONS: Array<{ key: PersonnelSortKey; label: string }> = [
  { key: 'nrp-asc', label: 'NRP Naik' },
  { key: 'nrp-desc', label: 'NRP Turun' },
  { key: 'nama-asc', label: 'Nama A–Z' },
  { key: 'nama-desc', label: 'Nama Z–A' },
];

export const PersonnelDirectoryPage: React.FC<PersonnelDirectoryPageProps> = ({
  personnel,
  loading = false,
  isAdmin = false,
  onPasswordResetSuccess,
  onStartDm,
  onToast,
  onBack,
  embedded = false,
}) => {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<PersonnelSortKey>('nrp-asc');
  const [page, setPage] = useState(1);

  const filteredSorted = useMemo(
    () => filterAndSortPersonnel(personnel, query, sortKey),
    [personnel, query, sortKey]
  );

  const totalCount = filteredSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [query, sortKey]);

  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredSorted.slice(startIndex, startIndex + PAGE_SIZE);
  const displayFrom = totalCount === 0 ? 0 : startIndex + 1;
  const displayTo = Math.min(startIndex + PAGE_SIZE, totalCount);

  const handleCopyNrp = async (nrp: string) => {
    const ok = await copyToClipboard(nrp);
    onToast(
      ok ? 'success' : 'error',
      ok ? `NRP ${nrp} disalin ke clipboard.` : 'Gagal menyalin NRP.'
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-[36px] -ml-1 px-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-80"
                style={{ color: 'var(--accent-gold)' }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <Users className="w-6 h-6 shrink-0" style={{ color: 'var(--accent-gold)' }} />
              <h2
                className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
                style={{ color: 'var(--text-primary)' }}
              >
                Daftar Personel Korps Lek
              </h2>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {loading
                ? 'Sedang mengambil data personel dari server aman...'
                : `Seluruh ${personnel.length.toLocaleString('id-ID')} data NRP & Nama prajurit Korps Elektronika TNI AU.`}
            </p>
          </div>
        </div>
      )}

      {/* Admin-only Reset Password Card */}
      {isAdmin && (
        <AdminResetPasswordCard onSuccessLog={onPasswordResetSuccess} />
      )}

      {/* Search & Sort Controls */}
      <div className="surface-card rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NRP atau nama lengkap (mis. 513140 atau Teguh)..."
            className="input-field w-full min-h-[46px] pl-10 pr-10 rounded-xl text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p
            className="text-xs font-mono-tabular font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            Menampilkan {displayFrom.toLocaleString('id-ID')}–{displayTo.toLocaleString('id-ID')} dari{' '}
            {totalCount.toLocaleString('id-ID')} personel
            {query ? ` (total data ${personnel.length.toLocaleString('id-ID')})` : ''}
          </p>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {SORT_OPTIONS.map((opt) => {
              const active = sortKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSortKey(opt.key)}
                  className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition active:scale-95"
                  style={{
                    backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                    color: active ? 'var(--accent-on-gold)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pagination Top */}
      <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="min-h-[42px] px-3.5 rounded-xl border inline-flex items-center gap-1.5 font-medium disabled:opacity-40 active:scale-95 transition"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Sebelumnya</span>
        </button>

        <span style={{ color: 'var(--text-secondary)' }}>
          Hal {safePage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="min-h-[42px] px-3.5 rounded-xl border inline-flex items-center gap-1.5 font-medium disabled:opacity-40 active:scale-95 transition"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Personnel List (50 rows/page, fast & responsive) */}
      <div
        className="surface-card rounded-2xl overflow-hidden divide-y"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {loading && personnel.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Memuat daftar personel dari server...
          </div>
        ) : pageItems.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-1">
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Tidak ditemukan personel yang cocok
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Coba kata kunci nama atau digit NRP yang lain.
            </p>
          </div>
        ) : (
          pageItems.map((person, idx) => {
            const rowNum = startIndex + idx + 1;
            return (
              <div
                key={`${person.nrp}-${rowNum}`}
                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <span
                    className="w-10 shrink-0 text-xs font-mono-tabular pt-0.5 sm:pt-0"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {rowNum}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-sm font-mono-tabular font-bold tracking-wide"
                        style={{ color: 'var(--accent-gold)' }}
                      >
                        {person.nrp}
                      </span>
                    </div>
                    <p
                      className="text-sm sm:text-[15px] font-medium leading-snug break-words"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {person.nama}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-13 sm:pl-0 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyNrp(person.nrp)}
                    className="min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin NRP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDm(person)}
                    className="btn-gold min-h-[38px] px-3.5 rounded-xl text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MessageSquareLock className="w-3.5 h-3.5" />
                    <span>Chat</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Bottom */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular pt-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[42px] px-4 rounded-xl border inline-flex items-center gap-1.5 font-medium disabled:opacity-40 active:scale-95 transition"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <span style={{ color: 'var(--text-secondary)' }}>
            Hal {safePage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[42px] px-4 rounded-xl border inline-flex items-center gap-1.5 font-medium disabled:opacity-40 active:scale-95 transition"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <span>Berikutnya</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
