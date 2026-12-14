import { Request, Response } from "express";

import { Product } from "./../models";
import { isDBConnected } from "../config/db";
import { mockProducts, nextId } from "../config/mockStore";
import {
  rankProducts,
  recordProductClick,
  recordSearchImpressions,
} from "../services/searchRanking";

export const searchProduct = async (req: Request, res: Response) => {
  const kw = String(req.query.keyword || "").trim();

  if (!isDBConnected()) {
    const ranked = rankProducts(mockProducts, kw);
    if (kw) {
      recordSearchImpressions(kw, ranked);
    }
    res.json(ranked);
    return;
  }

  const allProducts = await Product.find({});
  const ranked = rankProducts(allProducts, kw);
  if (kw) {
    recordSearchImpressions(kw, ranked);
    // Persist impression increments asynchronously without blocking search latency
    Promise.all(
      ranked.map((item) =>
        Product.updateOne({ _id: item._id }, { $inc: { impressions: 1 } }).exec()
      )
    ).catch(() => {});
  }
  res.json(ranked);
};

export const getAllPoducts = async (_req: Request, res: Response) => {
  if (!isDBConnected()) {
    res.json(rankProducts(mockProducts, ""));
    return;
  }

  const products = await Product.find({});
  res.json(rankProducts(products, ""));
};

export const getProductById = async (req: Request, res: Response) => {
  if (!isDBConnected()) {
    const product = mockProducts.find((p) => p._id === req.params.id);
    if (product) {
      res.json(rankProducts([product], "")[0]);
      return;
    }
    res.status(404);
    throw new Error("❌ Product Not found");
  }

  const product = await Product.findById(req.params.id);
  if (product) {
    res.json(rankProducts([product], "")[0]);
  } else {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
};

export const trackProductClick = async (req: Request, res: Response) => {
  const keyword = String(req.body?.keyword || "").trim();

  if (!isDBConnected()) {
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
    return;
  }

  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
  recordProductClick(product, keyword);
  await product.save();
  res.json({
    ok: true,
    clicks: product.clicks,
    impressions: product.impressions,
  });
};

export const postProduct = async (req: Request, res: Response) => {
  const {
    user,
    name,
    brand,
    category,
    type,
    description,
    price,
    count,
    specs,
    shopName,
    shopTier,
    isPromoted,
  } = req.body;

  if (!isDBConnected()) {
    mockProducts.push({
      _id: nextId(),
      user: user._id,
      name,
      image: "/images/file.jpg",
      brand,
      category,
      type,
      description,
      specs: specs && typeof specs === "object" ? specs : {},
      rating: 0,
      reviews: [],
      numReviews: 0,
      price: Number(price),
      count: Number(count),
      soldCount: 0,
      shopName: shopName || "Toko Pasar Arjawinangun",
      shopTier: shopTier || "Star",
      chatResponseRate: 95,
      chatResponseMinutes: 5,
      isPromoted: Boolean(isPromoted),
      impressions: 50,
      clicks: 5,
      ordersCount: 0,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ message: "Product Created" });
    return;
  }

  const product = new Product({
    user: user._id,
    name,
    image: "/images/file.jpg",
    brand,
    category,
    type,
    description,
    specs: specs && typeof specs === "object" ? specs : {},
    reviews: [],
    price,
    count,
    shopName: shopName || "Toko Pasar Arjawinangun",
    shopTier: shopTier || "Star",
    isPromoted: Boolean(isPromoted),
  });

  await product.save();
  res.status(201).json({ message: "Product Created" });
};

export const putProduct = async (req: Request, res: Response) => {
  const { count, price } = req.body;

  if (!isDBConnected()) {
    const product = mockProducts.find((p) => p._id === req.params.id);
    if (product) {
      product.count = count ? Number(count) : product.count;
      product.price = price ? Number(price) : product.price;
      res.json({ message: "✅ Product Updated" });
      return;
    }
    res.status(404);
    throw new Error("❌ Product Not found");
  }

  const product = await Product.findById(req.params.id);

  if (product) {
    product.count = count ? count : product.count;
    product.price = price ? price : product.price;
    await product.save();
    res.json({ message: "✅ Product Updated" });
  } else {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
};

export const postReview = async (req: Request, res: Response) => {
  const { rating, comment } = req.body;

  if (!isDBConnected()) {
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
      res.status(201).json({ message: "✅ Review added" });
      return;
    }
    res.status(404);
    throw new Error("❌ Product Not found");
  }

  const product = await Product.findById(req.params.id);

  if (product) {
    const reviewed = product.reviews.find(
      (r) => r.user.toString() === req.body.user._id.toString()
    );

    if (reviewed) {
      res.status(400);
      throw new Error("❗ Product already reviewed");
    }

    const review = {
      user: req.body.user._id,
      name: req.body.user.name,
      rating: Number(rating),
      comment,
    };

    product.reviews.push(review);
    product.numReviews = product.reviews.length;
    product.rating =
      product.reviews.reduce((acc, r) => r.rating + acc, 0) /
      product.reviews.length;

    await product.save();
    res.status(201).json({ message: "✅ Review added" });
  } else {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
};

export const deleteProduct = async (req: Request, res: Response) => {
  if (!isDBConnected()) {
    const idx = mockProducts.findIndex((p) => p._id === req.params.id);
    if (idx !== -1) {
      mockProducts.splice(idx, 1);
      res.json({ message: "🗑 Product deleted" });
      return;
    }
    res.status(404);
    throw new Error("❌ Product Not found");
  }

  const product = await Product.findById(req.params.id);

  if (product) {
    await product.remove();
    res.json({ message: "🗑 Product deleted" });
  } else {
    res.status(404);
    throw new Error("❌ Product Not found");
  }
};
