# Buku Agenda Prajurit Korps Elektronika TNI AU

Aplikasi **Progressive Web App (PWA)** dan siap di-build menjadi **Android APK (Capacitor)** yang terhubung penuh ke **Supabase Auth, PostgreSQL RLS, dan Realtime** dengan enkripsi pesan sisi klien **AES-256-GCM** (Web Crypto API, PBKDF2 SHA-256 100.000 iterasi, salt & IV acak).

## Fitur Utama Produksi

- **Login Aman (Supabase Auth)**: Masuk menggunakan **NRP + Kata Sandi pribadi** (`<nrp>@korps-lek.internal`). Profil & peran (`user` / `admin`) diambil dari `public.profiles`.
- **Direktori 4.200 Personel Terlindungi**: File statis `personnel.json` telah dihapus dari aplikasi/APK. Daftar personel hanya diambil dari tabel Supabase `public.personnel` **setelah** login berhasil (paginasi otomatis per 1.000 baris).
- **7 Pilihan Tema Warna**: Gelap Dirgantara, Kertas Krem, Biru + Putih, Merah Muda + Putih, Pink, Loreng Prima, dan Tactical Black.
- **Beranda & Kalender Interaktif**: Tulis catatan cepat, jadwal agenda harian, tampilan bulanan interaktif, serta pintasan catatan.
- **Catatan / Buku Dinas**: Pembatas `LOG / RAPAT / OPS / CATATAN`, checklist + progress bar, tag, tautan `[[...]]`, Salin Format WA, Kirim ke Pesan, dan Cetak/PDF.
- **Berita Korps (Realtime & RBAC)** + **Berita Umum & Dunia (RSS `/api/news`)**: Berita resmi Korps disinkronkan real-time ke `public.news` (khusus peran `admin` yang dapat menerbitkan, menyematkan, dan menghapus). Berita publik TNI AU, TNI, dan militer dunia diambil lewat Vercel Serverless Function `/api/news` dengan cache offline.
- **Pesan Terenkripsi AES-256-GCM (Realtime)**: Pesan dienkripsi di perangkat sebelum disimpan ke `public.messages.enc_payload` dan disinkronkan real-time lewat Supabase Realtime. Mendukung ruang grup dan pesan langsung (DM).
- **Keamanan Perangkat**: PIN Vault 4–6 digit (jeda 30 detik setelah 5x salah), Kunci Otomatis, Mode Privasi/Blur Layar, Cadangan & Pemulihan JSON terenkripsi AES-256-GCM, Log Aktivitas Keamanan, Kanban Tugas, Sketsa Taktis, dan Kartu Referensi pribadi.

## Konfigurasi Supabase

Aplikasi hanya menggunakan **Project URL** dan **Publishable Key** (dilindungi Row Level Security di server). **Jangan pernah** menaruh `service_role` atau secret key di frontend/APK.

Tabel di schema `public`:
- `public.profiles` (`user_id`, `nrp`, `full_name`, `unit`, `role`)
- `public.personnel` (`nrp`, `nama`)
- `public.news` (`id`, `title`, `category`, `body`, `author_nrp`, `author_name`, `pinned`, `created_at`) — Realtime aktif
- `public.messages` (`id`, `room_id`, `sender_uid`, `sender_nrp`, `sender_name`, `enc_payload`, `created_at`) — Realtime aktif

## Panduan Singkat: GitHub → Vercel → Android APK

### 1. Unggah ke GitHub
```bash
git init
git add .
git commit -m "Production Supabase release Buku Agenda Lek"
git branch -M main
git remote add origin https://github.com/USERNAME/buku-agenda-lek.git
git push -u origin main
```

### 2. Deploy ke Vercel
1. Masuk ke [vercel.com](https://vercel.com) → **Add New Project**.
2. Impor repository GitHub `buku-agenda-lek`.
3. (Opsional) Tambahkan Environment Variables di Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Vercel otomatis memakai `vercel.json`:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
5. Klik **Deploy**. Serverless Function `/api/news`, header keamanan HTTP (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`), dan Service Worker otomatis aktif.

### 3. Build Android APK (GitHub Actions)
1. Buka repository di GitHub → tab **Actions**.
2. Workflow **Build Android APK (Capacitor)** berjalan otomatis pada setiap `push` ke branch `main`/`master` atau dapat dijalankan manual melalui **Run workflow**.
3. Setelah selesai, unduh APK di bagian **Artifacts** → **`buku-agenda-lek-debug-apk`** (`app-debug.apk`).
