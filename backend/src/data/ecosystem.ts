import { ShopTier } from "../@types/Product";

export type UserRole = "buyer" | "seller" | "courier" | "provider" | "admin";

export interface CategorySeed {
  slug: string;
  name: string;
  icon: string;
  subcategories: string[];
  keywords: string[];
}

export const CORE_CATEGORIES: CategorySeed[] = [
  {
    slug: "sayur-bumbu",
    name: "Sayur & Bumbu",
    icon: "leaf",
    subcategories: ["Sayuran Hijau", "Bumbu Dapur", "Cabai & Bawang"],
    keywords: ["Sayur", "Bumbu", "Bayam", "Cabai", "Bawang"],
  },
  {
    slug: "buah-segar",
    name: "Buah Segar",
    icon: "apple",
    subcategories: ["Mangga Cirebon", "Buah Lokal", "Buah Potong"],
    keywords: ["Buah", "Mangga", "Pisang", "Jeruk"],
  },
  {
    slug: "daging-ikan",
    name: "Daging & Ikan",
    icon: "fish",
    subcategories: ["Daging Sapi", "Ikan Segar", "Seafood Pesisir"],
    keywords: ["Daging", "Ikan", "Udang", "Bandeng"],
  },
  {
    slug: "pasar-ayam",
    name: "Pasar Ayam",
    icon: "fire",
    subcategories: ["Ayam Potong", "Ayam Kampung", "Telur"],
    keywords: ["Ayam", "Telur", "Ceker", "Ati"],
  },
  {
    slug: "beras-sembako",
    name: "Beras & Sembako",
    icon: "shopping",
    subcategories: ["Beras Pandan Wangi", "Minyak & Gula", "Tepung & Mie"],
    keywords: ["Beras", "Sembako", "Minyak", "Gula"],
  },
  {
    slug: "jajanan-kuliner",
    name: "Jajanan & Kuliner",
    icon: "coffee",
    subcategories: ["Oleh-Oleh Cirebon", "Minuman Segar", "Camilan Pasar"],
    keywords: ["Kuliner", "Empal", "Nasi Lengko", "Emping", "Sirup", "Kopi"],
  },
  {
    slug: "kebutuhan-rumah",
    name: "Kebutuhan Rumah",
    icon: "home",
    subcategories: ["Peralatan Dapur", "Kebersihan", "Plastik & Wadah"],
    keywords: ["Rumah", "Sabun", "Pel", "Wajan"],
  },
  {
    slug: "toko-bangunan",
    name: "Toko Bangunan",
    icon: "build",
    subcategories: ["Semen & Cat", "Pipa & Kran", "Keramik"],
    keywords: ["Bangunan", "Semen", "Cat", "Pipa"],
  },
  {
    slug: "alat-tukang",
    name: "Alat Tukang",
    icon: "tool",
    subcategories: ["Perkakas Tangan", "Bor & Gerinda", "Safety Kerja"],
    keywords: ["Tukang", "Palu", "Obeng", "Bor", "Meteran"],
  },
  {
    slug: "atk",
    name: "ATK",
    icon: "book",
    subcategories: ["Buku & Kertas", "Alat Tulis", "Perlengkapan Sekolah"],
    keywords: ["ATK", "Pulpen", "Buku", "Kertas", "Spidol"],
  },
  {
    slug: "pasar-loak",
    name: "Pasar Loak",
    icon: "swap",
    subcategories: ["Elektronik Bekas", "Koleksi & Antik", "Furnitur Second"],
    keywords: ["Loak", "Bekas", "Antik", "Sepeda"],
  },
  {
    slug: "bengkel",
    name: "Bengkel",
    icon: "car",
    subcategories: ["Servis Motor", "Ban & Oli", "Aki & Kelistrikan"],
    keywords: ["Bengkel", "Oli", "Ban", "Servis"],
  },
  {
    slug: "potong-rambut",
    name: "Potong Rambut",
    icon: "scissor",
    subcategories: ["Barbershop", "Salon Wanita", "Perawatan Rambut"],
    keywords: ["Rambut", "Barber", "Cukur", "Salon"],
  },
  {
    slug: "jasa",
    name: "Jasa",
    icon: "thunderbolt",
    subcategories: ["Tukang Listrik", "Laundry", "Servis AC", "Jahit"],
    keywords: ["Jasa", "Listrik", "AC", "Laundry", "Jahit"],
  },
];

export const SHOP_TYPES = [
  "UMKM Lokal",
  "Elektronik",
  "Kuliner",
  "Fashion",
  "Jastip",
] as const;

export type ShopType = (typeof SHOP_TYPES)[number];

export function normalizeShopType(raw: unknown): ShopType | null {
  const value = String(raw || "").trim().toLowerCase();
  switch (value) {
    case "umkm lokal":
    case "umkm":
    case "umkm_lokal":
      return "UMKM Lokal";
    case "elektronik":
    case "electronic":
    case "electronics":
      return "Elektronik";
    case "kuliner":
    case "makanan":
    case "minuman":
      return "Kuliner";
    case "fashion":
    case "batik":
    case "pakaian":
    case "sepatu":
      return "Fashion";
    case "jastip":
    case "jasa titip":
      return "Jastip";
    default:
      return null;
  }
}

export function shopTypeToCategory(shopType: ShopType): {
  slug: string;
  name: string;
} {
  switch (shopType) {
    case "Kuliner":
      return { slug: "jajanan-kuliner", name: "Jajanan & Kuliner" };
    case "Elektronik":
      return { slug: "kebutuhan-rumah", name: "Kebutuhan Rumah" };
    case "Fashion":
      return { slug: "jasa", name: "Fashion & Lokal" };
    case "Jastip":
      return { slug: "jasa", name: "Jastip" };
    case "UMKM Lokal":
    default:
      return { slug: "beras-sembako", name: "UMKM Lokal" };
  }
}

