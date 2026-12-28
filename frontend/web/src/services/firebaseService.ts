import {
  collection,
  deleteDoc,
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
  subcategories?: string[];
}> = [
  { slug: "sayur-bumbu", name: "Sayur & Bumbu", subcategories: ["Sayuran Hijau", "Bumbu Dapur", "Cabai & Bawang"] },
  { slug: "buah-segar", name: "Buah Segar", subcategories: ["Mangga Cirebon", "Buah Lokal", "Buah Potong"] },
  { slug: "daging-ikan", name: "Daging & Ikan", subcategories: ["Daging Sapi", "Ikan Segar", "Seafood Pesisir"] },
  { slug: "pasar-ayam", name: "Pasar Ayam", subcategories: ["Ayam Potong", "Ayam Kampung", "Telur"] },
  { slug: "beras-sembako", name: "Beras & Sembako", subcategories: ["Beras Pandan Wangi", "Minyak & Gula", "Tepung & Mie"] },
  { slug: "jajanan-kuliner", name: "Jajanan & Kuliner", subcategories: ["Oleh-Oleh Cirebon", "Minuman Segar", "Camilan Pasar"] },
  { slug: "kebutuhan-rumah", name: "Kebutuhan Rumah", subcategories: ["Peralatan Dapur", "Kebersihan", "Plastik & Wadah"] },
  { slug: "toko-bangunan", name: "Toko Bangunan", subcategories: ["Semen & Cat", "Pipa & Kran", "Keramik"] },
  { slug: "alat-tukang", name: "Alat Tukang", subcategories: ["Perkakas Tangan", "Bor & Gerinda", "Safety Kerja"] },
  { slug: "atk", name: "ATK", subcategories: ["Buku & Kertas", "Alat Tulis", "Perlengkapan Sekolah"] },
  { slug: "pasar-loak", name: "Pasar Loak", subcategories: ["Elektronik Bekas", "Koleksi & Antik", "Furnitur Second"] },
  { slug: "bengkel", name: "Bengkel", subcategories: ["Servis Motor", "Ban & Oli", "Aki & Kelistrikan"] },
  { slug: "potong-rambut", name: "Potong Rambut", subcategories: ["Barbershop", "Salon Wanita", "Perawatan Rambut"] },
  { slug: "jasa", name: "Jasa", subcategories: ["Tukang Listrik", "Laundry", "Servis AC", "Jahit"] },
];

export const DEFAULT_SERVICE_SKILLS = [
  "Servis Listrik",
  "Servis AC",
  "Tukang Bangunan",
  "Laundry",
  "Jahit & Permak",
  "Bengkel Motor",
  "Potong Rambut",
  "Servis HP & Elektronik",
  "Bersih Rumah",
  "Kurir & Angkut",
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
  "terkirim",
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

export interface SavedShopResult {
  id: string;
  ownerId: string;
  ownerUid: string;
  userId: string;
  name: string;
  description: string;
  city: string;
  blockLocation: string;
  shopType: string;
  tier: string;
  isOpen: boolean;
  isVerified: boolean;
}

export function isOfflineFirestoreError(err: any): boolean {
  const msg = String(err?.message || err || "").toLowerCase();
  const code = String(err?.code || "").toLowerCase();
  return (
    code === "unavailable" ||
    msg.includes("offline") ||
    msg.includes("unavailable") ||
    msg.includes("network") ||
    msg.includes("failed to get document because the client is offline")
  );
}

export function getFriendlyFirestoreError(err: any, fallback: string): string {
  if (isOfflineFirestoreError(err)) {
    return "Koneksi internet diperlukan untuk sinkronisasi dengan Firestore. Periksa jaringan Anda lalu coba lagi.";
  }
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "");
  if (code === "permission-denied" || msg.includes("permission-denied") || msg.includes("Missing or insufficient permissions")) {
    return "Akses Firestore ditolak untuk akun ini. Pastikan Anda sudah login dengan akun yang aktif.";
  }
  if (code === "unauthenticated") {
    return "Sesi login Firebase belum aktif. Silakan masuk kembali dengan akun Google atau Email.";
  }
  return fallback;
}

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

