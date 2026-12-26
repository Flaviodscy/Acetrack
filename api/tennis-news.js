// Serverless RSS aggregator for AceTrack Phase 1 (Tennis News + Coaching Tips)
// Fetches verified RSS XML feeds server-side with timeout and 30-minute shared cache.
// Returns headline, source, timestamp, and link only (never full article text).

const NEWS_FEEDS = [
  { id: "tennis365", name: "Tennis365", url: "https://www.tennis365.com/feed" },
  { id: "ubitennis", name: "Ubitennis", url: "https://www.ubitennis.net/feed" },
  { id: "tennisnow", name: "TennisNow", url: "https://www.tennisnow.com/feed" },
  { id: "bbc", name: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/tennis/rss.xml" },
  { id: "guardian", name: "The Guardian", url: "https://www.theguardian.com/sport/tennis/rss" },
  { id: "espn", name: "ESPN", url: "https://www.espn.com/espn/rss/tennis/news" }
];

const COACHING_FEEDS = [
  { id: "essential-tennis", name: "Essential Tennis", url: "https://feed.podbean.com/essentialtennis/feed.xml" }
];

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FEED_TIMEOUT_MS = 6000;
const USER_AGENT = "Mozilla/5.0 (compatible; AceTrackBot/1.0; +https://acetrack-skln.vercel.app)";

/** @type {Map<string, { expiresAt: number; payload: Record<string, unknown> }>} */
const cache = new Map();

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");

  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  try {
    const url = new URL(req.url || "/api/tennis-news", "https://acetrack.local");
    const category = url.searchParams.get("category") === "coaching" ? "coaching" : "news";
    const defaultLimit = category === "coaching" ? 12 : 40;
    const maxLimit = category === "coaching" ? 20 : 60;
    const requestedLimit = Number(url.searchParams.get("limit") || defaultLimit);
    const limit = Number.isFinite(requestedLimit)
      ? Math.max(1, Math.min(maxLimit, Math.floor(requestedLimit)))
      : defaultLimit;

    const now = Date.now();
    const cached = cache.get(category);
    if (cached && cached.expiresAt > now) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ...cached.payload,
          items: cached.payload.items.slice(0, limit),
          cached: true
        })
      );
      return;
    }

    const feeds = category === "coaching" ? COACHING_FEEDS : NEWS_FEEDS;
    const perFeedLimit = category === "coaching" ? 20 : 12;

    const results = await Promise.all(
      feeds.map(async (feed) => {
        try {
          const xml = await fetchFeedXml(feed.url);
          const items = parseRssItems(xml, feed, perFeedLimit);
          return { feed, ok: items.length > 0, items };
        } catch {
          return { feed, ok: false, items: [] };
        }
      })
    );

    const failedSources = [];
    const activeSources = [];
    const combined = [];

    for (const result of results) {
      if (result.ok) {
        activeSources.push({ id: result.feed.id, name: result.feed.name });
        combined.push(...result.items);
      } else {
        failedSources.push({ id: result.feed.id, name: result.feed.name });
      }
    }

    const items = dedupeItems(combined).sort((a, b) => b.publishedMs - a.publishedMs);
    const payload = {
      category,
      updatedAt: new Date(now).toISOString(),
      sources: activeSources,
      failedSources,
      total: items.length,
      items: items.slice(0, maxLimit).map(({ publishedMs: _ms, ...item }) => item)
    };

    if (items.length > 0) {
      cache.set(category, { expiresAt: now + CACHE_TTL_MS, payload });
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ...payload,
        items: payload.items.slice(0, limit),
        cached: false
      })
    );
  } catch (error) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        category: "news",
        updatedAt: new Date().toISOString(),
        sources: [],
        failedSources: [],
        total: 0,
        items: [],
        error: error instanceof Error ? error.message : "Tennis news unavailable"
      })
    );
  }
}

async function fetchFeedXml(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
        "User-Agent": USER_AGENT
      },
      redirect: "follow",
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    if (!text.includes("<rss") && !text.includes("<feed") && !text.includes("<item")) {
      throw new Error("Response is not RSS XML");
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function parseRssItems(xml, feed, maxItems) {
  const items = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xml)) !== null && items.length < maxItems) {
    const block = match[1];
    const title = cleanText(extractTag(block, "title"));
    const rawLink = cleanText(extractTag(block, "link")) || cleanText(extractTag(block, "guid"));
    const link = sanitizeHttpUrl(rawLink);
    if (!title || !link) continue;

    const rawDate =
      cleanText(extractTag(block, "pubDate")) ||
      cleanText(extractTag(block, "dc:date")) ||
      cleanText(extractTag(block, "published"));
    const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
    const publishedMs = Number.isFinite(parsedMs) ? parsedMs : 0;
    const publishedAt = Number.isFinite(parsedMs) ? new Date(parsedMs).toISOString() : "";

    items.push({
      id: `${feed.id}-${hashString(`${link}|${title}`)}`,
      title,
      source: feed.name,
      sourceId: feed.id,
      link,
      publishedAt,
      publishedMs
    });
  }

  return items;
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = re.exec(block);
  return m ? m[1] : "";
}

function cleanText(raw) {
  if (!raw) return "";
  let value = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  value = value.replace(/<[^>]+>/g, " ");
  value = decodeEntities(value);
  return value.replace(/\s+/g, " ").trim();
}

function decodeEntities(input) {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#8217;/g, "’")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8230;/g, "…")
    .replace(/&#(\d+);/g, (_m, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    });
}

function sanitizeHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function dedupeItems(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const key = `${item.link}|${normTitle}`;
    if (seen.has(key) || seen.has(normTitle)) continue;
    seen.add(key);
    if (normTitle.length > 16) seen.add(normTitle);
    out.push(item);
  }
  return out;
}

function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}
