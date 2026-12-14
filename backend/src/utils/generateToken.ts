import { sign } from "jsonwebtoken";

export const generateToken = (id: string) => {
  return sign({ id }, process.env.JWT_SECRET || "clocked", {
    expiresIn: "30d",
  });
};
