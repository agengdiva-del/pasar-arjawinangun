import { Request, Response } from "express";
import {
  fetchSupabaseProducts,
  generateObjectLikeId,
  getSupabaseClient,
  hasSupabaseServiceAccess,
  isSupabaseTableMissingError,
  mapSupabaseOrder,
} from "../config/supabase";
import {
  mockOrders,
  mockProducts,
  mockUsers,
  nextId,
  persistStoreToDisk,
  SellerSubOrder,
} from "../config/mockStore";
import {
  addNotification,
  calculateShippingFee,
  computeVoucherDiscount,
  ecosystemState,
  ensureLoyaltyAccount,
  persistEcosystemToDisk,
} from "../config/ecosystemStore";
import { recordProductPurchase } from "../services/searchRanking";

const COD_PAYMENT_METHOD = "COD (Bayar di Tempat)";
const POINT_VALUE_IDR = 100;

export const postNewOrder = async (req: Request, res: Response) => {
  const {
    orderItems,
    shippingAddress,
    shippingMode = "scheduled",
    voucherCode,
    pointsToUse = 0,
    idempotencyKey,
    searchKeyword,
  } = await req.body;

  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    res.status(400);
    throw new Error("❌ Tidak ada produk dalam pesanan.");
  }

  // Idempotency deduplication
  const cleanIdem = String(idempotencyKey || "").trim();
  if (cleanIdem && ecosystemState.idempotencyKeys[cleanIdem]) {
    const existingId = ecosystemState.idempotencyKeys[cleanIdem];
    const existingOrder = mockOrders.find((o) => o._id === existingId);
    if (existingOrder) {
      res.status(200).json(existingOrder);
      return;
    }
  }

  // Server-side catalog price & stock verification
  const verifiedItems: any[] = [];
  for (const item of orderItems) {
    const qty = Math.max(1, Math.floor(Number(item.qty || item.quantity || 1)));
    const prodId = String(item.id || item.product || "");
    const catalogItem = mockProducts.find((p) => p._id === prodId);

    if (catalogItem) {
      if (catalogItem.count < qty) {
        res.status(400);
        throw new Error(
          `Stok ${catalogItem.name} tidak mencukupi (sisa ${catalogItem.count}).`
        );
      }
      verifiedItems.push({
        id: catalogItem._id,
        name: catalogItem.name,
        image: catalogItem.image,
        price: catalogItem.price,
        qty,
        count: catalogItem.count,
        shopId: catalogItem.shopId || "shop-01",
        shopName: catalogItem.shopName || "Toko Pasar Arjawinangun",
        unit: catalogItem.unit || "pcs",
        variant: item.variant ? String(item.variant).slice(0, 40) : undefined,
      });
    } else {
      verifiedItems.push({
        id: prodId,
        name: String(item.name || "Produk Pasar"),
        image: String(item.image || "/images/hero_pasar_banner_1796358987778.jpg"),
        price: Math.max(100, Number(item.price || 0)),
        qty,
        count: Number(item.count || qty),
        shopId: item.shopId || "shop-01",
        shopName: item.shopName || "Toko Pasar Arjawinangun",
        unit: item.unit || "pcs",
        variant: item.variant ? String(item.variant).slice(0, 40) : undefined,
      });
    }
  }

  // Group multi-shop suborders
  const groupMap = new Map<string, { shopId: string; shopName: string; items: any[] }>();
  for (const it of verifiedItems) {
    const key = it.shopId || "shop-01";
    let cur = groupMap.get(key);
    if (!cur) {
      cur = {
        shopId: key,
        shopName: it.shopName || "Toko Pasar Arjawinangun",
        items: [],
      };
      groupMap.set(key, cur);
    }
    cur.items.push(it);
  }
  const shopGroups = Array.from(groupMap.values());

  const safeMode = ["instant", "scheduled", "combined", "heavy", "pickup"].includes(shippingMode)
    ? shippingMode
    : "scheduled";
  const itemsPrice = verifiedItems.reduce((s, it) => s + it.price * it.qty, 0);
  const shippingPrice = calculateShippingFee(safeMode, shopGroups.length);
  const totalItems = verifiedItems.reduce((s, it) => s + it.qty, 0);
  const voucherRes = computeVoucherDiscount(voucherCode, itemsPrice, shippingPrice);
  const discountAmount = voucherRes.valid ? voucherRes.discount : 0;
  const amountBeforePoints = Math.max(0, itemsPrice + shippingPrice - discountAmount);

  // Server-side loyalty point validation & clamping (1 Poin = Rp 100)
  const loyalty = ensureLoyaltyAccount(req.body.user._id);
  const requestedPoints = Number(pointsToUse);
  const safeRequestedPoints =
    Number.isFinite(requestedPoints) && requestedPoints > 0
      ? Math.floor(requestedPoints)
      : 0;
  const availablePoints = Math.max(0, Math.floor(Number(loyalty.coins || 0)));
  const maxPointsByTotal = Math.floor(amountBeforePoints / POINT_VALUE_IDR);
  const pointsUsed = Math.min(safeRequestedPoints, availablePoints, maxPointsByTotal);
  const pointsDiscount = pointsUsed * POINT_VALUE_IDR;
  const totalPrice = Math.max(0, amountBeforePoints - pointsDiscount);

  const perShopShip =
    shopGroups.length > 0 ? Math.round(shippingPrice / shopGroups.length) : 0;
  const orderId = hasSupabaseServiceAccess() ? generateObjectLikeId() : nextId();
  const sellerOrders: SellerSubOrder[] = shopGroups.map((g, idx) => ({
    id: `sub-${orderId.slice(-6)}-${idx + 1}`,
    shopId: g.shopId,
    shopName: g.shopName,
    items: g.items,
    subtotal: g.items.reduce((s, it) => s + it.price * it.qty, 0),
    shippingFee: perShopShip,
    status: "menunggu",
  }));

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: inserted, error } = await client
        .from("orders")
        .insert({
          id: orderId,
          user_id: req.body.user._id,
          order_items: verifiedItems,
          total_items: totalItems,
          shipping_address: shippingAddress,
          payment_method: COD_PAYMENT_METHOD,
          items_price: itemsPrice,
          tax_price: 0,
          shipping_price: shippingPrice,
          total_price: totalPrice,
          is_paid: false,
          is_delivered: false,
        })
        .select("*")
        .single();

      if (!error && inserted) {
        for (const item of verifiedItems) {
          const { data: prod } = await client
            .from("products")
            .select("id, count, sold_count, orders_count")
            .eq("id", item.id)
            .maybeSingle();
          if (prod) {
            await client
              .from("products")
              .update({
                sold_count: Number(prod.sold_count || 0) + item.qty,
                orders_count: Number(prod.orders_count || 0) + 1,
                count: Math.max(0, Number(prod.count || 0) - item.qty),
              })
              .eq("id", prod.id);
          }
        }
        if (pointsUsed > 0) {
          loyalty.coins = Math.max(0, loyalty.coins - pointsUsed);
          loyalty.transactions.unshift({
            _id: `lt-use-${Date.now()}`,
            label: `Tukar ${pointsUsed} Poin (Pesanan #${orderId.slice(-6)})`,
            coinsDelta: -pointsUsed,
            createdAt: new Date().toISOString(),
          });
        }
        const netPaidProduct = Math.max(0, totalPrice - shippingPrice);
        const earnedCoins = Math.floor(netPaidProduct / 1000);
        if (earnedCoins > 0) {
          loyalty.coins += earnedCoins;
          loyalty.transactions.unshift({
            _id: `lt-${Date.now()}`,
            label: `Cashback Pesanan #${orderId.slice(-6)}`,
            coinsDelta: earnedCoins,
            createdAt: new Date().toISOString(),
          });
        }
        persistEcosystemToDisk();

        res.status(201).json({
          ...mapSupabaseOrder(inserted),
          paymentMethod: COD_PAYMENT_METHOD,
          sellerOrders,
          shippingMode: safeMode,
          voucherCode: voucherRes.valid ? voucherRes.code : undefined,
          discountAmount,
          pointsUsed,
          pointsDiscount,
        });
        return;
      }
      if (error && !isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const createdOrder = {
    _id: orderId,
    user: req.body.user._id,
    orderItems: verifiedItems,
    sellerOrders,
    totalItems,
    shippingAddress,
    shippingMode: safeMode as any,
    paymentMethod: COD_PAYMENT_METHOD,
    voucherCode: voucherRes.valid ? voucherRes.code : undefined,
    discountAmount,
    pointsUsed,
    pointsDiscount,
    idempotencyKey: cleanIdem || undefined,
    itemsPrice,
    taxPrice: 0,
    shippingPrice,
    totalPrice,
    isPaid: false,
    isDelivered: false,
    createdAt: new Date().toISOString(),
  };
  mockOrders.unshift(createdOrder);

  for (const item of verifiedItems) {
    const prod = mockProducts.find((p) => p._id === item.id);
    if (prod) {
      recordProductPurchase(prod, item.qty, searchKeyword);
    }
  }

  if (voucherRes.valid && voucherRes.code) {
    const v = ecosystemState.vouchers.find((vc) => vc.code === voucherRes.code);
    if (v) v.usedCount += 1;
  }

  if (cleanIdem) {
    ecosystemState.idempotencyKeys[cleanIdem] = orderId;
  }

  // Deduct redeemed points before crediting earned cashback coins
  if (pointsUsed > 0) {
    loyalty.coins = Math.max(0, loyalty.coins - pointsUsed);
    loyalty.transactions.unshift({
      _id: `lt-use-${Date.now()}`,
      label: `Tukar ${pointsUsed} Poin (Pesanan #${orderId.slice(-6)})`,
      coinsDelta: -pointsUsed,
      createdAt: new Date().toISOString(),
    });
  }

  // Loyalty coins credit (1 coin per Rp 1.000 of net product spend after points/voucher)
  const netPaidProduct = Math.max(0, totalPrice - shippingPrice);
  const earnedCoins = Math.floor(netPaidProduct / 1000);
  if (earnedCoins > 0) {
    loyalty.coins += earnedCoins;
    loyalty.transactions.unshift({
      _id: `lt-${Date.now()}`,
      label: `Cashback Pesanan #${orderId.slice(-6)}`,
      coinsDelta: earnedCoins,
      createdAt: new Date().toISOString(),
    });
  }

  // Create courier delivery task if not self-pickup
  if (safeMode !== "pickup") {
    const courier = ecosystemState.couriers[0];
    ecosystemState.deliveries.unshift({
      _id: `del-${Date.now()}`,
      orderId,
      courierId: courier._id,
      courierName: courier.name,
      pickupLocation: `${shopGroups.length} kios di Pasar Arjawinangun`,
      dropoffAddress: `${shippingAddress?.address || ""}, ${shippingAddress?.city || ""}`,
      shippingMode: safeMode,
      fee: Math.max(8000, shippingPrice),
      status: "siap_ambil",
      updatedAt: new Date().toISOString(),
    });
  }

  addNotification(
    req.body.user._id,
    "Pesanan COD Berhasil Dibuat",
    `${shopGroups.length} toko · COD Rp ${totalPrice.toLocaleString("id-ID")}${
      pointsUsed > 0 ? ` (Tukar ${pointsUsed} Poin)` : ""
    }${earnedCoins > 0 ? ` · +${earnedCoins} Poin.` : "."}`,
    "order"
  );

  persistStoreToDisk();
  persistEcosystemToDisk();
  res.status(201).json(createdOrder);
};

