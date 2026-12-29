import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Home, Calendar, NotebookPen, Newspaper, MessageSquareLock } from 'lucide-react';
import type { NavTab } from '../lib/types';

export const CORE_TABS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'kalender', label: 'Kalender', icon: Calendar },
  { id: 'catatan', label: 'Catatan', icon: NotebookPen },
  { id: 'berita', label: 'Berita', icon: Newspaper },
  { id: 'chat', label: 'Pesan', icon: MessageSquareLock },
];

interface PhysicalAgendaBookLayoutProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab, dir?: 'next' | 'prev') => void;
  pageDirection: 'next' | 'prev';
  children: React.ReactNode;
}

export const PhysicalAgendaBookLayout: React.FC<PhysicalAgendaBookLayoutProps> = ({
  activeTab,
  onTabChange,
  pageDirection,
  children,
}) => {
  const currentIndex = CORE_TABS.findIndex((t) => t.id === activeTab);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, button, [data-no-swipe], a, canvas, .no-swipe')) {
      touchStartX.current = 0;
      return;
    }
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartX.current) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    const dt = Date.now() - touchStartTime.current;
    touchStartX.current = 0;

    if (dt > 800) return;

    if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.8) {
      if (currentIndex === -1) return;
      if (dx < 0 && currentIndex < CORE_TABS.length - 1) {
        onTabChange(CORE_TABS[currentIndex + 1].id, 'next');
      } else if (dx > 0 && currentIndex > 0) {
        onTabChange(CORE_TABS[currentIndex - 1].id, 'prev');
      }
    }
  };

  const prevTab = currentIndex > 0 ? CORE_TABS[currentIndex - 1] : null;
  const nextTab = currentIndex < CORE_TABS.length - 1 ? CORE_TABS[currentIndex + 1] : null;

  return (
    <div
      className="agenda-desk-cover-bg p-3 sm:p-6 lg:p-8 rounded-2xl shadow-2xl transition-all duration-300 relative"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Physical Agenda Paper Sheet with 3D Page Turn Animation */}
      <div
        key={activeTab}
        className={`agenda-paper-sheet rounded-xl p-4 sm:p-6 lg:p-8 relative ${
          pageDirection === 'next' ? 'page-turn-next' : 'page-turn-prev'
        }`}
      >
        {/* Bookmark Ribbon */}
        <div className="agenda-ribbon" aria-hidden="true" />

        {/* Spine Crease Center Shadow for Wide Screens */}
        <div
          className="absolute inset-y-4 left-1/2 w-8 -translate-x-1/2 pointer-events-none hidden lg:block"
          style={{
            background:
              'linear-gradient(to right, transparent, rgba(0,0,0,0.035) 48%, rgba(0,0,0,0.06) 50%, rgba(0,0,0,0.035) 52%, transparent)',
            borderRadius: '999px',
          }}
          aria-hidden="true"
        />

        {/* Main Tab Content */}
        <div className="relative z-10">{children}</div>

        {/* Bottom Agenda Sheet Pagination Navigation */}
        {currentIndex !== -1 && (
          <div className="no-print mt-10 pt-6 border-t border-[var(--paper-border)] flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
            {/* Previous Page Button */}
            <button
              type="button"
              onClick={() => prevTab && onTabChange(prevTab.id, 'prev')}
              disabled={!prevTab}
              className="agenda-paper-btn min-h-[44px] px-4 rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 transition disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: prevTab ? 'var(--paper-accent)' : 'transparent', color: prevTab ? 'var(--paper-on-accent)' : 'var(--paper-ink-muted)', border: prevTab ? 'none' : '1px solid var(--paper-border)' }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{prevTab ? `< ${prevTab.label}` : 'Awal Buku'}</span>
            </button>

            {/* Page Dot Indicators */}
            <div className="flex items-center gap-2">
              {CORE_TABS.map((tab, idx) => {
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id, idx > currentIndex ? 'next' : 'prev')}
                    aria-label={`Buka halaman ${tab.label}`}
                    className={`transition-all rounded-full ${
                      isActive ? 'w-6 h-2 bg-[var(--paper-accent)]' : 'w-2 h-2 bg-[var(--paper-border)] hover:bg-[var(--paper-accent)]/50'
                    }`}
                  />
                );
              })}
            </div>

            {/* Next Page Button */}
            <button
              type="button"
              onClick={() => nextTab && onTabChange(nextTab.id, 'next')}
              disabled={!nextTab}
              className="agenda-paper-btn min-h-[44px] px-4 rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 transition disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: nextTab ? 'var(--paper-accent)' : 'transparent', color: nextTab ? 'var(--paper-on-accent)' : 'var(--paper-ink-muted)', border: nextTab ? 'none' : '1px solid var(--paper-border)' }}
            >
              <span>{nextTab ? `${nextTab.label} >` : 'Akhir Buku'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
