import { describe, expect, it } from "vitest";
import { buildOpenMatchIcs } from "./openMatchRepository";
import type { OpenMatch } from "../types/domain";

describe("openMatchRepository", () => {
  it("generates a valid RFC 5545 calendar .ics payload for an open match", () => {
    const sample: OpenMatch = {
      id: "hit-123",
      hostUserId: "u1",
      hostName: "Flavio",
      hostAvatar: "F",
      hostPortrait: "p1",
      courtName: "Ramsden Park Tennis Courts",
      city: "Toronto",
      environment: "outdoor",
      dateTimeLabel: "Tomorrow · 6:00 PM",
      format: "Singles",
      skillRange: "3.5 – 4.0",
      spotsTotal: 2,
      participants: [{ userId: "u1", name: "Flavio", avatar: "F" }],
      note: "Bringing fresh Wilson US Open balls",
      createdAt: "2026-12-26T18:00:00.000Z"
    };

    const ics = buildOpenMatchIcs(sample, new Date("2026-12-26T15:00:00.000Z"));
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:AceTrack Singles · Ramsden Park Tennis Courts");
    expect(ics).toContain("LOCATION:Ramsden Park Tennis Courts\\, Toronto");
    expect(ics).toContain("END:VCALENDAR");
  });
});
