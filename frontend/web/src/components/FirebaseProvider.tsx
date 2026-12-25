import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useDispatch } from "react-redux";
import {
  User,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  signOut,
  deleteUser,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  auth,
  db,
  firebaseConfig,
  isFirebaseConfigured,
  mapFirebaseAuthError,
  ConnectionState,
  testConnection,
  handleFirestoreError,
  OperationType,
} from "../config/firebase";
import {
  hasConfiguredApiEndpoint,
  isNativeApp,
  shouldSkipBackendCalls,
} from "../config/app";
import {
  loginAuthSuccess,
  logoutUser,
  clearUserProfile,
} from "../store/actions/actions";
import { clearFromLocalStorage, saveToLocalStorage } from "../utils/api-helper";
import { syncFirebaseUserApi } from "../services/api";

const ADMIN_EMAIL = "agengdiva@gmail.com";
const ALL_ROLES = ["buyer", "seller", "courier", "provider", "admin"] as const;
const SELF_ROLES = ["buyer", "seller", "courier", "provider"] as const;
const PENDING_ROLE_KEY = "pasar_arj_pending_role";

export type AppRole = typeof ALL_ROLES[number];
export type SelfRole = typeof SELF_ROLES[number];

export interface FirestoreUserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  phone?: string;
  role: AppRole;
  roles: AppRole[];
  isAdmin: boolean;
  hasShop: boolean;
  shopName?: string;
  shopType?: string;
  shopCity?: string;
  shopDescription?: string;
  points: number;
}

export interface EmailRegisterPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: SelfRole;
}

export interface FirebaseContextValue {
  configured: boolean;
  configSource: "env" | "applet-config" | "none";
  projectId: string;
  databaseId: string;
  isNativeApk: boolean;
  apiConfigured: boolean;
  authReady: boolean;
  connectionState: ConnectionState;
  firebaseUser: User | null;
  userProfile: FirestoreUserProfile | null;
  signInWithGoogle: (preferredRole?: SelfRole) => Promise<User | null>;
  registerWithEmail: (payload: EmailRegisterPayload) => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signOutFirebase: () => Promise<void>;
  updateUserRole: (role: SelfRole) => Promise<void>;
  deleteFirebaseAccount: () => Promise<boolean>;
}

const defaultValue: FirebaseContextValue = {
  configured: false,
  configSource: "none",
  projectId: "",
  databaseId: "",
  isNativeApk: false,
  apiConfigured: false,
  authReady: true,
  connectionState: "unconfigured",
  firebaseUser: null,
  userProfile: null,
  signInWithGoogle: async () => null,
  registerWithEmail: async () => {
    throw new Error("Firebase belum dikonfigurasi.");
  },
  signInWithEmail: async () => {
    throw new Error("Firebase belum dikonfigurasi.");
  },
  signOutFirebase: async () => undefined,
  updateUserRole: async () => undefined,
  deleteFirebaseAccount: async () => false,
};

const FirebaseContext = createContext<FirebaseContextValue>(defaultValue);

