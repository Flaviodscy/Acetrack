import { describe, expect, it } from "vitest";
import { getCoachInsights } from "./coachInsights";
import type { MatchRecord } from "../types/domain";
import type { MatchState, SetScore } from "./tennisScoring";

function makeMatchRecord(overrides: Partial<MatchRecord> & {
  players?: [string, string];
  winnerIndex?: 0 | 1;
  sets?: SetScore[];
  stats?: MatchRecord["stats"];
  sideUserIds?: [string, string];
}): MatchRecord {
  const players: [string, string] = overrides.players ?? ["Alex", "Jordan"];
  const sets: SetScore[] = overrides.sets ?? [{ games: [6, 4], winner: 0 }, { games: [6, 3], winner: 0 }];
  const winnerIndex = overrides.winnerIndex;
  const scoringState: MatchState = {
    players,
    pointScore: [0, 0],
    sets,
    currentSet: { games: [0, 0] },
    server: 0,
    tiebreak: false,
    winner: winnerIndex,
    history: []
  };

  return {
    id: overrides.id ?? crypto.randomUUID(),
    userId: overrides.userId ?? "u1",
    sideUserIds: overrides.sideUserIds,
    participantUserIds: overrides.participantUserIds,
    createdAt: overrides.createdAt ?? "2026-08-20T12:00:00.000Z",
    players,
    winner: winnerIndex === undefined ? undefined : players[winnerIndex],
    finalScore: overrides.finalScore ?? "6-4 6-3",
    durationLabel: overrides.durationLabel ?? "1h 05m",
    sets,
    scoringState,
    stats: overrides.stats ?? {
      aces: [0, 0],
      winners: [0, 0],
      unforcedErrors: [0, 0]
    }
  };
}

describe("getCoachInsights", () => {
  it("returns empty state report when there are no saved matches", () => {
    const report = getCoachInsights([]);
    expect(report.sampleSize).toBe(0);
    expect(report.insights).toEqual([]);
    expect(report.drill).toBeUndefined();
  });

  it("prompts to tag live stats when every stat is zero", () => {
    const records = [
      makeMatchRecord({ winnerIndex: 0 }),
      makeMatchRecord({ winnerIndex: 1, sets: [{ games: [3, 6], winner: 1 }, { games: [4, 6], winner: 1 }] })
    ];
    const report = getCoachInsights(records);
    expect(report.sampleSize).toBe(2);
    expect(report.insights.some((i) => i.detail.includes("Tag winners, errors and aces during live scoring for sharper coaching"))).toBe(true);
  });

  it("assigns the consistency drill when unforced errors exceed winners", () => {
    const records = [
      makeMatchRecord({
        winnerIndex: 1,
        sets: [{ games: [4, 6], winner: 1 }, { games: [3, 6], winner: 1 }],
        stats: { aces: [2, 1], winners: [8, 12], unforcedErrors: [20, 9] }
      }),
      makeMatchRecord({
        winnerIndex: 1,
        sets: [{ games: [5, 7], winner: 1 }, { games: [2, 6], winner: 1 }],
        stats: { aces: [1, 0], winners: [6, 10], unforcedErrors: [18, 11] }
      })
    ];
    const report = getCoachInsights(records);
    expect(report.drill?.title).toBe("10-Ball Crosscourt Rally");
    expect(report.insights.some((i) => i.id === "winner-error-ratio" && i.kind === "focus")).toBe(true);
    expect(report.insights.length).toBeLessThanOrEqual(3);
  });

  it("flags serve focus when zero aces are recorded across 3+ matches", () => {
    const records = [
      makeMatchRecord({ winnerIndex: 0, stats: { aces: [0, 1], winners: [15, 8], unforcedErrors: [8, 12] } }),
      makeMatchRecord({ winnerIndex: 0, stats: { aces: [0, 0], winners: [14, 9], unforcedErrors: [7, 11] } }),
      makeMatchRecord({ winnerIndex: 0, stats: { aces: [0, 2], winners: [16, 10], unforcedErrors: [9, 14] } })
    ];
    const report = getCoachInsights(records);
    expect(report.insights.some((i) => i.id === "serve-aces" && i.kind === "focus")).toBe(true);
    expect(report.drill?.title).toBe("Target Cone First-Serve Routine");
  });

  it("reads the correct side using sideUserIds when owner is on side 1", () => {
    const records = [
      makeMatchRecord({
        players: ["Jordan", "Alex"],
        sideUserIds: ["u2", "u1"],
        winnerIndex: 1,
        sets: [{ games: [4, 6], winner: 1 }, { games: [6, 7], tiebreak: [4, 7], winner: 1 }],
        stats: {
          aces: [0, 4],
          winners: [5, 18],
          unforcedErrors: [16, 6]
        }
      })
    ];
    const report = getCoachInsights(records, "u1");
    // u1 won 1-0, ratio 18/6 = 3.00, 4.0 aces/match, 1-0 tiebreaks
    expect(report.insights.some((i) => i.title.includes("1–0 (100%)"))).toBe(true);
    expect(report.insights.some((i) => i.title.includes("3.00"))).toBe(true);
    expect(report.drill).toBeUndefined();
  });

  it("uses at most the 10 most recent matches", () => {
    const records = Array.from({ length: 14 }, (_, idx) =>
      makeMatchRecord({
        id: `m-${idx}`,
        winnerIndex: idx < 10 ? 0 : 1,
        stats: { aces: [1, 0], winners: [10, 5], unforcedErrors: [5, 10] }
      })
    );
    const report = getCoachInsights(records);
    expect(report.sampleSize).toBe(10);
    expect(report.insights.some((i) => i.title.includes("10–0 (100%)"))).toBe(true);
  });
});
