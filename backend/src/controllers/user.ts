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
import {
  ecosystemState,
  ensureCourierProfile,
  persistEcosystemToDisk,
} from "../config/ecosystemStore";
import {
  inferShopType,
  normalizeShopType,
  shopTypeToCategory,
  UserRole,
} from "../data/ecosystem";
import {
  OtpChannel,
  OtpServiceError,
  SUPPORTED_OTP_CHANNELS,
  consumeVerifiedOtp,
  getOtpIdBrand,
  getOtpIdWebhookSecret,
  getOtpStatusViaOtpId,
  isOtpIdConfigured,
  isValidOtpChannel,
  mapOtpIdError,
  normalizePhoneE164Digits,
  processOtpIdWebhook,
  requestOtpViaOtpId,
  verifyOtpViaOtpId,
} from "../services/otpId";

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
    isAdmin,
    role: primaryRole,
    roles,
    hasShop,
    shopId: u.shopId ?? u.shop_id ?? (hasShop ? "shop-01" : undefined),
    shopName: u.shopName ?? u.shop_name ?? "",
    shopDescription: u.shopDescription ?? u.shop_description ?? "",
    shopCity: u.shopCity ?? u.shop_city ?? "Arjawinangun, Kab. Cirebon",
    shopTier: u.shopTier ?? u.shop_tier ?? "Star",
    shopType:
      normalizeShopType(u.shopType ?? u.shop_type) ||
      (hasShop ? inferShopType(u.shopName ?? u.shop_name ?? "") : undefined),
    shopCreatedAt: u.shopCreatedAt ?? u.shop_created_at ?? undefined,
    phone: u.phone ?? undefined,
    isVerified: Boolean(u.isVerified ?? u.is_verified ?? false),
    verificationMethod: u.verificationMethod ?? u.verification_method ?? undefined,
    ...(withToken ? { token: generateToken(id) } : {}),
  };
}

const ALLOWED_SELF_REGISTER_ROLES = new Set<UserRole>([
  "buyer",
  "seller",
  "courier",
  "provider",
]);

function resolveSelfRegisterRole(raw: unknown): UserRole {
  const val = String(raw || "buyer").trim().toLowerCase() as UserRole;
  return ALLOWED_SELF_REGISTER_ROLES.has(val) ? val : "buyer";
}

function sendOtpError(res: Response, err: unknown) {
  const mapped = mapOtpIdError(err);
  res.status(mapped.httpStatus).json({
    success: false,
    data: null,
    error: {
      code: mapped.code,
      message: mapped.message,
      ...(mapped.details ? { details: mapped.details } : {}),
    },
    message: mapped.message,
  });
}

export const getOtpConfig = async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      configured: isOtpIdConfigured(),
      hasWebhookSecret: getOtpIdWebhookSecret().length > 0,
      brand: getOtpIdBrand(),
      channels: SUPPORTED_OTP_CHANNELS,
    },
    error: null,
  });
};

export const postRequestOtp = async (req: Request, res: Response) => {
  try {
    const channelRaw = String(req.body?.channel || "whatsapp").trim().toLowerCase();
    if (!isValidOtpChannel(channelRaw)) {
      throw new OtpServiceError(
        400,
        "INVALID_CHANNEL",
        "Saluran OTP tidak didukung. Pilih whatsapp, sms, email, whatsapp_inbound, misscall, atau voice."
      );
    }
    const destination =
      req.body?.destination ?? req.body?.number ?? req.body?.email ?? "";
    const externalId = req.body?.external_id ?? req.body?.externalId ?? "";

    const data = await requestOtpViaOtpId({
      channel: channelRaw as OtpChannel,
      destination: String(destination || ""),
      externalId: externalId ? String(externalId) : undefined,
    });

    res.status(200).json({
      success: true,
      data,
      error: null,
    });
  } catch (err) {
    sendOtpError(res, err);
  }
};

