# Dashboard Satu Data Kabupaten Hulu Sungai Tengah (HST)

Dashboard data daerah untuk Pemkab HST (Diskominfo SP). Paket npm: `satu-data-hulu-sungai-tengah`. Repo: `hakiem17/dashboarhst`.

## Stack
- Vite 6 + React 18 (JavaScript/JSX, tanpa TypeScript), Tailwind CSS 3
- Supabase (`@supabase/supabase-js`) sebagai database; klien ada di `src/lib/supabaseClient.js`
- Peta: Leaflet + react-leaflet. Grafik: Recharts. Ikon: lucide-react. Ekspor Excel: xlsx
- Deploy: Vercel (`vercel.json` me-rewrite `/api/*` ke serverless function, sisanya ke `index.html`)

## Perintah
Package manager: **pnpm** (ada `pnpm-lock.yaml`).
- `pnpm dev` : server dev (port 3000, lihat `.claude/launch.json`)
- `pnpm build` : build produksi ke `dist/`
- `pnpm lint` : ESLint, `--max-warnings 0`
- `pnpm preview` : pratinjau hasil build

## Struktur
- `src/App.jsx` : state global (tab aktif, dark mode, tahun aktif, user) dan switch antar view
- `src/views/` : satu file per halaman (Home, PetaAdministrasi, DataStrategis, Apbd, Emergency112, ProfilDaerah, Sektoral, Tpid, Misi1-4, Login)
- `src/components/` : Navbar, Sidebar, AiCopilotModal
- `src/data/` : GeoJSON batas wilayah dan data mock
- `api/chat.js` : serverless function Vercel, proxy ke OpenAI agar API key tidak di browser
- `vite.config.js` : plugin dev yang meniru `/api/chat` saat `pnpm dev`
- `scripts/` : skrip Python untuk konversi shapefile ke GeoJSON
- `Batas Wilayah/`, `ADMINISTRASI_AR.*` : shapefile sumber batas administrasi

## Environment (`.env`, tidak di-commit)
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `OPENAI_API_KEY` (atau `VITE_OPENAI_API_KEY`).
Jangan membaca, mencetak, atau meng-commit isi `.env`.

## Aturan kerja
- Bahasa UI dan teks: Bahasa Indonesia. Pertahankan gaya komponen yang sudah ada (Tailwind, dukungan dark mode).
- Setiap view menerima `darkMode`; pastikan warna teks tetap terbaca di mode gelap dan terang.
- Jangan edit `dist/`, `node_modules/`, atau file shapefile secara manual.
- Jalankan `pnpm lint` dan `pnpm build` sebelum menyatakan perubahan selesai.
- Commit dengan format `feat:`, `fix:`, `refactor:`, `style:` seperti riwayat git yang ada.

## Catatan
- `isAuthenticated` di `App.jsx` saat ini diinisialisasi `true`, jadi layar login terlewati. Pastikan disengaja sebelum rilis.
