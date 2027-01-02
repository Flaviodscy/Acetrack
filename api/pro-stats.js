// Serverless Pro Stats & Search route for AceTrack (AcesAPI — https://acesapi.com/docs)
// Free tier: 500 credits/month (search_players=1, get_rankings=2, get_player=5).
// Scale rule: NEVER call AcesAPI per screen load; enforce strict HTTP CDN + in-memory caching:
//   - rankings: 24 hours (86400s)
//   - player profile/stats: 7 days (604800s)
//   - player search: 30 days (2592000s)
// API key is read ONLY from process.env.ACESAPI_API_KEY (never exposed to browser or git).
// No betting/odds endpoints are ever called.

const DEFAULT_BASE_URL = "https://mcp.acesapi.com/v1";
const TIMEOUT_MS = 7500;

const TTL_RANKINGS_S = 24 * 60 * 60; // 24 hours
const TTL_PLAYER_S = 7 * 24 * 60 * 60; // 7 days
const TTL_SEARCH_S = 30 * 24 * 60 * 60; // 30 days

const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_IP = 60;

/** @type {Map<string, { expiresAt: number; payload: Record<string, unknown> }>} */
const memoryCache = new Map();
/** @type {Map<string, Promise<Record<string, unknown>>>} */
const inFlight = new Map();

function checkRateLimit(req) {
  if (!globalThis.__acetrackProStatsRates) {
    globalThis.__acetrackProStatsRates = new Map();
  }
  const store = globalThis.__acetrackProStatsRates;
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
  if (entry.count >= MAX_REQUESTS_PER_IP) return false;
  entry.count += 1;
  return true;
}

function toFiniteNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizePct(value) {
  const num = toFiniteNumber(value);
  if (num === null) return null;
  // AcesAPI returns ratios like 0.796; support both 0..1 and 0..100 cleanly
  const pct = num <= 1 && num >= 0 ? num * 100 : num;
  return Math.round(pct * 10) / 10;
}

function normalizeTour(raw) {
  return String(raw || "").trim().toLowerCase() === "wta" ? "wta" : "atp";
}

function tourToAcesLeague(tour) {
  return tour === "wta" ? "wta" : "tennis";
}

function setCacheHeaders(res, maxAgeSeconds, swrSeconds) {
  res.setHeader(
    "Cache-Control",
    `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=${swrSeconds}`
  );
}

async function postAcesApi(baseUrl, apiKey, toolName, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/${toolName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-key": apiKey
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (response.status === 402 || response.status === 429) {
      const err = new Error(`AcesAPI quota/rate limit (${response.status})`);
      err.code = "credits_exhausted";
      throw err;
    }
    if (!response.ok) {
      const err = new Error(`AcesAPI HTTP ${response.status}`);
      err.code = "upstream_error";
      throw err;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getOrFetchCached(cacheKey, ttlSeconds, fetcher) {
  const now = Date.now();
  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { ...cached.payload, cached: true, stale: false };
  }

  let promise = inFlight.get(cacheKey);
  if (!promise) {
    promise = fetcher().finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, promise);
  }

  try {
    const payload = await promise;
    memoryCache.set(cacheKey, { expiresAt: Date.now() + ttlSeconds * 1000, payload });
    return { ...payload, cached: false, stale: false };
  } catch (error) {
    if (cached?.payload) {
      return { ...cached.payload, cached: true, stale: true };
    }
    throw error;
  }
}

function trimRankingsResponse(data, tour) {
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.rankings)
      ? data.rankings
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.results)
          ? data.results
          : [];

  const rankingDate = String(
    data?.ranking_date ?? data?.date ?? rawList[0]?.ranking_date ?? ""
  ).trim();

  const rankings = rawList
    .slice(0, 50)
    .map((item, idx) => {
      const id = String(item?.player_id ?? item?.id ?? item?.player?.player_id ?? "").trim();
      const name = String(item?.name ?? item?.player_name ?? item?.player?.name ?? "").trim();
      const country = String(item?.country ?? item?.ioc ?? item?.player?.country ?? "").trim().slice(0, 8);
      return {
        id,
        rank: toFiniteNumber(item?.rank ?? item?.position) ?? idx + 1,
        name,
        country,
        points: toFiniteNumber(item?.points ?? item?.ranking_points) ?? 0
      };
    })
    .filter((row) => row.name.length > 0);

  return {
    configured: true,
    action: "rankings",
    tour,
    fetchedAt: new Date().toISOString(),
    dataDate: rankingDate || new Date().toISOString(),
    rankings
  };
}

