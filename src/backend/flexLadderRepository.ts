import { getFirebaseDb } from "./firebaseClient";
import { safeRandomId } from "../lib/safeId";

export type FlexLadderMember = {
  userId: string;
  name: string;
  avatar: string;
  skillLevel?: string;
  wins: number;
  losses: number;
  points: number;
};

export type FlexLadder = {
  id: string;
  title: string;
  city: string;
  skillBand: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  members: FlexLadderMember[];
};

const LADDERS_KEY = "acetrack:flex-ladders:v1";

function readLocalLadders(): FlexLadder[] {
  try {
    const raw = localStorage.getItem(LADDERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as FlexLadder[]) : [];
  } catch {
    return [];
  }
}

function writeLocalLadders(items: FlexLadder[]) {
  try {
    localStorage.setItem(LADDERS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota
  }
}

export async function subscribeToFlexLadders(
  onUpdate: (ladders: FlexLadder[]) => void
): Promise<() => void> {
  onUpdate(sortLadders(readLocalLadders()));
  try {
    const db = await getFirebaseDb();
    if (!db) return () => undefined;
    const { collection, onSnapshot } = await import("firebase/firestore");
    return onSnapshot(
      collection(db, "flexLadders"),
      (snap) => {
        const remote = snap.docs
          .map((d) => d.data() as FlexLadder)
          .filter((item) => item && typeof item.id === "string" && typeof item.city === "string");
        const local = readLocalLadders();
        const merged = sortLadders(mergeById(remote, local));
        writeLocalLadders(merged);
        onUpdate(merged);
      },
      () => {
        // Silent local fallback
      }
    );
  } catch {
    return () => undefined;
  }
}

export async function createFlexLadder(input: {
  city: string;
  skillBand: string;
  creator: { userId: string; name: string; avatar: string; skillLevel?: string };
}): Promise<FlexLadder> {
  const now = new Date().toISOString();
  const city = input.city.trim() || "Local";
  const skillBand = input.skillBand.trim() || "3.5 – 4.0";
  const ladder: FlexLadder = {
    id: `ladder-${safeRandomId()}`,
    title: `${city} · NTRP ${skillBand} Flex Box`,
    city,
    skillBand,
    createdBy: input.creator.userId,
    createdAt: now,
    updatedAt: now,
    members: [
      {
        userId: input.creator.userId,
        name: input.creator.name.trim() || "Player",
        avatar: input.creator.avatar,
        ...(input.creator.skillLevel ? { skillLevel: input.creator.skillLevel } : {}),
        wins: 0,
        losses: 0,
        points: 100
      }
    ]
  };

  const local = readLocalLadders();
  writeLocalLadders([ladder, ...local.filter((l) => l.id !== ladder.id)]);

  try {
    const db = await getFirebaseDb();
    if (db) {
      const { doc, setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, "flexLadders", ladder.id), ladder);
    }
  } catch {
    // Saved locally
  }

  return ladder;
}

export async function toggleJoinFlexLadder(
  ladder: FlexLadder,
  player: { userId: string; name: string; avatar: string; skillLevel?: string }
): Promise<FlexLadder> {
  const exists = ladder.members.some((m) => m.userId === player.userId);
  let nextMembers = ladder.members;

  if (exists) {
    if (ladder.createdBy === player.userId) return ladder;
    nextMembers = ladder.members.filter((m) => m.userId !== player.userId);
  } else {
    if (ladder.members.length >= 12) return ladder;
    nextMembers = [
      ...ladder.members,
      {
        userId: player.userId,
        name: player.name.trim() || "Player",
        avatar: player.avatar,
        ...(player.skillLevel ? { skillLevel: player.skillLevel } : {}),
        wins: 0,
        losses: 0,
        points: 100
      }
    ];
  }

  const updated: FlexLadder = {
    ...ladder,
    members: nextMembers,
    updatedAt: new Date().toISOString()
  };

  const local = readLocalLadders();
  writeLocalLadders(
    local.some((l) => l.id === updated.id)
      ? local.map((l) => (l.id === updated.id ? updated : l))
      : [updated, ...local]
  );

  try {
    const db = await getFirebaseDb();
    if (db) {
      const { doc, updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, "flexLadders", updated.id), {
        members: updated.members,
        updatedAt: updated.updatedAt
      });
    }
  } catch {
    // Saved locally
  }

  return updated;
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) map.set(item.id, item);
  for (const item of primary) map.set(item.id, item);
  return [...map.values()];
}

function sortLadders(items: FlexLadder[]): FlexLadder[] {
  return [...items].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
