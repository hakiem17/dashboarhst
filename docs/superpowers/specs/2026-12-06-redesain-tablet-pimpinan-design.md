# Redesain UI/UX Dashboard HST untuk Tablet Pimpinan

Tanggal: 2026-12-06. Status: disetujui pengguna ("Ya, lanjutkan").

## Maksud
Dashboard dipakai pimpinan (Bupati, Kepala OPD) di tablet, dibaca sekilas dan disentuh jari, terutama saat rapat atau paparan. Tampilan harus modern, profesional, dan nyaman untuk sentuhan.

## Akar masalah (hasil pengukuran di 1180×820)
- Home dipaksa muat satu layar (`h-[calc(100vh-80px)] overflow-hidden`, grid 12 kolom). Akibatnya 147 dari ±210 teks berukuran 7–9px.
- 41 dari 62 kontrol di bawah 44px. Pemilih tahun ±17px.
- Sidebar 256px memakan 22% lebar. Di portrait (820px) sidebar terbuka sejak awal dan menutupi isi, header patah.
- ±140 pemakaian `hover:`. "Detail →" hanya muncul saat hover.
- Peta Leaflet akan menangkap geseran jari setelah Home bisa di-scroll.

## Tujuan
- Teks isi ≥14px, label ≥12px. Tidak ada teks di bawah 11px untuk informasi penting.
- Semua kontrol interaktif ≥44px.
- Tidak ada informasi atau aksi yang hanya bisa diakses lewat hover.
- Lanskap (1024–1366px) dan portrait (768–834px) sama-sama nyaman.

## Bukan tujuan
- Tidak mengubah data, Supabase, `api/chat.js`, atau logika bisnis.
- Tidak menulis ulang semua grafik. Halaman dalam disesuaikan lewat token dan penyesuaian ukuran.
- Tidak menyentuh layar login.

## Anti-tujuan
- Menimpa perubahan yang belum di-commit di working tree.
- Merusak keterbacaan di salah satu mode (gelap atau terang). Kedua tema tetap ada.

## Pendekatan yang dipilih
Fondasi dulu (token, shell), lalu Home, lalu halaman dalam. Alternatif yang ditolak: (a) menulis ulang semua view sekaligus, terlalu besar dan berisiko; (b) hanya membesarkan font, merusak tata letak Home yang dipaksa satu layar.

## Rancangan
1. **Token sentuh** di `tailwind.config.js` dan `src/index.css`: skala tipografi, tinggi minimum kontrol 44px, `touch-action: manipulation`, efek `:active`, hover hanya untuk perangkat berkursor (cek `future.hoverOnlyWhenSupported` di Tailwind 3).
2. **Kerangka**: sidebar lanskap menjadi rail ikon ±76px dengan panel sub-menu; portrait tetap laci, tertutup secara bawaan. Header satu baris, pemilih tahun menjadi kontrol segmen, tombol ikon ≥44px.
3. **Home** bisa di-scroll: 4 KPI utama, daftar "perlu perhatian", empat misi, lalu APBD, inflasi, harga pangan, dan peta. Peta aktif setelah disentuh. Ticker berita bisa digeser.
4. **Halaman dalam**: naikkan teks kecil, perbesar target sentuh, pastikan grafik terbaca.
5. **Tema**: gelap dan terang tetap ada. Usulan: terang sebagai bawaan untuk ruang rapat (bisa ditolak).

## Diserahkan ke pembangun
Pilihan komponen bersama (mis. kontrol segmen), nama kelas, dan detail visual per kartu, selama mengikuti gaya Tailwind yang ada dan lolos `pnpm lint` dan `pnpm build`.

## Verifikasi
`pnpm lint`, `pnpm build`, lalu pengukuran ulang di 1180×820 dan 820×1180 (ukuran teks, target sentuh, tidak ada overlay yang menutupi isi).
