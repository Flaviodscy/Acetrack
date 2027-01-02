import type { MatchRecord, UserProfile } from "../types/domain";

export type PosterAspectRatio = "1:1" | "9:16" | "16:9";

export type AtpPosterOptions = {
  ratio: PosterAspectRatio;
  player1Photo?: string;
  player2Photo?: string;
  showStats?: boolean;
  showSets?: boolean;
  commentaryText?: string;
  sticker?: "none" | "winner" | "ace" | "matchpoint" | "unbeatable";
  subtitle?: string;
};

export type PosterStatRow = {
  label: string;
  left: string;
  right: string;
  highlight?: boolean;
};

export function getPosterDimensions(ratio: PosterAspectRatio): { width: number; height: number } {
  if (ratio === "9:16") return { width: 1080, height: 1920 };
  if (ratio === "16:9") return { width: 1600, height: 900 };
  return { width: 1080, height: 1080 };
}

export function extractMatchPosterRows(record: MatchRecord, showSets = true, showStats = true): PosterStatRow[] {
  const rows: PosterStatRow[] = [];

  const setsWonA = record.sets?.filter((s) => s.games[0] > s.games[1]).length ?? 0;
  const setsWonB = record.sets?.filter((s) => s.games[1] > s.games[0]).length ?? 0;
  const gamesWonA = record.sets?.reduce((sum, s) => sum + (s.games[0] || 0), 0) ?? 0;
  const gamesWonB = record.sets?.reduce((sum, s) => sum + (s.games[1] || 0), 0) ?? 0;

  if (showSets) {
    rows.push({
      label: "SETS WON",
      left: String(setsWonA),
      right: String(setsWonB),
    });
    rows.push({
      label: "GAMES WON",
      left: String(gamesWonA),
      right: String(gamesWonB),
    });
  }

  if (showStats) {
    const acesA = record.stats?.aces?.[0] ?? 0;
    const acesB = record.stats?.aces?.[1] ?? 0;
    const winnersA = record.stats?.winners?.[0] ?? 0;
    const winnersB = record.stats?.winners?.[1] ?? 0;
    const ueA = record.stats?.unforcedErrors?.[0] ?? 0;
    const ueB = record.stats?.unforcedErrors?.[1] ?? 0;

    rows.push({
      label: "ACES",
      left: String(acesA),
      right: String(acesB),
    });
    rows.push({
      label: "WINNERS",
      left: String(winnersA),
      right: String(winnersB),
    });

    if (record.serveStats && (record.serveStats.firstServesTotal[0] > 0 || record.serveStats.firstServesTotal[1] > 0)) {
      const pctA = Math.round(
        (record.serveStats.firstServesIn[0] / Math.max(1, record.serveStats.firstServesTotal[0])) * 100
      );
      const pctB = Math.round(
        (record.serveStats.firstServesIn[1] / Math.max(1, record.serveStats.firstServesTotal[1])) * 100
      );
      rows.push({
        label: "1ST SERVE",
        left: `${pctA}%`,
        right: `${pctB}%`,
      });
    } else if (ueA > 0 || ueB > 0) {
      rows.push({
        label: "UNFORCED ERR",
        left: String(ueA),
        right: String(ueB),
      });
    }
  }

  // Highlighted bottom total row (mirrors ATP yellow TOTAL row)
  const totalImpactA = (record.stats?.aces?.[0] ?? 0) + (record.stats?.winners?.[0] ?? 0) + gamesWonA;
  const totalImpactB = (record.stats?.aces?.[1] ?? 0) + (record.stats?.winners?.[1] ?? 0) + gamesWonB;
  rows.push({
    label: "TOTAL PTS+",
    left: String(totalImpactA),
    right: String(totalImpactB),
    highlight: true,
  });

  return rows.slice(0, 6);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getShortDisplayName(fullName: string): string {
  const cleaned = (fullName || "PLAYER").trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2 && cleaned.length > 12) {
    return parts[parts.length - 1].toUpperCase();
  }
  return cleaned.toUpperCase();
}

