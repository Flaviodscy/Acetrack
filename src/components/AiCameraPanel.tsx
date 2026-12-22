import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeftRight, Check, Film, Loader2, Sparkles, Video, X } from "lucide-react";
import { ColorMotionBallFinder, detectFrame, loadObjectDetector } from "../lib/aiVision";
import { saveClip, type ClipMeta } from "../lib/clipStore";
import { RallyTracker, type RallyEvent } from "../lib/rallyTracker";

type CameraPhase =
  | "requesting"
  | "denied"
  | "loading-model"
  | "tracking"
  | "ball-lost"
  | "ready-file"
  | "error";

type AiSettings = {
  netX: number;
  leftPlayer: 0 | 1;
};

type Suggestion = {
  suggestedWinner: 0 | 1;
  reason: string;
  crossings: number;
  durationMs: number;
};

type PendingClip = {
  blob: Blob;
  mimeType: string;
  durationMs: number;
};

const SETTINGS_KEY = "acetrack:ai-camera";
const MAX_TRAIL = 15;
const TARGET_INTERVAL_MS = 1000 / 15;

function readSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { netX: 0.5, leftPlayer: 0 };
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return {
      netX: typeof parsed.netX === "number" ? Math.max(0.3, Math.min(0.7, parsed.netX)) : 0.5,
      leftPlayer: parsed.leftPlayer === 1 ? 1 : 0
    };
  } catch {
    return { netX: 0.5, leftPlayer: 0 };
  }
}

function writeSettings(settings: AiSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = ["video/webm;codecs=vp9", "video/webm", "video/mp4"];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore probe errors
    }
  }
  return "";
}

