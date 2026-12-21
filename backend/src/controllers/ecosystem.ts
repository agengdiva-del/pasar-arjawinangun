import { Request, Response } from "express";
import {
  addAuditLog,
  addNotification,
  computeVoucherDiscount,
  CORE_CATEGORIES,
  DELIVERY_STATUS_FLOW,
  ecosystemState,
  ensureCourierProfile,
  ensureLoyaltyAccount,
  FEEDBACK_CATEGORIES,
  persistEcosystemToDisk,
} from "../config/ecosystemStore";
import {
  inferShopType,
  normalizeShopType,
  normalizeWaPhone,
  SERVICE_SKILL_CATEGORIES,
  ServiceSkillCategory,
  shopTypeToCategory,
} from "../data/ecosystem";
import { mockOrders, mockProducts, mockUsers, persistStoreToDisk } from "../config/mockStore";
import { getDataAdapterReport } from "../config/dataAdapter";

export const getEcosystemStatus = async (_req: Request, res: Response) => {
  const report = await getDataAdapterReport();

  res.json({
    mode: report.mode,
    appRole: report.appRole,
    supabase: report.supabase,
    supabaseServer: report.supabaseServer,
    tableMapping: report.tableMapping,
    stats: {
      categories: CORE_CATEGORIES.length,
      shops: ecosystemState.shops.length,
      products: mockProducts.length,
      services: ecosystemState.services.length,
      couriers: ecosystemState.couriers.length,
      orders: mockOrders.length,
      bookings: ecosystemState.serviceBookings.length,
      feedbacks: ecosystemState.feedbacks.length,
    },
    migrations: report.migrations,
  });
};

export const getCategories = (_req: Request, res: Response) => {
  const data = CORE_CATEGORIES.map((c) => {
    const productCount = mockProducts.filter(
      (p) =>
        p.categorySlug === c.slug ||
        String(p.category || "").toLowerCase() === c.name.toLowerCase()
    ).length;
    const shopCount = ecosystemState.shops.filter(
      (s) => s.categorySlug === c.slug
    ).length;
    return { ...c, productCount, shopCount };
  });
  res.json(data);
};

export const getShops = (req: Request, res: Response) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const cat = String(req.query.category || "").trim().toLowerCase();
  const shopTypeFilter = normalizeShopType(req.query.shopType);
  const list = ecosystemState.shops.filter((s) => {
    const matchCat = !cat || s.categorySlug === cat;
    const matchType = !shopTypeFilter || s.shopType === shopTypeFilter;
    const matchQ =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.categoryName.toLowerCase().includes(q) ||
      s.shopType.toLowerCase().includes(q) ||
      s.blockLocation.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q);
    return matchCat && matchType && matchQ;
  });
  res.json(list);
};

export const getServices = (req: Request, res: Response) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const cat = String(req.query.category || "").trim().toLowerCase();
  const skill = String(req.query.skillCategory || "").trim().toLowerCase();
  const list = ecosystemState.services.filter((s) => {
    const matchCat = !cat || s.categorySlug === cat;
    const matchSkill = !skill || String(s.skillCategory || "").toLowerCase() === skill;
    const matchQ =
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.providerName.toLowerCase().includes(q) ||
      String(s.skillCategory || "").toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q);
    return matchCat && matchSkill && matchQ;
  });
  res.json(list);
};

export const getServiceSkillCategories = (_req: Request, res: Response) => {
  res.json(SERVICE_SKILL_CATEGORIES);
};

export const getMyService = (req: Request, res: Response) => {
  const user = req.body?.user;
  const mine = ecosystemState.services.find(
    (s) => s.providerId === user._id || s.providerName === user.name
  );
  res.json({
    service: mine || null,
    skillCategories: SERVICE_SKILL_CATEGORIES,
  });
};

