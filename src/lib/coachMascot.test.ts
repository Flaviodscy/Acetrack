import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_COACH_MASCOT,
  normalizeMascotConfig,
  resolveActiveMascot,
  saveLocalMascotConfig
} from "./coachMascot";
import { createWelcomeMessage, generateCompanionReply, type CompanionContext } from "./aiCompanion";
import {
  listMySupportMessages,
  replyToSupportMessage,
  submitSupportMessage
} from "../backend/supportMessageRepository";
// @ts-expect-error JS serverless route has no .d.ts declaration
import coachHandler from "../../api/coach-chat.js";

function makeContext(overrides: Partial<CompanionContext> = {}): CompanionContext {
  return {
    profile: {
      name: "Flavio",
      shortName: "Flavio",
      avatar: "FG",
      portrait: "tone-1",
      location: "Toronto",
      rating: "4.5",
      level: 5,
      xp: 80,
      xpText: "80 XP",
      hand: "Right",
      favoritePro: "Alcaraz",
      skills: [["Forehand", 80]],
      equipment: {
        racket: "Babolat Pure Aero",
        headSize: "100",
        strings: "RPM Blast",
        tension: "52 lbs",
        grip: "4 3/8"
      },
      coachMascot: {
        name: "RafaBot",
        archetype: "smash-racket",
        palette: "clay",
        accessory: "headband",
        personality: "hype",
        customized: true
      }
    },
    matchRecords: [],
    isMatchLive: false,
    cameraClipCount: 0,
    ...overrides
  };
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Coach Mascot customization & persona", () => {
  it("normalizes invalid mascot fields safely and caps name length", () => {
    const normalized = normalizeMascotConfig({
      name: "SuperLongTennisMascotNameThatExceeds24Chars",
      archetype: "invalid" as any,
      palette: "nope" as any,
      accessory: "jetpack" as any,
      personality: "chaotic" as any
    });
    expect(normalized.name.length).toBe(24);
    expect(normalized.archetype).toBe(DEFAULT_COACH_MASCOT.archetype);
    expect(normalized.palette).toBe(DEFAULT_COACH_MASCOT.palette);
    expect(normalized.accessory).toBe(DEFAULT_COACH_MASCOT.accessory);
    expect(normalized.personality).toBe(DEFAULT_COACH_MASCOT.personality);
  });

  it("migrates legacy non-tennis archetypes cleanly to tennis mascots", () => {
    expect(normalizeMascotConfig({ archetype: "smash-fox" as any }).archetype).toBe("smash-racket");
    expect(normalizeMascotConfig({ archetype: "clay-owl" as any }).archetype).toBe("champ-trophy");
    expect(normalizeMascotConfig({ archetype: "volley-bot" as any }).archetype).toBe("ball-machine");
    expect(normalizeMascotConfig({ archetype: "spark-cat" as any }).archetype).toBe("ball-can");
  });

  it("persists local mascot customization for guest mode", () => {
    saveLocalMascotConfig({
      name: "Kora",
      archetype: "ball-can",
      palette: "berry",
      accessory: "shades",
      personality: "banter",
      customized: true
    });
    const resolved = resolveActiveMascot(undefined);
    expect(resolved.name).toBe("Kora");
    expect(resolved.archetype).toBe("ball-can");
    expect(resolved.accessory).toBe("shades");
  });

  it("personalizes welcome message with mascot name and personality greeting", () => {
    const welcome = createWelcomeMessage(makeContext());
    expect(welcome.content).toContain("RafaBot");
    expect(welcome.content).toContain("big energy");
    expect(welcome.actions?.some((a) => a.type === "open-support")).toBe(true);
  });

  it("detects human support / admin / bug intent in EN and PT and offers open-support action", () => {
    const ptReply = generateCompanionReply("Quero falar com o suporte do admin sobre um bug", makeContext());
    expect(ptReply.content).toContain("RafaBot");
    expect(ptReply.actions?.some((a) => a.type === "open-support")).toBe(true);

    const enReply = generateCompanionReply("Can I contact admin support?", makeContext());
    expect(enReply.actions?.some((a) => a.type === "open-support")).toBe(true);
  });

  it("passes mascot name and personality directive to the LLM in api/coach-chat.js", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test_dummy");
    let capturedBody = "";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        capturedBody = String(init?.body || "");
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: "Vamos! Attack the short ball." } }] })
        };
      })
    );

    let out = "";
    const res: any = {
      statusCode: 200,
      setHeader() {},
      end(chunk?: string) {
        if (chunk) out += chunk;
      }
    };

    await coachHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.44" },
        body: {
          mascot: {
            name: "RafaBot",
            archetype: "smash-racket",
            personality: "hype",
            personalityDirective: "Speak with upbeat, high-energy courtside motivation."
          },
          telemetry: "3 matches",
          messages: [{ role: "user", content: "Motivate me!" }]
        }
      },
      res
    );

    expect(JSON.parse(out)).toEqual({ reply: "Vamos! Attack the short ball.", provider: "groq" });
    expect(capturedBody).toContain("You are RafaBot");
    expect(capturedBody).toContain("high-energy courtside motivation");
  });
});

describe("Direct Admin Support messaging repository", () => {
  it("creates, lists, and allows admin replies on support messages", async () => {
    const { item } = await submitSupportMessage({
      userId: "guest",
      userName: "Flavio",
      category: "feature",
      message: "Love the new mascot! Can we add a dark visor?",
      mascotName: "RafaBot"
    });

    expect(item.status).toBe("open");
    const mine = await listMySupportMessages("guest");
    expect(mine.some((m) => m.id === item.id)).toBe(true);

    await replyToSupportMessage(item.id, "Great idea — adding it next!", "replied");
    const updated = await listMySupportMessages("guest");
    const found = updated.find((m) => m.id === item.id);
    expect(found?.status).toBe("replied");
    expect(found?.adminReply).toBe("Great idea — adding it next!");
  });
});
