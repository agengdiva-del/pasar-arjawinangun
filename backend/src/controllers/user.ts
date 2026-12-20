import crypto from "crypto";
import { Request, Response } from "express";
import { generateToken } from "../utils/generateToken";
import {
  fetchSupabaseProducts,
  generateObjectLikeId,
  getSupabaseClient,
  getSupabasePublicClient,
  hasSupabaseServiceAccess,
  isSupabaseTableMissingError,
  mapSupabaseUser,
} from "../config/supabase";
import {
  mockProducts,
  mockUsers,
  matchMockPassword,
  hashMockPassword,
  nextId,
  persistStoreToDisk,
} from "../config/mockStore";
import { rankProducts } from "../services/searchRanking";
import { ecosystemState, persistEcosystemToDisk } from "../config/ecosystemStore";
import {
  normalizeShopType,
  SHOP_TYPES,
  shopTypeToCategory,
} from "../data/ecosystem";

interface OtpEntry {
  hash: string;
  channel: "email" | "sms";
  expiresAt: number;
  attempts: number;
  sentAt: number;
}

const otpStore = new Map<string, OtpEntry>();

function normalizePhone(raw: unknown): string {
  let digits = String(raw || "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+62")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("62")) digits = "0" + digits.slice(2);
  return digits.replace(/\D/g, "");
}