function normalizeFeedbackCategory(raw: unknown): string {
  const val = String(raw || "").trim();
  if ((VALID_FEEDBACK_CATEGORIES as readonly string[]).includes(val)) {
    return val;
  }
  const lower = val.toLowerCase();
  if (lower.includes("toko") || lower.includes("produk")) return "Laporan Toko";
  if (lower.includes("kurir") || lower.includes("antar")) return "Laporan Kurir";
  if (lower.includes("jasa")) return "Laporan Jasa";
  if (lower.includes("keluhan") || lower.includes("error") || lower.includes("teknis") || lower.includes("laporan")) {
    return "Kendala Teknis";
  }
  if (lower.includes("lain")) return "Lainnya";
  return "Saran Fitur";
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
  return Boolean(isFirebaseConfigured && db && auth?.currentUser);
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
  } catch {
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

export async function fetchMyFirebaseProducts(): Promise<Product[]> {
  if (!db || !auth?.currentUser) return [];
  try {
    const q = query(
      collection(db, "products"),
      where("ownerId", "==", auth.currentUser.uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data()));
  } catch (err) {
    console.warn("Firestore my products read failed:", err);
    return [];
  }
}

// ---- Shops (100% direct Firestore) ----
export async function fetchFirebaseShops(
  maxItems = 50,
  filters?: { q?: string; shopType?: string }
): Promise<any[]> {
  if (!db) return [];
  try {
    const bounded = Math.max(1, Math.min(maxItems, 50));
    const colRef = collection(db, "shops");
    const q = filters?.shopType && isAllowedShopType(filters.shopType)
      ? query(colRef, where("shopType", "==", filters.shopType), limit(bounded))
      : query(colRef, limit(bounded));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data() || {};
      return {
        _id: d.id,
        id: d.id,
        ownerId: data.ownerId || data.ownerUid || data.userId || "",
        ownerUid: data.ownerUid || data.ownerId || "",
        name: data.name || "Toko Pasar",
        description: data.description || "",
        city: data.city || "Arjawinangun, Kab. Cirebon",
        blockLocation: data.blockLocation || "",
        shopType: data.shopType || "UMKM Lokal",
        tier: data.tier || "Reguler",
        isOpen: data.isOpen !== false,
        isVerified: Boolean(data.isVerified),
        rating: Number(data.rating || 5),
        totalSold: Number(data.totalSold || 0),
      };
    });
    const term = String(filters?.q || "").trim().toLowerCase();
    if (!term) return list;
    return list.filter((s) =>
      `${s.name} ${s.description} ${s.city} ${s.shopType}`
        .toLowerCase()
        .includes(term)
    );
  } catch (err) {
    console.warn("Firestore shops read failed:", err);
    return [];
  }
}

