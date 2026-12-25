import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  serverTimestamp,
} from "firebase/firestore";
import {
  auth,
  db,
  isFirebaseConfigured,
  handleFirestoreError,
  OperationType,
} from "../config/firebase";
import { Product } from "../store/@types";
import { ShopTier } from "../store/@types/productDetails";
import { getFallbackImage } from "../utils/format";

export const DEFAULT_MARKETPLACE_CATEGORIES: Array<{
  slug: string;
  name: string;
}> = [
  { slug: "sayur-bumbu", name: "Sayur & Bumbu" },
  { slug: "buah-segar", name: "Buah Segar" },
  { slug: "daging-ikan", name: "Daging & Ikan" },
  { slug: "pasar-ayam", name: "Pasar Ayam" },
  { slug: "beras-sembako", name: "Beras & Sembako" },
  { slug: "jajanan-kuliner", name: "Jajanan & Kuliner" },
  { slug: "kebutuhan-rumah", name: "Kebutuhan Rumah" },
  { slug: "toko-bangunan", name: "Toko Bangunan" },
  { slug: "alat-tukang", name: "Alat Tukang" },
  { slug: "atk", name: "ATK" },
  { slug: "pasar-loak", name: "Pasar Loak" },
  { slug: "bengkel", name: "Bengkel" },
  { slug: "potong-rambut", name: "Potong Rambut" },
  { slug: "jasa", name: "Jasa" },
];

export const VALID_SHOP_TYPES = [
  "UMKM Lokal",
  "Elektronik",
  "Kuliner",
  "Fashion",
  "Jastip",
] as const;

export const VALID_COURIER_STAGES = [
  "siap_ambil",
  "menuju_toko",
  "diambil_toko",
  "diantar",
  "sudah_sampai",
  "dibayar",
] as const;

export type CourierStage = typeof VALID_COURIER_STAGES[number];

export const VALID_FEEDBACK_CATEGORIES = [
  "Saran Fitur",
  "Laporan Toko",
  "Laporan Kurir",
  "Laporan Jasa",
  "Kendala Teknis",
  "Lainnya",
] as const;

function sanitizeId(raw: string): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 120);
  return cleaned || `doc-${Date.now()}`;
}

function clampStr(raw: unknown, maxLen: number, fallback = ""): string {
  const s = typeof raw === "string" ? raw.trim() : fallback;
  return s.slice(0, maxLen);
}

