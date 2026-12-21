import { Request } from "express";
import { SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseEnv {
  url: string;
  publishableKeys: Record<string, string>;
  secretKeys: Record<string, string>;
  jwks: Record<string, unknown> | URL | null;
}

export interface SupabaseUserClaims {
  id: string;
  role?: string;
  email?: string;
  appMetadata?: Record<string, unknown>;
  userMetadata?: Record<string, unknown>;
}

export interface SupabaseAuthResult {
  authMode: "none" | "publishable" | "secret" | "user";
  token: string | null;
  userClaims: SupabaseUserClaims | null;
  jwtClaims: Record<string, unknown> | null;
  keyName?: string | null;
}

interface SupabaseServerCoreModule {
  resolveEnv: (overrides?: Partial<SupabaseEnv>) =>
    | { data: SupabaseEnv; error: null }
    | { data: null; error: { code?: string; message?: string } };
  verifyCredentials: (
    credentials: { token: string | null; apikey: string | null },
    options: {
      auth?: string | string[];
      audience?: string | string[];
      issuer?: string | string[];
      env?: Partial<SupabaseEnv>;
    }
  ) => Promise<
    | { data: SupabaseAuthResult; error: null }
    | { data: null; error: { code?: string; message?: string; status?: number } }
  >;
  createContextClient: (options?: {
    auth?: { token?: string | null; keyName?: string | null };
    env?: Partial<SupabaseEnv>;
  }) => SupabaseClient;
  createAdminClient: (options?: {
    auth?: { keyName?: string | null };
    env?: Partial<SupabaseEnv>;
  }) => SupabaseClient;
}

interface SupabaseServerRootModule {
  fromSupabaseUrl: (url: string) => string;
}

let cachedCore: SupabaseServerCoreModule | null | undefined;
let cachedRoot: SupabaseServerRootModule | null | undefined;
let loadErrorMessage: string | null = null;

function loadSupabaseServerCore(): SupabaseServerCoreModule | null {
  if (cachedCore !== undefined) return cachedCore;
  try {
    // Loaded via require() so TypeScript 4.9.5 (moduleResolution: "node") compiles cleanly
    // while Node.js 22 resolves the package.json exports subpath "./core".
    cachedCore = require("@supabase/server/core") as SupabaseServerCoreModule;
    return cachedCore;
  } catch (err: any) {
    loadErrorMessage = err?.message || "Failed to load @supabase/server/core";
    cachedCore = null;
    return null;
  }
}

function loadSupabaseServerRoot(): SupabaseServerRootModule | null {
  if (cachedRoot !== undefined) return cachedRoot;
  try {
    cachedRoot = require("@supabase/server") as SupabaseServerRootModule;
    return cachedRoot;
  } catch (err: any) {
    if (!loadErrorMessage) {
      loadErrorMessage = err?.message || "Failed to load @supabase/server";
    }
    cachedRoot = null;
    return null;
  }
}

function isPlaceholder(value: string): boolean {
  const v = value.trim();
  return !v || v.includes("YOUR_") || v.includes("[YOUR");
}

function parseJwksUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || isPlaceholder(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === "https:";
    const isLoopbackHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "::1" ||
        parsed.hostname === "[::1]");
    return isHttps || isLoopbackHttp ? parsed : null;
  } catch {
    return null;
  }
}

function buildEnvOverrides(): Partial<SupabaseEnv> {
  const overrides: Partial<SupabaseEnv> = {};
  const url = (process.env.SUPABASE_URL || "").trim();
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
  const legacyServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const jwksUrlRaw = (process.env.SUPABASE_JWKS_URL || "").trim();

  if (url && !isPlaceholder(url)) {
    overrides.url = url;
  }
  if (publishableKey && !isPlaceholder(publishableKey)) {
    overrides.publishableKeys = { default: publishableKey };
  }
  if (
    secretKey &&
    !isPlaceholder(secretKey) &&
    !secretKey.startsWith("sb_publishable_")
  ) {
    overrides.secretKeys = { default: secretKey };
  } else if (
    legacyServiceRoleKey &&
    !isPlaceholder(legacyServiceRoleKey) &&
    !legacyServiceRoleKey.startsWith("sb_publishable_")
  ) {
    overrides.secretKeys = { default: legacyServiceRoleKey };
  }
  if (jwksUrlRaw) {
    overrides.jwks = parseJwksUrl(jwksUrlRaw);
  }
  return overrides;
}

export function resolveSupabaseServerEnv() {
  const core = loadSupabaseServerCore();
  if (!core) {
    return {
      data: null,
      error: {
        code: "SDK_UNAVAILABLE",
        message: loadErrorMessage || "@supabase/server is not available",
      },
    };
  }
  return core.resolveEnv(buildEnvOverrides());
}

