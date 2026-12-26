import type { MatchRecord, UserProfile } from "../types/domain";

export const NTRP_LEVELS = [
  { value: "2.5", label: "2.5 · Beginner", summary: "Learning consistent rallies & serve placement" },
  { value: "3.0", label: "3.0 · Developing", summary: "Sustains medium-pace rallies, developing spin" },
  { value: "3.5", label: "3.5 · Intermediate", summary: "Directional control, net play, dependable 2nd serve" },
  { value: "4.0", label: "4.0 · Upper Int.", summary: "Consistent depth, tactical patterns, strong pace" },
  { value: "4.5", label: "4.5 · Advanced", summary: "Heavy spin, power serves, high match IQ" },
  { value: "5.0+", label: "5.0+ · Competitive", summary: "Tournament / collegiate level consistency & weapons" }
] as const;

export const PLAY_STYLES = [
  "All-Court",
  "Aggressive Baseliner",
  "Counterpuncher",
  "Serve & Volley",
  "Big Server"
] as const;

export type HeadToHeadEntry = {
  opponentName: string;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  lastPlayedAt: string;
  lastScore: string;
};

export type CareerAnalytics = {
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  currentStreak: { type: "W" | "L" | "none"; count: number };
  setsWon: number;
  setsLost: number;
  gamesWon: number;
  gamesLost: number;
  totalAces: number;
  totalWinners: number;
  totalUnforcedErrors: number;
  totalDoubleFaults: number;
  winnerToErrorRatio: number;
  avgFirstServePct: number | null;
  dominantWins: number;
  closeMatches: number;
  totalHoursPlayed: number;
  recentForm: Array<"W" | "L" | "D">;
  headToHead: HeadToHeadEntry[];
  insight: string;
};

export type StringHealth = {
  hoursPlayed: number;
  targetHours: number;
  percentUsed: number;
  status: "fresh" | "worn" | "restring";
  label: string;
  matchesSinceRestring: number;
};

export function parseDurationMinutes(durationLabel?: string): number {
  if (!durationLabel) return 0;
  const trimmed = durationLabel.trim().toLowerCase();
  if (!trimmed) return 0;

  // Format: "1h 25m" or "45m"
  const hourMatch = trimmed.match(/(\d+)\s*h/);
  const minMatch = trimmed.match(/(\d+)\s*m/);
  if (hourMatch || minMatch) {
    const hours = hourMatch ? Number(hourMatch[1]) : 0;
    const mins = minMatch ? Number(minMatch[1]) : 0;
    return hours * 60 + mins;
  }

  // Format: "HH:MM:SS" or "MM:SS"
  const parts = trimmed.split(":").map((part) => Number(part));
  if (parts.every((n) => Number.isFinite(n))) {
    if (parts.length === 3) {
      return parts[0] * 60 + parts[1] + parts[2] / 60;
    }
    if (parts.length === 2) {
      // Matches under 1 hour are usually MM:SS (e.g., "00:02" or "42:15")
      return parts[0] + parts[1] / 60;
    }
  }

  return 0;
}

