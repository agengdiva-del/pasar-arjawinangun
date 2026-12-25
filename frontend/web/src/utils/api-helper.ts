import axios from "axios";
import requestConfig from "../config/request";
import { isNativeApp, shouldSkipBackendCalls } from "../config/app";

export type CustomError = {
  code?: number | string;
  message: string;
  isBackendUnavailable?: boolean;
};

export interface ApiRequestError extends Error {
  status?: number;
  code?: string | number;
  isBackendUnavailable?: boolean;
  isHtmlResponse?: boolean;
  isTimeout?: boolean;
}

const createApiError = (
  message: string,
  meta: Partial<ApiRequestError> = {}
): ApiRequestError => {
  const err = new Error(message) as ApiRequestError;
  Object.assign(err, meta);
  return err;
};

const isRelativeApiUrl = (url: string): boolean =>
  typeof url === "string" && url.startsWith("/api");

export const isBackendUnavailableError = (err: any): boolean => {
  if (!err) return false;
  if (err.isBackendUnavailable || err.isHtmlResponse || err.isTimeout) {
    return true;
  }
  const status = Number(err.response?.status || err.status || 0);
  if (status === 502 || status === 503 || status === 504 || status === 520 || status === 522 || status === 524) {
    return true;
  }
  if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") {
    return true;
  }
  // Network error (CORS block, offline, DNS failure, cleartext blocked in APK)
  if (err.isAxiosError && !err.response) {
    return true;
  }
  const msg = String(err.message || "").toLowerCase();
  if (
    msg.includes("network error") ||
    msg.includes("timeout") ||
    msg.includes("batas waktu") ||
    msg.includes("belum dikonfigurasi untuk build apk") ||
    msg.includes("halaman html") ||
    msg.includes("failed to fetch")
  ) {
    return true;
  }
  return false;
};

const describeAxiosError = (err: any): ApiRequestError => {
  if (!err) {
    return createApiError("Terjadi kesalahan saat menghubungi server.");
  }
  if (err.isBackendUnavailable !== undefined) {
    return err as ApiRequestError;
  }

  const status = Number(err.response?.status || 0);
  const responseData = err.response?.data;

  // Check if proxy/server returned HTML error page (e.g. 502/503 gateway)
  if (typeof responseData === "string" && responseData.trim().startsWith("<")) {
    if (status === 502 || status === 503 || status === 504) {
      return createApiError(
        `Server backend sedang gangguan atau tidak tersedia (HTTP ${status}). Aplikasi akan beralih ke Firebase langsung jika tersedia.`,
        { status, isBackendUnavailable: true, isHtmlResponse: true }
      );
    }
    return createApiError(
      `Server mengembalikan halaman HTML bukan JSON (HTTP ${status || 200}). Periksa konfigurasi endpoint API.`,
      { status: status || undefined, isBackendUnavailable: true, isHtmlResponse: true }
    );
  }

  if (responseData && typeof responseData === "object") {
    const serverMsg =
      responseData.message ||
      (typeof responseData.error === "string" ? responseData.error : "");
    if (serverMsg) {
      const isUnavailable = status === 502 || status === 503 || status === 504;
      return createApiError(String(serverMsg), {
        status: status || undefined,
        code: typeof responseData.error !== "string" ? responseData.error : status || undefined,
        isBackendUnavailable: isUnavailable,
      });
    }
  }

  if (status === 502 || status === 503 || status === 504) {
    return createApiError(
      `Server backend sedang tidak tersedia (HTTP ${status}). Silakan coba lagi atau lanjutkan dengan akun Google/Firebase.`,
      { status, isBackendUnavailable: true }
    );
  }

  if (status === 404) {
    return createApiError(
      "Endpoint server tidak ditemukan (HTTP 404). Pastikan URL API sudah benar.",
      { status, isBackendUnavailable: false }
    );
  }

  if (status === 401) {
    return createApiError(
      "Sesi login tidak valid atau sudah berakhir (HTTP 401). Silakan masuk kembali.",
      { status, isBackendUnavailable: false }
    );
  }

  if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") {
    return createApiError(
      "Koneksi ke server backend melewati batas waktu (timeout). Periksa jaringan Anda atau gunakan Firebase langsung.",
      { code: err.code, isTimeout: true, isBackendUnavailable: true }
    );
  }

  if (err.isAxiosError && !err.response) {
    return createApiError(
      isNativeApp()
        ? "Tidak dapat menjangkau server backend dari APK. Pastikan koneksi internet aktif dan URL API memakai HTTPS."
        : "Tidak dapat terhubung ke server backend. Periksa koneksi internet Anda.",
      { code: err.code || "NETWORK_ERROR", isBackendUnavailable: true }
    );
  }

  if (err.message) {
    return createApiError(String(err.message), {
      status: status || undefined,
      code: err.code,
    });
  }

  return createApiError("Terjadi kesalahan saat menghubungi server.");
};

