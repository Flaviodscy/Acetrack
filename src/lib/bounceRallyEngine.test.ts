import { describe, expect, it } from "vitest";
import { BounceRallyEngine } from "./bounceRallyEngine";
import { courtToImage, DEFAULT_COURT_CORNERS, solveCourtHomography } from "./courtHomography";

describe("BounceRallyEngine", () => {
  const homography = solveCourtHomography(DEFAULT_COURT_CORNERS, false)!;

  it("detects vertical velocity reversal as an IN bounce", () => {
    const engine = new BounceRallyEngine({ farSidePlayer: 1, playerNames: ["Alex", "Jordan"] });
    const start = courtToImage(homography, { x: 4.115, y: 15.0 })!;
    const cross = courtToImage(homography, { x: 4.115, y: 9.0 })!;
    const apex = courtToImage(homography, { x: 4.115, y: 6.0 })!;

    engine.update({ t: 0, ball: { ...start, confidence: 0.9 } }, homography);
    const startEvents = engine.update({ t: 200, ball: { ...cross, confidence: 0.9 } }, homography);
    expect(startEvents.some((e) => e.type === "rallyStart")).toBe(true);

    const events = [
      ...engine.update({ t: 400, ball: { x: apex.x, y: apex.y - 0.10, confidence: 0.9 } }, homography),
      ...engine.update({ t: 460, ball: { x: apex.x, y: apex.y - 0.04, confidence: 0.9 } }, homography),
      ...engine.update({ t: 520, ball: { x: apex.x, y: apex.y, confidence: 0.9 } }, homography),
      ...engine.update({ t: 580, ball: { x: apex.x, y: apex.y - 0.05, confidence: 0.9 } }, homography)
    ];

    const bounce = events.find((e) => e.type === "bounce");
    expect(bounce).toBeDefined();
    if (bounce?.type === "bounce") {
      expect(bounce.bounce.call.isIn).toBe(true);
      expect(bounce.bounce.side).toBe("far");
    }
  });

  it("emits outCall and awards point to defending player on OUT bounce", () => {
    const engine = new BounceRallyEngine({ farSidePlayer: 1, playerNames: ["Alex", "Jordan"] });
    const start = courtToImage(homography, { x: 4.115, y: 15.0 })!;
    const cross = courtToImage(homography, { x: 4.115, y: 9.0 })!;
    const outPt = courtToImage(homography, { x: 4.115, y: -0.6 })!;

    engine.update({ t: 0, ball: { ...start, confidence: 0.9 } }, homography);
    engine.update({ t: 200, ball: { ...cross, confidence: 0.9 } }, homography);

    const events = [
      ...engine.update({ t: 400, ball: { x: outPt.x, y: outPt.y - 0.08, confidence: 0.9 } }, homography),
      ...engine.update({ t: 460, ball: { x: outPt.x, y: outPt.y - 0.03, confidence: 0.9 } }, homography),
      ...engine.update({ t: 520, ball: { x: outPt.x, y: outPt.y, confidence: 0.9 } }, homography),
      ...engine.update({ t: 580, ball: { x: outPt.x, y: outPt.y - 0.04, confidence: 0.9 } }, homography)
    ];

    expect(events.some((e) => e.type === "outCall")).toBe(true);
    const end = events.find((e) => e.type === "rallyEnd");
    expect(end).toMatchObject({
      type: "rallyEnd",
      endReason: "out_bounce",
      suggestedWinner: 1
    });
  });

  it("ends rally on double bounce on same side and awards opposite player", () => {
    const engine = new BounceRallyEngine({ farSidePlayer: 1, playerNames: ["Alex", "Jordan"] });
    const start = courtToImage(homography, { x: 4.115, y: 15.0 })!;
    const cross = courtToImage(homography, { x: 4.115, y: 8.0 })!;
    const b1 = courtToImage(homography, { x: 3.0, y: 5.0 })!;
    const b2 = courtToImage(homography, { x: 3.0, y: 2.5 })!;

    engine.update({ t: 0, ball: { ...start, confidence: 0.9 } }, homography);
    engine.update({ t: 200, ball: { ...cross, confidence: 0.9 } }, homography);

    const frames = [
      { t: 400, x: b1.x, y: b1.y - 0.08 },
      { t: 460, x: b1.x, y: b1.y - 0.03 },
      { t: 520, x: b1.x, y: b1.y },
      { t: 580, x: b1.x, y: b1.y - 0.05 },
      { t: 850, x: b2.x, y: b2.y - 0.07 },
      { t: 910, x: b2.x, y: b2.y - 0.02 },
      { t: 970, x: b2.x, y: b2.y },
      { t: 1030, x: b2.x, y: b2.y - 0.04 }
    ];

    const events = frames.flatMap((f) => engine.update({ t: f.t, ball: { x: f.x, y: f.y, confidence: 0.9 } }, homography));
    const end = events.find((e) => e.type === "rallyEnd");
    expect(end).toMatchObject({
      type: "rallyEnd",
      endReason: "double_bounce",
      suggestedWinner: 0
    });
  });

  it("increments shotCount across net crossings and ends cleanly on ball_lost", () => {
    const engine = new BounceRallyEngine({ farSidePlayer: 1, playerNames: ["Alex", "Jordan"] });
    const near = courtToImage(homography, { x: 4.115, y: 16.0 })!;
    const far = courtToImage(homography, { x: 4.115, y: 7.0 })!;

    engine.update({ t: 0, ball: { ...near, confidence: 0.9 } }, homography);
    engine.update({ t: 200, ball: { ...far, confidence: 0.9 } }, homography); // rallyStart (1)
    engine.update({ t: 700, ball: { ...near, confidence: 0.9 } }, homography); // crossing (2)
    engine.update({ t: 1200, ball: { ...far, confidence: 0.9 } }, homography); // crossing (3)
    const endEvents = engine.update({ t: 2800 }, homography);
    const end = endEvents.find((e) => e.type === "rallyEnd");
    expect(end).toMatchObject({
      type: "rallyEnd",
      endReason: "ball_lost",
      shotCount: 3,
      suggestedWinner: 0
    });
  });

  it("swaps point winner properly when farSidePlayer changes", () => {
    const engine = new BounceRallyEngine({ farSidePlayer: 0, playerNames: ["Alex", "Jordan"] });
    const start = courtToImage(homography, { x: 4.115, y: 15.0 })!;
    const cross = courtToImage(homography, { x: 4.115, y: 9.0 })!;
    const outPt = courtToImage(homography, { x: 4.115, y: -0.6 })!;

    engine.update({ t: 0, ball: { ...start, confidence: 0.9 } }, homography);
    engine.update({ t: 200, ball: { ...cross, confidence: 0.9 } }, homography);

    const events = [
      ...engine.update({ t: 400, ball: { x: outPt.x, y: outPt.y - 0.08, confidence: 0.9 } }, homography),
      ...engine.update({ t: 460, ball: { x: outPt.x, y: outPt.y - 0.03, confidence: 0.9 } }, homography),
      ...engine.update({ t: 520, ball: { x: outPt.x, y: outPt.y, confidence: 0.9 } }, homography),
      ...engine.update({ t: 580, ball: { x: outPt.x, y: outPt.y - 0.04, confidence: 0.9 } }, homography)
    ];

    const end = events.find((e) => e.type === "rallyEnd");
    expect(end).toMatchObject({ type: "rallyEnd", suggestedWinner: 0 });
  });

  it("resets active state cleanly", () => {
    const engine = new BounceRallyEngine();
    const start = courtToImage(homography, { x: 4.115, y: 15.0 })!;
    const cross = courtToImage(homography, { x: 4.115, y: 9.0 })!;
    engine.update({ t: 0, ball: { ...start, confidence: 0.9 } }, homography);
    engine.update({ t: 200, ball: { ...cross, confidence: 0.9 } }, homography);
    expect(engine.isRallyActive).toBe(true);
    engine.reset();
    expect(engine.isRallyActive).toBe(false);
    expect(engine.update({ t: 5000 }, homography)).toEqual([]);
  });
});
