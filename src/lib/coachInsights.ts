import type { MatchRecord } from "../types/domain";

export type CoachInsightKind = "strength" | "focus" | "info";

export type CoachInsight = {
  id: string;
  kind: CoachInsightKind;
  title: string;
  detail: string;
};

export type CoachDrill = {
  title: string;
  steps: string[];
};

export type CoachReport = {
  sampleSize: number;
  headline: string;
  insights: CoachInsight[];
  drill?: CoachDrill;
};

type FocusArea = "consistency" | "serve" | "tight-sets" | "first-set";

const DRILL_LIBRARY: Record<FocusArea, CoachDrill> = {
  consistency: {
    title: "10-Ball Crosscourt Rally",
    steps: [
      "Play crosscourt forehands with your partner aiming 1–2 meters above the net.",
      "Count consecutive balls in play; restart at zero after any unforced error.",
      "Complete 3 clean sets of 10+ balls on the forehand side, then repeat on backhand."
    ]
  },
  serve: {
    title: "Target Cone First-Serve Routine",
    steps: [
      "Place targets in the wide and T corners of both deuce and ad service boxes.",
      "Hit 10 first serves to each target, focusing on a repeatable toss and loose grip.",
      "Track how many lands in; aim for 6+ out of 10 before dialing up pace."
    ]
  },
  "tight-sets": {
    title: "Tiebreak Pressure Sets",
    steps: [
      "Play practice 7-point tiebreaks starting at 4–4 to rehearse closing points.",
      "Commit to a safe first-serve target and a high-percentage first ball after the return.",
      "Take a steady breath and reset between every point, win or lose."
    ]
  },
  "first-set": {
    title: "First-Four-Games Warm-Up Match",
    steps: [
      "Start practice sessions with a brisk 5-minute dynamic footwork warm-up before hitting.",
      "Play the first 4 games with a simple goal: make 80% of returns into play.",
      "Treat game 1 like 4–4 in a tight set so your intensity is high from point one."
    ]
  }
};

function getOwnerSide(record: MatchRecord, ownerUserId?: string): 0 | 1 {
  if (ownerUserId && record.sideUserIds) {
    const idx = record.sideUserIds.indexOf(ownerUserId);
    if (idx === 0 || idx === 1) return idx;
  }
  return 0;
}

function getOpponentSide(side: 0 | 1): 0 | 1 {
  return side === 0 ? 1 : 0;
}

function isMatchWon(record: MatchRecord, ownerSide: 0 | 1): boolean | undefined {
  if (record.scoringState?.winner !== undefined) {
    return record.scoringState.winner === ownerSide;
  }
  if (!record.winner) return undefined;
  return record.winner === record.players[ownerSide];
}

function getCompletedSets(record: MatchRecord) {
  if (record.sets && record.sets.length > 0) return record.sets;
  return record.scoringState?.sets ?? [];
}

function isCloseSet(games: [number, number], hasTiebreak: boolean): boolean {
  if (hasTiebreak) return true;
  const [a, b] = games;
  return (a === 7 && b === 5) || (a === 5 && b === 7);
}

function pct(num: number, den: number): number {
  return den === 0 ? 0 : Math.round((num / den) * 100);
}

function formatRatio(num: number, den: number): string {
  return (num / den).toFixed(2);
}

