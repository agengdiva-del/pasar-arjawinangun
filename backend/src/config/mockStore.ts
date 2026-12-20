import fs from "fs";
import path from "path";
import { hashSync, compare } from "bcryptjs";
import { products as seedProducts } from "../data/products";
import { users as seedUsers } from "../data/users";
import {
  buildDemoShops,
  CORE_CATEGORIES,
  EXTRA_ECOSYSTEM_ITEMS,
  ShopType,
  UserRole,
} from "../data/ecosystem";
import { ShopTier } from "../@types/Product";

export interface MockReview {
  _id: string;
  user: string;
  name: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface MockProduct {
  _id: string;
  user: string;
  name: string;
  image: string;
  brand: string;
  category: string;
  categorySlug?: string;
  type: string;
  unit?: string;
  sizes?: string[];
  shopId?: string;
  description: string;
  specs: Record<string, string>;
  rating: number;
  reviews: MockReview[];
  numReviews: number;
  price: number;
  originalPrice?: number;
  flashSaleActive?: boolean;
  flashSaleDiscountPercent?: number;
  flashSaleOffered?: boolean;
  count: number;
  soldCount: number;
  shopName: string;
  shopTier: ShopTier;
  chatResponseRate: number;
  chatResponseMinutes: number;
  isPromoted: boolean;
  impressions: number;
  clicks: number;
  ordersCount: number;
  createdAt: string;
}

export interface MockUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  verificationMethod?: "email" | "sms";
  isVerified?: boolean;
  password: string;
  isAdmin: boolean;
  role?: UserRole;
  roles?: UserRole[];
  hasShop?: boolean;
  shopId?: string;
  shopName?: string;
  shopType?: ShopType;
  shopDescription?: string;
  shopCity?: string;
  shopTier?: ShopTier;
  shopCreatedAt?: string;
  createdAt: string;
}

export interface SellerSubOrder {
  id: string;
  shopId: string;
  shopName: string;
  items: any[];
  subtotal: number;
  shippingFee: number;
  status: "menunggu" | "diproses" | "dikirim" | "selesai" | "dibatalkan";
}

export interface MockOrder {
  _id: string;
  user: string | { _id: string; id?: string; name: string; email?: string };
  orderItems: any[];
  sellerOrders?: SellerSubOrder[];
  totalItems: number;
  shippingAddress: {
    address: string;
    city: string;
    pincode: string;
    state: string;
  };
  shippingMode?: "instant" | "scheduled" | "combined" | "heavy" | "pickup";
  paymentMethod: string;
  voucherCode?: string;
  discountAmount?: number;
  pointsUsed?: number;
  pointsDiscount?: number;
  idempotencyKey?: string;
  itemsPrice: number;
  taxPrice: number;
  shippingPrice: number;
  totalPrice: number;
  isPaid: boolean;
  paidOn?: Date | string;
  isDelivered: boolean;
  deliveredOn?: Date | string;
  createdAt: string;
}

let idCounter = 500;
export const nextId = (prefix = "62000000000000000000") => {
  idCounter += 1;
  return `${prefix}${String(idCounter).padStart(4, "0")}`;
};

const demoPasswordHash = hashSync("123456", 10);

const baseUsers: MockUser[] = seedUsers.map((u, idx) => ({
  _id: `61000000000000000000${String(idx + 1).padStart(4, "0")}`,
  name: u.name,
  email: u.email,
  phone: idx === 0 ? "081200000001" : `08120000${String(1000 + idx)}`,
  verificationMethod: "email" as const,
  isVerified: true,
  password: u.password,
  isAdmin: Boolean(u.isAdmin),
  role: u.isAdmin ? "admin" : "buyer",
  roles: u.isAdmin ? ["buyer", "seller", "admin"] : ["buyer"],
  hasShop: idx === 0,
  shopId: idx === 0 ? "shop-01" : undefined,
  shopName: idx === 0 ? "Toko Pasar Arjawinangun" : "",
  shopType: idx === 0 ? ("Fashion" as ShopType) : undefined,
  shopDescription:
    idx === 0
      ? "Pusat produk unggulan lokal Cirebon & Arjawinangun: batik, sepatu, kuliner, dan elektronik."
      : "",
  shopCity: "Arjawinangun, Kab. Cirebon",
  shopTier: idx === 0 ? "Mall" : "Star",
  shopCreatedAt:
    idx === 0 ? new Date(Date.now() - 30 * 86400000).toISOString() : undefined,
  createdAt: new Date(Date.now() - (idx + 2) * 86400000).toISOString(),
}));

