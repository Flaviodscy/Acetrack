import { getFirebaseDb } from "./firebaseClient";
import { deletePlayerDirectoryProfile, publishPlayerDirectoryProfile } from "./playerDirectoryRepository";
import { safeRandomId } from "../lib/safeId";
import type { AdminUserProfile, BackendMode, UserProfile } from "../types/domain";

const LOCAL_PROFILE_KEY = "acetrack:profile";

export type SaveUserProfileOptions = {
  isSelf?: boolean;
  asAdmin?: boolean;
};

export async function loadUserProfile(userId: string): Promise<{ mode: BackendMode; profile?: UserProfile }> {
  const db = await getFirebaseDb();

  if (db) {
    try {
      const { doc, getDoc } = await import("firebase/firestore");
      const snapshot = await getDoc(doc(db, "users", userId, "profile", "main"));
      if (snapshot.exists()) {
        return { mode: "firebase", profile: deserializeProfile(snapshot.data()) };
      }
      return { mode: "firebase" };
    } catch (error) {
      console.warn("Firebase profile load failed, using local profile.", error);
    }
  }

  return { mode: "local", profile: readLocalProfile() };
}

export async function subscribeToUserProfile(
  userId: string,
  onProfile: (profile: UserProfile) => void
): Promise<() => void> {
  const db = await getFirebaseDb();
  if (!db) return () => undefined;

  try {
    const { doc, onSnapshot } = await import("firebase/firestore");
    return onSnapshot(
      doc(db, "users", userId, "profile", "main"),
      (snapshot) => {
        if (snapshot.exists()) {
          const next = deserializeProfile(snapshot.data());
          try {
            saveLocalProfile(next);
          } catch {
            // Ignore storage quota errors
          }
          onProfile(next);
        }
      },
      (error) => {
        console.warn("Firebase profile subscription failed.", error);
      }
    );
  } catch {
    return () => undefined;
  }
}

export async function saveUserProfile(
  userId: string,
  profile: UserProfile,
  options: SaveUserProfileOptions = {}
): Promise<{ mode: BackendMode }> {
  const isSelf = options.isSelf ?? true;
  const asAdmin = options.asAdmin ?? false;
  const db = await getFirebaseDb();

  if (isSelf) {
    try {
      saveLocalProfile(profile);
    } catch (error) {
      console.warn("Local profile save failed.", error);
    }
  }

  if (db) {
    try {
      const { doc, setDoc } = await import("firebase/firestore");
      const ref = doc(db, "users", userId, "profile", "main");
      const serialized = stripUndefined(serializeProfile(profile)) as Record<string, unknown>;

      if (asAdmin) {
        const adminPayload: Record<string, unknown> = {
          ...serialized,
          featureOverrides: profile.featureOverrides ? stripUndefined(profile.featureOverrides) : {},
          updatedAt: new Date().toISOString()
        };
        await setDoc(ref, adminPayload);
      } else {
        // Non-admin writes must never modify or clobber admin-controlled subscription fields.
        delete serialized.plan;
        delete serialized.subscriptionStatus;
        delete serialized.featureOverrides;
        await setDoc(
          ref,
          {
            ...serialized,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        );
      }

      await publishPlayerDirectoryProfile(userId, profile).catch((error) => {
        console.warn("Public profile publish failed.", error);
      });
      return { mode: "firebase" };
    } catch (error) {
      console.warn("Firebase profile save failed, saved locally.", error);
    }
  }

  return { mode: "local" };
}

export async function createManagedUserProfile(profile: UserProfile, email?: string): Promise<{ mode: BackendMode; userId: string }> {
  const userId = `managed-${safeRandomId()}`;
  const db = await getFirebaseDb();

  if (db) {
    const { doc, setDoc } = await import("firebase/firestore");
    const serialized = stripUndefined(serializeProfile(profile)) as Record<string, unknown>;
    await setDoc(doc(db, "users", userId, "profile", "main"), {
      ...serialized,
      featureOverrides: profile.featureOverrides ? stripUndefined(profile.featureOverrides) : {},
      accountType: "managed",
      email: email?.trim().toLowerCase() || "",
      updatedAt: new Date().toISOString()
    });
    await publishPlayerDirectoryProfile(userId, profile);
    return { mode: "firebase", userId };
  }

  return { mode: "local", userId };
}

export async function deleteUserProfile(userId: string): Promise<{ mode: BackendMode }> {
  const db = await getFirebaseDb();

  if (!db) return { mode: "local" };

  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "users", userId, "profile", "main"));
  await deleteDoc(doc(db, "publicLocations", userId)).catch(() => undefined);
  await deletePlayerDirectoryProfile(userId);
  return { mode: "firebase" };
}

export async function listUserProfiles(): Promise<AdminUserProfile[]> {
  const db = await getFirebaseDb();

  if (!db) return [];

  const { collectionGroup, getDocs } = await import("firebase/firestore");
  const snapshots = await getDocs(collectionGroup(db, "profile"));

  return snapshots.docs.map((profileDoc) => {
    const data = profileDoc.data();
    return {
      ...deserializeProfile(data),
      accountType: data.accountType === "managed" ? "managed" : "registered",
      email: typeof data.email === "string" ? data.email : undefined,
      userId: profileDoc.ref.parent.parent?.id ?? profileDoc.id,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined
    };
  });
}

function serializeProfile(profile: UserProfile) {
  return {
    ...profile,
    skills: profile.skills.map(([label, value]) => ({ label, value }))
  };
}

function deserializeProfile(data: Record<string, unknown>): UserProfile {
  const profile = data as Omit<UserProfile, "skills"> & {
    skills?: Array<{ label: string; value: number }> | UserProfile["skills"];
  };

  return {
    ...profile,
    engagement: profile.engagement ?? { rewards: {} },
    skills: Array.isArray(profile.skills)
      ? profile.skills.map((skill) => Array.isArray(skill) ? skill : [skill.label, skill.value])
      : []
  };
}

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, entryValue]) => entryValue !== undefined)
      .map(([key, entryValue]) => [key, stripUndefined(entryValue)])
  );
}

function readLocalProfile() {
  const stored = window.localStorage.getItem(LOCAL_PROFILE_KEY);
  if (!stored) return undefined;

  try {
    return JSON.parse(stored) as UserProfile;
  } catch {
    return undefined;
  }
}

function saveLocalProfile(profile: UserProfile) {
  window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
}
