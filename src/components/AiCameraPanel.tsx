import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent
} from "react";
import {
  ArrowLeftRight,
  Camera,
  Check,
  Film,
  Link2,
  Loader2,
  Lock,
  Radio,
  RotateCcw,
  Sparkles,
  Unlock,
  Video,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import { ColorMotionBallFinder, detectFrame, loadObjectDetector, type VisionFrameSource } from "../lib/aiVision";
import { recordAiFeedbackSample } from "../lib/aiFeedbackStore";
import { saveClip, type ClipBounceMeta, type ClipMeta } from "../lib/clipStore";
import { safeRandomId } from "../lib/safeId";
import type { LiveAiTelemetry } from "../backend/liveBroadcastRepository";
import {
  applyCornerNudge,
  clampCornerValue,
  type MatchRemoteCommand
} from "../backend/matchRemoteRepository";
import {
  DEFAULT_COURT_CORNERS,
  getAllCourtLines,
  getCourtXBounds,
  imageToCourt,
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
  | "connecting-stream"
  | "streaming"
  | "error";

type SourceMode = "camera" | "stream" | "file";

type AiSettingsV3 = {
  corners: [ImagePoint, ImagePoint, ImagePoint, ImagePoint];
  farSidePlayer: 0 | 1;
  doubles: boolean;
  autoScore: boolean;
  voiceCalls: boolean;
  streamUrl: string;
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

type CameraDeviceOption = {
  deviceId: string;
  label: string;
};

const SETTINGS_KEY = "acetrack:ai-camera-v3";
const MAX_TRAIL = 18;
const TARGET_INTERVAL_MS = 1000 / 15;
const CORNER_LABELS = ["FL", "FR", "NR", "NL"] as const;

function readSettings(defaultVoice: boolean): AiSettingsV3 {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        corners: [...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV3["corners"],
        farSidePlayer: 1,
        doubles: false,
        autoScore: true,
        voiceCalls: defaultVoice,
        streamUrl: ""
      };
    }
    const parsed = JSON.parse(raw) as Partial<AiSettingsV3>;
    const validCorners =
      Array.isArray(parsed.corners) &&
      parsed.corners.length === 4 &&
      parsed.corners.every((p) => p && typeof p.x === "number" && typeof p.y === "number");

    return {
      corners: validCorners
        ? (parsed.corners as AiSettingsV3["corners"])
        : ([...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV3["corners"]),
      farSidePlayer: parsed.farSidePlayer === 0 ? 0 : 1,
      doubles: Boolean(parsed.doubles),
      autoScore: typeof parsed.autoScore === "boolean" ? parsed.autoScore : true,
      voiceCalls: typeof parsed.voiceCalls === "boolean" ? parsed.voiceCalls : defaultVoice,
      streamUrl: typeof parsed.streamUrl === "string" ? parsed.streamUrl : ""
    };
  } catch {
    return {
      corners: [...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV3["corners"],
      farSidePlayer: 1,
      doubles: false,
      autoScore: true,
      voiceCalls: defaultVoice,
      streamUrl: ""
    };
  }
}

function writeSettings(settings: AiSettingsV3) {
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
    case "out_bounce":
      return "Out";
    case "double_bounce":
      return "Double bounce";
    case "net_hit":
      return "Net";
    default:
      return "Rally end";
  }
}

function looksLikeMjpegUrl(url: string): boolean {
  return /(\.mjpg|\.mjpeg|\/mjpeg|\/mjpg|action=stream|:8080\/video|\/video\.cgi)/i.test(url);
}

function looksLikeHlsUrl(url: string): boolean {
  return /\.m3u8(\?|$)/i.test(url);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function AiCameraPanel({
  playerNames,
  matchId,
  scoreLabel,
  pointDisplay,
  voiceEnabled = true,
  allowAutoScore = true,
  onConfirmPoint,
  onOverrideLastPoint,
  onUndoPoint,
  onClipSaved,
  onTelemetryChange,
  onBroadcastStreamChange,
  remoteCommandEvent,
  onClose
}: {
  playerNames: [string, string];
  matchId: string;
  scoreLabel: string;
  pointDisplay?: [string, string];
  voiceEnabled?: boolean;
  allowAutoScore?: boolean;
  onConfirmPoint: (player: 0 | 1) => void;
  onOverrideLastPoint?: (player: 0 | 1) => void;
  onUndoPoint?: () => void;
  onClipSaved: (meta: ClipMeta) => void;
  onTelemetryChange?: (telemetry: LiveAiTelemetry) => void;
  onBroadcastStreamChange?: (stream: MediaStream | null, externalUrl?: string) => void;
  remoteCommandEvent?: { seq: number; command: MatchRemoteCommand };
  onClose: () => void;
}) {
  const initial = readSettings(voiceEnabled);
  const [phase, setPhase] = useState<CameraPhase>("requesting");
  const [statusNote, setStatusNote] = useState("Requesting camera access…");
  const [corners, setCorners] = useState<AiSettingsV3["corners"]>(initial.corners);
  const [isLocked, setIsLocked] = useState(false);
  const [farSidePlayer, setFarSidePlayer] = useState<0 | 1>(initial.farSidePlayer);
  const [doubles, setDoubles] = useState(initial.doubles);
  const [autoScore, setAutoScore] = useState(initial.autoScore);
  const effectiveAutoScore = allowAutoScore && autoScore;
  const [voiceCalls, setVoiceCalls] = useState(initial.voiceCalls);
  const [streamUrlInput, setStreamUrlInput] = useState(initial.streamUrl);
  const [activeStreamUrl, setActiveStreamUrl] = useState("");
  const [isMjpegStream, setIsMjpegStream] = useState(false);
  const [corsNotice, setCorsNotice] = useState("");
  const [cameraDevices, setCameraDevices] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [outcome, setOutcome] = useState<PointOutcomeBanner | undefined>();
  const [pendingClip, setPendingClip] = useState<PendingClip | undefined>();
  const [recentBounces, setRecentBounces] = useState<WebBounceEvent[]>([]);
  const [lastCallBadge, setLastCallBadge] = useState<string>("");
  const [liveShotCount, setLiveShotCount] = useState(0);
  const [liveSpeedKmh, setLiveSpeedKmh] = useState(0);
  const [mode, setMode] = useState<SourceMode>("camera");
  const [fileError, setFileError] = useState("");
  const [ballCount, setBallCount] = useState(0);
  const [personCount, setPersonCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mjpegImgRef = useRef<HTMLImageElement | null>(null);
  const mjpegBufferCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const broadcastCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const broadcastStreamRef = useRef<MediaStream | null>(null);
  const onBroadcastStreamChangeRef = useRef(onBroadcastStreamChange);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);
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
  const prevCourtPosRef = useRef<{ x: number; y: number; t: number } | undefined>(undefined);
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
  const pointDisplayRef = useRef(pointDisplay);
  const modeRef = useRef<SourceMode>(mode);
  const isMjpegRef = useRef(isMjpegStream);
  const liveShotCountRef = useRef(0);
  const liveSpeedKmhRef = useRef(0);
  const lastCallBadgeRef = useRef("");
  const recentBouncesRef = useRef<WebBounceEvent[]>([]);
  const lastRemoteSeqRef = useRef(0);

  const quadIsValid = isValidConvexQuad(corners);

  useEffect(() => {
    cornersRef.current = corners;
    doublesRef.current = doubles;
    farSidePlayerRef.current = farSidePlayer;
    autoScoreRef.current = effectiveAutoScore;
    voiceCallsRef.current = voiceCalls;
    engineRef.current.doubles = doubles;
    engineRef.current.farSidePlayer = farSidePlayer;
    writeSettings({
      corners,
      farSidePlayer,
      doubles,
      autoScore,
      voiceCalls,
      streamUrl: streamUrlInput
    });
  }, [corners, farSidePlayer, doubles, autoScore, effectiveAutoScore, voiceCalls, streamUrlInput]);

  useEffect(() => {
    playerNamesRef.current = playerNames;
    engineRef.current.playerNames = playerNames;
  }, [playerNames]);

  useEffect(() => {
    scoreLabelRef.current = scoreLabel;
    pointDisplayRef.current = pointDisplay;
  }, [scoreLabel, pointDisplay]);

  useEffect(() => {
    modeRef.current = mode;
    isMjpegRef.current = isMjpegStream;
  }, [mode, isMjpegStream]);

  useEffect(() => {
    const roundedCorners = corners.map((pt) => ({
      x: Math.round(pt.x * 1000) / 1000,
      y: Math.round(pt.y * 1000) / 1000
    })) as [ImagePoint, ImagePoint, ImagePoint, ImagePoint];
    onTelemetryChange?.({
      active: true,
      autoScore: effectiveAutoScore,
      doubles,
      sourceMode: mode,
      lastCall: lastCallBadge || undefined,
      shotCount: liveShotCount,
      speedKmh: liveSpeedKmh || undefined,
      bounces: recentBounces.slice(-8).map((b) => ({
        courtX: b.courtPoint.x,
        courtY: b.courtPoint.y,
        isIn: b.call.isIn,
        marginCm: b.call.marginCm
      })),
      corners: roundedCorners,
      isLocked,
      farSidePlayer,
      voiceCalls,
      cameraPhase: phase
    });
  }, [effectiveAutoScore, doubles, mode, lastCallBadge, liveShotCount, liveSpeedKmh, recentBounces, corners, isLocked, farSidePlayer, voiceCalls, phase]);

  // Execute remote line-tracking and calibration commands from Phone B / Apple Watch
  useEffect(() => {
    if (!remoteCommandEvent || remoteCommandEvent.seq === lastRemoteSeqRef.current) return;
    lastRemoteSeqRef.current = remoteCommandEvent.seq;
    const cmd = remoteCommandEvent.command;
    switch (cmd.type) {
      case "setAutoScore":
        if (allowAutoScore) {
          setAutoScore(Boolean(cmd.payload?.enabled));
          setStatusNote(`Remote: AI Live Score ${cmd.payload?.enabled ? "ON" : "OFF"}`);
        }
        break;
      case "setVoiceCalls":
        setVoiceCalls(Boolean(cmd.payload?.enabled));
        setStatusNote(`Remote: Voice Calls ${cmd.payload?.enabled ? "ON" : "OFF"}`);
        break;
      case "setDoubles":
        setDoubles(Boolean(cmd.payload?.enabled));
        setStatusNote(`Remote: ${cmd.payload?.enabled ? "Doubles" : "Singles"} court lines`);
        break;
      case "swapSides":
        setFarSidePlayer((prev) => (prev === 0 ? 1 : 0));
        setStatusNote("Remote: Swapped near / far player sides");
        break;
      case "setLocked":
        setIsLocked(Boolean(cmd.payload?.enabled));
        setStatusNote(cmd.payload?.enabled ? "Remote: Court locked" : "Remote: Court unlocked for calibration");
        break;
      case "resetCorners": {
        const next = DEFAULT_COURT_CORNERS.map((p) => ({ ...p })) as AiSettingsV3["corners"];
        cornersRef.current = next;
        setCorners(next);
        setIsLocked(false);
        setStatusNote("Remote: Reset court calibration box");
        break;
      }
      case "setCorners": {
        const incoming = cmd.payload?.corners;
        if (Array.isArray(incoming) && incoming.length === 4) {
          const next = incoming.map((p) => ({
            x: clampCornerValue(p.x),
            y: clampCornerValue(p.y)
          })) as AiSettingsV3["corners"];
          cornersRef.current = next;
          setCorners(next);
          setStatusNote("Remote: Court corners updated");
        }
        break;
      }
      case "nudgeCorner": {
        const next = applyCornerNudge(
          cornersRef.current,
          cmd.payload?.cornerIndex ?? "all",
          Number(cmd.payload?.dx ?? 0),
          Number(cmd.payload?.dy ?? 0)
        ) as AiSettingsV3["corners"];
        cornersRef.current = next;
        setCorners(next);
        const label = cmd.payload?.cornerIndex === "all" || cmd.payload?.cornerIndex === undefined
          ? "box"
          : CORNER_LABELS[cmd.payload.cornerIndex];
        setStatusNote(`Remote: Nudged ${label}`);
        break;
      }
      default:
        break;
    }
  }, [remoteCommandEvent, allowAutoScore]);

  // Redraw court overlay immediately whenever calibration settings change
  useEffect(() => {
    drawOverlay([], []);
  }, [corners, isLocked, doubles, farSidePlayer]);

  useEffect(() => {
    onBroadcastStreamChangeRef.current = onBroadcastStreamChange;
  }, [onBroadcastStreamChange]);

  useEffect(() => {
    return () => {
      onTelemetryChange?.({
        active: false,
        autoScore: autoScoreRef.current
      });
      broadcastStreamRef.current?.getTracks().forEach((t) => t.stop());
      broadcastStreamRef.current = null;
      onBroadcastStreamChangeRef.current?.(null, undefined);
    };
  }, []);

  function clearStopTimer() {
    if (recordStopTimerRef.current !== undefined) {
      window.clearTimeout(recordStopTimerRef.current);
      recordStopTimerRef.current = undefined;
    }
  }

  function destroyHls() {
    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {
        // Ignore HLS cleanup errors
      }
      hlsRef.current = null;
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
    if (!stream && isMjpegRef.current && mjpegBufferCanvasRef.current) {
      try {
        stream = mjpegBufferCanvasRef.current.captureStream?.(15) ?? null;
      } catch {
        stream = null;
      }
    }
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
      // Skip recording if stream is cross-origin tainted or unsupported
    }
  }

  function stopCameraStream() {
    destroyHls();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (broadcastStreamRef.current) {
      broadcastStreamRef.current.getTracks().forEach((track) => track.stop());
      broadcastStreamRef.current = null;
    }
    onBroadcastStreamChangeRef.current?.(null, undefined);
    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = undefined;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function resetTrackingState() {
    engineRef.current.reset();
    colorFinderRef.current.reset();
    trailRef.current = [];
    recentBouncesRef.current = [];
    prevCourtPosRef.current = undefined;
    liveShotCountRef.current = 0;
    liveSpeedKmhRef.current = 0;
    lastCallBadgeRef.current = "";
    setRecentBounces([]);
    setLastCallBadge("");
    setLiveShotCount(0);
    setLiveSpeedKmh(0);
    setOutcome(undefined);
    setPendingClip(undefined);
    setCorsNotice("");
  }

  async function persistClip(
    winner: 0 | 1,
    metaDetails: {
      shotCount: number;
      endReason: string;
      bounces: ClipBounceMeta[];
      startTimeMs?: number;
      endTimeMs?: number;
    },
    clipPromise?: Promise<PendingClip | undefined>,
    directClip?: PendingClip
  ) {
    const clip = directClip ?? (clipPromise ? await clipPromise : undefined);
    if (!clip) return;
    const meta: ClipMeta = {
      id: safeRandomId(),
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
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const width = stage.clientWidth || 320;
    const height = stage.clientHeight || 180;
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
    const farX = (activeCorners[0].x + activeCorners[1].x) * 0.5 * width;
    const farY = Math.max(44, (activeCorners[0].y + activeCorners[1].y) * 0.5 * height - 10);
    const nearX = (activeCorners[2].x + activeCorners[3].x) * 0.5 * width;
    const nearY = Math.min(height - 8, (activeCorners[2].y + activeCorners[3].y) * 0.5 * height + 14);
    for (const [label, tx, ty] of [
      [`${farName} (Far)`, farX, farY],
      [`${nearName} (Near)`, nearX, nearY]
    ] as const) {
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

    // On-Video Broadcast AI Live Score HUD (top-left)
    const pts = pointDisplayRef.current ? `${pointDisplayRef.current[0]}–${pointDisplayRef.current[1]}` : scoreLabelRef.current;
    const hudLine1 = `${autoScoreRef.current ? "AI LIVE SCORE · ON" : "AI LINE ASSIST"}  |  ${pts}`;
    const hudParts = [`Shots: ${liveShotCountRef.current}`];
    if (liveSpeedKmhRef.current > 0) hudParts.push(`${liveSpeedKmhRef.current} km/h`);
    const hudLine2 = `${playerNamesRef.current[0]} vs ${playerNamesRef.current[1]} · ${hudParts.join(" · ")}`;

    ctx.save();
    ctx.font = "800 10.5px system-ui, -apple-system, sans-serif";
    const w1 = ctx.measureText(hudLine1).width;
    ctx.font = "600 10px system-ui, -apple-system, sans-serif";
    const w2 = ctx.measureText(hudLine2).width;
    const hudW = Math.min(width - 20, Math.max(w1, w2) + 22);
    ctx.fillStyle = "rgba(14, 21, 10, 0.82)";
    ctx.strokeStyle = autoScoreRef.current ? "rgba(205, 234, 95, 0.85)" : "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.2;
    drawRoundedRectPath(ctx, 10, 10, hudW, 36, 9);
    ctx.fill();
    ctx.stroke();

    ctx.font = "800 10.5px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = autoScoreRef.current ? "#cdea5f" : "#ffffff";
    ctx.fillText(hudLine1, 18, 24);

    ctx.font = "600 10px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(244, 249, 226, 0.9)";
    ctx.fillText(hudLine2, 18, 38);

    // Latest IN / OUT Hawk-Eye Call Badge (top-right)
    const callText = lastCallBadgeRef.current;
    if (callText) {
      const isOut = callText.startsWith("OUT");
      ctx.font = "900 11px system-ui, -apple-system, sans-serif";
      const cw = ctx.measureText(callText).width + 18;
      const cx = Math.max(10 + hudW + 6, width - cw - 10);
      if (cx + cw <= width - 4) {
        ctx.fillStyle = isOut ? "#ff2d78" : "#cdea5f";
        drawRoundedRectPath(ctx, cx, 10, cw, 24, 999);
        ctx.fill();
        ctx.fillStyle = isOut ? "#ffffff" : "#142009";
        ctx.fillText(callText, cx + 9, 26);
      }
    }
    ctx.restore();
  }

  function pushCompositedBroadcastFrame(frameSource: VisionFrameSource, externalUrl?: string) {
    const overlay = canvasRef.current;
    if (!overlay) return;
    if (!broadcastCanvasRef.current) {
      broadcastCanvasRef.current = document.createElement("canvas");
    }
    const bc = broadcastCanvasRef.current;
    const srcW = frameSource instanceof HTMLVideoElement ? frameSource.videoWidth : frameSource.width;
    const srcH = frameSource instanceof HTMLVideoElement ? frameSource.videoHeight : frameSource.height;
    if (!srcW || !srcH) return;

    const targetW = Math.min(854, srcW);
    const targetH = Math.max(1, Math.round((srcH / srcW) * targetW));
    if (bc.width !== targetW || bc.height !== targetH) {
      bc.width = targetW;
      bc.height = targetH;
    }
    const bctx = bc.getContext("2d");
    if (!bctx) return;

    try {
      bctx.drawImage(frameSource, 0, 0, targetW, targetH);
      bctx.drawImage(overlay, 0, 0, targetW, targetH);
      if (!broadcastStreamRef.current && typeof bc.captureStream === "function") {
        const captured = bc.captureStream(15);
        broadcastStreamRef.current = captured;
        onBroadcastStreamChangeRef.current?.(captured, externalUrl);
      }
    } catch {
      // Tainted cross-origin stream: fall back to raw stream or externalUrl
      if (streamRef.current && !broadcastStreamRef.current) {
        onBroadcastStreamChangeRef.current?.(streamRef.current, externalUrl);
      } else if (externalUrl) {
        onBroadcastStreamChangeRef.current?.(null, externalUrl);
      }
    }
  }

  function resolveActiveFrameSource(): VisionFrameSource | undefined {
    if (isMjpegRef.current) {
      const img = mjpegImgRef.current;
      if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) {
        return undefined;
      }
      if (!mjpegBufferCanvasRef.current) {
        mjpegBufferCanvasRef.current = document.createElement("canvas");
      }
      const buf = mjpegBufferCanvasRef.current;
      const targetW = Math.min(640, img.naturalWidth);
      const targetH = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * targetW));
      if (buf.width !== targetW || buf.height !== targetH) {
        buf.width = targetW;
        buf.height = targetH;
      }
      const bctx = buf.getContext("2d");
      if (!bctx) return undefined;
      try {
        bctx.drawImage(img, 0, 0, targetW, targetH);
        return buf;
      } catch {
        return undefined;
      }
    }

    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.paused || video.videoWidth === 0) {
      return undefined;
    }
    return video;
  }

  // Main detection loop
  useEffect(() => {
    let active = true;

    const tick = (now: number) => {
      if (!active) return;
      rafRef.current = window.requestAnimationFrame(tick);

      if (now - lastProcessRef.current < TARGET_INTERVAL_MS) return;
      lastProcessRef.current = now;

      const frameSource = resolveActiveFrameSource();
      if (!frameSource) {
        drawOverlay([], []);
        return;
      }

      let persons: Array<{ x: number; y: number; w: number; h: number }> = [];
      let detectedBalls: Array<{
        x: number;
        y: number;
        w: number;
        h: number;
        cx: number;
        cy: number;
        confidence: number;
      }> = [];
      let taintedFrame = false;

      if (modelReadyRef.current) {
        try {
          const result = detectFrame(frameSource, now);
          persons = result.persons;
          detectedBalls = result.balls;
          if (result.tainted) taintedFrame = true;
        } catch {
          // Fall back cleanly
        }
      }

      let chosenBall: { x: number; y: number; confidence: number } | undefined;
      if (detectedBalls.length > 0) {
        chosenBall = { x: detectedBalls[0].cx, y: detectedBalls[0].cy, confidence: detectedBalls[0].confidence };
      } else {
        chosenBall = colorFinderRef.current.find(frameSource);
        if (colorFinderRef.current.isTainted) taintedFrame = true;
        if (chosenBall) {
          detectedBalls = [
            {
              x: chosenBall.x - 0.015,
              y: chosenBall.y - 0.015,
              w: 0.03,
              h: 0.03,
              cx: chosenBall.x,
              cy: chosenBall.y,
              confidence: chosenBall.confidence
            }
          ];
        }
      }

      if (taintedFrame && modeRef.current === "stream") {
        setCorsNotice(
          "Live stream is playing. Enable Access-Control-Allow-Origin on the camera stream for automatic AI ball detection."
        );
      }

      const homography = solveCourtHomography(cornersRef.current, doublesRef.current);

      if (chosenBall) {
        lastSeenBallRef.current = now;
        trailRef.current.push({ x: chosenBall.x, y: chosenBall.y });
        if (trailRef.current.length > MAX_TRAIL) trailRef.current.shift();
        setPhase((current) => (current === "ball-lost" ? "tracking" : current));

        if (homography) {
          const courtPt = imageToCourt(homography, chosenBall);
          if (courtPt) {
            const prev = prevCourtPosRef.current;
            if (prev && now > prev.t) {
              const dtSec = (now - prev.t) / 1000;
              const distM = Math.hypot(courtPt.x - prev.x, courtPt.y - prev.y);
              const kmh = Math.round((distM / dtSec) * 3.6);
              if (kmh >= 18 && kmh <= 235) {
                const smoothed = liveSpeedKmhRef.current
                  ? Math.round(liveSpeedKmhRef.current * 0.65 + kmh * 0.35)
                  : kmh;
                liveSpeedKmhRef.current = smoothed;
                setLiveSpeedKmh(smoothed);
              }
            }
            prevCourtPosRef.current = { x: courtPt.x, y: courtPt.y, t: now };
          }
        }
      } else if (lastSeenBallRef.current > 0 && now - lastSeenBallRef.current > 1800) {
        setPhase((current) => (current === "tracking" ? "ball-lost" : current));
      }

      setPersonCount(persons.length);
      setBallCount(chosenBall ? 1 : 0);

      if (homography) {
        const events = engineRef.current.update({ t: now, ball: chosenBall }, homography);
        for (const event of events) {
          if (event.type === "rallyStart") {
            liveShotCountRef.current = 1;
            setLiveShotCount(1);
            startRecordingFromVideo();
          } else if (event.type === "bounce") {
            const next = [...recentBouncesRef.current.slice(-7), event.bounce];
            recentBouncesRef.current = next;
            setRecentBounces(next);
            liveShotCountRef.current = Math.max(1, liveShotCountRef.current + 1);
            setLiveShotCount(liveShotCountRef.current);
            const badge = event.bounce.call.isIn
              ? `IN · ${event.bounce.call.marginCm}cm`
              : `OUT · ${event.bounce.call.marginCm}cm`;
            lastCallBadgeRef.current = badge;
            setLastCallBadge(badge);
          } else if (event.type === "outCall") {
            if (voiceCallsRef.current) speakLine("Out!");
          } else if (event.type === "rallyEnd") {
            liveShotCountRef.current = event.shotCount;
            setLiveShotCount(event.shotCount);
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
      pushCompositedBroadcastFrame(frameSource, modeRef.current === "stream" ? activeStreamUrl || undefined : undefined);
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
        setStatusNote((prev) => (prev.includes("Loading") ? "Model ready — AI Live Score active" : prev));
      })
      .catch(() => {
        if (!active) return;
        setStatusNote("Fast HSV+motion ball tracker active");
        setPhase((current) => (current === "loading-model" ? "tracking" : current));
      });
    return () => {
      active = false;
    };
  }, []);

  // Start device camera stream when mode === "camera"
  useEffect(() => {
    if (mode !== "camera") return;
    let active = true;

    async function startCamera() {
      setIsMjpegStream(false);
      setFileError("");
      setCorsNotice("");
      setPhase("requesting");
      setStatusNote("Requesting camera access…");
      if (!navigator.mediaDevices?.getUserMedia) {
        setPhase("denied");
        setStatusNote("Camera unavailable — switch to Live Feed URL or Video File.");
        return;
      }
      try {
        const videoConstraints: MediaTrackConstraints = selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        onBroadcastStreamChangeRef.current?.(stream, undefined);
        if (videoRef.current) {
          videoRef.current.removeAttribute("crossorigin");
          videoRef.current.src = "";
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }

        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          if (active) {
            const cams = devices
              .filter((d) => d.kind === "videoinput")
              .map((d, i) => ({
                deviceId: d.deviceId,
                label: d.label || `Camera ${i + 1}`
              }));
            setCameraDevices(cams);
          }
        }

        setPhase(modelReadyRef.current ? "tracking" : "loading-model");
        setStatusNote(modelReadyRef.current ? "Tracking live · AI Live Score ready" : "Loading AI vision model…");
      } catch {
        if (!active) return;
        setPhase("denied");
        setStatusNote("Camera blocked — allow camera or connect a Live Feed URL.");
      }
    }

    void startCamera();
    return () => {
      active = false;
      void stopMediaRecorder(false);
      stopCameraStream();
    };
  }, [mode, selectedDeviceId]);

  useEffect(() => {
    return () => {
      clearStopTimer();
      void stopMediaRecorder(false);
      stopCameraStream();
    };
  }, []);

  async function connectLiveFeedUrl(rawUrl: string) {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setFileError("Enter an HLS (.m3u8), HTTP video (.mp4/.webm), or IP camera MJPEG URL.");
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        setFileError("Live Feed URL must start with https:// or http://");
        return;
      }
    } catch {
      setFileError("Enter a valid URL (e.g. https://.../live.m3u8 or http://192.168.1.20:8080/video).");
      return;
    }

    setFileError("");
    void stopMediaRecorder(false);
    stopCameraStream();
    resetTrackingState();

    setMode("stream");
    setActiveStreamUrl(trimmed);
    setPhase("connecting-stream");
    setStatusNote(`Connecting live feed (${parsedUrl.hostname})…`);

    if (looksLikeMjpegUrl(trimmed)) {
      setIsMjpegStream(true);
      return;
    }

    setIsMjpegStream(false);

    // Wait a tick for video element to settle out of camera/mjpeg mode
    window.setTimeout(async () => {
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = null;
      video.crossOrigin = "anonymous";

      if (looksLikeHlsUrl(trimmed)) {
        try {
          const HlsModule = await import("hls.js");
          const Hls = HlsModule.default;
          if (Hls && Hls.isSupported()) {
            const hls = new Hls({
              enableWorker: true,
              lowLatencyMode: true,
              xhrSetup: (xhr) => {
                xhr.withCredentials = false;
              }
            });
            hlsRef.current = hls;
            hls.loadSource(trimmed);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              setPhase("streaming");
              setStatusNote(`Live HLS feed connected (${parsedUrl.hostname})`);
              video.play().catch(() => {
                setStatusNote("Live HLS ready — press Play on the video if paused.");
              });
            });
            hls.on(Hls.Events.ERROR, (_evt, data) => {
              if (data?.fatal) {
                destroyHls();
                setPhase("error");
                setFileError("Could not load HLS stream. Check the .m3u8 URL and CORS headers.");
              }
            });
            return;
          }
        } catch {
          // Fall through to native video playback (e.g. Safari native HLS)
        }
      }

      // Direct HTTP video or native Safari HLS
      let retriedWithoutCors = false;
      const onLoaded = () => {
        video.removeEventListener("loadeddata", onLoaded);
        video.removeEventListener("error", onError);
        setPhase("streaming");
        setStatusNote(`Live feed connected (${parsedUrl.hostname})`);
        video.play().catch(() => {
          setStatusNote("Feed connected — press Play on the video to start.");
        });
      };
      const onError = () => {
        if (!retriedWithoutCors) {
          retriedWithoutCors = true;
          video.removeAttribute("crossorigin");
          setCorsNotice(
            "Connected in compatibility mode (no CORS header on stream). Video plays live; enable CORS on stream source for AI ball detection."
          );
          video.src = trimmed;
          video.load();
          return;
        }
        video.removeEventListener("loadeddata", onLoaded);
        video.removeEventListener("error", onError);
        // Try MJPEG image fallback in case it is an IP camera stream without .mjpg extension
        setIsMjpegStream(true);
      };

      video.addEventListener("loadeddata", onLoaded);
      video.addEventListener("error", onError);
      video.src = trimmed;
      video.load();
    }, 30);
  }

  function handleStreamFormSubmit(event: FormEvent) {
    event.preventDefault();
    void connectLiveFeedUrl(streamUrlInput);
  }

  function updateCornerFromPointer(index: number, event: ReactPointerEvent<HTMLElement>) {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const nx = Math.max(0.06, Math.min(0.94, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0.06, Math.min(0.92, (event.clientY - rect.top) / rect.height));
    setCorners((prev) => {
      const next = prev.map((p) => ({ ...p })) as AiSettingsV3["corners"];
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
    resetTrackingState();
    setIsMjpegStream(false);

    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    setMode("file");
    setPhase("ready-file");
    setStatusNote(`Analyzing ${file.name}`);

    window.setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.removeAttribute("crossorigin");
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
    recordAiFeedbackSample({
      matchId,
      action: player === outcome.suggestedWinner ? "confirm" : "flip",
      suggestedWinner: outcome.suggestedWinner,
      actualWinner: player,
      endReason: outcome.endReason,
      shotCount: outcome.shotCount,
      bounces: outcome.bounces
    });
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
    if (outcome) {
      recordAiFeedbackSample({
        matchId,
        action: "flip",
        suggestedWinner: outcome.suggestedWinner,
        actualWinner: other,
        endReason: outcome.endReason,
        shotCount: outcome.shotCount,
        bounces: outcome.bounces
      });
    }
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

  function switchToCamera() {
    setFileError("");
    void stopMediaRecorder(false);
    stopCameraStream();
    resetTrackingState();
    setIsMjpegStream(false);
    setMode("camera");
  }

  function switchToStreamTab() {
    setFileError("");
    void stopMediaRecorder(false);
    stopCameraStream();
    resetTrackingState();
    setIsMjpegStream(false);
    setMode("stream");
    if (streamUrlInput.trim()) {
      void connectLiveFeedUrl(streamUrlInput);
    } else {
      setPhase("connecting-stream");
      setStatusNote("Paste an HLS (.m3u8), HTTP video, or IP camera MJPEG URL below.");
    }
  }

  const badgeText =
    phase === "tracking"
      ? "Tracking"
      : phase === "streaming"
        ? "Live Feed"
        : phase === "connecting-stream"
          ? "Feed Ready"
          : phase === "ball-lost"
            ? "Ball lost"
            : phase === "loading-model"
              ? "Loading AI"
              : phase === "denied"
                ? "No Camera"
                : phase === "ready-file"
                  ? "Video File"
                  : phase === "error"
                    ? "Feed Error"
                    : "Starting";

  return (
    <article className="ai-camera-panel" aria-label="AI Camera Tracking and Live Score">
      <header className="ai-camera-header">
        <div className="ai-camera-title">
          <Video size={18} />
          <strong>AI Vision & Live Score</strong>
          <span className={`ai-camera-badge is-${phase}`}>
            {(phase === "loading-model" || (phase === "connecting-stream" && activeStreamUrl)) && (
              <Loader2 size={12} className="ai-spin" />
            )}
            {badgeText}
          </span>
          <span className={`ai-calib-pill ${quadIsValid ? "is-locked" : "is-invalid"}`}>
            {quadIsValid ? (isLocked ? "Court Locked" : "Court Aligned") : "Align Box"}
          </span>
          {effectiveAutoScore && <span className="ai-live-score-chip">AI Score ON</span>}
          {isRecording && (
            <span className="ai-rec-dot" title="Recording point clip">
              REC
            </span>
          )}
        </div>
        <button className="ai-camera-close" type="button" onClick={onClose} aria-label="Close AI Camera">
          <X size={18} />
        </button>
      </header>

      <div className="ai-source-bar" role="tablist" aria-label="Video Feed Source">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "camera"}
          className={mode === "camera" ? "ai-source-tab active" : "ai-source-tab"}
          onClick={switchToCamera}
        >
          <Camera size={14} /> Camera
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "stream"}
          className={mode === "stream" ? "ai-source-tab active" : "ai-source-tab"}
          onClick={switchToStreamTab}
        >
          <Radio size={14} /> Live Feed URL
        </button>
        <label className={mode === "file" ? "ai-source-tab active" : "ai-source-tab"}>
          <Film size={14} /> Video File
          <input type="file" accept="video/*" onChange={handleVideoFile} hidden />
        </label>
      </div>

      {mode === "camera" && cameraDevices.length > 1 && (
        <div className="ai-device-row">
          <label htmlFor="ai-camera-device-select">Lens / Camera:</label>
          <select
            id="ai-camera-device-select"
            value={selectedDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
          >
            <option value="">Auto (Rear Court Camera)</option>
            {cameraDevices.map((cam) => (
              <option key={cam.deviceId} value={cam.deviceId}>
                {cam.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {mode === "stream" && (
        <form className="ai-stream-form" onSubmit={handleStreamFormSubmit}>
          <div className="ai-stream-input-row">
            <Link2 size={15} className="ai-stream-icon" />
            <input
              type="url"
              aria-label="Live stream feed URL"
              placeholder="https://.../court.m3u8 or http://192.168.1.20:8080/video"
              value={streamUrlInput}
              onChange={(e) => setStreamUrlInput(e.target.value)}
            />
            <button type="submit" className="hero-action compact ai-stream-connect-btn">
              Connect Feed
            </button>
          </div>
          <small className="ai-stream-hint">
            Supports HLS (<code>.m3u8</code>), HTTP streams (<code>.mp4</code>/<code>.webm</code>), and IP camera MJPEG feeds.
          </small>
        </form>
      )}

      <div
        ref={stageRef}
        className="ai-camera-stage"
        onPointerMove={(event) => {
          if (draggingCorner !== null) updateCornerFromPointer(draggingCorner, event);
        }}
        onPointerUp={() => setDraggingCorner(null)}
        onPointerCancel={() => setDraggingCorner(null)}
      >
        {isMjpegStream && activeStreamUrl ? (
          <img
            ref={mjpegImgRef}
            src={activeStreamUrl}
            crossOrigin="anonymous"
            alt="Live IP Camera Stream"
            className="ai-camera-video"
            onLoad={() => {
              setPhase("streaming");
              setStatusNote("Live MJPEG camera feed connected");
            }}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.crossOrigin) {
                img.removeAttribute("crossorigin");
                img.src = activeStreamUrl;
                setCorsNotice(
                  "MJPEG stream connected without CORS header. Enable CORS on your IP camera app for AI pixel tracking."
                );
                return;
              }
              setPhase("error");
              setFileError("Unable to load stream URL. Verify the camera URL is reachable from this browser.");
            }}
          />
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            controls={mode === "file" || mode === "stream"}
            className="ai-camera-video"
          />
        )}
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

        {phase === "denied" && mode === "camera" && (
          <div className="ai-camera-denied">
            <Video size={24} />
            <p>Camera permission blocked. Allow camera access or switch to Live Feed URL / Video File above.</p>
            <button type="button" className="hero-action compact" onClick={switchToStreamTab}>
              <Radio size={14} /> Use Live Feed URL
            </button>
          </div>
        )}
      </div>

      {outcome && (
        <div className={`ai-suggestion-banner ${outcome.autoScored ? "is-auto" : ""}`} role="status">
          <div className="ai-suggestion-head">
            <span className="ai-suggestion-pill">
              <Sparkles size={12} /> {outcome.autoScored ? "AI Live Scored" : "AI Suggestion"}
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
            <span>
              Players: {personCount} · Ball: {ballCount ? "Locked" : "Scanning"}
              {liveSpeedKmh > 0 ? ` · ${liveSpeedKmh} km/h` : ""}
            </span>
          </div>
          {fileError && <p className="ai-camera-error">{fileError}</p>}
          {corsNotice && !fileError && <p className="ai-camera-cors-note">{corsNotice}</p>}

          <div className="ai-camera-buttons">
            <button
              className={`ghost-button ${effectiveAutoScore ? "ai-btn-active" : ""}`}
              type="button"
              disabled={!allowAutoScore}
              onClick={() => setAutoScore((prev) => !prev)}
            >
              <Sparkles size={15} />{" "}
              {!allowAutoScore
                ? "AI Live Score: Locked (Plan)"
                : `AI Live Score: ${effectiveAutoScore ? "ON" : "OFF"}`}
            </button>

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
                setCorners([...DEFAULT_COURT_CORNERS.map((p) => ({ ...p }))] as AiSettingsV3["corners"]);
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
              <ArrowLeftRight size={15} /> Swap Sides
            </button>

            <button
              className={`ghost-button ${doubles ? "ai-btn-active" : ""}`}
              type="button"
              onClick={() => setDoubles((prev) => !prev)}
            >
              {doubles ? "Doubles" : "Singles"}
            </button>

            <button
              className={`ghost-button ${voiceCalls ? "ai-btn-active" : ""}`}
              type="button"
              onClick={() => setVoiceCalls((prev) => !prev)}
            >
              {voiceCalls ? <Volume2 size={15} /> : <VolumeX size={15} />}
              Voice Calls
            </button>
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