export function getCoachInsights(records: MatchRecord[], ownerUserId?: string): CoachReport {
  const recent = records.slice(0, 10);
  const sampleSize = recent.length;

  if (sampleSize === 0) {
    return {
      sampleSize: 0,
      headline: "Play and save a match to unlock coaching.",
      insights: []
    };
  }

  let decidedMatches = 0;
  let wins = 0;

  let myAces = 0;
  let myWinners = 0;
  let myErrors = 0;
  let oppErrors = 0;

  let tiebreaksPlayed = 0;
  let tiebreaksWon = 0;

  let closeSetsPlayed = 0;
  let closeSetsWon = 0;

  let firstSetWonMatches = 0;
  let firstSetWonAndMatchWon = 0;
  let firstSetLostMatches = 0;
  let firstSetLostAndMatchWon = 0;

  for (const record of recent) {
    const mySide = getOwnerSide(record, ownerUserId);
    const oppSide = getOpponentSide(mySide);
    const won = isMatchWon(record, mySide);

    if (won !== undefined) {
      decidedMatches += 1;
      if (won) wins += 1;
    }

    myAces += record.stats?.aces?.[mySide] ?? 0;
    myWinners += record.stats?.winners?.[mySide] ?? 0;
    myErrors += record.stats?.unforcedErrors?.[mySide] ?? 0;
    oppErrors += record.stats?.unforcedErrors?.[oppSide] ?? 0;

    const sets = getCompletedSets(record);
    sets.forEach((set, idx) => {
      const myGames = set.games[mySide];
      const oppGames = set.games[oppSide];
      const setWinner = set.winner !== undefined
        ? set.winner
        : myGames > oppGames
          ? mySide
          : oppGames > myGames
            ? oppSide
            : undefined;
      const mySetWin = setWinner === undefined ? undefined : setWinner === mySide;

      const hasTiebreak = Boolean(set.tiebreak);
      if (hasTiebreak) {
        tiebreaksPlayed += 1;
        if (mySetWin) tiebreaksWon += 1;
      }

      if (isCloseSet(set.games, hasTiebreak)) {
        closeSetsPlayed += 1;
        if (mySetWin) closeSetsWon += 1;
      }

      if (idx === 0 && won !== undefined && mySetWin !== undefined) {
        if (mySetWin) {
          firstSetWonMatches += 1;
          if (won) firstSetWonAndMatchWon += 1;
        } else {
          firstSetLostMatches += 1;
          if (won) firstSetLostAndMatchWon += 1;
        }
      }
    });
  }

  const allStatsZero = myAces === 0 && myWinners === 0 && myErrors === 0 && oppErrors === 0;
  const insights: CoachInsight[] = [];
  const focusAreas: FocusArea[] = [];

  // 1. Win rate
  if (decidedMatches > 0) {
    const winRate = pct(wins, decidedMatches);
    insights.push({
      id: "win-rate",
      kind: winRate >= 60 ? "strength" : winRate < 40 ? "focus" : "info",
      title: `Record: ${wins}–${decidedMatches - wins} (${winRate}%)`,
      detail: `Across ${decidedMatches} decided match${decidedMatches === 1 ? "" : "es"} in your last ${sampleSize} saved.`
    });
  }

  // 2. Untracked stats prompt OR shot-making ratios
  if (allStatsZero) {
    insights.push({
      id: "track-stats",
      kind: "info",
      title: "Track point details for sharper tips",
      detail: "Tag winners, errors and aces during live scoring for sharper coaching."
    });
  } else {
    // Winners-to-unforced-errors ratio
    if (myErrors > 0) {
      const ratio = myWinners / myErrors;
      if (ratio < 1) {
        focusAreas.push("consistency");
        insights.push({
          id: "winner-error-ratio",
          kind: "focus",
          title: `Winner/error ratio: ${formatRatio(myWinners, myErrors)}`,
          detail: `${myWinners} winner${myWinners === 1 ? "" : "s"} vs ${myErrors} unforced error${myErrors === 1 ? "" : "s"}. Aim to cut free points first.`
        });
      } else if (ratio >= 1.5) {
        insights.push({
          id: "winner-error-ratio",
          kind: "strength",
          title: `Strong winner/error ratio: ${formatRatio(myWinners, myErrors)}`,
          detail: `${myWinners} winner${myWinners === 1 ? "" : "s"} to just ${myErrors} unforced error${myErrors === 1 ? "" : "s"}.`
        });
      }
    } else if (myWinners > 0) {
      insights.push({
        id: "winner-error-ratio",
        kind: "strength",
        title: `${myWinners} winner${myWinners === 1 ? "" : "s"} with 0 unforced errors`,
        detail: "Clean ball striking in your tagged points."
      });
    }

    // Your unforced errors vs opponent's
    if (myErrors > 0 || oppErrors > 0) {
      if (myErrors > oppErrors) {
        if (!focusAreas.includes("consistency")) focusAreas.push("consistency");
        insights.push({
          id: "error-diff",
          kind: "focus",
          title: `More errors than opponents (${myErrors} vs ${oppErrors})`,
          detail: `You gave away ${myErrors - oppErrors} more unforced error${myErrors - oppErrors === 1 ? "" : "s"} than your opponents.`
        });
      } else if (oppErrors > myErrors) {
        insights.push({
          id: "error-diff",
          kind: "strength",
          title: `Steadier than opponents (${myErrors} vs ${oppErrors} errors)`,
          detail: `Opponents hit ${oppErrors - myErrors} more unforced error${oppErrors - myErrors === 1 ? "" : "s"} than you.`
        });
      }
    }

    // Aces per match
    const acesPerMatch = myAces / sampleSize;
    if (myAces === 0 && sampleSize >= 3) {
      focusAreas.push("serve");
      insights.push({
        id: "serve-aces",
        kind: "focus",
        title: `0 aces across ${sampleSize} matches`,
        detail: "Add serve placement targets to earn more free points on your first serve."
      });
    } else if (myAces > 0) {
      insights.push({
        id: "serve-aces",
        kind: acesPerMatch >= 2 ? "strength" : "info",
        title: `${acesPerMatch.toFixed(1)} aces per match`,
        detail: `${myAces} total ace${myAces === 1 ? "" : "s"} across ${sampleSize} match${sampleSize === 1 ? "" : "es"}.`
      });
    }
  }

  // 3. Tiebreak record
  if (tiebreaksPlayed > 0) {
    const tbRate = pct(tiebreaksWon, tiebreaksPlayed);
    if (tbRate < 50) focusAreas.push("tight-sets");
    insights.push({
      id: "tiebreaks",
      kind: tbRate >= 60 ? "strength" : tbRate < 50 ? "focus" : "info",
      title: `Tiebreaks: ${tiebreaksWon}–${tiebreaksPlayed - tiebreaksWon}`,
      detail: `${tbRate}% won in ${tiebreaksPlayed} tiebreak${tiebreaksPlayed === 1 ? "" : "s"}.`
    });
  }

  // 4. Close sets (7-5 / 7-6)
  if (closeSetsPlayed > 0) {
    const closeRate = pct(closeSetsWon, closeSetsPlayed);
    if (closeRate < 50 && !focusAreas.includes("tight-sets")) {
      focusAreas.push("tight-sets");
    }
    insights.push({
      id: "close-sets",
      kind: closeRate >= 60 ? "strength" : closeRate < 50 ? "focus" : "info",
      title: `Close sets (7–5 / 7–6): ${closeSetsWon}–${closeSetsPlayed - closeSetsWon}`,
      detail: `You took ${closeRate}% of tight sets decided by two games or a tiebreak.`
    });
  }

  // 5. First-set resilience
  if (firstSetWonMatches > 0 && firstSetLostMatches > 0) {
    const wonFirstPct = pct(firstSetWonAndMatchWon, firstSetWonMatches);
    const lostFirstPct = pct(firstSetLostAndMatchWon, firstSetLostMatches);
    if (lostFirstPct === 0 && firstSetLostMatches >= 2) {
      focusAreas.push("first-set");
    }
    insights.push({
      id: "first-set",
      kind: lostFirstPct >= 50 ? "strength" : lostFirstPct === 0 && firstSetLostMatches >= 2 ? "focus" : "info",
      title: `After set 1: ${wonFirstPct}% (W) vs ${lostFirstPct}% (L)`,
      detail: `Match win rate is ${wonFirstPct}% when winning the opening set (${firstSetWonMatches}) and ${lostFirstPct}% when dropping it (${firstSetLostMatches}).`
    });
  } else if (firstSetLostMatches >= 2 && firstSetLostAndMatchWon === 0) {
    focusAreas.push("first-set");
    insights.push({
      id: "first-set",
      kind: "focus",
      title: `Dropped the opening set in ${firstSetLostMatches} matches`,
      detail: "Sharpening your start can flip matches before you are playing from behind."
    });
  }

  // Prioritize focus insights first, then strengths, then info, capped at 3.
  const priority: Record<CoachInsightKind, number> = { focus: 0, strength: 1, info: 2 };
  const ordered = [...insights].sort((a, b) => priority[a.kind] - priority[b.kind]).slice(0, 3);

  const topFocus = focusAreas[0];
  const drill = topFocus ? DRILL_LIBRARY[topFocus] : undefined;

  let headline = `Based on your last ${sampleSize} saved match${sampleSize === 1 ? "" : "es"}.`;
  if (topFocus === "consistency") {
    headline = "Focus on trimming unforced errors to win more free games.";
  } else if (topFocus === "serve") {
    headline = "Build free points by sharpening your first-serve placement.";
  } else if (topFocus === "tight-sets") {
    headline = "Tight sets are the quickest lever to raise your win rate.";
  } else if (topFocus === "first-set") {
    headline = "Starting sharper in set 1 will put matches on your terms.";
  } else if (decidedMatches > 0 && pct(wins, decidedMatches) >= 60) {
    headline = "Strong recent form — keep building on what works.";
  }

  return {
    sampleSize,
    headline,
    insights: ordered,
    drill
  };
}
