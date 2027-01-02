import type {
  CoachMascotConfig,
  MascotAccessory,
  MascotArchetype,
  MascotPalette,
  MascotPersonality
} from "../types/domain";

const MASCOT_STORAGE_KEY = "acetrack:coach-mascot-config";

export const DEFAULT_COACH_MASCOT: CoachMascotConfig = {
  name: "Ace",
  archetype: "ace-ball",
  palette: "lime",
  accessory: "headband",
  personality: "mentor",
  customized: false
};

export const MASCOT_ARCHETYPES: Array<{
  id: MascotArchetype;
  label: string;
  tagline: string;
  defaultName: string;
}> = [
  { id: "ace-ball", label: "Ace", tagline: "Classic Tennis Ball", defaultName: "Ace" },
  { id: "smash-racket", label: "Racket", tagline: "Power Tennis Racket", defaultName: "Racket" },
  { id: "champ-trophy", label: "Champ", tagline: "Grand Slam Trophy", defaultName: "Champ" },
  { id: "ball-machine", label: "Cannon", tagline: "Serve Ball Machine", defaultName: "Cannon" },
  { id: "ball-can", label: "Pop", tagline: "Fresh Tennis Ball Can", defaultName: "Pop" }
];

const LEGACY_ARCHETYPE_MAP: Record<string, MascotArchetype> = {
  "smash-fox": "smash-racket",
  "clay-owl": "champ-trophy",
  "volley-bot": "ball-machine",
  "spark-cat": "ball-can"
};

export const MASCOT_PALETTES: Array<{
  id: MascotPalette;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  ink: string;
  glow: string;
}> = [
  { id: "lime", label: "Court Lime", primary: "#cdea5f", secondary: "#213318", accent: "#9fc63a", ink: "#14210c", glow: "rgba(205, 234, 95, 0.35)" },
  { id: "clay", label: "Clay Sunset", primary: "#f28c52", secondary: "#4d2316", accent: "#d65a31", ink: "#2b1008", glow: "rgba(242, 140, 82, 0.35)" },
  { id: "ocean", label: "Hard Court", primary: "#5ec4ff", secondary: "#102845", accent: "#2589e6", ink: "#081b30", glow: "rgba(94, 196, 255, 0.35)" },
  { id: "gold", label: "Slam Gold", primary: "#f7cf54", secondary: "#36280d", accent: "#d99e1e", ink: "#241905", glow: "rgba(247, 207, 84, 0.35)" },
  { id: "berry", label: "Night Session", primary: "#c084fc", secondary: "#281442", accent: "#9333ea", ink: "#1a0a2e", glow: "rgba(192, 132, 252, 0.35)" }
];

export const MASCOT_ACCESSORIES: Array<{ id: MascotAccessory; label: string }> = [
  { id: "headband", label: "Headband" },
  { id: "visor", label: "Visor" },
  { id: "shades", label: "Shades" },
  { id: "crown", label: "Crown" },
  { id: "whistle", label: "Whistle" },
  { id: "none", label: "None" }
];

export const MASCOT_PERSONALITIES: Array<{
  id: MascotPersonality;
  label: string;
  description: string;
  promptDirective: string;
  greetingPrefix: string;
}> = [
  {
    id: "mentor",
    label: "Encouraging Mentor",
    description: "Warm, practical, supportive coaching",
    promptDirective: "Speak as a warm, encouraging, practical tennis mentor who celebrates progress and gives clear actionable tips.",
    greetingPrefix: "Ready to sharpen your game today?"
  },
  {
    id: "tactician",
    label: "Tactical Analyst",
    description: "Sharp stats, patterns, percentages",
    promptDirective: "Speak as a crisp ATP/WTA tactical analyst focused on shot patterns, percentages, court geometry, and high-margin decisions.",
    greetingPrefix: "Let's look at the numbers and build a winning pattern."
  },
  {
    id: "hype",
    label: "Hype Coach",
    description: "High-energy locker-room motivation",
    promptDirective: "Speak with upbeat, high-energy courtside motivation — punchy, positive, and fired up without being cheesy.",
    greetingPrefix: "Let's go! Time to bring big energy to the court."
  },
  {
    id: "zen",
    label: "Calm Zen",
    description: "Composed, mental-game clarity",
    promptDirective: "Speak with calm, grounded, mindfulness-oriented clarity — emphasizing breath, reset routines, and playing one point at a time.",
    greetingPrefix: "Deep breath, quiet mind — one point at a time."
  },
  {
    id: "banter",
    label: "Playful Banter",
    description: "Friendly wit & tennis humor",
    promptDirective: "Speak with lighthearted, friendly tennis banter and clever humor while still delivering genuinely helpful coaching.",
    greetingPrefix: "Shoes laced, strings fresh? Let's talk tennis."
  }
];

export function getPaletteSpec(palette: MascotPalette) {
  return MASCOT_PALETTES.find((p) => p.id === palette) ?? MASCOT_PALETTES[0];
}

export function getPersonalitySpec(personality: MascotPersonality) {
  return MASCOT_PERSONALITIES.find((p) => p.id === personality) ?? MASCOT_PERSONALITIES[0];
}

export function normalizeMascotConfig(raw?: Partial<CoachMascotConfig> | null): CoachMascotConfig {
  const mappedArchetype = raw?.archetype
    ? (LEGACY_ARCHETYPE_MAP[String(raw.archetype)] ?? raw.archetype)
    : undefined;
  const archetype = MASCOT_ARCHETYPES.some((a) => a.id === mappedArchetype)
    ? (mappedArchetype as MascotArchetype)
    : DEFAULT_COACH_MASCOT.archetype;
  const palette = MASCOT_PALETTES.some((p) => p.id === raw?.palette)
    ? (raw!.palette as MascotPalette)
    : DEFAULT_COACH_MASCOT.palette;
  const accessory = MASCOT_ACCESSORIES.some((a) => a.id === raw?.accessory)
    ? (raw!.accessory as MascotAccessory)
    : DEFAULT_COACH_MASCOT.accessory;
  const personality = MASCOT_PERSONALITIES.some((p) => p.id === raw?.personality)
    ? (raw!.personality as MascotPersonality)
    : DEFAULT_COACH_MASCOT.personality;
  const cleanedName = String(raw?.name || "").trim().slice(0, 24) || DEFAULT_COACH_MASCOT.name;

  return {
    name: cleanedName,
    archetype,
    palette,
    accessory,
    personality,
    customized: Boolean(raw?.customized)
  };
}

export function loadLocalMascotConfig(): CoachMascotConfig | null {
  try {
    const raw = localStorage.getItem(MASCOT_STORAGE_KEY);
    if (!raw) return null;
    return normalizeMascotConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLocalMascotConfig(config: CoachMascotConfig) {
  try {
    localStorage.setItem(MASCOT_STORAGE_KEY, JSON.stringify(normalizeMascotConfig(config)));
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveActiveMascot(profileMascot?: CoachMascotConfig): CoachMascotConfig {
  if (profileMascot) return normalizeMascotConfig(profileMascot);
  const local = loadLocalMascotConfig();
  if (local) return local;
  return { ...DEFAULT_COACH_MASCOT };
}
