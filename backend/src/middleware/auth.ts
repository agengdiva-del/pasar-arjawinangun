import { Request, Response, NextFunction } from "express";
import { verify } from "jsonwebtoken";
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

      if (!decoded?.id) {
        res.status(401).json({ message: "❌ Not Authorized! Token Failed" });
        return;
      }

      if (!req.body) {
        req.body = {};
      }

      const found = mockUsers.find((u) => u._id === decoded.id);
      if (found) {
        const { password: _pw, ...safeUser } = found;
        const roles = resolveRoles(safeUser);
        req.body.user = {
          ...safeUser,
          role:
            safeUser.role ||
            (roles.includes("admin")
              ? "admin"
              : roles.includes("seller")
              ? "seller"
              : "buyer"),
          roles,
        };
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
