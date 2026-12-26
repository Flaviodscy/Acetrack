import { useEffect, useState, type FormEvent } from "react";
import { Award, Search } from "lucide-react";
import {
  fetchHeadToHead,
  fetchTourRankings,
  type H2hResult,
  type RankingsResponse
} from "../lib/rankingsH2h";

export function RankingsH2hCard() {
  const [tab, setTab] = useState<"rankings" | "h2h">("rankings");
  const [tour, setTour] = useState<"atp" | "wta">("atp");
  const [data, setData] = useState<RankingsResponse | undefined>();
  const [loading, setLoading] = useState(true);

  const [player1, setPlayer1] = useState("");
  const [player2, setPlayer2] = useState("");
  const [h2h, setH2h] = useState<H2hResult | null>(null);
  const [h2hLoading, setH2hLoading] = useState(false);
  const [h2hStatus, setH2hStatus] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchTourRankings(tour)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tour]);

  // Hide completely when ACESAPI_API_KEY is not configured
  if (!data?.configured) return null;

  async function submitH2h(e: FormEvent) {
    e.preventDefault();
    if (!player1.trim() || !player2.trim()) {
      setH2hStatus("Enter both player names.");
      return;
    }
    setH2hLoading(true);
    setH2hStatus("");
    try {
      const res = await fetchHeadToHead(player1, player2);
      if (res?.h2h) {
        setH2h(res.h2h);
      } else {
        setH2h(null);
        setH2hStatus("No head-to-head record found.");
      }
    } finally {
      setH2hLoading(false);
    }
  }

  return (
    <article className="pro-rankings-card" aria-label="Pro Rankings and Head-to-Head">
      <div className="pro-rankings-head">
        <div className="pro-live-title">
          <Award size={16} aria-hidden="true" />
          <h2>Rankings &amp; H2H</h2>
        </div>
        <div className="pro-rankings-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "rankings"}
            className={tab === "rankings" ? "news-filter-chip active" : "news-filter-chip"}
            onClick={() => setTab("rankings")}
          >
            Top 50
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "h2h"}
            className={tab === "h2h" ? "news-filter-chip active" : "news-filter-chip"}
            onClick={() => setTab("h2h")}
          >
            H2H
          </button>
        </div>
      </div>

      {tab === "rankings" ? (
        <>
          <div className="pro-tour-toggle">
            <button
              type="button"
              className={tour === "atp" ? "news-filter-chip active" : "news-filter-chip"}
              onClick={() => setTour("atp")}
            >
              ATP
            </button>
            <button
              type="button"
              className={tour === "wta" ? "news-filter-chip active" : "news-filter-chip"}
              onClick={() => setTour("wta")}
            >
              WTA
            </button>
          </div>

          {loading ? (
            <p className="pro-live-muted">Loading {tour.toUpperCase()} rankings…</p>
          ) : data.rankings.length === 0 ? (
            <p className="pro-live-muted">Rankings are temporarily unavailable.</p>
          ) : (
            <ol className="pro-rankings-list">
              {data.rankings.slice(0, 50).map((row) => (
                <li key={`${tour}-${row.rank}-${row.name}`} className="pro-ranking-row">
                  <span className="pro-ranking-pos">{row.rank}</span>
                  <span className="pro-ranking-name">
                    {row.name}
                    {row.country && <small>{row.country}</small>}
                  </span>
                  <span className="pro-ranking-pts">{row.points ? row.points.toLocaleString() : "—"}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      ) : (
        <form className="pro-h2h-form" onSubmit={(e) => void submitH2h(e)}>
          <div className="pro-h2h-inputs">
            <input
              type="text"
              value={player1}
              onChange={(e) => setPlayer1(e.target.value)}
              placeholder="Player 1"
              aria-label="Player 1"
            />
            <input
              type="text"
              value={player2}
              onChange={(e) => setPlayer2(e.target.value)}
              placeholder="Player 2"
              aria-label="Player 2"
            />
          </div>
          <button type="submit" className="hero-action compact" disabled={h2hLoading}>
            <Search size={15} /> {h2hLoading ? "Looking up…" : "Compare H2H"}
          </button>

          {h2hStatus && <p className="pro-live-muted">{h2hStatus}</p>}
          {h2h && (
            <div className="pro-h2h-result">
              <strong>
                {h2h.player1} {h2h.wins[0]} – {h2h.wins[1]} {h2h.player2}
              </strong>
              {h2h.recentMatches.length > 0 && (
                <ul className="pro-h2h-recent">
                  {h2h.recentMatches.map((m) => (
                    <li key={m.id}>
                      <span>{m.tournament}</span>
                      <span>{m.score || m.winner}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </form>
      )}
    </article>
  );
}