export async function fetchMyFirebaseShop(): Promise<SavedShopResult | null> {
  if (!db || !auth?.currentUser) return null;
  const uid = auth.currentUser.uid;
  try {
    const directId = sanitizeId(`shop-${uid.slice(0, 12)}`);
    const directSnap = await getDoc(doc(db, "shops", directId));
    if (directSnap.exists()) {
      const data = directSnap.data() || {};
      return {
        id: directSnap.id,
        ownerId: data.ownerId || uid,
        ownerUid: data.ownerUid || data.ownerId || uid,
        userId: data.userId || data.ownerId || uid,
        name: String(data.name || ""),
        description: String(data.description || ""),
        city: String(data.city || "Arjawinangun, Kab. Cirebon"),
        blockLocation: String(data.blockLocation || "Blok Pasar"),
        shopType: String(data.shopType || "UMKM Lokal"),
        tier: String(data.tier || "Reguler"),
        isOpen: data.isOpen !== false,
        isVerified: Boolean(data.isVerified),
      };
    }

    const q = query(
      collection(db, "shops"),
      where("ownerId", "==", uid),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    const data = d.data() || {};
    return {
      id: d.id,
      ownerId: data.ownerId || uid,
      ownerUid: data.ownerUid || data.ownerId || uid,
      userId: data.userId || data.ownerId || uid,
      name: String(data.name || ""),
      description: String(data.description || ""),
      city: String(data.city || "Arjawinangun, Kab. Cirebon"),
      blockLocation: String(data.blockLocation || "Blok Pasar"),
      shopType: String(data.shopType || "UMKM Lokal"),
      tier: String(data.tier || "Reguler"),
      isOpen: data.isOpen !== false,
      isVerified: Boolean(data.isVerified),
    };
  } catch (err) {
    console.warn("Firestore my shop read failed:", err);
    return null;
  }
}

export async function fetchFirebaseShopWithProducts(idOrOwnerUid: string): Promise<{
  shop: any | null;
  products: Product[];
}> {
  if (!db || !idOrOwnerUid) {
    return { shop: null, products: [] };
  }
  const cleanId = sanitizeId(idOrOwnerUid);
  let shopDoc: any = null;
  try {
    const directSnap = await getDoc(doc(db, "shops", cleanId));
    if (directSnap.exists()) {
      shopDoc = { id: directSnap.id, ...directSnap.data() };
    } else {
      const byOwner = await getDocs(
        query(collection(db, "shops"), where("ownerId", "==", idOrOwnerUid), limit(1))
      );
      if (!byOwner.empty) {
        shopDoc = { id: byOwner.docs[0].id, ...byOwner.docs[0].data() };
      }
    }
  } catch (err) {
    console.warn("Firestore shop read failed:", err);
    return { shop: null, products: [] };
  }

  if (!shopDoc) {
    return { shop: null, products: [] };
  }

  let products: Product[] = [];
  try {
    const prodSnap = await getDocs(
      query(collection(db, "products"), where("shopId", "==", shopDoc.id), limit(100))
    );
    products = prodSnap.docs.map((d) => mapFirestoreProduct(d.id, d.data()));
  } catch {
    products = [];
  }

  const totalSold = products.reduce((sum, p) => sum + Number(p.soldCount || 0), 0);
  const avgRating =
    products.length > 0
      ? Number(
          (
            products.reduce((sum, p) => sum + Number(p.rating || 4.8), 0) /
            products.length
          ).toFixed(1)
        )
      : Number(shopDoc.rating || 5);

  return {
    shop: {
      _id: shopDoc.id,
      ownerId: shopDoc.ownerId || shopDoc.ownerUid || shopDoc.userId || "",
      ownerName: shopDoc.ownerName || shopDoc.name || "Pedagang Pasar",
      shopName: shopDoc.name || "Toko Pasar Arjawinangun",
      shopDescription: shopDoc.description || "",
      shopCity: shopDoc.city || "Arjawinangun, Kab. Cirebon",
      shopTier: shopDoc.tier || "Reguler",
      shopType: shopDoc.shopType || "UMKM Lokal",
      totalProducts: products.length,
      totalSold: Math.max(totalSold, Number(shopDoc.totalSold || 0)),
      avgRating,
    },
    products,
  };
}

// ---- Services (1 Kategori Keahlian Utama) ----
export async function fetchFirebaseServices(maxItems = 50): Promise<any[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "services"), limit(Math.min(maxItems, 50)));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
  } catch (err) {
    console.warn("Firestore services read failed:", err);
    return [];
  }
}

