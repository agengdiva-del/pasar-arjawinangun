import { Request, Response, NextFunction } from "express";
import { verify } from "jsonwebtoken";
import { User } from "../models";
import { isDBConnected } from "../config/db";
import { mockUsers } from "../config/mockStore";

type decoded = {
  id: string;
};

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
      const decoded = <decoded>(
        verify(token, process.env.JWT_SECRET || "clocked")
      );

      if (!req.body) {
        req.body = {};
      }

      if (isDBConnected()) {
        req.body.user = await User.findById(decoded.id).select("-password");
      } else {
        const found = mockUsers.find((u) => u._id === decoded.id);
        if (found) {
          const { password: _pw, ...safeUser } = found;
          req.body.user = safeUser;
        }
      }

      if (!req.body.user) {
        res.status(401);
        throw new Error("❌ Not Authorized! User not found");
      }
    } catch (error) {
      res.status(401);
      throw new Error("❌ Not Authorized! Token Failed");
    }
  }

  if (!token) {
    res.status(401);
    throw new Error("❌ Not Authorized! Token not found");
  }

  next();
};

export const admin = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (req.body.user && req.body.user.isAdmin) {
    next();
  } else {
    res.status(401);
    throw new Error("❌ Not Authorized as an Admin");
  }
};
