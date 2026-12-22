import { getFirebaseDb } from "./firebaseClient";
import type { SetScore } from "../lib/tennisScoring";
import type { LiveStats } from "../lib/liveStats";

export type LiveBroadcast = {
  id: string;
  ownerUserId: string;
  players: [string, string];
  pointDisplay: [string, string];
  sets: SetScore[];
  currentGames: [number, number];
  server: 0 | 1;
  tiebreak: boolean;
  winner?: 0 | 1;
  status: "live" | "finished";
  elapsedLabel: string;
  lastPoint?: string;
  stats: LiveStats;
  updatedAt: string;
};

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripUndefined);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entryValue]) => entryValue !== undefined)
        .map(([key, entryValue]) => [key, stripUndefined(entryValue)])
    );
  }
  return value;
}

export function getLiveBroadcastUrl(id: string): string {
  return `${window.location.origin}/?watch=${encodeURIComponent(id)}`;
}

export async function startLiveBroadcast(
  ownerUserId: string,
  players: [string, string],
  initial: Omit<LiveBroadcast, "id" | "ownerUserId" | "players" | "updatedAt">
): Promise<string> {
  const db = await getFirebaseDb();
  if (!db) {
    throw new Error("Firebase is not configured.");
  }

  const { doc, setDoc } = await import("firebase/firestore");
  const id = crypto.randomUUID();
  const payload = stripUndefined({
    ...initial,
    id,
    ownerUserId,
    players,
    updatedAt: new Date().toISOString()
  }) as LiveBroadcast;

  await setDoc(doc(db, "liveBroadcasts", id), payload);
  return id;
}

export async function publishLiveBroadcast(broadcast: LiveBroadcast): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) {
    throw new Error("Firebase is not configured.");
  }

  const { doc, setDoc } = await import("firebase/firestore");
  const payload = stripUndefined({
    ...broadcast,
    updatedAt: new Date().toISOString()
  }) as LiveBroadcast;

  await setDoc(doc(db, "liveBroadcasts", broadcast.id), payload, { merge: true });
}

export async function subscribeToLiveBroadcast(
  id: string,
  onData: (broadcast: LiveBroadcast | undefined) => void,
  onError: (error: Error) => void
): Promise<() => void> {
  const db = await getFirebaseDb();
  if (!db) {
    onError(new Error("Firebase is not configured."));
    return () => undefined;
  }

  const { doc, onSnapshot } = await import("firebase/firestore");
  return onSnapshot(
    doc(db, "liveBroadcasts", id),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(undefined);
        return;
      }
      onData(snapshot.data() as LiveBroadcast);
    },
    (error) => {
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  );
}
