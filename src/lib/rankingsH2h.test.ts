import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchHeadToHead, fetchTourRankings } from "./rankingsH2h";

describe("rankingsH2h client", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("caches rankings daily and handles missing ACESAPI_API_KEY cleanly", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ configured: false, rankings: [], updatedAt: "2026-12-26T22:00:00Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const first = await fetchTourRankings("atp");
    expect(first?.configured).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await fetchTourRankings("atp");
    expect(second?.configured).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("caches head-to-head lookups regardless of player order", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          configured: true,
          updatedAt: "2026-12-26T22:00:00Z",
          h2h: { player1: "Player A", player2: "Player B", wins: [3, 2], recentMatches: [] }
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const r1 = await fetchHeadToHead("Player A", "Player B");
    expect(r1?.h2h?.wins).toEqual([3, 2]);
    const r2 = await fetchHeadToHead("Player B", "Player A");
    expect(r2?.h2h?.wins).toEqual([3, 2]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
