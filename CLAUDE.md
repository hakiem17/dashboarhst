# Dashboard Satu Data Kabupaten Hulu Sungai Tengah (HST)

Dashboard data daerah untuk Pemkab HST (Diskominfo SP). Paket npm: `satu-data-hulu-sungai-tengah`. Repo: `hakiem17/dashboarhst`.

## Stack
- Vite 6 + React 18 (JavaScript/JSX, tanpa TypeScript), Tailwind CSS 3
- Database produksi: Supabase PostgreSQL (akses server-side via REST + `SUPABASE_SECRET_KEY`, tanpa SDK klien di frontend)
- Peta: Leaflet + react-leaflet (GeoJSON statis di `public/geo/`). Grafik: Recharts. Ikon: lucide-react
- Deploy: Vercel (`vercel.json` me-rewrite `/api/*` ke serverless function, sisanya ke `index.html`; `.vercelignore` mengecualikan berkas mentah & dev)

## Perintah
Package manager: **pnpm** (ada `pnpm-lock.yaml`).
- `pnpm dev` : server dev (port 3000, lihat `.claude/launch.json`)
- `pnpm build` : build produksi ke `dist/`
- `pnpm lint` : ESLint, `--max-warnings 0`
- `pnpm preview` : pratinjau hasil build
- `node scripts/auth-setup.js` : membuat `SESSION_SECRET` dan `AUTH_USERS` (hash scrypt)
- `node scripts/sync-geo.js` : mengonversi GeoJSON di `Batas Wilayah/` menjadi aset ringan di `public/geo/`

## Struktur
- `src/App.jsx` : state global (tab aktif, dark mode, tahun aktif, user) dan lazy-loaded views
- `src/views/` : Home, PetaAdministrasi, DataStrategis (8 Indikator Makro + CRUD), PemantauanBerita, Apbd, Emergency112, ProfilDaerah, Sektoral, Tpid, Misi1-4, Login
- `src/components/` : Navbar, Sidebar, AiCopilotModal, PasskeyModal, SegmentedControl, TouchMap
- `src/lib/` : `useIndikatorMakro.js`, `useBeritaHst.js`, `passkeyClient.js`
- `src/data/` : `dataTahun.js`, `mockData.js`
- `public/geo/` : `kecamatan_hst.geojson` (11 kecamatan) dan `desa_hst.geojson` (169 desa/kelurahan)
- `api/` : serverless function Vercel:
  - `login.js`, `logout.js`, `session.js` (cookie sesi HttpOnly bertanda tangan HMAC, 8 jam / 30 hari)
  - `passkey.js` (WebAuthn ES256 Sidik Jari / Face ID; Supabase + fallback `data/passkeys.json`)
  - `indikator-makro.js` (CRUD 8 Indikator Makro Target & Realisasi; RBAC Administrator; Supabase + fallback `data/indikator-makro.json`)
  - `berita.js` (agregator berita HST: ANTARA Kalsel, Bing News lokal, & opsional IG `@kominfo_hst`)
  - `chat.js` (proxy OpenAI, wajib login, dibatasi laju)
  - `_lib/auth.js`, `_lib/indikatorMakroCatalog.js`
- `vite.config.js` : plugin dev yang menjalankan fungsi `api/*` yang sama saat `pnpm dev` (memakai `parseEnv` tanpa ekspansi `$`)
- `scripts/` : `auth-setup.js`, `sync-geo.js`, `touch-audit.js`, `create_indikator_makro_table.sql`, `create_passkeys_table.sql`

## Environment (`.env`, tidak di-commit)
`SESSION_SECRET`, `AUTH_USERS`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `OPENAI_API_KEY`, dan opsional `INSTAGRAM_USERNAME`, `INSTAGRAM_FEED_URL` / `INSTAGRAM_ACCESS_TOKEN`. Contoh ada di `.env.example`; isi yang sama harus diset di Environment Variables Vercel.
Jangan membaca, mencetak, atau meng-commit isi `.env`.

## Aturan kerja
- Bahasa UI dan teks: Bahasa Indonesia. Pertahankan gaya komponen yang sudah ada (Tailwind, dukungan dark mode, target sentuh ≥ 44px, teks ≥ 12px).
- Setiap view menerima `darkMode`; pastikan warna teks tetap terbaca di mode gelap dan terang.
- Jangan edit `dist/` atau `node_modules/` secara manual.
- Jalankan `pnpm build` sebelum menyatakan perubahan selesai.
- Commit dengan format `feat:`, `fix:`, `refactor:`, `style:`, `docs:` seperti riwayat git yang ada.

## Catatan
- Login diperiksa server (`/api/session`). Tanpa `SESSION_SECRET` dan `AUTH_USERS` login ditolak (503). Jangan menaruh kredensial atau rahasia di kode klien.
- `.env` pernah ter-commit di riwayat git lama (`de846ca`, `fb9b536`): kunci lama yang ada di riwayat tersebut dianggap bocor dan harus dirotasi.
