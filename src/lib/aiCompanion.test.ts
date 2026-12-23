import { describe, expect, it } from "vitest";
import {
  buildTelemetrySummary,
  generateCompanionReply,
  generateGameplan,
  type CompanionContext
} from "./aiCompanion";
import { createMatch, scorePoint } from "./tennisScoring";
import { getLiveStats } from "./liveStats";
import type { MatchRecord, UserProfile } from "../types/domain";

function makeProfile(overrides?: Partial<UserProfile>): UserProfile {
  return {
    name: "Flavio",
    shortName: "Flavio",
    avatar: "FL",
    portrait: "portrait-a",
    location: "Miami, FL",
    rating: "4.0",
    level: 3,
    xp: 240,
    xpText: "240 Ace XP",
    hand: "Right-handed",
    skills: [
      ["Forehand", 78],
      ["Backhand", 61],
      ["Serve", 74],
      ["Volley", 55],
      ["Slice", 64],
      ["Movement", 72]
    ],
    equipment: {
      racket: "Babolat Pure Aero",
      headSize: "100 sq in",
      strings: "RPM Blast",
      tension: "52 lbs",
      grip: "Tourna Grip"
    },
    favoritePro: "Carlos Alcaraz",
    ...overrides
  };
}

function makeBaseContext(overrides?: Partial<CompanionContext>): CompanionContext {
  return {
    profile: makeProfile(),
    matchRecords: [],
    isMatchLive: false,
    cameraClipCount: 0,
    ownerUserId: "u1",
    ...overrides
  };
}

describe("aiCompanion", () => {
  it("never fabricates match stats when match history is empty", () => {
    const reply = generateCompanionReply("Analyze my last match stats", makeBaseContext());
    expect(reply.content.toLowerCase()).toContain("no saved matches");
    expect(reply.actions?.some((a) => a.type === "start-match")).toBe(true);
  });

  it("cites real match stats and consistency drill when saved matches have high errors", () => {
    const record: MatchRecord = {
      id: "m1",
      userId: "u1",
      sideUserIds: ["u1", "u2"],
      createdAt: "2026-12-20T12:00:00.000Z",
      players: ["Flavio", "Alex"],
      winner: "Alex",
      finalScore: "4-6 3-6",
      durationLabel: "1h 12m",
      sets: [
        { games: [4, 6], winner: 1 },
        { games: [3, 6], winner: 1 }
      ],
      scoringState: {
        players: ["Flavio", "Alex"],
        pointScore: [0, 0],
        sets: [
          { games: [4, 6], winner: 1 },
          { games: [3, 6], winner: 1 }
        ],
        currentSet: { games: [0, 0] },
        server: 0,
        tiebreak: false,
        winner: 1,
        history: []
      },
      stats: {
        aces: [1, 2],
        winners: [7, 14],
        unforcedErrors: [19, 8]
      }
    };
    const reply = generateCompanionReply(
      "Why am I losing? Analyze my weakness",
      makeBaseContext({ matchRecords: [record] })
    );
    expect(reply.bullets?.some((b) => b.includes("19 unforced errors"))).toBe(true);
    expect(reply.bullets?.some((b) => b.includes("10-Ball Crosscourt Rally"))).toBe(true);
  });

  it("cites live score, serve %, and breaks when a match is live", () => {
    let live = createMatch(["Flavio", "Alex"]);
    live = scorePoint(live, 1);
    live = scorePoint(live, 1);
    live = scorePoint(live, 1);
    live = scorePoint(live, 1); // Break for Alex (0-1)
    live = scorePoint(live, 0); // 15-0
    const stats = getLiveStats(live, { aces: [0, 0], winners: [1, 2], unforcedErrors: [2, 0] });
    const reply = generateCompanionReply(
      "Give me a live match tip right now",
      makeBaseContext({ isMatchLive: true, liveMatch: live, liveStats: stats })
    );
    expect(reply.bullets?.some((b) => b.includes("0–1"))).toBe(true);
    expect(reply.bullets?.some((b) => b.includes("Service breaks: 0–1"))).toBe(true);
  });

  it("builds a clay + left-hander tactical gameplan with drills and tension note", () => {
    const plan = generateGameplan("Clay", "Left-Hander", makeBaseContext());
    expect(plan.content).toContain("Clay court gameplan");
    expect(plan.content).toContain("left-hander");
    expect(plan.bullets && plan.bullets.length >= 4).toBe(true);
    expect(plan.actions?.some((a) => a.type === "open-ai-camera")).toBe(true);
  });

  it("guides camera calibration and returns open-ai-camera action pill", () => {
    const reply = generateCompanionReply(
      "How do I calibrate the AI camera for line calls?",
      makeBaseContext({ cameraClipCount: 3 })
    );
    expect(reply.content).toContain("3 saved camera clips");
    expect(reply.actions?.some((a) => a.type === "open-ai-camera")).toBe(true);
    expect(reply.actions?.some((a) => a.type === "open-clips")).toBe(true);
  });

  it("reads real profile skills and equipment when asked", () => {
    const reply = generateCompanionReply("Check my skills and racket gear", makeBaseContext());
    expect(reply.bullets?.some((b) => b.includes("Forehand (78)"))).toBe(true);
    expect(reply.bullets?.some((b) => b.includes("Volley (55)"))).toBe(true);
    expect(reply.bullets?.some((b) => b.includes("Babolat Pure Aero"))).toBe(true);
    expect(reply.actions?.some((a) => a.type === "open-profile")).toBe(true);

    const summary = buildTelemetrySummary(makeBaseContext());
    expect(summary).toContain("Carlos Alcaraz");
  });
});