export const getOtpStatus = async (req: Request, res: Response) => {
  try {
    const otpId = String(req.params?.otpId || "").trim();
    const data = await getOtpStatusViaOtpId(otpId);
    res.status(200).json({
      success: true,
      data,
      error: null,
    });
  } catch (err) {
    sendOtpError(res, err);
  }
};

export const postVerifyOtp = async (req: Request, res: Response) => {
  try {
    const otpId = String(req.body?.otp_id ?? req.body?.otpId ?? "").trim();
    const code = String(req.body?.otp ?? req.body?.code ?? "").trim();
    const channelRaw = String(req.body?.channel || "").trim().toLowerCase();
    const expectedChannel =
      channelRaw && isValidOtpChannel(channelRaw) ? channelRaw : undefined;
    const expectedDestination = String(
      req.body?.destination ?? req.body?.number ?? req.body?.email ?? ""
    ).trim();

    const result = await verifyOtpViaOtpId({
      otpId,
      code,
      expectedChannel,
      expectedDestination: expectedDestination || undefined,
    });

    // Always HTTP 200 on mismatch: client must branch strictly on data.verified
    res.status(200).json({
      success: true,
      data: {
        otp_id: result.otp_id,
        verified: result.verified,
        reason: result.reason,
        channel: result.channel,
      },
      error: null,
    });
  } catch (err) {
    sendOtpError(res, err);
  }
};

export const handleOtpIdWebhook = (req: Request, res: Response) => {
  try {
    const timestamp = String(req.headers["x-otpid-timestamp"] || "");
    const signature = String(req.headers["x-otpid-signature"] || "");
    const rawBody = req.body;

    if (!timestamp || !signature) {
      res.status(400).json({
        success: false,
        data: null,
        error: {
          code: "MISSING_HEADERS",
          message: "Header X-OTPID-Timestamp dan X-OTPID-Signature wajib ada.",
        },
      });
      return;
    }

    const result = processOtpIdWebhook({
      rawBody,
      timestamp,
      signature,
    });

    res.status(200).json({
      success: true,
      data: result,
      error: null,
    });
  } catch (err) {
    sendOtpError(res, err);
  }
};

