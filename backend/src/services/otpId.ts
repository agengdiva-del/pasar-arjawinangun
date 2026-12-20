import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  APIError,
  type Channel,
  Channels,
  ErrorCodes,
  InvalidSignatureError,
  OtpIdClient,
  StaleTimestampError,
  UnexpectedEventError,
  type Verification,
  parseVerifiedEvent,
} from "@otp-id/sdk";

export type OtpChannel = Channel;

export const SUPPORTED_OTP_CHANNELS: OtpChannel[] = [
  Channels.WhatsApp,
  Channels.Sms,
  Channels.Email,
  Channels.WhatsAppInbound,
  Channels.Misscall,
  Channels.Voice,
];

const PHONE_CHANNELS = new Set<OtpChannel>([
  Channels.WhatsApp,
  Channels.Sms,
  Channels.Misscall,
  Channels.Voice,
  Channels.WhatsAppInbound,
]);

const LOW_BALANCE_THRESHOLD = 5000;
const SESSION_TTL_FALLBACK_MS = 15 * 60 * 1000;
const MAX_STORED_SESSIONS = 500;

export interface StoredOtpSession {
  otp_id: string;
  external_id: string;
  channel: OtpChannel;
  destination: string;
  status: string;
  expires_at: string;
  price: number;
  last_balance?: number;
  verified: boolean;
  verified_at?: string;
  consumed: boolean;
  verification?: Verification;
  failure?: { code: string; message: string };
  created_at: string;
}

const DATA_DIR = path.resolve(__dirname, "../../.data");
const SESSIONS_FILE = path.join(DATA_DIR, "otp_sessions.json");

const sessions = new Map<string, StoredOtpSession>();
const externalIdIndex = new Map<string, string>();
const webhookProcessedIds = new Set<string>();

function loadSessionsFromDisk(): void {
  try {
    if (!fs.existsSync(SESSIONS_FILE)) return;
    const raw = fs.readFileSync(SESSIONS_FILE, "utf8");
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.sessions)) {
      for (const s of parsed.sessions as StoredOtpSession[]) {
        if (s && s.otp_id) {
          sessions.set(s.otp_id, s);
          if (s.external_id) externalIdIndex.set(s.external_id, s.otp_id);
          if (s.verified) webhookProcessedIds.add(s.otp_id);
        }
      }
    }
  } catch {
    // Non-fatal: start fresh in memory
  }
}

function pruneSessions(): void {
  if (sessions.size <= MAX_STORED_SESSIONS) return;
  const now = Date.now();
  const entries = Array.from(sessions.values()).sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  );
  for (const s of entries) {
    if (sessions.size <= MAX_STORED_SESSIONS) break;
    const age = now - new Date(s.created_at).getTime();
    if (s.consumed || age > SESSION_TTL_FALLBACK_MS * 4) {
      sessions.delete(s.otp_id);
      if (s.external_id) externalIdIndex.delete(s.external_id);
    }
  }
}

function persistSessionsToDisk(): void {
  try {
    pruneSessions();
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(
      SESSIONS_FILE,
      JSON.stringify({ sessions: Array.from(sessions.values()) }, null, 2),
      "utf8"
    );
  } catch {
    // Non-fatal in read-only environments
  }
}

loadSessionsFromDisk();

export function getOtpIdApiKey(): string {
  return String(process.env.OTP_ID_API_KEY || "").trim();
}

export function getOtpIdWebhookSecret(): string {
  return String(process.env.OTP_ID_WEBHOOK_SECRET || "").trim();
}

export function getOtpIdBrand(): string {
  return String(process.env.OTP_ID_BRAND || "Pasar Arjawinangun").trim();
}

export function isOtpIdConfigured(): boolean {
  return getOtpIdApiKey().length > 0;
}

function createOtpClient(): OtpIdClient {
  const apiKey = getOtpIdApiKey();
  if (!apiKey) {
    throw new OtpServiceError(
      503,
      "OTP_NOT_CONFIGURED",
      "Layanan OTP.ID belum dikonfigurasi. Atur OTP_ID_API_KEY di environment server."
    );
  }
  return new OtpIdClient(apiKey, {
    timeoutMs: 15_000,
  });
}

export class OtpServiceError extends Error {
  readonly httpStatus: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    httpStatus: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
    this.details = details;
  }
}

export function normalizePhoneE164Digits(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) {
    return digits.slice(2);
  }
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidE164Digits(digits: string): boolean {
  return /^[1-9][0-9]{9,14}$/.test(digits);
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
}

