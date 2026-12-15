-- SampPick PostgreSQL DDL & Initial Seed (pgAdmin-ready)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS waste_materials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  points INTEGER NOT NULL CHECK (points >= 0),
  preparation TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_definitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  reward INTEGER NOT NULL CHECK (reward >= 0),
  target DOUBLE PRECISION NOT NULL CHECK (target > 0),
  kind TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'operator')),
  quiz_passed INTEGER NOT NULL DEFAULT 0 CHECK (quiz_passed IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_key UUID NOT NULL,
  service TEXT NOT NULL CHECK (service IN ('Reguler', 'Terjadwal')),
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  address TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'Diajukan'
    CHECK (status IN ('Diajukan', 'Dikonfirmasi', 'Menuju lokasi', 'Penimbangan', 'Selesai', 'Dibatalkan')),
  fee INTEGER NOT NULL CHECK (fee >= 0),
  courier_fee INTEGER NOT NULL DEFAULT 6000 CHECK (courier_fee >= 0),
  weighing_status TEXT NOT NULL DEFAULT 'none',
  proposed_weight DOUBLE PRECISION NOT NULL DEFAULT 0,
  proposed_cash INTEGER NOT NULL DEFAULT 0,
  proposed_points INTEGER NOT NULL DEFAULT 0,
  actual_weight DOUBLE PRECISION NOT NULL DEFAULT 0,
  actual_cash INTEGER NOT NULL DEFAULT 0,
  actual_points INTEGER NOT NULL DEFAULT 0,
  rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT order_request_unique UNIQUE (user_id, request_key)
);
CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders(user_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  material_id TEXT NOT NULL REFERENCES waste_materials(id),
  estimated_weight DOUBLE PRECISION NOT NULL CHECK (estimated_weight > 0),
  actual_weight DOUBLE PRECISION,
  price_snapshot INTEGER NOT NULL,
  points_snapshot INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items(order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS order_events_order_id_idx ON order_events(order_id);

CREATE TABLE IF NOT EXISTS mission_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL REFERENCES mission_definitions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT claim_unique UNIQUE (user_id, mission_id)
);

CREATE TABLE IF NOT EXISTS wallet_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reference TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  cash INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS wallet_ledger_user_id_idx ON wallet_ledger(user_id);

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Terbuka' CHECK (status IN ('Terbuka', 'Selesai')),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS support_tickets_user_id_idx ON support_tickets(user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  sender TEXT NOT NULL DEFAULT 'sistem' CHECK (sender IN ('sistem', 'driver')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON notifications(user_id);

CREATE TABLE IF NOT EXISTS ewallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('GoPay', 'OVO', 'DANA', 'ShopeePay')),
  phone_number TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('redeem_points', 'withdraw_cash')),
  points_used INTEGER NOT NULL DEFAULT 0,
  amount_idr INTEGER NOT NULL CHECK (amount_idr > 0),
  status TEXT NOT NULL DEFAULT 'Berhasil (Beta)',
  reference TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ewallet_tx_user_id_idx ON ewallet_transactions(user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_key TEXT NOT NULL,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'courier', 'operator')),
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('customer', 'courier', 'operator')),
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS chat_messages_thread_key_idx ON chat_messages(thread_key);
CREATE INDEX IF NOT EXISTS chat_messages_sender_id_idx ON chat_messages(sender_id);
CREATE INDEX IF NOT EXISTS chat_messages_recipient_id_idx ON chat_messages(recipient_id);

-- Initial Seed DML
INSERT INTO waste_materials (id, name, category, price, points, preparation) VALUES
  ('pet', 'Botol plastik PET', 'Plastik', 3500, 35, 'Kosongkan, bilas, lalu pipihkan. Lepaskan tutup botol.'),
  ('cardboard', 'Kardus & karton', 'Kertas', 2500, 25, 'Pastikan kering. Lipat kardus dan pisahkan lakban.'),
  ('paper', 'Kertas HVS & buku', 'Kertas', 2200, 20, 'Pisahkan dari tisu, kertas berminyak, dan laminasi.'),
  ('metal', 'Kaleng aluminium', 'Logam', 9000, 90, 'Bilas dan keringkan. Amankan bagian yang tajam.'),
  ('oil', 'Minyak jelantah', 'Jelantah', 5000, 50, 'Dinginkan dan simpan di botol tertutup. Jangan campur air.'),
  ('glass', 'Botol kaca', 'Kaca', 1000, 10, 'Pisahkan menurut jenis. Bungkus pecahan secara aman.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO mission_definitions (id, title, description, reward, target, kind) VALUES
  ('profile', 'Kenalan dulu, yuk', 'Lengkapi nama, nomor telepon, dan alamat penjemputan.', 30, 1, 'profile'),
  ('quiz', 'Jago pilah dari rumah', 'Selesaikan kuis singkat tentang pemilahan sampah.', 50, 1, 'quiz'),
  ('first', 'Langkah kecil pertama', 'Selesaikan penjemputan pertama yang diverifikasi petugas.', 100, 1, 'orders'),
  ('five', 'Lima kilo, banyak makna', 'Kumpulkan 5 kg sampah dari penimbangan terverifikasi.', 150, 5, 'weight'),
  ('habit', 'Pilah jadi kebiasaan', 'Selesaikan 3 penjemputan, satu kebiasaan baik baru.', 200, 3, 'orders'),
  ('cardboard-cycle', 'Kardus kembali berguna', 'Lipat dan kumpulkan 2 kg kardus kering. Berat dihitung setelah petugas menimbangnya.', 75, 2, 'cardboard'),
  ('variety', 'Kenali tiga material', 'Setorkan tiga jenis material berbeda. Kamu bisa mengumpulkannya dalam beberapa penjemputan.', 120, 3, 'variety')
ON CONFLICT (id) DO NOTHING;

