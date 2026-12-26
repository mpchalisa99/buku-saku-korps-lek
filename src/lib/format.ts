import type { AgendaEntry } from './types';

export function formatDateTimeID(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function formatDateID(isoOrDate: string): string {
  try {
    const d = new Date(isoOrDate.includes('T') ? isoOrDate : `${isoOrDate}T00:00:00`);
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return isoOrDate;
  }
}

export function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const CATEGORY_COLORS: Record<AgendaEntry['category'], string> = {
  LOG: '#d4af37',
  RAPAT: '#f59e0b',
  OPS: '#38bdf8',
  CATATAN: '#22c55e',
};

export function formatWhatsAppAgenda(entry: AgendaEntry): string {
  const doneCount = entry.checklist.filter((c) => c.done).length;
  const totalCount = entry.checklist.length;
  const datePart = `${formatDateID(entry.date)}${entry.time ? ` · ${entry.time} WIB` : ''}`;
  const lines: string[] = [
    `*BUKU AGENDA LEK — ${entry.category}*`,
    `*${entry.title}*`,
    `Tanggal: ${datePart}`,
    `Pencatat: ${entry.authorName} (NRP ${entry.authorNrp})`,
    '',
    entry.content.trim(),
  ];

  if (totalCount > 0) {
    lines.push('');
    lines.push(`*Checklist (${doneCount}/${totalCount}):*`);
    for (const item of entry.checklist) {
      lines.push(`${item.done ? '[x]' : '[ ]'} ${item.text}`);
    }
  }

  if (entry.tags.length > 0) {
    lines.push('');
    lines.push(`Tag: ${entry.tags.map((t) => `#${t}`).join(' ')}`);
  }

  return lines.join('\n');
}

export function extractWikiLinks(content: string): string[] {
  const regex = /\[\[([^\]]+)\]\]/g;
  const found: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const val = match[1].trim();
    if (val && !found.includes(val)) {
      found.push(val);
    }
  }
  return found;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
