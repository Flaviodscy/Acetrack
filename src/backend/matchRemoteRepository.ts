import { getFirebaseDb } from "./firebaseClient";
import { safeRandomId } from "../lib/safeId";

export type MatchRemoteCorner = {
  x: number;
  y: number;
};

export type MatchRemoteCommandType =
  | "aceA"
  | "aceB"
  | "end"
  | "pointA"
  | "pointB"
  | "undo"
  | "flipLast"
  | "setAiCamera"
  | "setAutoScore"
  | "setVoiceCalls"
  | "setDoubles"
  | "swapSides"
  | "setLocked"
  | "resetCorners"
  | "setCorners"
  | "nudgeCorner";

export type MatchRemoteCommandPayload = {
  enabled?: boolean;
  corners?: [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner];
  cornerIndex?: 0 | 1 | 2 | 3 | "all";
  dx?: number;
  dy?: number;
};

export type MatchRemoteSession = {
  active: boolean;
  createdAt: string;
  id: string;
  ownerUserId: string;
  players: [string, string];
  token: string;
  pairCode: string;
  broadcastId?: string;
  updatedAt: string;
};

export type MatchRemoteCommand = {
  createdAt: string;
  handled?: boolean;
  id: string;
  sessionId: string;
  token: string;
  type: MatchRemoteCommandType;
  payload?: MatchRemoteCommandPayload;
};

export type RedeemedRemoteSession = {
  sessionId: string;
  token: string;
  pairCode: string;
  broadcastId?: string;
  players: [string, string];
};

const REMOTE_SESSION_PREFIX = "acetrack:remote-session:";
const REMOTE_CODE_PREFIX = "acetrack:remote-code:";
const REMOTE_CMD_PREFIX = "acetrack:remote-cmds:";
const REMOTE_CHANNEL_NAME = "acetrack-remote-cmd";
const LOCAL_TTL_MS = 2 * 60 * 60 * 1000;

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(stripUndefined) as unknown as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entryValue]) => entryValue !== undefined)
        .map(([key, entryValue]) => [key, stripUndefined(entryValue)])
    ) as T;
  }
  return value;
}

export function generatePairCode(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
  } catch {
    // Fall through to Math.random
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

export function normalizePairCode(input: string): string {
  const digits = String(input || "").replace(/\D+/g, "");
  return digits.length === 6 ? digits : "";
}

export function formatPairCode(code: string): string {
  const digits = String(code || "").replace(/\D+/g, "").slice(0, 6);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}

export function clampCornerValue(value: number): number {
  const safe = Number.isFinite(value) ? value : 0.5;
  return Math.round(Math.max(0.03, Math.min(0.97, safe)) * 10000) / 10000;
}

export function applyCornerNudge(
  corners: [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner],
  cornerIndex: 0 | 1 | 2 | 3 | "all",
  dx: number,
  dy: number
): [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner] {
  return corners.map((pt, idx) => {
    if (cornerIndex === "all" || cornerIndex === idx) {
      return {
        x: clampCornerValue(pt.x + dx),
        y: clampCornerValue(pt.y + dy)
      };
    }
    return { x: pt.x, y: pt.y };
  }) as [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner];
}

function saveLocalSession(session: MatchRemoteSession) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${REMOTE_SESSION_PREFIX}${session.id}`, JSON.stringify(session));
    if (session.pairCode) {
      window.localStorage.setItem(
        `${REMOTE_CODE_PREFIX}${session.pairCode}`,
        JSON.stringify({
          sessionId: session.id,
          token: session.token,
          pairCode: session.pairCode,
          broadcastId: session.broadcastId,
          players: session.players,
          savedAt: Date.now()
        })
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalByPairCode(code: string): RedeemedRemoteSession | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(`${REMOTE_CODE_PREFIX}${code}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as RedeemedRemoteSession & { savedAt?: number };
    if (parsed.savedAt && Date.now() - parsed.savedAt > LOCAL_TTL_MS) {
      window.localStorage.removeItem(`${REMOTE_CODE_PREFIX}${code}`);
      return undefined;
    }
    if (!parsed.sessionId || !parsed.token) return undefined;
    return {
      sessionId: parsed.sessionId,
      token: parsed.token,
      pairCode: parsed.pairCode || code,
      broadcastId: parsed.broadcastId,
      players: Array.isArray(parsed.players) && parsed.players.length === 2
        ? [String(parsed.players[0]), String(parsed.players[1])]
        : ["Player 1", "Player 2"]
    };
  } catch {
    return undefined;
  }
}

