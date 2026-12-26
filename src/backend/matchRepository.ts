import { getFirebaseDb, isFirebaseConfigured } from "./firebaseClient";
import type { BackendMode, MatchRecord } from "../types/domain";

const LOCAL_MATCHES_KEY = "acetrack:match-records";

export function getBackendMode(): BackendMode {
  return isFirebaseConfigured() ? "firebase" : "local";
}

export async function saveMatchRecord(record: MatchRecord) {
  return saveMatchRecords([record]);
}

export async function saveMatchRecords(records: MatchRecord[]) {
  const db = await getFirebaseDb();
  const cleanRecords = records.map((record) => stripUndefined(record) as MatchRecord);

  // Always save locally first so matches are never lost offline or if cloud sync fails
  saveLocalMatches(cleanRecords);

  if (db) {
    try {
      const { doc, writeBatch } = await import("firebase/firestore");
      const batch = writeBatch(db);
      cleanRecords.forEach((record) => {
        batch.set(doc(db, "users", record.userId, "matches", record.id), record);
      });
      await batch.commit();
      return { mode: "firebase" as const, savedUserIds: cleanRecords.map((record) => record.userId) };
    } catch (error) {
      console.warn("Firebase match save unavailable; saved locally instead.", error);
      return { mode: "local" as const, savedUserIds: cleanRecords.map((record) => record.userId) };
    }
  }

  return { mode: "local" as const, savedUserIds: cleanRecords.map((record) => record.userId) };
}

export async function updateMatchRecord(
  userId: string,
  recordId: string,
  patch: {
    players?: [string, string];
    finalScore?: string;
    createdAt?: string;
    winner?: string;
    status?: "completed" | "in_progress";
  }
): Promise<{ mode: BackendMode; record?: MatchRecord }> {
  const existing = readLocalMatches();
  let updatedRecord: MatchRecord | undefined;

  const nextLocal = existing.map((item) => {
    if (item.id === recordId && item.userId === userId) {
      const nextPlayers: [string, string] = patch.players
        ? [patch.players[0].trim() || item.players[0], patch.players[1].trim() || item.players[1]]
        : item.players;
      const nextWinner =
        patch.winner !== undefined
          ? patch.winner.trim() || undefined
          : item.winner === item.players[0]
            ? nextPlayers[0]
            : item.winner === item.players[1]
              ? nextPlayers[1]
              : item.winner;
      updatedRecord = stripUndefined({
        ...item,
        players: nextPlayers,
        finalScore: patch.finalScore !== undefined ? patch.finalScore.trim() || item.finalScore : item.finalScore,
        createdAt: patch.createdAt || item.createdAt,
        winner: nextWinner,
        status: patch.status ?? item.status ?? "completed",
        scoringState: {
          ...item.scoringState,
          players: nextPlayers
        }
      }) as MatchRecord;
      return updatedRecord;
    }
    return item;
  });

  window.localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify(nextLocal));

  const db = await getFirebaseDb();
  if (db) {
    try {
      const { doc, getDoc, setDoc } = await import("firebase/firestore");
      const ref = doc(db, "users", userId, "matches", recordId);
      if (!updatedRecord) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const remoteItem = { ...(snap.data() as MatchRecord), id: snap.id };
          const nextPlayers: [string, string] = patch.players
            ? [patch.players[0].trim() || remoteItem.players[0], patch.players[1].trim() || remoteItem.players[1]]
            : remoteItem.players;
          updatedRecord = stripUndefined({
            ...remoteItem,
            players: nextPlayers,
            finalScore: patch.finalScore !== undefined ? patch.finalScore.trim() || remoteItem.finalScore : remoteItem.finalScore,
            createdAt: patch.createdAt || remoteItem.createdAt,
            winner: patch.winner !== undefined ? patch.winner.trim() || undefined : remoteItem.winner,
            status: patch.status ?? remoteItem.status ?? "completed",
            scoringState: {
              ...remoteItem.scoringState,
              players: nextPlayers
            }
          }) as MatchRecord;
          saveLocalMatches([updatedRecord]);
        }
      }
      if (updatedRecord) {
        await setDoc(ref, stripUndefined(updatedRecord) as MatchRecord);
        return { mode: "firebase", record: updatedRecord };
      }
    } catch (error) {
      console.warn("Firebase match update unavailable; updated locally.", error);
    }
  }

  return { mode: "local", record: updatedRecord };
}

