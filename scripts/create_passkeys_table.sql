-- Tabel Passkey / Sidik Jari (WebAuthn) untuk login tanpa password
-- Jalankan 1x di Supabase Dashboard -> SQL Editor bersamaan dengan create_indikator_makro_table.sql

CREATE TABLE IF NOT EXISTS public.auth_passkeys (
  credential_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Viewer',
  public_key_spki TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0,
  device_label TEXT NOT NULL DEFAULT 'Perangkat Biometrik',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_auth_passkeys_username
  ON public.auth_passkeys (username);

-- Akses hanya melalui server API (/api/passkey) menggunakan SUPABASE_SECRET_KEY
ALTER TABLE public.auth_passkeys ENABLE ROW LEVEL SECURITY;