function getInitials(name: string): string {
  const parts = (name || "PL").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws a player portrait onto an offscreen canvas with soft directional
 * feathering so it blends seamlessly into the dark ATP studio backdrop.
 */
function drawFeatheredPortrait(
  targetCtx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  fallbackName: string,
  side: "left" | "right",
  box: { x: number; y: number; w: number; h: number },
  accentColor: string
) {
  const off = document.createElement("canvas");
  off.width = Math.max(1, Math.round(box.w));
  off.height = Math.max(1, Math.round(box.h));
  const octx = off.getContext("2d");
  if (!octx) return;

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    // Cover-fit with face-weighted top bias (22% from top)
    const scale = Math.max(off.width / img.naturalWidth, off.height / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const dx = (off.width - drawW) / 2;
    const dy = Math.min(0, (off.height - drawH) * 0.22);

    octx.save();
    octx.filter = "contrast(1.08) saturate(0.94) brightness(0.98)";
    octx.drawImage(img, dx, dy, drawW, drawH);
    octx.restore();

    // Soft feathered alpha mask so portrait melts into dark studio bg
    octx.globalCompositeOperation = "destination-in";

    // Radial soft vignette
    const rg = octx.createRadialGradient(
      off.width * (side === "left" ? 0.44 : 0.56),
      off.height * 0.38,
      Math.min(off.width, off.height) * 0.24,
      off.width * (side === "left" ? 0.44 : 0.56),
      off.height * 0.44,
      Math.max(off.width, off.height) * 0.68
    );
    rg.addColorStop(0, "rgba(0,0,0,1)");
    rg.addColorStop(0.68, "rgba(0,0,0,0.92)");
    rg.addColorStop(0.92, "rgba(0,0,0,0.28)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    octx.fillStyle = rg;
    octx.fillRect(0, 0, off.width, off.height);

    // Extra inner-edge fade toward center text & bottom fade toward table
    const innerFade =
      side === "left"
        ? octx.createLinearGradient(off.width * 0.55, 0, off.width, 0)
        : octx.createLinearGradient(off.width * 0.45, 0, 0, 0);
    innerFade.addColorStop(0, "rgba(0,0,0,1)");
    innerFade.addColorStop(1, "rgba(0,0,0,0)");
    octx.fillStyle = innerFade;
    octx.fillRect(0, 0, off.width, off.height);

    const bottomFade = octx.createLinearGradient(0, off.height * 0.55, 0, off.height);
    bottomFade.addColorStop(0, "rgba(0,0,0,1)");
    bottomFade.addColorStop(1, "rgba(0,0,0,0.08)");
    octx.fillStyle = bottomFade;
    octx.fillRect(0, 0, off.width, off.height);
  } else {
    // Sleek broadcast silhouette placeholder when no photo is provided
    const cx = off.width * (side === "left" ? 0.46 : 0.54);
    const cy = off.height * 0.36;
    const headR = Math.min(off.width, off.height) * 0.16;

    const glow = octx.createRadialGradient(cx, cy, headR * 0.2, cx, cy, Math.max(off.width, off.height) * 0.55);
    glow.addColorStop(0, "rgba(255,255,255,0.14)");
    glow.addColorStop(0.6, "rgba(255,255,255,0.04)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    octx.fillStyle = glow;
    octx.fillRect(0, 0, off.width, off.height);

    // Shoulders
    octx.fillStyle = "rgba(255,255,255,0.09)";
    octx.beginPath();
    octx.ellipse(cx, cy + headR * 2.55, headR * 1.95, headR * 1.55, 0, Math.PI, Math.PI * 2);
    octx.fill();

    // Head circle with monogram
    octx.beginPath();
    octx.arc(cx, cy, headR, 0, Math.PI * 2);
    octx.fillStyle = "rgba(255,255,255,0.12)";
    octx.fill();
    octx.lineWidth = 2.5;
    octx.strokeStyle = accentColor;
    octx.stroke();

    octx.fillStyle = "rgba(255,255,255,0.88)";
    octx.font = `800 ${Math.round(headR * 0.72)}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillText(getInitials(fallbackName), cx, cy + 2);
  }

  targetCtx.drawImage(off, box.x, box.y, box.w, box.h);
}

function drawAceTrackMark(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Crisp tennis ball icon
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#d9ff4d";
  ctx.fill();

  ctx.strokeStyle = "#0b0e13";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-11, 0, 12, -0.75, 0.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11, 0, 12, Math.PI - 0.75, Math.PI + 0.75);
  ctx.stroke();

  // Wordmark
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 22px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("ACETRACK", 24, 1);

  ctx.restore();
}

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/**
 * Renders a broadcast-grade ATP Tour "THE NUMBERS" match comparison poster
 * directly on an HTML5 Canvas and returns a crisp PNG data URL (`image/png`).
 * 100% client-side, zero API cost, supports real player photos.
 */
export async function renderAtpMatchPosterPng(
  profile: UserProfile,
  record: MatchRecord,
  options: AtpPosterOptions
): Promise<string> {
  const { width, height } = getPosterDimensions(options.ratio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  const isStory = options.ratio === "9:16";
  const isWide = options.ratio === "16:9";
  const accent = "#d9ff4d"; // Electric tennis lime (matches ATP yellow highlight)

  // 1. Studio dark background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#191e27");
  bg.addColorStop(0.45, "#0d1118");
  bg.addColorStop(1, "#05070a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle top studio spotlight behind names
  const topSpot = ctx.createRadialGradient(width * 0.5, height * 0.16, 40, width * 0.5, height * 0.2, width * 0.65);
  topSpot.addColorStop(0, "rgba(180, 200, 230, 0.18)");
  topSpot.addColorStop(0.55, "rgba(120, 140, 175, 0.06)");
  topSpot.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = topSpot;
  ctx.fillRect(0, 0, width, height);

  // Subtle left & right rim lights behind players
  const leftGlow = ctx.createRadialGradient(width * 0.16, height * 0.42, 20, width * 0.16, height * 0.42, width * 0.42);
  leftGlow.addColorStop(0, "rgba(217, 255, 77, 0.12)");
  leftGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, width, height);

  const rightGlow = ctx.createRadialGradient(width * 0.84, height * 0.42, 20, width * 0.84, height * 0.42, width * 0.42);
  rightGlow.addColorStop(0, "rgba(110, 168, 255, 0.12)");
  rightGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, width, height);

  // 2. Load & draw both player portraits
  const p1PhotoSrc =
    options.player1Photo ||
    (record.players[0] === profile.name ? profile.photoDataUrl : undefined) ||
    "";
  const p2PhotoSrc = options.player2Photo || "";

  const [img1, img2] = await Promise.all([loadImage(p1PhotoSrc), loadImage(p2PhotoSrc)]);

  const portraitBoxLeft = isWide
    ? { x: -20, y: 70, w: 620, h: 830 }
    : isStory
    ? { x: -40, y: 310, w: 620, h: 860 }
    : { x: -30, y: 150, w: 570, h: 720 };

  const portraitBoxRight = isWide
    ? { x: width - 600, y: 70, w: 620, h: 830 }
    : isStory
    ? { x: width - 580, y: 310, w: 620, h: 860 }
    : { x: width - 540, y: 150, w: 570, h: 720 };

  drawFeatheredPortrait(ctx, img1, record.players[0], "left", portraitBoxLeft, accent);
  drawFeatheredPortrait(ctx, img2, record.players[1], "right", portraitBoxRight, "rgba(255,255,255,0.4)");

  // Bottom grounding gradient so the stats table pops crisply
  const bottomVeil = ctx.createLinearGradient(0, height * 0.45, 0, height);
  bottomVeil.addColorStop(0, "rgba(5, 7, 10, 0)");
  bottomVeil.addColorStop(0.55, "rgba(5, 7, 10, 0.72)");
  bottomVeil.addColorStop(1, "rgba(5, 7, 10, 0.96)");
  ctx.fillStyle = bottomVeil;
  ctx.fillRect(0, 0, width, height);

  // 3. Top Header: "PLAYER 1" / "VS PLAYER 2" + "THE NUMBERS"
  const p1Label = getShortDisplayName(record.players[0]);
  const p2Label = getShortDisplayName(record.players[1]);
  const titleFontSize = isWide ? 82 : isStory ? 92 : 76;
  const headerTopY = isWide ? 96 : isStory ? 148 : 94;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;

  // Line 1: PLAYER 1
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${titleFontSize}px -apple-system, BlinkMacSystemFont, "Inter", "Arial Black", sans-serif`;
  ctx.fillText(p1Label, width / 2, headerTopY, width - 120);

  // Line 2: thin "VS" + bold PLAYER 2
  const line2Y = headerTopY + titleFontSize * 0.98;
  ctx.font = `300 ${Math.round(titleFontSize * 0.88)}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  const vsText = "VS ";
  const vsW = ctx.measureText(vsText).width;
  ctx.font = `900 ${titleFontSize}px -apple-system, BlinkMacSystemFont, "Inter", "Arial Black", sans-serif`;
  const p2W = Math.min(ctx.measureText(p2Label).width, width - 220);
  const totalLine2W = vsW + p2W;
  const startX = width / 2 - totalLine2W / 2;

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.86)";
  ctx.font = `300 ${Math.round(titleFontSize * 0.88)}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  ctx.fillText(vsText, startX, line2Y);

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${titleFontSize}px -apple-system, BlinkMacSystemFont, "Inter", "Arial Black", sans-serif`;
  ctx.fillText(p2Label, startX + vsW, line2Y, width - 220);
  ctx.restore();

  // Subtitle + Final Score Pill ("THE NUMBERS" / "6-4 · 7-5")
  const subY = line2Y + (isWide ? 66 : isStory ? 84 : 62);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = `700 ${isStory ? 24 : 20}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  ctx.fillText((options.subtitle || "THE NUMBERS").toUpperCase(), width / 2, subY);

  // Score pill directly below subtitle
  const scoreText = (record.finalScore || "MATCH RESULT").toUpperCase();
  const winnerTag = record.winner ? `  ·  ${getShortDisplayName(record.winner)} WINS` : "";
  const pillLabel = `${scoreText}${winnerTag}`;
  ctx.font = `800 ${isStory ? 24 : 21}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  const pillTextW = ctx.measureText(pillLabel).width;
  const pillW = Math.min(width - 120, pillTextW + 52);
  const pillH = isStory ? 48 : 42;
  const pillX = width / 2 - pillW / 2;
  const pillY = subY + (isStory ? 34 : 28);

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = "rgba(217, 255, 77, 0.14)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(217, 255, 77, 0.55)";
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillText(pillLabel, width / 2, pillY + pillH / 2 + 1, pillW - 28);
  ctx.restore();

  // 4. Frosted Dark Glass Stats Comparison Table (centerpiece)
  const rows = extractMatchPosterRows(record, options.showSets !== false, options.showStats !== false);
  const tableW = isWide ? 820 : isStory ? 920 : 860;
  const rowH = isWide ? 92 : isStory ? 116 : 86;
  const tableH = rows.length * rowH;
  const tableX = (width - tableW) / 2;
  const tableY = isWide
    ? height - tableH - 86
    : isStory
    ? 960
    : height - tableH - 118;

  ctx.save();
  drawRoundedRect(ctx, tableX, tableY, tableW, tableH, 24);
  ctx.fillStyle = "rgba(8, 11, 16, 0.80)";
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.stroke();

  // Clip inside table
  ctx.clip();

  // Vertical center divider
  ctx.beginPath();
  ctx.moveTo(tableX + tableW / 2, tableY);
  ctx.lineTo(tableX + tableW / 2, tableY + tableH);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  rows.forEach((row, idx) => {
    const ry = tableY + idx * rowH;
    const midY = ry + rowH / 2;

    if (row.highlight) {
      ctx.fillStyle = "rgba(217, 255, 77, 0.08)";
      ctx.fillRect(tableX, ry, tableW, rowH);
    }

    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(tableX, ry);
      ctx.lineTo(tableX + tableW, ry);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const leftNumX = tableX + tableW * 0.41;
    const rightNumX = tableX + tableW * 0.59;
    const leftLabelX = tableX + tableW * 0.19;
    const rightLabelX = tableX + tableW * 0.81;

    // Side labels (symmetric like ATP graphic)
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = row.highlight ? accent : "rgba(255, 255, 255, 0.78)";
    ctx.font = `700 ${isStory ? 22 : 19}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
    ctx.fillText(row.label, leftLabelX, midY, tableW * 0.28);
    ctx.fillText(row.label, rightLabelX, midY, tableW * 0.28);

    // Big bold numbers
    const leftVal = parseFloat(row.left);
    const rightVal = parseFloat(row.right);
    const leftLeads = !Number.isNaN(leftVal) && !Number.isNaN(rightVal) && leftVal > rightVal;
    const rightLeads = !Number.isNaN(leftVal) && !Number.isNaN(rightVal) && rightVal > leftVal;

    const longestValue = Math.max(row.left.length, row.right.length);
    const baseNumSize = isStory ? 54 : 46;
    const numSize = longestValue >= 4 ? Math.round(baseNumSize * 0.72) : longestValue === 3 ? Math.round(baseNumSize * 0.86) : baseNumSize;
    const numMaxWidth = tableW * 0.15;
    ctx.font = `900 ${numSize}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
    ctx.fillStyle = row.highlight ? accent : leftLeads ? "#ffffff" : "rgba(255, 255, 255, 0.78)";
    ctx.fillText(row.left, leftNumX, midY + 2, numMaxWidth);

    ctx.fillStyle = row.highlight ? accent : rightLeads ? "#ffffff" : "rgba(255, 255, 255, 0.78)";
    ctx.fillText(row.right, rightNumX, midY + 2, numMaxWidth);
  });
  ctx.restore();

  // Optional sticker badge (top-right corner)
  if (options.sticker && options.sticker !== "none") {
    const stickerMap: Record<string, string> = {
      winner: "★ CHAMPION",
      ace: "⚡ ACE KING",
      matchpoint: "● MATCH POINT",
      unbeatable: "◆ UNBEATABLE",
    };
    const badgeText = stickerMap[options.sticker] || "";
    if (badgeText) {
      ctx.save();
      ctx.font = `900 ${isStory ? 22 : 18}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
      const bw = ctx.measureText(badgeText).width + 36;
      const bh = 40;
      const bx = width - bw - 36;
      const by = 32;
      drawRoundedRect(ctx, bx, by, bw, bh, 20);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = "#0b0e13";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 1);
      ctx.restore();
    }
  }

  // Optional AI Coach commentary line below table (Story & Square)
  if (options.commentaryText && !isWide) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.74)";
    ctx.font = `500 ${isStory ? 24 : 18}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const lines = wrapCanvasLines(ctx, options.commentaryText, tableW - 40);
    const startY = tableY + tableH + (isStory ? 38 : 18);
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, startY + i * (isStory ? 34 : 24));
    });
    ctx.restore();
  }

  // 5. Footer metadata (left) + AceTrack broadcast logo (bottom-right)
  const footerY = height - (isStory ? 56 : 42);
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.50)";
  ctx.font = `600 ${isStory ? 20 : 17}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const dateLabel = record.createdAt
    ? new Date(record.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";
  const rawLocation = (profile.location || "").trim();
  const locationLabel =
    rawLocation && !/add your club or city/i.test(rawLocation) ? rawLocation : "AceTrack Court";
  const footerMeta = [locationLabel, dateLabel, record.durationLabel]
    .filter(Boolean)
    .join("  ·  ");
  ctx.fillText(footerMeta.toUpperCase(), 48, footerY);
  ctx.restore();

  drawAceTrackMark(ctx, width - 210, footerY, isStory ? 1.08 : 0.95);

  return canvas.toDataURL("image/png");
}

/**
 * Converts an SVG data URL to a PNG data URL via Canvas so Instagram/WhatsApp/Photos
 * can accept any AceTrack share card theme as a native image.
 */
export async function convertCardDataUrlToPng(cardDataUrl: string): Promise<string> {
  if (cardDataUrl.startsWith("data:image/png")) return cardDataUrl;
  const img = await loadImage(cardDataUrl);
  if (!img || !img.naturalWidth || !img.naturalHeight) return cardDataUrl;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return cardDataUrl;
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL("image/png");
}
