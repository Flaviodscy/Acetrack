// Serverless Pro Live Scores route for AceTrack Phase 3 (Live Tennis API — livetennisapi.com)
// Free tier: 100 requests/day. ALL calls go through this route with a shared 2-minute cache
// and in-flight request coalescing so concurrent users never burn extra credits.
// Key is read ONLY from process.env.LIVETENNIS_API_KEY (never exposed to client code or git).

const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes shared across all users
const TIMEOUT_MS = 6000;
const DEFAULT_ENDPOINT = "https://api.livetennisapi.com/v1/matches/live";

/** @type {{ expiresAt: number; payload: Record<string, unknown> } | null} */
let sharedCache = null;
/** @type {Promise<Record<string, unknown>> | null} */
let inFlightRequest = null;

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=240");

  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const apiKey = (process.env.LIVETENNIS_API_KEY || "").trim();
  if (!apiKey) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        configured: false,
        matches: [],
        updatedAt: new Date().toISOString()
      })
    );
    return;
  }

  const now = Date.now();
  if (sharedCache && sharedCache.expiresAt > now) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ...sharedCache.payload, cached: true }));
    return;
  }

  try {
    if (!inFlightRequest) {
      inFlightRequest = fetchAndNormalizeLiveMatches(apiKey).finally(() => {
        inFlightRequest = null;
      });
    }
    const payload = await inFlightRequest;
    sharedCache = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
    res.statusCode = 200;
    res.end(JSON.stringify({ ...payload, cached: false }));
  } catch (error) {
    if (sharedCache?.payload) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ...sharedCache.payload, cached: true, stale: true }));
      return;
    }
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        configured: true,
        unavailable: true,
        matches: [],
        updatedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : "Live scores unavailable"
      })
    );
  }
}

async function fetchAndNormalizeLiveMatches(apiKey) {
  const endpoint = (process.env.LIVETENNIS_API_URL || DEFAULT_ENDPOINT).trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/json",
      "X-API-Key": apiKey,
      Authorization: `Bearer ${apiKey}`
    },
    signal: controller.signal
  }).finally(() => clearTimeout(timer));

  if (!response.ok) {
    throw new Error(`Live Tennis API HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.matches)
      ? data.matches
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.results)
          ? data.results
          : [];

  const matches = rawList.slice(0, 20).map(normalizeMatch).filter(Boolean);
  return {
    configured: true,
    unavailable: false,
    updatedAt: new Date().toISOString(),
    matches
  };
}

function normalizeMatch(raw, idx) {
  if (!raw || typeof raw !== "object") return null;

  const p1 =
    stringVal(raw.player1?.name) ||
    stringVal(raw.home?.name) ||
    stringVal(raw.player1_name) ||
    stringVal(raw.players?.[0]?.name) ||
    stringVal(raw.players?.[0]) ||
    "Player 1";
  const p2 =
    stringVal(raw.player2?.name) ||
    stringVal(raw.away?.name) ||
    stringVal(raw.player2_name) ||
    stringVal(raw.players?.[1]?.name) ||
    stringVal(raw.players?.[1]) ||
    "Player 2";

  const tournament =
    stringVal(raw.tournament?.name) ||
    stringVal(raw.tournament_name) ||
    stringVal(raw.tournament) ||
    stringVal(raw.event?.name) ||
    "Pro Tour";

  const rawSets = Array.isArray(raw.sets)
    ? raw.sets
    : Array.isArray(raw.score?.sets)
      ? raw.score.sets
      : [];
  const sets = rawSets
    .map((s) => {
      if (Array.isArray(s) && s.length >= 2) return [numOrStr(s[0]), numOrStr(s[1])];
      if (s && typeof s === "object") {
        return [
          numOrStr(s.player1 ?? s.home ?? s.p1 ?? s.games?.[0] ?? 0),
          numOrStr(s.player2 ?? s.away ?? s.p2 ?? s.games?.[1] ?? 0)
        ];
      }
      return null;
    })
    .filter(Boolean);

  const games = extractPair(raw.current_game ?? raw.games ?? raw.score?.games);
  const points = extractPair(raw.points ?? raw.point_score ?? raw.score?.points);
  const server = parseServer(raw.server ?? raw.serving ?? raw.current_server);

  return {
    id: stringVal(raw.id ?? raw.match_id) || `pro-live-${idx}`,
    tournament,
    round: stringVal(raw.round ?? raw.stage) || "",
    status: stringVal(raw.status) || "Live",
    players: [p1, p2],
    sets,
    games,
    points,
    server
  };
}

function extractPair(value) {
  if (Array.isArray(value) && value.length >= 2) {
    return [numOrStr(value[0]), numOrStr(value[1])];
  }
  if (value && typeof value === "object") {
    const a = value.player1 ?? value.home ?? value.p1;
    const b = value.player2 ?? value.away ?? value.p2;
    if (a !== undefined && b !== undefined) return [numOrStr(a), numOrStr(b)];
  }
  return null;
}

function parseServer(raw) {
  if (raw === 0 || raw === "0" || raw === 1 || raw === "1") {
    return Number(raw) === 1 ? 1 : 0;
  }
  if (typeof raw === "string") {
    const s = raw.toLowerCase();
    if (s.includes("home") || s.includes("player1") || s === "p1") return 0;
    if (s.includes("away") || s.includes("player2") || s === "p2") return 1;
  }
  return null;
}

function stringVal(value) {
  return typeof value === "string" ? value.trim() : "";
}

function numOrStr(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string") return value.trim();
  return "0";
}
