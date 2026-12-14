import { Document, Schema } from "mongoose";

export type ShopTier = "Mall" | "Star+" | "Star" | "Reguler";

export interface IProduct extends Document {
  user: Schema.Types.ObjectId;
  name: string;
  image: string;
  brand: string;
  category: string;
  type: string;
  description: string;
  specs?: Record<string, string>;
  rating: number;
  reviews: {
    user: Schema.Types.ObjectId;
    name: string;
    rating: number;
    comment: string;
  }[];
  numReviews: number;
  price: number;
  count: number;
  soldCount: number;
  shopName: string;
  shopTier: ShopTier;
  chatResponseRate: number;
  chatResponseMinutes: number;
  isPromoted: boolean;
  impressions: number;
  clicks: number;
  ordersCount: number;
}
