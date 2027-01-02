import type { MatchRecord } from "../types/domain";

export type ProTour = "atp" | "wta";

export type ProRankingRow = {
  id: string;
  rank: number;
  name: string;
  country: string;
  points: number;
};

export type ProSearchHit = {
  id: string;
  name: string;
  country: string;
  countryName?: string;
  tour: ProTour;
};

export type ProPlayerProfile = {
  id: string;
  name: string;
  country: string;
  countryName?: string;
  plays?: string;
  tour: ProTour;
  rank: number | null;
  points: number | null;
  rankingDate: string | null;
  dataDate: string;
  fetchedAt: string;
  stale?: boolean;
  elo: {
    overall: number | null;
    peak: number | null;
    hard: number | null;
    clay: number | null;
    grass: number | null;
    asOf: string | null;
  };
  record: {
    wins: number | null;
    losses: number | null;
    winPct: number | null;
    setsWon: number | null;
    setsLost: number | null;
    setsWonPct: number | null;
    gamesWon: number | null;
    gamesLost: number | null;
    gamesWonPct: number | null;
    tiebreaksWon: number | null;
    tiebreaksLost: number | null;
    tiebreaksWonPct: number | null;
    titles: number | null;
  };
  serveStats: {
    firstServePct: number | null;
    acesPerMatch: number | null;
    doubleFaultsPerMatch: number | null;
    winnersPerMatch: number | null;
    unforcedErrorsPerMatch: number | null;
  } | null;
};

export type ProRankingsResult = {
  configured: boolean;
  unavailable?: boolean;
  reason?: string;
  cached?: boolean;
  stale?: boolean;
  tour: ProTour;
  fetchedAt: string;
  dataDate?: string;
  rankings: ProRankingRow[];
};

export type ProSearchResult = {
  configured: boolean;
  unavailable?: boolean;
  reason?: string;
  cached?: boolean;
  stale?: boolean;
  tour: ProTour;
  query: string;
  fetchedAt: string;
  players: ProSearchHit[];
};

export type ProPlayerResult = {
  configured: boolean;
  unavailable?: boolean;
  reason?: string;
  cached?: boolean;
  stale?: boolean;
  tour: ProTour;
  fetchedAt: string;
  dataDate?: string;
  player: ProPlayerProfile | null;
};

export type UserMatchAverages = {
  matchCount: number;
  wins: number;
  losses: number;
  winPct: number;
  gamesWonPct: number | null;
  setsWonPct: number | null;
  firstServePct: number | null;
  hasServeTracking: boolean;
  acesPerMatch: number;
  doubleFaultsPerMatch: number;
  winnersPerMatch: number;
  unforcedErrorsPerMatch: number;
};

/**
 * Transparent published tour-level averages used ONLY when AcesAPI does not return
 * individual serve/shot breakdown fields (AcesAPI provides score/Elo/ranking metrics).
 */
export const PRO_TOUR_SERVE_BENCHMARKS: Record<
  ProTour,
  {
    label: string;
    firstServePct: number;
    acesPerMatch: number;
    doubleFaultsPerMatch: number;
    winnersPerMatch: number;
    unforcedErrorsPerMatch: number;
  }
> = {
  atp: {
    label: "ATP Top-100 avg",
    firstServePct: 63,
    acesPerMatch: 6.8,
    doubleFaultsPerMatch: 3.1,
    winnersPerMatch: 24,
    unforcedErrorsPerMatch: 26
  },
  wta: {
    label: "WTA Top-100 avg",
    firstServePct: 61,
    acesPerMatch: 3.4,
    doubleFaultsPerMatch: 3.8,
    winnersPerMatch: 21,
    unforcedErrorsPerMatch: 27
  }
};

export const MIN_MATCHES_TO_COMPARE = 3;

const CACHE_PREFIX = "acetrack:pro-stats:v1:";
const SELECTED_PRO_KEY = "acetrack:pro-stats:selected-pro:v1";

