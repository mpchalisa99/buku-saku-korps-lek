import type {
  AgendaEntry,
  AppSettings,
  ChatMessage,
  ChatRoom,
  KanbanTask,
  NewsItem,
  PocketRefItem,
  RssCacheEntry,
  RssCategory,
  SavedSketch,
  SecurityLogItem,
  SessionUser,
  SocialChannel,
  TextScaleMode,
} from './types';
import { createId, generateRandomHex } from './crypto';
import { sanitizeHttpUrl } from './sanitize';

export const STORAGE_KEYS = {
  SESSION: 'lek_session_v2',
  SETTINGS: 'lek_settings_v2',
  NEWS: 'lek_news_v2',
  AGENDA: 'lek_agenda_v2',
  MESSAGES: 'lek_messages_v2',
  DM_ROOMS: 'lek_dm_rooms_v2',
  KANBAN: 'lek_kanban_v2',
  SKETCHES: 'lek_sketches_v2',
  REFS: 'lek_refs_v2',
  SOCIAL: 'lek_social_v2',
  RSS_CACHE: 'lek_rss_cache_v2',
  LOGS: 'lek_security_logs_v2',
  NEWS_READ_IDS: 'lek_news_read_v2',
  ROOM_KEYS_SESSION: 'lek_room_keys_session_v2',
  TEXT_SCALE: 'lek_text_scale_v1',
} as const;

export const DEFAULT_ADMIN_NRP = '526316';
// Nilai awal internal hanya untuk hash pertama kali; tidak pernah ditampilkan di antarmuka.
export const INITIAL_BOOT_PIN = '1234';
export const DEFAULT_ROOM_PASSPHRASE = 'SWA-BHUWANA-PAKSA-2026';

export const CHAT_ROOMS: ChatRoom[] = [
  {
    id: 'komando',
    name: 'Ruang Komando Lek',
    description: 'Koordinasi komando & arahan operasional.',
    code: 'CMD-01',
  },
  {
    id: 'radar',
    name: 'Jaring Radar & Hanud',
    description: 'Koordinasi kesiapan radar & tautan data.',
    code: 'RDR-02',
  },
  {
    id: 'harlek',
    name: 'Teknis & Harlek',
    description: 'Diskusi pemeliharaan & peralatan lapangan.',
    code: 'TEK-03',
  },
  {
    id: 'umum',
    name: 'Silaturahmi Korps',
    description: 'Komunikasi harian antar-prajurit Elektronika.',
    code: 'GEN-04',
  },
];

export const OFFICIAL_SOCIAL_CHANNELS: SocialChannel[] = [
  {
    id: 'soc-web',
    name: 'Website Resmi TNI AU',
    platform: 'Website',
    url: 'https://tni-au.mil.id',
    handle: 'tni-au.mil.id',
  },
  {
    id: 'soc-ig',
    name: 'Instagram Militer Udara',
    platform: 'Instagram',
    url: 'https://www.instagram.com/militer.udara/',
    handle: '@militer.udara',
  },
  {
    id: 'soc-x',
    name: 'X / Twitter TNI AU',
    platform: 'X',
    url: 'https://x.com/_TNIAU',
    handle: '@_TNIAU',
  },
  {
    id: 'soc-yt',
    name: 'YouTube Dispenau',
    platform: 'YouTube',
    url: 'https://www.youtube.com/@tniau_official',
    handle: '@tniau_official',
  },
];

export function safeStorageGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeStorageSet<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(key: string): boolean {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeSessionGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSessionSet<T>(key: string, value: T): boolean {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function isCloudSyncConfigured(settings: AppSettings): boolean {
  const envSupabaseUrl = String(import.meta.env?.VITE_SUPABASE_URL ?? '').trim();
  const envSupabaseKey = String(import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return Boolean(
    (settings.supabaseUrl.trim() || envSupabaseUrl || 'https://uvszcmeduurrebvwfujo.supabase.co') &&
      (settings.supabaseAnonKey.trim() || envSupabaseKey || 'sb_publishable_MhBAAIPdUb04chzqjnhbpQ_BAuLt8m2')
  );
}

export function getInitialSettings(): AppSettings {
  return {
    theme: 'dark',
    textScale: 'besar',
    adminNrp: DEFAULT_ADMIN_NRP,
    pinHash: '',
    pinSalt: generateRandomHex(16),
    pinLength: 4,
    usingDefaultPin: true,
    autoLockMinutes: 5,
    blurOnHide: false,
    failedPinAttempts: 0,
    lockoutUntil: 0,
    syncProvider: 'supabase',
    supabaseUrl: String(import.meta.env?.VITE_SUPABASE_URL ?? ''),
    supabaseAnonKey: String(import.meta.env?.VITE_SUPABASE_ANON_KEY ?? ''),
    firebaseProjectId: String(import.meta.env?.VITE_FIREBASE_PROJECT_ID ?? ''),
    firebaseApiKey: String(import.meta.env?.VITE_FIREBASE_API_KEY ?? ''),
  };
}

export function loadTextScale(): TextScaleMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEXT_SCALE);
    if (raw === 'normal' || raw === 'besar') return raw;
    return 'besar';
  } catch {
    return 'besar';
  }
}

