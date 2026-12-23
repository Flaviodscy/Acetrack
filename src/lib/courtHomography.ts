export type ImagePoint = { x: number; y: number };
export type CourtPoint = { x: number; y: number };

export type CourtLineKind =
  | "baseline"
  | "singlesSideline"
  | "doublesSideline"
  | "serviceLine"
  | "centerServiceLine"
  | "net";

export type CourtLineSegment = {
  start: CourtPoint;
  end: CourtPoint;
  kind: CourtLineKind;
};

export type CourtSide = "far" | "near";

export type LineCallResult = {
  isIn: boolean;
  marginCm: number;
};

export const ITF_COURT = {
  singlesWidth: 8.23,
  doublesAlleyWidth: 1.37,
  doublesWidth: 10.97,
  length: 23.77,
  halfLength: 11.885,
  farServiceLineY: 5.485,
  nearServiceLineY: 18.285,
  centerX: 4.115,
  ballRadiusMeters: 0.033
} as const;

/** Default rear-fence calibration trapezoid ordered clockwise: [FL, FR, NR, NL]. */
export const DEFAULT_COURT_CORNERS: [ImagePoint, ImagePoint, ImagePoint, ImagePoint] = [
  { x: 0.24, y: 0.24 },
  { x: 0.76, y: 0.24 },
  { x: 0.92, y: 0.86 },
  { x: 0.08, y: 0.86 }
];

export type Mat3 = [
  number, number, number,
  number, number, number,
  number, number, number
];

export type CourtHomography = {
  imageToCourt: Mat3;
  courtToImage: Mat3;
};

export function getCourtXBounds(doubles: boolean): [number, number] {
  return doubles
    ? [-ITF_COURT.doublesAlleyWidth, ITF_COURT.singlesWidth + ITF_COURT.doublesAlleyWidth]
    : [0, ITF_COURT.singlesWidth];
}

export function getCourtSide(point: CourtPoint): CourtSide {
  return point.y < ITF_COURT.halfLength ? "far" : "near";
}

export function getCalibrationCourtCorners(doubles = false): [CourtPoint, CourtPoint, CourtPoint, CourtPoint] {
  const [minX, maxX] = getCourtXBounds(doubles);
  return [
    { x: minX, y: 0 },
    { x: maxX, y: 0 },
    { x: maxX, y: ITF_COURT.length },
    { x: minX, y: ITF_COURT.length }
  ];
}

export function getAllCourtLines(doubles = false): CourtLineSegment[] {
  const [minX, maxX] = getCourtXBounds(doubles);
  const lines: CourtLineSegment[] = [
    { start: { x: minX, y: 0 }, end: { x: maxX, y: 0 }, kind: "baseline" },
    { start: { x: minX, y: ITF_COURT.length }, end: { x: maxX, y: ITF_COURT.length }, kind: "baseline" },
    { start: { x: 0, y: 0 }, end: { x: 0, y: ITF_COURT.length }, kind: "singlesSideline" },
    { start: { x: ITF_COURT.singlesWidth, y: 0 }, end: { x: ITF_COURT.singlesWidth, y: ITF_COURT.length }, kind: "singlesSideline" },
    { start: { x: 0, y: ITF_COURT.farServiceLineY }, end: { x: ITF_COURT.singlesWidth, y: ITF_COURT.farServiceLineY }, kind: "serviceLine" },
    { start: { x: 0, y: ITF_COURT.nearServiceLineY }, end: { x: ITF_COURT.singlesWidth, y: ITF_COURT.nearServiceLineY }, kind: "serviceLine" },
    { start: { x: ITF_COURT.centerX, y: ITF_COURT.farServiceLineY }, end: { x: ITF_COURT.centerX, y: ITF_COURT.nearServiceLineY }, kind: "centerServiceLine" },
    { start: { x: minX, y: ITF_COURT.halfLength }, end: { x: maxX, y: ITF_COURT.halfLength }, kind: "net" }
  ];

  if (doubles) {
    lines.push({ start: { x: minX, y: 0 }, end: { x: minX, y: ITF_COURT.length }, kind: "doublesSideline" });
    lines.push({ start: { x: maxX, y: 0 }, end: { x: maxX, y: ITF_COURT.length }, kind: "doublesSideline" });
  }
  return lines;
}

