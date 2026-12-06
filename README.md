# Dashboard Eksekutif Kabupaten Hulu Sungai Tengah (HST)

Portal analitik dan pemantauan data pembangunan daerah **Kabupaten Hulu Sungai Tengah (`#HST_MURAKATA`)**, Kalimantan Selatan. Dirancang responsif untuk **tablet pimpinan** (target sentuh ≥ 44 px, navigasi rail/laci) hingga **layar besar ruang kendali (*wall display*)**.

---

## Fitur Utama

- **Beranda Eksekutif:** 8 kartu KPI Indikator Makro (otomatis tersinkron dengan CRUD), 4 Misi Strategis Bupati (RPJMD), Realisasi APBD (Pendapatan & Belanja), Inflasi BPS + modal rincian, Pengaduan Masyarakat 112, Harga Pangan Harian TPID, dan ticker Berita Terkini.
- **8 Indikator Makro — Target vs Realisasi (CRUD):** Visualisasi perbandingan Target & Realisasi per tahun, evaluasi capaian otomatis sesuai arah indikator (*lebih tinggi lebih baik* vs *lebih rendah lebih baik*), serta manajemen data Tambah/Edit/Hapus khusus `Administrator` (tersimpan di Supabase PostgreSQL dengan fallback lokal saat development).
- **Peta Administrasi GIS Resmi (2024):** Lapisan interaktif **11 Kecamatan** dan **161 Desa + 8 Kelurahan (169 wilayah)** dari GeoJSON batas resmi Kabupaten HST (`1.573,41 km²`), lengkap dengan kode Kemendagri, auto-zoom (`fitBounds`), dan pencarian lintas kecamatan & desa.
- **Pemantauan Berita Otomatis:** Tampilan **Thumbnail (Grid)** dan **List** dengan *auto-sync* berkala dari **ANTARA News Kalsel (Rubrik HST)**, **Media Lokal HST/Barabai**, serta opsional **Instagram `@kominfo_hst`**.
- **Modul Pembangunan & Layanan:** 4 Misi Bupati, Data Sektoral OPD, APBD Tahun Berjalan, Harga Pangan & Inflasi TPID, Pengaduan & Layanan Darurat 112, Profil Daerah HST, dan asisten cerdas **MurakataAI**.
- **Autentikasi Aman + Sidik Jari (Passkey):**
  - Cookie sesi `HttpOnly` + `SameSite=Strict` bertanda tangan HMAC-SHA256 (8 jam atau 30 hari dengan opsi *Tetap masuk*), hash password `scrypt`, dan pembatas laju (*rate limiting*).
  - **Login Sidik Jari / Face ID (WebAuthn ES256):** daftarkan perangkat 1x setelah login melalui ikon sidik jari di Navbar, lalu masuk berikutnya cukup dengan sentuhan biometrik (Touch ID, Face ID, Android Fingerprint, Windows Hello).

---

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Frontend | React 18, Vite 6, Tailwind CSS 3, Lucide Icons |
| Visualisasi & Peta | Recharts, Leaflet + React Leaflet |
| Backend Serverless | Vercel Functions (`/api/*`) + dev middleware terpadu di `vite.config.js` |
| Database Produksi | Supabase PostgreSQL (akses server-side via REST + `SUPABASE_SECRET_KEY`) |
| AI Assistant | OpenAI API (`gpt-4o-mini`) via proxy server `/api/chat` |

---

## Struktur Proyek

```text
├── api/
│   ├── _lib/
│   │   ├── auth.js                   # Sesi HMAC, hash scrypt, CSRF origin check, rate limit
│   │   └── indikatorMakroCatalog.js  # Katalog resmi & data awal 8 Indikator Makro
│   ├── berita.js                     # Agregator berita HST (ANTARA Kalsel, Media Lokal, IG)
│   ├── chat.js                       # Proxy MurakataAI (wajib login)
│   ├── indikator-makro.js            # CRUD 8 Indikator Makro (Target & Realisasi)
│   ├── login.js                      # Login password + opsi sesi 30 hari
│   ├── logout.js                     # Hapus cookie sesi
│   ├── passkey.js                    # Registrasi & login Sidik Jari / Face ID (WebAuthn ES256)
│   └── session.js                    # Cek sesi aktif
├── public/
│   ├── geo/                          # GeoJSON ringan (11 kecamatan & 169 desa/kelurahan)
│   └── logo.png
├── scripts/
│   ├── auth-setup.js                 # Generator SESSION_SECRET & AUTH_USERS (scrypt)
│   ├── create_indikator_makro_table.sql # Migrasi SQL tabel 8 Indikator Makro (Supabase)
│   ├── create_passkeys_table.sql     # Migrasi SQL tabel Passkey / Sidik Jari (Supabase)
│   ├── sync-geo.js                   # Konversi GeoJSON dari "Batas Wilayah/" ke public/geo/
│   └── touch-audit.js                # Audit target sentuh ≥ 44px & ukuran teks ≥ 12px
└── src/
    ├── components/                   # Navbar, Sidebar, PasskeyModal, AiCopilotModal, TouchMap, SegmentedControl
    ├── data/                         # dataTahun.js, mockData.js
    ├── lib/                          # useIndikatorMakro.js, useBeritaHst.js, passkeyClient.js
    └── views/                        # Home, DataStrategis, PetaAdministrasi, PemantauanBerita, Apbd, Tpid, Misi1-4, Sektoral, Emergency112, ProfilDaerah, Login
```

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js ≥ 20.12** dan **pnpm**.