function isValidPhone(phone: string): boolean {
  return /^08\d{8,12}$/.test(phone);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hashOtp(contact: string, code: string): string {
  return crypto
    .createHash("sha256")
    .update(`${contact}::${code}`)
    .digest("hex");
}

function maskContact(contact: string, channel: "email" | "sms"): string {
  if (channel === "sms") {
    return contact.length > 6
      ? `${contact.slice(0, 4)}****${contact.slice(-3)}`
      : contact;
  }
  const [name, domain] = contact.split("@");
  if (!domain) return contact;
  const shown = name.slice(0, Math.min(2, name.length));
  return `${shown}***@${domain}`;
}

function formatSafeUser(u: any, withToken = false) {
  const id = u._id || u.id;
  const isAdmin = Boolean(u.isAdmin ?? u.is_admin);
  const hasShop = Boolean(u.hasShop ?? u.has_shop);
  const roleSet = new Set<string>(["buyer"]);
  if (u.role) roleSet.add(u.role);
  if (Array.isArray(u.roles)) u.roles.forEach((r: string) => roleSet.add(r));
  if (hasShop) roleSet.add("seller");
  if (isAdmin) roleSet.add("admin");
  const roles = Array.from(roleSet);
  const primaryRole = u.role || (isAdmin ? "admin" : hasShop ? "seller" : "buyer");

  return {
    _id: id,
    name: u.name,
    email: u.email,
    phone: u.phone || "",
    isVerified: Boolean(u.isVerified ?? true),
    verificationMethod: u.verificationMethod || "email",
    isAdmin,
    role: primaryRole,
    roles,
    hasShop,
    shopId: u.shopId ?? u.shop_id ?? (hasShop ? "shop-01" : undefined),
    shopName: u.shopName ?? u.shop_name ?? "",
    shopType: u.shopType ?? u.shop_type ?? (hasShop ? "UMKM Lokal" : undefined),
    shopDescription: u.shopDescription ?? u.shop_description ?? "",
    shopCity: u.shopCity ?? u.shop_city ?? "Arjawinangun, Kab. Cirebon",
    shopTier: u.shopTier ?? u.shop_tier ?? "Star",
    shopCreatedAt: u.shopCreatedAt ?? u.shop_created_at ?? undefined,
    ...(withToken ? { token: generateToken(id) } : {}),
  };
}

export const postAuthUser = async (req: Request, res: Response) => {
  const rawIdentifier = String(req.body?.email || req.body?.identifier || "").trim();
  const email = rawIdentifier.toLowerCase();
  const phoneLookup = normalizePhone(rawIdentifier);
  const isPhoneLogin = isValidPhone(phoneLookup);
  const password = String(req.body?.password || "");

  if (!rawIdentifier || !password) {
    res.status(400);
    throw new Error("Email / Nomor HP dan kata sandi wajib diisi.");
  }

  // 1. Supabase public.users table when service role is configured
  if (hasSupabaseServiceAccess() && !isPhoneLogin) {
    const client = getSupabaseClient();
    if (client) {
      const { data: userRow, error } = await client
        .from("users")
        .select("*")
        .ilike("email", email)
        .maybeSingle();
      if (!error) {
        if (userRow && (await matchMockPassword(password, userRow.password))) {
          res.json(formatSafeUser(userRow, true));
          return;
        }
        res.status(401);
        throw new Error("Email atau kata sandi salah!");
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  // 2. Local persisted backend store (supports email OR phone)
  const localUser = mockUsers.find((u) => {
    if (isPhoneLogin && u.phone && normalizePhone(u.phone) === phoneLookup) {
      return true;
    }
    return u.email.toLowerCase() === email;
  });
  if (localUser && (await matchMockPassword(password, localUser.password))) {
    res.json(formatSafeUser(localUser, true));
    return;
  }

  // 3. Supabase Auth (GoTrue) signInWithPassword
  const publicClient = getSupabasePublicClient();
  if (publicClient) {
    try {
      const { data: authData, error: authErr } =
        await publicClient.auth.signInWithPassword({ email, password });
      if (!authErr && authData?.user) {
        const sbUser = authData.user;
        const displayName =
          String(sbUser.user_metadata?.name || "").trim() ||
          email.split("@")[0];
        let existing = mockUsers.find(
          (u) => u._id === sbUser.id || u.email.toLowerCase() === email
        );
        if (!existing) {
          existing = {
            _id: sbUser.id,
            name: displayName,
            email,
            password: hashMockPassword(password),
            isAdmin: false,
            hasShop: false,
            shopName: "",
            shopDescription: "",
            shopCity: "Arjawinangun, Kab. Cirebon",
            shopTier: "Star",
            createdAt: new Date().toISOString(),
          };
          mockUsers.push(existing);
          persistStoreToDisk();
        }
        res.json(formatSafeUser(existing, true));
        return;
      }
    } catch {
      // Fall through to 401
    }
  }

  res.status(401);
  throw new Error("Email atau kata sandi salah!");
};

export const getUserProfile = async (req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: userRow, error } = await client
        .from("users")
        .select(
          "id, name, email, is_admin, has_shop, shop_name, shop_description, shop_city, shop_tier, shop_created_at"
        )
        .eq("id", req.body.user._id)
        .maybeSingle();
      if (!error) {
        if (userRow) {
          res.json(formatSafeUser(userRow, false));
          return;
        }
        res.status(404);
        throw new Error("❌ User Not Found!");
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const user = mockUsers.find((u) => u._id === req.body.user._id);
  if (user) {
    res.json(formatSafeUser(user, false));
    return;
  }
  res.status(404);
  throw new Error("❌ User Not Found!");
};

export const putUpdateUser = async (req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: existing, error: findErr } = await client
        .from("users")
        .select("*")
        .eq("id", req.body.user._id)
        .maybeSingle();
      if (!findErr) {
        if (!existing) {
          res.status(404);
          throw new Error("❌ User Not Found!");
        }
        const updates: Record<string, any> = {
          name: req.body.name ? String(req.body.name).trim() : existing.name,
          email: req.body.email
            ? String(req.body.email).trim().toLowerCase()
            : existing.email,
        };
        if (req.body.password) {
          updates.password = hashMockPassword(String(req.body.password));
        }
        const { data: updated, error: updErr } = await client
          .from("users")
          .update(updates)
          .eq("id", existing.id)
          .select(
            "id, name, email, is_admin, has_shop, shop_name, shop_description, shop_city, shop_tier, shop_created_at"
          )
          .single();
        if (updErr) throw new Error(updErr.message);

        res.json(formatSafeUser(updated, true));
        return;
      }
      if (!isSupabaseTableMissingError(findErr)) {
        throw new Error(findErr.message);
      }
    }
  }

  const user = mockUsers.find((u) => u._id === req.body.user._id);
  if (user) {
    user.name = req.body.name ? String(req.body.name).trim() : user.name;
    user.email = req.body.email
      ? String(req.body.email).trim().toLowerCase()
      : user.email;
    if (req.body.password) {
      user.password = hashMockPassword(String(req.body.password));
    }
    persistStoreToDisk();
    res.json(formatSafeUser(user, true));
    return;
  }
  res.status(404);
  throw new Error("❌ User Not Found!");
};

export const postSendRegistrationOtp = async (req: Request, res: Response) => {
  const channel: "email" | "sms" =
    String(req.body?.channel || "email").toLowerCase() === "sms" ? "sms" : "email";
  const rawContact = String(req.body?.contact || "").trim();

  let contact = "";
  if (channel === "email") {
    contact = rawContact.toLowerCase();
    if (!isValidEmail(contact)) {
      res.status(400);
      throw new Error("Format alamat email tidak valid.");
    }
    const exists = mockUsers.find((u) => u.email.toLowerCase() === contact);
    if (exists) {
      res.status(400);
      throw new Error("Email sudah terdaftar! Silakan masuk.");
    }
  } else {
    contact = normalizePhone(rawContact);
    if (!isValidPhone(contact)) {
      res.status(400);
      throw new Error("Nomor HP tidak valid (contoh: 081234567890).");
    }
    const exists = mockUsers.find(
      (u) => u.phone && normalizePhone(u.phone) === contact
    );
    if (exists) {
      res.status(400);
      throw new Error("Nomor HP sudah terdaftar! Silakan masuk.");
    }
  }

  const now = Date.now();
  const prev = otpStore.get(contact);
  if (prev && now - prev.sentAt < 30000) {
    const waitSec = Math.ceil((30000 - (now - prev.sentAt)) / 1000);
    res.status(429);
    throw new Error(`Tunggu ${waitSec} detik sebelum mengirim ulang kode OTP.`);
  }

  const code = String(crypto.randomInt(100000, 999999));
  otpStore.set(contact, {
    hash: hashOtp(contact, code),
    channel,
    expiresAt: now + 10 * 60 * 1000,
    attempts: 0,
    sentAt: now,
  });

  // In demo/local mode (when SMTP/SMS gateway is not configured), return demoOtp
  // so users can verify the complete registration flow immediately.
  const hasExternalGateway = Boolean(
    (channel === "email" && process.env.SMTP_HOST) ||
      (channel === "sms" && process.env.SMS_WEBHOOK_URL)
  );

  res.json({
    sent: true,
    channel,
    contactMasked: maskContact(contact, channel),
    expiresInSeconds: 600,
    demoMode: !hasExternalGateway,
    ...(!hasExternalGateway ? { demoOtp: code } : {}),
    message:
      channel === "sms"
        ? `Kode verifikasi SMS dikirim ke ${maskContact(contact, "sms")}.`
        : `Kode verifikasi Email dikirim ke ${maskContact(contact, "email")}.`,
  });
};

export const postRegisterUser = async (req: Request, res: Response) => {
  const name = String(req.body?.name || "").trim();
  const verificationMethod: "email" | "sms" =
    String(req.body?.verificationMethod || "email").toLowerCase() === "sms"
      ? "sms"
      : "email";
  const rawEmail = String(req.body?.email || "").trim().toLowerCase();
  const phone = normalizePhone(req.body?.phone || "");
  const password = String(req.body?.password || "");
  const otpCode = String(req.body?.otpCode || "").trim();

  if (!name || !password) {
    res.status(400);
    throw new Error("Nama lengkap dan kata sandi wajib diisi.");
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error("Kata sandi minimal harus 6 karakter.");
  }

  if (verificationMethod === "email") {
    if (!isValidEmail(rawEmail)) {
      res.status(400);
      throw new Error("Format alamat email tidak valid.");
    }
  } else {
    if (!isValidPhone(phone)) {
      res.status(400);
      throw new Error("Nomor HP tidak valid (contoh: 081234567890).");
    }
  }

  // Server-side OTP verification
  const otpKey = verificationMethod === "sms" ? phone : rawEmail;
  if (!otpCode || !/^\d{6}$/.test(otpCode)) {
    res.status(400);
    throw new Error(
      `Masukkan 6 digit kode OTP yang dikirim ke ${
        verificationMethod === "sms" ? "SMS" : "Email"
      } Anda.`
    );
  }
  const entry = otpStore.get(otpKey);
  if (!entry || entry.channel !== verificationMethod) {
    res.status(400);
    throw new Error("Kode OTP belum dikirim atau sudah kedaluwarsa. Klik Kirim Kode.");
  }
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(otpKey);
    res.status(400);
    throw new Error("Kode OTP sudah kedaluwarsa. Silakan kirim ulang.");
  }
  if (entry.attempts >= 5) {
    otpStore.delete(otpKey);
    res.status(429);
    throw new Error("Terlalu banyak percobaan OTP salah. Silakan kirim ulang.");
  }
  const expected = Buffer.from(entry.hash, "hex");
  const actual = Buffer.from(hashOtp(otpKey, otpCode), "hex");
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    entry.attempts += 1;
    res.status(400);
    throw new Error("Kode OTP tidak sesuai. Periksa kembali kode Anda.");
  }
  // Single-use OTP: invalidate immediately
  otpStore.delete(otpKey);

  const email =
    rawEmail && isValidEmail(rawEmail)
      ? rawEmail
      : `${phone}@sms.pasar.id`;

  // 1. Supabase public.users if service key + table are active
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: existing, error: checkErr } = await client
        .from("users")
        .select("id")
        .ilike("email", email)
        .maybeSingle();
      if (!checkErr) {
        if (existing) {
          res.status(400);
          throw new Error("Email sudah terdaftar! Silakan masuk.");
        }
        const newId = generateObjectLikeId();
        const { error: insertErr } = await client.from("users").insert({
          id: newId,
          name,
          email,
          password: hashMockPassword(password),
          is_admin: false,
        });
        if (insertErr) {
          res.status(400);
          throw new Error("Data pendaftaran tidak valid.");
        }
        res.status(201).json({
          _id: newId,
          name,
          email,
          phone,
          isVerified: true,
          verificationMethod,
          isAdmin: false,
          role: "buyer",
          roles: ["buyer"],
          hasShop: false,
          token: generateToken(newId),
        });
        return;
      }
      if (!isSupabaseTableMissingError(checkErr)) {
        throw new Error(checkErr.message);
      }
    }
  }

  // 2. Check local persisted backend store
  const emailExists = mockUsers.find((u) => u.email.toLowerCase() === email);
  if (emailExists) {
    res.status(400);
    throw new Error("Email sudah terdaftar! Silakan masuk.");
  }
  if (phone) {
    const phoneExists = mockUsers.find(
      (u) => u.phone && normalizePhone(u.phone) === phone
    );
    if (phoneExists) {
      res.status(400);
      throw new Error("Nomor HP sudah terdaftar! Silakan masuk.");
    }
  }

  // 3. Register in Supabase Auth (GoTrue) when publishable key is configured & email is real
  let userId = nextId();
  const publicClient = getSupabasePublicClient();
  if (publicClient && !email.endsWith("@sms.pasar.id")) {
    try {
      const { data: signUpData, error: signUpErr } =
        await publicClient.auth.signUp({
          email,
          password,
          options: { data: { name, phone } },
        });
      if (signUpErr) {
        const msg = String(signUpErr.message || "").toLowerCase();
        if (msg.includes("already registered") || msg.includes("already exists")) {
          res.status(400);
          throw new Error("Email sudah terdaftar! Silakan masuk.");
        }
      } else if (signUpData?.user?.id) {
        userId = signUpData.user.id;
      }
    } catch (err: any) {
      if (res.statusCode === 400) {
        throw err;
      }
    }
  }

  const newUser = {
    _id: userId,
    name,
    email,
    phone,
    verificationMethod,
    isVerified: true,
    password: hashMockPassword(password),
    isAdmin: false,
    role: "buyer" as const,
    roles: ["buyer"] as Array<"buyer" | "seller" | "courier" | "provider" | "admin">,
    hasShop: false,
    shopName: "",
    shopDescription: "",
    shopCity: "Arjawinangun, Kab. Cirebon",
    shopTier: "Reguler" as const,
    createdAt: new Date().toISOString(),
  };
  mockUsers.push(newUser);
  persistStoreToDisk();

  res.status(201).json(formatSafeUser(newUser, true));
};

