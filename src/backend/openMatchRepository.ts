import { getFirebaseDb } from "./firebaseClient";
import { safeRandomId } from "../lib/safeId";
import type { CourtVoteRecord } from "../lib/discoverApi";
import type { CourtCheckIn, CourtConditionStatus, OpenMatch, OpenMatchFormat } from "../types/domain";

const OPEN_MATCHES_KEY = "acetrack:open-matches:v1";
const COURT_CHECKINS_KEY = "acetrack:court-checkins:v1";

export const COURT_CONDITION_OPTIONS: Array<{ status: CourtConditionStatus; label: string }> = [
  { status: "dry", label: "Dry & Ready" },
  { status: "lights", label: "Lights On" },
  { status: "busy", label: "Busy / Wait" },
  { status: "wet", label: "Wet Courts" }
];

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function sanitizeDocKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
}

export async function listOpenMatches(): Promise<OpenMatch[]> {
  const local = readLocal<OpenMatch>(OPEN_MATCHES_KEY);
  try {
    const db = await getFirebaseDb();
    if (db) {
      const { collection, getDocs } = await import("firebase/firestore");
      const snap = await getDocs(collection(db, "openMatches"));
      const remote = snap.docs
        .map((d) => d.data() as OpenMatch)
        .filter((item) => item && typeof item.id === "string" && typeof item.courtName === "string");
      const merged = mergeById(remote, local);
      writeLocal(OPEN_MATCHES_KEY, merged);
      return sortByNewest(merged);
    }
  } catch {
    // Graceful local fallback
  }
  return sortByNewest(local);
}

export async function subscribeToOpenMatches(
  onUpdate: (matches: OpenMatch[]) => void
): Promise<() => void> {
  onUpdate(sortByNewest(readLocal<OpenMatch>(OPEN_MATCHES_KEY)));
  try {
    const db = await getFirebaseDb();
    if (!db) return () => undefined;
    const { collection, onSnapshot } = await import("firebase/firestore");
    return onSnapshot(
      collection(db, "openMatches"),
      (snap) => {
        const remote = snap.docs
          .map((d) => d.data() as OpenMatch)
          .filter((item) => item && typeof item.id === "string" && typeof item.courtName === "string");
        const local = readLocal<OpenMatch>(OPEN_MATCHES_KEY);
        const merged = sortByNewest(mergeById(remote, local));
        writeLocal(OPEN_MATCHES_KEY, merged);
        onUpdate(merged);
      },
      () => {
        // Silent fallback to local cache if rules or offline block stream
      }
    );
  } catch {
    return () => undefined;
  }
}

export async function createOpenMatch(input: {
  hostUserId: string;
  hostName: string;
  hostAvatar: string;
  hostPortrait: string;
  hostSkillLevel?: string;
  courtName: string;
  city: string;
  environment: "indoor" | "outdoor" | "both";
  dateTimeLabel: string;
  format: OpenMatchFormat;
  skillRange: string;
  spotsTotal: number;
  note?: string;
}): Promise<OpenMatch> {
  const item: OpenMatch = {
    id: `hit-${safeRandomId()}`,
    hostUserId: input.hostUserId,
    hostName: input.hostName.trim() || "Player",
    hostAvatar: input.hostAvatar,
    hostPortrait: input.hostPortrait,
    hostSkillLevel: input.hostSkillLevel,
    courtName: input.courtName.trim() || "Local Tennis Court",
    city: input.city.trim() || "Nearby",
    environment: input.environment,
    dateTimeLabel: input.dateTimeLabel.trim() || "Today · Evening",
    format: input.format,
    skillRange: input.skillRange || "All Levels",
    spotsTotal: Math.max(2, Math.min(4, input.spotsTotal)),
    participants: [
      {
        userId: input.hostUserId,
        name: input.hostName.trim() || "Player",
        avatar: input.hostAvatar,
        skillLevel: input.hostSkillLevel
      }
    ],
    note: input.note?.trim() || undefined,
    createdAt: new Date().toISOString()
  };

  const local = readLocal<OpenMatch>(OPEN_MATCHES_KEY);
  writeLocal(OPEN_MATCHES_KEY, [item, ...local.filter((m) => m.id !== item.id)]);

  try {
    const db = await getFirebaseDb();
    if (db) {
      const { doc, setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, "openMatches", item.id), stripUndefined(item));
    }
  } catch {
    // Saved locally
  }

  return item;
}

