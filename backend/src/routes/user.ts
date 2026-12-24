import { Router } from "express";
import asyncHandler from "express-async-handler";
import {
  postAuthUser,
  getUserProfile,
  putUpdateUser,
  postRegisterUser,
  getUsers,
  putUpdateUserById,
  deleteUser,
  deleteMyAccount,
  postOpenOrUpdateShop,
  getPublicShopProfile,
  getOtpConfig,
  postRequestOtp,
  postVerifyOtp,
  getOtpStatus,
  postFirebaseSyncUser,
} from "../controllers/user";
import { protect, admin } from "../middleware/auth";

export const router: Router = Router();

// @desc     OTP.ID public capability config (never exposes secrets)
// @route    GET /api/users/otp/config
// @access   Public
router.get("/otp/config", asyncHandler(getOtpConfig));

// @desc     Request an OTP via OTP.ID V3
// @route    POST /api/users/otp/request
// @access   Public
router.post("/otp/request", asyncHandler(postRequestOtp));

// @desc     Verify an OTP code via OTP.ID V3
// @route    POST /api/users/otp/verify
// @access   Public
router.post("/otp/verify", asyncHandler(postVerifyOtp));

// @desc     Poll OTP transaction status via OTP.ID V3
// @route    GET /api/users/otp/:otpId
// @access   Public
router.get("/otp/:otpId", asyncHandler(getOtpStatus));

// @desc     Authenticate and Login User
// @route    POST /api/users/login
// @access   Public
router.post("/login", asyncHandler(postAuthUser));

// @desc     Authenticate and Register a New User
// @route    POST /api/users
// @access   Public
router.post("/", asyncHandler(postRegisterUser));

// @desc     Verify Firebase Google ID token and sync user with backend session
// @route    POST /api/users/firebase-sync
// @access   Public (verified via Google RS256 public certificate)
router.post("/firebase-sync", asyncHandler(postFirebaseSyncUser));

// @desc     Get Public Shop Storefront
// @route    GET /api/users/shop/:id
// @access   Public
router.get("/shop/:id", asyncHandler(getPublicShopProfile));

// @desc     Open or Update Seller Shop
// @route    POST /api/users/shop
// @access   Private
router.post("/shop", asyncHandler(protect), asyncHandler(postOpenOrUpdateShop));
router.put("/shop", asyncHandler(protect), asyncHandler(postOpenOrUpdateShop));

// @desc     Get User Profile
// @route    GET /api/users/profile
// @access   Private
router.get("/profile", asyncHandler(protect), asyncHandler(getUserProfile));

// @desc     Update User Profile
// @route    PUT /api/users/profile
// @access   Private
router.put("/profile", asyncHandler(protect), asyncHandler(putUpdateUser));

// @desc     Self-delete authenticated user account (Google Play Store compliance)
// @route    DELETE /api/users/me
// @access   Private
router.delete("/me", asyncHandler(protect), asyncHandler(deleteMyAccount));

// @desc     Get All Users
// @route    GET /api/users
// @access   Private/Admin
router.get(
  "/",
  asyncHandler(protect),
  asyncHandler(admin),
  asyncHandler(getUsers)
);

// @desc     Update User by id
// @route    PUT /api/users/:id
// @access   Private/Admin
router.put(
  "/:id",
  asyncHandler(protect),
  asyncHandler(admin),
  asyncHandler(putUpdateUserById)
);

// @desc     Delete a User
// @route    DELETE /api/users/:id
// @access   Private/Admin
router.delete(
  "/:id",
  asyncHandler(protect),
  asyncHandler(admin),
  asyncHandler(deleteUser)
);
