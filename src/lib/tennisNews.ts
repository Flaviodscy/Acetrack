export type TennisNewsItem = {
  id: string;
  title: string;
  source: string;
  sourceId: string;
  link: string;
  publishedAt: string;
};

export type TennisNewsSource = {
  id: string;
  name: string;
};

export type TennisNewsResponse = {
  category: "news" | "coaching";
  updatedAt: string;
  sources: TennisNewsSource[];
  failedSources: TennisNewsSource[];
  total: number;
  items: TennisNewsItem[];
  cached?: boolean;
  error?: string;
};

const CACHE_PREFIX = "acetrack:tennis-news:v1:";
const CLIENT_CACHE_TTL_MS = 30 * 60 * 1000;

function readClientCache(category: "news" | "coaching"): TennisNewsResponse | undefined {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${category}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt: number; data: TennisNewsResponse };
    if (!parsed?.data || !Array.isArray(parsed.data.items)) return undefined;
    if (Date.now() - parsed.savedAt > CLIENT_CACHE_TTL_MS) return undefined;
    return parsed.data;
  } catch {
    return undefined;
  }
}

function writeClientCache(category: "news" | "coaching", data: TennisNewsResponse) {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${category}`, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchTennisFeed(
  category: "news" | "coaching",
  options: { limit?: number; force?: boolean } = {}
): Promise<TennisNewsResponse | undefined> {
  if (!options.force) {
    const cached = readClientCache(category);
    if (cached && cached.items.length > 0) {
      return {
        ...cached,
        items: options.limit ? cached.items.slice(0, options.limit) : cached.items
      };
    }
  }

  const limit = options.limit ?? (category === "coaching" ? 12 : 40);
  const controller = new AbortController();
  const timer = typeof window !== "undefined" ? window.setTimeout(() => controller.abort(), 8000) : undefined;

  try {
    const response = await fetch(`/api/tennis-news?category=${category}&limit=${limit}`, {
      signal: controller.signal
    });
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("application/json")) {
      return readClientCache(category);
    }
    const data = (await response.json()) as TennisNewsResponse;
    if (Array.isArray(data.items) && data.items.length > 0) {
      writeClientCache(category, data);
    }
    return data;
  } catch {
    return readClientCache(category);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

export function formatNewsAge(isoDate: string, nowMs = Date.now()): string {
  if (!isoDate) return "Recent";
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return "Recent";
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "1d ago";
  if (diffDay < 14) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