1. **Instal dependensi:**
   ```bash
   pnpm install
   ```

2. **Siapkan file `.env`:**
   Salin `.env.example` menjadi `.env`, lalu buat nilai `SESSION_SECRET` dan `AUTH_USERS`:
   ```bash
   cp .env.example .env
   node scripts/auth-setup.js
   ```
   Tempel dua baris output (`SESSION_SECRET=...` dan `AUTH_USERS=...`) ke `.env`.

3. **Jalankan server pengembangan:**
   ```bash
   pnpm dev
   ```
   Buka `http://localhost:3000`. Seluruh endpoint `/api/*` berjalan langsung lewat plugin dev di `vite.config.js` dengan perilaku identik seperti produksi Vercel.

4. **Build produksi:**
   ```bash
   pnpm build
   ```

---

## Panduan Deploy Produksi (Vercel + Supabase)

### 1. Siapkan Tabel Database di Supabase (1x saja)
Buka **Supabase Dashboard → SQL Editor**, lalu jalankan dua skrip berikut:
1. `scripts/create_indikator_makro_table.sql` — membuat tabel `public.indikator_makro_tahunan` beserta data awal 2021–2026 (48 baris).
2. `scripts/create_passkeys_table.sql` — membuat tabel `public.auth_passkeys` untuk menyimpan kunci publik Sidik Jari / Passkey.

### 2. Atur Environment Variables di Vercel
Buka **Vercel → Project → Settings → Environment Variables** (centang **Production**):

| Variabel | Wajib | Keterangan |
|---|---|---|
| `SESSION_SECRET` | Ya | Rahasia penanda tangan sesi (min. 32 karakter, dari `node scripts/auth-setup.js`) |
| `AUTH_USERS` | Ya | JSON array akun hash `scrypt` (`[{"username":...}]` — tempel langsung tanpa tanda kutip pembungkus luar) |
| `SUPABASE_URL` | Ya (CRUD & Passkey) | URL proyek Supabase (`https://xxxx.supabase.co`) |
| `SUPABASE_SECRET_KEY` | Ya (CRUD & Passkey) | Secret / Service Role key Supabase (hanya dipakai server) |
| `OPENAI_API_KEY` | Opsional (AI) | Kunci API OpenAI untuk MurakataAI (tanpa awalan `VITE_`) |
| `INSTAGRAM_USERNAME` | Opsional | Default: `kominfo_hst` |
| `INSTAGRAM_FEED_URL` | Opsional | URL JSON/RSS feed resmi (mis. Behold.so / RSS.app) bila ingin menambah sumber IG di Pemantauan Berita |
| `INSTAGRAM_ACCESS_TOKEN` | Opsional | Alternatif Meta Instagram Graph API (+ `INSTAGRAM_USER_ID`) |

> **Penting:** Setelah menambah atau mengubah Environment Variables di Vercel, lakukan **Deployments → `...` → Redeploy** (atau push commit baru ke GitHub) agar konfigurasi baru aktif.

### 3. Memperbarui Batas Wilayah GeoJSON
Jika file sumber di folder `Batas Wilayah/` (`map.json` atau `desa_hst.geojson`) diperbarui, jalankan:
```bash
node scripts/sync-geo.js
```
Skrip ini akan memperbarui `public/geo/kecamatan_hst.geojson` dan `public/geo/desa_hst.geojson` dengan presisi 5 desimal (~1,1 m), centroid interior, dan bounding box tiap wilayah.

---

## Keamanan
- Jangan pernah meng-commit file `.env` ke Git.
- Seluruh rahasia (`SESSION_SECRET`, `AUTH_USERS`, `OPENAI_API_KEY`, `SUPABASE_SECRET_KEY`) hanya dibaca oleh fungsi server di `/api/*` dan tidak pernah memakai awalan `VITE_`.
- Hak ubah/hapus pada CRUD 8 Indikator Makro hanya diizinkan untuk peran `Administrator`.
