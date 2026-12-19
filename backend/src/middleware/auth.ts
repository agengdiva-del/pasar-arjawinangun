import { Request, Response, NextFunction } from "express";
import { verify } from "jsonwebtoken";
import {
  getSupabaseClient,
  hasSupabaseServiceAccess,
  isSupabaseTableMissingError,
} from "../config/supabase";
import { mockUsers } from "../config/mockStore";
import { getJwtSecret } from "../utils/generateToken";
import { UserRole } from "../data/ecosystem";

type DecodedToken = {
  id: string;
};

function resolveRoles(user: {
  isAdmin?: boolean;
  hasShop?: boolean;
  role?: string;
  roles?: string[];
}): UserRole[] {
  const set = new Set<UserRole>();
  set.add("buyer");
  if (user.role && ["buyer", "seller", "courier", "provider", "admin"].includes(user.role)) {
    set.add(user.role as UserRole);
  }
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (["buyer", "seller", "courier", "provider", "admin"].includes(r)) {
        set.add(r as UserRole);
      }
    }
  }
  if (user.hasShop) set.add("seller");
  if (user.isAdmin) set.add("admin");
  return Array.from(set);
}

export const protect = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      const decoded = verify(token, getJwtSecret()) as DecodedToken;

      if (!req.body) {
        req.body = {};
      }

      let resolvedFromSupabase = false;
      if (hasSupabaseServiceAccess()) {
        const client = getSupabaseClient();
        if (client) {
          const { data: userRow, error } = await client
            .from("users")
            .select(
              "id, name, email, is_admin, has_shop, shop_name, shop_description, shop_city, shop_tier, shop_created_at, created_at"
            )
            .eq("id", decoded.id)
            .maybeSingle();
          if (!error) {
            resolvedFromSupabase = true;
            if (userRow) {
              const roles = resolveRoles({
                isAdmin: Boolean(userRow.is_admin),
                hasShop: Boolean(userRow.has_shop),
              });
              req.body.user = {
                _id: userRow.id,
                name: userRow.name,
                email: userRow.email,
                isAdmin: Boolean(userRow.is_admin),
                hasShop: Boolean(userRow.has_shop),
                role: roles.includes("admin")
                  ? "admin"
                  : roles.includes("seller")
                  ? "seller"
                  : "buyer",
                roles,
                shopName: userRow.shop_name || "",
                shopDescription: userRow.shop_description || "",
                shopCity: userRow.shop_city || "Arjawinangun, Kab. Cirebon",
                shopTier: userRow.shop_tier || "Star",
                shopCreatedAt: userRow.shop_created_at || undefined,
                createdAt: userRow.created_at,
              };
            }
          } else if (!isSupabaseTableMissingError(error)) {
            throw error;
          }
        }
      }

      if (!resolvedFromSupabase) {
        const found = mockUsers.find((u) => u._id === decoded.id);
        if (found) {
          const { password: _pw, ...safeUser } = found;
          const roles = resolveRoles(safeUser);
          req.body.user = {
            ...safeUser,
            role: safeUser.role || (roles.includes("admin") ? "admin" : roles.includes("seller") ? "seller" : "buyer"),
            roles,
          };
        }
      }

      if (!req.body.user) {
        res.status(401).json({ message: "❌ Not Authorized! User not found" });
        return;
      }
    } catch (error) {
      res.status(401).json({ message: "❌ Not Authorized! Token Failed" });
      return;
    }
  }

  if (!token) {
    res.status(401).json({ message: "❌ Not Authorized! Token not found" });
    return;
  }

  next();
};

export const admin = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (req.body?.user && req.body.user.isAdmin) {
    return next();
  }
  res.status(403).json({ message: "❌ Not Authorized as an Admin" });
};

export const requireRoles = (...allowed: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.body?.user;
    if (!user) {
      res.status(401).json({ message: "Silakan masuk terlebih dahulu." });
      return;
    }
    if (user.isAdmin) {
      return next();
    }
    const userRoles: UserRole[] = Array.isArray(user.roles)
      ? user.roles
      : user.role
      ? [user.role]
      : [];
    const ok = allowed.some((r) => userRoles.includes(r));
    if (!ok) {
      res
        .status(403)
        .json({ message: "Anda tidak memiliki hak akses untuk fitur ini." });
      return;
    }
    next();
  };
};
