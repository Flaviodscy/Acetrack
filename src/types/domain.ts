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
  level: number;
  xp?: number;
  xpText?: string;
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
  };
  plan?: PlanTier;
  subscriptionStatus?: SubscriptionStatus;
  featureOverrides?: Partial<Record<FeatureKey, boolean>>;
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

export type MatchRecord = {
  id: string;
  userId: string;
  participantUserIds?: string[];
  sideUserIds?: [string, string];
  createdAt: string;
  players: [string, string];
  winner?: string;
  finalScore: string;
  durationLabel: string;
  sets: SetScore[];
  scoringState: MatchState;
  stats: {
    aces: [number, number];
    winners: [number, number];
    unforcedErrors: [number, number];
  };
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