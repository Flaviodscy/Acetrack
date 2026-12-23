export type NormalizedBox = {
  x: number; // left (0..1)
  y: number; // top (0..1)
  w: number; // width (0..1)
  h: number; // height (0..1)
  cx: number; // center x (0..1)
  cy: number; // center y (0..1)
  confidence: number;
  label: "person" | "sports ball";
};

export type FrameDetection = {
  persons: NormalizedBox[];
  balls: NormalizedBox[];
  tainted?: boolean;
};

export type VisionFrameSource = HTMLVideoElement | HTMLCanvasElement;

const TASKS_VISION_VERSION = "1.5.0";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";

type DetectorLike = {
  detectForVideo: (source: VisionFrameSource, timestampMs: number) => {
    detections: Array<{
      categories: Array<{ categoryName?: string; score?: number }>;
      boundingBox?: { originX: number; originY: number; width: number; height: number };
    }>;
  };
  close: () => void;
};

let detectorPromise: Promise<DetectorLike> | undefined;
let cachedDetector: DetectorLike | undefined;
let lastTimestampMs = 0;

function getSourceDimensions(source: VisionFrameSource): { width: number; height: number; ready: boolean } {
  if (typeof HTMLVideoElement !== "undefined" && source instanceof HTMLVideoElement) {
    return {
      width: source.videoWidth,
      height: source.videoHeight,
      ready: source.readyState >= 2 && source.videoWidth > 0 && source.videoHeight > 0
    };
  }
  const canvas = source as HTMLCanvasElement;
  return {
    width: canvas.width,
    height: canvas.height,
    ready: canvas.width > 0 && canvas.height > 0
  };
}

export async function loadObjectDetector(): Promise<DetectorLike> {
  if (cachedDetector) return cachedDetector;
  if (detectorPromise) return detectorPromise;

  detectorPromise = (async () => {
    const vision = await import("@mediapipe/tasks-vision");
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(WASM_URL);

    try {
      const gpuDetector = await vision.ObjectDetector.createFromOptions(filesetResolver, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
        runningMode: "VIDEO",
        scoreThreshold: 0.3,
        maxResults: 8,
        categoryAllowlist: ["person", "sports ball"]
      });
      cachedDetector = gpuDetector as unknown as DetectorLike;
      return cachedDetector;
    } catch {
      const cpuDetector = await vision.ObjectDetector.createFromOptions(filesetResolver, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
        runningMode: "VIDEO",
        scoreThreshold: 0.3,
        maxResults: 8,
        categoryAllowlist: ["person", "sports ball"]
      });
      cachedDetector = cpuDetector as unknown as DetectorLike;
      return cachedDetector;
    }
  })().catch((error) => {
    detectorPromise = undefined;
    throw error;
  });

  return detectorPromise;
}

export function disposeObjectDetector() {
  if (cachedDetector) {
    try {
      cachedDetector.close();
    } catch {
      // Ignore close errors during unmount
    }
    cachedDetector = undefined;
    detectorPromise = undefined;
    lastTimestampMs = 0;
  }
}

export function detectFrame(source: VisionFrameSource, timestampMs: number): FrameDetection {
  const { width: vw, height: vh, ready } = getSourceDimensions(source);
  if (!cachedDetector || !ready) {
    return { persons: [], balls: [] };
  }

  // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps.
  const safeTimestamp = Math.max(timestampMs, lastTimestampMs + 1);
  lastTimestampMs = safeTimestamp;

  let result: ReturnType<DetectorLike["detectForVideo"]>;
  try {
    result = cachedDetector.detectForVideo(source, safeTimestamp);
  } catch (err) {
    const isSecurity = err instanceof DOMException && err.name === "SecurityError";
    return { persons: [], balls: [], tainted: isSecurity };
  }

  const persons: NormalizedBox[] = [];
  const balls: NormalizedBox[] = [];

  for (const det of result.detections ?? []) {
    const cat = det.categories?.[0];
    const bbox = det.boundingBox;
    if (!cat || !bbox) continue;

    const label = cat.categoryName;
    if (label !== "person" && label !== "sports ball") continue;

    const x = clamp01(bbox.originX / vw);
    const y = clamp01(bbox.originY / vh);
    const w = clamp01(bbox.width / vw);
    const h = clamp01(bbox.height / vh);

    const normalized: NormalizedBox = {
      x,
      y,
      w,
      h,
      cx: clamp01(x + w / 2),
      cy: clamp01(y + h / 2),
      confidence: cat.score ?? 0,
      label
    };

    if (label === "person") {
      persons.push(normalized);
    } else {
      balls.push(normalized);
    }
  }

  persons.sort((a, b) => b.confidence - a.confidence);
  balls.sort((a, b) => b.confidence - a.confidence);
  return { persons, balls };
}

