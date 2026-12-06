-- Tabel CRUD 8 Indikator Makro Daerah (Target & Realisasi per Tahun)
-- Jalankan 1x di Supabase Dashboard -> SQL Editor agar penyimpanan produksi permanen.

CREATE TABLE IF NOT EXISTS public.indikator_makro_tahunan (
  id BIGSERIAL PRIMARY KEY,
  kode TEXT NOT NULL,
  tahun INT NOT NULL CHECK (tahun >= 2000 AND tahun <= 2100),
  target NUMERIC(10, 3),
  realisasi NUMERIC(10, 3),
  sumber TEXT NOT NULL DEFAULT 'BPS Kabupaten HST',
  catatan TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT 'admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (kode, tahun)
);

CREATE INDEX IF NOT EXISTS idx_indikator_makro_kode_tahun
  ON public.indikator_makro_tahunan (kode, tahun);

-- Aktifkan RLS; akses dilakukan hanya dari server API (/api/indikator-makro) memakai SUPABASE_SECRET_KEY
ALTER TABLE public.indikator_makro_tahunan ENABLE ROW LEVEL SECURITY;

-- Data awal 8 Indikator Makro Kabupaten Hulu Sungai Tengah (2021-2026)
INSERT INTO public.indikator_makro_tahunan (kode, tahun, target, realisasi, sumber, catatan) VALUES
  -- 1. Laju Pertumbuhan Ekonomi (%)
  ('laju_pertumbuhan_ekonomi', 2021, 3.00, 3.05, 'BPS Kabupaten HST', ''),
  ('laju_pertumbuhan_ekonomi', 2022, 4.00, 4.12, 'BPS Kabupaten HST', ''),
  ('laju_pertumbuhan_ekonomi', 2023, 4.50, 4.55, 'BPS Kabupaten HST', ''),
  ('laju_pertumbuhan_ekonomi', 2024, 4.80, 4.85, 'BPS Kabupaten HST', ''),
  ('laju_pertumbuhan_ekonomi', 2025, 5.00, 5.00, 'BPS Kabupaten HST', 'Realisasi terakhir tersedia'),
  ('laju_pertumbuhan_ekonomi', 2026, 5.20, NULL, 'RPJMD Kabupaten HST', 'Target tahun berjalan'),

  -- 2. PDRB Per Kapita (Rp Juta)
  ('pdrb_per_kapita', 2021, 30.00, 30.20, 'BPS Kabupaten HST', ''),
  ('pdrb_per_kapita', 2022, 31.50, 31.80, 'BPS Kabupaten HST', ''),
  ('pdrb_per_kapita', 2023, 33.00, 33.10, 'BPS Kabupaten HST', ''),
  ('pdrb_per_kapita', 2024, 34.50, 34.70, 'BPS Kabupaten HST', ''),
  ('pdrb_per_kapita', 2025, 35.00, 35.90, 'BPS Kabupaten HST', 'Melampaui target 2025'),
  ('pdrb_per_kapita', 2026, 37.00, NULL, 'RPJMD Kabupaten HST', 'Target tahun berjalan'),

  -- 3. Tingkat Kemiskinan (%)
  ('tingkat_kemiskinan', 2021, 6.20, 6.12, 'BPS Kabupaten HST', ''),
  ('tingkat_kemiskinan', 2022, 6.00, 5.98, 'BPS Kabupaten HST', ''),
  ('tingkat_kemiskinan', 2023, 5.85, 5.84, 'BPS Kabupaten HST', ''),
  ('tingkat_kemiskinan', 2024, 5.75, 5.75, 'BPS Kabupaten HST', ''),
  ('tingkat_kemiskinan', 2025, 5.43, 5.43, 'BPS Kabupaten HST', 'Sesuai target 2025'),
  ('tingkat_kemiskinan', 2026, 5.20, NULL, 'RPJMD Kabupaten HST', 'Target penurunan kemiskinan'),

  -- 4. Rasio Gini (Indeks)
  ('rasio_gini', 2021, 0.235, 0.232, 'BPS Kabupaten HST', ''),
  ('rasio_gini', 2022, 0.230, 0.228, 'BPS Kabupaten HST', ''),
  ('rasio_gini', 2023, 0.225, 0.224, 'BPS Kabupaten HST', ''),
  ('rasio_gini', 2024, 0.222, 0.220, 'BPS Kabupaten HST', ''),
  ('rasio_gini', 2025, 0.216, 0.216, 'BPS Kabupaten HST', 'Ketimpangan sangat rendah'),
  ('rasio_gini', 2026, 0.214, NULL, 'RPJMD Kabupaten HST', 'Target tahun berjalan'),

  -- 5. Indeks Pembangunan Manusia (IPM)
  ('ipm', 2021, 72.00, 72.10, 'BPS Kabupaten HST', ''),
  ('ipm', 2022, 72.40, 72.55, 'BPS Kabupaten HST', ''),
  ('ipm', 2023, 72.90, 73.02, 'BPS Kabupaten HST', ''),
  ('ipm', 2024, 73.30, 73.45, 'BPS Kabupaten HST', ''),
  ('ipm', 2025, 73.80, 73.80, 'BPS Kabupaten HST', 'Kategori Tinggi'),
  ('ipm', 2026, 74.20, NULL, 'RPJMD Kabupaten HST', 'Target tahun berjalan'),

  -- 6. Penurunan Intensitas Emisi GRK (%)
  ('penurunan_emisi_grk', 2021, 0.80, 0.85, 'Dinas LH & Perhubungan HST', ''),
  ('penurunan_emisi_grk', 2022, 0.95, 0.98, 'Dinas LH & Perhubungan HST', ''),
  ('penurunan_emisi_grk', 2023, 1.10, 1.12, 'Dinas LH & Perhubungan HST', ''),
  ('penurunan_emisi_grk', 2024, 1.30, 1.34, 'Dinas LH & Perhubungan HST', ''),
  ('penurunan_emisi_grk', 2025, 1.46, 1.46, 'Dinas LH & Perhubungan HST', ''),
  ('penurunan_emisi_grk', 2026, 1.60, NULL, 'Dinas LH & Perhubungan HST', 'Target tahun berjalan'),

  -- 7. Indeks Kualitas Lingkungan Hidup (IKLH)
  ('iklh', 2021, 69.00, 69.50, 'Dinas LH & Perhubungan HST', ''),
  ('iklh', 2022, 70.00, 70.20, 'Dinas LH & Perhubungan HST', ''),
  ('iklh', 2023, 70.50, 70.80, 'Dinas LH & Perhubungan HST', ''),
  ('iklh', 2024, 71.00, 71.20, 'Dinas LH & Perhubungan HST', ''),
  ('iklh', 2025, 72.00, 72.00, 'Dinas LH & Perhubungan HST', ''),
  ('iklh', 2026, 72.50, NULL, 'Dinas LH & Perhubungan HST', 'Target tahun berjalan'),

  -- 8. Tingkat Pengangguran Terbuka (%)
  ('tpt', 2021, 3.90, 3.85, 'BPS Kabupaten HST', ''),
  ('tpt', 2022, 3.70, 3.62, 'BPS Kabupaten HST', ''),
  ('tpt', 2023, 3.50, 3.44, 'BPS Kabupaten HST', ''),
  ('tpt', 2024, 3.30, 3.25, 'BPS Kabupaten HST', ''),
  ('tpt', 2025, 3.04, 3.04, 'BPS Kabupaten HST', ''),
  ('tpt', 2026, 2.95, NULL, 'RPJMD Kabupaten HST', 'Target tahun berjalan')
ON CONFLICT (kode, tahun) DO NOTHING;
