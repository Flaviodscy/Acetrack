import { getCoachInsights } from "./coachInsights";
import { getPersonalitySpec, resolveActiveMascot } from "./coachMascot";
import type { LiveStats } from "./liveStats";
import { getPointDisplay, type MatchState } from "./tennisScoring";
import type { MatchRecord, UserProfile } from "../types/domain";

export type CourtSurface = "Hard" | "Clay" | "Grass";

export type OpponentStyle =
  | "Aggressive Baseliner"
  | "Counterpuncher"
  | "Big Server"
  | "Serve & Volley"
  | "Left-Hander";

export type CompanionActionType =
  | "start-match"
  | "open-ai-camera"
  | "open-clips"
  | "open-social"
  | "open-profile"
  | "open-support"
  | "open-pro-compare";

export type CompanionAction = {
  label: string;
  type: CompanionActionType;
};

export type CompanionContext = {
  profile: UserProfile;
  matchRecords: MatchRecord[];
  liveMatch?: MatchState;
  liveStats?: LiveStats;
  isMatchLive: boolean;
  cameraClipCount: number;
  ownerUserId?: string;
  proBenchmarkNote?: string;
};

export type CompanionMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  source?: "live-llm" | "on-device";
  actions?: CompanionAction[];
  bullets?: string[];
};

export type CompanionReplyPayload = Omit<CompanionMessage, "id" | "role" | "createdAt">;

const SURFACE_PLANS: Record<
  CourtSurface,
  {
    headline: string;
    bullets: string[];
    equipmentTip: string;
  }
> = {
  Hard: {
    headline: "Hard court gameplan: take time away with clean first-strike depth.",
    bullets: [
      "Serve to wide targets on deuce and T on ad to open the forehand corner.",
      "Aim rally balls 1–1.5m above the net toward the deep middle third before redirecting.",
      "Step inside the baseline on short floaters and drive through your target."
    ],
    equipmentTip: "Baseline string tension reference: 52–54 lbs for balanced power and directional control."
  },
  Clay: {
    headline: "Clay court gameplan: build height, heavy spin, and patience.",
    bullets: [
      "Use high-margin topspin crosscourt to push your opponent behind the baseline.",
      "Deploy kick serves out wide to pull the returner into the alley and open the court.",
      "Look for the drop shot only when you've pushed your opponent 2+ meters deep."
    ],
    equipmentTip: "Clay string tension reference: 49–52 lbs (slightly lower) for extra pocketing and spin depth."
  },
  Grass: {
    headline: "Grass court gameplan: keep the ball low and finish points early.",
    bullets: [
      "Favor flat first serves to the T and body to rush the returner's swing.",
      "Use low knife slices to force awkward upward lifts below knee height.",
      "Follow deep approach shots forward and punch volleys into the open space."
    ],
    equipmentTip: "Grass string tension reference: 54–56 lbs (slightly firmer) for crisp volley control."
  }
};

const OPPONENT_ADJUSTMENTS: Record<OpponentStyle, string> = {
  "Aggressive Baseliner":
    "Against an aggressive baseliner, neutralize with deep heavy balls to the middle to cut off sharp angles, then strike first on short balls.",
  Counterpuncher:
    "Against a counterpuncher, avoid forcing low-percentage winners from deep — construct 4–6 ball patterns, bring them forward with slices/drops, and finish at the net.",
  "Big Server":
    "Against a big server, shorten your backswing on the return, prioritize blocking returns deep to the middle, and protect your own service games with high first-serve %.",
  "Serve & Volley":
    "Against a serve-and-volleyer, dip returns low at their shoelaces or mix in early lobs to make them hit defensive half-volleys.",
  "Left-Hander":
    "Against a left-hander, prepare for the wide sliding ad-side serve and attack their backhand wing using crosscourt forehands from the deuce side."
};

