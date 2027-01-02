import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCoachProBenchmarkNote,
  computeUserCareerAverages,
  fetchProPlayerProfile,
  formatDataDateShort,
  type ProPlayerProfile
} from "./proStats";
import type { MatchRecord } from "../types/domain";
// @ts-expect-error JS serverless route
import proStatsHandler, { __clearProStatsCacheForTests } from "../../api/pro-stats.js";
// @ts-expect-error JS serverless route
import coachHandler from "../../api/coach-chat.js";

function makeRes() {
  let body = "";
  const headers: Record<string, string> = {};
  return {
    statusCode: 200,
    headers,
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
    end(chunk?: string) {
      if (chunk) body += chunk;
    },
    json() {
      return JSON.parse(body || "{}");
    }
  };
}

function makeMatch(id: string, winner: string, sets: Array<[number, number]>, aces = 4, df = 2): MatchRecord {
  return {
    id,
    userId: "u1",
    createdAt: "2027-01-02T12:00:00.000Z",
    players: ["Flavio", "Opponent"],
    winner,
    status: "completed",
    finalScore: sets.map(([a, b]) => `${a}-${b}`).join(", "),
    durationLabel: "1h 10m",
    sets: sets.map(([a, b]) => ({ games: [a, b] })),
    scoringState: {} as any,
    stats: {
      aces: [aces, 2],
      winners: [16, 11],
      unforcedErrors: [12, 15],
      doubleFaults: [df, 3]
    },
    serveStats: {
      firstServesIn: [36, 30],
      firstServesTotal: [60, 60],
      firstServePointsWon: [28, 20],
      secondServesIn: [22, 27],
      secondServesTotal: [24, 30],
      secondServePointsWon: [12, 14],
      doubleFaults: [df, 3]
    }
  };
}

afterEach(() => {
  localStorage.clear();
  __clearProStatsCacheForTests();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("api/pro-stats.js — AcesAPI serverless proxy with strict caching", () => {
  it("validates actions and input parameters cleanly", async () => {
    vi.stubEnv("ACESAPI_API_KEY", "test_key_never_real");

    const badAction = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=odds", headers: {} }, badAction);
    expect(badAction.statusCode).toBe(400);

    const shortQ = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=search&q=a", headers: {} }, shortQ);
    expect(shortQ.statusCode).toBe(400);

    const badId = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=player&id=../etc", headers: {} }, badId);
    expect(badId.statusCode).toBe(400);
  });

  it("caches rankings 24h, player 7d, search 30d and does NOT re-call AcesAPI on 2nd request", async () => {
    vi.stubEnv("ACESAPI_API_KEY", "test_key_never_real");

    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.endsWith("/get_rankings")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ranking_date: "2026-12-28",
            rankings: [{ player_id: "3623", rank: 1, name: "Jannik Sinner", country: "ITA", points: 9450 }]
          })
        };
      }
      if (url.endsWith("/search_players")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            players: [{ player_id: "3623", name: "Jannik Sinner", country: "ITA", country_name: "Italy" }]
          })
        };
      }
      if (url.endsWith("/get_player")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tour: "ATP",
            player: { player_id: "3623", name: "Jannik Sinner", country: "ITA", country_name: "Italy" },
            ranking: { rank: 2, points: 9450, ranking_date: "2026-12-28" },
            rating: { overall: 2407, peak: 2417, by_surface: { hard: { rating: 2367 }, clay: { rating: 2209 }, grass: { rating: 2119 } } },
            record: { wins: 356, losses: 91, win_pct: 0.796, sets_won: 860, sets_lost: 303, games_won: 6504, games_lost: 4774, games_won_pct: 0.577, titles: 30 }
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal("fetch", fetchMock);

    // 1. Rankings (24h cache)
    const r1 = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=rankings&tour=atp", headers: {} }, r1);
    expect(r1.headers["cache-control"]).toContain("s-maxage=86400");
    expect(r1.json().cached).toBe(false);
    expect(r1.json().rankings[0].name).toBe("Jannik Sinner");

    const r2 = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=rankings&tour=atp", headers: {} }, r2);
    expect(r2.json().cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1); // 0 extra credits on 2nd hit!

    // 2. Search (30d cache)
    const s1 = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=search&tour=atp&q=Sinner", headers: {} }, s1);
    expect(s1.headers["cache-control"]).toContain("s-maxage=2592000");
    expect(s1.json().players[0].id).toBe("3623");

    const s2 = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=search&tour=atp&q=sinner", headers: {} }, s2);
    expect(s2.json().cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2); // normalized lowercase cache hit!

    // 3. Player profile (7d cache)
    const p1 = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=player&tour=atp&id=3623", headers: {} }, p1);
    expect(p1.headers["cache-control"]).toContain("s-maxage=604800");
    expect(p1.json().player.elo.overall).toBe(2407);
    expect(p1.json().player.record.winPct).toBe(79.6);

    const p2 = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=player&tour=atp&id=3623", headers: {} }, p2);
    expect(p2.json().cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3); // 0 extra credits on 2nd hit!
  });

  it("handles credits exhausted gracefully without crashing", async () => {
    vi.stubEnv("ACESAPI_API_KEY", "test_key_never_real");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({}) }));

    const res = makeRes();
    await proStatsHandler({ method: "GET", url: "/api/pro-stats?action=player&tour=atp&id=9999", headers: {} }, res);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ configured: true, unavailable: true, reason: "credits_exhausted" });
  });
});

