import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Play, Search, Trophy, X, Sparkles, Calendar } from "lucide-react";
import type { MatchRecord } from "../types/domain";
import {
  MIN_MATCHES_TO_COMPARE,
  PRO_TOUR_SERVE_BENCHMARKS,
  computeUserCareerAverages,
  fetchProPlayerProfile,
  fetchProRankings,
  formatDataDateShort,
  loadSelectedProBenchmark,
  searchProPlayers,
  type ProPlayerProfile,
  type ProRankingRow,
  type ProSearchHit,
  type ProTour
} from "../lib/proStats";

type MetricBarProps = {
  label: string;
  userValue: number | null;
  proValue: number | null;
  unit?: string;
  maxValue: number;
  lowerIsBetter?: boolean;
  proLabel: string;
};

function CompareMetricBar({
  label,
  userValue,
  proValue,
  unit = "",
  maxValue,
  lowerIsBetter = false,
  proLabel
}: MetricBarProps) {
  const safeMax = Math.max(maxValue, userValue ?? 0, proValue ?? 0, 1);
  const userPct = userValue !== null ? Math.min(100, Math.max(4, (userValue / safeMax) * 100)) : 0;
  const proPct = proValue !== null ? Math.min(100, Math.max(4, (proValue / safeMax) * 100)) : 0;

  let deltaText = "";
  if (userValue !== null && proValue !== null) {
    const diff = Math.round((userValue - proValue) * 10) / 10;
    if (Math.abs(diff) < 0.1) {
      deltaText = "Even";
    } else if (lowerIsBetter) {
      deltaText = diff < 0 ? `${Math.abs(diff)}${unit} fewer` : `+${diff}${unit} more`;
    } else {
      deltaText = diff > 0 ? `+${diff}${unit}` : `${diff}${unit}`;
    }
  }

  return (
    <div className="pro-compare-metric">
      <div className="pro-compare-metric-head">
        <strong>{label}</strong>
        {deltaText && <span className="pro-compare-delta">{deltaText}</span>}
      </div>

      <div className="pro-compare-bar-row">
        <span className="pro-compare-bar-who">You</span>
        <div className="pro-compare-track" aria-hidden="true">
          <div className="pro-compare-fill is-user" style={{ width: `${userPct}%` }} />
        </div>
        <span className="pro-compare-val">
          {userValue !== null ? `${userValue}${unit}` : "–"}
        </span>
      </div>

      <div className="pro-compare-bar-row">
        <span className="pro-compare-bar-who is-pro">{proLabel}</span>
        <div className="pro-compare-track" aria-hidden="true">
          <div className="pro-compare-fill is-pro" style={{ width: `${proPct}%` }} />
        </div>
        <span className="pro-compare-val">
          {proValue !== null ? `${proValue}${unit}` : "–"}
        </span>
      </div>
    </div>
  );
}

