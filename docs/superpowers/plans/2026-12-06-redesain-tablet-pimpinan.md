# Redesain Tablet Pimpinan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membuat dashboard HST nyaman dibaca dan disentuh di tablet pimpinan (lanskap 1024–1366px, portrait 768–834px).

**Architecture:** Token sentuh di Tailwind/CSS, lalu kerangka (App, Navbar, Sidebar rail), lalu Home yang bisa di-scroll, lalu penyesuaian massal halaman dalam. Tidak ada perubahan data atau logika bisnis. Proyek tidak punya kerangka tes, jadi bukti tiap tugas adalah `pnpm lint`, `pnpm build`, dan `scripts/touch-audit.js` yang dijalankan di browser pada ukuran iPad.

**Tech Stack:** Vite 6, React 18, Tailwind 3.4.19, Recharts, react-leaflet, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-06-redesain-tablet-pimpinan-design.md`

## Global Constraints

- Teks isi ≥14px (`text-sm`), label ≥12px (`text-xs`). Tidak ada `text-[Npx]` dengan N < 12.
- Semua kontrol interaktif ≥44px pada sisi pendek (kelas `min-h-11 min-w-11` atau setara).
- Tidak ada informasi atau aksi yang hanya terlihat saat hover. Semua `hover:` hanya sebagai tambahan.
- Bahasa UI: Bahasa Indonesia. Gaya Tailwind yang ada, dukungan `dark:` dan mode terang wajib. Setiap view tetap menerima `darkMode`.
- Jangan edit `dist/`, `node_modules/`, shapefile, `src/data/`, `api/`, `src/lib/`.
- Working tree pengguna berisi perubahan yang belum di-commit (Home, Navbar, Sidebar, Misi1–4, dll). Edit di atasnya, jangan `git checkout`/`stash`/`reset`. **Jangan commit** kecuali pengguna meminta.
- Batas lanskap/portrait: breakpoint Tailwind `lg` (1024px). Lebar ≥1024 memakai rail, di bawahnya memakai laci.

## Review Focus

1. Portrait 820px: laci tertutup saat dimuat, header satu baris, tidak ada teks terpotong atau patah di judul.
2. Memutar tablet (melewati 1024px): status sidebar mengikuti ukuran layar dan tidak macet di keadaan lama.
3. Mode gelap dan terang: semua teks dan tombol baru terbaca di keduanya.
4. Peta di dalam Home yang di-scroll: geseran satu jari vertikal menggulir halaman, sentuhan pertama mengaktifkan peta, dan peta menonaktifkan diri saat jari keluar.
5. Label panjang berbahasa Indonesia (mis. "INDEKS KUALITAS LINGKUNGAN HIDUP (IKLH)") di kartu KPI pada ≥12px: membungkus, tidak terpotong.
6. Elemen yang tadinya hanya muncul saat hover ("Detail →", tooltip `title`) tetap terlihat tanpa hover.

---

### Task 1: Token sentuh dan skrip audit

**Files:**
- Modify: `tailwind.config.js`, `src/index.css`, `index.html`
- Create: `scripts/touch-audit.js`

**Interfaces:**
- Produces: kelas CSS `.touch-target` (min 44×44, `touch-action: manipulation`), `.press` (efek `:active` scale .97), `.tap-highlight-none`. Skrip `scripts/touch-audit.js` berupa ekspresi JS yang dijalankan lewat `javascript_tool` dan mengembalikan `{ viewport, interactiveUnder44, textUnder12, sample }`.

- [ ] **Step 1: Tulis `scripts/touch-audit.js`.** Ekspresi yang mengembalikan objek: `interactiveUnder44` = daftar (maks 15) elemen `button,a,select,input,[role=button]` yang terlihat dengan tinggi atau lebar <44px (kecualikan `.leaflet-control-attribution`); `textUnder12` = jumlah dan contoh elemen teks terlihat dengan `font-size` <12px (kecualikan `.leaflet-control-attribution`); `viewport`.
- [ ] **Step 2: Ukur kondisi awal** di 1180×820 (Home) dan simpan angkanya di komentar kepala berkas sebagai baseline. Expected: `interactiveUnder44` ≈ 41, `textUnder12` ≈ 147.
- [ ] **Step 3: `tailwind.config.js`:** tambahkan `future: { hoverOnlyWhenSupported: true }`; `theme.extend.minHeight`/`minWidth` kunci `11: '2.75rem'` bila belum ada (Tailwind 3.4 sudah punya `min-h-11`, cukup verifikasi); tambahkan `screens.touch` tidak perlu.
- [ ] **Step 4: `src/index.css`:** tambahkan di `@layer components` kelas `.touch-target`, `.press` (`:active` saja), dan aturan global `button, [role=button], a, select { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }`. Tambahkan aturan `.leaflet-bar a { width: 44px; height: 44px; line-height: 44px; }`. Hapus `transform: translateY(-2px)` pada `.glass-card:hover` dan `.indicator-card:hover` karena menempel setelah sentuhan (pindahkan ke `@media (hover: hover)` bila ingin tetap ada di desktop).
- [ ] **Step 5: `index.html`:** ubah `<meta name="viewport">` menjadi `width=device-width, initial-scale=1.0, viewport-fit=cover`.
- [ ] **Step 6: Verifikasi.** Run: `pnpm lint && pnpm build`. Expected: keduanya sukses tanpa peringatan.

### Task 2: Navbar satu baris dengan target sentuh

**Files:**
- Modify: `src/components/Navbar.jsx`
- Create: `src/components/SegmentedControl.jsx`

**Interfaces:**
- Produces: `SegmentedControl({ options: {value:string,label:string}[], value: string, onChange: (value:string)=>void, ariaLabel: string })` — kontrol segmen, tiap segmen `min-h-11 min-w-11`, aktif berwarna `emerald-600`/teks putih.
- Consumes: props Navbar yang ada (tidak diubah).

- [ ] **Step 1: Buat `SegmentedControl.jsx`** sesuai signature di atas, dengan `role="radiogroup"` dan tiap segmen `role="radio"` + `aria-checked`. Dukung mode gelap dan terang.
- [ ] **Step 2: Navbar:** ganti `<select>` tahun dengan `SegmentedControl` (opsi 2024/2025/2026). Semua tombol ikon (toggle sidebar, tema, notifikasi, keluar) menjadi `touch-target` (44px). Tinggi header `h-16` tetap, tetapi tombol "Murakata AI" tidak boleh membungkus: `whitespace-nowrap`, tampilkan ikon saja di bawah `md`. Judul "Dashboard HST" `whitespace-nowrap`, tagline `#HST_MURAKATA` disembunyikan di bawah `lg`. Kolom pencarian: disembunyikan di bawah `lg`, di bawahnya diganti tombol ikon pencarian 44px.
- [ ] **Step 3: Notifikasi:** ganti `title` tooltip dengan `aria-label`; dropdown notifikasi tertutup bila menyentuh di luar (tambahkan `onPointerDown` pada lapisan penutup transparan). Teks di dalamnya ≥12px.
- [ ] **Step 4: Verifikasi.** Run `pnpm lint && pnpm build`. Lalu buka di 820×1180 dan jalankan `scripts/touch-audit.js`. Expected: `interactiveUnder44` untuk `header` kosong; judul tidak patah.