export function isValidOtpChannel(raw: string): raw is OtpChannel {
  return SUPPORTED_OTP_CHANNELS.includes(raw as OtpChannel);
}

export function maskDestination(destination: string, channel: OtpChannel): string {
  if (!destination) return "";
  if (channel === Channels.Email) {
    const [local, domain] = destination.split("@");
    if (!domain) return "***";
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}***@${domain}`;
  }
  if (destination.length <= 6) return "***";
  return `${destination.slice(0, 4)}****${destination.slice(-3)}`;
}

export function buildExternalId(purpose = "signup"): string {
  return `${purpose}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
}

export function mapOtpIdError(err: unknown): OtpServiceError {
  if (err instanceof OtpServiceError) return err;

  if (err instanceof APIError) {
    switch (err.code) {
      case ErrorCodes.INSUFFICIENT_BALANCE:
        return new OtpServiceError(
          402,
          ErrorCodes.INSUFFICIENT_BALANCE,
          "Saldo kredit OTP.ID tidak mencukupi. Hubungi admin untuk melakukan top-up saldo sebelum mengirim OTP.",
          { lowBalance: true }
        );
      case ErrorCodes.RATE_LIMITED:
        return new OtpServiceError(
          429,
          ErrorCodes.RATE_LIMITED,
          "Terlalu banyak permintaan OTP dalam waktu singkat. Coba lagi beberapa detik."
        );
      case ErrorCodes.DESTINATION_RATE_LIMITED:
        return new OtpServiceError(
          429,
          ErrorCodes.DESTINATION_RATE_LIMITED,
          "Batas pengiriman OTP ke nomor/email ini telah tercapai. Silakan tunggu beberapa menit."
        );
      case ErrorCodes.INVALID_NUMBER:
        return new OtpServiceError(
          400,
          ErrorCodes.INVALID_NUMBER,
          "Format nomor telepon atau tujuan tidak valid. Gunakan nomor aktif (contoh: 081234567890)."
        );
      case ErrorCodes.UNAUTHORIZED:
        return new OtpServiceError(
          401,
          ErrorCodes.UNAUTHORIZED,
          "Kunci API OTP.ID tidak valid atau tidak memiliki izin. Periksa OTP_ID_API_KEY di server."
        );
      case ErrorCodes.OTP_EXPIRED:
        return new OtpServiceError(
          422,
          ErrorCodes.OTP_EXPIRED,
          "Kode OTP telah kedaluwarsa. Silakan minta kode OTP baru."
        );
      case ErrorCodes.TOO_MANY_ATTEMPTS:
        return new OtpServiceError(
          422,
          ErrorCodes.TOO_MANY_ATTEMPTS,
          "Terlalu banyak percobaan kode salah. Minta kode OTP baru untuk melanjutkan."
        );
      case ErrorCodes.ALREADY_USED:
        return new OtpServiceError(
          422,
          ErrorCodes.ALREADY_USED,
          "Kode OTP ini sudah pernah digunakan. Silakan minta kode baru bila diperlukan."
        );
      case ErrorCodes.OTP_NOT_FOUND:
        return new OtpServiceError(
          404,
          ErrorCodes.OTP_NOT_FOUND,
          "Transaksi OTP tidak ditemukan. Silakan kirim ulang kode OTP."
        );
      case ErrorCodes.CHANNEL_UNAVAILABLE:
        return new OtpServiceError(
          503,
          ErrorCodes.CHANNEL_UNAVAILABLE,
          "Saluran OTP yang dipilih sedang tidak tersedia. Coba saluran lain."
        );
      case ErrorCodes.INVALID_CHANNEL:
      case ErrorCodes.VALIDATION_ERROR:
        return new OtpServiceError(
          400,
          err.code,
          err.message || "Data permintaan OTP tidak valid."
        );
      case ErrorCodes.DUPLICATE_EXTERNAL_ID:
        return new OtpServiceError(
          409,
          ErrorCodes.DUPLICATE_EXTERNAL_ID,
          "Permintaan OTP dengan ID yang sama sudah diproses.",
          err.details
        );
      default:
        return new OtpServiceError(
          err.httpStatus >= 400 && err.httpStatus < 600 ? err.httpStatus : 502,
          err.code || "OTP_PROVIDER_ERROR",
          err.message || "Gagal memproses permintaan OTP."
        );
    }
  }

  if (err instanceof TypeError) {
    return new OtpServiceError(400, "VALIDATION_ERROR", err.message);
  }

  const msg = err instanceof Error ? err.message : "Gagal menghubungi layanan OTP.ID.";
  return new OtpServiceError(502, "OTP_PROVIDER_ERROR", msg);
}

