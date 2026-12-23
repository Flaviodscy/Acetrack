const MAX_BROADCASTS = 250;
const TTL_MS = 24 * 60 * 60 * 1000;

function getStore() {
  if (!globalThis.__acetrackLiveBroadcasts) {
    globalThis.__acetrackLiveBroadcasts = new Map();
  }
  return globalThis.__acetrackLiveBroadcasts;
}

function pruneStore(store) {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now - entry.savedAt > TTL_MS) {
      store.delete(key);
    }
  }
  while (store.size > MAX_BROADCASTS) {
    const oldestKey = store.keys().next().value;
    if (!oldestKey) break;
    store.delete(oldestKey);
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json");

  const store = getStore();
  pruneStore(store);

  if (req.method === "GET") {
    const id = typeof req.query?.id === "string"
      ? req.query.id.trim()
      : new URL(req.url || "/", "http://localhost").searchParams.get("id")?.trim() || "";
    if (!id) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Missing broadcast id" }));
      return;
    }
    const entry = store.get(id);
    res.statusCode = 200;
    res.end(JSON.stringify({ broadcast: entry ? entry.data : null }));
    return;
  }

  if (req.method === "POST") {
    let payload = req.body;
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload);
      } catch {
        payload = null;
      }
    }
    if (!payload || typeof payload !== "object") {
      const raw = await new Promise((resolve) => {
        let buf = "";
        req.on("data", (chunk) => {
          buf += chunk;
          if (buf.length > 128_000) req.destroy();
        });
        req.on("end", () => resolve(buf));
        req.on("error", () => resolve(""));
      });
      try {
        payload = JSON.parse(String(raw || "{}"));
      } catch {
        payload = null;
      }
    }

    if (!payload || typeof payload.id !== "string" || !payload.id.trim()) {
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
