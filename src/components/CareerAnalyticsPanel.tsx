import { Flame, Play, Sparkles, Target, Trophy, Zap } from "lucide-react";
import { computeCareerAnalytics, computeMatchupForecast } from "../lib/careerAnalytics";
import type { MatchRecord } from "../types/domain";
import { MatchAnalyticsCharts } from "./MatchAnalyticsCharts";

export function CareerAnalyticsPanel({
  matchRecords,
  ownerUserId,
  yourName,
  onStartRematch
}: {
  matchRecords: MatchRecord[];
  ownerUserId?: string;
  yourName?: string;
  onStartRematch?: (opponentName: string) => void;
}) {
  const analytics = computeCareerAnalytics(matchRecords, ownerUserId);

  return (
    <div className="career-analytics-shell">
      <article className="career-insight-banner">
        <span className="career-insight-icon"><Sparkles size={18} /></span>
        <div>
          <p className="eyebrow">Career Intelligence</p>
          <strong>{analytics.insight}</strong>
        </div>
      </article>

      {/* Overall Record Card: Matches W-L, Sets W-L, Games W-L */}
      <article className="career-record-summary-card" aria-label="Overall career record">
        <div className="career-record-head">
          <div>
            <p className="eyebrow">Overall Record</p>
            <h3>Career Totals</h3>
          </div>
          <span className="career-record-winrate">
            {analytics.totalMatches > 0 ? `${analytics.winRate}% Win` : "0 matches"}
          </span>
        </div>
        <div className="career-record-grid">
          <div className="career-record-cell">
            <span>Matches W–L</span>
            <strong>{analytics.wins}–{analytics.losses}</strong>
            <small>{analytics.totalMatches} total{analytics.draws ? ` · ${analytics.draws}D` : ""}</small>
          </div>
          <div className="career-record-cell">
            <span>Sets W–L</span>
            <strong>{analytics.setsWon}–{analytics.setsLost}</strong>
            <small>
              {analytics.setsWon + analytics.setsLost > 0
                ? `${Math.round((analytics.setsWon / (analytics.setsWon + analytics.setsLost)) * 100)}% won`
                : "No sets yet"}
            </small>
          </div>
          <div className="career-record-cell">
            <span>Games W–L</span>
            <strong>{analytics.gamesWon}–{analytics.gamesLost}</strong>
            <small>
              {analytics.gamesWon + analytics.gamesLost > 0
                ? `${Math.round((analytics.gamesWon / (analytics.gamesWon + analytics.gamesLost)) * 100)}% won`
                : "No games yet"}
            </small>
          </div>
        </div>
      </article>

      <div className="career-kpi-grid">
        <article className="career-kpi-card">
          <span>Win Rate</span>
          <strong>{analytics.totalMatches ? `${analytics.winRate}%` : "—"}</strong>
          <small>{analytics.wins}W – {analytics.losses}L{analytics.draws ? ` – ${analytics.draws}D` : ""}</small>
        </article>
        <article className="career-kpi-card">
          <span>Current Streak</span>
          <strong>
            {analytics.currentStreak.count > 0
              ? `${analytics.currentStreak.count}${analytics.currentStreak.type}`
              : "—"}
          </strong>
          <small>
            {analytics.currentStreak.type === "W"
              ? "Winning run"
              : analytics.currentStreak.type === "L"
                ? "Bounce-back next"
                : "Play to start streak"}
          </small>
        </article>
        <article className="career-kpi-card">
          <span>Avg 1st Serve</span>
          <strong>{analytics.avgFirstServePct !== null ? `${analytics.avgFirstServePct}%` : "—"}</strong>
          <small>{analytics.totalAces} aces · {analytics.totalDoubleFaults} DFs</small>
        </article>
        <article className="career-kpi-card">
          <span>Winners / Errors</span>
          <strong>{analytics.totalMatches ? analytics.winnerToErrorRatio.toFixed(2) : "—"}</strong>
          <small>{analytics.totalWinners} W · {analytics.totalUnforcedErrors} UE</small>
        </article>
      </div>

      {/* Phase 3 Visualizations: Trend Line & You vs. Opponent Comparison Bars */}
      <MatchAnalyticsCharts
        matchRecords={matchRecords}
        ownerUserId={ownerUserId}
        yourName={yourName}
      />

      {analytics.recentForm.length > 0 && (
        <article className="career-form-card">
          <div className="section-row">
            <div>
              <p className="eyebrow">Recent Form</p>
              <h3>Last {analytics.recentForm.length} match{analytics.recentForm.length === 1 ? "" : "es"}</h3>
            </div>
            <div className="career-form-pills" aria-label="Recent match outcomes">
              {analytics.recentForm.map((result, idx) => (
                <span className={`form-pill ${result.toLowerCase()}`} key={`${result}-${idx}`}>
                  {result}
                </span>
              ))}
            </div>
          </div>
          <div className="career-totals-strip">
            <span><Trophy size={14} /> Sets {analytics.setsWon}–{analytics.setsLost}</span>
            <span><Target size={14} /> Games {analytics.gamesWon}–{analytics.gamesLost}</span>
            <span><Zap size={14} /> Dominant {analytics.dominantWins}</span>
            <span><Flame size={14} /> Thrillers {analytics.closeMatches}</span>
          </div>
        </article>
      )}

      <article className="career-h2h-card">
        <div className="section-row">
          <div>
            <p className="eyebrow">Head-to-Head Rivalries</p>
            <h3>Record by opponent</h3>
          </div>
          <span className="h2h-count-label">{analytics.headToHead.length} rival{analytics.headToHead.length === 1 ? "" : "s"}</span>
        </div>

        {analytics.headToHead.length > 0 ? (
          <div className="h2h-list">
            {analytics.headToHead.map((rival) => {
              const forecast = computeMatchupForecast(matchRecords, rival.opponentName, ownerUserId);
              return (
                <div className="h2h-row" key={rival.opponentName.toLowerCase()}>
                  <div className="h2h-row-head">
                    <div>
                      <strong>{rival.opponentName}</strong>
                      <small>
                        {rival.matches} match{rival.matches === 1 ? "" : "es"} · Last: {rival.lastScore}
                      </small>
                    </div>
                    <div className="h2h-record-badge">
                      <strong>{rival.wins}–{rival.losses}</strong>
                      <span>
                        {forecast.hasSufficientData && forecast.yourWinProbability !== null
                          ? `Est. ${forecast.yourWinProbability.toFixed(0)}%`
                          : "Insufficient data (<3)"}
                      </span>
                    </div>
                  </div>
                  <div className="h2h-bar-track" aria-hidden="true">
                    <span style={{ width: `${rival.winRate}%` }} />
                  </div>
                  <div className="h2h-row-actions">
                    <span className="h2h-sets-meta">
                      Sets {rival.setsWon}–{rival.setsLost} · Games {rival.gamesWon}–{rival.gamesLost}
                    </span>
                    {onStartRematch && (
                      <button
                        className="court-mini-btn primary"
                        onClick={() => onStartRematch(rival.opponentName)}
                        type="button"
                      >
                        <Play size={12} /> Rematch
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="court-empty-row">
            <strong>No rivalries tracked yet</strong>
            <span>Complete and save matches to build your head-to-head history against each opponent.</span>
          </div>
        )}
      </article>
    </div>
  );
}