export function ProCompareView({
  matchRecords,
  ownerUserId,
  userName,
  onClose,
  onStartMatch
}: {
  matchRecords: MatchRecord[];
  ownerUserId?: string;
  userName: string;
  onClose: () => void;
  onStartMatch?: () => void;
}) {
  const [tour, setTour] = useState<ProTour>("atp");
  const [query, setQuery] = useState("");
  const [rankings, setRankings] = useState<ProRankingRow[]>([]);
  const [searchResults, setSearchResults] = useState<ProSearchHit[]>([]);
  const [selectedPro, setSelectedPro] = useState<ProPlayerProfile | null>(() =>
    loadSelectedProBenchmark()
  );
  const [loadingRankings, setLoadingRankings] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingPlayer, setLoadingPlayer] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isUnconfigured, setIsUnconfigured] = useState(false);

  const userAvg = useMemo(
    () => computeUserCareerAverages(matchRecords, ownerUserId),
    [matchRecords, ownerUserId]
  );

  const hasEnoughMatches = userAvg.matchCount >= MIN_MATCHES_TO_COMPARE;
  const remainingMatches = Math.max(0, MIN_MATCHES_TO_COMPARE - userAvg.matchCount);

  useEffect(() => {
    let active = true;
    setLoadingRankings(true);
    setStatusMessage("");
    void fetchProRankings(tour)
      .then((res) => {
        if (!active) return;
        if (!res.configured) {
          setIsUnconfigured(true);
          setRankings([]);
          return;
        }
        setIsUnconfigured(false);
        setRankings(res.rankings);
        if (res.unavailable && res.rankings.length === 0) {
          setStatusMessage(
            res.reason === "credits_exhausted"
              ? "Monthly pro-data quota reached. Showing cached data when available."
              : "Pro rankings temporarily unavailable. Try searching a previously viewed player."
          );
        } else if (res.stale) {
          setStatusMessage(`Showing cached rankings from ${formatDataDateShort(res.dataDate || res.fetchedAt)}.`);
        }
      })
      .finally(() => {
        if (active) setLoadingRankings(false);
      });
    return () => {
      active = false;
    };
  }, [tour]);

  async function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length < 2) {
      setSearchResults([]);
      return;
    }
    setLoadingSearch(true);
    setStatusMessage("");
    try {
      const res = await searchProPlayers(cleaned, tour);
      if (!res.configured) {
        setIsUnconfigured(true);
        setSearchResults([]);
        return;
      }
      setSearchResults(res.players);
      if (res.unavailable) {
        setStatusMessage("Live search unavailable right now. Showing any cached matches.");
      } else if (res.players.length === 0) {
        setStatusMessage(`No ${tour.toUpperCase()} players found for "${cleaned}".`);
      }
    } finally {
      setLoadingSearch(false);
    }
  }

  async function handleSelectPlayer(id: string, targetTour: ProTour) {
    if (!id) return;
    setLoadingPlayer(true);
    setStatusMessage("");
    try {
      const res = await fetchProPlayerProfile(id, targetTour);
      if (!res.configured) {
        setIsUnconfigured(true);
        return;
      }
      if (res.player) {
        setSelectedPro(res.player);
        setSearchResults([]);
        if (res.stale) {
          setStatusMessage(`Showing cached stats from ${formatDataDateShort(res.dataDate || res.fetchedAt)}.`);
        }
      } else {
        setStatusMessage(
          res.reason === "credits_exhausted"
            ? "Pro stats quota reached for this month — previously viewed players stay available from cache."
            : "Could not load this player right now. Please try again later."
        );
      }
    } finally {
      setLoadingPlayer(false);
    }
  }

  const activeTour = selectedPro?.tour ?? tour;
  const tourServeBench = PRO_TOUR_SERVE_BENCHMARKS[activeTour];
  const proServe = selectedPro?.serveStats;
  const hasPlayerSpecificServe = Boolean(proServe && proServe.firstServePct !== null);
  const serveCompareLabel = hasPlayerSpecificServe && selectedPro
    ? selectedPro.name.split(" ").slice(-1)[0]
    : tourServeBench.label;

  return (
    <section className="pro-compare-shell" aria-label="Compare with a Pro">
      {/* Full-bleed dark court hero with frosted Liquid Glass matchup card */}
      <header className="pro-compare-hero">
        <div className="pro-compare-hero-top">
          <div>
            <p className="pro-compare-eyebrow">
              <Trophy size={14} /> Compare with a Pro
            </p>
            <h1>You vs. the Tour</h1>
          </div>
          <button
            type="button"
            className="pro-compare-close"
            onClick={onClose}
            aria-label="Close Compare with a Pro"
          >
            <X size={18} />
          </button>
        </div>

        {/* Dominant frosted glass hero panel */}
        <div className="pro-compare-glass-card">
          {selectedPro ? (
            <>
              <div className="pro-compare-matchup">
                <div className="pro-compare-side">
                  <span className="pro-compare-tag">You</span>
                  <strong>{userName || "Player"}</strong>
                  <small>{userAvg.matchCount} saved match{userAvg.matchCount === 1 ? "" : "es"}</small>
                </div>
                <span className="pro-compare-vs" aria-hidden="true">VS</span>
                <div className="pro-compare-side is-right">
                  <span className="pro-compare-tag is-pro">
                    {selectedPro.tour.toUpperCase()} {selectedPro.rank ? `#${selectedPro.rank}` : "PRO"}
                  </span>
                  <strong>{selectedPro.name}</strong>
                  <small>
                    {selectedPro.country ? `${selectedPro.country} · ` : ""}
                    Data from {formatDataDateShort(selectedPro.dataDate)}
                  </small>
                </div>
              </div>

              {(selectedPro.elo.overall || selectedPro.elo.hard || selectedPro.elo.clay || selectedPro.elo.grass) && (
                <div className="pro-elo-strip" aria-label="Pro Elo ratings">
                  {selectedPro.elo.overall && (
                    <span className="pro-elo-pill is-primary">Elo {Math.round(selectedPro.elo.overall)}</span>
                  )}
                  {selectedPro.elo.hard && (
                    <span className="pro-elo-pill">Hard {Math.round(selectedPro.elo.hard)}</span>
                  )}
                  {selectedPro.elo.clay && (
                    <span className="pro-elo-pill">Clay {Math.round(selectedPro.elo.clay)}</span>
                  )}
                  {selectedPro.elo.grass && (
                    <span className="pro-elo-pill">Grass {Math.round(selectedPro.elo.grass)}</span>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="pro-compare-hero-empty">
              <strong>Pick an ATP or WTA player below</strong>
              <small>See how your AceTrack match stats stack up against pro tour averages.</small>
            </div>
          )}
        </div>
      </header>

      {/* Light warm-chalk body on strict 8pt grid */}
      <div className="pro-compare-body">
        {/* Search & Tour selector */}
        <div className="pro-compare-search-card">
          <div className="pro-tour-tabs" role="tablist" aria-label="Tour">
            <button
              type="button"
              role="tab"
              aria-selected={tour === "atp"}
              className={tour === "atp" ? "pro-tour-tab active" : "pro-tour-tab"}
              onClick={() => {
                setTour("atp");
                setSearchResults([]);
              }}
            >
              ATP
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tour === "wta"}
              className={tour === "wta" ? "pro-tour-tab active" : "pro-tour-tab"}
              onClick={() => {
                setTour("wta");
                setSearchResults([]);
              }}
            >
              WTA
            </button>
          </div>

          <form className="pro-search-form" onSubmit={handleSearchSubmit}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tour === "atp" ? "Search pro (e.g. Sinner, Alcaraz)…" : "Search pro (e.g. Swiatek, Sabalenka)…"}
              aria-label="Search pro tennis player"
            />
            <button type="submit" className="pro-search-btn" disabled={loadingSearch || query.trim().length < 2}>
              <Search size={16} /> {loadingSearch ? "…" : "Search"}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="pro-result-list" role="listbox" aria-label="Search results">
              {searchResults.map((p) => (
                <button
                  type="button"
                  key={`${p.tour}-${p.id}`}
                  className="pro-result-item"
                  onClick={() => void handleSelectPlayer(p.id, p.tour)}
                >
                  <strong>{p.name}</strong>
                  <span>{p.country || p.tour.toUpperCase()}</span>
                </button>
              ))}
            </div>
          )}

          {rankings.length > 0 && (
            <div className="pro-quick-picks">
              <span className="pro-section-label">Top {tour.toUpperCase()} (cached 24h)</span>
              <div className="pro-chip-row">
                {rankings.slice(0, 8).map((row) => (
                  <button
                    type="button"
                    key={`${tour}-${row.id || row.rank}`}
                    className={selectedPro?.id === row.id && row.id ? "pro-pick-chip active" : "pro-pick-chip"}
                    disabled={!row.id || loadingPlayer}
                    onClick={() => void handleSelectPlayer(row.id, tour)}
                  >
                    <b>#{row.rank}</b> {row.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loadingRankings && rankings.length === 0 && (
            <p className="pro-status-note">Loading cached {tour.toUpperCase()} rankings…</p>
          )}
          {loadingPlayer && (
            <p className="pro-status-note">Loading player stats…</p>
          )}
          {isUnconfigured && (
            <p className="pro-status-note">
              Pro stats are not connected yet. Add <code>ACESAPI_API_KEY</code> in Vercel Environment Variables and redeploy.
            </p>
          )}
          {statusMessage && <p className="pro-status-note">{statusMessage}</p>}
        </div>

        {/* 3-match minimum guard vs side-by-side comparison */}
        {!hasEnoughMatches ? (
          <article className="pro-min-matches-card">
            <Sparkles size={22} />
            <h2>Play {remainingMatches} more match{remainingMatches === 1 ? "" : "es"} to compare</h2>
            <p>
              Save at least {MIN_MATCHES_TO_COMPARE} matches so your averages are fair and fun to compare against pro tour numbers.
              You currently have <b>{userAvg.matchCount}</b> saved.
            </p>
            {onStartMatch && (
              <button
                type="button"
                className="hero-action compact"
                onClick={() => {
                  onClose();
                  onStartMatch();
                }}
              >
                <Play size={16} /> Start Match
              </button>
            )}
          </article>
        ) : (
          <div className="pro-compare-panels">
            {/* Panel 1: Serve & Shot Comparison (the 5 metrics AceTrack tracks) */}
            <article className="pro-metrics-card">
              <div className="pro-metrics-head">
                <div>
                  <h2>Serve &amp; Shot Averages</h2>
                  <p>
                    {hasPlayerSpecificServe && selectedPro
                      ? `Your ${userAvg.matchCount}-match averages vs. ${selectedPro.name}`
                      : `Your ${userAvg.matchCount}-match averages vs. ${tourServeBench.label}`}
                  </p>
                </div>
                {selectedPro && (
                  <span className="pro-date-pill">
                    <Calendar size={12} /> Data from {formatDataDateShort(selectedPro.dataDate)}
                  </span>
                )}
              </div>

              <div className="pro-metrics-list">
                <CompareMetricBar
                  label="1st Serve %"
                  userValue={userAvg.firstServePct}
                  proValue={proServe?.firstServePct ?? tourServeBench.firstServePct}
                  unit="%"
                  maxValue={100}
                  proLabel={serveCompareLabel}
                />
                <CompareMetricBar
                  label="Aces per match"
                  userValue={userAvg.acesPerMatch}
                  proValue={proServe?.acesPerMatch ?? tourServeBench.acesPerMatch}
                  maxValue={12}
                  proLabel={serveCompareLabel}
                />
                <CompareMetricBar
                  label="Double faults per match"
                  userValue={userAvg.doubleFaultsPerMatch}
                  proValue={proServe?.doubleFaultsPerMatch ?? tourServeBench.doubleFaultsPerMatch}
                  maxValue={10}
                  lowerIsBetter
                  proLabel={serveCompareLabel}
                />
                <CompareMetricBar
                  label="Winners per match"
                  userValue={userAvg.winnersPerMatch}
                  proValue={proServe?.winnersPerMatch ?? tourServeBench.winnersPerMatch}
                  maxValue={35}
                  proLabel={serveCompareLabel}
                />
                <CompareMetricBar
                  label="Unforced errors per match"
                  userValue={userAvg.unforcedErrorsPerMatch}
                  proValue={proServe?.unforcedErrorsPerMatch ?? tourServeBench.unforcedErrorsPerMatch}
                  maxValue={35}
                  lowerIsBetter
                  proLabel={serveCompareLabel}
                />
              </div>
            </article>

            {/* Panel 2: Direct AcesAPI Score Record Comparison when a pro is selected */}
            {selectedPro && (
              <article className="pro-metrics-card">
                <div className="pro-metrics-head">
                  <div>
                    <h2>Match Record · {selectedPro.name}</h2>
                    <p>
                      Direct comparison with {selectedPro.name}&apos;s career numbers
                      {selectedPro.record.titles ? ` · ${selectedPro.record.titles} titles` : ""}
                    </p>
                  </div>
                  <span className="pro-date-pill">
                    <Calendar size={12} /> Data from {formatDataDateShort(selectedPro.dataDate)}
                  </span>
                </div>

                <div className="pro-metrics-list">
                  <CompareMetricBar
                    label="Match Win Rate"
                    userValue={userAvg.winPct}
                    proValue={selectedPro.record.winPct}
                    unit="%"
                    maxValue={100}
                    proLabel={selectedPro.name.split(" ").slice(-1)[0]}
                  />
                  <CompareMetricBar
                    label="Games Won %"
                    userValue={userAvg.gamesWonPct}
                    proValue={selectedPro.record.gamesWonPct}
                    unit="%"
                    maxValue={100}
                    proLabel={selectedPro.name.split(" ").slice(-1)[0]}
                  />
                  <CompareMetricBar
                    label="Sets Won %"
                    userValue={userAvg.setsWonPct}
                    proValue={selectedPro.record.setsWonPct}
                    unit="%"
                    maxValue={100}
                    proLabel={selectedPro.name.split(" ").slice(-1)[0]}
                  />
                </div>
              </article>
            )}
          </div>
        )}

        <p className="pro-disclaimer">
          Fun reference only — compared with pro tour match averages, not an official rating.
          {!hasPlayerSpecificServe && " Player ranking, Elo, and win/game rates come from AcesAPI; serve & shot bars use published tour averages."}
        </p>
      </div>
    </section>
  );
}