const extraRoleUsers: MockUser[] = [
  {
    _id: "610000000000000000000008",
    name: "Siti Rahma (Pembeli)",
    email: "pembeli@pasar.id",
    phone: "081200000008",
    verificationMethod: "email",
    isVerified: true,
    password: demoPasswordHash,
    isAdmin: false,
    role: "buyer",
    roles: ["buyer"],
    hasShop: false,
    shopName: "",
    shopCity: "Arjawinangun, Kab. Cirebon",
    shopTier: "Star",
    createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000009",
    name: "Hj. Aminah (Pedagang)",
    email: "pedagang@pasar.id",
    phone: "081200000009",
    verificationMethod: "sms",
    isVerified: true,
    password: demoPasswordHash,
    isAdmin: false,
    role: "seller",
    roles: ["buyer", "seller"],
    hasShop: true,
    shopId: "shop-05",
    shopName: "Kios Sayur Segar Bu Hj. Aminah",
    shopType: "UMKM Lokal",
    shopDescription: "Sayur segar, cabai, bawang, dan bumbu dapur langsung dari petani lokal Arjawinangun.",
    shopCity: "Los B-01, Pasar Arjawinangun",
    shopTier: "Star+",
    shopCreatedAt: new Date(Date.now() - 60 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000010",
    name: "Rizky Pratama (Kurir)",
    email: "kurir@pasar.id",
    phone: "081200000010",
    verificationMethod: "sms",
    isVerified: true,
    password: demoPasswordHash,
    isAdmin: false,
    role: "courier",
    roles: ["buyer", "courier"],
    hasShop: false,
    shopName: "",
    shopCity: "Arjawinangun, Kab. Cirebon",
    shopTier: "Star",
    createdAt: new Date(Date.now() - 40 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000011",
    name: "Kang Slamet (Penyedia Jasa)",
    email: "jasa@pasar.id",
    phone: "081200000011",
    verificationMethod: "email",
    isVerified: true,
    password: demoPasswordHash,
    isAdmin: false,
    role: "provider",
    roles: ["buyer", "provider"],
    hasShop: false,
    shopName: "",
    shopCity: "Arjawinangun, Kab. Cirebon",
    shopTier: "Star",
    createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000012",
    name: "Wawan Setiawan",
    email: "wawan@pasar.id",
    password: demoPasswordHash,
    isAdmin: false,
    role: "buyer",
    roles: ["buyer"],
    hasShop: false,
    shopCity: "Tegalgubug, Arjawinangun",
    shopTier: "Reguler",
    createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000013",
    name: "Nadia Permata",
    email: "nadia@pasar.id",
    password: demoPasswordHash,
    isAdmin: false,
    role: "buyer",
    roles: ["buyer"],
    hasShop: false,
    shopCity: "Jungjang, Arjawinangun",
    shopTier: "Reguler",
    createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000014",
    name: "Fikri Hakim",
    email: "fikri@pasar.id",
    password: demoPasswordHash,
    isAdmin: false,
    role: "buyer",
    roles: ["buyer"],
    hasShop: false,
    shopCity: "Panguragan, Cirebon",
    shopTier: "Reguler",
    createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000015",
    name: "Lina Marlina",
    email: "lina@pasar.id",
    password: demoPasswordHash,
    isAdmin: false,
    role: "buyer",
    roles: ["buyer"],
    hasShop: false,
    shopCity: "Ciwaringin, Cirebon",
    shopTier: "Reguler",
    createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
  },
  {
    _id: "610000000000000000000016",
    name: "Yoga Mahendra",
    email: "yoga@pasar.id",
    password: demoPasswordHash,
    isAdmin: false,
    role: "buyer",
    roles: ["buyer"],
    hasShop: false,
    shopCity: "Gegesik, Cirebon",
    shopTier: "Reguler",
    createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
  },
];

export const mockUsers: MockUser[] = [...baseUsers, ...extraRoleUsers];

const sampleReviewTemplates = [
  {
    name: "Dewi Lestari",
    rating: 5,
    comment:
      "Barang asli sesuai foto, pengemasan dari Pasar Arjawinangun super rapi dan cepat sampai!",
  },
  {
    name: "Ahmad Fauzi",
    rating: 5,
    comment:
      "Kualitas mantap harga bersahabat. Penjual ramah dan pengiriman ke Cirebon cuma sehari.",
  },
  {
    name: "Rina Kurniawan",
    rating: 4.5,
    comment:
      "Bahannya nyaman dipakai dan rapi. Pasti langganan lagi di kios ini.",
  },
  {
    name: "Putri Wulandari",
    rating: 5,
    comment:
      "Sudah order kedua kalinya, kualitas selalu konsisten dan dapat gratis ongkir!",
  },
];

const demoShops = buildDemoShops();

const baseProducts: MockProduct[] = seedProducts.map((p, idx) => {
  const reviewCount = Math.max(1, p.numReviews || 2);
  const seededReviews: MockReview[] = Array.from(
    { length: Math.min(reviewCount, sampleReviewTemplates.length) },
    (_, rIdx) => {
      const tpl =
        sampleReviewTemplates[(idx + rIdx) % sampleReviewTemplates.length];
      const reviewer = mockUsers[(idx + rIdx + 3) % mockUsers.length];
      return {
        _id: `63000000000000000000${String(idx * 10 + rIdx + 1).padStart(4, "0")}`,
        user: reviewer._id,
        name: tpl.name,
        rating: tpl.rating,
        comment: tpl.comment,
        createdAt: new Date(Date.now() - (rIdx + 1) * 86400000 * 3).toISOString(),
      };
    }
  );

  const cleanSpecs: Record<string, string> = {};
  if (p.specs && typeof p.specs === "object") {
    for (const [k, v] of Object.entries(p.specs)) {
      if (typeof v === "string") {
        cleanSpecs[k] = v;
      }
    }
  }

  const lowerCat = String(p.category || "").toLowerCase();
  const isFootwear = lowerCat.includes("sepatu") || p.name.toLowerCase().includes("sepatu");
  const isFashion = lowerCat.includes("fashion") || lowerCat.includes("batik");
  const defaultSizes = isFootwear
    ? ["38", "39", "40", "41", "42", "43"]
    : isFashion
    ? ["S", "M", "L", "XL"]
    : undefined;

  return {
    _id: `60000000000000000000${String(idx + 1).padStart(4, "0")}`,
    user: mockUsers[0]._id,
    name: p.name,
    image: p.image,
    brand: p.brand,
    category: p.category,
    categorySlug: lowerCat.includes("kuliner")
      ? "jajanan-kuliner"
      : lowerCat.includes("elektronik")
      ? "kebutuhan-rumah"
      : "jasa",
    type: p.type,
    unit: isFootwear ? "pasang" : "pcs",
    sizes: defaultSizes,
    shopId: `shop-${String((idx % 4) + 1).padStart(2, "0")}`,
    description: p.description,
    specs: {
      ...cleanSpecs,
      ...(defaultSizes ? { Ukuran: defaultSizes.join(", ") } : {}),
    },
    rating: p.rating,
    reviews: seededReviews,
    numReviews: seededReviews.length,
    price: p.price,
    count: p.count,
    soldCount: p.soldCount || 0,
    shopName: p.shopName || "Toko Pasar Arjawinangun",
    shopTier: p.shopTier || "Star",
    chatResponseRate: p.chatResponseRate ?? 95,
    chatResponseMinutes: p.chatResponseMinutes ?? 8,
    isPromoted: Boolean(p.isPromoted),
    impressions: p.impressions || 100,
    clicks: p.clicks || 10,
    ordersCount: p.ordersCount || 2,
    createdAt: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
  };
});

let extraIdx = 18;
const ecosystemProducts: MockProduct[] = [];
for (const group of EXTRA_ECOSYSTEM_ITEMS) {
  const cat = CORE_CATEGORIES.find((c) => c.slug === group.catSlug);
  const catName = cat ? cat.name : group.catSlug;
  for (const item of group.items) {
    extraIdx += 1;
    const shop = demoShops[item.shopIdx] || demoShops[0];
    const tpl = sampleReviewTemplates[extraIdx % sampleReviewTemplates.length];
    const ownerId =
      item.shopIdx === 4 ? "610000000000000000000009" : mockUsers[0]._id;
    ecosystemProducts.push({
      _id: `60000000000000000000${String(extraIdx).padStart(4, "0")}`,
      user: ownerId,
      name: item.name,
      image: item.image,
      brand: item.brand,
      category: catName,
      categorySlug: group.catSlug,
      type: catName,
      unit: item.unit,
      sizes: item.sizes,
      shopId: shop._id,
      description: `${item.name} kualitas pilihan dari ${shop.name} (${shop.blockLocation}, Pasar Arjawinangun). Satuan: ${item.unit}. Siap antar kurir lokal atau ambil langsung di kios.`,
      specs: {
        Kategori: catName,
        Satuan: item.unit,
        Lokasi: shop.blockLocation,
        Toko: shop.name,
      },
      rating: Number((4.6 + (extraIdx % 5) * 0.1).toFixed(1)),
      reviews: [
        {
          _id: `63000000000000000000${String(extraIdx).padStart(4, "0")}`,
          user: mockUsers[(extraIdx % 5) + 3]._id,
          name: tpl.name,
          rating: 5,
          comment: `${item.name} bagus dan cepat sampai dari ${shop.name}.`,
          createdAt: new Date(Date.now() - (extraIdx % 10) * 86400000).toISOString(),
        },
      ],
      numReviews: 1,
      price: item.price,
      count: item.stock,
      soldCount: 15 + ((extraIdx * 17) % 340),
      shopName: shop.name,
      shopTier: shop.tier,
      chatResponseRate: shop.chatResponseRate,
      chatResponseMinutes: 4 + (extraIdx % 10),
      isPromoted: extraIdx % 9 === 0,
      impressions: 120 + (extraIdx % 40) * 15,
      clicks: 15 + (extraIdx % 25) * 3,
      ordersCount: 5 + (extraIdx % 30),
      createdAt: new Date(Date.now() - extraIdx * 3600000 * 6).toISOString(),
    });
  }
}

export const mockProducts: MockProduct[] = [...baseProducts, ...ecosystemProducts];

// Seed a few active Flash Sale products (must have soldCount > 100 and lowered price)
function seedDefaultFlashSales() {
  const activeAlready = mockProducts.some((p) => p.flashSaleActive);
  if (activeAlready) return;
  let seeded = 0;
  for (const p of mockProducts) {
    if (p.soldCount > 100 && !p.flashSaleActive && seeded < 6) {
      const pct = [20, 25, 30, 15, 35, 20][seeded % 6];
      const base = p.price;
      const lowered = Math.max(1000, Math.round((base * (100 - pct)) / 10000) * 100);
      if (lowered < base) {
        p.originalPrice = base;
        p.price = lowered;
        p.flashSaleActive = true;
        p.flashSaleDiscountPercent = Math.round(((base - lowered) / base) * 100);
        p.flashSaleOffered = true;
        p.isPromoted = true;
        seeded += 1;
      }
    }
  }
}
seedDefaultFlashSales();

function buildSellerSubOrders(items: any[], shippingFee: number): SellerSubOrder[] {
  const byShop = new Map<string, { shopId: string; shopName: string; items: any[] }>();
  for (const it of items) {
    const shopName = it.shopName || "Toko Pasar Arjawinangun";
    const shopId = it.shopId || "shop-01";
    let cur = byShop.get(shopId);
    if (!cur) {
      cur = { shopId, shopName, items: [] };
      byShop.set(shopId, cur);
    }
    cur.items.push(it);
  }
  const list = Array.from(byShop.values());
  const perShopShip = list.length > 0 ? Math.round(shippingFee / list.length) : 0;
  return list.map((g, i) => ({
    id: `sub-${Date.now()}-${i + 1}`,
    shopId: g.shopId,
    shopName: g.shopName,
    items: g.items,
    subtotal: g.items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 1), 0),
    shippingFee: perShopShip,
    status: "diproses",
  }));
}