export function inferShopType(name = "", categorySlug = ""): ShopType {
  const hay = `${name} ${categorySlug}`.toLowerCase();
  if (hay.includes("jastip") || hay.includes("titip")) return "Jastip";
  if (
    hay.includes("soundcore") ||
    hay.includes("elektronik") ||
    hay.includes("audio") ||
    hay.includes("teknik") ||
    hay.includes("gadget")
  ) {
    return "Elektronik";
  }
  if (
    hay.includes("batik") ||
    hay.includes("aerostreet") ||
    hay.includes("fashion") ||
    hay.includes("sepatu") ||
    hay.includes("baju")
  ) {
    return "Fashion";
  }
  if (
    hay.includes("kuliner") ||
    hay.includes("oleh-oleh") ||
    hay.includes("kopi") ||
    hay.includes("jajanan") ||
    hay.includes("kios bu yanti")
  ) {
    return "Kuliner";
  }
  return "UMKM Lokal";
}

export interface ShopSeed {
  _id: string;
  ownerId: string;
  name: string;
  description: string;
  city: string;
  blockLocation: string;
  tier: ShopTier;
  shopType: ShopType;
  categorySlug: string;
  categoryName: string;
  isOpen: boolean;
  isVerified: boolean;
  mallRequested?: boolean;
  rating: number;
  totalSold: number;
  chatResponseRate: number;
}

const SHOP_NAMES: Array<{
  name: string;
  catSlug: string;
  tier: ShopTier;
  block: string;
  shopType: ShopType;
}> = [
  { name: "Aerostreet Official Cirebon", catSlug: "jasa", tier: "Mall", block: "Blok A-01", shopType: "Fashion" },
  { name: "Batik Trusmi Official Store", catSlug: "jajanan-kuliner", tier: "Mall", block: "Blok A-02", shopType: "Fashion" },
  { name: "Pusat Oleh-Oleh Arjawinangun", catSlug: "jajanan-kuliner", tier: "Mall", block: "Blok A-03", shopType: "Kuliner" },
  { name: "SoundCore ID Official", catSlug: "kebutuhan-rumah", tier: "Mall", block: "Blok A-04", shopType: "Elektronik" },
  { name: "Kios Sayur Segar Bu Hj. Aminah", catSlug: "sayur-bumbu", tier: "Star+", block: "Los B-01", shopType: "UMKM Lokal" },
  { name: "Lapak Bumbu Dapur Mang Udin", catSlug: "sayur-bumbu", tier: "Star", block: "Los B-02", shopType: "UMKM Lokal" },
  { name: "Kios Tani Jungjang Segar", catSlug: "sayur-bumbu", tier: "Reguler", block: "Los B-05", shopType: "UMKM Lokal" },
  { name: "Toko Buah Indramayu-Cirebon", catSlug: "buah-segar", tier: "Star+", block: "Los C-01", shopType: "UMKM Lokal" },
  { name: "Lapak Mangga Harum Manis Bu Sari", catSlug: "buah-segar", tier: "Star", block: "Los C-04", shopType: "UMKM Lokal" },
  { name: "Kios Daging Sapi Barokah", catSlug: "daging-ikan", tier: "Star+", block: "Los D-01", shopType: "UMKM Lokal" },
  { name: "Ikan Laut Gebang Segar", catSlug: "daging-ikan", tier: "Star", block: "Los D-03", shopType: "UMKM Lokal" },
  { name: "Pasar Ayam Potong Kang Dedi", catSlug: "pasar-ayam", tier: "Star+", block: "Los E-01", shopType: "UMKM Lokal" },
  { name: "Kios Ayam Kampung & Telur Bu Tuti", catSlug: "pasar-ayam", tier: "Star", block: "Los E-02", shopType: "UMKM Lokal" },
  { name: "Toko Beras Subur Arjawinangun", catSlug: "beras-sembako", tier: "Mall", block: "Ruko F-01", shopType: "UMKM Lokal" },
  { name: "Agen Sembako Hemat Jaya", catSlug: "beras-sembako", tier: "Star+", block: "Ruko F-02", shopType: "UMKM Lokal" },
  { name: "Warung Sembako Maju Bersama", catSlug: "beras-sembako", tier: "Reguler", block: "Ruko F-06", shopType: "UMKM Lokal" },
  { name: "Kedai Kopi Pantura", catSlug: "jajanan-kuliner", tier: "Star", block: "Blok G-02", shopType: "Kuliner" },
  { name: "Kios Bu Yanti Pasar", catSlug: "jajanan-kuliner", tier: "Reguler", block: "Blok G-05", shopType: "Kuliner" },
  { name: "Toserba Rumah Kita Arjawinangun", catSlug: "kebutuhan-rumah", tier: "Star+", block: "Ruko H-01", shopType: "UMKM Lokal" },
  { name: "Perlengkapan Dapur Berkah", catSlug: "kebutuhan-rumah", tier: "Star", block: "Ruko H-04", shopType: "UMKM Lokal" },
  { name: "TB Sinar Jaya Bangunan", catSlug: "toko-bangunan", tier: "Mall", block: "Jl. Raya No. 12", shopType: "UMKM Lokal" },
  { name: "TB Putra Arjawinangun", catSlug: "toko-bangunan", tier: "Star+", block: "Jl. Pahlawan No. 9", shopType: "UMKM Lokal" },
  { name: "Sumber Teknik & Elektronik", catSlug: "alat-tukang", tier: "Star+", block: "Ruko I-02", shopType: "Elektronik" },
  { name: "Perkakas Pantura Mandiri", catSlug: "alat-tukang", tier: "Star", block: "Ruko I-05", shopType: "UMKM Lokal" },
  { name: "ATK Pelajar & Kantor Cerdas", catSlug: "atk", tier: "Star+", block: "Ruko J-01", shopType: "UMKM Lokal" },
  { name: "Toko Buku & Fotokopi Al-Ikhlas", catSlug: "atk", tier: "Star", block: "Ruko J-03", shopType: "UMKM Lokal" },
  { name: "Jastip Kilat Arjawinangun Express", catSlug: "jasa", tier: "Star+", block: "Pos Jastip K-01", shopType: "Jastip" },
  { name: "Jastip Warga Tegalgubug", catSlug: "jasa", tier: "Star", block: "Pos Jastip K-04", shopType: "Jastip" },
  { name: "Bengkel Motor Pantura Jaya", catSlug: "bengkel", tier: "Star+", block: "Jl. By Pass No. 3", shopType: "UMKM Lokal" },
  { name: "Barbershop Mas Raka & Jasa Kilat", catSlug: "potong-rambut", tier: "Star", block: "Ruko L-02", shopType: "UMKM Lokal" },
];