// ---- Toko (Save directly to shops/{shopId} and sync users/{uid}) ----
export async function saveFirebaseShop(payload: {
  id?: string;
  name: string;
  description?: string;
  city: string;
  blockLocation?: string;
  shopType: string;
}): Promise<SavedShopResult> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
  }
  const uid = auth.currentUser.uid;
  const shopId = sanitizeId(payload.id || `shop-${uid.slice(0, 12)}`);
  const shopType = isAllowedShopType(payload.shopType)
    ? payload.shopType
    : "UMKM Lokal";
  const cleanName = clampStr(payload.name, 60, "Toko Pasar");
  if (cleanName.length < 3) {
    throw new Error("Nama toko minimal 3 karakter.");
  }
  const cleanDesc = clampStr(payload.description, 500, "");
  const cleanCity = clampStr(payload.city, 80, "Arjawinangun, Kab. Cirebon");
  const cleanBlock = clampStr(payload.blockLocation, 80, "Blok Pasar");

  const path = `shops/${shopId}`;
  try {
    const ref = doc(db, "shops", shopId);
    const existing = await getDoc(ref);
    let tier = "Reguler";
    let isOpen = true;
    let isVerified = false;

    if (!existing.exists()) {
      await setDoc(ref, {
        id: shopId,
        ownerId: uid,
        ownerUid: uid,
        userId: uid,
        name: cleanName,
        description: cleanDesc,
        city: cleanCity,
        blockLocation: cleanBlock,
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
      const prev = existing.data() || {};
      tier = String(prev.tier || "Reguler");
      isOpen = prev.isOpen !== false;
      isVerified = Boolean(prev.isVerified);
      await updateDoc(ref, {
        name: cleanName,
        description: cleanDesc,
        city: cleanCity,
        blockLocation: cleanBlock,
        shopType,
        ownerUid: uid,
        userId: uid,
        updatedAt: serverTimestamp(),
      });
    }

    // Best-effort sync shop metadata to users/{uid}
    try {
      const userRef = doc(db, "users", uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const userData = userSnap.data() || {};
        const isAdminUser = Boolean(userData.isAdmin);
        const existingRoles: string[] = Array.isArray(userData.roles)
          ? userData.roles
          : ["buyer"];
        const nextRoles = Array.from(new Set([...existingRoles, "buyer", "seller"]));
        await updateDoc(userRef, {
          hasShop: true,
          shopName: cleanName,
          shopType,
          shopCity: cleanCity,
          shopDescription: cleanDesc,
          role: isAdminUser ? "admin" : "seller",
          roles: nextRoles,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal: shop document itself already saved in shops/{shopId}
    }

    return {
      id: shopId,
      ownerId: uid,
      ownerUid: uid,
      userId: uid,
      name: cleanName,
      description: cleanDesc,
      city: cleanCity,
      blockLocation: cleanBlock,
      shopType,
      tier,
      isOpen,
      isVerified,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function toggleFirebaseShopOpen(
  shopId?: string,
  nextIsOpen?: boolean
): Promise<boolean> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
  }
  const uid = auth.currentUser.uid;
  const resolvedId = sanitizeId(shopId || `shop-${uid.slice(0, 12)}`);
  const path = `shops/${resolvedId}`;
  try {
    const ref = doc(db, "shops", resolvedId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error("Data toko belum ditemukan di Firestore.");
    }
    const prevOpen = snap.data()?.isOpen !== false;
    const targetOpen = typeof nextIsOpen === "boolean" ? nextIsOpen : !prevOpen;
    await updateDoc(ref, {
      isOpen: targetOpen,
      updatedAt: serverTimestamp(),
    });
    return targetOpen;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---- Produk (Create / Update / Delete / Flash Sale) ----
export async function saveFirebaseProduct(payload: {
  id?: string;
  shopId?: string;
  shopName: string;
  shopType?: string;
  name: string;
  brand?: string;
  category: string;
  description: string;
  image?: string;
  price: number;
  count?: number;
}): Promise<Product> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
  }
  const uid = auth.currentUser.uid;
  const productId = sanitizeId(payload.id || `prod-${Date.now()}`);
  const shopId = sanitizeId(payload.shopId || `shop-${uid.slice(0, 12)}`);
  const path = `products/${productId}`;
  const cleanShopName = clampStr(payload.shopName, 60, "Toko Pasar");
  const cleanName = clampStr(payload.name, 150, "Produk Lokal");
  const cleanBrand = clampStr(payload.brand, 80, cleanShopName || "UMKM Lokal");
  const cleanCategory = clampStr(payload.category, 80, "Kebutuhan Harian");
  const cleanDesc = clampStr(payload.description, 1500, "Produk segar Pasar Arjawinangun.");
  const rawImg = String(payload.image || "").trim();
  const isSafeDataImage =
    /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawImg) &&
    rawImg.length <= 245000;
  const isSafePathOrUrl =
    (rawImg.startsWith("/images/") || /^https?:\/\//i.test(rawImg)) &&
    rawImg.length <= 500;
  const safeImage =
    isSafeDataImage || isSafePathOrUrl
      ? rawImg
      : getFallbackImage(cleanCategory);
  const cleanPrice = clampNum(payload.price, 100, 1000000000, 10000);
  const cleanCount = Math.floor(
    clampNum(payload.count === undefined ? 99 : payload.count, 0, 100000, 99)
  );
  const cleanShopType =
    payload.shopType && isAllowedShopType(payload.shopType)
      ? payload.shopType
      : "UMKM Lokal";

  try {
    const shopRef = doc(db, "shops", shopId);
    const shopSnap = await getDoc(shopRef);
    if (!shopSnap.exists()) {
      await saveFirebaseShop({
        id: shopId,
        name: cleanShopName,
        city: "Arjawinangun, Kab. Cirebon",
        shopType: cleanShopType,
      });
    }

    const prodRef = doc(db, "products", productId);
    const existing = await getDoc(prodRef);

    if (existing.exists()) {
      await updateDoc(prodRef, {
        shopName: cleanShopName,
        shopType: cleanShopType,
        name: cleanName,
        brand: cleanBrand,
        category: cleanCategory,
        description: cleanDesc,
        image: safeImage,
        price: cleanPrice,
        count: cleanCount,
        updatedAt: serverTimestamp(),
      });
      return mapFirestoreProduct(productId, {
        ...existing.data(),
        shopName: cleanShopName,
        shopType: cleanShopType,
        name: cleanName,
        brand: cleanBrand,
        category: cleanCategory,
        description: cleanDesc,
        image: safeImage,
        price: cleanPrice,
        count: cleanCount,
      });
    }

    const newDoc = {
      id: productId,
      ownerId: uid,
      shopId,
      shopName: cleanShopName,
      shopType: cleanShopType,
      name: cleanName,
      brand: cleanBrand,
      category: cleanCategory,
      description: cleanDesc,
      image: safeImage,
      price: cleanPrice,
      count: cleanCount,
      soldCount: 0,
      flashSaleActive: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(prodRef, newDoc);
    return mapFirestoreProduct(productId, newDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteFirebaseProduct(productId: string): Promise<boolean> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
  }
  const cleanId = sanitizeId(productId);
  try {
    await deleteDoc(doc(db, "products", cleanId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${cleanId}`);
  }
}

export async function toggleFirebaseFlashSale(
  productId: string,
  active: boolean,
  flashSalePrice?: number
): Promise<boolean> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
  }
  const cleanId = sanitizeId(productId);
  const path = `products/${cleanId}`;
  try {
    const ref = doc(db, "products", cleanId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error("Produk tidak ditemukan di Firestore.");
    }
    const data = snap.data() || {};
    const currentPrice = Number(data.price || 10000);
    const basePrice = Number(data.originalPrice || currentPrice);
    if (active) {
      const nextPrice = clampNum(flashSalePrice || Math.round(basePrice * 0.85), 100, basePrice, currentPrice);
      await updateDoc(ref, {
        flashSaleActive: true,
        originalPrice: basePrice,
        price: nextPrice,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        flashSaleActive: false,
        price: basePrice,
        originalPrice: basePrice,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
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
  deliveryMethod?: "pickup" | "delivery";
  buyerPhone?: string;
  shopId?: string;
  shopName?: string;
  pickupLocation?: string;
}): Promise<any> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
  }
  const uid = auth.currentUser.uid;
  const orderId = sanitizeId(payload.id);
  const path = `orders/${orderId}`;
  const deliveryMethod: "pickup" | "delivery" =
    payload.deliveryMethod === "pickup" ? "pickup" : "delivery";
  const cleanBuyerName = clampStr(
    auth.currentUser.displayName || "Pembeli",
    100,
    "Pembeli"
  );
  const cleanBuyerPhone = clampStr(payload.buyerPhone, 32, "");
  const cleanShopName = clampStr(
    payload.shopName,
    80,
    "Toko Pasar Arjawinangun"
  );
  const cleanShopId = payload.shopId ? sanitizeId(payload.shopId) : "";
  const cleanAddress = clampStr(
    payload.shippingAddressText,
    300,
    deliveryMethod === "pickup"
      ? "Ambil langsung di toko"
      : "Arjawinangun"
  );
  const cleanCity = clampStr(payload.shippingCity, 80, "Arjawinangun");
  const cleanTotal = clampNum(payload.totalPrice, 0, 1000000000, 0);
  const cleanShipping =
    deliveryMethod === "pickup"
      ? 0
      : clampNum(payload.shippingPrice, 0, 10000000, 10000);

  const orderDoc: Record<string, any> = {
    id: orderId,
    buyerId: uid,
    buyerName: cleanBuyerName,
    ...(cleanBuyerPhone ? { buyerPhone: cleanBuyerPhone } : {}),
    ...(cleanShopId ? { shopId: cleanShopId } : {}),
    shopName: cleanShopName,
    paymentMethod: "COD (Bayar di Tempat)",
    deliveryMethod,
    itemsPrice: clampNum(payload.itemsPrice, 0, 1000000000, 0),
    shippingPrice: cleanShipping,
    discountAmount: clampNum(payload.discountAmount, 0, 100000000, 0),
    pointsUsed: Math.floor(clampNum(payload.pointsUsed, 0, 1000000, 0)),
    pointsDiscount: clampNum(payload.pointsDiscount, 0, 100000000, 0),
    totalPrice: cleanTotal,
    totalItems: Math.max(1, Math.floor(clampNum(payload.totalItems, 1, 10000, 1))),
    shippingCity: cleanCity,
    shippingAddressText: cleanAddress,
    status: "menunggu",
    isPaid: false,
    isDelivered: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, "orders", orderId), orderDoc);

    // Otomatis buat tugas pengantar di koleksi deliveries jika pembeli memilih Dikirim
    if (deliveryMethod === "delivery") {
      try {
        await setDoc(doc(db, "deliveries", orderId), {
          id: orderId,
          orderId,
          buyerId: uid,
          buyerName: cleanBuyerName,
          ...(cleanBuyerPhone ? { buyerPhone: cleanBuyerPhone } : {}),
          shopName: cleanShopName,
          courierId: "unassigned",
          pickupLocation: clampStr(
            payload.pickupLocation || `${cleanShopName}, Pasar Arjawinangun`,
            200,
            "Pasar Arjawinangun"
          ),
          dropoffAddress: cleanAddress,
          fee: cleanShipping,
          codAmount: cleanTotal,
          status: "siap_ambil",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (delivErr) {
        console.warn("Auto delivery task creation warning:", delivErr);
      }
    }

    return {
      _id: orderId,
      ...orderDoc,
      shippingMode: deliveryMethod === "pickup" ? "pickup" : "delivery",
      orderItems: [],
      shippingAddress: {
        address: orderDoc.shippingAddressText,
        city: orderDoc.shippingCity,
      },
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchFirebaseOrderById(orderId: string): Promise<any | null> {
  if (!db || !auth?.currentUser || !orderId) return null;
  const cleanId = sanitizeId(orderId);
  try {
    const snap = await getDoc(doc(db, "orders", cleanId));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return {
      _id: snap.id,
      ...data,
      orderItems: Array.isArray(data.orderItems) ? data.orderItems : [],
      shippingAddress: data.shippingAddress || {
        address: data.shippingAddressText || "Arjawinangun",
        city: data.shippingCity || "Arjawinangun",
        state: "Jawa Barat",
        pincode: "45162",
      },
      createdAt: data.createdAt?.toDate
        ? data.createdAt.toDate().toISOString()
        : data.createdAt || new Date().toISOString(),
    };
  } catch (err) {
    console.warn("Firestore order detail read failed:", err);
    return null;
  }
}

export async function fetchMyFirebaseOrders(): Promise<any[]> {
  if (!db || !auth?.currentUser) return [];
  const uid = auth.currentUser.uid;
  try {
    const q = query(
      collection(db, "orders"),
      where("buyerId", "==", uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() || {};
      return {
        _id: d.id,
        ...data,
        createdAt: data.createdAt?.toDate
          ? data.createdAt.toDate().toISOString()
          : data.createdAt || "",
      };
    });
  } catch (err) {
    console.warn("Firestore my orders read failed:", err);
    return [];
  }
}

// ---- Update Profile Name in Firestore ----
export async function updateFirebaseUserProfileDoc(payload: {
  name?: string;
}): Promise<boolean> {
  if (!db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const cleanName = clampStr(payload.name, 100, "");
  if (!cleanName) return false;
  try {
    await updateDoc(doc(db, "users", uid), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---- Sistem Driver Sederhana (Ambil -> Antar -> Terkirim) ----
export async function fetchFirebaseDriverDeliveries(): Promise<any[]> {
  if (!db || !auth?.currentUser) return [];
  const uid = auth.currentUser.uid;
  const map = new Map<string, any>();

  try {
    const [openSnap, mineSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "deliveries"),
          where("courierId", "==", "unassigned"),
          limit(30)
        )
      ),
      getDocs(
        query(
          collection(db, "deliveries"),
          where("courierId", "==", uid),
          limit(30)
        )
      ),
    ]);
    openSnap.docs.forEach((d) => map.set(d.id, { _id: d.id, ...d.data() }));
    mineSnap.docs.forEach((d) => map.set(d.id, { _id: d.id, ...d.data() }));
  } catch (err) {
    console.warn("Firestore driver deliveries read failed:", err);
  }

  return Array.from(map.values()).sort((a, b) => {
    const ta = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : 0;
    const tb = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : 0;
    return tb - ta;
  });
}

export async function claimFirebaseDeliveryTask(
  deliveryId: string,
  driverName: string,
  driverPhone?: string
): Promise<boolean> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login terlebih dahulu sebagai pengantar.");
  }
  const uid = auth.currentUser.uid;
  const id = sanitizeId(deliveryId);
  const cleanName = clampStr(
    driverName || auth.currentUser.displayName || "Pengantar Lokal",
    100,
    "Pengantar Lokal"
  );
  const cleanPhone = clampStr(driverPhone, 32, "");
  const path = `deliveries/${id}`;
  try {
    const delivRef = doc(db, "deliveries", id);
    await updateDoc(delivRef, {
      courierId: uid,
      courierName: cleanName,
      ...(cleanPhone ? { courierPhone: cleanPhone } : {}),
      status: "diantar",
      proofNote: `Diambil oleh ${cleanName}`,
      updatedAt: serverTimestamp(),
    });
    // Sinkronkan juga status & driver di dokumen orders/{id}
    try {
      await updateDoc(doc(db, "orders", id), {
        driverId: uid,
        driverName: cleanName,
        ...(cleanPhone ? { driverPhone: cleanPhone } : {}),
        status: "diantar",
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal bila order berbeda id atau sudah diupdate
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markFirebaseDeliveryCompleted(
  deliveryId: string,
  orderId?: string,
  proofNote?: string
): Promise<boolean> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login terlebih dahulu.");
  }
  const uid = auth.currentUser.uid;
  const id = sanitizeId(deliveryId);
  const cleanOrderId = sanitizeId(orderId || deliveryId);
  const note = clampStr(
    proofNote || "Pesanan sudah diterima pembeli (Terkirim).",
    300
  );
  try {
    await updateDoc(doc(db, "deliveries", id), {
      status: "terkirim",
      proofNote: note,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, "orders", cleanOrderId), {
        driverId: uid,
        status: "selesai",
        isDelivered: true,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `deliveries/${id}`);
  }
}

export async function fetchFirebaseDeliveryOrders(): Promise<any[]> {
  if (!db || !auth?.currentUser) return [];
  try {
    const q = query(
      collection(db, "orders"),
      where("deliveryMethod", "==", "delivery"),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() || {};
      return {
        _id: d.id,
        ...data,
        createdAt: data.createdAt?.toDate
          ? data.createdAt.toDate().toISOString()
          : data.createdAt || "",
      };
    });
  } catch (err) {
    console.warn("Firestore delivery orders read failed:", err);
    return [];
  }
}

export async function fetchFirebaseDeliveryByOrderId(
  orderId: string
): Promise<any | null> {
  if (!db || !auth?.currentUser || !orderId) return null;
  const cleanId = sanitizeId(orderId);
  try {
    const snap = await getDoc(doc(db, "deliveries", cleanId));
    if (!snap.exists()) return null;
    return { _id: snap.id, ...snap.data() };
  } catch {
    return null;
  }
}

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
    if (nextStatus === "terkirim" || nextStatus === "dibayar") {
      try {
        await updateDoc(doc(db, "orders", id), {
          status: "selesai",
          isDelivered: true,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal
      }
    }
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
    console.warn("Firestore deliveries read failed:", err);
    return [];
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
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase untuk mengirim saran ke Firestore.");
  }
  const uid = auth.currentUser.uid;
  const feedbackId = sanitizeId(payload.id || `fb-${Date.now()}`);
  const category = normalizeFeedbackCategory(payload.category);
  const cleanMsg = clampStr(payload.message, 1500, "");
  if (cleanMsg.length < 5) {
    throw new Error("Isi saran minimal 5 karakter.");
  }
  const path = `feedbacks/${feedbackId}`;
  try {
    await setDoc(doc(db, "feedbacks", feedbackId), {
      id: feedbackId,
      userId: uid,
      senderName: clampStr(payload.senderName, 100, "Warga Pasar"),
      category,
      message: cleanMsg,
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
export async function fetchFirebaseLoyalty(): Promise<{
  coins: number;
  lastCheckInDate: string | null;
  transactions: Array<{ label: string; coinsDelta: number }>;
}> {
  if (!db || !auth?.currentUser) {
    return { coins: 0, lastCheckInDate: null, transactions: [] };
  }
  const uid = auth.currentUser.uid;
  try {
    const snap = await getDoc(doc(db, "loyalty", uid));
    if (!snap.exists()) {
      return { coins: 0, lastCheckInDate: null, transactions: [] };
    }
    const data = snap.data() || {};
    const coins = Math.max(0, Math.floor(Number(data.coins || 0)));
    const lastCheckInDate = data.lastCheckInDate ? String(data.lastCheckInDate) : null;
    return {
      coins,
      lastCheckInDate,
      transactions: lastCheckInDate
        ? [{ label: `Check-in Harian (${lastCheckInDate})`, coinsDelta: 10 }]
        : [],
    };
  } catch (err) {
    console.warn("Firestore loyalty read failed:", err);
    return { coins: 0, lastCheckInDate: null, transactions: [] };
  }
}

export async function claimFirebaseDailyCheckIn(): Promise<{
  synced: boolean;
  alreadyClaimed: boolean;
  coins: number;
}> {
  if (!db || !auth?.currentUser) {
    throw new Error("Silakan login dengan akun Firebase terlebih dahulu.");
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
      return { synced: true, alreadyClaimed: false, coins: 10 };
    }
    const data = snap.data();
    if (data.lastCheckInDate === today) {
      return {
        synced: true,
        alreadyClaimed: true,
        coins: Number(data.coins || 0),
      };
    }
    const nextCoins = Number(data.coins || 0) + 10;
    await updateDoc(ref, {
      coins: nextCoins,
      lastCheckInDate: today,
      updatedAt: serverTimestamp(),
    });
    return { synced: true, alreadyClaimed: false, coins: nextCoins };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---- Explicit Bounded Sample Sync (<= 5 docs, never run automatically on mount) ----
export async function syncSampleCatalogToFirebase(): Promise<{
  syncedDocs: number;
}> {
  if (!canUseFirebaseWrites() || !db || !auth?.currentUser) {
    throw new Error("Masuk dengan akun Firebase terlebih dahulu.");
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
    category: "Jajanan & Kuliner",
    description: "Kerupuk udang gurih khas Arjawinangun, siap COD.",
    price: 25000,
    count: 20,
  });
  await saveFirebaseService({
    id: sanitizeId(`svc-${uid.slice(0, 12)}`),
    providerName: clampStr(auth.currentUser.displayName || "Mitra Jasa", 80, "Mitra Jasa"),
    skillCategory: "Servis Listrik",
    title: "Servis Listrik & Lampu Rumah",
    description: "Perbaikan instalasi listrik rumah tangga area Arjawinangun.",
    phone: "081234567890",
    basePrice: 50000,
    unitLabel: "kunjungan",
    city: "Arjawinangun",
  });
  return { syncedDocs: 3 };
}
