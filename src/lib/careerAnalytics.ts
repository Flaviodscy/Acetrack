import type { MatchRecord, UserProfile } from "../types/domain";
import { getLiveStats } from "./liveStats";

export const MIN_MATCHES_FOR_FORECAST = 3;
export const FORECAST_MATCH_WEIGHT = 0.75;
export const FORECAST_GAMES_WEIGHT = 0.25;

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
  gamesWon: number;
  gamesLost: number;
  lastPlayedAt: string;
  lastScore: string;
};

export type MatchupForecast = {
  opponentName: string;
  matchesPlayed: number;
  decidedMatches: number;
  wins: number;
  losses: number;
  draws: number;
  setsWon: number;
  setsLost: number;
  gamesWon: number;
  gamesLost: number;
  hasSufficientData: boolean;
  minMatchesRequired: number;
  matchWeight: number;
  gamesWeight: number;
  yourMatchWinPct: number | null;
  yourGamesWinPct: number | null;
  yourWinProbability: number | null;
  opponentWinProbability: number | null;
};

export type MatchTrendPoint = {
  matchId: string;
  dateIso: string;
  shortDate: string;
  opponentName: string;
  finalScore: string;
  outcome: "W" | "L" | "D";
  pointsWonPct: number | null;
  gamesWonPct: number | null;
  firstServePct: number | null;
};

export type ComparisonMetricKey =
  | "aces"
  | "doubleFaults"
  | "winners"
  | "unforcedErrors"
  | "firstServePct";

export type ComparisonMetricRow = {
  key: ComparisonMetricKey;
  label: string;
  youValue: number | null;
  opponentValue: number | null;
  youDisplay: string;
  opponentDisplay: string;
  unit: "count" | "percent";
  lowerIsBetter?: boolean;
};