export async function toggleJoinOpenMatch(
  match: OpenMatch,
  player: { userId: string; name: string; avatar: string; skillLevel?: string }
): Promise<OpenMatch> {
  const alreadyIn = match.participants.some((p) => p.userId === player.userId);
  let nextParticipants = match.participants;

  if (alreadyIn) {
    if (match.hostUserId === player.userId) {
      return match;
    }
    nextParticipants = match.participants.filter((p) => p.userId !== player.userId);
  } else {
    if (match.participants.length >= match.spotsTotal) {
      return match;
    }
    nextParticipants = [...match.participants, player];
  }

  const updated: OpenMatch = { ...match, participants: nextParticipants };
  const local = readLocal<OpenMatch>(OPEN_MATCHES_KEY);
  writeLocal(
    OPEN_MATCHES_KEY,
    local.some((m) => m.id === updated.id)
      ? local.map((m) => (m.id === updated.id ? updated : m))
      : [updated, ...local]
  );

  try {
    const db = await getFirebaseDb();
    if (db) {
      const { doc, updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, "openMatches", updated.id), {
        participants: updated.participants.map((p) => stripUndefined(p))
      });
    }
  } catch {
    // Saved locally
  }

  return updated;
}

export async function deleteOpenMatch(matchId: string): Promise<void> {
  const local = readLocal<OpenMatch>(OPEN_MATCHES_KEY);
  writeLocal(OPEN_MATCHES_KEY, local.filter((m) => m.id !== matchId));

  try {
    const db = await getFirebaseDb();
    if (db) {
      const { deleteDoc, doc } = await import("firebase/firestore");
      await deleteDoc(doc(db, "openMatches", matchId));
    }
  } catch {
    // Deleted locally
  }
}

// === LIVE COMMUNITY COURT VOTES ===
export async function syncCourtVoteToCloud(
  courtId: string,
  userId: string,
  vote: "like" | "dislike" | undefined
): Promise<void> {
  if (!userId || userId === "guest") return;
  try {
    const db = await getFirebaseDb();
    if (!db) return;
    const { deleteDoc, doc, setDoc } = await import("firebase/firestore");
    const docId = `${sanitizeDocKey(courtId)}__${userId}`;
    if (!vote) {
      await deleteDoc(doc(db, "courtVotes", docId));
    } else {
      await setDoc(doc(db, "courtVotes", docId), {
        courtId,
        userId,
        vote,
        updatedAt: new Date().toISOString()
      });
    }
  } catch {
    // Silent fallback
  }
}

export async function subscribeToCourtVotes(
  currentUserId: string | undefined,
  onUpdate: (votes: Record<string, CourtVoteRecord>) => void
): Promise<() => void> {
  try {
    const db = await getFirebaseDb();
    if (!db) return () => undefined;
    const { collection, onSnapshot } = await import("firebase/firestore");
    return onSnapshot(
      collection(db, "courtVotes"),
      (snap) => {
        const aggregated: Record<string, CourtVoteRecord> = {};
        for (const d of snap.docs) {
          const data = d.data() as { courtId?: string; userId?: string; vote?: "like" | "dislike" };
          if (!data.courtId || (data.vote !== "like" && data.vote !== "dislike")) continue;
          const rec = aggregated[data.courtId] ?? { likes: 0, dislikes: 0 };
          if (data.vote === "like") rec.likes += 1;
          else rec.dislikes += 1;
          if (currentUserId && data.userId === currentUserId) {
            rec.userVote = data.vote;
          }
          aggregated[data.courtId] = rec;
        }
        onUpdate(aggregated);
      },
      () => {
        // Silent local fallback
      }
    );
  } catch {
    return () => undefined;
  }
}

// === LIVE COURT CHECK-INS ===
export function loadCourtCheckIns(): Record<string, CourtCheckIn[]> {
  return groupFreshCheckIns(readLocal<CourtCheckIn>(COURT_CHECKINS_KEY));
}

