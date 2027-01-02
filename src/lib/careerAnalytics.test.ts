import { describe, expect, it } from "vitest";
import {
  computeCareerAnalytics,
  computeMatchupForecast,
  computePerformanceTrend,
  computePlayerComparison,
  computeStringHealth,
  MIN_MATCHES_FOR_FORECAST,
  parseDurationMinutes
} from "./careerAnalytics";
import type { MatchRecord } from "../types/domain";
import { createMatch, scorePoint } from "./tennisScoring";

function makeMatch(overrides: Partial<MatchRecord>): MatchRecord {
  return {
    id: "m1",
    userId: "u1",
    createdAt: "2026-12-20T18:00:00.000Z",
    players: ["Flavio", "Filipe"],
    winner: "Flavio",
    status: "completed",
    finalScore: "6-3 6-4",
    durationLabel: "1h 15m",
    sets: [
      { games: [6, 3], winner: 0 },
      { games: [6, 4], winner: 0 }
    ],
    scoringState: createMatch(["Flavio", "Filipe"]),
    stats: {
      aces: [4, 1],
      winners: [14, 8],
      unforcedErrors: [7, 12],
      doubleFaults: [1, 3]
    },
    serveStats: {
      firstServesIn: [28, 20],
      firstServesTotal: [40, 38],
      firstServePointsWon: [21, 13],
      secondServesIn: [11, 15],
      secondServesTotal: [12, 18],
      secondServePointsWon: [7, 8],
      doubleFaults: [1, 3]
    },
    ...overrides
  };
}

