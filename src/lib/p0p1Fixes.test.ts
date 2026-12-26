import { describe, expect, it } from "vitest";
import { createMatch, scorePoint } from "./tennisScoring";
import { createMatchRecord } from "../backend/createMatchRecord";
// @ts-expect-error ESM serverless helper without .d.ts
import { renderBrandedEmail } from "../../api/auth-email.js";

describe("P0 & P1 match record and branded email safeguards", () => {
  it("preserves spaces in player names and marks ended matches completed with real score", () => {
    let match = createMatch(["Muse Test", "Test Opponent"]);
    match = scorePoint(match, 0);
    match = scorePoint(match, 0);

    const record = createMatchRecord(
      match,
      "user-1",
      "04:12",
      { aces: [1, 0], winners: [1, 0], unforcedErrors: [0, 1], doubleFaults: [0, 1] },
      undefined,
      undefined,
      ["user-1", ""],
      {
        ended: true,
        serveStats: {
          firstServesIn: [1, 0],
          firstServesTotal: [2, 0],
          firstServePointsWon: [1, 0],
          secondServesIn: [1, 0],
          secondServesTotal: [1, 0],
          secondServePointsWon: [1, 0],
          doubleFaults: [0, 0]
        }
      }
    );

    expect(record.players).toEqual(["Muse Test", "Test Opponent"]);
    expect(record.status).toBe("completed");
    expect(record.finalScore).not.toBe("In progress");
    expect(record.finalScore).toContain("30-0");
    expect(record.winner).toBe("Muse Test");
    expect(record.serveStats?.firstServesIn).toEqual([1, 0]);
  });

  it("renders spam-safe multipart HTML + plain-text password reset and verification emails", () => {
    const resetMail = renderBrandedEmail({
      type: "reset",
      actionUrl: "https://acetrack-skln.vercel.app/account?mode=resetPassword&oobCode=abc123",
      email: "player@example.com"
    });
    expect(resetMail.subject).toBe("Reset your AceTrack password");
    expect(resetMail.text).toContain("https://acetrack-skln.vercel.app/account?mode=resetPassword&oobCode=abc123");
    expect(resetMail.html).toContain("Choose New Password");
    expect(resetMail.html).toContain("player@example.com");

    const verifyMail = renderBrandedEmail({
      type: "verify",
      actionUrl: "https://acetrack-skln.vercel.app/account?mode=verifyEmail&oobCode=xyz789",
      email: "player@example.com"
    });
    expect(verifyMail.subject).toBe("Confirm your AceTrack email address");
    expect(verifyMail.html).toContain("Confirm Email Address");
  });
});
