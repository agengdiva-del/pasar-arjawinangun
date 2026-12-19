export interface IUser {
  _id: string;
  name: string;
  email: string;
  password: string;
  isAdmin?: boolean;
  hasShop?: boolean;
  shopName?: string;
  shopDescription?: string;
  shopCity?: string;
  shopTier?: "Mall" | "Star+" | "Star" | "Reguler";
  shopCreatedAt?: Date | string;
}
