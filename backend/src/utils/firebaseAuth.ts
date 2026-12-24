import https from "https";
import fs from "fs";
import path from "path";
import { decode, verify } from "jsonwebtoken";

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts: CertCache | null = null;

function resolveFirebaseProjectId(): string {
  const fromEnv = String(
    process.env.FIREBASE_PROJECT_ID ||
      process.env.REACT_APP_FIREBASE_PROJECT_ID ||
      ""
  ).trim();
  if (fromEnv) return fromEnv;

  try {
    const configPath = path.resolve(
      __dirname,
      "../../../firebase-applet-config.json"
    );
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (parsed?.projectId) return String(parsed.projectId).trim();
    }
  } catch {
    // Ignore read error
  }
  return "";
}

function fetchGoogleCerts(): Promise<Record<string, string>> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return Promise.resolve(cachedCerts.certs);
  }

  return new Promise((resolve, reject) => {
    const req = https.get(GOOGLE_CERTS_URL, { timeout: 8000 }, (res) => {
      let body = "";
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        try {
          if (res.statusCode !== 200) {
            reject(new Error(`Google cert endpoint returned ${res.statusCode}`));
            return;
          }
          const certs = JSON.parse(body) as Record<string, string>;
          const cacheControl = String(res.headers["cache-control"] || "");
          const match = cacheControl.match(/max-age=(\d+)/i);
          const ttlSec = match ? Math.max(300, Number(match[1])) : 3600;
          cachedCerts = {
            certs,
            expiresAt: Date.now() + ttlSec * 1000,
          };
          resolve(certs);
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy(new Error("Timed out fetching Google public certificates"));
    });
  });
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseToken> {
  const token = String(idToken || "").trim();
  if (!token) {
    throw new Error("Token Firebase tidak ditemukan.");
  }

  const projectId = resolveFirebaseProjectId();
  if (!projectId) {
    throw new Error("Project ID Firebase belum tersedia di server.");
  }

  const decodedFull = decode(token, { complete: true }) as {
    header?: { kid?: string; alg?: string };
  } | null;

  const kid = decodedFull?.header?.kid;
  const alg = decodedFull?.header?.alg;
  if (!kid || alg !== "RS256") {
    throw new Error("Format token Firebase tidak valid.");
  }

  const certs = await fetchGoogleCerts();
  const cert = certs[kid];
  if (!cert) {
    throw new Error("Kunci verifikasi Firebase tidak ditemukan.");
  }

  const payload = verify(token, cert, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  }) as Record<string, any>;

  const uid = String(payload.user_id || payload.sub || "").trim();
  const email = String(payload.email || "").trim().toLowerCase();
  if (!uid || !email) {
    throw new Error("Payload token Firebase tidak lengkap.");
  }

  return {
    uid,
    email,
    emailVerified: Boolean(payload.email_verified),
    name: String(payload.name || email.split("@")[0] || "Warga Pasar").trim(),
    picture: typeof payload.picture === "string" ? payload.picture : undefined,
  };
}
