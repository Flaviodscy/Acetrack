import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Lock,
  Plus,
  Radio,
  RotateCcw,
  Repeat,
  Smartphone,
  Sparkles,
  Trophy,
  Unlock,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Watch,
  X,
  Zap
} from "lucide-react";
import {
  applyCornerNudge,
  sendMatchRemoteCommand,
  type MatchRemoteCommandPayload,
  type MatchRemoteCommandType,
  type MatchRemoteCorner
} from "../backend/matchRemoteRepository";
import {
  subscribeToLiveBroadcast,
  type LiveBroadcast
} from "../backend/liveBroadcastRepository";
import { startLiveVideoReceiver } from "../lib/liveVideoStream";
import {
  DEFAULT_COURT_CORNERS,
  isValidConvexQuad,
  projectCourtLines,
  solveCourtHomography,
  type ImagePoint
} from "../lib/courtHomography";
import { useScreenWakeLock } from "../hooks/useScreenWakeLock";

export type RemoteControllerParams = {
  players: [string, string];
  sessionId: string;
  token: string;
  broadcastId?: string;
  pairCode?: string;
};

type RemoteMode = "camera" | "watch";
type SelectedCorner = 0 | 1 | 2 | 3 | "all";
const CORNER_LABELS = ["FL", "FR", "NR", "NL"] as const;

function compactName(name: string) {
  return name
    .split("/")
    .map((part) => part.trim().split(" ")[0])
    .filter(Boolean)
    .join(" / ");
}

function defaultCorners(): [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner] {
  return DEFAULT_COURT_CORNERS.map((p) => ({ x: p.x, y: p.y })) as [
    MatchRemoteCorner,
    MatchRemoteCorner,
    MatchRemoteCorner,
    MatchRemoteCorner
  ];
}

