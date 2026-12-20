import { Errors } from ".";

export interface Auth {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  isVerified?: boolean;
  verificationMethod?: "email" | "sms";
  isAdmin: boolean;
  role?: string;
  roles?: string[];
  hasShop?: boolean;
  shopId?: string;
  shopName?: string;
  shopType?: string;
  shopDescription?: string;
  shopCity?: string;
  shopTier?: string;
  shopCreatedAt?: string;
  token: string;
}

export interface AuthState {
  isLoading: boolean;
  errors: Errors;
  auth: Auth | null;
}

export enum AuthActionTypes {
  LOGIN_AUTH_REQUEST = "@@auth/LOGIN_AUTH_REQUEST",
  LOGIN_AUTH_SUCCESS = "@@auth/LOGIN_AUTH_SUCCESS",
  LOGIN_AUTH_ERROR = "@@auth/LOGIN_AUTH_ERROR",
  REGISTER_AUTH_REQUEST = "@@auth/REGISTER_AUTH_REQUEST",
  REGISTER_AUTH_SUCCESS = "@@auth/REGISTER_AUTH_SUCCESS",
  REGISTER_AUTH_ERROR = "@@auth/REGISTER_AUTH_ERROR",
  LOGOUT_USER = "@@auth/LOGOUT_USER",
  CLEAR_AUTH_ERROR = "@@auth/CLEAR_AUTH_ERROR",
  UPDATE_AUTH_SHOP = "@@auth/UPDATE_AUTH_SHOP",
}