export const getUsers = async (_req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: rows, error } = await client
        .from("users")
        .select(
          "id, name, email, is_admin, has_shop, shop_name, shop_description, shop_city, shop_tier, shop_created_at, created_at"
        )
        .order("created_at", { ascending: true });
      if (!error && Array.isArray(rows)) {
        res.json(rows.map((r) => mapSupabaseUser({ ...r, password: "" })));
        return;
      }
      if (error && !isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  res.json(mockUsers.map(({ password: _pw, ...safe }) => safe));
};

export const putUpdateUserById = async (req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: updated, error } = await client
        .from("users")
        .update({ is_admin: Boolean(req.body.isAdmin) })
        .eq("id", req.params.id)
        .select("id");
      if (!error) {
        if (!updated || updated.length === 0) {
          res.status(404);
          throw new Error("❌ User Not Found!");
        }
        res.json({ message: "✅ User Privileges updated" });
        return;
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const user = mockUsers.find((u) => u._id === req.params.id);
  if (user) {
    user.isAdmin = req.body.isAdmin;
    persistStoreToDisk();
    res.json({ message: "✅ User Privileges updated" });
    return;
  }
  res.status(404);
  throw new Error("❌ User Not Found!");
};

export const deleteUser = async (req: Request, res: Response) => {
  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: deleted, error } = await client
        .from("users")
        .delete()
        .eq("id", req.params.id)
        .select("id");
      if (!error) {
        if (!deleted || deleted.length === 0) {
          res.status(404);
          throw new Error("❌ User Not found!");
        }
        res.json({ message: "🗑 User deleted!" });
        return;
      }
      if (!isSupabaseTableMissingError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const idx = mockUsers.findIndex((u) => u._id === req.params.id);
  if (idx !== -1) {
    mockUsers.splice(idx, 1);
    persistStoreToDisk();
    res.json({ message: "🗑 User deleted!" });
    return;
  }
  res.status(404);
  throw new Error("❌ User Not found!");
};

