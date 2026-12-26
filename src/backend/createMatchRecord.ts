import { getCompletedSets, getFinalScore, getPointDisplay, type MatchState } from "../lib/tennisScoring";
import { safeRandomId } from "../lib/safeId";
import type { MatchRecord, ServeStats } from "../types/domain";

export type MatchStatsInput = MatchRecord["stats"];
export type MatchFeedbackInput = NonNullable<MatchRecord["feedback"]>;

function formatEndedScoreFallback(match: MatchState): string {
  const completed = match.sets.map((s) => `${s.games[0]}-${s.games[1]}`);
  const [g0, g1] = match.currentSet.games;
  const [p0, p1] = getPointDisplay(match);
  if (g0 > 0 || g1 > 0 || p0 !== "0" || p1 !== "0") {
    const gamePart = `${g0}-${g1}`;
    const ptPart = p0 !== "0" || p1 !== "0" ? ` (${p0}-${p1})` : "";
    completed.push(`${gamePart}${ptPart}`);
  }
  return completed.join(", ") || "0-0";
}

function inferEndedMatchWinner(match: MatchState): string | undefined {
  if (match.winner !== undefined) {
    return match.players[match.winner];
  }
  const setsWon: [number, number] = [0, 0];
  for (const s of match.sets) {
    if (s.winner === 0) setsWon[0] += 1;
    else if (s.winner === 1) setsWon[1] += 1;
  }
  if (setsWon[0] !== setsWon[1]) {
    return match.players[setsWon[0] > setsWon[1] ? 0 : 1];
  }
  const g0 = match.currentSet.games[0];
  const g1 = match.currentSet.games[1];
  if (g0 !== g1) {
    return match.players[g0 > g1 ? 0 : 1];
  }
  const p0 = match.pointScore[0];
  const p1 = match.pointScore[1];
  if (p0 !== p1) {
    return match.players[p0 > p1 ? 0 : 1];
  }
  return undefined;
}

export function createMatchRecord(
  match: MatchState,
  userId: string,
  durationLabel: string,
  stats: MatchStatsInput,
  feedback?: MatchFeedbackInput,
  opponentFeedback?: MatchFeedbackInput,
  sideUserIds?: [string, string],
  options?: {
    ended?: boolean;
    serveStats?: ServeStats;
  }
): MatchRecord {
  const isCompleted = Boolean(options?.ended || match.winner !== undefined);
  const winner = isCompleted
    ? inferEndedMatchWinner(match)
    : match.winner === undefined
      ? undefined
      : match.players[match.winner];
  const participantUserIds = Array.from(new Set((sideUserIds ?? [userId, ""]).filter(Boolean)));
  const resolvedScore = getFinalScore(match) || formatEndedScoreFallback(match);

  return {
    id: safeRandomId(),
    userId,
    participantUserIds,
    sideUserIds,
    createdAt: new Date().toISOString(),
    players: [match.players[0].trim() || "Player 1", match.players[1].trim() || "Opponent"],
    winner,
    status: isCompleted ? "completed" : "in_progress",
    finalScore: isCompleted ? resolvedScore : getFinalScore(match) || "In progress",
    durationLabel,
    sets: getCompletedSets(match),
    scoringState: match,
    stats,
    serveStats: options?.serveStats,
    feedback,
    opponentFeedback
  };
}
