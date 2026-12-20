import { Request, Response } from "express";
import {
  fetchSupabaseKeywordStats,
  fetchSupabaseProductById,
  fetchSupabaseProducts,
  generateObjectLikeId,
  getSupabaseClient,
  hasSupabaseServiceAccess,
  isSupabaseTableMissingError,
} from "../config/supabase";
import {
  mockProducts,
  nextId,
  persistStoreToDisk,
} from "../config/mockStore";
import {
  rankProducts,
  recordProductClick,
  recordSearchImpressions,
} from "../services/searchRanking";

function getFallbackImageByCategory(category?: string): string {
  const cat = String(category || "").toLowerCase();
  if (cat.includes("fashion") || cat.includes("batik")) {
    return "/images/prod_batik_cirebon_1796358988806.jpg";
  }
  if (cat.includes("kuliner") || cat.includes("makanan")) {
    return "/images/prod_kuliner_cirebon_1796358989462.jpg";
  }
  if (cat.includes("elektronik") || cat.includes("audio")) {
    return "/images/prod_home_audio_1796358988901.jpg";
  }
  return "/images/prod_sneakers_orange_1796358988055.jpg";
}

function sanitizeProductImage(rawImage: unknown, category?: string): string {
  const val = typeof rawImage === "string" ? rawImage.trim() : "";
  if (!val) return getFallbackImageByCategory(category);
  if (val.startsWith("/images/") && !val.includes("..")) {
    return val;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    if (val.length <= 900_000) {
      return val;
    }
    return getFallbackImageByCategory(category);
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return val;
    }
  } catch {
    // fallback below
  }
  return getFallbackImageByCategory(category);
}

function sanitizeSpecs(rawSpecs: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (rawSpecs && typeof rawSpecs === "object" && !Array.isArray(rawSpecs)) {
    for (const [k, v] of Object.entries(rawSpecs as Record<string, unknown>)) {
      const key = String(k || "").trim().slice(0, 60);
      const val = String(v || "").trim().slice(0, 160);
      if (key && val) {
        out[key] = val;
      }
    }
  }
  return out;
}

export const searchProduct = async (req: Request, res: Response) => {
  const kw = String(req.query.keyword || "").trim();

  const sbProducts = await fetchSupabaseProducts();
  if (sbProducts) {
    const kwStats = kw ? await fetchSupabaseKeywordStats(kw) : undefined;
    const ranked = rankProducts(sbProducts, kw, kwStats);
    if (kw) {
      recordSearchImpressions(kw, ranked);
      if (hasSupabaseServiceAccess()) {
        const client = getSupabaseClient();
        if (client) {
          const normalizedKw = kw
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
          Promise.all(
            ranked.map(async (item) => {
              await client
                .from("products")
                .update({ impressions: item.impressions })
                .eq("id", item._id);
              if (normalizedKw) {
                const { data: existing } = await client
                  .from("search_keyword_stats")
                  .select("impressions, clicks, purchases")
                  .eq("keyword", normalizedKw)
                  .eq("product_id", item._id)
                  .maybeSingle();
                await client.from("search_keyword_stats").upsert(
                  {
                    keyword: normalizedKw,
                    product_id: item._id,
                    impressions: Number(existing?.impressions || 0) + 1,
                    clicks: Number(existing?.clicks || 0),
                    purchases: Number(existing?.purchases || 0),
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: "keyword,product_id" }
                );
              }
            })
          ).catch(() => {});
        }
      }
    }
    res.json(ranked.map(enrichFlashSale));
    return;
  }

  const ranked = rankProducts(mockProducts, kw).map(enrichFlashSale);
  if (kw) {
    recordSearchImpressions(kw, ranked);
  }
  res.json(ranked);
};

function enrichFlashSale(item: any) {
  const sold = Number(item?.soldCount || 0);
  const flashSaleOffered = sold > 100;
  const flashSaleActive = Boolean(item?.flashSaleActive && item?.originalPrice && item.price < item.originalPrice);
  const flashSaleDiscountPercent = flashSaleActive
    ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
    : 0;
  return {
    ...item,
    flashSaleOffered,
    flashSaleActive,
    flashSaleDiscountPercent,
  };
}