function getSkillExtremes(skills: UserProfile["skills"]): {
  strongest?: [string, number];
  weakest?: [string, number];
} {
  const entries = (skills ?? []).filter(([, val]) => val > 0);
  if (entries.length === 0) return {};
  entries.sort((a, b) => b[1] - a[1]);
  return {
    strongest: entries[0],
    weakest: entries[entries.length - 1]
  };
}

function formatServePct(won: number, played: number): string {
  if (played === 0) return "–";
  return `${Math.round((won / played) * 100)}%`;
}

/** Concise plain-text summary using ONLY real user telemetry. Never invents stats. */
export function buildTelemetrySummary(ctx: CompanionContext): string {
  const lines: string[] = [
    `Player: ${ctx.profile.name} (Rating: ${ctx.profile.rating || "unset"}, Level ${ctx.profile.level ?? 0})`,
    `Saved matches: ${ctx.matchRecords.length}`,
    `Camera clips saved: ${ctx.cameraClipCount}`
  ];

  const report = getCoachInsights(ctx.matchRecords, ctx.ownerUserId);
  if (report.sampleSize > 0) {
    lines.push(`Coach headline: ${report.headline}`);
    for (const ins of report.insights) {
      lines.push(`- ${ins.title}: ${ins.detail}`);
    }
    if (report.drill) {
      lines.push(`Recommended drill: ${report.drill.title}`);
    }
  } else {
    lines.push("No saved match history yet.");
  }

  const { strongest, weakest } = getSkillExtremes(ctx.profile.skills);
  if (strongest && weakest) {
    lines.push(`Strongest self/peer skill: ${strongest[0]} (${strongest[1]})`);
    if (weakest[0] !== strongest[0]) {
      lines.push(`Lowest self/peer skill: ${weakest[0]} (${weakest[1]})`);
    }
  }

  if (ctx.profile.favoritePro) {
    lines.push(`Favorite pro / benchmark: ${ctx.profile.favoritePro}`);
  }

  const gear = [
    ctx.profile.equipment?.racket && `Racket: ${ctx.profile.equipment.racket}`,
    ctx.profile.equipment?.strings && `Strings: ${ctx.profile.equipment.strings}`,
    ctx.profile.equipment?.tension && `Tension: ${ctx.profile.equipment.tension}`,
    ctx.profile.equipment?.headSize && `Head size: ${ctx.profile.equipment.headSize}`,
    ctx.profile.equipment?.grip && `Grip: ${ctx.profile.equipment.grip}`
  ].filter(Boolean);
  if (gear.length > 0) {
    lines.push(`Gear: ${gear.join(" | ")}`);
  }

  if (ctx.isMatchLive && ctx.liveMatch) {
    const [p0, p1] = getPointDisplay(ctx.liveMatch);
    const games = ctx.liveMatch.currentSet.games;
    lines.push(
      `Live match in progress: ${ctx.liveMatch.players[0]} vs ${ctx.liveMatch.players[1]}, games ${games[0]}-${games[1]}, points ${p0}-${p1}`
    );
    if (ctx.liveStats && ctx.liveStats.totalPoints > 0) {
      lines.push(
        `Live points won: ${ctx.liveStats.pointsWon[0]}-${ctx.liveStats.pointsWon[1]}, serve pts won: ${formatServePct(ctx.liveStats.servePointsWon[0], ctx.liveStats.servePointsPlayed[0])} vs ${formatServePct(ctx.liveStats.servePointsWon[1], ctx.liveStats.servePointsPlayed[1])}, breaks: ${ctx.liveStats.breaks[0]}-${ctx.liveStats.breaks[1]}`
      );
    }
  }

  return lines.join("\n");
}

