import { ShopTier } from "../@types/Product";

export interface KeywordTelemetry {
  impressions: number;
  clicks: number;
  purchases: number;
}

export interface SearchRankBreakdown {
  totalScore: number;
  relevanceScore: number;
  conversionScore: number;
  performanceScore: number;
  ctr: number;
  cvr: number;
}

// Per-keyword telemetry: keyword -> productId -> KeywordTelemetry
const keywordTelemetry = new Map<string, Map<string, KeywordTelemetry>>();

function normalizeText(value: unknown): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(query: string): string[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];
  return Array.from(new Set(normalized.split(" ").filter((t) => t.length > 0)));
}

function getTelemetryBucket(keyword: string): Map<string, KeywordTelemetry> {
  const key = normalizeText(keyword);
  let bucket = keywordTelemetry.get(key);
  if (!bucket) {
    bucket = new Map<string, KeywordTelemetry>();
    keywordTelemetry.set(key, bucket);
  }
  return bucket;
}

export function recordSearchImpressions(keyword: string, products: any[]): void {
  const key = normalizeText(keyword);
  if (!key) return;
  const bucket = getTelemetryBucket(key);
  for (const p of products) {
    const id = String(p._id || "");
    if (!id) continue;
    p.impressions = Number(p.impressions || 0) + 1;
    const prev = bucket.get(id) || { impressions: 0, clicks: 0, purchases: 0 };
    prev.impressions += 1;
    bucket.set(id, prev);
  }
}

export function recordProductClick(product: any, keyword?: string): void {
  if (!product) return;
  product.clicks = Number(product.clicks || 0) + 1;
  const key = normalizeText(keyword);
  if (!key) return;
  const id = String(product._id || "");
  if (!id) return;
  const bucket = getTelemetryBucket(key);
  const prev = bucket.get(id) || { impressions: 1, clicks: 0, purchases: 0 };
  prev.clicks += 1;
  bucket.set(id, prev);
}

export function recordProductPurchase(
  product: any,
  qty = 1,
  keyword?: string
): void {
  if (!product) return;
  const safeQty = Math.max(1, Number(qty || 1));
  product.soldCount = Number(product.soldCount || 0) + safeQty;
  product.ordersCount = Number(product.ordersCount || 0) + 1;
  if (typeof product.count === "number" && product.count > 0) {
    product.count = Math.max(0, product.count - safeQty);
  }

  const key = normalizeText(keyword);
  if (!key) return;
  const id = String(product._id || "");
  if (!id) return;
  const bucket = getTelemetryBucket(key);
  const prev = bucket.get(id) || { impressions: 1, clicks: 1, purchases: 0 };
  prev.purchases += 1;
  bucket.set(id, prev);
}

function extractSpecText(specs: any): string {
  if (!specs) return "";
  if (specs instanceof Map) {
    const entries: string[] = [];
    specs.forEach((val: string, key: string) => {
      entries.push(`${key} ${val}`);
    });
    return entries.join(" ");
  }
  if (typeof specs === "object") {
    return Object.entries(specs)
      .map(([k, v]) => `${k} ${v}`)
      .join(" ");
  }
  return String(specs);
}

function computeKeywordRelevance(product: any, rawQuery: string): number {
  const query = normalizeText(rawQuery);
  const tokens = tokenize(query);
  if (tokens.length === 0) return 100;

  const title = normalizeText(product.name);
  const category = normalizeText(product.category);
  const type = normalizeText(product.type);
  const brand = normalizeText(product.brand);
  const specsText = normalizeText(extractSpecText(product.specs));
  const description = normalizeText(product.description);
  const shopName = normalizeText(product.shopName);

  let rawScore = 0;
  let matchedTokens = 0;

  // Exact phrase bonus in title / category / specs
  if (title.includes(query)) {
    rawScore += title.startsWith(query) ? 55 : 42;
  }
  if (category.includes(query) || type.includes(query)) {
    rawScore += 28;
  }
  if (specsText.includes(query)) {
    rawScore += 24;
  }

  for (const token of tokens) {
    let tokenHit = false;
    if (title.includes(token)) {
      rawScore += 32;
      tokenHit = true;
    }
    if (category.includes(token) || type.includes(token)) {
      rawScore += 22;
      tokenHit = true;
    }
    if (brand.includes(token) || shopName.includes(token)) {
      rawScore += 18;
      tokenHit = true;
    }
    if (specsText.includes(token)) {
      rawScore += 18;
      tokenHit = true;
    }
    if (description.includes(token)) {
      rawScore += 9;
      tokenHit = true;
    }
    if (tokenHit) {
      matchedTokens += 1;
    }
  }

  if (matchedTokens === 0) return 0;

  // Coverage multiplier: matching all tokens beats partial matches
  const coverage = matchedTokens / tokens.length;
  const maxTheoretical = 55 + 28 + 24 + tokens.length * (32 + 22 + 18 + 18 + 9);
  const baseNormalized = Math.min(1, rawScore / Math.max(85, maxTheoretical * 0.55));
  return Math.round(Math.min(100, baseNormalized * (0.65 + 0.35 * coverage) * 100));
}