export const upsertMyService = (req: Request, res: Response) => {
  const user = req.body?.user;
  const rawSkill = req.body?.skillCategory;

  // Strictly enforce ONE single skill category per service provider
  if (Array.isArray(rawSkill)) {
    res.status(400);
    throw new Error("Penyedia jasa hanya boleh memilih 1 kategori keahlian utama.");
  }
  const skillStr = String(rawSkill || "").trim();
  const matchedSkill = SERVICE_SKILL_CATEGORIES.find(
    (c) => c.toLowerCase() === skillStr.toLowerCase()
  ) as ServiceSkillCategory | undefined;
  if (!matchedSkill) {
    res.status(400);
    throw new Error("Pilih 1 kategori keahlian jasa yang valid.");
  }

  const title = String(req.body?.title || "").trim().slice(0, 100);
  const providerName =
    String(req.body?.providerName || user.name || "Penyedia Jasa").trim().slice(0, 80);
  const description = String(req.body?.description || "").trim().slice(0, 400);
  const city = String(req.body?.city || "Arjawinangun").trim().slice(0, 60);
  const unitLabel = String(req.body?.unitLabel || "per kunjungan").trim().slice(0, 30);
  const basePrice = Math.max(5000, Math.round(Number(req.body?.basePrice || 0)));
  const durationMinutes = Math.max(15, Math.min(1440, Math.round(Number(req.body?.durationMinutes || 60))));
  const phone = normalizeWaPhone(req.body?.phone || user.phone);

  if (title.length < 4 || description.length < 8) {
    res.status(400);
    throw new Error("Nama layanan (min 4 karakter) dan deskripsi (min 8 karakter) wajib diisi.");
  }
  if (!phone) {
    res.status(400);
    throw new Error("Nomor WhatsApp aktif wajib diisi agar pelanggan dapat menghubungi Anda.");
  }

  let existing = req.params.id
    ? ecosystemState.services.find((s) => s._id === req.params.id)
    : ecosystemState.services.find((s) => s.providerId === user._id);

  if (existing && !user?.isAdmin && existing.providerId !== user._id) {
    res.status(403);
    throw new Error("Anda tidak memiliki akses untuk mengubah layanan ini.");
  }

  if (!existing) {
    existing = {
      _id: `svc-u-${String(user._id).slice(-6)}`,
      providerId: user._id,
      providerName,
      categorySlug: "jasa",
      skillCategory: matchedSkill,
      phone,
      title,
      description,
      basePrice,
      unitLabel,
      durationMinutes,
      city,
      rating: 5.0,
      completedJobs: 0,
    };
    ecosystemState.services.unshift(existing);
  } else {
    existing.providerName = providerName;
    existing.skillCategory = matchedSkill;
    existing.phone = phone;
    existing.title = title;
    existing.description = description;
    existing.basePrice = basePrice;
    existing.unitLabel = unitLabel;
    existing.durationMinutes = durationMinutes;
    existing.city = city;
  }

  persistEcosystemToDisk();
  res.json({
    message: "Profil layanan jasa berhasil disimpan (1 kategori keahlian utama).",
    service: existing,
  });
};

export const getVouchers = (_req: Request, res: Response) => {
  res.json(ecosystemState.vouchers.filter((v) => v.isActive));
};

export const applyVoucher = (req: Request, res: Response) => {
  const code = String(req.body?.code || "").trim();
  const subtotal = Math.max(0, Number(req.body?.subtotal || 0));
  const shippingFee = Math.max(0, Number(req.body?.shippingFee || 0));
  const result = computeVoucherDiscount(code, subtotal, shippingFee);
  if (!result.valid) {
    res.status(400);
    throw new Error(result.message || "Voucher tidak valid.");
  }
  res.json(result);
};

export const getFeed = (req: Request, res: Response) => {
  const type = String(req.query.type || "").trim().toLowerCase();
  const includeAll = req.query.all === "1";
  const list = ecosystemState.feedItems.filter((item) => {
    const typeOk = !type || type === "all" || item.type === type;
    const approvedOk = includeAll || item.isApproved;
    return typeOk && approvedOk;
  });
  res.json(list);
};