export const getCustomError = (err: any): CustomError => {
  if (!err) {
    return { message: "Terjadi kesalahan saat menghubungi server." };
  }

  if (typeof err === "string") {
    return { message: err };
  }

  const normalized = describeAxiosError(err);
  return {
    code: normalized.code || normalized.status,
    message: normalized.message,
    isBackendUnavailable: Boolean(normalized.isBackendUnavailable),
  };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isHtmlPayload = (res: any): boolean => {
  const contentType = String(res?.headers?.["content-type"] || "").toLowerCase();
  if (contentType.includes("text/html")) {
    return true;
  }
  if (typeof res?.data === "string") {
    const trimmed = res.data.trim().toLowerCase();
    return (
      trimmed.startsWith("<!doctype") ||
      trimmed.startsWith("<html") ||
      trimmed.startsWith("<")
    );
  }
  return false;
};

const buildHtmlError = (url: string, status?: number): ApiRequestError => {
  if (isNativeApp() && isRelativeApiUrl(url)) {
    return createApiError(
      "URL server backend belum dikonfigurasi untuk build APK. Aplikasi menggunakan Firebase Auth & Firestore secara langsung.",
      { status: status || 200, isHtmlResponse: true, isBackendUnavailable: true }
    );
  }
  return createApiError(
    `Server mengembalikan halaman HTML bukan data API JSON (HTTP ${
      status || 200
    }) pada ${url}. Periksa URL backend atau ketersediaan server.`,
    { status: status || 200, isHtmlResponse: true, isBackendUnavailable: true }
  );
};

const normalizeJsonResponse = (res: any, url = "") => {
  if (isHtmlPayload(res)) {
    throw buildHtmlError(url, Number(res?.status || 200));
  }
  if (typeof res?.data === "string") {
    const trimmed = res.data.trim();
    if (trimmed === "") {
      return res;
    }
    try {
      res.data = JSON.parse(trimmed);
    } catch {
      throw createApiError(
        `Respons server tidak valid (bukan format JSON) dari ${url || "API"}.`,
        { status: Number(res?.status || 200), isBackendUnavailable: true }
      );
    }
  }
  return res;
};

const assertBackendCallable = (url: string) => {
  if (shouldSkipBackendCalls() && isRelativeApiUrl(url)) {
    throw createApiError(
      "URL server backend belum dikonfigurasi untuk build APK. Aplikasi menggunakan Firebase Auth & Firestore secara langsung.",
      { isBackendUnavailable: true, code: "APK_NO_API_BASE" }
    );
  }
};

export const getFromLocalStorage = (key: string) => {
  try {
    const serializedState = localStorage.getItem(key);
    if (serializedState === null) {
      return undefined;
    }
    return JSON.parse(serializedState);
  } catch (err) {
    return undefined;
  }
};

export const saveToLocalStorage = async (key: string, value: any) => {
  try {
    const serializedState = JSON.stringify(value);
    await localStorage.setItem(key, serializedState);
  } catch (err) {
    // Ignoring write error as of now
  }
};

export const clearFromLocalStorage = async (key: string) => {
  try {
    await localStorage.removeItem(key);
    return true;
  } catch (err) {
    return false;
  }
};

async function getRequestConfig(apiConfig?: any) {
  const config = {
    ...requestConfig,
    ...(apiConfig || {}),
    headers: {
      ...(requestConfig.headers || {}),
      ...(apiConfig?.headers || {}),
    },
  };
  const session = await getFromLocalStorage("user");
  if (session && typeof session === "object" && session.token) {
    config.headers["Authorization"] = `Bearer ${session.token}`;
  } else {
    delete config.headers["Authorization"];
  }
  return config;
}

export const get = async (url: string, params?: string, apiConfig?: any) => {
  assertBackendCallable(url);
  const config = await getRequestConfig(apiConfig);
  config.params = params;
  // Do not retry HTML responses on native APK where local asset server always serves index.html
  const maxAttempts = isNativeApp() ? 1 : 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await axios.get(url, config);
      if (!isHtmlPayload(res)) {
        return normalizeJsonResponse(res, url);
      }
      if (attempt < maxAttempts) {
        await sleep(800);
        continue;
      }
      throw buildHtmlError(url, Number(res?.status || 200));
    } catch (err) {
      throw describeAxiosError(err);
    }
  }
  throw buildHtmlError(url, 200);
};

export const post = async (url: string, data: any, apiConfig?: any) => {
  assertBackendCallable(url);
  const config = await getRequestConfig(apiConfig);
  let postData: any = {};
  if (
    apiConfig &&
    apiConfig.headers &&
    apiConfig.headers["Content-Type"] &&
    apiConfig.headers["Content-Type"] !== "application/json"
  ) {
    postData = data;
    config.headers["Content-Type"] = apiConfig.headers["Content-Type"];
  } else {
    postData = JSON.stringify(data);
    config.headers["Content-Type"] = "application/json";
  }
  try {
    const res = await axios.post(url, postData, config);
    return normalizeJsonResponse(res, url);
  } catch (err) {
    throw describeAxiosError(err);
  }
};

export const put = async (url: string, data: any, apiConfig?: any) => {
  assertBackendCallable(url);
  const config = await getRequestConfig(apiConfig);
  config.headers["Content-Type"] = "application/json";
  try {
    const res = await axios.put(url, JSON.stringify(data), config);
    return normalizeJsonResponse(res, url);
  } catch (err) {
    throw describeAxiosError(err);
  }
};

export const patch = async (url: string, data: any, apiConfig?: any) => {
  assertBackendCallable(url);
  const config = await getRequestConfig(apiConfig);
  config.headers["Content-Type"] = "application/json";
  try {
    const res = await axios.patch(url, JSON.stringify(data), config);
    return normalizeJsonResponse(res, url);
  } catch (err) {
    throw describeAxiosError(err);
  }
};

export const deleteResource = async (url: string, apiConfig?: any) => {
  assertBackendCallable(url);
  const config = await getRequestConfig(apiConfig);
  try {
    const res = await axios.delete(url, config);
    return normalizeJsonResponse(res, url);
  } catch (err) {
    throw describeAxiosError(err);
  }
};
