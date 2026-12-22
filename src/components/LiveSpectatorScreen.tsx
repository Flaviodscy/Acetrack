import { useEffect, useState } from "react";
import { Radio, Trophy, Clock3, AlertCircle } from "lucide-react";
import { subscribeToLiveBroadcast, type LiveBroadcast } from "../backend/liveBroadcastRepository";

function formatAgo(iso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 3) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  return `${min}m ago`;
}

function formatServePct(won: number, played: number): string {
  if (played === 0) return "–";
  return `${Math.round((won / played) * 100)}%`;
}

export function LiveSpectatorScreen({ broadcastId }: { broadcastId: string }) {
  const [broadcast, setBroadcast] = useState<LiveBroadcast | undefined>();
  const [phase, setPhase] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 2000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    setPhase("loading");
    subscribeToLiveBroadcast(
      broadcastId,
      (data) => {
        if (!active) return;
        if (!data) {
          setBroadcast(undefined);
          setPhase("not-found");
          return;
        }
        setBroadcast(data);
        setPhase("ready");
      },
      (err) => {
        if (!active) return;
        setErrorMessage(err.message || "Unable to connect to live match.");
        setPhase("error");
      }
    ).then((unsub) => {
      if (active) {
        unsubscribe = unsub;
      } else {
        unsub();
      }
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [broadcastId]);

  if (phase === "loading") {
    return (
      <main className="app-shell spectator-shell">
        <div className="spectator-card spectator-state">
          <Radio size={28} />
          <h1>Connecting to live match…</h1>
          <p>Waiting for the latest score update.</p>
        </div>
      </main>
    );
  }

  if (phase === "not-found") {
    return (
      <main className="app-shell spectator-shell">
        <div className="spectator-card spectator-state">
          <AlertCircle size={28} />
          <h1>Match not found</h1>
          <p>This live match link is invalid or has ended.</p>
        </div>
      </main>
    );
  }

  if (phase === "error" || !broadcast) {
    return (
      <main className="app-shell spectator-shell">
        <div className="spectator-card spectator-state">
          <AlertCircle size={28} />
          <h1>Live link unavailable</h1>
          <p>{errorMessage || "Unable to load this match right now."}</p>
        </div>
      </main>
    );
  }

  const allSets = [
    ...broadcast.sets,
    ...(broadcast.status === "live" || broadcast.currentGames[0] > 0 || broadcast.currentGames[1] > 0
      ? [{ games: broadcast.currentGames }]
      : [])
  ];
  const isFinished = broadcast.status === "finished" || broadcast.winner !== undefined;
  const winnerName = broadcast.winner !== undefined ? broadcast.players[broadcast.winner] : undefined;
  const { stats } = broadcast;
  const streakLabel = stats.currentStreak.side !== undefined && stats.currentStreak.length > 0
    ? `${broadcast.players[stats.currentStreak.side]} ×${stats.currentStreak.length}`
    : "–";

  return (
    <main className="app-shell spectator-shell">
      <section className="spectator-layout">
        <header className="spectator-header">
          <span className={isFinished ? "spectator-badge is-final" : "spectator-badge is-live"}>
            {isFinished ? <Trophy size={14} /> : <span className="spectator-pulse" />}
            {isFinished ? "Final" : "Live"}
          </span>
          <span className="spectator-meta">
            <Clock3 size={14} /> {broadcast.elapsedLabel} · updated {formatAgo(broadcast.updatedAt, nowMs)}
          </span>
        </header>

        <article className="spectator-board">
          <div className="spectator-player-row">
            <div className={broadcast.server === 0 && !isFinished ? "spectator-player is-serving" : "spectator-player"}>
              <strong>{broadcast.players[0]}</strong>
              {broadcast.server === 0 && !isFinished && <span className="serving-badge">Serving</span>}
              {broadcast.winner === 0 && <span className="serving-badge">Winner</span>}
            </div>
            <div className={broadcast.server === 1 && !isFinished ? "spectator-player is-serving right" : "spectator-player right"}>
              <strong>{broadcast.players[1]}</strong>
              {broadcast.server === 1 && !isFinished && <span className="serving-badge">Serving</span>}
              {broadcast.winner === 1 && <span className="serving-badge">Winner</span>}
            </div>
          </div>

          <div className="spectator-scores">
            <span className={broadcast.pointDisplay[0].length > 2 ? "long" : ""}>{broadcast.pointDisplay[0]}</span>
            <span className="spectator-sep">–</span>
            <span className={broadcast.pointDisplay[1].length > 2 ? "long" : ""}>{broadcast.pointDisplay[1]}</span>
          </div>

          {broadcast.lastPoint && <p className="spectator-last-point">{broadcast.lastPoint}</p>}
          {winnerName && isFinished && <p className="spectator-winner-banner">Winner: {winnerName}</p>}
        </article>

        <table className="set-table spectator-set-table">
          <thead>
            <tr>
              <th>Set</th>
              {Array.from({ length: Math.max(3, allSets.length) }, (_, idx) => (
                <th key={idx}>{idx + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {([0, 1] as const).map((side) => (
              <tr key={side}>
                <td>{broadcast.players[side]}</td>
                {Array.from({ length: Math.max(3, allSets.length) }, (_, idx) => (
                  <td key={idx}>{allSets[idx] ? allSets[idx].games[side] : "-"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <article className="spectator-stats-card">
          <h2>Match stats</h2>
          <div className="spectator-stats-grid">
            <div className="spectator-stat-row">
              <strong>{stats.pointsWon[0]}</strong>
              <span>Points won</span>
              <strong>{stats.pointsWon[1]}</strong>
            </div>
            <div className="spectator-stat-row">
              <strong>{formatServePct(stats.servePointsWon[0], stats.servePointsPlayed[0])}</strong>
              <span>Serve pts won</span>
              <strong>{formatServePct(stats.servePointsWon[1], stats.servePointsPlayed[1])}</strong>
            </div>
            <div className="spectator-stat-row">
              <strong>{stats.breaks[0]}</strong>
              <span>Breaks</span>
              <strong>{stats.breaks[1]}</strong>
            </div>
            <div className="spectator-stat-row">
              <strong>{stats.aces[0]}</strong>
              <span>Aces</span>
              <strong>{stats.aces[1]}</strong>
            </div>
            <div className="spectator-stat-row">
              <strong>{stats.winners[0]}</strong>
              <span>Winners</span>
              <strong>{stats.winners[1]}</strong>
            </div>
            <div className="spectator-stat-row">
              <strong>{stats.unforcedErrors[0]}</strong>
              <span>Unforced errors</span>
              <strong>{stats.unforcedErrors[1]}</strong>
            </div>
          </div>
          <p className="spectator-streak">Current streak: <strong>{streakLabel}</strong></p>
        </article>
      </section>
    </main>
  );
}
