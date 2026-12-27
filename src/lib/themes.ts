import type { TextScaleMode, ThemeMode } from './types';

export interface ThemeDefinition {
  id: ThemeMode;
  name: string;
  subtitle: string;
  isDark: boolean;
  metaColor: string;
  swatches: [string, string, string];
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'dark',
    name: 'Gelap Dirgantara',
    subtitle: 'Bawaan · Biru Malam & Emas',
    isDark: true,
    metaColor: '#0d1f3c',
    swatches: ['#0d1f3c', '#132a4f', '#d4af37'],
  },
  {
    id: 'light',
    name: 'Kertas Krem',
    subtitle: 'Bawaan · Terang & Nyaman Baca',
    isDark: false,
    metaColor: '#f7f3e9',
    swatches: ['#f7f3e9', '#efe8d8', '#9f7b18'],
  },
  {
    id: 'biru-putih',
    name: 'Biru + Putih',
    subtitle: 'Biru Tua & Aksen Biru Muda',
    isDark: true,
    metaColor: '#0F2B5B',
    swatches: ['#0F2B5B', '#1E5AA8', '#7FB3E8'],
  },
  {
    id: 'merah-muda',
    name: 'Merah Muda + Putih',
    subtitle: 'Pink Lembut & Putih Bersih',
    isDark: false,
    metaColor: '#FCE4EC',
    swatches: ['#FCE4EC', '#FFFFFF', '#D988A8'],
  },
  {
    id: 'pink',
    name: 'Pink',
    subtitle: 'Pink Gelap & Pink Terang',
    isDark: true,
    metaColor: '#C92A63',
    swatches: ['#C92A63', '#FF4F8B', '#FF7AA8'],
  },
  {
    id: 'loreng-prima',
    name: 'Loreng Prima',
    subtitle: 'Hitam & Sage Green Militer',
    isDark: true,
    metaColor: '#1A1A1A',
    swatches: ['#1A1A1A', '#4A5240', '#A8B094'],
  },
  {
    id: 'tactical-black',
    name: 'Tactical Black',
    subtitle: 'Hitam Pekat & Abu Perak',
    isDark: true,
    metaColor: '#0A0A0A',
    swatches: ['#0A0A0A', '#1C1C1C', '#7A8468'],
  },
];

export function getThemeDef(id: ThemeMode): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function applyThemeToDocument(id: ThemeMode): void {
  const def = getThemeDef(id);
  const root = document.documentElement;
  root.setAttribute('data-theme', def.id);
  if (def.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', def.metaColor);
  }
}

export function applyTextScaleToDocument(scale: TextScaleMode): void {
  document.documentElement.setAttribute('data-text-scale', scale);
}