export function saveTextScale(mode: TextScaleMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.TEXT_SCALE, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadSession(): SessionUser | null {
  return safeStorageGet<SessionUser | null>(STORAGE_KEYS.SESSION, null);
}

export function saveSession(user: SessionUser | null): void {
  if (user) {
    safeStorageSet(STORAGE_KEYS.SESSION, user);
  } else {
    safeStorageRemove(STORAGE_KEYS.SESSION);
  }
}

export function loadNews(): NewsItem[] {
  const stored = safeStorageGet<NewsItem[]>(STORAGE_KEYS.NEWS, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadNewsReadIds(): Set<string> {
  const stored = safeStorageGet<string[]>(STORAGE_KEYS.NEWS_READ_IDS, []);
  return new Set(Array.isArray(stored) ? stored.map(String) : []);
}

export function saveNewsReadIds(ids: Set<string>): void {
  safeStorageSet(STORAGE_KEYS.NEWS_READ_IDS, Array.from(ids));
}

export function loadAgenda(): AgendaEntry[] {
  const stored = safeStorageGet<AgendaEntry[]>(STORAGE_KEYS.AGENDA, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadMessages(): ChatMessage[] {
  const stored = safeStorageGet<ChatMessage[]>(STORAGE_KEYS.MESSAGES, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadDmRooms(): ChatRoom[] {
  const stored = safeStorageGet<ChatRoom[]>(STORAGE_KEYS.DM_ROOMS, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadKanban(): KanbanTask[] {
  const stored = safeStorageGet<KanbanTask[]>(STORAGE_KEYS.KANBAN, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadSketches(): SavedSketch[] {
  const stored = safeStorageGet<SavedSketch[]>(STORAGE_KEYS.SKETCHES, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadRefs(): PocketRefItem[] {
  const stored = safeStorageGet<PocketRefItem[]>(STORAGE_KEYS.REFS, []);
  return Array.isArray(stored) ? stored : [];
}

export function loadSocialChannels(): SocialChannel[] {
  const stored = safeStorageGet<SocialChannel[] | null>(STORAGE_KEYS.SOCIAL, null);
  if (stored === null) {
    return OFFICIAL_SOCIAL_CHANNELS;
  }
  if (!Array.isArray(stored)) return OFFICIAL_SOCIAL_CHANNELS;
  return stored.filter((ch) => Boolean(sanitizeHttpUrl(ch.url)));
}

export function loadRssCache(): Partial<Record<RssCategory, RssCacheEntry>> {
  const stored = safeStorageGet<Partial<Record<RssCategory, RssCacheEntry>>>(
    STORAGE_KEYS.RSS_CACHE,
    {}
  );
  return stored && typeof stored === 'object' ? stored : {};
}

export function saveRssCache(
  category: RssCategory,
  entry: RssCacheEntry
): Partial<Record<RssCategory, RssCacheEntry>> {
  const current = loadRssCache();
  const next = { ...current, [category]: entry };
  safeStorageSet(STORAGE_KEYS.RSS_CACHE, next);
  return next;
}

export function loadSecurityLogs(): SecurityLogItem[] {
  const stored = safeStorageGet<SecurityLogItem[]>(STORAGE_KEYS.LOGS, []);
  return Array.isArray(stored) ? stored : [];
}

export function appendSecurityLog(
  logs: SecurityLogItem[],
  entry: Omit<SecurityLogItem, 'id' | 'timestamp'>
): SecurityLogItem[] {
  const item: SecurityLogItem = {
    id: createId('log'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const next = [item, ...logs].slice(0, 200);
  safeStorageSet(STORAGE_KEYS.LOGS, next);
  return next;
}
