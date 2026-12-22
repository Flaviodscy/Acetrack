import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import type { MatchState } from "../lib/tennisScoring";
import type { MatchStatsInput } from "../backend/createMatchRecord";
import { getLiveStats } from "../lib/liveStats";

function pct(num: number, den: number): string {
  if (den === 0) return "–";
  return `${Math.round((num / den) * 100)}%`;
}

export function LiveStatsCard({
  match,
  matchStats,
  momentumChart
}: {
  match: MatchState;
  matchStats: MatchStatsInput;
  momentumChart?: ReactNode;
}) {
  const [open, setOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : false
  );

  const stats = useMemo(() => getLiveStats(match, matchStats), [match, matchStats]);
  const streakLabel =
    stats.currentStreak.side !== undefined && stats.currentStreak.length > 0
      ? `${match.players[stats.currentStreak.side]} ×${stats.currentStreak.length}`
      : "–";

  return (
    <article className="live-stats-card">
      <button
        type="button"
        className="live-stats-toggle"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="live-stats-title">
          <BarChart3 size={16} />
          <strong>Live stats</strong>
          <small>{stats.totalPoints} pt{stats.totalPoints === 1 ? "" : "s"}</small>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {open && (
        <div className="live-stats-body">
          <div className="live-stats-grid">
            <div className="live-stat-row live-stat-names">
              <strong>{match.players[0]}</strong>
              <span>Metric</span>
              <strong>{match.players[1]}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{stats.pointsWon[0]}</strong>
              <span>Points won</span>
              <strong>{stats.pointsWon[1]}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{pct(stats.servePointsWon[0], stats.servePointsPlayed[0])}</strong>
              <span>Serve pts won</span>
              <strong>{pct(stats.servePointsWon[1], stats.servePointsPlayed[1])}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{stats.breaks[0]}</strong>
              <span>Breaks</span>
              <strong>{stats.breaks[1]}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{stats.aces[0]}</strong>
              <span>Aces</span>
              <strong>{stats.aces[1]}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{stats.winners[0]}</strong>
              <span>Winners</span>
              <strong>{stats.winners[1]}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{stats.unforcedErrors[0]}</strong>
              <span>Unforced errors</span>
              <strong>{stats.unforcedErrors[1]}</strong>
            </div>
            <div className="live-stat-row">
              <strong>{stats.longestStreak[0]}</strong>
              <span>Longest streak</span>
              <strong>{stats.longestStreak[1]}</strong>
            </div>
          </div>

          <p className="live-stat-streak">Current streak: <strong>{streakLabel}</strong></p>

          {match.history.length >= 2 && momentumChart}
        </div>
      )}
    </article>
  );
}