### Task 3: Sidebar menjadi rail (lanskap) dan laci (portrait)

**Files:**
- Modify: `src/components/Sidebar.jsx`, `src/App.jsx`

**Interfaces:**
- Consumes: `Sidebar({ activeTab, setActiveTab, sidebarOpen, setSidebarOpen })` (signature tidak berubah).
- Produces: di `App.jsx` hook lokal `useIsLandscapeTablet(): boolean` (`matchMedia('(min-width: 1024px)')` dengan listener `change`) dan `Sidebar` menerima prop baru `isRail: boolean`.

- [ ] **Step 1: `App.jsx`:** definisikan `useIsLandscapeTablet` dan inisialisasi `sidebarOpen` menjadi `false` bila lebar <1024. Saat nilai hook berubah (memutar tablet), set ulang `sidebarOpen` menjadi `false`. Teruskan `isRail` ke `Sidebar`. Toggle di Navbar pada mode rail membuka/menutup panel label penuh (lebar 264px menimpa isi, bukan mendorongnya).
- [ ] **Step 2: `Sidebar.jsx` mode rail (`isRail && !sidebarOpen`):** lebar 84px, tiap item vertikal (ikon 24px + label singkat 12px di bawahnya, tinggi ≥56px). Tambahkan field `short` pada `menuItems`: Home, Profil, Strategis, Sektoral, Peta, Pangan, APBD, 112. Item berinduk membuka panel sub-menu (264px) di sebelah rail yang menimpa isi; sub-menu berisi label lengkap, tiap baris `min-h-11`; panel tertutup setelah memilih atau menyentuh di luar. Badge "GIS"/"Live" menjadi titik kecil di pojok ikon.
- [ ] **Step 3: Mode laci (portrait) dan mode label penuh:** item `min-h-12`, teks `text-sm`, sub-item `min-h-11`; tombol tutup 44px. Lapisan latar (`backdrop`) menutup laci saat disentuh. Widget "Satu Data Indonesia" di bawah tetap, teks ≥12px.
- [ ] **Step 4: Verifikasi.** `pnpm lint && pnpm build`. Di 1180×820 rail terlihat dan lebar `main` ≥ 1080px. Di 820×1180 laci tertutup saat dimuat. Ubah ukuran 820→1180→820 tanpa muat ulang: status mengikuti. `touch-audit` untuk `aside` kosong.