function appendLocalCommand(command: MatchRemoteCommand) {
  if (typeof window === "undefined") return;
  try {
    const key = `${REMOTE_CMD_PREFIX}${command.sessionId}`;
    const raw = window.localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as MatchRemoteCommand[]) : [];
    const next = [...list.slice(-49), command];
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      channel.postMessage(command);
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

async function postRelayInit(session: MatchRemoteSession): Promise<boolean> {
  if (typeof fetch === "undefined") return false;
  try {
    const res = await fetch("/api/live-broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "remote-init",
        sessionId: session.id,
        token: session.token,
        pairCode: session.pairCode,
        broadcastId: session.broadcastId,
        players: session.players
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function postRelayCommand(sessionId: string, token: string, command: MatchRemoteCommand): Promise<boolean> {
  if (typeof fetch === "undefined") return false;
  try {
    const res = await fetch("/api/live-broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "remote-cmd",
        sessionId,
        token,
        command
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchRelayPairCode(code: string): Promise<RedeemedRemoteSession | undefined> {
  if (typeof fetch === "undefined") return undefined;
  try {
    const res = await fetch(`/api/live-broadcast?pairCode=${encodeURIComponent(code)}`, {
      cache: "no-store"
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      session?: {
        id?: string;
        token?: string;
        pairCode?: string;
        broadcastId?: string;
        players?: [string, string];
      };
    };
    const s = data?.session;
    if (!s?.id || !s?.token) return undefined;
    return {
      sessionId: s.id,
      token: s.token,
      pairCode: s.pairCode || code,
      broadcastId: s.broadcastId,
      players: Array.isArray(s.players) && s.players.length === 2 ? s.players : ["Player 1", "Player 2"]
    };
  } catch {
    return undefined;
  }
}

async function writeFirestoreSession(session: MatchRemoteSession): Promise<boolean> {
  if (!session.ownerUserId || session.ownerUserId === "guest") return false;
  try {
    const db = await getFirebaseDb();
    if (!db) return false;
    const { doc, setDoc, Timestamp } = await import("firebase/firestore");
    const cleanSession = stripUndefined(session);
    await setDoc(doc(db, "matchRemotes", session.id), cleanSession);
    if (session.pairCode) {
      const expiresAtMs = Date.now() + LOCAL_TTL_MS;
      await setDoc(
        doc(db, "remotePairCodes", session.pairCode),
        {
          ...stripUndefined({
            pairCode: session.pairCode,
            sessionId: session.id,
            token: session.token,
            broadcastId: session.broadcastId,
            players: session.players,
            ownerUserId: session.ownerUserId,
            createdAt: session.createdAt,
            updatedAt: session.updatedAt,
            expiresAt: new Date(expiresAtMs).toISOString()
          }),
          // Added after stripUndefined so the Timestamp instance is preserved (rules refuse reads of expired codes)
          expiresAtTs: Timestamp.fromMillis(expiresAtMs)
        }
      );
    }
    return true;
  } catch {
    return false;
  }
}

async function readFirestorePairCode(code: string): Promise<RedeemedRemoteSession | undefined> {
  try {
    const db = await getFirebaseDb();
    if (!db) return undefined;
    const { doc, getDoc } = await import("firebase/firestore");
    const snap = await getDoc(doc(db, "remotePairCodes", code));
    if (!snap.exists()) return undefined;
    const data = snap.data() as {
      sessionId?: string;
      token?: string;
      pairCode?: string;
      broadcastId?: string;
      players?: [string, string];
      expiresAt?: string;
    };
    if (data.expiresAt && new Date(data.expiresAt).getTime() < Date.now()) {
      return undefined;
    }
    if (!data.sessionId || !data.token) return undefined;
    return {
      sessionId: data.sessionId,
      token: data.token,
      pairCode: data.pairCode || code,
      broadcastId: data.broadcastId,
      players: Array.isArray(data.players) && data.players.length === 2 ? data.players : ["Player 1", "Player 2"]
    };
  } catch {
    return undefined;
  }
}

export async function createMatchRemoteSession(
  ownerUserId: string,
  players: [string, string],
  broadcastId?: string
): Promise<MatchRemoteSession> {
  const now = new Date().toISOString();
  const session: MatchRemoteSession = {
    active: true,
    createdAt: now,
    id: safeRandomId(),
    ownerUserId: ownerUserId || "guest",
    players: [players[0] || "Player 1", players[1] || "Player 2"],
    token: safeRandomId(),
    pairCode: generatePairCode(),
    broadcastId,
    updatedAt: now
  };

  saveLocalSession(session);
  await Promise.allSettled([postRelayInit(session), writeFirestoreSession(session)]);
  return session;
}

export async function updateMatchRemoteBroadcast(
  session: MatchRemoteSession,
  broadcastId: string
): Promise<MatchRemoteSession> {
  const next: MatchRemoteSession = {
    ...session,
    broadcastId,
    updatedAt: new Date().toISOString()
  };
  saveLocalSession(next);
  await Promise.allSettled([postRelayInit(next), writeFirestoreSession(next)]);
  return next;
}

export async function redeemRemotePairCode(rawCode: string): Promise<RedeemedRemoteSession> {
  const code = normalizePairCode(rawCode);
  if (!code) {
    throw new Error("Enter a valid 6-digit tripod code.");
  }

  const localHit = readLocalByPairCode(code);
  if (localHit) {
    // Also check remote sources silently only if broadcastId is missing
    if (localHit.broadcastId) return localHit;
    const [relayHit, firestoreHit] = await Promise.all([
      fetchRelayPairCode(code),
      readFirestorePairCode(code)
    ]);
    return {
      ...localHit,
      broadcastId: firestoreHit?.broadcastId ?? relayHit?.broadcastId ?? localHit.broadcastId
    };
  }

  const [firestoreHit, relayHit] = await Promise.all([
    readFirestorePairCode(code),
    fetchRelayPairCode(code)
  ]);

  const found = firestoreHit ?? relayHit;
  if (!found) {
    throw new Error("Tripod code not found or expired. Check the 6-digit code on your mounted phone.");
  }
  return found;
}

export async function sendMatchRemoteCommand(
  sessionId: string,
  token: string,
  type: MatchRemoteCommandType,
  payload?: MatchRemoteCommandPayload
): Promise<void> {
  const command: MatchRemoteCommand = stripUndefined({
    id: safeRandomId(),
    createdAt: new Date().toISOString(),
    handled: false,
    sessionId,
    token,
    type,
    payload
  });

  appendLocalCommand(command);

  const firestoreTask = (async () => {
    const db = await getFirebaseDb();
    if (!db) return false;
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, "matchRemotes", sessionId, "commands", command.id), command);
    return true;
  })();

  await Promise.allSettled([
    postRelayCommand(sessionId, token, command),
    firestoreTask
  ]);
}

export async function markMatchRemoteCommandHandled(sessionId: string, commandId: string) {
  try {
    const db = await getFirebaseDb();
    if (!db) return;
    const { doc, updateDoc } = await import("firebase/firestore");
    await updateDoc(doc(db, "matchRemotes", sessionId, "commands", commandId), {
      handled: true,
      handledAt: new Date().toISOString()
    });
  } catch {
    // Ignore when local/relay mode handles command
  }
}

export async function subscribeToMatchRemoteCommands(
  sessionOrId: MatchRemoteSession | string,
  onCommand: (command: MatchRemoteCommand) => void | Promise<void>,
  onError?: (error: unknown) => void
): Promise<() => void> {
  const sessionId = typeof sessionOrId === "string" ? sessionOrId : sessionOrId.id;
  const sessionToken = typeof sessionOrId === "string" ? "" : sessionOrId.token;
  const seenIds = new Set<string>();
  const startedAtMs = Date.now() - 2500;
  let lastPollMs = startedAtMs;
  let stopped = false;

  const dispatch = (cmd: MatchRemoteCommand | undefined) => {
    if (stopped || !cmd || !cmd.id || !cmd.type) return;
    if (cmd.sessionId !== sessionId) return;
    if (sessionToken && cmd.token !== sessionToken) return;
    if (seenIds.has(cmd.id)) return;
    seenIds.add(cmd.id);
    if (cmd.handled) return;
    void onCommand(cmd);
  };

  // 1. BroadcastChannel (instant same-browser multi-tab sync)
  let channel: BroadcastChannel | undefined;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      channel.onmessage = (event) => {
        dispatch(event.data as MatchRemoteCommand | undefined);
      };
    } catch {
      channel = undefined;
    }
  }

  // 2. localStorage storage event fallback
  const onStorage = (event: StorageEvent) => {
    if (event.key !== `${REMOTE_CMD_PREFIX}${sessionId}` || !event.newValue) return;
    try {
      const list = JSON.parse(event.newValue) as MatchRemoteCommand[];
      if (Array.isArray(list)) {
        for (const cmd of list) {
          const ts = Date.parse(cmd.createdAt || "");
          if (!Number.isFinite(ts) || ts >= startedAtMs) {
            dispatch(cmd);
          }
        }
      }
    } catch {
      // Ignore malformed storage entries
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  // 3. Relay API polling (/api/live-broadcast)
  let pollTimer: number | undefined;
  if (typeof window !== "undefined" && sessionToken && typeof fetch !== "undefined") {
    const pollRelay = async () => {
      if (stopped) return;
      try {
        const res = await fetch(
          `/api/live-broadcast?remoteSession=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}&since=${lastPollMs}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          commands?: Array<MatchRemoteCommand & { createdAtMs?: number }>;
        };
        for (const cmd of data.commands ?? []) {
          if (cmd.createdAtMs && cmd.createdAtMs > lastPollMs) {
            lastPollMs = cmd.createdAtMs;
          }
          dispatch(cmd);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    void pollRelay();
    pollTimer = window.setInterval(() => void pollRelay(), 900);
  }

  // 4. Firestore real-time subscription (cross-device / cross-instance serverless)
  let firestoreUnsub: (() => void) | undefined;
  try {
    const db = await getFirebaseDb();
    if (db && !stopped) {
      const { collection, onSnapshot } = await import("firebase/firestore");
      firestoreUnsub = onSnapshot(
        collection(db, "matchRemotes", sessionId, "commands"),
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type !== "added") return;
            const command = { ...change.doc.data(), id: change.doc.id } as MatchRemoteCommand;
            dispatch(command);
          });
        },
        (error) => {
          onError?.(error);
        }
      );
    }
  } catch (error) {
    onError?.(error);
  }

  return () => {
    stopped = true;
    if (pollTimer !== undefined) window.clearInterval(pollTimer);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
    try {
      channel?.close();
    } catch {
      // Ignore close error
    }
    firestoreUnsub?.();
  };
}
