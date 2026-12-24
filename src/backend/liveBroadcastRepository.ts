import { getFirebaseDb } from "./firebaseClient";
import { safeRandomId } from "../lib/safeId";
import type { SetScore } from "../lib/tennisScoring";
import type { LiveStats } from "../lib/liveStats";

export type LivePlayByPlayItem = {
  id: string;
  time: string;
  text: string;
  score: string;
  source?: "ai" | "voice" | "remote" | "tap";
  isOut?: boolean;
};

export type LiveAiBounce = {
  courtX: number;
  courtY: number;
  isIn: boolean;
  marginCm: number;
};

export type LiveAiCorner = {
  x: number;
  y: number;
};

export type LiveAiTelemetry = {
  active: boolean;
  autoScore: boolean;
  doubles?: boolean;
  sourceMode?: "camera" | "stream" | "file";
  lastCall?: string;
  shotCount?: number;
  speedKmh?: number;
  bounces?: LiveAiBounce[];
  corners?: [LiveAiCorner, LiveAiCorner, LiveAiCorner, LiveAiCorner];
  isLocked?: boolean;
  farSidePlayer?: 0 | 1;
  voiceCalls?: boolean;
  cameraPhase?: string;
};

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
  playByPlay?: LivePlayByPlayItem[];
  aiTelemetry?: LiveAiTelemetry;
  streamUrl?: string;
  videoActive?: boolean;
  updatedAt: string;
};

const STORAGE_PREFIX = "acetrack:broadcast:";
const TOKEN_PREFIX = "acetrack:broadcast-token:";
const CHANNEL_NAME = "acetrack-live-broadcast";

function getOrCreateWriteToken(id: string): string {
  if (typeof window === "undefined") return "server-token";
  try {
    const key = `${TOKEN_PREFIX}${id}`;
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const next = safeRandomId();
    window.localStorage.setItem(key, next);
    return next;
  } catch {
    return safeRandomId();
  }
}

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

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeBroadcastSnapshot(broadcast: LiveBroadcast): string {
  const compact: LiveBroadcast = {
    ...broadcast,
    playByPlay: broadcast.playByPlay?.slice(0, 6),
    aiTelemetry: broadcast.aiTelemetry
      ? {
          ...broadcast.aiTelemetry,
          bounces: broadcast.aiTelemetry.bounces?.slice(-8),
          corners: undefined
        }
      : undefined
  };
  return toBase64Url(JSON.stringify(stripUndefined(compact)));
}