export function isSupabaseJwksConfigured(): boolean {
  const jwksUrlRaw = (process.env.SUPABASE_JWKS_URL || "").trim();
  if (jwksUrlRaw) {
    return parseJwksUrl(jwksUrlRaw) !== null;
  }
  const inlineJwks = (process.env.SUPABASE_JWKS || "").trim();
  return Boolean(inlineJwks && !isPlaceholder(inlineJwks));
}

export function getSupabaseServerStatus() {
  const core = loadSupabaseServerCore();
  const rawUrl = (process.env.SUPABASE_URL || "").trim();
  const rawPub = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();
  const rawSecret = (process.env.SUPABASE_SECRET_KEY || "").trim();
  const rawLegacyService = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const rawJwksUrl = (process.env.SUPABASE_JWKS_URL || "").trim();

  const hasUrl = Boolean(rawUrl && !isPlaceholder(rawUrl));
  const hasPublishableKey = Boolean(rawPub && !isPlaceholder(rawPub));
  const hasSecretKey = Boolean(
    rawSecret &&
      !isPlaceholder(rawSecret) &&
      !rawSecret.startsWith("sb_publishable_") &&
      rawSecret !== rawPub
  );
  const hasLegacyServiceRole = Boolean(
    rawLegacyService &&
      !isPlaceholder(rawLegacyService) &&
      !rawLegacyService.startsWith("sb_publishable_") &&
      rawLegacyService !== rawPub
  );
  const hasJwksUrl = Boolean(rawJwksUrl && !isPlaceholder(rawJwksUrl));
  const jwksValid = hasJwksUrl ? parseJwksUrl(rawJwksUrl) !== null : false;

  const resolved = core ? core.resolveEnv(buildEnvOverrides()) : null;

  return {
    sdkInstalled: Boolean(core),
    configured: Boolean(
      core && resolved && !resolved.error && hasUrl && (hasPublishableKey || hasSecretKey || hasLegacyServiceRole)
    ),
    hasUrl,
    hasPublishableKey,
    hasSecretKey,
    usingLegacyServiceRoleFallback: !hasSecretKey && hasLegacyServiceRole,
    hasJwksUrl,
    jwksValid,
    envReady: Boolean(resolved && !resolved.error),
    ...(resolved?.error ? { errorCode: resolved.error.code || "ENV_ERROR" } : {}),
  };
}

function extractExpressCredentials(req: Request): {
  token: string | null;
  apikey: string | null;
} {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const candidate = authHeader.slice(7).trim();
    if (candidate) token = candidate;
  }
  const rawApiKey = req.headers.apikey;
  const apikey =
    typeof rawApiKey === "string" && rawApiKey.trim()
      ? rawApiKey.trim()
      : null;
  return { token, apikey };
}

export async function verifySupabaseRequestToken(req: Request) {
  const core = loadSupabaseServerCore();
  if (!core) {
    return {
      data: null,
      error: {
        code: "SDK_UNAVAILABLE",
        message: "@supabase/server is not available",
        status: 500,
      },
    };
  }
  if (!isSupabaseJwksConfigured()) {
    return {
      data: null,
      error: {
        code: "JWKS_NOT_CONFIGURED",
        message: "SUPABASE_JWKS_URL is not configured",
        status: 500,
      },
    };
  }

  const overrides = buildEnvOverrides();
  const root = loadSupabaseServerRoot();
  const issuer =
    overrides.url && root?.fromSupabaseUrl
      ? root.fromSupabaseUrl(overrides.url)
      : undefined;

  const credentials = extractExpressCredentials(req);
  if (!credentials.token) {
    return {
      data: null,
      error: {
        code: "MISSING_CREDENTIALS",
        message: "Bearer token is missing",
        status: 401,
      },
    };
  }

  return core.verifyCredentials(credentials, {
    auth: "user",
    ...(issuer ? { issuer } : {}),
    env: overrides,
  });
}

export function createSupabaseContextClientFromRequest(req: Request): SupabaseClient | null {
  const core = loadSupabaseServerCore();
  if (!core) return null;
  const resolved = resolveSupabaseServerEnv();
  if (!resolved.data) return null;
  if (!resolved.data.publishableKeys || Object.keys(resolved.data.publishableKeys).length === 0) {
    return null;
  }
  const { token } = extractExpressCredentials(req);
  try {
    return core.createContextClient({
      auth: { token },
      env: resolved.data,
    });
  } catch {
    return null;
  }
}

export function createSupabaseAdminClientFromEnv(): SupabaseClient | null {
  const core = loadSupabaseServerCore();
  if (!core) return null;
  const resolved = resolveSupabaseServerEnv();
  if (!resolved.data) return null;
  if (!resolved.data.secretKeys || Object.keys(resolved.data.secretKeys).length === 0) {
    return null;
  }
  try {
    return core.createAdminClient({
      env: resolved.data,
    });
  } catch {
    return null;
  }
}