export const getAllPoducts = async (_req: Request, res: Response) => {
  const sbProducts = await fetchSupabaseProducts();
  if (sbProducts) {
    res.json(rankProducts(sbProducts, "").map(enrichFlashSale));
    return;
  }
  res.json(rankProducts(mockProducts, "").map(enrichFlashSale));
};

export const getMyProducts = async (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  if (!userId) {
    res.status(401);
    throw new Error("Silakan masuk terlebih dahulu.");
  }

  const sbProducts = await fetchSupabaseProducts();
  const source = sbProducts || mockProducts;
  const items = source.filter((p) => String(p.user) === userId);

  const ranked = rankProducts(items, "").map(enrichFlashSale);
  const totalStock = ranked.reduce((sum, p) => sum + Number(p.count || 0), 0);
  const totalSold = ranked.reduce(
    (sum, p) => sum + Number(p.soldCount || 0),
    0
  );

  res.json({
    products: ranked,
    stats: {
      totalProducts: ranked.length,
      totalStock,
      totalSold,
    },
  });
};

export const getProductById = async (req: Request, res: Response) => {
  const sbProduct = await fetchSupabaseProductById(req.params.id);
  if (sbProduct !== undefined) {
    if (sbProduct) {
      res.json(enrichFlashSale(rankProducts([sbProduct], "")[0]));
      return;
    }
    res.status(404);
    throw new Error("❌ Product Not found");
  }

  const product = mockProducts.find((p) => p._id === req.params.id);
  if (product) {
    res.json(enrichFlashSale(rankProducts([product], "")[0]));
    return;
  }
  res.status(404);
  throw new Error("❌ Product Not found");
};

