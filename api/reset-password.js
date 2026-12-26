/**
 * Vercel Serverless Function: /api/reset-password
 * Khusus Admin Korps Elektronika TNI AU untuk mereset kata sandi prajurit.
 *
 * Keamanan:
 * - Hanya memakai process.env.SUPABASE_URL & process.env.SUPABASE_SERVICE_ROLE_KEY (server-side only).
 * - Wajib header Authorization: Bearer <access_token> dari Supabase Auth.
 * - Verifikasi token & pastikan user_id pengirim memiliki role = 'admin' di public.profiles.
 * - Tidak pernah menerima atau mengembalikan data email maupun secret key.
 */
import { createClient } from '@supabase/supabase-js';

const ALLOWED_ORIGINS = new Set([
  'https://buku-saku-korps-lek.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'ionic://localhost',
]);

function applyCorsHeaders(req, res) {
  const origin = String(req.headers?.origin || '').trim();
  const isAllowed =
    ALLOWED_ORIGINS.has(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('https://localhost:');

  if (isAllowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://buku-saku-korps-lek.vercel.app');
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function parseRequestBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (typeof body === 'object') return body;
  return null;
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Metode tidak diizinkan. Gunakan POST.',
    });
  }

  const supabaseUrl = String(process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error:
        'Konfigurasi server belum lengkap (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diatur di Vercel).',
    });
  }

  const authHeader = String(req.headers?.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = bearerMatch ? bearerMatch[1].trim() : '';

  if (!accessToken) {
    return res.status(401).json({
      error: 'Sesi login tidak ditemukan. Silakan masuk kembali.',
    });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  // 1. Verifikasi token login pengirim
  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(accessToken);
  if (userErr || !userData?.user?.id) {
    return res.status(401).json({
      error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.',
    });
  }

  // 2. Pastikan pengirim adalah Admin di tabel public.profiles
  const { data: callerProfile, error: callerErr } = await supabaseAdmin
    .from('profiles')
    .select('user_id, role')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (callerErr) {
    return res.status(500).json({
      error: 'Gagal memverifikasi hak akses Admin.',
    });
  }

  if (!callerProfile || callerProfile.role !== 'admin') {
    return res.status(403).json({
      error: 'Hanya Admin yang dapat mereset kata sandi',
    });
  }

  // 3. Validasi input body { nrp, newPassword }
  const payload = parseRequestBody(req.body);
  if (payload === null) {
    return res.status(400).json({
      error: 'Format permintaan JSON tidak valid.',
    });
  }

  const cleanNrp = String(payload.nrp ?? '').trim();
  const newPassword = String(payload.newPassword ?? '');

  if (!/^\d{6}$/.test(cleanNrp)) {
    return res.status(400).json({
      error: 'NRP prajurit harus terdiri dari tepat 6 digit angka.',
    });
  }

  if (newPassword.length < 8) {
    return res.status(400).json({
      error: 'Kata sandi baru minimal 8 karakter.',
    });
  }

  // 4. Cari user_id target di public.profiles berdasarkan NRP
  const { data: targetProfile, error: targetErr } = await supabaseAdmin
    .from('profiles')
    .select('user_id, nrp, full_name')
    .eq('nrp', cleanNrp)
    .maybeSingle();

  if (targetErr) {
    return res.status(500).json({
      error: 'Gagal mencari data NRP di server.',
    });
  }

  if (!targetProfile || !targetProfile.user_id) {
    return res.status(404).json({
      error: 'NRP belum mengaktifkan akun',
    });
  }

  // 5. Update kata sandi memakai Admin Auth API
  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
    targetProfile.user_id,
    { password: newPassword }
  );

  if (updateErr) {
    return res.status(500).json({
      error: updateErr.message || 'Gagal memperbarui kata sandi prajurit.',
    });
  }

  const displayName = targetProfile.full_name
    ? ` (${String(targetProfile.full_name).trim()})`
    : '';

  return res.status(200).json({
    ok: true,
    nrp: cleanNrp,
    message: `Kata sandi untuk NRP ${cleanNrp}${displayName} berhasil direset.`,
  });
}