export function computeStringHealth(
  matchRecords: MatchRecord[],
  equipment: UserProfile["equipment"]
): StringHealth {
  const targetHours = Math.max(5, Math.min(80, Number(equipment.stringTargetHours) || 20));
  const installedAtMs = equipment.stringInstalledAt ? Date.parse(equipment.stringInstalledAt) : 0;

  let totalMinutes = 0;
  let matchesSinceRestring = 0;

  for (const record of matchRecords) {
    const recordMs = Date.parse(record.createdAt);
    if (installedAtMs && Number.isFinite(recordMs) && recordMs < installedAtMs) {
      continue;
    }
    matchesSinceRestring += 1;
    // Treat very short quick-logged matches as minimum 30 min court session if score has games, else exact duration
    const parsedMin = parseDurationMinutes(record.durationLabel);
    const totalGames = record.sets.reduce((sum, s) => sum + s.games[0] + s.games[1], 0);
    totalMinutes += parsedMin >= 5 ? parsedMin : totalGames >= 4 ? totalGames * 4 : parsedMin;
  }

  const hoursPlayed = Math.round((totalMinutes / 60) * 10) / 10;
  const percentUsed = Math.min(100, Math.round((hoursPlayed / targetHours) * 100));

  if (hoursPlayed >= targetHours) {
    return {
      hoursPlayed,
      targetHours,
      percentUsed: 100,
      status: "restring",
      label: "Restring recommended",
      matchesSinceRestring
    };
  }
  if (percentUsed >= 75) {
    return {
      hoursPlayed,
      targetHours,
      percentUsed,
      status: "worn",
      label: "Tension dropping · Plan restring",
      matchesSinceRestring
    };
  }
  return {
    hoursPlayed,
    targetHours,
    percentUsed,
    status: "fresh",
    label: hoursPlayed === 0 ? "Fresh strings ready" : "Strings in prime window",
    matchesSinceRestring
  };
}