function clampNum(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function isAllowedShopType(val: string): boolean {
  return (VALID_SHOP_TYPES as readonly string[]).includes(val);
}

function normalizeShopTier(raw: unknown): ShopTier {
  const val = String(raw || "").trim();
  if (val === "Mall" || val === "Star+" || val === "Star" || val === "Reguler") {
    return val;
  }
  return "Reguler";
}

export function mapFirestoreProduct(docId: string, data: Record<string, any>): Product {
  const category = String(data?.category || "Kebutuhan Harian").trim();
  const price = Number(data?.price || 0);
  const originalPrice = Number(data?.originalPrice || 0);
  const hasDiscount = originalPrice > price && price > 0;
  const flashSaleDiscountPercent =
    typeof data?.flashSaleDiscountPercent === "number"
      ? data.flashSaleDiscountPercent
      : hasDiscount
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : 0;
  const image = String(data?.image || "").trim();
  const reviews = Array.isArray(data?.reviews) ? data.reviews : [];

  return {
    _id: docId,
    user: String(data?.ownerId || data?.user || ""),
    name: String(data?.name || "Produk Lokal"),
    image: !image || image === "/images/file.jpg" ? getFallbackImage(category) : image,
    brand: String(data?.brand || "UMKM Arjawinangun"),
    category,
    categorySlug: data?.categorySlug ? String(data.categorySlug) : undefined,
    type: String(data?.type || data?.shopType || "UMKM Lokal"),
    unit: data?.unit ? String(data.unit) : undefined,
    sizes: Array.isArray(data?.sizes) ? data.sizes : undefined,
    shopId: data?.shopId ? String(data.shopId) : undefined,
    shopName: data?.shopName ? String(data.shopName) : "Toko Pasar Arjawinangun",
    shopTier: normalizeShopTier(data?.shopTier || data?.tier),
    shopType: data?.shopType ? String(data.shopType) : "UMKM Lokal",
    description: String(data?.description || "Produk lokal Pasar Arjawinangun."),
    specs: data?.specs && typeof data.specs === "object" ? data.specs : undefined,
    rating: Number(data?.rating || 4.8),
    reviews,
    numReviews: Number(data?.numReviews ?? reviews.length),
    price,
    ...(originalPrice > 0 ? { originalPrice } : {}),
    flashSaleActive: Boolean(data?.flashSaleActive),
    flashSaleOffered: Boolean(data?.flashSaleOffered),
    flashSaleDiscountPercent,
    count: Math.max(0, Number(data?.count ?? 0)),
    soldCount: Math.max(0, Number(data?.soldCount ?? 0)),
    chatResponseRate:
      typeof data?.chatResponseRate === "number" ? data.chatResponseRate : undefined,
    chatResponseMinutes:
      typeof data?.chatResponseMinutes === "number"
        ? data.chatResponseMinutes
        : undefined,
    isPromoted: Boolean(data?.isPromoted),
  };
}

export function canUseFirebaseWrites(): boolean {
  return Boolean(
    isFirebaseConfigured &&
      db &&
      auth?.currentUser &&
      auth.currentUser.emailVerified
  );
}

// ---- Public Catalog Reads (100% direct Firestore, empty array on empty collection) ----
export async function fetchFirebaseProducts(maxItems = 100): Promise<Product[]> {
  if (!db) return [];
  const bounded = Math.max(1, Math.min(maxItems, 100));
  try {
    const orderedQuery = query(
      collection(db, "products"),
      orderBy("soldCount", "desc"),
      limit(bounded)
    );
    const snap = await getDocs(orderedQuery);
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data()));
  } catch (err) {
    // Fallback query without orderBy if any document lacks soldCount or index is building
    try {
      const simpleQuery = query(collection(db, "products"), limit(bounded));
      const snap = await getDocs(simpleQuery);
      return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data()));
    } catch (innerErr) {
      console.warn("Firestore products read fallback:", innerErr);
      return [];
    }
  }
}

export async function fetchFirebaseRecommendedProducts(maxItems = 100): Promise<Product[]> {
  return fetchFirebaseProducts(maxItems);
}

export async function fetchFirebaseFlashSaleProducts(maxItems = 12): Promise<Product[]> {
  if (!db) return [];
  const bounded = Math.max(1, Math.min(maxItems, 50));
  try {
    const flashQuery = query(
      collection(db, "products"),
      where("flashSaleActive", "==", true),
      limit(bounded)
    );
    const snap = await getDocs(flashQuery);
    return snap.docs
      .map((d) => mapFirestoreProduct(d.id, d.data()))
      .sort(
        (a, b) =>
          (b.flashSaleDiscountPercent || 0) - (a.flashSaleDiscountPercent || 0) ||
          (b.soldCount || 0) - (a.soldCount || 0)
      );
  } catch (err) {
    console.warn("Firestore flash sale read fallback:", err);
    return [];
  }
}