const TTL_RANKINGS_MS = 24 * 60 * 60 * 1000; // 24h
const TTL_PLAYER_MS = 7 * 24 * 60 * 60 * 1000; // 7d
const TTL_SEARCH_MS = 30 * 24 * 60 * 60 * 1000; // 30d

type CacheRecord<T> = {
  savedAt: number;
  data: T;
};

function readCacheEntry<T>(key: string): CacheRecord<T> | undefined {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CacheRecord<T>;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.data) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

function readFreshCache<T>(key: string, ttlMs: number): T | undefined {
  const entry = readCacheEntry<T>(key);
  if (!entry) return undefined;
  if (Date.now() - entry.savedAt > ttlMs) return undefined;
  return entry.data;
}

function writeCache<T>(key: string, data: T) {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T | undefined> {
  const controller = new AbortController();
  const timer = typeof window !== "undefined" ? window.setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const res = await fetch(url, { signal: controller.signal });
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("application/json")) return undefined;
    return (await res.json()) as T;
  } catch {
    return undefined;
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

export async function fetchProRankings(tour: ProTour): Promise<ProRankingsResult> {
  const key = `rankings:${tour}`;
  const fresh = readFreshCache<ProRankingsResult>(key, TTL_RANKINGS_MS);
  if (fresh && fresh.rankings.length > 0) {
    return { ...fresh, cached: true };
  }

  const data = await fetchJsonWithTimeout<ProRankingsResult>(
    `/api/pro-stats?action=rankings&tour=${tour}`
  );
  if (data && data.configured && !data.unavailable && Array.isArray(data.rankings)) {
    writeCache(key, data);
    return data;
  }

  const stale = readCacheEntry<ProRankingsResult>(key)?.data;
  if (stale && stale.rankings.length > 0) {
    return { ...stale, cached: true, stale: true };
  }

  return (
    data ?? {
      configured: true,
      unavailable: true,
      reason: "upstream_unavailable",
      tour,
      fetchedAt: new Date().toISOString(),
      rankings: []
    }
  );
}

export async function searchProPlayers(query: string, tour: ProTour): Promise<ProSearchResult> {
  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase().replace(/\s+/g, " ");
  if (trimmed.length < 2) {
    return {
      configured: true,
      tour,
      query: trimmed,
      fetchedAt: new Date().toISOString(),
      players: []
    };
  }

  const key = `search:${tour}:${normalized}`;
  const fresh = readFreshCache<ProSearchResult>(key, TTL_SEARCH_MS);
  if (fresh) {
    return { ...fresh, cached: true };
  }

  const qs = new URLSearchParams({ action: "search", tour, q: trimmed });
  const data = await fetchJsonWithTimeout<ProSearchResult>(`/api/pro-stats?${qs.toString()}`);
  if (data && data.configured && !data.unavailable && Array.isArray(data.players)) {
    writeCache(key, data);
    return data;
  }

  const stale = readCacheEntry<ProSearchResult>(key)?.data;
  if (stale) {
    return { ...stale, cached: true, stale: true };
  }

  return (
    data ?? {
      configured: true,
      unavailable: true,
      reason: "upstream_unavailable",
      tour,
      query: trimmed,
      fetchedAt: new Date().toISOString(),
      players: []
    }
  );
}

export async function fetchProPlayerProfile(playerId: string, tour: ProTour): Promise<ProPlayerResult> {
  const id = playerId.trim();
  const key = `player:${tour}:${id}`;
  const fresh = readFreshCache<ProPlayerResult>(key, TTL_PLAYER_MS);
  if (fresh && fresh.player) {
    return { ...fresh, cached: true };
  }

  const qs = new URLSearchParams({ action: "player", tour, id });
  const raw = await fetchJsonWithTimeout<{
    configured: boolean;
    unavailable?: boolean;
    reason?: string;
    cached?: boolean;
    stale?: boolean;
    tour?: ProTour;
    fetchedAt?: string;
    dataDate?: string;
    player?: Omit<ProPlayerProfile, "tour" | "dataDate" | "fetchedAt">;
  }>(`/api/pro-stats?${qs.toString()}`);

  if (raw && raw.configured && !raw.unavailable && raw.player && raw.player.name) {
    const fetchedAt = raw.fetchedAt || new Date().toISOString();
    const dataDate = raw.dataDate || raw.player.rankingDate || fetchedAt;
    const result: ProPlayerResult = {
      configured: true,
      cached: raw.cached,
      stale: raw.stale,
      tour: raw.tour || tour,
      fetchedAt,
      dataDate,
      player: {
        ...raw.player,
        tour: raw.tour || tour,
        dataDate,
        fetchedAt,
        stale: raw.stale
      }
    };
    writeCache(key, result);
    saveSelectedProBenchmark(result.player!);
    return result;
  }

  const stale = readCacheEntry<ProPlayerResult>(key)?.data;
  if (stale && stale.player) {
    return {
      ...stale,
      cached: true,
      stale: true,
      player: { ...stale.player, stale: true }
    };
  }

  return {
    configured: raw ? Boolean(raw.configured) : true,
    unavailable: raw ? Boolean(raw.unavailable) : true,
    reason: raw?.reason || "upstream_unavailable",
    tour,
    fetchedAt: raw?.fetchedAt || new Date().toISOString(),
    player: null
  };
}

export function saveSelectedProBenchmark(pro: ProPlayerProfile) {
  try {
    localStorage.setItem(SELECTED_PRO_KEY, JSON.stringify(pro));
  } catch {
    // Ignore storage errors
  }
}

export function loadSelectedProBenchmark(): ProPlayerProfile | null {
  try {
    const raw = localStorage.getItem(SELECTED_PRO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProPlayerProfile;
    return parsed && parsed.name ? parsed : null;
  } catch {
    return null;
  }
}

export function formatDataDateShort(isoOrDate?: string | null): string {
  if (!isoOrDate) return "--/--";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoOrDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}`;
  }
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "--/--";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}`;
}

function getUserSideIndex(record: MatchRecord, ownerUserId?: string): 0 | 1 {
  if (ownerUserId && record.sideUserIds) {
    if (record.sideUserIds[1] === ownerUserId && record.sideUserIds[0] !== ownerUserId) {
      return 1;
    }
  }
  return 0;
}

export function computeUserCareerAverages(
  matchRecords: MatchRecord[],
  ownerUserId?: string
): UserMatchAverages {
  const completed = matchRecords.filter((m) => m.status !== "in_progress");
  const list = completed.length > 0 ? completed : matchRecords;
  const count = list.length;
  if (count === 0) {
    return {
      matchCount: 0,
      wins: 0,
      losses: 0,
      winPct: 0,
      gamesWonPct: null,
      setsWonPct: null,
      firstServePct: null,
      hasServeTracking: false,
      acesPerMatch: 0,
      doubleFaultsPerMatch: 0,
      winnersPerMatch: 0,
      unforcedErrorsPerMatch: 0
    };
  }

  let wins = 0;
  let losses = 0;
  let gamesWon = 0;
  let gamesTotal = 0;
  let setsWon = 0;
  let setsTotal = 0;
  let firstServesIn = 0;
  let firstServesTotal = 0;
  let aces = 0;
  let doubleFaults = 0;
  let winners = 0;
  let unforcedErrors = 0;

  for (const rec of list) {
    const side = getUserSideIndex(rec, ownerUserId);
    const other: 0 | 1 = side === 0 ? 1 : 0;
    const myName = rec.players?.[side];

    if (rec.winner) {
      if (rec.winner === myName) wins += 1;
      else losses += 1;
    }

    if (Array.isArray(rec.sets)) {
      for (const s of rec.sets) {
        const gMy = Number(s?.games?.[side] || 0);
        const gOpp = Number(s?.games?.[other] || 0);
        gamesWon += gMy;
        gamesTotal += gMy + gOpp;
        if (gMy > gOpp) {
          setsWon += 1;
          setsTotal += 1;
        } else if (gOpp > gMy) {
          setsTotal += 1;
        }
      }
    }

    aces += Number(rec.stats?.aces?.[side] || 0);
    winners += Number(rec.stats?.winners?.[side] || 0);
    unforcedErrors += Number(rec.stats?.unforcedErrors?.[side] || 0);

    const dfFromServe = rec.serveStats?.doubleFaults?.[side];
    const dfFromStats = rec.stats?.doubleFaults?.[side];
    doubleFaults += Number(dfFromServe ?? dfFromStats ?? 0);

    if (rec.serveStats) {
      firstServesIn += Number(rec.serveStats.firstServesIn?.[side] || 0);
      firstServesTotal += Number(rec.serveStats.firstServesTotal?.[side] || 0);
    }
  }

  const decided = wins + losses;
  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    matchCount: count,
    wins,
    losses,
    winPct: decided > 0 ? round1((wins / decided) * 100) : 0,
    gamesWonPct: gamesTotal > 0 ? round1((gamesWon / gamesTotal) * 100) : null,
    setsWonPct: setsTotal > 0 ? round1((setsWon / setsTotal) * 100) : null,
    firstServePct: firstServesTotal > 0 ? round1((firstServesIn / firstServesTotal) * 100) : null,
    hasServeTracking: firstServesTotal > 0,
    acesPerMatch: round1(aces / count),
    doubleFaultsPerMatch: round1(doubleFaults / count),
    winnersPerMatch: round1(winners / count),
    unforcedErrorsPerMatch: round1(unforcedErrors / count)
  };
}