export async function deleteMatchRecord(userId: string, recordId: string): Promise<{ mode: BackendMode }> {
  const remaining = readLocalMatches().filter((item) => !(item.id === recordId && item.userId === userId));
  window.localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify(remaining));

  const db = await getFirebaseDb();
  if (db) {
    try {
      const { deleteDoc, doc } = await import("firebase/firestore");
      await deleteDoc(doc(db, "users", userId, "matches", recordId));
      return { mode: "firebase" };
    } catch (error) {
      console.warn("Firebase match delete unavailable; deleted locally.", error);
    }
  }

  return { mode: "local" };
}

export async function migrateGuestMatchesToUser(fromUserId: string, toUserId: string): Promise<MatchRecord[]> {
  if (!fromUserId || !toUserId || fromUserId === toUserId) return [];
  const allLocal = readLocalMatches();
  const toMigrate = allLocal.filter((record) => record.userId === fromUserId);
  if (!toMigrate.length) return [];

  const migrated = toMigrate.map((record) =>
    stripUndefined({
      ...record,
      userId: toUserId,
      participantUserIds: Array.from(
        new Set([...(record.participantUserIds ?? []).filter((id) => id !== fromUserId), toUserId])
      ),
      sideUserIds: record.sideUserIds
        ? ([
            record.sideUserIds[0] === fromUserId ? toUserId : record.sideUserIds[0],
            record.sideUserIds[1] === fromUserId ? toUserId : record.sideUserIds[1]
          ] as [string, string])
        : [toUserId, ""]
    }) as MatchRecord
  );

  const others = allLocal.filter((record) => record.userId !== fromUserId);
  window.localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify([...migrated, ...others].slice(0, 50)));
  await saveMatchRecords(migrated);
  return migrated;
}

export async function listRecentMatchRecords() {
  const db = await getFirebaseDb();
  const localRecords = readLocalMatches();

  if (db) {
    try {
      const { collectionGroup, getDocs, limit, orderBy, query } = await import("firebase/firestore");
      const snapshot = await getDocs(query(collectionGroup(db, "matches"), orderBy("createdAt", "desc"), limit(10)));
      return mergeMatchRecords(snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })) as MatchRecord[], localRecords).slice(0, 10);
    } catch (error) {
      console.warn("Firebase match list failed, using local matches.", error);
    }
  }

  return localRecords;
}

export async function listUserMatchRecords(userId: string) {
  const db = await getFirebaseDb();
  const localRecords = readLocalMatches().filter((record) => record.userId === userId);

  if (db) {
    try {
      const { collection, getDocs, limit, orderBy, query } = await import("firebase/firestore");
      const snapshot = await getDocs(query(collection(db, "users", userId, "matches"), orderBy("createdAt", "desc"), limit(25)));
      return mergeMatchRecords(snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })) as MatchRecord[], localRecords).slice(0, 25);
    } catch (error) {
      console.warn("Firebase user match list failed, using local matches.", error);
    }
  }

  return localRecords;
}

function mergeMatchRecords(primary: MatchRecord[], fallback: MatchRecord[]) {
  const records = new Map<string, MatchRecord>();
  [...fallback, ...primary].forEach((record) => records.set(record.id, record));
  return Array.from(records.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function readLocalMatches(): MatchRecord[] {
  const stored = window.localStorage.getItem(LOCAL_MATCHES_KEY);
  if (!stored) return [];

  try {
    return JSON.parse(stored) as MatchRecord[];
  } catch {
    return [];
  }
}

function saveLocalMatches(nextRecords: MatchRecord[]) {
  const records = readLocalMatches();
  const nextKeys = new Set(nextRecords.map((record) => `${record.userId}:${record.id}`));
  window.localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify([
    ...nextRecords,
    ...records.filter((record) => !nextKeys.has(`${record.userId}:${record.id}`))
  ].slice(0, 50)));
}

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entryValue]) => entryValue !== undefined)
      .map(([key, entryValue]) => [key, stripUndefined(entryValue)])
  );
}