const buyerIds = mockUsers.filter((u) => !u.isAdmin).map((u) => u._id);
const shippingModes: Array<"instant" | "scheduled" | "combined" | "heavy" | "pickup"> = [
  "instant",
  "scheduled",
  "combined",
  "pickup",
  "heavy",
];
const COD_PAYMENT_METHOD = "COD (Bayar di Tempat)";

export const mockOrders: MockOrder[] = Array.from({ length: 20 }, (_, i) => {
  const p1 = mockProducts[(i * 4) % mockProducts.length];
  const p2 = mockProducts[(i * 5 + 19) % mockProducts.length];
  const items =
    i % 2 === 0
      ? [
          { id: p1._id, name: p1.name, image: p1.image, price: p1.price, qty: 1, count: p1.count, shopId: p1.shopId, shopName: p1.shopName, unit: p1.unit },
          { id: p2._id, name: p2.name, image: p2.image, price: p2.price, qty: 1, count: p2.count, shopId: p2.shopId, shopName: p2.shopName, unit: p2.unit },
        ]
      : [
          { id: p1._id, name: p1.name, image: p1.image, price: p1.price, qty: 2, count: p1.count, shopId: p1.shopId, shopName: p1.shopName, unit: p1.unit },
        ];
  const itemsPrice = items.reduce((s, it) => s + it.price * it.qty, 0);
  const mode = shippingModes[i % shippingModes.length];
  const shipFee =
    mode === "pickup" ? 0 : mode === "instant" ? 12000 : mode === "heavy" ? 25000 : 8000;
  const isDelivered = i < 10;
  const isPaid = i < 14;
  return {
    _id: `64000000000000000000${String(i + 1).padStart(4, "0")}`,
    user: buyerIds[i % buyerIds.length] || mockUsers[3]._id,
    orderItems: items,
    sellerOrders: buildSellerSubOrders(items, shipFee).map((so) => ({
      ...so,
      id: `sub-64${String(i + 1).padStart(3, "0")}-${so.shopId}`,
      status: isDelivered ? "selesai" : isPaid ? "dikirim" : "menunggu",
    })),
    totalItems: items.reduce((s, it) => s + it.qty, 0),
    shippingAddress: {
      address: `Jl. Pahlawan No. ${10 + i}, Blok ${["A", "B", "C"][i % 3]}`,
      city: i % 3 === 0 ? "Tegalgubug, Arjawinangun" : "Arjawinangun, Kab. Cirebon",
      pincode: "45162",
      state: "Jawa Barat",
    },
    shippingMode: mode,
    paymentMethod: COD_PAYMENT_METHOD,
    itemsPrice,
    taxPrice: 0,
    shippingPrice: shipFee,
    totalPrice: itemsPrice + shipFee,
    isPaid,
    paidOn: isPaid ? new Date(Date.now() - (20 - i) * 3600000 * 5).toISOString() : undefined,
    isDelivered,
    deliveredOn: isDelivered ? new Date(Date.now() - (10 - i) * 3600000 * 4).toISOString() : undefined,
    createdAt: new Date(Date.now() - (21 - i) * 3600000 * 6).toISOString(),
  };
});

