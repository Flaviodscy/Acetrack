import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowLeftRight,
  Check,
  Film,
  Loader2,
  Lock,
  RotateCcw,
  Sparkles,
  Unlock,
  Video,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import { ColorMotionBallFinder, detectFrame, loadObjectDetector } from "../lib/aiVision";
import { saveClip, type ClipBounceMeta, type ClipMeta } from "../lib/clipStore";
import {
  DEFAULT_COURT_CORNERS,
  getAllCourtLines,
  getCourtXBounds,
  isValidConvexQuad,
  ITF_COURT,
  projectCourtLines,
  solveCourtHomography,
  type ImagePoint
} from "../lib/courtHomography";
import { BounceRallyEngine, type WebBounceEvent } from "../lib/bounceRallyEngine";

type CameraPhase =
  | "requesting"
  | "denied"
  | "loading-model"
  | "tracking"
  | "ball-lost"
  | "ready-file"
  | "error";

type AiSettingsV2 = {
  corners: [ImagePoint, ImagePoint, ImagePoint, ImagePoint];
  farSidePlayer: 0 | 1;
  doubles: boolean;
  autoScore: boolean;
  voiceCalls: boolean;
};

type PointOutcomeBanner = {
  suggestedWinner: 0 | 1;
  autoScored: boolean;
  reason: string;
  endReason: string;
  shotCount: number;
  bounces: ClipBounceMeta[];
};

type PendingClip = {
  blob: Blob;
  mimeType: string;
  durationMs: number;
};

const SETTINGS_KEY = "acetrack:ai-camera-v2";
const MAX_TRAIL = 18;
const TARGET_INTERVAL_MS = 1000 / 15;
const CORNER_LABELS = ["FL", "FR", "NR", "NL"] as const;

function readSettings(defaultVoice: boolean): AiSettingsV2 {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        corners: [...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV2["corners"],
        farSidePlayer: 1,
        doubles: false,
        autoScore: false,
        voiceCalls: defaultVoice
      };
    }
    const parsed = JSON.parse(raw) as Partial<AiSettingsV2>;
    const validCorners =
      Array.isArray(parsed.corners) &&
      parsed.corners.length === 4 &&
      parsed.corners.every((p) => p && typeof p.x === "number" && typeof p.y === "number");

    return {
      corners: validCorners
        ? (parsed.corners as AiSettingsV2["corners"])
        : ([...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV2["corners"]),
      farSidePlayer: parsed.farSidePlayer === 0 ? 0 : 1,
      doubles: Boolean(parsed.doubles),
      autoScore: Boolean(parsed.autoScore),
      voiceCalls: typeof parsed.voiceCalls === "boolean" ? parsed.voiceCalls : defaultVoice
    };
  } catch {
    return {
      corners: [...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV2["corners"],
      farSidePlayer: 1,
      doubles: false,
      autoScore: false,
      voiceCalls: defaultVoice
    };
  }
}

function writeSettings(settings: AiSettingsV2) {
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

function speakLine(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    u.lang = "en-US";
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech errors
  }
}

function formatEndReason(reason: string): string {
  switch (reason) {
    case "out_bounce": return "Out";
    case "double_bounce": return "Double bounce";
    case "net_hit": return "Net";
    default: return "Rally end";
  }
}