describe("careerAnalytics", () => {
  it("parses duration labels accurately", () => {
    expect(parseDurationMinutes("1h 30m")).toBe(90);
    expect(parseDurationMinutes("45m")).toBe(45);
    expect(parseDurationMinutes("30:00")).toBe(30);
    expect(parseDurationMinutes("01:15:00")).toBe(75);
  });

  it("computes win rate, streak, serve stats, and H2H records", () => {
    const matches = [
      makeMatch({ id: "m3", createdAt: "2026-12-25T18:00:00.000Z", winner: "Flavio", players: ["Flavio", "Filipe"] }),
      makeMatch({ id: "m2", createdAt: "2026-12-23T18:00:00.000Z", winner: "Flavio", players: ["Flavio", "Tania"] }),
      makeMatch({
        id: "m1",
        createdAt: "2026-12-20T18:00:00.000Z",
        winner: "Filipe",
        players: ["Flavio", "Filipe"],
        sets: [{ games: [4, 6], winner: 1 }]
      })
    ];

    const result = computeCareerAnalytics(matches);
    expect(result.totalMatches).toBe(3);
    expect(result.wins).toBe(2);
    expect(result.losses).toBe(1);
    expect(result.winRate).toBe(67);
    expect(result.currentStreak).toEqual({ type: "W", count: 2 });
    expect(result.avgFirstServePct).toBe(70);
    expect(result.headToHead).toHaveLength(2);
    expect(result.headToHead[0].opponentName).toBe("Filipe");
    expect(result.headToHead[0].wins).toBe(1);
    expect(result.headToHead[0].losses).toBe(1);
  });

  it("tracks string health hours since last restring", () => {
    const matches = [
      makeMatch({ id: "old", createdAt: "2026-12-01T10:00:00.000Z", durationLabel: "2h 0m" }),
      makeMatch({ id: "new1", createdAt: "2026-12-22T10:00:00.000Z", durationLabel: "10h 0m" }),
      makeMatch({ id: "new2", createdAt: "2026-12-25T10:00:00.000Z", durationLabel: "6h 0m" })
    ];

    const health = computeStringHealth(matches, {
      racket: "Babolat Pure Aero",
      headSize: "100 sq in",
      strings: "RPM Blast",
      tension: "52 lbs",
      grip: "4 3/8",
      stringInstalledAt: "2026-12-10T00:00:00.000Z",
      stringTargetHours: 20
    });

    expect(health.matchesSinceRestring).toBe(2);
    expect(health.hoursPlayed).toBe(16);
    expect(health.percentUsed).toBe(80);
    expect(health.status).toBe("worn");
  });

  it("returns insufficient data for matchup forecast when fewer than 3 matches exist", () => {
    const matches = [
      makeMatch({ id: "m1", winner: "Flavio", players: ["Flavio", "Rafael"] }),
      makeMatch({ id: "m2", winner: "Rafael", players: ["Flavio", "Rafael"], sets: [{ games: [3, 6], winner: 1 }] })
    ];

    const forecast = computeMatchupForecast(matches, "Rafael");
    expect(forecast.matchesPlayed).toBe(2);
    expect(forecast.minMatchesRequired).toBe(MIN_MATCHES_FOR_FORECAST);
    expect(forecast.hasSufficientData).toBe(false);
    expect(forecast.yourWinProbability).toBeNull();
    expect(forecast.opponentWinProbability).toBeNull();
    expect(forecast.setsWon).toBe(2);
    expect(forecast.setsLost).toBe(1);
    expect(forecast.gamesWon).toBe(15);
    expect(forecast.gamesLost).toBe(13);
  });

  it("computes weighted 75% match / 25% games matchup forecast once 3+ matches exist", () => {
    const matches = [
      makeMatch({
        id: "m1",
        winner: "Flavio",
        players: ["Flavio", "Carlos"],
        sets: [{ games: [6, 2], winner: 0 }]
      }),
      makeMatch({
        id: "m2",
        winner: "Flavio",
        players: ["Flavio", "Carlos"],
        sets: [{ games: [6, 4], winner: 0 }]
      }),
      makeMatch({
        id: "m3",
        winner: "Carlos",
        players: ["Flavio", "Carlos"],
        sets: [{ games: [4, 6], winner: 1 }]
      })
    ];

    // Matches: 2W-1L => matchRatio = 2/3 (0.6667)
    // Games: 16W-12L => gamesRatio = 16/28 (0.5714)
    // Weighted: 0.75*(2/3) + 0.25*(16/28) = 0.5 + 0.142857 = 0.642857 => 64.3%
    const forecast = computeMatchupForecast(matches, "Carlos");
    expect(forecast.hasSufficientData).toBe(true);
    expect(forecast.wins).toBe(2);
    expect(forecast.losses).toBe(1);
    expect(forecast.gamesWon).toBe(16);
    expect(forecast.gamesLost).toBe(12);
    expect(forecast.yourWinProbability).toBe(64.3);
    expect(forecast.opponentWinProbability).toBe(35.7);
  });

  it("computes chronological trend series and You vs Opponent comparison bars", () => {
    let state1 = createMatch(["Flavio", "Filipe"]);
    // Flavio wins 3 points, Filipe wins 1 point => 75% points won
    state1 = scorePoint(state1, 0);
    state1 = scorePoint(state1, 0);
    state1 = scorePoint(state1, 1);
    state1 = scorePoint(state1, 0);

    let state2 = createMatch(["Flavio", "Tania"]);
    // Flavio wins 2 points, Tania wins 2 points => 50% points won
    state2 = scorePoint(state2, 0);
    state2 = scorePoint(state2, 1);
    state2 = scorePoint(state2, 0);
    state2 = scorePoint(state2, 1);

    const matches = [
      makeMatch({
        id: "late",
        createdAt: "2026-12-26T18:00:00.000Z",
        players: ["Flavio", "Tania"],
        scoringState: state2,
        stats: { aces: [2, 1], winners: [10, 6], unforcedErrors: [5, 8], doubleFaults: [2, 1] },
        serveStats: {
          firstServesIn: [12, 10],
          firstServesTotal: [20, 20],
          firstServePointsWon: [9, 6],
          secondServesIn: [6, 9],
          secondServesTotal: [8, 10],
          secondServePointsWon: [3, 4],
          doubleFaults: [2, 1]
        }
      }),
      makeMatch({
        id: "early",
        createdAt: "2026-12-20T18:00:00.000Z",
        players: ["Flavio", "Filipe"],
        scoringState: state1,
        stats: { aces: [4, 2], winners: [12, 9], unforcedErrors: [6, 11], doubleFaults: [1, 3] },
        serveStats: {
          firstServesIn: [28, 20],
          firstServesTotal: [40, 40],
          firstServePointsWon: [21, 12],
          secondServesIn: [11, 17],
          secondServesTotal: [12, 20],
          secondServePointsWon: [6, 8],
          doubleFaults: [1, 3]
        }
      })
    ];

    const trend = computePerformanceTrend(matches);
    expect(trend).toHaveLength(2);
    expect(trend[0].matchId).toBe("early");
    expect(trend[0].pointsWonPct).toBe(75);
    expect(trend[0].firstServePct).toBe(70);
    expect(trend[1].matchId).toBe("late");
    expect(trend[1].pointsWonPct).toBe(50);
    expect(trend[1].firstServePct).toBe(60);

    const allComp = computePlayerComparison(matches, { yourName: "Flavio" });
    expect(allComp.hasAnyData).toBe(true);
    expect(allComp.metrics.map((m) => m.key)).toEqual([
      "aces",
      "doubleFaults",
      "winners",
      "unforcedErrors",
      "firstServePct"
    ]);
    expect(allComp.metrics.find((m) => m.key === "aces")?.youValue).toBe(6);
    expect(allComp.metrics.find((m) => m.key === "aces")?.opponentValue).toBe(3);
    expect(allComp.metrics.find((m) => m.key === "doubleFaults")?.youValue).toBe(3);
    expect(allComp.metrics.find((m) => m.key === "doubleFaults")?.opponentValue).toBe(4);
    expect(allComp.metrics.find((m) => m.key === "firstServePct")?.youValue).toBe(67);
    expect(allComp.metrics.find((m) => m.key === "firstServePct")?.opponentValue).toBe(50);

    const singleComp = computePlayerComparison(matches, { matchId: "late", yourName: "Flavio" });
    expect(singleComp.opponentLabel).toBe("Tania");
    expect(singleComp.metrics.find((m) => m.key === "aces")?.youValue).toBe(2);
    expect(singleComp.metrics.find((m) => m.key === "firstServePct")?.youValue).toBe(60);
  });
});