export function buildDemoShops(): ShopSeed[] {
  return SHOP_NAMES.map((s, idx) => {
    const cat = CORE_CATEGORIES.find((c) => c.slug === s.catSlug) || CORE_CATEGORIES[0];
    return {
      _id: `shop-${String(idx + 1).padStart(2, "0")}`,
      ownerId:
        idx === 0
          ? "610000000000000000000001"
          : idx === 4
          ? "610000000000000000000009"
          : `seller-demo-${String(idx + 1).padStart(2, "0")}`,
      name: s.name,
      description: `Mitra ${s.shopType} terpercaya di ${s.block}, Pasar Arjawinangun, Kab. Cirebon. Transaksi langsung COD (Bayar di Tempat).`,
      city: idx % 5 === 0 ? "Tegalgubug, Arjawinangun" : "Arjawinangun, Kab. Cirebon",
      blockLocation: s.block,
      tier: s.tier,
      shopType: s.shopType,
      categorySlug: cat.slug,
      categoryName: cat.name,
      isOpen: idx !== 27,
      isVerified: s.tier === "Mall",
      mallRequested: s.tier !== "Mall" && idx % 6 === 0,
      rating: Number((4.6 + (idx % 5) * 0.1).toFixed(1)),
      totalSold: 120 + ((idx * 73) % 850),
      chatResponseRate: 90 + (idx % 10),
    };
  });
}

export interface ExtraProductSpec {
  catSlug: string;
  items: Array<{
    name: string;
    brand: string;
    unit: string;
    price: number;
    stock: number;
    image: string;
    shopIdx: number;
    sizes?: string[];
  }>;
}

const IMG_KULINER = "/images/prod_kuliner_cirebon_1796358989462.jpg";
const IMG_BATIK = "/images/prod_batik_cirebon_1796358988806.jpg";
const IMG_SNEAKER = "/images/prod_sneakers_orange_1796358988055.jpg";
const IMG_LOAFER = "/images/prod_leather_loafers_1796358987813.jpg";
const IMG_AUDIO = "/images/prod_home_audio_1796358988901.jpg";
const IMG_HERO = "/images/hero_pasar_banner_1796358987778.jpg";