export function computeCareerAnalytics(matchRecords: MatchRecord[]): CareerAnalytics {
  const sorted = [...matchRecords].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  let wins = 0;
  let losses = 0;
  let draws = 0;
  let setsWon = 0;
  let setsLost = 0;
  let gamesWon = 0;
  let gamesLost = 0;
  let totalAces = 0;
  let totalWinners = 0;
  let totalUnforcedErrors = 0;
  let totalDoubleFaults = 0;
  let firstServesInSum = 0;
  let firstServesTotalSum = 0;
  let dominantWins = 0;
  let closeMatches = 0;
  let totalMinutes = 0;

  const recentForm: Array<"W" | "L" | "D"> = [];
  const h2hMap = new Map<string, HeadToHeadEntry>();

  for (const record of sorted) {
    const p0 = record.players[0]?.trim() || "Player";
    const p1 = record.players[1]?.trim() || "Opponent";
    const winnerName = record.winner?.trim();

    let recSetsWon = 0;
    let recSetsLost = 0;
    let recGamesWon = 0;
    let recGamesLost = 0;

    for (const set of record.sets) {
      recGamesWon += set.games[0];
      recGamesLost += set.games[1];
      if (set.winner === 0) recSetsWon += 1;
      else if (set.winner === 1) recSetsLost += 1;
    }

    setsWon += recSetsWon;
    setsLost += recSetsLost;
    gamesWon += recGamesWon;
    gamesLost += recGamesLost;

    let outcome: "W" | "L" | "D" = "D";
    if (winnerName && winnerName.toLowerCase() === p0.toLowerCase()) {
      outcome = "W";
      wins += 1;
    } else if (winnerName && winnerName.toLowerCase() === p1.toLowerCase()) {
      outcome = "L";
      losses += 1;
    } else if (recSetsWon > recSetsLost || (recSetsWon === recSetsLost && recGamesWon > recGamesLost)) {
      outcome = "W";
      wins += 1;
    } else if (recSetsLost > recSetsWon || (recSetsWon === recSetsLost && recGamesLost > recGamesWon)) {
      outcome = "L";
      losses += 1;
    } else {
      draws += 1;
    }

    if (recentForm.length < 5) recentForm.push(outcome);

    const gameDiff = Math.abs(recGamesWon - recGamesLost);
    if (outcome === "W" && gameDiff >= 4) dominantWins += 1;
    if (gameDiff <= 2 && recGamesWon + recGamesLost > 0) closeMatches += 1;

    totalAces += record.stats?.aces?.[0] ?? 0;
    totalWinners += record.stats?.winners?.[0] ?? 0;
    totalUnforcedErrors += record.stats?.unforcedErrors?.[0] ?? 0;
    totalDoubleFaults += record.stats?.doubleFaults?.[0] ?? record.serveStats?.doubleFaults?.[0] ?? 0;

    if (record.serveStats) {
      firstServesInSum += record.serveStats.firstServesIn?.[0] ?? 0;
      firstServesTotalSum += record.serveStats.firstServesTotal?.[0] ?? 0;
    }

    totalMinutes += parseDurationMinutes(record.durationLabel);

    const oppKey = p1.toLowerCase();
    const existing = h2hMap.get(oppKey);
    if (!existing) {
      h2hMap.set(oppKey, {
        opponentName: p1,
        matches: 1,
        wins: outcome === "W" ? 1 : 0,
        losses: outcome === "L" ? 1 : 0,
        draws: outcome === "D" ? 1 : 0,
        winRate: outcome === "W" ? 100 : 0,
        setsWon: recSetsWon,
        setsLost: recSetsLost,
        lastPlayedAt: record.createdAt,
        lastScore: record.finalScore
      });
    } else {
      existing.matches += 1;
      if (outcome === "W") existing.wins += 1;
      else if (outcome === "L") existing.losses += 1;
      else existing.draws += 1;
      existing.setsWon += recSetsWon;
      existing.setsLost += recSetsLost;
      const decided = existing.wins + existing.losses;
      existing.winRate = decided > 0 ? Math.round((existing.wins / decided) * 100) : 0;
    }
  }

  let streakType: "W" | "L" | "none" = "none";
  let streakCount = 0;
  for (const result of recentForm) {
    if (result === "D") break;
    if (streakType === "none") {
      streakType = result;
      streakCount = 1;
    } else if (result === streakType) {
      streakCount += 1;
    } else {
      break;
    }
  }

  const decidedTotal = wins + losses;
  const winRate = decidedTotal > 0 ? Math.round((wins / decidedTotal) * 100) : 0;
  const avgFirstServePct =
    firstServesTotalSum > 0 ? Math.round((firstServesInSum / firstServesTotalSum) * 100) : null;
  const winnerToErrorRatio =
    totalUnforcedErrors > 0
      ? Math.round((totalWinners / totalUnforcedErrors) * 100) / 100
      : totalWinners;

  const headToHead = [...h2hMap.values()].sort(
    (a, b) => b.matches - a.matches || b.wins - a.wins || a.opponentName.localeCompare(b.opponentName)
  );

  let insight = "Save your first completed match to unlock H2H rivalries, serve trends, and career win-rate analytics.";
  if (sorted.length > 0) {
    if (streakType === "W" && streakCount >= 2) {
      insight = `You're on a ${streakCount}-match winning streak (${winRate}% career win rate). Keep attacking your first serve!`;
    } else if (avgFirstServePct !== null && avgFirstServePct < 55) {
      insight = `Your average 1st serve is ${avgFirstServePct}%. Aiming for 65%+ spin serves will unlock easier holds.`;
    } else if (totalUnforcedErrors > totalWinners && totalUnforcedErrors >= 4) {
      insight = `Unforced errors (${totalUnforcedErrors}) currently edge out winners (${totalWinners}). Add margin over the net on neutral balls.`;
    } else if (headToHead.length > 0) {
      const topRival = headToHead[0];
      insight = `Top rivalry: ${topRival.opponentName} (${topRival.wins}–${topRival.losses} across ${topRival.matches} match${topRival.matches === 1 ? "" : "es"}).`;
    }
  }

  return {
    totalMatches: sorted.length,
    wins,
    losses,
    draws,
    winRate,
    currentStreak: { type: streakType, count: streakCount },
    setsWon,
    setsLost,
    gamesWon,
    gamesLost,
    totalAces,
    totalWinners,
    totalUnforcedErrors,
    totalDoubleFaults,
    winnerToErrorRatio,
    avgFirstServePct,
    dominantWins,
    closeMatches,
    totalHoursPlayed: Math.round((totalMinutes / 60) * 10) / 10,
    recentForm,
    headToHead,
    insight
  };
}
