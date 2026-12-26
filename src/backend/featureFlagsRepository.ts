import { getFirebaseDb } from "./firebaseClient";
import type { PlanTier } from "../types/domain";

export type AppFeatureFlags = {
  aiCamera: boolean;
  aiAutoScore: boolean;
  liveFeedUrl: boolean;
  aiCoach: boolean;
  social: boolean;
  watchRemote: boolean;
  shareCards: boolean;
  voiceScoring: boolean;
  paidPlansEnabled: boolean;
  defaultPlan: PlanTier;
  announcementBanner: string;
  updatedAt?: string;
  updatedBy?: string;
};

export const DEFAULT_FEATURE_FLAGS: AppFeatureFlags = {
  aiCamera: true,
  aiAutoScore: true,
  liveFeedUrl: true,
  aiCoach: true,
  social: true,
  watchRemote: true,
  shareCards: true,
  voiceScoring: true,
  paidPlansEnabled: false,
  defaultPlan: "elite",
  announcementBanner: ""
};

const STORAGE_KEY = "acetrack:feature-flags-v1";

export function readLocalFeatureFlags(): AppFeatureFlags {
  if (typeof window === "undefined") return { ...DEFAULT_FEATURE_FLAGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FEATURE_FLAGS };
    const parsed = JSON.parse(raw) as Partial<AppFeatureFlags>;
    return { ...DEFAULT_FEATURE_FLAGS, ...parsed };
  } catch {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
}

function writeLocalFeatureFlags(flags: AppFeatureFlags) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(flags));
  } catch {
    // Ignore storage quota errors
  }
}

export async function saveFeatureFlags(
  flags: AppFeatureFlags,
  updatedBy: string
): Promise<{ mode: "firebase" | "local"; flags: AppFeatureFlags }> {
  const next: AppFeatureFlags = {
    ...DEFAULT_FEATURE_FLAGS,
    ...flags,
    updatedAt: new Date().toISOString(),
    updatedBy
  };
  writeLocalFeatureFlags(next);

  try {
    const db = await getFirebaseDb();
    if (db) {
      const { doc, setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, "appConfig", "features"), next, { merge: true });
      return { mode: "firebase", flags: next };
    }
  } catch {
    // Fall back to local persistence if appConfig rule is not yet deployed
  }

  return { mode: "local", flags: next };
}

export async function subscribeToFeatureFlags(
  onUpdate: (flags: AppFeatureFlags) => void
): Promise<() => void> {
  onUpdate(readLocalFeatureFlags());

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        onUpdate({ ...DEFAULT_FEATURE_FLAGS, ...(JSON.parse(event.newValue) as Partial<AppFeatureFlags>) });
      } catch {
        // Ignore malformed JSON
      }
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  let unsubFirestore: (() => void) | undefined;
  try {
    const db = await getFirebaseDb();
    if (db) {
      const { doc, onSnapshot } = await import("firebase/firestore");
      unsubFirestore = onSnapshot(
        doc(db, "appConfig", "features"),
        (snap) => {
          if (snap.exists()) {
            const merged = { ...DEFAULT_FEATURE_FLAGS, ...(snap.data() as Partial<AppFeatureFlags>) };
            writeLocalFeatureFlags(merged);
            onUpdate(merged);
          }
        },
        () => {
          // Silently keep local flags if appConfig collection is restricted
        }
      );
    }
  } catch {
    // Ignore Firestore init errors
  }

  return () => {
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
    unsubFirestore?.();
  };
}