### Task 4: Area isi dapat di-scroll

**Files:**
- Modify: `src/App.jsx`, `src/index.css`

- [ ] **Step 1: `App.jsx`:** hapus cabang `overflow-hidden` khusus `home` pada `<main>`. `main` selalu `overflow-y-auto` dengan `p-4 lg:p-6` dan `pb-[env(safe-area-inset-bottom)]`; kontainer isi `max-w-[1400px] mx-auto`. Perbaiki `default:` pada `renderActiveView` agar juga meneruskan `darkMode`.
- [ ] **Step 2: `index.css`:** `html, body, #root` tetap `h-screen overflow-hidden` (scroll terjadi di `main`), tambahkan `overscroll-behavior: contain` pada `main`.
- [ ] **Step 3: Verifikasi.** `pnpm lint && pnpm build`; halaman dalam (mis. Misi 2) masih menggulir.

### Task 5: Home yang bisa di-scroll

**Files:**
- Modify: `src/views/HomeView.jsx`
- Create: `src/components/TouchMap.jsx`

**Interfaces:**
- Produces: `TouchMap({ className?: string, children: ReactNode })` — pembungkus yang menaruh lapisan transparan di atas peta (`pointer-events` aktif) sampai disentuh sekali; setelah aktif, peta menerima geseran; kembali pasif pada `pointerleave` atau setelah 8 detik tanpa interaksi. Menampilkan petunjuk "Sentuh untuk menggerakkan peta" (≥12px).
- Consumes: `MapContainer` yang ada di `HomeView.jsx` (±baris 473–558) dibungkus oleh `TouchMap`.

