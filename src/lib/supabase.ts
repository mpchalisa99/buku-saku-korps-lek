import { createClient, type RealtimeChannel, type Session } from '@supabase/supabase-js';
import type {
  ChatMessage,
  EncryptedPayload,
  NewsCategory,
  NewsItem,
  PersonnelRecord,
} from './types';
import { sanitizePlainText } from './sanitize';

export const SUPABASE_URL = String(
  import.meta.env?.VITE_SUPABASE_URL || 'https://uvszcmeduurrebvwfujo.supabase.co'
).trim();

// Publishable/anon key ONLY (dilindungi RLS di server). Jangan pernah memakai service_role key.
export const SUPABASE_PUBLISHABLE_KEY = String(
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_MhBAAIPdUb04chzqjnhbpQ_BAuLt8m2'
).trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'lek_supabase_auth_v1',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export interface ProfileRow {
  user_id: string;
  nrp: string;
  full_name: string;
  unit: string | null;
  role: 'user' | 'admin';
}

export interface NewsRow {
  id: string;
  title: string;
  category: string;
  body: string;
  author_nrp: string;
  author_name: string;
  pinned: boolean;
  created_at: string;
}

export interface MessageRow {
  id: string;
  room_id: string;
  sender_uid: string | null;
  sender_nrp: string;
  sender_name: string;
  enc_payload: unknown;
  created_at: string;
}

export function nrpToInternalEmail(nrp: string): string {
  const clean = nrp.replace(/\D/g, '').trim();
  return `${clean}@korps-lek.internal`;
}

export function mapNewsRow(row: NewsRow, readIds: Set<string>): NewsItem {
  const validCategories: NewsCategory[] = [
    'INSTRUKSI',
    'OPERASI',
    'PEMELIHARAAN',
    'UMUM',
  ];
  const rawCat = String(row.category || 'UMUM').toUpperCase() as NewsCategory;
  const category = validCategories.includes(rawCat) ? rawCat : 'UMUM';

  return {
    id: String(row.id),
    title: sanitizePlainText(String(row.title || '')),
    category,
    body: String(row.body || ''),
    authorNrp: String(row.author_nrp || ''),
    authorName: sanitizePlainText(String(row.author_name || '')),
    pinned: Boolean(row.pinned),
    createdAt: row.created_at || new Date().toISOString(),
    readBy: readIds.has(String(row.id)) ? ['__self__'] : [],
  };
}

export function parseEncryptedPayload(raw: unknown): EncryptedPayload | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object') return null;
  const rec = obj as Partial<EncryptedPayload>;
  if (
    typeof rec.salt !== 'string' ||
    typeof rec.iv !== 'string' ||
    typeof rec.ciphertext !== 'string'
  ) {
    return null;
  }
  return {
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: typeof rec.iterations === 'number' && rec.iterations > 0 ? rec.iterations : 100000,
    salt: rec.salt,
    iv: rec.iv,
    ciphertext: rec.ciphertext,
  };
}

export function mapMessageRow(row: MessageRow): ChatMessage | null {
  const payload = parseEncryptedPayload(row.enc_payload);
  if (!payload) return null;
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    senderUid: row.sender_uid ? String(row.sender_uid) : undefined,
    senderNrp: String(row.sender_nrp || ''),
    senderName: sanitizePlainText(String(row.sender_name || '')),
    timestamp: row.created_at || new Date().toISOString(),
    payload,
  };
}

export async function signInWithNrp(
  nrp: string,
  password: string
): Promise<Session> {
  const cleanNrp = nrp.replace(/\D/g, '').trim();
  if (!/^\d{6}$/.test(cleanNrp)) {
    throw new Error('NRP harus terdiri dari 6 digit angka.');
  }
  if (!password) {
    throw new Error('Masukkan kata sandi pribadi Anda.');
  }

  const email = nrpToInternalEmail(cleanNrp);
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session) {
    const msg = error?.message?.toLowerCase() ?? '';
    if (msg.includes('invalid login credentials')) {
      throw new Error('NRP atau kata sandi salah. Periksa kembali lalu coba lagi.');
    }
    if (msg.includes('email not confirmed')) {
      throw new Error('Akun belum aktif sepenuhnya. Silakan hubungi admin Korps.');
    }
    if (msg.includes('rate limit') || msg.includes('too many')) {
      throw new Error('Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.');
    }
    if (msg.includes('fetch') || msg.includes('network')) {
      throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
    throw new Error('Gagal masuk. Periksa kembali NRP dan kata sandi Anda.');
  }

  return data.session;
}