export function classifyBounce(
  point: CourtPoint,
  doubles = false,
  ballRadiusMeters = ITF_COURT.ballRadiusMeters
): LineCallResult {
  const [minX, maxX] = getCourtXBounds(doubles);
  const left = point.x + ballRadiusMeters - minX;
  const right = maxX - (point.x - ballRadiusMeters);
  const far = point.y + ballRadiusMeters;
  const near = ITF_COURT.length - (point.y - ballRadiusMeters);
  const minClearance = Math.min(left, right, far, near);

  return minClearance >= 0
    ? { isIn: true, marginCm: Math.round(minClearance * 100) }
    : { isIn: false, marginCm: Math.round(-minClearance * 100) };
}

export function isValidConvexQuad(pts: ImagePoint[]): boolean {
  if (pts.length !== 4) return false;
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  }

  let pos = 0;
  let neg = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = pts[(i + 2) % 4];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const bcx = c.x - b.x;
    const bcy = c.y - b.y;
    const cross = abx * bcy - aby * bcx;
    if (Math.abs(cross) < 1e-5) return false;
    if (cross > 0) pos += 1;
    else neg += 1;
  }
  if (pos !== 4 && neg !== 4) return false;

  let area2 = 0;
  for (let i = 0; i < 4; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % 4];
    area2 += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(area2) * 0.5 >= 0.02;
}

export function solveCourtHomography(
  imageCorners: ImagePoint[],
  doubles = false
): CourtHomography | undefined {
  if (!isValidConvexQuad(imageCorners)) return undefined;
  const courtCorners = getCalibrationCourtCorners(doubles);
  const imageToCourt = computeHomographyDLT(imageCorners, courtCorners);
  if (!imageToCourt) return undefined;
  const courtToImage = invertMat3(imageToCourt);
  if (!courtToImage) return undefined;
  return { imageToCourt, courtToImage };
}

export function imageToCourt(h: CourtHomography, pt: ImagePoint): CourtPoint | undefined {
  return applyMat3(h.imageToCourt, pt);
}

export function courtToImage(h: CourtHomography, pt: CourtPoint): ImagePoint | undefined {
  return applyMat3(h.courtToImage, pt);
}

export function projectCourtLines(
  h: CourtHomography,
  doubles = false
): Array<{ start: ImagePoint; end: ImagePoint; kind: CourtLineKind }> {
  const out: Array<{ start: ImagePoint; end: ImagePoint; kind: CourtLineKind }> = [];
  for (const seg of getAllCourtLines(doubles)) {
    const start = courtToImage(h, seg.start);
    const end = courtToImage(h, seg.end);
    if (start && end) out.push({ start, end, kind: seg.kind });
  }
  return out;
}

function applyMat3(m: Mat3, pt: { x: number; y: number }): { x: number; y: number } | undefined {
  const rx = m[0] * pt.x + m[1] * pt.y + m[2];
  const ry = m[3] * pt.x + m[4] * pt.y + m[5];
  const rz = m[6] * pt.x + m[7] * pt.y + m[8];
  if (Math.abs(rz) < 1e-9 || !Number.isFinite(rx) || !Number.isFinite(ry) || !Number.isFinite(rz)) {
    return undefined;
  }
  return { x: rx / rz, y: ry / rz };
}

function invertMat3(m: Mat3): Mat3 | undefined {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const D = -(b * i - c * h);
  const E = a * i - c * g;
  const F = -(a * h - b * g);
  const G = b * f - c * e;
  const H = -(a * f - c * d);
  const I = a * e - b * d;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12 || !Number.isFinite(det)) return undefined;
  const inv = 1 / det;
  return [A * inv, D * inv, G * inv, B * inv, E * inv, H * inv, C * inv, F * inv, I * inv];
}

function computeHomographyDLT(src: ImagePoint[], dst: CourtPoint[]): Mat3 | undefined {
  const a: number[][] = Array.from({ length: 8 }, () => Array(9).fill(0));
  for (let i = 0; i < 4; i++) {
    const { x: sx, y: sy } = src[i];
    const { x: dx, y: dy } = dst[i];
    a[2 * i] = [sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy, dx];
    a[2 * i + 1] = [0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy, dy];
  }

  for (let col = 0; col < 8; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(a[col][col]);
    for (let row = col + 1; row < 8; row++) {
      const val = Math.abs(a[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }
    if (maxVal < 1e-12) return undefined;
    if (pivotRow !== col) {
      const tmp = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmp;
    }

    const pivot = a[col][col];
    for (let j = col; j <= 8; j++) a[col][j] /= pivot;
    for (let row = 0; row < 8; row++) {
      if (row === col) continue;
      const factor = a[row][col];
      if (factor === 0) continue;
      for (let j = col; j <= 8; j++) {
        a[row][j] -= factor * a[col][j];
      }
    }
  }

  const h = a.map((row) => row[8]);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}