- [ ] **Step 1: Buat `TouchMap.jsx`** sesuai signature. Lapisan penutup hanya memblokir geseran peta, bukan sentuhan tap pada tombol di luar peta.
- [ ] **Step 2: Susun ulang `HomeView.jsx`.** Hapus `h-[calc(100vh-80px)] overflow-hidden`, grid `grid-cols-12` dengan `min-h-0`. Urutan bagian dari atas: (1) baris KPI makro 8 kartu menjadi grid `grid-cols-2 lg:grid-cols-4` (4 kartu pertama sebagai hero, sisanya di bawah tombol "Lihat semua indikator" yang membuka sisanya); (2) kartu "Perlu perhatian" yang diturunkan dari data yang sudah ada (`pengaduanData`, `hargaPanganData`, `realisasiApbd`) — jangan menambah data tiruan baru; (3) empat kartu misi `grid-cols-1 md:grid-cols-2`; (4) APBD, Inflasi, Harga Pangan dalam grid `lg:grid-cols-3`; (5) Peta (di dalam `TouchMap`, tinggi `h-[420px]`); (6) ticker berita dengan `overflow-x-auto snap-x` agar bisa digeser jari, tanpa animasi marquee otomatis. Hilangkan semua `text-[Npx]` N<12: pakai `text-xs` untuk label, `text-sm` untuk isi, angka KPI `text-3xl`.
- [ ] **Step 3: "Detail →" dan efek hover:** tampilkan "Detail →" selalu (tanpa `opacity-0 group-hover`). Kartu yang bisa disentuh mendapat `press` dan `min-h-11`.
- [ ] **Step 4: Modal inflasi (±baris 731–846):** tombol tutup 44px, teks ≥12px, `max-h-[90vh]` tetap.
- [ ] **Step 5: Verifikasi.** `pnpm lint && pnpm build`. Di 1180×820 dan 820×1180 di mode gelap dan terang: Home bisa digulir; label KPI panjang membungkus; jalankan `touch-audit` — `textUnder12` dan `interactiveUnder44` untuk `main` kosong (kecuali atribusi Leaflet).

### Task 6: Penyesuaian halaman dalam

**Files:**
- Modify: `src/views/Misi1View.jsx`, `Misi2View.jsx`, `Misi3View.jsx`, `Misi4View.jsx`, `DataStrategisView.jsx`, `ApbdView.jsx`, `TpidView.jsx`, `PetaAdministrasiView.jsx`, `SektoralView.jsx`, `Emergency112View.jsx`, `ProfilDaerahView.jsx`, `src/components/AiCopilotModal.jsx`

- [ ] **Step 1: Ganti teks kecil per berkas.** Aturan pemetaan: `text-[7px]`…`text-[11px]` (termasuk `8.5px`) → `text-xs`; label judul bagian `text-xs` → `text-sm` bila berdiri sendiri. Kerjakan satu berkas lalu `pnpm build` sebelum berkas berikutnya.
- [ ] **Step 2: Grafik Recharts:** semua `fontSize` pada `XAxis`/`YAxis`/`tick`/`Legend` yang <12 menjadi 12; `Tooltip` dibuat aktif saat sentuhan (default Recharts sudah mendukung, verifikasi).
- [ ] **Step 3: Target sentuh:** tombol, tab, dan akordeon "Sasaran" di Misi 1–4 mendapat `min-h-11`; tombol filter dan tab di `TpidView`, `ApbdView`, `DataStrategisView` `min-h-11`; kontrol zoom Leaflet di `PetaAdministrasiView` sudah diperbesar oleh Task 1.
- [ ] **Step 4: `AiCopilotModal`:** tombol kirim/tutup 44px, area ketik `text-base` (16px, mencegah zoom otomatis iOS), modal setinggi layar di portrait.
- [ ] **Step 5: Verifikasi per halaman.** Buka setiap menu di sidebar pada 1180×820 dan 820×1180, jalankan `touch-audit`. Expected: `textUnder12` dan `interactiveUnder44` kosong untuk `main`; tidak ada teks yang saling menimpa.

### Task 7: Verifikasi akhir

- [ ] **Step 1:** `pnpm lint` dan `pnpm build` harus bersih.
- [ ] **Step 2:** Jalankan `touch-audit` pada setiap halaman (Home, Profil, Indikator Makro, Misi 1–4, Sektoral, Peta, Harga Harian, Tren Inflasi, tiga halaman APBD, 112) di dua ukuran dan dua tema. Catat hasilnya.
- [ ] **Step 3:** Ambil tangkapan layar Home dan satu halaman dalam di tiap ukuran untuk pengguna. Kembalikan viewport ke `desktop`.
- [ ] **Step 4:** Laporkan jujur apa yang belum lolos. Tawarkan commit (dengan format `feat:`/`style:`) hanya setelah pengguna puas.