export function AiCameraPanel({
  playerNames,
  matchId,
  scoreLabel,
  onConfirmPoint,
  onClipSaved,
  onClose
}: {
  playerNames: [string, string];
  matchId: string;
  scoreLabel: string;
  onConfirmPoint: (player: 0 | 1) => void;
  onClipSaved: (meta: ClipMeta) => void;
  onClose: () => void;
}) {
  const initialSettings = readSettings();
  const [phase, setPhase] = useState<CameraPhase>("requesting");
  const [statusNote, setStatusNote] = useState("Requesting camera access…");
  const [netX, setNetX] = useState(initialSettings.netX);
  const [leftPlayer, setLeftPlayer] = useState<0 | 1>(initialSettings.leftPlayer);
  const [suggestion, setSuggestion] = useState<Suggestion | undefined>();
  const [pendingClip, setPendingClip] = useState<PendingClip | undefined>();
  const [mode, setMode] = useState<"camera" | "file">("camera");
  const [fileError, setFileError] = useState("");
  const [ballCount, setBallCount] = useState(0);
  const [personCount, setPersonCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileUrlRef = useRef<string | undefined>(undefined);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const recorderMimeRef = useRef<string>("");
  const recordStopTimerRef = useRef<number | undefined>(undefined);
  const pendingClipPromiseRef = useRef<Promise<PendingClip | undefined> | undefined>(undefined);
  const rallyStartMsRef = useRef<number>(0);
  const rafRef = useRef<number | undefined>(undefined);
  const lastProcessRef = useRef<number>(0);
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const lastSeenBallRef = useRef<number>(0);
  const modelReadyRef = useRef<boolean>(false);
  const trackerRef = useRef<RallyTracker>(
    new RallyTracker({ netX: initialSettings.netX, leftPlayer: initialSettings.leftPlayer, playerNames })
  );
  const colorFinderRef = useRef<ColorMotionBallFinder>(new ColorMotionBallFinder());
  const netXRef = useRef(netX);
  const leftPlayerRef = useRef(leftPlayer);
  const playerNamesRef = useRef(playerNames);

  useEffect(() => {
    netXRef.current = netX;
    leftPlayerRef.current = leftPlayer;
    trackerRef.current.netX = netX;
    trackerRef.current.leftPlayer = leftPlayer;
    writeSettings({ netX, leftPlayer });
  }, [netX, leftPlayer]);

  useEffect(() => {
    playerNamesRef.current = playerNames;
    trackerRef.current.setPlayerNames(playerNames);
  }, [playerNames]);

  function clearStopTimer() {
    if (recordStopTimerRef.current !== undefined) {
      window.clearTimeout(recordStopTimerRef.current);
      recordStopTimerRef.current = undefined;
    }
  }

  function stopMediaRecorder(saveOnStop: boolean, durationMs = 0): Promise<PendingClip | undefined> {
    clearStopTimer();
    const rec = recorderRef.current;
    if (!rec) return Promise.resolve(undefined);
    recorderRef.current = null;
    if (!saveOnStop) {
      rec.ondataavailable = null;
      rec.onstop = null;
      try {
        if (rec.state !== "inactive") rec.stop();
      } catch {
        setIsRecording(false);
      }
      return Promise.resolve(undefined);
    }

    return new Promise<PendingClip | undefined>((resolve) => {
      rec.onstop = () => {
        const chunks = recorderChunksRef.current;
        recorderChunksRef.current = [];
        setIsRecording(false);
        if (chunks.length > 0) {
          const mimeType = recorderMimeRef.current || chunks[0].type || "video/webm";
          const blob = new Blob(chunks, { type: mimeType });
          const clip: PendingClip = { blob, mimeType, durationMs };
          setPendingClip(clip);
          resolve(clip);
        } else {
          resolve(undefined);
        }
      };
      try {
        if (rec.state !== "inactive") {
          rec.stop();
        } else {
          setIsRecording(false);
          resolve(undefined);
        }
      } catch {
        setIsRecording(false);
        resolve(undefined);
      }
    });
  }

  function startRecordingFromVideo() {
    if (typeof MediaRecorder === "undefined") return;
    if (recorderRef.current && recorderRef.current.state !== "inactive") return;

    let stream: MediaStream | null = streamRef.current;
    if (!stream && videoRef.current) {
      const maybeCapture = videoRef.current as HTMLVideoElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      try {
        stream = maybeCapture.captureStream?.() ?? maybeCapture.mozCaptureStream?.() ?? null;
      } catch {
        stream = null;
      }
    }
    if (!stream) return;

    const mimeType = pickSupportedMimeType();
    try {
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderChunksRef.current = [];
      recorderMimeRef.current = mimeType || recorder.mimeType || "video/webm";
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recorderChunksRef.current.push(event.data);
        }
      };
      recorder.start(250);
      recorderRef.current = recorder;
      rallyStartMsRef.current = performance.now();
      setIsRecording(true);
    } catch {
      // Skip recording if unsupported
    }
  }

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = undefined;
    }
  }

  function handleRallyEvents(events: RallyEvent[]) {
    for (const event of events) {
      if (event.type === "rallyStart") {
        startRecordingFromVideo();
      } else if (event.type === "rallyEnd") {
        setSuggestion({
          suggestedWinner: event.suggestedWinner,
          reason: event.reason,
          crossings: event.crossings,
          durationMs: event.durationMs
        });
        const capturedDuration = Math.max(event.durationMs, Math.round(performance.now() - rallyStartMsRef.current));
        clearStopTimer();
        pendingClipPromiseRef.current = new Promise<PendingClip | undefined>((resolve) => {
          recordStopTimerRef.current = window.setTimeout(() => {
            stopMediaRecorder(true, capturedDuration).then(resolve);
          }, 500);
        });
      }
    }
  }

  function drawOverlay(
    persons: Array<{ x: number; y: number; w: number; h: number }>,
    balls: Array<{ x: number; y: number; w: number; h: number; confidence: number }>
  ) {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const width = video.clientWidth || 320;
    const height = video.clientHeight || 180;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Dashed vertical net line
    const netPx = netXRef.current * width;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = "rgba(205, 234, 95, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(netPx, 0);
    ctx.lineTo(netPx, height);
    ctx.stroke();
    ctx.restore();

    // Side labels
    const leftName = playerNamesRef.current[leftPlayerRef.current];
    const rightName = playerNamesRef.current[leftPlayerRef.current === 0 ? 1 : 0];
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(18, 28, 12, 0.72)";
    ctx.fillRect(8, 8, Math.min(netPx - 14, ctx.measureText(leftName).width + 14), 20);
    ctx.fillRect(netPx + 8, 8, Math.min(width - netPx - 14, ctx.measureText(rightName).width + 14), 20);
    ctx.fillStyle = "#f4f9e2";
    ctx.fillText(leftName, 14, 22);
    ctx.fillText(rightName, netPx + 14, 22);

    // Person bounding boxes
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.lineWidth = 2;
    for (const person of persons) {
      ctx.strokeRect(person.x * width, person.y * height, person.w * width, person.h * height);
    }

    // Ball trail (last 15 positions)
    const trail = trailRef.current;
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i++) {
        const alpha = i / trail.length;
        ctx.strokeStyle = `rgba(205, 234, 95, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.5 + alpha * 3;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x * width, trail[i - 1].y * height);
        ctx.lineTo(trail[i].x * width, trail[i].y * height);
        ctx.stroke();
      }
    }

    // Current ball markers
    for (const ball of balls) {
      ctx.strokeStyle = "#cdea5f";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        (ball.x + ball.w / 2) * width,
        (ball.y + ball.h / 2) * height,
        Math.max(8, (ball.w * width) / 2),
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  }

  // Main detection loop
  useEffect(() => {
    let active = true;

    const tick = (now: number) => {
      if (!active) return;
      rafRef.current = window.requestAnimationFrame(tick);

      if (now - lastProcessRef.current < TARGET_INTERVAL_MS) return;
      lastProcessRef.current = now;

      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.paused) {
        drawOverlay([], []);
        return;
      }

      let persons: Array<{ x: number; y: number; w: number; h: number }> = [];
      let detectedBalls: Array<{ x: number; y: number; w: number; h: number; cx: number; cy: number; confidence: number }> = [];

      if (modelReadyRef.current) {
        try {
          const result = detectFrame(video, now);
          persons = result.persons;
          detectedBalls = result.balls;
        } catch {
          // Fall back to color/motion tracker if a frame errors
        }
      }

      let chosenBall: { x: number; y: number; confidence: number } | undefined;
      if (detectedBalls.length > 0) {
        chosenBall = {
          x: detectedBalls[0].cx,
          y: detectedBalls[0].cy,
          confidence: detectedBalls[0].confidence
        };
      } else {
        chosenBall = colorFinderRef.current.find(video);
        if (chosenBall) {
          detectedBalls = [{
            x: chosenBall.x - 0.015,
            y: chosenBall.y - 0.015,
            w: 0.03,
            h: 0.03,
            cx: chosenBall.x,
            cy: chosenBall.y,
            confidence: chosenBall.confidence
          }];
        }
      }

      if (chosenBall) {
        lastSeenBallRef.current = now;
        trailRef.current.push({ x: chosenBall.x, y: chosenBall.y });
        if (trailRef.current.length > MAX_TRAIL) {
          trailRef.current.shift();
        }
        setPhase((current) => (current === "ball-lost" ? "tracking" : current));
      } else if (lastSeenBallRef.current > 0 && now - lastSeenBallRef.current > 1800) {
        setPhase((current) => (current === "tracking" ? "ball-lost" : current));
      }

      setPersonCount(persons.length);
      setBallCount(chosenBall ? 1 : 0);

      const events = trackerRef.current.update({ t: now, ball: chosenBall });
      if (events.length > 0) {
        handleRallyEvents(events);
      }

      drawOverlay(persons, detectedBalls);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current !== undefined) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // Load MediaPipe model eagerly in background once panel opens
  useEffect(() => {
    let active = true;
    loadObjectDetector()
      .then(() => {
        if (!active) return;
        modelReadyRef.current = true;
        setPhase((current) => {
          if (current === "loading-model") return "tracking";
          return current;
        });
        setStatusNote((prev) =>
          prev.includes("Loading") ? "Model ready — tracking live" : prev
        );
      })
      .catch((error) => {
        if (!active) return;
        console.warn("MediaPipe detector unavailable; using color/motion fallback.", error);
        setStatusNote("Using fast color/motion ball tracker (AI model unavailable)");
        setPhase((current) => (current === "loading-model" ? "tracking" : current));
      });

    return () => {
      active = false;
    };
  }, []);

  // Start camera stream on mount when in camera mode
  useEffect(() => {
    if (mode !== "camera") return;
    let active = true;

    async function startCamera() {
      setPhase("requesting");
      setStatusNote("Requesting camera access…");

      if (!navigator.mediaDevices?.getUserMedia) {
        setPhase("denied");
        setStatusNote("Camera access is required. Use https or localhost and allow camera.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });

        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }

        if (modelReadyRef.current) {
          setPhase("tracking");
          setStatusNote("Tracking live");
        } else {
          setPhase("loading-model");
          setStatusNote("Loading AI vision model…");
        }
      } catch {
        if (!active) return;
        setPhase("denied");
        setStatusNote("Camera access is required. Use https or localhost and allow camera.");
      }
    }

    startCamera();
    return () => {
      active = false;
      stopMediaRecorder(false);
      stopCameraStream();
    };
  }, [mode]);

  // Final cleanup on unmount
  useEffect(() => {
    return () => {
      clearStopTimer();
      stopMediaRecorder(false);
      stopCameraStream();
    };
  }, []);

  function handleVideoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileError("");
    stopMediaRecorder(false);
    stopCameraStream();
    trackerRef.current.reset();
    colorFinderRef.current.reset();
    trailRef.current = [];
    setSuggestion(undefined);
    setPendingClip(undefined);

    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    setMode("file");
    setPhase("ready-file");
    setStatusNote(`Analyzing ${file.name}`);

    window.setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.srcObject = null;
        videoRef.current.src = url;
        videoRef.current.play().catch(() => {
          setFileError("Tap play on the video to start analysis.");
        });
      }
    }, 50);
  }

  async function confirmWinner(player: 0 | 1) {
    onConfirmPoint(player);

    const clipPromise = pendingClipPromiseRef.current;
    pendingClipPromiseRef.current = undefined;
    const clip = pendingClip ?? (clipPromise ? await clipPromise : undefined);

    setSuggestion(undefined);
    setPendingClip(undefined);
    trailRef.current = [];

    if (clip) {
      const meta: ClipMeta = {
        id: crypto.randomUUID(),
        matchId,
        createdAt: new Date().toISOString(),
        players: [...playerNames] as [string, string],
        winnerIndex: player,
        scoreLabel,
        durationMs: clip.durationMs,
        mimeType: clip.mimeType,
        source: "ai-camera"
      };
      try {
        await saveClip(meta, clip.blob);
        onClipSaved(meta);
      } catch (error) {
        console.warn("Could not save clip to IndexedDB.", error);
      }
    }
  }

  function dismissSuggestion() {
    pendingClipPromiseRef.current = undefined;
    setSuggestion(undefined);
    setPendingClip(undefined);
    trailRef.current = [];
  }

  const badgeText =
    phase === "tracking"
      ? "Tracking"
      : phase === "ball-lost"
        ? "Ball lost"
        : phase === "loading-model"
          ? "Loading model"
          : phase === "denied"
            ? "Camera blocked"
            : phase === "ready-file"
              ? "Video mode"
              : "Requesting";

  return (
    <article className="ai-camera-panel" aria-label="AI Camera Tracking">
      <header className="ai-camera-header">
        <div className="ai-camera-title">
          <Video size={18} />
          <strong>AI Camera</strong>
          <span className={`ai-camera-badge is-${phase}`}>
            {phase === "loading-model" && <Loader2 size={12} className="ai-spin" />}
            {badgeText}
          </span>
          {isRecording && <span className="ai-rec-dot" title="Recording point clip">REC</span>}
        </div>
        <button className="ai-camera-close" type="button" onClick={onClose} aria-label="Close AI Camera">
          <X size={18} />
        </button>
      </header>

      <div className="ai-camera-stage">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          controls={mode === "file"}
          className="ai-camera-video"
        />
        <canvas ref={canvasRef} className="ai-camera-overlay" />

        {phase === "denied" && (
          <div className="ai-camera-denied">
            <Video size={26} />
            <p>Camera access is required. Use https or localhost and allow camera.</p>
          </div>
        )}
      </div>

      {suggestion && (
        <div className="ai-suggestion-banner" role="status">
          <div className="ai-suggestion-head">
            <span className="ai-suggestion-pill"><Sparkles size={12} /> Suggestion</span>
            <p>
              AI suggests: point to <strong>{playerNames[suggestion.suggestedWinner]}</strong> · {suggestion.reason}
            </p>
          </div>
          <div className="ai-suggestion-actions">
            <button
              className="hero-action compact"
              type="button"
              onClick={() => confirmWinner(suggestion.suggestedWinner)}
            >
              <Check size={16} /> Confirm {playerNames[suggestion.suggestedWinner]}
            </button>
            <button
              className="ghost-button"
              type="button"
              onClick={() => confirmWinner(suggestion.suggestedWinner === 0 ? 1 : 0)}
            >
              {playerNames[suggestion.suggestedWinner === 0 ? 1 : 0]}
            </button>
            <button className="ghost-button" type="button" onClick={dismissSuggestion}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="ai-camera-controls">
        <div className="ai-camera-meta">
          <span>{statusNote}</span>
          <span>Players: {personCount} · Ball: {ballCount ? "Locked" : "Searching"}</span>
        </div>
        {fileError && <p className="ai-camera-error">{fileError}</p>}

        <label className="ai-net-slider">
          <span>Net line ({Math.round(netX * 100)}%)</span>
          <input
            type="range"
            min="0.3"
            max="0.7"
            step="0.01"
            value={netX}
            onChange={(event) => setNetX(Number(event.target.value))}
          />
        </label>

        <div className="ai-camera-buttons">
          <button
            className="ghost-button"
            type="button"
            onClick={() => setLeftPlayer((prev) => (prev === 0 ? 1 : 0))}
          >
            <ArrowLeftRight size={16} /> Swap sides
          </button>

          <label className="ghost-button ai-file-button">
            <Film size={16} /> Analyze a video file
            <input type="file" accept="video/*" onChange={handleVideoFile} hidden />
          </label>

          {mode === "file" && (
            <button
              className="ghost-button"
              type="button"
              onClick={() => {
                stopCameraStream();
                trackerRef.current.reset();
                colorFinderRef.current.reset();
                trailRef.current = [];
                setMode("camera");
              }}
            >
              <Video size={16} /> Use camera
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