function validateVideoLiveUrl(rawUrl: unknown): {
  videoUrl?: string;
  videoPlatform?: "youtube" | "tiktok";
} {
  const val = String(rawUrl || "").trim();
  if (!val) return {};
  let parsed: URL;
  try {
    parsed = new URL(val);
  } catch {
    throw new Error("URL video/live tidak valid. Gunakan link https:// YouTube atau TikTok.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("URL video/live wajib menggunakan https://.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtu.be"
  ) {
    return { videoUrl: parsed.toString(), videoPlatform: "youtube" };
  }
  if (
    host === "tiktok.com" ||
    host === "www.tiktok.com" ||
    host === "vt.tiktok.com" ||
    host === "vm.tiktok.com"
  ) {
    return { videoUrl: parsed.toString(), videoPlatform: "tiktok" };
  }
  throw new Error("Saat ini hanya mendukung tautan live/video dari YouTube atau TikTok.");
}

export const createFeedPost = (req: Request, res: Response) => {
  const user = req.body?.user;
  const title = String(req.body?.title || "").trim().slice(0, 120);
  const body = String(req.body?.body || "").trim().slice(0, 600);
  const typeRaw = String(req.body?.type || "community");
  const type = ["live", "video", "news", "community"].includes(typeRaw)
    ? (typeRaw as "live" | "video" | "news" | "community")
    : "community";

  if (title.length < 4 || body.length < 6) {
    res.status(400);
    throw new Error("Judul (min 4 karakter) dan isi kiriman wajib diisi.");
  }

  let videoMeta: { videoUrl?: string; videoPlatform?: "youtube" | "tiktok" } = {};
  try {
    videoMeta = validateVideoLiveUrl(req.body?.videoUrl);
  } catch (err: any) {
    res.status(400);
    throw err;
  }

  const item = {
    _id: `feed-${Date.now()}`,
    type,
    title,
    author: user.shopName || user.name || "Warga Arjawinangun",
    body,
    image: "/images/hero_pasar_banner_1796358987778.jpg",
    ...videoMeta,
    viewers: 1,
    likes: 0,
    isApproved: true,
    createdAt: new Date().toISOString(),
  };
  ecosystemState.feedItems.unshift(item);
  persistEcosystemToDisk();
  res.status(201).json(item);
};

export const getFavorites = (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const ids = ecosystemState.favorites[userId] || [];
  const products = ids
    .map((id) => mockProducts.find((p) => p._id === id))
    .filter(Boolean);
  res.json({ ids, products });
};

export const toggleFavorite = (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const productId = String(req.body?.productId || "").trim();
  if (!productId) {
    res.status(400);
    throw new Error("ID produk wajib diisi.");
  }
  const prodExists = mockProducts.some((p) => p._id === productId);
  if (!prodExists) {
    res.status(404);
    throw new Error("Produk tidak ditemukan.");
  }
  const list = ecosystemState.favorites[userId] || [];
  const idx = list.indexOf(productId);
  let saved = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift(productId);
    saved = true;
  }
  ecosystemState.favorites[userId] = list;
  persistEcosystemToDisk();
  res.json({ saved, ids: list });
};

export const getWalletAndLoyalty = (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const account = ensureLoyaltyAccount(userId);
  persistEcosystemToDisk();
  res.json(account);
};

export const claimDailyCheckIn = (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const account = ensureLoyaltyAccount(userId);
  const today = new Date().toISOString().slice(0, 10);
  const already = account.transactions.some(
    (t) =>
      t.label.includes("Check-in Harian") && t.createdAt.slice(0, 10) === today
  );
  if (already) {
    res.status(400);
    throw new Error("Koin harian hari ini sudah diklaim.");
  }
  account.coins += 25;
  account.transactions.unshift({
    _id: `lt-${Date.now()}`,
    label: "Check-in Harian Pasar Arjawinangun",
    coinsDelta: 25,
    createdAt: new Date().toISOString(),
  });
  persistEcosystemToDisk();
  res.json(account);
};

export const getBookings = (req: Request, res: Response) => {
  const user = req.body?.user;
  const roles: string[] = Array.isArray(user?.roles) ? user.roles : [];
  if (user?.isAdmin || roles.includes("provider")) {
    res.json(ecosystemState.serviceBookings);
    return;
  }
  const mine = ecosystemState.serviceBookings.filter(
    (b) => b.buyerId === user._id
  );
  res.json(mine);
};

export const createBooking = (req: Request, res: Response) => {
  const user = req.body?.user;
  const serviceId = String(req.body?.serviceId || "").trim();
  const scheduledDate = String(req.body?.scheduledDate || "").trim();
  const address = String(req.body?.address || "").trim();
  const notes = String(req.body?.notes || "").trim().slice(0, 300);

  const svc = ecosystemState.services.find((s) => s._id === serviceId);
  if (!svc) {
    res.status(404);
    throw new Error("Layanan jasa tidak ditemukan.");
  }
  if (!scheduledDate || address.length < 5) {
    res.status(400);
    throw new Error("Tanggal jadwal dan alamat lengkap wajib diisi.");
  }

  const booking = {
    _id: `bk-${Date.now()}`,
    serviceId: svc._id,
    serviceTitle: svc.title,
    providerId: svc.providerId,
    providerName: svc.providerName,
    providerPhone: svc.phone,
    skillCategory: svc.skillCategory,
    buyerId: user._id,
    buyerName: user.name,
    buyerPhone: normalizeWaPhone(req.body?.buyerPhone || user.phone) || undefined,
    scheduledDate,
    address,
    notes,
    quotedPrice: svc.basePrice,
    status: "menunggu" as const,
    createdAt: new Date().toISOString(),
  };
  ecosystemState.serviceBookings.unshift(booking);
  addNotification(
    user._id,
    "Booking Jasa Dibuat",
    `Permintaan ${svc.title} untuk tanggal ${scheduledDate} menunggu konfirmasi penyedia.`,
    "booking"
  );
  persistEcosystemToDisk();
  res.status(201).json(booking);
};

