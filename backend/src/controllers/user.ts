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
    shopCreatedAt: u.shopCreatedAt ?? u.shop_created_at ?? undefined,
    ...(withToken ? { token: generateToken(id) } : {}),
  };
}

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

  // 2. Local persisted backend store
  const localUser = mockUsers.find((u) => u.email.toLowerCase() === email);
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
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Nama, email, dan kata sandi wajib diisi.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400);
    throw new Error("Format alamat email tidak valid.");
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error("Kata sandi minimal harus 6 karakter.");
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
        res.status(201).json({
          _id: newId,
          name,
          email,
          isAdmin: false,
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
  const userExists = mockUsers.find((u) => u.email.toLowerCase() === email);
  if (userExists) {
    res.status(400);
    throw new Error("Email sudah terdaftar! Silakan masuk.");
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
    password: hashMockPassword(password),
    isAdmin: false,
    hasShop: false,
    shopName: "",
    shopDescription: "",
    shopCity: "Arjawinangun, Kab. Cirebon",
    shopTier: "Star" as const,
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
  user.shopDescription = shopDescription;
  user.shopCity = shopCity;
  user.shopTier = wasOpen ? user.shopTier || "Reguler" : "Reguler";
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
      categorySlug: "jasa",
      categoryName: "Umum",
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
