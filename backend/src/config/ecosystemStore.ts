import fs from "fs";
import path from "path";
import {
  buildDemoShops,
  CORE_CATEGORIES,
  CourierSeed,
  DEMO_COURIERS,
  DEMO_FEED_ITEMS,
  DEMO_SERVICES,
  DEMO_VOUCHERS,
  FeedItemSeed,
  inferShopType,
  normalizeShopType,
  ServiceSeed,
  ShopSeed,
  VoucherSeed,
} from "../data/ecosystem";

export interface ServiceBooking {
  _id: string;
  serviceId: string;
  serviceTitle: string;
  providerId: string;
  providerName: string;
  providerPhone?: string;
  skillCategory?: string;
  buyerId: string;
  buyerName: string;
  buyerPhone?: string;
  scheduledDate: string;
  address: string;
  notes: string;
  quotedPrice: number;
  status: "menunggu" | "diterima" | "ditolak" | "berjalan" | "selesai";
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  senderId: string;
  senderName: string;
  text: string;
  offerPrice?: number;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  buyerId: string;
  buyerName: string;
  shopId: string;
  shopName: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface AppNotification {
  _id: string;
  userId: string;
  title: string;
  body: string;
  type: "order" | "promo" | "chat" | "booking" | "system";
  isRead: boolean;
  createdAt: string;
}

export interface LoyaltyAccount {
  userId: string;
  coins: number;
  transactions: Array<{
    _id: string;
    label: string;
    coinsDelta: number;
    createdAt: string;
  }>;
}

export const FEEDBACK_CATEGORIES = [
  "Fitur Aplikasi",
  "Katalog & Produk",
  "Layanan Jasa",
  "Kurir & Pengantaran",
  "Keluhan & Laporan",
  "Lainnya",
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export interface FeedbackRecord {
  _id: string;
  senderName: string;
  senderContact?: string;
  category: FeedbackCategory;
  message: string;
  rating?: number;
  status: "baru" | "ditinjau" | "selesai";
  adminNote?: string;
  createdAt: string;
}

export interface DisputeRecord {
  _id: string;
  orderId: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: "terbuka" | "ditinjau" | "selesai";
  resolution?: string;
  createdAt: string;
}

export const DELIVERY_STATUS_FLOW = [
  "siap_ambil",
  "menuju_toko",
  "diambil_toko",
  "diantar",
  "sudah_sampai",
  "dibayar",
] as const;

export type DeliveryStatus = (typeof DELIVERY_STATUS_FLOW)[number];

export interface DeliveryTask {
  _id: string;
  orderId: string;
  courierId: string;
  courierName: string;
  shopName?: string;
  shopPhone?: string;
  buyerName?: string;
  buyerPhone?: string;
  pickupLocation: string;
  dropoffAddress: string;
  shippingMode: string;
  fee: number;
  codAmount?: number;
  status: DeliveryStatus;
  proofNote?: string;
  acceptedAt?: string;
  pickedUpAt?: string;
  arrivedAt?: string;
  paidAt?: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  _id: string;
  actorId: string;
  actorName: string;
  action: string;
  target: string;
  createdAt: string;
}

export interface JastipRequest {
  _id: string;
  buyerId: string;
  buyerName: string;
  itemsNote: string;
  pickupStore: string;
  deliveryAddress: string;
  estimatedBudget: number;
  serviceFee: number;
  paymentMethod: "COD (Bayar di Tempat)";
  status: "menunggu" | "diproses" | "dibeli" | "diantar" | "selesai";
  createdAt: string;
}

export interface EcosystemState {
  shops: ShopSeed[];
  couriers: CourierSeed[];
  services: ServiceSeed[];
  serviceBookings: ServiceBooking[];
  jastipRequests: JastipRequest[];
  vouchers: VoucherSeed[];
  feedItems: FeedItemSeed[];
  favorites: Record<string, string[]>;
  conversations: Conversation[];
  notifications: AppNotification[];
  loyaltyAccounts: Record<string, LoyaltyAccount>;
  disputes: DisputeRecord[];
  deliveries: DeliveryTask[];
  feedbacks: FeedbackRecord[];
  auditLogs: AuditLogEntry[];
  idempotencyKeys: Record<string, string>;
}

const DEFAULT_BOOKINGS: ServiceBooking[] = Array.from({ length: 10 }, (_, i) => {
  const svc = DEMO_SERVICES[i % DEMO_SERVICES.length];
  const statuses: ServiceBooking["status"][] = [
    "menunggu",
    "diterima",
    "berjalan",
    "selesai",
    "menunggu",
  ];
  return {
    _id: `bk-${String(i + 1).padStart(3, "0")}`,
    serviceId: svc._id,
    serviceTitle: svc.title,
    providerId: svc.providerId,
    providerName: svc.providerName,
    providerPhone: svc.phone,
    skillCategory: svc.skillCategory,
    buyerId: i % 2 === 0 ? "610000000000000000000008" : "610000000000000000000004",
    buyerName: i % 2 === 0 ? "Siti Rahma (Pembeli)" : "Dewi Lestari",
    buyerPhone: i % 2 === 0 ? "6281298765432" : "6281398765431",
    scheduledDate: new Date(Date.now() + (i + 1) * 86400000).toISOString().slice(0, 10),
    address: `Jl. Raya Arjawinangun No. ${15 + i}, Cirebon`,
    notes: i % 2 === 0 ? "Mohon konfirmasi sebelum berangkat." : "Bawa peralatan lengkap ya.",
    quotedPrice: svc.basePrice,
    status: statuses[i % statuses.length],
    createdAt: new Date(Date.now() - (10 - i) * 3600000 * 6).toISOString(),
  };
});

const DEFAULT_DELIVERIES: DeliveryTask[] = [
  {
    _id: "del-001",
    orderId: "640000000000000000000015",
    courierId: "kurir-01",
    courierName: "Rizky Pratama",
    shopName: "Aerostreet Official Cirebon",
    shopPhone: "6281222333401",
    buyerName: "Siti Rahma",
    buyerPhone: "6281298765432",
    pickupLocation: "Blok A-01, Pasar Arjawinangun",
    dropoffAddress: "Jl. Pahlawan No. 24, Tegalgubug",
    shippingMode: "instant",
    fee: 12000,
    codAmount: 177000,
    status: "siap_ambil",
    updatedAt: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    _id: "del-002",
    orderId: "640000000000000000000016",
    courierId: "kurir-01",
    courierName: "Rizky Pratama",
    shopName: "Kios Sayur Segar Bu Hj. Aminah",
    shopPhone: "6281222333405",
    buyerName: "Dewi Lestari",
    buyerPhone: "6281398765431",
    pickupLocation: "Los B-01, Pasar Arjawinangun",
    dropoffAddress: "Jl. Raya Jungjang No. 12",
    shippingMode: "scheduled",
    fee: 8000,
    codAmount: 68000,
    status: "diambil_toko",
    acceptedAt: new Date(Date.now() - 5400000).toISOString(),
    pickedUpAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    _id: "del-003",
    orderId: "640000000000000000000012",
    courierId: "kurir-01",
    courierName: "Rizky Pratama",
    shopName: "Toko Beras Subur Arjawinangun",
    shopPhone: "6281222333414",
    buyerName: "Bapak Hendra",
    buyerPhone: "6281398765499",
    pickupLocation: "Ruko F-01, Pasar Arjawinangun",
    dropoffAddress: "Perum Arjawinangun Asri Blok C-4",
    shippingMode: "combined",
    fee: 10000,
    codAmount: 145000,
    status: "dibayar",
    proofNote: "Diterima oleh keluarga di teras rumah & dibayar tunai pas.",
    acceptedAt: new Date(Date.now() - 90000000).toISOString(),
    pickedUpAt: new Date(Date.now() - 88800000).toISOString(),
    arrivedAt: new Date(Date.now() - 86700000).toISOString(),
    paidAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

const DEFAULT_DISPUTES: DisputeRecord[] = [
  {
    _id: "dsp-001",
    orderId: "640000000000000000000013",
    reporterId: "610000000000000000000008",
    reporterName: "Siti Rahma (Pembeli)",
    reason: "Paket belum diterima melewati jadwal estimasi kurir lokal.",
    status: "terbuka",
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    _id: "dsp-002",
    orderId: "640000000000000000000007",
    reporterId: "610000000000000000000004",
    reporterName: "Dewi Lestari",
    reason: "Ukuran sepatu yang diterima sedikit kebesaran, ingin tukar size 40.",
    status: "ditinjau",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

const DEFAULT_CONVERSATIONS: Conversation[] = [
  {
    _id: "conv-001",
    buyerId: "610000000000000000000008",
    buyerName: "Siti Rahma (Pembeli)",
    shopId: "shop-05",
    shopName: "Kios Sayur Segar Bu Hj. Aminah",
    messages: [
      {
        _id: "msg-001",
        senderId: "610000000000000000000008",
        senderName: "Siti Rahma (Pembeli)",
        text: "Assalamualaikum Bu, cabai rawit pagi ini masih segar? Bisa nego jika ambil 3 kg?",
        createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
      },
      {
        _id: "msg-002",
        senderId: "610000000000000000000009",
        senderName: "Kios Sayur Segar Bu Hj. Aminah",
        text: "Waalaikumsalam, masih segar baru petik! Ambil 3 kg kami kasih Rp 22.000/500g ya.",
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

const DEFAULT_NOTIFICATIONS: AppNotification[] = [
  {
    _id: "ntf-001",
    userId: "all",
    title: "Festival Pilih Lokal Arjawinangun",
    body: "Pakai kode PASAR10 untuk diskon 10% atau ONGKIRGRATIS min. belanja Rp 75.000!",
    type: "promo",
    isRead: false,
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    _id: "ntf-002",
    userId: "610000000000000000000008",
    title: "Balasan Pesan dari Kios Sayur Bu Hj. Aminah",
    body: "Penjual membalas pertanyaan nego harga cabai rawit Anda.",
    type: "chat",
    isRead: false,
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

export const ecosystemState: EcosystemState = {
  shops: buildDemoShops(),
  couriers: [...DEMO_COURIERS],
  services: [...DEMO_SERVICES],
  serviceBookings: [...DEFAULT_BOOKINGS],
  jastipRequests: [
    {
      _id: "jst-001",
      buyerId: "610000000000000000000008",
      buyerName: "Siti Rahma (Pembeli)",
      itemsNote: "Empal Gentong 2 porsi + Kerupuk Melarat 2 bungkus",
      pickupStore: "Pusat Oleh-Oleh Arjawinangun",
      deliveryAddress: "Jl. Pahlawan No. 18, Arjawinangun",
      estimatedBudget: 85000,
      serviceFee: 10000,
      paymentMethod: "COD (Bayar di Tempat)",
      status: "menunggu",
      createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    },
    {
      _id: "jst-002",
      buyerId: "610000000000000000000004",
      buyerName: "Dewi Lestari",
      itemsNote: "Cabai rawit merah 500g, bawang merah 1kg, tempe 4 papan",
      pickupStore: "Los Sayur Pasar Arjawinangun",
      deliveryAddress: "Tegalgubug Blok B No. 7",
      estimatedBudget: 65000,
      serviceFee: 10000,
      paymentMethod: "COD (Bayar di Tempat)",
      status: "diproses",
      createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    },
  ],
  vouchers: [...DEMO_VOUCHERS],
  feedItems: [...DEMO_FEED_ITEMS],
  favorites: {
    "610000000000000000000008": [
      "600000000000000000000001",
      "600000000000000000000006",
    ],
  },
  conversations: [...DEFAULT_CONVERSATIONS],
  notifications: [...DEFAULT_NOTIFICATIONS],
  loyaltyAccounts: {
    "610000000000000000000008": {
      userId: "610000000000000000000008",
      coins: 262,
      transactions: [
        {
          _id: "lt-01",
          label: "Bonus Check-in Harian Pasar",
          coinsDelta: 50,
          createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
        {
          _id: "lt-02",
          label: "Apresiasi Belanja Lokal Cirebon",
          coinsDelta: 212,
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ],
    },
  },
  disputes: [...DEFAULT_DISPUTES],
  deliveries: [...DEFAULT_DELIVERIES],
  feedbacks: [
    {
      _id: "fb-001",
      senderName: "Warga Jungjang",
      senderContact: "0812****321",
      category: "Katalog & Produk",
      message: "Semoga semakin banyak kios sembako dan kuliner khas yang bergabung agar pilihan makin lengkap.",
      rating: 5,
      status: "selesai",
      adminNote: "Terima kasih atas masukannya, onboarding pedagang terus berjalan.",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      _id: "fb-002",
      senderName: "Siti Rahma",
      category: "Kurir & Pengantaran",
      message: "Alur pelacakan kurir lokal dari ambil sampai dibayar COD sangat membantu.",
      rating: 5,
      status: "ditinjau",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
  auditLogs: [
    {
      _id: "aud-001",
      actorId: "610000000000000000000001",
      actorName: "Budi Santoso (Admin Pasar)",
      action: "SEED_ECOSYSTEM",
      target: "14 kategori, 30 toko, 100 produk, 10 jasa",
      createdAt: new Date().toISOString(),
    },
  ],
  idempotencyKeys: {},
};

const STORE_DIR = path.resolve(__dirname, "../../.data");
const ECO_FILE = path.join(STORE_DIR, "ecosystem.json");

function hydrateEcosystemFromDisk() {
  try {
    if (!fs.existsSync(ECO_FILE)) return;
    const raw = fs.readFileSync(ECO_FILE, "utf8");
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.shops) && parsed.shops.length >= 30) {
      ecosystemState.shops = parsed.shops.map((s: ShopSeed) => ({
        ...s,
        shopType: normalizeShopType(s.shopType) || inferShopType(s.name, s.categorySlug),
        isVerified: Boolean(s.isVerified && s.tier === "Mall"),
      }));
    }
    if (Array.isArray(parsed.couriers) && parsed.couriers.length > 0) {
      ecosystemState.couriers = parsed.couriers;
    }
    if (Array.isArray(parsed.services) && parsed.services.length > 0) {
      ecosystemState.services = parsed.services.map((svc: any) => {
        const seedMatch = DEMO_SERVICES.find((d) => d._id === svc._id);
        return {
          ...svc,
          skillCategory: svc.skillCategory || seedMatch?.skillCategory || "Jasa Lainnya",
          phone: svc.phone || seedMatch?.phone || "",
        };
      });
    }
    if (Array.isArray(parsed.serviceBookings)) {
      ecosystemState.serviceBookings = parsed.serviceBookings;
    }
    if (Array.isArray(parsed.jastipRequests)) {
      ecosystemState.jastipRequests = parsed.jastipRequests;
    }
    if (Array.isArray(parsed.vouchers) && parsed.vouchers.length > 0) {
      ecosystemState.vouchers = parsed.vouchers;
    }
    if (Array.isArray(parsed.feedItems) && parsed.feedItems.length > 0) {
      ecosystemState.feedItems = parsed.feedItems.map((item: FeedItemSeed) => {
        if (!item.videoUrl) {
          const seedMatch = DEMO_FEED_ITEMS.find((d) => d._id === item._id);
          if (seedMatch?.videoUrl) {
            return {
              ...item,
              videoUrl: seedMatch.videoUrl,
              videoPlatform: seedMatch.videoPlatform,
            };
          }
        }
        return item;
      });
    }
    if (parsed.favorites && typeof parsed.favorites === "object") {
      ecosystemState.favorites = parsed.favorites;
    }
    if (Array.isArray(parsed.conversations)) {
      ecosystemState.conversations = parsed.conversations;
    }
    if (Array.isArray(parsed.notifications)) {
      ecosystemState.notifications = parsed.notifications;
    }
    if (parsed.loyaltyAccounts && typeof parsed.loyaltyAccounts === "object") {
      const cleaned: Record<string, LoyaltyAccount> = {};
      for (const [k, v] of Object.entries(parsed.loyaltyAccounts as Record<string, any>)) {
        cleaned[k] = {
          userId: v.userId || k,
          coins: Number(v.coins || 0),
          transactions: Array.isArray(v.transactions) ? v.transactions : [],
        };
      }
      ecosystemState.loyaltyAccounts = cleaned;
    }
    if (Array.isArray(parsed.disputes)) {
      ecosystemState.disputes = parsed.disputes;
    }
    if (Array.isArray(parsed.deliveries)) {
      const legacyMap: Record<string, DeliveryStatus> = {
        siap_ambil: "siap_ambil",
        menuju_toko: "menuju_toko",
        diambil: "diambil_toko",
        diambil_toko: "diambil_toko",
        diantar: "diantar",
        sudah_sampai: "sudah_sampai",
        selesai: "dibayar",
        dibayar: "dibayar",
      };
      ecosystemState.deliveries = parsed.deliveries.map((d: any) => {
        const seed = DEFAULT_DELIVERIES.find((s) => s._id === d._id);
        return {
          ...seed,
          ...d,
          status: legacyMap[String(d.status)] || "siap_ambil",
        };
      });
    }
    if (Array.isArray(parsed.feedbacks) && parsed.feedbacks.length > 0) {
      ecosystemState.feedbacks = parsed.feedbacks;
    }
    if (Array.isArray(parsed.auditLogs)) {
      ecosystemState.auditLogs = parsed.auditLogs;
    }
    if (parsed.idempotencyKeys && typeof parsed.idempotencyKeys === "object") {
      ecosystemState.idempotencyKeys = parsed.idempotencyKeys;
    }
  } catch (err: any) {
    console.warn("[Ecosystem Store] Failed to hydrate:", err?.message);
  }
}

export function persistEcosystemToDisk() {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    fs.writeFileSync(ECO_FILE, JSON.stringify(ecosystemState, null, 2), "utf8");
  } catch (err: any) {
    console.warn("[Ecosystem Store] Failed to persist:", err?.message);
  }
}

export function ensureLoyaltyAccount(userId: string): LoyaltyAccount {
  if (!ecosystemState.loyaltyAccounts[userId]) {
    ecosystemState.loyaltyAccounts[userId] = {
      userId,
      coins: 262,
      transactions: [
        {
          _id: `lt-${Date.now()}`,
          label: "Bonus Selamat Datang Pasar Arjawinangun",
          coinsDelta: 262,
          createdAt: new Date().toISOString(),
        },
      ],
    };
  }
  return ecosystemState.loyaltyAccounts[userId];
}

export function ensureCourierProfile(user: {
  _id: string;
  name?: string;
  phone?: string;
}): CourierSeed {
  const firstName = String(user.name || "Kurir").split(" ")[0].toLowerCase();
  const existing = ecosystemState.couriers.find(
    (c) =>
      c.userId === user._id ||
      c._id === `kurir-u-${String(user._id).slice(-6)}` ||
      (firstName && c.name.toLowerCase().includes(firstName))
  );
  if (existing) return existing;

  const created: CourierSeed = {
    _id: `kurir-u-${String(user._id).slice(-6)}`,
    userId: user._id,
    name: user.name || "Kurir Lokal Baru",
    vehicle: "Motor Kurir Lokal",
    plateNumber: "E **** PA",
    isOnline: true,
    totalDeliveries: 0,
    totalEarnings: 0,
  };
  ecosystemState.couriers.unshift(created);
  return created;
}

export function addAuditLog(actorId: string, actorName: string, action: string, target: string) {
  ecosystemState.auditLogs.unshift({
    _id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actorId,
    actorName,
    action,
    target,
    createdAt: new Date().toISOString(),
  });
  if (ecosystemState.auditLogs.length > 100) {
    ecosystemState.auditLogs.length = 100;
  }
}

export function addNotification(
  userId: string,
  title: string,
  body: string,
  type: AppNotification["type"] = "system"
) {
  ecosystemState.notifications.unshift({
    _id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    title,
    body,
    type,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  if (ecosystemState.notifications.length > 150) {
    ecosystemState.notifications.length = 150;
  }
}

export function calculateShippingFee(
  mode: string,
  shopCount: number
): number {
  const safeShops = Math.max(1, shopCount);
  switch (mode) {
    case "pickup":
      return 0;
    case "instant":
      return 12000 + (safeShops - 1) * 4000;
    case "heavy":
      return 25000 + (safeShops - 1) * 8000;
    case "combined":
      return 8000 + Math.max(0, safeShops - 1) * 2000;
    case "scheduled":
    default:
      return 8000 + (safeShops - 1) * 3000;
  }
}

export function computeVoucherDiscount(
  codeRaw: string | undefined,
  subtotal: number,
  shippingFee: number
): { valid: boolean; discount: number; code?: string; message?: string } {
  const code = String(codeRaw || "").trim().toUpperCase();
  if (!code) return { valid: false, discount: 0 };
  const voucher = ecosystemState.vouchers.find(
    (v) => v.code.toUpperCase() === code && v.isActive
  );
  if (!voucher) {
    return { valid: false, discount: 0, message: "Kode voucher tidak ditemukan." };
  }
  if (voucher.usedCount >= voucher.quota) {
    return { valid: false, discount: 0, message: "Kuota voucher telah habis." };
  }
  if (subtotal < voucher.minSpend) {
    return {
      valid: false,
      discount: 0,
      message: `Minimal belanja Rp ${voucher.minSpend.toLocaleString("id-ID")} untuk kode ${voucher.code}.`,
    };
  }
  let discount = 0;
  if (voucher.discountType === "percent") {
    discount = Math.min(voucher.maxDiscount, Math.round((subtotal * voucher.discountValue) / 100));
  } else if (voucher.discountType === "free_shipping") {
    discount = Math.min(shippingFee, voucher.maxDiscount);
  } else {
    discount = Math.min(subtotal, voucher.discountValue);
  }
  return { valid: true, discount, code: voucher.code, message: `Voucher ${voucher.code} berhasil diterapkan!` };
}

export { CORE_CATEGORIES };

hydrateEcosystemFromDisk();
persistEcosystemToDisk();
