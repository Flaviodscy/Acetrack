import type { MatchState, SetScore } from "../lib/tennisScoring";
import type { Timestamp } from "firebase/firestore";

export type HighlightTag = "Ace" | "Rally" | "Winner" | "Match Point";

export type PlanTier = "free" | "pro" | "elite";
export type SubscriptionStatus = "active" | "trial" | "suspended";
export type FeatureKey =
  | "aiCamera"
  | "aiAutoScore"
  | "liveFeedUrl"
  | "aiCoach"
  | "social"
  | "watchRemote"
  | "shareCards"
  | "voiceScoring";

export type PlayerProfile = {
  id: string;
  name: string;
  shortName: string;
  avatar: string;
  photoDataUrl?: string;
  portrait: string;
  location?: string;
  rating: string;
  skillLevel?: string;
  playStyle?: string;
  level: number;
  xp?: number;
  xpText?: string;
};

export type MascotArchetype = "ace-ball" | "smash-racket" | "champ-trophy" | "ball-machine" | "ball-can";
export type MascotPalette = "lime" | "clay" | "ocean" | "gold" | "berry";
export type MascotAccessory = "headband" | "visor" | "shades" | "crown" | "whistle" | "none";
export type MascotPersonality = "mentor" | "tactician" | "hype" | "zen" | "banter";

export type CoachMascotConfig = {
  name: string;
  archetype: MascotArchetype;
  palette: MascotPalette;
  accessory: MascotAccessory;
  personality: MascotPersonality;
  customized?: boolean;
};

export type SupportMessageCategory = "support" | "bug" | "feature" | "question";
export type SupportMessageStatus = "open" | "replied" | "resolved";

export type SupportMessage = {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  category: SupportMessageCategory;
  message: string;
  mascotName?: string;
  recentContext?: string;
  status: SupportMessageStatus;
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
  repliedAt?: string;
};

export type UserProfile = {
  name: string;
  shortName: string;
  avatar: string; // Lucide icon name for UI
  avatarUrl?: string; // External image URL (Telegra.ph or other host)
  photoDataUrl?: string;
  portrait: string;
  location: string;
  homeArea?: {
    accuracy?: number;
    label: string;
    lat: number;
    lng: number;
    savedAt: string;
  };
  rating: string;
  skillLevel?: string;
  playStyle?: string;
  level: number;
  xp: number;
  xpText: string;
  engagement?: {
    rewards: Record<string, {
      earnedAt: string;
      label: string;
      points: number;
      type: "challenge" | "feedback" | "homeArea" | "shareCard" | "sharePost";
    }>;
  };
  hand: string;
  favoritePro: string;
  skills: Array<[string, number]>;
  skillVotes?: Record<string, {
    negative: number;
    neutral: number;
    positive: number;
    score: number;
    total: number;
  }>;
  equipment: {
    racket: string;
    headSize: string;
    strings: string;
    tension: string;
    grip: string;
    stringInstalledAt?: string;
    stringTargetHours?: number;
  };
  plan?: PlanTier;
  subscriptionStatus?: SubscriptionStatus;
  featureOverrides?: Partial<Record<FeatureKey, boolean>>;
  coachMascot?: CoachMascotConfig;
};

export type AdminUserProfile = UserProfile & {
  accountType?: "managed" | "registered";
  email?: string;
  userId: string;
  updatedAt?: string;
};

export type NearbyPlayer = {
  avatar: string;
  distance: string;
  distanceKm: number;
  distanceMiles: number;
  id: string;
  isLive?: boolean;
  lat?: number;
  lng?: number;
  level: number;
  locationLabel?: string;
  name: string;
  points: number;
  portrait: string;
  rank: number;
  rating?: string;
  streak: number;
  updatedAt?: string;
};

export type HighlightClip = {
  id: string;
  matchId: string;
  tag: HighlightTag;
  title: string;
  createdAt: string;
  duration: string;
  pointInfo: string;
  players: [string, string];
  winnerIndex: 0 | 1;
  trajectory: {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    isNetTouch?: boolean;
  };
};

export type ServeStats = {
  firstServesIn: [number, number];
  firstServesTotal: [number, number];
  firstServePointsWon: [number, number];
  secondServesIn: [number, number];
  secondServesTotal: [number, number];
  secondServePointsWon: [number, number];
  doubleFaults: [number, number];
};

export type MatchRecord = {
  id: string;
  userId: string;
  participantUserIds?: string[];
  sideUserIds?: [string, string];
  createdAt: string;
  players: [string, string];
  winner?: string;
  status?: "completed" | "in_progress";
  finalScore: string;
  durationLabel: string;
  sets: SetScore[];
  scoringState: MatchState;
  stats: {
    aces: [number, number];
    winners: [number, number];
    unforcedErrors: [number, number];
    doubleFaults?: [number, number];
  };
  serveStats?: ServeStats;
  feedback?: {
    adjustments: Record<string, -1 | 0 | 1>;
    bonusPercent: number;
    tokensUsed: number;
  };
  opponentFeedback?: {
    adjustments: Record<string, -1 | 0 | 1>;
    bonusPercent: number;
    tokensUsed: number;
  };
  clips?: HighlightClip[];
};

export type BackendMode = "local" | "firebase";

export type OpenMatchFormat = "Singles" | "Doubles" | "Casual Rally";

export type OpenMatch = {
  id: string;
  hostUserId: string;
  hostName: string;
  hostAvatar: string;
  hostPortrait: string;
  hostSkillLevel?: string;
  courtName: string;
  city: string;
  environment: "indoor" | "outdoor" | "both";
  dateTimeLabel: string;
  format: OpenMatchFormat;
  skillRange: string;
  spotsTotal: number;
  participants: Array<{
    userId: string;
    name: string;
    avatar: string;
    skillLevel?: string;
  }>;
  note?: string;
  createdAt: string;
};

export type CourtConditionStatus = "dry" | "lights" | "busy" | "wet";

export type CourtCheckIn = {
  id: string;
  courtId: string;
  courtName: string;
  userId: string;
  userName: string;
  status: CourtConditionStatus;
  label: string;
  createdAt: string;
};

export type Tournament = {
  id: string;
  name: string;
  location?: string;
  startDate: Timestamp;
  endDate?: Timestamp;
  format: "round_robin" | "knockout" | "league";
  status: "upcoming" | "ongoing" | "completed";
  organizerUserId: string;
  createdAt: Timestamp;
};

export type TournamentParticipant = {
  userId: string;
  position: number; // 1st, 2nd, 3rd, etc.
  finalRating: string; // final rating after tournament
  matchesPlayed: number;
  matchesWon: number;
  tournamentWinner: boolean;
  earnedPoints: number;
};

export type PlayerRanking = {
  userId: string;
  currentRank: number; // overall rank (1 = highest)
  totalPoints: number; // cumulative points from tournaments
  tournamentsPlayed: number;
  tournamentsWon: number;
  ratingTrend: "up" | "down" | "stable";
  lastUpdated: Timestamp;
};