export const EXTRA_ECOSYSTEM_ITEMS: ExtraProductSpec[] = [
  {
    catSlug: "sayur-bumbu",
    items: [
      { name: "Cabai Rawit Merah Segar Petik Pagi", brand: "Tani Arjawinangun", unit: "500 g", price: 24000, stock: 40, image: IMG_KULINER, shopIdx: 4 },
      { name: "Bawang Merah Brebes Super Kering", brand: "Tani Pantura", unit: "1 kg", price: 32000, stock: 55, image: IMG_KULINER, shopIdx: 5 },
      { name: "Paket Sayur Sop Komplit Siap Masak", brand: "Kios Bu Hj. Aminah", unit: "paket", price: 12000, stock: 35, image: IMG_KULINER, shopIdx: 4 },
      { name: "Bayam Hijau & Kangkung Hidroponik", brand: "Kebun Jungjang", unit: "ikat", price: 4500, stock: 80, image: IMG_KULINER, shopIdx: 6 },
      { name: "Tomat Merah Segar Grade A", brand: "Kios Bu Hj. Aminah", unit: "1 kg", price: 14000, stock: 50, image: IMG_KULINER, shopIdx: 4 },
      { name: "Paket Bumbu Dapur Lengkap (Jahe, Kunyit, Lengkuas)", brand: "Mang Udin Bumbu", unit: "paket", price: 10000, stock: 60, image: IMG_KULINER, shopIdx: 5 },
    ],
  },
  {
    catSlug: "buah-segar",
    items: [
      { name: "Mangga Gedong Gincu Cirebon Matang Pohon", brand: "Kebun Cirebon", unit: "1 kg", price: 28000, stock: 45, image: IMG_KULINER, shopIdx: 7 },
      { name: "Mangga Harum Manis Super Pilihan", brand: "Lapak Bu Sari", unit: "1 kg", price: 22000, stock: 60, image: IMG_KULINER, shopIdx: 8 },
      { name: "Pisang Cavendish Lokal Sisir Manis", brand: "Toko Buah Pantura", unit: "sisir", price: 19000, stock: 30, image: IMG_KULINER, shopIdx: 7 },
      { name: "Jeruk Peras Segar Manis Asam", brand: "Lapak Bu Sari", unit: "1 kg", price: 18000, stock: 40, image: IMG_KULINER, shopIdx: 8 },
      { name: "Semangka Merah Tanpa Biji Dingin", brand: "Toko Buah Pantura", unit: "buah", price: 26000, stock: 22, image: IMG_KULINER, shopIdx: 7 },
      { name: "Alpukat Mentega Pulen Pilihan", brand: "Lapak Bu Sari", unit: "1 kg", price: 30000, stock: 28, image: IMG_KULINER, shopIdx: 8 },
    ],
  },
  {
    catSlug: "daging-ikan",
    items: [
      { name: "Daging Sapi Lokal Segar Bagian Sandung Lamur", brand: "Barokah Daging", unit: "500 g", price: 68000, stock: 25, image: IMG_KULINER, shopIdx: 9 },
      { name: "Ikan Bandeng Cabut Duri Pesisir Gebang", brand: "Ikan Gebang", unit: "1 kg", price: 38000, stock: 30, image: IMG_KULINER, shopIdx: 10 },
      { name: "Udang Windu Segar Ukuran Sedang", brand: "Ikan Gebang", unit: "500 g", price: 54000, stock: 18, image: IMG_KULINER, shopIdx: 10 },
      { name: "Tetelan & Tulang Iga Sapi untuk Sop", brand: "Barokah Daging", unit: "1 kg", price: 75000, stock: 15, image: IMG_KULINER, shopIdx: 9 },
      { name: "Ikan Kembung Banjar Segar Harian", brand: "Ikan Gebang", unit: "500 g", price: 21000, stock: 35, image: IMG_KULINER, shopIdx: 10 },
      { name: "Daging Sapi Giling Halus Tanpa Lemak", brand: "Barokah Daging", unit: "500 g", price: 65000, stock: 20, image: IMG_KULINER, shopIdx: 9 },
    ],
  },
  {
    catSlug: "pasar-ayam",
    items: [
      { name: "Ayam Broiler Potong Segar Utuh", brand: "Kang Dedi Ayam", unit: "ekor", price: 39000, stock: 40, image: IMG_KULINER, shopIdx: 11 },
      { name: "Ayam Kampung Asli Potong Bersih", brand: "Bu Tuti Ayam", unit: "ekor", price: 82000, stock: 14, image: IMG_KULINER, shopIdx: 12 },
      { name: "Fillet Dada Ayam Tanpa Tulang Segar", brand: "Kang Dedi Ayam", unit: "500 g", price: 29000, stock: 35, image: IMG_KULINER, shopIdx: 11 },
      { name: "Telur Ayam Negeri Fresh Peternak", brand: "Bu Tuti Ayam", unit: "1 kg", price: 28000, stock: 70, image: IMG_KULINER, shopIdx: 12 },
      { name: "Sayap & Paha Ayam Marinasi Siap Goreng", brand: "Kang Dedi Ayam", unit: "500 g", price: 26000, stock: 25, image: IMG_KULINER, shopIdx: 11 },
      { name: "Telur Ayam Kampung Omega Alami", brand: "Bu Tuti Ayam", unit: "10 butir", price: 27000, stock: 30, image: IMG_KULINER, shopIdx: 12 },
    ],
  },
  {
    catSlug: "beras-sembako",
    items: [
      { name: "Beras Pandan Wangi Pulen Cirebon", brand: "Beras Subur", unit: "5 kg", price: 76000, stock: 50, image: IMG_HERO, shopIdx: 13 },
      { name: "Beras Medium Rojolele Karung Hemat", brand: "Agen Hemat Jaya", unit: "10 kg", price: 138000, stock: 35, image: IMG_HERO, shopIdx: 14 },
      { name: "Minyak Goreng Kelapa Sawit Kemasan Pouch", brand: "Sembako Jaya", unit: "2 L", price: 34000, stock: 80, image: IMG_HERO, shopIdx: 14 },
      { name: "Gula Pasir Kristal Putih Murni", brand: "Sembako Jaya", unit: "1 kg", price: 17500, stock: 90, image: IMG_HERO, shopIdx: 15 },
      { name: "Tepung Terigu Protein Sedang Serbaguna", brand: "Maju Bersama", unit: "1 kg", price: 12500, stock: 65, image: IMG_HERO, shopIdx: 15 },
      { name: "Paket Sembako Warga Hemat (Beras+Minyak+Gula)", brand: "Beras Subur", unit: "paket", price: 118000, stock: 40, image: IMG_HERO, shopIdx: 13 },
    ],
  },
  {
    catSlug: "jajanan-kuliner",
    items: [
      { name: "Bumbu Empal Gentong Instan Khas Cirebon", brand: "Dapur Cirebon", unit: "paket", price: 22000, stock: 45, image: IMG_KULINER, shopIdx: 2 },
      { name: "Kerupuk Melarat Goreng Pasir Warna-Warni", brand: "Kios Bu Yanti", unit: "bungkus", price: 15000, stock: 60, image: IMG_KULINER, shopIdx: 17 },
      { name: "Rengginang Lorjuk Gurih Siap Goreng", brand: "Oleh-Oleh Arjawinangun", unit: "500 g", price: 29000, stock: 40, image: IMG_KULINER, shopIdx: 2 },
      { name: "Terasi Udang Rebon Asli Cirebon", brand: "Rasa Pesisir", unit: "250 g", price: 19000, stock: 50, image: IMG_KULINER, shopIdx: 17 },
      { name: "Es Kopi Susu Gula Aren Botol Literan", brand: "Kopi Pantura", unit: "1 L", price: 58000, stock: 25, image: IMG_KULINER, shopIdx: 16 },
      { name: "Paket Nasi Lengko & Tempe Goreng Frozen", brand: "Dapur Pantura", unit: "porsi", price: 24000, stock: 30, image: IMG_KULINER, shopIdx: 2 },
    ],
  },
  {
    catSlug: "kebutuhan-rumah",
    items: [
      { name: "Sabun Cuci Piring Jeruk Nipis Refill", brand: "Rumah Kita", unit: "750 mL", price: 15000, stock: 75, image: IMG_HERO, shopIdx: 18 },
      { name: "Set Alat Pel Lantai Putar Stainless", brand: "Dapur Berkah", unit: "set", price: 115000, stock: 18, image: IMG_HERO, shopIdx: 19 },
      { name: "Wajan Anti Lengket Marble 28cm", brand: "Dapur Berkah", unit: "pcs", price: 89000, stock: 24, image: IMG_HERO, shopIdx: 19 },
      { name: "Deterjen Cair Wangi Segar Keluarga", brand: "Rumah Kita", unit: "1.5 L", price: 32000, stock: 60, image: IMG_HERO, shopIdx: 18 },
      { name: "Set Kontainer Makanan Kedap Udara 6 pcs", brand: "Dapur Berkah", unit: "set", price: 55000, stock: 32, image: IMG_HERO, shopIdx: 19 },
      { name: "Sapu Ijuk & Pengki Kuat Harian", brand: "Rumah Kita", unit: "set", price: 35000, stock: 40, image: IMG_HERO, shopIdx: 18 },
    ],
  },
  {
    catSlug: "toko-bangunan",
    items: [
      { name: "Semen Portland Tiga Roda Zak", brand: "Tiga Roda", unit: "40 kg", price: 62000, stock: 120, image: IMG_HERO, shopIdx: 20 },
      { name: "Cat Tembok Interior Putih Bersih Galon", brand: "Sinar Jaya", unit: "5 kg", price: 118000, stock: 35, image: IMG_HERO, shopIdx: 20 },
      { name: "Pipa PVC 3/4 Inch Tebal AW 4 Meter", brand: "Putra Bangunan", unit: "batang", price: 38000, stock: 80, image: IMG_HERO, shopIdx: 21 },
      { name: "Keramik Lantai Motif Marmer 40x40", brand: "Sinar Jaya", unit: "dus", price: 72000, stock: 60, image: IMG_HERO, shopIdx: 20 },
      { name: "Kran Air Stainless Anti Karat 1/2 Inch", brand: "Putra Bangunan", unit: "pcs", price: 29000, stock: 45, image: IMG_HERO, shopIdx: 21 },
      { name: "Waterproofing Anti Bocor Kemasan Pail", brand: "Sinar Jaya", unit: "4 kg", price: 145000, stock: 25, image: IMG_HERO, shopIdx: 20 },
    ],
  },
  {
    catSlug: "alat-tukang",
    items: [
      { name: "Palu Kambing Gagang Fiber Anti Slip", brand: "Sumber Teknik", unit: "pcs", price: 42000, stock: 35, image: IMG_HERO, shopIdx: 22 },
      { name: "Set Obeng Presisi 12 pcs Magnetik", brand: "Perkakas Pantura", unit: "set", price: 58000, stock: 30, image: IMG_HERO, shopIdx: 23 },
      { name: "Mesin Bor Listrik Tangan 10mm", brand: "Sumber Teknik", unit: "unit", price: 285000, stock: 12, image: IMG_AUDIO, shopIdx: 22 },
      { name: "Meteran Tukang Gulung 5 Meter", brand: "Perkakas Pantura", unit: "pcs", price: 22000, stock: 50, image: IMG_HERO, shopIdx: 23 },
      { name: "Kunci Inggris Baja Chrome 10 Inch", brand: "Sumber Teknik", unit: "pcs", price: 54000, stock: 28, image: IMG_HERO, shopIdx: 22 },
      { name: "Sarung Tangan Safety Proyek Pasang", brand: "Perkakas Pantura", unit: "pasang", price: 15000, stock: 90, image: IMG_HERO, shopIdx: 23 },
    ],
  },
  {
    catSlug: "atk",
    items: [
      { name: "Kertas HVS A4 75gsm Isi 500 Lembar", brand: "ATK Cerdas", unit: "rim", price: 52000, stock: 60, image: IMG_HERO, shopIdx: 24 },
      { name: "Buku Tulis Sekolah 38 Lembar Isi 10", brand: "Al-Ikhlas", unit: "pak", price: 36000, stock: 45, image: IMG_HERO, shopIdx: 25 },
      { name: "Pulpen Gel Hitam 0.5mm Isi 12 pcs", brand: "ATK Cerdas", unit: "lusin", price: 24000, stock: 75, image: IMG_HERO, shopIdx: 24 },
      { name: "Spidol Whiteboard Permanent Hitam", brand: "Al-Ikhlas", unit: "pcs", price: 10000, stock: 80, image: IMG_HERO, shopIdx: 25 },
      { name: "Map Kancing Plastik Dokumen A4", brand: "ATK Cerdas", unit: "5 pcs", price: 18000, stock: 65, image: IMG_HERO, shopIdx: 24 },
      { name: "Kalkulator Meja 12 Digit Layar Lebar", brand: "Al-Ikhlas", unit: "unit", price: 69000, stock: 20, image: IMG_AUDIO, shopIdx: 25 },
    ],
  },
  {
    catSlug: "pasar-loak",
    items: [
      { name: "Sepeda Lipat Second Mulus Siap Pakai", brand: "Loak Kang Asep", unit: "unit", price: 650000, stock: 3, image: IMG_HERO, shopIdx: 26 },
      { name: "Kamera Analog Vintage Koleksi Normal", brand: "Loak Kang Asep", unit: "unit", price: 480000, stock: 2, image: IMG_AUDIO, shopIdx: 26 },
      { name: "Rak Buku Kayu Jati Second Kokoh", brand: "Second Cirebon", unit: "unit", price: 320000, stock: 4, image: IMG_HERO, shopIdx: 27 },
      { name: "Speaker Hi-Fi Retro Kondisi 90%", brand: "Loak Kang Asep", unit: "unit", price: 240000, stock: 5, image: IMG_AUDIO, shopIdx: 26 },
      { name: "Lampu Meja Antik Kuningan Cirebon", brand: "Second Cirebon", unit: "pcs", price: 195000, stock: 6, image: IMG_LOAFER, shopIdx: 27 },
      { name: "Set Cangkir Keramik Klasik Lawas", brand: "Loak Kang Asep", unit: "set", price: 135000, stock: 4, image: IMG_KULINER, shopIdx: 26 },
    ],
  },
  {
    catSlug: "bengkel",
    items: [
      { name: "Oli Mesin Matic Synthetik 0.8L", brand: "Pantura Jaya", unit: "botol", price: 49000, stock: 50, image: IMG_HERO, shopIdx: 28 },
      { name: "Ban Luar Tubeless Motor Matic 80/90-14", brand: "Pantura Jaya", unit: "pcs", price: 175000, stock: 20, image: IMG_HERO, shopIdx: 28 },
      { name: "Aki Kering Motor MF 5Ah Bergaransi", brand: "Pantura Jaya", unit: "unit", price: 165000, stock: 15, image: IMG_AUDIO, shopIdx: 28 },
      { name: "Kampas Rem Depan Cakram Universal", brand: "Pantura Jaya", unit: "set", price: 32000, stock: 45, image: IMG_HERO, shopIdx: 28 },
      { name: "Paket Servis Ringan + Ganti Oli Motor", brand: "Pantura Jaya", unit: "paket", price: 85000, stock: 99, image: IMG_HERO, shopIdx: 28 },
      { name: "Busi Iridium Tahan Panas Motor", brand: "Pantura Jaya", unit: "pcs", price: 45000, stock: 35, image: IMG_HERO, shopIdx: 28 },
    ],
  },
  {
    catSlug: "potong-rambut",
    items: [
      { name: "Voucher Potong Rambut Fade + Cuci Pijat", brand: "Barbershop Mas Raka", unit: "sesi", price: 35000, stock: 50, image: IMG_BATIK, shopIdx: 29 },
      { name: "Pomade Waterbased Aroma Segar 100g", brand: "Barbershop Mas Raka", unit: "pcs", price: 45000, stock: 30, image: IMG_HERO, shopIdx: 29 },
      { name: "Hair Tonic Ginseng Penyubur Rambut", brand: "Barbershop Mas Raka", unit: "botol", price: 38000, stock: 25, image: IMG_HERO, shopIdx: 29 },
      { name: "Paket Creambath & Masker Salon Wanita", brand: "Barbershop Mas Raka", unit: "sesi", price: 65000, stock: 40, image: IMG_BATIK, shopIdx: 29 },
      { name: "Minyak Rambut Kumis & Jenggot Alami", brand: "Barbershop Mas Raka", unit: "botol", price: 42000, stock: 22, image: IMG_HERO, shopIdx: 29 },
      { name: "Cukur Rambut Anak Ramah & Cepat", brand: "Barbershop Mas Raka", unit: "sesi", price: 25000, stock: 60, image: IMG_SNEAKER, shopIdx: 29 },
    ],
  },
  {
    catSlug: "jasa",
    items: [
      { name: "Jasa Pasang Lampu & Perbaikan Listrik Rumah", brand: "Listrik Kang Slamet", unit: "kunjungan", price: 75000, stock: 99, image: IMG_AUDIO, shopIdx: 29 },
      { name: "Jasa Cuci & Servis AC Split 0.5-1 PK", brand: "Sejuk AC Cirebon", unit: "unit", price: 90000, stock: 99, image: IMG_AUDIO, shopIdx: 29 },
      { name: "Laundry Kiloan Wangi Setrika Express 1 Hari", brand: "Laundry Bersih Wangi", unit: "kg", price: 9000, stock: 99, image: IMG_BATIK, shopIdx: 29 },
      { name: "Jasa Permak & Jahit Baju/Batik Rapi", brand: "Jahit Bu Nur", unit: "potong", price: 25000, stock: 99, image: IMG_BATIK, shopIdx: 1 },
    ],
  },
];