export function sanitizeSessionForClient(session: StoredOtpSession) {
  const isInbound = session.channel === Channels.WhatsAppInbound;
  return {
    otp_id: session.otp_id,
    external_id: session.external_id,
    channel: session.channel,
    destination_masked: maskDestination(session.destination, session.channel),
    status: session.status,
    expires_at: session.expires_at,
    verified: session.verified,
    verified_at: session.verified_at || "",
    billing_note: isInbound
      ? "Saldo hanya terpotong apabila verifikasi WhatsApp Inbound berhasil."
      : undefined,
    low_balance:
      typeof session.last_balance === "number" &&
      session.last_balance < LOW_BALANCE_THRESHOLD,
    verification: session.verification,
    failure: session.failure,
  };
}

export async function requestOtpViaOtpId(params: {
  channel: OtpChannel;
  destination?: string;
  externalId?: string;
  brand?: string;
}): Promise<ReturnType<typeof sanitizeSessionForClient>> {
  const channel = params.channel;
  let normalizedDestination = "";

  if (channel === Channels.Email) {
    normalizedDestination = String(params.destination || "").trim().toLowerCase();
    if (!isValidEmail(normalizedDestination)) {
      throw new OtpServiceError(
        400,
        "INVALID_EMAIL",
        "Format alamat email tidak valid."
      );
    }
  } else if (channel === Channels.WhatsAppInbound) {
    if (params.destination && String(params.destination).trim()) {
      normalizedDestination = normalizePhoneE164Digits(params.destination);
      if (!isValidE164Digits(normalizedDestination)) {
        throw new OtpServiceError(
          400,
          ErrorCodes.INVALID_NUMBER,
          "Format nomor WhatsApp tidak valid (contoh: 081234567890)."
        );
      }
    }
  } else if (PHONE_CHANNELS.has(channel)) {
    normalizedDestination = normalizePhoneE164Digits(params.destination || "");
    if (!isValidE164Digits(normalizedDestination)) {
      throw new OtpServiceError(
        400,
        ErrorCodes.INVALID_NUMBER,
        "Format nomor telepon tidak valid. Gunakan nomor aktif (contoh: 081234567890)."
      );
    }
  }

  const externalId =
    params.externalId && String(params.externalId).trim().length >= 4
      ? String(params.externalId).trim().slice(0, 100)
      : buildExternalId("signup");

  const brand = String(params.brand || getOtpIdBrand()).trim() || "Pasar Arjawinangun";

  // Return stored session idempotently if client retries the same external_id
  const cachedOtpId = externalIdIndex.get(externalId);
  if (cachedOtpId) {
    const cached = sessions.get(cachedOtpId);
    if (cached && !cached.consumed && cached.status !== "failed") {
      return sanitizeSessionForClient(cached);
    }
  }

  const client = createOtpClient();

  try {
    const res = await client.requestOtp({
      channel,
      ...(normalizedDestination ? { destination: normalizedDestination } : {}),
      brand,
      external_id: externalId,
    });

    const session: StoredOtpSession = {
      otp_id: res.otp_id,
      external_id: externalId,
      channel: res.channel,
      destination: normalizedDestination || res.number || "",
      status: res.status,
      expires_at: res.expires_at,
      price: Number(res.price || 0),
      last_balance:
        typeof res.last_balance === "number" ? res.last_balance : undefined,
      verified: res.status === "verified",
      consumed: false,
      verification: res.verification,
      failure: res.failure
        ? { code: String(res.failure.code), message: res.failure.message }
        : undefined,
      created_at: new Date().toISOString(),
    };

    sessions.set(session.otp_id, session);
    externalIdIndex.set(externalId, session.otp_id);
    persistSessionsToDisk();

    if (typeof res.last_balance === "number" && res.last_balance < LOW_BALANCE_THRESHOLD) {
      console.warn(
        `[OTP.ID] Peringatan saldo kredit menipis: Rp ${res.last_balance}`
      );
    }

    if (res.status === "failed") {
      throw new OtpServiceError(
        422,
        String(res.failure?.code || "DELIVERY_FAILED"),
        res.failure?.message || "Pengiriman OTP gagal. Silakan coba saluran lain.",
        { otp_id: res.otp_id, status: "failed" }
      );
    }

    return sanitizeSessionForClient(session);
  } catch (err) {
    if (
      err instanceof APIError &&
      err.code === ErrorCodes.DUPLICATE_EXTERNAL_ID &&
      typeof err.details?.existing_otp_id === "string"
    ) {
      const existingOtpId = err.details.existing_otp_id;
      const existing = sessions.get(existingOtpId);
      if (existing) {
        return sanitizeSessionForClient(existing);
      }
      return getOtpStatusViaOtpId(existingOtpId);
    }
    throw mapOtpIdError(err);
  }
}

