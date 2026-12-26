export type ProLiveMatch = {
  id: string;
  tournament: string;
  round?: string;
  status: string;
  players: [string, string];
  sets: Array<[string, string]>;
  games: [string, string] | null;
  points: [string, string] | null;
  server: 0 | 1 | null;
};

export type ProLiveScoresResponse = {
  configured: boolean;
  unavailable?: boolean;
  cached?: boolean;
  stale?: boolean;
  updatedAt: string;
  matches: ProLiveMatch[];
  error?: string;
};

const CACHE_KEY = "acetrack:pro-live-scores:v1";
const CLIENT_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

function readClientCache(): ProLiveScoresResponse | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt: number; data: ProLiveScoresResponse };
    if (!parsed?.data) return undefined;
    if (Date.now() - parsed.savedAt > CLIENT_CACHE_TTL_MS) return undefined;
    return parsed.data;
  } catch {
    return undefined;
  }
}

function writeClientCache(data: ProLiveScoresResponse) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchProLiveScores(options: { force?: boolean } = {}): Promise<ProLiveScoresResponse | undefined> {
  if (!options.force) {
    const cached = readClientCache();
    if (cached) return cached;
  }

  const controller = new AbortController();
  const timer = typeof window !== "undefined" ? window.setTimeout(() => controller.abort(), 7000) : undefined;

  try {
    const response = await fetch("/api/pro-live-scores", { signal: controller.signal });
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("application/json")) {
      return readClientCache();
    }
    const data = (await response.json()) as ProLiveScoresResponse;
    writeClientCache(data);
    return data;
  } catch {
    return readClientCache();
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}