function trimSearchResponse(data, tour, query) {
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.players)
      ? data.players
      : Array.isArray(data?.results)
        ? data.results
        : Array.isArray(data?.data)
          ? data.data
          : [];

  const players = rawList
    .slice(0, 12)
    .map((item) => ({
      id: String(item?.player_id ?? item?.id ?? "").trim(),
      name: String(item?.name ?? item?.full_name ?? "").trim(),
      country: String(item?.country ?? item?.ioc ?? "").trim().slice(0, 8),
      countryName: String(item?.country_name ?? "").trim().slice(0, 48),
      tour: String(item?.tour ?? tour).toLowerCase() === "wta" ? "wta" : "atp"
    }))
    .filter((p) => p.id.length > 0 && p.name.length > 0);

  return {
    configured: true,
    action: "search",
    tour,
    query,
    fetchedAt: new Date().toISOString(),
    players
  };
}

function trimPlayerResponse(data, tour, requestedId) {
  const playerObj = data?.player || data?.data?.player || data || {};
  const rankingObj = data?.ranking || data?.data?.ranking || {};
  const ratingObj = data?.rating || data?.data?.rating || {};
  const bySurface = ratingObj?.by_surface || {};
  const recordObj = data?.record || data?.data?.record || {};

  const setsWon = toFiniteNumber(recordObj?.sets_won);
  const setsLost = toFiniteNumber(recordObj?.sets_lost);
  const setsTotal = setsWon !== null && setsLost !== null ? setsWon + setsLost : 0;

  const tbWon = toFiniteNumber(recordObj?.tiebreaks_won);
  const tbLost = toFiniteNumber(recordObj?.tiebreaks_lost);
  const tbTotal = tbWon !== null && tbLost !== null ? tbWon + tbLost : 0;

  // Optional serve/shot fields if AcesAPI adds them in future releases (never fabricated)
  const serveSrc = data?.serve_stats || data?.stats || {};
  const firstServePct = normalizePct(serveSrc?.first_serve_pct ?? serveSrc?.firstServePct);
  const acesPerMatch = toFiniteNumber(serveSrc?.aces_per_match ?? serveSrc?.acesPerMatch);
  const doubleFaultsPerMatch = toFiniteNumber(
    serveSrc?.double_faults_per_match ?? serveSrc?.doubleFaultsPerMatch
  );
  const winnersPerMatch = toFiniteNumber(serveSrc?.winners_per_match ?? serveSrc?.winnersPerMatch);
  const unforcedErrorsPerMatch = toFiniteNumber(
    serveSrc?.unforced_errors_per_match ?? serveSrc?.unforcedErrorsPerMatch
  );
  const hasGranularServeStats =
    firstServePct !== null ||
    acesPerMatch !== null ||
    doubleFaultsPerMatch !== null ||
    winnersPerMatch !== null ||
    unforcedErrorsPerMatch !== null;

  const rankingDate = String(rankingObj?.ranking_date || ratingObj?.as_of || "").trim();
  const fetchedAt = new Date().toISOString();

  return {
    configured: true,
    action: "player",
    tour: String(data?.tour || tour).toLowerCase() === "wta" ? "wta" : "atp",
    fetchedAt,
    dataDate: rankingDate || fetchedAt,
    player: {
      id: String(playerObj?.player_id ?? playerObj?.id ?? requestedId).trim(),
      name: String(playerObj?.name ?? "").trim(),
      country: String(playerObj?.country ?? "").trim().slice(0, 8),
      countryName: String(playerObj?.country_name ?? "").trim().slice(0, 48),
      plays: String(playerObj?.plays ?? "").trim().slice(0, 16),
      rank: toFiniteNumber(rankingObj?.rank),
      points: toFiniteNumber(rankingObj?.points),
      rankingDate: rankingDate || null,
      elo: {
        overall: toFiniteNumber(ratingObj?.overall),
        peak: toFiniteNumber(ratingObj?.peak),
        hard: toFiniteNumber(bySurface?.hard?.rating),
        clay: toFiniteNumber(bySurface?.clay?.rating),
        grass: toFiniteNumber(bySurface?.grass?.rating),
        asOf: String(ratingObj?.as_of || "").trim() || null
      },
      record: {
        wins: toFiniteNumber(recordObj?.wins),
        losses: toFiniteNumber(recordObj?.losses),
        winPct: normalizePct(recordObj?.win_pct),
        setsWon,
        setsLost,
        setsWonPct: setsTotal > 0 ? Math.round((setsWon / setsTotal) * 1000) / 10 : null,
        gamesWon: toFiniteNumber(recordObj?.games_won),
        gamesLost: toFiniteNumber(recordObj?.games_lost),
        gamesWonPct: normalizePct(recordObj?.games_won_pct),
        tiebreaksWon: tbWon,
        tiebreaksLost: tbLost,
        tiebreaksWonPct: tbTotal > 0 ? Math.round((tbWon / tbTotal) * 1000) / 10 : null,
        titles: toFiniteNumber(recordObj?.titles)
      },
      serveStats: hasGranularServeStats
        ? {
            firstServePct,
            acesPerMatch,
            doubleFaultsPerMatch,
            winnersPerMatch,
            unforcedErrorsPerMatch
          }
        : null
    }
  };
}