function sanitizeShort(val: unknown, maxLen: number, fallback = ""): string {
  const s = typeof val === "string" ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function normalizeSelfRole(val: unknown): SelfRole {
  const s = String(val || "").trim();
  if ((SELF_ROLES as readonly string[]).includes(s)) {
    return s as SelfRole;
  }
  return "buyer";
}

function isVerifiedAdmin(user: User): boolean {
  return Boolean(
    user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL
  );
}

function buildRoleSet(
  existingRoles: unknown,
  primaryRole: string,
  admin: boolean
): AppRole[] {
  const set = new Set<AppRole>(["buyer"]);
  if (Array.isArray(existingRoles)) {
    for (const r of existingRoles) {
      if ((ALL_ROLES as readonly string[]).includes(String(r))) {
        if (r === "admin" && !admin) continue;
        set.add(r as AppRole);
      }
    }
  }
  if ((SELF_ROLES as readonly string[]).includes(primaryRole)) {
    set.add(primaryRole as AppRole);
  }
  if (admin) {
    ALL_ROLES.forEach((r) => set.add(r));
  }
  return Array.from(set);
}

function detectVerificationMethod(user: User): string {
  const providers = Array.isArray(user.providerData) ? user.providerData : [];
  if (providers.some((p) => p?.providerId === "google.com")) {
    return "google-firebase";
  }
  return "email-firebase";
}

function readPendingRole(): SelfRole | undefined {
  try {
    const raw = window.sessionStorage.getItem(PENDING_ROLE_KEY);
    if (raw && (SELF_ROLES as readonly string[]).includes(raw)) {
      window.sessionStorage.removeItem(PENDING_ROLE_KEY);
      return raw as SelfRole;
    }
  } catch {
    // Ignore storage access errors in restricted WebViews
  }
  return undefined;
}

function savePendingRole(role?: SelfRole) {
  if (!role) return;
  try {
    window.sessionStorage.setItem(PENDING_ROLE_KEY, role);
  } catch {
    // Ignore storage access errors
  }
}

async function ensureAndLoadUserProfileDoc(
  user: User,
  preferredRole?: SelfRole,
  extra?: { name?: string; phone?: string }
): Promise<FirestoreUserProfile> {
  const admin = isVerifiedAdmin(user);
  const chosenSelfRole = normalizeSelfRole(preferredRole);
  const initialRole: AppRole = admin ? "admin" : chosenSelfRole;
  const initialRoles: AppRole[] = admin
    ? [...ALL_ROLES]
    : Array.from(new Set<AppRole>(["buyer", chosenSelfRole]));

  const cleanName = sanitizeShort(
    extra?.name || user.displayName || user.email?.split("@")[0],
    100,
    "Warga Pasar"
  );
  const cleanEmail = sanitizeShort(user.email, 160, "user@pasar.id").toLowerCase();
  const cleanPhone = extra?.phone
    ? sanitizeShort(extra.phone, 32)
    : undefined;

  const fallbackProfile: FirestoreUserProfile = {
    uid: user.uid,
    name: cleanName,
    email: cleanEmail,
    ...(user.photoURL ? { photoURL: sanitizeShort(user.photoURL, 500) } : {}),
    ...(cleanPhone ? { phone: cleanPhone } : {}),
    role: initialRole,
    roles: initialRoles,
    isAdmin: admin,
    hasShop: false,
    points: 0,
  };

  if (!db) {
    return fallbackProfile;
  }

  const userPath = `users/${user.uid}`;
  try {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const newDoc: Record<string, any> = {
        uid: user.uid,
        name: fallbackProfile.name,
        email: fallbackProfile.email,
        role: fallbackProfile.role,
        roles: fallbackProfile.roles,
        isAdmin: fallbackProfile.isAdmin,
        hasShop: false,
        points: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (fallbackProfile.photoURL) {
        newDoc.photoURL = fallbackProfile.photoURL;
      }
      if (fallbackProfile.phone) {
        newDoc.phone = fallbackProfile.phone;
      }
      await setDoc(ref, newDoc);
      return fallbackProfile;
    }

    const data = snap.data() || {};
    const effectiveAdmin = admin || Boolean(data.isAdmin && user.emailVerified);
    const primaryRole: AppRole = effectiveAdmin
      ? "admin"
      : (SELF_ROLES as readonly string[]).includes(String(data.role))
      ? (data.role as AppRole)
      : chosenSelfRole;
    const roles = buildRoleSet(data.roles, primaryRole, effectiveAdmin);

    const needsSync =
      !Array.isArray(data.roles) ||
      typeof data.isAdmin !== "boolean" ||
      (admin && (!data.isAdmin || data.role !== "admin" || !data.roles.includes("admin"))) ||
      (preferredRole &&
        !effectiveAdmin &&
        !data.roles.includes(preferredRole));

    if (needsSync) {
      const nextRoles =
        preferredRole && !effectiveAdmin
          ? buildRoleSet(roles, preferredRole, false)
          : roles;
      await updateDoc(ref, {
        role: effectiveAdmin ? "admin" : preferredRole || primaryRole,
        roles: nextRoles,
        isAdmin: effectiveAdmin,
        ...(cleanPhone && !data.phone ? { phone: cleanPhone } : {}),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: user.uid,
      name: sanitizeShort(data.name || fallbackProfile.name, 100, "Warga Pasar"),
      email: sanitizeShort(data.email || fallbackProfile.email, 160, "user@pasar.id"),
      ...(data.photoURL || fallbackProfile.photoURL
        ? { photoURL: sanitizeShort(data.photoURL || fallbackProfile.photoURL, 500) }
        : {}),
      ...(data.phone || cleanPhone
        ? { phone: sanitizeShort(data.phone || cleanPhone, 32) }
        : {}),
      role: effectiveAdmin ? "admin" : preferredRole && !data.role ? preferredRole : primaryRole,
      roles:
        preferredRole && !effectiveAdmin
          ? buildRoleSet(roles, preferredRole, false)
          : roles,
      isAdmin: effectiveAdmin,
      hasShop: Boolean(data.hasShop),
      ...(data.shopName ? { shopName: sanitizeShort(data.shopName, 60) } : {}),
      ...(data.shopType ? { shopType: sanitizeShort(data.shopType, 40) } : {}),
      ...(data.shopCity ? { shopCity: sanitizeShort(data.shopCity, 80) } : {}),
      ...(data.shopDescription
        ? { shopDescription: sanitizeShort(data.shopDescription, 500) }
        : {}),
      points: Number(data.points || 0),
    };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    } catch {
      // Non-fatal fallback: keep Auth session usable even if network/rules temporarily fail
    }
    return fallbackProfile;
  }
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useDispatch();
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured || !auth);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<FirestoreUserProfile | null>(
    null
  );
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    isFirebaseConfigured && db ? "checking" : "unconfigured"
  );

  const syncProfileToRedux = useCallback(
    async (user: User, profile: FirestoreUserProfile) => {
      let idToken = "";
      try {
        idToken = await user.getIdToken();
      } catch {
        idToken = "";
      }

      const authPayload = {
        _id: profile.uid,
        name: profile.name,
        email: profile.email,
        photoURL: profile.photoURL,
        isAdmin: profile.isAdmin,
        role: profile.role,
        roles: profile.roles,
        hasShop: profile.hasShop,
        shopId: profile.hasShop ? `shop-${profile.uid.slice(0, 12)}` : undefined,
        shopName: profile.shopName || "",
        shopDescription: profile.shopDescription || "",
        shopCity: profile.shopCity || "Arjawinangun, Kab. Cirebon",
        shopType: profile.shopType || undefined,
        phone: profile.phone,
        isVerified: Boolean(user.emailVerified),
        verificationMethod: detectVerificationMethod(user),
        token: idToken || `firebase-${profile.uid}`,
      };

      // Immediately commit Firestore-backed session so signup/login never hangs on backend
      await saveToLocalStorage("user", authPayload);
      dispatch(loginAuthSuccess(authPayload));

      // Optionally exchange Firebase ID token for a backend JWT in the background
      // (skipped automatically on Capacitor APK builds without a remote API URL).
      if (idToken && !shouldSkipBackendCalls()) {
        syncFirebaseUserApi(idToken, profile.role)
          .then(async (res: any) => {
            const backendUser = res?.data;
            if (backendUser && backendUser.token) {
              const mergedPayload = {
                ...backendUser,
                photoURL: profile.photoURL || backendUser.photoURL,
                phone: backendUser.phone || profile.phone,
              };
              await saveToLocalStorage("user", mergedPayload);
              dispatch(loginAuthSuccess(mergedPayload));
            }
          })
          .catch(() => {
            // Non-fatal: keep Firestore session active if backend returns 502/503/timeout
          });
      }
    },
    [dispatch]
  );

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured || !db) {
      setConnectionState("unconfigured");
      return;
    }
    testConnection().then((state) => {
      if (active) setConnectionState(state);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    // Complete pending redirect sign-in on Capacitor/WebView environments
    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          const pendingRole = readPendingRole();
          const profile = await ensureAndLoadUserProfileDoc(
            result.user,
            pendingRole
          );
          setFirebaseUser(result.user);
          setUserProfile(profile);
          await syncProfileToRedux(result.user, profile);
        }
      })
      .catch((err) => {
        console.warn("Google redirect sign-in error:", mapFirebaseAuthError(err));
      });

    const unsub = onAuthStateChanged(
      auth,
      async (user) => {
        setFirebaseUser(user);
        setAuthReady(true);
        if (user) {
          const pendingRole = readPendingRole();
          const profile = await ensureAndLoadUserProfileDoc(user, pendingRole);
          setUserProfile(profile);
          await syncProfileToRedux(user, profile);
        } else {
          setUserProfile(null);
        }
      },
      () => {
        setAuthReady(true);
      }
    );
    return unsub;
  }, [syncProfileToRedux]);

  const signInWithGoogle = useCallback(
    async (preferredRole?: SelfRole): Promise<User | null> => {
      if (!auth) {
        throw new Error(
          "Firebase Auth belum terkonfigurasi. Periksa kunci REACT_APP_FIREBASE_* Anda."
        );
      }
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      if (preferredRole) {
        savePendingRole(preferredRole);
      }

      try {
        const result = await signInWithPopup(auth, provider);
        if (result.user) {
          readPendingRole();
          const profile = await ensureAndLoadUserProfileDoc(
            result.user,
            preferredRole
          );
          setFirebaseUser(result.user);
          setUserProfile(profile);
          await syncProfileToRedux(result.user, profile);
        }
        return result.user;
      } catch (err: any) {
        const code = String(err?.code || "").toLowerCase();
        // WebView / mobile browsers often block popups — fall back to redirect flow
        if (
          code === "auth/popup-blocked" ||
          code === "auth/operation-not-supported-in-this-environment"
        ) {
          await signInWithRedirect(auth, provider);
          return null;
        }
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [syncProfileToRedux]
  );

  const registerWithEmail = useCallback(
    async ({ name, email, phone, password, role }: EmailRegisterPayload): Promise<User> => {
      if (!auth) {
        throw new Error(
          "Firebase Auth belum terkonfigurasi. Periksa kunci REACT_APP_FIREBASE_* Anda."
        );
      }
      try {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        const user = cred.user;
        try {
          await updateProfile(user, { displayName: cleanName });
        } catch {
          // Display name update is best-effort
        }
        sendEmailVerification(user).catch(() => undefined);

        const profile = await ensureAndLoadUserProfileDoc(user, role, {
          name: cleanName,
          phone,
        });
        setFirebaseUser(user);
        setUserProfile(profile);
        await syncProfileToRedux(user, profile);
        return user;
      } catch (err: any) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [syncProfileToRedux]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User> => {
      if (!auth) {
        throw new Error(
          "Firebase Auth belum terkonfigurasi. Periksa kunci REACT_APP_FIREBASE_* Anda."
        );
      }
      try {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );
        const user = cred.user;
        const profile = await ensureAndLoadUserProfileDoc(user);
        setFirebaseUser(user);
        setUserProfile(profile);
        await syncProfileToRedux(user, profile);
        return user;
      } catch (err: any) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [syncProfileToRedux]
  );

  const signOutFirebase = useCallback(async (): Promise<void> => {
    if (auth) {
      await signOut(auth);
    }
    setUserProfile(null);
    await clearFromLocalStorage("user");
    dispatch(logoutUser());
    dispatch(clearUserProfile());
  }, [dispatch]);

  const updateUserRole = useCallback(
    async (role: SelfRole): Promise<void> => {
      if (!db || !firebaseUser || !userProfile) return;
      const nextRoles = buildRoleSet(
        userProfile.roles,
        role,
        userProfile.isAdmin
      );
      const path = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, "users", firebaseUser.uid), {
          role: userProfile.isAdmin ? "admin" : role,
          roles: nextRoles,
          updatedAt: serverTimestamp(),
        });
        const updated: FirestoreUserProfile = {
          ...userProfile,
          role: userProfile.isAdmin ? "admin" : role,
          roles: nextRoles,
        };
        setUserProfile(updated);
        await syncProfileToRedux(firebaseUser, updated);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [firebaseUser, userProfile, syncProfileToRedux]
  );

  const deleteFirebaseAccount = useCallback(async (): Promise<boolean> => {
    if (!auth?.currentUser) return false;
    const current = auth.currentUser;
    const uid = current.uid;
    if (db) {
      try {
        await deleteDoc(doc(db, "loyalty", uid));
      } catch {
        // Ignore if loyalty doc does not exist yet
      }
      try {
        await deleteDoc(doc(db, "users", uid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      }
    }
    await deleteUser(current);
    setUserProfile(null);
    await clearFromLocalStorage("user");
    dispatch(logoutUser());
    dispatch(clearUserProfile());
    return true;
  }, [dispatch]);

  return (
    <FirebaseContext.Provider
      value={{
        configured: isFirebaseConfigured && Boolean(db),
        configSource: firebaseConfig.source,
        projectId: firebaseConfig.projectId,
        databaseId: firebaseConfig.firestoreDatabaseId,
        isNativeApk: isNativeApp(),
        apiConfigured: hasConfiguredApiEndpoint(),
        authReady,
        connectionState,
        firebaseUser,
        userProfile,
        signInWithGoogle,
        registerWithEmail,
        signInWithEmail,
        signOutFirebase,
        updateUserRole,
        deleteFirebaseAccount,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}