function computeConversionMetrics(
  product: any,
  rawQuery: string,
  externalKeywordStats?: Map<string, KeywordTelemetry>
): { conversionScore: number; ctr: number; cvr: number } {
  const impressions = Math.max(1, Number(product.impressions || 100));
  const clicks = Math.max(0, Number(product.clicks || 10));
  const ordersCount = Math.max(0, Number(product.ordersCount || 2));

  // Laplace-smoothed global CTR & CVR
  const globalCtr = (clicks + 2) / (impressions + 40);
  const globalCvr = (ordersCount + 1) / (clicks + 25);

  const key = normalizeText(rawQuery);
  const id = String(product._id || "");
  const kwStats =
    (externalKeywordStats && externalKeywordStats.get(id)) ||
    (key ? keywordTelemetry.get(key)?.get(id) : undefined);

  let effectiveCtr = globalCtr;
  let effectiveCvr = globalCvr;

  if (kwStats && kwStats.impressions > 0) {
    const kwCtr = (kwStats.clicks + 1) / (kwStats.impressions + 12);
    const kwCvr = (kwStats.purchases + 0.5) / (kwStats.clicks + 8);
    // Blend keyword-specific telemetry with global baseline
    const kwWeight = Math.min(0.75, kwStats.impressions / (kwStats.impressions + 10));
    effectiveCtr = kwWeight * kwCtr + (1 - kwWeight) * globalCtr;
    effectiveCvr = kwWeight * kwCvr + (1 - kwWeight) * globalCvr;
  }

  const normCtr = Math.min(1, effectiveCtr / 0.22);
  const normCvr = Math.min(1, effectiveCvr / 0.18);
  const conversionScore = Math.round((0.45 * normCtr + 0.55 * normCvr) * 100);

  return {
    conversionScore,
    ctr: Number((effectiveCtr * 100).toFixed(1)),
    cvr: Number((effectiveCvr * 100).toFixed(1)),
  };
}

function computeShopAndProductPerformance(product: any): number {
  const soldCount = Math.max(0, Number(product.soldCount || 0));
  const rating = Math.max(0, Math.min(5, Number(product.rating || 0)));
  const numReviews = Math.max(0, Number(product.numReviews || 0));
  const chatRate = Math.max(0, Math.min(100, Number(product.chatResponseRate ?? 92)));
  const chatMinutes = Math.max(1, Number(product.chatResponseMinutes ?? 10));
  const shopTier = (product.shopTier || "Reguler") as ShopTier;
  const isPromoted = Boolean(product.isPromoted);

  // 1. Sold count (log-scaled up to 1000+ sold)
  const soldScore = Math.min(1, Math.log10(soldCount + 1) / Math.log10(1000));

  // 2. Bayesian-adjusted review rating
  const bayesianRating = (rating * numReviews + 4.5 * 3) / (numReviews + 3);
  const ratingScore = Math.min(1, Math.max(0, (bayesianRating - 3.0) / 2.0));

  // 3. Chat speed & response rate
  const speedScore =
    chatMinutes <= 3 ? 1.0 : chatMinutes <= 8 ? 0.85 : chatMinutes <= 15 ? 0.65 : 0.4;
  const chatScore = 0.6 * speedScore + 0.4 * (chatRate / 100);

  // 4. Store tier (Mall / Star+ / Star / Reguler)
  const tierScoreMap: Record<ShopTier, number> = {
    Mall: 1.0,
    "Star+": 0.85,
    Star: 0.7,
    Reguler: 0.4,
  };
  const tierScore = tierScoreMap[shopTier] ?? 0.4;

  // 5. Ad / Promo boost
  const promoScore = isPromoted ? 1.0 : 0.0;

  // Out-of-stock penalty
  const stockMultiplier = Number(product.count || 0) > 0 ? 1.0 : 0.45;

  const combined =
    (0.28 * soldScore +
      0.28 * ratingScore +
      0.2 * chatScore +
      0.14 * tierScore +
      0.1 * promoScore) *
    stockMultiplier;

  return Math.round(Math.min(100, combined * 100));
}

export function rankProducts<T extends Record<string, any>>(
  items: T[],
  rawKeyword = "",
  externalKeywordStats?: Map<string, KeywordTelemetry>
): (T & { searchRank: SearchRankBreakdown })[] {
  const query = normalizeText(rawKeyword);
  const hasKeyword = query.length > 0;

  const scored: (T & { searchRank: SearchRankBreakdown })[] = [];

  for (const rawItem of items) {
    const item =
      typeof rawItem.toObject === "function" ? rawItem.toObject() : { ...rawItem };

    const relevanceScore = hasKeyword ? computeKeywordRelevance(item, query) : 100;
    if (hasKeyword && relevanceScore === 0) {
      continue;
    }

    const { conversionScore, ctr, cvr } = computeConversionMetrics(
      item,
      query,
      externalKeywordStats
    );
    const performanceScore = computeShopAndProductPerformance(item);

    const totalScore = hasKeyword
      ? Math.round(
          0.45 * relevanceScore +
            0.3 * conversionScore +
            0.25 * performanceScore
        )
      : Math.round(0.55 * conversionScore + 0.45 * performanceScore);

    // Ensure Mongoose Map specs serialize cleanly to plain object
    if (item.specs instanceof Map) {
      const plainSpecs: Record<string, string> = {};
      item.specs.forEach((val: string, key: string) => {
        plainSpecs[key] = val;
      });
      item.specs = plainSpecs;
    }

    scored.push({
      ...item,
      searchRank: {
        totalScore,
        relevanceScore,
        conversionScore,
        performanceScore,
        ctr,
        cvr,
      },
    });
  }

  scored.sort((a, b) => {
    if (b.searchRank.totalScore !== a.searchRank.totalScore) {
      return b.searchRank.totalScore - a.searchRank.totalScore;
    }
    return Number(b.soldCount || 0) - Number(a.soldCount || 0);
  });

  return scored;
}
