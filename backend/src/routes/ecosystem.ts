import { Router } from "express";
import asyncHandler from "express-async-handler";
import { admin, protect, requireRoles } from "../middleware/auth";
import {
  adminCreateVoucher,
  adminModerateFeed,
  adminUpdateDispute,
  adminVerifyShop,
  applyVoucher,
  claimDailyCheckIn,
  createBooking,
  createDispute,
  createDonation,
  createFeedPost,
  createJastipRequest,
  getAdminOverview,
  getBookings,
  getCategories,
  getConversations,
  getCourierTasks,
  getDonations,
  getEcosystemStatus,
  getFavorites,
  getFeed,
  getJastipRequests,
  getNotifications,
  getServices,
  getShops,
  getVouchers,
  getWalletAndLoyalty,
  handlePaymentWebhook,
  markNotificationsRead,
  postMessage,
  requestMallVerification,
  toggleFavorite,
  toggleShopOpen,
  updateBookingStatus,
  updateCourierStatus,
  updateDeliveryTask,
  updateJastipStatus,
} from "../controllers/ecosystem";

export const router = Router();

// Public
router.get("/status", asyncHandler(getEcosystemStatus));
router.get("/categories", getCategories);
router.get("/shops", getShops);
router.get("/services", getServices);
router.get("/vouchers", getVouchers);
router.get("/feed", getFeed);
router.get("/donations", getDonations);
router.post("/donations", asyncHandler(createDonation));
router.post("/payments/webhook", handlePaymentWebhook);

// Authenticated buyer / shared
router.post("/vouchers/apply", protect, asyncHandler(applyVoucher));
router.get("/favorites", protect, getFavorites);
router.post("/favorites", protect, asyncHandler(toggleFavorite));
router.get("/wallet", protect, getWalletAndLoyalty);
router.post("/wallet/checkin", protect, asyncHandler(claimDailyCheckIn));
router.get("/bookings", protect, getBookings);
router.post("/bookings", protect, asyncHandler(createBooking));
router.put(
  "/bookings/:id",
  protect,
  requireRoles("provider", "admin"),
  asyncHandler(updateBookingStatus)
);
router.get("/conversations", protect, getConversations);
router.post("/conversations/messages", protect, asyncHandler(postMessage));
router.get("/notifications", protect, getNotifications);
router.put("/notifications/read", protect, markNotificationsRead);
router.post("/feed", protect, asyncHandler(createFeedPost));
router.post("/disputes", protect, asyncHandler(createDispute));
router.get("/jastip", protect, getJastipRequests);
router.post("/jastip", protect, asyncHandler(createJastipRequest));
router.put(
  "/jastip/:id",
  protect,
  requireRoles("courier", "admin"),
  asyncHandler(updateJastipStatus)
);

// Seller
router.post(
  "/shop/toggle-open",
  protect,
  requireRoles("seller", "admin"),
  asyncHandler(toggleShopOpen)
);
router.post(
  "/shop/request-mall",
  protect,
  requireRoles("seller", "admin"),
  asyncHandler(requestMallVerification)
);

// Courier
router.get(
  "/courier/tasks",
  protect,
  requireRoles("courier", "admin"),
  getCourierTasks
);
router.put(
  "/courier/status",
  protect,
  requireRoles("courier", "admin"),
  asyncHandler(updateCourierStatus)
);
router.put(
  "/courier/tasks/:id",
  protect,
  requireRoles("courier", "admin"),
  asyncHandler(updateDeliveryTask)
);

// Admin RBAC
router.get("/admin/overview", protect, admin, getAdminOverview);
router.put("/admin/shops/:id/verify", protect, admin, asyncHandler(adminVerifyShop));
router.put("/admin/disputes/:id", protect, admin, asyncHandler(adminUpdateDispute));
router.post("/admin/vouchers", protect, admin, asyncHandler(adminCreateVoucher));
router.put("/admin/feed/:id/moderate", protect, admin, asyncHandler(adminModerateFeed));
