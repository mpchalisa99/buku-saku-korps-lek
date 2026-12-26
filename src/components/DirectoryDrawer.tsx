import React, { useMemo, useState } from 'react';
import { Search, UserCheck, Users, X } from 'lucide-react';
import type { PersonnelRecord } from '../lib/types';
import { searchPersonnel } from '../lib/personnel';

interface DirectoryDrawerProps {
  open: boolean;
  onClose: () => void;
  personnel: PersonnelRecord[];
  adminNrp: string;
  onSelect?: (record: PersonnelRecord) => void;
  title?: string;
}

export const DirectoryDrawer: React.FC<DirectoryDrawerProps> = ({
  open,
  onClose,
  personnel,
  adminNrp,
  onSelect,
  title = 'Direktori 4.200 Personel Korps Lek',
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(() => searchPersonnel(personnel, query, 80), [personnel, query]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="surface-elevated w-full sm:max-w-2xl h-[86dvh] sm:h-[78vh] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl safe-pb"
      >
        <div className="w-10 h-1.5 rounded-full mx-auto mt-3 sm:hidden" style={{ backgroundColor: 'var(--border-subtle)' }} />

        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
            >
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                className="font-display text-xl sm:text-2xl font-bold tracking-wide truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {title}
              </h3>
              <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {personnel.length.toLocaleString('id-ID')} personel terdaftar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup direktori"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0 hover:opacity-75 transition-opacity"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NRP atau nama prajurit..."
              className="input-field w-full min-h-[46px] pl-10 pr-10 rounded-xl text-sm"
              autoFocus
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
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Menampilkan {results.length} hasil{query ? ` untuk "${query}"` : ' teratas'}. Ketuk nama untuk memilih.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {results.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                Tidak ditemukan personel yang cocok dengan &ldquo;{query}&rdquo;.
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                Periksa kembali penulisan NRP 6 digit atau sebagian nama.
              </p>
            </div>
          ) : (
            results.map((person) => {
              const isAdmin = person.nrp === adminNrp;
              return (
                <button
                  key={person.nrp}
                  type="button"
                  onClick={() => {
                    onSelect?.(person);
                    if (onSelect) onClose();
                  }}
                  className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-black/5 dark:hover:bg-white/5 transition-colors border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <p
                      className="text-sm font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {person.nama}
                    </p>
                    <p
                      className="mt-0.5 text-xs font-mono-tabular flex items-center gap-2"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>NRP {person.nrp}</span>
                      {isAdmin && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: 'var(--accent-gold)' }}>Admin Berita</span>
                        </>
                      )}
                    </p>
                  </div>
                  {onSelect && (
                    <UserCheck
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--accent-gold)' }}
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