export const trackProductClick = async (req: Request, res: Response) => {
  const keyword = String(req.body?.keyword || "").trim();

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: prodRow, error } = await client
        .from("products")
        .select("id, clicks, impressions")
        .eq("id", req.params.id)
        .maybeSingle();

      if (!error) {
        if (!prodRow) {
          res.status(404);
          throw new Error("❌ Product Not found");
        }
        const nextClicks = Number(prodRow.clicks || 0) + 1;
        await client
          .from("products")
          .update({ clicks: nextClicks })
          .eq("id", req.params.id);

        if (keyword) {
          const normalizedKw = keyword
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (normalizedKw) {
            const { data: existing } = await client
              .from("search_keyword_stats")
              .select("impressions, clicks, purchases")
              .eq("keyword", normalizedKw)
              .eq("product_id", req.params.id)
              .maybeSingle();
            await client.from("search_keyword_stats").upsert(
              {
                keyword: normalizedKw,
                product_id: req.params.id,
                impressions: Math.max(1, Number(existing?.impressions || 1)),
                clicks: Number(existing?.clicks || 0) + 1,
                purchases: Number(existing?.purchases || 0),
                updated_at: new Date().toISOString(),
              },
              { onConflict: "keyword,product_id" }
            );
          }
        }

        res.json({
          ok: true,
          clicks: nextClicks,
          impressions: Number(prodRow.impressions || 0),
        });
        return;
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const product = mockProducts.find((p) => p._id === req.params.id);
  if (!product) {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
  recordProductClick(product, keyword);
  res.json({
    ok: true,
    clicks: product.clicks,
    impressions: product.impressions,
  });
};

export const postProduct = async (req: Request, res: Response) => {
  const authUser = req.body?.user;
  if (!authUser || (!authUser.hasShop && !authUser.isAdmin)) {
    res.status(403);
    throw new Error("Buka toko terlebih dahulu untuk mulai menjual barang.");
  }

  const name = String(req.body?.name || "").trim();
  const brand = String(req.body?.brand || "").trim();
  const category = String(req.body?.category || "").trim();
  const type = String(req.body?.type || "").trim() || category;
  const description = String(req.body?.description || "").trim();
  const priceNum = Number(req.body?.price);
  const countNum = Number(req.body?.count);
  const isPromoted = Boolean(req.body?.isPromoted);
  const specs = sanitizeSpecs(req.body?.specs);
  const image = sanitizeProductImage(req.body?.image, category);

  if (name.length < 2 || name.length > 150) {
    res.status(400);
    throw new Error("Nama produk harus diisi (2 - 150 karakter).");
  }
  if (!brand || !category || description.length < 5) {
    res.status(400);
    throw new Error("Merek, kategori, dan deskripsi produk wajib diisi.");
  }
  if (!Number.isFinite(priceNum) || priceNum <= 0) {
    res.status(400);
    throw new Error("Harga produk harus lebih dari Rp 0.");
  }
  if (!Number.isFinite(countNum) || countNum < 0) {
    res.status(400);
    throw new Error("Stok produk minimal 0.");
  }

  const resolvedShopName =
    authUser.shopName ||
    (authUser.isAdmin && req.body?.shopName
      ? String(req.body.shopName).trim()
      : "") ||
    `Toko ${authUser.name}`;
  const resolvedShopTier = authUser.shopTier || "Star";

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const newId = generateObjectLikeId();
      const { data: inserted, error } = await client
        .from("products")
        .insert({
          id: newId,
          user_id: authUser._id,
          name,
          image,
          brand,
          category,
          type,
          description,
          specs,
          rating: 0,
          num_reviews: 0,
          price: priceNum,
          count: Math.floor(countNum),
          sold_count: 0,
          shop_name: resolvedShopName,
          shop_tier: resolvedShopTier,
          chat_response_rate: 96,
          chat_response_minutes: 5,
          is_promoted: isPromoted,
          impressions: 50,
          clicks: 5,
          orders_count: 0,
        })
        .select("*")
        .single();
      if (!error && inserted) {
        res.status(201).json({
          message: "Produk berhasil ditambahkan ke etalase toko!",
          product: inserted,
        });
        return;
      }
      if (error && !isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const createdProduct = {
    _id: nextId(),
    user: authUser._id,
    name,
    image,
    brand,
    category,
    categorySlug: req.body?.categorySlug ? String(req.body.categorySlug).trim() : undefined,
    type,
    unit: req.body?.unit ? String(req.body.unit).trim().slice(0, 30) : "pcs",
    sizes: Array.isArray(req.body?.sizes)
      ? req.body.sizes.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 12)
      : undefined,
    shopId: authUser.shopId || `shop-u-${String(authUser._id).slice(-4)}`,
    description,
    specs,
    rating: 0,
    reviews: [],
    numReviews: 0,
    price: priceNum,
    count: Math.floor(countNum),
    soldCount: 0,
    shopName: resolvedShopName,
    shopTier: resolvedShopTier,
    shopType: authUser.shopType || "UMKM Lokal",
    chatResponseRate: 96,
    chatResponseMinutes: 5,
    isPromoted,
    impressions: 50,
    clicks: 5,
    ordersCount: 0,
    createdAt: new Date().toISOString(),
  };
  mockProducts.unshift(createdProduct);
  persistStoreToDisk();
  res.status(201).json({
    message: "Produk berhasil ditambahkan ke etalase toko!",
    product: createdProduct,
  });
};

export const putProduct = async (req: Request, res: Response) => {
  const authUser = req.body?.user;
  const {
    name,
    brand,
    category,
    type,
    description,
    image,
    price,
    count,
    specs,
    isPromoted,
  } = req.body;

  if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
    res.status(400);
    throw new Error("Harga produk harus lebih dari Rp 0.");
  }
  if (count !== undefined && (!Number.isFinite(Number(count)) || Number(count) < 0)) {
    res.status(400);
    throw new Error("Stok produk minimal 0.");
  }

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: existing, error: findErr } = await client
        .from("products")
        .select("*")
        .eq("id", req.params.id)
        .maybeSingle();
      if (!findErr) {
        if (!existing) {
          res.status(404);
          throw new Error("❌ Product Not found");
        }
        if (
          String(existing.user_id) !== String(authUser._id) &&
          !authUser.isAdmin
        ) {
          res.status(403);
          throw new Error("Anda tidak memiliki izin mengubah produk toko lain.");
        }
        const nextCategory = category ? String(category).trim() : existing.category;
        const updates: Record<string, any> = {
          name: name ? String(name).trim() : existing.name,
          brand: brand ? String(brand).trim() : existing.brand,
          category: nextCategory,
          type: type ? String(type).trim() : existing.type,
          description: description
            ? String(description).trim()
            : existing.description,
          image:
            image !== undefined
              ? sanitizeProductImage(image, nextCategory)
              : existing.image,
          count: count !== undefined ? Math.floor(Number(count)) : existing.count,
          price: price !== undefined ? Number(price) : existing.price,
          specs: specs !== undefined ? sanitizeSpecs(specs) : existing.specs,
          is_promoted:
            isPromoted !== undefined
              ? Boolean(isPromoted)
              : existing.is_promoted,
        };
        const { error: updErr } = await client
          .from("products")
          .update(updates)
          .eq("id", req.params.id);
        if (updErr) throw new Error(updErr.message);
        res.json({ message: "✅ Produk berhasil diperbarui!" });
        return;
      }
      if (!isSupabaseTableMissingError(findErr)) {
        throw new Error(findErr.message);
      }
    }
  }

  const product = mockProducts.find((p) => p._id === req.params.id);
  if (!product) {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
  if (String(product.user) !== String(authUser._id) && !authUser.isAdmin) {
    res.status(403);
    throw new Error("Anda tidak memiliki izin mengubah produk toko lain.");
  }
  const nextCategory = category ? String(category).trim() : product.category;
  if (name) product.name = String(name).trim();
  if (brand) product.brand = String(brand).trim();
  product.category = nextCategory;
  if (type) product.type = String(type).trim();
  if (description) product.description = String(description).trim();
  if (image !== undefined) {
    product.image = sanitizeProductImage(image, nextCategory);
  }
  if (count !== undefined) product.count = Math.floor(Number(count));
  if (price !== undefined) product.price = Number(price);
  if (specs !== undefined) product.specs = sanitizeSpecs(specs);
  if (isPromoted !== undefined) product.isPromoted = Boolean(isPromoted);
  if (req.body?.unit !== undefined) {
    product.unit = String(req.body.unit).trim().slice(0, 30) || "pcs";
  }
  if (Array.isArray(req.body?.sizes)) {
    product.sizes = req.body.sizes
      .map((s: any) => String(s).trim())
      .filter(Boolean)
      .slice(0, 12);
  }

  persistStoreToDisk();
  res.json({ message: "✅ Produk berhasil diperbarui!", product });
};

