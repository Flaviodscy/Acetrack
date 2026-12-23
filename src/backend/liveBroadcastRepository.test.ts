import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  decodeBroadcastSnapshot,
  encodeBroadcastSnapshot,
  getLiveBroadcastUrl,
  publishLiveBroadcast,
  startLiveBroadcast,
  subscribeToLiveBroadcast,
  type LiveBroadcast
} from "./liveBroadcastRepository";

const sampleStats = {
  totalPoints: 5,
  pointsWon: [3, 2] as [number, number],
  servePointsWon: [2, 1] as [number, number],
  servePointsPlayed: [3, 2] as [number, number],
  returnPointsWon: [1, 1] as [number, number],
  breaks: [0, 0] as [number, number],
  currentStreak: { side: 0 as const, length: 2 },
  longestStreak: [2, 1] as [number, number],
  aces: [1, 0] as [number, number],
  winners: [1, 1] as [number, number],
  unforcedErrors: [0, 1] as [number, number]
};

describe("liveBroadcastRepository", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("encodes and decodes compact URL snapshots accurately", () => {
    const sample: LiveBroadcast = {
      id: "match-123",
      ownerUserId: "user-1",
      players: ["Flavio", "Carlos Alcaraz"],
      pointDisplay: ["40", "30"],
      sets: [{ games: [6, 4], winner: 0 }],
      currentGames: [3, 2],
      server: 0,
      tiebreak: false,
      status: "live",
      elapsedLabel: "24:10",
      lastPoint: "Point Flavio (AI Live Score)",
      stats: sampleStats,
      playByPlay: [
        { id: "p1", time: "24:10", text: "Ace by Flavio", score: "40–30", source: "ai" }
      ],
      aiTelemetry: {
        active: true,
        autoScore: true,
        lastCall: "IN · 4cm",
        shotCount: 5,
        bounces: [{ courtX: 4.1, courtY: 22.1, isIn: true, marginCm: 4 }]
      },
      updatedAt: "2026-12-23T18:00:00.000Z"
    };

    const encoded = encodeBroadcastSnapshot(sample);
    const decoded = decodeBroadcastSnapshot(encoded);
    expect(decoded).toBeDefined();
    expect(decoded?.id).toBe("match-123");
    expect(decoded?.players).toEqual(["Flavio", "Carlos Alcaraz"]);
    expect(decoded?.pointDisplay).toEqual(["40", "30"]);
    expect(decoded?.aiTelemetry?.lastCall).toBe("IN · 4cm");

    const url = getLiveBroadcastUrl(sample.id, sample);
    expect(url).toContain("?watch=match-123&snap=");
  });

  it("starts and subscribes to live broadcasts even when Firestore or network fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline test"));

    const { id, broadcast } = await startLiveBroadcast("guest-1", ["Flavio", "Opponent"], {
      pointDisplay: ["15", "0"],
      sets: [],
      currentGames: [0, 0],
      server: 0,
      tiebreak: false,
      status: "live",
      elapsedLabel: "00:12",
      stats: sampleStats
    });

    const received: Array<LiveBroadcast | undefined> = [];
    const unsub = await subscribeToLiveBroadcast(id, (data) => {
      received.push(data);
    });

    expect(received.length).toBeGreaterThan(0);
    expect(received[0]?.pointDisplay).toEqual(["15", "0"]);

    await publishLiveBroadcast({
      ...broadcast,
      pointDisplay: ["30", "0"],
      lastPoint: "Point Flavio"
    });

    const stored = JSON.parse(window.localStorage.getItem(`acetrack:broadcast:${id}`) || "{}") as LiveBroadcast;
    expect(stored.pointDisplay).toEqual(["30", "0"]);
    unsub();
  });

  it("bootstraps cold spectator sessions immediately from URL ?snap= parameter", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ broadcast: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const coldBroadcast: LiveBroadcast = {
      id: "cold-link-99",
      ownerUserId: "u1",
      players: ["Flavio", "Sinner"],
      pointDisplay: ["AD", "40"],
      sets: [],
      currentGames: [5, 4],
      server: 0,
      tiebreak: false,
      status: "live",
      elapsedLabel: "41:00",
      stats: sampleStats,
      updatedAt: new Date().toISOString()
    };

    const snap = encodeBroadcastSnapshot(coldBroadcast);
    const received: Array<LiveBroadcast | undefined> = [];
    const unsub = await subscribeToLiveBroadcast(
      "cold-link-99",
      (data) => received.push(data),
      undefined,
      snap
    );

    expect(received[0]?.id).toBe("cold-link-99");
    expect(received[0]?.pointDisplay).toEqual(["AD", "40"]);
    unsub();
  });
});
