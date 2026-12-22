import { describe, expect, it } from "vitest";
import { RallyTracker } from "./rallyTracker";

describe("RallyTracker", () => {
  it("does not start a rally from stationary noise or sparse detections", () => {
    const tracker = new RallyTracker({ netX: 0.5, leftPlayer: 0 });
    expect(tracker.update({ t: 0, ball: { x: 0.3, y: 0.5, confidence: 0.8 } })).toEqual([]);
    expect(tracker.update({ t: 100, ball: { x: 0.302, y: 0.501, confidence: 0.8 } })).toEqual([]);
    expect(tracker.update({ t: 200, ball: { x: 0.304, y: 0.502, confidence: 0.8 } })).toEqual([]);
    expect(tracker.update({ t: 300 })).toEqual([]);
    expect(tracker.update({ t: 400, ball: { x: 0.305, y: 0.5, confidence: 0.8 } })).toEqual([]);
    expect(tracker.isRallyActive).toBe(false);
  });

  it("emits rallyStart once ball moves across minRallyFrames in the recent window", () => {
    const tracker = new RallyTracker({ netX: 0.5, leftPlayer: 0, minRallyFrames: 3 });
    expect(tracker.update({ t: 0, ball: { x: 0.2, y: 0.5, confidence: 0.9 } })).toEqual([]);
    expect(tracker.update({ t: 100, ball: { x: 0.28, y: 0.45, confidence: 0.9 } })).toEqual([]);
    const events = tracker.update({ t: 200, ball: { x: 0.36, y: 0.42, confidence: 0.9 } });
    expect(events).toEqual([{ type: "rallyStart", t: 200 }]);
    expect(tracker.isRallyActive).toBe(true);
  });

  it("counts net crossings with hysteresis and ignores jitter on the net line", () => {
    const tracker = new RallyTracker({ netX: 0.5, leftPlayer: 0, crossHysteresis: 0.02 });
    tracker.update({ t: 0, ball: { x: 0.2, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 100, ball: { x: 0.3, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 200, ball: { x: 0.4, y: 0.5, confidence: 0.9 } }); // rallyStart on side 0

    // Jitter inside hysteresis band [0.48, 0.52] should NOT trigger a crossing
    expect(tracker.update({ t: 250, ball: { x: 0.51, y: 0.5, confidence: 0.9 } })).toEqual([]);
    expect(tracker.update({ t: 280, ball: { x: 0.49, y: 0.5, confidence: 0.9 } })).toEqual([]);

    // Clear cross to right side (player 1)
    expect(tracker.update({ t: 350, ball: { x: 0.62, y: 0.5, confidence: 0.9 } })).toEqual([
      { type: "crossing", t: 350, toSide: 1 }
    ]);

    // Clear cross back to left side (player 0)
    expect(tracker.update({ t: 600, ball: { x: 0.35, y: 0.5, confidence: 0.9 } })).toEqual([
      { type: "crossing", t: 600, toSide: 0 }
    ]);
  });

  it("ends rally after lostMs and suggests the player opposite the last seen side (right)", () => {
    const tracker = new RallyTracker({
      netX: 0.5,
      leftPlayer: 0,
      lostMs: 1500,
      playerNames: ["Alex", "Jordan"]
    });
    tracker.update({ t: 0, ball: { x: 0.2, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 100, ball: { x: 0.35, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 200, ball: { x: 0.6, y: 0.5, confidence: 0.9 } }); // starts & ends on side 1
    expect(tracker.update({ t: 1699 })).toEqual([]);
    const events = tracker.update({ t: 1700 });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "rallyEnd",
      t: 1700,
      lastSide: 1,
      suggestedWinner: 0,
      crossings: 0,
      reason: "Ball last seen on Jordan's side"
    });
  });

  it("ends rally suggesting player 1 when ball was last seen on left side (player 0)", () => {
    const tracker = new RallyTracker({
      netX: 0.5,
      leftPlayer: 0,
      lostMs: 1000,
      playerNames: ["Alex", "Jordan"]
    });
    tracker.update({ t: 0, ball: { x: 0.8, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 100, ball: { x: 0.65, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 200, ball: { x: 0.55, y: 0.5, confidence: 0.9 } }); // rallyStart on side 1
    tracker.update({ t: 400, ball: { x: 0.25, y: 0.5, confidence: 0.9 } }); // crossing to side 0
    const events = tracker.update({ t: 1400 });
    expect(events[0]).toMatchObject({
      type: "rallyEnd",
      lastSide: 0,
      suggestedWinner: 1,
      crossings: 1,
      durationMs: 400,
      reason: "Ball last seen on Alex's side"
    });
  });

  it("respects leftPlayer swap when mapping sides and suggesting winner", () => {
    const tracker = new RallyTracker({
      netX: 0.5,
      leftPlayer: 1,
      lostMs: 1000,
      playerNames: ["Alex", "Jordan"]
    });
    // Left side (x < 0.5) belongs to player 1 ("Jordan")
    tracker.update({ t: 0, ball: { x: 0.2, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 100, ball: { x: 0.25, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 200, ball: { x: 0.3, y: 0.5, confidence: 0.9 } });
    const events = tracker.update({ t: 1200 });
    expect(events[0]).toMatchObject({
      type: "rallyEnd",
      lastSide: 1,
      suggestedWinner: 0,
      reason: "Ball last seen on Jordan's side"
    });
  });

  it("clears state cleanly on reset()", () => {
    const tracker = new RallyTracker({ netX: 0.5, leftPlayer: 0, lostMs: 500 });
    tracker.update({ t: 0, ball: { x: 0.2, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 100, ball: { x: 0.3, y: 0.5, confidence: 0.9 } });
    tracker.update({ t: 200, ball: { x: 0.4, y: 0.5, confidence: 0.9 } });
    expect(tracker.isRallyActive).toBe(true);
    tracker.reset();
    expect(tracker.isRallyActive).toBe(false);
    expect(tracker.update({ t: 1000 })).toEqual([]);
  });
});