export const postReview = async (req: Request, res: Response) => {
  const { rating, comment } = req.body;

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: prodRow, error: prodErr } = await client
        .from("products")
        .select("id")
        .eq("id", req.params.id)
        .maybeSingle();

      if (!prodErr) {
        if (!prodRow) {
          res.status(404);
          throw new Error("❌ Product Not found");
        }

        const { data: existingReview } = await client
          .from("product_reviews")
          .select("id")
          .eq("product_id", req.params.id)
          .eq("user_id", req.body.user._id)
          .maybeSingle();

        if (existingReview) {
          res.status(400);
          throw new Error("❗ Product already reviewed");
        }

        const { error: insertErr } = await client.from("product_reviews").insert({
          id: generateObjectLikeId(),
          product_id: req.params.id,
          user_id: req.body.user._id,
          name: req.body.user.name,
          rating: Number(rating),
          comment,
        });
        if (insertErr) throw new Error(insertErr.message);

        const { data: allReviews } = await client
          .from("product_reviews")
          .select("rating")
          .eq("product_id", req.params.id);

        const count = Array.isArray(allReviews) ? allReviews.length : 1;
        const avg =
          count > 0 && Array.isArray(allReviews)
            ? allReviews.reduce((acc, r) => acc + Number(r.rating), 0) / count
            : Number(rating);

        await client
          .from("products")
          .update({ num_reviews: count, rating: Number(avg.toFixed(2)) })
          .eq("id", req.params.id);

        res.status(201).json({ message: "✅ Review added" });
        return;
      }
      if (!isSupabaseTableMissingError(prodErr)) {
        throw new Error(prodErr.message);
      }
    }
  }

  const product = mockProducts.find((p) => p._id === req.params.id);
  if (product) {
    const reviewed = product.reviews.find(
      (r) => r.user.toString() === req.body.user._id.toString()
    );
    if (reviewed) {
      res.status(400);
      throw new Error("❗ Product already reviewed");
    }
    product.reviews.push({
      _id: nextId(),
      user: req.body.user._id,
      name: req.body.user.name,
      rating: Number(rating),
      comment,
      createdAt: new Date().toISOString(),
    });
    product.numReviews = product.reviews.length;
    product.rating =
      product.reviews.reduce((acc, r) => r.rating + acc, 0) /
      product.reviews.length;
    persistStoreToDisk();
    res.status(201).json({ message: "✅ Review added" });
    return;
  }
  res.status(404);
  throw new Error("❌ Product Not found");
};