export async function subscribeToCourtCheckIns(
  onUpdate: (grouped: Record<string, CourtCheckIn[]>) => void
): Promise<() => void> {
  onUpdate(loadCourtCheckIns());
  try {
    const db = await getFirebaseDb();
    if (!db) return () => undefined;
    const { collection, onSnapshot } = await import("firebase/firestore");
    return onSnapshot(
      collection(db, "courtCheckIns"),
      (snap) => {
        const remote = snap.docs
          .map((d) => d.data() as CourtCheckIn)
          .filter((item) => item && typeof item.courtId === "string" && typeof item.label === "string");
        const local = readLocal<CourtCheckIn>(COURT_CHECKINS_KEY);
        const merged = mergeById(remote, local);
        writeLocal(COURT_CHECKINS_KEY, merged.slice(0, 80));
        onUpdate(groupFreshCheckIns(merged));
      },
      () => {
        // Silent local fallback
      }
    );
  } catch {
    return () => undefined;
  }
}

export function postCourtCheckIn(input: {
  courtId: string;
  courtName: string;
  userId: string;
  userName: string;
  status: CourtConditionStatus;
}): Record<string, CourtCheckIn[]> {
  const option = COURT_CONDITION_OPTIONS.find((opt) => opt.status === input.status) ?? COURT_CONDITION_OPTIONS[0];
  const entry: CourtCheckIn = {
    id: `chk-${safeRandomId()}`,
    courtId: input.courtId,
    courtName: input.courtName,
    userId: input.userId,
    userName: input.userName.trim() || "Player",
    status: input.status,
    label: option.label,
    createdAt: new Date().toISOString()
  };

  const existing = readLocal<CourtCheckIn>(COURT_CHECKINS_KEY);
  const next = [entry, ...existing.filter((item) => !(item.courtId === input.courtId && item.userId === input.userId))].slice(0, 60);
  writeLocal(COURT_CHECKINS_KEY, next);

  // Best-effort cloud sync
  if (input.userId && input.userId !== "guest") {
    getFirebaseDb()
      .then(async (db) => {
        if (!db) return;
        const { doc, setDoc } = await import("firebase/firestore");
        const docId = `${sanitizeDocKey(input.courtId)}__${input.userId}`;
        await setDoc(doc(db, "courtCheckIns", docId), entry);
      })
      .catch(() => undefined);
  }

  return groupFreshCheckIns(next);
}

// === RFC 5545 CALENDAR EXPORT (.ICS) ===
export function buildOpenMatchIcs(match: OpenMatch, now = new Date()): string {
  const start = estimateStartDate(match.dateTimeLabel, now);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const escapeIcs = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AceTrack//Tennis Open Match//EN",
    "BEGIN:VEVENT",
    `UID:${match.id}@acetrack-skln.vercel.app`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcs(`AceTrack ${match.format} · ${match.courtName}`)}`,
    `LOCATION:${escapeIcs(`${match.courtName}, ${match.city}`)}`,
    `DESCRIPTION:${escapeIcs(`Host: ${match.hostName} | Skill: ${match.skillRange}${match.note ? ` | Note: ${match.note}` : ""}`)}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  return `${lines.join("\r\n")}\r\n`;
}

export function downloadOpenMatchCalendarIcs(match: OpenMatch): void {
  const ics = buildOpenMatchIcs(match);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `acetrack-${match.courtName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function estimateStartDate(label: string, now: Date): Date {
  const lower = label.toLowerCase();
  const date = new Date(now.getTime());
  if (lower.includes("tomorrow")) {
    date.setDate(date.getDate() + 1);
  } else if (lower.includes("weekend")) {
    const day = date.getDay();
    const daysUntilSat = (6 - day + 7) % 7 || 7;
    date.setDate(date.getDate() + daysUntilSat);
  }

  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (timeMatch) {
    let hours = Number(timeMatch[1]);
    const mins = Number(timeMatch[2] || 0);
    const meridiem = timeMatch[3];
    if (meridiem === "pm" && hours < 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
    date.setHours(hours, mins, 0, 0);
  } else {
    date.setHours(18, 0, 0, 0);
  }
  return date;
}

function toIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function groupFreshCheckIns(list: CourtCheckIn[]): Record<string, CourtCheckIn[]> {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const fresh = sortByNewest(list).filter((item) => {
    const t = Date.parse(item.createdAt);
    return !Number.isFinite(t) || t >= cutoff;
  });
  const grouped: Record<string, CourtCheckIn[]> = {};
  for (const item of fresh) {
    if (!grouped[item.courtId]) grouped[item.courtId] = [];
    grouped[item.courtId].push(item);
  }
  return grouped;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) map.set(item.id, item);
  for (const item of primary) map.set(item.id, item);
  return [...map.values()];
}

function sortByNewest<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
