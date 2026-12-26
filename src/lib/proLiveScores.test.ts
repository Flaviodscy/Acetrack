import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchProLiveScores } from "./proLiveScores";

describe("proLiveScores client", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("returns configured: false cleanly when LIVETENNIS_API_KEY is missing", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ configured: false, matches: [], updatedAt: "2026-12-26T22:00:00Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const data = await fetchProLiveScores();
    expect(data?.configured).toBe(false);
    expect(data?.matches).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Cached for 2 minutes
    const cached = await fetchProLiveScores();
    expect(cached?.configured).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to cached data on network error", async () => {
    const sample = {
      configured: true,
      updatedAt: "2026-12-26T22:00:00Z",
      matches: [
        {
          id: "m1",
          tournament: "ATP Finals",
          status: "Live",
          players: ["Player A", "Player B"] as [string, string],
          sets: [["6", "4"]] as Array<[string, string]>,
          games: ["2", "1"] as [string, string],
          points: ["30", "15"] as [string, string],
          server: 0 as const
        }
      ]
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(sample), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const first = await fetchProLiveScores();
    expect(first?.matches[0].tournament).toBe("ATP Finals");

    fetchMock.mockRejectedValueOnce(new Error("Offline"));
    const fallback = await fetchProLiveScores({ force: true });
    expect(fallback?.matches[0].players[0]).toBe("Player A");
  });
});