export interface CourierSeed {
  _id: string;
  userId: string;
  name: string;
  vehicle: string;
  plateNumber: string;
  isOnline: boolean;
  totalDeliveries: number;
  totalEarnings: number;
}

export const DEMO_COURIERS: CourierSeed[] = [
  { _id: "kurir-01", userId: "courier-demo-01", name: "Rizky Pratama", vehicle: "Motor Honda Beat", plateNumber: "E 4821 KI", isOnline: true, totalDeliveries: 148, totalEarnings: 2220000 },
  { _id: "kurir-02", userId: "courier-demo-02", name: "Agus Saputra", vehicle: "Motor Yamaha Gear", plateNumber: "E 5512 KZ", isOnline: true, totalDeliveries: 112, totalEarnings: 1680000 },
  { _id: "kurir-03", userId: "courier-demo-03", name: "Dian Kurnia", vehicle: "Motor Honda Vario", plateNumber: "E 3390 KA", isOnline: false, totalDeliveries: 84, totalEarnings: 1260000 },
  { _id: "kurir-04", userId: "courier-demo-04", name: "Fajar Nugroho", vehicle: "Pickup L300 (Barang Besar)", plateNumber: "E 8124 KD", isOnline: true, totalDeliveries: 62, totalEarnings: 3100000 },
  { _id: "kurir-05", userId: "courier-demo-05", name: "Yusuf Hidayat", vehicle: "Motor Suzuki Nex", plateNumber: "E 6019 KB", isOnline: true, totalDeliveries: 97, totalEarnings: 1455000 },
];

