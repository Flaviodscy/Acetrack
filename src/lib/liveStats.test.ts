import { describe, expect, it } from "vitest";
import { createMatch, scorePoint, type MatchState } from "./tennisScoring";
import { getLiveStats, getPointWinner } from "./liveStats";

const emptyStats = {
  aces: [0, 0] as [number, number],
  winners: [0, 0] as [number, number],
  unforcedErrors: [0, 0] as [number, number]
};

function scoreSequence(match: MatchState, sequence: Array<0 | 1>): MatchState {
  return sequence.reduce((state, player) => scorePoint(state, player), match);
}

describe("liveStats", () => {
  it("returns zeros for an empty match", () => {
    const match = createMatch(["Alex", "Jordan"]);
    const stats = getLiveStats(match, emptyStats);
    expect(stats.totalPoints).toBe(0);
    expect(stats.pointsWon).toEqual([0, 0]);
    expect(stats.servePointsPlayed).toEqual([0, 0]);
    expect(stats.breaks).toEqual([0, 0]);
    expect(stats.currentStreak).toEqual({ side: undefined, length: 0 });
    expect(stats.longestStreak).toEqual([0, 0]);
  });

  it("tracks points won and serve/return split correctly", () => {
    const match = scoreSequence(createMatch(["Alex", "Jordan"]), [0, 0, 1, 0, 1]);
    const stats = getLiveStats(match, {
      aces: [1, 0],
      winners: [2, 1],
      unforcedErrors: [1, 2]
    });
    expect(stats.totalPoints).toBe(5);
    expect(stats.pointsWon).toEqual([3, 2]);
    expect(stats.servePointsPlayed).toEqual([5, 0]);
    expect(stats.servePointsWon).toEqual([3, 0]);
    expect(stats.returnPointsWon).toEqual([0, 2]);
    expect(stats.aces).toEqual([1, 0]);
  });

  it("detects service breaks when returner wins a game", () => {
    // Player 0 serves first; Player 1 wins 4 straight points to break
    const match = scoreSequence(createMatch(["Alex", "Jordan"]), [1, 1, 1, 1]);
    expect(match.currentSet.games).toEqual([0, 1]);
    expect(match.server).toBe(1);
    const stats = getLiveStats(match, emptyStats);
    expect(stats.breaks).toEqual([0, 1]);
    expect(stats.returnPointsWon).toEqual([0, 4]);
    expect(stats.currentStreak).toEqual({ side: 1, length: 4 });
  });

  it("tracks current and longest streaks across games", () => {
    // P0 holds at love (4), P1 holds at 15 (1 for P0, 4 for P1)
    const match = scoreSequence(createMatch(["Alex", "Jordan"]), [0, 0, 0, 0, 0, 1, 1, 1, 1]);
    const stats = getLiveStats(match, emptyStats);
    expect(stats.longestStreak).toEqual([5, 4]);
    expect(stats.currentStreak).toEqual({ side: 1, length: 4 });
  });

  it("resolves deuce/advantage rollback properly via getPointWinner", () => {
    // 40-40, AD player 0, back to deuce (player 1 won the point)
    let match = scoreSequence(createMatch(["Alex", "Jordan"]), [0, 0, 0, 1, 1, 1, 0]);
    const adState = { ...match };
    match = scorePoint(match, 1);
    expect(getPointWinner(adState, match)).toBe(1);
    const stats = getLiveStats(match, emptyStats);
    expect(stats.pointsWon).toEqual([4, 4]);
  });
});