export type PlayerComparisonSummary = {
  scopeLabel: string;
  youLabel: string;
  opponentLabel: string;
  matchCount: number;
  hasAnyData: boolean;
  metrics: ComparisonMetricRow[];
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

function resolveSides(record: MatchRecord, ownerUserId?: string): { mySide: 0 | 1; oppSide: 0 | 1 } {
  if (ownerUserId && record.sideUserIds) {
    if (record.sideUserIds[1] === ownerUserId && record.sideUserIds[0] !== ownerUserId) {
      return { mySide: 1, oppSide: 0 };
    }
  }
  return { mySide: 0, oppSide: 1 };
}

function extractMatchOutcome(record: MatchRecord, mySide: 0 | 1, oppSide: 0 | 1) {
  const myName = record.players[mySide]?.trim() || "You";
  const oppName = record.players[oppSide]?.trim() || "Opponent";
  const winnerName = record.winner?.trim();
  const sets = record.sets && record.sets.length > 0 ? record.sets : record.scoringState?.sets ?? [];

  let recSetsWon = 0;
  let recSetsLost = 0;
  let recGamesWon = 0;
  let recGamesLost = 0;

  for (const set of sets) {
    const myGames = set.games?.[mySide] ?? 0;
    const oppGames = set.games?.[oppSide] ?? 0;
    recGamesWon += myGames;
    recGamesLost += oppGames;
    if (set.winner === mySide) recSetsWon += 1;
    else if (set.winner === oppSide) recSetsLost += 1;
    else if (myGames > oppGames) recSetsWon += 1;
    else if (oppGames > myGames) recSetsLost += 1;
  }

  let outcome: "W" | "L" | "D" = "D";
  if (winnerName && winnerName.toLowerCase() === myName.toLowerCase()) {
    outcome = "W";
  } else if (winnerName && winnerName.toLowerCase() === oppName.toLowerCase()) {
    outcome = "L";
  } else if (recSetsWon > recSetsLost || (recSetsWon === recSetsLost && recGamesWon > recGamesLost)) {
    outcome = "W";
  } else if (recSetsLost > recSetsWon || (recSetsWon === recSetsLost && recGamesLost > recGamesWon)) {
    outcome = "L";
  }

  return { myName, oppName, recSetsWon, recSetsLost, recGamesWon, recGamesLost, outcome };
}

function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  const d = new Date(ts);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function computeCareerAnalytics(matchRecords: MatchRecord[], ownerUserId?: string): CareerAnalytics {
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
    const { mySide, oppSide } = resolveSides(record, ownerUserId);
    const { oppName: p1, recSetsWon, recSetsLost, recGamesWon, recGamesLost, outcome } =
      extractMatchOutcome(record, mySide, oppSide);

    setsWon += recSetsWon;
    setsLost += recSetsLost;
    gamesWon += recGamesWon;
    gamesLost += recGamesLost;

    if (outcome === "W") wins += 1;
    else if (outcome === "L") losses += 1;
    else draws += 1;

    if (recentForm.length < 5) recentForm.push(outcome);

    const gameDiff = Math.abs(recGamesWon - recGamesLost);
    if (outcome === "W" && gameDiff >= 4) dominantWins += 1;
    if (gameDiff <= 2 && recGamesWon + recGamesLost > 0) closeMatches += 1;

    totalAces += record.stats?.aces?.[mySide] ?? 0;
    totalWinners += record.stats?.winners?.[mySide] ?? 0;
    totalUnforcedErrors += record.stats?.unforcedErrors?.[mySide] ?? 0;
    totalDoubleFaults +=
      record.stats?.doubleFaults?.[mySide] ?? record.serveStats?.doubleFaults?.[mySide] ?? 0;

    if (record.serveStats) {
      firstServesInSum += record.serveStats.firstServesIn?.[mySide] ?? 0;
      firstServesTotalSum += record.serveStats.firstServesTotal?.[mySide] ?? 0;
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
        gamesWon: recGamesWon,
        gamesLost: recGamesLost,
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
      existing.gamesWon += recGamesWon;
      existing.gamesLost += recGamesLost;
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

/**
 * Weighted matchup win-probability estimate based solely on the user's saved history
 * against a specific opponent (75% match win record + 25% games win record).
 * Returns null probabilities when fewer than MIN_MATCHES_FOR_FORECAST (3) matches exist.
 */
export function computeMatchupForecast(
  matchRecords: MatchRecord[],
  opponentName: string,
  ownerUserId?: string
): MatchupForecast {
  const target = opponentName.trim();
  const targetKey = target.toLowerCase();

  let canonicalName = target;
  let matchesPlayed = 0;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let setsWon = 0;
  let setsLost = 0;
  let gamesWon = 0;
  let gamesLost = 0;

  for (const record of matchRecords) {
    const { mySide, oppSide } = resolveSides(record, ownerUserId);
    const { oppName, recSetsWon, recSetsLost, recGamesWon, recGamesLost, outcome } =
      extractMatchOutcome(record, mySide, oppSide);
    if (!targetKey || oppName.toLowerCase() !== targetKey) continue;

    canonicalName = oppName;
    matchesPlayed += 1;
    setsWon += recSetsWon;
    setsLost += recSetsLost;
    gamesWon += recGamesWon;
    gamesLost += recGamesLost;
    if (outcome === "W") wins += 1;
    else if (outcome === "L") losses += 1;
    else draws += 1;
  }

  const decidedMatches = wins + losses;
  const totalGames = gamesWon + gamesLost;
  const yourMatchWinPct = decidedMatches > 0 ? Math.round((wins / decidedMatches) * 1000) / 10 : null;
  const yourGamesWinPct = totalGames > 0 ? Math.round((gamesWon / totalGames) * 1000) / 10 : null;

  const hasSufficientData =
    matchesPlayed >= MIN_MATCHES_FOR_FORECAST && (decidedMatches > 0 || totalGames > 0);

  if (!hasSufficientData) {
    return {
      opponentName: canonicalName,
      matchesPlayed,
      decidedMatches,
      wins,
      losses,
      draws,
      setsWon,
      setsLost,
      gamesWon,
      gamesLost,
      hasSufficientData: false,
      minMatchesRequired: MIN_MATCHES_FOR_FORECAST,
      matchWeight: FORECAST_MATCH_WEIGHT,
      gamesWeight: FORECAST_GAMES_WEIGHT,
      yourMatchWinPct,
      yourGamesWinPct,
      yourWinProbability: null,
      opponentWinProbability: null
    };
  }

  const yourMatchRatio = decidedMatches > 0 ? wins / decidedMatches : 0.5;
  const yourGamesRatio = totalGames > 0 ? gamesWon / totalGames : 0.5;
  const oppMatchRatio = decidedMatches > 0 ? losses / decidedMatches : 0.5;
  const oppGamesRatio = totalGames > 0 ? gamesLost / totalGames : 0.5;

  const yourWeightedScore =
    FORECAST_MATCH_WEIGHT * yourMatchRatio + FORECAST_GAMES_WEIGHT * yourGamesRatio;
  const oppWeightedScore =
    FORECAST_MATCH_WEIGHT * oppMatchRatio + FORECAST_GAMES_WEIGHT * oppGamesRatio;

  const denom = yourWeightedScore + oppWeightedScore;
  const rawProb = denom > 0 ? (yourWeightedScore / denom) * 100 : 50;
  const yourWinProbability = Math.round(rawProb * 10) / 10;
  const opponentWinProbability = Math.round((100 - yourWinProbability) * 10) / 10;

  return {
    opponentName: canonicalName,
    matchesPlayed,
    decidedMatches,
    wins,
    losses,
    draws,
    setsWon,
    setsLost,
    gamesWon,
    gamesLost,
    hasSufficientData: true,
    minMatchesRequired: MIN_MATCHES_FOR_FORECAST,
    matchWeight: FORECAST_MATCH_WEIGHT,
    gamesWeight: FORECAST_GAMES_WEIGHT,
    yourMatchWinPct,
    yourGamesWinPct,
    yourWinProbability,
    opponentWinProbability
  };
}

/**
 * Chronological per-match performance series (oldest -> newest) for trend line charts.
 */
export function computePerformanceTrend(
  matchRecords: MatchRecord[],
  ownerUserId?: string,
  maxPoints = 12
): MatchTrendPoint[] {
  const chronological = [...matchRecords]
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-Math.max(1, maxPoints));

  return chronological.map((record) => {
    const { mySide, oppSide } = resolveSides(record, ownerUserId);
    const { oppName, recGamesWon, recGamesLost, outcome } = extractMatchOutcome(record, mySide, oppSide);

    let pointsWonPct: number | null = null;
    if (record.scoringState && Array.isArray(record.scoringState.history) && record.scoringState.history.length > 0) {
      const live = getLiveStats(record.scoringState, record.stats);
      if (live.totalPoints > 0) {
        pointsWonPct = Math.round((live.pointsWon[mySide] / live.totalPoints) * 100);
      }
    }

    const totalGames = recGamesWon + recGamesLost;
    const gamesWonPct = totalGames > 0 ? Math.round((recGamesWon / totalGames) * 100) : null;

    let firstServePct: number | null = null;
    const fsTotal = record.serveStats?.firstServesTotal?.[mySide] ?? 0;
    const fsIn = record.serveStats?.firstServesIn?.[mySide] ?? 0;
    if (fsTotal > 0) {
      firstServePct = Math.round((fsIn / fsTotal) * 100);
    }

    return {
      matchId: record.id,
      dateIso: record.createdAt,
      shortDate: formatShortDate(record.createdAt),
      opponentName: oppName,
      finalScore: record.finalScore,
      outcome,
      pointsWonPct,
      gamesWonPct,
      firstServePct
    };
  });
}

/**
 * You vs. Opponent side-by-side metrics for Aces, Double Faults, Winners,
 * Unforced Errors, and 1st Serve % (across all saved matches or a single match).
 */
export function computePlayerComparison(
  matchRecords: MatchRecord[],
  options?: { matchId?: string; ownerUserId?: string; yourName?: string }
): PlayerComparisonSummary {
  const matchId = options?.matchId;
  const ownerUserId = options?.ownerUserId;
  const filtered =
    matchId && matchId !== "__all__"
      ? matchRecords.filter((rec) => rec.id === matchId)
      : matchRecords;

  let youAces = 0;
  let oppAces = 0;
  let youDfs = 0;
  let oppDfs = 0;
  let youWinners = 0;
  let oppWinners = 0;
  let youErrors = 0;
  let oppErrors = 0;
  let youFsIn = 0;
  let youFsTotal = 0;
  let oppFsIn = 0;
  let oppFsTotal = 0;

  let singleYouName = options?.yourName || "You";
  let singleOppName = "Opponents";

  for (const record of filtered) {
    const { mySide, oppSide } = resolveSides(record, ownerUserId);
    if (filtered.length === 1) {
      singleYouName = record.players[mySide]?.trim() || singleYouName;
      singleOppName = record.players[oppSide]?.trim() || "Opponent";
    }
    youAces += record.stats?.aces?.[mySide] ?? 0;
    oppAces += record.stats?.aces?.[oppSide] ?? 0;
    youDfs += record.stats?.doubleFaults?.[mySide] ?? record.serveStats?.doubleFaults?.[mySide] ?? 0;
    oppDfs += record.stats?.doubleFaults?.[oppSide] ?? record.serveStats?.doubleFaults?.[oppSide] ?? 0;
    youWinners += record.stats?.winners?.[mySide] ?? 0;
    oppWinners += record.stats?.winners?.[oppSide] ?? 0;
    youErrors += record.stats?.unforcedErrors?.[mySide] ?? 0;
    oppErrors += record.stats?.unforcedErrors?.[oppSide] ?? 0;
    if (record.serveStats) {
      youFsIn += record.serveStats.firstServesIn?.[mySide] ?? 0;
      youFsTotal += record.serveStats.firstServesTotal?.[mySide] ?? 0;
      oppFsIn += record.serveStats.firstServesIn?.[oppSide] ?? 0;
      oppFsTotal += record.serveStats.firstServesTotal?.[oppSide] ?? 0;
    }
  }

  const youFsPct = youFsTotal > 0 ? Math.round((youFsIn / youFsTotal) * 100) : null;
  const oppFsPct = oppFsTotal > 0 ? Math.round((oppFsIn / oppFsTotal) * 100) : null;

  const metrics: ComparisonMetricRow[] = [
    {
      key: "aces",
      label: "Aces",
      youValue: youAces,
      opponentValue: oppAces,
      youDisplay: String(youAces),
      opponentDisplay: String(oppAces),
      unit: "count"
    },
    {
      key: "doubleFaults",
      label: "Double Faults",
      youValue: youDfs,
      opponentValue: oppDfs,
      youDisplay: String(youDfs),
      opponentDisplay: String(oppDfs),
      unit: "count",
      lowerIsBetter: true
    },
    {
      key: "winners",
      label: "Winners",
      youValue: youWinners,
      opponentValue: oppWinners,
      youDisplay: String(youWinners),
      opponentDisplay: String(oppWinners),
      unit: "count"
    },
    {
      key: "unforcedErrors",
      label: "Unforced Errors",
      youValue: youErrors,
      opponentValue: oppErrors,
      youDisplay: String(youErrors),
      opponentDisplay: String(oppErrors),
      unit: "count",
      lowerIsBetter: true
    },
    {
      key: "firstServePct",
      label: "1st Serve %",
      youValue: youFsPct,
      opponentValue: oppFsPct,
      youDisplay: youFsPct !== null ? `${youFsPct}%` : "—",
      opponentDisplay: oppFsPct !== null ? `${oppFsPct}%` : "—",
      unit: "percent"
    }
  ];

  const hasAnyData =
    filtered.length > 0 &&
    (youAces + oppAces + youDfs + oppDfs + youWinners + oppWinners + youErrors + oppErrors > 0 ||
      youFsTotal > 0 ||
      oppFsTotal > 0);

  return {
    scopeLabel:
      filtered.length === 1 && matchId && matchId !== "__all__"
        ? `vs ${singleOppName} · ${filtered[0].finalScore}`
        : `All ${filtered.length} saved match${filtered.length === 1 ? "" : "es"}`,
    youLabel: singleYouName,
    opponentLabel: filtered.length === 1 && matchId && matchId !== "__all__" ? singleOppName : "Opponents",
    matchCount: filtered.length,
    hasAnyData,
    metrics
  };
}
