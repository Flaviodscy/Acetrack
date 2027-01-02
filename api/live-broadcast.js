const MAX_BROADCASTS = 250;
const TTL_MS = 24 * 60 * 60 * 1000;
const REMOTE_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_REMOTE_COMMANDS = 100;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_POSTS = 240;
const RATE_LIMIT_PAIR_CODE_GETS = 10;

function getStore() {
  if (!globalThis.__acetrackLiveBroadcasts) {
    globalThis.__acetrackLiveBroadcasts = new Map();
  }
  return globalThis.__acetrackLiveBroadcasts;
}

function getRtcStore() {
  if (!globalThis.__acetrackLiveRtc) {
    globalThis.__acetrackLiveRtc = new Map();
  }
  return globalThis.__acetrackLiveRtc;
}

function getRemoteStore() {
  if (!globalThis.__acetrackRemoteSessions) {
    globalThis.__acetrackRemoteSessions = new Map();
  }
  return globalThis.__acetrackRemoteSessions;
}

function getPairCodeStore() {
  if (!globalThis.__acetrackPairCodes) {
    globalThis.__acetrackPairCodes = new Map();
  }
  return globalThis.__acetrackPairCodes;
}

function normalizeCode(raw) {
  return String(raw || "").replace(/\D+/g, "").slice(0, 6);
}

function getRateStore() {
  if (!globalThis.__acetrackRateLimit) {
    globalThis.__acetrackRateLimit = new Map();
  }
  return globalThis.__acetrackRateLimit;
}