export const SERVICE_SKILL_CATEGORIES = [
  "Listrik",
  "Bengkel & Motor",
  "Potong Rambut & Salon",
  "Laundry",
  "AC & Pendingin",
  "Ledeng & Pompa",
  "Jahit & Permak",
  "Las & Bangunan",
  "Servis HP & Laptop",
  "Jasa Lainnya",
] as const;

export type ServiceSkillCategory = (typeof SERVICE_SKILL_CATEGORIES)[number];

export function normalizeWaPhone(raw?: unknown): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  if (digits.startsWith("62")) return digits;
  return digits.length >= 8 && digits.length <= 15 ? digits : "";
}

export interface ServiceSeed {
  _id: string;
  providerId: string;
  providerName: string;
  categorySlug: string;
  skillCategory: ServiceSkillCategory;
  phone: string;
  title: string;
  description: string;
  basePrice: number;
  unitLabel: string;
  durationMinutes: number;
  city: string;
  rating: number;
  completedJobs: number;
}

export const DEMO_SERVICES: ServiceSeed[] = [
  { _id: "svc-01", providerId: "prov-01", providerName: "Listrik Kang Slamet", categorySlug: "jasa", skillCategory: "Listrik", phone: "6281234560101", title: "Tukang Listrik Panggilan Arjawinangun", description: "Perbaikan korsleting, pemasangan stop kontak, MCB, dan lampu rumah bergaransi.", basePrice: 75000, unitLabel: "per kunjungan", durationMinutes: 60, city: "Arjawinangun", rating: 4.9, completedJobs: 182 },
  { _id: "svc-02", providerId: "prov-02", providerName: "Bengkel Motor Pantura Jaya", categorySlug: "bengkel", skillCategory: "Bengkel & Motor", phone: "6281234560102", title: "Servis & Ganti Oli Motor di Rumah", description: "Mekanik siap datang untuk servis ringan, ganti oli, cek aki, dan tambal ban tubeless.", basePrice: 85000, unitLabel: "per servis", durationMinutes: 45, city: "Arjawinangun", rating: 4.8, completedJobs: 245 },
  { _id: "svc-03", providerId: "prov-03", providerName: "Barbershop Mas Raka", categorySlug: "potong-rambut", skillCategory: "Potong Rambut & Salon", phone: "6281234560103", title: "Potong Rambut Pria Fade & Panggilan", description: "Cukur rapi modern di Ruko Blok L atau booking potong rambut di rumah.", basePrice: 35000, unitLabel: "per orang", durationMinutes: 30, city: "Jungjang, Arjawinangun", rating: 4.9, completedJobs: 310 },
  { _id: "svc-04", providerId: "prov-04", providerName: "Laundry Bersih Wangi", categorySlug: "jasa", skillCategory: "Laundry", phone: "6281234560104", title: "Laundry Antar-Jemput Express 1 Hari", description: "Cuci, kering, setrika rapi, parfum tahan lama dengan jemput gratis area Arjawinangun.", basePrice: 9000, unitLabel: "per kg", durationMinutes: 1440, city: "Tegalgubug", rating: 4.8, completedJobs: 420 },
  { _id: "svc-05", providerId: "prov-05", providerName: "Sejuk AC Cirebon", categorySlug: "jasa", skillCategory: "AC & Pendingin", phone: "6281234560105", title: "Cuci & Isi Freon AC Split Rumah", description: "Pembersihan indoor/outdoor, pengecekan kebocoran, dan tambah freon R32/R410.", basePrice: 90000, unitLabel: "per unit", durationMinutes: 60, city: "Arjawinangun", rating: 4.9, completedJobs: 164 },
  { _id: "svc-06", providerId: "prov-06", providerName: "Salon Cantik Bu Dewi", categorySlug: "potong-rambut", skillCategory: "Potong Rambut & Salon", phone: "6281234560106", title: "Creambath, Haircut & Rias Wisuda", description: "Perawatan rambut wanita, creambath buah segar, dan tata rias acara keluarga.", basePrice: 65000, unitLabel: "per sesi", durationMinutes: 90, city: "Arjawinangun", rating: 4.8, completedJobs: 138 },
  { _id: "svc-07", providerId: "prov-07", providerName: "Ledeng & Pompa Mang Eko", categorySlug: "jasa", skillCategory: "Ledeng & Pompa", phone: "6281234560107", title: "Perbaikan Pipa Bocor & Pompa Air", description: "Atasi keran patah, pipa mampet, pasang toren air, dan servis pompa rumah tangga.", basePrice: 80000, unitLabel: "per kunjungan", durationMinutes: 60, city: "Panguragan", rating: 4.7, completedJobs: 95 },
  { _id: "svc-08", providerId: "prov-08", providerName: "Jahit & Permak Bu Nur", categorySlug: "jasa", skillCategory: "Jahit & Permak", phone: "6281234560108", title: "Jahit Kemeja Batik & Permak Kilat", description: "Terima jahit seragam batik Cirebon, permak celana, dan pasang resleting.", basePrice: 25000, unitLabel: "per potong", durationMinutes: 120, city: "Ciwaringin", rating: 4.9, completedJobs: 210 },
  { _id: "svc-09", providerId: "prov-09", providerName: "Las & Kanopi Putra Mandiri", categorySlug: "alat-tukang", skillCategory: "Las & Bangunan", phone: "6281234560109", title: "Jasa Las Pagar, Tralis & Kanopi", description: "Pembuatan dan perbaikan pagar besi, kanopi baja ringan, dan rak usaha toko.", basePrice: 150000, unitLabel: "per survei/dp", durationMinutes: 120, city: "Arjawinangun", rating: 4.8, completedJobs: 74 },
  { _id: "svc-10", providerId: "prov-10", providerName: "Servis HP & Laptop Arjawinangun", categorySlug: "jasa", skillCategory: "Servis HP & Laptop", phone: "6281234560110", title: "Servis LCD HP, Baterai & Install Laptop", description: "Ganti layar LCD, port charger, bersihkan laptop lemot, dan install ulang software.", basePrice: 60000, unitLabel: "per diagnosa", durationMinutes: 60, city: "Arjawinangun", rating: 4.9, completedJobs: 156 },
];

