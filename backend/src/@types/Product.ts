export type ShopTier = "Mall" | "Star+" | "Star" | "Reguler";

export interface IProductReview {
  _id?: string;
  user: string;
  name: string;
  rating: number;
  comment: string;
  createdAt?: string;
}

export interface IProduct {
  _id?: string;
  user: string;
  name: string;
  image: string;
  brand: string;
  category: string;
  type: string;
  description: string;
  specs?: Record<string, string>;
  rating: number;
  reviews: IProductReview[];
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
  createdAt?: string;
}
