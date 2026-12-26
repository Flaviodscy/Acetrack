import { useEffect, useRef, useState } from "react";
import { Download, Play, Share2, Trash2, Video, X } from "lucide-react";
import { deleteClip, getClipBlob, listClips, type ClipBounceMeta, type ClipMeta } from "../lib/clipStore";
import { getAllCourtLines, getCourtXBounds, ITF_COURT } from "../lib/courtHomography";

type ClipEntry = {
  meta: ClipMeta;
  url: string;
  blob: Blob;
};

const PLAYBACK_SPEEDS = [0.5, 1, 1.5] as const;

function formatDuration(ms: number): string {
  const sec = Math.max(1, Math.round(ms / 1000));
  return `${sec}s`;
}

function formatReasonBadge(reason?: string): string {
  if (!reason) return "";
  switch (reason) {
    case "out_bounce": return "Out";
    case "double_bounce": return "Double bounce";
    case "net_hit": return "Net";
    case "ball_lost": return "Rally";
    default: return reason;
  }
}

function getLatestBounceBadge(bounces?: ClipBounceMeta[]): { label: string; isOut: boolean } | undefined {
  if (!bounces || bounces.length === 0) return undefined;
  const last = bounces[bounces.length - 1];
  return {
    label: last.isIn ? `IN · ${last.marginCm}cm` : `OUT · ${last.marginCm}cm`,
    isOut: !last.isIn
  };
}