export const postOpenOrUpdateShop = async (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const shopName = String(req.body?.shopName || "").trim();
  const shopDescription = String(req.body?.shopDescription || "").trim();
  const shopCity =
    String(req.body?.shopCity || "").trim() || "Arjawinangun, Kab. Cirebon";
  const rawShopType = req.body?.shopType;
  if (rawShopType !== undefined && String(rawShopType).trim() !== "") {
    const matched = SHOP_TYPES.find(
      (t) => t.toLowerCase() === String(rawShopType).trim().toLowerCase()
    );
    if (!matched) {
      res.status(400);
      throw new Error(
        `Jenis toko tidak valid. Pilih: ${SHOP_TYPES.join(", ")}.`
      );
    }
  }
  const shopType = normalizeShopType(rawShopType);
  const mappedCat = shopTypeToCategory(shopType);

  if (!userId) {
    res.status(401);
    throw new Error("Silakan masuk terlebih dahulu untuk membuka toko.");
  }

  if (shopName.length < 3 || shopName.length > 60) {
    res.status(400);
    throw new Error("Nama toko harus terdiri dari 3 hingga 60 karakter.");
  }

  if (shopDescription.length > 500) {
    res.status(400);
    throw new Error("Deskripsi toko maksimal 500 karakter.");
  }

  if (shopCity.length > 80) {
    res.status(400);
    throw new Error("Kota/lokasi toko maksimal 80 karakter.");
  }

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: existing, error: findErr } = await client
        .from("users")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (!findErr) {
        if (!existing) {
          res.status(404);
          throw new Error("Pengguna tidak ditemukan.");
        }

        const { data: dupShop } = await client
          .from("users")
          .select("id")
          .ilike("shop_name", shopName)
          .neq("id", userId)
          .maybeSingle();

        if (dupShop) {
          res.status(400);
          throw new Error("Nama toko sudah digunakan. Silakan pilih nama lain.");
        }

        const nowIso = existing.shop_created_at || new Date().toISOString();
        const tier = existing.shop_tier || "Star";
        const { data: updated, error: updErr } = await client
          .from("users")
          .update({
            has_shop: true,
            shop_name: shopName,
            shop_description: shopDescription,
            shop_city: shopCity,
            shop_tier: tier,
            shop_created_at: nowIso,
          })
          .eq("id", userId)
          .select(
            "id, name, email, is_admin, has_shop, shop_name, shop_description, shop_city, shop_tier, shop_created_at"
          )
          .single();

        if (updErr) throw new Error(updErr.message);

        await client
          .from("products")
          .update({ shop_name: shopName })
          .eq("user_id", userId);

        res.json({
          message: existing.has_shop
            ? "Informasi toko berhasil diperbarui!"
            : "Selamat! Toko Anda berhasil dibuka.",
          user: formatSafeUser(updated, false),
        });
        return;
      }
      if (!isSupabaseTableMissingError(findErr)) {
        throw new Error(findErr.message);
      }
    }
  }

  const user = mockUsers.find((u) => u._id === userId);
  if (!user) {
    res.status(404);
    throw new Error("Pengguna tidak ditemukan.");
  }

  const duplicate = mockUsers.find(
    (u) =>
      u._id !== userId &&
      u.hasShop &&
      (u.shopName || "").trim().toLowerCase() === shopName.toLowerCase()
  );
  if (duplicate) {
    res.status(400);
    throw new Error("Nama toko sudah digunakan. Silakan pilih nama lain.");
  }

  const wasOpen = Boolean(user.hasShop);
  user.hasShop = true;
  user.shopName = shopName;
  user.shopType = shopType;
  user.shopDescription = shopDescription;
  user.shopCity = shopCity;
  user.shopTier = wasOpen ? user.shopTier || "Reguler" : "Reguler";
  if (!Array.isArray(user.roles)) {
    user.roles = ["buyer"];
  }
  if (!user.roles.includes("seller")) {
    user.roles.push("seller");
  }
  if (!user.shopId) {
    user.shopId = `shop-u-${String(userId).slice(-4)}`;
  }
  if (!user.shopCreatedAt) {
    user.shopCreatedAt = new Date().toISOString();
  }

  let ecoShop = ecosystemState.shops.find(
    (s) => s.ownerId === userId || s._id === user.shopId
  );
  if (!ecoShop) {
    ecoShop = {
      _id: user.shopId,
      ownerId: userId,
      name: shopName,
      description: shopDescription || "Toko baru di Pasar Arjawinangun",
      city: shopCity,
      blockLocation: "Blok Mitra Online",
      tier: "Reguler",
      shopType,
      categorySlug: mappedCat.slug,
      categoryName: mappedCat.name,
      isOpen: true,
      isVerified: false,
      mallRequested: false,
      rating: 5.0,
      totalSold: 0,
      chatResponseRate: 100,
    };
    ecosystemState.shops.unshift(ecoShop);
  } else {
    ecoShop.name = shopName;
    ecoShop.shopType = shopType;
    ecoShop.categorySlug = mappedCat.slug;
    ecoShop.categoryName = mappedCat.name;
    ecoShop.description = shopDescription || ecoShop.description;
    ecoShop.city = shopCity;
  }

  for (const prod of mockProducts) {
    if (String(prod.user) === userId) {
      prod.shopName = shopName;
      if (!wasOpen) prod.shopTier = "Reguler";
    }
  }
  persistStoreToDisk();
  persistEcosystemToDisk();

  res.json({
    message: wasOpen
      ? "Informasi toko berhasil diperbarui!"
      : "Toko berhasil didaftarkan! Ajukan verifikasi admin di Dashboard Penjual untuk mendapatkan status Toko Mall.",
    user: formatSafeUser(user, false),
  });
};