export async function getOtpStatusViaOtpId(
  otpId: string
): Promise<ReturnType<typeof sanitizeSessionForClient>> {
  const cleanId = String(otpId || "").trim();
  if (!cleanId) {
    throw new OtpServiceError(400, "VALIDATION_ERROR", "otp_id wajib diisi.");
  }

  const client = createOtpClient();
  try {
    const status = await client.otpStatus(cleanId);
    const existing = sessions.get(cleanId);
    const updated: StoredOtpSession = {
      otp_id: status.otp_id,
      external_id: existing?.external_id || "",
      channel: status.channel,
      destination: existing?.destination || status.number || "",
      status: status.status,
      expires_at: status.expires_at,
      price: Number(status.price || existing?.price || 0),
      last_balance: existing?.last_balance,
      verified: status.status === "verified" || Boolean(existing?.verified),
      verified_at: status.verified_at || existing?.verified_at,
      consumed: Boolean(existing?.consumed),
      verification: status.verification ?? existing?.verification,
      failure: status.failure
        ? { code: String(status.failure.code), message: status.failure.message }
        : existing?.failure,
      created_at: existing?.created_at || new Date().toISOString(),
    };

    sessions.set(cleanId, updated);
    if (updated.external_id) {
      externalIdIndex.set(updated.external_id, cleanId);
    }
    persistSessionsToDisk();

    return sanitizeSessionForClient(updated);
  } catch (err) {
    throw mapOtpIdError(err);
  }
}

export async function verifyOtpViaOtpId(params: {
  otpId: string;
  code?: string;
  expectedDestination?: string;
  expectedChannel?: OtpChannel;
}): Promise<{
  otp_id: string;
  verified: boolean;
  reason: string;
  channel: OtpChannel;
  destination: string;
}> {
  const cleanOtpId = String(params.otpId || "").trim();
  if (!cleanOtpId) {
    throw new OtpServiceError(
      400,
      "VALIDATION_ERROR",
      "otp_id wajib disertakan untuk verifikasi."
    );
  }

  const session = sessions.get(cleanOtpId);
  if (!session) {
    throw new OtpServiceError(
      404,
      ErrorCodes.OTP_NOT_FOUND,
      "Sesi OTP tidak ditemukan. Silakan minta kode OTP baru."
    );
  }

  if (session.consumed) {
    throw new OtpServiceError(
      422,
      ErrorCodes.ALREADY_USED,
      "Transaksi OTP ini sudah digunakan untuk pendaftaran sebelumnya."
    );
  }

  if (params.expectedChannel && session.channel !== params.expectedChannel) {
    throw new OtpServiceError(
      400,
      "VALIDATION_ERROR",
      "Saluran verifikasi tidak sesuai dengan sesi OTP."
    );
  }

  if (params.expectedDestination && session.destination) {
    const normalizedExpected =
      session.channel === Channels.Email
        ? String(params.expectedDestination).trim().toLowerCase()
        : normalizePhoneE164Digits(params.expectedDestination);
    if (normalizedExpected && normalizedExpected !== session.destination) {
      throw new OtpServiceError(
        400,
        "VALIDATION_ERROR",
        "Nomor telepon atau email tidak sesuai dengan tujuan OTP."
      );
    }
  }

  // whatsapp_inbound: never call verifyOtp — check webhook state or poll status
  if (session.channel === Channels.WhatsAppInbound) {
    if (session.verified || session.status === "verified") {
      return {
        otp_id: session.otp_id,
        verified: true,
        reason: "",
        channel: session.channel,
        destination: session.destination,
      };
    }

    const latest = await getOtpStatusViaOtpId(cleanOtpId);
    if (latest.verified || latest.status === "verified") {
      const refreshed = sessions.get(cleanOtpId);
      return {
        otp_id: session.otp_id,
        verified: true,
        reason: "",
        channel: session.channel,
        destination: refreshed?.destination || session.destination,
      };
    }
    if (latest.status === "expired") {
      throw new OtpServiceError(
        422,
        ErrorCodes.OTP_EXPIRED,
        "Sesi WhatsApp Inbound telah kedaluwarsa. Silakan buat tautan baru."
      );
    }
    return {
      otp_id: session.otp_id,
      verified: false,
      reason: "waiting",
      channel: session.channel,
      destination: session.destination,
    };
  }

  // If already verified (e.g. standalone verify step before final submit or via webhook)
  if (session.verified) {
    return {
      otp_id: session.otp_id,
      verified: true,
      reason: "",
      channel: session.channel,
      destination: session.destination,
    };
  }

  const cleanCode = String(params.code || "").replace(/\s+/g, "");
  if (!cleanCode || !/^[0-9]{4,8}$/.test(cleanCode)) {
    throw new OtpServiceError(
      400,
      "VALIDATION_ERROR",
      "Masukkan kode OTP berupa 4–8 digit angka."
    );
  }

  const client = createOtpClient();
  try {
    const result = await client.verifyOtp(cleanOtpId, cleanCode);

    // Branch strictly on result.verified (HTTP 200 with verified: false is a mismatch, not an error)
    if (result.verified) {
      session.verified = true;
      session.status = "verified";
      session.verified_at = new Date().toISOString();
      sessions.set(cleanOtpId, session);
      persistSessionsToDisk();
    }

    return {
      otp_id: result.otp_id,
      verified: Boolean(result.verified),
      reason: result.reason || (result.verified ? "" : "mismatch"),
      channel: session.channel,
      destination: session.destination,
    };
  } catch (err) {
    throw mapOtpIdError(err);
  }
}

