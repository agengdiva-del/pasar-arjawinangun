type Config = {
  isProd: boolean;
  production: {
    api_endpoint: string;
  };
  development: {
    api_endpoint: string;
  };
};

const LOCAL_HOST_RE = /^(https?:\/\/)?(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i;

export const isNativeApp = (): boolean => {
  if (typeof window === "undefined") return false;
  const win = window as any;
  try {
    if (
      win.Capacitor &&
      typeof win.Capacitor.isNativePlatform === "function" &&
      win.Capacitor.isNativePlatform()
    ) {
      return true;
    }
  } catch {
    // Ignore Capacitor bridge probe errors
  }
  const proto = String(window.location?.protocol || "").toLowerCase();
  if (proto === "capacitor:" || proto === "ionic:") {
    return true;
  }
  const host = String(window.location?.hostname || "").toLowerCase();
  // Capacitor Android WebView serves local assets from https://localhost by default
  if (
    host === "localhost" &&
    proto === "https:" &&
    Boolean(win.Capacitor)
  ) {
    return true;
  }
  return false;
};

const normalizeApiEndpoint = (raw?: string, isProd = false): string => {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned || cleaned === "/api") {
    return "";
  }
  const withoutApi = cleaned.endsWith("/api") ? cleaned.slice(0, -4) : cleaned;
  if (!withoutApi) return "";

  // Never allow hardcoded localhost / loopback URLs inside production or native APK builds
  if ((isProd || isNativeApp()) && LOCAL_HOST_RE.test(withoutApi)) {
    console.warn(
      `[API Config] Ignoring loopback API endpoint "${withoutApi}" in production/APK build.`
    );
    return "";
  }

  // Warn if non-HTTPS URL is configured in native APK WebView (blocked by cleartext=false)
  if (isNativeApp() && /^http:\/\//i.test(withoutApi)) {
    console.warn(
      `[API Config] API endpoint "${withoutApi}" uses HTTP; Android APK requires HTTPS.`
    );
  }

  return withoutApi;
};

const isProdEnv = process.env.NODE_ENV === "production";

const config: Config = {
  isProd: isProdEnv,
  production: {
    api_endpoint: normalizeApiEndpoint(
      process.env.REACT_APP_PRODUCTION_API_ENDPOINT,
      true
    ),
  },
  development: {
    api_endpoint: normalizeApiEndpoint(
      process.env.REACT_APP_DEVELOPMENT_API_ENDPOINT,
      false
    ),
  },
};

export const getApiBaseUrl = (): string =>
  config.isProd
    ? config.production.api_endpoint
    : config.development.api_endpoint;

export const hasConfiguredApiEndpoint = (): boolean =>
  Boolean(getApiBaseUrl());

/**
 * In a Capacitor APK bundle without a configured remote HTTPS API endpoint,
 * relative `/api/*` requests hit the local WebView asset server and return index.html.
 * Skip backend calls immediately and rely on Firebase Auth + Firestore directly.
 */
export const shouldSkipBackendCalls = (): boolean =>
  isNativeApp() && !hasConfiguredApiEndpoint();

export default config;
