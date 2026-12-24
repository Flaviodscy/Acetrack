const MAX_BROADCASTS = 250;
const TTL_MS = 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_POSTS = 180;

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

function getRateStore() {
  if (!globalThis.__acetrackRateLimit) {
    globalThis.__acetrackRateLimit = new Map();
  }
  return globalThis.__acetrackRateLimit;
}

function checkRateLimit(req) {
  const ip =
    (req.headers?.["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const rates = getRateStore();
  const entry = rates.get(ip);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rates.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_LIMIT_POSTS;
}

function pruneStore(store, rtcStore) {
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
  pruneStore(store, rtcStore);

  const urlObj = new URL(req.url || "/", "http://localhost");

  if (req.method === "GET") {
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

    if (payload.action === "rtc-offer" || payload.action === "rtc-answer") {
      const id = typeof payload.id === "string" ? payload.id.trim() : "";
      const viewerId = typeof payload.viewerId === "string" ? payload.viewerId.trim() : "";
      if (!id || !viewerId || !payload.sdp) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Missing WebRTC signaling fields" }));
        return;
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
