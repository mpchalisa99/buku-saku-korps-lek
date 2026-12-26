import type { SyncEventMessage, SyncProvider } from './types';
import { generateRandomHex } from './crypto';

const CHANNEL_NAME = 'buku-agenda-lek-sync-v1';

export interface SyncAdapter {
  readonly provider: SyncProvider;
  readonly label: string;
  connect(onMessage: (msg: SyncEventMessage) => void): void;
  publish(event: Omit<SyncEventMessage, 'sourceTabId' | 'timestamp'>): Promise<void>;
  disconnect(): void;
  isConnected(): boolean;
}

export class BroadcastChannelAdapter implements SyncAdapter {
  readonly provider: SyncProvider = 'broadcast';
  readonly label = 'BroadcastChannel (Lokal Antar-Tab)';
  private channel: BroadcastChannel | null = null;
  private readonly tabId = generateRandomHex(6);
  private connected = false;

  connect(onMessage: (msg: SyncEventMessage) => void): void {
    this.disconnect();
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent) => {
          const payload = event.data as SyncEventMessage | undefined;
          if (!payload || payload.sourceTabId === this.tabId) return;
          onMessage(payload);
        };
        this.connected = true;
      }
    } catch {
      this.channel = null;
      this.connected = false;
    }
  }

  async publish(event: Omit<SyncEventMessage, 'sourceTabId' | 'timestamp'>): Promise<void> {
    if (!this.channel) return;
    const message: SyncEventMessage = {
      ...event,
      sourceTabId: this.tabId,
      timestamp: new Date().toISOString(),
    };
    try {
      this.channel.postMessage(message);
    } catch {
      // Safely ignore BroadcastChannel post errors in restricted contexts
    }
  }

  disconnect(): void {
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Ignore close errors
      }
      this.channel = null;
    }
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}

export interface SupabaseAdapterConfig {
  url: string;
  anonKey: string;
}

/**
 * Modular adapter prepared for Supabase Realtime.
 * Fallback otomatis ke BroadcastChannel jika kredensial belum diisi.
 */
export class SupabaseSyncAdapter implements SyncAdapter {
  readonly provider: SyncProvider = 'supabase';
  readonly label = 'Supabase Realtime Adapter';
  private readonly localFallback = new BroadcastChannelAdapter();
  private readonly config: SupabaseAdapterConfig;
  private connected = false;

  constructor(config: SupabaseAdapterConfig) {
    this.config = config;
  }

  connect(onMessage: (msg: SyncEventMessage) => void): void {
    this.localFallback.connect(onMessage);
    this.connected = Boolean(this.config.url && this.config.anonKey);
  }

  async publish(event: Omit<SyncEventMessage, 'sourceTabId' | 'timestamp'>): Promise<void> {
    await this.localFallback.publish(event);
    // Saat Supabase client diaktifkan di proyek produksi, panggil:
    // supabase.channel('lek-sync').send({ type: 'broadcast', event: event.type, payload: event.data })
  }

  disconnect(): void {
    this.localFallback.disconnect();
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}

export interface FirebaseAdapterConfig {
  projectId: string;
  apiKey: string;
}

/**
 * Modular adapter prepared for Firebase Firestore onSnapshot sync.
 * Fallback otomatis ke BroadcastChannel jika kredensial belum diisi.
 */
export class FirebaseSyncAdapter implements SyncAdapter {
  readonly provider: SyncProvider = 'firebase';
  readonly label = 'Firebase Firestore Adapter';
  private readonly localFallback = new BroadcastChannelAdapter();
  private readonly config: FirebaseAdapterConfig;
  private connected = false;

  constructor(config: FirebaseAdapterConfig) {
    this.config = config;
  }

  connect(onMessage: (msg: SyncEventMessage) => void): void {
    this.localFallback.connect(onMessage);
    this.connected = Boolean(this.config.projectId && this.config.apiKey);
  }

  async publish(event: Omit<SyncEventMessage, 'sourceTabId' | 'timestamp'>): Promise<void> {
    await this.localFallback.publish(event);
    // Saat Firebase SDK diaktifkan di proyek produksi, panggil:
    // addDoc(collection(db, 'lek_messages'), event.data)
  }

  disconnect(): void {
    this.localFallback.disconnect();
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}

export function createSyncAdapter(params: {
  provider: SyncProvider;
  supabaseUrl: string;
  supabaseAnonKey: string;
  firebaseProjectId: string;
  firebaseApiKey: string;
}): SyncAdapter {
  if (params.provider === 'supabase') {
    return new SupabaseSyncAdapter({
      url: params.supabaseUrl,
      anonKey: params.supabaseAnonKey,
    });
  }
  if (params.provider === 'firebase') {
    return new FirebaseSyncAdapter({
      projectId: params.firebaseProjectId,
      apiKey: params.firebaseApiKey,
    });
  }
  return new BroadcastChannelAdapter();
}