export class ColorMotionBallFinder {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private prevGray?: Uint8Array;
  private targetWidth = 160;
  private minAreaPixels = 4;
  public isTainted = false;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
  }

  reset() {
    this.prevGray = undefined;
    this.isTainted = false;
  }

  find(source: VisionFrameSource): { x: number; y: number; confidence: number } | undefined {
    const { width: vw, height: vh, ready } = getSourceDimensions(source);
    if (!this.ctx || !ready) {
      return undefined;
    }

    const w = this.targetWidth;
    const h = Math.max(1, Math.round((vh / vw) * w));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.prevGray = undefined;
    }

    let data: Uint8ClampedArray;
    try {
      this.ctx.drawImage(source, 0, 0, w, h);
      data = this.ctx.getImageData(0, 0, w, h).data;
      this.isTainted = false;
    } catch {
      this.isTainted = true;
      return undefined;
    }

    const totalPixels = w * h;
    const gray = new Uint8Array(totalPixels);
    const mask = new Uint8Array(totalPixels);

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = (r * 77 + g * 150 + b * 29) >> 8;
      gray[i] = lum;

      if (!this.prevGray) continue;
      const motion = Math.abs(lum - this.prevGray[i]);
      if (motion <= 25) continue;

      if (isTennisBallColor(r, g, b)) {
        mask[i] = 1;
      }
    }

    this.prevGray = gray;

    // Connected-component blob search (4-neighbor flood fill) to get largest matching blob.
    const visited = new Uint8Array(totalPixels);
    let bestArea = 0;
    let bestSumX = 0;
    let bestSumY = 0;
    const stack: number[] = [];

    for (let i = 0; i < totalPixels; i++) {
      if (!mask[i] || visited[i]) continue;
      visited[i] = 1;
      stack.push(i);
      let area = 0;
      let sumX = 0;
      let sumY = 0;

      while (stack.length > 0) {
        const cur = stack.pop()!;
        const x = cur % w;
        const y = (cur - x) / w;
        area += 1;
        sumX += x;
        sumY += y;

        if (x > 0 && mask[cur - 1] && !visited[cur - 1]) {
          visited[cur - 1] = 1;
          stack.push(cur - 1);
        }
        if (x + 1 < w && mask[cur + 1] && !visited[cur + 1]) {
          visited[cur + 1] = 1;
          stack.push(cur + 1);
        }
        if (y > 0 && mask[cur - w] && !visited[cur - w]) {
          visited[cur - w] = 1;
          stack.push(cur - w);
        }
        if (y + 1 < h && mask[cur + w] && !visited[cur + w]) {
          visited[cur + w] = 1;
          stack.push(cur + w);
        }
      }

      if (area > bestArea) {
        bestArea = area;
        bestSumX = sumX;
        bestSumY = sumY;
      }
    }

    if (bestArea < this.minAreaPixels) return undefined;

    return {
      x: clamp01(bestSumX / bestArea / w),
      y: clamp01(bestSumY / bestArea / h),
      confidence: 0.4
    };
  }
}

function isTennisBallColor(r: number, g: number, b: number): boolean {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  if (max <= 0.45 || delta === 0) return false;
  const sat = delta / max;
  if (sat <= 0.35) return false;

  let hue = 0;
  if (max === rn) {
    hue = 60 * (((gn - bn) / delta) % 6);
  } else if (max === gn) {
    hue = 60 * ((bn - rn) / delta + 2);
  } else {
    hue = 60 * ((rn - gn) / delta + 4);
  }
  if (hue < 0) hue += 360;

  return hue >= 45 && hue <= 85;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