export function __clearProStatsCacheForTests() {
  memoryCache.clear();
  inFlight.clear();
  if (globalThis.__acetrackProStatsRates) {
    globalThis.__acetrackProStatsRates.clear();
  }
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  if (!checkRateLimit(req)) {
    res.statusCode = 429;
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ error: "Too many requests" }));
    return;
  }

  const apiKey = String(process.env.ACESAPI_API_KEY || "").trim();
  const url = new URL(req.url || "/api/pro-stats", "https://acetrack.local");
  const action = String(url.searchParams.get("action") || "").trim().toLowerCase();
  const tour = normalizeTour(url.searchParams.get("tour"));
  const league = tourToAcesLeague(tour);
  const baseUrl = String(process.env.ACESAPI_BASE_URL || DEFAULT_BASE_URL)
    .trim()
    .replace(/\/+$/, "");

  if (!["rankings", "search", "player"].includes(action)) {
    res.statusCode = 400;
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ error: "Invalid action. Use rankings, search, or player." }));
    return;
  }

  if (!apiKey) {
    res.statusCode = 200;
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        configured: false,
        action,
        tour,
        fetchedAt: new Date().toISOString()
      })
    );
    return;
  }

  try {
    if (action === "rankings") {
      setCacheHeaders(res, TTL_RANKINGS_S, TTL_RANKINGS_S);
      const cacheKey = `rankings:${tour}`;
      const payload = await getOrFetchCached(cacheKey, TTL_RANKINGS_S, async () => {
        const data = await postAcesApi(baseUrl, apiKey, "get_rankings", {
          limit: 50,
          league
        });
        return trimRankingsResponse(data, tour);
      });
      res.statusCode = 200;
      res.end(JSON.stringify(payload));
      return;
    }

    if (action === "search") {
      const rawQ = String(url.searchParams.get("q") || "")
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .trim();
      if (rawQ.length < 2 || rawQ.length > 60) {
        res.statusCode = 400;
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify({ error: "Query q must be between 2 and 60 characters." }));
        return;
      }

      setCacheHeaders(res, TTL_SEARCH_S, TTL_PLAYER_S);
      const normalizedQ = rawQ.toLowerCase().replace(/\s+/g, " ");
      const cacheKey = `search:${tour}:${normalizedQ}`;
      const payload = await getOrFetchCached(cacheKey, TTL_SEARCH_S, async () => {
        const data = await postAcesApi(baseUrl, apiKey, "search_players", {
          name: rawQ,
          limit: 12,
          league
        });
        return trimSearchResponse(data, tour, rawQ);
      });
      res.statusCode = 200;
      res.end(JSON.stringify(payload));
      return;
    }

    // action === "player"
    const playerId = String(url.searchParams.get("id") || "").trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(playerId)) {
      res.statusCode = 400;
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify({ error: "Valid player id is required." }));
      return;
    }

    setCacheHeaders(res, TTL_PLAYER_S, TTL_PLAYER_S);
    const cacheKey = `player:${tour}:${playerId}`;
    const payload = await getOrFetchCached(cacheKey, TTL_PLAYER_S, async () => {
      const data = await postAcesApi(baseUrl, apiKey, "get_player", {
        player_id: playerId,
        league
      });
      return trimPlayerResponse(data, tour, playerId);
    });
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (error) {
    res.statusCode = 200;
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        configured: true,
        unavailable: true,
        action,
        tour,
        reason: error?.code === "credits_exhausted" ? "credits_exhausted" : "upstream_unavailable",
        fetchedAt: new Date().toISOString()
      })
    );
  }
}
