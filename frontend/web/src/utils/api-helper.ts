import axios from "axios";
import requestConfig from "../config/request";

export type CustomError = {
  code?: number;
  message: string;
};

export const getCustomError = (err: any) => {
  const error: CustomError = {
    message: "Terjadi kesalahan saat menghubungi server.",
  };

  if (!err) {
    return error;
  }

  if (typeof err === "string") {
    error.message = err;
    return error;
  }

  const responseData = err.response?.data;
  if (responseData && typeof responseData === "object") {
    if (responseData.error) {
      error.code = responseData.error;
    }
    if (responseData.message) {
      error.message = responseData.message;
      return error;
    }
    if (typeof responseData.error === "string") {
      error.message = responseData.error;
      return error;
    }
  }

  if (err.error && err.message) {
    error.code = err.error;
    error.message = err.message;
  } else if (err.message) {
    error.message = err.message;
  }

  return error;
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

const normalizeJsonResponse = (res: any) => {
  if (isHtmlPayload(res)) {
    throw new Error(
      "Server sedang disiapkan, silakan muat ulang halaman beberapa saat lagi."
    );
  }
  if (typeof res?.data === "string") {
    const trimmed = res.data.trim();
    if (trimmed === "") {
      return res;
    }
    try {
      res.data = JSON.parse(trimmed);
    } catch {
      throw new Error("Respons server tidak valid.");
    }
  }
  return res;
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
  const config = await getRequestConfig(apiConfig);
  config.params = params;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await axios.get(url, config);
    if (!isHtmlPayload(res)) {
      return normalizeJsonResponse(res);
    }
    if (attempt < maxAttempts) {
      await sleep(attempt * 1500);
    }
  }
  throw new Error(
    "Server sedang disiapkan, silakan muat ulang halaman beberapa saat lagi."
  );
};

export const post = async (url: string, data: any, apiConfig?: any) => {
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
  const res = await axios.post(url, postData, config);
  return normalizeJsonResponse(res);
};

export const put = async (url: string, data: any) => {
  const config = await getRequestConfig();
  config.headers["Content-Type"] = "application/json";
  const res = await axios.put(url, JSON.stringify(data), config);
  return normalizeJsonResponse(res);
};

export const patch = async (url: string, data: any) => {
  const config = await getRequestConfig();
  config.headers["Content-Type"] = "application/json";
  const res = await axios.patch(url, JSON.stringify(data), config);
  return normalizeJsonResponse(res);
};

export const deleteResource = async (url: string) => {
  const config = await getRequestConfig();
  const res = await axios.delete(url, config);
  return normalizeJsonResponse(res);
};