export function consumeVerifiedOtp(otpId: string): void {
  const session = sessions.get(String(otpId || "").trim());
  if (!session) return;
  session.consumed = true;
  sessions.set(session.otp_id, session);
  persistSessionsToDisk();
}

export function processOtpIdWebhook(params: {
  rawBody: Buffer | string;
  timestamp: string;
  signature: string;
}): { duplicate: boolean; otp_id: string; external_id: string } {
  const secret = getOtpIdWebhookSecret();
  if (!secret) {
    throw new OtpServiceError(
      503,
      "WEBHOOK_NOT_CONFIGURED",
      "OTP_ID_WEBHOOK_SECRET belum dikonfigurasi di server."
    );
  }

  const rawString = Buffer.isBuffer(params.rawBody)
    ? params.rawBody.toString("utf8")
    : String(params.rawBody || "");

  try {
    const event = parseVerifiedEvent(
      secret,
      String(params.timestamp || ""),
      String(params.signature || ""),
      rawString
    );

    if (webhookProcessedIds.has(event.otp_id)) {
      return {
        duplicate: true,
        otp_id: event.otp_id,
        external_id: event.external_id,
      };
    }

    webhookProcessedIds.add(event.otp_id);
    const existing = sessions.get(event.otp_id);
    if (existing) {
      existing.verified = true;
      existing.status = "verified";
      existing.verified_at = event.verified_at || new Date().toISOString();
      sessions.set(event.otp_id, existing);
    } else {
      const created: StoredOtpSession = {
        otp_id: event.otp_id,
        external_id: event.external_id || "",
        channel: event.channel,
        destination: event.number || "",
        status: "verified",
        expires_at: "",
        price: 0,
        verified: true,
        verified_at: event.verified_at || new Date().toISOString(),
        consumed: false,
        created_at: new Date().toISOString(),
      };
      sessions.set(event.otp_id, created);
      if (created.external_id) {
        externalIdIndex.set(created.external_id, event.otp_id);
      }
    }
    persistSessionsToDisk();

    return {
      duplicate: false,
      otp_id: event.otp_id,
      external_id: event.external_id,
    };
  } catch (err) {
    if (err instanceof InvalidSignatureError) {
      throw new OtpServiceError(401, "INVALID_SIGNATURE", "Tanda tangan webhook tidak valid.");
    }
    if (err instanceof StaleTimestampError) {
      throw new OtpServiceError(401, "STALE_TIMESTAMP", "Timestamp webhook berada di luar toleransi.");
    }
    if (err instanceof UnexpectedEventError) {
      throw new OtpServiceError(400, "UNEXPECTED_EVENT", "Event webhook tidak dikenali.");
    }
    throw mapOtpIdError(err);
  }
}
