import { describe, expect, it, vi, beforeEach } from "vitest";
import { fetchTennisFeed, formatNewsAge } from "./tennisNews";

describe("tennisNews helpers", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("formats relative timestamps cleanly", () => {
    const now = Date.parse("2026-12-26T20:00:00Z");
    expect(formatNewsAge("", now)).toBe("Recent");
    expect(formatNewsAge("invalid-date", now)).toBe("Recent");
    expect(formatNewsAge("2026-12-26T19:59:40Z", now)).toBe("Just now");
    expect(formatNewsAge("2026-12-26T19:35:00Z", now)).toBe("25m ago");
    expect(formatNewsAge("2026-12-26T17:00:00Z", now)).toBe("3h ago");
    expect(formatNewsAge("2026-12-25T17:00:00Z", now)).toBe("1d ago");
    expect(formatNewsAge("2026-12-23T17:00:00Z", now)).toBe("3d ago");
  });

  it("fetches news and caches it locally, falling back gracefully on network errors", async () => {
    const payload = {
      category: "news" as const,
      updatedAt: "2026-12-26T20:00:00Z",
      sources: [{ id: "bbc", name: "BBC Sport" }],
      failedSources: [],
      total: 1,
      items: [
        {
          id: "bbc-1",
          title: "Sample tennis headline",
          source: "BBC Sport",
          sourceId: "bbc",
          link: "https://www.bbc.co.uk/sport/tennis",
          publishedAt: "2026-12-26T19:00:00Z"
        }
      ]
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const first = await fetchTennisFeed("news", { limit: 10 });
    expect(first?.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Subsequent call uses local cache without hitting the network again
    const cached = await fetchTennisFeed("news", { limit: 10 });
    expect(cached?.items[0].title).toBe("Sample tennis headline");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Force refresh falls back to cached data if network fails
    fetchMock.mockRejectedValueOnce(new Error("Offline"));
    const fallback = await fetchTennisFeed("news", { limit: 10, force: true });
    expect(fallback?.items[0].title).toBe("Sample tennis headline");
  });
});