export const deleteProduct = async (req: Request, res: Response) => {
  const authUser = req.body?.user;

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: existing, error: findErr } = await client
        .from("products")
        .select("id, user_id")
        .eq("id", req.params.id)
        .maybeSingle();

      if (!findErr) {
        if (!existing) {
          res.status(404);
          throw new Error("❌ Product Not found");
        }
        if (
          String(existing.user_id) !== String(authUser._id) &&
          !authUser.isAdmin
        ) {
          res.status(403);
          throw new Error("Anda tidak memiliki izin menghapus produk toko lain.");
        }
        const { error } = await client
          .from("products")
          .delete()
          .eq("id", req.params.id);
        if (error) throw new Error(error.message);
        res.json({ message: "🗑 Produk berhasil dihapus" });
        return;
      }
      if (!isSupabaseTableMissingError(findErr)) {
        throw new Error(findErr.message);
      }
    }
  }

  const idx = mockProducts.findIndex((p) => p._id === req.params.id);
  if (idx === -1) {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
  if (
    String(mockProducts[idx].user) !== String(authUser._id) &&
    !authUser.isAdmin
  ) {
    res.status(403);
    throw new Error("Anda tidak memiliki izin menghapus produk toko lain.");
  }
  mockProducts.splice(idx, 1);
  persistStoreToDisk();
  res.json({ message: "🗑 Produk berhasil dihapus" });
};

export const updateProductFlashSale = async (req: Request, res: Response) => {
  const authUser = req.body?.user;
  const product = mockProducts.find((p) => p._id === req.params.id);
  if (!product) {
    res.status(404);
    throw new Error("Produk tidak ditemukan.");
  }
  if (String(product.user) !== String(authUser._id) && !authUser.isAdmin) {
    res.status(403);
    throw new Error("Anda tidak memiliki izin mengatur Flash Sale produk toko lain.");
  }

  const active = Boolean(req.body?.active);
  if (active) {
    if (Number(product.soldCount || 0) <= 100) {
      res.status(400);
      throw new Error(
        "Hanya produk dengan penjualan lebih dari 100 unit yang memenuhi syarat Flash Sale."
      );
    }
    const basePrice =
      product.flashSaleActive && product.originalPrice
        ? product.originalPrice
        : product.price;
    const lowered = Math.round(Number(req.body?.flashSalePrice || 0));
    if (!Number.isFinite(lowered) || lowered <= 0 || lowered >= basePrice) {
      res.status(400);
      throw new Error(
        `Harga Flash Sale harus lebih rendah dari harga normal (Rp ${basePrice.toLocaleString("id-ID")}).`
      );
    }
    product.originalPrice = basePrice;
    product.price = lowered;
    product.flashSaleActive = true;
    product.flashSaleOffered = true;
    product.flashSaleDiscountPercent = Math.round(
      ((basePrice - lowered) / basePrice) * 100
    );
    product.isPromoted = true;
    persistStoreToDisk();
    res.json({
      message: `Flash Sale aktif! Diskon ${product.flashSaleDiscountPercent}% untuk ${product.name}.`,
      product: enrichFlashSale(product),
    });
    return;
  }

  if (product.flashSaleActive && product.originalPrice) {
    product.price = product.originalPrice;
  }
  product.flashSaleActive = false;
  product.flashSaleDiscountPercent = 0;
  persistStoreToDisk();
  res.json({
    message: "Flash Sale dinonaktifkan dan harga kembali normal.",
    product: enrichFlashSale(product),
  });
};
