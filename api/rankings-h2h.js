// Serverless Rankings & Head-to-Head route for AceTrack Phase 4 (AcesAPI — acesapi.com)
// Free tier: 500 credits/month. Rankings change weekly, so ALL calls are cached for 24 hours
// with in-flight request coalescing to avoid burning credits.
// Key is read ONLY from process.env.ACESAPI_API_KEY (never exposed to client code or git).

const DAILY_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const TIMEOUT_MS = 7000;
const DEFAULT_BASE_URL = "https://api.acesapi.com/v1";

/** @type {Map<string, { expiresAt: number; payload: Record<string, unknown> }>} */
const cache = new Map();
/** @type {Map<string, Promise<Record<string, unknown>>>} */
const inFlight = new Map();

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=172800");

  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const apiKey = (process.env.ACESAPI_API_KEY || "").trim();
  if (!apiKey) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        configured: false,
        rankings: [],
        h2h: null,
        updatedAt: new Date().toISOString()
      })
    );
    return;
  }

  const url = new URL(req.url || "/api/rankings-h2h", "https://acetrack.local");
  const action = url.searchParams.get("action") === "h2h" ? "h2h" : "rankings";
  const baseUrl = (process.env.ACESAPI_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");

  try {
    if (action === "h2h") {
      const player1 = (url.searchParams.get("player1") || "").trim();
      const player2 = (url.searchParams.get("player2") || "").trim();
      if (!player1 || !player2) {
        res.statusCode = 400;
        res.end(JSON.stringify({ configured: true, error: "player1 and player2 are required" }));
        return;
      }

      const pair = [player1.toLowerCase(), player2.toLowerCase()].sort();
      const cacheKey = `h2h:${pair[0]}::${pair[1]}`;
      const payload = await getOrFetchCached(cacheKey, () => fetchH2h(baseUrl, apiKey, player1, player2));
      res.statusCode = 200;
      res.end(JSON.stringify(payload));
      return;
    }

    const tour = url.searchParams.get("tour") === "wta" ? "wta" : "atp";
    const cacheKey = `rankings:${tour}`;
    const payload = await getOrFetchCached(cacheKey, () => fetchRankings(baseUrl, apiKey, tour));
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (error) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        configured: true,
        unavailable: true,
        rankings: [],
        h2h: null,
        updatedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : "Rankings unavailable"
      })
    );
  }
}

async function getOrFetchCached(cacheKey, fetcher) {
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { ...cached.payload, cached: true };
  }

  let promise = inFlight.get(cacheKey);
  if (!promise) {
    promise = fetcher().finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, promise);
  }

  try {
    const payload = await promise;
    cache.set(cacheKey, { expiresAt: Date.now() + DAILY_CACHE_TTL_MS, payload });
    return { ...payload, cached: false };
  } catch (error) {
    if (cached?.payload) {
      return { ...cached.payload, cached: true, stale: true };
    }
    throw error;
  }
}

async function fetchJsonWithKey(targetUrl, apiKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const response = await fetch(targetUrl, {
    headers: {
      Accept: "application/json",
      "X-API-Key": apiKey,
      Authorization: `Bearer ${apiKey}`
    },
    signal: controller.signal
  }).finally(() => clearTimeout(timer));

  if (!response.ok) {
    throw new Error(`AcesAPI HTTP ${response.status}`);
  }
  return response.json();
}

async function fetchRankings(baseUrl, apiKey, tour) {
  const data = await fetchJsonWithKey(`${baseUrl}/rankings/${tour}?limit=50`, apiKey);
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.rankings)
      ? data.rankings
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.results)
          ? data.results
          : [];

  const rankings = rawList
    .slice(0, 50)
    .map((item, idx) => ({
      rank: Number(item?.rank ?? item?.position ?? idx + 1),
      name: String(item?.name ?? item?.player?.name ?? item?.player_name ?? "").trim(),
      country: String(item?.country ?? item?.player?.country ?? item?.ioc ?? "").trim(),
      points: Number(item?.points ?? item?.ranking_points ?? 0)
    }))
    .filter((row) => row.name.length > 0);

  return {
    configured: true,
    tour,
    updatedAt: new Date().toISOString(),
    rankings
  };
}

async function fetchH2h(baseUrl, apiKey, player1, player2) {
  const qs = new URLSearchParams({ player1, player2 });
  const data = await fetchJsonWithKey(`${baseUrl}/h2h?${qs.toString()}`, apiKey);
  const record = data?.h2h || data?.data || data || {};
  const wins1 = Number(record.player1_wins ?? record.wins1 ?? record.wins?.[0] ?? 0);
  const wins2 = Number(record.player2_wins ?? record.wins2 ?? record.wins?.[1] ?? 0);
  const recentRaw = Array.isArray(record.matches) ? record.matches : Array.isArray(record.recent) ? record.recent : [];

  return {
    configured: true,
    updatedAt: new Date().toISOString(),
    h2h: {
      player1: String(record.player1_name ?? record.player1 ?? player1),
      player2: String(record.player2_name ?? record.player2 ?? player2),
      wins: [Number.isFinite(wins1) ? wins1 : 0, Number.isFinite(wins2) ? wins2 : 0],
      recentMatches: recentRaw.slice(0, 5).map((m, idx) => ({
        id: String(m?.id ?? `h2h-${idx}`),
        tournament: String(m?.tournament ?? m?.event ?? "Match"),
        winner: String(m?.winner ?? ""),
        score: String(m?.score ?? "")
      }))
    }
  };
}