describe("src/lib/proStats.ts + Phase 3 AI Coach benchmark integration", () => {
  it("computes local user averages accurately and formats DD/MM dates", () => {
    const matches = [
      makeMatch("m1", "Flavio", [[6, 4], [6, 3]], 6, 2),
      makeMatch("m2", "Flavio", [[6, 2], [7, 5]], 4, 1),
      makeMatch("m3", "Opponent", [[4, 6], [3, 6]], 2, 3)
    ];
    const avg = computeUserCareerAverages(matches, "u1");
    expect(avg.matchCount).toBe(3);
    expect(avg.winPct).toBe(66.7);
    expect(avg.firstServePct).toBe(60);
    expect(avg.acesPerMatch).toBe(4);
    expect(avg.doubleFaultsPerMatch).toBe(2);
    expect(avg.winnersPerMatch).toBe(16);
    expect(avg.unforcedErrorsPerMatch).toBe(12);
    expect(formatDataDateShort("2026-12-28")).toBe("28/12");
  });

  it("caches player profiles in localStorage so second call does not fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({
        configured: true,
        tour: "atp",
        fetchedAt: "2027-01-02T12:00:00.000Z",
        dataDate: "2026-12-28",
        player: {
          id: "3623",
          name: "Jannik Sinner",
          country: "ITA",
          rank: 2,
          points: 9450,
          rankingDate: "2026-12-28",
          elo: { overall: 2407, peak: 2417, hard: 2367, clay: 2209, grass: 2119, asOf: null },
          record: { wins: 356, losses: 91, winPct: 79.6, setsWon: 860, setsLost: 303, setsWonPct: 73.9, gamesWon: 6504, gamesLost: 4774, gamesWonPct: 57.7, tiebreaksWon: 114, tiebreaksLost: 61, tiebreaksWonPct: 65.1, titles: 30 },
          serveStats: null
        }
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchProPlayerProfile("3623", "atp");
    expect(first.player?.name).toBe("Jannik Sinner");
    const second = await fetchProPlayerProfile("3623", "atp");
    expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("passes cached proBenchmark into api/coach-chat.js prompt without calling AcesAPI", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test_dummy");
    const pro: ProPlayerProfile = {
      id: "3623",
      name: "Jannik Sinner",
      country: "ITA",
      tour: "atp",
      rank: 2,
      points: 9450,
      rankingDate: "2026-12-28",
      dataDate: "2026-12-28",
      fetchedAt: "2027-01-02T12:00:00.000Z",
      elo: { overall: 2407, peak: 2417, hard: 2367, clay: 2209, grass: 2119, asOf: null },
      record: { wins: 356, losses: 91, winPct: 79.6, setsWon: 860, setsLost: 303, setsWonPct: 73.9, gamesWon: 6504, gamesLost: 4774, gamesWonPct: 57.7, tiebreaksWon: 114, tiebreaksLost: 61, tiebreaksWonPct: 65.1, titles: 30 },
      serveStats: null
    };
    const userAvg = computeUserCareerAverages([
      makeMatch("m1", "Flavio", [[6, 4], [6, 3]]),
      makeMatch("m2", "Flavio", [[6, 2], [6, 4]]),
      makeMatch("m3", "Flavio", [[6, 3], [6, 4]])
    ], "u1");
    const note = buildCoachProBenchmarkNote(pro, userAvg);
    expect(note).toContain("Jannik Sinner");
    expect(note).toContain("1st-serve 63%");

    let capturedBody = "";
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      capturedBody = String(init?.body || "");
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: "Your 1st-serve % (60%) is just 3 points below the ATP pro average!" } }] })
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = makeRes();
    await coachHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.99" },
        body: {
          telemetry: "3 saved matches",
          proBenchmark: note,
          messages: [{ role: "user", content: "How is my serve compared to pros?" }]
        }
      },
      res
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).not.toContain("acesapi");
    expect(capturedBody).toContain("CACHED PRO BENCHMARK");
    expect(capturedBody).toContain("Jannik Sinner");
  });
});