export const getOrders = async (req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: rows, error } = await client
        .from("orders")
        .select("*")
        .eq("user_id", req.body.user._id)
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(rows)) {
        res.json(rows.map((r) => mapSupabaseOrder(r)));
        return;
      }
      if (error && !isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const orders = mockOrders.filter((o) => {
    const uid = typeof o.user === "string" ? o.user : o.user._id;
    return uid === req.body.user._id;
  });
  res.json(orders);
};

export const getAllOrders = async (_req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: rows, error } = await client
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(rows)) {
        const { data: usersData } = await client
          .from("users")
          .select("id, name");
        const userMap = new Map<string, { id: string; name: string }>();
        if (Array.isArray(usersData)) {
          for (const u of usersData) userMap.set(u.id, u);
        }
        res.json(rows.map((r) => mapSupabaseOrder(r, userMap.get(r.user_id))));
        return;
      }
      if (error && !isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const orders = mockOrders.map((o) => {
    const uid = typeof o.user === "string" ? o.user : o.user._id;
    const u = mockUsers.find((usr) => usr._id === uid);
    return {
      ...o,
      user: u ? { _id: u._id, id: u._id, name: u.name } : o.user,
    };
  });
  res.json(orders);
};

export const getSellerOrders = async (req: Request, res: Response) => {
  const sellerId = String(req.body?.user?._id || "");
  if (!sellerId) {
    res.status(401);
    throw new Error("Silakan masuk terlebih dahulu.");
  }

  const sbProducts = await fetchSupabaseProducts();
  const sourceProducts = sbProducts || mockProducts;
  const sellerProductIds = new Set(
    sourceProducts
      .filter((p) => String(p.user) === sellerId)
      .map((p) => String(p._id))
  );

  if (sellerProductIds.size === 0) {
    res.json([]);
    return;
  }

  let allOrders: any[] = [];
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: rows, error } = await client
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(rows)) {
        const { data: usersData } = await client
          .from("users")
          .select("id, name");
        const userMap = new Map<string, { id: string; name: string }>();
        if (Array.isArray(usersData)) {
          for (const u of usersData) userMap.set(u.id, u);
        }
        allOrders = rows.map((r) => mapSupabaseOrder(r, userMap.get(r.user_id)));
      } else if (error && !isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  if (allOrders.length === 0) {
    allOrders = mockOrders.map((o) => {
      const uid = typeof o.user === "string" ? o.user : o.user._id;
      const u = mockUsers.find((usr) => usr._id === uid);
      return {
        ...o,
        user: u ? { _id: u._id, id: u._id, name: u.name } : o.user,
      };
    });
  }

  const sellerOrders = allOrders
    .map((order) => {
      const items = Array.isArray(order.orderItems) ? order.orderItems : [];
      const matchingItems = items.filter((item: any) =>
        sellerProductIds.has(String(item.id))
      );
      if (matchingItems.length === 0) return null;

      const sellerItemsCount = matchingItems.reduce(
        (sum: number, item: any) => sum + Number(item.qty || 1),
        0
      );
      const sellerTotal = matchingItems.reduce(
        (sum: number, item: any) =>
          sum + Number(item.price || 0) * Number(item.qty || 1),
        0
      );

      return {
        _id: order._id,
        buyerName:
          typeof order.user === "object" && order.user?.name
            ? order.user.name
            : "Pembeli",
        shippingCity: order.shippingAddress?.city || "Arjawinangun",
        paymentMethod: COD_PAYMENT_METHOD,
        isPaid: Boolean(order.isPaid),
        isDelivered: Boolean(order.isDelivered),
        sellerItems: matchingItems,
        sellerItemsCount,
        sellerTotal,
        createdAt: order.createdAt,
      };
    })
    .filter(Boolean);

  res.json(sellerOrders);
};

