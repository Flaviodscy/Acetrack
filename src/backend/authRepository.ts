import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from "./firebaseClient";
import { safeRandomId } from "../lib/safeId";
import type { ActionCodeSettings, User } from "firebase/auth";

const LOCAL_USER_KEY = "acetrack:local-user-id";
const AUTH_STATE_TIMEOUT_MS = 1600;
const FIREBASE_AUTH_TIMEOUT_MS = 12000;

export type AppUser = {
  email?: string | null;
  emailVerified?: boolean;
  id: string;
  isAnonymous: boolean;
  mode: "firebase" | "local";
};

function mapFirebaseUser(user: User): AppUser {
  return {
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    id: user.uid,
    isAnonymous: user.isAnonymous,
    mode: "firebase"
  };
}

function getPublicAuthReturnUrl(): string {
  if (typeof window === "undefined") return "https://acetrack-skln.vercel.app/account";
  const { origin, hostname } = window.location;
  if (/^acetrack-skln-[a-z0-9-]+-flavios-projects-[a-z0-9]+\.vercel\.app$/i.test(hostname)) {
    return "https://acetrack-skln.vercel.app/account";
  }
  return `${origin}/account`;
}

function getActionCodeSettings(): ActionCodeSettings {
  return {
    url: getPublicAuthReturnUrl(),
    handleCodeInApp: false
  };
}

async function trySendBrandedAuthEmail(type: "reset" | "verify", email: string): Promise<boolean> {
  if (typeof fetch === "undefined") return false;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (type === "verify") {
      const auth = await getFirebaseAuth();
      const idToken = await auth?.currentUser?.getIdToken().catch(() => undefined);
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }
    const res = await fetch("/api/auth-email", {
      method: "POST",
      headers,
      body: JSON.stringify({
        type,
        email: normalizeEmail(email)
      })
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { delivered?: boolean };
    return Boolean(data?.delivered);
  } catch {
    return false;
  }
}

export async function getSignedInAppUser(): Promise<AppUser | undefined> {
  if (!isFirebaseConfigured()) return undefined;

  const auth = await getFirebaseAuth();
  if (!auth) return undefined;
  if (auth.currentUser) {
    return mapFirebaseUser(auth.currentUser);
  }

  const { onAuthStateChanged } = await import("firebase/auth");
  return new Promise((resolve) => {
    let isResolved = false;
    let timeoutId: number;
    let unsubscribe = () => {};
    const finish = (user: User | null) => {
      if (isResolved) return;
      isResolved = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      unsubscribe();
      resolve(user ? mapFirebaseUser(user) : undefined);
    };

    unsubscribe = onAuthStateChanged(auth, (user) => {
      finish(user);
    });
    timeoutId = window.setTimeout(() => finish(auth.currentUser), AUTH_STATE_TIMEOUT_MS);
  });
}

export async function subscribeToAppAuthState(
  onChange: (appUser: AppUser | undefined) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirebaseConfigured()) {
    onChange(undefined);
    return () => {};
  }

  const auth = await getFirebaseAuth();
  if (!auth) {
    onChange(undefined);
    return () => {};
  }

  const { onAuthStateChanged } = await import("firebase/auth");
  return onAuthStateChanged(
    auth,
    (user) => onChange(user ? mapFirebaseUser(user) : undefined),
    (error) => onError?.(error)
  );
}

export async function getCurrentAppUser(): Promise<AppUser> {
  if (!isFirebaseConfigured()) {
    return getLocalUser();
  }

  const auth = await getFirebaseAuth();
  if (!auth) return getLocalUser();

  if (auth.currentUser) {
    return mapFirebaseUser(auth.currentUser);
  }

  try {
    const { signInAnonymously } = await import("firebase/auth");
    const credential = await withAuthTimeout(signInAnonymously(auth), "Guest session");
    return mapFirebaseUser(credential.user);
  } catch (error) {
    console.warn("Firebase auth failed, falling back to local user.", error);
    return getLocalUser();
  }
}