export const postAuthUser = async (req: Request, res: Response) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!email || !password) {
    res.status(400);
    throw new Error("Email dan kata sandi wajib diisi.");
  }

  // 1. Supabase public.users table when service role is configured
  if (hasSupabaseServiceAccess()) {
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

  // 2. Local persisted backend store (supports email or phone login)
  const phoneDigits = normalizePhoneE164Digits(email);
  const localUser = mockUsers.find(
    (u) =>
      u.email.toLowerCase() === email ||
      (phoneDigits.length >= 9 &&
        u.phone &&
        normalizePhoneE164Digits(u.phone) === phoneDigits)
  );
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

export const postRegisterUser = async (req: Request, res: Response) => {
  const name = String(req.body?.name || "").trim();
  const rawEmail = String(req.body?.email || "").trim().toLowerCase();
  const rawPhone = String(req.body?.phone || "").trim();
  const normalizedPhone = normalizePhoneE164Digits(rawPhone);
  const password = String(req.body?.password || "");
  const channelRaw = String(req.body?.verificationMethod || req.body?.channel || "")
    .trim()
    .toLowerCase();
  const otpId = String(req.body?.otpId ?? req.body?.otp_id ?? "").trim();
  const otpCode = String(req.body?.otpCode ?? req.body?.otp ?? req.body?.code ?? "").trim();
  const requestedRole = resolveSelfRegisterRole(req.body?.role);
  const initialRoles: UserRole[] = Array.from(
    new Set<UserRole>(["buyer", requestedRole])
  );

  if (!name || !password) {
    res.status(400);
    throw new Error("Nama lengkap dan kata sandi wajib diisi.");
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error("Kata sandi minimal harus 6 karakter.");
  }

  const requiresOtp = isOtpIdConfigured() || Boolean(otpId);
  let verifiedMethod: string | undefined;
  let verifiedDestination = "";

  if (requiresOtp) {
    if (!otpId) {
      res.status(400);
      throw new Error("Verifikasi OTP wajib dilakukan sebelum mendaftar.");
    }
    const expectedChannel =
      channelRaw && isValidOtpChannel(channelRaw) ? channelRaw : undefined;
    const expectedDestination =
      expectedChannel === "email"
        ? rawEmail
        : expectedChannel === "whatsapp_inbound"
        ? normalizedPhone || ""
        : normalizedPhone || rawEmail;

    let otpResult;
    try {
      otpResult = await verifyOtpViaOtpId({
        otpId,
        code: otpCode,
        expectedChannel,
        expectedDestination: expectedDestination || undefined,
      });
    } catch (err) {
      sendOtpError(res, err);
      return;
    }

    if (!otpResult.verified) {
      res.status(400).json({
        success: false,
        data: {
          otp_id: otpResult.otp_id,
          verified: false,
          reason: otpResult.reason,
        },
        error: {
          code: otpResult.reason === "waiting" ? "OTP_WAITING" : "OTP_MISMATCH",
          message:
            otpResult.reason === "waiting"
              ? "Pesan verifikasi WhatsApp Inbound belum diterima. Kirim pesan terlebih dahulu lalu coba lagi."
              : "Kode OTP tidak cocok. Silakan periksa kembali kode yang Anda masukkan.",
        },
        message:
          otpResult.reason === "waiting"
            ? "Pesan verifikasi WhatsApp Inbound belum diterima. Kirim pesan terlebih dahulu lalu coba lagi."
            : "Kode OTP tidak cocok. Silakan periksa kembali kode yang Anda masukkan.",
      });
      return;
    }

    verifiedMethod = otpResult.channel;
    verifiedDestination = otpResult.destination;
  }

  const finalPhone =
    verifiedMethod && verifiedMethod !== "email" && verifiedDestination
      ? normalizePhoneE164Digits(verifiedDestination)
      : normalizedPhone || undefined;

  const email =
    rawEmail ||
    (finalPhone ? `${finalPhone}@otp.pasar.id` : "");

  if (!email) {
    res.status(400);
    throw new Error("Alamat email atau nomor HP wajib diisi.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400);
    throw new Error("Format alamat email tidak valid.");
  }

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
        if (otpId && verifiedMethod) {
          consumeVerifiedOtp(otpId);
        }
        if (requestedRole === "courier") {
          ensureCourierProfile({ _id: newId, name, phone: finalPhone });
          persistEcosystemToDisk();
        }
        res.status(201).json({
          _id: newId,
          name,
          email,
          phone: finalPhone,
          isVerified: Boolean(verifiedMethod),
          verificationMethod: verifiedMethod,
          isAdmin: false,
          role: requestedRole,
          roles: initialRoles,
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
  const userExists = mockUsers.find(
    (u) =>
      u.email.toLowerCase() === email ||
      (finalPhone && u.phone && normalizePhoneE164Digits(u.phone) === finalPhone)
  );
  if (userExists) {
    res.status(400);
    throw new Error("Email atau nomor HP sudah terdaftar! Silakan masuk.");
  }

  // 3. Register in Supabase Auth (GoTrue) when publishable key is configured
  let userId = nextId();
  const publicClient = getSupabasePublicClient();
  if (publicClient) {
    try {
      const { data: signUpData, error: signUpErr } =
        await publicClient.auth.signUp({
          email,
          password,
          options: { data: { name } },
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
    phone: finalPhone,
    isVerified: Boolean(verifiedMethod),
    verificationMethod: verifiedMethod,
    password: hashMockPassword(password),
    isAdmin: false,
    role: requestedRole,
    roles: initialRoles,
    hasShop: false,
    shopName: "",
    shopDescription: "",
    shopCity: "Arjawinangun, Kab. Cirebon",
    shopTier: "Star" as const,
    createdAt: new Date().toISOString(),
  };
  mockUsers.push(newUser);
  persistStoreToDisk();

  if (requestedRole === "courier") {
    ensureCourierProfile({ _id: userId, name, phone: finalPhone });
    persistEcosystemToDisk();
  }

  if (otpId && verifiedMethod) {
    consumeVerifiedOtp(otpId);
  }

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

export const deleteMyAccount = async (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  if (!userId) {
    res.status(401);
    throw new Error("Silakan masuk terlebih dahulu untuk menghapus akun.");
  }

  if (hasSupabaseServiceAccess()) {
    const client = getSupabaseClient();
    if (client) {
      await client.from("users").delete().eq("id", userId);
    }
  }

  const idx = mockUsers.findIndex((u) => u._id === userId);
  if (idx !== -1) {
    mockUsers.splice(idx, 1);
    persistStoreToDisk();
  }

  delete ecosystemState.favorites[userId];
  delete ecosystemState.loyaltyAccounts[userId];
  ecosystemState.notifications = ecosystemState.notifications.filter(
    (n) => n.userId !== userId
  );
  persistEcosystemToDisk();

  res.json({
    deleted: true,
    message: "Akun dan data pribadi Anda telah dihapus dari Pasar Arjawinangun.",
  });
};

export const postOpenOrUpdateShop = async (req: Request, res: Response) => {
  const userId = String(req.body?.user?._id || "");
  const shopName = String(req.body?.shopName || "").trim();
  const shopDescription = String(req.body?.shopDescription || "").trim();
  const shopCity =
    String(req.body?.shopCity || "").trim() || "Arjawinangun, Kab. Cirebon";
  const parsedShopType = normalizeShopType(req.body?.shopType);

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

  if (req.body?.shopType !== undefined && !parsedShopType) {
    res.status(400);
    throw new Error(
      "Jenis toko tidak valid. Pilih: UMKM Lokal, Elektronik, Kuliner, Fashion, atau Jastip."
    );
  }
  const resolvedShopType = parsedShopType || "UMKM Lokal";
  const mappedCategory = shopTypeToCategory(resolvedShopType);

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
  user.shopDescription = shopDescription;
  user.shopCity = shopCity;
  user.shopType = resolvedShopType;
  user.shopTier = wasOpen ? user.shopTier || "Reguler" : "Reguler";
  const roleSet = new Set<UserRole>(Array.isArray(user.roles) ? user.roles : ["buyer"]);
  roleSet.add("buyer");
  roleSet.add("seller");
  user.roles = Array.from(roleSet);
  if (!user.role || user.role === "buyer") {
    user.role = "seller";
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
      description: shopDescription || `Mitra ${resolvedShopType} di Pasar Arjawinangun`,
      city: shopCity,
      blockLocation: "Blok Mitra Online",
      tier: "Reguler",
      shopType: resolvedShopType,
      categorySlug: mappedCategory.slug,
      categoryName: mappedCategory.name,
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
    ecoShop.description = shopDescription || ecoShop.description;
    ecoShop.city = shopCity;
    ecoShop.shopType = resolvedShopType;
    ecoShop.categorySlug = mappedCategory.slug;
    ecoShop.categoryName = mappedCategory.name;
  }

  for (const prod of mockProducts) {
    if (String(prod.user) === userId) {
      prod.shopName = shopName;
      prod.shopType = resolvedShopType;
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
      shopType:
        normalizeShopType(sellerUser?.shopType) ||
        sellerProducts[0]?.shopType ||
        inferShopType(sellerUser?.shopName || ""),
      shopCreatedAt: sellerUser?.shopCreatedAt,
      totalProducts: sellerProducts.length,
      totalSold,
      avgRating,
    },
    products: sellerProducts,
  });
};