export const getOrderById = async (req: Request, res: Response) => {
  const caller = req.body?.user;
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: row, error } = await client
        .from("orders")
        .select("*")
        .eq("id", req.params.id)
        .maybeSingle();
      if (!error) {
        if (row) {
          if (String(row.user_id) !== String(caller._id) && !caller.isAdmin) {
            res.status(403);
            throw new Error("Anda tidak memiliki izin melihat pesanan ini.");
          }
          const { data: userRow } = await client
            .from("users")
            .select("id, name, email")
            .eq("id", row.user_id)
            .maybeSingle();
          res.json(mapSupabaseOrder(row, userRow || undefined));
          return;
        }
        res.status(404);
        throw new Error("❌ Order Not Found");
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const order = mockOrders.find((o) => o._id === req.params.id);
  if (order) {
    const uid = typeof order.user === "string" ? order.user : order.user._id;
    if (String(uid) !== String(caller._id) && !caller.isAdmin) {
      res.status(403);
      throw new Error("Anda tidak memiliki izin melihat pesanan ini.");
    }
    const u = mockUsers.find((usr) => usr._id === uid);
    res.json({
      ...order,
      user: u
        ? { _id: u._id, name: u.name, email: u.email }
        : order.user,
    });
    return;
  }
  res.status(404);
  throw new Error("❌ Order Not Found");
};

export const updateOrder = async (req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const nowIso = new Date().toISOString();
      const { data: updated, error } = await client
        .from("orders")
        .update({
          is_delivered: true,
          is_paid: true,
          delivered_on: nowIso,
          paid_on: nowIso,
        })
        .eq("id", req.params.id)
        .select("id");
      if (!error) {
        if (!updated || updated.length === 0) {
          res.status(404);
          throw new Error("❌ Order Not Found");
        }
        res.json({ message: "✅ Product Delivered and Amount received" });
        return;
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const order = mockOrders.find((o) => o._id === req.params.id);
  if (order) {
    order.isDelivered = true;
    order.isPaid = true;
    order.deliveredOn = new Date();
    order.paidOn = new Date();
    persistStoreToDisk();
    res.json({ message: "✅ Product Delivered and Amount received" });
    return;
  }
  res.status(404);
  throw new Error("❌ Order Not Found");
};
