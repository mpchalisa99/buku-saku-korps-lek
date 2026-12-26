import type { PersonnelRecord } from './types';

/**
 * RFC-4180 compliant CSV parser that accurately handles quoted commas
 * such as: 513140,"Ir. Teguh Darmawan, M.T."
 */
export function parsePersonnelCsv(csvText: string): PersonnelRecord[] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/);
  const rows: PersonnelRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.trim()) continue;

    const cols: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '"') {
        if (inQuotes && line[j + 1] === '"') {
          current += '"';
          j++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current);

    if (cols.length >= 2) {
      const nrp = cols[0].trim();
      const nama = cols[1].trim();
      if (nrp) rows.push({ nrp, nama });
    }
  }
  return rows;
}

export function lookupPersonnelByNrp(
  list: PersonnelRecord[],
  nrp: string
): PersonnelRecord | null {
  const clean = nrp.trim();
  if (!clean) return null;
  const found = list.find((p) => p.nrp === clean);
  return found ?? null;
}

export function searchPersonnel(
  list: PersonnelRecord[],
  query: string,
  limit = 60
): PersonnelRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return list.slice(0, limit);

  const exactMatches: PersonnelRecord[] = [];
  const prefixMatches: PersonnelRecord[] = [];
  const substringMatches: PersonnelRecord[] = [];

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const nrpLower = p.nrp.toLowerCase();
    const namaLower = p.nama.toLowerCase();

    if (nrpLower === q) {
      exactMatches.push(p);
    } else if (nrpLower.startsWith(q) || namaLower.startsWith(q)) {
      prefixMatches.push(p);
    } else if (nrpLower.includes(q) || namaLower.includes(q)) {
      substringMatches.push(p);
    }

    if (exactMatches.length + prefixMatches.length + substringMatches.length >= limit * 2) {
      break;
    }
  }

  return [...exactMatches, ...prefixMatches, ...substringMatches].slice(0, limit);
}

export type PersonnelSortKey = 'nrp-asc' | 'nrp-desc' | 'nama-asc' | 'nama-desc';

export function filterAndSortPersonnel(
  list: PersonnelRecord[],
  query: string,
  sortKey: PersonnelSortKey
): PersonnelRecord[] {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? list.filter(
        (p) =>
          p.nrp.toLowerCase().includes(q) || p.nama.toLowerCase().includes(q)
      )
    : list;

  return [...filtered].sort((a, b) => {
    switch (sortKey) {
      case 'nrp-desc':
        return b.nrp.localeCompare(a.nrp, undefined, { numeric: true });
      case 'nama-asc':
        return a.nama.localeCompare(b.nama, 'id-ID');
      case 'nama-desc':
        return b.nama.localeCompare(a.nama, 'id-ID');
      case 'nrp-asc':
      default:
        return a.nrp.localeCompare(b.nrp, undefined, { numeric: true });
    }
  });
}

export function buildDmRoomId(nrpA: string, nrpB: string): string {
  const pair = [nrpA.trim(), nrpB.trim()].sort();
  return `dm-${pair[0]}-${pair[1]}`;
}