export async function searchFirebaseProducts(
  keyword: string,
  maxItems = 100
): Promise<Product[]> {
  if (!db) return [];
  const term = String(keyword || "").trim().toLowerCase();
  if (!term) {
    return fetchFirebaseProducts(maxItems);
  }

  // Exact category match uses indexed Firestore `where` query first
  const exactCategory = DEFAULT_MARKETPLACE_CATEGORIES.find(
    (c) => c.name.toLowerCase() === term || c.slug.toLowerCase() === term
  );

  let docs: Product[] = [];
  if (exactCategory) {
    try {
      const catQuery = query(
        collection(db, "products"),
        where("category", "==", exactCategory.name),
        limit(Math.max(1, Math.min(maxItems, 100)))
      );
      const snap = await getDocs(catQuery);
      docs = snap.docs.map((d) => mapFirestoreProduct(d.id, d.data()));
    } catch (err) {
      console.warn("Firestore category query fallback:", err);
    }
  }

  if (docs.length > 0) {
    return docs.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
  }

  // General keyword search across Firestore product fields
  const allProducts = await fetchFirebaseProducts(maxItems);
  return allProducts.filter((p) => {
    const haystack = [
      p.name,
      p.category,
      p.brand,
      p.description,
      p.shopName,
      p.shopType,
      p.type,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(term);
  });
}

export async function fetchFirebaseProductById(
  productId: string
): Promise<Product | null> {
  if (!db || !productId) return null;
  const cleanId = sanitizeId(productId);
  try {
    const snap = await getDoc(doc(db, "products", cleanId));
    if (!snap.exists()) return null;
    return mapFirestoreProduct(snap.id, snap.data());
  } catch (err) {
    console.warn("Firestore product detail read failed:", err);
    return null;
  }
}

export async function fetchFirebaseShops(maxItems = 50): Promise<any[] | null> {
  if (!db) return null;
  try {
    const q = query(collection(db, "shops"), limit(Math.min(maxItems, 50)));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
  } catch {
    return null;
  }
}

export async function fetchFirebaseServices(maxItems = 50): Promise<any[] | null> {
  if (!db) return null;
  try {
    const q = query(collection(db, "services"), limit(Math.min(maxItems, 50)));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
  } catch {
    return null;
  }
}

// ---- Toko (UMKM Lokal / Elektronik / Kuliner / Fashion / Jastip) ----
export async function saveFirebaseShop(payload: {
  id?: string;
  name: string;
  description?: string;
  city: string;
  blockLocation?: string;
  shopType: string;
}): Promise<boolean> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const shopId = sanitizeId(payload.id || `shop-${uid.slice(0, 12)}`);
  const shopType = isAllowedShopType(payload.shopType)
    ? payload.shopType
    : "UMKM Lokal";
  const path = `shops/${shopId}`;
  try {
    const ref = doc(db, "shops", shopId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: shopId,
        ownerId: uid,
        name: clampStr(payload.name, 60, "Toko Pasar"),
        description: clampStr(payload.description, 500, ""),
        city: clampStr(payload.city, 80, "Arjawinangun, Kab. Cirebon"),
        blockLocation: clampStr(payload.blockLocation, 80, "Blok Pasar"),
        shopType,
        tier: "Reguler",
        isOpen: true,
        isVerified: false,
        rating: 5,
        totalSold: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: clampStr(payload.name, 60, "Toko Pasar"),
        description: clampStr(payload.description, 500, ""),
        city: clampStr(payload.city, 80, "Arjawinangun, Kab. Cirebon"),
        blockLocation: clampStr(payload.blockLocation, 80, "Blok Pasar"),
        shopType,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---- Produk ----
export async function saveFirebaseProduct(payload: {
  id?: string;
  shopId: string;
  shopName: string;
  shopType?: string;
  name: string;
  brand?: string;
  category: string;
  description: string;
  image?: string;
  price: number;
  count: number;
}): Promise<boolean> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const productId = sanitizeId(payload.id || `prod-${Date.now()}`);
  const shopId = sanitizeId(payload.shopId);
  const path = `products/${productId}`;
  try {
    const shopRef = doc(db, "shops", shopId);
    const shopSnap = await getDoc(shopRef);
    if (!shopSnap.exists()) {
      await saveFirebaseShop({
        id: shopId,
        name: payload.shopName || "Toko Pasar",
        city: "Arjawinangun, Kab. Cirebon",
        shopType: payload.shopType || "UMKM Lokal",
      });
    }
    await setDoc(doc(db, "products", productId), {
      id: productId,
      ownerId: uid,
      shopId,
      shopName: clampStr(payload.shopName, 60, "Toko Pasar"),
      shopType:
        payload.shopType && isAllowedShopType(payload.shopType)
          ? payload.shopType
          : "UMKM Lokal",
      name: clampStr(payload.name, 150, "Produk Lokal"),
      brand: clampStr(payload.brand, 80, "UMKM Arjawinangun"),
      category: clampStr(payload.category, 80, "Kebutuhan Harian"),
      description: clampStr(payload.description, 1500, "Produk segar Pasar Arjawinangun."),
      image: clampStr(payload.image, 500, "/images/hero_pasar_banner_1796358987778.jpg"),
      price: clampNum(payload.price, 100, 1000000000, 10000),
      count: Math.floor(clampNum(payload.count, 0, 100000, 10)),
      soldCount: 0,
      flashSaleActive: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---- Jasa (1 Kategori Keahlian Utama) ----
export async function saveFirebaseService(payload: {
  id?: string;
  providerName: string;
  skillCategory: string;
  title: string;
  description: string;
  phone: string;
  basePrice: number;
  unitLabel: string;
  city: string;
}): Promise<boolean> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) return false;
  if (Array.isArray(payload.skillCategory)) {
    throw new Error("Penyedia jasa hanya boleh memilih 1 kategori keahlian.");
  }
  const uid = auth.currentUser.uid;
  const serviceId = sanitizeId(payload.id || `svc-${uid.slice(0, 12)}`);
  const cleanPhone = clampStr(payload.phone, 24, "081234567890").replace(
    /[^0-9+\-\s]/g,
    ""
  );
  const path = `services/${serviceId}`;
  try {
    const ref = doc(db, "services", serviceId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: serviceId,
        providerId: uid,
        providerName: clampStr(payload.providerName, 80, "Mitra Jasa"),
        skillCategory: clampStr(payload.skillCategory, 60, "Servis Rumah"),
        title: clampStr(payload.title, 120, "Layanan Jasa Lokal"),
        description: clampStr(payload.description, 1000, "Layanan cepat area Arjawinangun."),
        phone: cleanPhone.length >= 6 ? cleanPhone : "081234567890",
        basePrice: clampNum(payload.basePrice, 0, 1000000000, 50000),
        unitLabel: clampStr(payload.unitLabel, 40, "kunjungan"),
        city: clampStr(payload.city, 80, "Arjawinangun"),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        providerName: clampStr(payload.providerName, 80, "Mitra Jasa"),
        skillCategory: clampStr(payload.skillCategory, 60, "Servis Rumah"),
        title: clampStr(payload.title, 120, "Layanan Jasa Lokal"),
        description: clampStr(payload.description, 1000, "Layanan cepat area Arjawinangun."),
        phone: cleanPhone.length >= 6 ? cleanPhone : "081234567890",
        basePrice: clampNum(payload.basePrice, 0, 1000000000, 50000),
        unitLabel: clampStr(payload.unitLabel, 40, "kunjungan"),
        city: clampStr(payload.city, 80, "Arjawinangun"),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---- Pesanan COD & Poin ----
export async function createFirebaseCodOrder(payload: {
  id: string;
  itemsPrice: number;
  shippingPrice: number;
  discountAmount?: number;
  pointsUsed?: number;
  pointsDiscount?: number;
  totalPrice: number;
  totalItems: number;
  shippingCity?: string;
  shippingAddressText?: string;
}): Promise<boolean> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const orderId = sanitizeId(payload.id);
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, "orders", orderId), {
      id: orderId,
      buyerId: uid,
      buyerName: clampStr(auth.currentUser.displayName || "Pembeli", 100, "Pembeli"),
      paymentMethod: "COD (Bayar di Tempat)",
      itemsPrice: clampNum(payload.itemsPrice, 0, 1000000000, 0),
      shippingPrice: clampNum(payload.shippingPrice, 0, 10000000, 0),
      discountAmount: clampNum(payload.discountAmount, 0, 100000000, 0),
      pointsUsed: Math.floor(clampNum(payload.pointsUsed, 0, 1000000, 0)),
      pointsDiscount: clampNum(payload.pointsDiscount, 0, 100000000, 0),
      totalPrice: clampNum(payload.totalPrice, 0, 1000000000, 0),
      totalItems: Math.max(1, Math.floor(clampNum(payload.totalItems, 1, 10000, 1))),
      shippingCity: clampStr(payload.shippingCity, 80, "Arjawinangun"),
      shippingAddressText: clampStr(payload.shippingAddressText, 300, "Arjawinangun"),
      status: "menunggu",
      isPaid: false,
      isDelivered: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchMyFirebaseOrders(): Promise<any[]> {
  if (!db || !auth?.currentUser) return [];
  const uid = auth.currentUser.uid;
  const path = "orders";
  try {
    const q = query(
      collection(db, path),
      where("buyerId", "==", uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---- Kurir 6 Tahap ----
export async function advanceFirebaseDeliveryStatus(
  deliveryId: string,
  nextStatus: CourierStage,
  proofNote?: string
): Promise<boolean> {
  if (!canUseFirebaseWrites() || !db) return false;
  if (!(VALID_COURIER_STAGES as readonly string[]).includes(nextStatus)) {
    throw new Error("Status kurir tidak valid.");
  }
  const id = sanitizeId(deliveryId);
  const path = `deliveries/${id}`;
  try {
    await updateDoc(doc(db, "deliveries", id), {
      status: nextStatus,
      ...(proofNote ? { proofNote: clampStr(proofNote, 300) } : {}),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchMyFirebaseDeliveries(role: "courier" | "buyer"): Promise<any[]> {
  if (!db || !auth?.currentUser) return [];
  const uid = auth.currentUser.uid;
  const field = role === "courier" ? "courierId" : "buyerId";
  try {
    const q = query(collection(db, "deliveries"), where(field, "==", uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "deliveries");
  }
}

// ---- Kotak Saran & Laporan ----
export async function submitFirebaseFeedback(payload: {
  id?: string;
  senderName: string;
  category: string;
  message: string;
  rating?: number;
}): Promise<boolean> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const feedbackId = sanitizeId(payload.id || `fb-${Date.now()}`);
  const category = (VALID_FEEDBACK_CATEGORIES as readonly string[]).includes(
    payload.category
  )
    ? payload.category
    : "Saran Fitur";
  const path = `feedbacks/${feedbackId}`;
  try {
    await setDoc(doc(db, "feedbacks", feedbackId), {
      id: feedbackId,
      userId: uid,
      senderName: clampStr(payload.senderName, 100, "Warga Pasar"),
      category,
      message: clampStr(payload.message, 1500, "Saran untuk Pasar Arjawinangun"),
      ...(payload.rating
        ? { rating: clampNum(payload.rating, 1, 5, 5) }
        : {}),
      status: "baru",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---- Poin / Daily Check-in ----
export async function claimFirebaseDailyCheckIn(): Promise<{
  synced: boolean;
  coins: number;
}> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) {
    return { synced: false, coins: 0 };
  }
  const uid = auth.currentUser.uid;
  const today = new Date().toISOString().slice(0, 10);
  const path = `loyalty/${uid}`;
  try {
    const ref = doc(db, "loyalty", uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        coins: 10,
        lastCheckInDate: today,
        updatedAt: serverTimestamp(),
      });
      return { synced: true, coins: 10 };
    }
    const data = snap.data();
    if (data.lastCheckInDate === today) {
      return { synced: true, coins: Number(data.coins || 0) };
    }
    const nextCoins = Number(data.coins || 0) + 10;
    await updateDoc(ref, {
      coins: nextCoins,
      lastCheckInDate: today,
      updatedAt: serverTimestamp(),
    });
    return { synced: true, coins: nextCoins };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---- Explicit Bounded Sample Sync (<= 5 docs, never run automatically on mount) ----
export async function syncSampleCatalogToFirebase(): Promise<{
  syncedDocs: number;
}> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) {
    throw new Error("Masuk dengan akun Google terverifikasi terlebih dahulu.");
  }
  const uid = auth.currentUser.uid;
  const shopId = sanitizeId(`shop-${uid.slice(0, 12)}`);
  await saveFirebaseShop({
    id: shopId,
    name: "Toko Contoh Pasar ARJ",
    description: "Sinkronisasi katalog contoh UMKM Lokal Pasar Arjawinangun.",
    city: "Arjawinangun, Kab. Cirebon",
    blockLocation: "Blok A",
    shopType: "UMKM Lokal",
  });
  await saveFirebaseProduct({
    id: sanitizeId(`prod-${uid.slice(0, 8)}-1`),
    shopId,
    shopName: "Toko Contoh Pasar ARJ",
    shopType: "UMKM Lokal",
    name: "Kerupuk Udang Arjawinangun",
    brand: "UMKM Lokal",
    category: "Kuliner & Makanan",
    description: "Kerupuk udang gurih khas Arjawinangun, siap COD.",
    price: 25000,
    count: 20,
  });
  await saveFirebaseService({
    id: sanitizeId(`svc-${uid.slice(0, 12)}`),
    providerName: clampStr(auth.currentUser.displayName || "Mitra Jasa", 80, "Mitra Jasa"),
    skillCategory: "Servis Rumah",
    title: "Servis Listrik & Lampu Rumah",
    description: "Perbaikan instalasi listrik rumah tangga area Arjawinangun.",
    phone: "081234567890",
    basePrice: 50000,
    unitLabel: "kunjungan",
    city: "Arjawinangun",
  });
  return { syncedDocs: 3 };
}
