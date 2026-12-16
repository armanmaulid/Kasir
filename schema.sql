-- Opsional: tabel dibuat otomatis oleh aplikasi saat pertama dipakai.
-- File ini hanya untuk referensi / dijalankan manual di Neon SQL Editor.

CREATE TABLE IF NOT EXISTS products (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  price      NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  unit       TEXT NOT NULL DEFAULT 'pcs',          -- satuan bebas (kg, kabba, karung, ...)
  stock      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (stock >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales (
  id         BIGSERIAL PRIMARY KEY,
  total      NUMERIC(14,2) NOT NULL,
  paid       NUMERIC(14,2),
  items      JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Info toko (satu baris)
CREATE TABLE IF NOT EXISTS settings (
  id          INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name        TEXT NOT NULL DEFAULT 'MULIA STORE',
  description TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL DEFAULT ''
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING;

-- Paket / set barang: harga sendiri, isi mengacu ke barang
CREATE TABLE IF NOT EXISTS bundles (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  price      NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bundle_items (
  id         BIGSERIAL PRIMARY KEY,
  bundle_id  BIGINT NOT NULL REFERENCES bundles(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  qty        NUMERIC(14,2) NOT NULL CHECK (qty > 0)
);

-- Sesi login (token disimpan dalam bentuk hash SHA-256)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

-- Catatan percobaan login gagal untuk membatasi brute force
CREATE TABLE IF NOT EXISTS login_failures (
  id           BIGSERIAL PRIMARY KEY,
  ip_hash      TEXT NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_failures_lookup_idx ON login_failures (ip_hash, attempted_at);