/**
 * Builds a concise 1-line summary from the locally cached pro benchmark so the AI Coach
 * can cite a relevant pro metric WITHOUT ever calling AcesAPI.
 */
export function buildCoachProBenchmarkNote(
  pro: ProPlayerProfile | null,
  userAvg: UserMatchAverages
): string {
  if (!pro) return "";
  const tourUpper = pro.tour.toUpperCase();
  const tourBench = PRO_TOUR_SERVE_BENCHMARKS[pro.tour];
  const rankPart = pro.rank ? `${tourUpper} #${pro.rank}` : tourUpper;
  const eloPart = pro.elo.overall ? `, Elo ${Math.round(pro.elo.overall)}` : "";
  const datePart = formatDataDateShort(pro.dataDate);

  const proFirstServe = pro.serveStats?.firstServePct ?? tourBench.firstServePct;
  const proAces = pro.serveStats?.acesPerMatch ?? tourBench.acesPerMatch;
  const proDf = pro.serveStats?.doubleFaultsPerMatch ?? tourBench.doubleFaultsPerMatch;
  const serveScope = pro.serveStats?.firstServePct !== null && pro.serveStats?.firstServePct !== undefined
    ? pro.name
    : tourBench.label;

  const parts = [
    `Cached Pro Reference (${datePart}): ${pro.name} (${rankPart}${eloPart}).`
  ];
  if (pro.record.winPct !== null) {
    parts.push(`${pro.name} win rate: ${pro.record.winPct}%, games won: ${pro.record.gamesWonPct ?? "–"}%.`);
  }
  parts.push(
    `${serveScope}: 1st-serve ${proFirstServe}%, ${proAces} aces/match, ${proDf} double faults/match.`
  );
  if (userAvg.matchCount >= MIN_MATCHES_TO_COMPARE) {
    const userServe = userAvg.firstServePct !== null ? `${userAvg.firstServePct}%` : "untracked";
    parts.push(
      `User (${userAvg.matchCount} matches): win ${userAvg.winPct}%, 1st-serve ${userServe}, ${userAvg.acesPerMatch} aces/match, ${userAvg.doubleFaultsPerMatch} DF/match.`
    );
  }
  return parts.join(" ");
}