export async function createEmailAccount(email: string, password: string): Promise<AppUser> {
  const auth = await getFirebaseAuth();
  if (!auth) return getLocalUser();

  const { createUserWithEmailAndPassword, EmailAuthProvider, linkWithCredential, sendEmailVerification } =
    await import("firebase/auth");
  const normalizedEmail = normalizeEmail(email);
  const emailCredential = EmailAuthProvider.credential(normalizedEmail, password);
  const credential = auth.currentUser?.isAnonymous
    ? await withAuthTimeout(linkWithCredential(auth.currentUser, emailCredential), "Account upgrade")
    : await withAuthTimeout(createUserWithEmailAndPassword(auth, normalizedEmail, password), "Account creation");

  // Send verification email automatically (prefer branded sender, fall back to Firebase)
  if (!credential.user.emailVerified && credential.user.email) {
    const brandedSent = await trySendBrandedAuthEmail("verify", credential.user.email);
    if (!brandedSent) {
      await sendEmailVerification(credential.user, getActionCodeSettings()).catch(async (err) => {
        const code = typeof err === "object" && err && "code" in err ? String((err as { code?: string }).code) : "";
        if (code === "auth/unauthorized-continue-uri" || code === "auth/invalid-continue-uri") {
          await sendEmailVerification(credential.user).catch(() => undefined);
          return;
        }
        console.warn("Could not send initial verification email:", err);
      });
    }
  }

  return mapFirebaseUser(credential.user);
}

export async function resendVerificationEmail(): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth?.currentUser) {
    throw new Error("Sign in to a registered account first.");
  }
  const userEmail = auth.currentUser.email;
  if (userEmail) {
    const brandedSent = await trySendBrandedAuthEmail("verify", userEmail);
    if (brandedSent) return;
  }
  const { sendEmailVerification } = await import("firebase/auth");
  await withAuthTimeout(sendEmailVerification(auth.currentUser, getActionCodeSettings()), "Verification email");
}

export async function reloadCurrentAppUser(): Promise<AppUser | undefined> {
  if (!isFirebaseConfigured()) return getLocalUser();
  const auth = await getFirebaseAuth();
  if (!auth?.currentUser) return undefined;
  await auth.currentUser.reload();
  return mapFirebaseUser(auth.currentUser);
}

export async function signInWithEmail(email: string, password: string): Promise<AppUser> {
  const auth = await getFirebaseAuth();
  if (!auth) return getLocalUser();

  const { signInWithEmailAndPassword } = await import("firebase/auth");
  const credential = await withAuthTimeout(signInWithEmailAndPassword(auth, normalizeEmail(email), password), "Sign in");
  return mapFirebaseUser(credential.user);
}

export async function sendPasswordReset(email: string) {
  const normalized = normalizeEmail(email);
  const brandedSent = await trySendBrandedAuthEmail("reset", normalized);
  if (brandedSent) return;

  const auth = await getFirebaseAuth();
  if (!auth) return;

  const { sendPasswordResetEmail } = await import("firebase/auth");
  try {
    await withAuthTimeout(sendPasswordResetEmail(auth, normalized, getActionCodeSettings()), "Password reset");
  } catch (err) {
    const code = typeof err === "object" && err && "code" in err ? String((err as { code?: string }).code) : "";
    if (code === "auth/unauthorized-continue-uri" || code === "auth/invalid-continue-uri") {
      await withAuthTimeout(sendPasswordResetEmail(auth, normalized), "Password reset");
      return;
    }
    throw err;
  }
}

export async function verifyResetCode(oobCode: string): Promise<string> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Authentication service is unavailable.");
  const { verifyPasswordResetCode } = await import("firebase/auth");
  return withAuthTimeout(verifyPasswordResetCode(auth, oobCode), "Verify reset link");
}

export async function completePasswordReset(oobCode: string, newPassword: string): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Authentication service is unavailable.");
  const { confirmPasswordReset } = await import("firebase/auth");
  await withAuthTimeout(confirmPasswordReset(auth, oobCode, newPassword), "Reset password");
}

export async function applyEmailVerificationCode(oobCode: string): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Authentication service is unavailable.");
  const { applyActionCode } = await import("firebase/auth");
  await withAuthTimeout(applyActionCode(auth, oobCode), "Verify email");
  if (auth.currentUser) {
    await auth.currentUser.reload().catch(() => undefined);
  }
}