export function RemoteControlScreen({
  params,
  onExitRemote
}: {
  params: RemoteControllerParams;
  onExitRemote?: () => void;
}) {
  useScreenWakeLock(true);

  const [mode, setMode] = useState<RemoteMode>(() =>
    typeof window !== "undefined" && window.innerWidth < 340 ? "watch" : "camera"
  );
  const [broadcast, setBroadcast] = useState<LiveBroadcast | undefined>();
  const [videoStatus, setVideoStatus] = useState<"waiting" | "connecting" | "live">("waiting");
  const [hasVideoStream, setHasVideoStream] = useState(false);
  const [status, setStatus] = useState("Paired to tripod");
  const [selectedCorner, setSelectedCorner] = useState<SelectedCorner>("all");
  const [coarseStep, setCoarseStep] = useState(false);
  const [localCorners, setLocalCorners] = useState<
    [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner]
  >(defaultCorners);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [optimisticLocked, setOptimisticLocked] = useState<boolean | undefined>();
  const [optimisticAiCamera, setOptimisticAiCamera] = useState<boolean | undefined>();
  const [optimisticAutoScore, setOptimisticAutoScore] = useState<boolean | undefined>();
  const [optimisticVoice, setOptimisticVoice] = useState<boolean | undefined>();
  const [optimisticDoubles, setOptimisticDoubles] = useState<boolean | undefined>();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [showWatchNudge, setShowWatchNudge] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastDragSendRef = useRef(0);
  const isDraggingRef = useRef(false);

  const players = broadcast?.players ?? params.players;
  const compactNames = [compactName(players[0]), compactName(players[1])] as [string, string];
  const ai = broadcast?.aiTelemetry;

  const isLocked = optimisticLocked ?? Boolean(ai?.isLocked);
  const aiCameraActive = optimisticAiCamera ?? Boolean(ai?.active);
  const autoScoreOn = optimisticAutoScore ?? (ai?.autoScore ?? true);
  const voiceCallsOn = optimisticVoice ?? (ai?.voiceCalls ?? true);
  const doublesOn = optimisticDoubles ?? Boolean(ai?.doubles);
  const lastCall = ai?.lastCall;

  // Keep local corners synced with Phone A telemetry when not actively dragging
  useEffect(() => {
    if (isDraggingRef.current) return;
    if (ai?.corners && ai.corners.length === 4) {
      setLocalCorners(
        ai.corners.map((p) => ({ x: p.x, y: p.y })) as [
          MatchRemoteCorner,
          MatchRemoteCorner,
          MatchRemoteCorner,
          MatchRemoteCorner
        ]
      );
    }
  }, [ai?.corners]);

  // Clear optimistic flags when matching telemetry arrives
  useEffect(() => {
    if (ai?.isLocked !== undefined && optimisticLocked === ai.isLocked) setOptimisticLocked(undefined);
    if (ai?.active !== undefined && optimisticAiCamera === ai.active) setOptimisticAiCamera(undefined);
    if (ai?.autoScore !== undefined && optimisticAutoScore === ai.autoScore) setOptimisticAutoScore(undefined);
    if (ai?.voiceCalls !== undefined && optimisticVoice === ai.voiceCalls) setOptimisticVoice(undefined);
    if (ai?.doubles !== undefined && optimisticDoubles === ai.doubles) setOptimisticDoubles(undefined);
  }, [ai, optimisticLocked, optimisticAiCamera, optimisticAutoScore, optimisticVoice, optimisticDoubles]);

  // Subscribe to live broadcast state (scores, AI calls, corners)
  useEffect(() => {
    if (!params.broadcastId) return;
    let active = true;
    let unsubscribe = () => {};

    subscribeToLiveBroadcast(params.broadcastId, (next) => {
      if (!active || !next) return;
      setBroadcast(next);
    })
      .then((unsub) => {
        if (!active) {
          unsub();
          return;
        }
        unsubscribe = unsub;
      })
      .catch(() => undefined);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [params.broadcastId]);

  // Connect to live WebRTC viewfinder from Phone A
  useEffect(() => {
    if (!params.broadcastId) {
      setVideoStatus("waiting");
      return;
    }
    const stop = startLiveVideoReceiver(params.broadcastId, {
      onStream: (stream) => {
        setHasVideoStream(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      },
      onStatus: (nextStatus) => {
        setVideoStatus(nextStatus);
        if (nextStatus === "waiting") {
          setHasVideoStream(false);
        }
      }
    });
    return () => {
      stop();
    };
  }, [params.broadcastId]);

  const courtLines = useMemo(() => {
    const quad = localCorners as [ImagePoint, ImagePoint, ImagePoint, ImagePoint];
    if (!isValidConvexQuad(quad)) return [];
    const homography = solveCourtHomography(quad, doublesOn);
    if (!homography) return [];
    return projectCourtLines(homography, doublesOn);
  }, [localCorners, doublesOn]);

  const quadValid = useMemo(() => isValidConvexQuad(localCorners as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]), [localCorners]);

  async function sendCmd(
    type: MatchRemoteCommandType,
    label: string,
    payload?: MatchRemoteCommandPayload
  ) {
    setStatus(`Sending ${label}…`);
    try {
      await sendMatchRemoteCommand(params.sessionId, params.token, type, payload);
      setStatus(`${label} sent`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not send command");
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (draggingIdx === null || isLocked) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const nx = Math.max(0.03, Math.min(0.97, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0.03, Math.min(0.97, (event.clientY - rect.top) / rect.height));

    const next = localCorners.map((pt, i) =>
      i === draggingIdx ? { x: Math.round(nx * 10000) / 10000, y: Math.round(ny * 10000) / 10000 } : pt
    ) as [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner];
    setLocalCorners(next);

    const now = performance.now();
    if (now - lastDragSendRef.current >= 120) {
      lastDragSendRef.current = now;
      void sendMatchRemoteCommand(params.sessionId, params.token, "setCorners", { corners: next });
    }
  }

  function handlePointerUp() {
    if (draggingIdx === null) return;
    setDraggingIdx(null);
    isDraggingRef.current = false;
    void sendCmd("setCorners", "Court lines", { corners: localCorners });
  }

  function handleNudge(dxSign: number, dySign: number) {
    const step = coarseStep ? 0.03 : 0.01;
    const dx = dxSign * step;
    const dy = dySign * step;
    const next = applyCornerNudge(localCorners, selectedCorner, dx, dy);
    setLocalCorners(next);
    const targetLabel = selectedCorner === "all" ? "court box" : CORNER_LABELS[selectedCorner];
    void sendCmd("nudgeCorner", `Nudge ${targetLabel}`, { cornerIndex: selectedCorner, dx, dy });
  }

  function toggleLock() {
    const next = !isLocked;
    setOptimisticLocked(next);
    void sendCmd("setLocked", next ? "Court locked" : "Court unlocked", { enabled: next });
  }

  function toggleAiCamera() {
    const next = !aiCameraActive;
    setOptimisticAiCamera(next);
    void sendCmd("setAiCamera", next ? "AI Camera ON" : "AI Camera OFF", { enabled: next });
  }

  function toggleAutoScore() {
    const next = !autoScoreOn;
    setOptimisticAutoScore(next);
    void sendCmd("setAutoScore", next ? "AI Score ON" : "AI Score OFF", { enabled: next });
  }

  function toggleVoiceCalls() {
    const next = !voiceCallsOn;
    setOptimisticVoice(next);
    void sendCmd("setVoiceCalls", next ? "Voice ON" : "Voice OFF", { enabled: next });
  }

  function toggleDoubles() {
    const next = !doublesOn;
    setOptimisticDoubles(next);
    void sendCmd("setDoubles", next ? "Doubles lines" : "Singles lines", { enabled: next });
  }

  function handleResetBox() {
    const next = defaultCorners();
    setLocalCorners(next);
    setOptimisticLocked(false);
    void sendCmd("resetCorners", "Reset box");
  }

  function handleEndTap() {
    if (!confirmEnd) {
      setConfirmEnd(true);
      window.setTimeout(() => setConfirmEnd(false), 4000);
      return;
    }
    setConfirmEnd(false);
    void sendCmd("end", "End match");
  }

  const pts = broadcast?.pointDisplay ?? ["0", "0"];
  const games = broadcast?.currentGames ?? [0, 0];
  const sets = broadcast?.sets ?? [];

  return (
    <main className={`remote-ctrl-shell is-${mode}`}>
      <div className="remote-ctrl-inner">
        <header className="remote-ctrl-head">
          <div className="remote-ctrl-brand">
            <span className={`remote-live-dot ${videoStatus === "live" || broadcast ? "is-live" : ""}`} />
            <div>
              <strong>{videoStatus === "live" ? "Live Viewfinder" : "Tripod Remote"}</strong>
              <span>{compactNames[0]} vs {compactNames[1]}{params.pairCode ? ` · #${params.pairCode}` : ""}</span>
            </div>
          </div>
          <div className="remote-head-actions">
            <div className="remote-mode-switch" role="tablist" aria-label="Controller Mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "camera"}
                className={mode === "camera" ? "active" : ""}
                onClick={() => setMode("camera")}
                title="Phone / Viewfinder Mode"
              >
                <Smartphone size={14} /> <span>Lines</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "watch"}
                className={mode === "watch" ? "active" : ""}
                onClick={() => setMode("watch")}
                title="Apple Watch / Wrist Mode"
              >
                <Watch size={14} /> <span>Watch</span>
              </button>
            </div>
            {onExitRemote && (
              <button type="button" className="remote-exit-btn" onClick={onExitRemote} aria-label="Exit remote">
                <X size={16} />
              </button>
            )}
          </div>
        </header>

        {/* Always-visible Live Scoreboard Strip */}
        <section className="remote-score-strip" aria-label="Live Match Score">
          <div className="remote-score-side">
            <span className="remote-player-label">
              {broadcast?.server === 0 && <i className="remote-serve-dot" aria-label="Serving" />}
              {compactNames[0]}
            </span>
            <strong className="remote-points">{pts[0]}</strong>
            <small className="remote-games">G:{games[0]}{sets.length ? ` · S:${sets.map((s) => s.games[0]).join("-")}` : ""}</small>
          </div>
          <div className="remote-score-mid">
            {lastCall ? (
              <span className={lastCall.startsWith("OUT") ? "remote-call-badge is-out" : "remote-call-badge is-in"}>
                {lastCall}
              </span>
            ) : (
              <span className="remote-call-badge is-idle">LIVE</span>
            )}
            <button
              type="button"
              className="remote-flip-mini"
              onClick={() => void sendCmd("flipLast", "Flipped call")}
              title="Undo last point and award to opposite player"
            >
              <Repeat size={12} /> Flip
            </button>
          </div>
          <div className="remote-score-side is-right">
            <span className="remote-player-label">
              {compactNames[1]}
              {broadcast?.server === 1 && <i className="remote-serve-dot" aria-label="Serving" />}
            </span>
            <strong className="remote-points">{pts[1]}</strong>
            <small className="remote-games">G:{games[1]}{sets.length ? ` · S:${sets.map((s) => s.games[1]).join("-")}` : ""}</small>
          </div>
        </section>

        {mode === "camera" ? (
          <>
            {/* Interactive Viewfinder + 4-Corner Remote Calibration */}
            <section
              ref={stageRef}
              className={`remote-viewfinder ${hasVideoStream ? "has-video" : ""} ${isLocked ? "is-locked" : ""} ${!aiCameraActive ? "is-camera-off" : ""}`}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label="Remote camera viewfinder and court line calibration"
            >
              <video ref={videoRef} autoPlay playsInline muted className="remote-video-el" />

              {!hasVideoStream && (
                <div className="remote-viewfinder-placeholder">
                  <Video size={26} />
                  <strong>
                    {!aiCameraActive
                      ? "Tripod AI Camera is off"
                      : params.broadcastId
                        ? videoStatus === "connecting"
                          ? "Connecting to tripod camera…"
                          : "Waiting for camera video stream"
                        : "Score & line-control link active"}
                  </strong>
                  <span>
                    {!aiCameraActive
                      ? "Tap below to wake Phone A's rear camera remotely."
                      : "You can still nudge corners, lock the court, and score points right now."}
                  </span>
                  {!aiCameraActive && (
                    <button type="button" className="hero-action compact" onClick={toggleAiCamera}>
                      <Video size={15} /> Turn On Tripod AI Camera
                    </button>
                  )}
                </div>
              )}

              {/* Live homography overlay */}
              <svg className="remote-court-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {courtLines.map((seg, idx) => (
                  <line
                    key={idx}
                    x1={seg.start.x * 100}
                    y1={seg.start.y * 100}
                    x2={seg.end.x * 100}
                    y2={seg.end.y * 100}
                    stroke={seg.kind === "net" ? "rgba(255,255,255,0.9)" : quadValid ? "#cdea5f" : "#ff2d78"}
                    strokeWidth={seg.kind === "baseline" || seg.kind === "singlesSideline" ? 0.65 : 0.4}
                    strokeDasharray={seg.kind === "net" ? "2 1.5" : undefined}
                  />
                ))}
                {!courtLines.length && (
                  <polygon
                    points={localCorners.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")}
                    fill="none"
                    stroke="#ff2d78"
                    strokeWidth="0.7"
                    strokeDasharray="2 1.5"
                  />
                )}
              </svg>

              {/* Corner Drag Handles */}
              {!isLocked &&
                localCorners.map((pt, idx) => (
                  <button
                    key={CORNER_LABELS[idx]}
                    type="button"
                    className={`remote-corner-handle ${selectedCorner === idx ? "is-selected" : ""} ${quadValid ? "" : "is-invalid"}`}
                    style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                    aria-label={`Drag ${CORNER_LABELS[idx]} corner`}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      setSelectedCorner(idx as 0 | 1 | 2 | 3);
                      setDraggingIdx(idx);
                      isDraggingRef.current = true;
                    }}
                  >
                    <span>{CORNER_LABELS[idx]}</span>
                  </button>
                ))}

              <div className="remote-stage-badges">
                <span className={`ai-calib-pill ${isLocked ? "is-locked" : ""}`}>
                  {isLocked ? "Court Locked" : "Drag Corners"}
                </span>
                {hasVideoStream && <span className="remote-video-pill"><Radio size={11} /> LIVE</span>}
              </div>
            </section>

            {/* Precision Corner Nudge D-Pad */}
            <section className="remote-nudge-card" aria-label="Precision Court Line Nudge">
              <div className="remote-nudge-head">
                <div className="remote-corner-pills" role="group" aria-label="Select court corner">
                  {(["all", 0, 1, 2, 3] as const).map((c) => (
                    <button
                      key={String(c)}
                      type="button"
                      className={selectedCorner === c ? "active" : ""}
                      onClick={() => setSelectedCorner(c)}
                    >
                      {c === "all" ? "All" : CORNER_LABELS[c]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="remote-step-pill"
                  onClick={() => setCoarseStep((prev) => !prev)}
                >
                  {coarseStep ? "Fast 3%" : "Fine 1%"}
                </button>
              </div>

              <div className="remote-nudge-grid">
                <div className="remote-dpad" role="group" aria-label="Nudge direction pad">
                  <button type="button" className="dpad-up" onClick={() => handleNudge(0, -1)} aria-label="Nudge up" disabled={isLocked}>
                    <ArrowUp size={18} />
                  </button>
                  <button type="button" className="dpad-left" onClick={() => handleNudge(-1, 0)} aria-label="Nudge left" disabled={isLocked}>
                    <ArrowLeft size={18} />
                  </button>
                  <button type="button" className="dpad-center" onClick={handleResetBox} title="Reset court box">
                    <RotateCcw size={15} />
                  </button>
                  <button type="button" className="dpad-right" onClick={() => handleNudge(1, 0)} aria-label="Nudge right" disabled={isLocked}>
                    <ArrowRight size={18} />
                  </button>
                  <button type="button" className="dpad-down" onClick={() => handleNudge(0, 1)} aria-label="Nudge down" disabled={isLocked}>
                    <ArrowDown size={18} />
                  </button>
                </div>

                <div className="remote-lock-col">
                  <button
                    type="button"
                    className={`remote-lock-btn ${isLocked ? "is-locked" : ""}`}
                    onClick={toggleLock}
                  >
                    {isLocked ? <Unlock size={18} /> : <Lock size={18} />}
                    <strong>{isLocked ? "Unlock Court" : "Lock Court"}</strong>
                    <small>{isLocked ? "Lines locked for AI" : "Tap when aligned"}</small>
                  </button>
                  <button type="button" className="remote-reset-btn" onClick={handleResetBox}>
                    <RotateCcw size={14} /> Reset Box
                  </button>
                </div>
              </div>
            </section>

            {/* Remote AI Line-Tracking Controls */}
            <section className="remote-toggle-grid" aria-label="AI Line Tracking Controls">
              <button
                type="button"
                className={aiCameraActive ? "remote-toggle is-on" : "remote-toggle"}
                onClick={toggleAiCamera}
              >
                {aiCameraActive ? <Video size={16} /> : <VideoOff size={16} />}
                <span>AI Camera</span>
                <strong>{aiCameraActive ? "ON" : "OFF"}</strong>
              </button>
              <button
                type="button"
                className={autoScoreOn ? "remote-toggle is-on" : "remote-toggle"}
                onClick={toggleAutoScore}
              >
                <Sparkles size={16} />
                <span>AI Live Score</span>
                <strong>{autoScoreOn ? "ON" : "OFF"}</strong>
              </button>
              <button
                type="button"
                className={voiceCallsOn ? "remote-toggle is-on" : "remote-toggle"}
                onClick={toggleVoiceCalls}
              >
                {voiceCallsOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                <span>Voice Calls</span>
                <strong>{voiceCallsOn ? "ON" : "OFF"}</strong>
              </button>
              <button
                type="button"
                className={doublesOn ? "remote-toggle is-on" : "remote-toggle"}
                onClick={toggleDoubles}
              >
                <Radio size={16} />
                <span>Court Lines</span>
                <strong>{doublesOn ? "Doubles" : "Singles"}</strong>
              </button>
              <button
                type="button"
                className="remote-toggle is-wide"
                onClick={() => void sendCmd("swapSides", "Swapped Near/Far")}
              >
                <ArrowLeftRight size={16} />
                <span>Swap Near / Far Players</span>
              </button>
            </section>
          </>
        ) : (
          /* Apple Watch / Wrist Mode (220px–319px optimized, large hit targets) */
          <section className="remote-watch-deck" aria-label="Watch Remote Controls">
            <div className="remote-watch-quick-row">
              <button
                type="button"
                className={isLocked ? "is-on" : ""}
                onClick={toggleLock}
              >
                {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
                {isLocked ? "Locked" : "Lock"}
              </button>
              <button
                type="button"
                className={autoScoreOn ? "is-on" : ""}
                onClick={toggleAutoScore}
              >
                <Sparkles size={14} />
                {autoScoreOn ? "AI ON" : "AI OFF"}
              </button>
              <button
                type="button"
                className={showWatchNudge ? "is-on" : ""}
                onClick={() => setShowWatchNudge((prev) => !prev)}
              >
                Lines
              </button>
            </div>

            {showWatchNudge && (
              <div className="remote-watch-nudge">
                <div className="remote-corner-pills">
                  {(["all", 0, 1, 2, 3] as const).map((c) => (
                    <button
                      key={String(c)}
                      type="button"
                      className={selectedCorner === c ? "active" : ""}
                      onClick={() => setSelectedCorner(c)}
                    >
                      {c === "all" ? "All" : CORNER_LABELS[c]}
                    </button>
                  ))}
                </div>
                <div className="remote-watch-arrows">
                  <button type="button" onClick={() => handleNudge(-1, 0)} aria-label="Left" disabled={isLocked}><ArrowLeft size={16} /></button>
                  <button type="button" onClick={() => handleNudge(0, -1)} aria-label="Up" disabled={isLocked}><ArrowUp size={16} /></button>
                  <button type="button" onClick={() => handleNudge(0, 1)} aria-label="Down" disabled={isLocked}><ArrowDown size={16} /></button>
                  <button type="button" onClick={() => handleNudge(1, 0)} aria-label="Right" disabled={isLocked}><ArrowRight size={16} /></button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Quick Point & Override Deck (both modes) */}
        <section className="remote-score-deck" aria-label="Score and override actions">
          <div className="remote-score-buttons">
            <button type="button" className="is-point" onClick={() => void sendCmd("pointA", `Point ${compactNames[0]}`)}>
              <Plus size={18} />
              <span>Point</span>
              <strong>{compactNames[0]}</strong>
            </button>
            <button type="button" className="is-point is-opp" onClick={() => void sendCmd("pointB", `Point ${compactNames[1]}`)}>
              <Plus size={18} />
              <span>Point</span>
              <strong>{compactNames[1]}</strong>
            </button>
            <button type="button" className="is-ace" onClick={() => void sendCmd("aceA", `Ace ${compactNames[0]}`)}>
              <Zap size={16} />
              <span>Ace</span>
              <strong>{compactNames[0]}</strong>
            </button>
            <button type="button" className="is-ace" onClick={() => void sendCmd("aceB", `Ace ${compactNames[1]}`)}>
              <Zap size={16} />
              <span>Ace</span>
              <strong>{compactNames[1]}</strong>
            </button>
          </div>
          <div className="remote-utility-row">
            <button type="button" onClick={() => void sendCmd("flipLast", "Flip call")}>
              <Repeat size={15} /> Flip Call
            </button>
            <button type="button" onClick={() => void sendCmd("undo", "Undo")}>
              <RotateCcw size={15} /> Undo
            </button>
            <button type="button" className={confirmEnd ? "is-danger is-confirm" : "is-danger"} onClick={handleEndTap}>
              <Trophy size={15} /> {confirmEnd ? "Tap again" : "End"}
            </button>
          </div>
        </section>

        <footer className="remote-ctrl-status" role="status">{status}</footer>
      </div>
    </main>
  );
}