export function generateGameplan(
  surface: CourtSurface,
  opponentStyle: OpponentStyle,
  ctx: CompanionContext
): CompanionReplyPayload {
  const surfacePlan = SURFACE_PLANS[surface];
  const oppNote = OPPONENT_ADJUSTMENTS[opponentStyle];
  const report = getCoachInsights(ctx.matchRecords, ctx.ownerUserId);

  const bullets = [...surfacePlan.bullets];
  if (report.drill) {
    bullets.push(`From your match history — practice: ${report.drill.title}.`);
  }
  bullets.push(surfacePlan.equipmentTip);

  const personalNote =
    report.sampleSize > 0
      ? ` Tailored with your last ${report.sampleSize} saved match${report.sampleSize === 1 ? "" : "es"} (${report.headline}).`
      : " Once you save matches, I'll fold your real serve/error trends right into these plans.";

  return {
    content: `${surfacePlan.headline} ${oppNote}${personalNote}`,
    bullets,
    source: "on-device",
    actions: [
      { label: "Start Match", type: "start-match" },
      { label: "Open AI Camera", type: "open-ai-camera" }
    ]
  };
}

export function generateCompanionReply(
  prompt: string,
  ctx: CompanionContext
): CompanionReplyPayload {
  const q = prompt.toLowerCase();

  // 1. Live match advice
  if (/\b(live|right now|this match|current score|streak|break)\b/.test(q)) {
    if (!ctx.isMatchLive || !ctx.liveMatch) {
      return {
        content:
          "You don't have a live match running right now. Start a match and score a few points, and I'll break down your serve percentage, breaks, and momentum live.",
        source: "on-device",
        actions: [
          { label: "Start Match", type: "start-match" },
          { label: "Open AI Camera", type: "open-ai-camera" }
        ]
      };
    }

    const [p0, p1] = getPointDisplay(ctx.liveMatch);
    const games = ctx.liveMatch.currentSet.games;
    const stats = ctx.liveStats;
    const s0Pct = stats ? formatServePct(stats.servePointsWon[0], stats.servePointsPlayed[0]) : "–";
    const s1Pct = stats ? formatServePct(stats.servePointsWon[1], stats.servePointsPlayed[1]) : "–";
    const bullets: string[] = [
      `Current score: ${ctx.liveMatch.players[0]} ${games[0]}–${games[1]} ${ctx.liveMatch.players[1]} (${p0}–${p1}).`,
      `Serve points won: ${ctx.liveMatch.players[0]} ${s0Pct} vs ${ctx.liveMatch.players[1]} ${s1Pct}.`
    ];
    if (stats) {
      bullets.push(`Service breaks: ${stats.breaks[0]}–${stats.breaks[1]}.`);
      if (stats.currentStreak.side !== undefined && stats.currentStreak.length >= 2) {
        bullets.push(
          `Momentum streak: ${ctx.liveMatch.players[stats.currentStreak.side]} has won ${stats.currentStreak.length} straight points.`
        );
      }
      if (stats.unforcedErrors[0] > stats.unforcedErrors[1]) {
        bullets.push("Adjustment: raise net clearance and play 3–4 balls crosscourt before pulling the trigger.");
      } else if (stats.servePointsPlayed[0] > 0 && stats.servePointsWon[0] / stats.servePointsPlayed[0] < 0.55) {
        bullets.push("Adjustment: aim more first serves to the body or T to protect your service hold.");
      } else {
        bullets.push("Adjustment: keep making the returner play an extra ball on big 30–30 and deuce points.");
      }
    }

    return {
      content: `Here's your live read on ${ctx.liveMatch.players[0]} vs ${ctx.liveMatch.players[1]}:`,
      bullets,
      source: "on-device",
      actions: [{ label: "Open AI Camera", type: "open-ai-camera" }]
    };
  }

  // 2. Match history / weakness / stats
  if (/\b(last match|analyze|analysis|stats|losing|weakness|record|tiebreak|history|insight|matches)\b/.test(q)) {
    const report = getCoachInsights(ctx.matchRecords, ctx.ownerUserId);
    if (report.sampleSize === 0) {
      return {
        content:
          "You have no saved matches yet, so I won't invent fake stats. Play and save a match (tag winners, errors, and aces during live scoring) and I'll analyze your real patterns right away.",
        source: "on-device",
        actions: [
          { label: "Start Match", type: "start-match" },
          { label: "Open AI Camera", type: "open-ai-camera" }
        ]
      };
    }

    const bullets = report.insights.map((ins) => `${ins.title} — ${ins.detail}`);
    if (report.drill) {
      bullets.push(`Next drill (${report.drill.title}): ${report.drill.steps[0]}`);
    }

    return {
      content: `${report.headline} (Based on your last ${report.sampleSize} saved match${report.sampleSize === 1 ? "" : "es"}.)`,
      bullets,
      source: "on-device",
      actions: [
        { label: "Start Match", type: "start-match" },
        { label: "View Camera Clips", type: "open-clips" }
      ]
    };
  }

  // 3. Camera AI / bounce / line calls / clips / live link
  if (/\b(camera|track|line call|bounce|clip|highlight|reel|watch|spectator|homography|calibrate)\b/.test(q)) {
    return {
      content: `AceTrack's AI Camera tracks rallies, projects bounces onto a 2D court map, calls IN/OUT, and saves dead-time trimmed clips. You currently have ${ctx.cameraClipCount} saved camera clip${ctx.cameraClipCount === 1 ? "" : "s"}.`,
      bullets: [
        "Mount your phone behind the baseline so all 4 singles/doubles court corners are visible.",
        "Drag the 4 handles until the box turns neon green with projected ITF lines, then tap Lock Court.",
        "Enable Auto-Score for hands-free scoring (with 1-tap Flip / Undo override) and Voice Calls for 'Out!' audio.",
        "Use Live Link → Go live inside Live Match to share a real-time ?watch= scoreboard URL with friends."
      ],
      source: "on-device",
      actions: [
        { label: "Open AI Camera", type: "open-ai-camera" },
        { label: "View Camera Clips", type: "open-clips" }
      ]
    };
  }

  // 4. Surface / opponent tactics
  if (/\b(clay|grass|hard|counterpuncher|pusher|lefty|left-hand|big server|serve & volley|volley|baseliner|gameplan|strategy|tactic)\b/.test(q)) {
    const surface: CourtSurface = q.includes("clay")
      ? "Clay"
      : q.includes("grass")
        ? "Grass"
        : "Hard";
    const opp: OpponentStyle =
      q.includes("lefty") || q.includes("left-hand")
        ? "Left-Hander"
        : q.includes("pusher") || q.includes("counterpuncher")
          ? "Counterpuncher"
          : q.includes("big server")
            ? "Big Server"
            : q.includes("volley")
              ? "Serve & Volley"
              : "Aggressive Baseliner";
    return generateGameplan(surface, opp, ctx);
  }

  // 5. Profile / skills / equipment / favorite pro
  if (/\b(skill|racket|string|shoe|gear|equipment|pro|profile|rating)\b/.test(q)) {
    const { strongest, weakest } = getSkillExtremes(ctx.profile.skills);
    const bullets: string[] = [];
    if (strongest) bullets.push(`Highest skill: ${strongest[0]} (${strongest[1]}).`);
    if (weakest && strongest && weakest[0] !== strongest[0]) {
      bullets.push(`Best growth area: ${weakest[0]} (${weakest[1]}).`);
    }
    if (ctx.profile.equipment?.racket) bullets.push(`Racket: ${ctx.profile.equipment.racket}.`);
    if (ctx.profile.equipment?.strings) bullets.push(`Strings: ${ctx.profile.equipment.strings}.`);
    if (ctx.profile.equipment?.tension) bullets.push(`Tension: ${ctx.profile.equipment.tension}.`);
    if (ctx.profile.equipment?.headSize) bullets.push(`Head size: ${ctx.profile.equipment.headSize}.`);
    if (ctx.profile.equipment?.grip) bullets.push(`Grip: ${ctx.profile.equipment.grip}.`);
    if (ctx.profile.favoritePro) bullets.push(`Pro comparison: ${ctx.profile.favoritePro}.`);

    if (bullets.length === 0) {
      return {
        content:
          "Your skills and equipment aren't filled in yet. Add your racket, strings, and initial skill ratings on your Profile so I can tailor tips to your game.",
        source: "on-device",
        actions: [{ label: "Edit Profile", type: "open-profile" }]
      };
    }

    return {
      content: `Here's what I see on your profile (${ctx.profile.name}):`,
      bullets,
      source: "on-device",
      actions: [{ label: "Edit Profile", type: "open-profile" }]
    };
  }

  // 6. Drills / serve / forehand / backhand / warm-up / mental
  if (/\b(compare|comparar|pro benchmark|top 100|atp|wta|sinner|alcaraz|djokovic|swiatek|sabalenka)\b/.test(q)) {
    const mascot = resolveActiveMascot(ctx.profile.coachMascot);
    if (ctx.proBenchmarkNote) {
      return {
        content: `${mascot.name} here — using your cached pro reference: ${ctx.proBenchmarkNote}`,
        source: "on-device",
        actions: [{ label: "Compare with a Pro", type: "open-pro-compare" }]
      };
    }
    return {
      content: `${mascot.name} here! Open Compare with a Pro to pick an ATP or WTA player and see how your AceTrack match stats stack up against pro tour averages.`,
      source: "on-device",
      actions: [{ label: "Compare with a Pro", type: "open-pro-compare" }]
    };
  }

  if (/\b(drill|practice|warm|serve|forehand|backhand|mental|nerve|focus|consistency)\b/.test(q)) {
    if (q.includes("serve")) {
      return {
        content: "Here's a focused serve progression to build free points without sacrificing consistency:",
        bullets: [
          "Cone Targets: hit 10 first serves wide and 10 to the T on both deuce and ad sides — aim for 6+/10 in.",
          "Kick Second Serve: brush up behind the ball from 7 o'clock to 1 o'clock with relaxed wrist speed.",
          "Plus-One Shadow: serve, immediately recover to center, and hit an aggressive imaginary first groundstroke."
        ],
        source: "on-device",
        actions: [{ label: "Open AI Camera", type: "open-ai-camera" }]
      };
    }
    if (q.includes("mental") || q.includes("nerve") || q.includes("focus")) {
      return {
        content: "Between-point reset routine used by high-level competitors:",
        bullets: [
          "3 seconds of positive physical release: turn away from the net and drop your shoulders.",
          "Pick one concrete target (never 'don't miss') before bouncing the ball twice.",
          "Use the same 16–20 second breathing rhythm on break points and 0–0 points alike."
        ],
        source: "on-device"
      };
    }
    if (q.includes("warm")) {
      return {
        content: "A quick 10-minute court warm-up to start sharp in game 1:",
        bullets: [
          "2 min dynamic footwork: side shuffles, split-steps, hip openers, and shoulder bands.",
          "3 min mini-tennis focusing on clean contact out in front and soft hands.",
          "3 min deep baseline crosscourt rallies (aim 1–2m above the net).",
          "2 min overheads, volleys, and 6–8 relaxed tempo serves per side."
        ],
        source: "on-device",
        actions: [{ label: "Start Match", type: "start-match" }]
      };
    }
    return {
      content: "Try this high-percentage consistency drill in your next hit:",
      bullets: [
        "10-Ball Crosscourt Rally: count consecutive balls clearing 1–2m above the net; reset on any unforced error.",
        "Deep-Zone Scoring: award 1 bonus point only when your ball lands past the service line.",
        "Use AI Camera to capture rallies and review real bounce spots afterwards."
      ],
      source: "on-device",
      actions: [{ label: "Open AI Camera", type: "open-ai-camera" }]
    };
  }

  // 7. Social / find players
  if (/\b(friend|nearby|opponent|challenge|social|find player|partner)\b/.test(q)) {
    return {
      content:
        "You can find real GPS-enabled AceTrack players, search by name, send friend requests, poke, and issue challenges from the Social tab.",
      source: "on-device",
      actions: [{ label: "Open Social", type: "open-social" }]
    };
  }

  // 7b. Human Support / Admin / Bug report / Feature request (EN + PT)
  if (/\b(support|suporte|admin|bug|erro|broken|quebrou|contact|contato|human|humano|flavio|ajuda|feedback|feature|sugest)\b/.test(q)) {
    const mascot = resolveActiveMascot(ctx.profile.coachMascot);
    return {
      content: `I'm ${mascot.name}, and I can send your message straight to the AceTrack Admin Support team! Tap below to report a bug, share an idea, or ask the admin directly.`,
      source: "on-device",
      actions: [{ label: "Message Admin Support", type: "open-support" }]
    };
  }

  // 8. General fallback
  const mascot = resolveActiveMascot(ctx.profile.coachMascot);
  const report = getCoachInsights(ctx.matchRecords, ctx.ownerUserId);
  const statusLine = ctx.isMatchLive
    ? "Your live match is active — ask me for a live adjustment anytime."
    : report.sampleSize > 0
      ? `I have ${report.sampleSize} saved match${report.sampleSize === 1 ? "" : "es"} ready to analyze.`
      : "No saved matches yet — start a match or ask for a surface gameplan.";

  return {
    content: `I'm ${mascot.name}, your AceTrack AI Coach. ${statusLine} Try asking me to:`,
    bullets: [
      "Analyze my saved matches and weaknesses",
      "Build a clay, hard, or grass court gameplan",
      "Give me a serve, warm-up, or mental reset drill",
      "Send a direct message to Admin Support"
    ],
    source: "on-device",
    actions: [
      { label: "Start Match", type: "start-match" },
      { label: "Message Admin Support", type: "open-support" }
    ]
  };
}

