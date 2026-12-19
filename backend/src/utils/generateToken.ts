import crypto from "crypto";
import { sign } from "jsonwebtoken";

const fallbackSecret = crypto.randomBytes(32).toString("hex");

export const getJwtSecret = (): string => {
  const envSecret = (process.env.JWT_SECRET || "").trim();
  return envSecret.length >= 16 ? envSecret : fallbackSecret;
};

export const generateToken = (id: string) => {
  return sign({ id }, getJwtSecret(), {
    expiresIn: "30d",
  });
};
