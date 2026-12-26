import { describe, expect, it } from "vitest";
import { computeCareerAnalytics, computeStringHealth, parseDurationMinutes } from "./careerAnalytics";
import type { MatchRecord } from "../types/domain";
import { createMatch } from "./tennisScoring";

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
});