function ClipBounceMinimap({ bounces }: { bounces: ClipBounceMeta[] }) {
  const [minX, maxX] = getCourtXBounds(false);
  const spanX = maxX - minX;
  const padX = 8;
  const padY = 8;
  const svgW = 72;
  const svgH = 114;
  const innerW = svgW - padX * 2;
  const innerH = svgH - padY * 2;

  const mapX = (x: number) => padX + ((x - minX) / spanX) * innerW;
  const mapY = (y: number) => padY + (y / ITF_COURT.length) * innerH;

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="clip-bounce-minimap" aria-label="Clip 2D bounce map">
      <rect x="0" y="0" width={svgW} height={svgH} rx="8" fill="#183823" />
      {getAllCourtLines(false).map((seg, idx) => (
        <line
          key={idx}
          x1={mapX(seg.start.x)}
          y1={mapY(seg.start.y)}
          x2={mapX(seg.end.x)}
          y2={mapY(seg.end.y)}
          stroke={seg.kind === "net" ? "#cdea5f" : "rgba(255,255,255,0.72)"}
          strokeWidth={seg.kind === "net" ? 1.6 : 0.9}
          strokeDasharray={seg.kind === "net" ? "2.5 2" : undefined}
        />
      ))}
      {bounces.map((b, idx) => (
        <circle
          key={idx}
          cx={Math.max(4, Math.min(svgW - 4, mapX(b.courtX)))}
          cy={Math.max(4, Math.min(svgH - 4, mapY(b.courtY)))}
          r="3.4"
          fill={b.isIn ? "#cdea5f" : "#ff2d78"}
          stroke="#fff"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

export function CameraClipsSection({
  clipsVersion,
  onAction
}: {
  clipsVersion: number;
  onAction: (message: string) => void;
}) {
  const [entries, setEntries] = useState<ClipEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [reelIndex, setReelIndex] = useState<number | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [clipFilter, setClipFilter] = useState<"all" | "rallies" | "calls">("all");
  const [showScoreBug, setShowScoreBug] = useState(true);
  const reelVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    async function loadAll() {
      setLoading(true);
      try {
        const metas = await listClips();
        const loaded: ClipEntry[] = [];
        for (const meta of metas) {
          const blob = await getClipBlob(meta.id);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          createdUrls.push(url);
          loaded.push({ meta, url, blob });
        }
        if (active) {
          setEntries(loaded);
        } else {
          createdUrls.forEach((url) => URL.revokeObjectURL(url));
        }
      } catch (error) {
        console.warn("Could not load camera clips.", error);
        if (active) setEntries([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAll();
    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [clipsVersion]);

  // Apply slow-motion / speed rate whenever reel video changes or speed toggles
  useEffect(() => {
    if (reelVideoRef.current) {
      reelVideoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, reelIndex]);

  // Keyboard shortcuts for Highlight Reel review (ArrowLeft, ArrowRight, Escape)
  useEffect(() => {
    if (reelIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setReelIndex(null);
      } else if (event.key === "ArrowLeft") {
        setReelIndex((i) => (i !== null && i > 0 ? i - 1 : 0));
      } else if (event.key === "ArrowRight") {
        setReelIndex((i) => (i !== null && i + 1 < entries.length ? i + 1 : i));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reelIndex, entries.length]);

  function downloadEntry(entry: ClipEntry) {
    const ext = entry.meta.mimeType.includes("mp4") ? "mp4" : "webm";
    const a = document.createElement("a");
    a.href = entry.url;
    a.download = `acetrack-point-${entry.meta.id.slice(0, 8)}.${ext}`;
    a.click();
  }

  async function shareEntry(entry: ClipEntry) {
    const ext = entry.meta.mimeType.includes("mp4") ? "mp4" : "webm";
    const file = new File([entry.blob], `acetrack-point-${entry.meta.id.slice(0, 8)}.${ext}`, {
      type: entry.meta.mimeType || `video/${ext}`
    });

    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({
          title: `${entry.meta.players[entry.meta.winnerIndex]} won the point`,
          text: entry.meta.scoreLabel,
          files: [file]
        });
        return;
      } catch {
        return;
      }
    }

    downloadEntry(entry);
    onAction("Clip downloaded (share not supported on this browser)");
  }

  async function handleDelete(entry: ClipEntry) {
    try {
      await deleteClip(entry.meta.id);
      URL.revokeObjectURL(entry.url);
      setEntries((current) => current.filter((item) => item.meta.id !== entry.meta.id));
      onAction("Clip deleted");
    } catch {
      onAction("Could not delete clip");
    }
  }

  const filteredEntries = entries.filter((entry) => {
    if (clipFilter === "rallies") return (entry.meta.shotCount ?? 0) >= 4;
    if (clipFilter === "calls") return Boolean(entry.meta.bounces && entry.meta.bounces.length > 0);
    return true;
  });
  const activeReelEntry = reelIndex !== null ? filteredEntries[reelIndex] : undefined;
  const activeBounceBadge = activeReelEntry ? getLatestBounceBadge(activeReelEntry.meta.bounces) : undefined;

  return (
    <section className="camera-clips-section">
      <div className="section-row">
        <div className="camera-clips-title-group">
          <h2>Camera clips</h2>
          {entries.length > 0 && <span className="badge">{filteredEntries.length}</span>}
        </div>
        {entries.length > 0 && (
          <div className="camera-clips-header-actions">
            <button
              type="button"
              className={showScoreBug ? "court-mini-btn primary" : "court-mini-btn"}
              onClick={() => setShowScoreBug((v) => !v)}
            >
              TV Bug {showScoreBug ? "On" : "Off"}
            </button>
            <button
              type="button"
              className="hero-action compact reel-launch-btn"
              disabled={filteredEntries.length === 0}
              onClick={() => setReelIndex(0)}
            >
              <Play size={15} /> Play Reel
            </button>
          </div>
        )}
      </div>

      {entries.length > 0 && (
        <div className="court-kind-pills">
          {(
            [
              ["all", "All Clips"],
              ["rallies", "Long Rallies (4+)"],
              ["calls", "AI Line Calls"]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={clipFilter === key ? "active" : ""}
              onClick={() => {
                setClipFilter(key);
                setReelIndex(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="camera-clips-loading">Loading saved camera clips…</p>
      ) : entries.length === 0 ? (
        <div className="empty-state">
          <span><Video size={22} /></span>
          <strong>No camera clips yet</strong>
          <p>Turn on AI Camera during a match to record real point clips</p>
        </div>
      ) : (
        <div className="camera-clips-grid">
          {filteredEntries.map((entry, idx) => {
            const winner = entry.meta.players[entry.meta.winnerIndex];
            const dateLabel = new Date(entry.meta.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric"
            });
            const reasonBadge = formatReasonBadge(entry.meta.endReason);
            const bounceBadge = getLatestBounceBadge(entry.meta.bounces);
            return (
              <article className="camera-clip-card" key={entry.meta.id}>
                <div className="camera-clip-stage">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={entry.url}
                    className="camera-clip-video"
                  />
                  {/* TV-style broadcast scorebug overlay */}
                  {showScoreBug && (
                    <div className="tv-scorebug" aria-hidden="true">
                      <span className="tv-scorebug-main">
                        {entry.meta.players[0]} vs {entry.meta.players[1]} · {entry.meta.scoreLabel}
                      </span>
                      <span className="tv-scorebug-sub">
                        {winner}
                        {entry.meta.shotCount ? ` · ${entry.meta.shotCount} shots` : ""}
                        {reasonBadge ? ` · ${reasonBadge}` : ""}
                      </span>
                    </div>
                  )}
                  {bounceBadge && (
                    <span className={bounceBadge.isOut ? "clip-call-chip is-out" : "clip-call-chip is-in"}>
                      {bounceBadge.label}
                    </span>
                  )}
                </div>
                <div className="camera-clip-body">
                  <div className="camera-clip-meta-row">
                    <div>
                      <strong>{winner} won the point</strong>
                      <p>
                        {entry.meta.scoreLabel} · {dateLabel} · {formatDuration(entry.meta.durationMs)}
                      </p>
                    </div>
                    {entry.meta.bounces && entry.meta.bounces.length > 0 && (
                      <ClipBounceMinimap bounces={entry.meta.bounces} />
                    )}
                  </div>
                  <div className="camera-clip-actions">
                    <button className="ghost-button" type="button" onClick={() => setReelIndex(idx)}>
                      <Play size={15} /> Reel
                    </button>
                    <button className="ghost-button" type="button" onClick={() => shareEntry(entry)}>
                      <Share2 size={15} /> Share
                    </button>
                    <button className="ghost-button" type="button" onClick={() => downloadEntry(entry)}>
                      <Download size={15} /> Download
                    </button>
                    <button
                      className="ghost-button danger-text"
                      type="button"
                      onClick={() => handleDelete(entry)}
                      aria-label="Delete clip"
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeReelEntry && reelIndex !== null && (
        <div
          className="highlight-reel-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Dead-Time Trimmed Highlight Reel"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReelIndex(null);
          }}
        >
          <div className="highlight-reel-dialog">
            <header className="highlight-reel-header">
              <div>
                <strong>Highlight Reel (Dead-Time Trimmed)</strong>
                <span>Point {reelIndex + 1} of {entries.length} · ←/→ keys switch points</span>
              </div>
              <button
                type="button"
                className="ai-camera-close"
                aria-label="Close Highlight Reel"
                onClick={() => setReelIndex(null)}
              >
                <X size={18} />
              </button>
            </header>

            <div className="camera-clip-stage reel-stage">
              <video
                ref={reelVideoRef}
                key={activeReelEntry.meta.id}
                src={activeReelEntry.url}
                controls
                autoPlay
                playsInline
                className="camera-clip-video"
                onLoadedMetadata={(e) => {
                  e.currentTarget.playbackRate = playbackSpeed;
                }}
                onEnded={() => {
                  if (reelIndex + 1 < entries.length) {
                    setReelIndex(reelIndex + 1);
                  } else {
                    setReelIndex(null);
                  }
                }}
              />
              <div className="tv-scorebug reel-scorebug">
                <span className="tv-scorebug-main">
                  {activeReelEntry.meta.players[0]} vs {activeReelEntry.meta.players[1]} · {activeReelEntry.meta.scoreLabel}
                </span>
                <span className="tv-scorebug-sub">
                  {activeReelEntry.meta.players[activeReelEntry.meta.winnerIndex]} won
                  {activeReelEntry.meta.shotCount ? ` · ${activeReelEntry.meta.shotCount} shots` : ""}
                  {formatReasonBadge(activeReelEntry.meta.endReason) ? ` · ${formatReasonBadge(activeReelEntry.meta.endReason)}` : ""}
                </span>
              </div>
              {activeBounceBadge && (
                <span className={activeBounceBadge.isOut ? "clip-call-chip is-out" : "clip-call-chip is-in"}>
                  {activeBounceBadge.label}
                </span>
              )}
            </div>

            <div className="highlight-reel-controls-row">
              <div className="reel-speed-group" role="group" aria-label="Playback speed">
                <span className="reel-speed-label">Speed</span>
                {PLAYBACK_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    className={playbackSpeed === spd ? "reel-speed-btn active" : "reel-speed-btn"}
                    onClick={() => setPlaybackSpeed(spd)}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
              {activeReelEntry.meta.bounces && activeReelEntry.meta.bounces.length > 0 && (
                <ClipBounceMinimap bounces={activeReelEntry.meta.bounces} />
              )}
            </div>

            <div className="highlight-reel-nav">
              <button
                type="button"
                className="ghost-button"
                disabled={reelIndex === 0}
                onClick={() => setReelIndex((i) => (i !== null && i > 0 ? i - 1 : 0))}
              >
                Previous
              </button>
              <button
                type="button"
                className="hero-action compact"
                disabled={reelIndex + 1 >= entries.length}
                onClick={() => setReelIndex((i) => (i !== null && i + 1 < entries.length ? i + 1 : i))}
              >
                Next Point
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