export const updateBookingStatus = (req: Request, res: Response) => {
  const booking = ecosystemState.serviceBookings.find(
    (b) => b._id === req.params.id
  );
  if (!booking) {
    res.status(404);
    throw new Error("Booking jasa tidak ditemukan.");
  }
  const status = String(req.body?.status || "");
  if (!["menunggu", "diterima", "ditolak", "berjalan", "selesai"].includes(status)) {
    res.status(400);
    throw new Error("Status booking tidak valid.");
  }
  booking.status = status as any;
  if (req.body?.quotedPrice !== undefined && Number(req.body.quotedPrice) > 0) {
    booking.quotedPrice = Number(req.body.quotedPrice);
  }
  if (req.body?.scheduledDate) {
    booking.scheduledDate = String(req.body.scheduledDate).slice(0, 30);
  }
  addNotification(
    booking.buyerId,
    `Status Jasa: ${status.toUpperCase()}`,
    `${booking.serviceTitle} (${booking.providerName}) kini berstatus ${status}.`,
    "booking"
  );
  persistEcosystemToDisk();
  res.json(booking);
};

export const getCourierTasks = (req: Request, res: Response) => {
  const user = req.body?.user;
  const courier = ensureCourierProfile(user);
  persistEcosystemToDisk();
  res.json({
    courier,
    tasks: ecosystemState.deliveries,
  });
};

export const updateCourierStatus = (req: Request, res: Response) => {
  const courierId = String(req.body?.courierId || ecosystemState.couriers[0]?._id);
  const courier = ecosystemState.couriers.find((c) => c._id === courierId);
  if (!courier) {
    res.status(404);
    throw new Error("Profil kurir tidak ditemukan.");
  }
  courier.isOnline = Boolean(req.body?.isOnline);
  persistEcosystemToDisk();
  res.json(courier);
};

export const updateDeliveryTask = (req: Request, res: Response) => {
  const user = req.body?.user;
  const task = ecosystemState.deliveries.find((d) => d._id === req.params.id);
  if (!task) {
    res.status(404);
    throw new Error("Tugas pengantaran tidak ditemukan.");
  }
  const statusRaw = String(req.body?.status || "");
  const aliasMap: Record<string, string> = {
    diambil: "diambil_toko",
    selesai: "dibayar",
  };
  const status = aliasMap[statusRaw] || statusRaw;

  if (!DELIVERY_STATUS_FLOW.includes(status as any)) {
    res.status(400);
    throw new Error(
      "Status pengantaran tidak valid. Gunakan: siap_ambil, menuju_toko, diambil_toko, diantar, sudah_sampai, dibayar."
    );
  }

  const currentIdx = DELIVERY_STATUS_FLOW.indexOf(task.status);
  const nextIdx = DELIVERY_STATUS_FLOW.indexOf(status as any);
  if (!user?.isAdmin && nextIdx < currentIdx) {
    res.status(400);
    throw new Error("Status pengantaran tidak dapat mundur ke tahap sebelumnya.");
  }

  const activeCourier = ensureCourierProfile(user);
  if (task.status === "siap_ambil" && status === "menuju_toko") {
    task.courierId = activeCourier._id;
    task.courierName = activeCourier.name;
  }

  const wasPaid = task.status === "dibayar";
  const nowIso = new Date().toISOString();
  task.status = status as any;
  if (status === "menuju_toko" && !task.acceptedAt) task.acceptedAt = nowIso;
  if (status === "diambil_toko" && !task.pickedUpAt) task.pickedUpAt = nowIso;
  if (status === "sudah_sampai" && !task.arrivedAt) task.arrivedAt = nowIso;
  if (status === "dibayar" && !task.paidAt) task.paidAt = nowIso;
  if (req.body?.proofNote) {
    task.proofNote = String(req.body.proofNote).trim().slice(0, 240);
  }
  task.updatedAt = nowIso;

  if (status === "dibayar" && !wasPaid) {
    const courier =
      ecosystemState.couriers.find((c) => c._id === task.courierId) || activeCourier;
    if (courier) {
      courier.totalDeliveries += 1;
      courier.totalEarnings += task.fee;
    }
    const order = mockOrders.find((o) => o._id === task.orderId);
    if (order) {
      order.isDelivered = true;
      order.deliveredOn = nowIso;
      order.isPaid = true;
      order.paidOn = nowIso;
      persistStoreToDisk();
    }
  }
  persistEcosystemToDisk();
  res.json(task);
};

