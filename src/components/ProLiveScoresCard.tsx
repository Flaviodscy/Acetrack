import { useEffect, useState } from "react";
import { Radio, RefreshCw } from "lucide-react";
import { fetchProLiveScores, type ProLiveScoresResponse } from "../lib/proLiveScores";

export function ProLiveScoresCard() {
  const [data, setData] = useState<ProLiveScoresResponse | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchProLiveScores()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetchProLiveScores({ force: true });
      if (res) setData(res);
    } finally {
      setLoading(false);
    }
  }

  // Hide completely when LIVETENNIS_API_KEY is not configured or while loading initial check
  if (!data?.configured) return null;

  return (
    <article className="pro-live-card" aria-label="Pro Matches Live">
      <div className="pro-live-head">
        <div className="pro-live-title">
          <Radio size={15} aria-hidden="true" />
          <h2>Pro Matches Live</h2>
        </div>
        <button
          type="button"
          className="court-weather-refresh"
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="Refresh live pro scores"
        >
          <RefreshCw size={14} className={loading ? "spin-icon" : undefined} />
        </button>
      </div>

      {data.matches.length === 0 ? (
        <p className="pro-live-muted">
          {data.unavailable ? "Pro scores are temporarily unavailable." : "No live pro matches right now."}
        </p>
      ) : (
        <ul className="pro-live-list">
          {data.matches.slice(0, 6).map((match) => (
            <li key={match.id} className="pro-live-item">
              <div className="pro-live-meta">
                <span>{match.tournament}{match.round ? ` · ${match.round}` : ""}</span>
                <span className="pro-live-status">{match.status}</span>
              </div>

              {([0, 1] as const).map((side) => (
                <div key={side} className="pro-live-row">
                  <span className="pro-live-player">
                    <span
                      className={match.server === side ? "pro-serve-dot active" : "pro-serve-dot"}
                      aria-label={match.server === side ? "Serving" : undefined}
                    />
                    <span>{match.players[side]}</span>
                  </span>
                  <span className="pro-live-scores">
                    {match.sets.map((s, i) => (
                      <span key={i} className="pro-score-cell">{s[side]}</span>
                    ))}
                    {match.games && <span className="pro-score-cell is-game">{match.games[side]}</span>}
                    {match.points && <span className="pro-score-cell is-point">{match.points[side]}</span>}
                  </span>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
