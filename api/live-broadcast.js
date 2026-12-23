const MAX_BROADCASTS = 250;
const TTL_MS = 24 * 60 * 60 * 1000;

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
    const existing = store.get(id);
    const incomingTs = Date.parse(payload.updatedAt || "") || Date.now();
    const existingTs = existing ? Date.parse(existing.data?.updatedAt || "") || 0 : 0;

    if (!existing || incomingTs >= existingTs) {
      store.set(id, {
        data: payload,
        savedAt: Date.now()
      });
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, id }));
    return;
  }

  res.statusCode = 405;
  res.end(JSON.stringify({ error: "Method not allowed" }));
}
