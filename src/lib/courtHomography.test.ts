import { describe, expect, it } from "vitest";
import {
  classifyBounce,
  courtToImage,
  DEFAULT_COURT_CORNERS,
  imageToCourt,
  isValidConvexQuad,
  ITF_COURT,
  projectCourtLines,
  solveCourtHomography
} from "./courtHomography";

describe("courtHomography", () => {
  it("validates convex quadrilaterals and rejects collinear points", () => {
    expect(isValidConvexQuad(DEFAULT_COURT_CORNERS)).toBe(true);
    expect(
      isValidConvexQuad([
        { x: 0.1, y: 0.1 },
        { x: 0.3, y: 0.3 },
        { x: 0.5, y: 0.5 },
        { x: 0.7, y: 0.7 }
      ])
    ).toBe(false);
    expect(
      isValidConvexQuad([
        { x: 0.2, y: 0.2 },
        { x: 0.21, y: 0.2 },
        { x: 0.21, y: 0.21 },
        { x: 0.2, y: 0.21 }
      ])
    ).toBe(false);
  });

  it("achieves <1cm round-trip accuracy across all key ITF court landmarks", () => {
    const h = solveCourtHomography(DEFAULT_COURT_CORNERS, false);
    expect(h).toBeDefined();

    const points = [
      { x: 0, y: 0 },
      { x: ITF_COURT.singlesWidth, y: 0 },
      { x: ITF_COURT.centerX, y: ITF_COURT.halfLength },
      { x: 0, y: ITF_COURT.nearServiceLineY },
      { x: ITF_COURT.singlesWidth, y: ITF_COURT.length }
    ];

    for (const pt of points) {
      const img = courtToImage(h!, pt)!;
      const recovered = imageToCourt(h!, img)!;
      const err = Math.hypot(pt.x - recovered.x, pt.y - recovered.y);
      expect(err).toBeLessThan(0.01);
    }
  });

  it("projects all 8 singles lines and 10 doubles lines", () => {
    const hSingles = solveCourtHomography(DEFAULT_COURT_CORNERS, false)!;
    const hDoubles = solveCourtHomography(DEFAULT_COURT_CORNERS, true)!;
    expect(projectCourtLines(hSingles, false)).toHaveLength(8);
    expect(projectCourtLines(hDoubles, true)).toHaveLength(10);
  });

  it("calls IN for bounces inside or touching the line within ball radius", () => {
    expect(classifyBounce({ x: 4.115, y: 12.0 }).isIn).toBe(true);
    expect(classifyBounce({ x: 4.0, y: -0.025 }).isIn).toBe(true); // clips baseline
    expect(classifyBounce({ x: -0.02, y: 10.0 }).isIn).toBe(true); // clips sideline
  });

  it("distinguishes singles vs doubles alleys on OUT calls", () => {
    const alleyPt = { x: -0.75, y: 10.0 };
    const singlesCall = classifyBounce(alleyPt, false);
    const doublesCall = classifyBounce(alleyPt, true);
    expect(singlesCall.isIn).toBe(false);
    expect(singlesCall.marginCm).toBeGreaterThan(70);
    expect(doublesCall.isIn).toBe(true);
  });
});