export async function deleteCurrentAccount(passwordForReauth?: string): Promise<void> {
  if (!isFirebaseConfigured()) {
    clearLocalUserStorage();
    return;
  }

  const auth = await getFirebaseAuth();
  const user = auth?.currentUser;
  if (!auth || !user) {
    clearLocalUserStorage();
    return;
  }

  const uid = user.uid;

  // If password supplied for re-authentication, re-auth before deleting Firestore & Auth user
  if (passwordForReauth && user.email && !user.isAnonymous) {
    const { EmailAuthProvider, reauthenticateWithCredential } = await import("firebase/auth");
    const cred = EmailAuthProvider.credential(user.email, passwordForReauth);
    await withAuthTimeout(reauthenticateWithCredential(user, cred), "Re-authentication");
  }

  // Delete user's Firestore data (matches, profile, public profile, location & owned social/court records)
  const db = await getFirebaseDb();
  if (db) {
    try {
      const { collection, deleteDoc, doc, getDocs, query, where } = await import("firebase/firestore");
      const deleteMatchingDocs = async (colName: string, field: string, op: "==" | "array-contains", val: string) => {
        const snap = await getDocs(query(collection(db, colName), where(field, op, val))).catch(() => undefined);
        if (snap) {
          await Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined)));
        }
      };

      const matchesSnap = await getDocs(collection(db, "users", uid, "matches")).catch(() => undefined);
      if (matchesSnap) {
        await Promise.all(matchesSnap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined)));
      }

      await Promise.all([
        deleteDoc(doc(db, "users", uid, "profile", "main")).catch(() => undefined),
        deleteDoc(doc(db, "publicProfiles", uid)).catch(() => undefined),
        deleteDoc(doc(db, "publicLocations", uid)).catch(() => undefined),
        deleteMatchingDocs("courtVotes", "userId", "==", uid),
        deleteMatchingDocs("courtCheckIns", "userId", "==", uid),
        deleteMatchingDocs("socialRequests", "fromUserId", "==", uid),
        deleteMatchingDocs("socialRequests", "toUserId", "==", uid),
        deleteMatchingDocs("socialActions", "fromUserId", "==", uid),
        deleteMatchingDocs("socialActions", "toUserId", "==", uid),
        deleteMatchingDocs("friendships", "userIds", "array-contains", uid),
        deleteMatchingDocs("openMatches", "hostUserId", "==", uid),
        deleteMatchingDocs("flexLadders", "createdBy", "==", uid)
      ]);
    } catch (err) {
      console.warn("Partial cleanup of user Firestore docs before auth delete:", err);
    }
  }

  const { deleteUser } = await import("firebase/auth");
  await withAuthTimeout(deleteUser(user), "Delete account");
  clearLocalUserStorage(uid);
}

function clearLocalUserStorage(uid?: string) {
  try {
    window.localStorage.removeItem(LOCAL_USER_KEY);
    window.localStorage.removeItem("acetrack:profile");
    window.localStorage.removeItem("acetrack:ai-companion-messages");
    window.localStorage.removeItem("acetrack:social-requests");
    window.localStorage.removeItem("acetrack:friendships");
    window.localStorage.removeItem("acetrack:social-actions");
    window.localStorage.removeItem("acetrack:social-messages");
    if (uid) {
      const raw = window.localStorage.getItem("acetrack:match-records");
      if (raw) {
        const list = JSON.parse(raw) as Array<{ userId?: string }>;
        window.localStorage.setItem(
          "acetrack:match-records",
          JSON.stringify(list.filter((item) => item.userId !== uid))
        );
      }
    } else {
      window.localStorage.removeItem("acetrack:match-records");
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function signOutAppUser() {
  const auth = await getFirebaseAuth();
  if (!auth) return;

  const { signOut } = await import("firebase/auth");
  await withAuthTimeout(signOut(auth), "Sign out");
}

function getLocalUser(): AppUser {
  let id = window.localStorage.getItem(LOCAL_USER_KEY);
  if (!id) {
    id = `local-${safeRandomId()}`;
    window.localStorage.setItem(LOCAL_USER_KEY, id);
  }

  return { id, isAnonymous: true, mode: "local" };
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function withAuthTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      const error = new Error(`${label} is taking too long. Check your connection and try again.`);
      (error as Error & { code?: string }).code = "auth/timeout";
      reject(error);
    }, FIREBASE_AUTH_TIMEOUT_MS);

    promise
      .then(resolve)
      .catch(reject)
      .finally(() => window.clearTimeout(timeoutId));
  });
}