export function createWelcomeMessage(ctx: CompanionContext): CompanionMessage {
  const mascot = resolveActiveMascot(ctx.profile.coachMascot);
  const personality = getPersonalitySpec(mascot.personality);
  const report = getCoachInsights(ctx.matchRecords, ctx.ownerUserId);
  let content = `Hey ${ctx.profile.name}! I'm ${mascot.name}, your AceTrack mascot coach. ${personality.greetingPrefix}`;
  const actions: CompanionAction[] = [];

  if (ctx.isMatchLive && ctx.liveMatch) {
    const [p0, p1] = getPointDisplay(ctx.liveMatch);
    content += ` Your live match (${ctx.liveMatch.players[0]} vs ${ctx.liveMatch.players[1]}) is at ${ctx.liveMatch.currentSet.games[0]}–${ctx.liveMatch.currentSet.games[1]} (${p0}–${p1}). Ask for live adjustments or open AI Camera.`;
    actions.push({ label: "Open AI Camera", type: "open-ai-camera" });
  } else if (report.sampleSize > 0) {
    content += ` I'm tracking ${report.sampleSize} saved match${report.sampleSize === 1 ? "" : "es"}. ${report.headline}`;
    actions.push({ label: "Start Match", type: "start-match" });
    actions.push({ label: "Message Admin Support", type: "open-support" });
  } else {
    content += ` Start a match, ask me any tennis question, or tap Customize to make me truly yours!`;
    actions.push({ label: "Start Match", type: "start-match" });
    actions.push({ label: "Message Admin Support", type: "open-support" });
  }

  return {
    id: `welcome-${Date.now()}`,
    role: "assistant",
    content,
    createdAt: new Date().toISOString(),
    source: "on-device",
    actions
  };
}
