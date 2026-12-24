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
  ConnectionState,
  testConnection,
  handleFirestoreError,
  OperationType,
} from "../config/firebase";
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

export interface FirebaseContextValue {
  configured: boolean;
  configSource: "env" | "applet-config" | "none";
  projectId: string;
  databaseId: string;
  authReady: boolean;
  connectionState: ConnectionState;
  firebaseUser: User | null;
  userProfile: FirestoreUserProfile | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutFirebase: () => Promise<void>;
  updateUserRole: (role: SelfRole) => Promise<void>;
  deleteFirebaseAccount: () => Promise<boolean>;
}

const defaultValue: FirebaseContextValue = {
  configured: false,
  configSource: "none",
  projectId: "",
  databaseId: "",
  authReady: true,
  connectionState: "unconfigured",
  firebaseUser: null,
  userProfile: null,
  signInWithGoogle: async () => null,
  signOutFirebase: async () => undefined,
  updateUserRole: async () => undefined,
  deleteFirebaseAccount: async () => false,
};

const FirebaseContext = createContext<FirebaseContextValue>(defaultValue);

function sanitizeShort(val: unknown, maxLen: number, fallback = ""): string {
  const s = typeof val === "string" ? val.trim() : fallback;
  return s.slice(0, maxLen);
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

async function ensureAndLoadUserProfileDoc(
  user: User
): Promise<FirestoreUserProfile | null> {
  const admin = isVerifiedAdmin(user);
  const fallbackProfile: FirestoreUserProfile = {
    uid: user.uid,
    name: sanitizeShort(
      user.displayName || user.email?.split("@")[0],
      100,
      "Warga Pasar"
    ),
    email: sanitizeShort(user.email, 160, "user@pasar.id"),
    ...(user.photoURL ? { photoURL: sanitizeShort(user.photoURL, 500) } : {}),
    role: admin ? "admin" : "buyer",
    roles: admin ? [...ALL_ROLES] : ["buyer"],
    isAdmin: admin,
    hasShop: false,
    points: 0,
  };

  if (!db || !user.emailVerified) {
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
      await setDoc(ref, newDoc);
      return fallbackProfile;
    }

    const data = snap.data() || {};
    const effectiveAdmin = admin || Boolean(data.isAdmin);
    const primaryRole: AppRole = effectiveAdmin
      ? "admin"
      : (SELF_ROLES as readonly string[]).includes(String(data.role))
      ? (data.role as AppRole)
      : "buyer";
    const roles = buildRoleSet(data.roles, primaryRole, effectiveAdmin);

    // Ensure admin or missing roles array is synced automatically in Firestore
    if (
      !Array.isArray(data.roles) ||
      typeof data.isAdmin !== "boolean" ||
      (admin && (!data.isAdmin || data.role !== "admin" || !data.roles.includes("admin")))
    ) {
      await updateDoc(ref, {
        role: primaryRole,
        roles,
        isAdmin: effectiveAdmin,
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
      ...(data.phone ? { phone: sanitizeShort(data.phone, 32) } : {}),
      role: primaryRole,
      roles,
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
      // Non-fatal fallback: keep app usable even if rules temporarily deny write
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

      if (idToken) {
        try {
          const res: any = await syncFirebaseUserApi(idToken, profile.role);
          const backendUser = res?.data;
          if (backendUser && backendUser.token) {
            const mergedPayload = {
              ...backendUser,
              photoURL: profile.photoURL,
            };
            await saveToLocalStorage("user", mergedPayload);
            dispatch(loginAuthSuccess(mergedPayload));
            return;
          }
        } catch {
          // Graceful fallback to local Firestore profile if backend sync is momentarily offline
        }
      }

      const authPayload = {
        _id: profile.uid,
        name: profile.name,
        email: profile.email,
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
        verificationMethod: "google-firebase",
        token: idToken || `firebase-${profile.uid}`,
      };
      await saveToLocalStorage("user", authPayload);
      dispatch(loginAuthSuccess(authPayload));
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
    const unsub = onAuthStateChanged(
      auth,
      async (user) => {
        setFirebaseUser(user);
        setAuthReady(true);
        if (user) {
          const profile = await ensureAndLoadUserProfileDoc(user);
          if (profile) {
            setUserProfile(profile);
            await syncProfileToRedux(user, profile);
          }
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

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (!auth) return null;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(auth, provider);
    if (result.user) {
      const profile = await ensureAndLoadUserProfileDoc(result.user);
      if (profile) {
        setUserProfile(profile);
        await syncProfileToRedux(result.user, profile);
      }
    }
    return result.user;
  }, [syncProfileToRedux]);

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
        authReady,
        connectionState,
        firebaseUser,
        userProfile,
        signInWithGoogle,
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