export interface VoucherSeed {
  _id: string;
  code: string;
  title: string;
  discountType: "percent" | "fixed" | "free_shipping";
  discountValue: number;
  minSpend: number;
  maxDiscount: number;
  quota: number;
  usedCount: number;
  isActive: boolean;
}

export const DEMO_VOUCHERS: VoucherSeed[] = [
  { _id: "vch-01", code: "PASAR10", title: "Diskon 10% Festival Pilih Lokal", discountType: "percent", discountValue: 10, minSpend: 50000, maxDiscount: 25000, quota: 200, usedCount: 34, isActive: true },
  { _id: "vch-02", code: "ONGKIRGRATIS", title: "Gratis Ongkir Kurir Arjawinangun", discountType: "free_shipping", discountValue: 15000, minSpend: 75000, maxDiscount: 15000, quota: 300, usedCount: 82, isActive: true },
  { _id: "vch-03", code: "HEMAT15K", title: "Potongan Rp 15.000 Belanja Multitoko", discountType: "fixed", discountValue: 15000, minSpend: 100000, maxDiscount: 15000, quota: 150, usedCount: 41, isActive: true },
  { _id: "vch-04", code: "JASA20", title: "Promo Rp 20.000 Booking Jasa Pertama", discountType: "fixed", discountValue: 20000, minSpend: 70000, maxDiscount: 20000, quota: 100, usedCount: 19, isActive: true },
];