export async function signUpWithNrp(
  nrp: string,
  password: string
): Promise<{ session: Session | null; userId: string | null }> {
  const cleanNrp = nrp.replace(/\D/g, '').trim();
  if (!/^\d{6}$/.test(cleanNrp)) {
    throw new Error('NRP harus terdiri dari 6 digit angka.');
  }
  if (password.length < 8) {
    throw new Error('Kata sandi baru minimal 8 karakter.');
  }

  const email = nrpToInternalEmail(cleanNrp);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    const msg = error.message?.toLowerCase() ?? '';
    if (
      msg.includes('already registered') ||
      msg.includes('already exists') ||
      msg.includes('duplicate')
    ) {
      throw new Error('NRP ini sudah aktif sebelumnya. Silakan gunakan tab "Masuk".');
    }
    if (
      msg.includes('not found') ||
      msg.includes('not registered') ||
      msg.includes('personnel') ||
      msg.includes('database error') ||
      msg.includes('violates') ||
      msg.includes('forbidden') ||
      msg.includes('not allowed') ||
      msg.includes('nrp')
    ) {
      throw new Error(
        'Pendaftaran ditolak. Pastikan NRP Anda terdaftar dalam data 4.200 personel Korps Elektronika TNI AU.'
      );
    }
    if (msg.includes('signups not allowed') || msg.includes('disabled')) {
      throw new Error('Pendaftaran akun baru sedang dinonaktifkan oleh administrator.');
    }
    if (msg.includes('password') || msg.includes('weak') || msg.includes('character')) {
      throw new Error(
        'Kata sandi belum memenuhi syarat keamanan. Gunakan minimal 8 karakter kombinasi yang kuat.'
      );
    }
    if (msg.includes('rate limit') || msg.includes('too many')) {
      throw new Error(
        'Terlalu banyak percobaan pendaftaran. Silakan tunggu beberapa menit lalu coba kembali.'
      );
    }
    if (msg.includes('fetch') || msg.includes('network')) {
      throw new Error(
        'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba kembali.'
      );
    }
    throw new Error(
      'Pendaftaran akun belum berhasil. Pastikan NRP terdaftar dan coba beberapa saat lagi.'
    );
  }

  // Supabase returns empty identities array when the account already exists (anti-enumeration mode)
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    throw new Error('NRP ini sudah aktif sebelumnya. Silakan gunakan tab "Masuk".');
  }

  return {
    session: data.session ?? null,
    userId: data.user?.id ?? null,
  };
}

export async function signOutAccount(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export function getResetPasswordEndpoint(): string {
  if (typeof window !== 'undefined') {
    const { hostname, protocol } = window.location;
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      protocol === 'capacitor:' ||
      protocol === 'ionic:'
    ) {
      return 'https://buku-saku-korps-lek.vercel.app/api/reset-password';
    }
  }
  return '/api/reset-password';
}

export async function resetSoldierPasswordByAdmin(
  nrp: string,
  newPassword: string
): Promise<{ message: string; nrp: string }> {
  const cleanNrp = nrp.replace(/\D/g, '').trim();
  if (!/^\d{6}$/.test(cleanNrp)) {
    throw new Error('NRP prajurit harus terdiri dari 6 digit angka.');
  }
  if (newPassword.length < 8) {
    throw new Error('Kata sandi baru minimal 8 karakter.');
  }

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (sessionErr || !accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
  }

  const endpoint = getResetPasswordEndpoint();
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        nrp: cleanNrp,
        newPassword,
      }),
    });
  } catch {
    throw new Error(
      'Tidak dapat menghubungi server reset kata sandi. Periksa koneksi internet Anda.'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Endpoint reset kata sandi hanya aktif di deployment Vercel / APK produksi.'
    );
  }

  const payload = (await res.json()) as {
    ok?: boolean;
    nrp?: string;
    message?: string;
    error?: string;
  };

  if (!res.ok || payload.ok === false) {
    throw new Error(
      payload.error || 'Gagal mereset kata sandi prajurit.'
    );
  }

  return {
    nrp: payload.nrp || cleanNrp,
    message:
      payload.message || `Kata sandi untuk NRP ${cleanNrp} berhasil direset.`,
  };
}

export async function fetchUserProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, nrp, full_name, unit, role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memuat profil prajurit: ${error.message}`);
  }
  if (!data) return null;

  return {
    user_id: String(data.user_id),
    nrp: String(data.nrp || ''),
    full_name: sanitizePlainText(String(data.full_name || '')),
    unit: data.unit ? sanitizePlainText(String(data.unit)) : null,
    role: data.role === 'admin' ? 'admin' : 'user',
  };
}

/**
 * Mengambil seluruh data personel dari Supabase (paginasi per 1.000 baris
 * karena batas default PostgREST adalah 1.000 baris per permintaan).
 * Wajib dipanggil HANYA setelah pengguna berhasil login.
 */
export async function fetchAllPersonnel(): Promise<PersonnelRecord[]> {
  const batchSize = 1000;
  const all: PersonnelRecord[] = [];
  let from = 0;

  while (from < 20000) {
    const { data, error } = await supabase
      .from('personnel')
      .select('nrp, nama')
      .order('nrp', { ascending: true })
      .range(from, from + batchSize - 1);

    if (error) {
      throw new Error(`Gagal memuat direktori personel: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const nrp = String(row.nrp ?? '').trim();
      const nama = sanitizePlainText(String(row.nama ?? '').trim());
      if (nrp) all.push({ nrp, nama });
    }

    if (data.length < batchSize) break;
    from += batchSize;
  }

  return all;
}