export function AiCameraPanel({
  playerNames,
  matchId,
  scoreLabel,
  voiceEnabled = true,
  onConfirmPoint,
  onOverrideLastPoint,
  onUndoPoint,
  onClipSaved,
  onClose
}: {
  playerNames: [string, string];
  matchId: string;
  scoreLabel: string;
  voiceEnabled?: boolean;
  onConfirmPoint: (player: 0 | 1) => void;
  onOverrideLastPoint?: (player: 0 | 1) => void;
  onUndoPoint?: () => void;
  onClipSaved: (meta: ClipMeta) => void;
  onClose: () => void;
}) {
  const initial = readSettings(voiceEnabled);
  const [phase, setPhase] = useState<CameraPhase>("requesting");
  const [statusNote, setStatusNote] = useState("Requesting camera access…");
  const [corners, setCorners] = useState<AiSettingsV2["corners"]>(initial.corners);
  const [isLocked, setIsLocked] = useState(false);
  const [farSidePlayer, setFarSidePlayer] = useState<0 | 1>(initial.farSidePlayer);
  const [doubles, setDoubles] = useState(initial.doubles);
  const [autoScore, setAutoScore] = useState(initial.autoScore);
  const [voiceCalls, setVoiceCalls] = useState(initial.voiceCalls);
  const [outcome, setOutcome] = useState<PointOutcomeBanner | undefined>();
  const [pendingClip, setPendingClip] = useState<PendingClip | undefined>();
  const [recentBounces, setRecentBounces] = useState<WebBounceEvent[]>([]);
  const [lastCallBadge, setLastCallBadge] = useState<string>("");
  const [mode, setMode] = useState<"camera" | "file">("camera");
  const [fileError, setFileError] = useState("");
  const [ballCount, setBallCount] = useState(0);
  const [personCount, setPersonCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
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

  const engineRef = useRef<BounceRallyEngine>(
    new BounceRallyEngine({ farSidePlayer: initial.farSidePlayer, doubles: initial.doubles, playerNames })
  );
  const colorFinderRef = useRef<ColorMotionBallFinder>(new ColorMotionBallFinder());

  const cornersRef = useRef(corners);
  const doublesRef = useRef(doubles);
  const farSidePlayerRef = useRef(farSidePlayer);
  const autoScoreRef = useRef(autoScore);
  const voiceCallsRef = useRef(voiceCalls);
  const playerNamesRef = useRef(playerNames);
  const scoreLabelRef = useRef(scoreLabel);
  const recentBouncesRef = useRef<WebBounceEvent[]>([]);

  const quadIsValid = isValidConvexQuad(corners);

  useEffect(() => {
    cornersRef.current = corners;
    doublesRef.current = doubles;
    farSidePlayerRef.current = farSidePlayer;
    autoScoreRef.current = autoScore;
    voiceCallsRef.current = voiceCalls;
    engineRef.current.doubles = doubles;
    engineRef.current.farSidePlayer = farSidePlayer;
    writeSettings({ corners, farSidePlayer, doubles, autoScore, voiceCalls });
  }, [corners, farSidePlayer, doubles, autoScore, voiceCalls]);

  useEffect(() => {
    playerNamesRef.current = playerNames;
    engineRef.current.playerNames = playerNames;
  }, [playerNames]);

  useEffect(() => {
    scoreLabelRef.current = scoreLabel;
  }, [scoreLabel]);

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
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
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

  async function persistClip(
    winner: 0 | 1,
    metaDetails: { shotCount: number; endReason: string; bounces: ClipBounceMeta[]; startTimeMs?: number; endTimeMs?: number },
    clipPromise?: Promise<PendingClip | undefined>,
    directClip?: PendingClip
  ) {
    const clip = directClip ?? (clipPromise ? await clipPromise : undefined);
    if (!clip) return;
    const meta: ClipMeta = {
      id: crypto.randomUUID(),
      matchId,
      createdAt: new Date().toISOString(),
      players: [...playerNamesRef.current] as [string, string],
      winnerIndex: winner,
      scoreLabel: scoreLabelRef.current,
      durationMs: clip.durationMs,
      mimeType: clip.mimeType,
      source: "ai-camera",
      startTimeMs: metaDetails.startTimeMs,
      endTimeMs: metaDetails.endTimeMs,
      shotCount: metaDetails.shotCount,
      endReason: metaDetails.endReason,
      bounces: metaDetails.bounces
    };
    try {
      await saveClip(meta, clip.blob);
      onClipSaved(meta);
    } catch (error) {
      console.warn("Could not save clip to IndexedDB.", error);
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

    const activeCorners = cornersRef.current;
    const isValid = isValidConvexQuad(activeCorners);
    const lineColor = isValid ? "#cdea5f" : "#ff2d78";
    const homography = isValid ? solveCourtHomography(activeCorners, doublesRef.current) : undefined;

    if (homography) {
      const lines = projectCourtLines(homography, doublesRef.current);
      for (const seg of lines) {
        ctx.save();
        if (seg.kind === "net") {
          ctx.setLineDash([7, 6]);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
          ctx.lineWidth = 2.2;
        } else {
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = seg.kind === "baseline" || seg.kind === "singlesSideline" ? 2.2 : 1.4;
          ctx.globalAlpha = 0.85;
        }
        ctx.beginPath();
        ctx.moveTo(seg.start.x * width, seg.start.y * height);
        ctx.lineTo(seg.end.x * width, seg.end.y * height);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = "#ff2d78";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(activeCorners[0].x * width, activeCorners[0].y * height);
      for (let i = 1; i < 4; i++) {
        ctx.lineTo(activeCorners[i].x * width, activeCorners[i].y * height);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Far / Near player tags anchored to midpoint of far/near baselines
    const farName = playerNamesRef.current[farSidePlayerRef.current];
    const nearName = playerNamesRef.current[farSidePlayerRef.current === 0 ? 1 : 0];
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    const farX = ((activeCorners[0].x + activeCorners[1].x) * 0.5) * width;
    const farY = Math.max(18, ((activeCorners[0].y + activeCorners[1].y) * 0.5) * height - 10);
    const nearX = ((activeCorners[2].x + activeCorners[3].x) * 0.5) * width;
    const nearY = Math.min(height - 8, ((activeCorners[2].y + activeCorners[3].y) * 0.5) * height + 14);
    for (const [label, tx, ty] of [[`${farName} (Far)`, farX, farY], [`${nearName} (Near)`, nearX, nearY]] as const) {
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(18, 28, 12, 0.72)";
      ctx.fillRect(tx - tw / 2 - 6, ty - 12, tw + 12, 17);
      ctx.fillStyle = "#f4f9e2";
      ctx.fillText(label, tx - tw / 2, ty);
    }

    // Person boxes
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 1.6;
    for (const p of persons) {
      ctx.strokeRect(p.x * width, p.y * height, p.w * width, p.h * height);
    }

    // Ball trajectory trail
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

    // Current ball circle
    for (const ball of balls) {
      ctx.strokeStyle = "#cdea5f";
      ctx.lineWidth = 2.4;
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

    // Bounce markers (neon green = IN, hot pink = OUT)
    for (const bounce of recentBouncesRef.current.slice(-6)) {
      ctx.fillStyle = bounce.call.isIn ? "#cdea5f" : "#ff2d78";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bounce.imagePoint.x * width, bounce.imagePoint.y * height, 6.5, 0, Math.PI * 2);
      ctx.fill();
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
          // Fall back cleanly
        }
      }

      let chosenBall: { x: number; y: number; confidence: number } | undefined;
      if (detectedBalls.length > 0) {
        chosenBall = { x: detectedBalls[0].cx, y: detectedBalls[0].cy, confidence: detectedBalls[0].confidence };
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
        if (trailRef.current.length > MAX_TRAIL) trailRef.current.shift();
        setPhase((current) => (current === "ball-lost" ? "tracking" : current));
      } else if (lastSeenBallRef.current > 0 && now - lastSeenBallRef.current > 1800) {
        setPhase((current) => (current === "tracking" ? "ball-lost" : current));
      }

      setPersonCount(persons.length);
      setBallCount(chosenBall ? 1 : 0);

      const homography = solveCourtHomography(cornersRef.current, doublesRef.current);
      if (homography) {
        const events = engineRef.current.update({ t: now, ball: chosenBall }, homography);
        for (const event of events) {
          if (event.type === "rallyStart") {
            startRecordingFromVideo();
          } else if (event.type === "bounce") {
            const next = [...recentBouncesRef.current.slice(-7), event.bounce];
            recentBouncesRef.current = next;
            setRecentBounces(next);
            setLastCallBadge(event.bounce.call.isIn ? `IN · ${event.bounce.call.marginCm}cm` : `OUT · ${event.bounce.call.marginCm}cm`);
          } else if (event.type === "outCall") {
            if (voiceCallsRef.current) speakLine("Out!");
          } else if (event.type === "rallyEnd") {
            const bounceMeta: ClipBounceMeta[] = event.bounces.map((b) => ({
              courtX: b.courtPoint.x,
              courtY: b.courtPoint.y,
              isIn: b.call.isIn,
              marginCm: b.call.marginCm
            }));
            const capturedDuration = Math.max(
              Math.round(event.endTime - event.startTime),
              Math.round(performance.now() - rallyStartMsRef.current)
            );
            clearStopTimer();
            const promise = new Promise<PendingClip | undefined>((resolve) => {
              recordStopTimerRef.current = window.setTimeout(() => {
                stopMediaRecorder(true, capturedDuration).then(resolve);
              }, 500);
            });
            pendingClipPromiseRef.current = promise;

            const shouldAuto = autoScoreRef.current;
            if (shouldAuto) {
              onConfirmPoint(event.suggestedWinner);
              if (voiceCallsRef.current) {
                speakLine(`Point ${playerNamesRef.current[event.suggestedWinner]}`);
              }
              void persistClip(
                event.suggestedWinner,
                {
                  shotCount: event.shotCount,
                  endReason: event.endReason,
                  bounces: bounceMeta,
                  startTimeMs: Math.round(event.startTime),
                  endTimeMs: Math.round(event.endTime)
                },
                promise
              );
              pendingClipPromiseRef.current = undefined;
            }

            setOutcome({
              suggestedWinner: event.suggestedWinner,
              autoScored: shouldAuto,
              reason: event.reason,
              endReason: event.endReason,
              shotCount: event.shotCount,
              bounces: bounceMeta
            });
          }
        }
      }

      drawOverlay(persons, detectedBalls);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current !== undefined) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Load MediaPipe model eagerly in background
  useEffect(() => {
    let active = true;
    loadObjectDetector()
      .then(() => {
        if (!active) return;
        modelReadyRef.current = true;
        setPhase((current) => (current === "loading-model" ? "tracking" : current));
        setStatusNote((prev) => (prev.includes("Loading") ? "Model ready — tracking live" : prev));
      })
      .catch(() => {
        if (!active) return;
        setStatusNote("Using fast HSV+motion ball tracker");
        setPhase((current) => (current === "loading-model" ? "tracking" : current));
      });
    return () => {
      active = false;
    };
  }, []);

  // Start rear camera stream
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
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
        setPhase(modelReadyRef.current ? "tracking" : "loading-model");
        setStatusNote(modelReadyRef.current ? "Tracking live" : "Loading AI vision model…");
      } catch {
        if (!active) return;
        setPhase("denied");
        setStatusNote("Camera access is required. Use https or localhost and allow camera.");
      }
    }

    startCamera();
    return () => {
      active = false;
      void stopMediaRecorder(false);
      stopCameraStream();
    };
  }, [mode]);

  useEffect(() => {
    return () => {
      clearStopTimer();
      void stopMediaRecorder(false);
      stopCameraStream();
    };
  }, []);

  function updateCornerFromPointer(index: number, event: ReactPointerEvent<HTMLElement>) {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const nx = Math.max(0.06, Math.min(0.94, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0.06, Math.min(0.92, (event.clientY - rect.top) / rect.height));
    setCorners((prev) => {
      const next = prev.map((p) => ({ ...p })) as AiSettingsV2["corners"];
      next[index] = { x: nx, y: ny };
      return next;
    });
  }

  function handleVideoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileError("");
    void stopMediaRecorder(false);
    stopCameraStream();
    engineRef.current.reset();
    colorFinderRef.current.reset();
    trailRef.current = [];
    recentBouncesRef.current = [];
    setRecentBounces([]);
    setOutcome(undefined);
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

  async function confirmSuggestion(player: 0 | 1) {
    if (!outcome) return;
    onConfirmPoint(player);
    if (voiceCalls) speakLine(`Point ${playerNames[player]}`);
    const clipPromise = pendingClipPromiseRef.current;
    pendingClipPromiseRef.current = undefined;
    await persistClip(
      player,
      { shotCount: outcome.shotCount, endReason: outcome.endReason, bounces: outcome.bounces },
      clipPromise,
      pendingClip
    );
    setOutcome(undefined);
    setPendingClip(undefined);
    trailRef.current = [];
  }

  function flipAutoScored(other: 0 | 1) {
    if (onOverrideLastPoint) {
      onOverrideLastPoint(other);
    } else if (onUndoPoint) {
      onUndoPoint();
      onConfirmPoint(other);
    }
    setOutcome(undefined);
    setPendingClip(undefined);
  }

  function dismissOutcome() {
    pendingClipPromiseRef.current = undefined;
    setOutcome(undefined);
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
          <span className={`ai-calib-pill ${quadIsValid ? "is-locked" : "is-invalid"}`}>
            {quadIsValid ? (isLocked ? "Court Locked" : "Court Aligned") : "Align Box"}
          </span>
          {isRecording && <span className="ai-rec-dot" title="Recording point clip">REC</span>}
        </div>
        <button className="ai-camera-close" type="button" onClick={onClose} aria-label="Close AI Camera">
          <X size={18} />
        </button>
      </header>

      <div
        ref={stageRef}
        className="ai-camera-stage"
        onPointerMove={(event) => {
          if (draggingCorner !== null) updateCornerFromPointer(draggingCorner, event);
        }}
        onPointerUp={() => setDraggingCorner(null)}
        onPointerCancel={() => setDraggingCorner(null)}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          controls={mode === "file"}
          className="ai-camera-video"
        />
        <canvas ref={canvasRef} className="ai-camera-overlay" />

        {!isLocked &&
          corners.map((corner, idx) => (
            <button
              key={CORNER_LABELS[idx]}
              type="button"
              className={`ai-corner-handle ${quadIsValid ? "is-valid" : "is-invalid"}`}
              style={{ left: `${corner.x * 100}%`, top: `${corner.y * 100}%` }}
              aria-label={`Drag ${CORNER_LABELS[idx]} court corner`}
              onPointerDown={(event) => {
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                setDraggingCorner(idx);
              }}
            >
              <span>{CORNER_LABELS[idx]}</span>
            </button>
          ))}

        {phase === "denied" && (
          <div className="ai-camera-denied">
            <Video size={26} />
            <p>Camera access is required. Use https or localhost and allow camera.</p>
          </div>
        )}
      </div>

      {outcome && (
        <div className={`ai-suggestion-banner ${outcome.autoScored ? "is-auto" : ""}`} role="status">
          <div className="ai-suggestion-head">
            <span className="ai-suggestion-pill">
              <Sparkles size={12} /> {outcome.autoScored ? "Auto-Scored" : "Suggestion"}
            </span>
            <p>
              {outcome.autoScored ? "Point awarded to" : "AI suggests: point to"}{" "}
              <strong>{playerNames[outcome.suggestedWinner]}</strong> ({formatEndReason(outcome.endReason)}) ·{" "}
              {outcome.shotCount} shot{outcome.shotCount === 1 ? "" : "s"}
            </p>
          </div>
          <div className="ai-suggestion-actions">
            {outcome.autoScored ? (
              <>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => flipAutoScored(outcome.suggestedWinner === 0 ? 1 : 0)}
                >
                  Flip to {playerNames[outcome.suggestedWinner === 0 ? 1 : 0]}
                </button>
                {onUndoPoint && (
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      onUndoPoint();
                      dismissOutcome();
                    }}
                  >
                    Undo
                  </button>
                )}
                <button className="hero-action compact" type="button" onClick={dismissOutcome}>
                  OK
                </button>
              </>
            ) : (
              <>
                <button
                  className="hero-action compact"
                  type="button"
                  onClick={() => confirmSuggestion(outcome.suggestedWinner)}
                >
                  <Check size={16} /> Confirm {playerNames[outcome.suggestedWinner]}
                </button>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => confirmSuggestion(outcome.suggestedWinner === 0 ? 1 : 0)}
                >
                  {playerNames[outcome.suggestedWinner === 0 ? 1 : 0]}
                </button>
                <button className="ghost-button" type="button" onClick={dismissOutcome}>
                  Dismiss
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="ai-cv-lower-grid">
        <div className="ai-camera-controls">
          <div className="ai-camera-meta">
            <span>{statusNote}</span>
            <span>Players: {personCount} · Ball: {ballCount ? "Locked" : "Searching"}</span>
          </div>
          {fileError && <p className="ai-camera-error">{fileError}</p>}

          <div className="ai-camera-buttons">
            <button
              className={`ghost-button ${isLocked ? "ai-btn-active" : ""}`}
              type="button"
              disabled={!quadIsValid && !isLocked}
              onClick={() => setIsLocked((prev) => !prev)}
            >
              {isLocked ? <Unlock size={15} /> : <Lock size={15} />}
              {isLocked ? "Calibrate Court" : "Lock Court"}
            </button>

            <button
              className="ghost-button"
              type="button"
              onClick={() => {
                setCorners([...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV2["corners"]);
                setIsLocked(false);
              }}
            >
              <RotateCcw size={15} /> Reset Box
            </button>

            <button
              className="ghost-button"
              type="button"
              onClick={() => setFarSidePlayer((prev) => (prev === 0 ? 1 : 0))}
            >
              <ArrowLeftRight size={15} /> Swap Near/Far
            </button>

            <button
              className={`ghost-button ${doubles ? "ai-btn-active" : ""}`}
              type="button"
              onClick={() => setDoubles((prev) => !prev)}
            >
              {doubles ? "Doubles" : "Singles"}
            </button>

            <button
              className={`ghost-button ${autoScore ? "ai-btn-active" : ""}`}
              type="button"
              onClick={() => setAutoScore((prev) => !prev)}
            >
              Auto-Score: {autoScore ? "ON" : "OFF"}
            </button>

            <button
              className={`ghost-button ${voiceCalls ? "ai-btn-active" : ""}`}
              type="button"
              onClick={() => setVoiceCalls((prev) => !prev)}
            >
              {voiceCalls ? <Volume2 size={15} /> : <VolumeX size={15} />}
              Voice Calls
            </button>

            <label className="ghost-button ai-file-button">
              <Film size={15} /> Analyze a video file
              <input type="file" accept="video/*" onChange={handleVideoFile} hidden />
            </label>

            {mode === "file" && (
              <button
                className="ghost-button"
                type="button"
                onClick={() => {
                  stopCameraStream();
                  engineRef.current.reset();
                  colorFinderRef.current.reset();
                  trailRef.current = [];
                  setMode("camera");
                }}
              >
                <Video size={15} /> Use camera
              </button>
            )}
          </div>
        </div>

        <CourtBounceMinimap bounces={recentBounces} doubles={doubles} lastCallBadge={lastCallBadge} />
      </div>
    </article>
  );
}

function CourtBounceMinimap({
  bounces,
  doubles,
  lastCallBadge
}: {
  bounces: WebBounceEvent[];
  doubles: boolean;
  lastCallBadge: string;
}) {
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
    <div className="ai-minimap-card">
      <div className="ai-minimap-head">
        <strong>Bounce map</strong>
        {lastCallBadge && (
          <span className={lastCallBadge.startsWith("OUT") ? "ai-call-chip is-out" : "ai-call-chip is-in"}>
            {lastCallBadge}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="ai-minimap-svg" aria-label="2D Court Bounce Map">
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
            cx={Math.max(4, Math.min(svgW - 4, mapX(b.courtPoint.x)))}
            cy={Math.max(4, Math.min(svgH - 4, mapY(b.courtPoint.y)))}
            r="4.2"
            fill={b.call.isIn ? "#cdea5f" : "#ff2d78"}
            stroke="#fff"
            strokeWidth="1.2"
          />
        ))}
      </svg>
    </div>
  );
}