const STORE_DIR = path.resolve(__dirname, "../../.data");
const STORE_FILE = path.join(STORE_DIR, "store.json");

function hydrateStoreFromDisk() {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    if (!raw) return;
    const parsed = JSON.parse(raw);

    // Upgrade old store files automatically when expanding to 100 products / role demo accounts
    const hasExpandedProducts =
      Array.isArray(parsed.products) && parsed.products.length >= 100;
    const hasDemoRoles =
      Array.isArray(parsed.users) &&
      parsed.users.some((u: MockUser) => u.email === "kurir@pasar.id");

    if (hasDemoRoles && Array.isArray(parsed.users) && parsed.users.length > 0) {
      mockUsers.splice(0, mockUsers.length, ...parsed.users);
    } else if (Array.isArray(parsed.users)) {
      const existingEmails = new Set(mockUsers.map((u) => u.email.toLowerCase()));
      for (const oldUser of parsed.users as MockUser[]) {
        if (oldUser.email && !existingEmails.has(oldUser.email.toLowerCase())) {
          mockUsers.push({
            ...oldUser,
            role: oldUser.role || (oldUser.isAdmin ? "admin" : oldUser.hasShop ? "seller" : "buyer"),
            roles: oldUser.roles || (oldUser.isAdmin ? ["buyer", "seller", "admin"] : oldUser.hasShop ? ["buyer", "seller"] : ["buyer"]),
          });
        }
      }
    }

    if (hasExpandedProducts) {
      mockProducts.splice(0, mockProducts.length, ...parsed.products);
      seedDefaultFlashSales();
    }
    if (Array.isArray(parsed.orders) && parsed.orders.length >= 20) {
      mockOrders.splice(
        0,
        mockOrders.length,
        ...parsed.orders.map((o: MockOrder) => ({
          ...o,
          paymentMethod: COD_PAYMENT_METHOD,
        }))
      );
    }
  } catch (err: any) {
    console.warn("[Local Store] Failed to hydrate disk store:", err?.message);
  }
}

export function persistStoreToDisk(): void {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    fs.writeFileSync(
      STORE_FILE,
      JSON.stringify(
        {
          users: mockUsers,
          products: mockProducts,
          orders: mockOrders,
        },
        null,
        2
      ),
      "utf8"
    );
  } catch (err: any) {
    console.warn("[Local Store] Failed to persist disk store:", err?.message);
  }
}

hydrateStoreFromDisk();
persistStoreToDisk();

export const matchMockPassword = async (entered: string, hashed: string) => {
  return compare(entered, hashed);
};

export const hashMockPassword = (password: string) => {
  return hashSync(password, 10);
};
