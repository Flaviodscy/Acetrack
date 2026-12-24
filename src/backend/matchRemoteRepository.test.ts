import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyCornerNudge,
  createMatchRemoteSession,
  formatPairCode,
  generatePairCode,
  normalizePairCode,
  redeemRemotePairCode,
  sendMatchRemoteCommand,
  subscribeToMatchRemoteCommands,
  type MatchRemoteCommand,
  type MatchRemoteCorner
} from "./matchRemoteRepository";

vi.mock("./firebaseClient", () => ({
  getFirebaseDb: vi.fn(async () => undefined)
}));

describe("matchRemoteRepository helpers", () => {
  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key)
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn()
    });
    vi.stubGlobal("localStorage", (globalThis as unknown as { window: Window }).window.localStorage);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
  });

  it("generates, normalizes, and formats 6-digit tripod pair codes", () => {
    const code = generatePairCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(normalizePairCode("482 915")).toBe("482915");
    expect(normalizePairCode("48-29-15")).toBe("482915");
    expect(normalizePairCode("12345")).toBe("");
    expect(formatPairCode("482915")).toBe("482 915");
    expect(formatPairCode("48")).toBe("48");
  });

  it("nudges single corner or all corners while clamping within safe bounds", () => {
    const corners: [MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner, MatchRemoteCorner] = [
      { x: 0.25, y: 0.2 },
      { x: 0.75, y: 0.2 },
      { x: 0.9, y: 0.85 },
      { x: 0.1, y: 0.85 }
    ];

    const single = applyCornerNudge(corners, 0, -0.5, 0.05);
    expect(single[0]).toEqual({ x: 0.03, y: 0.25 });
    expect(single[1]).toEqual({ x: 0.75, y: 0.2 });

    const all = applyCornerNudge(corners, "all", 0.02, 0.2);
    expect(all[0]).toEqual({ x: 0.27, y: 0.4 });
    expect(all[2]).toEqual({ x: 0.92, y: 0.97 });
  });

  it("creates and redeems a local tripod pair code without requiring login", async () => {
    const session = await createMatchRemoteSession("guest", ["Flavio", "Alex"], "broadcast-123");
    expect(session.pairCode).toMatch(/^\d{6}$/);
    expect(session.broadcastId).toBe("broadcast-123");

    const redeemed = await redeemRemotePairCode(formatPairCode(session.pairCode));
    expect(redeemed.sessionId).toBe(session.id);
    expect(redeemed.token).toBe(session.token);
    expect(redeemed.broadcastId).toBe("broadcast-123");
    expect(redeemed.players).toEqual(["Flavio", "Alex"]);

    await expect(redeemRemotePairCode("123")).rejects.toThrow("6-digit");
  });

  it("deduplicates commands received across transports", async () => {
    const received: MatchRemoteCommand[] = [];
    const session = await createMatchRemoteSession("guest", ["Flavio", "Alex"]);

    const listeners = new Set<(event: { data: unknown }) => void>();
    class MockBroadcastChannel {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      private listener: (event: { data: unknown }) => void;
      constructor() {
        this.listener = (ev) => this.onmessage?.(ev);
        listeners.add(this.listener);
      }
      postMessage(msg: unknown) {
        for (const fn of listeners) {
          if (fn !== this.listener) fn({ data: msg });
        }
      }
      close() {
        listeners.delete(this.listener);
      }
    }
    vi.stubGlobal("BroadcastChannel", MockBroadcastChannel);

    const unsubscribe = await subscribeToMatchRemoteCommands(session, (cmd) => {
      received.push(cmd);
    });

    await sendMatchRemoteCommand(session.id, session.token, "setLocked", { enabled: true });
    // Re-send same payload manually with duplicate id to confirm dedup
    if (received[0]) {
      for (const fn of listeners) fn({ data: received[0] });
    }
    // Wrong token should be ignored
    for (const fn of listeners) {
      fn({
        data: {
          id: "spoof-1",
          sessionId: session.id,
          token: "wrong-token",
          type: "end",
          createdAt: new Date().toISOString()
        }
      });
    }

    expect(received).toHaveLength(1);
    expect(received[0].type).toBe("setLocked");
    expect(received[0].payload).toEqual({ enabled: true });
    unsubscribe();
  });
});
