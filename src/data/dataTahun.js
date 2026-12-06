// Registri data per tahun. Saat tahun bertambah, cukup SATU langkah:
// tambahkan entri tahun itu di dataPerTahun (di bawah).
// Daftar tahun diturunkan dari kunci dataPerTahun, jadi tidak mungkin ada tahun tanpa data.
// Pemilih tahun di Navbar dan semua view yang menerima `activeYear` mengikuti otomatis.
import { apbdData, inflasiData, indikatorMakro } from './mockData';

// Komposisi APBD (persen). Sumber: tampilan SIPOLA BPKPD HST; belum terhubung ke apbdData.
const apbdKomposisi2026 = {
  summary: [
    { name: 'Pembiayaan', value: 0.87 },
    { name: 'Belanja', value: 50.00 },
    { name: 'Pendapatan', value: 49.13 },
    { name: 'Silpa', value: 0.00 }
  ],
  pendapatan: [
    { name: 'Pendapatan Asli Daerah', value: 6.87 },
    { name: 'Pendapatan Transfer', value: 93.13 },
    { name: 'Lain-lain Pendapatan yang Sah', value: 0.00 }
  ],
  detailPendapatan: [
    { name: 'PAD', value: 6.87 },
    { name: 'Dana Transfer', value: 86.37 },
    { name: 'Lain-lain', value: 6.76 }
  ],
  detailBelanja: [
    { name: 'Belanja Operasi', value: 45.10 },
    { name: 'Belanja Modal', value: 24.01 },
    { name: 'Belanja Tak Terduga', value: 0.78 },
    { name: 'Belanja Transfer', value: 30.11 }
  ],
};

const dataPerTahun = {
  '2026': {
    apbd: apbdData,
    apbdKomposisi: apbdKomposisi2026,
    inflasi: inflasiData,
    indikatorMakro,
    // Indikator makro (BPS) terbit dengan jeda: nilai terakhir yang ada masih tahun 2025.
    tahunIndikatorMakro: '2025',
  },
};

export const TAHUN_TERSEDIA = Object.keys(dataPerTahun).sort();
export const TAHUN_AKTIF_DEFAULT = TAHUN_TERSEDIA[TAHUN_TERSEDIA.length - 1];

// Tahun yang diminta tidak ada -> pakai tahun terbaru, bukan layar kosong.
export const getDataTahun = (tahun) => dataPerTahun[tahun] ?? dataPerTahun[TAHUN_AKTIF_DEFAULT];

const idn = (n, digits) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// 1492213415758 -> "Rp 1,49 T" ; 402140380529 -> "Rp 402,1 M" (miliar)
export const formatRupiahRingkas = (n) => {
  if (n >= 1e12) return `Rp ${idn(n / 1e12, 2)} T`;
  if (n >= 1e9) return `Rp ${idn(n / 1e9, 1)} M`;
  return `Rp ${idn(n / 1e6, 1)} Jt`;
};

export const formatPersen = (n, digits = 2) => `${idn(n, digits)}%`;
