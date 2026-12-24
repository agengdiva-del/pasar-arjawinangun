import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import {
  getFirestore,
  Firestore,
  doc,
  getDocFromServer,
} from "firebase/firestore";
import bundledConfig from "./firebase-applet-config.json";

export interface FirebaseResolvedConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
  source: "env" | "applet-config" | "none";
}

function isRealValue(val: unknown): val is string {
  if (typeof val !== "string") return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const upper = trimmed.toUpperCase();
  if (
    upper.includes("YOUR_") ||
    upper.includes("[YOUR") ||
    upper === "REMIXED-PROJECT-ID"
  ) {
    return false;
  }
  return true;
}

export function resolveFirebaseConfig(): FirebaseResolvedConfig {
  const envApiKey = process.env.REACT_APP_FIREBASE_API_KEY;
  const envProjectId = process.env.REACT_APP_FIREBASE_PROJECT_ID;
  const envAuthDomain = process.env.REACT_APP_FIREBASE_AUTH_DOMAIN;
  const envStorageBucket = process.env.REACT_APP_FIREBASE_STORAGE_BUCKET;
  const envMessagingSenderId = process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID;
  const envAppId = process.env.REACT_APP_FIREBASE_APP_ID;
  const envDatabaseId = process.env.REACT_APP_FIREBASE_DATABASE_ID;

  if (isRealValue(envApiKey) && isRealValue(envProjectId) && isRealValue(envAppId)) {
    return {
      apiKey: envApiKey.trim(),
      authDomain: isRealValue(envAuthDomain)
        ? envAuthDomain.trim()
        : `${envProjectId.trim()}.firebaseapp.com`,
      projectId: envProjectId.trim(),
      storageBucket: isRealValue(envStorageBucket)
        ? envStorageBucket.trim()
        : `${envProjectId.trim()}.firebasestorage.app`,
      messagingSenderId: isRealValue(envMessagingSenderId)
        ? envMessagingSenderId.trim()
        : "",
      appId: envAppId.trim(),
      firestoreDatabaseId: isRealValue(envDatabaseId)
        ? envDatabaseId.trim()
        : "(default)",
      source: "env",
    };
  }

  if (
    isRealValue(bundledConfig?.apiKey) &&
    isRealValue(bundledConfig?.projectId) &&
    isRealValue(bundledConfig?.appId) &&
    isRealValue(bundledConfig?.firestoreDatabaseId)
  ) {
    return {
      apiKey: bundledConfig.apiKey.trim(),
      authDomain: bundledConfig.authDomain.trim(),
      projectId: bundledConfig.projectId.trim(),
      storageBucket: bundledConfig.storageBucket.trim(),
      messagingSenderId: bundledConfig.messagingSenderId.trim(),
      appId: bundledConfig.appId.trim(),
      firestoreDatabaseId: bundledConfig.firestoreDatabaseId.trim(),
      source: "applet-config",
    };
  }

  return {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
    firestoreDatabaseId: "",
    source: "none",
  };
}

export const firebaseConfig = resolveFirebaseConfig();
export const isFirebaseConfigured = firebaseConfig.source !== "none";

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId,
    });
    // Explicitly pass firestoreDatabaseId — never rely on (default) for named Enterprise DBs.
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);
  } catch (err) {
    console.warn("Firebase initialization skipped — falling back to local mock.", err);
    app = null;
    db = null;
    auth = null;
  }
}

export { app, db, auth };

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type ConnectionState = "connected" | "offline" | "unconfigured" | "checking";

let startupTested = false;

export async function testConnection(): Promise<ConnectionState> {
  if (!db) return "unconfigured";
  if (startupTested) return "connected";
  startupTested = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    return "connected";
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
      return "offline";
    }
    // Missing document / permission error still confirms the server is reachable.
    return "connected";
  }
}
