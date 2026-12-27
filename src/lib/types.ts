export type ThemeMode =
  | 'dark'
  | 'light'
  | 'biru-putih'
  | 'merah-muda'
  | 'pink'
  | 'loreng-prima'
  | 'tactical-black';

export type TextScaleMode = 'normal' | 'besar';

export type NavTab =
  | 'beranda'
  | 'kalender'
  | 'catatan'
  | 'berita'
  | 'chat'
  | 'personel'
  | 'keamanan';

export type AgendaCategory = 'LOG' | 'RAPAT' | 'OPS' | 'CATATAN';

export type NewsCategory = 'INSTRUKSI' | 'OPERASI' | 'PEMELIHARAAN' | 'UMUM';

export type RssCategory = 'tniau' | 'tni' | 'global';

export type KanbanStatus = 'RENCANA' | 'PROSES' | 'SELESAI';

export type KanbanPriority = 'TINGGI' | 'SEDANG' | 'RENDAH';

export type SyncProvider = 'broadcast' | 'supabase' | 'firebase';

export type PersonnelTuple = [string, string];

export interface PersonnelRecord {
  nrp: string;
  nama: string;
}

export interface SessionUser {
  userId: string;
  nrp: string;
  nama: string;
  unit?: string;
  role: 'user' | 'admin';
  loggedInAt: string;
}

export interface NewsItem {
  id: string;
  title: string;
  category: NewsCategory;
  body: string;
  authorNrp: string;
  authorName: string;
  createdAt: string;
  pinned: boolean;
  readBy: string[];
}

export interface RssNewsItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  summary: string;
  url: string;
  category: RssCategory;
}

export interface RssCacheEntry {
  fetchedAt: string;
  items: RssNewsItem[];
}

export interface SocialChannel {
  id: string;
  name: string;
  platform: string;
  url: string;
  handle: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface AgendaEntry {
  id: string;
  title: string;
  category: AgendaCategory;
  date: string;
  time?: string;
  content: string;
  tags: string[];
  checklist: ChecklistItem[];
  authorNrp: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedPayload {
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  description: string;
  code: string;
  isDm?: boolean;
  dmTargetNrp?: string;
  dmTargetName?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderUid?: string;
  senderNrp: string;
  senderName: string;
  timestamp: string;
  payload: EncryptedPayload;
}

export interface SecurityLogItem {
  id: string;
  timestamp: string;
  type: 'AUTH' | 'PIN' | 'ADMIN' | 'CRYPTO' | 'BACKUP' | 'SYSTEM';
  severity: 'info' | 'warning' | 'danger';
  actorNrp: string;
  message: string;
}

export interface KanbanTask {
  id: string;
  title: string;
  note: string;
  status: KanbanStatus;
  priority: KanbanPriority;
  dueDate: string;
  createdAt: string;
}

export interface SavedSketch {
  id: string;
  title: string;
  dataUrl: string;
  createdAt: string;
}

export interface PocketRefItem {
  id: string;
  group: 'ALUTSISTA' | 'FREKUENSI' | 'FONETIK' | 'RUMUS' | 'KEAMANAN';
  title: string;
  summary: string;
  details: Array<{ label: string; value: string }>;
}

export interface AppSettings {
  theme: ThemeMode;
  textScale?: TextScaleMode;
  adminNrp: string;
  pinHash: string;
  pinSalt: string;
  pinLength: number; // 4-6 digits
  usingDefaultPin: boolean;
  autoLockMinutes: number; // 0 = disabled
  blurOnHide: boolean;
  failedPinAttempts: number;
  lockoutUntil: number; // epoch ms
  syncProvider: SyncProvider;
  supabaseUrl: string;
  supabaseAnonKey: string;
  firebaseProjectId: string;
  firebaseApiKey: string;
}

export interface SyncEventMessage {
  sourceTabId: string;
  type: 'CHAT_MESSAGE' | 'NEWS_UPDATED' | 'AGENDA_UPDATED';
  timestamp: string;
  data: unknown;
}

export interface BackupEnvelope {
  app: 'buku-agenda-lek';
  version: 2;
  exportedAt: string;
  exportedByNrp: string;
  encrypted: EncryptedPayload;
}

export interface AppDataSnapshot {
  settings: Pick<
    AppSettings,
    'theme' | 'adminNrp' | 'autoLockMinutes' | 'blurOnHide' | 'syncProvider'
  >;
  news: NewsItem[];
  agenda: AgendaEntry[];
  messages: ChatMessage[];
  kanban: KanbanTask[];
  sketches: SavedSketch[];
  refs?: PocketRefItem[];
  socialChannels?: SocialChannel[];
  logs: SecurityLogItem[];
}