export interface FeedItemSeed {
  _id: string;
  type: "live" | "video" | "news" | "community";
  title: string;
  author: string;
  body: string;
  image: string;
  videoUrl?: string;
  videoPlatform?: "youtube" | "tiktok";
  viewers: number;
  likes: number;
  isApproved: boolean;
  createdAt: string;
}

export const DEMO_FEED_ITEMS: FeedItemSeed[] = [
  {
    _id: "feed-01",
    type: "live",
    title: "LIVE: Flash Sale Batik Mega Mendung Langsung dari Trusmi!",
    author: "Batik Trusmi Official Store",
    body: "Tonton live sore ini untuk voucher tambahan Rp 20.000 dan gratis ongkir se-Cirebon.",
    image: IMG_BATIK,
    videoUrl: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
    videoPlatform: "youtube",
    viewers: 1240,
    likes: 342,
    isApproved: true,
    createdAt: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    _id: "feed-02",
    type: "live",
    title: "LIVE: Panen Sayur & Mangga Gedong Gincu Petik Pagi",
    author: "Kios Sayur Segar Bu Hj. Aminah",
    body: "Cek kesegaran langsung sebelum dibungkus dan dikirim kurir instan Arjawinangun.",
    image: IMG_KULINER,
    videoUrl: "https://www.tiktok.com/@tiktok/live",
    videoPlatform: "tiktok",
    viewers: 685,
    likes: 198,
    isApproved: true,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    _id: "feed-03",
    type: "video",
    title: "Review 60 Detik: Sepatu Aerostreet Runner untuk Jogging",
    author: "Aerostreet Official Cirebon",
    body: "Bantalan empuk, bobot ringan 280g, cocok dipakai harian maupun olahraga.",
    image: IMG_SNEAKER,
    videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    videoPlatform: "youtube",
    viewers: 3420,
    likes: 512,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    _id: "feed-04",
    type: "news",
    title: "Kabar Pasar: Jam Operasional Pasar Baru & Layanan COD Minggu Ini",
    author: "Pengelola Pasar Arjawinangun",
    body: "Layanan kurir lokal aktif pukul 06.00 - 21.00 WIB. Gunakan kode ONGKIRGRATIS min. Rp 75.000.",
    image: IMG_HERO,
    viewers: 920,
    likes: 145,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    _id: "feed-05",
    type: "community",
    title: "Tips UMKM: Cara Foto Produk Makanan Pakai Kamera HP Agar Laris",
    author: "Komunitas UMKM Arjawinangun",
    body: "Gunakan cahaya pagi di dekat jendela, latar polos cerah, dan cantumkan satuan berat (g/kg) dengan jelas.",
    image: IMG_KULINER,
    viewers: 480,
    likes: 94,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
];
