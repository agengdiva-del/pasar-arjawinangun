import { Request, Response } from "express";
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
  res.json(rankProducts(mockProducts, "").map(enrichFlashSale));
};

export const getMyProducts = async (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  if (!userId) {
    res.status(401);
    throw new Error("Silakan masuk terlebih dahulu.");
  }

  const items = mockProducts.filter((p) => String(p.user) === userId);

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