function checkRateLimit(req, bucketPrefix = "post", limit = RATE_LIMIT_POSTS) {
  const ip =
    (req.headers?.["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const key = `${bucketPrefix}:${ip}`;
  const now = Date.now();
  const rates = getRateStore();
  const entry = rates.get(key);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rates.set(key, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

function pruneStore(store, rtcStore, remoteStore, pairCodeStore) {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now - entry.savedAt > TTL_MS) {
      store.delete(key);
      rtcStore.delete(key);
    }
  }
  while (store.size > MAX_BROADCASTS) {
    const oldestKey = store.keys().next().value;
    if (!oldestKey) break;
    store.delete(oldestKey);
    rtcStore.delete(oldestKey);
  }
  for (const [sessionId, session] of remoteStore.entries()) {
    if (now - session.savedAt > REMOTE_TTL_MS) {
      if (session.pairCode && pairCodeStore.get(session.pairCode) === sessionId) {
        pairCodeStore.delete(session.pairCode);
      }
      remoteStore.delete(sessionId);
    }
  }
}

async function readJsonBody(req) {
  let payload = req.body;
  if (typeof payload === "string") {
    try {
      return JSON.parse(payload);
    } catch {
      return null;
    }
  }
  if (payload && typeof payload === "object") {
    return payload;
  }
  const raw = await new Promise((resolve) => {
    let buf = "";
    req.on("data", (chunk) => {
      buf += chunk;
      if (buf.length > 256_000) req.destroy();
    });
    req.on("end", () => resolve(buf));
    req.on("error", () => resolve(""));
  });
  try {
    return JSON.parse(String(raw || "{}"));
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json");

  const store = getStore();
  const rtcStore = getRtcStore();
  const remoteStore = getRemoteStore();
  const pairCodeStore = getPairCodeStore();
  pruneStore(store, rtcStore, remoteStore, pairCodeStore);

  const urlObj = new URL(req.url || "/", "http://localhost");

  if (req.method === "GET") {
    const rawPairCode = typeof req.query?.pairCode === "string"
      ? req.query.pairCode
      : urlObj.searchParams.get("pairCode") || "";
    if (rawPairCode) {
      if (!checkRateLimit(req, "paircode", RATE_LIMIT_PAIR_CODE_GETS)) {
        res.statusCode = 429;
        res.end(JSON.stringify({ error: "Too many pairing attempts. Wait a minute and try again." }));
        return;
      }
      const code = normalizeCode(rawPairCode);
      const sessionId = code.length === 6 ? pairCodeStore.get(code) : undefined;
      const session = sessionId ? remoteStore.get(sessionId) : undefined;
      if (!session) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: "Code not found or expired" }));
        return;
      }
      res.statusCode = 200;
      res.end(JSON.stringify({
        session: {
          id: session.id,
          token: session.token,
          broadcastId: session.broadcastId,
          players: session.players,
          pairCode: session.pairCode
        }
      }));
      return;
    }

    const remoteSessionId = typeof req.query?.remoteSession === "string"
      ? req.query.remoteSession.trim()
      : urlObj.searchParams.get("remoteSession")?.trim() || "";
    if (remoteSessionId) {
      const token = typeof req.query?.token === "string"
        ? req.query.token.trim()
        : urlObj.searchParams.get("token")?.trim() || "";
      const sinceRaw = typeof req.query?.since === "string"
        ? req.query.since
        : urlObj.searchParams.get("since") || "0";
      const sinceMs = Number(sinceRaw) || 0;
      const session = remoteStore.get(remoteSessionId);
      if (!session) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: "Remote session not found" }));
        return;
      }
      if (!token || session.token !== token) {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: "Forbidden: invalid remote token" }));
        return;
      }
      const commands = session.commands.filter((cmd) => (cmd.createdAtMs || 0) > sinceMs);
      res.statusCode = 200;
      res.end(JSON.stringify({ commands }));
      return;
    }

    const id = typeof req.query?.id === "string"
      ? req.query.id.trim()
      : urlObj.searchParams.get("id")?.trim() || "";
    if (!id) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Missing broadcast id" }));
      return;
    }

    const rtcMode = typeof req.query?.rtc === "string"
      ? req.query.rtc.trim()
      : urlObj.searchParams.get("rtc")?.trim() || "";

    if (rtcMode === "offers") {
      const room = rtcStore.get(id);
      const offers = room ? Array.from(room.offers.values()) : [];
      res.statusCode = 200;
      res.end(JSON.stringify({ offers }));
      return;
    }

    if (rtcMode === "answer") {
      const viewerId = typeof req.query?.viewerId === "string"
        ? req.query.viewerId.trim()
        : urlObj.searchParams.get("viewerId")?.trim() || "";
      const room = rtcStore.get(id);
      const answer = room && viewerId ? room.answers.get(viewerId) ?? null : null;
      res.statusCode = 200;
      res.end(JSON.stringify({ answer }));
      return;
    }

    const entry = store.get(id);
    res.statusCode = 200;
    res.end(JSON.stringify({ broadcast: entry ? entry.data : null }));
    return;
  }

  if (req.method === "POST") {
    if (!checkRateLimit(req)) {
      res.statusCode = 429;
      res.end(JSON.stringify({ error: "Rate limit exceeded" }));
      return;
    }

    const payload = await readJsonBody(req);
    if (!payload || typeof payload !== "object") {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid JSON payload" }));
      return;
    }

    if (payload.action === "remote-init") {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const token = typeof payload.token === "string" ? payload.token.trim() : "";
      const pairCode = normalizeCode(payload.pairCode);
      const broadcastId = typeof payload.broadcastId === "string" && payload.broadcastId.trim()
        ? payload.broadcastId.trim()
        : undefined;
      const players = Array.isArray(payload.players) && payload.players.length === 2
        ? [String(payload.players[0] || "Player 1"), String(payload.players[1] || "Player 2")]
        : ["Player 1", "Player 2"];
      if (!sessionId || !token) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Missing remote session fields" }));
        return;
      }
      const existingSession = remoteStore.get(sessionId);
      if (existingSession && existingSession.token !== token) {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: "Forbidden: invalid remote session token" }));
        return;
      }
      const nextPairCode = pairCode.length === 6 ? pairCode : existingSession?.pairCode || "";
      remoteStore.set(sessionId, {
        id: sessionId,
        token,
        pairCode: nextPairCode,
        broadcastId: broadcastId ?? existingSession?.broadcastId,
        players,
        commands: existingSession?.commands || [],
        savedAt: Date.now()
      });
      if (nextPairCode.length === 6) {
        pairCodeStore.set(nextPairCode, sessionId);
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, sessionId, pairCode: nextPairCode }));
      return;
    }

    if (payload.action === "remote-cmd") {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const token = typeof payload.token === "string" ? payload.token.trim() : "";
      const command = payload.command && typeof payload.command === "object" ? payload.command : null;
      if (!sessionId || !token || !command || typeof command.type !== "string") {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Missing remote command fields" }));
        return;
      }
      const session = remoteStore.get(sessionId);
      if (!session) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: "Remote session not found" }));
        return;
      }
      if (session.token !== token) {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: "Forbidden: invalid remote token" }));
        return;
      }
      session.commands.push({
        ...command,
        sessionId,
        token,
        createdAtMs: Date.now()
      });
      if (session.commands.length > MAX_REMOTE_COMMANDS) {
        session.commands.splice(0, session.commands.length - MAX_REMOTE_COMMANDS);
      }
      session.savedAt = Date.now();
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (payload.action === "rtc-offer" || payload.action === "rtc-answer") {
      const id = typeof payload.id === "string" ? payload.id.trim() : "";
      const viewerId = typeof payload.viewerId === "string" ? payload.viewerId.trim() : "";
      if (!id || !viewerId || !payload.sdp) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Missing WebRTC signaling fields" }));
        return;
      }
      if (payload.action === "rtc-answer") {
        const existingBroadcast = store.get(id);
        const suppliedToken = typeof payload.writeToken === "string" ? payload.writeToken.trim() : "";
        if (existingBroadcast?.writeToken && suppliedToken !== existingBroadcast.writeToken) {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: "Forbidden: invalid broadcast write token for WebRTC answer" }));
          return;
        }
      }
      if (!rtcStore.has(id)) {
        rtcStore.set(id, { offers: new Map(), answers: new Map() });
      }
      const room = rtcStore.get(id);
      if (payload.action === "rtc-offer") {
        room.offers.set(viewerId, { viewerId, sdp: payload.sdp, createdAt: Date.now() });
        room.answers.delete(viewerId);
      } else {
        room.answers.set(viewerId, { viewerId, sdp: payload.sdp, createdAt: Date.now() });
        room.offers.delete(viewerId);
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (typeof payload.id !== "string" || !payload.id.trim()) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid broadcast payload" }));
      return;
    }

    const id = payload.id.trim();
    const writeToken = typeof payload.writeToken === "string" ? payload.writeToken.trim() : "";
    const existing = store.get(id);

    // Enforce broadcast ownership token so spectators/third parties cannot hijack an active broadcast
    if (existing && existing.writeToken && writeToken !== existing.writeToken) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: "Forbidden: invalid broadcast write token" }));
      return;
    }

    const cleanBroadcast = { ...payload };
    delete cleanBroadcast.writeToken;
    cleanBroadcast.updatedAt = new Date().toISOString();

    store.set(id, {
      data: cleanBroadcast,
      writeToken: existing?.writeToken || writeToken || "",
      savedAt: Date.now()
    });

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, id }));
    return;
  }

  res.statusCode = 405;
  res.end(JSON.stringify({ error: "Method not allowed" }));
}
