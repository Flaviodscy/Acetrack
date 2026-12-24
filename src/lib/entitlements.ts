import type { AppFeatureFlags } from "../backend/featureFlagsRepository";
import type { FeatureKey, PlanTier, SubscriptionStatus, UserProfile } from "../types/domain";

export const FEATURE_CATALOG: Array<{
  key: FeatureKey;
  label: string;
  description: string;
  minPlan: PlanTier;
}> = [
  { key: "aiCamera", label: "AI Camera & Vision", description: "Rear camera, stream URL & court calibration", minPlan: "pro" },
  { key: "aiAutoScore", label: "AI Live Auto-Score", description: "Automatic point scoring on line calls", minPlan: "pro" },
  { key: "liveFeedUrl", label: "Live Feed URL & Video", description: "Shareable spectator link + WebRTC live video", minPlan: "elite" },
  { key: "aiCoach", label: "AI Coach Chat", description: "Coach tab, match analysis & practice plans", minPlan: "pro" },
  { key: "social", label: "Social & Nearby GPS", description: "Friends, challenges, GPS & tennis courts", minPlan: "free" },
  { key: "watchRemote", label: "Apple Watch Remote", description: "Wrist scoring remote & watch simulator", minPlan: "pro" },
  { key: "shareCards", label: "Share Cards & Clips", description: "Match posters & highlight replay clips", minPlan: "free" },
  { key: "voiceScoring", label: "Voice Umpire & Mic", description: "Hands-free voice commands & audio calls", minPlan: "free" }
];

export const PLAN_DEFAULTS: Record<PlanTier, Record<FeatureKey, boolean>> = {
  free: {
    aiCamera: false,
    aiAutoScore: false,
    liveFeedUrl: false,
    aiCoach: false,
    social: true,
    watchRemote: false,
    shareCards: true,
    voiceScoring: true
  },
  pro: {
    aiCamera: true,
    aiAutoScore: true,
    liveFeedUrl: false,
    aiCoach: true,
    social: true,
    watchRemote: true,
    shareCards: true,
    voiceScoring: true
  },
  elite: {
    aiCamera: true,
    aiAutoScore: true,
    liveFeedUrl: true,
    aiCoach: true,
    social: true,
    watchRemote: true,
    shareCards: true,
    voiceScoring: true
  }
};

export const PLAN_LABELS: Record<PlanTier, string> = {
  free: "Free",
  pro: "Pro",
  elite: "Elite"
};

export type FeatureResolutionSource =
  | "global-off"
  | "super-admin"
  | "override-on"
  | "override-off"
  | "suspended"
  | "plan";

export function getEffectiveFeatureState(
  globalFlags: AppFeatureFlags,
  profile: Pick<UserProfile, "plan" | "subscriptionStatus" | "featureOverrides"> | undefined,
  key: FeatureKey,
  isAdmin: boolean
): { allowed: boolean; source: FeatureResolutionSource } {
  if (!globalFlags[key]) {
    return { allowed: false, source: "global-off" };
  }

  if (isAdmin) {
    return { allowed: true, source: "super-admin" };
  }

  const override = profile?.featureOverrides?.[key];
  if (override === true) {
    return { allowed: true, source: "override-on" };
  }
  if (override === false) {
    return { allowed: false, source: "override-off" };
  }

  const status: SubscriptionStatus = profile?.subscriptionStatus ?? "active";
  if (status === "suspended") {
    return { allowed: PLAN_DEFAULTS.free[key], source: "suspended" };
  }

  const plan: PlanTier = profile?.plan ?? globalFlags.defaultPlan ?? "elite";
  return { allowed: PLAN_DEFAULTS[plan][key], source: "plan" };
}

export function resolveEffectiveFeatures(
  globalFlags: AppFeatureFlags,
  profile: Pick<UserProfile, "plan" | "subscriptionStatus" | "featureOverrides"> | undefined,
  isAdmin: boolean
): AppFeatureFlags {
  return {
    ...globalFlags,
    aiCamera: getEffectiveFeatureState(globalFlags, profile, "aiCamera", isAdmin).allowed,
    aiAutoScore: getEffectiveFeatureState(globalFlags, profile, "aiAutoScore", isAdmin).allowed,
    liveFeedUrl: getEffectiveFeatureState(globalFlags, profile, "liveFeedUrl", isAdmin).allowed,
    aiCoach: getEffectiveFeatureState(globalFlags, profile, "aiCoach", isAdmin).allowed,
    social: getEffectiveFeatureState(globalFlags, profile, "social", isAdmin).allowed,
    watchRemote: getEffectiveFeatureState(globalFlags, profile, "watchRemote", isAdmin).allowed,
    shareCards: getEffectiveFeatureState(globalFlags, profile, "shareCards", isAdmin).allowed,
    voiceScoring: getEffectiveFeatureState(globalFlags, profile, "voiceScoring", isAdmin).allowed
  };
}
