import { useEffect, useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import {
  computePerformanceTrend,
  computePlayerComparison,
  type MatchTrendPoint
} from "../lib/careerAnalytics";
import type { MatchRecord } from "../types/domain";

type TrendMetricKey = "pointsWonPct" | "firstServePct";

export function MatchAnalyticsCharts({
  matchRecords,
  ownerUserId,
  yourName = "You"
}: {
  matchRecords: MatchRecord[];
  ownerUserId?: string;
  yourName?: string;
}) {
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>("pointsWonPct");
  const [selectedMatchId, setSelectedMatchId] = useState<string>("__all__");

  const trendPoints = useMemo(
    () => computePerformanceTrend(matchRecords, ownerUserId, 12),
    [matchRecords, ownerUserId]
  );

  // Extract valid points for the chosen trend series; for Points Won %, fall back to Games Won %
  // only when no matches have point-by-point logs yet, and label clearly.
  const { plottedPoints, usingGamesFallback } = useMemo(() => {
    if (trendMetric === "firstServePct") {
      return {
        plottedPoints: trendPoints
          .filter((pt) => pt.firstServePct !== null)
          .map((pt) => ({ point: pt, value: pt.firstServePct as number })),
        usingGamesFallback: false
      };
    }

    const withPoints = trendPoints
      .filter((pt) => pt.pointsWonPct !== null)
      .map((pt) => ({ point: pt, value: pt.pointsWonPct as number }));

    if (withPoints.length > 0) {
      return { plottedPoints: withPoints, usingGamesFallback: false };
    }

    const withGames = trendPoints
      .filter((pt) => pt.gamesWonPct !== null)
      .map((pt) => ({ point: pt, value: pt.gamesWonPct as number }));

    return { plottedPoints: withGames, usingGamesFallback: withGames.length > 0 };
  }, [trendMetric, trendPoints]);

  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, plottedPoints.length - 1));

  useEffect(() => {
    setActiveIndex(Math.max(0, plottedPoints.length - 1));
  }, [plottedPoints.length, trendMetric]);

  const sortedMatchesForPicker = useMemo(
    () => [...matchRecords].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [matchRecords]
  );

  useEffect(() => {
    if (selectedMatchId === "__all__") return;
    if (!sortedMatchesForPicker.some((m) => m.id === selectedMatchId)) {
      setSelectedMatchId("__all__");
    }
  }, [selectedMatchId, sortedMatchesForPicker]);

  const comparison = useMemo(
    () =>
      computePlayerComparison(matchRecords, {
        matchId: selectedMatchId,
        ownerUserId,
        yourName
      }),
    [matchRecords, selectedMatchId, ownerUserId, yourName]
  );

  // SVG chart coordinates (responsive viewBox, clean mobile legibility)
  const svgW = 360;
  const svgH = 168;
  const padL = 40;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const coords = plottedPoints.map((entry, idx) => {
    const x =
      plottedPoints.length === 1
        ? padL + innerW / 2
        : padL + (idx / (plottedPoints.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(100, entry.value));
    const y = padT + innerH - (clamped / 100) * innerH;
    return { ...entry, x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : "";

  const activeEntry: { point: MatchTrendPoint; value: number } | undefined =
    plottedPoints[Math.min(activeIndex, Math.max(0, plottedPoints.length - 1))];

  const trendHeadlineLabel =
    trendMetric === "firstServePct"
      ? "1st Serve %"
      : usingGamesFallback
        ? "Games Won %"
        : "Points Won %";

  return (
    <div className="analytics-charts-stack">
      {/* Visualization 1: Performance Trend Over Time */}
      <article className="analytics-chart-card" aria-label="Performance trend over time">
        <div className="analytics-chart-header">
          <div>
            <p className="eyebrow">Performance Trend</p>
            <h3>{trendHeadlineLabel} by Match</h3>
          </div>
          <span className="analytics-chart-icon" aria-hidden="true">
            <TrendingUp size={18} />
          </span>
        </div>

        <div className="analytics-metric-switch" role="tablist" aria-label="Trend metric">
          <button
            type="button"
            role="tab"
            aria-selected={trendMetric === "pointsWonPct"}
            className={trendMetric === "pointsWonPct" ? "analytics-switch-btn active" : "analytics-switch-btn"}
            onClick={() => setTrendMetric("pointsWonPct")}
          >
            Points Won %
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={trendMetric === "firstServePct"}
            className={trendMetric === "firstServePct" ? "analytics-switch-btn active" : "analytics-switch-btn"}
            onClick={() => setTrendMetric("firstServePct")}
          >
            1st Serve %
          </button>
        </div>

        {plottedPoints.length === 0 ? (
          <div className="analytics-empty-box">
            <strong>
              {trendMetric === "firstServePct"
                ? "No 1st-serve data tracked yet"
                : "No match trend data yet"}
            </strong>
            <span>
              {trendMetric === "firstServePct"
                ? "Use 1st/2nd serve tracking during Live Match to plot your serve percentage over time."
                : "Score and save matches to see your points-won trend across recent sessions."}
            </span>
          </div>
        ) : (
          <>
            {usingGamesFallback && (
              <p className="analytics-chart-note">
                Showing games won % for quick-logged matches without point-by-point history.
              </p>
            )}

            <div className="trend-svg-wrap">
              <svg
                className="trend-svg"
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={`${trendHeadlineLabel} trend across ${plottedPoints.length} match${plottedPoints.length === 1 ? "" : "es"}`}
              >
                <defs>
                  <linearGradient id="acetrackTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9ad427" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#9ad427" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {[0, 50, 100].map((tick) => {
                  const y = padT + innerH - (tick / 100) * innerH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={svgW - padR}
                        y2={y}
                        className={tick === 50 ? "trend-grid-mid" : "trend-grid-line"}
                      />
                      <text x={padL - 8} y={y + 4} textAnchor="end" className="trend-axis-label">
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#acetrackTrendFill)" />}
                {coords.length >= 2 && (
                  <path d={linePath} fill="none" className="trend-line-stroke" />
                )}

                {coords.map((pt, idx) => {
                  const isActive = idx === activeIndex;
                  const showLabel =
                    coords.length <= 5 ||
                    idx === 0 ||
                    idx === coords.length - 1 ||
                    idx === activeIndex;
                  return (
                    <g
                      key={pt.point.matchId}
                      className="trend-node-group"
                      tabIndex={0}
                      role="button"
                      aria-label={`${pt.point.shortDate} vs ${pt.point.opponentName}: ${pt.value}%`}
                      onClick={() => setActiveIndex(idx)}
                      onFocus={() => setActiveIndex(idx)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveIndex(idx);
                        }
                      }}
                    >
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : 4}
                        className={isActive ? "trend-dot is-active" : "trend-dot"}
                      />
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={svgH - 8}
                          textAnchor="middle"
                          className={isActive ? "trend-x-label is-active" : "trend-x-label"}
                        >
                          {pt.point.shortDate}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {activeEntry && (
              <div className="trend-selected-pill">
                <div className="trend-selected-copy">
                  <strong>
                    vs {activeEntry.point.opponentName} · {activeEntry.point.finalScore}
                  </strong>
                  <span>
                    {activeEntry.point.shortDate} · {activeEntry.point.outcome === "W" ? "Win" : activeEntry.point.outcome === "L" ? "Loss" : "Draw"}
                  </span>
                </div>
                <strong className="trend-selected-stat">{activeEntry.value}%</strong>
              </div>
            )}

            {plottedPoints.length === 1 && (
              <p className="analytics-chart-note">
                Save 1 more match to connect your trend line over time.
              </p>
            )}
          </>
        )}
      </article>

      {/* Visualization 2: You vs. Opponent Metric Comparison Bars */}
      <article className="analytics-chart-card" aria-label="You versus opponent comparison">
        <div className="analytics-chart-header">
          <div>
            <p className="eyebrow">Head-to-Head Metrics</p>
            <h3>You vs. Opponent</h3>
          </div>
          <span className="analytics-chart-icon" aria-hidden="true">
            <BarChart3 size={18} />
          </span>
        </div>

        {sortedMatchesForPicker.length > 0 && (
          <label className="analytics-scope-picker">
            <span>Compare across</span>
            <select
              aria-label="Filter comparison by match"
              value={selectedMatchId}
              onChange={(event) => setSelectedMatchId(event.target.value)}
            >
              <option value="__all__">
                All Saved Matches ({sortedMatchesForPicker.length})
              </option>
              {sortedMatchesForPicker.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  vs {rec.players[1]} · {rec.finalScore}
                </option>
              ))}
            </select>
          </label>
        )}

        {!comparison.hasAnyData ? (
          <div className="analytics-empty-box">
            <strong>No tagged match metrics yet</strong>
            <span>
              Tag Aces, Double Faults, Winners, Unforced Errors, or 1st Serves during Live Match to compare side-by-side bars.
            </span>
          </div>
        ) : (
          <>
            <div className="comparison-legend">
              <span className="comparison-legend-item is-you">
                <i aria-hidden="true" />
                {comparison.youLabel}
              </span>
              <span className="comparison-legend-item is-opp">
                <i aria-hidden="true" />
                {comparison.opponentLabel}
              </span>
            </div>

            <div className="comparison-bars-list">
              {comparison.metrics.map((row) => {
                const youVal = row.youValue ?? 0;
                const oppVal = row.opponentValue ?? 0;
                const maxVal = row.unit === "percent" ? 100 : Math.max(1, youVal, oppVal);
                const youPct = row.youValue !== null ? Math.round((youVal / maxVal) * 100) : 0;
                const oppPct = row.opponentValue !== null ? Math.round((oppVal / maxVal) * 100) : 0;

                return (
                  <div className="comparison-bar-row" key={row.key}>
                    <div className="comparison-bar-meta">
                      <strong className="comparison-val is-you">{row.youDisplay}</strong>
                      <span className="comparison-metric-name">
                        {row.label}
                        {row.lowerIsBetter ? " · lower better" : ""}
                      </span>
                      <strong className="comparison-val is-opp">{row.opponentDisplay}</strong>
                    </div>
                    <div className="comparison-butterfly" aria-hidden="true">
                      <div className="comparison-half is-left">
                        <span
                          className={`comparison-fill is-you${row.lowerIsBetter ? " is-caution" : ""}`}
                          style={{ width: `${youPct}%` }}
                        />
                      </div>
                      <div className="comparison-divider" />
                      <div className="comparison-half is-right">
                        <span
                          className="comparison-fill is-opp"
                          style={{ width: `${oppPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </article>
    </div>
  );
}
