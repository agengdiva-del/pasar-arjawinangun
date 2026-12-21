import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { Pool } from "pg";
import { ShopTier } from "../@types/Product";
import { KeywordTelemetry } from "../services/searchRanking";

let supabaseClient: SupabaseClient | null = null;
let supabaseCheckedKey = "";
let supabasePublicClient: SupabaseClient | null = null;
let supabasePublicCheckedKey = "";
let pgPool: Pool | null = null;
let pgSchemaBootstrapped = false;

function getSupabaseEnv() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
  const legacyServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const serviceKey = secretKey || legacyServiceKey;
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();
  const jwksUrl = (process.env.SUPABASE_JWKS_URL || "").trim();
  const activeKey = serviceKey || publishableKey;
  return {
    url,
    secretKey,
    serviceKey,
    publishableKey,
    jwksUrl,
    activeKey,
  };
}

function isRealServiceKey(serviceKey: string, publishableKey = ""): boolean {
  if (!serviceKey) return false;
  if (serviceKey.startsWith("sb_publishable_")) return false;
  if (publishableKey && serviceKey === publishableKey) return false;
  if (
    serviceKey.includes("YOUR_") ||
    serviceKey.includes("[YOUR") ||
    serviceKey.length < 20
  ) {
    return false;
  }
  return true;
}

export function isSupabaseConfigured(): boolean {
  const { url, serviceKey, publishableKey } = getSupabaseEnv();
  return Boolean(url && (isRealServiceKey(serviceKey, publishableKey) || publishableKey));
}

export function getSupabaseStatus() {
  const { url, secretKey, serviceKey, publishableKey, jwksUrl } = getSupabaseEnv();
  return {
    configured: Boolean(url && (isRealServiceKey(serviceKey, publishableKey) || publishableKey)),
    url: url || null,
    publishableKey: Boolean(publishableKey),
    secretKey: isRealServiceKey(secretKey, publishableKey),
    serviceRole: isRealServiceKey(serviceKey, publishableKey),
    jwksConfigured: Boolean(
      jwksUrl &&
        !jwksUrl.includes("YOUR_") &&
        (jwksUrl.startsWith("https://") ||
          jwksUrl.startsWith("http://localhost") ||
          jwksUrl.startsWith("http://127.0.0.1"))
    ),
    pgConfigured: isPgConfigured(),
  };
}

export function hasSupabaseServiceAccess(): boolean {
  const { url, serviceKey, publishableKey } = getSupabaseEnv();
  return Boolean(url && isRealServiceKey(serviceKey, publishableKey));
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, serviceKey, publishableKey } = getSupabaseEnv();
  const activeKey = isRealServiceKey(serviceKey, publishableKey)
    ? serviceKey
    : publishableKey;
  if (!url || !activeKey) {
    return null;
  }
  const cacheKey = `${url}::${activeKey}`;
  if (!supabaseClient || supabaseCheckedKey !== cacheKey) {
    supabaseClient = createClient(url, activeKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    supabaseCheckedKey = cacheKey;
  }
  return supabaseClient;
}

export function getSupabasePublicClient(): SupabaseClient | null {
  const { url, publishableKey, activeKey } = getSupabaseEnv();
  const key = publishableKey || activeKey;
  if (!url || !key) {
    return null;
  }
  const cacheKey = `${url}::${key}`;
  if (!supabasePublicClient || supabasePublicCheckedKey !== cacheKey) {
    supabasePublicClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    supabasePublicCheckedKey = cacheKey;
  }
  return supabasePublicClient;
}

function classifySupabaseError(error: any): string {
  const code = String(error?.code || "");
  const msg = String(error?.message || "");
  if (
    msg.includes("Invalid API key") ||
    msg.includes("Secret API key required") ||
    msg.includes("Invalid JWT")
  ) {
    return "INVALID_KEY";
  }
  if (code === "PGRST205" || msg.includes("Could not find the table")) {
    return "PGRST205";
  }
  return code || "CONNECTION_ERROR";
}

