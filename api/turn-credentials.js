const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

const RATE_WINDOW_MS = 60 * 1000;
const MAX_TURN_REQUESTS_PER_IP = 20;

function checkTurnRateLimit(req) {
  if (!globalThis.__acetrackTurnRates) {
    globalThis.__acetrackTurnRates = new Map();
  }
  const store = globalThis.__acetrackTurnRates;
  const ip =
    (req.headers?.["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    store.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= MAX_TURN_REQUESTS_PER_IP) return false;
  entry.count += 1;
  return true;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET" && req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  if (!checkTurnRateLimit(req)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "rate-limited-stun-fallback" }));
    return;
  }

  const tokenId = (process.env.CF_TURN_TOKEN_ID || "").trim();
  const apiToken = (process.env.CF_TURN_API_TOKEN || "").trim();

  if (!tokenId || !apiToken) {
    res.statusCode = 200;
    res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-only" }));
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const upstream = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(tokenId)}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ ttl: 3600 }),
        signal: controller.signal
      }
    ).finally(() => clearTimeout(timer));

    if (!upstream.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-fallback" }));
      return;
    }

    const data = await upstream.json();
    const iceServers = Array.isArray(data?.iceServers)
      ? data.iceServers
      : data?.iceServers
        ? [data.iceServers]
        : DEFAULT_ICE_SERVERS;

    res.statusCode = 200;
    res.end(JSON.stringify({ iceServers, provider: "cloudflare-turn" }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-fallback" }));
  }
}
