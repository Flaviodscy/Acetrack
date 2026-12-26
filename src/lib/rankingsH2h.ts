export type RankingEntry = {
  rank: number;
  name: string;
  country: string;
  points: number;
};

export type RankingsResponse = {
  configured: boolean;
  unavailable?: boolean;
  cached?: boolean;
  tour?: "atp" | "wta";
  updatedAt: string;
  rankings: RankingEntry[];
  error?: string;
};

export type H2hResult = {
  player1: string;
  player2: string;
  wins: [number, number];
  recentMatches: Array<{
    id: string;
    tournament: string;
    winner: string;
    score: string;
  }>;
};

export type H2hResponse = {
  configured: boolean;
  unavailable?: boolean;
  cached?: boolean;
  updatedAt: string;
  h2h: H2hResult | null;
  error?: string;
};

const CACHE_PREFIX = "acetrack:acesapi:v1:";
const DAILY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function readCache<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt: number; data: T };
    if (!parsed?.data) return undefined;
    if (Date.now() - parsed.savedAt > DAILY_CACHE_TTL_MS) return undefined;
    return parsed.data;
  } catch {
    return undefined;
  }
}

function writeCache<T>(key: string, data: T) {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchTourRankings(tour: "atp" | "wta", options: { force?: boolean } = {}): Promise<RankingsResponse | undefined> {
  const key = `rankings:${tour}`;
  if (!options.force) {
    const cached = readCache<RankingsResponse>(key);
    if (cached) return cached;
  }

  const controller = new AbortController();
  const timer = typeof window !== "undefined" ? window.setTimeout(() => controller.abort(), 8000) : undefined;
  try {
    const res = await fetch(`/api/rankings-h2h?action=rankings&tour=${tour}`, { signal: controller.signal });
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("application/json")) return readCache<RankingsResponse>(key);
    const data = (await res.json()) as RankingsResponse;
    writeCache(key, data);
    return data;
  } catch {
    return readCache<RankingsResponse>(key);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

export async function fetchHeadToHead(player1: string, player2: string): Promise<H2hResponse | undefined> {
  const p1 = player1.trim();
  const p2 = player2.trim();
  if (!p1 || !p2) return undefined;

  const pair = [p1.toLowerCase(), p2.toLowerCase()].sort();
  const key = `h2h:${pair[0]}::${pair[1]}`;
  const cached = readCache<H2hResponse>(key);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = typeof window !== "undefined" ? window.setTimeout(() => controller.abort(), 8000) : undefined;
  try {
    const qs = new URLSearchParams({ action: "h2h", player1: p1, player2: p2 });
    const res = await fetch(`/api/rankings-h2h?${qs.toString()}`, { signal: controller.signal });
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("application/json")) return undefined;
    const data = (await res.json()) as H2hResponse;
    if (data.h2h) writeCache(key, data);
    return data;
  } catch {
    return undefined;
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}