export async function checkSupabaseHealth() {
  const status = getSupabaseStatus();
  let tablesReady = false;
  let tableError: string | null = null;
  let hint: string | null = null;
  let publishableCheck: "ok" | "missing_tables" | "error" | null = null;

  if (!status.configured) {
    return {
      configured: false,
      publishableKey: status.publishableKey,
      secretKey: status.secretKey,
      serviceRole: status.serviceRole,
      jwksConfigured: status.jwksConfigured,
      pgConfigured: status.pgConfigured,
      tablesReady: false,
      tableError: "MISSING_ENV",
      hint: "Atur SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, dan SUPABASE_JWKS_URL di Environment Variables / Secrets, lalu restart server.",
    };
  }

  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from("products").select("id").limit(1);
    if (!error) {
      tablesReady = true;
    } else {
      tableError = classifySupabaseError(error);
      if (tableError === "INVALID_KEY") {
        if (status.serviceRole && status.publishableKey) {
          const pubClient = getSupabasePublicClient();
          if (pubClient) {
            const { error: pubErr } = await pubClient
              .from("products")
              .select("id")
              .limit(1);
            if (!pubErr) {
              publishableCheck = "ok";
            } else if (classifySupabaseError(pubErr) === "PGRST205") {
              publishableCheck = "missing_tables";
            } else {
              publishableCheck = "error";
            }
          }
        }
        hint =
          publishableCheck === "missing_tables"
            ? "SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY valid (tabel belum dibuat: PGRST205), tetapi SUPABASE_SECRET_KEY di Environment Variables / Secrets tidak valid. Ganti dengan Secret key dari Supabase Dashboard → Settings → API dan jalankan migrasi SQL."
            : publishableCheck === "ok"
            ? "SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY valid, tetapi SUPABASE_SECRET_KEY di Environment Variables / Secrets tidak valid. Ganti dengan Secret key yang sesuai."
            : "Key Supabase tidak valid. Set ulang SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, dan SUPABASE_JWKS_URL di Environment Variables / Secrets.";
      } else if (tableError === "PGRST205") {
        hint =
          "Koneksi Supabase berhasil, tetapi tabel belum tersedia. Jalankan 001_init_pasar_arjawinangun.sql, 002_pasar_arjawinangun_ecosystem.sql, dan 003_feedback_and_courier_flow.sql di Supabase SQL Editor.";
      } else {
        hint = "Gagal menghubungi Supabase. Periksa SUPABASE_URL dan status proyek Supabase Anda.";
      }
    }
  }

  return {
    configured: status.configured,
    publishableKey: status.publishableKey,
    secretKey: status.secretKey,
    serviceRole: status.serviceRole,
    jwksConfigured: status.jwksConfigured,
    pgConfigured: status.pgConfigured,
    tablesReady,
    ...(tableError ? { tableError } : {}),
    ...(publishableCheck ? { publishableCheck } : {}),
    ...(hint ? { hint } : {}),
  };
}

export function isPgConfigured(): boolean {
  const dbUrl = (process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || "").trim();
  return Boolean(
    dbUrl &&
      dbUrl.startsWith("postgres") &&
      !dbUrl.includes("[YOUR-DATABASE-PASSWORD]")
  );
}

export function getPgPool(): Pool | null {
  if (!isPgConfigured()) return null;
  if (!pgPool) {
    const dbUrl = (process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || "").trim();
    pgPool = new Pool({
      connectionString: dbUrl,
      ssl: { rejectUnauthorized: false },
      max: 10,
      connectionTimeoutMillis: 10000,
    });
    pgPool.on("error", (err) => {
      console.error("[Supabase PG] Idle pool error:", err.message);
    });
  }
  return pgPool;
}

export async function bootstrapSupabaseSchemaIfPgConfigured(): Promise<void> {
  if (pgSchemaBootstrapped || !isPgConfigured()) return;
  const pool = getPgPool();
  if (!pool) return;

  try {
    const migrationPath = path.resolve(
      __dirname,
      "../../../supabase/migrations/001_init_pasar_arjawinangun.sql"
    );
    if (!fs.existsSync(migrationPath)) return;
    const sql = fs.readFileSync(migrationPath, "utf8");
    await pool.query(sql);
    pgSchemaBootstrapped = true;
    console.log(" ✅ Supabase PostgreSQL schema & seed verified ".inverse.green);
  } catch (error: any) {
    console.warn(
      ` ⚠️  Supabase PG auto-migration skipped (${error?.message || "unknown"})`
        .yellow
    );
  }
}

export function isSupabaseTableMissingError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const message = String(error.message || "");
  return (
    code === "PGRST205" ||
    code === "PGRST301" ||
    code === "42P01" ||
    code === "42501" ||
    message.includes("Could not find the table") ||
    message.includes("does not exist") ||
    message.includes("Invalid API key") ||
    message.includes("Secret API key required") ||
    message.includes("Invalid JWT") ||
    message.includes("permission denied")
  );
}

export const isSupabaseFallbackError = isSupabaseTableMissingError;

export function generateObjectLikeId(): string {
  const hexTime = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, "0");
  const randomHex = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join("");
  return `${hexTime}${randomHex}`;
}

export function mapSupabaseUser(row: any) {
  return {
    _id: row.id,
    name: row.name,
    email: row.email,
    password: row.password,
    isAdmin: Boolean(row.is_admin),
    hasShop: Boolean(row.has_shop),
    shopName: row.shop_name || "",
    shopDescription: row.shop_description || "",
    shopCity: row.shop_city || "Arjawinangun, Kab. Cirebon",
    shopTier: (row.shop_tier || "Star") as ShopTier,
    shopCreatedAt: row.shop_created_at || undefined,
    createdAt: row.created_at,
  };
}

