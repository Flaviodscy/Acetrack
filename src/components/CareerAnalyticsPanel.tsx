import { Flame, Play, Sparkles, Target, Trophy, Zap } from "lucide-react";
import { computeCareerAnalytics } from "../lib/careerAnalytics";
import type { MatchRecord } from "../types/domain";

export function CareerAnalyticsPanel({
  matchRecords,
  onStartRematch
}: {
  matchRecords: MatchRecord[];
  onStartRematch?: (opponentName: string) => void;
}) {
  const analytics = computeCareerAnalytics(matchRecords);

  return (
    <div className="career-analytics-shell">
      <article className="career-insight-banner">
        <span className="career-insight-icon"><Sparkles size={18} /></span>
        <div>
          <p className="eyebrow">Career Intelligence</p>
          <strong>{analytics.insight}</strong>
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
            {analytics.headToHead.map((rival) => (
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
                    <span>{rival.winRate}%</span>
                  </div>
                </div>
                <div className="h2h-bar-track" aria-hidden="true">
                  <span style={{ width: `${rival.winRate}%` }} />
                </div>
                {onStartRematch && (
                  <div className="h2h-row-actions">
                    <span className="h2h-sets-meta">Sets {rival.setsWon}–{rival.setsLost}</span>
                    <button
                      className="court-mini-btn primary"
                      onClick={() => onStartRematch(rival.opponentName)}
                      type="button"
                    >
                      <Play size={12} /> Rematch
                    </button>
                  </div>
                )}
              </div>
            ))}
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
