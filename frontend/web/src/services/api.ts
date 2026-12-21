import config from "../config/app";
import * as API from "../utils/api-helper";

const { isProd } = config;

const rawEndpoint = isProd
  ? config.production.api_endpoint
  : config.development.api_endpoint;

const API_ENDPOINT = rawEndpoint
  ? rawEndpoint.replace(/\/+$/, "").replace(/\/api$/, "")
  : "";

const apiUrl = (path: string) =>
  `${API_ENDPOINT}${path}`.replace(/\/api\/api\//g, "/api/");

export const fetchProductList: any = () => {
  const URL = apiUrl("/api/products");

  return API.get(URL);
};

export const searchProduct: any = ({ keyword = "" }: any) => {
  const URL = `${API_ENDPOINT}/api/products/search?keyword=${encodeURIComponent(
    keyword
  )}`;

  return API.get(URL);
};

export const trackProductClick = (id: string, keyword = ""): void => {
  if (!id) return;
  const URL = `${API_ENDPOINT}/api/products/${encodeURIComponent(id)}/click`;
  API.post(URL, { keyword }).catch(() => {});
};

export const fetchProductDetails: any = (id: string) => {
  const URL = `${API_ENDPOINT}/api/products/${id}`;

  return API.get(URL);
};

export const loginUser: any = ({ email, password }: any) => {
  const URL = `${API_ENDPOINT}/api/users/login`;

  return API.post(URL, { email, password });
};

export const fetchOtpConfigApi: any = () => {
  const URL = apiUrl("/api/users/otp/config");
  return API.get(URL);
};

export const requestOtpApi: any = (payload: {
  channel: string;
  destination?: string;
  external_id?: string;
}) => {
  const URL = apiUrl("/api/users/otp/request");
  return API.post(URL, payload);
};

export const verifyOtpApi: any = (payload: {
  otp_id: string;
  otp?: string;
  channel?: string;
  destination?: string;
}) => {
  const URL = apiUrl("/api/users/otp/verify");
  return API.post(URL, payload);
};

export const getOtpStatusApi: any = (otpId: string) => {
  const URL = apiUrl(`/api/users/otp/${encodeURIComponent(otpId)}`);
  return API.get(URL);
};

export const registerUser: any = ({
  name,
  email,
  phone,
  password,
  role,
  verificationMethod,
  otpId,
  otpCode,
}: any) => {
  const URL = `${API_ENDPOINT}/api/users`;

  return API.post(URL, {
    name,
    email,
    phone,
    password,
    role,
    verificationMethod,
    otpId,
    otpCode,
  });
};

export const fetchUserProfile: any = () => {
  const URL = `${API_ENDPOINT}/api/users/profile`;

  return API.get(URL);
};

export const updateUserProfile: any = ({ name, email, password }: any) => {
  const URL = `${API_ENDPOINT}/api/users/profile`;

  return API.put(URL, { name, email, password });
};

export const createOrder: any = (order: any) => {
  const URL = `${API_ENDPOINT}/api/orders`;

  return API.post(URL, order);
};

export const getOrder: any = (id: any) => {
  const URL = `${API_ENDPOINT}/api/orders/${id}`;

  return API.get(URL);
};

export const getOrderList: any = () => {
  const URL = `${API_ENDPOINT}/api/orders/all`;

  return API.get(URL);
};

export const getUsers: any = () => {
  const URL = `${API_ENDPOINT}/api/users`;

  return API.get(URL);
};

export const createProduct: any = (product: any) => {
  const URL = `${API_ENDPOINT}/api/products`;

  return API.post(URL, product);
};

export const updateUserPrivilege: any = ({ id, isAdmin }: any) => {
  const URL = `${API_ENDPOINT}/api/users/${id}`;

  return API.put(URL, { isAdmin });
};

export const updateProduct: any = ({ id, ...fields }: any) => {
  const URL = apiUrl(`/api/products/${id}`);

  return API.put(URL, fields);
};

export const deleteUser: any = (id: string) => {
  const URL = apiUrl(`/api/users/${id}`);

  return API.deleteResource(URL);
};

export const deleteProduct: any = (id: string) => {
  const URL = apiUrl(`/api/products/${id}`);

  return API.deleteResource(URL);
};

export const getOrders: any = () => {
  const URL = apiUrl("/api/orders");

  return API.get(URL);
};

export const updateOrder: any = (id: string) => {
  const URL = apiUrl(`/api/orders/${id}/p&d`);

  return API.put(URL, {});
};

export const createReview: any = ({ id, rating, comment }: any) => {
  const URL = apiUrl(`/api/products/${id}/review`);

  return API.post(URL, { rating, comment });
};

export const openOrUpdateShop: any = ({
  shopName,
  shopDescription,
  shopCity,
  shopType,
}: any) => {
  const URL = apiUrl("/api/users/shop");

  return API.post(URL, { shopName, shopDescription, shopCity, shopType });
};

export const fetchPublicShop: any = (sellerId: string) => {
  const URL = apiUrl(`/api/users/shop/${encodeURIComponent(sellerId)}`);

  return API.get(URL);
};

export const fetchMyProducts: any = () => {
  const URL = apiUrl("/api/products/mine");

  return API.get(URL);
};

export const fetchSellerOrders: any = () => {
  const URL = apiUrl("/api/orders/seller");

  return API.get(URL);
};

// Ecosystem APIs
export const fetchEcosystemStatus: any = () =>
  API.get(apiUrl("/api/ecosystem/status"));

export const fetchCategories: any = () =>
  API.get(apiUrl("/api/ecosystem/categories"));

export const fetchShops: any = (q = "", category = "", shopType = "") =>
  API.get(
    apiUrl(
      `/api/ecosystem/shops?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}&shopType=${encodeURIComponent(shopType)}`
    )
  );

export const fetchServices: any = (q = "", category = "") =>
  API.get(
    apiUrl(
      `/api/ecosystem/services?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`
    )
  );

export const fetchVouchers: any = () =>
  API.get(apiUrl("/api/ecosystem/vouchers"));

export const applyVoucherApi: any = (payload: {
  code: string;
  subtotal: number;
  shippingFee: number;
}) => API.post(apiUrl("/api/ecosystem/vouchers/apply"), payload);

export const fetchFeed: any = (type = "all") =>
  API.get(apiUrl(`/api/ecosystem/feed?type=${encodeURIComponent(type)}`));

export const createFeedPostApi: any = (payload: {
  type: string;
  title: string;
  body: string;
  videoUrl?: string;
}) => API.post(apiUrl("/api/ecosystem/feed"), payload);

export const fetchFavorites: any = () =>
  API.get(apiUrl("/api/ecosystem/favorites"));

export const toggleFavoriteApi: any = (productId: string) =>
  API.post(apiUrl("/api/ecosystem/favorites"), { productId });

export const fetchWalletLoyalty: any = () =>
  API.get(apiUrl("/api/ecosystem/wallet"));

export const claimCheckInApi: any = () =>
  API.post(apiUrl("/api/ecosystem/wallet/checkin"), {});

export const fetchBookings: any = () =>
  API.get(apiUrl("/api/ecosystem/bookings"));

export const createBookingApi: any = (payload: {
  serviceId: string;
  scheduledDate: string;
  address: string;
  notes?: string;
}) => API.post(apiUrl("/api/ecosystem/bookings"), payload);

export const updateBookingApi: any = (
  id: string,
  payload: { status: string; quotedPrice?: number; scheduledDate?: string }
) => API.put(apiUrl(`/api/ecosystem/bookings/${encodeURIComponent(id)}`), payload);

export const fetchCourierTasks: any = () =>
  API.get(apiUrl("/api/ecosystem/courier/tasks"));

export const updateCourierStatusApi: any = (courierId: string, isOnline: boolean) =>
  API.put(apiUrl("/api/ecosystem/courier/status"), { courierId, isOnline });

export const updateDeliveryTaskApi: any = (
  id: string,
  payload: { status: string; proofNote?: string }
) => API.put(apiUrl(`/api/ecosystem/courier/tasks/${encodeURIComponent(id)}`), payload);

export const fetchConversations: any = () =>
  API.get(apiUrl("/api/ecosystem/conversations"));

export const sendChatMessageApi: any = (payload: {
  conversationId?: string;
  shopId?: string;
  shopName?: string;
  text: string;
  offerPrice?: number;
}) => API.post(apiUrl("/api/ecosystem/conversations/messages"), payload);

export const fetchNotifications: any = () =>
  API.get(apiUrl("/api/ecosystem/notifications"));

export const markNotificationsReadApi: any = () =>
  API.put(apiUrl("/api/ecosystem/notifications/read"), {});

export const createDisputeApi: any = (payload: {
  orderId: string;
  reason: string;
}) => API.post(apiUrl("/api/ecosystem/disputes"), payload);

export const toggleShopOpenApi: any = (isOpen?: boolean) =>
  API.post(apiUrl("/api/ecosystem/shop/toggle-open"), { isOpen });

export const fetchAdminOverview: any = () =>
  API.get(apiUrl("/api/ecosystem/admin/overview"));

export const adminVerifyShopApi: any = (id: string, isVerified: boolean) =>
  API.put(apiUrl(`/api/ecosystem/admin/shops/${encodeURIComponent(id)}/verify`), {
    isVerified,
  });

export const adminUpdateDisputeApi: any = (
  id: string,
  payload: { status: string; resolution?: string }
) => API.put(apiUrl(`/api/ecosystem/admin/disputes/${encodeURIComponent(id)}`), payload);

export const adminCreateVoucherApi: any = (payload: any) =>
  API.post(apiUrl("/api/ecosystem/admin/vouchers"), payload);

export const adminModerateFeedApi: any = (id: string, isApproved: boolean) =>
  API.put(apiUrl(`/api/ecosystem/admin/feed/${encodeURIComponent(id)}/moderate`), {
    isApproved,
  });

export const toggleFlashSaleApi: any = (
  id: string,
  payload: { active: boolean; flashSalePrice?: number }
) => API.put(apiUrl(`/api/products/${encodeURIComponent(id)}/flash-sale`), payload);

export const requestMallVerificationApi: any = () =>
  API.post(apiUrl("/api/ecosystem/shop/request-mall"), {});

export const fetchJastipApi: any = () =>
  API.get(apiUrl("/api/ecosystem/jastip"));

export const createJastipApi: any = (payload: {
  itemsNote: string;
  pickupStore: string;
  deliveryAddress: string;
  estimatedBudget: number;
}) => API.post(apiUrl("/api/ecosystem/jastip"), payload);

export const updateJastipStatusApi: any = (id: string, status: string) =>
  API.put(apiUrl(`/api/ecosystem/jastip/${encodeURIComponent(id)}`), { status });

export const fetchServiceSkillsApi: any = () =>
  API.get(apiUrl("/api/ecosystem/services/skills"));

export const fetchMyServiceApi: any = () =>
  API.get(apiUrl("/api/ecosystem/services/mine"));

export const upsertMyServiceApi: any = (payload: {
  id?: string;
  providerName?: string;
  skillCategory: string;
  phone: string;
  title: string;
  description: string;
  basePrice: number;
  unitLabel: string;
  durationMinutes?: number;
  city: string;
}) =>
  payload.id
    ? API.put(apiUrl(`/api/ecosystem/services/${encodeURIComponent(payload.id)}`), payload)
    : API.post(apiUrl("/api/ecosystem/services"), payload);

export const fetchFeedbackMetaApi: any = () =>
  API.get(apiUrl("/api/ecosystem/feedback/meta"));

export const createFeedbackApi: any = (payload: {
  senderName?: string;
  senderContact?: string;
  category: string;
  message: string;
  rating?: number;
}) => API.post(apiUrl("/api/ecosystem/feedback"), payload);

export const adminFetchFeedbacksApi: any = () =>
  API.get(apiUrl("/api/ecosystem/admin/feedback"));

export const adminUpdateFeedbackApi: any = (
  id: string,
  payload: { status: string; adminNote?: string }
) => API.put(apiUrl(`/api/ecosystem/admin/feedback/${encodeURIComponent(id)}`), payload);

export const deleteMyAccountApi: any = () =>
  API.deleteResource(apiUrl("/api/users/me"));