export function decodeBroadcastSnapshot(encoded: string | null | undefined): LiveBroadcast | undefined {
  if (!encoded) return undefined;
  try {
    const json = fromBase64Url(encoded.trim());
    const parsed = JSON.parse(json) as LiveBroadcast;
    if (!parsed || typeof parsed.id !== "string" || !Array.isArray(parsed.players)) {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

export function getLiveBroadcastUrl(id: string, snapshot?: LiveBroadcast): string {
  const base = `${window.location.origin}/?watch=${encodeURIComponent(id)}`;
  if (!snapshot) return base;
  try {
    return `${base}&snap=${encodeBroadcastSnapshot(snapshot)}`;
  } catch {
    return base;
  }
}

function writeLocalBroadcast(payload: LiveBroadcast) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${payload.id}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(payload);
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

function readLocalBroadcast(id: string): LiveBroadcast | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${id}`);
    if (!raw) return undefined;
    return JSON.parse(raw) as LiveBroadcast;
  } catch {
    return undefined;
  }
}

async function postRelayBroadcast(payload: LiveBroadcast): Promise<boolean> {
  if (typeof fetch === "undefined") return false;
  try {
    const writeToken = getOrCreateWriteToken(payload.id);
    const res = await fetch("/api/live-broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, writeToken })
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchRelayBroadcast(id: string): Promise<LiveBroadcast | undefined> {
  if (typeof fetch === "undefined") return undefined;
  try {
    const res = await fetch(`/api/live-broadcast?id=${encodeURIComponent(id)}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    if (!res.ok) return undefined;
    const body = (await res.json()) as { broadcast?: LiveBroadcast | null };
    return body?.broadcast ?? undefined;
  } catch {
    return undefined;
  }
}

async function writeFirestoreBroadcast(payload: LiveBroadcast, merge: boolean): Promise<boolean> {
  try {
    const db = await getFirebaseDb();
    if (!db) return false;
    const { doc, setDoc } = await import("firebase/firestore");
    if (merge) {
      await setDoc(doc(db, "liveBroadcasts", payload.id), payload, { merge: true });
    } else {
      await setDoc(doc(db, "liveBroadcasts", payload.id), payload);
    }
    return true;
  } catch {
    // Cloud Firestore rules may not allow liveBroadcasts yet; relay + local + URL snapshot keep live feed working.
    return false;
  }
}

export async function startLiveBroadcast(
  ownerUserId: string,
  players: [string, string],
  initial: Omit<LiveBroadcast, "id" | "ownerUserId" | "players" | "updatedAt">
): Promise<{ id: string; broadcast: LiveBroadcast }> {
  const id = safeRandomId();
  const payload = stripUndefined({
    ...initial,
    id,
    ownerUserId: ownerUserId || "guest",
    players,
    updatedAt: new Date().toISOString()
  }) as LiveBroadcast;

  writeLocalBroadcast(payload);
  await Promise.allSettled([
    postRelayBroadcast(payload),
    writeFirestoreBroadcast(payload, false)
  ]);

  return { id, broadcast: payload };
}

export async function publishLiveBroadcast(broadcast: LiveBroadcast): Promise<LiveBroadcast> {
  const payload = stripUndefined({
    ...broadcast,
    updatedAt: new Date().toISOString()
  }) as LiveBroadcast;

  writeLocalBroadcast(payload);
  await Promise.allSettled([
    postRelayBroadcast(payload),
    writeFirestoreBroadcast(payload, true)
  ]);

  return payload;
}

export async function subscribeToLiveBroadcast(
  id: string,
  onData: (broadcast: LiveBroadcast | undefined) => void,
  _onError?: (error: Error) => void,
  initialSnapshotParam?: string | null
): Promise<() => void> {
  let active = true;
  let latestTimestamp = 0;
  let hasEmittedAny = false;

  const emit = (candidate: LiveBroadcast | undefined) => {
    if (!active || !candidate || candidate.id !== id) return;
    const candidateTs = Date.parse(candidate.updatedAt) || 0;
    if (hasEmittedAny && candidateTs > 0 && candidateTs < latestTimestamp) {
      return;
    }
    if (candidateTs > latestTimestamp) {
      latestTimestamp = candidateTs;
    }
    hasEmittedAny = true;
    onData(candidate);
  };

  // 1. Bootstrap immediately from localStorage or URL ?snap= parameter
  const localInitial = readLocalBroadcast(id);
  const urlSnapRaw =
    initialSnapshotParam !== undefined
      ? initialSnapshotParam
      : typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("snap")
        : null;
  const decodedSnap = decodeBroadcastSnapshot(urlSnapRaw);

  if (localInitial && decodedSnap && decodedSnap.id === id) {
    const localTs = Date.parse(localInitial.updatedAt) || 0;
    const snapTs = Date.parse(decodedSnap.updatedAt) || 0;
    emit(localTs >= snapTs ? localInitial : decodedSnap);
  } else if (localInitial) {
    emit(localInitial);
  } else if (decodedSnap && decodedSnap.id === id) {
    emit(decodedSnap);
  }

  // 2. Listen to same-origin BroadcastChannel + storage events for 0ms local updates
  let channel: BroadcastChannel | undefined;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const data = event.data as LiveBroadcast | undefined;
        if (data && data.id === id) {
          emit(data);
        }
      };
    } catch {
      channel = undefined;
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === `${STORAGE_PREFIX}${id}` && event.newValue) {
      try {
        emit(JSON.parse(event.newValue) as LiveBroadcast);
      } catch {
        // Ignore malformed storage data
      }
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  // 3. Poll /api/live-broadcast every 1.5s for cross-device / cross-browser real-time updates
  const pollOnce = async () => {
    const remote = await fetchRelayBroadcast(id);
    if (remote) {
      writeLocalBroadcast(remote);
      emit(remote);
    }
    return remote;
  };

  const initialRelayPromise = pollOnce();
  const pollTimer = typeof window !== "undefined" ? window.setInterval(() => void pollOnce(), 1500) : undefined;

  // 4. Subscribe to Firestore onSnapshot when available (ignoring permission errors cleanly)
  let firestoreUnsub: (() => void) | undefined;
  const firestoreCheckPromise = (async () => {
    try {
      const db = await getFirebaseDb();
      if (!db || !active) return;
      const { doc, onSnapshot } = await import("firebase/firestore");
      if (!active) return;
      firestoreUnsub = onSnapshot(
        doc(db, "liveBroadcasts", id),
        (snapshot) => {
          if (!active) return;
          if (snapshot.exists()) {
            const data = snapshot.data() as LiveBroadcast;
            writeLocalBroadcast(data);
            emit(data);
          }
        },
        () => {
          // Silently rely on HTTP relay + BroadcastChannel + URL snapshot when Firestore rules block read
        }
      );
    } catch {
      // Ignore Firestore init errors
    }
  })();

  // If no source has found the match after initial relay + brief settle window, report not-found
  void Promise.allSettled([initialRelayPromise, firestoreCheckPromise]).then(() => {
    if (!active || hasEmittedAny) return;
    setTimeout(() => {
      if (active && !hasEmittedAny) {
        onData(undefined);
      }
    }, 600);
  });

  return () => {
    active = false;
    if (pollTimer !== undefined && typeof window !== "undefined") {
      window.clearInterval(pollTimer);
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
    try {
      channel?.close();
    } catch {
      // Ignore close errors
    }
    firestoreUnsub?.();
  };
}