export async function fetchNewsFromSupabase(readIds: Set<string>): Promise<NewsItem[]> {
  const { data, error } = await supabase
    .from('news')
    .select('id, title, category, body, author_nrp, author_name, pinned, created_at')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(`Gagal memuat berita Korps: ${error.message}`);
  }
  return (data ?? []).map((row) => mapNewsRow(row as NewsRow, readIds));
}

export async function insertNewsToSupabase(input: {
  title: string;
  category: NewsCategory;
  body: string;
  authorNrp: string;
  authorName: string;
  pinned: boolean;
}): Promise<NewsRow> {
  const { data, error } = await supabase
    .from('news')
    .insert({
      title: sanitizePlainText(input.title),
      category: input.category,
      body: input.body.trim(),
      author_nrp: input.authorNrp,
      author_name: sanitizePlainText(input.authorName),
      pinned: input.pinned,
    })
    .select('id, title, category, body, author_nrp, author_name, pinned, created_at')
    .single();

  if (error || !data) {
    throw new Error(
      error?.message || 'Gagal menerbitkan berita. Pastikan akun memiliki akses Admin.'
    );
  }
  return data as NewsRow;
}

export async function updateNewsPinInSupabase(
  id: string,
  pinned: boolean
): Promise<void> {
  const { error } = await supabase.from('news').update({ pinned }).eq('id', id);
  if (error) {
    throw new Error(
      error.message || 'Gagal memperbarui status sematan berita.'
    );
  }
}

export async function deleteNewsFromSupabase(id: string): Promise<void> {
  const { error } = await supabase.from('news').delete().eq('id', id);
  if (error) {
    throw new Error(
      error.message || 'Gagal menghapus berita. Pastikan akun memiliki akses Admin.'
    );
  }
}

export async function fetchMessagesFromSupabase(): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, room_id, sender_uid, sender_nrp, sender_name, enc_payload, created_at')
    .order('created_at', { ascending: true })
    .limit(500);

  if (error) {
    throw new Error(`Gagal memuat pesan: ${error.message}`);
  }

  const parsed: ChatMessage[] = [];
  for (const row of data ?? []) {
    const mapped = mapMessageRow(row as MessageRow);
    if (mapped) parsed.push(mapped);
  }
  return parsed;
}

export async function insertEncryptedMessageToSupabase(input: {
  roomId: string;
  senderUid: string;
  senderNrp: string;
  senderName: string;
  payload: EncryptedPayload;
}): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      room_id: input.roomId,
      sender_uid: input.senderUid,
      sender_nrp: input.senderNrp,
      sender_name: sanitizePlainText(input.senderName),
      enc_payload: input.payload,
    })
    .select('id, room_id, sender_uid, sender_nrp, sender_name, enc_payload, created_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Gagal mengirim pesan terenkripsi.');
  }

  const mapped = mapMessageRow(data as MessageRow);
  if (!mapped) {
    throw new Error('Payload pesan dari server tidak valid.');
  }
  return mapped;
}

export function subscribeToNewsRealtime(
  onInsertOrUpdate: (row: NewsRow) => void,
  onDelete: (id: string) => void,
  onStatus?: (connected: boolean) => void
): RealtimeChannel {
  const channel = supabase
    .channel('lek-news-realtime')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'news' },
      (payload) => {
        if (payload.new) onInsertOrUpdate(payload.new as NewsRow);
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'news' },
      (payload) => {
        if (payload.new) onInsertOrUpdate(payload.new as NewsRow);
      }
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'news' },
      (payload) => {
        const oldRow = payload.old as { id?: string } | undefined;
        if (oldRow?.id) onDelete(String(oldRow.id));
      }
    )
    .subscribe((status) => {
      onStatus?.(status === 'SUBSCRIBED');
    });

  return channel;
}

export function subscribeToMessagesRealtime(
  onInsert: (msg: ChatMessage) => void,
  onDelete: (id: string) => void,
  onStatus?: (connected: boolean) => void
): RealtimeChannel {
  const channel = supabase
    .channel('lek-messages-realtime')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        if (payload.new) {
          const mapped = mapMessageRow(payload.new as MessageRow);
          if (mapped) onInsert(mapped);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'messages' },
      (payload) => {
        const oldRow = payload.old as { id?: string } | undefined;
        if (oldRow?.id) onDelete(String(oldRow.id));
      }
    )
    .subscribe((status) => {
      onStatus?.(status === 'SUBSCRIBED');
    });

  return channel;
}
