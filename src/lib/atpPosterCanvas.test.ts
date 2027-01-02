import { afterEach, describe, expect, it, vi } from "vitest";
import { extractMatchPosterRows, getPosterDimensions } from "./atpPosterCanvas";
import type { MatchRecord } from "../types/domain";
// @ts-expect-error JS serverless route has no .d.ts declaration
import coachHandler from "../../api/coach-chat.js";

function makeRecord(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    id: "m1",
    userId: "u1",
    createdAt: "2027-01-02T15:00:00.000Z",
    players: ["Carlos Alcaraz", "Jannik Sinner"],
    winner: "Carlos Alcaraz",
    status: "completed",
    finalScore: "6-4, 7-6",
    durationLabel: "1h 48m",
    sets: [
      { games: [6, 4] },
      { games: [7, 6] },
    ],
    scoringState: {} as any,
    stats: {
      aces: [7, 4],
      winners: [24, 19],
      unforcedErrors: [14, 18],
    },
    serveStats: {
      firstServesIn: [42, 39],
      firstServesTotal: [60, 60],
      firstServePointsWon: [31, 28],
      secondServesIn: [16, 18],
      secondServesTotal: [18, 21],
      secondServePointsWon: [10, 9],
      doubleFaults: [2, 3],
    },
    ...overrides,
  };
}

function mockRes() {
  let body = "";
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    setHeader(k: string, v: string) {
      this.headers[k] = v;
    },
    end(chunk?: string) {
      if (chunk) body += chunk;
    },
    json() {
      return JSON.parse(body || "{}");
    },
  };
  return res;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("ATP Broadcast Poster helpers", () => {
  it("returns crisp high-res dimensions for 1:1, 9:16, and 16:9", () => {
    expect(getPosterDimensions("1:1")).toEqual({ width: 1080, height: 1080 });
    expect(getPosterDimensions("9:16")).toEqual({ width: 1080, height: 1920 });
    expect(getPosterDimensions("16:9")).toEqual({ width: 1600, height: 900 });
  });

  it("extracts ATP-style stat comparison rows with highlighted total row", () => {
    const rows = extractMatchPosterRows(makeRecord(), true, true);
    expect(rows.map((r) => r.label)).toEqual([
      "SETS WON",
      "GAMES WON",
      "ACES",
      "WINNERS",
      "1ST SERVE",
      "TOTAL PTS+",
    ]);
    expect(rows[0]).toEqual({ label: "SETS WON", left: "2", right: "0" });
    expect(rows[1]).toEqual({ label: "GAMES WON", left: "13", right: "10" });
    expect(rows[2]).toEqual({ label: "ACES", left: "7", right: "4" });
    expect(rows[4]).toEqual({ label: "1ST SERVE", left: "70%", right: "65%" });
    expect(rows[5].highlight).toBe(true);
  });
});

describe("AI Coach free-tier waterfall (api/coach-chat.js)", () => {
  it("uses Groq (Llama 3.3 70B) first when GROQ_API_KEY is configured", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test_dummy");
    vi.stubEnv("GEMINI_API_KEY", "gm_test_dummy");
    vi.stubEnv("NVIDIA_API_KEY", "");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Keep attacking the backhand." } }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const req: any = {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.10" },
      body: { messages: [{ role: "user", content: "Tips?" }], telemetry: "2 matches" },
    };
    const res = mockRes();
    await coachHandler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ reply: "Keep attacking the backhand.", provider: "groq" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("api.groq.com");
  });

  it("falls back to Google Gemini Flash when Groq fails", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test_dummy");
    vi.stubEnv("GEMINI_API_KEY", "gm_test_dummy");
    vi.stubEnv("NVIDIA_API_KEY", "");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Focus on first-serve percentage." }] } }],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const req: any = {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.11" },
      body: { messages: [{ role: "user", content: "How to improve?" }], telemetry: "5 matches" },
    };
    const res = mockRes();
    await coachHandler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ reply: "Focus on first-serve percentage.", provider: "gemini" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("generativelanguage.googleapis.com");
  });

  it("returns clean local fallback when no API keys are configured", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("NVIDIA_API_KEY", "");

    const req: any = {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.12" },
      body: { messages: [{ role: "user", content: "Hi" }], telemetry: "" },
    };
    const res = mockRes();
    await coachHandler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ fallback: true });
  });
});
