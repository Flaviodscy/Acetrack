import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock3,
  Copy,
  Maximize2,
  Radio,
  Sparkles,
  Trophy,
  Video
} from "lucide-react";
import {
  getLiveBroadcastUrl,
  subscribeToLiveBroadcast,
  type LiveAiBounce,
  type LiveBroadcast
} from "../backend/liveBroadcastRepository";
import { getAllCourtLines, getCourtXBounds, ITF_COURT } from "../lib/courtHomography";
import { startLiveVideoReceiver } from "../lib/liveVideoStream";
import { useScreenWakeLock } from "../hooks/useScreenWakeLock";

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

function looksLikeMjpeg(url: string): boolean {
  return /(\.mjpg|\.mjpeg|\/mjpeg|\/mjpg|action=stream|:8080\/video|\/video\.cgi)/i.test(url);
}

function looksLikeHls(url: string): boolean {
  return /\.m3u8(\?|$)/i.test(url);
}

export function LiveSpectatorScreen({ broadcastId }: { broadcastId: string }) {
  const [broadcast, setBroadcast] = useState<LiveBroadcast | undefined>();
  const [phase, setPhase] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [videoStatus, setVideoStatus] = useState<"connecting" | "live" | "waiting">("connecting");
  const [rtcStream, setRtcStream] = useState<MediaStream | null>(null);

  useScreenWakeLock(phase === "ready" && broadcast?.status === "live");

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);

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

  // Connect WebRTC live video receiver
  useEffect(() => {
    const stop = startLiveVideoReceiver(broadcastId, {
      onStream: (stream) => {
        setRtcStream(stream);
      },
      onStatus: (status) => {
        setVideoStatus(status);
      }
    });
    return () => {
      stop();
      setRtcStream(null);
    };
  }, [broadcastId]);

  // Bind either WebRTC MediaStream or fallback external streamUrl to <video>
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {
        // Ignore cleanup errors
      }
      hlsRef.current = null;
    }

    if (rtcStream) {
      video.src = "";
      video.srcObject = rtcStream;
      video.play().catch(() => undefined);
      return;
    }

    const extUrl = broadcast?.streamUrl?.trim();
    if (!extUrl || looksLikeMjpeg(extUrl)) {
      video.srcObject = null;
      return;
    }

    video.srcObject = null;
    if (looksLikeHls(extUrl)) {
      import("hls.js")
        .then((mod) => {
          const Hls = mod.default;
          if (Hls && Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
            hlsRef.current = hls;
            hls.loadSource(extUrl);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              video.play().catch(() => undefined);
            });
          } else {
            video.src = extUrl;
            video.play().catch(() => undefined);
          }
        })
        .catch(() => {
          video.src = extUrl;
          video.play().catch(() => undefined);
        });
    } else {
      video.src = extUrl;
      video.play().catch(() => undefined);
    }

    return () => {
      if (hlsRef.current) {
        try {
          hlsRef.current.destroy();
        } catch {
          // Ignore cleanup errors
        }
        hlsRef.current = null;
      }
    };
  }, [rtcStream, broadcast?.streamUrl]);

  async function copyFeedUrl() {
    const shareUrl = getLiveBroadcastUrl(broadcastId, broadcast);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  function toggleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void el.requestFullscreen?.().catch(() => undefined);
    }
  }

  if (phase === "loading") {
    return (
      <main className="app-shell spectator-shell">
        <div className="spectator-card spectator-state">
          <Radio size={28} />
          <h1>Connecting to live match…</h1>
          <p>Syncing live video stream and scoreboard.</p>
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
          <p>This live match feed link has not started yet or has expired.</p>
          <a className="hero-action compact spectator-home-btn" href="/">
            <ArrowLeft size={16} /> Open AceTrack
          </a>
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
          <a className="hero-action compact spectator-home-btn" href="/">
            <ArrowLeft size={16} /> Open AceTrack
          </a>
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
  const { stats, aiTelemetry, playByPlay } = broadcast;
  const streakLabel =
    stats.currentStreak.side !== undefined && stats.currentStreak.length > 0
      ? `${broadcast.players[stats.currentStreak.side]} ×${stats.currentStreak.length}`
      : "–";
  const showAiCard = Boolean(
    aiTelemetry?.active || (aiTelemetry?.bounces && aiTelemetry.bounces.length > 0) || aiTelemetry?.lastCall
  );
  const extStreamUrl = broadcast.streamUrl?.trim();
  const hasExternalMjpeg = Boolean(!rtcStream && extStreamUrl && looksLikeMjpeg(extStreamUrl));
  const hasLiveVideo = Boolean(rtcStream || extStreamUrl);

  return (
    <main className="app-shell spectator-shell">
      <section className="spectator-layout">
        <header className="spectator-header">
          <div className="spectator-header-left">
            <a className="spectator-brand-link" href="/" aria-label="Back to AceTrack">
              <ArrowLeft size={15} /> AceTrack
            </a>
            <span className={isFinished ? "spectator-badge is-final" : "spectator-badge is-live"}>
              {isFinished ? <Trophy size={14} /> : <span className="spectator-pulse" />}
              {isFinished ? "Final" : "Live Feed"}
            </span>
            {aiTelemetry?.active && (
              <span className="spectator-ai-pill">
                <Video size={13} /> AI Live Score
              </span>
            )}
          </div>
          <div className="spectator-header-right">
            <span className="spectator-meta">
              <Clock3 size={14} /> {broadcast.elapsedLabel} · {formatAgo(broadcast.updatedAt, nowMs)}
            </span>
            <button className="spectator-copy-btn" type="button" onClick={copyFeedUrl}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy URL"}
            </button>
          </div>
        </header>

        {/* Live Video Stream Player */}
        <article className="spectator-video-card">
          <div ref={stageRef} className="spectator-video-stage">
            {hasExternalMjpeg && extStreamUrl ? (
              <img src={extStreamUrl} alt="Live court video feed" className="spectator-video-el" />
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                controls={Boolean(extStreamUrl && !rtcStream)}
                className="spectator-video-el"
              />
            )}

            {/* TV Scorebug Overlay on the Video (bottom-left when composited WebRTC stream is active so it never overlaps top-left AI HUD) */}
            <div className={rtcStream ? "spectator-tv-bug is-bottom" : "spectator-tv-bug"}>
              <span className="spectator-tv-live">
                {rtcStream || hasLiveVideo ? "LIVE VIDEO" : "LIVE SCORE"}
              </span>
              {!rtcStream && (
                <strong>
                  {broadcast.players[0]} {broadcast.pointDisplay[0]} – {broadcast.pointDisplay[1]} {broadcast.players[1]}
                </strong>
              )}
              {!rtcStream && aiTelemetry?.lastCall && (
                <span className={aiTelemetry.lastCall.startsWith("OUT") ? "spectator-tv-call is-out" : "spectator-tv-call is-in"}>
                  {aiTelemetry.lastCall}
                </span>
              )}
            </div>

            {hasLiveVideo && (
              <button
                type="button"
                className="spectator-fullscreen-btn"
                onClick={toggleFullscreen}
                aria-label="Fullscreen video"
              >
                <Maximize2 size={16} />
              </button>
            )}

            {!hasLiveVideo && (
              <div className="spectator-video-placeholder">
                <Video size={26} />
                <strong>
                  {videoStatus === "connecting"
                    ? "Connecting to host court camera…"
                    : broadcast.videoActive
                      ? "Syncing live video stream from host…"
                      : "Host camera is not active yet"}
                </strong>
                <span>Live score, AI calls, and stats update automatically below.</span>
              </div>
            )}
          </div>
        </article>

        <article className="spectator-board">
          <div className="spectator-player-row">
            <div className={broadcast.server === 0 && !isFinished ? "spectator-player is-serving" : "spectator-player"}>
              <strong>{broadcast.players[0]}</strong>
              {broadcast.server === 0 && !isFinished && <span className="serving-badge">Serving</span>}
              {broadcast.winner === 0 && <span className="serving-badge">Winner</span>}
            </div>
            <div
              className={
                broadcast.server === 1 && !isFinished ? "spectator-player is-serving right" : "spectator-player right"
              }
            >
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

        {showAiCard && (
          <article className="spectator-ai-card">
            <div className="spectator-ai-info">
              <div className="spectator-ai-head">
                <span className="eyebrow">
                  <Sparkles size={13} /> AI Hawk-Eye Line Calling
                </span>
                {aiTelemetry?.lastCall && (
                  <span className={aiTelemetry.lastCall.startsWith("OUT") ? "ai-call-chip is-out" : "ai-call-chip is-in"}>
                    {aiTelemetry.lastCall}
                  </span>
                )}
              </div>
              <p className="spectator-ai-summary">
                {aiTelemetry?.autoScore ? "AI Live Score active — points update automatically on line calls." : "Live 2D court tracking active."}
              </p>
              <div className="spectator-ai-metrics">
                <div>
                  <span>Rally shots</span>
                  <strong>{aiTelemetry?.shotCount ?? 0}</strong>
                </div>
                <div>
                  <span>Ball speed</span>
                  <strong>{aiTelemetry?.speedKmh ? `${aiTelemetry.speedKmh} km/h` : "–"}</strong>
                </div>
                <div>
                  <span>Bounces tracked</span>
                  <strong>{aiTelemetry?.bounces?.length ?? 0}</strong>
                </div>
              </div>
            </div>
            <SpectatorBounceCourt bounces={aiTelemetry?.bounces ?? []} doubles={Boolean(aiTelemetry?.doubles)} />
          </article>
        )}

        {playByPlay && playByPlay.length > 0 && (
          <article className="spectator-feed-card">
            <h2>Live play-by-play</h2>
            <ul className="spectator-feed-list">
              {playByPlay.slice(0, 8).map((item) => (
                <li key={item.id} className="spectator-feed-item">
                  <span className="spectator-feed-score">{item.score}</span>
                  <div className="spectator-feed-text">
                    <strong>{item.text}</strong>
                    <small>{item.time}</small>
                  </div>
                  {item.source === "ai" && <span className="spectator-feed-tag is-ai">AI</span>}
                  {item.isOut && <span className="spectator-feed-tag is-out">OUT</span>}
                </li>
              ))}
            </ul>
          </article>
        )}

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
          <p className="spectator-streak">
            Current streak: <strong>{streakLabel}</strong>
          </p>
        </article>
      </section>
    </main>
  );
}

function SpectatorBounceCourt({ bounces, doubles }: { bounces: LiveAiBounce[]; doubles: boolean }) {
  const [minX, maxX] = getCourtXBounds(doubles);
  const spanX = maxX - minX;
  const padX = 12;
  const padY = 12;
  const svgW = 104;
  const svgH = 168;
  const innerW = svgW - padX * 2;
  const innerH = svgH - padY * 2;

  const mapX = (x: number) => padX + ((x - minX) / spanX) * innerW;
  const mapY = (y: number) => padY + (y / ITF_COURT.length) * innerH;

  return (
    <div className="spectator-court-wrap">
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="ai-minimap-svg" aria-label="Live 2D Court Bounce Map">
        <rect x="0" y="0" width={svgW} height={svgH} rx="10" fill="#183823" />
        {getAllCourtLines(doubles).map((seg, idx) => (
          <line
            key={idx}
            x1={mapX(seg.start.x)}
            y1={mapY(seg.start.y)}
            x2={mapX(seg.end.x)}
            y2={mapY(seg.end.y)}
            stroke={seg.kind === "net" ? "#cdea5f" : "rgba(255,255,255,0.75)"}
            strokeWidth={seg.kind === "net" ? 2 : 1.1}
            strokeDasharray={seg.kind === "net" ? "3 2" : undefined}
          />
        ))}
        {bounces.map((b, idx) => (
          <circle
            key={idx}
            cx={Math.max(4, Math.min(svgW - 4, mapX(b.courtX)))}
            cy={Math.max(4, Math.min(svgH - 4, mapY(b.courtY)))}
            r="4.4"
            fill={b.isIn ? "#cdea5f" : "#ff2d78"}
            stroke="#fff"
            strokeWidth="1.2"
          />
        ))}
      </svg>
    </div>
  );
}
