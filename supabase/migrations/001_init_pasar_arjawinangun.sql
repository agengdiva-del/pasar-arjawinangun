-- Pasar Arjawinangun PostgreSQL Schema & Initial Seed for Supabase

CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  has_shop BOOLEAN NOT NULL DEFAULT FALSE,
  shop_name TEXT,
  shop_description TEXT,
  shop_city TEXT DEFAULT 'Arjawinangun, Kab. Cirebon',
  shop_tier TEXT NOT NULL DEFAULT 'Star' CHECK (shop_tier IN ('Mall', 'Star+', 'Star', 'Reguler')),
  shop_created_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS has_shop BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS shop_name TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS shop_description TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS shop_city TEXT DEFAULT 'Arjawinangun, Kab. Cirebon';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS shop_tier TEXT NOT NULL DEFAULT 'Star';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS shop_created_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  image TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 0,
  num_reviews INTEGER NOT NULL DEFAULT 0,
  price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  count INTEGER NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  shop_name TEXT NOT NULL DEFAULT 'Toko Pasar Arjawinangun',
  shop_tier TEXT NOT NULL DEFAULT 'Star' CHECK (shop_tier IN ('Mall', 'Star+', 'Star', 'Reguler')),
  chat_response_rate INTEGER NOT NULL DEFAULT 95,
  chat_response_minutes INTEGER NOT NULL DEFAULT 5,
  is_promoted BOOLEAN NOT NULL DEFAULT FALSE,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  orders_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rating NUMERIC(3, 2) NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  order_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_items INTEGER NOT NULL DEFAULT 0,
  shipping_address JSONB NOT NULL,
  payment_method TEXT NOT NULL,
  items_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  shipping_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  is_paid BOOLEAN NOT NULL DEFAULT FALSE,
  paid_on TIMESTAMPTZ,
  is_delivered BOOLEAN NOT NULL DEFAULT FALSE,
  delivered_on TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.search_keyword_stats (
  keyword TEXT NOT NULL,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  purchases INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (keyword, product_id)
);

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_sold_count ON public.products(sold_count DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON public.product_reviews(product_id);

-- Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_keyword_stats ENABLE ROW LEVEL SECURITY;

-- Public read access for catalog products and product reviews only.
-- Sensitive tables (users, orders, search_keyword_stats) & all mutations are accessed server-side via service_role.
DROP POLICY IF EXISTS "Public catalog products read" ON public.products;
CREATE POLICY "Public catalog products read"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public catalog reviews read" ON public.product_reviews;
CREATE POLICY "Public catalog reviews read"
  ON public.product_reviews FOR SELECT
  TO anon, authenticated
  USING (true);

-- Seed sample users (password for all demo accounts: 123456)
INSERT INTO public.users (id, name, email, password, is_admin) VALUES
  ('610000000000000000000001', 'Budi Santoso (Admin Pasar)', 'admin@admin.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', TRUE),
  ('610000000000000000000002', 'Siti Aminah (Pengelola Kios)', 'side@admin.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', TRUE),
  ('610000000000000000000003', 'Hendra Wijaya', 'mscott28@gmail.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', TRUE),
  ('610000000000000000000004', 'Dewi Lestari', 'ollbash4@yahoo.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', FALSE),
  ('610000000000000000000005', 'Ahmad Fauzi', 'leocarter3@gmail.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', FALSE),
  ('610000000000000000000006', 'Rina Kurniawan', 'haley_lehner@hotmail.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', FALSE),
  ('610000000000000000000007', 'Putri Wulandari', 'calista71@yahoo.com', '$2a$10$U1aZsNUIdX8bAuHq4QXrXOr.12bnXo/PD4vKCRvAtKd3Q2h2AV2b2', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Seed sample Pasar Arjawinangun products
INSERT INTO public.products (
  id, user_id, name, image, brand, category, type, description, specs,
  rating, num_reviews, price, count, sold_count, shop_name, shop_tier,
  chat_response_rate, chat_response_minutes, is_promoted, impressions, clicks, orders_count
) VALUES
  ('600000000000000000000001', '610000000000000000000001', 'Sepatu Lari Aerostreet Runner Oranye', '/images/prod_sneakers_orange_1796358988055.jpg', 'Aerostreet', 'Sepatu', 'Olahraga', 'Sepatu lari ringan dengan upper mesh breathable dan bantalan empuk untuk aktivitas jogging, senam pagi, maupun olahraga harian. Sol karet anti-selip cocok untuk jalan aspal maupun trek lari.', '{"Material":"Mesh Breathable & Sol Karet Phylon","Ukuran":"39 - 44","Berat":"280 gram","Warna":"Oranye / Putih","Garansi":"Tukar Ukuran 7 Hari"}'::jsonb, 4.9, 2, 189000, 24, 540, 'Aerostreet Official Cirebon', 'Mall', 99, 2, TRUE, 2400, 380, 68),
  ('600000000000000000000002', '610000000000000000000001', 'Sneakers Ortuseight Trail Pantura', '/images/prod_sneakers_orange_1796358988055.jpg', 'Ortuseight', 'Sepatu', 'Olahraga', 'Didesain khusus untuk daya tahan tinggi dengan outsole bergerigi dan sirkulasi udara maksimal. Nyaman dipakai seharian untuk lari jarak menengah maupun aktivitas kampus.', '{"Material":"Sintetis Ripstop & Outsole Karet","Ukuran":"40 - 44","Berat":"320 gram","Cocok":"Lari Trail & Outdoor"}'::jsonb, 4.8, 2, 279000, 15, 215, 'Pantura Sport Center', 'Star+', 96, 5, FALSE, 1500, 195, 29),
  ('600000000000000000000003', '610000000000000000000001', 'Sepatu Loafer Kulit Sapi Asli Arjawinangun', '/images/prod_leather_loafers_1796358987813.jpg', 'Kriya Kulit Cirebon', 'Sepatu', 'Formal', 'Sepatu slip-on kulit sapi asli buatan pengrajin lokal Arjawinangun. Jahitan rapi, sol karet lentur, cocok untuk acara formal, kondangan, maupun kerja kantoran.', '{"Material":"100% Kulit Sapi Pull-Up Asli","Ukuran":"39 - 43","Sol":"Karet Anti-Slip Jahit Keliling","Asal":"Pengrajin Arjawinangun"}'::jsonb, 4.9, 2, 245000, 12, 310, 'Kriya Kulit Arjawinangun', 'Star+', 98, 4, TRUE, 1750, 260, 44),
  ('600000000000000000000004', '610000000000000000000001', 'Sepatu Kanvas Kasual Minimalis Krem', '/images/prod_leather_loafers_1796358987813.jpg', 'Ventela Lokal', 'Sepatu', 'Kasual', 'Sneakers kanvas 12oz warna krem natural yang mudah dipadukan dengan celana jeans, chino, maupun batik kasual. Insole empuk tidak membuat kaki cepat pegal.', '{"Material":"Kanvas 12oz & Insole Ultralite Foam","Ukuran":"37 - 44","Model":"Low Cut Kasual","Warna":"Krem Natural"}'::jsonb, 4.7, 2, 165000, 30, 420, 'Gudang Sepatu Cirebon', 'Star', 94, 9, FALSE, 2100, 255, 38),
  ('600000000000000000000005', '610000000000000000000001', 'Sepatu Training Sport Flex Putih-Oranye', '/images/prod_sneakers_orange_1796358988055.jpg', 'Specs Nusantara', 'Sepatu', 'Olahraga', 'Sepatu gym dan futsal indoor dengan stabilitas tumit kokoh dan bobot super ringan. Desain modern warna putih bersih dengan aksen oranye menyala.', '{"Material":"Knit Ringan & Karet Non-Marking","Ukuran":"38 - 44","Kegunaan":"Gym, Futsal & Lari"}'::jsonb, 4.8, 1, 215000, 18, 145, 'Pantura Sport Center', 'Star+', 96, 5, FALSE, 980, 118, 16),
  ('600000000000000000000006', '610000000000000000000001', 'Kemeja Batik Mega Mendung Terracotta Lengan Panjang', '/images/prod_batik_cirebon_1796358988806.jpg', 'Batik Trusmi', 'Fashion', 'Batik', 'Kemeja batik katun primisima halus bermotif khas Mega Mendung Cirebon dengan perpaduan warna oranye terracotta dan biru dongker. Adem, menyerap keringat, lengkap dengan lapisan furing.', '{"Bahan":"Katun Primisima 40s + Furing","Motif":"Mega Mendung Cirebon","Ukuran":"M, L, XL, XXL","Lengan":"Panjang Berkancing"}'::jsonb, 5.0, 2, 175000, 20, 890, 'Batik Trusmi Official Store', 'Mall', 99, 2, TRUE, 3200, 540, 96),
  ('600000000000000000000007', '610000000000000000000001', 'Kemeja Batik Tulis Klasik Sogan Cirebon', '/images/prod_batik_cirebon_1796358988806.jpg', 'Sentra Batik Ciwaringin', 'Fashion', 'Batik', 'Batik tulis otentik dari pengrajin Ciwaringin-Arjawinangun dengan pewarnaan alami yang tahan luntur. Potongan regular fit elegan untuk acara resmi dan seragam kerja.', '{"Bahan":"Katun Primisima Tulis Asli","Motif":"Sogan Klasik Ciwaringin","Ukuran":"M, L, XL","Pewarna":"Alami Tahan Luntur"}'::jsonb, 4.9, 2, 260000, 9, 178, 'Sentra Batik Ciwaringin', 'Star+', 97, 4, FALSE, 1120, 162, 25),
  ('600000000000000000000008', '610000000000000000000001', 'Hem Batik Cap Katun Prima Lengan Pendek', '/images/prod_batik_cirebon_1796358988806.jpg', 'Batik Arjawinangun', 'Fashion', 'Kasual', 'Hem batik santai berbahan katun 40s yang sejuk dipakai di cuaca tropis Pantura. Motif simetris rapi dengan kancing tersembunyi.', '{"Bahan":"Katun Prima 40s","Lengan":"Pendek Regular Fit","Ukuran":"S, M, L, XL","Perawatan":"Cuci Dingin, Tidak Luntur"}'::jsonb, 4.8, 1, 115000, 35, 620, 'Galeri Batik Arjawinangun', 'Star', 93, 8, TRUE, 1950, 248, 41),
  ('600000000000000000000009', '610000000000000000000001', 'Kain Batik Jarik Halus Motif Pesisiran', '/images/prod_batik_cirebon_1796358988806.jpg', 'Batik Trusmi', 'Fashion', 'Batik', 'Kain panjang batik pesisiran ukuran 215cm x 110cm berbahan katun lembut. Cocok untuk bahan kemeja, kebaya, ataupun hadiah keluarga.', '{"Bahan":"Katun Halus Pesisiran","Dimensi":"215 cm x 110 cm","Motif":"Pesisiran Cirebon"}'::jsonb, 4.7, 1, 98000, 40, 275, 'Batik Trusmi Official Store', 'Mall', 99, 2, FALSE, 1300, 148, 22),
  ('600000000000000000000010', '610000000000000000000001', 'Tunik Batik Wanita Modern Katun Halus', '/images/prod_batik_cirebon_1796358988806.jpg', 'Griya Busana Cirebon', 'Fashion', 'Formal', 'Tunik batik wanita potongan A-line yang nyaman dan anggun, dilengkapi resleting depan (busui friendly) dan saku samping fungsional.', '{"Bahan":"Katun Adem + Resleting Depan","Model":"Tunik A-Line Busui Friendly","Ukuran":"M, L, XL, XXL"}'::jsonb, 4.9, 2, 149000, 22, 485, 'Griya Busana Cirebon', 'Star+', 97, 4, FALSE, 1840, 280, 49),
  ('600000000000000000000011', '610000000000000000000001', 'Paket Hampers Oleh-Oleh Khas Cirebon Komplit', '/images/prod_kuliner_cirebon_1796358989462.jpg', 'Oleh-Oleh Arjawinangun', 'Kuliner', 'Oleh-Oleh', 'Keranjang besek bambu cantik berisi Sirup Rempah Tjampolay, Emping Melinjo renyah, Kerupuk Udang Asli, Keripik Singkong Gepuk, dan Kopi Sangrai Cirebon 150g. Siap kirim ke seluruh Indonesia.', '{"Isi":"Sirup, Emping, Kerupuk Udang, Keripik, Kopi","Kemasan":"Besek Bambu + Bubble Wrap","Sertifikasi":"Halal MUI & P-IRT","Berat":"1.4 kg"}'::jsonb, 5.0, 2, 135000, 28, 740, 'Pusat Oleh-Oleh Arjawinangun', 'Mall', 99, 3, TRUE, 2700, 435, 82),
  ('600000000000000000000012', '610000000000000000000001', 'Kopi Sangrai Robusta Pantura Cirebon 250g', '/images/prod_kuliner_cirebon_1796358989462.jpg', 'Kopi Pantura', 'Kuliner', 'Minuman', 'Biji kopi robusta pilihan sangrai medium-dark dengan aroma cokelat dan karamel yang kuat. Tersedia pilihan giling halus untuk tubruk maupun biji utuh.', '{"Varian":"Biji Utuh / Giling Halus / Kasar","Roasting":"Medium-Dark Fresh Roast","Berat":"250 gram"}'::jsonb, 4.8, 1, 55000, 50, 390, 'Kedai Kopi Pantura', 'Star', 95, 6, FALSE, 1420, 185, 31),
  ('600000000000000000000013', '610000000000000000000001', 'Sirup Rempah Asli Cirebon Botol Kaca 250ml', '/images/prod_kuliner_cirebon_1796358989462.jpg', 'Rasa Keraton', 'Kuliner', 'Minuman', 'Sirup legendaris racikan gula tebu murni dan rempah pilihan khas Cirebon. Segar disajikan dengan es batu, susu, atau campuran es campur.', '{"Komposisi":"Gula Tebu Murni & Rempah Alami","Volume":"250 ml (Botol Kaca)","MasaSimpan":"12 Bulan"}'::jsonb, 4.9, 1, 38000, 60, 950, 'Pusat Oleh-Oleh Arjawinangun', 'Mall', 99, 3, FALSE, 2150, 330, 64),
  ('600000000000000000000014', '610000000000000000000001', 'Emping Melinjo & Kerupuk Udang Super 500g', '/images/prod_kuliner_cirebon_1796358989462.jpg', 'Kios Bu Yanti Pasar', 'Kuliner', 'Camilan', 'Emping melinjo tipis gurih tanpa pengawet berpadu kerupuk udang renyah khas pesisir Cirebon. Kemasan standing pouch kedap udara agar tetap renyah.', '{"Berat":"500 gram","Kemasan":"Standing Pouch Kedap Udara","TanpaPengawet":"Ya, 100% Alami"}'::jsonb, 4.8, 1, 45000, 45, 510, 'Kios Bu Yanti Pasar', 'Reguler', 90, 15, FALSE, 1280, 150, 24),
  ('600000000000000000000015', '610000000000000000000001', 'TWS Earbuds Bluetooth 5.3 Bass Jernih', '/images/prod_home_audio_1796358988901.jpg', 'SoundCore ID', 'Elektronik', 'Audio', 'Earbuds nirkabel dengan peredam bising panggilan ENC, daya tahan baterai hingga 28 jam dengan casing pengisi daya USB-C, serta tahan percikan air IPX5.', '{"Konektivitas":"Bluetooth 5.3 Low Latency","Baterai":"28 Jam + USB-C Fast Charge","Ketahanan":"Tahan Air IPX5","Fitur":"ENC Noise Reduction"}'::jsonb, 4.8, 2, 199000, 25, 670, 'SoundCore ID Official', 'Mall', 98, 3, TRUE, 2600, 410, 74),
  ('600000000000000000000016', '610000000000000000000001', 'Speaker Bluetooth Mini Portable Matte Black', '/images/prod_home_audio_1796358988901.jpg', 'SoundCore ID', 'Elektronik', 'Audio', 'Speaker portable ringkas dengan bass bertenaga 360 derajat, koneksi Bluetooth 5.3 stabil hingga 15 meter, slot microSD, dan baterai awet 12 jam.', '{"Konektivitas":"Bluetooth 5.3 & Slot microSD","Baterai":"12 Jam Pemutaran","Output":"10W Stereo 360 Bass","Warna":"Matte Black"}'::jsonb, 4.9, 1, 159000, 19, 340, 'SoundCore ID Official', 'Mall', 98, 3, FALSE, 1650, 245, 41),
  ('600000000000000000000017', '610000000000000000000001', 'Paket Combo Audio TWS + Speaker Mini', '/images/prod_home_audio_1796358988901.jpg', 'Arjawinangun Tech', 'Elektronik', 'Audio', 'Paket hemat berisi 1 unit TWS Earbuds Matte Black dan 1 unit Speaker Bluetooth Portable. Cocok untuk menemani kerja, belajar, dan bersantai di rumah.', '{"Paket":"1x TWS Earbuds + 1x Speaker Mini","Konektivitas":"Bluetooth 5.3 + USB-C","Garansi":"Garansi Toko 6 Bulan"}'::jsonb, 4.9, 1, 325000, 10, 120, 'Arjawinangun Tech', 'Star', 94, 10, FALSE, 820, 98, 14),
  ('600000000000000000000018', '610000000000000000000001', 'Sandal & Sepatu Anak Sekolah Ringan', '/images/prod_sneakers_orange_1796358988055.jpg', 'Tomkins Junior', 'Sepatu', 'Anak', 'Sepatu anak fleksibel dengan perekat velcro praktis sehingga mudah dipakai sendiri. Bahan empuk, ringan, dan tahan lama untuk sekolah maupun bermain.', '{"Material":"Kanvas Lembut & Perekat Velcro","Ukuran":"28 - 35","Cocok":"Anak TK & SD"}'::jsonb, 4.8, 1, 129000, 27, 280, 'Gudang Sepatu Cirebon', 'Star', 94, 9, FALSE, 1340, 168, 27)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.product_reviews (id, product_id, user_id, name, rating, comment) VALUES
  ('630000000000000000000001', '600000000000000000000001', '610000000000000000000004', 'Dewi Lestari', 5, 'Barang asli sesuai foto, pengemasan dari Pasar Arjawinangun super rapi dan cepat sampai!'),
  ('630000000000000000000002', '600000000000000000000001', '610000000000000000000005', 'Ahmad Fauzi', 5, 'Kualitas mantap harga bersahabat. Penjual ramah dan pengiriman ke Cirebon cuma sehari.'),
  ('630000000000000000000051', '600000000000000000000006', '610000000000000000000005', 'Ahmad Fauzi', 5, 'Kualitas mantap harga bersahabat. Penjual ramah dan pengiriman ke Cirebon cuma sehari.'),
  ('630000000000000000000052', '600000000000000000000006', '610000000000000000000006', 'Rina Kurniawan', 4.5, 'Bahannya nyaman dipakai dan jahitan rapi. Pasti langganan lagi di toko ini.'),
  ('630000000000000000000101', '600000000000000000000011', '610000000000000000000006', 'Rina Kurniawan', 5, 'Sudah order kedua kalinya, kualitas selalu konsisten dan dapat gratis ongkir!'),
  ('630000000000000000000141', '600000000000000000000015', '610000000000000000000007', 'Putri Wulandari', 5, 'Barang asli sesuai foto, pengemasan dari Pasar Arjawinangun super rapi dan cepat sampai!')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.orders (
  id, user_id, order_items, total_items, shipping_address, payment_method,
  items_price, tax_price, shipping_price, total_price, is_paid, paid_on, is_delivered, delivered_on
) VALUES
  (
    '640000000000000000000001',
    '610000000000000000000004',
    '[{"id":"600000000000000000000006","name":"Kemeja Batik Mega Mendung Terracotta Lengan Panjang","image":"/images/prod_batik_cirebon_1796358988806.jpg","price":175000,"qty":1,"count":20},{"id":"600000000000000000000011","name":"Paket Hampers Oleh-Oleh Khas Cirebon Komplit","image":"/images/prod_kuliner_cirebon_1796358989462.jpg","price":135000,"qty":1,"count":28}]'::jsonb,
    2,
    '{"address":"Jl. Pahlawan No. 18, Tegalgubug","city":"Arjawinangun, Kab. Cirebon","pincode":"45162","state":"Jawa Barat"}'::jsonb,
    'ShopeePay / QRIS',
    310000, 0, 0, 310000, TRUE, NOW() - INTERVAL '2 days', TRUE, NOW() - INTERVAL '1 day'
  ),
  (
    '640000000000000000000002',
    '610000000000000000000001',
    '[{"id":"600000000000000000000001","name":"Sepatu Lari Aerostreet Runner Oranye","image":"/images/prod_sneakers_orange_1796358988055.jpg","price":189000,"qty":1,"count":24}]'::jsonb,
    1,
    '{"address":"Kompleks Pasar Baru Blok A No. 5","city":"Arjawinangun, Kab. Cirebon","pincode":"45162","state":"Jawa Barat"}'::jsonb,
    'COD (Bayar di Tempat)',
    189000, 0, 0, 189000, FALSE, NULL, FALSE, NULL
  )
ON CONFLICT (id) DO NOTHING;
