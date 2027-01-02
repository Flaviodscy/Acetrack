import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Info, Scale } from "lucide-react";
import {
  computeCareerAnalytics,
  computeMatchupForecast,
  MIN_MATCHES_FOR_FORECAST
} from "../lib/careerAnalytics";
import type { MatchRecord } from "../types/domain";

export function MatchupForecastCard({
  matchRecords,
  ownerUserId,
  yourName = "You"
}: {
  matchRecords: MatchRecord[];
  ownerUserId?: string;
  yourName?: string;
}) {
  const analytics = useMemo(
    () => computeCareerAnalytics(matchRecords, ownerUserId),
    [matchRecords, ownerUserId]
  );

  const opponents = analytics.headToHead;
  const [selectedOpponent, setSelectedOpponent] = useState<string>(() => opponents[0]?.opponentName ?? "");
  const [open, setOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    if (opponents.length === 0) {
      if (selectedOpponent !== "") setSelectedOpponent("");
      return;
    }
    const stillExists = opponents.some(
      (entry) => entry.opponentName.toLowerCase() === selectedOpponent.toLowerCase()
    );
    if (!stillExists) {
      setSelectedOpponent(opponents[0].opponentName);
    }
  }, [opponents, selectedOpponent]);

  const forecast = useMemo(() => {
    if (!selectedOpponent) return null;
    return computeMatchupForecast(matchRecords, selectedOpponent, ownerUserId);
  }, [matchRecords, selectedOpponent, ownerUserId]);

  return (
    <aside className="coach-builder-card matchup-forecast-card" aria-label="Matchup Forecast">
      <button
        type="button"
        className="coach-builder-toggle"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="coach-builder-label">
          <Scale size={16} />
          <strong>Matchup Forecast</strong>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {open && (
        <div className="matchup-forecast-body">
          {opponents.length === 0 ? (
            <div className="matchup-empty-state">
              <strong>No opponents recorded yet</strong>
              <p>
                Save at least {MIN_MATCHES_FOR_FORECAST} matches against the same opponent to unlock a weighted win-probability estimate.
              </p>
            </div>
          ) : (
            <>
              <label className="matchup-picker-field">
                <span>Opponent from your match history</span>
                <select
                  aria-label="Select opponent for matchup forecast"
                  value={selectedOpponent}
                  onChange={(event) => setSelectedOpponent(event.target.value)}
                >
                  {opponents.map((entry) => (
                    <option key={entry.opponentName.toLowerCase()} value={entry.opponentName}>
                      {entry.opponentName} ({entry.wins}–{entry.losses} · {entry.matches} match{entry.matches === 1 ? "" : "es"})
                    </option>
                  ))}
                </select>
              </label>

              {forecast && !forecast.hasSufficientData && (
                <div className="matchup-insufficient-box" role="status">
                  <div className="matchup-insufficient-head">
                    <span className="matchup-status-pill is-insufficient">Insufficient data</span>
                    <small>
                      {forecast.matchesPlayed}/{forecast.minMatchesRequired} matches vs {forecast.opponentName}
                    </small>
                  </div>
                  <p>
                    Need at least {forecast.minMatchesRequired} saved matches against{" "}
                    <strong>{forecast.opponentName}</strong> before estimating win probability.
                  </p>
                  <div className="matchup-mini-record">
                    <span>Matches {forecast.wins}–{forecast.losses}</span>
                    <span>Sets {forecast.setsWon}–{forecast.setsLost}</span>
                    <span>Games {forecast.gamesWon}–{forecast.gamesLost}</span>
                  </div>
                </div>
              )}

              {forecast && forecast.hasSufficientData && forecast.yourWinProbability !== null && forecast.opponentWinProbability !== null && (
                <div className="matchup-result-box" role="region" aria-label="Estimated win probability">
                  <div className="matchup-prob-headline">
                    <div className="matchup-side-col">
                      <span className="matchup-side-name">{yourName}</span>
                      <strong className="matchup-prob-value is-you">
                        {forecast.yourWinProbability.toFixed(1)}%
                      </strong>
                    </div>
                    <span className="matchup-vs-chip">vs</span>
                    <div className="matchup-side-col is-right">
                      <span className="matchup-side-name">{forecast.opponentName}</span>
                      <strong className="matchup-prob-value is-opp">
                        {forecast.opponentWinProbability.toFixed(1)}%
                      </strong>
                    </div>
                  </div>

                  <div
                    className="matchup-split-bar"
                    role="img"
                    aria-label={`${yourName} ${forecast.yourWinProbability.toFixed(1)}% versus ${forecast.opponentName} ${forecast.opponentWinProbability.toFixed(1)}%`}
                  >
                    <span
                      className="matchup-split-you"
                      style={{ width: `${Math.max(4, Math.min(96, forecast.yourWinProbability))}%` }}
                    />
                  </div>

                  <div className="matchup-breakdown-grid">
                    <div className="matchup-breakdown-cell">
                      <span>Matches</span>
                      <strong>{forecast.wins}–{forecast.losses}</strong>
                    </div>
                    <div className="matchup-breakdown-cell">
                      <span>Sets</span>
                      <strong>{forecast.setsWon}–{forecast.setsLost}</strong>
                    </div>
                    <div className="matchup-breakdown-cell">
                      <span>Games</span>
                      <strong>{forecast.gamesWon}–{forecast.gamesLost}</strong>
                    </div>
                  </div>

                  <p className="matchup-disclaimer">
                    <Info size={14} aria-hidden="true" />
                    <span>
                      Estimate based only on your saved match history ({forecast.matchesPlayed} matches · 75% match record, 25% games record).
                    </span>
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}
