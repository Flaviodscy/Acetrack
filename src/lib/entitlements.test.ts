import { describe, expect, it } from "vitest";
import { DEFAULT_FEATURE_FLAGS } from "../backend/featureFlagsRepository";
import { getEffectiveFeatureState, resolveEffectiveFeatures } from "./entitlements";

describe("entitlements", () => {
  it("applies plan defaults for free, pro, and elite users", () => {
    const free = resolveEffectiveFeatures(DEFAULT_FEATURE_FLAGS, { plan: "free" }, false);
    expect(free.social).toBe(true);
    expect(free.aiCamera).toBe(false);
    expect(free.liveFeedUrl).toBe(false);

    const pro = resolveEffectiveFeatures(DEFAULT_FEATURE_FLAGS, { plan: "pro" }, false);
    expect(pro.aiCamera).toBe(true);
    expect(pro.aiCoach).toBe(true);
    expect(pro.liveFeedUrl).toBe(false);

    const elite = resolveEffectiveFeatures(DEFAULT_FEATURE_FLAGS, { plan: "elite" }, false);
    expect(elite.aiCamera).toBe(true);
    expect(elite.liveFeedUrl).toBe(true);
    expect(elite.watchRemote).toBe(true);
  });

  it("respects per-user featureOverrides in both directions", () => {
    const granted = getEffectiveFeatureState(
      DEFAULT_FEATURE_FLAGS,
      { plan: "free", featureOverrides: { liveFeedUrl: true } },
      "liveFeedUrl",
      false
    );
    expect(granted).toEqual({ allowed: true, source: "override-on" });

    const revoked = getEffectiveFeatureState(
      DEFAULT_FEATURE_FLAGS,
      { plan: "elite", featureOverrides: { aiCoach: false } },
      "aiCoach",
      false
    );
    expect(revoked).toEqual({ allowed: false, source: "override-off" });
  });

  it("global kill switch overrides even super admin and user overrides", () => {
    const flags = { ...DEFAULT_FEATURE_FLAGS, aiCamera: false };
    expect(getEffectiveFeatureState(flags, { plan: "elite", featureOverrides: { aiCamera: true } }, "aiCamera", true)).toEqual({
      allowed: false,
      source: "global-off"
    });
  });

  it("downgrades suspended subscriptions to free tier unless explicitly overridden", () => {
    const suspended = resolveEffectiveFeatures(
      DEFAULT_FEATURE_FLAGS,
      { plan: "elite", subscriptionStatus: "suspended" },
      false
    );
    expect(suspended.aiCamera).toBe(false);
    expect(suspended.liveFeedUrl).toBe(false);
    expect(suspended.social).toBe(true);
  });

  it("grants super admin all globally enabled features", () => {
    const admin = resolveEffectiveFeatures(DEFAULT_FEATURE_FLAGS, { plan: "free" }, true);
    expect(admin.aiCamera).toBe(true);
    expect(admin.liveFeedUrl).toBe(true);
    expect(admin.aiCoach).toBe(true);
  });

  it("uses global defaultPlan for unassigned users", () => {
    const eliteDefault = resolveEffectiveFeatures({ ...DEFAULT_FEATURE_FLAGS, defaultPlan: "elite" }, {}, false);
    expect(eliteDefault.aiCamera).toBe(true);
    expect(eliteDefault.liveFeedUrl).toBe(true);
    expect(eliteDefault.aiCoach).toBe(true);

    const proDefault = resolveEffectiveFeatures({ ...DEFAULT_FEATURE_FLAGS, defaultPlan: "pro" }, {}, false);
    expect(proDefault.aiCamera).toBe(true);
    expect(proDefault.liveFeedUrl).toBe(false);

    const freeDefault = resolveEffectiveFeatures({ ...DEFAULT_FEATURE_FLAGS, defaultPlan: "free" }, {}, false);
    expect(freeDefault.aiCamera).toBe(false);
    expect(freeDefault.social).toBe(true);
  });
});
