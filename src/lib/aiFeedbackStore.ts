import type { ClipBounceMeta } from "./clipStore";
import { safeRandomId } from "./safeId";

export type AiFeedbackSample = {
  id: string;
  createdAt: string;
  matchId: string;
  action: "confirm" | "flip" | "undo";
  suggestedWinner: 0 | 1;
  actualWinner?: 0 | 1;
  endReason: string;
  shotCount: number;
  bounces: ClipBounceMeta[];
};

const FEEDBACK_KEY = "acetrack:ai-feedback-v1";
const MAX_SAMPLES = 500;

export function listAiFeedbackSamples(): AiFeedbackSample[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AiFeedbackSample[]) : [];
  } catch {
    return [];
  }
}

export function recordAiFeedbackSample(sample: Omit<AiFeedbackSample, "id" | "createdAt">): AiFeedbackSample {
  const entry: AiFeedbackSample = {
    ...sample,
    id: safeRandomId(),
    createdAt: new Date().toISOString()
  };
  if (typeof window !== "undefined") {
    try {
      const existing = listAiFeedbackSamples();
      const next = [entry, ...existing].slice(0, MAX_SAMPLES);
      window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return entry;
}
