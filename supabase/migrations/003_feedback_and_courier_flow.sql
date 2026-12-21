-- Pasar Arjawinangun Migration 003:
-- Kotak Saran (feedback_messages), 6-step courier delivery workflow,
-- single-category service skill enforcement, and 5 shop types.
-- Run after 001_init_pasar_arjawinangun.sql and 002_pasar_arjawinangun_ecosystem.sql.

-- 1. Shop Type (5 canonical store types)
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS shop_type TEXT NOT NULL DEFAULT 'UMKM Lokal'
  CHECK (shop_type IN ('UMKM Lokal', 'Elektronik', 'Kuliner', 'Fashion', 'Jastip'));

-- 2. Single-Category Service Skill + Direct WhatsApp Contact
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS skill_category TEXT NOT NULL DEFAULT 'Jasa Lainnya'
  CHECK (skill_category IN (
    'Listrik',
    'Bengkel & Motor',
    'Potong Rambut & Salon',
    'Laundry',
    'AC & Pendingin',
    'Ledeng & Pompa',
    'Jahit & Permak',
    'Las & Bangunan',
    'Servis HP & Laptop',
    'Jasa Lainnya'
  ));

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS whatsapp_phone TEXT NOT NULL DEFAULT '';

-- Enforce strictly 1 active skill category per provider via unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_services_one_provider_skill
  ON public.services(provider_id);

-- 3. Extended 6-Step Courier Delivery Workflow (COD)
ALTER TABLE public.delivery_assignments
  ADD COLUMN IF NOT EXISTS cod_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS picked_up_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

ALTER TABLE public.delivery_assignments
  DROP CONSTRAINT IF EXISTS delivery_assignments_status_check;

ALTER TABLE public.delivery_assignments
  ADD CONSTRAINT delivery_assignments_status_check
  CHECK (status IN (
    'siap_ambil',
    'menuju_toko',
    'diambil_toko',
    'diantar',
    'sudah_sampai',
    'dibayar'
  ));

-- 4. Kotak Saran & Laporan Pengguna (required for Google Play Store UGC & support)
CREATE TABLE IF NOT EXISTS public.feedback_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name TEXT NOT NULL DEFAULT 'Warga Arjawinangun',
  sender_contact TEXT,
  category TEXT NOT NULL CHECK (category IN (
    'Fitur Aplikasi',
    'Katalog & Produk',
    'Layanan Jasa',
    'Kurir & Pengantaran',
    'Keluhan & Laporan',
    'Lainnya'
  )),
  message TEXT NOT NULL,
  rating SMALLINT CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'ditinjau', 'selesai')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_created ON public.feedback_messages(created_at DESC);
ALTER TABLE public.feedback_messages ENABLE ROW LEVEL SECURITY;

-- Public reads/writes are mediated server-side via service_role to prevent spam & PII leaks.
DROP POLICY IF EXISTS "No direct anon read feedback" ON public.feedback_messages;
CREATE POLICY "No direct anon read feedback"
  ON public.feedback_messages
  FOR SELECT
  TO anon, authenticated
  USING (false);
