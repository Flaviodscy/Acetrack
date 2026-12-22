import type { MatchSnapshot, MatchState } from "./tennisScoring";
import type { MatchStatsInput } from "../backend/createMatchRecord";

export type LiveStats = {
  totalPoints: number;
  pointsWon: [number, number];
  servePointsWon: [number, number];
  servePointsPlayed: [number, number];
  returnPointsWon: [number, number];
  breaks: [number, number];
  currentStreak: { side?: 0 | 1; length: number };
  longestStreak: [number, number];
  aces: [number, number];
  winners: [number, number];
  unforcedErrors: [number, number];
};

function didWinGame(prev: MatchSnapshot, next: MatchSnapshot | MatchState): 0 | 1 | undefined {
  if (next.sets.length > prev.sets.length) {
    const completedSet = next.sets[prev.sets.length];
    return completedSet?.winner;
  }
  if (next.currentSet.games[0] > prev.currentSet.games[0]) return 0;
  if (next.currentSet.games[1] > prev.currentSet.games[1]) return 1;
  return undefined;
}

export function getPointWinner(prev: MatchSnapshot, next: MatchSnapshot | MatchState): 0 | 1 | undefined {
  // 1. Set completed (game + point won)
  if (next.sets.length > prev.sets.length) {
    const lastSet = next.sets[prev.sets.length];
    return lastSet?.winner;
  }

  // 2. Game completed (point score reset)
  if (next.currentSet.games[0] > prev.currentSet.games[0]) return 0;
  if (next.currentSet.games[1] > prev.currentSet.games[1]) return 1;

  // 3. Regular point or tiebreak point
  if (next.pointScore[0] > prev.pointScore[0]) return 0;
  if (next.pointScore[1] > prev.pointScore[1]) return 1;

  // 4. Deuce/advantage fallback (e.g. AD back to deuce -> opponent won the point)
  if (next.pointScore[0] < prev.pointScore[0]) return 1;
  if (next.pointScore[1] < prev.pointScore[1]) return 0;

  return undefined;
}

export function getLiveStats(match: MatchState, matchStats: MatchStatsInput): LiveStats {
  const pointsWon: [number, number] = [0, 0];
  const servePointsWon: [number, number] = [0, 0];
  const servePointsPlayed: [number, number] = [0, 0];
  const returnPointsWon: [number, number] = [0, 0];
  const breaks: [number, number] = [0, 0];
  const longestStreak: [number, number] = [0, 0];

  let currentSide: 0 | 1 | undefined;
  let currentLength = 0;

  const states: Array<MatchSnapshot | MatchState> = [...match.history, match];

  for (let i = 0; i < states.length - 1; i++) {
    const prev = states[i] as MatchSnapshot;
    const next = states[i + 1];
    const winner = getPointWinner(prev, next);
    if (winner === undefined) continue;

    const server = prev.server;
    pointsWon[winner] += 1;
    servePointsPlayed[server] += 1;

    if (winner === server) {
      servePointsWon[winner] += 1;
    } else {
      returnPointsWon[winner] += 1;
    }

    // Track service breaks (winning a non-tiebreak game while receiving)
    if (!prev.tiebreak) {
      const gameWinner = didWinGame(prev, next);
      if (gameWinner !== undefined && gameWinner !== server) {
        breaks[gameWinner] += 1;
      }
    }

    if (currentSide === winner) {
      currentLength += 1;
    } else {
      currentSide = winner;
      currentLength = 1;
    }
    if (currentLength > longestStreak[winner]) {
      longestStreak[winner] = currentLength;
    }
  }

  return {
    totalPoints: pointsWon[0] + pointsWon[1],
    pointsWon,
    servePointsWon,
    servePointsPlayed,
    returnPointsWon,
    breaks,
    currentStreak: { side: currentSide, length: currentLength },
    longestStreak,
    aces: [...matchStats.aces] as [number, number],
    winners: [...matchStats.winners] as [number, number],
    unforcedErrors: [...matchStats.unforcedErrors] as [number, number]
  };
}
