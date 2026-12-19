type Config = {
  isProd: boolean;
  production: {
    api_endpoint: string;
  };
  development: {
    api_endpoint: string;
  };
};

const normalizeApiEndpoint = (raw?: string): string => {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned || cleaned === "/api") {
    return "";
  }
  return cleaned.endsWith("/api") ? cleaned.slice(0, -4) : cleaned;
};

const config: Config = {
  isProd: process.env.NODE_ENV === "production",
  production: {
    api_endpoint: normalizeApiEndpoint(
      process.env.REACT_APP_PRODUCTION_API_ENDPOINT
    ),
  },
  development: {
    api_endpoint: normalizeApiEndpoint(
      process.env.REACT_APP_DEVELOPMENT_API_ENDPOINT
    ),
  },
};

export default config;
