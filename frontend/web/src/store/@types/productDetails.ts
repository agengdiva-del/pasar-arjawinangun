import { Errors } from ".";

export type ShopTier = "Mall" | "Star+" | "Star" | "Reguler";

export interface SearchRankBreakdown {
  totalScore: number;
  relevanceScore: number;
  conversionScore: number;
  performanceScore: number;
  ctr: number;
  cvr: number;
}

export interface Product {
  _id?: string;
  user: string;
  name: string;
  image: string;
  brand: string;
  category: string;
  categorySlug?: string;
  type: string;
  unit?: string;
  sizes?: string[];
  shopId?: string;
  description: string;
  specs?: Record<string, string>;
  rating: number;
  reviews: {
    name: string;
    rating: number;
    comment: string;
    createdAt: string;
  }[];
  numReviews: number;
  price: number;
  originalPrice?: number;
  flashSaleActive?: boolean;
  flashSaleOffered?: boolean;
  flashSaleDiscountPercent?: number;
  count: number;
  soldCount?: number;
  shopName?: string;
  shopTier?: ShopTier;
  shopType?: string;
  chatResponseRate?: number;
  chatResponseMinutes?: number;
  isPromoted?: boolean;
  searchRank?: SearchRankBreakdown;
}

interface Message {
  message: string | null;
}

export interface ProductDetailsState {
  isLoading: boolean;
  messages: Message;
  errors: Errors;
  productDetail: Product | null;
}

export enum ProductDetailsActionTypes {
  GET_PRODUCT_DETAILS_REQUEST = "@@productDetails/GET_PRODUCT_DETAIL_REQUEST",
  GET_PRODUCT_DETAILS_SUCCESS = "@@productDetails/GET_PRODUCT_DETAIL_SUCCESS",
  GET_PRODUCT_DETAILS_ERROR = "@@productDetails/GET_PRODUCT_DETAIL_ERROR",
  CREATE_PRODUCT_REVIEW_REQUEST = "@@productDetails/CREATE_PRODUCT_REVIEW_REQUEST",
  CREATE_PRODUCT_REVIEW_SUCCESS = "@@productDetails/CREATE_PRODUCT_REVIEW_SUCCESS",
  CREATE_PRODUCT_REVIEW_ERROR = "@@productDetails/CREATE_PRODUCT_REVIEW_ERROR",
  CLEAR_PRODUCT_DETAILS_ERROR = "@@productDetails/CLEAR_PRODUCT_DETAILS_ERROR",
}