export const getPublicShopProfile = async (req: Request, res: Response) => {
  const sellerId = String(req.params.id || "").trim();
  if (!sellerId) {
    res.status(400);
    throw new Error("ID toko tidak valid.");
  }

  const sbProducts = await fetchSupabaseProducts();
  if (sbProducts && hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      const { data: sellerRow } = await client
        .from("users")
        .select(
          "id, name, has_shop, shop_name, shop_description, shop_city, shop_tier, shop_created_at"
        )
        .eq("id", sellerId)
        .maybeSingle();

      const sellerProducts = rankProducts(
        sbProducts.filter((p) => String(p.user) === sellerId),
        ""
      );

      if (sellerRow || sellerProducts.length > 0) {
        const totalSold = sellerProducts.reduce(
          (sum, p) => sum + Number(p.soldCount || 0),
          0
        );
        const rated = sellerProducts.filter((p) => Number(p.rating || 0) > 0);
        const avgRating =
          rated.length > 0
            ? Number(
                (
                  rated.reduce((sum, p) => sum + Number(p.rating || 0), 0) /
                  rated.length
                ).toFixed(1)
              )
            : 4.9;

        res.json({
          shop: {
            _id: sellerId,
            ownerName: sellerRow?.name || "Penjual Pasar Arjawinangun",
            shopName:
              sellerRow?.shop_name ||
              sellerProducts[0]?.shopName ||
              "Toko Pasar Arjawinangun",
            shopDescription:
              sellerRow?.shop_description ||
              "Menjual berbagai produk pilihan asli dari Pasar Arjawinangun.",
            shopCity: sellerRow?.shop_city || "Arjawinangun, Kab. Cirebon",
            shopTier:
              sellerRow?.shop_tier || sellerProducts[0]?.shopTier || "Star",
            shopCreatedAt: sellerRow?.shop_created_at || undefined,
            totalProducts: sellerProducts.length,
            totalSold,
            avgRating,
          },
          products: sellerProducts,
        });
        return;
      }
    }
  }

  const sellerUser = mockUsers.find((u) => u._id === sellerId);
  const sellerProducts = rankProducts(
    mockProducts.filter((p) => String(p.user) === sellerId),
    ""
  );

  if (!sellerUser && sellerProducts.length === 0) {
    res.status(404);
    throw new Error("Toko tidak ditemukan.");
  }

  const totalSold = sellerProducts.reduce(
    (sum, p) => sum + Number(p.soldCount || 0),
    0
  );
  const rated = sellerProducts.filter((p) => Number(p.rating || 0) > 0);
  const avgRating =
    rated.length > 0
      ? Number(
          (
            rated.reduce((sum, p) => sum + Number(p.rating || 0), 0) /
            rated.length
          ).toFixed(1)
        )
      : 4.9;

  res.json({
    shop: {
      _id: sellerId,
      ownerName: sellerUser?.name || "Penjual Pasar Arjawinangun",
      shopName:
        sellerUser?.shopName ||
        sellerProducts[0]?.shopName ||
        "Toko Pasar Arjawinangun",
      shopDescription:
        sellerUser?.shopDescription ||
        "Menjual berbagai produk pilihan asli dari Pasar Arjawinangun.",
      shopCity: sellerUser?.shopCity || "Arjawinangun, Kab. Cirebon",
      shopTier: sellerUser?.shopTier || sellerProducts[0]?.shopTier || "Star",
      shopCreatedAt: sellerUser?.shopCreatedAt,
      totalProducts: sellerProducts.length,
      totalSold,
      avgRating,
    },
    products: sellerProducts,
  });
};