export const getConversations = (req: Request, res: Response) => {
  const user = req.body?.user;
  const roles: string[] = Array.isArray(user?.roles) ? user.roles : [];
  const isProvider = roles.includes("provider");
  const list = ecosystemState.conversations.filter(
    (c) =>
      user?.isAdmin ||
      c.buyerId === user._id ||
      c.shopId === user._id ||
      (user.shopId && c.shopId === user.shopId) ||
      (user.shopName && c.shopName === user.shopName) ||
      (isProvider && c.shopId.startsWith("prov-"))
  );
  res.json(list);
};

export const postMessage = (req: Request, res: Response) => {
  const user = req.body?.user;
  const shopId = String(req.body?.shopId || "").trim() || "shop-01";
  const shopName =
    String(req.body?.shopName || "").trim() ||
    ecosystemState.shops.find((s) => s._id === shopId)?.name ||
    "Toko Pasar Arjawinangun";
  const text = String(req.body?.text || "").trim().slice(0, 600);
  const offerPrice =
    req.body?.offerPrice !== undefined && Number(req.body.offerPrice) > 0
      ? Number(req.body.offerPrice)
      : undefined;

  if (!text) {
    res.status(400);
    throw new Error("Isi pesan tidak boleh kosong.");
  }

  let conv = req.body?.conversationId
    ? ecosystemState.conversations.find((c) => c._id === req.body.conversationId)
    : ecosystemState.conversations.find(
        (c) => c.buyerId === user._id && c.shopId === shopId
      );

  if (!conv) {
    conv = {
      _id: `conv-${Date.now()}`,
      buyerId: user._id,
      buyerName: user.name,
      shopId,
      shopName,
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    ecosystemState.conversations.unshift(conv);
  }

  const msg = {
    _id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    senderId: user._id,
    senderName: user.name,
    text,
    offerPrice,
    createdAt: new Date().toISOString(),
  };
  conv.messages.push(msg);
  conv.updatedAt = msg.createdAt;
  persistEcosystemToDisk();
  res.status(201).json(conv);
};

export const getNotifications = (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const list = ecosystemState.notifications.filter(
    (n) => n.userId === "all" || n.userId === userId
  );
  res.json(list);
};

export const markNotificationsRead = (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  for (const n of ecosystemState.notifications) {
    if (n.userId === "all" || n.userId === userId) {
      n.isRead = true;
    }
  }
  persistEcosystemToDisk();
  res.json({ ok: true });
};

export const createDispute = (req: Request, res: Response) => {
  const user = req.body?.user;
  const orderId = String(req.body?.orderId || "").trim();
  const reason = String(req.body?.reason || "").trim().slice(0, 500);
  if (!orderId || reason.length < 8) {
    res.status(400);
    throw new Error("ID pesanan dan alasan keluhan (min 8 karakter) wajib diisi.");
  }
  const dispute = {
    _id: `dsp-${Date.now()}`,
    orderId,
    reporterId: user._id,
    reporterName: user.name,
    reason,
    status: "terbuka" as const,
    createdAt: new Date().toISOString(),
  };
  ecosystemState.disputes.unshift(dispute);
  persistEcosystemToDisk();
  res.status(201).json(dispute);
};

export const toggleShopOpen = (req: Request, res: Response) => {
  const user = req.body?.user;
  let shop = ecosystemState.shops.find(
    (s) => s.ownerId === user._id || (user.shopId && s._id === user.shopId) || s.name === user.shopName
  );
  if (!shop && user.hasShop) {
    const resolvedType = normalizeShopType(user.shopType) || inferShopType(user.shopName || "");
    const mappedCat = shopTypeToCategory(resolvedType);
    shop = {
      _id: user.shopId || `shop-u-${user._id.slice(-4)}`,
      ownerId: user._id,
      name: user.shopName || `Toko ${user.name}`,
      description: user.shopDescription || "Kios resmi Pasar Arjawinangun",
      city: user.shopCity || "Arjawinangun, Kab. Cirebon",
      blockLocation: "Blok Mitra Online",
      tier: user.shopTier || "Star",
      shopType: resolvedType,
      categorySlug: mappedCat.slug,
      categoryName: mappedCat.name,
      isOpen: true,
      isVerified: false,
      rating: 4.9,
      totalSold: 0,
      chatResponseRate: 96,
    };
    ecosystemState.shops.unshift(shop);
  }
  if (!shop) {
    res.status(404);
    throw new Error("Toko Anda belum dibuka.");
  }
  shop.isOpen = req.body?.isOpen !== undefined ? Boolean(req.body.isOpen) : !shop.isOpen;
  persistEcosystemToDisk();
  res.json(shop);
};

export const getJastipRequests = (req: Request, res: Response) => {
  const user = req.body?.user;
  const roles: string[] = Array.isArray(user?.roles) ? user.roles : [];
  if (user?.isAdmin || roles.includes("courier")) {
    res.json(ecosystemState.jastipRequests);
    return;
  }
  res.json(ecosystemState.jastipRequests.filter((j) => j.buyerId === user._id));
};

export const createJastipRequest = (req: Request, res: Response) => {
  const user = req.body?.user;
  const itemsNote = String(req.body?.itemsNote || "").trim().slice(0, 400);
  const pickupStore = String(req.body?.pickupStore || "").trim().slice(0, 120);
  const deliveryAddress = String(req.body?.deliveryAddress || "").trim().slice(0, 200);
  const estimatedBudget = Math.max(5000, Math.round(Number(req.body?.estimatedBudget || 0)));

  if (itemsNote.length < 5 || pickupStore.length < 3 || deliveryAddress.length < 5) {
    res.status(400);
    throw new Error("Daftar titipan, lokasi beli, dan alamat antar wajib diisi lengkap.");
  }

  const serviceFee = estimatedBudget >= 150000 ? 15000 : 10000;
  const record = {
    _id: `jst-${Date.now()}`,
    buyerId: user._id,
    buyerName: user.name || "Pembeli",
    itemsNote,
    pickupStore,
    deliveryAddress,
    estimatedBudget,
    serviceFee,
    paymentMethod: "COD (Bayar di Tempat)" as const,
    status: "menunggu" as const,
    createdAt: new Date().toISOString(),
  };
  ecosystemState.jastipRequests.unshift(record);
  addNotification(
    user._id,
    "Permintaan Jastip Dibuat",
    `Titipan di ${pickupStore} (COD + jasa Rp ${serviceFee.toLocaleString("id-ID")}) menunggu kurir.`,
    "order"
  );
  persistEcosystemToDisk();
  res.status(201).json(record);
};

export const updateJastipStatus = (req: Request, res: Response) => {
  const item = ecosystemState.jastipRequests.find((j) => j._id === req.params.id);
  if (!item) {
    res.status(404);
    throw new Error("Permintaan jastip tidak ditemukan.");
  }
  const status = String(req.body?.status || "");
  if (!["menunggu", "diproses", "dibeli", "diantar", "selesai"].includes(status)) {
    res.status(400);
    throw new Error("Status jastip tidak valid.");
  }
  item.status = status as any;
  addNotification(
    item.buyerId,
    `Status Jastip: ${status.toUpperCase()}`,
    `Titipan Anda di ${item.pickupStore} kini berstatus ${status}.`,
    "order"
  );
  persistEcosystemToDisk();
  res.json(item);
};

export const requestMallVerification = (req: Request, res: Response) => {
  const user = req.body?.user;
  if (!user?.hasShop) {
    res.status(400);
    throw new Error("Buka toko terlebih dahulu sebelum mengajukan Toko Mall.");
  }
  let shop = ecosystemState.shops.find(
    (s) => s.ownerId === user._id || (user.shopId && s._id === user.shopId) || s.name === user.shopName
  );
  if (!shop) {
    const resolvedType = normalizeShopType(user.shopType) || inferShopType(user.shopName || "");
    const mappedCat = shopTypeToCategory(resolvedType);
    shop = {
      _id: user.shopId || `shop-u-${String(user._id).slice(-4)}`,
      ownerId: user._id,
      name: user.shopName || `Toko ${user.name}`,
      description: user.shopDescription || "Toko terdaftar Pasar Arjawinangun",
      city: user.shopCity || "Arjawinangun, Kab. Cirebon",
      blockLocation: "Blok Mitra Online",
      tier: "Reguler",
      shopType: resolvedType,
      categorySlug: mappedCat.slug,
      categoryName: mappedCat.name,
      isOpen: true,
      isVerified: false,
      mallRequested: true,
      rating: 5.0,
      totalSold: 0,
      chatResponseRate: 98,
    };
    ecosystemState.shops.unshift(shop);
  }
  if (shop.isVerified && shop.tier === "Mall") {
    res.json({ message: "Toko Anda sudah terverifikasi sebagai Toko Mall.", shop });
    return;
  }
  shop.mallRequested = true;
  persistEcosystemToDisk();
  res.json({
    message: "Pengajuan verifikasi Toko Mall terkirim ke Admin Pasar Arjawinangun.",
    shop,
  });
};

export const getAdminOverview = (_req: Request, res: Response) => {
  res.json({
    stats: {
      users: mockUsers.length,
      shops: ecosystemState.shops.length,
      mallShops: ecosystemState.shops.filter((s) => s.isVerified && s.tier === "Mall").length,
      products: mockProducts.length,
      orders: mockOrders.length,
      disputesOpen: ecosystemState.disputes.filter((d) => d.status !== "selesai").length,
      bookings: ecosystemState.serviceBookings.length,
      jastip: ecosystemState.jastipRequests.length,
      feedbackNew: ecosystemState.feedbacks.filter((f) => f.status === "baru").length,
    },
    shops: ecosystemState.shops,
    disputes: ecosystemState.disputes,
    vouchers: ecosystemState.vouchers,
    feedItems: ecosystemState.feedItems,
    jastipRequests: ecosystemState.jastipRequests,
    feedbacks: ecosystemState.feedbacks.slice(0, 100),
    auditLogs: ecosystemState.auditLogs.slice(0, 50),
  });
};

export const adminVerifyShop = (req: Request, res: Response) => {
  const adminUser = req.body?.user;
  const shop = ecosystemState.shops.find((s) => s._id === req.params.id);
  if (!shop) {
    res.status(404);
    throw new Error("Toko tidak ditemukan.");
  }
  const verified = Boolean(req.body?.isVerified);
  shop.isVerified = verified;
  shop.tier = verified ? "Mall" : "Reguler";
  shop.mallRequested = false;
  if (req.body?.isOpen !== undefined) {
    shop.isOpen = Boolean(req.body.isOpen);
  }

  // Sync owner user & their products so Toko Mall badge matches Admin verification everywhere
  const owner = mockUsers.find(
    (u) => u._id === shop.ownerId || (u.shopId && u.shopId === shop._id)
  );
  if (owner) {
    owner.shopTier = shop.tier;
  }
  for (const prod of mockProducts) {
    if (prod.shopId === shop._id || prod.shopName === shop.name) {
      prod.shopTier = shop.tier;
    }
  }
  persistStoreToDisk();

  addAuditLog(
    adminUser._id,
    adminUser.name,
    verified ? "VERIFY_MALL_SHOP" : "REVOKE_MALL_SHOP",
    shop.name
  );
  persistEcosystemToDisk();
  res.json(shop);
};

export const adminUpdateDispute = (req: Request, res: Response) => {
  const adminUser = req.body?.user;
  const dsp = ecosystemState.disputes.find((d) => d._id === req.params.id);
  if (!dsp) {
    res.status(404);
    throw new Error("Sengketa tidak ditemukan.");
  }
  const status = String(req.body?.status || "");
  if (!["terbuka", "ditinjau", "selesai"].includes(status)) {
    res.status(400);
    throw new Error("Status sengketa tidak valid.");
  }
  dsp.status = status as any;
  if (req.body?.resolution) {
    dsp.resolution = String(req.body.resolution).trim().slice(0, 300);
  }
  addAuditLog(adminUser._id, adminUser.name, "UPDATE_DISPUTE", `${dsp._id} -> ${status}`);
  persistEcosystemToDisk();
  res.json(dsp);
};

export const adminCreateVoucher = (req: Request, res: Response) => {
  const adminUser = req.body?.user;
  const code = String(req.body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const title = String(req.body?.title || "").trim().slice(0, 100);
  const discountType = ["percent", "fixed", "free_shipping"].includes(req.body?.discountType)
    ? req.body.discountType
    : "fixed";
  const discountValue = Number(req.body?.discountValue || 0);
  const minSpend = Math.max(0, Number(req.body?.minSpend || 0));
  const maxDiscount = Math.max(discountValue, Number(req.body?.maxDiscount || discountValue));
  const quota = Math.max(1, Math.floor(Number(req.body?.quota || 100)));

  if (code.length < 3 || !title || discountValue <= 0) {
    res.status(400);
    throw new Error("Kode, judul, dan nilai diskon voucher wajib valid.");
  }
  if (ecosystemState.vouchers.some((v) => v.code === code)) {
    res.status(400);
    throw new Error("Kode voucher sudah ada.");
  }
  const v = {
    _id: `vch-${Date.now()}`,
    code,
    title,
    discountType,
    discountValue,
    minSpend,
    maxDiscount,
    quota,
    usedCount: 0,
    isActive: true,
  };
  ecosystemState.vouchers.unshift(v);
  addAuditLog(adminUser._id, adminUser.name, "CREATE_VOUCHER", v.code);
  persistEcosystemToDisk();
  res.status(201).json(v);
};

export const adminModerateFeed = (req: Request, res: Response) => {
  const adminUser = req.body?.user;
  const item = ecosystemState.feedItems.find((f) => f._id === req.params.id);
  if (!item) {
    res.status(404);
    throw new Error("Konten tidak ditemukan.");
  }
  item.isApproved = Boolean(req.body?.isApproved);
  addAuditLog(
    adminUser._id,
    adminUser.name,
    item.isApproved ? "APPROVE_FEED" : "HIDE_FEED",
    item.title
  );
  persistEcosystemToDisk();
  res.json(item);
};

export const getFeedbackMeta = (_req: Request, res: Response) => {
  res.json({
    categories: FEEDBACK_CATEGORIES,
    totalCount: ecosystemState.feedbacks.length,
  });
};

export const getFeedbacks = (_req: Request, res: Response) => {
  res.json({
    categories: FEEDBACK_CATEGORIES,
    feedbacks: ecosystemState.feedbacks.slice(0, 100),
  });
};

export const createFeedback = (req: Request, res: Response) => {
  const senderName =
    String(req.body?.senderName || "").trim().slice(0, 60) || "Warga Arjawinangun";
  const senderContact = String(req.body?.senderContact || "").trim().slice(0, 80);
  const categoryRaw = String(req.body?.category || "").trim();
  const matchedCategory = FEEDBACK_CATEGORIES.find((c) => c === categoryRaw);
  const msgText = String(req.body?.message || "").trim().slice(0, 800);
  const ratingNum = Number(req.body?.rating);
  const rating =
    Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5
      ? Math.round(ratingNum)
      : undefined;

  if (!matchedCategory) {
    res.status(400);
    throw new Error("Kategori saran atau laporan tidak valid.");
  }
  if (msgText.length < 6) {
    res.status(400);
    throw new Error("Isi saran/masukan minimal 6 karakter.");
  }

  const record = {
    _id: `fb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    senderName,
    ...(senderContact ? { senderContact } : {}),
    category: matchedCategory,
    message: msgText,
    ...(rating ? { rating } : {}),
    status: "baru" as const,
    createdAt: new Date().toISOString(),
  };

  ecosystemState.feedbacks.unshift(record);
  if (ecosystemState.feedbacks.length > 300) {
    ecosystemState.feedbacks.length = 300;
  }
  persistEcosystemToDisk();

  res.status(201).json({
    message: "Terima kasih! Saran & masukan Anda telah masuk ke Kotak Saran pengelola Pasar Arjawinangun.",
    feedback: record,
  });
};

export const adminUpdateFeedback = (req: Request, res: Response) => {
  const adminUser = req.body?.user;
  const item = ecosystemState.feedbacks.find((f) => f._id === req.params.id);
  if (!item) {
    res.status(404);
    throw new Error("Saran tidak ditemukan.");
  }
  const status = String(req.body?.status || "");
  if (!["baru", "ditinjau", "selesai"].includes(status)) {
    res.status(400);
    throw new Error("Status saran tidak valid.");
  }
  item.status = status as any;
  if (req.body?.adminNote !== undefined) {
    item.adminNote = String(req.body.adminNote).trim().slice(0, 300);
  }
  addAuditLog(adminUser._id, adminUser.name, "UPDATE_FEEDBACK", `${item._id} -> ${status}`);
  persistEcosystemToDisk();
  res.json(item);
};