export function mapSupabaseReview(row: any) {
  return {
    _id: row.id,
    user: row.user_id,
    name: row.name,
    rating: Number(row.rating),
    comment: row.comment,
    createdAt: row.created_at,
  };
}

export function mapSupabaseProduct(row: any, reviews: any[] = []) {
  return {
    _id: row.id,
    user: row.user_id,
    name: row.name,
    image: row.image,
    brand: row.brand,
    category: row.category,
    type: row.type,
    description: row.description,
    specs: row.specs && typeof row.specs === "object" ? row.specs : {},
    rating: Number(row.rating || 0),
    reviews: reviews.map(mapSupabaseReview),
    numReviews: Number(row.num_reviews ?? reviews.length ?? 0),
    price: Number(row.price || 0),
    count: Number(row.count || 0),
    soldCount: Number(row.sold_count || 0),
    shopName: row.shop_name || "Toko Pasar Arjawinangun",
    shopTier: (row.shop_tier || "Star") as ShopTier,
    chatResponseRate: Number(row.chat_response_rate ?? 95),
    chatResponseMinutes: Number(row.chat_response_minutes ?? 5),
    isPromoted: Boolean(row.is_promoted),
    impressions: Number(row.impressions || 0),
    clicks: Number(row.clicks || 0),
    ordersCount: Number(row.orders_count || 0),
    createdAt: row.created_at,
  };
}

export function mapSupabaseOrder(row: any, userInfo?: { id: string; name: string; email?: string }) {
  return {
    _id: row.id,
    user: userInfo
      ? {
          _id: userInfo.id,
          id: userInfo.id,
          name: userInfo.name,
          ...(userInfo.email ? { email: userInfo.email } : {}),
        }
      : row.user_id,
    orderItems: Array.isArray(row.order_items) ? row.order_items : [],
    totalItems: Number(row.total_items || 0),
    shippingAddress: row.shipping_address || {},
    paymentMethod: row.payment_method || "COD (Bayar di Tempat)",
    itemsPrice: Number(row.items_price || 0),
    taxPrice: Number(row.tax_price || 0),
    shippingPrice: Number(row.shipping_price || 0),
    totalPrice: Number(row.total_price || 0),
    isPaid: Boolean(row.is_paid),
    paidOn: row.paid_on || undefined,
    isDelivered: Boolean(row.is_delivered),
    deliveredOn: row.delivered_on || undefined,
    createdAt: row.created_at,
  };
}

export async function fetchSupabaseProducts(): Promise<any[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data: productsData, error: prodError } = await client
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (prodError) {
    if (!isSupabaseTableMissingError(prodError)) {
      console.warn("[Supabase] Products fetch warning:", prodError.message);
    }
    return null;
  }

  if (!productsData || productsData.length === 0) {
    return null;
  }

  const { data: reviewsData } = await client
    .from("product_reviews")
    .select("*")
    .order("created_at", { ascending: false });

  const reviewsByProduct = new Map<string, any[]>();
  if (Array.isArray(reviewsData)) {
    for (const r of reviewsData) {
      const list = reviewsByProduct.get(r.product_id) || [];
      list.push(r);
      reviewsByProduct.set(r.product_id, list);
    }
  }

  return productsData.map((row) =>
    mapSupabaseProduct(row, reviewsByProduct.get(row.id) || [])
  );
}

export async function fetchSupabaseProductById(id: string): Promise<any | null | undefined> {
  const client = getSupabaseClient();
  if (!client) return undefined;

  const { data: productRow, error } = await client
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (!isSupabaseTableMissingError(error)) {
      console.warn("[Supabase] Product by id warning:", error.message);
    }
    return undefined;
  }

  if (!productRow) return null;

  const { data: reviewsData } = await client
    .from("product_reviews")
    .select("*")
    .eq("product_id", id)
    .order("created_at", { ascending: false });

  return mapSupabaseProduct(productRow, reviewsData || []);
}

export async function fetchSupabaseKeywordStats(
  keyword: string
): Promise<Map<string, KeywordTelemetry> | undefined> {
  const normalized = String(keyword || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized || !hasSupabaseServiceAccess()) return undefined;

  const client = getSupabaseClient();
  if (!client) return undefined;

  const { data, error } = await client
    .from("search_keyword_stats")
    .select("product_id, impressions, clicks, purchases")
    .eq("keyword", normalized);

  if (error || !Array.isArray(data)) return undefined;

  const map = new Map<string, KeywordTelemetry>();
  for (const row of data) {
    map.set(row.product_id, {
      impressions: Number(row.impressions || 0),
      clicks: Number(row.clicks || 0),
      purchases: Number(row.purchases || 0),
    });
  }
  return map;
}
