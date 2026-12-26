import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import type { AgendaCategory, AgendaEntry } from '../lib/types';
import { CATEGORY_COLORS, formatDateID, toLocalDateString } from '../lib/format';

interface KalenderTabProps {
  agenda: AgendaEntry[];
  onOpenAgenda: (id: string) => void;
  onAddAgendaForDate: (date: string) => void;
}

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const LEGEND: Array<{ cat: AgendaCategory; label: string }> = [
  { cat: 'LOG', label: 'LOG' },
  { cat: 'RAPAT', label: 'RAPAT' },
  { cat: 'OPS', label: 'OPS' },
  { cat: 'CATATAN', label: 'CATATAN' },
];

export const KalenderTab: React.FC<KalenderTabProps> = ({
  agenda,
  onOpenAgenda,
  onAddAgendaForDate,
}) => {
  const todayStr = toLocalDateString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  const agendaByDate = useMemo(() => {
    const map = new Map<string, AgendaEntry[]>();
    for (const item of agenda) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [agenda]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewYear, viewMonth, 1));
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ dateStr: string; day: number; inCurrentMonth: boolean }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      cells.push({
        dateStr: toLocalDateString(d),
        day: d.getDate(),
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({
        dateStr: toLocalDateString(d),
        day,
        inCurrentMonth: true,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const needed = 7 - remainder;
      for (let day = 1; day <= needed; day++) {
        const d = new Date(viewYear, viewMonth + 1, day);
        cells.push({
          dateStr: toLocalDateString(d),
          day,
          inCurrentMonth: false,
        });
      }
    }

    return cells;
  }, [viewYear, viewMonth]);

  const selectedEntries = useMemo(() => {
    const list = agendaByDate.get(selectedDate) ?? [];
    return [...list].sort((a, b) => (a.time || '23:59').localeCompare(b.time || '23:59'));
  }, [agendaByDate, selectedDate]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayStr);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            Kalender Agenda
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Terhubung otomatis dengan setiap tanggal &amp; jam pada tab Catatan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddAgendaForDate(selectedDate)}
          className="btn-gold min-h-[44px] px-5 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Agenda</span>
        </button>
      </div>

      {/* Main layout: Calendar + Day Panel side-by-side on desktop, stacked on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Monthly Calendar Grid */}
        <section className="lg:col-span-7 surface-card rounded-2xl p-4 sm:p-6">
          {/* Month Navigation */}
          <div className="flex items-center justify-between gap-2 mb-5">
            <h3
              className="font-display text-2xl sm:text-3xl font-bold capitalize tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              {monthLabel}
            </h3>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Bulan sebelumnya"
                className="min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center active:scale-95 transition"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap active:scale-95 transition"
                style={{
                  borderColor: 'var(--border-accent)',
                  color: 'var(--accent-gold)',
                  backgroundColor: 'var(--accent-gold-soft)',
                }}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Bulan berikutnya"
                className="min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center active:scale-95 transition"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {WEEKDAYS.map((day, i) => (
              <div
                key={day}
                className="text-center text-xs font-semibold py-1.5"
                style={{ color: i === 0 ? 'var(--danger)' : 'var(--text-muted)' }}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const items = agendaByDate.get(cell.dateStr) ?? [];
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;

              // Show distinct category color dots up to 4 per day
              const dotColors: string[] = [];
              for (const entry of items) {
                const col = CATEGORY_COLORS[entry.category];
                if (dotColors.length < 4) {
                  dotColors.push(col);
                }
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.dateStr);
                    if (!cell.inCurrentMonth) {
                      const d = new Date(`${cell.dateStr}T00:00:00`);
                      setViewYear(d.getFullYear());
                      setViewMonth(d.getMonth());
                    }
                  }}
                  aria-label={`${formatDateID(cell.dateStr)}${items.length > 0 ? `, ${items.length} agenda` : ''}`}
                  className="min-h-[48px] sm:min-h-[58px] rounded-xl flex flex-col items-center justify-center gap-1 transition active:scale-95"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-gold)'
                      : cell.inCurrentMonth
                        ? 'var(--bg-elevated)'
                        : 'transparent',
                    border: isToday && !isSelected
                      ? '2px solid var(--calendar-today-ring)'
                      : isSelected
                        ? '2px solid var(--accent-gold)'
                        : '1px solid var(--border-subtle)',
                    opacity: cell.inCurrentMonth || isSelected ? 1 : 0.42,
                    color: isSelected ? 'var(--accent-on-gold)' : 'var(--text-primary)',
                  }}
                >
                  <span className="text-sm font-mono-tabular font-semibold leading-none">
                    {cell.day}
                  </span>
                  <div className="flex items-center justify-center gap-1 h-2">
                    {dotColors.map((col, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: isSelected ? 'var(--accent-on-gold)' : col,
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Color Legend */}
          <div
            className="mt-5 pt-4 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            {LEGEND.map((l) => (
              <span key={l.cat} className="inline-flex items-center gap-1.5 font-mono-tabular">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: CATEGORY_COLORS[l.cat] }}
                  aria-hidden="true"
                />
                <span>{l.label}</span>
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5 ml-auto text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span
                className="w-2.5 h-2.5 rounded-sm border-2"
                style={{ borderColor: 'var(--calendar-today-ring)' }}
                aria-hidden="true"
              />
              Hari Ini
            </span>
          </div>
        </section>

        {/* Selected Day Agenda Panel */}
        <section className="lg:col-span-5 surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div
            className="pb-3.5 border-b flex items-start justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <p className="text-xs font-mono-tabular" style={{ color: 'var(--accent-gold)' }}>
                {selectedDate === todayStr ? 'Hari Ini' : 'Tanggal Terpilih'}
              </p>
              <h3
                className="font-display text-2xl font-bold tracking-wide mt-0.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Agenda · {formatDateID(selectedDate)}
              </h3>
            </div>
            <span
              className="text-xs font-mono-tabular mt-1 shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              {selectedEntries.length} item
            </span>
          </div>

          {selectedEntries.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
              >
                <CalendarIcon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Belum ada agenda pada tanggal ini
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Tambahkan jadwal rapat, log tugas, atau catatan baru agar tercatat di kalender.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedEntries.map((entry) => {
                const done = entry.checklist.filter((c) => c.done).length;
                const total = entry.checklist.length;
                const col = CATEGORY_COLORS[entry.category];

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onOpenAgenda(entry.id)}
                    className="surface-elevated w-full rounded-xl p-4 text-left hover:border-[var(--border-accent)] active:scale-[0.99] transition space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className="font-mono-tabular font-semibold inline-flex items-center gap-1.5"
                        style={{ color: col }}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: col }}
                          aria-hidden="true"
                        />
                        {entry.category}
                      </span>
                      <span
                        className="font-mono-tabular inline-flex items-center gap-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Clock className="w-3 h-3" />
                        {entry.time ? `${entry.time} WIB` : 'Tanpa jam'}
                      </span>
                    </div>

                    <p
                      className="text-sm font-semibold leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {entry.title}
                    </p>

                    {entry.content && (
                      <p
                        className="text-xs line-clamp-2 leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {entry.content}
                      </p>
                    )}

                    <div
                      className="pt-1 flex items-center justify-between text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {total > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            style={{ color: done === total ? 'var(--success)' : 'var(--accent-gold)' }}
                          />
                          {done}/{total} checklist
                        </span>
                      ) : (
                        <span>Buka untuk mengedit</span>
                      )}
                      <span
                        className="inline-flex items-center gap-1 font-medium"
                        style={{ color: 'var(--accent-gold)' }}
                      >
                        Edit
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => onAddAgendaForDate(selectedDate)}
            className="btn-gold w-full min-h-[46px] px-4 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Agenda di Tanggal Ini</span>
          </button>
        </section>
      </div>
    </div>
  );
};
