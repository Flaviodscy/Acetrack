import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Copy,
  Download,
  Dumbbell,
  ExternalLink,
  Flame,
  Gauge,
  Heart,
  HelpCircle,
  Home,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Minus,
  MoreHorizontal,
  Shuffle,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Target,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Trash2,
  Edit3,
  AlertTriangle,
  Award,
  RefreshCw,
  UserPlus,
  Users,
  Video,
  Tv,
  Volume2,
  VolumeX,
  X,
  Zap
} from "lucide-react";
import {
  applyCourtVote,
  discoverCourtDirections,
  discoverLocationContext,
  discoverTennisCourts,
  loadCourtVotes,
  type CourtDirections,
  type CourtKind,
  type CourtVoteRecord,
  type DiscoveredCourt,
  type LocationContext
} from "./lib/discoverApi";
import { computeCareerAnalytics, computeStringHealth, NTRP_LEVELS, PLAY_STYLES } from "./lib/careerAnalytics";
import {
  COURT_CONDITION_OPTIONS,
  createOpenMatch,
  deleteOpenMatch,
  listOpenMatches,
  loadCourtCheckIns,
  postCourtCheckIn,
  subscribeToCourtCheckIns,
  subscribeToCourtVotes,
  subscribeToOpenMatches,
  syncCourtVoteToCloud,
  toggleJoinOpenMatch
} from "./backend/openMatchRepository";
import { CareerAnalyticsPanel } from "./components/CareerAnalyticsPanel";
import { OpenMatchesBoard, type OpenMatchPrefill } from "./components/OpenMatchesBoard";
import { FlexLadderSection } from "./components/FlexLadderSection";
import { ProUpgradeCard } from "./components/ProUpgradeCard";
import { ProCompareView } from "./components/ProCompareView";
import {
  convertCardDataUrlToPng,
  renderAtpMatchPosterPng,
  type PosterAspectRatio
} from "./lib/atpPosterCanvas";
import {
  listAllSupportMessages,
  replyToSupportMessage
} from "./backend/supportMessageRepository";
import type { SupportMessage } from "./types/domain";
import {
  hasCompletedOnboarding,
  OnboardingIntroModal
} from "./components/OnboardingIntroModal";
import {
  createFlexLadder,
  subscribeToFlexLadders,
  toggleJoinFlexLadder,
  type FlexLadder
} from "./backend/flexLadderRepository";
import { usePwaStatus } from "./hooks/usePwaStatus";
import { opponent, user } from "./data/starterData";
import { createMatchRecord, type MatchFeedbackInput, type MatchStatsInput } from "./backend/createMatchRecord";
import {
  applyEmailVerificationCode,
  completePasswordReset,
  createEmailAccount,
  deleteCurrentAccount,
  getCurrentAppUser,
  reloadCurrentAppUser,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmail,
  signOutAppUser,
  subscribeToAppAuthState,
  verifyResetCode,
  type AppUser
} from "./backend/authRepository";
import {
  deleteMatchRecord,
  getBackendMode,
  listUserMatchRecords,
  migrateGuestMatchesToUser,
  saveMatchRecords,
  updateMatchRecord
} from "./backend/matchRepository";
import {
  createMatchRemoteSession,
  formatPairCode,
  markMatchRemoteCommandHandled,
  normalizePairCode,
  redeemRemotePairCode,
  subscribeToMatchRemoteCommands,
  updateMatchRemoteBroadcast,
  type MatchRemoteCommand,
  type MatchRemoteSession,
  type RedeemedRemoteSession
} from "./backend/matchRemoteRepository";
import { listPlayerLocations, savePlayerLocation, subscribeToPlayerLocations, toNearbyPlayers } from "./backend/nearbyRepository";
import { publishPlayerDirectoryProfile, searchPlayerDirectoryProfiles, type PlayerDirectoryProfile } from "./backend/playerDirectoryRepository";
import { createManagedUserProfile, deleteUserProfile, listUserProfiles, loadUserProfile, saveUserProfile, subscribeToUserProfile } from "./backend/profileRepository";
import {
  acceptFriendRequest,
  declineFriendRequest,
  listFriendRequests,
  listFriendships,
  listFriendMessages,
  listIncomingSocialActions,
  listSentFriendRequests,
  sendFriendRequest,
  sendSocialMessage,
  sendSocialAction,
  subscribeToFriendMessages,
  subscribeToFriendRequests,
  subscribeToFriendships,
  subscribeToIncomingSocialActions,
  toSocialProfile,
  updateSocialActionStatus,
  getPointsFromRating,
  type FriendRequest,
  type Friendship,
  type SocialAction,
  type SocialMessage,
  type SocialProfileSnapshot
} from "./backend/socialRepository";
import { usePersistentState } from "./hooks/usePersistentState";
import { TennisNewsHomeCard } from "./components/TennisNewsCard";
import { CourtWeatherCard } from "./components/CourtWeatherCard";
import { ProLiveScoresCard } from "./components/ProLiveScoresCard";
import { RankingsH2hCard } from "./components/RankingsH2hCard";
import { getCoachInsights, type CoachInsightKind } from "./lib/coachInsights";
import { getLiveStats } from "./lib/liveStats";
import {
  getLiveBroadcastUrl,
  publishLiveBroadcast,
  startLiveBroadcast,
  type LiveAiTelemetry,
  type LiveBroadcast,
  type LivePlayByPlayItem
} from "./backend/liveBroadcastRepository";
import {
  DEFAULT_FEATURE_FLAGS,
  readLocalFeatureFlags,
  saveFeatureFlags,
  subscribeToFeatureFlags,
  type AppFeatureFlags
} from "./backend/featureFlagsRepository";
import {
  FEATURE_CATALOG,
  getEffectiveFeatureState,
  PLAN_LABELS,
  resolveEffectiveFeatures
} from "./lib/entitlements";
import { listAiFeedbackSamples } from "./lib/aiFeedbackStore";
import { safeRandomId } from "./lib/safeId";
import { useScreenWakeLock } from "./hooks/useScreenWakeLock";
import { AiCameraPanel } from "./components/AiCameraPanel";
import { AiCompanionChat } from "./components/AiCompanionChat";
import { CameraClipsSection } from "./components/CameraClipsSection";
import { LiveSpectatorScreen } from "./components/LiveSpectatorScreen";
import { LiveStatsCard } from "./components/LiveStatsCard";
import { RemoteControlScreen } from "./components/RemoteControlScreen";
import { TripodPairingModal } from "./components/TripodPairingModal";
import { startLiveVideoBroadcaster } from "./lib/liveVideoStream";
import { listClips } from "./lib/clipStore";
import type { CompanionActionType } from "./lib/aiCompanion";
import { createMatch, getCompletedSets, getFinalScore, getPointDisplay, scorePoint, undoPoint, type MatchState, type MatchSnapshot } from "./lib/tennisScoring";
import type { AdminUserProfile, CourtCheckIn, CourtConditionStatus, FeatureKey, HighlightClip, HighlightTag, MatchRecord, NearbyPlayer, OpenMatch, OpenMatchFormat, PlanTier, ServeStats, SubscriptionStatus, UserProfile } from "./types/domain";
import { playRacketHit, playCrowdCheer, playAceChime, playBallBounce } from "./lib/audioSynth";
import "./styles.css";

type Screen = "home" | "live" | "complete" | "highlights" | "coach" | "social" | "profile" | "account" | "admin";
type AuthPhase = "loading" | "signed-out" | "signed-in";
type MatchMode = "setup" | "playing" | "ended";
type GpsPoint = {
  accuracy?: number;
  latitude: number;
  longitude: number;
};
type TennisCourt = DiscoveredCourt;
type PointTag = {
  acePlayer?: 0 | 1;
  winnerPlayer?: 0 | 1;
  errorPlayer?: 0 | 1;
  forcedErrorPlayer?: 0 | 1;
  doubleFaultPlayer?: 0 | 1;
  serverSide?: 0 | 1;
  serveUsed?: 1 | 2;
  scorer?: 0 | 1;
  shot?: string;
  source?: "remote" | "tap" | "voice" | "ai";
};
export type RetroTagKind = "ace" | "winner" | "forced" | "unforced" | "clear";
type VoicePrompt = {
  action: "point" | "ace" | "winner" | "error";
  title: string;
  detail: string;
};
type MatchProgression = {
  engagementPoints: number;
  gamesLost: number;
  gamesWon: number;
  level: number;
  losses: number;
  matchPoints: number;
  nextLevelPoints: number;
  points: number;
  wins: number;
  xp: number;
  xpText: string;
};
type EngagementReward = NonNullable<UserProfile["engagement"]>["rewards"][string];
type SkillFeedback = Record<string, -1 | 0 | 1 | undefined>;
type FriendSearchResult = PlayerDirectoryProfile & {
  source: "directory" | "known";
};
type MatchOptions = {
  customNames: boolean;
  scorer: 0 | 1;
  server: 0 | 1 | 2 | 3;
  sideUserIds: [string, string];
  sideA: [string, string];
  sideB: [string, string];
  singles: boolean;
  soundEnabled: boolean;
  voiceEnabled: boolean;
};
type RemoteRouteParams = {
  players: [string, string];
  sessionId: string;
  token: string;
  broadcastId?: string;
  pairCode?: string;
};

const ADMIN_EMAIL = "gorodscyflavio@gmail.com";
const AUTH_ACTION_TIMEOUT_MS = 15000;
const defaultMatchOptions: MatchOptions = {
  customNames: true,
  scorer: 0,
  server: 0,
  sideUserIds: ["", ""],
  sideA: [user.name, "Partner"],
  sideB: [opponent.name, "Partner"],
  singles: true,
  soundEnabled: true,
  voiceEnabled: true
};

const emptyMatchStats: MatchStatsInput = {
  aces: [0, 0],
  winners: [0, 0],
  unforcedErrors: [0, 0],
  doubleFaults: [0, 0]
};

const emptyServeStats: ServeStats = {
  firstServesIn: [0, 0],
  firstServesTotal: [0, 0],
  firstServePointsWon: [0, 0],
  secondServesIn: [0, 0],
  secondServesTotal: [0, 0],
  secondServePointsWon: [0, 0],
  doubleFaults: [0, 0]
};

const SCREEN_TO_PATH: Record<Screen, string> = {
  home: "/play",
  live: "/live",
  complete: "/complete",
  highlights: "/matches",
  coach: "/coach",
  social: "/social",
  profile: "/profile",
  account: "/account",
  admin: "/admin"
};

function getScreenFromPathname(pathname: string): Screen | undefined {
  const clean = pathname.replace(/\/+$/, "").toLowerCase();
  if (!clean || clean === "") return undefined;
  if (clean === "/play" || clean === "/home") return "home";
  if (clean === "/live" || clean === "/match") return "live";
  if (clean === "/complete" || clean === "/summary") return "complete";
  if (clean === "/matches" || clean === "/highlights" || clean === "/cards") return "highlights";
  if (clean === "/coach" || clean === "/ai") return "coach";
  if (clean === "/social" || clean === "/community") return "social";
  if (clean === "/profile" || clean === "/me") return "profile";
  if (clean === "/account" || clean === "/login") return "account";
  if (clean === "/admin") return "admin";
  return undefined;
}

function getEmailActionParams(): { mode: "resetPassword" | "verifyEmail"; oobCode: string } | undefined {
  if (typeof window === "undefined") return undefined;
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  const oobCode = params.get("oobCode")?.trim();
  if (!oobCode || (mode !== "resetPassword" && mode !== "verifyEmail")) return undefined;
  return { mode, oobCode };
}

const famousTennisPlayerProfiles = [
  { name: "Roger Federer", style: "all-court elegance", skills: [94, 91, 89, 88, 92, 90] },
  { name: "Serena Williams", style: "power serve and first strike", skills: [91, 88, 98, 80, 76, 88] },
  { name: "Rafael Nadal", style: "heavy topspin and relentless defense", skills: [96, 89, 86, 78, 84, 98] },
  { name: "Novak Djokovic", style: "returning, balance, and backhand control", skills: [90, 97, 87, 82, 86, 97] },
  { name: "Venus Williams", style: "aggressive baseline and net pressure", skills: [88, 86, 93, 86, 74, 90] },
  { name: "Carlos Alcaraz", style: "explosive attack and drop-shot creativity", skills: [96, 91, 89, 87, 91, 98] },
  { name: "Iga Swiatek", style: "forehand pressure and footwork", skills: [95, 89, 84, 77, 83, 96] },
  { name: "Coco Gauff", style: "movement, defense, and improving attack", skills: [87, 90, 89, 82, 78, 97] },
  { name: "Naomi Osaka", style: "serve plus forehand power", skills: [94, 86, 95, 72, 74, 86] },
  { name: "Maria Sharapova", style: "flat baseline aggression", skills: [91, 89, 91, 72, 70, 84] },
  { name: "Steffi Graf", style: "forehand, slice, and speed", skills: [98, 84, 87, 82, 95, 96] },
  { name: "Andre Agassi", style: "early ball striking and return pressure", skills: [92, 94, 84, 75, 80, 88] },
  { name: "Pete Sampras", style: "serve, volley, and clutch points", skills: [88, 84, 99, 96, 86, 89] },
  { name: "Billie Jean King", style: "complete all-court problem solving", skills: [88, 87, 86, 94, 86, 90] },
  { name: "Martina Navratilova", style: "serve-volley and athletic court coverage", skills: [88, 90, 90, 99, 88, 96] },
  { name: "Jannik Sinner", style: "clean power and baseline timing", skills: [94, 93, 91, 78, 78, 94] },
  { name: "João Fonseca", style: "fearless forehand and rising baseline power", skills: [92, 86, 88, 74, 76, 90] }
] as const;

const famousTennisPlayers = famousTennisPlayerProfiles.map((player) => player.name);

const navItems: Array<{ screen: Screen; label: string; icon: typeof Home }> = [
  { screen: "home", label: "Play", icon: Home },
  { screen: "highlights", label: "Matches", icon: Calendar },
  { screen: "coach", label: "Coach", icon: Sparkles },
  { screen: "social", label: "Social", icon: Users },
  { screen: "profile", label: "Profile", icon: CircleUserRound }
];

export default function App() {
  const [screen, setScreen] = usePersistentState<Screen>("acetrack:screen", "home");
  const [emailAction, setEmailAction] = useState(() => getEmailActionParams());
  const [profile, setProfile] = usePersistentState<UserProfile>("acetrack:profile", user);
  const [match, setMatch] = usePersistentState("acetrack:live-match", createMatch([user.name, opponent.name]));
  const [matchMode, setMatchMode] = usePersistentState<MatchMode>("acetrack:match-mode", "setup");
  const [matchOptions, setMatchOptions] = usePersistentState<MatchOptions>("acetrack:match-options", defaultMatchOptions);
  const [matchStartedAt, setMatchStartedAt] = usePersistentState<number | undefined>("acetrack:match-started-at", undefined);
  const [matchStats, setMatchStats] = usePersistentState<MatchStatsInput>("acetrack:match-stats", emptyMatchStats);
  const [serveStats, setServeStats] = usePersistentState<ServeStats>("acetrack:serve-stats", emptyServeStats);
  const [serveAttempt, setServeAttempt] = usePersistentState<1 | 2>("acetrack:serve-attempt", 1);
  const [savedMatchId, setSavedMatchId] = usePersistentState<string>("acetrack:saved-match-id", "");
  const [pointTags, setPointTags] = usePersistentState<PointTag[]>("acetrack:point-tags", []);
  const [pendingAce, setPendingAce] = usePersistentState<0 | 1 | undefined>("acetrack:pending-ace", undefined);
  const [pendingShotTag, setPendingShotTag] = usePersistentState<string | undefined>("acetrack:pending-shot-tag", undefined);
  const [skillFeedback, setSkillFeedback] = usePersistentState<SkillFeedback>("acetrack:skill-feedback", {});
  const [opponentSkillFeedback, setOpponentSkillFeedback] = usePersistentState<SkillFeedback>("acetrack:opponent-skill-feedback", {});
  const [activeFilter, setActiveFilter] = usePersistentState("acetrack:highlight-filter", "All");
  const [socialTab, setSocialTab] = usePersistentState("acetrack:social-tab", "Nearby");
  const [saveStatus, setSaveStatus] = useState("");
  const [profileSaveStatus, setProfileSaveStatus] = useState("");
  const [matchRecords, setMatchRecords] = useState<MatchRecord[]>([]);
  const [matchRecordsStatus, setMatchRecordsStatus] = useState("No saved matches yet");
  const [appMessage, setAppMessage] = useState("");
  const [incomingActions, setIncomingActions] = useState<SocialAction[]>([]);
  const [challengeBannerDismissed, setChallengeBannerDismissed] = useState(false);
  const [accountStatus, setAccountStatus] = useState("Checking account...");
  const [authPhase, setAuthPhase] = useState<AuthPhase>("loading");
  const [appUser, setAppUser] = useState<AppUser | undefined>();
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("Voice ready");
  const [voicePrompt, setVoicePrompt] = useState<VoicePrompt | undefined>();
  const [remoteSession, setRemoteSession] = usePersistentState<MatchRemoteSession | undefined>("acetrack:match-remote-session", undefined);
  const [remoteStatus, setRemoteStatus] = useState("Pair a 2nd phone or Apple Watch to align lines & score remotely.");
  const [tripodModalMode, setTripodModalMode] = useState<"host" | "join" | undefined>();
  const [activeRemoteParams, setActiveRemoteParams] = useState<RemoteRouteParams | undefined>(() => getRemoteRouteParams());
  const [autoPairingCode, setAutoPairingCode] = useState<string | undefined>(() => getPairParam());
  const [remoteAiCommandEvent, setRemoteAiCommandEvent] = useState<{ seq: number; command: MatchRemoteCommand } | undefined>();
  const [showWatchSimulator, setShowWatchSimulator] = useState(false);
  const [activePokeAnimation, setActivePokeAnimation] = useState<string | null>(null);
  const [lastAnimatedActionId, setLastAnimatedActionId] = useState("");
  const [clippedHighlights, setClippedHighlights] = usePersistentState<HighlightClip[]>("acetrack:clipped-highlights", []);
  const [currentMatchId, setCurrentMatchId] = usePersistentState<string>("acetrack:current-match-id", safeRandomId());
  const [liveBroadcastId, setLiveBroadcastId] = usePersistentState<string>("acetrack:live-broadcast-id", "");
  const [liveBroadcastSnapshot, setLiveBroadcastSnapshot] = useState<LiveBroadcast | undefined>();
  const [livePlayByPlay, setLivePlayByPlay] = usePersistentState<LivePlayByPlayItem[]>("acetrack:live-play-by-play", []);
  const [liveAiTelemetry, setLiveAiTelemetry] = useState<LiveAiTelemetry | undefined>();
  const [liveStreamUrl, setLiveStreamUrl] = useState<string | undefined>();
  const liveVideoStreamRef = useRef<MediaStream | null>(null);
  const videoBroadcasterRef = useRef<ReturnType<typeof startLiveVideoBroadcaster> | undefined>();
  const [showAiCamera, setShowAiCamera] = useState(false);
  const [clipsVersion, setClipsVersion] = useState(0);
  const [cameraClipCount, setCameraClipCount] = useState(0);
  const [highlightsInitialTab, setHighlightsInitialTab] = useState<"cards" | "clips">("cards");
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [featureFlags, setFeatureFlags] = useState<AppFeatureFlags>(() => readLocalFeatureFlags());

  useEffect(() => {
    if (!autoPairingCode || activeRemoteParams) return;
    let cancelled = false;
    void redeemRemotePairCode(autoPairingCode)
      .then((session) => {
        if (cancelled) return;
        setActiveRemoteParams({
          sessionId: session.sessionId,
          token: session.token,
          players: session.players,
          broadcastId: session.broadcastId,
          pairCode: session.pairCode
        });
        setAutoPairingCode(undefined);
      })
      .catch((error) => {
        if (cancelled) return;
        setAutoPairingCode(undefined);
        setTripodModalMode("join");
        showMessage(error instanceof Error ? error.message : "Tripod code expired — enter a fresh 6-digit code");
      });
    return () => {
      cancelled = true;
    };
  }, [autoPairingCode, activeRemoteParams]);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    void subscribeToFeatureFlags((next) => setFeatureFlags(next)).then((fn) => {
      unsub = fn;
    });
    return () => unsub?.();
  }, []);

  useEffect(() => {
    listClips()
      .then((list) => setCameraClipCount(list.length))
      .catch(() => setCameraClipCount(0));
  }, [clipsVersion]);
  const watchId = useMemo(() => getWatchParam(), []);
  const remoteSeqRef = useRef(0);
  const hydratedUserRef = useRef<string | undefined>(undefined);
  const handledRemoteCommandIdsRef = useRef(new Set<string>());
  const matchRef = useRef(match);
  const matchOptionsRef = useRef(matchOptions);
  const pendingAceRef = useRef(pendingAce);
  const pendingShotTagRef = useRef(pendingShotTag);
  const pointTagsRef = useRef(pointTags);
  const serveAttemptRef = useRef<1 | 2>(serveAttempt);
  serveAttemptRef.current = serveAttempt;
  const voicePromptRef = useRef(voicePrompt);
  const voiceShouldListenRef = useRef(false);
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const [highlightedOpenMatchId, setHighlightedOpenMatchId] = useState<string | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    return new URLSearchParams(window.location.search).get("join")?.trim() || undefined;
  });
  const [showOnboarding, setShowOnboarding] = useState(false);
  const onboardingCheckedRef = useRef(false);
  const pwa = usePwaStatus();

  useEffect(() => {
    if (
      authPhase !== "signed-in" ||
      onboardingCheckedRef.current ||
      activeRemoteParams ||
      autoPairingCode ||
      watchId ||
      emailAction
    ) {
      return;
    }
    onboardingCheckedRef.current = true;
    if (!hasCompletedOnboarding()) {
      setShowOnboarding(true);
    }
  }, [activeRemoteParams, authPhase, autoPairingCode, emailAction, watchId]);

  // Initialize screen from deep-link pathname & sync browser history (Back/Forward/Refresh)
  useEffect(() => {
    const joinId = new URLSearchParams(window.location.search).get("join")?.trim();
    if (joinId) {
      setHighlightedOpenMatchId(joinId);
      setScreen("social");
      setSocialTab("Hits");
    } else {
      const initialRoute = getScreenFromPathname(window.location.pathname);
      if (initialRoute) {
        setScreen(initialRoute);
      }
    }
    const handlePopState = () => {
      const nextRoute = getScreenFromPathname(window.location.pathname) ?? "home";
      setScreen(nextRoute);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [setScreen]);

  useEffect(() => {
    if (authPhase !== "signed-in" || activeRemoteParams || autoPairingCode || watchId || emailAction) return;
    const targetPath = SCREEN_TO_PATH[screen] || "/play";
    if (window.location.pathname !== targetPath) {
      const nextUrl = `${targetPath}${window.location.search}${window.location.hash}`;
      try {
        if (window.location.pathname === "/") {
          window.history.replaceState({ screen }, "", nextUrl);
        } else {
          window.history.pushState({ screen }, "", nextUrl);
        }
      } catch {
        // Ignore history state errors
      }
    }
  }, [screen, authPhase, activeRemoteParams, autoPairingCode, watchId, emailAction]);
  const voiceRecognitionRef = useRef<{ start: () => void; stop: () => void; abort?: () => void; onend: (() => void) | null; onerror: ((event: unknown) => void) | null; onresult: ((event: unknown) => void) | null; continuous?: boolean; interimResults?: boolean; lang?: string } | undefined>(undefined);

  const progression = useMemo(() => getPlayerProgression(matchRecords, profile.engagement), [matchRecords, profile.engagement]);
  const displayProfile = useMemo(() => applyMatchProgression(profile, progression), [profile, progression]);
  const pointDisplay = getPointDisplay(match);
  const sets = getCompletedSets(match);
  const elapsedMatchTime = useElapsedTime(matchStartedAt, matchMode === "playing");
  const winnerName = match.winner !== undefined ? match.players[match.winner] : "";
  const finalScore = getFinalScore(match) || getLiveScoreSummary(match);
  const isAdmin = appUser?.email?.toLowerCase() === ADMIN_EMAIL;
  const effectiveFlags = useMemo(
    () => resolveEffectiveFeatures(featureFlags, displayProfile, isAdmin),
    [featureFlags, displayProfile, isAdmin]
  );
  const incomingChallenges = incomingActions.filter((action) => action.type === "challenge");

  useScreenWakeLock(screen === "live" && matchMode === "playing");

  useEffect(() => {
    if (
      (screen === "coach" && !effectiveFlags.aiCoach) ||
      (screen === "social" && !effectiveFlags.social) ||
      (screen === "highlights" && !effectiveFlags.shareCards)
    ) {
      setScreen("home");
    }
  }, [effectiveFlags.aiCoach, effectiveFlags.shareCards, effectiveFlags.social, screen, setScreen]);

  useEffect(() => {
    if (!appUser || appUser.mode !== "firebase") return;
    let active = true;
    let unsub: (() => void) | undefined;
    void subscribeToUserProfile(appUser.id, (remoteProfile) => {
      if (!active) return;
      const sanitized = sanitizeProfile(remoteProfile, appUser);
      setProfile(sanitized);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, [appUser, setProfile]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    if (screen === "live" || !voiceShouldListenRef.current) return;
    voiceShouldListenRef.current = false;
    voiceRecognitionRef.current?.stop();
    setIsVoiceListening(false);
  }, [screen]);

  useEffect(() => {
    matchRef.current = match;
  }, [match]);

  useEffect(() => {
    matchOptionsRef.current = matchOptions;
  }, [matchOptions]);

  useEffect(() => {
    pendingAceRef.current = pendingAce;
  }, [pendingAce]);

  useEffect(() => {
    pendingShotTagRef.current = pendingShotTag;
  }, [pendingShotTag]);

  useEffect(() => {
    pointTagsRef.current = pointTags;
  }, [pointTags]);

  useEffect(() => {
    voicePromptRef.current = voicePrompt;
  }, [voicePrompt]);

  useEffect(() => {
    if (!remoteSession || screen !== "live" || matchMode !== "playing") return;

    let isActive = true;
    let unsubscribe = () => {};
    setRemoteStatus(`Tripod code ${formatPairCode(remoteSession.pairCode)} · Connecting remote…`);

    subscribeToMatchRemoteCommands(
      remoteSession,
      async (command) => {
        if (!isActive || command.handled || command.token !== remoteSession.token || handledRemoteCommandIdsRef.current.has(command.id)) return;

        handledRemoteCommandIdsRef.current.add(command.id);
        handleRemoteCommand(command);
        await markMatchRemoteCommandHandled(remoteSession.id, command.id).catch((error) => {
          console.warn("Could not mark remote command handled.", error);
        });
      },
      () => {
        // Relay & BroadcastChannel keep remote connected even if Firestore offline
      }
    )
      .then((nextUnsubscribe) => {
        if (!isActive) {
          nextUnsubscribe();
          return;
        }

        unsubscribe = nextUnsubscribe;
        setRemoteStatus(`Ready · Code ${formatPairCode(remoteSession.pairCode)}`);
      })
      .catch((error) => {
        console.warn("Remote listener failed.", error);
        setRemoteStatus(getRemoteErrorMessage(error));
      });

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [matchMode, remoteSession, screen]);

  useEffect(() => {
    if (!remoteSession || !liveBroadcastId || remoteSession.broadcastId === liveBroadcastId) return;
    void updateMatchRemoteBroadcast(remoteSession, liveBroadcastId).then((updated) => {
      setRemoteSession(updated);
    });
  }, [liveBroadcastId, remoteSession, setRemoteSession]);

  useEffect(() => {
    if (incomingActions.length > 0) {
      const latest = incomingActions[0];
      if (latest.type === "poke" && latest.id !== lastAnimatedActionId) {
        setLastAnimatedActionId(latest.id);
        setActivePokeAnimation(latest.fromProfile.name);
      }
    }
  }, [incomingActions, lastAnimatedActionId]);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeAuth = () => {};
    const loadingTimeout = window.setTimeout(() => {
      if (!isMounted) return;
      setAccountStatus("Not signed in");
      setAuthPhase("signed-out");
    }, 3200);

    subscribeToAppAuthState(
      (nextUser) => {
        if (!isMounted) return;
        window.clearTimeout(loadingTimeout);
        if (nextUser) {
          finishSignedIn(nextUser);
          return;
        }

        hydratedUserRef.current = undefined;
        setAppUser(undefined);
        setAccountStatus("Not signed in");
        setAuthPhase("signed-out");
      },
      (error) => {
        if (!isMounted) return;
        window.clearTimeout(loadingTimeout);
        console.warn("Firebase auth state failed.", error);
        hydratedUserRef.current = undefined;
        setAppUser(undefined);
        setAccountStatus("Account unavailable");
        setAuthPhase("signed-out");
      }
    )
      .then((unsubscribe) => {
        if (!isMounted) {
          unsubscribe();
          return;
        }
        unsubscribeAuth = unsubscribe;
      })
      .catch((error) => {
        if (!isMounted) return;
        window.clearTimeout(loadingTimeout);
        console.warn("Firebase auth listener failed.", error);
        hydratedUserRef.current = undefined;
        setAppUser(undefined);
        setAccountStatus("Account unavailable");
        setAuthPhase("signed-out");
      });

    return () => {
      isMounted = false;
      window.clearTimeout(loadingTimeout);
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    if (screen === "admin" && !isAdmin) setScreen("home");
  }, [isAdmin, screen, setScreen]);

  useEffect(() => {
    if (!appUser) {
      setMatchRecords([]);
      setMatchRecordsStatus("Sign in to load saved matches");
      setIncomingActions([]);
      return;
    }

    refreshMatchRecords(appUser.id);
    refreshIncomingActions(appUser.id);
  }, [appUser]);

  useEffect(() => {
    const migratedProfile = sanitizeProfile(profile, appUser);
    if (migratedProfile !== profile) {
      setProfile(migratedProfile);
      if (appUser) {
        saveUserProfile(appUser.id, migratedProfile).catch((error) => {
          console.warn("Profile migration save failed.", error);
        });
      }
      return;
    }

    setMatchOptions((current) => sanitizeMatchOptions(current, migratedProfile.name));
    setMatch((current) => sanitizeMatchState(current, migratedProfile.name));
  }, [appUser, profile, setMatch, setMatchOptions, setProfile]);

  useEffect(() => {
    return () => {
      voiceShouldListenRef.current = false;
      voiceRecognitionRef.current?.abort?.();
    };
  }, []);

  async function refreshMatchRecords(userId: string) {
    setMatchRecordsStatus("Loading saved matches...");
    try {
      const records = await listUserMatchRecords(userId);
      setMatchRecords(records);
      setMatchRecordsStatus(records.length ? `${records.length} saved match${records.length === 1 ? "" : "es"}` : "No saved matches yet");
    } catch (error) {
      console.warn("Match records failed to load.", error);
      setMatchRecords([]);
      setMatchRecordsStatus(getMatchRecordsErrorMessage(error));
    }
  }

  async function refreshIncomingActions(userId: string) {
    try {
      const actions = await listIncomingSocialActions(userId);
      setIncomingActions(actions);
      if (actions.some((action) => action.type === "challenge")) setChallengeBannerDismissed(false);
    } catch (error) {
      console.warn("Incoming social actions failed to load.", error);
    }
  }

  function showMessage(message: string) {
    setAppMessage(message);
    window.setTimeout(() => setAppMessage(""), 2400);
  }

  function resetRemoteScoring(status = "Watch remote starts after the match begins.") {
    handledRemoteCommandIdsRef.current = new Set<string>();
    setRemoteSession(undefined);
    setRemoteStatus(status);
  }

  async function persistProfile(nextProfile: UserProfile, message = "Profile saved") {
    const progressedProfile = applyMatchProgression(nextProfile, getPlayerProgression(matchRecords, nextProfile.engagement));
    setProfile(progressedProfile);
    setProfileSaveStatus("Saving profile...");
    const activeUser = appUser ?? await getCurrentAppUser();
    setAppUser(activeUser);
    const result = await saveUserProfile(activeUser.id, progressedProfile);
    setProfileSaveStatus(result.mode === "firebase" ? "Profile saved to cloud" : "Profile saved locally");
    showMessage(message);
    return progressedProfile;
  }

  async function awardProfileXp(id: string, reward: EngagementReward) {
    const result = addEngagementReward(profile, id, reward);
    if (!result.awarded) return false;

    await persistProfile(result.profile, `+${reward.points} Ace XP · ${reward.label}`);
    return true;
  }

  async function hydrateProfile(appUser: AppUser) {
    setProfileSaveStatus("Loading profile...");
    const result = await loadUserProfile(appUser.id);

    if (result.profile) {
      const nextProfile = sanitizeProfile(result.profile, appUser);
      setProfile(nextProfile);
      setProfileSaveStatus(result.mode === "firebase" ? "Profile loaded from cloud" : "Profile loaded locally");
      if (nextProfile !== result.profile || result.mode === "firebase") {
        await saveUserProfile(appUser.id, nextProfile);
        setProfileSaveStatus(nextProfile !== result.profile ? "Profile cleaned and saved" : "Profile loaded from cloud");
      }
      return nextProfile;
    }

    const nextProfile = sanitizeProfile(profile, appUser);
    setProfile(nextProfile);
    const saveResult = await saveUserProfile(appUser.id, nextProfile);
    setProfileSaveStatus(saveResult.mode === "firebase" ? "Profile saved to cloud" : "Profile saved locally");
    return nextProfile;
  }

  function startProfileHydration(appUser: AppUser) {
    hydrateProfile(appUser).catch((error) => {
      console.warn("Profile sync failed after sign-in.", error);
      setProfileSaveStatus("Profile sync needs retry");
    });
  }

  function finishSignedIn(appUser: AppUser, options: { message?: string; navigateHome?: boolean } = {}) {
    setAppUser(appUser);
    setAccountStatus(formatAccountStatus(appUser));
    setAuthPhase("signed-in");

    if (options.navigateHome) {
      setScreen("home");
    }

    if (hydratedUserRef.current !== appUser.id) {
      hydratedUserRef.current = appUser.id;
      startProfileHydration(appUser);
    }

    if (options.message) showMessage(options.message);
  }

  function finalizeEndMatch(reasonMessage?: string) {
    voiceShouldListenRef.current = false;
    voiceRecognitionRef.current?.stop?.();
    setIsVoiceListening(false);
    clearPendingScoringTags();
    setServeAttempt(1);
    serveAttemptRef.current = 1;
    setMatchMode("ended");
    playUiSound("end", matchOptionsRef.current.soundEnabled);
    setScreen("complete");
    if (reasonMessage) showMessage(reasonMessage);
  }

  function recordServeFault() {
    const activeMatch = matchRef.current;
    if (activeMatch.winner !== undefined) return;
    const server = activeMatch.server;
    const serverName = activeMatch.players[server];
    if (serveAttemptRef.current === 1) {
      serveAttemptRef.current = 2;
      setServeAttempt(2);
      setVoiceStatus(`2nd serve · ${serverName}`);
      showMessage(`1st serve fault · 2nd serve ${serverName}`);
      playUiSound("tap", matchOptionsRef.current.soundEnabled);
      return;
    }
    const receiver: 0 | 1 = server === 0 ? 1 : 0;
    addPoint(receiver, {
      doubleFaultPlayer: server,
      errorPlayer: server,
      serveUsed: 2,
      shot: "Double fault",
      source: "tap"
    });
  }

  function retroTagLastPoint(kind: RetroTagKind) {
    const tags = pointTagsRef.current;
    if (!tags.length) {
      showMessage("Score a point first, then tap a tag.");
      return;
    }
    const lastIdx = tags.length - 1;
    const prevTag = tags[lastIdx];
    const scorer = prevTag.scorer;
    if (scorer === undefined) return;
    const otherSide: 0 | 1 = scorer === 0 ? 1 : 0;

    if (prevTag.doubleFaultPlayer !== undefined) {
      showMessage("Last point was a Double Fault · tap Undo to change it.");
      return;
    }

    const isSameToggle =
      kind === "clear" ||
      (kind === "ace" && prevTag.acePlayer !== undefined) ||
      (kind === "winner" && prevTag.winnerPlayer !== undefined) ||
      (kind === "forced" && prevTag.forcedErrorPlayer !== undefined) ||
      (kind === "unforced" && prevTag.errorPlayer !== undefined && prevTag.doubleFaultPlayer === undefined);

    const nextTag: PointTag = {
      scorer,
      serverSide: prevTag.serverSide,
      serveUsed: prevTag.serveUsed,
      source: prevTag.source ?? "tap"
    };

    if (!isSameToggle) {
      if (kind === "ace") {
        nextTag.acePlayer = scorer;
        nextTag.shot = "Ace";
      } else if (kind === "winner") {
        nextTag.winnerPlayer = scorer;
        nextTag.shot = "Winner";
      } else if (kind === "forced") {
        nextTag.forcedErrorPlayer = otherSide;
        nextTag.shot = "Forced error";
      } else if (kind === "unforced") {
        nextTag.errorPlayer = otherSide;
        nextTag.shot = "Unforced error";
      }
    }

    const nextTags = [...tags.slice(0, lastIdx), nextTag];
    pointTagsRef.current = nextTags;
    setPointTags(nextTags);

    setMatchStats((current) => {
      let aces = current.aces;
      let winners = current.winners;
      let unforcedErrors = current.unforcedErrors;
      if (prevTag.acePlayer !== undefined) aces = decrementPair(aces, prevTag.acePlayer);
      if (prevTag.winnerPlayer !== undefined) winners = decrementPair(winners, prevTag.winnerPlayer);
      if (prevTag.errorPlayer !== undefined) unforcedErrors = decrementPair(unforcedErrors, prevTag.errorPlayer);

      if (nextTag.acePlayer !== undefined) aces = incrementPair(aces, nextTag.acePlayer);
      if (nextTag.winnerPlayer !== undefined) winners = incrementPair(winners, nextTag.winnerPlayer);
      if (nextTag.errorPlayer !== undefined) unforcedErrors = incrementPair(unforcedErrors, nextTag.errorPlayer);

      return { ...current, aces, winners, unforcedErrors };
    });

    const players = matchRef.current.players;
    const scorerName = players[scorer];
    const updatedPlayText =
      nextTag.acePlayer !== undefined
        ? `Ace by ${scorerName}`
        : nextTag.winnerPlayer !== undefined
          ? `Winner by ${scorerName}`
          : nextTag.forcedErrorPlayer !== undefined
            ? `Forced error by ${players[otherSide]} → Point ${scorerName}`
            : nextTag.errorPlayer !== undefined
              ? `Unforced error by ${players[otherSide]} → Point ${scorerName}`
              : `Point ${scorerName}`;

    setLivePlayByPlay((current) => {
      if (!current.length) return current;
      return [{ ...current[0], text: updatedPlayText }, ...current.slice(1)];
    });

    playUiSound("tap", matchOptionsRef.current.soundEnabled);
    showMessage(isSameToggle ? "Cleared tag on last point" : `Last point tagged: ${nextTag.shot} (${scorerName})`);
  }

  function addPoint(player: 0 | 1, tag: PointTag = {}) {
    const activeMatch = matchRef.current;
    const activePendingAce = pendingAceRef.current;
    const activePendingShotTag = pendingShotTagRef.current;
    if (activeMatch.winner !== undefined) return;

    if (activePendingAce !== undefined && activePendingAce !== player && tag.acePlayer === undefined) {
      showMessage(`Ace is tagged for ${activeMatch.players[activePendingAce]}. Score that player or clear the tag.`);
      return;
    }

    const server = activeMatch.server;
    const usedServe: 1 | 2 = tag.serveUsed ?? serveAttemptRef.current;
    const next = scorePoint(activeMatch, player);
    matchRef.current = next;
    setMatch(next);
    serveAttemptRef.current = 1;
    setServeAttempt(1);
    const pointTag: PointTag = {
      ...tag,
      scorer: player,
      serverSide: server,
      serveUsed: usedServe,
      acePlayer: tag.acePlayer ?? (activePendingAce === player ? player : undefined),
      shot: tag.shot ?? activePendingShotTag,
      source: tag.source ?? (activePendingAce === player || activePendingShotTag ? "tap" : undefined)
    };
    setPointTags((current) => {
      const nextTags = [...current, pointTag];
      pointTagsRef.current = nextTags;
      return nextTags;
    });
    setServeStats((current) => {
      const firstServesTotal = incrementPair(current.firstServesTotal, server);
      let firstServesIn = current.firstServesIn;
      let firstServePointsWon = current.firstServePointsWon;
      let secondServesTotal = current.secondServesTotal;
      let secondServesIn = current.secondServesIn;
      let secondServePointsWon = current.secondServePointsWon;
      let doubleFaults = current.doubleFaults;

      if (usedServe === 1) {
        firstServesIn = incrementPair(firstServesIn, server);
        if (player === server) {
          firstServePointsWon = incrementPair(firstServePointsWon, server);
        }
      } else {
        secondServesTotal = incrementPair(secondServesTotal, server);
        if (pointTag.doubleFaultPlayer !== undefined) {
          doubleFaults = incrementPair(doubleFaults, server);
        } else {
          secondServesIn = incrementPair(secondServesIn, server);
          if (player === server) {
            secondServePointsWon = incrementPair(secondServePointsWon, server);
          }
        }
      }

      return {
        firstServesIn,
        firstServesTotal,
        firstServePointsWon,
        secondServesIn,
        secondServesTotal,
        secondServePointsWon,
        doubleFaults
      };
    });
    if (pointTag.doubleFaultPlayer !== undefined) {
      setMatchStats((current) => ({
        ...current,
        doubleFaults: incrementPair(current.doubleFaults ?? [0, 0], pointTag.doubleFaultPlayer!)
      }));
    }
    if (pointTag.acePlayer !== undefined) {
      setMatchStats((current) => ({ ...current, aces: incrementPair(current.aces, pointTag.acePlayer!) }));
    }
    if (pointTag.winnerPlayer !== undefined) {
      setMatchStats((current) => ({ ...current, winners: incrementPair(current.winners, pointTag.winnerPlayer!) }));
    }
    if (pointTag.errorPlayer !== undefined) {
      setMatchStats((current) => ({ ...current, unforcedErrors: incrementPair(current.unforcedErrors, pointTag.errorPlayer!) }));
    }
    const nextPts = getPointDisplay(next);
    const scoreBadge =
      nextPts[0] === "0" && nextPts[1] === "0"
        ? `Games ${next.currentSet.games[0]}–${next.currentSet.games[1]}`
        : `${nextPts[0]}–${nextPts[1]}`;
    const scorerName = activeMatch.players[player];
    const playText =
      pointTag.doubleFaultPlayer !== undefined
        ? `Double fault by ${activeMatch.players[pointTag.doubleFaultPlayer]} → Point ${scorerName}`
        : pointTag.acePlayer !== undefined
          ? `Ace by ${scorerName}`
          : pointTag.winnerPlayer !== undefined
            ? `${pointTag.shot || "Winner"} by ${scorerName}`
            : pointTag.errorPlayer !== undefined
              ? `Unforced error by ${activeMatch.players[pointTag.errorPlayer]} → Point ${scorerName}`
              : pointTag.source === "ai"
                ? `Point ${scorerName} (AI Live Score)`
                : pointTag.shot
                  ? `${pointTag.shot} · Point ${scorerName}`
                  : `Point ${scorerName}`;
    setLivePlayByPlay((current) => [
      {
        id: safeRandomId(),
        time: elapsedMatchTime,
        text: playText,
        score: scoreBadge,
        source: pointTag.source,
        isOut: Boolean(liveAiTelemetry?.lastCall?.startsWith("OUT"))
      },
      ...current
    ].slice(0, 20));
    clearPendingScoringTags();
    playUiSound(player === 0 ? "point" : "opponent", matchOptionsRef.current.soundEnabled);
    announceScore(next, activeMatch.players, pointTag, player, matchOptionsRef.current.voiceEnabled);
    if (next.winner !== undefined) {
      setMatchMode("ended");
      setScreen("complete");
    }
  }

  function clearPendingScoringTags() {
    pendingAceRef.current = undefined;
    pendingShotTagRef.current = undefined;
    voicePromptRef.current = undefined;
    setPendingAce(undefined);
    setPendingShotTag(undefined);
    setVoicePrompt(undefined);
  }

  function clearVoicePrompt() {
    voicePromptRef.current = undefined;
    setVoicePrompt(undefined);
  }

  function toggleAceTag(player: 0 | 1) {
    setPendingAce((current) => {
      const next = current === player ? undefined : player;
      pendingAceRef.current = next;
      showMessage(next === undefined ? "Ace tag cleared" : `Ace tagged for ${matchRef.current.players[next]}. Tap their point to score it.`);
      return next;
    });
    clearVoicePrompt();
    playUiSound("tap", matchOptionsRef.current.soundEnabled);
  }

  function recordVoicePoint(player: 0 | 1, shot?: string) {
    const playerName = matchRef.current.players[player];
    addPoint(player, { shot, source: "voice" });
    setVoiceStatus(`${shot ? `${shot} ` : ""}Point ${playerName}`);
  }

  function recordVoiceAce(player: 0 | 1) {
    const playerName = matchRef.current.players[player];
    addPoint(player, { acePlayer: player, shot: "Ace", source: "voice" });
    setVoiceStatus(`Ace ${playerName}`);
    showMessage(`Ace recorded for ${playerName}`);
  }

  function recordVoiceWinner(player: 0 | 1, shot?: string) {
    const playerName = matchRef.current.players[player];
    const label = shot ? `${shot} winner` : "Winner";
    addPoint(player, { winnerPlayer: player, shot: label, source: "voice" });
    setVoiceStatus(`${label} ${playerName}`);
    showMessage(`${label} recorded for ${playerName}`);
  }

  function recordVoiceError(player: 0 | 1) {
    const playerName = matchRef.current.players[player];
    const pointWinner = player === 0 ? 1 : 0;
    addPoint(pointWinner, { errorPlayer: player, shot: "Unforced error", source: "voice" });
    setVoiceStatus(`Error ${playerName}`);
    showMessage(`Error recorded for ${playerName}`);
  }

  function handleRemoteCommand(command: MatchRemoteCommand) {
    const activePlayers = matchRef.current.players;

    if (command.type === "pointA") {
      addPoint(0, { source: "remote" });
      setVoiceStatus(`Remote: point ${activePlayers[0]}`);
      return;
    }

    if (command.type === "pointB") {
      addPoint(1, { source: "remote" });
      setVoiceStatus(`Remote: point ${activePlayers[1]}`);
      return;
    }

    if (command.type === "aceA") {
      addPoint(0, { acePlayer: 0, shot: "Ace", source: "remote" });
      setVoiceStatus(`Remote: ace ${activePlayers[0]}`);
      showMessage(`Ace recorded for ${activePlayers[0]}`);
      return;
    }

    if (command.type === "aceB") {
      addPoint(1, { acePlayer: 1, shot: "Ace", source: "remote" });
      setVoiceStatus(`Remote: ace ${activePlayers[1]}`);
      showMessage(`Ace recorded for ${activePlayers[1]}`);
      return;
    }

    if (command.type === "flipLast") {
      const lastScorer = pointTagsRef.current.at(-1)?.scorer;
      if (lastScorer !== undefined) {
        undoMatchAction();
        addPoint(lastScorer === 0 ? 1 : 0, { source: "remote" });
        setVoiceStatus(`Remote: flipped call to ${activePlayers[lastScorer === 0 ? 1 : 0]}`);
        showMessage(`Call flipped to ${activePlayers[lastScorer === 0 ? 1 : 0]}`);
      } else {
        showMessage("No previous point to flip");
      }
      return;
    }

    if (command.type === "undo") {
      undoMatchAction();
      setVoiceStatus("Remote: undo");
      return;
    }

    if (command.type === "setAiCamera") {
      const nextOn = Boolean(command.payload?.enabled);
      setShowAiCamera(nextOn);
      setVoiceStatus(nextOn ? "Remote: AI Camera ON" : "Remote: AI Camera OFF");
      showMessage(nextOn ? "Tripod AI Camera turned ON remotely" : "Tripod AI Camera turned OFF");
      return;
    }

    if (
      command.type === "setAutoScore" ||
      command.type === "setVoiceCalls" ||
      command.type === "setDoubles" ||
      command.type === "swapSides" ||
      command.type === "setLocked" ||
      command.type === "resetCorners" ||
      command.type === "setCorners" ||
      command.type === "nudgeCorner"
    ) {
      setShowAiCamera(true);
      remoteSeqRef.current += 1;
      setRemoteAiCommandEvent({ seq: remoteSeqRef.current, command });
      if (command.type === "setLocked") {
        showMessage(command.payload?.enabled ? "Court locked from remote" : "Court unlocked from remote");
      } else if (command.type === "setAutoScore") {
        showMessage(`AI Live Score ${command.payload?.enabled ? "ON" : "OFF"} (remote)`);
      }
      return;
    }

    setVoiceStatus("Remote: match ended");
    finalizeEndMatch();
  }

  function handleSimulatorCommand(type: "pointA" | "pointB" | "aceA" | "aceB" | "undo" | "end") {
    const cmd: MatchRemoteCommand = {
      id: safeRandomId(),
      sessionId: remoteSession?.id || "simulated",
      token: remoteSession?.token || "simulated",
      type,
      createdAt: new Date().toISOString(),
      handled: false
    };
    handleRemoteCommand(cmd);
    playUiSound(type === "undo" ? "undo" : type === "end" ? "end" : "point", matchOptions.soundEnabled);
  }

  function promptForVoicePlayer(prompt: VoicePrompt) {
    setVoicePrompt(prompt);
    voicePromptRef.current = prompt;
    setVoiceStatus(prompt.title);
    showMessage(prompt.detail);
  }

  function handleVoicePromptSelection(player: 0 | 1) {
    const activePrompt = voicePromptRef.current ?? voicePrompt;
    if (!activePrompt) return;

    completeVoicePromptSelection(activePrompt, player);
  }

  function completeVoicePromptSelection(prompt: VoicePrompt, player: 0 | 1) {
    if (prompt.action === "ace") {
      recordVoiceAce(player);
      return;
    }

    if (prompt.action === "winner") {
      recordVoiceWinner(player, pendingShotTagRef.current);
      return;
    }

    if (prompt.action === "error") {
      recordVoiceError(player);
      return;
    }

    recordVoicePoint(player);
  }

  function undoMatchAction() {
    const activeMatch = matchRef.current;
    const activePendingAce = pendingAceRef.current;
    const activePointTags = pointTagsRef.current;
    if (activePendingAce !== undefined) {
      pendingAceRef.current = undefined;
      setPendingAce(undefined);
      showMessage("Ace tag cleared");
      playUiSound("undo", matchOptionsRef.current.soundEnabled);
      return;
    }

    if (serveAttemptRef.current === 2) {
      serveAttemptRef.current = 1;
      setServeAttempt(1);
      setVoiceStatus(`1st serve · ${activeMatch.players[activeMatch.server]}`);
      showMessage("Back to 1st serve");
      playUiSound("undo", matchOptionsRef.current.soundEnabled);
      return;
    }

    if (!activeMatch.history.length) {
      showMessage("No point to undo");
      return;
    }

    const lastTag = activePointTags.at(-1);
    const previousMatch = undoPoint(activeMatch);
    matchRef.current = previousMatch;
    setMatch(previousMatch);
    setPointTags((current) => {
      const nextTags = current.slice(0, -1);
      pointTagsRef.current = nextTags;
      return nextTags;
    });
    if (lastTag?.serverSide !== undefined) {
      const srv = lastTag.serverSide;
      const used = lastTag.serveUsed ?? 1;
      const scorer = lastTag.scorer;
      setServeStats((current) => {
        const firstServesTotal = decrementPair(current.firstServesTotal, srv);
        let firstServesIn = current.firstServesIn;
        let firstServePointsWon = current.firstServePointsWon;
        let secondServesTotal = current.secondServesTotal;
        let secondServesIn = current.secondServesIn;
        let secondServePointsWon = current.secondServePointsWon;
        let doubleFaults = current.doubleFaults;
        if (used === 1) {
          firstServesIn = decrementPair(firstServesIn, srv);
          if (scorer === srv) firstServePointsWon = decrementPair(firstServePointsWon, srv);
        } else {
          secondServesTotal = decrementPair(secondServesTotal, srv);
          if (lastTag.doubleFaultPlayer !== undefined) {
            doubleFaults = decrementPair(doubleFaults, srv);
          } else {
            secondServesIn = decrementPair(secondServesIn, srv);
            if (scorer === srv) secondServePointsWon = decrementPair(secondServePointsWon, srv);
          }
        }
        return {
          firstServesIn,
          firstServesTotal,
          firstServePointsWon,
          secondServesIn,
          secondServesTotal,
          secondServePointsWon,
          doubleFaults
        };
      });
    }
    if (lastTag?.doubleFaultPlayer !== undefined) {
      setMatchStats((current) => ({
        ...current,
        doubleFaults: decrementPair(current.doubleFaults ?? [0, 0], lastTag.doubleFaultPlayer!)
      }));
    }
    if (lastTag?.acePlayer !== undefined) {
      setMatchStats((current) => ({ ...current, aces: decrementPair(current.aces, lastTag.acePlayer!) }));
    }
    if (lastTag?.winnerPlayer !== undefined) {
      setMatchStats((current) => ({ ...current, winners: decrementPair(current.winners, lastTag.winnerPlayer!) }));
    }
    if (lastTag?.errorPlayer !== undefined) {
      setMatchStats((current) => ({ ...current, unforcedErrors: decrementPair(current.unforcedErrors, lastTag.errorPlayer!) }));
    }
    setLivePlayByPlay((current) => current.slice(1));
    clearVoicePrompt();
    playUiSound("undo", matchOptionsRef.current.soundEnabled);
    announceScore(previousMatch, previousMatch.players, {}, 0, matchOptionsRef.current.voiceEnabled, true);
  }

  function clipLastPoint(tag?: HighlightTag, title?: string) {
    const activeMatch = matchRef.current;
    if (activeMatch.history.length === 0) {
      showMessage("Play at least one point to clip a highlight!");
      return;
    }

    const prev = activeMatch.history[activeMatch.history.length - 1];
    const next = activeMatch;

    let winnerIndex: 0 | 1 = 0;
    if (next.sets.length > prev.sets.length) {
      const lastSet = next.sets[prev.sets.length];
      winnerIndex = (lastSet.winner ?? 0) as 0 | 1;
    } else if (next.currentSet.games[0] > prev.currentSet.games[0]) {
      winnerIndex = 0;
    } else if (next.currentSet.games[1] > prev.currentSet.games[1]) {
      winnerIndex = 1;
    } else if (next.pointScore[0] > prev.pointScore[0]) {
      winnerIndex = 0;
    } else if (next.pointScore[1] > prev.pointScore[1]) {
      winnerIndex = 1;
    }

    // Determine the type tag of the point
    const lastIndex = activeMatch.history.length - 1;
    const lastTag = pointTagsRef.current[lastIndex];
    let clipTag: HighlightTag = "Rally";
    if (lastTag?.acePlayer !== undefined) {
      clipTag = "Ace";
    } else if (lastTag?.winnerPlayer !== undefined || lastTag?.shot?.toLowerCase().includes("winner")) {
      clipTag = "Winner";
    } else if (next.winner !== undefined) {
      clipTag = "Match Point";
    } else if (tag) {
      clipTag = tag;
    }

    let clipTitle = title;
    if (!clipTitle) {
      if (clipTag === "Ace") {
        clipTitle = `Ace by ${next.players[winnerIndex]}`;
      } else if (clipTag === "Winner") {
        clipTitle = `${lastTag?.shot || "Winner"} by ${next.players[winnerIndex]}`;
      } else if (clipTag === "Match Point") {
        clipTitle = `Match Point by ${next.players[winnerIndex]}`;
      } else {
        clipTitle = `Winning Rally by ${next.players[winnerIndex]}`;
      }
    }

    // Generate random coordinates for court (width: 320, height: 160)
    // winner side coordinates -> opponent side coordinates
    const startLeft = winnerIndex === 0;
    const startX = startLeft
      ? Math.floor(40 + Math.random() * 80)
      : Math.floor(200 + Math.random() * 80);
    const startY = Math.floor(30 + Math.random() * 100);
    const endX = startLeft
      ? Math.floor(180 + Math.random() * 100)
      : Math.floor(40 + Math.random() * 100);
    const endY = Math.floor(30 + Math.random() * 100);

    // pointInfo details (e.g. Set 1, 30-15)
    const activeSetNum = next.sets.length + 1;
    const [pA, pB] = getPointDisplay({ ...prev, history: [] } as MatchState);
    const prevGames = prev.currentSet.games;
    const pointInfo = `Set ${activeSetNum}, Game: ${prevGames[0]}-${prevGames[1]}, Score: ${pA}-${pB}`;

    const newClip: HighlightClip = {
      id: `clip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      matchId: currentMatchId,
      tag: clipTag,
      title: clipTitle,
      createdAt: new Date().toISOString(),
      duration: "0:06",
      pointInfo,
      players: next.players,
      winnerIndex,
      trajectory: {
        startX,
        startY,
        endX,
        endY
      }
    };

    setClippedHighlights((current) => [...current, newClip]);
    showMessage(`Point clipped: ${clipTitle}`);
  }

  function startNewMatch() {
    setMatchMode("setup");
    setSaveStatus("");
    setSavedMatchId("");
    setServeStats(emptyServeStats);
    setServeAttempt(1);
    serveAttemptRef.current = 1;
    resetRemoteScoring();
    setLiveBroadcastId("");
    setLiveBroadcastSnapshot(undefined);
    setLivePlayByPlay([]);
    setShowAiCamera(false);
    setCurrentMatchId(safeRandomId());
    pointTagsRef.current = [];
    setPointTags([]);
    clearPendingScoringTags();
    setScreen("live");
  }

  function openLiveWithAiCamera() {
    if (matchMode !== "playing") {
      beginMatch(matchOptions);
    } else {
      setScreen("live");
    }
    setShowAiCamera(true);
  }

  function handleCompanionAction(action: CompanionActionType) {
    switch (action) {
      case "start-match":
        startNewMatch();
        break;
      case "open-ai-camera":
        openLiveWithAiCamera();
        break;
      case "open-clips":
        setHighlightsInitialTab("clips");
        setScreen("highlights");
        break;
      case "open-social":
        setScreen("social");
        break;
      case "open-profile":
        setScreen("profile");
        break;
    }
  }

  async function goLiveBroadcast() {
    if (broadcastBusy) return;
    if (!effectiveFlags.liveFeedUrl) {
      showMessage("Live Feed URL is not enabled for your plan.");
      return;
    }
    setBroadcastBusy(true);
    try {
      const activeUser = appUser ?? await getCurrentAppUser().catch(() => undefined);
      if (activeUser) setAppUser(activeUser);
      const ownerId = activeUser?.id || "guest";
      const lastItem = livePlayByPlay[0];
      const { id, broadcast } = await startLiveBroadcast(ownerId, match.players, {
        pointDisplay: getPointDisplay(match),
        sets: getCompletedSets(match),
        currentGames: match.currentSet.games,
        server: match.server,
        tiebreak: match.tiebreak,
        winner: match.winner,
        status: match.winner !== undefined ? "finished" : "live",
        elapsedLabel: elapsedMatchTime,
        lastPoint: lastItem?.text,
        stats: getLiveStats(match, matchStats),
        playByPlay: livePlayByPlay.slice(0, 10),
        aiTelemetry: liveAiTelemetry,
        streamUrl: liveStreamUrl,
        videoActive: Boolean(liveVideoStreamRef.current || liveStreamUrl)
      });
      if (!showAiCamera && effectiveFlags.aiCamera) {
        setShowAiCamera(true);
      }
      setLiveBroadcastId(id);
      setLiveBroadcastSnapshot(broadcast);
      const url = getLiveBroadcastUrl(id, broadcast);
      try {
        await navigator.clipboard?.writeText(url);
        showMessage("Live Feed URL active & copied to clipboard!");
      } catch {
        showMessage("Live Feed URL active — ready to share!");
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error ?? "");
      showMessage(`Live link failed: ${detail || "unable to start"}`);
    } finally {
      setBroadcastBusy(false);
    }
  }

  async function stopLiveBroadcast() {
    if (!liveBroadcastId) return;
    const id = liveBroadcastId;
    setLiveBroadcastId("");
    setLiveBroadcastSnapshot(undefined);
    try {
      await publishLiveBroadcast({
        id,
        ownerUserId: appUser?.id || "guest",
        players: match.players,
        pointDisplay: getPointDisplay(match),
        sets: getCompletedSets(match),
        currentGames: match.currentSet.games,
        server: match.server,
        tiebreak: match.tiebreak,
        winner: match.winner,
        status: "finished",
        elapsedLabel: elapsedMatchTime,
        lastPoint: livePlayByPlay[0]?.text,
        stats: getLiveStats(match, matchStats),
        playByPlay: livePlayByPlay.slice(0, 10),
        aiTelemetry: liveAiTelemetry,
        updatedAt: new Date().toISOString()
      });
      showMessage("Live Feed URL stopped");
    } catch {
      showMessage("Live Feed URL stopped");
    }
  }

  async function copyLiveBroadcastLink() {
    if (!liveBroadcastId) return;
    const url = getLiveBroadcastUrl(liveBroadcastId, liveBroadcastSnapshot);
    try {
      await navigator.clipboard.writeText(url);
      showMessage("Live Feed URL copied!");
    } catch {
      showMessage(url);
    }
  }

  async function shareLiveBroadcastLink() {
    if (!liveBroadcastId) return;
    const url = getLiveBroadcastUrl(liveBroadcastId, liveBroadcastSnapshot);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${match.players[0]} vs ${match.players[1]} — Live on AceTrack`,
          url
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    await copyLiveBroadcastLink();
  }

  useEffect(() => {
    if (!liveBroadcastId) {
      videoBroadcasterRef.current?.stop();
      videoBroadcasterRef.current = undefined;
      return;
    }
    const broadcaster = startLiveVideoBroadcaster(liveBroadcastId, () => liveVideoStreamRef.current);
    videoBroadcasterRef.current = broadcaster;
    return () => {
      broadcaster.stop();
      if (videoBroadcasterRef.current === broadcaster) {
        videoBroadcasterRef.current = undefined;
      }
    };
  }, [liveBroadcastId]);

  useEffect(() => {
    if (!liveBroadcastId) return;
    if (screen !== "live" && screen !== "complete") return;

    const timer = window.setTimeout(() => {
      const lastTag = pointTagsRef.current.at(-1);
      const lastItem = livePlayByPlay[0];
      const status = match.winner !== undefined || screen === "complete" ? "finished" : "live";
      publishLiveBroadcast({
        id: liveBroadcastId,
        ownerUserId: appUser?.id || "guest",
        players: match.players,
        pointDisplay: getPointDisplay(match),
        sets: getCompletedSets(match),
        currentGames: match.currentSet.games,
        server: match.server,
        tiebreak: match.tiebreak,
        winner: match.winner,
        status,
        elapsedLabel: elapsedMatchTime,
        lastPoint: lastItem?.text ?? (lastTag?.shot ? `Last point: ${lastTag.shot}` : undefined),
        stats: getLiveStats(match, matchStats),
        playByPlay: livePlayByPlay.slice(0, 10),
        aiTelemetry: liveAiTelemetry,
        streamUrl: liveStreamUrl,
        videoActive: Boolean(liveVideoStreamRef.current || liveStreamUrl),
        updatedAt: new Date().toISOString()
      })
        .then((saved) => {
          setLiveBroadcastSnapshot(saved);
        })
        .catch(() => {
          // Multi-transport fallback keeps local & snapshot state live
        });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [match, matchStats, liveBroadcastId, elapsedMatchTime, screen, appUser, livePlayByPlay, liveAiTelemetry, liveStreamUrl]);

  function startChallenge(playerName: string, playerId = "") {
    const nextOptions = normalizeMatchOptions({
      ...matchOptions,
      customNames: true,
      sideUserIds: [appUser?.id ?? "", playerId],
      sideA: [profile.name, "Partner"],
      sideB: [playerName, "Partner"],
      singles: true
    }, profile.name);
    setMatchOptions(nextOptions);
    setMatchMode("setup");
    setSaveStatus("");
    resetRemoteScoring();
    setLiveBroadcastId("");
    setLiveBroadcastSnapshot(undefined);
    setLivePlayByPlay([]);
    setCurrentMatchId(safeRandomId());
    pointTagsRef.current = [];
    setPointTags([]);
    clearPendingScoringTags();
    setScreen("live");
  }

  async function acceptIncomingAction(action: SocialAction) {
    await updateSocialActionStatus(action, "accepted");
    setIncomingActions((current) => current.filter((item) => item.id !== action.id));
    if (action.type === "challenge") {
      startChallenge(action.fromProfile.name, action.fromUserId);
      showMessage(`Challenge accepted from ${action.fromProfile.name}`);
    } else {
      showMessage(`Poke answered`);
    }
  }

  async function dismissIncomingAction(action: SocialAction) {
    await updateSocialActionStatus(action, "dismissed");
    setIncomingActions((current) => current.filter((item) => item.id !== action.id));
    showMessage(`${action.type === "challenge" ? "Challenge" : "Poke"} dismissed`);
  }

  function beginMatch(options: MatchOptions) {
    const normalizedOptions = normalizeMatchOptions({
      ...options,
      sideUserIds: [options.sideUserIds?.[0] || appUser?.id || "", options.sideUserIds?.[1] || ""]
    }, profile.name);
    const nextMatch = createMatch(getMatchSideNames(normalizedOptions));
    nextMatch.server = getInitialServerSide(normalizedOptions);
    resetRemoteScoring("Creating watch remote...");
    setCurrentMatchId(safeRandomId());
    matchRef.current = nextMatch;
    matchOptionsRef.current = normalizedOptions;
    setMatchOptions(normalizedOptions);
    setMatch(nextMatch);
    setMatchStartedAt(Date.now());
    setMatchStats(emptyMatchStats);
    setServeStats(emptyServeStats);
    setServeAttempt(1);
    serveAttemptRef.current = 1;
    setSavedMatchId("");
    setLivePlayByPlay([]);
    setLiveBroadcastSnapshot(undefined);
    pointTagsRef.current = [];
    setPointTags([]);
    clearPendingScoringTags();
    setSkillFeedback({});
    setOpponentSkillFeedback({});
    setMatchMode("playing");
    setSaveStatus("");
    setScreen("live");
    playUiSound("start", normalizedOptions.soundEnabled);
    showMessage("Match started");
    if (effectiveFlags.watchRemote) {
      createRemoteSessionForMatch(nextMatch);
    }
  }

  async function createRemoteSessionForMatch(nextMatch: MatchState, existingBroadcastId?: string) {
    try {
      const activeUser = appUser ?? await getCurrentAppUser().catch(() => undefined);
      if (activeUser) setAppUser(activeUser);
      const ownerId = activeUser?.id || "guest";
      const bId = existingBroadcastId || liveBroadcastId || undefined;
      const session = await createMatchRemoteSession(ownerId, nextMatch.players, bId);
      setRemoteSession(session);
      setRemoteStatus(`Ready · Code ${formatPairCode(session.pairCode)}`);
      return session;
    } catch (error) {
      console.warn("Could not create tripod remote.", error);
      setRemoteStatus(getRemoteErrorMessage(error));
      return undefined;
    }
  }

  async function ensureLiveBroadcastForTripod(targetMatch: MatchState): Promise<string> {
    if (liveBroadcastId) return liveBroadcastId;
    try {
      const activeUser = appUser ?? await getCurrentAppUser().catch(() => undefined);
      if (activeUser) setAppUser(activeUser);
      const ownerId = activeUser?.id || "guest";
      const { id, broadcast } = await startLiveBroadcast(ownerId, targetMatch.players, {
        pointDisplay: getPointDisplay(targetMatch),
        sets: getCompletedSets(targetMatch),
        currentGames: targetMatch.currentSet.games,
        server: targetMatch.server,
        tiebreak: targetMatch.tiebreak,
        winner: targetMatch.winner,
        status: targetMatch.winner !== undefined ? "finished" : "live",
        elapsedLabel: elapsedMatchTime,
        stats: getLiveStats(targetMatch, matchStats),
        playByPlay: livePlayByPlay.slice(0, 10),
        aiTelemetry: liveAiTelemetry,
        streamUrl: liveStreamUrl,
        videoActive: Boolean(liveVideoStreamRef.current || liveStreamUrl)
      });
      setLiveBroadcastId(id);
      setLiveBroadcastSnapshot(broadcast);
      return id;
    } catch {
      return "";
    }
  }

  async function startHighTripodSetup(optionsOverride?: MatchOptions) {
    let targetMatch = matchRef.current;
    if (matchMode !== "playing") {
      const opts = optionsOverride ?? matchOptions;
      const normalizedOptions = normalizeMatchOptions({
        ...opts,
        sideUserIds: [opts.sideUserIds?.[0] || appUser?.id || "", opts.sideUserIds?.[1] || ""]
      }, profile.name);
      targetMatch = createMatch(getMatchSideNames(normalizedOptions));
      targetMatch.server = getInitialServerSide(normalizedOptions);
      resetRemoteScoring("Preparing high-tripod remote…");
      setCurrentMatchId(safeRandomId());
      matchRef.current = targetMatch;
      matchOptionsRef.current = normalizedOptions;
      setMatchOptions(normalizedOptions);
      setMatch(targetMatch);
      setMatchStartedAt(Date.now());
      setMatchStats(emptyMatchStats);
      setLivePlayByPlay([]);
      setLiveBroadcastSnapshot(undefined);
      pointTagsRef.current = [];
      setPointTags([]);
      clearPendingScoringTags();
      setSkillFeedback({});
      setOpponentSkillFeedback({});
      setMatchMode("playing");
      setSaveStatus("");
      setScreen("live");
      playUiSound("start", normalizedOptions.soundEnabled);
    }

    if (effectiveFlags.aiCamera) {
      setShowAiCamera(true);
    }

    setTripodModalMode("host");
    const bId = await ensureLiveBroadcastForTripod(targetMatch);
    if (!remoteSession || matchMode !== "playing") {
      await createRemoteSessionForMatch(targetMatch, bId || undefined);
    } else if (bId && remoteSession.broadcastId !== bId) {
      const updated = await updateMatchRemoteBroadcast(remoteSession, bId);
      setRemoteSession(updated);
    }
  }

  function handlePairedAsRemote(session: RedeemedRemoteSession) {
    const params: RemoteRouteParams = {
      sessionId: session.sessionId,
      token: session.token,
      players: session.players,
      broadcastId: session.broadcastId,
      pairCode: session.pairCode
    };
    setTripodModalMode(undefined);
    setActiveRemoteParams(params);
    try {
      const url = new URL(window.location.href);
      url.search = "";
      url.searchParams.set("remote", params.sessionId);
      url.searchParams.set("token", params.token);
      url.searchParams.set("a", params.players[0]);
      url.searchParams.set("b", params.players[1]);
      if (params.broadcastId) url.searchParams.set("feed", params.broadcastId);
      if (params.pairCode) url.searchParams.set("code", params.pairCode);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore history errors
    }
  }

  function exitRemoteController() {
    setActiveRemoteParams(undefined);
    try {
      const url = new URL(window.location.href);
      url.search = "";
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore history errors
    }
  }

  async function shareRemoteLink() {
    if (!remoteSession) {
      showMessage("Start the match first to create the tripod remote");
      return;
    }

    const url = getRemoteScoringUrl({ ...remoteSession, broadcastId: remoteSession.broadcastId || liveBroadcastId || undefined });
    try {
      if (navigator.share) {
        await navigator.share({
          title: "AceTrack Tripod Remote",
          text: `Open this on your 2nd phone or Apple Watch (or use code ${formatPairCode(remoteSession.pairCode)}).`,
          url
        });
      } else {
        await navigator.clipboard.writeText(url);
        showMessage("Tripod remote link copied");
      }
    } catch (error) {
      console.warn("Could not share tripod remote.", error);
      showMessage("Tripod remote link ready");
    }
  }

  async function copyRemoteLink() {
    if (!remoteSession) return;
    const url = getRemoteScoringUrl({ ...remoteSession, broadcastId: remoteSession.broadcastId || liveBroadcastId || undefined });
    try {
      await navigator.clipboard.writeText(url);
      showMessage("Tripod remote link copied!");
    } catch {
      showMessage(url);
    }
  }

  function toggleSound() {
    setMatchOptions((current) => {
      const next = { ...current, soundEnabled: !current.soundEnabled };
      matchOptionsRef.current = next;
      playUiSound(next.soundEnabled ? "start" : "tap", next.soundEnabled);
      return next;
    });
  }

  function toggleVoiceReferee() {
    setMatchOptions((current) => {
      const next = { ...current, voiceEnabled: !current.voiceEnabled };
      matchOptionsRef.current = next;
      playUiSound("tap", next.soundEnabled);
      return next;
    });
  }

  function toggleVoiceCommands() {
    if (isVoiceListening) {
      voiceShouldListenRef.current = false;
      voiceRecognitionRef.current?.stop();
      setIsVoiceListening(false);
      setVoiceStatus("Voice paused");
      return;
    }

    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setVoiceStatus("Voice commands unavailable");
      showMessage("Voice commands are not supported in this browser");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event: unknown) => {
      const transcript = getSpeechTranscript(event);
      if (!transcript) return;
      setVoiceStatus(`Heard: ${transcript}`);
      handleVoiceCommand(transcript);
    };
    recognition.onerror = () => {
      voiceShouldListenRef.current = false;
      setIsVoiceListening(false);
      setVoiceStatus("Voice needs permission");
    };
    recognition.onend = () => {
      if (voiceShouldListenRef.current) {
        window.setTimeout(() => {
          if (!voiceShouldListenRef.current) return;
          try {
            recognition.start();
            setIsVoiceListening(true);
          } catch {
            voiceShouldListenRef.current = false;
            setIsVoiceListening(false);
            setVoiceStatus("Voice paused. Tap Voice to restart.");
          }
        }, 250);
        return;
      }
      setIsVoiceListening(false);
    };
    voiceRecognitionRef.current = recognition;
    try {
      voiceShouldListenRef.current = true;
      recognition.start();
      setIsVoiceListening(true);
      setVoiceStatus("Listening for commands");
    } catch {
      voiceShouldListenRef.current = false;
      setIsVoiceListening(false);
      setVoiceStatus("Mic blocked. Use command buttons");
    }
  }

  function handleVoiceCommand(transcript: string) {
    const activeMatch = matchRef.current;
    const command = normalizeVoiceText(transcript);
    const voicePlayer = resolveVoicePlayer(command, activeMatch.players);
    const shotTag = getVoiceShotTag(command);
    const activePrompt = voicePromptRef.current;

    if (command.includes("undo") || command.includes("back")) {
      undoMatchAction();
      return;
    }

    if (command.includes("end match") || command.includes("finish match")) {
      finalizeEndMatch();
      return;
    }

    if (command.includes("new match") || command.includes("reset match")) {
      startNewMatch();
      return;
    }

    if (activePrompt && voicePlayer !== undefined && !hasExplicitVoiceScoringAction(command)) {
      completeVoicePromptSelection(activePrompt, voicePlayer);
      return;
    }

    if (shotTag && !command.includes("winner") && !command.includes("point") && !command.includes("score")) {
      pendingShotTagRef.current = shotTag;
      setPendingShotTag(shotTag);
      clearVoicePrompt();
      setVoiceStatus(`${shotTag} tagged for next point`);
      showMessage(`${shotTag} tagged. Say "point ${getCompactSideName(activeMatch.players[0])}" or "point ${getCompactSideName(activeMatch.players[1])}".`);
      playUiSound("tap", matchOptionsRef.current.soundEnabled);
      return;
    }

    if (command.includes("ace")) {
      if (voicePlayer !== undefined) {
        recordVoiceAce(voicePlayer);
        return;
      }

      promptForVoicePlayer({
        action: "ace",
        title: "Ace for who?",
        detail: `Say "Ace ${getCompactSideName(activeMatch.players[0])}" or "Ace ${getCompactSideName(activeMatch.players[1])}", or tap a player.`
      });
      return;
    }

    if (command.includes("winner")) {
      if (voicePlayer !== undefined) {
        recordVoiceWinner(voicePlayer, shotTag);
        return;
      }

      if (shotTag) {
        pendingShotTagRef.current = shotTag;
        setPendingShotTag(shotTag);
      }
      promptForVoicePlayer({
        action: "winner",
        title: "Winner for who?",
        detail: `Say "winner ${getCompactSideName(activeMatch.players[0])}" or "winner ${getCompactSideName(activeMatch.players[1])}".`
      });
      return;
    }

    if (command.includes("error") || command.includes("mistake") || command.includes("double fault")) {
      if (voicePlayer !== undefined) {
        recordVoiceError(voicePlayer);
        return;
      }

      promptForVoicePlayer({
        action: "error",
        title: "Error by who?",
        detail: `Say "error ${getCompactSideName(activeMatch.players[0])}" or "error ${getCompactSideName(activeMatch.players[1])}".`
      });
      return;
    }

    if (command.includes("point") || command.includes("score") || voicePlayer !== undefined) {
      if (voicePlayer !== undefined) {
        recordVoicePoint(voicePlayer, shotTag);
        return;
      }

      promptForVoicePlayer({
        action: "point",
        title: "Point for who?",
        detail: `Say "point ${getCompactSideName(activeMatch.players[0])}" or "point ${getCompactSideName(activeMatch.players[1])}".`
      });
      return;
    }

    setVoiceStatus("Try: point player 1, ace player 2, winner Flavio");
    showMessage("Try: point player 1, ace player 2, winner by name, or nice slice.");
  }

  async function saveCurrentMatch() {
    setSaveStatus("Saving...");
    const appUser = await getCurrentAppUser();
    setAppUser(appUser);
    setAccountStatus(formatAccountStatus(appUser));
    const feedback = createFeedbackSummary(skillFeedback);
    const opponentFeedback = createFeedbackSummary(opponentSkillFeedback);
    const sideUserIds: [string, string] = [
      matchOptionsRef.current.sideUserIds?.[0] || appUser.id,
      matchOptionsRef.current.sideUserIds?.[1] || ""
    ];
    const record = createMatchRecord(
      match,
      appUser.id,
      elapsedMatchTime,
      matchStats,
      feedback,
      opponentFeedback,
      sideUserIds,
      { ended: true, serveStats }
    );
    record.id = currentMatchId;
    record.clips = clippedHighlights.filter((clip) => clip.matchId === currentMatchId);
    const sharedRecords = createSharedMatchRecords(record, appUser.id);
    let result: Awaited<ReturnType<typeof saveMatchRecords>>;
    try {
      result = await saveMatchRecords(sharedRecords);
    } catch (error) {
      console.warn("Could not save match records.", error);
      setSaveStatus(getMatchSaveErrorMessage(error));
      setMatchRecordsStatus("Match save failed");
      return;
    }
    setMatchMode("ended");
    setSavedMatchId(currentMatchId);
    const nextRecords = [record, ...matchRecords.filter((item) => item.id !== record.id)].slice(0, 25);
    setMatchRecords(nextRecords);
    const profileWithFeedback = applySkillFeedback(profile, skillFeedback);
    const feedbackReward = opponentFeedback.tokensUsed
      ? addEngagementReward(
        profileWithFeedback,
        `feedback:${record.id}`,
        createEngagementReward("feedback", 25 + opponentFeedback.tokensUsed * 2, "Gave opponent feedback")
      )
      : { awarded: false, profile: profileWithFeedback };
    const nextProfile = applyMatchProgression(feedbackReward.profile, getPlayerProgression(nextRecords, feedbackReward.profile.engagement));
    setProfile(nextProfile);
    await saveUserProfile(appUser.id, nextProfile).catch((error) => {
      console.warn("Could not persist earned match points.", error);
    });
    setMatchRecordsStatus("Match saved");
    setSkillFeedback({});
    setOpponentSkillFeedback({});
    const feedbackText = feedbackReward.awarded ? ` · +${25 + opponentFeedback.tokensUsed * 2} feedback XP` : "";
    const opponentUserId = sideUserIds[1] && sideUserIds[1] !== appUser.id ? sideUserIds[1] : "";
    const savedForOpponent = opponentUserId && result.mode === "firebase" && result.savedUserIds.includes(opponentUserId);
    setSaveStatus(
      result.mode === "firebase"
        ? `${savedForOpponent ? "Saved to both Match sections" : "Saved to Firebase"} · +${calculateMatchPoints(record)} match XP${feedbackText}`
        : `Saved locally only · opponent sync needs Firebase · +${calculateMatchPoints(record)} match XP${feedbackText}`
    );
    if (result.mode === "firebase") {
      refreshMatchRecords(appUser.id);
    }
  }

  function setReceivedSkillFeedback(skill: string, value: -1 | 0 | 1 | undefined) {
    setSkillFeedback((current) => {
      const next = { ...current, [skill]: value };
      if (value === undefined) delete next[skill];
      const tokensUsed = getFeedbackTokensUsed(next);
      if (tokensUsed > 5) {
        showMessage("Feedback has 5 tokens max");
        return current;
      }
      return next;
    });
  }

  function setOpponentMatchSkillFeedback(skill: string, value: -1 | 0 | 1 | undefined) {
    setOpponentSkillFeedback((current) => {
      const next = { ...current, [skill]: value };
      if (value === undefined) delete next[skill];
      const tokensUsed = getFeedbackTokensUsed(next);
      if (tokensUsed > 5) {
        showMessage("Opponent feedback has 5 tokens max");
        return current;
      }
      return next;
    });
  }

  async function signInAccount(email: string, password: string) {
    setAccountStatus("Signing in...");
    try {
      const appUser = await signInWithEmail(email, password);
      finishSignedIn(appUser, { message: "Signed in", navigateHome: true });
    } catch (error) {
      setAccountStatus("Sign in failed");
      throw error;
    }
  }

  async function handleEditSavedMatch(
    recordId: string,
    patch: { players: [string, string]; finalScore: string; createdAt: string; winner?: string }
  ) {
    const activeUser = appUser ?? (await getCurrentAppUser());
    const result = await updateMatchRecord(activeUser.id, recordId, patch);
    setMatchRecords((current) => {
      const next: MatchRecord[] = current.map((item) =>
        item.id === recordId
          ? (result.record ?? {
              ...item,
              players: [patch.players[0].trim() || item.players[0], patch.players[1].trim() || item.players[1]] as [string, string],
              finalScore: patch.finalScore.trim() || item.finalScore,
              createdAt: patch.createdAt || item.createdAt,
              winner: patch.winner,
              status: "completed" as const
            })
          : item
      );
      const nextProfile = applyMatchProgression(profile, getPlayerProgression(next, profile.engagement));
      setProfile(nextProfile);
      void saveUserProfile(activeUser.id, nextProfile).catch(() => undefined);
      return next;
    });
    showMessage(result.mode === "firebase" ? "Match updated & synced" : "Match updated locally");
  }

  async function handleDeleteSavedMatch(recordId: string) {
    const activeUser = appUser ?? (await getCurrentAppUser());
    const result = await deleteMatchRecord(activeUser.id, recordId);
    if (savedMatchId === recordId) {
      setSavedMatchId("");
    }
    setMatchRecords((current) => {
      const next = current.filter((item) => item.id !== recordId);
      setMatchRecordsStatus(next.length ? `${next.length} saved match${next.length === 1 ? "" : "es"}` : "No saved matches yet");
      const nextProfile = applyMatchProgression(profile, getPlayerProgression(next, profile.engagement));
      setProfile(nextProfile);
      void saveUserProfile(activeUser.id, nextProfile).catch(() => undefined);
      return next;
    });
    showMessage(result.mode === "firebase" ? "Match deleted from Firebase" : "Match deleted");
  }

  async function createAccount(email: string, password: string) {
    const previousUserId = appUser?.id;
    const wasGuest = Boolean(appUser?.isAnonymous);
    const guestProfileSnapshot = profile;
    const guestMatchesSnapshot = matchRecords;
    setAccountStatus(wasGuest ? "Upgrading guest account..." : "Creating account...");
    try {
      const nextUser = await createEmailAccount(email, password);
      if (wasGuest && previousUserId && previousUserId !== nextUser.id) {
        await migrateGuestMatchesToUser(previousUserId, nextUser.id);
      } else if (wasGuest && guestMatchesSnapshot.length > 0) {
        const synced = guestMatchesSnapshot.map((r) => ({ ...r, userId: nextUser.id }));
        await saveMatchRecords(synced).catch(() => undefined);
      }
      if (wasGuest) {
        await saveUserProfile(nextUser.id, guestProfileSnapshot).catch(() => undefined);
      }
      hydratedUserRef.current = nextUser.id;
      await refreshMatchRecords(nextUser.id);
      finishSignedIn(nextUser, {
        message: wasGuest ? "Guest account upgraded · Verification email sent" : "Account created · Verification email sent",
        navigateHome: true
      });
    } catch (error) {
      setAccountStatus("Account creation failed");
      throw error;
    }
  }

  async function handleResendVerification() {
    await resendVerificationEmail();
    showMessage("Verification email sent");
  }

  async function handleRefreshVerification() {
    const refreshed = await reloadCurrentAppUser();
    if (refreshed) {
      setAppUser(refreshed);
      setAccountStatus(formatAccountStatus(refreshed));
      showMessage(refreshed.emailVerified ? "Email verified!" : "Still waiting on verification — check your inbox");
    }
  }

  async function handleDeleteAccount(passwordForReauth?: string) {
    await deleteCurrentAccount(passwordForReauth);
    hydratedUserRef.current = undefined;
    setAppUser(undefined);
    setMatchRecords([]);
    setMatchMode("setup");
    setSavedMatchId("");
    setAccountStatus("Signed out");
    setProfileSaveStatus("");
    setAuthPhase("signed-out");
    setScreen("home");
    showMessage("Account permanently deleted");
  }

  async function resetPassword(email: string) {
    await sendPasswordReset(email);
    showMessage("Password reset email sent");
  }

  async function continueAnonymously() {
    setAccountStatus("Starting guest session...");
    try {
      const appUser = await getCurrentAppUser();
      finishSignedIn(appUser, { message: "Guest session ready", navigateHome: true });
    } catch (error) {
      setAccountStatus("Guest session failed");
      throw error;
    }
  }

  async function signOutAccount() {
    await signOutAppUser();
    hydratedUserRef.current = undefined;
    setAppUser(undefined);
    setAccountStatus("Signed out");
    setProfileSaveStatus("");
    setAuthPhase("signed-out");
    setScreen("home");
    showMessage("Signed out");
  }

  if (activeRemoteParams) {
    return <RemoteControlScreen params={activeRemoteParams} onExitRemote={exitRemoteController} />;
  }

  if (emailAction) {
    return (
      <main className="app-shell">
        <div className="phone-frame auth-frame">
          <CourtLines />
          <EmailActionScreen
            mode={emailAction.mode}
            oobCode={emailAction.oobCode}
            onDone={async () => {
              setEmailAction(undefined);
              try {
                const url = new URL(window.location.href);
                url.searchParams.delete("mode");
                url.searchParams.delete("oobCode");
                url.searchParams.delete("apiKey");
                url.searchParams.delete("lang");
                url.searchParams.delete("continueUrl");
                window.history.replaceState({}, "", `${url.pathname}${url.search}`);
              } catch {
                // Ignore URL cleanup errors
              }
              await handleRefreshVerification().catch(() => undefined);
            }}
          />
          {showOnboarding && (
          <OnboardingIntroModal
            profile={displayProfile}
            onClose={() => setShowOnboarding(false)}
            onCompleteSetup={async (patch) => {
              const nextProfile = normalizeProfileDraft({
                ...profile,
                ...(patch.name ? { name: patch.name } : {}),
                ...(patch.location ? { location: patch.location } : {}),
                ...(patch.skillLevel ? { skillLevel: patch.skillLevel } : {}),
                ...(patch.playStyle ? { playStyle: patch.playStyle } : {})
              });
              await persistProfile(nextProfile, "Setup complete · Ready to play!");
            }}
          />
        )}
        {appMessage && <div className="toast">{appMessage}</div>}
        </div>
      </main>
    );
  }

  if (autoPairingCode) {
    return (
      <main className="app-shell">
        <div className="phone-frame auth-frame">
          <CourtLines />
          <section className="screen content splash-screen">
            <AceTrackWordmark />
            <p className="eyebrow">Connecting Tripod Remote</p>
            <h1>Pairing #{formatPairCode(autoPairingCode)}…</h1>
          </section>
        </div>
      </main>
    );
  }

  if (watchId) {
    return <LiveSpectatorScreen broadcastId={watchId} />;
  }

  if (authPhase === "loading") {
    return (
      <main className="app-shell">
        <div className="phone-frame auth-frame">
          <CourtLines />
          <SplashScreen />
        </div>
      </main>
    );
  }

  if (authPhase === "signed-out") {
    return (
      <main className="app-shell">
        <div className="phone-frame auth-frame">
          <CourtLines />
          <AccountScreen
            accountStatus={accountStatus}
            appUser={appUser}
            isEntry
            onAnonymous={continueAnonymously}
            onCreate={createAccount}
            onNavigate={setScreen}
            onOpenPairRemote={() => setTripodModalMode("join")}
            onResetPassword={resetPassword}
            onSignIn={signInAccount}
            onSignOut={signOutAccount}
          />
          {tripodModalMode && (
            <TripodPairingModal
              initialMode="join"
              onPaired={handlePairedAsRemote}
              onClose={() => setTripodModalMode(undefined)}
            />
          )}
          {showOnboarding && (
          <OnboardingIntroModal
            profile={displayProfile}
            onClose={() => setShowOnboarding(false)}
            onCompleteSetup={async (patch) => {
              const nextProfile = normalizeProfileDraft({
                ...profile,
                ...(patch.name ? { name: patch.name } : {}),
                ...(patch.location ? { location: patch.location } : {}),
                ...(patch.skillLevel ? { skillLevel: patch.skillLevel } : {}),
                ...(patch.playStyle ? { playStyle: patch.playStyle } : {})
              });
              await persistProfile(nextProfile, "Setup complete · Ready to play!");
            }}
          />
        )}
        {appMessage && <div className="toast">{appMessage}</div>}
        </div>
      </main>
    );
  }

  return (
    <main className={screen === "live" ? "app-shell is-live-shell" : "app-shell"}>
      <div className={`phone-frame ${screen === "live" ? "is-live" : ""}`}>
        <CourtLines />
        {featureFlags.announcementBanner.trim() && (
          <div className="global-announcement-banner" role="status">
            <ShieldCheck size={15} />
            <span>{featureFlags.announcementBanner.trim()}</span>
          </div>
        )}
        {!pwa.isOnline && (
          <div className="offline-courtside-banner" role="status">
            <span>Offline courtside mode · Scores save locally & sync when back online</span>
          </div>
        )}
        {screen === "home" && (
          <HomeScreen
            currentUserId={appUser?.id}
            featureFlags={effectiveFlags}
            hasActiveLiveMatch={matchMode === "playing"}
            liveMatchSummary={`${match.players[0]} vs ${match.players[1]} · ${getLiveScoreSummary(match)} (${pointDisplay[0]}–${pointDisplay[1]})`}
            incomingChallenges={incomingChallenges}
            matchRecords={matchRecords}
            matchRecordsStatus={matchRecordsStatus}
            ownerUserId={appUser?.id}
            profile={displayProfile}
            onAction={showMessage}
            onAcceptChallenge={acceptIncomingAction}
            onDismissChallenge={dismissIncomingAction}
            onNavigate={setScreen}
            onOpenAiCamera={openLiveWithAiCamera}
            onOpenGuide={() => setShowOnboarding(true)}
            onOpenPairRemote={() => setTripodModalMode("join")}
            onResumeMatch={() => setScreen("live")}
            onEndActiveMatch={() => finalizeEndMatch("Match ended")}
            onStartMatch={startNewMatch}
          />
        )}
        {screen === "live" && matchMode !== "playing" && (
          <MatchSetupScreen
            options={matchOptions}
            profileName={displayProfile.name}
            onAction={showMessage}
            onExit={() => setScreen("home")}
            onOpenPairRemote={() => setTripodModalMode("join")}
            onStart={beginMatch}
            onStartTripodSetup={(opts) => void startHighTripodSetup(opts)}
            onUpdate={setMatchOptions}
          />
        )}
        {screen === "live" && matchMode === "playing" && (
          <LiveMatchScreen
            aiCameraOpen={showAiCamera && effectiveFlags.aiCamera}
            currentMatchId={currentMatchId}
            featureFlags={effectiveFlags}
            isVoiceListening={isVoiceListening}
            lastPointTag={pointTags.at(-1)}
            liveBroadcastBusy={broadcastBusy}
            liveBroadcastUrl={liveBroadcastId ? getLiveBroadcastUrl(liveBroadcastId, liveBroadcastSnapshot) : ""}
            match={match}
            matchStats={matchStats}
            serveStats={serveStats}
            serveAttempt={serveAttempt}
            matchWinner={match.winner}
            options={matchOptions}
            playerNames={match.players}
            pendingAce={pendingAce}
            pendingShotTag={pendingShotTag}
            pointDisplay={pointDisplay}
            profile={displayProfile}
            remoteAiCommandEvent={remoteAiCommandEvent}
            remotePairCode={remoteSession?.pairCode}
            remoteStatus={remoteStatus}
            remoteUrl={
              remoteSession
                ? getRemoteScoringUrl({ ...remoteSession, broadcastId: remoteSession.broadcastId || liveBroadcastId || undefined })
                : ""
            }
            server={match.server}
            sets={sets}
            elapsedTime={elapsedMatchTime}
            onAction={showMessage}
            onOpenTripodPairing={() => void startHighTripodSetup()}
            onAiClipSaved={() => {
              setClipsVersion((v) => v + 1);
              showMessage("Clip saved to Replay Clips");
            }}
            onAiConfirmPoint={(player) => addPoint(player, { source: "ai" })}
            onAiTelemetryChange={setLiveAiTelemetry}
            onBroadcastStreamChange={(stream, extUrl) => {
              liveVideoStreamRef.current = stream;
              setLiveStreamUrl(extUrl);
              videoBroadcasterRef.current?.updateStream(stream);
            }}
            onCopyLiveLink={copyLiveBroadcastLink}
            onGoLive={goLiveBroadcast}
            onPoint={addPoint}
            onServeFault={recordServeFault}
            onRetroTag={retroTagLastPoint}
            onAceTag={toggleAceTag}
            onSoundToggle={toggleSound}
            onShareLiveLink={shareLiveBroadcastLink}
            onStopLive={stopLiveBroadcast}
            onToggleAiCamera={() => setShowAiCamera((open) => !open)}
            onVoiceRefereeToggle={toggleVoiceReferee}
            onUndo={undoMatchAction}
            onComplete={() => finalizeEndMatch()}
            onEndMatch={() => finalizeEndMatch("Match completed")}
            onExit={() => setScreen("home")}
            onNewMatch={startNewMatch}
            onShareRemote={shareRemoteLink}
            onVoiceCommand={handleVoiceCommand}
            onVoicePromptSelection={handleVoicePromptSelection}
            onVoiceToggle={toggleVoiceCommands}
            voicePrompt={voicePrompt}
            voiceStatus={voiceStatus}
            onShowWatchSimulator={() => setShowWatchSimulator(true)}
            onClipPoint={clipLastPoint}
          />
        )}
        {screen === "complete" && (
          <CompleteScreen
            backendMode={getBackendMode()}
            finalScore={finalScore}
            feedback={skillFeedback}
            opponentFeedback={opponentSkillFeedback}
            isSaved={savedMatchId === currentMatchId}
            matchStats={matchStats}
            serveStats={serveStats}
            playerNames={match.players}
            profile={displayProfile}
            saveStatus={saveStatus}
            sets={sets}
            elapsedTime={elapsedMatchTime}
            winnerName={winnerName}
            onNavigate={setScreen}
            onSave={saveCurrentMatch}
            onOpponentSkillFeedback={setOpponentMatchSkillFeedback}
            onSkillFeedback={setReceivedSkillFeedback}
            history={match.history}
            match={match}
          />
        )}
        {screen === "highlights" && (
          <HighlightsScreen
            activeFilter={activeFilter}
            clipsVersion={clipsVersion}
            currentMatch={match}
            hasActiveLiveMatch={matchMode === "playing"}
            liveMatchSummary={`${match.players[0]} vs ${match.players[1]} · ${getLiveScoreSummary(match)} (${pointDisplay[0]}–${pointDisplay[1]})`}
            initialTab={highlightsInitialTab}
            matchRecords={matchRecords}
            matchRecordsStatus={matchRecordsStatus}
            ownerUserId={appUser?.id}
            profile={displayProfile}
            onAction={showMessage}
            onAwardXp={awardProfileXp}
            onDeleteMatch={handleDeleteSavedMatch}
            onEditMatch={handleEditSavedMatch}
            onResumeMatch={() => setScreen("live")}
            onStartRematch={(opponentName) => startChallenge(opponentName)}
            onFilter={setActiveFilter}
            clips={clippedHighlights}
            soundEnabled={matchOptions.soundEnabled}
          />
        )}
        {screen === "coach" && (
          <AiCompanionChat
            context={{
              profile: displayProfile,
              matchRecords,
              liveMatch: match,
              liveStats: getLiveStats(match, matchStats),
              isMatchLive: matchMode === "playing",
              cameraClipCount,
              ownerUserId: appUser?.id
            }}
            userEmail={appUser?.email ?? undefined}
            onRunAction={handleCompanionAction}
            onNotify={showMessage}
            onSaveMascot={async (coachMascot) => {
              await persistProfile({ ...displayProfile, coachMascot }, `Mascot "${coachMascot.name}" saved`);
            }}
          />
        )}
        {screen === "social" && (
          <SocialScreen
            activeTab={socialTab}
            appUser={appUser}
            highlightedOpenMatchId={highlightedOpenMatchId}
            profile={displayProfile}
            onAction={showMessage}
            onAwardXp={awardProfileXp}
            onClearHighlight={() => setHighlightedOpenMatchId(undefined)}
            onStartChallenge={startChallenge}
            onSocialChanged={() => appUser && refreshIncomingActions(appUser.id)}
            onTab={setSocialTab}
          />
        )}
        {screen === "profile" && (
          <ProfileScreen
            accountStatus={accountStatus}
            billingEnabled={Boolean(featureFlags.paidPlansEnabled)}
            canInstall={pwa.canInstall}
            defaultPlan={featureFlags.defaultPlan}
            isAdmin={isAdmin}
            matchRecords={matchRecords}
            profile={displayProfile}
            progression={progression}
            profileSaveStatus={profileSaveStatus}
            userEmail={appUser?.email ?? undefined}
            userId={appUser?.id}
            onAction={showMessage}
            onInstallApp={pwa.promptInstall}
            onNavigate={setScreen}
            onOpenGuide={() => setShowOnboarding(true)}
            onSaveProfile={async (nextProfile) => {
              await persistProfile(nextProfile, "Profile saved");
            }}
          />
        )}
        {screen === "account" && (
          <AccountScreen
            accountStatus={accountStatus}
            appUser={appUser}
            onAnonymous={continueAnonymously}
            onCreate={createAccount}
            onDeleteAccount={handleDeleteAccount}
            onNavigate={setScreen}
            onRefreshVerification={handleRefreshVerification}
            onResendVerification={handleResendVerification}
            onResetPassword={resetPassword}
            onSignIn={signInAccount}
            onSignOut={signOutAccount}
          />
        )}
        {screen === "admin" && isAdmin && (
          <AdminScreen
            adminEmail={appUser?.email || ADMIN_EMAIL}
            adminUserId={appUser?.id}
            featureFlags={featureFlags}
            onAction={showMessage}
            onSaveFeatureFlags={async (nextFlags) => {
              const res = await saveFeatureFlags(nextFlags, "super-admin");
              setFeatureFlags(res.flags);
              showMessage(res.mode === "firebase" ? "Feature controls synced live" : "Feature controls saved");
            }}
          />
        )}
        {incomingChallenges.length > 0 && !challengeBannerDismissed && (
          <ChallengeBanner
            action={incomingChallenges[0]}
            onAccept={acceptIncomingAction}
            onClose={() => setChallengeBannerDismissed(true)}
            onDismiss={dismissIncomingAction}
          />
        )}
        {screen !== "live" && <BottomNav active={screen} featureFlags={effectiveFlags} isAdmin={isAdmin} onNavigate={setScreen} />}
        {showOnboarding && (
          <OnboardingIntroModal
            profile={displayProfile}
            onClose={() => setShowOnboarding(false)}
            onCompleteSetup={async (patch) => {
              const nextProfile = normalizeProfileDraft({
                ...profile,
                ...(patch.name ? { name: patch.name } : {}),
                ...(patch.location ? { location: patch.location } : {}),
                ...(patch.skillLevel ? { skillLevel: patch.skillLevel } : {}),
                ...(patch.playStyle ? { playStyle: patch.playStyle } : {})
              });
              await persistProfile(nextProfile, "Setup complete · Ready to play!");
            }}
          />
        )}
        {appMessage && <div className="toast">{appMessage}</div>}
        {showWatchSimulator && (
          <AppleWatchSimulator
            match={match}
            onAction={handleSimulatorCommand}
            onClose={() => setShowWatchSimulator(false)}
          />
        )}
        {tripodModalMode && (
          <TripodPairingModal
            initialMode={tripodModalMode}
            pairCode={remoteSession?.pairCode}
            remoteUrl={
              remoteSession
                ? getRemoteScoringUrl({ ...remoteSession, broadcastId: remoteSession.broadcastId || liveBroadcastId || undefined })
                : undefined
            }
            players={match.players}
            aiCameraReady={showAiCamera}
            broadcastActive={Boolean(liveBroadcastId)}
            onCopyLink={() => void copyRemoteLink()}
            onShareLink={() => void shareRemoteLink()}
            onPaired={handlePairedAsRemote}
            onClose={() => setTripodModalMode(undefined)}
          />
        )}
        {activePokeAnimation && (
          <TennisPokeAnimation
            senderName={activePokeAnimation}
            onComplete={() => setActivePokeAnimation(null)}
          />
        )}
      </div>
    </main>
  );
}

function HomeScreen({
  currentUserId,
  featureFlags,
  hasActiveLiveMatch,
  liveMatchSummary,
  incomingChallenges,
  matchRecords,
  matchRecordsStatus,
  ownerUserId,
  profile,
  onAction,
  onAcceptChallenge,
  onDismissChallenge,
  onNavigate,
  onOpenAiCamera,
  onOpenGuide,
  onOpenPairRemote,
  onResumeMatch,
  onEndActiveMatch,
  onStartMatch
}: {
  currentUserId?: string;
  featureFlags: AppFeatureFlags;
  hasActiveLiveMatch?: boolean;
  liveMatchSummary?: string;
  incomingChallenges: SocialAction[];
  matchRecords: MatchRecord[];
  matchRecordsStatus: string;
  ownerUserId?: string;
  profile: UserProfile;
  onAction: (message: string) => void;
  onAcceptChallenge: (action: SocialAction) => void | Promise<void>;
  onDismissChallenge: (action: SocialAction) => void | Promise<void>;
  onNavigate: (screen: Screen) => void;
  onOpenAiCamera: () => void;
  onOpenGuide: () => void;
  onOpenPairRemote: () => void;
  onResumeMatch?: () => void;
  onEndActiveMatch?: () => void;
  onStartMatch: () => void;
}) {
  const latestMatch = matchRecords[0];
  const stats = getUserMatchSummary(matchRecords);

  return (
    <section className="screen content home-screen">
      <header className="topbar">
        <div>
          <p className="eyebrow"><span className="status-dot" /> {hasActiveLiveMatch ? "Match in progress" : "Ready"}</p>
          <h1>Play smarter. Every point counts.</h1>
          <p className="hero-copy">Connect, compete, and improve your game.</p>
        </div>
        <div className="topbar-actions">
          <button
            className="icon-button"
            aria-label="How AceTrack works"
            title="Quick Start Guide"
            onClick={onOpenGuide}
          >
            <HelpCircle size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="Notifications"
            onClick={() => onAction(incomingChallenges.length ? `${incomingChallenges.length} pending challenge${incomingChallenges.length === 1 ? "" : "s"}` : "No new notifications")}
          >
            <Bell size={21} />
          </button>
        </div>
      </header>

      {hasActiveLiveMatch && onResumeMatch && (
        <article className="resume-live-banner" role="region" aria-label="Match in progress">
          <div className="resume-live-copy">
            <p className="eyebrow"><span className="status-dot" /> Live Match Paused</p>
            <strong>{liveMatchSummary || "Match in progress"}</strong>
          </div>
          <div className="resume-live-actions">
            <button type="button" className="hero-action compact" onClick={onResumeMatch}>
              <Play size={16} /> Resume Match
            </button>
            {onEndActiveMatch && (
              <button type="button" className="ghost-button" onClick={onEndActiveMatch}>
                End Match
              </button>
            )}
          </div>
        </article>
      )}

      {matchRecords.length === 0 && !hasActiveLiveMatch && (
        <article className="simple-steps-card" aria-label="How to use AceTrack in 3 steps">
          <p className="eyebrow">New here? It's easy</p>
          <ol className="simple-steps-list">
            <li>
              <span className="simple-step-num" aria-hidden="true">1</span>
              <div>
                <strong>Start a match</strong>
                <small>Type the player names.</small>
              </div>
            </li>
            <li>
              <span className="simple-step-num" aria-hidden="true">2</span>
              <div>
                <strong>Tap who won each point</strong>
                <small>AceTrack keeps the score. Made a mistake? Tap Undo.</small>
              </div>
            </li>
            <li>
              <span className="simple-step-num" aria-hidden="true">3</span>
              <div>
                <strong>Save and share</strong>
                <small>Keep your history and make a match card.</small>
              </div>
            </li>
          </ol>
        </article>
      )}

      <h2 className="section-title">Get started</h2>
      <div className="start-grid">
        <InfoCard icon={Play} title="Start Match" value="Begin scoring" onClick={onStartMatch} />
        {featureFlags.aiCamera && <InfoCard icon={Video} title="AI Camera" value="Track & call lines" onClick={onOpenAiCamera} />}
        {featureFlags.watchRemote && <InfoCard icon={Smartphone} title="Tripod Remote" value="Pair 2nd phone" onClick={onOpenPairRemote} />}
        {featureFlags.aiCoach && <InfoCard icon={Sparkles} title="AI Coach" value="Chat & gameplans" onClick={() => onNavigate("coach")} />}
        {featureFlags.shareCards && <InfoCard icon={Share2} title="Match Cards" value="Cards & clips" onClick={() => onNavigate("highlights")} />}
      </div>

      {incomingChallenges.length > 0 && (
        <ChallengeInboxCard
          action={incomingChallenges[0]}
          count={incomingChallenges.length}
          onAccept={onAcceptChallenge}
          onDismiss={onDismissChallenge}
        />
      )}

      <article className="recent-match-card">
        <div className="section-row">
          <h2>Recent Match</h2>
          <button onClick={() => onNavigate("highlights")}>View all</button>
        </div>
        {latestMatch ? (
          <div className="recent-match-grid real-match-grid">
            <div className="mini-player">
              <Portrait className={profile.portrait} initials={profile.avatar} photoDataUrl={profile.photoDataUrl} />
              <div><strong>{latestMatch.players[0]}</strong><span>{profile.rating}</span></div>
            </div>
            <MiniMatchScore record={latestMatch} />
            <div className="mini-player">
              <Portrait className={opponent.portrait} initials={getInitials(latestMatch.players[1])} />
              <div><strong>{latestMatch.players[1]}</strong><span>{latestMatch.durationLabel}</span></div>
            </div>
            <div className="winner-mark">{latestMatch.winner ? `${latestMatch.winner} won` : "Saved"}</div>
          </div>
        ) : (
          <EmptyState
            actionLabel="Start Match"
            icon={Calendar}
            message={
              matchRecordsStatus === "No saved matches yet"
                ? "Finish and save a match to see your scores, stats, and cards here."
                : matchRecordsStatus
            }
            title="No saved matches yet"
            onAction={onStartMatch}
          />
        )}
      </article>

      <article className="progress-card">
        <Metric label="Matches Played" value={String(stats.played)} />
        <div
          className="progress-ring"
          style={{ "--progress": `${stats.winRate}%` } as React.CSSProperties}
          aria-label={`Win rate ${stats.winRate}%`}
        >
          <span>{stats.winRate}%</span>
        </div>
        <Metric label="Games Won" value={String(stats.gamesWon)} />
      </article>

      <CoachCard
        ownerUserId={currentUserId}
        records={matchRecords}
        onStartMatch={onStartMatch}
      />

      <CourtWeatherCard />

      <ProLiveScoresCard />

      <RankingsH2hCard />

      <TennisNewsHomeCard />
    </section>
  );
}

function CoachCard({
  records,
  ownerUserId,
  onStartMatch
}: {
  records: MatchRecord[];
  ownerUserId?: string;
  onStartMatch: () => void;
}) {
  const report = useMemo(() => getCoachInsights(records, ownerUserId), [records, ownerUserId]);
  const badgeLabel: Record<CoachInsightKind, string> = {
    focus: "Focus",
    strength: "Strength",
    info: "Note"
  };

  return (
    <article className="coach-card">
      <div className="section-row">
        <div>
          <h2>Coach insights</h2>
          {report.sampleSize > 0 && (
            <p className="coach-subtitle">
              Based on your last {report.sampleSize} saved match{report.sampleSize === 1 ? "" : "es"}
            </p>
          )}
        </div>
        <span className="coach-icon" aria-hidden="true">
          <Target size={18} />
        </span>
      </div>

      {report.sampleSize === 0 ? (
        <EmptyState
          actionLabel="Start Match"
          icon={Dumbbell}
          message="Play and save a match to unlock coaching"
          title="No coaching notes yet"
          onAction={onStartMatch}
        />
      ) : (
        <div className="coach-body">
          <p className="coach-headline">{report.headline}</p>
          {report.insights.length > 0 && (
            <ul className="coach-insight-list">
              {report.insights.map((insight) => (
                <li className={`coach-insight is-${insight.kind}`} key={insight.id}>
                  <span className={`coach-pill is-${insight.kind}`}>{badgeLabel[insight.kind]}</span>
                  <div className="coach-insight-copy">
                    <strong>{insight.title}</strong>
                    <p>{insight.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {report.drill && (
            <div className="coach-drill">
              <div className="coach-drill-head">
                <Dumbbell size={16} />
                <strong>Recommended drill: {report.drill.title}</strong>
              </div>
              <ol className="coach-drill-steps">
                {report.drill.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function SplashScreen() {
  return (
    <section className="screen content splash-screen">
      <AceTrackWordmark />
      <div className="splash-orbit">
        <TennisBall />
      </div>
      <p>Loading your court...</p>
    </section>
  );
}

function MatchSetupScreen({
  options,
  profileName,
  onAction,
  onExit,
  onOpenPairRemote,
  onStart,
  onStartTripodSetup,
  onUpdate
}: {
  options: MatchOptions;
  profileName: string;
  onAction: (message: string) => void;
  onExit: () => void;
  onOpenPairRemote: () => void;
  onStart: (options: MatchOptions) => void;
  onStartTripodSetup: (options: MatchOptions) => void;
  onUpdate: (options: MatchOptions) => void;
}) {
  // Preserve interior & trailing spaces while typing; normalizeMatchOptions trims only on submit
  const currentOptions: MatchOptions = {
    ...defaultMatchOptions,
    ...options,
    sideUserIds: [options.sideUserIds?.[0] ?? "", options.sideUserIds?.[1] ?? ""],
    sideA: [
      options.sideA?.[0] !== undefined ? options.sideA[0] : profileName || defaultMatchOptions.sideA[0],
      options.sideA?.[1] !== undefined ? options.sideA[1] : defaultMatchOptions.sideA[1]
    ],
    sideB: [
      options.sideB?.[0] !== undefined ? options.sideB[0] : defaultMatchOptions.sideB[0],
      options.sideB?.[1] !== undefined ? options.sideB[1] : defaultMatchOptions.sideB[1]
    ],
    server: options.singles ? (options.server >= 2 ? 2 : 0) : options.server
  };
  const displaySideA: [string, string] = [
    currentOptions.sideA[0].trim() || profileName || defaultMatchOptions.sideA[0],
    currentOptions.sideA[1].trim() || defaultMatchOptions.sideA[1]
  ];
  const displaySideB: [string, string] = [
    currentOptions.sideB[0].trim() || defaultMatchOptions.sideB[0],
    currentOptions.sideB[1].trim() || defaultMatchOptions.sideB[1]
  ];
  const visibleNameIndexes: Array<0 | 1> = currentOptions.singles ? [0] : [0, 1];
  const serverSide = currentOptions.server >= 2 ? 1 : 0;
  const serverChoices = [
    {
      side: 0,
      server: 0 as const,
      players: currentOptions.singles
        ? [{ label: "1", name: displaySideA[0] }]
        : displaySideA.map((name, index) => ({ label: String(index + 1), name }))
    },
    {
      side: 1,
      server: 2 as const,
      players: currentOptions.singles
        ? [{ label: "2", name: displaySideB[0] }]
        : displaySideB.map((name, index) => ({ label: String(index + 3), name }))
    }
  ];

  function updateSide(side: "sideA" | "sideB", index: 0 | 1, value: string) {
    const nextSide = [...currentOptions[side]] as [string, string];
    const nextSideUserIds = [...currentOptions.sideUserIds] as [string, string];
    nextSide[index] = value;
    if (side === "sideB") nextSideUserIds[1] = "";
    onUpdate({ ...currentOptions, [side]: nextSide, sideUserIds: nextSideUserIds });
  }

  function swapSides() {
    onUpdate({
      ...currentOptions,
      sideA: currentOptions.sideB,
      sideB: currentOptions.sideA,
      scorer: currentOptions.scorer === 0 ? 1 : 0,
      server: currentOptions.server < 2 ? currentOptions.server + 2 as 2 | 3 : currentOptions.server - 2 as 0 | 1
    });
    onAction("Sides swapped");
  }

  function toggleSingles(enabled: boolean) {
    onUpdate({
      ...currentOptions,
      singles: enabled,
      server: enabled ? (currentOptions.server >= 2 ? 2 : 0) : currentOptions.server
    });
  }

  return (
    <section className="screen content match-setup-screen">
      <header className="match-setup-hero">
        <div className="setup-hero-top">
          <p className="eyebrow"><span className="status-dot" /> New Match</p>
          <button className="setup-exit-button" onClick={onExit}><X size={16} /> Play</button>
        </div>
        <h1>Who's playing?</h1>
        <p className="setup-hero-steps">Type the names, choose who serves, then tap <b>Start Match</b>.</p>
      </header>

      <div className={currentOptions.singles ? "setup-name-grid singles" : "setup-name-grid doubles"}>
        {visibleNameIndexes.map((index) => (
          <label className="setup-name-card" key={`a-${index}`}>
            <span>{index === 0 ? "Player" : "Partner"}</span>
            <input
              aria-label={`Team one player ${index + 1}`}
              disabled={!currentOptions.customNames}
              value={currentOptions.sideA[index]}
              onChange={(event) => updateSide("sideA", index as 0 | 1, event.target.value)}
              placeholder={index === 0 ? "Player 1" : "Partner"}
            />
            <MenuIcon />
          </label>
        ))}
        <button className="swap-sides-button" aria-label="Swap sides" onClick={swapSides}><Shuffle size={24} /></button>
        {visibleNameIndexes.map((index) => (
          <label className="setup-name-card" key={`b-${index}`}>
            <span>{index === 0 ? "Opponent" : "Partner"}</span>
            <input
              aria-label={`Team two player ${index + 1}`}
              disabled={!currentOptions.customNames}
              value={currentOptions.sideB[index]}
              onChange={(event) => updateSide("sideB", index as 0 | 1, event.target.value)}
              placeholder={index === 0 ? "Opponent" : "Partner"}
            />
            <MenuIcon />
          </label>
        ))}
      </div>

      <div className="setup-toggle-row">
        <label title="Turn on to type your own player names"><input checked={currentOptions.customNames} onChange={(event) => onUpdate({ ...currentOptions, customNames: event.target.checked })} type="checkbox" /> Type names</label>
        <label title="On: 1 vs 1. Off: doubles (2 vs 2)"><input checked={currentOptions.singles} onChange={(event) => toggleSingles(event.target.checked)} type="checkbox" /> Singles (1 vs 1)</label>
        <button className="sound-pill" onClick={() => onUpdate({ ...currentOptions, soundEnabled: !currentOptions.soundEnabled })}>
          {currentOptions.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />} Sound
        </button>
        <button className="sound-pill" onClick={() => onUpdate({ ...currentOptions, voiceEnabled: !currentOptions.voiceEnabled })}>
          {currentOptions.voiceEnabled ? <Mic size={17} /> : <MicOff size={17} />} Voice Umpire
        </button>
      </div>

      <section className="setup-choice-section">
        <h2>Who serves first?</h2>
        <div className="choice-grid two">
          {serverChoices.map((choice) => (
            <button
              className={serverSide === choice.side ? "choice-card active compact" : "choice-card compact"}
              key={choice.side}
              onClick={() => onUpdate({ ...currentOptions, server: choice.server })}
            >
              {choice.players.map((player) => (
                <span key={player.label}><b>{player.label}</b> {player.name}</span>
              ))}
            </button>
          ))}
        </div>
      </section>

      <div className="setup-bottom-actions">
        <button className="hero-action match-start-button" onClick={() => onStart(currentOptions)}>Start Match</button>
      </div>

      <details className="simple-more setup-more-options">
        <summary>
          <span>More ways to play</span>
          <small>2nd phone camera, remote control and how scoring works</small>
        </summary>
        <div className="simple-more-body">
          <section className="setup-choice-section scoring-control-section">
            <h2>How scoring works</h2>
            <div className="scoring-control-grid">
              <article className="scoring-control-card">
                <span><Radio size={18} /></span>
                <strong>Tripod scoreboard</strong>
                <p>Start the match and keep this phone visible from the court.</p>
              </article>
              <article className="scoring-control-card">
                <span><Mic size={18} /></span>
                <strong>Voice or touch</strong>
                <p>Say “point player 1”, “ace player 2”, or tap the scoring buttons.</p>
              </article>
              <article className="scoring-control-card">
                <span><Smartphone size={18} /></span>
                <strong>2nd phone / Watch remote</strong>
                <p>Pair before mounting high on a fence or tripod to aim lines, lock AI, and score remotely.</p>
              </article>
            </div>
          </section>

          <button className="tripod-setup-cta" type="button" onClick={() => onStartTripodSetup(currentOptions)}>
            <Smartphone size={18} />
            <div>
              <strong>Film with a 2nd phone (Tripod Setup)</strong>
              <span>Starts the AI Camera and shows a QR code + 6-digit code to pair your other phone or watch</span>
            </div>
          </button>
          <button className="ghost-button setup-pair-join-btn" type="button" onClick={onOpenPairRemote}>
            <Radio size={15} /> Use this phone as a remote · 6-digit code
          </button>
        </div>
      </details>
    </section>
  );
}

function LiveMatchScreen({
  aiCameraOpen,
  currentMatchId,
  featureFlags,
  isVoiceListening,
  lastPointTag,
  liveBroadcastBusy,
  liveBroadcastUrl,
  match,
  matchStats,
  serveStats,
  serveAttempt,
  options,
  playerNames,
  pendingAce,
  pendingShotTag,
  pointDisplay,
  profile,
  remoteAiCommandEvent,
  remotePairCode,
  remoteStatus,
  remoteUrl,
  server,
  sets,
  elapsedTime,
  matchWinner,
  onAction,
  onOpenTripodPairing,
  onAiClipSaved,
  onAiConfirmPoint,
  onAiTelemetryChange,
  onBroadcastStreamChange,
  onAceTag,
  onCopyLiveLink,
  onGoLive,
  onPoint,
  onServeFault,
  onRetroTag,
  onSoundToggle,
  onShareLiveLink,
  onStopLive,
  onToggleAiCamera,
  onVoiceRefereeToggle,
  onUndo,
  onComplete,
  onEndMatch,
  onExit,
  onNewMatch,
  onShareRemote,
  onVoiceCommand,
  onVoicePromptSelection,
  onVoiceToggle,
  voicePrompt,
  voiceStatus,
  onShowWatchSimulator,
  onClipPoint
}: {
  aiCameraOpen: boolean;
  currentMatchId: string;
  featureFlags: AppFeatureFlags;
  isVoiceListening: boolean;
  lastPointTag?: PointTag;
  liveBroadcastBusy: boolean;
  liveBroadcastUrl: string;
  match: MatchState;
  matchStats: MatchStatsInput;
  serveStats: ServeStats;
  serveAttempt: 1 | 2;
  options: MatchOptions;
  playerNames: [string, string];
  pendingAce?: 0 | 1;
  pendingShotTag?: string;
  pointDisplay: [string, string];
  profile: UserProfile;
  remoteAiCommandEvent?: { seq: number; command: MatchRemoteCommand };
  remotePairCode?: string;
  remoteStatus: string;
  remoteUrl: string;
  server: 0 | 1;
  sets: ReturnType<typeof getCompletedSets>;
  elapsedTime: string;
  matchWinner?: 0 | 1;
  onAction: (message: string) => void;
  onOpenTripodPairing: () => void;
  onAiClipSaved: () => void;
  onAiConfirmPoint: (player: 0 | 1) => void;
  onAiTelemetryChange?: (telemetry: LiveAiTelemetry) => void;
  onBroadcastStreamChange?: (stream: MediaStream | null, externalUrl?: string) => void;
  onAceTag: (player: 0 | 1) => void;
  onCopyLiveLink: () => void;
  onGoLive: () => void;
  onPoint: (player: 0 | 1) => void;
  onServeFault: () => void;
  onRetroTag: (kind: RetroTagKind) => void;
  onSoundToggle: () => void;
  onShareLiveLink: () => void;
  onStopLive: () => void;
  onToggleAiCamera: () => void;
  onVoiceRefereeToggle: () => void;
  onUndo: () => void;
  onComplete: () => void;
  onEndMatch: () => void;
  onExit: () => void;
  onNewMatch: () => void;
  onShareRemote: () => void;
  onVoiceCommand: (command: string) => void;
  onVoicePromptSelection: (player: 0 | 1) => void;
  onVoiceToggle: () => void;
  voicePrompt?: VoicePrompt;
  voiceStatus: string;
  onShowWatchSimulator: () => void;
  onClipPoint: (tag?: HighlightTag, title?: string) => void;
}) {
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const sideLabels = playerNames;
  const compactSideLabels = sideLabels.map(getCompactSideName) as [string, string];
  const scoringStatus = pendingAce !== undefined
    ? `Ace tagged for ${sideLabels[pendingAce]} · tap Point ${compactSideLabels[pendingAce]}`
    : pendingShotTag
      ? `${pendingShotTag} tagged · score next point`
      : serveAttempt === 2
        ? `2nd serve · ${sideLabels[server]}`
        : voiceStatus;
  const voiceExamples = [
    `point ${compactSideLabels[0]}`,
    `point player 2`,
    "ace",
    `ace ${compactSideLabels[0]}`,
    `winner ${compactSideLabels[1]}`,
    "nice slice"
  ];
  const scoreClassA = pointDisplay[0].length > 2 ? "stage-score long" : "stage-score";
  const scoreClassB = pointDisplay[1].length > 2 ? "stage-score long" : "stage-score";

  return (
    <section className="screen content live-screen">
      <div className="match-status live-command-bar">
        <div>
          <p><span className="status-dot" /> Live</p>
          <strong>Singles Match</strong>
        </div>
        <div className="live-top-actions">
          <span><Radio size={16} /> Voice scoring</span>
          <button className={options.soundEnabled ? "audio-toggle-active" : "audio-toggle-muted"} onClick={onSoundToggle} title="Toggle Sound FX">
            {options.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          {featureFlags.voiceScoring && (
            <button className={options.voiceEnabled ? "audio-toggle-active" : "audio-toggle-muted"} onClick={onVoiceRefereeToggle} title="Toggle Voice Umpire">
              {options.voiceEnabled ? <Mic size={14} /> : <MicOff size={14} />}
            </button>
          )}
          {featureFlags.aiCamera && (
            <button className={aiCameraOpen ? "audio-toggle-active" : ""} onClick={onToggleAiCamera} title="AI Camera & Live Score">
              <Video size={14} /> AI Camera
            </button>
          )}
          {featureFlags.liveFeedUrl && (
            <button
              className={liveBroadcastUrl ? "audio-toggle-active is-live-feed-pill" : ""}
              disabled={liveBroadcastBusy}
              onClick={liveBroadcastUrl ? onCopyLiveLink : onGoLive}
              title={liveBroadcastUrl ? "Copy Live Feed URL" : "Start Live Feed URL"}
            >
              <Radio size={14} /> {liveBroadcastUrl ? "Live URL" : "Go Live"}
            </button>
          )}
          {featureFlags.watchRemote && (
            <button
              className={remotePairCode ? "audio-toggle-active" : ""}
              onClick={onOpenTripodPairing}
              title="High Tripod Remote (QR & 6-digit code)"
            >
              <Smartphone size={14} /> Remote
            </button>
          )}
          <button onClick={onNewMatch} title="Start a new match from zero"><Play size={14} /> New match</button>
          <button onClick={onExit} title="Leave for now — the score is kept. Resume anytime from Play."><LogOut size={14} /> Pause</button>
          <button className="danger" onClick={() => setConfirmEndOpen(true)} title="Finish the match and see the results"><Trophy size={14} /> Finish</button>
        </div>
      </div>

      <div className="live-score-stage">
        <div className={server === 0 ? "live-side-name left serving" : "live-side-name left"}>
          <strong>{sideLabels[0]}</strong>
          {server === 0 && (
            <span className={serveAttempt === 2 ? "serving-badge is-second-serve" : "serving-badge"}>
              {serveAttempt === 2 ? "2nd Serve" : "Serving"}
            </span>
          )}
        </div>
        <TennisBall />
        <div className={server === 1 ? "live-side-name right serving" : "live-side-name right"}>
          <strong>{sideLabels[1]}</strong>
          {server === 1 && (
            <span className={serveAttempt === 2 ? "serving-badge is-second-serve" : "serving-badge"}>
              {serveAttempt === 2 ? "2nd Serve" : "Serving"}
            </span>
          )}
        </div>
        <div className={scoreClassA}>{pointDisplay[0]}</div>
        <div className={scoreClassB}>{pointDisplay[1]}</div>
        <div className="mini-set-floating">
          <SetTable playerNames={playerNames} profile={profile} sets={sets} />
        </div>
      </div>

      <SetTable playerNames={playerNames} profile={profile} sets={sets} full />

      <div className="timer-row live-remote-row">
        <span>{pendingAce !== undefined ? <Zap size={16} /> : <Radio size={16} />} {scoringStatus}</span>
        <strong><Clock3 size={16} /> {elapsedTime}</strong>
      </div>
      {aiCameraOpen && featureFlags.aiCamera && (
        <AiCameraPanel
          allowAutoScore={featureFlags.aiAutoScore}
          matchId={currentMatchId}
          playerNames={playerNames}
          pointDisplay={pointDisplay}
          scoreLabel={getLiveScoreSummary(match)}
          voiceEnabled={options.voiceEnabled && featureFlags.voiceScoring}
          onBroadcastStreamChange={onBroadcastStreamChange}
          remoteCommandEvent={remoteAiCommandEvent}
          onClipSaved={onAiClipSaved}
          onClose={onToggleAiCamera}
          onConfirmPoint={onAiConfirmPoint}
          onOverrideLastPoint={(player) => {
            onUndo();
            onAiConfirmPoint(player);
          }}
          onTelemetryChange={onAiTelemetryChange}
          onUndoPoint={onUndo}
        />
      )}
      <LiveStatsCard
        match={match}
        matchStats={matchStats}
        serveStats={serveStats}
        momentumChart={<MomentumChart history={match.history} finalState={match} />}
      />
      {(featureFlags.liveFeedUrl || featureFlags.watchRemote || featureFlags.voiceScoring) && (
      <details className="simple-more live-extras" open={liveBroadcastUrl ? true : undefined}>
        <summary>
          <span>More tools</span>
          <small>Share the live score, use a 2nd phone as a remote, voice commands</small>
        </summary>
        <div className="simple-more-body">
      {featureFlags.liveFeedUrl && (
      <article className={liveBroadcastUrl ? "live-link-card is-active" : "live-link-card"}>
        <div className="live-link-copy">
          <p className="eyebrow">
            <Link2 size={14} /> Live Feed URL
            {liveBroadcastUrl && <span className="live-link-active-pill">LIVE</span>}
          </p>
          <strong>
            {liveBroadcastUrl
              ? "Live scoreboard & AI line-call feed is streaming."
              : "Generate a shareable Live Feed URL for spectators."}
          </strong>
        </div>
        {liveBroadcastUrl && (
          <div className="live-url-box">
            <input
              type="text"
              readOnly
              className="live-url-input"
              aria-label="Shareable Live Feed URL"
              value={liveBroadcastUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
        )}
        <div className="live-link-actions">
          {!liveBroadcastUrl ? (
            <button className="hero-action compact" disabled={liveBroadcastBusy} onClick={onGoLive}>
              <Radio size={15} /> {liveBroadcastBusy ? "Starting…" : "Go Live"}
            </button>
          ) : (
            <>
              <button className="hero-action compact" onClick={onCopyLiveLink}>
                <Copy size={14} /> Copy URL
              </button>
              <a
                className="ghost-button live-open-feed-btn"
                href={liveBroadcastUrl}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={14} /> Open Feed
              </a>
              <button className="ghost-button" onClick={onShareLiveLink}>
                <Share2 size={14} /> Share
              </button>
              <button className="ghost-button danger-text" onClick={onStopLive}>
                Stop
              </button>
            </>
          )}
        </div>
      </article>
      )}
      {featureFlags.watchRemote && (
      <article className="watch-remote-card">
        <div>
          <p className="eyebrow"><Smartphone size={14} /> Tripod remote (2nd phone / Watch)</p>
          <strong>
            {remotePairCode ? `Code: ${formatPairCode(remotePairCode)}` : "Mount high. Control lines remotely."}
          </strong>
          <span>{remoteStatus}</span>
        </div>
        <div className="watch-remote-actions">
          <button className="hero-action compact" onClick={onOpenTripodPairing}>
            <Radio size={15} /> {remotePairCode ? "Show QR & Code" : "Setup Remote"}
          </button>
          <a className={remoteUrl ? "ghost-button" : "ghost-button disabled"} href={remoteUrl || undefined} rel="noreferrer" target="_blank">
            <ArrowRight size={16} /> Open
          </a>
          <button className="ghost-button" disabled={!remoteUrl} onClick={onShareRemote}><Share2 size={16} /> Share</button>
          <button className="ghost-button" onClick={onShowWatchSimulator}><Sparkles size={16} /> Simulate</button>
        </div>
      </article>
      )}
      {featureFlags.voiceScoring && (
      <div className={voicePrompt ? "voice-assist-panel needs-choice" : "voice-assist-panel"}>
        <div className="voice-assist-copy">
          <span><Sparkles size={16} /></span>
          <div>
            <strong>{voicePrompt?.title ?? (isVoiceListening ? "Listening commands" : "Voice command examples")}</strong>
            <small>{voicePrompt?.detail ?? "Say or tap one of these. Names and player numbers both work."}</small>
          </div>
        </div>
        {voicePrompt ? (
          <div className="voice-choice-row">
            <button onClick={() => onVoicePromptSelection(0)}>{compactSideLabels[0]}</button>
            <button onClick={() => onVoicePromptSelection(1)}>{compactSideLabels[1]}</button>
          </div>
        ) : (
          <div className="voice-example-row">
            {voiceExamples.map((example) => (
              <button key={example} onClick={() => onVoiceCommand(example)}>{example}</button>
            ))}
          </div>
        )}
      </div>
      )}
      {featureFlags.voiceScoring && (
      <div className="voice-command-panel">
        {[
          [`Point ${compactSideLabels[0]}`, `point ${sideLabels[0]}`],
          [`Point ${compactSideLabels[1]}`, `point ${sideLabels[1]}`],
          [`Ace ${compactSideLabels[0]}`, `ace ${sideLabels[0]}`],
          [`Ace ${compactSideLabels[1]}`, `ace ${sideLabels[1]}`],
          ["Undo", "undo"],
          ["End", "end match"]
        ].map(([label, command]) => (
          <button key={command} onClick={() => onVoiceCommand(command)}>{label}</button>
        ))}
      </div>
      )}
        </div>
      </details>
      )}

      {match.history.length < 3 && matchWinner === undefined && (
        <p className="live-first-hint" role="note">
          <b>Tap the player who won the point.</b> Made a mistake? Tap <b>Undo</b>.
        </p>
      )}

      <div className="point-actions">
        <button className="match-action primary" onClick={() => onPoint(0)}>
          <span className="action-icon"><Plus size={26} /></span>
          <span className="action-label">Point {compactSideLabels[0]}{pendingAce === 0 ? " + ace" : ""}</span>
        </button>
        <button className="match-action opponent" onClick={() => onPoint(1)}>
          <span className="action-icon"><Plus size={26} /></span>
          <span className="action-label">Point {compactSideLabels[1]}{pendingAce === 1 ? " + ace" : ""}</span>
        </button>
        <button
          type="button"
          className={serveAttempt === 2 ? "match-action serve-fault-btn is-second" : "match-action serve-fault-btn"}
          onClick={onServeFault}
        >
          <span className="action-icon"><Target size={22} /></span>
          <span className="action-label">
            {serveAttempt === 1
              ? `1st Serve Fault (${compactSideLabels[server]})`
              : `Double Fault (${compactSideLabels[server]})`}
          </span>
        </button>
        <button className="match-action" onClick={onUndo}>
          <span className="action-icon"><RotateCcw size={24} /></span>
          <span className="action-label">Undo</span>
        </button>
        <button className={pendingAce === 0 ? "match-action ace active" : "match-action ace"} onClick={() => onAceTag(0)}>
          <span className="action-icon"><Zap size={24} /></span>
          <span className="action-label">{pendingAce === 0 ? "Ace tagged" : `Tag ace ${compactSideLabels[0]}`}</span>
        </button>
        <button className={pendingAce === 1 ? "match-action ace opponent active" : "match-action ace opponent"} onClick={() => onAceTag(1)}>
          <span className="action-icon"><Zap size={24} /></span>
          <span className="action-label">{pendingAce === 1 ? "Ace tagged" : `Tag ace ${compactSideLabels[1]}`}</span>
        </button>
        {featureFlags.voiceScoring && (
          <button className={isVoiceListening ? "match-action listening" : "match-action"} onClick={onVoiceToggle}>
            <span className="action-icon"><Mic size={24} /></span>
            <span className="action-label">{isVoiceListening ? "Listening" : "Voice"}</span>
          </button>
        )}
        <button className="match-action utility" onClick={onSoundToggle}>
          <span className="action-icon">{options.soundEnabled ? <Volume2 size={24} /> : <VolumeX size={24} />}</span>
          <span className="action-label">Sound</span>
        </button>
        {featureFlags.shareCards && (
          <button className="match-action utility" onClick={() => onClipPoint()}>
            <span className="action-icon"><Camera size={24} /></span>
            <span className="action-label">Clip point</span>
          </button>
        )}
        {featureFlags.aiCamera && (
          <button className={aiCameraOpen ? "match-action utility active" : "match-action utility"} onClick={onToggleAiCamera}>
            <span className="action-icon"><Video size={24} /></span>
            <span className="action-label">AI Camera</span>
          </button>
        )}
      </div>

      {lastPointTag?.scorer !== undefined && lastPointTag.doubleFaultPlayer === undefined && (
        <div className="retro-tag-bar" role="group" aria-label="Tag last scored point">
          <span className="retro-tag-label">
            Last point · <strong>{sideLabels[lastPointTag.scorer]}</strong>:
          </span>
          <div className="retro-tag-pills">
            <button
              type="button"
              className={lastPointTag.acePlayer !== undefined ? "active" : ""}
              onClick={() => onRetroTag("ace")}
            >
              Ace
            </button>
            <button
              type="button"
              className={lastPointTag.winnerPlayer !== undefined ? "active" : ""}
              onClick={() => onRetroTag("winner")}
            >
              Winner
            </button>
            <button
              type="button"
              className={lastPointTag.forcedErrorPlayer !== undefined ? "active" : ""}
              onClick={() => onRetroTag("forced")}
            >
              Forced Err
            </button>
            <button
              type="button"
              className={lastPointTag.errorPlayer !== undefined && lastPointTag.doubleFaultPlayer === undefined ? "active" : ""}
              onClick={() => onRetroTag("unforced")}
            >
              Unforced Err
            </button>
          </div>
        </div>
      )}

      {matchWinner !== undefined && <button className="ghost-button" onClick={onComplete}>View recap</button>}

      {confirmEndOpen && (
        <div className="confirm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm Finish Match">
          <div className="confirm-modal-card">
            <p className="eyebrow"><AlertTriangle size={14} /> Finish Match</p>
            <h2>Finish this match?</h2>
            <p>
              <strong>{sideLabels[0]} vs {sideLabels[1]}</strong> · {getLiveScoreSummary(match)} ({pointDisplay[0]}–{pointDisplay[1]}).
              This opens your final summary so you can save the match or create a share card.
            </p>
            <div className="confirm-modal-actions">
              <button type="button" className="ghost-button" onClick={() => setConfirmEndOpen(false)}>
                Keep Playing
              </button>
              <button
                type="button"
                className="hero-action compact danger-cta"
                onClick={() => {
                  setConfirmEndOpen(false);
                  onEndMatch();
                }}
              >
                <Trophy size={16} /> Finish Match
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function CompleteScreen({
  backendMode,
  elapsedTime,
  feedback,
  opponentFeedback,
  isSaved,
  winnerName,
  finalScore,
  matchStats,
  serveStats,
  playerNames,
  profile,
  sets,
  saveStatus,
  onNavigate,
  onSave,
  onOpponentSkillFeedback,
  onSkillFeedback,
  history,
  match
}: {
  backendMode: "local" | "firebase";
  elapsedTime: string;
  feedback: SkillFeedback;
  opponentFeedback: SkillFeedback;
  isSaved: boolean;
  winnerName: string;
  finalScore: string;
  matchStats: MatchStatsInput;
  serveStats: ServeStats;
  playerNames: [string, string];
  profile: UserProfile;
  sets: ReturnType<typeof getCompletedSets>;
  saveStatus: string;
  onNavigate: (screen: Screen) => void;
  onSave: () => void;
  onOpponentSkillFeedback: (skill: string, value: -1 | 0 | 1 | undefined) => void;
  onSkillFeedback: (skill: string, value: -1 | 0 | 1 | undefined) => void;
  history: MatchSnapshot[];
  match: MatchState;
}) {
  const feedbackSummary = createFeedbackSummary(feedback);
  const opponentFeedbackSummary = createFeedbackSummary(opponentFeedback);
  const estimatedPoints = calculateMatchPointsFromData(
    sets,
    winnerName === playerNames[0] ? 0 : winnerName === playerNames[1] ? 1 : undefined,
    matchStats,
    feedbackSummary
  );
  const isSaving = saveStatus === "Saving...";
  const firstServePct0 = serveStats.firstServesTotal[0]
    ? Math.round((serveStats.firstServesIn[0] / serveStats.firstServesTotal[0]) * 100)
    : 0;
  const firstServePct1 = serveStats.firstServesTotal[1]
    ? Math.round((serveStats.firstServesIn[1] / serveStats.firstServesTotal[1]) * 100)
    : 0;

  return (
    <section className="screen content complete-screen">
      <div className="complete-col-primary">
        <div className="celebration">
          <p className="eyebrow"><span className="status-dot" /> Match Complete</p>
          <h1>{winnerName ? `${winnerName} wins` : "Match completed"}</h1>
          <p>{finalScore}</p>
        </div>

        <div className="complete-score">
          <PlayerScore name={playerNames[0]} meta={profile.rating} avatar={getInitials(playerNames[0])} photoDataUrl={profile.photoDataUrl} portrait={profile.portrait} score={getDisplayScoreForSide(sets, 0)} />
          <div className="divider">vs</div>
          <PlayerScore name={playerNames[1]} meta="Opponent" avatar={getInitials(playerNames[1])} portrait={opponent.portrait} score={getDisplayScoreForSide(sets, 1)} />
        </div>

        <SetTable playerNames={playerNames} profile={profile} sets={sets} full title="Set by set" />

        <MomentumChart history={history} finalState={match} />
      </div>

      <div className="complete-col-secondary">
        <div className="match-stats">
          <div className="section-row">
            <p className="eyebrow">Match stats</p>
            <span>Match time {elapsedTime}</span>
          </div>
          <div className="earned-points-card">
            <strong>+{estimatedPoints} pts</strong>
            <span>Score margin, games won, result, aces, and feedback bonus</span>
          </div>
          <StatBalance label="1st Serve %" values={[firstServePct0, firstServePct1]} />
          <StatBalance label="Aces" values={matchStats.aces} />
          <StatBalance label="Double Faults" values={serveStats.doubleFaults} />
          <StatBalance label="Winners" values={matchStats.winners} />
          <StatBalance label="Unforced Errors" values={matchStats.unforcedErrors} />
          {!hasTrackedStats(matchStats) && !serveStats.firstServesTotal[0] && !serveStats.firstServesTotal[1] && (
            <p className="save-status">Tip: Score points with one tap, then use the Last Point tag bar for Aces, Winners, or Errors.</p>
          )}
        </div>

        <div className="stack complete-primary-actions">
          <button
            className={isSaved ? "hero-action compact is-saved-btn" : "hero-action compact"}
            disabled={isSaved || isSaving}
            onClick={onSave}
          >
            {isSaved ? <><Check size={20} /> Match Saved</> : isSaving ? "Saving..." : <><Bookmark size={20} /> Save Match</>}
          </button>
          <p className="save-status">
            {saveStatus ||
              (isSaved
                ? backendMode === "firebase"
                  ? "Saved to your cloud account"
                  : "Saved on this device"
                : "Tap Save Match to keep this result in your history")}
          </p>
          <div className="button-pair">
            <button className="ghost-button" onClick={() => onNavigate("highlights")}><Share2 size={18} /> Create Share Card</button>
            <button className="ghost-button" onClick={() => onNavigate("home")}><Home size={18} /> Back to Play</button>
          </div>
        </div>

        <details className="simple-more complete-feedback-more">
          <summary>
            <span>Rate each other&apos;s skills (optional)</span>
            <small>Give up to 5 quick votes for bonus points</small>
          </summary>
          <div className="simple-more-body">
            <FeedbackCard
              feedback={feedback}
              skills={profile.skills}
              subtitle="Have your opponent use up to five tokens for your skills. Each vote adds a 1% match-points bonus."
              summary={feedbackSummary}
              title={`Opponent votes for ${playerNames[0]}`}
              onChange={onSkillFeedback}
            />

            <FeedbackCard
              feedback={opponentFeedback}
              skills={profile.skills.map(([skill]) => [skill, 0] as [string, number])}
              showSkillValue={false}
              subtitle={`Your vote for ${playerNames[1]} is saved with the match card. It does not change your own skills.`}
              summary={opponentFeedbackSummary}
              title={`You vote for ${playerNames[1]}`}
              onChange={onOpponentSkillFeedback}
            />
          </div>
        </details>
      </div>
    </section>
  );
}

function HighlightsScreen({
  activeFilter,
  clipsVersion,
  currentMatch,
  hasActiveLiveMatch,
  liveMatchSummary,
  initialTab = "cards",
  matchRecords,
  matchRecordsStatus,
  ownerUserId,
  profile,
  onAction,
  onAwardXp,
  onDeleteMatch,
  onEditMatch,
  onResumeMatch,
  onStartRematch,
  onFilter,
  clips,
  soundEnabled
}: {
  activeFilter: string;
  clipsVersion: number;
  currentMatch: MatchState;
  hasActiveLiveMatch?: boolean;
  liveMatchSummary?: string;
  initialTab?: "cards" | "career" | "clips";
  matchRecords: MatchRecord[];
  matchRecordsStatus: string;
  ownerUserId?: string;
  profile: UserProfile;
  onAction: (message: string) => void;
  onAwardXp: (id: string, reward: EngagementReward) => Promise<boolean>;
  onDeleteMatch: (recordId: string) => Promise<void>;
  onEditMatch: (
    recordId: string,
    patch: { players: [string, string]; finalScore: string; createdAt: string; winner?: string }
  ) => Promise<void>;
  onResumeMatch?: () => void;
  onStartRematch?: (opponentName: string) => void;
  onFilter: (filter: string) => void;
  clips: HighlightClip[];
  soundEnabled: boolean;
}) {
  const [displayMode, setDisplayMode] = useState<"cards" | "career" | "clips">(initialTab);
  useEffect(() => {
    setDisplayMode(initialTab);
  }, [initialTab]);
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    playerA: string;
    playerB: string;
    finalScore: string;
    winnerSide: "0" | "1" | "none";
    dateIso: string;
  } | null>(null);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);
  const [selectedClip, setSelectedClip] = useState<HighlightClip | null>(null);
  const [shareCard, setShareCard] = useState("");
  const [theme, setTheme] = useState<"atp" | "classic" | "neon" | "retro" | "cyberpunk" | "vintage">("atp");
  const [ratio, setRatio] = useState<PosterAspectRatio>("1:1");
  const [player1Photo, setPlayer1Photo] = useState<string>("");
  const [player2Photo, setPlayer2Photo] = useState<string>("");
  const [showStats, setShowStats] = useState(true);
  const [showSets, setShowSets] = useState(true);
  const [showCourt, setShowCourt] = useState(true);
  const [commentaryStyle, setCommentaryStyle] = useState<"none" | "dramatic" | "professional" | "cocky" | "epic">("professional");
  const [sticker, setSticker] = useState<"none" | "winner" | "ace" | "matchpoint" | "unbeatable">("none");
  const [isAnimated, setIsAnimated] = useState(true);
  const [selectedShareMatchId, setSelectedShareMatchId] = useState<string>(() => matchRecords[0]?.id ?? "__draft__");

  function handlePosterPhotoUpload(slot: 1 | 2, file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) {
      onAction("Please choose an image under 12 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      if (slot === 1) setPlayer1Photo(dataUrl);
      else setPlayer2Photo(dataUrl);
      onAction(`Player ${slot} photo added to poster`);
    };
    reader.readAsDataURL(file);
  }

  function buildPosterCommentary(targetRecord: MatchRecord): string {
    if (!commentaryStyle || commentaryStyle === "none") return "";
    const winnerName = targetRecord.winner ? targetRecord.winner : targetRecord.players[0];
    const opponentName = targetRecord.players[0] === winnerName ? targetRecord.players[1] : targetRecord.players[0];
    const acesCount = (targetRecord.stats?.aces?.[0] || 0) + (targetRecord.stats?.aces?.[1] || 0);
    const winnersCount = (targetRecord.stats?.winners?.[0] || 0) + (targetRecord.stats?.winners?.[1] || 0);
    if (commentaryStyle === "professional") {
      return winnersCount > 0
        ? `${winnerName} controlled the baseline with ${winnersCount} winners to seal the match over ${opponentName}.`
        : `${winnerName} stayed solid from the baseline to seal the match over ${opponentName}.`;
    }
    if (commentaryStyle === "dramatic") {
      return `Under clutch pressure, ${winnerName} closed out a thrilling battle against ${opponentName}.`;
    }
    if (commentaryStyle === "cocky") {
      return `Baseline clinic — ${winnerName} dictated the pace from start to finish against ${opponentName}.`;
    }
    return acesCount > 0
      ? `Written in the stars: ${winnerName} fired ${acesCount} aces to claim the win.`
      : `Written in the stars: ${winnerName} claimed a statement win over ${opponentName}.`;
  }

  useEffect(() => {
    if (matchRecords.length > 0) {
      if (selectedShareMatchId === "__draft__" || !matchRecords.some((r) => r.id === selectedShareMatchId)) {
        setSelectedShareMatchId(matchRecords[0].id);
      }
    } else {
      setSelectedShareMatchId("__draft__");
    }
  }, [matchRecords, selectedShareMatchId]);

  const draftPreview = useMemo(
    () =>
      hasActiveLiveMatch
        ? createUnsavedMatchPreview(currentMatch)
        : createUnsavedMatchPreview(createMatch([profile.name || "Player", "Opponent"])),
    [hasActiveLiveMatch, currentMatch, profile.name]
  );
  const shareRecord = useMemo(
    () => matchRecords.find((r) => r.id === selectedShareMatchId) ?? matchRecords[0] ?? draftPreview,
    [matchRecords, selectedShareMatchId, draftPreview]
  );

  useEffect(() => {
    if (!shareCard) return;
    let cancelled = false;
    (async () => {
      if (theme === "atp") {
        const png = await renderAtpMatchPosterPng(profile, shareRecord, {
          ratio,
          player1Photo: player1Photo || (shareRecord.players[0] === profile.name ? profile.photoDataUrl : undefined),
          player2Photo: player2Photo || undefined,
          showStats,
          showSets,
          commentaryText: buildPosterCommentary(shareRecord),
          sticker
        });
        if (!cancelled) setShareCard(png);
      } else {
        const svgRatio: "1:1" | "9:16" = ratio === "9:16" ? "9:16" : "1:1";
        const card = createShareCardSvg(profile, shareRecord, theme, svgRatio, {
          showStats,
          showSets,
          showCourt,
          commentaryStyle,
          sticker,
          isAnimated
        });
        if (!cancelled) setShareCard(card);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareRecord, profile, theme, ratio, player1Photo, player2Photo, showStats, showSets, showCourt, commentaryStyle, sticker, isAnimated]);

  async function generateShareCard(recordOverride?: MatchRecord) {
    const targetRecord = recordOverride ?? shareRecord;
    if (recordOverride) {
      setSelectedShareMatchId(recordOverride.id);
    }
    if (theme === "atp") {
      const png = await renderAtpMatchPosterPng(profile, targetRecord, {
        ratio,
        player1Photo: player1Photo || (targetRecord.players[0] === profile.name ? profile.photoDataUrl : undefined),
        player2Photo: player2Photo || undefined,
        showStats,
        showSets,
        commentaryText: buildPosterCommentary(targetRecord),
        sticker
      });
      setShareCard(png);
    } else {
      const svgRatio: "1:1" | "9:16" = ratio === "9:16" ? "9:16" : "1:1";
      const card = createShareCardSvg(profile, targetRecord, theme, svgRatio, {
        showStats,
        showSets,
        showCourt,
        commentaryStyle,
        sticker,
        isAnimated
      });
      setShareCard(card);
    }
    onAction("Share card generated");
    onAwardXp(`share-card:${targetRecord.id}`, createEngagementReward("shareCard", 30, "Created match card"));
  }

  async function downloadGeneratedCard() {
    if (!shareCard) return;
    const pngUrl = await convertCardDataUrlToPng(shareCard);
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `acetrack-${theme}-${ratio.replace(":", "x")}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onAction("PNG poster downloaded");
  }

  function startEditRecord(record: MatchRecord) {
    setEditingRecordId(record.id);
    setExpandedRecordId(record.id);
    const winnerSide: "0" | "1" | "none" =
      record.winner === record.players[0] ? "0" : record.winner === record.players[1] ? "1" : "none";
    setEditDraft({
      playerA: record.players[0],
      playerB: record.players[1],
      finalScore: record.finalScore,
      winnerSide,
      dateIso: record.createdAt.slice(0, 10)
    });
  }

  async function saveEditRecord(record: MatchRecord) {
    if (!editDraft) return;
    const pA = editDraft.playerA.trim() || record.players[0];
    const pB = editDraft.playerB.trim() || record.players[1];
    const winner =
      editDraft.winnerSide === "0" ? pA : editDraft.winnerSide === "1" ? pB : "";
    const parsedDate = editDraft.dateIso ? new Date(`${editDraft.dateIso}T12:00:00`) : undefined;
    const createdAt =
      parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : record.createdAt;
    await onEditMatch(record.id, {
      players: [pA, pB],
      finalScore: editDraft.finalScore.trim() || record.finalScore,
      createdAt,
      winner
    });
    setEditingRecordId(null);
    setEditDraft(null);
  }

  async function shareGeneratedCard() {
    await shareMatchCard(shareCard, onAction);
    await onAwardXp(`share-post:${shareRecord.id}`, createEngagementReward("sharePost", 40, "Shared match card"));
  }

  const matchFilterOptions = useMemo(() => {
    if (displayMode === "cards") {
      return getMatchFilterOptions(matchRecords);
    } else {
      const options = [
        { id: "All", label: "All" },
        { id: "Ace", label: "Aces" },
        { id: "Rally", label: "Rallies" },
        { id: "Winner", label: "Winners" },
        { id: "Match Point", label: "Match Points" }
      ];
      return options.map((option) => ({
        ...option,
        count: clips.filter((c) => option.id === "All" || c.tag === option.id).length
      }));
    }
  }, [displayMode, matchRecords, clips]);

  const currentFilter = matchFilterOptions.some((option) => option.id === activeFilter) ? activeFilter : "All";

  const filteredRecords = useMemo(() => {
    return matchRecords.filter((record) => recordMatchesFilter(record, currentFilter));
  }, [currentFilter, matchRecords]);

  const filteredClips = useMemo(() => {
    return clips.filter((c) => currentFilter === "All" || c.tag === currentFilter);
  }, [currentFilter, clips]);

  return (
    <section className="screen content highlights-screen">
      <header className="simple-header">
        <h1>Highlights & Cards</h1>
        <p>Saved matches, shareable posters, and points highlights.</p>
      </header>

      <div className="highlights-main-content">
        {hasActiveLiveMatch && onResumeMatch && (
          <article className="resume-live-banner" role="region" aria-label="Match in progress">
            <div className="resume-live-copy">
              <p className="eyebrow"><span className="status-dot" /> Match in progress</p>
              <strong>{liveMatchSummary || "Match in progress"}</strong>
            </div>
            <div className="resume-live-actions">
              <button type="button" className="hero-action compact" onClick={onResumeMatch}>
                <Play size={16} /> Resume Match
              </button>
            </div>
          </article>
        )}

        <div className="tabs highlights-tabs">
          <button className={displayMode === "cards" ? "active" : ""} onClick={() => { setDisplayMode("cards"); onFilter("All"); setShareCard(""); }}>
            Match Cards
          </button>
          <button className={displayMode === "career" ? "active" : ""} onClick={() => { setDisplayMode("career"); setShareCard(""); }}>
            Career & H2H
          </button>
          <button className={displayMode === "clips" ? "active" : ""} onClick={() => { setDisplayMode("clips"); onFilter("All"); setShareCard(""); }}>
            Replay Clips {clips.length > 0 && <span className="badge">{clips.length}</span>}
          </button>
        </div>

        {displayMode === "career" && (
          <CareerAnalyticsPanel
            matchRecords={matchRecords}
            ownerUserId={ownerUserId}
            yourName={profile.name}
            onStartRematch={onStartRematch}
          />
        )}

        {displayMode === "cards" && !shareCard && (
          <article className="feature-card match-card-hero">
            <div className="match-card-hero-copy">
              <p className="eyebrow">Share your match</p>
              <h2>Create a match card.</h2>
              <p>
                {matchRecords.length > 0 || shareRecord.finalScore !== "In progress"
                  ? `${shareRecord.players[0]} vs ${shareRecord.players[1]} · ${shareRecord.finalScore}`
                  : "Score and save a match first, or preview a draft from the current board."}
              </p>
            </div>
            {matchRecords.length > 0 && (
              <label className="share-match-picker-label">
                <span>Match to feature</span>
                <select
                  aria-label="Select saved match for share card"
                  value={selectedShareMatchId}
                  onChange={(e) => setSelectedShareMatchId(e.target.value)}
                >
                  {matchRecords.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.players[0]} vs {rec.players[1]} · {rec.finalScore} ({formatMatchDate(rec.createdAt)})
                    </option>
                  ))}
                  {hasActiveLiveMatch && (
                    <option value="__draft__">
                      Live board: {currentMatch.players[0]} vs {currentMatch.players[1]}
                    </option>
                  )}
                </select>
              </label>
            )}
            <div className="share-preview match-card-hero-preview">
              <div className="share-preview-side">
                <Portrait
                  className={profile.portrait}
                  initials={getInitials(shareRecord.players[0])}
                  photoDataUrl={player1Photo || (shareRecord.players[0] === profile.name ? profile.photoDataUrl : undefined)}
                />
                <strong>{shareRecord.players[0]}</strong>
              </div>
              <span>vs</span>
              <div className="share-preview-side">
                <Portrait
                  className={opponent.portrait}
                  initials={getInitials(shareRecord.players[1])}
                  photoDataUrl={player2Photo || undefined}
                />
                <strong>{shareRecord.players[1]}</strong>
              </div>
            </div>
            <button className="match-card-hero-button" onClick={() => generateShareCard()}>Generate Share Card <ArrowRight size={17} /></button>
          </article>
        )}

        {shareCard && displayMode === "cards" && (
          <article className="generated-share-card">
            <div className="section-row">
              <h2>Customize share card</h2>
              <button className="text-button" onClick={() => setShareCard("")}>Close</button>
            </div>

            {matchRecords.length > 0 && (
              <label className="share-match-picker-label">
                <span>Match to feature</span>
                <select
                  aria-label="Select saved match for share card"
                  value={selectedShareMatchId}
                  onChange={(e) => setSelectedShareMatchId(e.target.value)}
                >
                  {matchRecords.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.players[0]} vs {rec.players[1]} · {rec.finalScore} ({formatMatchDate(rec.createdAt)})
                    </option>
                  ))}
                  {hasActiveLiveMatch && (
                    <option value="__draft__">
                      Live board: {currentMatch.players[0]} vs {currentMatch.players[1]}
                    </option>
                  )}
                </select>
              </label>
            )}

            <div className="share-card-customizer">
              <div className="customizer-group">
                <span className="group-label">Theme:</span>
                <div className="pill-buttons">
                  <button className={theme === "atp" ? "active" : ""} onClick={() => setTheme("atp")}>Pro Broadcast</button>
                  <button className={theme === "classic" ? "active" : ""} onClick={() => setTheme("classic")}>Classic</button>
                  <button className={theme === "neon" ? "active" : ""} onClick={() => setTheme("neon")}>Neon</button>
                  <button className={theme === "retro" ? "active" : ""} onClick={() => setTheme("retro")}>Retro</button>
                  <button className={theme === "cyberpunk" ? "active" : ""} onClick={() => setTheme("cyberpunk")}>Cyberpunk</button>
                  <button className={theme === "vintage" ? "active" : ""} onClick={() => setTheme("vintage")}>Vintage</button>
                </div>
              </div>
              {theme === "atp" && (
                <div className="customizer-group">
                  <span className="group-label">Player Photos:</span>
                  <div className="pill-buttons">
                    <label className="ghost-button" style={{ cursor: "pointer", padding: "6px 12px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <Camera size={14} /> {shareRecord.players[0].split(" ")[0]} Photo
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => handlePosterPhotoUpload(1, e.target.files?.[0])}
                      />
                    </label>
                    <label className="ghost-button" style={{ cursor: "pointer", padding: "6px 12px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <Camera size={14} /> {shareRecord.players[1].split(" ")[0]} Photo
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => handlePosterPhotoUpload(2, e.target.files?.[0])}
                      />
                    </label>
                    {(player1Photo || player2Photo) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlayer1Photo("");
                          setPlayer2Photo("");
                        }}
                      >
                        Reset Photos
                      </button>
                    )}
                  </div>
                </div>
              )}
              <div className="customizer-group">
                <span className="group-label">Size:</span>
                <div className="pill-buttons">
                  <button className={ratio === "1:1" ? "active" : ""} onClick={() => setRatio("1:1")}>1:1 Post</button>
                  <button className={ratio === "9:16" ? "active" : ""} onClick={() => setRatio("9:16")}>9:16 Story</button>
                  {theme === "atp" && (
                    <button className={ratio === "16:9" ? "active" : ""} onClick={() => setRatio("16:9")}>16:9 Wide</button>
                  )}
                </div>
              </div>
              <details className="simple-more share-more-options">
                <summary>
                  <span>More card options</span>
                  <small>Stats shown, coach caption, badge sticker, animation</small>
                </summary>
                <div className="simple-more-body">
                  <div className="customizer-group">
                    <span className="group-label">Analytics:</span>
                    <div className="pill-buttons">
                      <button className={showSets ? "active" : ""} onClick={() => setShowSets(!showSets)}>Set Scores</button>
                      <button className={showStats ? "active" : ""} onClick={() => setShowStats(!showStats)}>Match Stats</button>
                      <button className={showCourt ? "active" : ""} onClick={() => setShowCourt(!showCourt)}>Shot Tracker</button>
                    </div>
                  </div>
                  <div className="customizer-group">
                    <span className="group-label">Coach Caption:</span>
                    <div className="pill-buttons">
                      <button className={commentaryStyle === "none" ? "active" : ""} onClick={() => setCommentaryStyle("none")}>None</button>
                      <button className={commentaryStyle === "professional" ? "active" : ""} onClick={() => setCommentaryStyle("professional")}>Pro Coach</button>
                      <button className={commentaryStyle === "dramatic" ? "active" : ""} onClick={() => setCommentaryStyle("dramatic")}>Dramatic</button>
                      <button className={commentaryStyle === "cocky" ? "active" : ""} onClick={() => setCommentaryStyle("cocky")}>Cocky</button>
                      <button className={commentaryStyle === "epic" ? "active" : ""} onClick={() => setCommentaryStyle("epic")}>Epic</button>
                    </div>
                  </div>
                  <div className="customizer-group">
                    <span className="group-label">Badge Sticker:</span>
                    <div className="pill-buttons">
                      <button className={sticker === "none" ? "active" : ""} onClick={() => setSticker("none")}>None</button>
                      <button className={sticker === "winner" ? "active" : ""} onClick={() => setSticker("winner")}>Champion</button>
                      <button className={sticker === "ace" ? "active" : ""} onClick={() => setSticker("ace")}>Ace King</button>
                      <button className={sticker === "matchpoint" ? "active" : ""} onClick={() => setSticker("matchpoint")}>Match Point</button>
                      <button className={sticker === "unbeatable" ? "active" : ""} onClick={() => setSticker("unbeatable")}>Unbeatable</button>
                    </div>
                  </div>
                  <div className="customizer-group">
                    <span className="group-label">Animations:</span>
                    <div className="pill-buttons">
                      <button className={isAnimated ? "active" : ""} onClick={() => setIsAnimated(true)}>Enabled</button>
                      <button className={!isAnimated ? "active" : ""} onClick={() => setIsAnimated(false)}>Disabled</button>
                    </div>
                  </div>
                </div>
              </details>
            </div>

            <div className={`share-img-preview ${ratio === '9:16' ? 'is-story' : ''}`}>
              <img alt="Generated AceTrack match share card" src={shareCard} />
            </div>
            
            <div className="button-pair">
              <button type="button" className="ghost-button" onClick={downloadGeneratedCard}>
                <Download size={18} /> Download PNG
              </button>
              <button className="hero-action compact" onClick={shareGeneratedCard}>
                <Share2 size={18} /> Share Card
              </button>
            </div>
          </article>
        )}

        {displayMode !== "career" && (
          <>
            <div className="section-row">
              <h2>{displayMode === "cards" ? "Saved Matches" : "Points Replays"}</h2>
              <button className="text-button" onClick={() => onAction(displayMode === "cards" ? matchRecordsStatus : `${clips.length} highlight clips saved`)}>Status</button>
            </div>

        <div className="filter-row">
          {matchFilterOptions.map((filter) => (
            <button className={filter.id === currentFilter ? "active" : ""} key={filter.id} onClick={() => onFilter(filter.id)}>
              {filter.label}<span>{filter.count}</span>
            </button>
          ))}
        </div>

        {displayMode === "cards" ? (
          <div className="highlight-grid">
            {filteredRecords.map((record) => {
              const isExpanded = expandedRecordId === record.id;
              const isEditingThis = editingRecordId === record.id && editDraft !== null;
              const isDeletingThis = deletingRecordId === record.id;
              const isCompleted =
                record.status === "completed" ||
                Boolean(record.winner) ||
                (record.finalScore !== "In progress" && record.finalScore !== "");
              const displayScore =
                record.finalScore === "In progress" ? "0-0 · Completed" : record.finalScore;

              return (
                <article className="highlight-card real-match-card" key={record.id}>
                  <div className="match-card-header-tap" onClick={() => setExpandedRecordId(isExpanded ? null : record.id)}>
                    <div className="thumb lime compact-match-thumb">
                      <span><Trophy size={15} /> {record.durationLabel}</span>
                      <b>{isCompleted ? "Completed" : "Saved"}</b>
                    </div>
                    <div className="match-card-core-info">
                      <h3>{record.players[0]} vs {record.players[1]}</h3>
                      <p>
                        {displayScore}
                        {record.winner ? ` · ${record.winner} won` : ""} · {formatMatchDate(record.createdAt)}
                      </p>
                      <span className="expand-hint">{isExpanded ? "Hide details ▲" : "Details, edit or share ▼"}</span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="match-card-expansion">
                      {isEditingThis && editDraft ? (
                        <form
                          className="match-edit-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void saveEditRecord(record);
                          }}
                        >
                          <h4>Edit saved match</h4>
                          <div className="match-edit-grid">
                            <label>
                              <span>Player 1</span>
                              <input
                                aria-label="Edit Player 1 name"
                                value={editDraft.playerA}
                                onChange={(e) => setEditDraft({ ...editDraft, playerA: e.target.value })}
                              />
                            </label>
                            <label>
                              <span>Player 2</span>
                              <input
                                aria-label="Edit Player 2 name"
                                value={editDraft.playerB}
                                onChange={(e) => setEditDraft({ ...editDraft, playerB: e.target.value })}
                              />
                            </label>
                            <label>
                              <span>Score</span>
                              <input
                                aria-label="Edit match score"
                                value={editDraft.finalScore}
                                onChange={(e) => setEditDraft({ ...editDraft, finalScore: e.target.value })}
                              />
                            </label>
                            <label>
                              <span>Date</span>
                              <input
                                aria-label="Edit match date"
                                type="date"
                                value={editDraft.dateIso}
                                onChange={(e) => setEditDraft({ ...editDraft, dateIso: e.target.value })}
                              />
                            </label>
                            <label className="full-col">
                              <span>Winner</span>
                              <select
                                aria-label="Edit match winner"
                                value={editDraft.winnerSide}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    winnerSide: e.target.value as "0" | "1" | "none"
                                  })
                                }
                              >
                                <option value="0">{editDraft.playerA.trim() || record.players[0]}</option>
                                <option value="1">{editDraft.playerB.trim() || record.players[1]}</option>
                                <option value="none">No winner / Draw</option>
                              </select>
                            </label>
                          </div>
                          <div className="match-edit-actions">
                            <button type="submit" className="hero-action compact">
                              <Check size={16} /> Save Changes
                            </button>
                            <button
                              type="button"
                              className="ghost-button"
                              onClick={() => {
                                setEditingRecordId(null);
                                setEditDraft(null);
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <SetTable playerNames={record.players} profile={profile} sets={record.sets} full title="Set scores" />
                          {record.scoringState.history.length >= 2 && (
                            <MomentumChart history={record.scoringState.history} finalState={record.scoringState} />
                          )}
                        </>
                      )}

                      {isDeletingThis ? (
                        <div className="match-delete-confirm" role="alertdialog" aria-label="Confirm delete match">
                          <p>Delete <strong>{record.players[0]} vs {record.players[1]}</strong> permanently?</p>
                          <div className="match-edit-actions">
                            <button
                              type="button"
                              className="hero-action compact danger-cta"
                              onClick={() => {
                                setDeletingRecordId(null);
                                void onDeleteMatch(record.id);
                              }}
                            >
                              <Trash2 size={15} /> Confirm Delete
                            </button>
                            <button type="button" className="ghost-button" onClick={() => setDeletingRecordId(null)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="expansion-actions">
                          <button className="hero-action compact" onClick={() => generateShareCard(record)}>
                            <Share2 size={16} /> Customize Poster
                          </button>
                          <button type="button" className="ghost-button" onClick={() => startEditRecord(record)}>
                            <Edit3 size={15} /> Edit
                          </button>
                          <button
                            type="button"
                            className="ghost-button danger-text"
                            onClick={() => setDeletingRecordId(record.id)}
                          >
                            <Trash2 size={15} /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {!filteredRecords.length && (
              <EmptyState
                icon={Video}
                message={matchRecordsStatus}
                title="No saved matches yet"
              />
            )}
          </div>
        ) : (
          <div className="clips-tab-sections">
            <CameraClipsSection clipsVersion={clipsVersion} onAction={onAction} />

            <div className="section-row">
              <h2>Animated point replays (illustrative)</h2>
            </div>
            <div className="highlight-grid clips-grid">
            {filteredClips.map((clip) => (
              <article className="highlight-card clip-card" key={clip.id} onClick={() => setSelectedClip(clip)}>
                <div className="thumb clip-thumb">
                  <svg viewBox="0 0 120 60" className="mini-court-preview">
                    <rect x="5" y="5" width="110" height="50" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
                    <line x1="60" y1="5" x2="60" y2="55" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
                    <path
                      d={`M ${clip.trajectory.startX / 2.6},${clip.trajectory.startY / 2.6} Q ${(clip.trajectory.startX + clip.trajectory.endX)/5.2},${Math.min(clip.trajectory.startY, clip.trajectory.endY)/2.6 - 10} ${clip.trajectory.endX / 2.6},${clip.trajectory.endY / 2.6}`}
                      fill="none"
                      stroke="#cdea5f"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span className="clip-play-badge"><Play size={12} fill="#1e2b11" /> {clip.duration}</span>
                </div>
                <div className="clip-card-info">
                  <span className="clip-tag">{clip.tag}</span>
                  <h3>{clip.title}</h3>
                  <p>{clip.pointInfo} · {formatMatchDate(clip.createdAt)}</p>
                </div>
              </article>
            ))}
            {!filteredClips.length && (
              <EmptyState
                icon={Camera}
                message="Clip moments during live matches (Aces or Winners) to see them here."
                title="No animated replays yet"
              />
            )}
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {selectedClip && (
        <HighlightVideoSimulator
          clip={selectedClip}
          onClose={() => setSelectedClip(null)}
          soundEnabled={soundEnabled}
        />
      )}
    </section>
  );
}

function SocialScreen({
  activeTab,
  appUser,
  highlightedOpenMatchId,
  profile,
  onAction,
  onAwardXp,
  onClearHighlight,
  onStartChallenge,
  onSocialChanged,
  onTab
}: {
  activeTab: string;
  appUser?: AppUser;
  highlightedOpenMatchId?: string;
  profile: UserProfile;
  onAction: (message: string) => void;
  onAwardXp: (id: string, reward: EngagementReward) => Promise<boolean>;
  onClearHighlight?: () => void;
  onStartChallenge: (playerName: string, playerId?: string) => void;
  onSocialChanged: () => void;
  onTab: (tab: string) => void;
}) {
  const [nearbyStatus, setNearbyStatus] = useState("Share GPS to find friends nearby");
  const [nearbyList, setNearbyList] = useState<NearbyPlayer[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [sentFriendRequests, setSentFriendRequests] = useState<FriendRequest[]>([]);
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [friendMessages, setFriendMessages] = useState<Record<string, SocialMessage[]>>({});
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});
  const [selectedFriendProfile, setSelectedFriendProfile] = useState<{ friendship: Friendship; profile: SocialProfileSnapshot; userId: string } | undefined>();
  const [socialActions, setSocialActions] = useState<SocialAction[]>([]);
  const [socialStatus, setSocialStatus] = useState("Connect with real players nearby.");
  const [friendSearchQuery, setFriendSearchQuery] = useState("");
  const [friendSearchResults, setFriendSearchResults] = useState<FriendSearchResult[]>([]);
  const [friendSearchStatus, setFriendSearchStatus] = useState("Search real AceTrack players by name.");
  const [isSearchingFriends, setIsSearchingFriends] = useState(false);
  const [directorySyncStatus, setDirectorySyncStatus] = useState("");
  const [isSyncingDirectory, setIsSyncingDirectory] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsAlwaysOn, setGpsAlwaysOn] = usePersistentState("acetrack:gps-always-on", false);
  const [radiusKm, setRadiusKm] = usePersistentState("acetrack:gps-radius-km", 15);
  const [courtOrigin, setCourtOrigin] = useState<GpsPoint | undefined>();
  const [tennisCourts, setTennisCourts] = useState<TennisCourt[]>([]);
  const [courtStatus, setCourtStatus] = useState("Use GPS or type a city to find real tennis courts & clubs.");
  const [isLoadingCourts, setIsLoadingCourts] = useState(false);
  const [courtCityQuery, setCourtCityQuery] = useState(() => profile.location || "");
  const [courtKind, setCourtKind] = useState<CourtKind>("all");
  const [topRatedOnly, setTopRatedOnly] = useState(false);
  const [courtVotes, setCourtVotes] = useState<Record<string, CourtVoteRecord>>(() => loadCourtVotes());
  const [courtCheckIns, setCourtCheckIns] = useState<Record<string, CourtCheckIn[]>>(() => loadCourtCheckIns());
  const [openMatches, setOpenMatches] = useState<OpenMatch[]>([]);
  const [flexLadders, setFlexLadders] = useState<FlexLadder[]>([]);
  const [openMatchPrefill, setOpenMatchPrefill] = useState<OpenMatchPrefill | undefined>();
  const [locationContext, setLocationContext] = useState<LocationContext | undefined>();
  const [courtDirections, setCourtDirections] = useState<Record<string, CourtDirections>>({});
  const [loadingDirectionsId, setLoadingDirectionsId] = useState<string | undefined>();
  const directorySyncPromiseRef = useRef<Promise<void> | undefined>(undefined);
  const directorySyncStartedRef = useRef(false);
  const lastCourtLookupRef = useRef("");
  const currentUserId = appUser?.id;
  const canSyncDirectory = appUser?.email?.toLowerCase() === ADMIN_EMAIL;

  useEffect(() => {
    let active = true;
    const unsubs: Array<() => void> = [];
    Promise.all([
      subscribeToOpenMatches((items) => {
        if (active) setOpenMatches(items);
      }),
      subscribeToCourtVotes(currentUserId, (cloudVotes) => {
        if (active && Object.keys(cloudVotes).length > 0) {
          setCourtVotes((local) => ({ ...local, ...cloudVotes }));
        }
      }),
      subscribeToCourtCheckIns((grouped) => {
        if (active) setCourtCheckIns(grouped);
      }),
      subscribeToFlexLadders((items) => {
        if (active) setFlexLadders(items);
      })
    ])
      .then((fns) => {
        if (!active) {
          fns.forEach((fn) => fn());
          return;
        }
        unsubs.push(...fns);
      })
      .catch(() => {
        listOpenMatches().then((items) => active && setOpenMatches(items)).catch(() => undefined);
      });

    return () => {
      active = false;
      unsubs.forEach((fn) => fn());
    };
  }, [currentUserId]);

  useEffect(() => {
    setNearbyList((current) => rankNearbyPlayers(current));
  }, [radiusKm]);

  useEffect(() => {
    if (!canSyncDirectory || directorySyncStartedRef.current) return;
    directorySyncStartedRef.current = true;
    syncPlayerDirectory(false);
  }, [canSyncDirectory]);

  useEffect(() => {
    if (!currentUserId) {
      setFriendRequests([]);
      setSentFriendRequests([]);
      setFriends([]);
      setFriendMessages({});
      setMessageDrafts({});
      setSelectedFriendProfile(undefined);
      setSocialActions([]);
      setSocialStatus("Sign in to add friends and send challenges.");
      return;
    }

    let isActive = true;
    const unsubscribers: Array<() => void> = [];
    setSocialStatus("Connecting live social activity...");

    Promise.all([
      subscribeToFriendRequests(currentUserId, "incoming", (requests) => {
        if (!isActive) return;
        setFriendRequests(requests);
      }, (error) => {
        if (isActive) setSocialStatus(getSocialErrorMessage(error));
      }),
      subscribeToFriendRequests(currentUserId, "sent", (requests) => {
        if (!isActive) return;
        setSentFriendRequests(requests);
      }, (error) => {
        if (isActive) setSocialStatus(getSocialErrorMessage(error));
      }),
      subscribeToFriendships(currentUserId, (friendships) => {
        if (!isActive) return;
        setFriends(friendships);
        setSocialStatus(friendships.length ? `${friendships.length} friend${friendships.length === 1 ? "" : "s"} connected` : "No friends yet. Add real players from Nearby.");
      }, (error) => {
        if (isActive) setSocialStatus(getSocialErrorMessage(error));
      }),
      subscribeToIncomingSocialActions(currentUserId, (actions) => {
        if (!isActive) return;
        setSocialActions(actions);
      }, (error) => {
        if (isActive) setSocialStatus(getSocialErrorMessage(error));
      })
    ])
      .then((nextUnsubscribers) => {
        if (!isActive) {
          nextUnsubscribers.forEach((unsubscribe) => unsubscribe());
          return;
        }

        unsubscribers.push(...nextUnsubscribers);
      })
      .catch((error) => {
        if (isActive) setSocialStatus(getSocialErrorMessage(error));
      });

    return () => {
      isActive = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId || !friends.length) {
      setFriendMessages({});
      return;
    }

    let isActive = true;
    const unsubscribers: Array<() => void> = [];
    const activeFriendIds = new Set(friends.map((friendship) => friendship.id));
    setFriendMessages((current) => Object.fromEntries(Object.entries(current).filter(([friendshipId]) => activeFriendIds.has(friendshipId))));

    Promise.all(friends.map((friendship) => subscribeToFriendMessages(friendship.id, currentUserId, (messages) => {
      if (!isActive) return;
      setFriendMessages((current) => ({ ...current, [friendship.id]: messages }));
    }, (error) => {
      if (isActive) setSocialStatus(getSocialErrorMessage(error));
    })))
      .then((nextUnsubscribers) => {
        if (!isActive) {
          nextUnsubscribers.forEach((unsubscribe) => unsubscribe());
          return;
        }

        unsubscribers.push(...nextUnsubscribers);
      })
      .catch((error) => {
        if (isActive) setSocialStatus(getSocialErrorMessage(error));
      });

    return () => {
      isActive = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [currentUserId, friends]);

  useEffect(() => {
    if (!gpsAlwaysOn || activeTab !== "Nearby" || !navigator.geolocation) return;

    setNearbyStatus("GPS is on. Updating nearby players...");
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        syncNearbyPosition(position, false);
      },
      (error) => {
        setNearbyStatus(getLocationErrorMessage(error));
        setGpsAlwaysOn(false);
      },
      { enableHighAccuracy: true, maximumAge: 60000, timeout: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeTab, appUser, gpsAlwaysOn, profile, setGpsAlwaysOn]);

  useEffect(() => {
    if (!currentUserId || !courtOrigin) return;

    let isActive = true;
    let unsubscribe: () => void = () => undefined;
    subscribeToPlayerLocations((locations) => {
      if (!isActive) return;
      const livePlayers = rankNearbyPlayers(toNearbyPlayers(locations, courtOrigin, currentUserId));
      setNearbyList(livePlayers);
      setNearbyStatus(livePlayers.length ? `${livePlayers.length} live players found nearby` : "GPS is on. Waiting for friends nearby");
    }, (error) => {
      if (isActive) setNearbyStatus(getSocialErrorMessage(error));
    })
      .then((nextUnsubscribe) => {
        if (!isActive) {
          nextUnsubscribe();
          return;
        }

        unsubscribe = nextUnsubscribe;
      })
      .catch((error) => {
        if (isActive) setNearbyStatus(getSocialErrorMessage(error));
      });

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [courtOrigin, currentUserId]);

  async function syncNearbyPosition(position: GeolocationPosition, announce: boolean) {
    const activeUser = appUser ?? await getCurrentAppUser();
    if (activeUser.mode !== "firebase") {
      throw new Error("Sign in to share GPS with nearby players.");
    }

    const gpsPoint = toGpsPoint(position.coords);
    setCourtOrigin(gpsPoint);
    await savePlayerLocation(activeUser.id, profile, position.coords);
    const liveLocations = await listPlayerLocations();
    const livePlayers = toNearbyPlayers(liveLocations, position.coords, activeUser.id);
    const combined = rankNearbyPlayers(livePlayers);
    setNearbyList(combined);
    setNearbyStatus(livePlayers.length ? `${livePlayers.length} live players found nearby` : "GPS is on. Waiting for friends nearby");
    await refreshTennisCourts(gpsPoint, false);
    if (announce) onAction("Nearby players updated");
  }

  async function loadSocialConnections(userId = currentUserId) {
    if (!userId) return;
    setSocialStatus("Loading social activity...");
    try {
      const [requests, sentRequests, friendships, actions] = await Promise.all([
        listFriendRequests(userId),
        listSentFriendRequests(userId),
        listFriendships(userId),
        listIncomingSocialActions(userId)
      ]);
      setFriendRequests(requests);
      setSentFriendRequests(sentRequests);
      setFriends(friendships);
      setSocialActions(actions);
      await loadFriendMessageThreads(friendships, userId);
      setSocialStatus(friendships.length ? `${friendships.length} friend${friendships.length === 1 ? "" : "s"} connected` : "No friends yet. Add real players from Nearby.");
    } catch (error) {
      setSocialStatus(getSocialErrorMessage(error));
    }
  }

  async function loadFriendMessageThreads(friendships: Friendship[], userId: string) {
    if (!friendships.length) {
      setFriendMessages({});
      return;
    }

    const entries = await Promise.all(friendships.map(async (friendship) => [friendship.id, await listFriendMessages(friendship.id, userId)] as const));
    setFriendMessages(Object.fromEntries(entries));
  }

  async function refreshNearbyFromGps() {
    if (!navigator.geolocation) {
      setNearbyStatus("GPS is not available in this browser");
      return;
    }

    setIsLocating(true);
    setNearbyStatus("Requesting GPS permission...");

    try {
      const position = await getCurrentPosition();
      await syncNearbyPosition(position, true);
      setGpsAlwaysOn(true);
    } catch (error) {
      setNearbyStatus(getLocationErrorMessage(error));
    } finally {
      setIsLocating(false);
    }
  }

  async function refreshTennisCourtsFromGps() {
    if (courtOrigin) {
      await refreshTennisCourts(courtOrigin, true);
      return;
    }

    if (!navigator.geolocation) {
      setCourtStatus("GPS is not available in this browser");
      return;
    }

    setIsLoadingCourts(true);
    setCourtStatus("Requesting GPS to find tennis courts...");

    try {
      const position = await getCurrentPosition();
      const gpsPoint = toGpsPoint(position.coords);
      setCourtOrigin(gpsPoint);
      await refreshTennisCourts(gpsPoint, true);
    } catch (error) {
      setCourtStatus(getLocationErrorMessage(error));
    } finally {
      setIsLoadingCourts(false);
    }
  }

  async function refreshTennisCourts(
    origin: GpsPoint,
    force: boolean,
    kind: CourtKind = courtKind,
    cityOverride?: string
  ) {
    const lookupRadiusKm = getCourtLookupRadiusKm(radiusKm);
    const lookupKey = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(4)},${lookupRadiusKm},${kind},${cityOverride || ""}`;
    if (!force && lastCourtLookupRef.current === lookupKey) return;

    lastCourtLookupRef.current = lookupKey;
    setIsLoadingCourts(true);
    setCourtStatus(`Searching ${kind === "all" ? "indoor & outdoor courts" : kind} within ${lookupRadiusKm} km...`);

    try {
      const [result, context] = await Promise.all([
        discoverTennisCourts({
          origin,
          radiusKm: lookupRadiusKm,
          kind,
          city: cityOverride
        }),
        discoverLocationContext(origin).catch(() => undefined)
      ]);
      if (context) {
        setLocationContext(context);
        if (context.area?.label && !courtCityQuery.trim()) {
          setCourtCityQuery(context.area.city || context.area.label);
        }
      }
      setTennisCourts(result.courts);
      const label = kind === "clubs" ? "tennis club" : kind === "indoor" ? "indoor court" : kind === "outdoor" ? "outdoor court" : "tennis court";
      setCourtStatus(
        result.courts.length
          ? `${result.courts.length} ${label}${result.courts.length === 1 ? "" : "s"} found${context?.area?.label ? ` near ${context.area.label}` : ` within ${lookupRadiusKm} km`}`
          : `No ${label}s found within ${lookupRadiusKm} km`
      );
    } catch (error) {
      setCourtStatus(error instanceof Error ? error.message : "Could not load tennis courts");
    } finally {
      setIsLoadingCourts(false);
    }
  }

  async function searchCourtsByCity(city: string, kind: CourtKind = courtKind) {
    const trimmed = city.trim();
    if (!trimmed) {
      await refreshTennisCourtsFromGps();
      return;
    }

    setIsLoadingCourts(true);
    setCourtStatus(`Searching ${kind === "clubs" ? "tennis clubs" : kind === "indoor" ? "indoor courts" : kind === "outdoor" ? "outdoor courts" : "indoor & outdoor courts"} in ${trimmed}...`);
    try {
      const result = await discoverTennisCourts({
        city: trimmed,
        radiusKm: getCourtLookupRadiusKm(radiusKm),
        kind
      });
      if (result.origin) {
        setCourtOrigin(result.origin);
        const context = await discoverLocationContext(result.origin).catch(() => undefined);
        if (context) setLocationContext(context);
      }
      setTennisCourts(result.courts);
      const label = kind === "clubs" ? "tennis club" : kind === "indoor" ? "indoor court" : kind === "outdoor" ? "outdoor court" : "tennis court";
      setCourtStatus(
        result.courts.length
          ? `${result.courts.length} ${label}${result.courts.length === 1 ? "" : "s"} found in ${trimmed}`
          : `No ${label}s found in ${trimmed}`
      );
    } catch (error) {
      setCourtStatus(error instanceof Error ? error.message : "Could not search courts");
    } finally {
      setIsLoadingCourts(false);
    }
  }

  async function handleCourtKindChange(nextKind: CourtKind) {
    setCourtKind(nextKind);
    if (courtCityQuery.trim()) {
      await searchCourtsByCity(courtCityQuery, nextKind);
    } else if (courtOrigin) {
      await refreshTennisCourts(courtOrigin, true, nextKind);
    }
  }

  function handleCourtVote(courtId: string, vote: "like" | "dislike") {
    setCourtVotes((current) => {
      const next = applyCourtVote(current, courtId, vote);
      syncCourtVoteToCloud(courtId, currentUserId || "guest", next[courtId]?.userVote).catch(() => undefined);
      return next;
    });
    onAction(vote === "like" ? "Marked court as liked" : "Marked court as disliked");
  }

  function handleCourtCheckIn(court: TennisCourt, status: CourtConditionStatus) {
    const next = postCourtCheckIn({
      courtId: court.id,
      courtName: court.name,
      userId: currentUserId || "guest",
      userName: profile.name,
      status
    });
    setCourtCheckIns(next);
    const label = COURT_CONDITION_OPTIONS.find((opt) => opt.status === status)?.label || status;
    onAction(`Checked in at ${court.name}: ${label}`);
  }

  function handleHostHitFromCourt(court: TennisCourt) {
    setOpenMatchPrefill({
      courtName: court.name,
      city: locationContext?.area?.city || courtCityQuery.trim() || profile.location || "Nearby",
      environment: court.environment || "outdoor"
    });
    onTab("Hits");
    onAction(`Hosting hit at ${court.name}`);
  }

  async function handleCreateOpenMatch(input: {
    courtName: string;
    city: string;
    environment: "indoor" | "outdoor" | "both";
    dateTimeLabel: string;
    format: OpenMatchFormat;
    skillRange: string;
    spotsTotal: number;
    note?: string;
  }) {
    const created = await createOpenMatch({
      ...input,
      hostUserId: currentUserId || "guest",
      hostName: profile.name,
      hostAvatar: profile.avatar,
      hostPortrait: profile.portrait,
      hostSkillLevel: profile.skillLevel
    });
    setOpenMatches((current) => [created, ...current.filter((m) => m.id !== created.id)]);
    onAction(`Open match posted at ${created.courtName}`);
  }

  async function handleToggleJoinOpenMatch(match: OpenMatch) {
    const updated = await toggleJoinOpenMatch(match, {
      userId: currentUserId || "guest",
      name: profile.name,
      avatar: profile.avatar,
      skillLevel: profile.skillLevel
    });
    setOpenMatches((current) => current.map((m) => (m.id === updated.id ? updated : m)));
    const joined = updated.participants.some((p) => p.userId === (currentUserId || "guest"));
    onAction(joined ? `Joined ${match.courtName} hit!` : `Left ${match.courtName} hit`);
  }

  async function handleDeleteOpenMatch(matchId: string) {
    await deleteOpenMatch(matchId);
    setOpenMatches((current) => current.filter((m) => m.id !== matchId));
    onAction("Open match canceled");
  }

  async function handleShareOpenMatch(match: OpenMatch) {
    const url = `${getPublicAppOrigin()}/social?join=${encodeURIComponent(match.id)}`;
    const text = `${match.hostName} is hosting ${match.format} (${match.skillRange}) at ${match.courtName} (${match.dateTimeLabel})! Claim a spot on AceTrack: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Play tennis at ${match.courtName}`, text, url });
        onAction("Open match invite shared");
        return;
      }
      await navigator.clipboard.writeText(text);
      onAction("Open match invite copied — share with friends!");
    } catch {
      onAction("Open match invite ready");
    }
  }

  async function handleCreateFlexLadder(city: string, skillBand: string) {
    const created = await createFlexLadder({
      city,
      skillBand,
      creator: {
        userId: currentUserId || "guest",
        name: profile.name,
        avatar: profile.avatar,
        skillLevel: profile.skillLevel
      }
    });
    setFlexLadders((current) => [created, ...current.filter((l) => l.id !== created.id)]);
    onAction(`Created ${created.title}`);
  }

  async function handleToggleJoinFlexLadder(ladder: FlexLadder) {
    const updated = await toggleJoinFlexLadder(ladder, {
      userId: currentUserId || "guest",
      name: profile.name,
      avatar: profile.avatar,
      skillLevel: profile.skillLevel
    });
    setFlexLadders((current) => current.map((l) => (l.id === updated.id ? updated : l)));
    const joined = updated.members.some((m) => m.userId === (currentUserId || "guest"));
    onAction(joined ? `Joined ${ladder.title}` : `Left ${ladder.title}`);
  }

  async function shareOrInviteCourt(court: TennisCourt, mode: "invite" | "share") {
    const envLabel = court.environment === "indoor" ? "Indoor" : court.environment === "both" ? "Indoor & Outdoor" : "Outdoor";
    const ratingLabel = typeof court.rating === "number" ? ` · ★ ${court.rating.toFixed(1)}` : "";
    const text =
      mode === "invite"
        ? `${profile.name} invited you to play tennis at ${court.name} (${envLabel}${ratingLabel})! Join on AceTrack: ${inviteLink}`
        : `Checking out ${court.name} (${envLabel}${ratingLabel})${court.address ? ` — ${court.address}` : ""} on AceTrack: ${getMapsUrl(court)}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: mode === "invite" ? `Play tennis at ${court.name}` : court.name,
          text,
          url: mode === "invite" ? inviteLink : getMapsUrl(court)
        });
        onAction(mode === "invite" ? `Play invite shared for ${court.name}` : `Shared ${court.name}`);
        return;
      }
      await navigator.clipboard.writeText(text);
      onAction(mode === "invite" ? `Play invite copied — send to friends!` : `Court link copied to share!`);
    } catch {
      onAction(mode === "invite" ? "Invite ready to share" : "Court link ready");
    }
  }

  async function loadDirectionsForCourt(court: TennisCourt) {
    if (!courtOrigin || loadingDirectionsId === court.id) return;
    setLoadingDirectionsId(court.id);
    try {
      const dirs = await discoverCourtDirections(courtOrigin, { lat: court.lat, lng: court.lng });
      setCourtDirections((current) => ({ ...current, [court.id]: dirs }));
    } finally {
      setLoadingDirectionsId(undefined);
    }
  }

  const visibleNearbyPlayers = nearbyList.filter((player) => player.distanceKm <= radiusKm);
  const requestCount = friendRequests.length + sentFriendRequests.length + socialActions.length;
  const inviteLink = getFriendInviteUrl(profile, currentUserId);

  const userPoints = getPointsFromRating(profile.rating) || profile.xp || 1200;
  const userAsNearby: NearbyPlayer = {
    id: currentUserId || "you",
    avatar: profile.avatar,
    name: `${profile.name} (You)`,
    level: profile.level,
    points: userPoints,
    portrait: profile.portrait,
    rating: profile.rating,
    distance: "0 km",
    distanceKm: 0,
    distanceMiles: 0,
    streak: 3,
    rank: 1
  };

  const combinedLadderPlayers = [userAsNearby, ...nearbyList]
    .reduce<NearbyPlayer[]>((acc, player) => {
      if (acc.some((p) => p.id === player.id || (player.id === "you" && p.id === currentUserId))) return acc;
      return [...acc, player];
    }, [])
    .sort((a, b) => b.points - a.points)
    .map((player, index) => ({ ...player, rank: index + 1 }));

  const userRank = combinedLadderPlayers.find((p) => p.id === (currentUserId || "you"))?.rank || 1;

  function updateRadius(value: number) {
    setRadiusKm(Math.max(1, Math.min(250, Math.round(value) || 1)));
  }

  async function addFriend(player: NearbyPlayer) {
    try {
      const activeUser = appUser ?? await getCurrentAppUser();
      if (activeUser.mode !== "firebase") {
        onAction("Sign in to add friends across devices");
        return;
      }

      const result = await sendFriendRequest(activeUser.id, profile, player.id, nearbyPlayerToSocialProfile(player));
      setSentFriendRequests((current) => upsertFriendRequest(current, result.request));
      onAction(`Friend request sent to ${player.name}`);
      onSocialChanged();
    } catch (error) {
      onAction(getSocialErrorMessage(error));
    }
  }

  async function searchFriendByName() {
    const term = friendSearchQuery.trim();
    if (term.length < 2) {
      setFriendSearchResults([]);
      setFriendSearchStatus("Type at least 2 letters to search.");
      return;
    }

    if (!currentUserId) {
      setFriendSearchResults([]);
      setFriendSearchStatus("Sign in to search AceTrack players.");
      return;
    }

    setIsSearchingFriends(true);
    setFriendSearchStatus("Searching real AceTrack profiles...");

    try {
      if (canSyncDirectory && (!directorySyncStatus || directorySyncPromiseRef.current)) {
        await syncPlayerDirectory(false);
      }

      const directoryResults = await searchPlayerDirectoryProfiles(term, currentUserId);
      const knownResults = getKnownFriendSearchResults(term, currentUserId, friends, friendRequests, sentFriendRequests, socialActions);
      const results = mergeFriendSearchResults(directoryResults, knownResults);
      setFriendSearchResults(results);
      setFriendSearchStatus(results.length ? `${results.length} player${results.length === 1 ? "" : "s"} found` : "No AceTrack player found with that name. Send an invite link instead.");
    } catch (error) {
      setFriendSearchResults([]);
      setFriendSearchStatus(getSocialErrorMessage(error));
    } finally {
      setIsSearchingFriends(false);
    }
  }

  async function syncPlayerDirectory(announce = true) {
    if (!canSyncDirectory) return;
    if (directorySyncPromiseRef.current) {
      if (announce) setDirectorySyncStatus("Syncing profile search...");
      await directorySyncPromiseRef.current;
      return;
    }

    setIsSyncingDirectory(true);
    if (announce) setDirectorySyncStatus("Syncing profile search...");

    const syncPromise = (async () => {
      const profiles = await listUserProfiles();
      await Promise.all(profiles.map((userProfile) => publishPlayerDirectoryProfile(userProfile.userId, userProfile)));
      setDirectorySyncStatus(`${profiles.length} profile${profiles.length === 1 ? "" : "s"} searchable`);
      directorySyncStartedRef.current = true;
    })();

    directorySyncPromiseRef.current = syncPromise;

    try {
      await syncPromise;
    } catch (error) {
      setDirectorySyncStatus(getSocialErrorMessage(error));
    } finally {
      directorySyncPromiseRef.current = undefined;
      setIsSyncingDirectory(false);
    }
  }

  async function addDirectoryFriend(player: PlayerDirectoryProfile) {
    try {
      const activeUser = appUser ?? await getCurrentAppUser();
      if (activeUser.mode !== "firebase") {
        onAction("Sign in to add friends across devices");
        return;
      }

      const result = await sendFriendRequest(activeUser.id, profile, player.id, directoryProfileToSocialProfile(player));
      setSentFriendRequests((current) => upsertFriendRequest(current, result.request));
      onAction(`Friend request sent to ${player.name}`);
      onSocialChanged();
    } catch (error) {
      onAction(getSocialErrorMessage(error));
    }
  }

  async function shareInviteLink() {
    const text = `${profile.name} invited you to AceTrack. Open this link, create your profile, then search each other by name.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Join me on AceTrack", text, url: inviteLink });
        onAction("Invite shared");
        return;
      }

      await navigator.clipboard.writeText(inviteLink);
      onAction("Invite link copied");
    } catch (error) {
      console.warn("Invite share failed.", error);
      onAction("Invite link ready");
    }
  }

  async function challengePlayer(player: NearbyPlayer | SocialProfileSnapshot, playerId: string) {
    try {
      const activeUser = appUser ?? await getCurrentAppUser();
      if (activeUser.mode !== "firebase") {
        onAction("Sign in to send challenges across devices");
        return false;
      }

      const socialProfile = "distance" in player ? nearbyPlayerToSocialProfile(player) : player;
      const result = await sendSocialAction("challenge", activeUser.id, profile, playerId, socialProfile);
      let awarded = false;
      try {
        awarded = await onAwardXp(`challenge:${result.action.id}`, createEngagementReward("challenge", 15, "Sent challenge"));
      } catch (error) {
        console.warn("Challenge XP reward failed after challenge was sent.", error);
      }

      onAction(awarded ? `Challenge sent to ${player.name} · +15 Ace XP` : `Challenge sent to ${player.name}`);
      await loadSocialConnections(activeUser.id);
      onSocialChanged();
      return true;
    } catch (error) {
      onAction(getSocialErrorMessage(error));
      return false;
    }
  }

  async function challengeFriend(friendship: Friendship, friend: SocialProfileSnapshot, friendId: string) {
    const challengeSent = await challengePlayer(friend, friendId);
    if (!challengeSent) return;
    await sendFriendMessage(friendship, friend, friendId, `Challenge sent. Want to play this week?`, "challenge", false);
  }

  async function sendFriendMessage(
    friendship: Friendship,
    friend: SocialProfileSnapshot,
    friendId: string,
    fallbackBody?: string,
    kind: SocialMessage["kind"] = "message",
    clearDraft = true
  ) {
    const body = (fallbackBody ?? messageDrafts[friendship.id] ?? "").trim();
    if (!body) {
      onAction("Write a message first");
      return;
    }

    try {
      const activeUser = appUser ?? await getCurrentAppUser();
      if (activeUser.mode !== "firebase") {
        onAction("Sign in to send messages across devices");
        return;
      }

      const result = await sendSocialMessage(friendship, activeUser.id, profile, friendId, friend, body, kind);
      setFriendMessages((current) => ({
        ...current,
        [friendship.id]: [...(current[friendship.id] ?? []), result.message]
      }));
      if (clearDraft) {
        setMessageDrafts((current) => ({ ...current, [friendship.id]: "" }));
      }
      onAction(kind === "challenge" ? `Challenge message sent to ${friend.name}` : `Message sent to ${friend.name}`);
    } catch (error) {
      onAction(getSocialErrorMessage(error));
    }
  }

  async function pokePlayer(player: SocialProfileSnapshot, playerId: string) {
    const activeUser = appUser ?? await getCurrentAppUser();
    await sendSocialAction("poke", activeUser.id, profile, playerId, player);
    onAction(`Poked ${player.name}`);
    onSocialChanged();
  }

  async function acceptRequest(request: FriendRequest) {
    const result = await acceptFriendRequest(request, profile);
    setFriendRequests((current) => current.filter((item) => item.id !== request.id));
    setFriends((current) => upsertFriendship(current, result.friendship));
    onAction(`${request.fromProfile.name} added`);
    await loadSocialConnections();
    onTab("Friends");
    onSocialChanged();
  }

  async function declineRequest(request: FriendRequest) {
    await declineFriendRequest(request);
    setFriendRequests((current) => current.filter((item) => item.id !== request.id));
    onAction(`${request.fromProfile.name} declined`);
    await loadSocialConnections();
    onSocialChanged();
  }

  async function cancelSentRequest(request: FriendRequest) {
    await declineFriendRequest(request);
    setSentFriendRequests((current) => current.filter((item) => item.id !== request.id));
    onAction(`Request to ${request.toProfile.name} canceled`);
    await loadSocialConnections();
    onSocialChanged();
  }

  async function acceptAction(action: SocialAction) {
    await updateSocialActionStatus(action, "accepted");
    onAction(action.type === "challenge" ? `Challenge accepted from ${action.fromProfile.name}` : `Poke answered`);
    if (action.type === "challenge") onStartChallenge(action.fromProfile.name, action.fromUserId);
    await loadSocialConnections();
    onSocialChanged();
  }

  async function dismissAction(action: SocialAction) {
    await updateSocialActionStatus(action, "dismissed");
    onAction(`${action.type === "challenge" ? "Challenge" : "Poke"} dismissed`);
    await loadSocialConnections();
    onSocialChanged();
  }

  return (
    <section className="screen content social-screen">
      <header className="simple-header">
        <p className="eyebrow">Social</p>
        <h1>Play together. Get better.</h1>
      </header>
      <div className="tabs">
        {["Nearby", "Hits", "Friends", "Requests"].map((tab) => (
          <button className={tab === activeTab ? "active" : ""} onClick={() => onTab(tab)} key={tab}>
            {tab}
            {tab === "Hits" && openMatches.length > 0 && <span className="badge">{openMatches.length}</span>}
            {tab === "Requests" && requestCount > 0 && <span className="badge">{requestCount}</span>}
          </button>
        ))}
      </div>

      <article className="friend-search-card">
        <form onSubmit={(event) => {
          event.preventDefault();
          searchFriendByName();
        }}>
          <div>
            <p className="eyebrow">Find players</p>
            <h2>Search by name or city.</h2>
            <p>Find real AceTrack profiles by name or city, then add or challenge them.</p>
          </div>
          <div className="friend-search-controls">
            <input
              aria-label="Search friend by name or city"
              onChange={(event) => setFriendSearchQuery(event.target.value)}
              placeholder="Type a player name or city"
              value={friendSearchQuery}
            />
            <button className="hero-action compact" disabled={isSearchingFriends} type="submit">
              <Users size={18} /> {isSearchingFriends ? "Searching..." : "Search"}
            </button>
          </div>
        </form>
        {canSyncDirectory && (
          <div className="directory-sync-row">
            <span>{directorySyncStatus || "Admin search sync keeps existing database profiles findable."}</span>
            <button className="text-button" disabled={isSyncingDirectory} onClick={() => syncPlayerDirectory(true)}>
              {isSyncingDirectory ? "Syncing..." : "Sync users"}
            </button>
          </div>
        )}
        <p className="friend-search-status">{friendSearchStatus}</p>
        {friendSearchResults.length > 0 && (
          <div className="friend-search-results">
            {friendSearchResults.map((player) => {
              const friendshipStatus = getNearbyFriendshipStatus(friends, friendRequests, sentFriendRequests, player.id, currentUserId);
              return (
                <article className="friend-search-result" key={player.id}>
                  <Portrait className={player.portrait} initials={player.avatar} />
                  <div>
                    <h3>
                      {player.name}
                      {player.skillLevel && <span className="ntrp-chip">NTRP {player.skillLevel}</span>}
                    </h3>
                    <p>{player.rating}{player.location ? ` · ${player.location}` : ""}</p>
                  </div>
                  <div className="request-actions">
                    <button
                      disabled={friendshipStatus.kind === "friend" || friendshipStatus.kind === "sent"}
                      onClick={() => friendshipStatus.kind === "incoming" && friendshipStatus.request ? acceptRequest(friendshipStatus.request) : addDirectoryFriend(player)}
                    >
                      {friendshipStatus.label}
                    </button>
                    <button onClick={() => challengePlayer(directoryProfileToSocialProfile(player), player.id)}>Challenge</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {friendSearchQuery.trim().length >= 2 && !friendSearchResults.length && !isSearchingFriends && (
          <div className="friend-invite-row">
            <div>
              <strong>Not on AceTrack yet?</strong>
              <span>Send your friend an invite link to open the app and create a profile.</span>
            </div>
            <div>
              <button className="ghost-button" onClick={shareInviteLink}><Share2 size={17} /> Share link</button>
              <a className="ghost-button sms-link" href={getSmsInviteHref(profile.name, inviteLink)}><Mail size={17} /> SMS</a>
            </div>
          </div>
        )}
      </article>

      {activeTab === "Hits" && (
        <div className="hits-tab-stack">
          <OpenMatchesBoard
            currentUserId={currentUserId || "guest"}
            highlightedMatchId={highlightedOpenMatchId}
            matches={openMatches}
            prefill={openMatchPrefill}
            profile={profile}
            onCalendarExport={(m) => onAction(`Calendar invite downloaded for ${m.courtName}`)}
            onClearHighlight={onClearHighlight}
            onClearPrefill={() => setOpenMatchPrefill(undefined)}
            onCreateMatch={handleCreateOpenMatch}
            onDeleteMatch={handleDeleteOpenMatch}
            onShareMatch={handleShareOpenMatch}
            onToggleJoin={handleToggleJoinOpenMatch}
          />
          <FlexLadderSection
            currentUserId={currentUserId || "guest"}
            ladders={flexLadders}
            profile={profile}
            onChallengeMember={onStartChallenge}
            onCreateLadder={handleCreateFlexLadder}
            onToggleJoin={handleToggleJoinFlexLadder}
          />
        </div>
      )}

      {activeTab === "Nearby" && (
        <div className="social-nearby-layout">
          <div className="social-nearby-main">
            <TennisCourtMapCard
              cityQuery={courtCityQuery}
              courtCheckIns={courtCheckIns}
              courtDirections={courtDirections}
              courtKind={courtKind}
              courtVotes={courtVotes}
              courts={tennisCourts}
              isLoading={isLoadingCourts}
              loadingDirectionsId={loadingDirectionsId}
              locationContext={locationContext}
              origin={courtOrigin}
              radiusKm={getCourtLookupRadiusKm(radiusKm)}
              status={courtStatus}
              topRatedOnly={topRatedOnly}
              onCheckInCourt={handleCourtCheckIn}
              onCityQueryChange={setCourtCityQuery}
              onHostHit={handleHostHitFromCourt}
              onInviteCourt={(court) => shareOrInviteCourt(court, "invite")}
              onKindChange={handleCourtKindChange}
              onLoadDirections={loadDirectionsForCourt}
              onRefresh={refreshTennisCourtsFromGps}
              onSearchCity={() => searchCourtsByCity(courtCityQuery, courtKind)}
              onShareCourt={(court) => shareOrInviteCourt(court, "share")}
              onToggleTopRated={() => setTopRatedOnly((prev) => !prev)}
              onVoteCourt={handleCourtVote}
            />
          </div>
          <div className="social-nearby-side">
            <article className="distance-control-card">
              <div className="section-row">
                <div>
                  <p className="eyebrow">Distance</p>
                  <strong>Within {radiusKm} km</strong>
                </div>
                <label>
                  <input min="1" max="250" value={radiusKm} type="number" onChange={(event) => updateRadius(Number(event.target.value))} />
                  <span>km</span>
                </label>
              </div>
              <input aria-label="Nearby search distance" min="1" max="250" type="range" value={radiusKm} onChange={(event) => updateRadius(Number(event.target.value))} />
              <p>{nearbyList.length ? `${visibleNearbyPlayers.length} of ${nearbyList.length} real GPS players inside this radius.` : "Only real GPS-enabled AceTrack users will appear here."}</p>
            </article>
            <article className="gps-card">
              <div>
                <p className="eyebrow">Live GPS</p>
                <strong>{nearbyStatus}</strong>
                <span>{gpsAlwaysOn ? "GPS stays on while AceTrack is open." : "Tap once to authorize GPS. Browser permission is remembered."}</span>
              </div>
              <button className="hero-action compact" disabled={isLocating} onClick={refreshNearbyFromGps}>
                <MapPin size={18} /> {isLocating ? "Finding..." : gpsAlwaysOn ? "Update GPS" : "Use GPS"}
              </button>
              <button className="ghost-button gps-toggle" onClick={() => setGpsAlwaysOn((enabled) => !enabled)}>
                {gpsAlwaysOn ? "Turn GPS off" : "Keep GPS on"}
              </button>
            </article>
            <p className="list-label">Nearby players</p>
            <div className="player-list">
              {visibleNearbyPlayers.map((player) => {
                const friendshipStatus = getNearbyFriendshipStatus(friends, friendRequests, sentFriendRequests, player.id, currentUserId);
                return (
                  <article className={player.isLive ? "player-row live-player" : "player-row"} key={player.id}>
                    <div className="player-card-head">
                      <strong className={player.rank <= 3 ? "rank active" : "rank"}>{player.rank}</strong>
                      <Portrait className={player.portrait} initials={player.avatar} />
                      <div className="player-card-copy">
                        <h3>{player.name}{player.isLive && <span className="live-chip">GPS</span>}</h3>
                        <p>Ace level <b>{player.level}</b>{player.rating && <span>{player.rating}</span>}</p>
                        <p><MapPin size={13} /> {player.distance} away</p>
                      </div>
                    </div>
                    <div className="player-card-stats">
                      <span className="streak"><Flame size={16} /> {player.streak} day streak</span>
                      <div className="points"><strong>{player.points.toLocaleString()}</strong><span>PTS</span></div>
                    </div>
                    <div className="player-actions">
                      <button
                        disabled={friendshipStatus.kind === "friend" || friendshipStatus.kind === "sent"}
                        onClick={() => friendshipStatus.kind === "incoming" && friendshipStatus.request ? acceptRequest(friendshipStatus.request) : addFriend(player)}
                      >
                        {friendshipStatus.label}
                      </button>
                      <button onClick={() => challengePlayer(player, player.id)}>Challenge</button>
                    </div>
                  </article>
                );
              })}
              {!visibleNearbyPlayers.length && (
                <EmptyState
                  icon={MapPin}
                  message={nearbyList.length ? `${nearbyList.length} real player${nearbyList.length === 1 ? " is" : "s are"} outside this radius. Increase the km range to see them.` : gpsAlwaysOn ? "Nobody in your area yet. Ask your friend to open AceTrack and enable GPS too." : "Enable GPS to publish your location and load nearby real players."}
                  title={`No players inside ${radiusKm} km yet`}
                  actionLabel={gpsAlwaysOn ? "Update GPS" : "Use GPS"}
                  onAction={refreshNearbyFromGps}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "Friends" && (
        <div className="request-list">
          <p className="social-status">Friends live here. Send a message, challenge them, or open SMS with an invite. {socialStatus}</p>
          {friends.map((friendship) => {
            const friend = getFriendProfile(friendship, currentUserId);
            const friendId = getFriendId(friendship, currentUserId);
            const messages = friendMessages[friendship.id] ?? [];
            const recentMessages = messages.slice(-3);
            if (!friend || !friendId) return null;
            return (
              <article className="friend-thread-card" key={friendship.id}>
                <div className="friend-thread-head">
                  <Portrait className={friend.portrait} initials={friend.avatar} />
                  <div>
                    <p className="eyebrow">Friend</p>
                    <h3>{friend.name}</h3>
                    <span>{friend.rating} · You: {profile.rating}</span>
                  </div>
                </div>
                <div className="friend-message-list">
                  {recentMessages.map((message) => (
                    <div className={message.fromUserId === currentUserId ? "friend-message mine" : "friend-message"} key={message.id}>
                      <strong>{message.kind === "challenge" ? "Challenge" : message.fromProfile.name}</strong>
                      <p>{message.body}</p>
                      <span>{formatMessageTime(message.createdAt)}</span>
                    </div>
                  ))}
                  {!recentMessages.length && (
                    <div className="friend-message-empty">
                      <MessageCircle size={18} />
                      <span>No messages yet. Start with a challenge or quick note.</span>
                    </div>
                  )}
                </div>
                <form className="friend-message-form" onSubmit={(event) => {
                  event.preventDefault();
                  sendFriendMessage(friendship, friend, friendId);
                }}>
                  <input
                    aria-label={`Message ${friend.name}`}
                    maxLength={180}
                    onChange={(event) => setMessageDrafts((current) => ({ ...current, [friendship.id]: event.target.value }))}
                    placeholder={`Message ${getCompactSideName(friend.name)}`}
                    value={messageDrafts[friendship.id] ?? ""}
                  />
                  <button type="submit"><Send size={17} /> Send</button>
                </form>
                <div className="friend-quick-actions">
                  <button onClick={() => setSelectedFriendProfile({ friendship, profile: friend, userId: friendId })}><CircleUserRound size={17} /> Profile</button>
                  <button onClick={() => pokePlayer(friend, friendId)}>Poke</button>
                  <button onClick={() => challengeFriend(friendship, friend, friendId)}><Trophy size={17} /> Challenge</button>
                  <a className="ghost-button sms-link" href={getSmsInviteHref(profile.name)}><Mail size={17} /> SMS invite</a>
                </div>
              </article>
            );
          })}
          {!friends.length && (
            <EmptyState
              icon={Users}
              message="Add real GPS players nearby to follow their points and compare weekly progress."
              title="No friends yet"
            />
          )}
        </div>
      )}

      {activeTab === "Requests" && (
        <div className="request-list">
          <p className="social-status">Challenge center: incoming friend requests, pokes, and match challenges appear here.</p>
          {friendRequests.map((request) => (
            <article className="request-row" key={request.id}>
              <Portrait className={request.fromProfile.portrait} initials={request.fromProfile.avatar} />
              <div><h3>{request.fromProfile.name}</h3><p>{request.fromProfile.rating} · Wants to follow your progress</p></div>
              <div className="request-actions">
                <button aria-label={`Accept ${request.fromProfile.name}`} onClick={() => acceptRequest(request)}><Check size={17} /> Accept</button>
                <button aria-label={`Decline ${request.fromProfile.name}`} className="quiet" onClick={() => declineRequest(request)}><X size={17} /> Decline</button>
              </div>
            </article>
          ))}
          {sentFriendRequests.map((request) => (
            <article className="request-row" key={`sent-${request.id}`}>
              <Portrait className={request.toProfile.portrait} initials={request.toProfile.avatar} />
              <div><h3>{request.toProfile.name}</h3><p>{request.toProfile.rating} · Waiting for response</p></div>
              <div className="request-actions">
                <button disabled><Clock3 size={17} /> Pending</button>
                <button aria-label={`Cancel request to ${request.toProfile.name}`} className="quiet" onClick={() => cancelSentRequest(request)}><X size={17} /> Cancel</button>
              </div>
            </article>
          ))}
          {socialActions.map((action) => (
            <article className="request-row" key={action.id}>
              <Portrait className={action.fromProfile.portrait} initials={action.fromProfile.avatar} />
              <div><h3>{action.fromProfile.name}</h3><p>{action.type === "challenge" ? "Sent a challenge" : "Poked you"} · {action.fromProfile.rating}</p></div>
              <div className="request-actions">
                <button aria-label={`Accept ${action.type}`} onClick={() => acceptAction(action)}><Check size={17} /> {action.type === "challenge" ? "Accept" : "Answer"}</button>
                <button aria-label={`Dismiss ${action.type}`} className="quiet" onClick={() => dismissAction(action)}><X size={17} /> Dismiss</button>
              </div>
            </article>
          ))}
          {!requestCount && (
            <EmptyState
              icon={UserPlus}
              message="Friend requests, pokes, and challenges from real players will appear here."
              title="No pending requests"
            />
          )}
        </div>
      )}

      {selectedFriendProfile && (
        <aside className="friend-profile-sheet" role="dialog" aria-label={`${selectedFriendProfile.profile.name} profile`}>
          <button className="friend-profile-close" aria-label="Close friend profile" onClick={() => setSelectedFriendProfile(undefined)}><X size={18} /></button>
          <div className="friend-profile-head">
            <Portrait className={`${selectedFriendProfile.profile.portrait} large`} initials={selectedFriendProfile.profile.avatar} />
            <div>
              <p className="eyebrow">Friend profile</p>
              <h2>{selectedFriendProfile.profile.name}</h2>
              <span>{selectedFriendProfile.profile.rating}</span>
            </div>
          </div>
          <div className="friend-profile-stats">
            <div><span>Ace level</span><strong>{selectedFriendProfile.profile.level}</strong></div>
            <div><span>Points</span><strong>{selectedFriendProfile.profile.points.toLocaleString()}</strong></div>
            <div><span>Status</span><strong>Friend</strong></div>
          </div>
          <div className="button-pair">
            <button className="hero-action compact" onClick={() => challengeFriend(selectedFriendProfile.friendship, selectedFriendProfile.profile, selectedFriendProfile.userId)}><Trophy size={17} /> Challenge</button>
            <button className="ghost-button" onClick={() => { setSelectedFriendProfile(undefined); onTab("Friends"); }}><MessageCircle size={17} /> Message</button>
          </div>
        </aside>
      )}
      <p className="list-label">Local ladder rankings</p>
      <article className="ladder-card interactive-ladder">
        <div className="ladder-rank-summary">
          <div><span>Your Rank</span><strong>#{userRank} <small>of {combinedLadderPlayers.length}</small></strong></div>
          <div className="ladder-steps">
            {[
              { label: "Rising Ace", rule: "Rank #10+" },
              { label: "Court Challenger", rule: "Top 9" },
              { label: "Match Master", rule: "Top 6" },
              { label: "Local Legend", rule: "Top 3" }
            ].map((tier, index) => {
              const isActive = userRank <= 3 ? index === 3 : userRank <= 6 ? index === 2 : userRank <= 9 ? index === 1 : index === 0;
              return (
                <span className={isActive ? "active" : ""} key={tier.label} title={`Unlock criteria: ${tier.rule}`}>
                  <Trophy size={16} />
                  <span>{tier.label} <small>({tier.rule})</small></span>
                </span>
              );
            })}
          </div>
        </div>
        <div className="ladder-rows">
          {combinedLadderPlayers.slice(0, 10).map((player) => {
            const isMe = player.id === (currentUserId || "you");
            return (
              <div key={player.id} className={isMe ? "ladder-row is-user" : "ladder-row"}>
                <span className="ladder-rank">#{player.rank}</span>
                <Portrait className={player.portrait} initials={player.avatar} />
                <span className="ladder-name">
                  <strong>{player.name}</strong>
                  <small>{player.distance === "0 km" ? "Home court" : `${player.distance} away`}</small>
                </span>
                <span className="ladder-level">Lvl {player.level}</span>
                <span className="ladder-points">{player.points.toLocaleString()} PTS</span>
              </div>
            );
          })}
        </div>
      </article>
    </section>
  );
}

function ProfileScreen({
  accountStatus,
  billingEnabled,
  canInstall,
  defaultPlan,
  isAdmin,
  matchRecords,
  profile,
  progression,
  profileSaveStatus,
  userEmail,
  userId,
  onAction,
  onInstallApp,
  onNavigate,
  onOpenGuide,
  onSaveProfile
}: {
  accountStatus: string;
  billingEnabled: boolean;
  canInstall?: boolean;
  defaultPlan: PlanTier;
  isAdmin: boolean;
  matchRecords: MatchRecord[];
  profile: UserProfile;
  progression: MatchProgression;
  profileSaveStatus: string;
  userEmail?: string | null;
  userId?: string;
  onAction: (message: string) => void;
  onInstallApp?: () => Promise<boolean>;
  onNavigate: (screen: Screen) => void;
  onOpenGuide?: () => void;
  onSaveProfile: (profile: UserProfile) => Promise<void> | void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [showProCompare, setShowProCompare] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [isSaving, setIsSaving] = useState(false);
  const [isLocatingHome, setIsLocatingHome] = useState(false);
  const [homeStatus, setHomeStatus] = useState("");
  const [editStatus, setEditStatus] = useState("");

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  function updateDraft(field: keyof UserProfile, value: string | number) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function updateEquipment(field: keyof UserProfile["equipment"], value: string) {
    setDraft((current) => ({ ...current, equipment: { ...current.equipment, [field]: value } }));
  }

  function updateSkill(skillName: string, value: number) {
    setDraft((current) => ({
      ...current,
      skills: current.skills.map(([label, currentValue]) => (
        label === skillName ? [label, Math.max(0, Math.min(100, value))] : [label, currentValue]
      ))
    }));
  }

  async function updatePhoto(file?: File) {
    if (!file) return;
    setEditStatus("Preparing profile photo...");
    try {
      const photoDataUrl = await resizeProfilePhoto(file);
      setDraft((current) => ({ ...current, photoDataUrl }));
      setEditStatus("Photo ready. Tap Save changes.");
    } catch (error) {
      setEditStatus(error instanceof Error ? error.message : "Could not prepare profile photo");
    }
  }

  async function saveProfile() {
    const nextProfile = normalizeProfileDraft({
      ...draft,
      avatar: getInitials(draft.name),
      shortName: getShortName(draft.name),
      level: progression.level,
      rating: `${progression.points} pts`,
      xp: progression.xp,
      xpText: progression.xpText
    });
    setIsSaving(true);
    setEditStatus("Saving profile...");
    try {
      await onSaveProfile(nextProfile);
      setDraft(nextProfile);
      setEditStatus("Profile saved");
      setIsEditing(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save profile";
      setEditStatus(message);
      onAction(message);
    } finally {
      setIsSaving(false);
    }
  }

  async function saveHomeArea() {
    if (!navigator.geolocation) {
      setHomeStatus("GPS is not available in this browser");
      return;
    }

    setIsLocatingHome(true);
    setHomeStatus("Requesting location permission...");

    try {
      const position = await getCurrentPosition();
      const homeArea = createPrivateHomeArea(position.coords);
      const profileWithHome = {
        ...draft,
        homeArea,
        location: isPlaceholderLocation(draft.location) ? homeArea.label : draft.location
      };
      const rewardResult = addEngagementReward(
        profileWithHome,
        "profile:home-area",
        createEngagementReward("homeArea", 50, "Saved home area")
      );
      const nextProfile = normalizeProfileDraft(rewardResult.profile);
      setDraft(nextProfile);
      await onSaveProfile(nextProfile);
      setHomeStatus(rewardResult.awarded ? "Home area saved privately · +50 Ace XP" : "Home area updated privately");
      onAction(rewardResult.awarded ? "+50 Ace XP · Home area saved" : "Home area updated");
    } catch (error) {
      setHomeStatus(getLocationErrorMessage(error));
    } finally {
      setIsLocatingHome(false);
    }
  }

  const selectedPro = getFamousPlayerProfile(profile.favoritePro);
  const comparisonPro = selectedPro ?? getFamousPlayerProfile("João Fonseca");

  return (
    <section className="screen content profile-screen">
      <div className="profile-hero">
        <Portrait className={`${profile.portrait} large`} initials={profile.avatar} photoDataUrl={profile.photoDataUrl} />
        <div>
          <h1>{profile.name}</h1>
          <p><MapPin size={17} /> {profile.location}</p>
          <div className="profile-badge-row">
            <span className="rating-pill">{profile.rating}</span>
            <span className="ntrp-chip">
              {profile.skillLevel ? `NTRP ${profile.skillLevel}` : "Set NTRP Level"}
            </span>
            {profile.playStyle && <span className="playstyle-pill">{profile.playStyle}</span>}
            <span className={`plan-pill is-${isAdmin ? "admin" : profile.plan ?? defaultPlan}`}>
              {isAdmin
                ? "Super Admin"
                : `${PLAN_LABELS[profile.plan ?? defaultPlan]}${
                    profile.subscriptionStatus && profile.subscriptionStatus !== "active"
                      ? ` · ${profile.subscriptionStatus}`
                      : ""
                  }`}
            </span>
          </div>
        </div>
        <button className="account-button" onClick={() => setIsEditing((editing) => !editing)}>{isEditing ? "Close" : "Edit"}</button>
      </div>

      <article className="pro-compare-entry-card">
        <div>
          <p className="eyebrow"><Trophy size={13} /> ATP &amp; WTA Benchmark</p>
          <h2>Compare with a Pro</h2>
          <p>See how your match averages stack up against ATP &amp; WTA pros.</p>
        </div>
        <button
          type="button"
          className="hero-action compact"
          onClick={() => setShowProCompare((open) => !open)}
        >
          <Trophy size={16} /> {showProCompare ? "Close" : "Compare"}
        </button>
      </article>

      {showProCompare && (
        <ProCompareView
          matchRecords={matchRecords}
          ownerUserId={userId}
          userName={profile.name}
          onClose={() => setShowProCompare(false)}
          onStartMatch={() => onNavigate("live")}
        />
      )}

      <article className="home-area-card">
        <div>
          <p className="eyebrow">Private location</p>
          <h2>{profile.homeArea ? "Home area saved" : "Add your home area"}</h2>
          <p>{profile.homeArea ? `${profile.homeArea.label} · not your exact street address` : "Pin an approximate home area for future nearby features. Your exact address is not saved."}</p>
          {homeStatus && <span>{homeStatus}</span>}
        </div>
        <button className="hero-action compact" disabled={isLocatingHome} onClick={saveHomeArea}>
          <MapPin size={18} /> {isLocatingHome ? "Locating..." : profile.homeArea ? "Update home" : "Save home +50 XP"}
        </button>
      </article>

      {isEditing && (
        <article className="edit-profile-card">
          <div className="section-row">
            <h2>Edit profile</h2>
            <button className="text-button" disabled={isSaving} onClick={saveProfile}>{isSaving ? "Saving..." : "Save"}</button>
          </div>
          <div className="edit-grid">
            <label className="photo-field">
              <span>Profile picture</span>
              <div>
                <Portrait className={`${draft.portrait} large`} initials={draft.avatar} photoDataUrl={draft.photoDataUrl} />
                <input accept="image/*" type="file" onChange={(event) => updatePhoto(event.target.files?.[0])} />
                <button className="ghost-button" type="button" onClick={() => setDraft((current) => ({ ...current, photoDataUrl: undefined }))}><Camera size={17} /> Clear photo</button>
              </div>
            </label>
            <label>
              <span>Name</span>
              <input value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} />
            </label>
            <label>
              <span>Location</span>
              <input value={draft.location} onChange={(event) => updateDraft("location", event.target.value)} />
            </label>
            <label>
              <span>Handedness</span>
              <input value={draft.hand} onChange={(event) => updateDraft("hand", event.target.value)} />
            </label>
            <label>
              <span>Skill Level (NTRP)</span>
              <select
                value={draft.skillLevel || ""}
                onChange={(event) => setDraft((current) => ({ ...current, skillLevel: event.target.value || undefined }))}
              >
                <option value="">Select NTRP level...</option>
                {NTRP_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Play Style</span>
              <select
                value={draft.playStyle || ""}
                onChange={(event) => setDraft((current) => ({ ...current, playStyle: event.target.value || undefined }))}
              >
                <option value="">Select play style...</option>
                {PLAY_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </label>
            <label className="profile-goal-field">
              <span>Tennis inspiration</span>
              <input value={draft.favoritePro} onChange={(event) => updateDraft("favoritePro", event.target.value)} placeholder="Choose a famous player or write your own goal" />
              <div className="famous-player-pills" aria-label="Famous tennis player inspirations">
                {famousTennisPlayers.map((playerName) => (
                  <button
                    className={draft.favoritePro === playerName ? "active" : ""}
                    key={playerName}
                    type="button"
                    onClick={() => updateDraft("favoritePro", playerName)}
                  >
                    {playerName}
                  </button>
                ))}
              </div>
            </label>
            <label>
              <span>Racket</span>
              <input value={draft.equipment.racket} onChange={(event) => updateEquipment("racket", event.target.value)} />
            </label>
            <label>
              <span>Head size</span>
              <input value={draft.equipment.headSize} onChange={(event) => updateEquipment("headSize", event.target.value)} />
            </label>
            <label>
              <span>Strings</span>
              <input value={draft.equipment.strings} onChange={(event) => updateEquipment("strings", event.target.value)} />
            </label>
            <label>
              <span>Tension</span>
              <input value={draft.equipment.tension} onChange={(event) => updateEquipment("tension", event.target.value)} />
            </label>
            <label>
              <span>Grip</span>
              <input value={draft.equipment.grip} onChange={(event) => updateEquipment("grip", event.target.value)} />
            </label>
          </div>
          <div className="skill-editor-list">
            <div className="section-row">
              <h3>Set your skills</h3>
              <span>Opponent feedback can adjust these after matches.</span>
            </div>
            {draft.skills.map(([skill, value]) => (
              <label className="skill-editor-row" key={skill}>
                <span>{skill}</span>
                <input min="0" max="100" type="range" value={value} onChange={(event) => updateSkill(skill, Number(event.target.value))} />
                <strong>{(value / 10).toFixed(1)}</strong>
              </label>
            ))}
          </div>
          <div className="button-pair">
            <button className="hero-action compact" disabled={isSaving} onClick={saveProfile}>{isSaving ? "Saving..." : "Save changes"}</button>
            <button className="ghost-button" onClick={() => { setDraft(profile); setIsEditing(false); }}>Cancel</button>
          </div>
          {editStatus && <p className="profile-edit-status">{editStatus}</p>}
        </article>
      )}

      <article className="account-card">
        <div>
          <p className="eyebrow">Account</p>
          <strong>{accountStatus}</strong>
          {profileSaveStatus && <span className="profile-sync-status">{profileSaveStatus}</span>}
        </div>
        <button onClick={() => onNavigate("account")}>Manage</button>
      </article>

      {onOpenGuide && (
        <article className="account-card guide-replay-card">
          <div>
            <p className="eyebrow">Getting Started</p>
            <strong>How AceTrack Works &amp; Setup</strong>
            <span>Replay the 4-step scoring, tripod camera &amp; court finder walkthrough.</span>
          </div>
          <button type="button" onClick={onOpenGuide}>Open Guide</button>
        </article>
      )}

      {canInstall && onInstallApp && (
        <article className="account-card pwa-install-card">
          <div>
            <p className="eyebrow">Install App</p>
            <strong>Add AceTrack to Home Screen</strong>
            <span>Score matches offline courtside with instant launch.</span>
          </div>
          <button
            className="hero-action compact"
            type="button"
            onClick={async () => {
              const installed = await onInstallApp();
              if (installed) onAction("AceTrack installed on your device!");
            }}
          >
            Install
          </button>
        </article>
      )}

      {billingEnabled && (
        <ProUpgradeCard
          currentPlan={profile.plan ?? defaultPlan}
          email={userEmail}
          isAdmin={isAdmin}
          userId={userId}
          onAction={onAction}
        />
      )}

      <div className="level-row">
        <div><span>Ace Level</span><strong>{profile.level}</strong></div>
        <div>
          <p>{profile.xpText}</p>
          <div className="xp-track"><span style={{ width: `${profile.xp}%` }} /></div>
        </div>
      </div>

      {(() => {
        const career = computeCareerAnalytics(matchRecords, userId);
        return (
          <article className="profile-record-card" aria-label="Overall career record">
            <div className="career-record-head">
              <div>
                <p className="eyebrow">Overall Record</p>
                <h2>Match, Set &amp; Game Totals</h2>
              </div>
              <span className="career-record-winrate">
                {career.totalMatches > 0 ? `${career.winRate}% Win` : "0 matches"}
              </span>
            </div>
            <div className="career-record-grid">
              <div className="career-record-cell">
                <span>Matches W–L</span>
                <strong>{career.wins}–{career.losses}</strong>
                <small>{career.totalMatches} played{career.draws ? ` · ${career.draws}D` : ""}</small>
              </div>
              <div className="career-record-cell">
                <span>Sets W–L</span>
                <strong>{career.setsWon}–{career.setsLost}</strong>
                <small>
                  {career.setsWon + career.setsLost > 0
                    ? `${Math.round((career.setsWon / (career.setsWon + career.setsLost)) * 100)}% won`
                    : "No sets yet"}
                </small>
              </div>
              <div className="career-record-cell">
                <span>Games W–L</span>
                <strong>{career.gamesWon}–{career.gamesLost}</strong>
                <small>
                  {career.gamesWon + career.gamesLost > 0
                    ? `${Math.round((career.gamesWon / (career.gamesWon + career.gamesLost)) * 100)}% won`
                    : "No games yet"}
                </small>
              </div>
            </div>
          </article>
        );
      })()}

      <article className="flat-section rewards-section">
        <div className="section-row">
          <h2>Ace XP rewards</h2>
          <span>{progression.engagementPoints} from actions · {progression.matchPoints} from matches</span>
        </div>
        <div className="reward-list">
          {getRecentEngagementRewards(profile.engagement).map((reward) => (
            <div className="reward-row" key={`${reward.type}-${reward.earnedAt}`}>
              <span><Sparkles size={17} /> {reward.label}</span>
              <strong>+{reward.points}</strong>
            </div>
          ))}
          {!getRecentEngagementRewards(profile.engagement).length && (
            <p className="save-status">Earn Ace XP by saving your home area, challenging players, giving feedback, and sharing match cards.</p>
          )}
        </div>
      </article>

      <ProfileBadgesSection matchRecords={matchRecords} profile={profile} progression={progression} />

      <article className="flat-section">
        <div className="section-row">
          <h2>Skills</h2>
          <button className="text-button" onClick={() => setIsEditing(true)}>Edit</button>
        </div>
        <SkillsRadarChart skills={profile.skills} proSkills={comparisonPro?.skills || Array(6).fill(50)} />
        <div className="skill-list">
          {profile.skills.map(([skill, value]) => (
            <div className="skill" key={skill}>
              <Dumbbell size={20} />
              <span>{skill}<small>{formatSkillVoteSummary(profile.skillVotes?.[skill])}</small></span>
              <div><i style={{ width: `${value}%` }} /></div>
              <strong>{Number(value) / 10}</strong>
            </div>
          ))}
        </div>
      </article>

      <article className="flat-section">
        <div className="section-row">
          <h2>Equipment & String Tracker</h2>
          <button className="text-button" onClick={() => setIsEditing(true)}>Edit</button>
        </div>
        {(() => {
          const stringHealth = computeStringHealth(matchRecords, profile.equipment);
          return (
            <div className={`string-health-card ${stringHealth.status}`}>
              <div className="string-health-head">
                <div>
                  <p className="eyebrow">String Health</p>
                  <strong>{stringHealth.hoursPlayed} / {stringHealth.targetHours} hrs played</strong>
                  <span>{stringHealth.label} · {stringHealth.matchesSinceRestring} match{stringHealth.matchesSinceRestring === 1 ? "" : "es"} since restring</span>
                </div>
                <button
                  className="court-mini-btn primary"
                  type="button"
                  onClick={async () => {
                    const nextProfile: UserProfile = {
                      ...profile,
                      equipment: {
                        ...profile.equipment,
                        stringInstalledAt: new Date().toISOString(),
                        stringTargetHours: profile.equipment.stringTargetHours || 20
                      }
                    };
                    setDraft(nextProfile);
                    await onSaveProfile(nextProfile);
                    onAction("Logged fresh strings · Hours counter reset");
                  }}
                >
                  <RefreshCw size={13} /> Fresh Strings
                </button>
              </div>
              <div className="string-health-track" aria-hidden="true">
                <span style={{ width: `${stringHealth.percentUsed}%` }} />
              </div>
            </div>
          );
        })()}
        <div className="equipment-list">
          {Object.entries(profile.equipment)
            .filter(([key]) => key !== "stringInstalledAt" && key !== "stringTargetHours")
            .map(([label, value]) => (
            <button className="equipment-row" key={label} onClick={() => setIsEditing(true)}>
              <span className="equipment-label"><Gauge size={20} /> {formatEquipmentLabel(label)}</span>
              <span className="equipment-value">{String(value)}<ChevronRight size={17} /></span>
            </button>
          ))}
        </div>
      </article>

      <article className="pro-card">
        <div className="section-row">
          <h2>Compare with pros</h2>
          <button className="text-button" onClick={() => setIsEditing(true)}>Edit</button>
        </div>
        <div className="pro-compare-head">
          <div>
            <Portrait className={profile.portrait} initials={profile.avatar} photoDataUrl={profile.photoDataUrl} />
            <div><strong>{profile.hand}</strong><span>Your current skills</span></div>
          </div>
          <div>
            <span className="pro-badge">Pro</span>
            <div><strong>{comparisonPro?.name ?? "Choose a pro"}</strong><span>{comparisonPro?.style ?? "Pick an inspiration in Edit"}</span></div>
          </div>
        </div>
        <div className="pro-comparison-bars">
          {profile.skills.slice(0, 6).map(([label, value], index) => {
            const proValue = comparisonPro?.skills[index] ?? 0;
            return (
              <div className="pro-comparison-row" key={label}>
                <span>{getSkillCode(label)}</span>
                <div aria-label={`${label} comparison`}>
                  <i className="you" style={{ width: `${value}%` }} />
                  <i className="pro" style={{ width: `${proValue}%` }} />
                </div>
                <strong>{(value / 10).toFixed(1)}</strong>
              </div>
            );
          })}
        </div>
        <p className="pro-card-note">{selectedPro ? `You are comparing yourself with ${selectedPro.name}.` : "Default comparison shown with João Fonseca. Tap Edit to choose Federer, Serena, Nadal, Djokovic, Alcaraz, João Fonseca, and more."}</p>
      </article>
    </section>
  );
}

function ProfileBadgesSection({
  matchRecords,
  profile,
  progression
}: {
  matchRecords: MatchRecord[];
  profile: UserProfile;
  progression: MatchProgression;
}) {
  const totalMatches = matchRecords.length;
  const totalAces = matchRecords.reduce((sum, r) => sum + (r.stats?.aces?.[0] || 0), 0);
  const totalWinners = matchRecords.reduce((sum, r) => sum + (r.stats?.winners?.[0] || 0), 0);
  const hasHome = Boolean(profile.homeArea);
  const hasSharedCard = Object.values(profile.engagement?.rewards ?? {}).some(
    (rw) => rw.type === "shareCard" || rw.type === "sharePost"
  );
  const communityCount = (hasHome ? 1 : 0) + (hasSharedCard ? 1 : 0);

  const badges = [
    {
      id: "first-match",
      title: "First Match",
      criteria: "Complete and save 1 match",
      current: Math.min(totalMatches, 1),
      target: 1,
      unit: "match"
    },
    {
      id: "court-victor",
      title: "Court Victor",
      criteria: "Win 3 saved matches",
      current: Math.min(progression.wins, 3),
      target: 3,
      unit: "wins"
    },
    {
      id: "match-master",
      title: "Match Master",
      criteria: "Complete and save 10 matches",
      current: Math.min(totalMatches, 10),
      target: 10,
      unit: "matches"
    },
    {
      id: "ace-server",
      title: "Ace Server",
      criteria: "Hit 10 career aces in saved matches",
      current: Math.min(totalAces, 10),
      target: 10,
      unit: "aces"
    },
    {
      id: "shotmaker",
      title: "Shotmaker",
      criteria: "Hit 15 career winners in saved matches",
      current: Math.min(totalWinners, 15),
      target: 15,
      unit: "winners"
    },
    {
      id: "community-pro",
      title: "Community Pro",
      criteria: "Save your home court area & create a share card",
      current: communityCount,
      target: 2,
      unit: "steps"
    }
  ];

  const unlockedCount = badges.filter((b) => b.current >= b.target).length;

  return (
    <article className="flat-section badges-section" aria-label="Badges and milestones">
      <div className="section-row">
        <h2>Badges &amp; milestones</h2>
        <span>{unlockedCount} of {badges.length} unlocked</span>
      </div>
      <div className="badges-grid">
        {badges.map((badge) => {
          const unlocked = badge.current >= badge.target;
          const pct = Math.round((badge.current / badge.target) * 100);
          return (
            <div className={unlocked ? "badge-tile is-unlocked" : "badge-tile is-locked"} key={badge.id}>
              <div className="badge-tile-head">
                <span className="badge-icon-orb">
                  {unlocked ? <Award size={18} /> : <Lock size={16} />}
                </span>
                <span className={unlocked ? "badge-state-pill is-unlocked" : "badge-state-pill"}>
                  {unlocked ? "Unlocked" : `${badge.current}/${badge.target}`}
                </span>
              </div>
              <strong>{badge.title}</strong>
              <p>{badge.criteria}</p>
              <div className="badge-progress-track" aria-label={`${badge.title} progress ${badge.current} of ${badge.target}`}>
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function EmailActionScreen({
  mode,
  oobCode,
  onDone
}: {
  mode: "resetPassword" | "verifyEmail";
  oobCode: string;
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<"checking" | "ready" | "saving" | "done" | "error">(
    mode === "verifyEmail" ? "checking" : "checking"
  );
  const [targetEmail, setTargetEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (mode === "verifyEmail") {
      void applyEmailVerificationCode(oobCode)
        .then(() => {
          if (!cancelled) setPhase("done");
        })
        .catch((err) => {
          if (!cancelled) {
            setErrorMsg(getAuthErrorMessage(err));
            setPhase("error");
          }
        });
    } else {
      void verifyResetCode(oobCode)
        .then((email) => {
          if (!cancelled) {
            setTargetEmail(email);
            setPhase("ready");
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setErrorMsg(getAuthErrorMessage(err));
            setPhase("error");
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [mode, oobCode]);

  async function submitNewPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      setErrorMsg("Choose a password with at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setPhase("saving");
    setErrorMsg("");
    try {
      await completePasswordReset(oobCode, newPassword);
      setPhase("done");
    } catch (err) {
      setErrorMsg(getAuthErrorMessage(err));
      setPhase("ready");
    }
  }

  return (
    <section className="screen content account-screen entry-screen">
      <header className="simple-header">
        <AceTrackWordmark />
        <p className="eyebrow">{mode === "verifyEmail" ? "Email Confirmation" : "Password Recovery"}</p>
        <h1>
          {mode === "verifyEmail"
            ? phase === "done"
              ? "Email confirmed."
              : "Confirming your email…"
            : phase === "done"
              ? "Password updated."
              : "Choose a new password."}
        </h1>
        <p>
          {mode === "verifyEmail"
            ? "Your AceTrack account recovery and match sync are verified."
            : phase === "error"
              ? "Request a fresh password reset link from the Sign In screen."
              : targetEmail
                ? `Setting a new password for ${targetEmail}.`
                : "Validating your secure AceTrack reset link…"}
        </p>
      </header>

      <div className="login-card">
        {phase === "checking" && <p className="save-status">Verifying secure link…</p>}
        {phase === "error" && (
          <>
            <p className="auth-warning-banner" role="alert">
              <AlertTriangle size={16} /> {errorMsg || "This link has expired or was already used."}
            </p>
            <button type="button" className="hero-action compact" onClick={onDone}>
              Return to AceTrack
            </button>
          </>
        )}
        {mode === "resetPassword" && (phase === "ready" || phase === "saving") && (
          <form className="stack" onSubmit={submitNewPassword}>
            <label htmlFor="reset-new-password">
              <span><Lock size={17} /> New password</span>
              <input
                id="reset-new-password"
                type="password"
                autoComplete="new-password"
                placeholder="6+ characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <label htmlFor="reset-confirm-password">
              <span><Lock size={17} /> Confirm new password</span>
              <input
                id="reset-confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>
            {errorMsg && <p className="save-status">{errorMsg}</p>}
            <button type="submit" className="hero-action compact" disabled={phase === "saving"}>
              {phase === "saving" ? "Updating password…" : "Save New Password"}
            </button>
          </form>
        )}
        {phase === "done" && (
          <div className="stack">
            <p className="auth-verified-banner">
              <Check size={16} />{" "}
              {mode === "verifyEmail"
                ? "Your email address is verified and ready."
                : "Your password has been updated. You can sign in right away."}
            </p>
            <button type="button" className="hero-action compact" onClick={onDone}>
              Continue to AceTrack
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function AccountScreen({
  accountStatus,
  appUser,
  isEntry = false,
  onAnonymous,
  onCreate,
  onDeleteAccount,
  onNavigate,
  onOpenPairRemote,
  onRefreshVerification,
  onResendVerification,
  onResetPassword,
  onSignIn,
  onSignOut
}: {
  accountStatus: string;
  appUser?: AppUser;
  isEntry?: boolean;
  onAnonymous: () => Promise<void>;
  onCreate: (email: string, password: string) => Promise<void>;
  onDeleteAccount?: (passwordForReauth?: string) => Promise<void>;
  onNavigate: (screen: Screen) => void;
  onOpenPairRemote?: () => void;
  onRefreshVerification?: () => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const isGuest = Boolean(appUser?.isAnonymous);
  const isRegistered = Boolean(appUser?.email);
  const [authTab, setAuthTab] = useState<"sign-in" | "create">(() => (!isEntry && isGuest ? "create" : "sign-in"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formStatus, setFormStatus] = useState("");
  const [authAction, setAuthAction] = useState<"sign-in" | "create" | "reset" | "guest" | "verify" | "delete" | undefined>();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [needsDeleteReauth, setNeedsDeleteReauth] = useState(false);

  useEffect(() => {
    if (!isEntry && isGuest) {
      setAuthTab("create");
    }
  }, [isEntry, isGuest]);

  const statusLabel = isRegistered ? appUser?.email : accountStatus;
  const normalizedEmail = email.trim().toLowerCase();

  async function runAuth(action: "sign-in" | "create") {
    if (!normalizedEmail || password.length < 6) {
      setFormStatus("Enter a valid email and a password with 6+ characters.");
      return;
    }

    try {
      setAuthAction(action);
      setFormStatus(action === "sign-in" ? "Signing in..." : isGuest ? "Upgrading guest account..." : "Creating account...");
      if (action === "sign-in") {
        await withFriendlyTimeout(onSignIn(normalizedEmail, password), "Sign in is taking too long. Check the connection and try again.");
      } else {
        await withFriendlyTimeout(onCreate(normalizedEmail, password), "Account creation is taking too long. Check the connection and try again.");
      }
      setFormStatus(action === "create" ? "Account ready · Verification email sent!" : "Signed in.");
    } catch (error) {
      setFormStatus(getAuthErrorMessage(error));
    } finally {
      setAuthAction(undefined);
    }
  }

  async function runPasswordReset() {
    const target = normalizedEmail || (appUser?.email?.trim().toLowerCase() ?? "");
    if (!target) {
      setFormStatus("Enter your email address above first, then tap Forgot password.");
      return;
    }

    try {
      setAuthAction("reset");
      setFormStatus("Sending password reset email...");
      await withFriendlyTimeout(onResetPassword(target), "Password reset is taking too long. Check the connection and try again.");
      setFormStatus(`Password reset link sent to ${target}. Check Inbox or Promotions.`);
    } catch (error) {
      setFormStatus(getAuthErrorMessage(error));
    } finally {
      setAuthAction(undefined);
    }
  }

  async function runGuest() {
    try {
      setAuthAction("guest");
      setFormStatus("Starting guest session...");
      await withFriendlyTimeout(onAnonymous(), "Guest session is taking too long. Check the connection and try again.");
    } catch (error) {
      setFormStatus(getAuthErrorMessage(error));
    } finally {
      setAuthAction(undefined);
    }
  }

  async function runResendVerify() {
    if (!onResendVerification) return;
    try {
      setAuthAction("verify");
      setFormStatus("Sending verification email...");
      await onResendVerification();
      setFormStatus(`Verification email sent to ${appUser?.email}.`);
    } catch (error) {
      setFormStatus(getAuthErrorMessage(error));
    } finally {
      setAuthAction(undefined);
    }
  }

  async function runConfirmDelete() {
    if (!onDeleteAccount) return;
    if (needsDeleteReauth && !deletePassword) {
      setFormStatus("Enter your current password to confirm account deletion.");
      return;
    }
    try {
      setAuthAction("delete");
      setFormStatus("Deleting account and saved data...");
      await onDeleteAccount(deletePassword || undefined);
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? String((error as { code?: string }).code) : "";
      if (code === "auth/requires-recent-login") {
        setNeedsDeleteReauth(true);
        setFormStatus("For security, enter your password below to confirm account deletion.");
      } else {
        setFormStatus(getAuthErrorMessage(error));
      }
    } finally {
      setAuthAction(undefined);
    }
  }

  return (
    <section className={`screen content account-screen ${isEntry ? "entry-screen" : ""}`}>
      <header className="simple-header">
        {isEntry && <AceTrackWordmark />}
        <p className="eyebrow">{isEntry ? "Courtside Tennis Scoring" : "AceTrack account"}</p>
        <h1>{isEntry ? "Track every point." : isRegistered ? "Your AceTrack account." : "Save every match."}</h1>
        <p>
          {isEntry
            ? "Simple tennis scoring for every player — works offline on any court."
            : isGuest
              ? "Create a free account to keep your matches and coach mascot synced across devices."
              : "Manage your email, sign-in session, and saved match data."}
        </p>
        {isEntry && (
          <ul className="entry-feature-highlights" aria-label="AceTrack highlights">
            <li><Check size={15} /> Tap once to score every point — Undo anytime</li>
            <li><Check size={15} /> Track serves, aces, and winners at your own pace</li>
            <li><Check size={15} /> Save match history and share photo match cards</li>
          </ul>
        )}
      </header>

      <div className="account-cards-col">
        {!isEntry && (
          <div className="account-summary-card">
            <div className="account-summary">
              <div className="account-summary-top">
                <span>{isRegistered ? "Registered account" : isGuest ? "Guest session" : "Signed out"}</span>
                {isRegistered && (
                  <span className={appUser?.emailVerified ? "email-verify-pill is-verified" : "email-verify-pill is-unverified"}>
                    {appUser?.emailVerified ? "Verified" : "Unverified email"}
                  </span>
                )}
              </div>
              <strong>{statusLabel}</strong>
              <p>
                {isGuest
                  ? "Your matches are currently stored in this guest session. Upgrade below so you never lose them."
                  : "Your saved matches, badges, and XP are synced to this account."}
              </p>
            </div>

            {isRegistered && !appUser?.emailVerified && (
              <div className="auth-warning-banner" role="status">
                <AlertTriangle size={16} />
                <div>
                  <strong>Verify {appUser?.email}</strong>
                  <p>Unverified emails cannot reliably receive password resets if locked out.</p>
                  <div className="verify-banner-actions">
                    <button type="button" className="ghost-button" disabled={Boolean(authAction)} onClick={runResendVerify}>
                      <Mail size={14} /> {authAction === "verify" ? "Sending…" : "Send verification email"}
                    </button>
                    {onRefreshVerification && (
                      <button type="button" className="ghost-button" disabled={Boolean(authAction)} onClick={() => void onRefreshVerification()}>
                        <RefreshCw size={14} /> I've verified · Refresh
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {isRegistered && (
              <div className="registered-quick-actions">
                <button type="button" className="ghost-button" disabled={Boolean(authAction)} onClick={runPasswordReset}>
                  <Lock size={15} /> Send password reset email
                </button>
                <button type="button" className="ghost-button quiet" disabled={Boolean(authAction)} onClick={onSignOut}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            )}
          </div>
        )}

        {(!isRegistered || isEntry) && (
          <form
            className="login-card"
            onSubmit={(event) => {
              event.preventDefault();
              void runAuth(authTab);
            }}
          >
            <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={authTab === "sign-in"}
                className={authTab === "sign-in" ? "active" : ""}
                onClick={() => {
                  setAuthTab("sign-in");
                  setFormStatus("");
                }}
              >
                {isGuest && !isEntry ? "Sign In Existing" : "Sign In"}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === "create"}
                className={authTab === "create" ? "active" : ""}
                onClick={() => {
                  setAuthTab("create");
                  setFormStatus("");
                }}
              >
                {isGuest && !isEntry ? "Upgrade Guest" : "Create Account"}
              </button>
            </div>

            <p className="auth-mode-caption">
              {authTab === "create"
                ? isGuest && !isEntry
                  ? "Link an email and password to keep 100% of your guest matches, stats, and XP."
                  : "Create a new AceTrack account. We'll send a confirmation link to verify your email."
                : isGuest && !isEntry
                  ? "Switch to an existing AceTrack account you created earlier."
                  : "Welcome back — sign in with your existing AceTrack email and password."}
            </p>

            <label htmlFor="account-email">
              <span><Mail size={17} /> Email</span>
              <input
                id="account-email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                type="email"
              />
            </label>
            <label htmlFor="account-password">
              <div className="password-label-row">
                <span><Lock size={17} /> Password</span>
                {authTab === "sign-in" && (
                  <button
                    type="button"
                    className="forgot-inline-btn"
                    disabled={Boolean(authAction)}
                    onClick={runPasswordReset}
                  >
                    {authAction === "reset" ? "Sending..." : "Forgot password?"}
                  </button>
                )}
              </div>
              <input
                id="account-password"
                name="password"
                autoComplete={authTab === "create" ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="6+ characters"
                type="password"
              />
            </label>
            <div className="account-actions">
              <button type="submit" className="hero-action compact" disabled={Boolean(authAction)}>
                {authTab === "sign-in" ? (
                  <><LogIn size={18} /> {authAction === "sign-in" ? "Signing in..." : "Sign in"}</>
                ) : (
                  <><UserPlus size={18} /> {authAction === "create" ? "Saving..." : isGuest && !isEntry ? "Upgrade & Keep Guest Data" : "Create account"}</>
                )}
              </button>

              {isEntry && (
                <>
                  <div className="account-secondary-row">
                    <button type="button" className="ghost-button" disabled={Boolean(authAction)} onClick={runGuest}>
                      {authAction === "guest" ? "Starting..." : "Continue as guest"}
                    </button>
                    {onOpenPairRemote && (
                      <button type="button" className="ghost-button tripod-entry-btn" onClick={onOpenPairRemote}>
                        <Smartphone size={17} /> Pair Tripod
                      </button>
                    )}
                  </div>
                  <p className="entry-guest-note">No account needed to try — tap Continue as guest to start scoring right away.</p>
                </>
              )}

              {!isEntry && isGuest && (
                <button type="button" className="ghost-button quiet" disabled={Boolean(authAction)} onClick={onSignOut}>
                  <LogOut size={18} /> Sign out guest session
                </button>
              )}
            </div>
            {formStatus && <p className="save-status">{formStatus}</p>}
          </form>
        )}

        {!isEntry && isRegistered && formStatus && <p className="save-status">{formStatus}</p>}

        {!isEntry && onDeleteAccount && (
          <article className="danger-zone-card">
            <div>
              <p className="eyebrow">Danger zone</p>
              <strong>Delete account &amp; data</strong>
              <p>Permanently remove this account, your profile, and all saved matches from AceTrack and Firebase.</p>
            </div>
            {!showDeleteConfirm ? (
              <button
                type="button"
                className="ghost-button danger-text"
                onClick={() => {
                  setShowDeleteConfirm(true);
                  setFormStatus("");
                }}
              >
                <Trash2 size={16} /> Delete Account
              </button>
            ) : (
              <div className="delete-account-confirm" role="alertdialog" aria-label="Confirm account deletion">
                <p>Are you sure? Your saved matches and profile cannot be recovered after deletion.</p>
                {(needsDeleteReauth || isRegistered) && (
                  <label htmlFor="delete-reauth-password">
                    <span>Confirm password {needsDeleteReauth ? "(required)" : "(if prompted)"}</span>
                    <input
                      id="delete-reauth-password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Current password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                    />
                  </label>
                )}
                <div className="confirm-modal-actions">
                  <button
                    type="button"
                    className="hero-action compact danger-cta"
                    disabled={authAction === "delete"}
                    onClick={() => void runConfirmDelete()}
                  >
                    <Trash2 size={16} /> {authAction === "delete" ? "Deleting…" : "Permanently Delete"}
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setNeedsDeleteReauth(false);
                      setDeletePassword("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </article>
        )}

        {!isEntry && <button className="ghost-button" onClick={() => onNavigate("profile")}>Back to profile</button>}
      </div>
    </section>
  );
}

function AdminScreen({
  adminEmail,
  adminUserId,
  featureFlags,
  onAction,
  onSaveFeatureFlags
}: {
  adminEmail: string;
  adminUserId?: string;
  featureFlags: AppFeatureFlags;
  onAction: (message: string) => void;
  onSaveFeatureFlags: (next: AppFeatureFlags) => Promise<void>;
}) {
  const [profiles, setProfiles] = useState<AdminUserProfile[]>([]);
  const [bannerDraft, setBannerDraft] = useState(featureFlags.announcementBanner || "");
  const [savingFlags, setSavingFlags] = useState(false);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [loadingSupport, setLoadingSupport] = useState(false);
  const [supportFilter, setSupportFilter] = useState<"open" | "all">("open");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const aiSamples = useMemo(() => listAiFeedbackSamples(), [featureFlags.updatedAt]);

  async function refreshSupportInbox() {
    setLoadingSupport(true);
    try {
      const items = await listAllSupportMessages();
      setSupportMessages(items);
    } finally {
      setLoadingSupport(false);
    }
  }

  useEffect(() => {
    void refreshSupportInbox();
  }, []);

  async function handleAdminSupportReply(item: SupportMessage, nextStatus: "replied" | "resolved") {
    const replyText = (replyDrafts[item.id] ?? item.adminReply ?? "").trim();
    if (nextStatus === "replied" && !replyText) {
      onAction("Type a reply message first");
      return;
    }
    setReplyingId(item.id);
    try {
      await replyToSupportMessage(item.id, replyText, nextStatus);
      setSupportMessages((prev) =>
        prev.map((m) =>
          m.id === item.id
            ? {
                ...m,
                status: nextStatus,
                adminReply: replyText || m.adminReply,
                updatedAt: new Date().toISOString()
              }
            : m
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [item.id]: "" }));
      onAction(nextStatus === "resolved" ? "Support ticket marked resolved" : "Reply sent to user");
    } finally {
      setReplyingId(null);
    }
  }

  const openSupportCount = useMemo(
    () => supportMessages.filter((m) => m.status === "open").length,
    [supportMessages]
  );
  const visibleSupportMessages = useMemo(
    () => (supportFilter === "open" ? supportMessages.filter((m) => m.status !== "resolved") : supportMessages),
    [supportMessages, supportFilter]
  );

  useEffect(() => {
    setBannerDraft(featureFlags.announcementBanner || "");
  }, [featureFlags.announcementBanner]);

  async function toggleFlag(key: "aiCamera" | "aiAutoScore" | "liveFeedUrl" | "aiCoach" | "social" | "watchRemote" | "shareCards" | "voiceScoring" | "paidPlansEnabled") {
    setSavingFlags(true);
    try {
      const nextValue = !featureFlags[key];
      const patch: Partial<AppFeatureFlags> = { [key]: nextValue };
      if (key === "paidPlansEnabled") {
        // Flipping billing OFF makes everything free (elite); flipping ON sets unassigned users to free tier while Super Admin stays free forever
        patch.defaultPlan = nextValue ? "free" : "elite";
      }
      await onSaveFeatureFlags({ ...featureFlags, ...patch });
      if (key === "paidPlansEnabled") {
        onAction(nextValue ? "Pro Billing ON · Your Admin account stays free forever" : "Pro Billing OFF · App is 100% free for everyone");
      }
    } finally {
      setSavingFlags(false);
    }
  }

  async function updateDefaultPlan(defaultPlan: PlanTier) {
    setSavingFlags(true);
    try {
      await onSaveFeatureFlags({ ...featureFlags, defaultPlan });
    } finally {
      setSavingFlags(false);
    }
  }

  async function saveBanner() {
    setSavingFlags(true);
    try {
      await onSaveFeatureFlags({ ...featureFlags, announcementBanner: bannerDraft.trim() });
    } finally {
      setSavingFlags(false);
    }
  }

  function exportAiSamples() {
    const samples = listAiFeedbackSamples();
    const blob = new Blob([JSON.stringify(samples, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `acetrack-ai-feedback-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onAction(`Exported ${samples.length} AI feedback sample${samples.length === 1 ? "" : "s"}`);
  }
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState<UserProfile | undefined>();
  const [newUserDraft, setNewUserDraft] = useState<UserProfile>(() => createBlankManagedProfile());
  const [newUserEmail, setNewUserEmail] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Loading users...");
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  useEffect(() => {
    let isMounted = true;
    loadAdminProfiles(() => isMounted);

    return () => {
      isMounted = false;
    };
  }, []);

  async function loadAdminProfiles(isMounted = () => true) {
    setIsLoadingUsers(true);
    setStatus("Loading user profiles...");
    try {
      const items = await listUserProfiles();
      if (!isMounted()) return;
      setProfiles(items);
      setSelectedId((current) => items.some((item) => item.userId === current) ? current : items[0]?.userId || "");
      setStatus(items.length ? `${items.length} user profiles loaded` : "No profile documents found yet. Ask a user to sign in once, then refresh.");
    } catch (error) {
      if (!isMounted()) return;
      setProfiles([]);
      setSelectedId("");
      setDraft(undefined);
      setStatus(getAdminLoadErrorMessage(error));
    } finally {
      if (isMounted()) setIsLoadingUsers(false);
    }
  }

  const selectedProfile = profiles.find((item) => item.userId === selectedId);

  useEffect(() => {
    if (selectedProfile) setDraft(stripAdminFields(selectedProfile));
  }, [selectedProfile]);

  const filteredProfiles = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return profiles;

    return profiles.filter((item) =>
      [item.name, item.location, item.rating, item.userId, item.email, item.accountType]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [profiles, query]);

  const totalXp = profiles.reduce((sum, item) => sum + item.xp, 0);
  const averageLevel = profiles.length
    ? Math.round(profiles.reduce((sum, item) => sum + item.level, 0) / profiles.length)
    : 0;

  function updateDraft(field: keyof UserProfile, value: string | number) {
    setDraft((current) => current ? { ...current, [field]: value } : current);
  }

  function updateDraftPlan(plan: PlanTier) {
    setDraft((current) => current ? { ...current, plan } : current);
  }

  function updateDraftSubscriptionStatus(subscriptionStatus: SubscriptionStatus) {
    setDraft((current) => current ? { ...current, subscriptionStatus } : current);
  }

  function setDraftFeatureOverride(key: FeatureKey, mode: "default" | "on" | "off") {
    setDraft((current) => {
      if (!current) return current;
      const nextOverrides = { ...(current.featureOverrides ?? {}) };
      if (mode === "default") {
        delete nextOverrides[key];
      } else {
        nextOverrides[key] = mode === "on";
      }
      return { ...current, featureOverrides: nextOverrides };
    });
  }

  function updateEquipment(field: keyof UserProfile["equipment"], value: string) {
    setDraft((current) => current ? { ...current, equipment: { ...current.equipment, [field]: value } } : current);
  }

  function updateNewUser(field: keyof UserProfile, value: string | number) {
    setNewUserDraft((current) => ({ ...current, [field]: value }));
  }

  async function saveAdminProfile() {
    if (!selectedProfile || !draft) return;

    const nextProfile = normalizeProfileDraft(draft);
    setIsSaving(true);
    setStatus("Saving user profile...");
    const result = await saveUserProfile(selectedProfile.userId, nextProfile, {
      isSelf: Boolean(adminUserId && selectedProfile.userId === adminUserId),
      asAdmin: true
    });
    const updatedProfile: AdminUserProfile = {
      ...nextProfile,
      userId: selectedProfile.userId,
      updatedAt: new Date().toISOString()
    };
    setProfiles((current) => current.map((item) => item.userId === selectedProfile.userId ? updatedProfile : item));
    setDraft(nextProfile);
    setStatus(result.mode === "firebase" ? "User profile saved to Firebase" : "User profile saved locally");
    setIsSaving(false);
    onAction("Admin changes saved");
  }

  async function createAdminUser() {
    const nextProfile = normalizeProfileDraft(newUserDraft);
    setIsSaving(true);
    setStatus("Creating managed user...");
    try {
      const result = await createManagedUserProfile(nextProfile, newUserEmail);
      const createdProfile: AdminUserProfile = {
        ...nextProfile,
        accountType: "managed",
        email: newUserEmail.trim().toLowerCase() || undefined,
        userId: result.userId,
        updatedAt: new Date().toISOString()
      };
      setProfiles((current) => [createdProfile, ...current]);
      setSelectedId(result.userId);
      setDraft(nextProfile);
      setNewUserDraft(createBlankManagedProfile());
      setNewUserEmail("");
      setShowCreateUser(false);
      setStatus(result.mode === "firebase" ? "Managed user created" : "Managed user created locally");
      onAction("User created");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create user");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteSelectedUser() {
    if (!selectedProfile) return;

    const confirmed = window.confirm(`Remove ${selectedProfile.name} from AceTrack management? This deletes their app profile and GPS card, not their Firebase Auth login.`);
    if (!confirmed) return;

    setIsDeletingUser(true);
    setStatus("Deleting user profile...");
    try {
      const result = await deleteUserProfile(selectedProfile.userId);
      setProfiles((current) => current.filter((item) => item.userId !== selectedProfile.userId));
      setSelectedId("");
      setDraft(undefined);
      setStatus(result.mode === "firebase" ? "User profile deleted" : "User profile removed locally");
      onAction("User profile deleted");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not delete user profile");
    } finally {
      setIsDeletingUser(false);
    }
  }

  return (
    <section className="screen content admin-screen">
      <header className="simple-header admin-header">
        <p className="eyebrow"><ShieldCheck size={15} /> Super Admin · {adminEmail}</p>
        <h1>Control center.</h1>
        <p>Toggle app features live, broadcast announcements, export AI training data, and manage player accounts.</p>
      </header>

      <article className="admin-controls-card">
        <div className="section-row">
          <div>
            <p className="eyebrow">Feature Controls</p>
            <h2>Live App Switches</h2>
          </div>
          <button
            className="ghost-button"
            disabled={savingFlags}
            onClick={() => onSaveFeatureFlags({ ...DEFAULT_FEATURE_FLAGS })}
          >
            Reset all ON
          </button>
        </div>

        <div className="admin-flag-grid">
          {(
            [
              ["aiCamera", "AI Camera & Vision", "Rear camera, stream URL & court calibration"],
              ["aiAutoScore", "AI Live Auto-Score", "Automatic point scoring on line calls"],
              ["liveFeedUrl", "Live Feed URL & Video", "Shareable spectator link + WebRTC video"],
              ["aiCoach", "AI Coach Chat", "Coach tab, match analysis & practice plans"],
              ["social", "Social & Nearby GPS", "Friends, challenges, GPS & tennis courts"],
              ["watchRemote", "Apple Watch Remote", "Wrist scoring remote & watch simulator"],
              ["shareCards", "Share Cards & Clips", "Match posters & highlight replay clips"],
              ["voiceScoring", "Voice Umpire & Mic", "Hands-free voice commands & audio calls"],
              ["paidPlansEnabled", "Pro Billing & Paywall", "OFF = 100% free for everyone · ON = show Stripe upgrade card (your Admin stays free)"]
            ] as const
          ).map(([key, label, desc]) => {
            const enabled = Boolean(featureFlags[key]);
            return (
              <button
                key={key}
                type="button"
                className={enabled ? "admin-flag-row is-on" : "admin-flag-row is-off"}
                disabled={savingFlags}
                onClick={() => toggleFlag(key)}
              >
                <div>
                  <strong>{label}</strong>
                  <small>{desc}</small>
                </div>
                <span className={enabled ? "admin-flag-pill is-on" : "admin-flag-pill is-off"}>
                  {enabled ? "ON" : "OFF"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="admin-default-plan-row">
          <label htmlFor="admin-default-plan-select">
            <strong>Default plan for unassigned / guest users</strong>
            <small>Applies to users who don&apos;t have an explicit plan assigned yet</small>
          </label>
          <select
            id="admin-default-plan-select"
            value={featureFlags.defaultPlan ?? "elite"}
            disabled={savingFlags}
            onChange={(e) => updateDefaultPlan(e.target.value as PlanTier)}
          >
            <option value="elite">Elite (All features open)</option>
            <option value="pro">Pro (AI Camera, Coach, Watch)</option>
            <option value="free">Free (Core scoring &amp; social)</option>
          </select>
        </div>

        <div className="admin-banner-editor">
          <label htmlFor="admin-banner-input">Global announcement banner (leave empty to hide)</label>
          <div className="admin-banner-row">
            <input
              id="admin-banner-input"
              type="text"
              value={bannerDraft}
              onChange={(e) => setBannerDraft(e.target.value)}
              placeholder="e.g. Weekend tournament starts Saturday at 9 AM!"
            />
            <button className="hero-action compact" disabled={savingFlags} onClick={saveBanner}>
              Save Banner
            </button>
          </div>
        </div>

        <div className="admin-ai-data-row">
          <div>
            <strong>AI Training Feedback Loop</strong>
            <small>{aiSamples.length} labeled correction sample{aiSamples.length === 1 ? "" : "s"} collected on this device</small>
          </div>
          <button className="ghost-button" onClick={exportAiSamples}>
            <Download size={16} /> Export JSON
          </button>
        </div>
      </article>

      <article className="admin-support-inbox">
        <div className="section-row">
          <div>
            <p className="eyebrow">From AI Coach Chat</p>
            <h2>
              Admin Support Inbox{" "}
              {openSupportCount > 0 && <span className="support-open-badge">{openSupportCount} open</span>}
            </h2>
          </div>
          <div className="admin-support-controls">
            <button
              type="button"
              className={supportFilter === "open" ? "coach-chip active" : "coach-chip"}
              onClick={() => setSupportFilter("open")}
            >
              Active
            </button>
            <button
              type="button"
              className={supportFilter === "all" ? "coach-chip active" : "coach-chip"}
              onClick={() => setSupportFilter("all")}
            >
              All ({supportMessages.length})
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={loadingSupport}
              onClick={() => void refreshSupportInbox()}
            >
              <RotateCcw size={14} /> Refresh
            </button>
          </div>
        </div>

        {visibleSupportMessages.length === 0 ? (
          <p className="admin-support-empty">
            {loadingSupport
              ? "Loading support messages..."
              : "No support messages here yet. Users can message you directly from the AI Coach Support button."}
          </p>
        ) : (
          <div className="admin-support-list">
            {visibleSupportMessages.map((item) => (
              <div key={item.id} className="admin-support-card">
                <div className="admin-support-meta">
                  <div>
                    <strong>{item.userName}</strong>
                    {item.userEmail && <span> · {item.userEmail}</span>}
                    {item.mascotName && <span> · via {item.mascotName}</span>}
                  </div>
                  <div className="admin-support-badges">
                    <span className="support-cat-tag">{item.category}</span>
                    <span className={`support-status-pill is-${item.status}`}>{item.status}</span>
                  </div>
                </div>
                <p className="admin-support-body">{item.message}</p>
                {item.recentContext && (
                  <details className="admin-support-context">
                    <summary>Recent Coach chat context</summary>
                    <pre>{item.recentContext}</pre>
                  </details>
                )}
                {item.adminReply && (
                  <div className="coach-support-reply">
                    <strong>Your reply:</strong>
                    <p>{item.adminReply}</p>
                  </div>
                )}
                <div className="admin-support-reply-row">
                  <input
                    type="text"
                    value={replyDrafts[item.id] ?? ""}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Write a reply back to this player..."
                  />
                  <button
                    type="button"
                    className="hero-action compact"
                    disabled={replyingId === item.id}
                    onClick={() => void handleAdminSupportReply(item, "replied")}
                  >
                    <Send size={14} /> Reply
                  </button>
                  {item.status !== "resolved" && (
                    <button
                      type="button"
                      className="ghost-button"
                      disabled={replyingId === item.id}
                      onClick={() => void handleAdminSupportReply(item, "resolved")}
                    >
                      <Check size={14} /> Resolve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      <div className="admin-stats">
        <Metric label="Profiles" value={String(profiles.length)} />
        <Metric label="Avg Ace Level" value={String(averageLevel)} />
        <Metric label="Total Progress" value={totalXp.toLocaleString()} />
      </div>

      <label className="admin-search">
        <span>Search users</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, city, points, or user id" />
      </label>
      <button className="ghost-button admin-refresh" disabled={isLoadingUsers} onClick={() => loadAdminProfiles()}>
        <RotateCcw size={17} /> {isLoadingUsers ? "Refreshing..." : "Refresh users"}
      </button>
      <button className="hero-action compact admin-create-toggle" onClick={() => setShowCreateUser((visible) => !visible)}>
        <UserPlus size={18} /> {showCreateUser ? "Close creator" : "Create user"}
      </button>

      {showCreateUser && (
        <article className="admin-create-card">
          <div className="section-row">
            <h2>Create managed user</h2>
            <button className="text-button" disabled={isSaving} onClick={createAdminUser}>{isSaving ? "Creating..." : "Create"}</button>
          </div>
          <div className="edit-grid admin-form">
            <label>
              <span>Name</span>
              <input value={newUserDraft.name} onChange={(event) => updateNewUser("name", event.target.value)} />
            </label>
            <label>
              <span>Email</span>
              <input value={newUserEmail} onChange={(event) => setNewUserEmail(event.target.value)} placeholder="optional@email.com" type="email" />
            </label>
            <label>
              <span>Location</span>
              <input value={newUserDraft.location} onChange={(event) => updateNewUser("location", event.target.value)} />
            </label>
            <p className="save-status">Match points start at 0 and are earned from saved matches.</p>
          </div>
        </article>
      )}

      <div className="admin-layout">
        <div className="admin-list" aria-label="User profiles">
          {filteredProfiles.map((item) => (
            <button className={item.userId === selectedId ? "admin-row active" : "admin-row"} key={item.userId} onClick={() => setSelectedId(item.userId)}>
              <Portrait className={item.portrait} initials={item.avatar} photoDataUrl={item.photoDataUrl} />
              <span>
                <strong>{item.name}</strong>
                <small>{item.location} · {item.rating}{item.email ? ` · ${item.email}` : ""}</small>
                <em>{item.userId}</em>
              </span>
              <b>{PLAN_LABELS[item.plan ?? "free"]}</b>
            </button>
          ))}
          {!filteredProfiles.length && (
            <div className="admin-empty">
              <strong>{query ? "No matching users" : "No users visible"}</strong>
              <span>{query ? "Try a different name, city, points, or user id." : status}</span>
            </div>
          )}
        </div>

        <article className="admin-editor">
          <div className="section-row">
            <h2>{draft ? "Edit selected user" : "Select a user"}</h2>
            <button className="text-button" disabled={!draft || isSaving} onClick={saveAdminProfile}>{isSaving ? "Saving..." : "Save"}</button>
          </div>
          {draft ? (
            <>
              <div className="admin-user-card">
                <Portrait className={`${draft.portrait} large`} initials={draft.avatar} photoDataUrl={draft.photoDataUrl} />
                <div>
                  <strong>{draft.name}</strong>
                  <span>{selectedProfile?.userId}</span>
                  {selectedProfile?.email && <span>{selectedProfile.email}</span>}
                  <small>Updated {selectedProfile?.updatedAt ? new Date(selectedProfile.updatedAt).toLocaleDateString() : "recently"}</small>
                </div>
              </div>
              <div className="edit-grid admin-form">
                <label>
                  <span>Name</span>
                  <input value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} />
                </label>
                <label>
                  <span>Location</span>
                  <input value={draft.location} onChange={(event) => updateDraft("location", event.target.value)} />
                </label>
                <p className="save-status">Ace level and XP are read-only here. They update from matches and rewarded actions.</p>
                <label>
                  <span>Racket</span>
                  <input value={draft.equipment.racket} onChange={(event) => updateEquipment("racket", event.target.value)} />
                </label>
                <label>
                  <span>Strings</span>
                  <input value={draft.equipment.strings} onChange={(event) => updateEquipment("strings", event.target.value)} />
                </label>
              </div>

              <div className="admin-sub-section">
                <p className="eyebrow">Subscription & Plan</p>
                <div className="admin-plan-row">
                  <label>
                    <span>Plan tier</span>
                    <select
                      aria-label="User subscription plan"
                      value={draft.plan ?? "free"}
                      onChange={(e) => updateDraftPlan(e.target.value as PlanTier)}
                    >
                      <option value="free">Free (Core scoring & social)</option>
                      <option value="pro">Pro (+ AI Camera, Auto-Score, Coach, Watch)</option>
                      <option value="elite">Elite (All features + Live Video Feed URL)</option>
                    </select>
                  </label>
                  <label>
                    <span>Status</span>
                    <select
                      aria-label="User subscription status"
                      value={draft.subscriptionStatus ?? "active"}
                      onChange={(e) => updateDraftSubscriptionStatus(e.target.value as SubscriptionStatus)}
                    >
                      <option value="active">Active</option>
                      <option value="trial">Trial</option>
                      <option value="suspended">Suspended (Free tier only)</option>
                    </select>
                  </label>
                </div>

                <p className="eyebrow">Per-User Feature Overrides</p>
                <div className="admin-user-flags">
                  {FEATURE_CATALOG.map((feat) => {
                    const isTargetAdmin = selectedProfile?.email?.toLowerCase() === ADMIN_EMAIL;
                    const resolved = getEffectiveFeatureState(featureFlags, draft, feat.key, isTargetAdmin);
                    const overrideVal = draft.featureOverrides?.[feat.key];
                    const mode: "default" | "on" | "off" =
                      overrideVal === true ? "on" : overrideVal === false ? "off" : "default";
                    return (
                      <div key={feat.key} className="admin-user-flag-item">
                        <div>
                          <strong>{feat.label}</strong>
                          <small>
                            Effective:{" "}
                            <b className={resolved.allowed ? "flag-allowed" : "flag-blocked"}>
                              {resolved.allowed ? "Allowed" : "Blocked"}
                            </b>{" "}
                            ({resolved.source})
                          </small>
                        </div>
                        <div className="admin-tri-toggle" role="group" aria-label={`${feat.label} override`}>
                          <button
                            type="button"
                            className={mode === "default" ? "active" : ""}
                            onClick={() => setDraftFeatureOverride(feat.key, "default")}
                          >
                            Plan
                          </button>
                          <button
                            type="button"
                            className={mode === "on" ? "active is-on" : ""}
                            onClick={() => setDraftFeatureOverride(feat.key, "on")}
                          >
                            Allow
                          </button>
                          <button
                            type="button"
                            className={mode === "off" ? "active is-off" : ""}
                            onClick={() => setDraftFeatureOverride(feat.key, "off")}
                          >
                            Block
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <p className="save-status">{status}</p>
              <div className="button-pair">
                <button className="hero-action compact" disabled={isSaving} onClick={saveAdminProfile}><ShieldCheck size={18} /> {isSaving ? "Saving..." : "Save user"}</button>
                <button className="ghost-button" onClick={() => selectedProfile && setDraft(stripAdminFields(selectedProfile))}>Reset edits</button>
              </div>
              <button className="danger-button admin-delete-user" disabled={isDeletingUser} onClick={deleteSelectedUser}>
                <Trash2 size={18} /> {isDeletingUser ? "Deleting..." : selectedProfile?.accountType === "managed" ? "Delete managed user" : "Delete app profile"}
              </button>
            </>
          ) : (
            <p className="admin-empty">{status}</p>
          )}
        </article>
      </div>
    </section>
  );
}

function AceTrackWordmark() {
  return (
    <div className="wordmark" aria-label="AceTrack">
      <span><TennisBall /></span>
      <strong>AceTrack</strong>
    </div>
  );
}

function InfoCard({ icon: Icon, title, value, onClick }: { icon: typeof Home; title: string; value: string; onClick?: () => void }) {
  return (
    <button className="info-card" onClick={onClick}>
      <span className="icon-orb"><Icon size={22} /></span>
      <span>{title}</span>
      <strong>{value}</strong>
      <ArrowRight size={20} />
    </button>
  );
}

function ChallengeInboxCard({
  action,
  count,
  onAccept,
  onDismiss
}: {
  action: SocialAction;
  count: number;
  onAccept: (action: SocialAction) => void | Promise<void>;
  onDismiss: (action: SocialAction) => void | Promise<void>;
}) {
  return (
    <article className="challenge-card">
      <div>
        <p className="eyebrow"><Trophy size={14} /> Challenge</p>
        <h2>{action.fromProfile.name} challenged you</h2>
        <span>{action.fromProfile.rating}{count > 1 ? ` · ${count - 1} more pending` : ""}</span>
      </div>
      <Portrait className={action.fromProfile.portrait} initials={action.fromProfile.avatar} />
      <div className="button-pair">
        <button className="hero-action compact" onClick={() => onAccept(action)}><Check size={17} /> Accept</button>
        <button className="ghost-button" onClick={() => onDismiss(action)}><X size={17} /> Dismiss</button>
      </div>
    </article>
  );
}

function ChallengeBanner({
  action,
  onAccept,
  onClose,
  onDismiss
}: {
  action: SocialAction;
  onAccept: (action: SocialAction) => void | Promise<void>;
  onClose: () => void;
  onDismiss: (action: SocialAction) => void | Promise<void>;
}) {
  return (
    <aside className="challenge-banner" role="dialog" aria-label="Incoming challenge">
      <Portrait className={action.fromProfile.portrait} initials={action.fromProfile.avatar} />
      <div>
        <strong>{action.fromProfile.name} challenged you</strong>
        <span>{action.fromProfile.rating}</span>
      </div>
      <button onClick={() => onAccept(action)}><Check size={16} /> Accept</button>
      <button className="quiet" onClick={() => onDismiss(action)}><X size={16} /> No</button>
      <button className="close" aria-label="Close challenge banner" onClick={onClose}><MoreHorizontal size={18} /></button>
    </aside>
  );
}

function EmptyState({
  actionLabel,
  icon: Icon,
  message,
  title,
  onAction
}: {
  actionLabel?: string;
  icon: typeof Home;
  message: string;
  title: string;
  onAction?: () => void;
}) {
  return (
    <article className="empty-state">
      <span><Icon size={22} /></span>
      <strong>{title}</strong>
      <p>{message}</p>
      {actionLabel && onAction && <button className="ghost-button" onClick={onAction}>{actionLabel}</button>}
    </article>
  );
}

function TennisCourtMapCard({
  cityQuery,
  courtCheckIns,
  courtDirections,
  courtKind,
  courtVotes,
  courts,
  isLoading,
  loadingDirectionsId,
  locationContext,
  origin,
  radiusKm,
  status,
  topRatedOnly,
  onCheckInCourt,
  onCityQueryChange,
  onHostHit,
  onInviteCourt,
  onKindChange,
  onLoadDirections,
  onRefresh,
  onSearchCity,
  onShareCourt,
  onToggleTopRated,
  onVoteCourt
}: {
  cityQuery: string;
  courtCheckIns: Record<string, CourtCheckIn[]>;
  courtDirections: Record<string, CourtDirections>;
  courtKind: CourtKind;
  courtVotes: Record<string, CourtVoteRecord>;
  courts: TennisCourt[];
  isLoading: boolean;
  loadingDirectionsId?: string;
  locationContext?: LocationContext;
  origin?: GpsPoint;
  radiusKm: number;
  status: string;
  topRatedOnly: boolean;
  onCheckInCourt: (court: TennisCourt, status: CourtConditionStatus) => void;
  onCityQueryChange: (city: string) => void;
  onHostHit: (court: TennisCourt) => void;
  onInviteCourt: (court: TennisCourt) => void;
  onKindChange: (kind: CourtKind) => void;
  onLoadDirections: (court: TennisCourt) => void;
  onRefresh: () => void | Promise<void>;
  onSearchCity: () => void | Promise<void>;
  onShareCourt: (court: TennisCourt) => void;
  onToggleTopRated: () => void;
  onVoteCourt: (courtId: string, vote: "like" | "dislike") => void;
}) {
  const [openCheckInCourtId, setOpenCheckInCourtId] = useState<string | null>(null);
  const filteredCourts = courts.filter((court) => {
    if (courtKind === "indoor" && court.environment !== "indoor" && court.environment !== "both") return false;
    if (courtKind === "outdoor" && court.environment === "indoor") return false;
    if (topRatedOnly && (court.rating ?? 0) < 4.3) return false;
    return true;
  });
  const markers = origin ? createCourtMapMarkers(origin, filteredCourts, radiusKm) : [];
  const mapTiles = origin ? createOsmTileGrid(origin, radiusKm) : [];
  const visibleCourts = filteredCourts.slice(0, 10);
  const weather = locationContext?.weather;
  const area = locationContext?.area;

  return (
    <article className="tennis-court-card">
      <div className="section-row">
        <div>
          <p className="eyebrow">Tennis courts & clubs</p>
          <h2>Find courts & play</h2>
        </div>
        <button className="text-button" disabled={isLoading} onClick={onRefresh}>
          {isLoading ? "Searching..." : courts.length ? "Refresh GPS" : "Use GPS"}
        </button>
      </div>

      <form
        className="court-city-search"
        onSubmit={(event) => {
          event.preventDefault();
          onSearchCity();
        }}
      >
        <input
          aria-label="Search courts by city or neighborhood"
          onChange={(event) => onCityQueryChange(event.target.value)}
          placeholder="Search city or neighborhood (e.g. Toronto)"
          value={cityQuery}
        />
        <button className="ghost-button" disabled={isLoading} type="submit">
          Search
        </button>
      </form>

      <div className="court-kind-pills">
        {(
          [
            ["all", "All Courts"],
            ["indoor", "Indoor"],
            ["outdoor", "Outdoor"],
            ["clubs", "Clubs"]
          ] as const
        ).map(([kind, label]) => (
          <button
            className={courtKind === kind ? "active" : ""}
            key={kind}
            onClick={() => onKindChange(kind)}
            type="button"
          >
            {label}
          </button>
        ))}
        <button
          className={topRatedOnly ? "active" : ""}
          onClick={onToggleTopRated}
          type="button"
        >
          ★ 4.3+ Quality
        </button>
      </div>

      {(area || weather) && (
        <div className={`court-weather-strip ${weather?.playability.status || "ideal"}`}>
          <div>
            <strong>{area?.label || "Court conditions"}</strong>
            {weather && (
              <span>
                {weather.tempC !== undefined ? `${weather.tempC}°C` : ""}
                {weather.windKmh !== undefined ? ` · ${weather.windKmh} km/h wind` : ""}
                {weather.precipChance > 0 ? ` · ${weather.precipChance}% rain` : ""}
              </span>
            )}
          </div>
          {weather && <span className="playability-pill">{weather.playability.label}</span>}
        </div>
      )}

      <p className="court-map-status">{status}</p>
      <div className={origin ? "court-map-shell" : "court-map-shell empty"}>
        {origin ? (
          <>
            {mapTiles.map((tile) => (
              <img
                alt=""
                aria-hidden="true"
                className="court-map-tile"
                key={tile.key}
                src={tile.url}
                style={{ left: tile.left, top: tile.top }}
              />
            ))}
            <span className="court-marker self" style={{ left: "50%", top: "50%" }}><MapPin size={15} /></span>
            {markers.map((marker) => (
              <a
                aria-label={`${marker.name} on map`}
                className="court-marker"
                href={getMapsUrl(marker)}
                key={marker.id}
                rel="noreferrer"
                style={{ left: marker.left, top: marker.top }}
                target="_blank"
                title={marker.name}
              >
                <MapPin size={15} />
              </a>
            ))}
            <span className="map-attribution">OpenStreetMap</span>
          </>
        ) : (
          <div className="court-map-empty">
            <MapPin size={22} />
            <strong>Share GPS or search a city above</strong>
          </div>
        )}
      </div>
      <div className="court-list">
        {visibleCourts.map((court) => {
          const dirs = courtDirections[court.id];
          const isLoadingDirs = loadingDirectionsId === court.id;
          const voteRecord = courtVotes[court.id] ?? { likes: 0, dislikes: 0 };
          const latestCheckIn = courtCheckIns[court.id]?.[0];
          const envBadge = court.environment === "indoor" ? "Indoor" : court.environment === "both" ? "Indoor · Outdoor" : "Outdoor";
          return (
            <div className="court-row rich-court-row" key={court.id}>
              <div className="court-row-top">
                <div className="court-row-body">
                  <div className="court-row-title">
                    <strong>{court.name}</strong>
                  </div>
                  <div className="court-badges-row">
                    <span className={`court-env-pill ${court.environment || "outdoor"}`}>{envBadge}</span>
                    {court.quality && <span className={`court-quality-pill ${court.quality.tier}`}>{court.quality.label}</span>}
                    {typeof court.rating === "number" && (
                      <span className="court-rating-pill">
                        <Star size={12} /> {court.rating.toFixed(1)}
                        {typeof court.reviews === "number" ? ` (${court.reviews})` : ""}
                      </span>
                    )}
                    {latestCheckIn && (
                      <span className={`court-checkin-pill ${latestCheckIn.status}`}>
                        <Check size={11} /> {latestCheckIn.label}
                      </span>
                    )}
                  </div>
                  <small>
                    {court.distance}
                    {court.openNow ? ` · ${court.openNow}` : ""}
                    {court.details && !court.openNow ? ` · ${court.details}` : ""}
                  </small>
                  {court.address && <small className="court-address-line">{court.address}</small>}
                  {dirs && (dirs.walk || dirs.drive) && (
                    <small className="court-eta-line">
                      {dirs.walk ? `${dirs.walk.minutes} min walk` : ""}
                      {dirs.walk && dirs.drive ? " · " : ""}
                      {dirs.drive ? `${dirs.drive.minutes} min drive` : ""}
                    </small>
                  )}
                </div>
              </div>
              {openCheckInCourtId === court.id && (
                <div className="court-checkin-picker">
                  <span>Live court report:</span>
                  {COURT_CONDITION_OPTIONS.map((opt) => (
                    <button
                      key={opt.status}
                      onClick={() => {
                        onCheckInCourt(court, opt.status);
                        setOpenCheckInCourtId(null);
                      }}
                      type="button"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="court-row-footer">
                <div className="court-vote-group">
                  <button
                    aria-label={`Like ${court.name}`}
                    className={voteRecord.userVote === "like" ? "court-vote-btn active" : "court-vote-btn"}
                    onClick={() => onVoteCourt(court.id, "like")}
                    type="button"
                  >
                    <ThumbsUp size={13} /> {voteRecord.likes > 0 ? voteRecord.likes : "Like"}
                  </button>
                  <button
                    aria-label={`Dislike ${court.name}`}
                    className={voteRecord.userVote === "dislike" ? "court-vote-btn dislike active" : "court-vote-btn"}
                    onClick={() => onVoteCourt(court.id, "dislike")}
                    type="button"
                  >
                    <ThumbsDown size={13} /> {voteRecord.dislikes > 0 ? voteRecord.dislikes : ""}
                  </button>
                  <button
                    className="court-vote-btn"
                    onClick={() => setOpenCheckInCourtId((id) => (id === court.id ? null : court.id))}
                    type="button"
                  >
                    <Check size={13} /> Status
                  </button>
                </div>
                <div className="court-row-actions">
                  <button className="court-mini-btn primary" onClick={() => onHostHit(court)} type="button">
                    <Plus size={13} /> Host Hit
                  </button>
                  <button className="court-mini-btn" onClick={() => onInviteCourt(court)} type="button">
                    <UserPlus size={13} /> Invite
                  </button>
                  <button className="court-mini-btn" onClick={() => onShareCourt(court)} type="button">
                    <Share2 size={13} /> Share
                  </button>
                  {origin && !dirs && (
                    <button
                      className="court-mini-btn"
                      disabled={isLoadingDirs}
                      onClick={() => onLoadDirections(court)}
                      type="button"
                    >
                      {isLoadingDirs ? "..." : "ETA"}
                    </button>
                  )}
                  <a className="court-mini-btn" href={getMapsUrl(court)} rel="noreferrer" target="_blank">
                    Maps <ArrowRight size={13} />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
        {!visibleCourts.length && (
          <div className="court-empty-row">
            <strong>{origin ? "No courts match this filter" : "No court search yet"}</strong>
            <span>{origin ? "Try switching between All, Indoor, Outdoor, or clearing the 4.3+ filter." : "Tap Use GPS or search any city above to discover courts."}</span>
          </div>
        )}
      </div>
    </article>
  );
}

function MiniMatchScore({ record }: { record: MatchRecord }) {
  const displaySets = record.sets.filter((set) => set.games[0] > 0 || set.games[1] > 0 || set.winner !== undefined).slice(0, 3);
  const sets = displaySets.length ? displaySets : [{ games: [0, 0] as [number, number] }];

  return (
    <div className="mini-score">
      <span>SET</span>{sets.map((_, index) => <b key={`h-${index}`}>{index + 1}</b>)}
      {sets.map((set, index) => <strong className={set.winner === 0 ? "won" : ""} key={`a-${index}`}>{set.games[0]}</strong>)}
      {sets.map((set, index) => <strong className={set.winner === 1 ? "won" : ""} key={`b-${index}`}>{set.games[1]}</strong>)}
    </div>
  );
}

function PlayerScore({
  name,
  meta,
  avatar,
  photoDataUrl,
  portrait,
  score
}: {
  name: string;
  meta: string;
  avatar: string;
  photoDataUrl?: string;
  portrait: string;
  score: string;
}) {
  return (
    <div className="player-score">
      <Portrait className={portrait} initials={avatar} photoDataUrl={photoDataUrl} />
      <div>
        <h2>{name}</h2>
        <p>{meta}</p>
      </div>
      <strong>{score}</strong>
    </div>
  );
}

function StatBalance({ label, values }: { label: string; values: [number, number] }) {
  const total = values[0] + values[1];
  const balance = total ? Math.round((values[0] / total) * 100) : 50;

  return (
    <div className="stat-balance">
      <strong>{values[0]}</strong>
      <div>
        <span>{label}</span>
        <i><b style={{ width: `${balance}%` }} /></i>
      </div>
      <strong>{values[1]}</strong>
    </div>
  );
}

function FeedbackCard({
  feedback,
  showSkillValue = true,
  skills,
  subtitle,
  summary,
  title,
  onChange
}: {
  feedback: SkillFeedback;
  showSkillValue?: boolean;
  skills: Array<[string, number]>;
  subtitle: string;
  summary: MatchFeedbackInput;
  title: string;
  onChange: (skill: string, value: -1 | 0 | 1 | undefined) => void;
}) {
  return (
    <article className="feedback-card">
      <div className="section-row">
        <div>
          <p className="eyebrow">Skill feedback</p>
          <h2>{title}</h2>
        </div>
        <span>{summary.tokensUsed}/5 votes · +{summary.bonusPercent}%</span>
      </div>
      <p>{subtitle}</p>
      <div className="feedback-skill-grid">
        {skills.map(([skill, value]) => (
          <div className="feedback-skill-row" key={skill}>
            <span>{skill}</span>
            <strong>{showSkillValue ? (getAdjustedSkillValue(value, feedback[skill]) / 10).toFixed(1) : getVoteLabel(feedback[skill])}</strong>
            <button className={feedback[skill] === -1 ? "active negative" : ""} aria-label={`Decrease ${skill}`} onClick={() => onChange(skill, feedback[skill] === -1 ? undefined : -1)}><Minus size={16} /></button>
            <button className={feedback[skill] === 0 ? "active neutral" : ""} aria-label={`Keep ${skill}`} onClick={() => onChange(skill, feedback[skill] === 0 ? undefined : 0)}>0</button>
            <button className={feedback[skill] === 1 ? "active positive" : ""} aria-label={`Increase ${skill}`} onClick={() => onChange(skill, feedback[skill] === 1 ? undefined : 1)}><Plus size={16} /></button>
          </div>
        ))}
      </div>
    </article>
  );
}

function SetTable({
  profile = user,
  playerNames,
  sets,
  full = false,
  title = "Set"
}: {
  profile?: UserProfile;
  playerNames?: [string, string];
  sets: ReturnType<typeof getCompletedSets>;
  full?: boolean;
  title?: string;
}) {
  const displaySets = sets.length ? sets : [{ games: [0, 0] as [number, number] }];
  const paddedSets = full ? [...displaySets, ...Array.from({ length: Math.max(0, 5 - displaySets.length) }, () => undefined)] : displaySets;
  const rowNames = playerNames ? playerNames.map(getCompactSideName) : [profile.shortName, opponent.shortName];
  return (
    <table className="set-table">
      <thead>
        <tr><th>{title}</th>{paddedSets.map((_, index) => <th key={index}>{index + 1}</th>)}</tr>
      </thead>
      <tbody>
        {[[rowNames[0], 0], [rowNames[1], 1]].map(([name, playerIndex]) => (
          <tr key={name}>
            <td>{name}</td>
            {paddedSets.map((set, index) => <td key={index}>{set ? set.games[playerIndex as 0 | 1] : "-"}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Metric({ label, value, delta }: { label: string; value: string; delta?: string }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong>{delta && <em>{delta}</em>}</div>;
}

function BottomNav({
  active,
  featureFlags,
  isAdmin,
  onNavigate
}: {
  active: Screen;
  featureFlags: AppFeatureFlags;
  isAdmin: boolean;
  onNavigate: (screen: Screen) => void;
}) {
  const filteredNav = navItems.filter((item) => {
    if (item.screen === "coach" && !featureFlags.aiCoach) return false;
    if (item.screen === "social" && !featureFlags.social) return false;
    if (item.screen === "highlights" && !featureFlags.shareCards) return false;
    return true;
  });
  const visibleItems = isAdmin
    ? [...filteredNav, { screen: "admin" as Screen, label: "Admin", icon: ShieldCheck }]
    : filteredNav;

  return (
    <nav className="bottom-nav" style={{ gridTemplateColumns: `repeat(${visibleItems.length}, minmax(0, 1fr))` }}>
      {visibleItems.map(({ screen, label, icon: Icon }) => (
        <button className={active === screen ? "active" : ""} key={screen} onClick={() => onNavigate(screen)}>
          <Icon size={20} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

function MenuIcon() {
  return <span className="menu-lines" aria-hidden="true"><i /><i /><i /></span>;
}

function getPublicAppOrigin(): string {
  const { origin, hostname } = window.location;
  // Vercel deployment/preview URLs (*-flavios-projects-*.vercel.app) are behind Vercel SSO;
  // always point QR codes and shared links to the public production alias.
  if (/^acetrack-skln-[a-z0-9-]+-flavios-projects-[a-z0-9]+\.vercel\.app$/i.test(hostname)) {
    return "https://acetrack-skln.vercel.app";
  }
  return origin;
}

function getWatchParam(): string | undefined {
  const value = new URLSearchParams(window.location.search).get("watch")?.trim();
  return value || undefined;
}

function getPairParam(): string | undefined {
  const raw = new URLSearchParams(window.location.search).get("pair")?.trim();
  if (!raw) return undefined;
  return normalizePairCode(raw) || undefined;
}

function getRemoteRouteParams(): RemoteRouteParams | undefined {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get("remote") || params.get("r");
  const token = params.get("token") || params.get("t");
  if (!sessionId || !token) return undefined;

  return {
    players: [params.get("a") || "Player", params.get("b") || "Opponent"],
    sessionId,
    token,
    broadcastId: params.get("feed") || params.get("f") || undefined,
    pairCode: params.get("code") || params.get("c") || undefined
  };
}

function getRemoteScoringUrl(session: MatchRemoteSession) {
  const url = new URL("/", getPublicAppOrigin());
  url.searchParams.set("r", session.id);
  url.searchParams.set("t", session.token);
  if (session.players[0] && session.players[0] !== "Player") url.searchParams.set("a", session.players[0]);
  if (session.players[1] && session.players[1] !== "Opponent") url.searchParams.set("b", session.players[1]);
  if (session.broadcastId) url.searchParams.set("f", session.broadcastId);
  if (session.pairCode) url.searchParams.set("c", session.pairCode);
  return url.toString();
}

function normalizeMatchOptions(options: MatchOptions, fallbackName: string): MatchOptions {
  const normalized: MatchOptions = {
    ...defaultMatchOptions,
    ...options,
    sideUserIds: [
      options.sideUserIds?.[0] ?? "",
      options.sideUserIds?.[1] ?? ""
    ],
    sideA: [
      options.sideA?.[0]?.trim() || fallbackName || defaultMatchOptions.sideA[0],
      options.sideA?.[1]?.trim() || defaultMatchOptions.sideA[1]
    ],
    sideB: [
      options.sideB?.[0]?.trim() || defaultMatchOptions.sideB[0],
      options.sideB?.[1]?.trim() || defaultMatchOptions.sideB[1]
    ]
  };

  return normalized.singles
    ? { ...normalized, server: normalized.server >= 2 ? 2 : 0 }
    : normalized;
}

function getSideDisplay(options: MatchOptions, side: 0 | 1) {
  const names = side === 0 ? options.sideA : options.sideB;
  return options.singles ? names[0] : `${names[0]} / ${names[1]}`;
}

function getMatchSideNames(options: MatchOptions): [string, string] {
  return [getSideDisplay(options, 0), getSideDisplay(options, 1)];
}

function getInitialServerSide(options: MatchOptions): 0 | 1 {
  return options.server < 2 ? 0 : 1;
}

function getCompactSideName(name: string) {
  return name
    .split("/")
    .map((part) => part.trim().split(" ")[0])
    .filter(Boolean)
    .join(" / ");
}

function getSpeechRecognitionConstructor() {
  const browserWindow = window as typeof window & {
    SpeechRecognition?: new () => {
      start: () => void;
      stop: () => void;
      abort?: () => void;
      continuous?: boolean;
      interimResults?: boolean;
      lang?: string;
      onend: (() => void) | null;
      onerror: ((event: unknown) => void) | null;
      onresult: ((event: unknown) => void) | null;
    };
    webkitSpeechRecognition?: new () => {
      start: () => void;
      stop: () => void;
      abort?: () => void;
      continuous?: boolean;
      interimResults?: boolean;
      lang?: string;
      onend: (() => void) | null;
      onerror: ((event: unknown) => void) | null;
      onresult: ((event: unknown) => void) | null;
    };
  };

  return browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;
}

function getSpeechTranscript(event: unknown) {
  const resultEvent = event as {
    results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
    resultIndex?: number;
  };
  const index = resultEvent.resultIndex ?? 0;
  return resultEvent.results?.[index]?.[0]?.transcript?.trim() ?? "";
}

function playUiSound(kind: "end" | "opponent" | "point" | "start" | "tap" | "undo", enabled: boolean) {
  if (!enabled) return;

  try {
    if (kind === "point" || kind === "opponent") {
      playRacketHit();
      return;
    }
    if (kind === "start") {
      playAceChime();
      return;
    }
    if (kind === "end") {
      playCrowdCheer();
      return;
    }

    // Fast, simple feedback for tap / undo
    const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return;

    const audioContext = new AudioContextConstructor();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const frequencies = {
      end: 240,
      opponent: 360,
      point: 620,
      start: 520,
      tap: 300,
      undo: 260
    };

    oscillator.type = "sine";
    oscillator.frequency.value = frequencies[kind];
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.16);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.18);
  } catch {
    // Sound is a progressive enhancement.
  }
}

function announceScore(next: MatchState, players: [string, string], tag: PointTag, scorer: 0 | 1, enabled: boolean, isCorrection: boolean = false) {
  if (!enabled || typeof window === "undefined" || !window.speechSynthesis) return;

  // Cancel any ongoing speech so the umpire announces immediately
  window.speechSynthesis.cancel();

  let announcement = "";

  if (isCorrection) {
    announcement += "Correction. ";
  }

  // 1. Prefix with special events if tagged (only if not correction)
  if (!isCorrection) {
    if (tag.acePlayer !== undefined) {
      announcement += "Ace! ";
    } else if (tag.winnerPlayer !== undefined) {
      announcement += "Winner! ";
    }
  }

  // 2. Determine game/set/match status.
  // `sets` only holds completed sets; `currentSet` is the set in progress.
  // After a completed game: pointScore resets to [0, 0].
  // After a completed set: pointScore and currentSet.games are both [0, 0] and `sets` grew.
  const pointScoreReset = next.pointScore[0] === 0 && next.pointScore[1] === 0;
  const setJustCompleted = pointScoreReset &&
    next.sets.length > 0 &&
    next.currentSet.games[0] === 0 && next.currentSet.games[1] === 0;

  if (next.winner !== undefined) {
    const winnerName = players[next.winner];
    announcement += `Game, set, and match, ${winnerName}.`;
  } else if (setJustCompleted) {
    const setWinnerIndex = next.sets[next.sets.length - 1].winner;
    const winnerName = players[setWinnerIndex!];
    const setNum = next.sets.length;
    const setWord = setNum === 1 ? "first" : setNum === 2 ? "second" : "third";
    announcement += `Game and ${setWord} set, ${winnerName}.`;
  } else if (pointScoreReset) {
    // Game was just completed
    const games = next.currentSet.games;
    announcement += `Game, ${players[scorer]}. `;
    announcement += `The score is ${games[0]} games to ${games[1]}.`;
  } else {
    // Normal score within a game
    if (next.currentSet.tiebreak) {
      const tbPoints = next.pointScore;
      announcement += `${tbPoints[0]} - ${tbPoints[1]}.`;
    } else {
      const getPointsWord = (pts: number) => {
        if (pts === 0) return "Love";
        if (pts === 1) return "15";
        if (pts === 2) return "30";
        if (pts === 3) return "40";
        return "";
      };
      
      const p1 = next.pointScore[0];
      const p2 = next.pointScore[1];
      
      if (p1 === 3 && p2 === 3) {
        announcement += "Deuce.";
      } else if (p1 > 3 || p2 > 3) {
        if (p1 === p2) {
          announcement += "Deuce.";
        } else {
          const advIndex = p1 > p2 ? 0 : 1;
          announcement += `Advantage, ${players[advIndex]}.`;
        }
      } else {
        const w1 = getPointsWord(p1);
        const w2 = getPointsWord(p2);
        if (p1 === p2) {
          announcement += `${w1} all.`;
        } else {
          announcement += `${w1} - ${w2}.`;
        }
      }
    }
  }

  // Speak using SpeechSynthesis
  const utterance = new SpeechSynthesisUtterance(announcement);
  const voices = window.speechSynthesis.getVoices();
  const preferredVoice = voices.find(v => 
    v.lang.startsWith("en") && 
    (v.name.includes("Google") || v.name.includes("Natural") || v.name.includes("Samantha"))
  );
  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }
  
  utterance.rate = 0.95;
  utterance.pitch = 0.92; // Authoritative chair umpire tone
  
  window.speechSynthesis.speak(utterance);
}

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 30000,
      timeout: 12000
    });
  });
}

function toGpsPoint(coords: GeolocationCoordinates): GpsPoint {
  return {
    accuracy: Math.round(coords.accuracy),
    latitude: coords.latitude,
    longitude: coords.longitude
  };
}

async function fetchNearbyTennisCourts(origin: GpsPoint, radiusKm: number): Promise<TennisCourt[]> {
  const radiusMeters = Math.round(radiusKm * 1000);
  const query = `
    [out:json][timeout:18];
    (
      nwr["sport"~"(^|;|,)tennis(;|,|$)"](around:${radiusMeters},${origin.latitude},${origin.longitude});
      nwr["leisure"="pitch"]["sport"="tennis"](around:${radiusMeters},${origin.latitude},${origin.longitude});
      nwr["leisure"="sports_centre"]["sport"~"tennis"](around:${radiusMeters},${origin.latitude},${origin.longitude});
    );
    out center tags 40;
  `;

  const response = await fetch("https://overpass-api.de/api/interpreter", {
    body: new URLSearchParams({ data: query }).toString(),
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    method: "POST"
  });

  if (!response.ok) {
    throw new Error("Could not load tennis courts from OpenStreetMap");
  }

  const payload = await response.json() as {
    elements?: Array<{
      center?: { lat?: number; lon?: number };
      id: number;
      lat?: number;
      lon?: number;
      tags?: Record<string, string>;
      type: string;
    }>;
  };

  const courts = (payload.elements ?? []).flatMap((element) => {
    const lat = typeof element.lat === "number" ? element.lat : element.center?.lat;
    const lng = typeof element.lon === "number" ? element.lon : element.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") return [];

    const distanceKm = getDistanceKm(origin.latitude, origin.longitude, lat, lng);
    if (distanceKm > radiusKm) return [];

    const tags = element.tags ?? {};
    const name = getCourtName(tags);
    const details = getCourtDetails(tags);

    return [{
      details,
      distance: `${distanceKm.toFixed(distanceKm < 10 ? 1 : 0)} km`,
      distanceKm,
      id: `${element.type}-${element.id}`,
      lat,
      lng,
      name
    }];
  });

  return dedupeTennisCourts(courts)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 20);
}

function getCourtLookupRadiusKm(radiusKm: number) {
  return Math.max(1, Math.min(25, Math.round(radiusKm)));
}

function getCourtName(tags: Record<string, string>) {
  return tags.name?.trim() || tags.operator?.trim() || tags.club?.trim() || "Tennis court";
}

function getCourtDetails(tags: Record<string, string>) {
  return [
    tags.surface,
    tags.access && tags.access !== "yes" ? tags.access : undefined,
    tags.indoor === "yes" ? "indoor" : undefined,
    tags.lit === "yes" ? "lights" : undefined
  ].filter(Boolean).join(" · ") || undefined;
}

function dedupeTennisCourts(courts: TennisCourt[]) {
  const seen = new Map<string, TennisCourt>();
  for (const court of courts) {
    const locationKey = `${court.name.toLowerCase()}-${court.lat.toFixed(5)}-${court.lng.toFixed(5)}`;
    const existing = seen.get(locationKey);
    if (!existing || court.details && !existing.details) {
      seen.set(locationKey, court);
    }
  }
  return [...seen.values()];
}

function createCourtMapMarkers(origin: GpsPoint, courts: TennisCourt[], radiusKm: number) {
  const latRadius = Math.max(0.01, radiusKm / 111);
  const lngRadius = Math.max(0.01, radiusKm / (111 * Math.max(0.2, Math.cos(toRadians(origin.latitude)))));

  return courts.slice(0, 12).map((court) => ({
    ...court,
    left: `${clampMapPercent(50 + ((court.lng - origin.longitude) / (lngRadius * 2)) * 100)}%`,
    top: `${clampMapPercent(50 - ((court.lat - origin.latitude) / (latRadius * 2)) * 100)}%`
  }));
}

function createOsmTileGrid(origin: GpsPoint, radiusKm: number) {
  const zoom = radiusKm <= 3 ? 14 : radiusKm <= 8 ? 13 : radiusKm <= 15 ? 12 : 11;
  const tileCount = 2 ** zoom;
  const centerX = Math.floor(lonToTileX(origin.longitude, zoom));
  const centerY = Math.floor(latToTileY(origin.latitude, zoom));
  const tiles: Array<{ key: string; left: string; top: string; url: string }> = [];

  for (let y = -1; y <= 1; y += 1) {
    for (let x = -1; x <= 1; x += 1) {
      const tileX = modulo(centerX + x, tileCount);
      const tileY = Math.max(0, Math.min(tileCount - 1, centerY + y));
      tiles.push({
        key: `${zoom}-${tileX}-${tileY}`,
        left: `${(x + 1) * 33.3333}%`,
        top: `${(y + 1) * 33.3333}%`,
        url: `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`
      });
    }
  }

  return tiles;
}

function lonToTileX(lng: number, zoom: number) {
  return ((lng + 180) / 360) * 2 ** zoom;
}

function latToTileY(lat: number, zoom: number) {
  const radians = toRadians(lat);
  return ((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * 2 ** zoom;
}

function clampMapPercent(value: number) {
  return Math.max(6, Math.min(94, value));
}

function modulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function getMapsUrl(point: Pick<TennisCourt, "lat" | "lng" | "name">) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${point.name} ${point.lat},${point.lng}`)}`;
}

function getDistanceKm(latA: number, lngA: number, latB: number, lngB: number) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(latB - latA);
  const dLng = toRadians(lngB - lngA);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latA)) * Math.cos(toRadians(latB)) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

function toRadians(value: number) {
  return value * Math.PI / 180;
}

function createPrivateHomeArea(coords: GeolocationCoordinates): NonNullable<UserProfile["homeArea"]> {
  const lat = roundPrivateCoordinate(coords.latitude);
  const lng = roundPrivateCoordinate(coords.longitude);
  return {
    accuracy: Math.round(coords.accuracy),
    label: `Home area ${lat.toFixed(2)}, ${lng.toFixed(2)}`,
    lat,
    lng,
    savedAt: new Date().toISOString()
  };
}

function roundPrivateCoordinate(value: number) {
  return Math.round(value * 100) / 100;
}

function isPlaceholderLocation(location: string) {
  return !location.trim() || ["add your club or city", "local club"].includes(location.trim().toLowerCase());
}

function rankNearbyPlayers(players: NearbyPlayer[]) {
  return [...players]
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .map((player, index) => ({ ...player, rank: index + 1 }));
}

function nearbyPlayerToSocialProfile(player: NearbyPlayer): SocialProfileSnapshot {
  return {
    avatar: player.avatar,
    level: player.level,
    name: player.name,
    points: player.points,
    portrait: player.portrait,
    rating: player.rating ?? `${player.points} pts`
  };
}

function directoryProfileToSocialProfile(player: PlayerDirectoryProfile): SocialProfileSnapshot {
  return {
    avatar: player.avatar,
    level: player.level,
    name: player.name,
    points: player.points,
    portrait: player.portrait,
    rating: player.rating
  };
}

function getKnownFriendSearchResults(
  term: string,
  currentUserId: string | undefined,
  friendships: Friendship[],
  incomingRequests: FriendRequest[],
  sentRequests: FriendRequest[],
  actions: SocialAction[]
) {
  const normalizedTerm = normalizeFriendSearchTerm(term);
  const profiles = new Map<string, SocialProfileSnapshot>();

  function addProfile(userId: string, socialProfile: SocialProfileSnapshot) {
    if (!userId || userId === currentUserId) return;
    if (!normalizeFriendSearchTerm(socialProfile.name).includes(normalizedTerm)) return;
    profiles.set(userId, socialProfile);
  }

  friendships.forEach((friendship) => {
    const friendId = getFriendId(friendship, currentUserId);
    const friendProfile = friendId ? friendship.profiles[friendId] : undefined;
    if (friendId && friendProfile) addProfile(friendId, friendProfile);
  });

  incomingRequests.forEach((request) => addProfile(request.fromUserId, request.fromProfile));
  sentRequests.forEach((request) => addProfile(request.toUserId, request.toProfile));
  actions.forEach((action) => addProfile(action.fromUserId, action.fromProfile));

  return Array.from(profiles.entries()).map(([userId, socialProfile]) => socialProfileToFriendSearchResult(userId, socialProfile));
}

function mergeFriendSearchResults(directoryProfiles: PlayerDirectoryProfile[], knownProfiles: FriendSearchResult[]) {
  const merged = new Map<string, FriendSearchResult>();
  directoryProfiles.forEach((player) => merged.set(player.id, { ...player, source: "directory" }));
  knownProfiles.forEach((player) => {
    if (!merged.has(player.id)) merged.set(player.id, player);
  });

  return Array.from(merged.values()).slice(0, 8);
}

function socialProfileToFriendSearchResult(userId: string, profile: SocialProfileSnapshot): FriendSearchResult {
  return {
    avatar: profile.avatar,
    id: userId,
    level: profile.level,
    location: "",
    name: profile.name,
    points: profile.points,
    portrait: profile.portrait,
    rating: profile.rating,
    searchName: normalizeFriendSearchTerm(profile.name),
    source: "known",
    updatedAt: ""
  };
}

function normalizeFriendSearchTerm(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isFriend(friendships: Friendship[], playerId: string) {
  return friendships.some((friendship) => friendship.userIds.includes(playerId));
}

function upsertFriendRequest(requests: FriendRequest[], request: FriendRequest) {
  return [request, ...requests.filter((item) => item.id !== request.id)];
}

function upsertFriendship(friendships: Friendship[], friendship: Friendship) {
  return [friendship, ...friendships.filter((item) => item.id !== friendship.id)];
}

function getNearbyFriendshipStatus(
  friendships: Friendship[],
  incomingRequests: FriendRequest[],
  sentRequests: FriendRequest[],
  playerId: string,
  currentUserId?: string
): { kind: "add" | "friend" | "incoming" | "sent"; label: string; request?: FriendRequest } {
  if (isFriend(friendships, playerId)) return { kind: "friend", label: "Friend" };

  const incoming = incomingRequests.find((request) => (
    request.status === "pending" &&
    request.fromUserId === playerId &&
    (!currentUserId || request.toUserId === currentUserId)
  ));
  if (incoming) return { kind: "incoming", label: "Accept", request: incoming };

  const sent = sentRequests.find((request) => (
    request.status === "pending" &&
    request.toUserId === playerId &&
    (!currentUserId || request.fromUserId === currentUserId)
  ));
  if (sent) return { kind: "sent", label: "Pending", request: sent };

  return { kind: "add", label: "Add" };
}

function getFriendId(friendship: Friendship, currentUserId?: string) {
  return friendship.userIds.find((userId) => userId !== currentUserId);
}

function getFriendProfile(friendship: Friendship, currentUserId?: string) {
  const friendId = getFriendId(friendship, currentUserId);
  return friendId ? friendship.profiles[friendId] : undefined;
}

function formatMessageTime(createdAt: string) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function getFriendInviteUrl(profile: UserProfile, userId?: string) {
  const url = new URL("/", getPublicAppOrigin());
  url.searchParams.set("invite", "friend");
  url.searchParams.set("fromName", profile.name);
  if (userId) url.searchParams.set("from", userId);
  return url.toString();
}

function getSmsInviteHref(playerName: string, inviteUrl = getPublicAppOrigin()) {
  const body = `Join me on AceTrack for a tennis match. I am ${playerName}. ${inviteUrl}`;
  return `sms:&body=${encodeURIComponent(body)}`;
}

function getFamousPlayerProfile(name: string) {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) return undefined;
  return famousTennisPlayerProfiles.find((player) => player.name.toLowerCase() === normalizedName);
}

function useElapsedTime(startedAt: number | undefined, running: boolean) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!startedAt || !running) {
      setNow(Date.now());
      return;
    }

    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [running, startedAt]);

  return formatDuration(startedAt ? Math.max(0, now - startedAt) : 0);
}

function formatDuration(milliseconds: number) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function resizeProfilePhoto(file: File) {
  if (!file.type.startsWith("image/")) {
    return Promise.reject(new Error("Choose an image file"));
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read profile photo"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Could not prepare profile photo"));
      image.onload = () => {
        const size = 480;
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Could not prepare profile photo"));
          return;
        }

        const sourceSize = Math.min(image.naturalWidth, image.naturalHeight);
        const sourceX = Math.max(0, (image.naturalWidth - sourceSize) / 2);
        const sourceY = Math.max(0, (image.naturalHeight - sourceSize) / 2);
        canvas.width = size;
        canvas.height = size;
        context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  });
}

function incrementPair(pair: [number, number], player: 0 | 1): [number, number] {
  return player === 0 ? [pair[0] + 1, pair[1]] : [pair[0], pair[1] + 1];
}

function decrementPair(pair: [number, number], player: 0 | 1): [number, number] {
  return player === 0 ? [Math.max(0, pair[0] - 1), pair[1]] : [pair[0], Math.max(0, pair[1] - 1)];
}

function hasTrackedStats(stats: MatchStatsInput) {
  return [...stats.aces, ...stats.winners, ...stats.unforcedErrors].some((value) => value > 0);
}

function normalizeVoiceText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function resolveVoicePlayer(command: string, players: [string, string]): 0 | 1 | undefined {
  if (isVoicePlayerOne(command)) return 0;
  if (isVoicePlayerTwo(command)) return 1;
  if (commandMatchesSide(command, players[0])) return 0;
  if (commandMatchesSide(command, players[1])) return 1;
  return undefined;
}

function isVoicePlayerOne(command: string) {
  return [
    /\b(player|side|team|person|number)\s*(1|one|a)\b/,
    /\b(p1|first player|first side|left side|server one)\b/,
    /\b(point|score|ace|winner|error|for)\s*(1|one)\b/,
    /\b(me|my point|my side|mine|us|we)\b/
  ].some((pattern) => pattern.test(command)) || /^(1|one|player one|player 1)$/.test(command);
}

function isVoicePlayerTwo(command: string) {
  return [
    /\b(player|side|team|person|number)\s*(2|two|b)\b/,
    /\b(p2|second player|second side|right side|server two)\b/,
    /\b(point|score|ace|winner|error|for)\s*(2|two)\b/,
    /\b(opponent|other side|their point|their side|them|they)\b/
  ].some((pattern) => pattern.test(command)) || /^(2|two|player two|player 2)$/.test(command);
}

function hasExplicitVoiceScoringAction(command: string) {
  return /\b(point|score|ace|winner|error|mistake|double fault)\b/.test(command);
}

function getVoiceShotTag(command: string) {
  if (/\b(backhand)\b/.test(command)) return "Backhand";
  if (/\b(forehand)\b/.test(command)) return "Forehand";
  if (/\b(slice|sliced)\b/.test(command)) return "Slice";
  if (/\b(volley)\b/.test(command)) return "Volley";
  if (/\b(lob)\b/.test(command)) return "Lob";
  if (/\b(drop shot|dropshot)\b/.test(command)) return "Drop shot";
  if (/\b(serve)\b/.test(command)) return "Serve";
  if (/\b(rally)\b/.test(command)) return "Rally";
  return undefined;
}

function getDisplayScoreForSide(sets: ReturnType<typeof getCompletedSets>, side: 0 | 1) {
  const meaningfulSets = sets.filter((set) => set.games[0] > 0 || set.games[1] > 0 || set.winner !== undefined);
  const latestSet = meaningfulSets.at(-1);
  if (!latestSet) return "0";
  return String(latestSet.games[side]);
}

function getLiveScoreSummary(match: MatchState) {
  const sets = getCompletedSets(match).filter((set) => set.games[0] > 0 || set.games[1] > 0 || set.winner !== undefined);
  if (!sets.length) return "0-0";
  return sets.map((set) => `${set.games[0]}-${set.games[1]}`).join(", ");
}

function createUnsavedMatchPreview(match: MatchState): MatchRecord {
  return {
    id: "current-match",
    userId: "current",
    createdAt: new Date().toISOString(),
    players: match.players,
    winner: match.winner === undefined ? undefined : match.players[match.winner],
    finalScore: getFinalScore(match) || getLiveScoreSummary(match),
    durationLabel: "Draft",
    sets: getCompletedSets(match),
    scoringState: match,
    stats: emptyMatchStats
  };
}

function createSharedMatchRecords(record: MatchRecord, currentUserId: string) {
  const opponentUserId = record.sideUserIds?.[1];
  if (!opponentUserId || opponentUserId === currentUserId) return [record];

  return [record, createOpponentMatchRecord(record, opponentUserId, currentUserId)];
}

function createOpponentMatchRecord(record: MatchRecord, opponentUserId: string, currentUserId: string): MatchRecord {
  const mirroredState = mirrorMatchState(record.scoringState);

  return {
    ...record,
    userId: opponentUserId,
    participantUserIds: getMatchParticipantUserIds([opponentUserId, currentUserId]),
    sideUserIds: [opponentUserId, currentUserId],
    players: [record.players[1], record.players[0]],
    winner: record.winner,
    finalScore: getFinalScore(mirroredState) || getLiveScoreSummary(mirroredState),
    sets: record.sets.map(mirrorSetScore),
    scoringState: mirroredState,
    stats: {
      aces: swapPair(record.stats.aces),
      winners: swapPair(record.stats.winners),
      unforcedErrors: swapPair(record.stats.unforcedErrors)
    },
    feedback: record.opponentFeedback,
    opponentFeedback: record.feedback
  };
}

function mirrorMatchState(state: MatchState): MatchState {
  return {
    ...state,
    players: [state.players[1], state.players[0]],
    pointScore: swapPair(state.pointScore),
    sets: state.sets.map(mirrorSetScore),
    currentSet: mirrorSetScore(state.currentSet),
    server: mirrorSide(state.server),
    winner: state.winner === undefined ? undefined : mirrorSide(state.winner),
    history: state.history.map((snapshot) => ({
      ...snapshot,
      players: [snapshot.players[1], snapshot.players[0]],
      pointScore: swapPair(snapshot.pointScore),
      sets: snapshot.sets.map(mirrorSetScore),
      currentSet: mirrorSetScore(snapshot.currentSet),
      server: mirrorSide(snapshot.server),
      winner: snapshot.winner === undefined ? undefined : mirrorSide(snapshot.winner)
    }))
  };
}

function mirrorSetScore(set: ReturnType<typeof getCompletedSets>[number]) {
  return {
    ...set,
    games: swapPair(set.games),
    tiebreak: set.tiebreak ? swapPair(set.tiebreak) : undefined,
    winner: set.winner === undefined ? undefined : mirrorSide(set.winner)
  };
}

function mirrorSide(side: 0 | 1): 0 | 1 {
  return side === 0 ? 1 : 0;
}

function swapPair(pair: [number, number]): [number, number] {
  return [pair[1], pair[0]];
}

function getMatchParticipantUserIds(userIds: [string, string]) {
  return Array.from(new Set(userIds.filter(Boolean)));
}

function getUserMatchSummary(records: MatchRecord[]) {
  const played = records.length;
  const wins = records.filter((record) => record.winner === record.players[0]).length;
  const gamesWon = records.reduce((sum, record) => (
    sum + record.sets.reduce((setSum, set) => setSum + set.games[0], 0)
  ), 0);
  const winRate = played ? Math.round((wins / played) * 100) : 0;

  return { gamesWon, played, winRate };
}

function getPlayerProgression(records: MatchRecord[], engagement: UserProfile["engagement"]): MatchProgression {
  const totals = records.reduce(
    (summary, record) => {
      const gamesWon = record.sets.reduce((sum, set) => sum + set.games[0], 0);
      const gamesLost = record.sets.reduce((sum, set) => sum + set.games[1], 0);
      const won = record.winner === record.players[0];
      const matchPoints = calculateMatchPoints(record);

      return {
        gamesLost: summary.gamesLost + gamesLost,
        gamesWon: summary.gamesWon + gamesWon,
        losses: summary.losses + (record.winner && !won ? 1 : 0),
        points: summary.points + Math.max(0, matchPoints),
        wins: summary.wins + (won ? 1 : 0)
      };
    },
    { gamesLost: 0, gamesWon: 0, losses: 0, points: 0, wins: 0 }
  );
  const matchPoints = totals.points;
  const engagementPoints = getEngagementPoints(engagement);
  const points = matchPoints + engagementPoints;
  const levelProgress = getLevelProgress(points);
  const xpText = points
    ? `${points} Ace XP · ${levelProgress.remaining} to level ${levelProgress.level + 1}`
    : "0 Ace XP · play, share, or connect to start";

  return { ...totals, engagementPoints, level: levelProgress.level, matchPoints, nextLevelPoints: levelProgress.cost, points, xp: levelProgress.xp, xpText };
}

function createEngagementReward(type: EngagementReward["type"], points: number, label: string): EngagementReward {
  return {
    earnedAt: new Date().toISOString(),
    label,
    points,
    type
  };
}

function addEngagementReward(profile: UserProfile, id: string, reward: EngagementReward) {
  const rewards = profile.engagement?.rewards ?? {};
  if (rewards[id]) return { awarded: false, profile };

  return {
    awarded: true,
    profile: {
      ...profile,
      engagement: {
        rewards: {
          ...rewards,
          [id]: reward
        }
      }
    }
  };
}

function getEngagementPoints(engagement: UserProfile["engagement"]) {
  return Object.values(engagement?.rewards ?? {}).reduce((sum, reward) => sum + Math.max(0, Number(reward.points) || 0), 0);
}

function getRecentEngagementRewards(engagement: UserProfile["engagement"]) {
  return Object.values(engagement?.rewards ?? {})
    .sort((a, b) => Date.parse(b.earnedAt) - Date.parse(a.earnedAt))
    .slice(0, 3);
}

function getLevelProgress(totalPoints: number) {
  let level = 0;
  let remainingPoints = Math.max(0, totalPoints);
  let cost = getLevelCost(level);

  while (remainingPoints >= cost) {
    remainingPoints -= cost;
    level += 1;
    cost = getLevelCost(level);
  }

  return {
    cost,
    level,
    remaining: cost - remainingPoints,
    xp: cost ? Math.round((remainingPoints / cost) * 100) : 0
  };
}

function getLevelCost(level: number) {
  return Math.round(80 + level * 35 + Math.pow(level, 1.65) * 12);
}

function calculateMatchPoints(record: MatchRecord) {
  return calculateMatchPointsFromData(
    record.sets,
    record.winner === record.players[0] ? 0 : record.winner === record.players[1] ? 1 : undefined,
    record.stats,
    record.feedback
  );
}

function calculateMatchPointsFromData(
  sets: ReturnType<typeof getCompletedSets>,
  winnerSide: 0 | 1 | undefined,
  stats: MatchStatsInput,
  feedback?: MatchFeedbackInput
) {
  const gamesWon = sets.reduce((sum, set) => sum + set.games[0], 0);
  const gamesLost = sets.reduce((sum, set) => sum + set.games[1], 0);
  const margin = gamesWon - gamesLost;
  const resultBonus = winnerSide === 0 ? 40 : winnerSide === 1 ? 8 : 0;
  const dominanceBonus = Math.max(0, margin) * 6;
  const closeLossBonus = winnerSide === 1 && Math.abs(margin) <= 3 ? 10 : 0;
  const aceBonus = (stats.aces?.[0] ?? 0) * 2;
  const basePoints = Math.max(0, 8 + gamesWon * 5 + dominanceBonus + closeLossBonus + aceBonus + resultBonus);
  const bonusMultiplier = 1 + Math.min(5, Math.max(0, feedback?.bonusPercent ?? 0)) / 100;

  return Math.round(basePoints * bonusMultiplier);
}

function createFeedbackSummary(feedback: SkillFeedback): MatchFeedbackInput {
  const adjustments = Object.fromEntries(
    Object.entries(feedback).filter(([, value]) => value === -1 || value === 0 || value === 1)
  ) as Record<string, -1 | 0 | 1>;
  const tokensUsed = getFeedbackTokensUsed(adjustments);

  return {
    adjustments,
    bonusPercent: Math.min(5, tokensUsed),
    tokensUsed
  };
}

function getFeedbackTokensUsed(feedback: SkillFeedback) {
  return Object.values(feedback).filter((value) => value === -1 || value === 0 || value === 1).length;
}

function applySkillFeedback(profile: UserProfile, feedback: SkillFeedback): UserProfile {
  return {
    ...profile,
    skillVotes: updateSkillVotes(profile.skillVotes, feedback),
    skills: profile.skills.map(([label, value]) => [label, getAdjustedSkillValue(value, feedback[label])] as [string, number])
  };
}

function getAdjustedSkillValue(value: number, adjustment?: -1 | 0 | 1) {
  return Math.max(0, Math.min(100, value + (adjustment ?? 0) * 10));
}

function updateSkillVotes(currentVotes: UserProfile["skillVotes"] = {}, feedback: SkillFeedback): UserProfile["skillVotes"] {
  return Object.entries(feedback).reduce<UserProfile["skillVotes"]>((nextVotes, [skill, vote]) => {
    if (vote !== -1 && vote !== 0 && vote !== 1) return nextVotes;

    const current = nextVotes?.[skill] ?? { negative: 0, neutral: 0, positive: 0, score: 0, total: 0 };
    nextVotes![skill] = {
      negative: current.negative + (vote === -1 ? 1 : 0),
      neutral: current.neutral + (vote === 0 ? 1 : 0),
      positive: current.positive + (vote === 1 ? 1 : 0),
      score: current.score + vote,
      total: current.total + 1
    };
    return nextVotes;
  }, { ...currentVotes });
}

function getVoteLabel(vote?: -1 | 0 | 1) {
  if (vote === -1) return "-1";
  if (vote === 0) return "0";
  if (vote === 1) return "+1";
  return "-";
}

function applyMatchProgression(profile: UserProfile, progression: MatchProgression): UserProfile {
  return {
    ...profile,
    level: progression.level,
    rating: `${progression.points} Ace XP`,
    xp: progression.xp,
    xpText: progression.xpText
  };
}

function formatMatchDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Saved match";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function getMatchFilterOptions(records: MatchRecord[]) {
  const options = [
    { id: "All", label: "All" },
    { id: "Wins", label: "Wins" },
    { id: "Losses", label: "Losses" },
    { id: "Dominant", label: "Dominant" },
    { id: "Close", label: "Close" },
    { id: "This Week", label: "This Week" }
  ];

  return options.map((option) => ({
    ...option,
    count: records.filter((record) => recordMatchesFilter(record, option.id)).length
  }));
}

function recordMatchesFilter(record: MatchRecord, filter: string) {
  if (filter === "Wins") return record.winner === record.players[0];
  if (filter === "Losses") return record.winner === record.players[1];
  if (filter === "Dominant") return record.winner === record.players[0] && getRecordMargin(record) >= 6;
  if (filter === "Close") return Math.abs(getRecordMargin(record)) <= 3;
  if (filter === "This Week") return Date.now() - Date.parse(record.createdAt) <= 7 * 24 * 60 * 60 * 1000;
  return true;
}

function getRecordMargin(record: MatchRecord) {
  return record.sets.reduce((sum, set) => sum + set.games[0] - set.games[1], 0);
}

function commandMatchesSide(command: string, sideName: string) {
  const normalizedCommand = normalizeVoiceText(command);
  return normalizeVoiceText(sideName)
    .split("/")
    .flatMap((part) => part.trim().split(/\s+/))
    .filter((part) => part.length > 2)
    .some((part) => normalizedCommand.includes(part));
}

function getLocationErrorMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? Number((error as { code?: unknown }).code) : 0;
  if (code === 1) return "GPS permission was blocked";
  if (code === 2) return "GPS position is unavailable";
  if (code === 3) return "GPS timed out. Try again outside";
  return error instanceof Error ? error.message : "Could not update nearby players";
}

const demoNames = new Set([
  "alex morgan",
  "jamie carter",
  "ethan brooks",
  "olivia martinez",
  "lucas green",
  "maya patel",
  "noah kim",
  "nora kim",
  "carlos alcaraz",
  "serena",
  "venus"
]);

function sanitizeProfile(profile: UserProfile, appUser?: AppUser) {
  const favoritePro = profile.favoritePro || "";
  const hasLegacyRating = profile.rating.toLowerCase().includes("ntrp");
  if (!isDemoName(profile.name) && !favoritePro.toLowerCase().includes("demo") && !hasLegacyRating) return profile;

  const name = getNameFromEmail(appUser?.email ?? undefined) || (isDemoName(profile.name) ? user.name : profile.name);
  return normalizeProfileDraft({
    ...profile,
    avatar: getInitials(name),
    equipment: isDemoName(profile.name) ? user.equipment : profile.equipment,
    favoritePro: favoritePro.toLowerCase().includes("demo") ? "" : favoritePro,
    hand: profile.hand || user.hand,
    level: isDemoName(profile.name) || hasLegacyRating ? user.level : profile.level,
    location: isDemoLocation(profile.location) ? user.location : profile.location,
    name,
    portrait: profile.portrait || user.portrait,
    rating: isDemoName(profile.name) || hasLegacyRating ? user.rating : profile.rating,
    shortName: getShortName(name),
    skills: isDemoName(profile.name) ? user.skills : profile.skills,
    xp: isDemoName(profile.name) || hasLegacyRating ? user.xp : profile.xp,
    xpText: isDemoName(profile.name) || hasLegacyRating ? user.xpText : profile.xpText
  });
}

function sanitizeMatchOptions(options: MatchOptions, profileName: string) {
  const sideA: [string, string] = [
    isDemoName(options.sideA[0]) || !options.sideA[0].trim() ? profileName : options.sideA[0],
    isDemoName(options.sideA[1]) || !options.sideA[1].trim() ? "Partner" : options.sideA[1]
  ];
  const sideB: [string, string] = [
    isDemoName(options.sideB[0]) || !options.sideB[0].trim() ? opponent.name : options.sideB[0],
    isDemoName(options.sideB[1]) || !options.sideB[1].trim() ? "Partner" : options.sideB[1]
  ];
  const sideUserIds: [string, string] = [
    options.sideUserIds?.[0] ?? "",
    options.sideUserIds?.[1] ?? ""
  ];

  if (
    sideA[0] === options.sideA[0] &&
    sideA[1] === options.sideA[1] &&
    sideB[0] === options.sideB[0] &&
    sideB[1] === options.sideB[1] &&
    sideUserIds[0] === options.sideUserIds?.[0] &&
    sideUserIds[1] === options.sideUserIds?.[1]
  ) {
    return options;
  }

  return { ...options, sideA, sideB, sideUserIds };
}

function sanitizeMatchState(match: MatchState, profileName: string) {
  const players: [string, string] = [
    isDemoName(match.players[0]) || !match.players[0].trim() ? profileName : match.players[0],
    isDemoName(match.players[1]) || !match.players[1].trim() ? opponent.name : match.players[1]
  ];

  if (players[0] === match.players[0] && players[1] === match.players[1]) return match;
  return { ...match, players };
}

function isDemoName(name: string) {
  return demoNames.has(name.trim().toLowerCase());
}

function isDemoLocation(location: string) {
  return ["san diego, ca", "local club"].includes(location.trim().toLowerCase());
}

function getNameFromEmail(email?: string) {
  if (!email) return "";
  const localPart = email.split("@")[0]?.trim();
  if (!localPart) return "";
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ") || "";
}

function getMatchRecordsErrorMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (detail.includes("permission-denied") || detail.includes("Missing or insufficient permissions")) {
    return "Saved matches need Firebase permission. Sign out, sign in, and try again.";
  }
  return detail || "Could not load saved matches.";
}

function getMatchSaveErrorMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (detail.includes("permission-denied") || detail.includes("Missing or insufficient permissions")) {
    return "Match was not saved. Firebase blocked the sync. Sign out, sign in, and try again.";
  }
  if (detail.toLowerCase().includes("network") || detail.includes("unavailable")) {
    return "Match was not saved. Check your internet connection and try again.";
  }
  return detail ? `Match was not saved. ${detail}` : "Match was not saved. Try again.";
}

function getSocialErrorMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (detail.includes("permission-denied") || detail.includes("Missing or insufficient permissions")) {
    return "Social permissions need the latest Firebase rules. Try again after the deploy finishes.";
  }
  return detail || "Could not load social activity.";
}

function getRemoteErrorMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (detail.includes("permission-denied") || detail.includes("Missing or insufficient permissions")) {
    return "Watch remote needs the latest Firebase rules. Deploy, reopen the match, and try again.";
  }
  if (detail.includes("unavailable") || detail.includes("network")) {
    return "Watch remote needs internet on the phone and watch.";
  }
  return detail || "Watch remote is unavailable.";
}

function getAdminLoadErrorMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (detail.includes("permission-denied") || detail.includes("Missing or insufficient permissions")) {
    return "Admin permissions are not live yet. Deploy Firestore rules, sign out, then sign in again with gorodscyflavio@gmail.com.";
  }
  if (detail.includes("failed-precondition") || detail.includes("index")) {
    return "Firestore needs an index for this admin lookup. Check Firebase console index prompts.";
  }
  return detail || "Could not load user profiles from Firebase.";
}

function formatAccountStatus(appUser: AppUser) {
  if (appUser.mode === "local") return "Local guest account";
  if (appUser.email) return appUser.email;
  return appUser.isAnonymous ? "Firebase guest account" : "Firebase account";
}

function getAuthErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  const detail = `${code} ${message}`;

  if (detail.includes("auth/invalid-action-code") || detail.includes("auth/expired-action-code")) {
    return "This reset or verification link has expired or was already used. Request a fresh link from Sign in.";
  }
  if (detail.includes("auth/email-already-in-use")) return "That email already has an account. Use Sign in or Forgot password.";
  if (detail.includes("auth/credential-already-in-use")) return "That email is already linked to another account. Sign out, then sign in with that email.";
  if (detail.includes("auth/invalid-email")) return "Use a valid email address.";
  if (detail.includes("auth/weak-password")) return "Use a stronger password with at least 6 characters.";
  if (detail.includes("auth/user-not-found")) return "No account exists for this email. Use Create account first.";
  if (detail.includes("auth/wrong-password")) return "Wrong password. Try Forgot password.";
  if (detail.includes("auth/invalid-credential")) return "Email or password is incorrect. If this was created before, try Forgot password.";
  if (detail.includes("auth/too-many-requests")) return "Too many attempts. Wait a bit, then try again or reset your password.";
  if (detail.includes("auth/operation-not-allowed")) return "Email login is not enabled yet in Firebase.";
  if (detail.includes("auth/unauthorized-domain")) return "This app domain is not authorized in Firebase Auth.";
  if (detail.includes("auth/user-disabled")) return "This account is disabled.";
  if (detail.includes("auth/timeout")) return "Firebase did not answer. Check your connection, close and reopen the app, then try again.";
  if (detail.includes("auth/network-request-failed")) return "Network error. Check your connection and try again.";
  if (message.toLowerCase().includes("taking too long")) return message;

  return message || "Account action failed. Try again.";
}

function withFriendlyTimeout<T>(promise: Promise<T>, timeoutMessage: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => reject(new Error(timeoutMessage)), AUTH_ACTION_TIMEOUT_MS);
    promise
      .then(resolve)
      .catch(reject)
      .finally(() => window.clearTimeout(timeoutId));
  });
}

function getInitials(name: string) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return initials || "AT";
}

function getShortName(name: string) {
  const [first = "Player", last] = name.trim().split(/\s+/);
  return last ? `${first[0]}. ${last}` : first;
}

function getSkillCode(label: string) {
  const code = label.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase();
  return code || "SKL";
}

function formatSkillVoteSummary(vote?: NonNullable<UserProfile["skillVotes"]>[string]) {
  if (!vote?.total) return "No votes yet";
  const score = vote.score > 0 ? `+${vote.score}` : String(vote.score);
  return `${vote.total} vote${vote.total === 1 ? "" : "s"} · ${score}`;
}

function stripAdminFields(profile: AdminUserProfile): UserProfile {
  const { accountType: _accountType, email: _email, userId: _userId, updatedAt: _updatedAt, ...userProfile } = profile;
  return userProfile;
}

function createBlankManagedProfile(): UserProfile {
  return {
    ...user,
    name: "New Player",
    shortName: "New Player",
    avatar: "NP",
    photoDataUrl: undefined,
    portrait: "portrait-three",
    location: "Local club",
    rating: "0 Ace XP",
    level: 0,
    xp: 0,
    xpText: "0 Ace XP",
    engagement: { rewards: {} }
  };
}

function normalizeProfileDraft(profile: UserProfile): UserProfile {
  return {
    ...profile,
    avatar: getInitials(profile.name),
    engagement: { rewards: profile.engagement?.rewards ?? {} },
    shortName: getShortName(profile.name),
    xp: Math.max(0, Math.min(100, Number(profile.xp) || 0)),
    level: Math.max(0, Number(profile.level) || 0)
  };
}

function createShareCardSvg(
  profile: UserProfile,
  record: MatchRecord,
  theme: "classic" | "neon" | "retro" | "cyberpunk" | "vintage" = "classic",
  ratio: "1:1" | "9:16" = "1:1",
  options: {
    showStats?: boolean;
    showSets?: boolean;
    showCourt?: boolean;
    commentaryStyle?: "none" | "dramatic" | "professional" | "cocky" | "epic";
    sticker?: "none" | "winner" | "ace" | "matchpoint" | "unbeatable";
    isAnimated?: boolean;
  } = {}
) {
  const safeName = escapeSvg(record.players[0]);
  const safeOpponent = escapeSvg(record.players[1]);
  const safeRating = escapeSvg(profile.rating);
  const safeInitials = escapeSvg(record.players[0] === profile.name ? profile.avatar : getInitials(record.players[0]));
  const safeOpponentInitials = escapeSvg(getInitials(record.players[1]));
  const safeLocation = escapeSvg(profile.location);
  const safeFinalScore = escapeSvg(record.finalScore);
  const safeWinner = escapeSvg(record.winner || "Saved match");

  const width = 1080;
  const height = ratio === "1:1" ? 1080 : 1920;

  let bgFill = "";
  let textTitleColor = "";
  let textSubColor = "";
  let brandColor = "";
  let cardBgFill = "";
  let winnerBg = "";
  let winnerText = "";
  let courtLinesColor = "";
  let fontStack = "Inter, Arial, sans-serif";
  let borderStroke = "none";

  if (theme === "classic") {
    bgFill = `url(#bg-classic)`;
    textTitleColor = "#161b16";
    textSubColor = "#697365";
    brandColor = "#9fc63a";
    cardBgFill = "rgba(255,255,255,0.88)";
    winnerBg = "#cdea5f";
    winnerText = "#1e2b11";
    courtLinesColor = "#9fc63a";
  } else if (theme === "neon") {
    bgFill = "#0c0e0c";
    textTitleColor = "#ffffff";
    textSubColor = "#939a8f";
    brandColor = "#cdea5f";
    cardBgFill = "#151a15";
    winnerBg = "#cdea5f";
    winnerText = "#0c0e0c";
    courtLinesColor = "rgba(205, 234, 95, 0.22)";
  } else if (theme === "retro") {
    bgFill = "#f3efe3";
    textTitleColor = "#4d3a2e";
    textSubColor = "#8c7b70";
    brandColor = "#d66840";
    cardBgFill = "#fbfaf7";
    winnerBg = "#d66840";
    winnerText = "#ffffff";
    courtLinesColor = "rgba(214, 104, 64, 0.22)";
    fontStack = "Georgia, 'Times New Roman', serif";
  } else if (theme === "cyberpunk") {
    bgFill = "#0a0518";
    textTitleColor = "#00ffff";
    textSubColor = "#bd93f9";
    brandColor = "#ff007f";
    cardBgFill = "#130924";
    winnerBg = "#ff007f";
    winnerText = "#0a0518";
    courtLinesColor = "rgba(0, 255, 255, 0.25)";
    fontStack = "'Courier New', Courier, monospace";
    borderStroke = "rgba(255, 0, 127, 0.4)";
  } else if (theme === "vintage") {
    bgFill = "#faf7f0";
    textTitleColor = "#1a302a";
    textSubColor = "#5a6e67";
    brandColor = "#c59d4c";
    cardBgFill = "#ffffff";
    winnerBg = "#1a302a";
    winnerText = "#faf7f0";
    courtLinesColor = "rgba(197, 157, 76, 0.3)";
    fontStack = "'Times New Roman', Times, serif";
    borderStroke = "#c59d4c";
  }

  const isSquare = ratio === "1:1";
  const offset = isSquare ? 0 : 120;
  const cardY = isSquare ? 232 : 300;
  const cardHeight = isSquare ? 620 : 1240;
  const scoreY = cardY + cardHeight + (isSquare ? 46 : 72);
  const winnerBadgeY = scoreY + (isSquare ? 2 : 8);
  const footerY = isSquare ? 1040 : height - 68;

  // AI Commentary Selection
  let commentaryText = "";
  if (options.commentaryStyle && options.commentaryStyle !== "none") {
    const winnerName = record.winner ? record.winner : record.players[0];
    const opponentName = record.players[0] === winnerName ? record.players[1] : record.players[0];
    const acesCount = (record.stats?.aces?.[0] || 0) + (record.stats?.aces?.[1] || 0);
    const winnersCount = (record.stats?.winners?.[0] || 0) + (record.stats?.winners?.[1] || 0);

    if (options.commentaryStyle === "professional") {
      commentaryText = `AI COACH: ${winnerName} displayed superior baseline strategy. Service reliability and ${winnersCount} total winners secured tactical dominance over ${opponentName}.`;
    } else if (options.commentaryStyle === "dramatic") {
      commentaryText = `AI COACH: A breathtaking thriller! Under immense court pressure, ${winnerName} clutches a hard-fought victory against ${opponentName} in a memorable rally match.`;
    } else if (options.commentaryStyle === "cocky") {
      commentaryText = `AI COACH: Baseline clinic! ${winnerName} dictates the pace entirely, leaving ${opponentName} scrambling for answers in every single set.`;
    } else if (options.commentaryStyle === "epic") {
      commentaryText = `AI COACH: Written in the stars! ${winnerName} conquered the arena with ${acesCount} aces, putting on a legendary performance to seal a historic win.`;
    }
  }

  // Text wrapper helper
  const wrapText = (text: string, maxChars = 44): string[] => {
    const words = text.split(" ");
    const lines: string[] = [];
    let currentLine = "";
    for (const word of words) {
      if ((currentLine + word).length > maxChars) {
        lines.push(currentLine.trim());
        currentLine = word + " ";
      } else {
        currentLine += word + " ";
      }
    }
    if (currentLine) lines.push(currentLine.trim());
    return lines;
  };
  const wrappedCommentary = wrapText(commentaryText, isSquare ? 88 : 58);

  // Generate Tennis Court Map
  let courtMapSvg = "";
  if (options.showCourt) {
    const courtW = 340;
    const courtH = 170;
    
    // Seeded random for ball placement
    let seedVal = 100;
    const seededRandom = () => {
      const x = Math.sin(seedVal++) * 10000;
      return x - Math.floor(x);
    };

    const numAces = (record.stats?.aces?.[0] || 0) + (record.stats?.aces?.[1] || 0) || 3;
    const numWinners = (record.stats?.winners?.[0] || 0) + (record.stats?.winners?.[1] || 0) || 5;

    let marksSvg = "";
    // Draw Aces (Yellow dots + stars)
    for (let i = 0; i < numAces; i++) {
      const isPlayer1 = seededRandom() > 0.5;
      const x = isPlayer1 ? 20 + seededRandom() * 40 : courtW - 60 + seededRandom() * 40;
      const y = seededRandom() > 0.5 ? 15 + seededRandom() * 20 : courtH - 35 + seededRandom() * 20;
      marksSvg += `
        <g class="anim-flash">
          <circle cx="${x}" cy="${y}" r="6" fill="#ffe066" stroke="#cc9900" stroke-width="1.5"/>
          <path d="M${x-3} ${y-3} L${x+3} ${y+3} M${x+3} ${y-3} L${x-3} ${y+3}" stroke="#ffffff" stroke-width="1"/>
        </g>`;
    }
    // Draw Winners (Green stars)
    for (let i = 0; i < numWinners; i++) {
      const isPlayer1 = seededRandom() > 0.5;
      const x = isPlayer1 ? 40 + seededRandom() * 60 : courtW - 100 + seededRandom() * 60;
      const y = 20 + seededRandom() * (courtH - 40);
      marksSvg += `
        <circle cx="${x}" cy="${y}" r="5.5" fill="${theme === 'retro' || theme === 'vintage' ? '#d66840' : '#cdea5f'}" stroke="#1e2b11" stroke-width="1.2" class="anim-bounce"/>`;
    }

    courtMapSvg = `
      <g>
        <rect width="${courtW}" height="${courtH}" fill="none" stroke="${courtLinesColor}" stroke-width="3" rx="4"/>
        <line x1="${courtW/2}" y1="0" x2="${courtW/2}" y2="${courtH}" stroke="${courtLinesColor}" stroke-width="3" stroke-dasharray="3,3"/>
        <rect x="50" y="20" width="${courtW - 100}" height="${courtH - 40}" fill="none" stroke="${courtLinesColor}" stroke-width="2"/>
        <line x1="50" y1="${courtH/2}" x2="${courtW - 50}" y2="${courtH/2}" stroke="${courtLinesColor}" stroke-width="2"/>
        <line x1="${courtW/2}" y1="20" x2="${courtW/2}" y2="${courtH - 20}" stroke="${courtLinesColor}" stroke-width="2"/>
        ${marksSvg}
      </g>
    `;
  }

  // Dynamic Stickers
  let stickerSvg = "";
  if (options.sticker && options.sticker !== "none") {
    let stickerText = "";
    let stickerFill = "";
    let stickerStroke = "";
    let stickerTextColor = "";
    
    if (options.sticker === "winner") {
      stickerText = "CHAMPION";
      stickerFill = "#ffe066";
      stickerStroke = "#cc9900";
      stickerTextColor = "#1e2b11";
    } else if (options.sticker === "ace") {
      stickerText = "ACE KING";
      stickerFill = "#cdea5f";
      stickerStroke = "#536b16";
      stickerTextColor = "#1e2b11";
    } else if (options.sticker === "matchpoint") {
      stickerText = "MATCH POINT";
      stickerFill = "#ff007f";
      stickerStroke = "#ffffff";
      stickerTextColor = "#ffffff";
    } else if (options.sticker === "unbeatable") {
      stickerText = "UNBEATABLE";
      stickerFill = "#161b16";
      stickerStroke = "#9fc63a";
      stickerTextColor = "#9fc63a";
    }

    stickerSvg = `
      <g transform="translate(860, ${cardY - 50}) rotate(15)" class="anim-sticker">
        <polygon points="0,-40 10,-10 40,-10 15,10 25,40 0,20 -25,40 -15,10 -40,-10 -10,-10" fill="${stickerFill}" stroke="${stickerStroke}" stroke-width="3"/>
        <circle cx="0" cy="0" r="32" fill="${stickerFill}" stroke="${stickerStroke}" stroke-width="2"/>
        <text x="0" y="6" fill="${stickerTextColor}" font-family="${fontStack}" font-size="10" font-weight="900" text-anchor="middle" letter-spacing="1">${stickerText}</text>
      </g>
    `;
  }

  // Animation Styles
  const animationStyles = options.isAnimated ? `
    <style>
      @keyframes floatBall {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-8px) rotate(5deg); }
      }
      @keyframes pulseAura {
        0%, 100% { opacity: 0.2; }
        50% { opacity: 0.6; }
      }
      @keyframes slideBar {
        from { stroke-dashoffset: 280; }
        to { stroke-dashoffset: 0; }
      }
      @keyframes flashSticker {
        0%, 100% { transform: translate(860px, ${cardY - 50}px) rotate(15deg) scale(1); }
        50% { transform: translate(860px, ${cardY - 50}px) rotate(15deg) scale(1.08); }
      }
      .anim-ball { animation: floatBall 4s infinite ease-in-out; }
      .anim-aura { animation: pulseAura 3s infinite ease-in-out; }
      .anim-bar-val { animation: slideBar 1.5s ease-out forwards; }
      .anim-sticker { animation: flashSticker 2.5s infinite ease-in-out; }
      .anim-bounce { animation: floatBall 2s infinite ease-in-out; }
    </style>
  ` : "";

  // Comparative Stats Calculations
  const p1Aces = record.stats?.aces?.[0] || 0;
  const p2Aces = record.stats?.aces?.[1] || 0;
  const p1Winners = record.stats?.winners?.[0] || 0;
  const p2Winners = record.stats?.winners?.[1] || 0;
  const p1Errors = record.stats?.unforcedErrors?.[0] || 0;
  const p2Errors = record.stats?.unforcedErrors?.[1] || 0;

  const getPercent = (p1: number, p2: number) => {
    const total = p1 + p2;
    if (total === 0) return 50;
    return Math.round((p1 / total) * 100);
  };

  const acesPct = getPercent(p1Aces, p2Aces);
  const winnersPct = getPercent(p1Winners, p2Winners);
  const errorsPct = getPercent(p1Errors, p2Errors);

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg-classic" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffef8"/>
      <stop offset="62%" stop-color="#f5fad8"/>
      <stop offset="100%" stop-color="#eef8c7"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="20" stdDeviation="20" flood-color="#465337" flood-opacity="0.12"/>
    </filter>
  </defs>
  ${animationStyles}
  <rect width="${width}" height="${height}" rx="${ratio === '1:1' ? '48' : '0'}" fill="${bgFill}"/>
  
  <!-- Court Line Overlay Decal -->
  <path d="M94 ${820 + offset} C330 ${720 + offset} 620 ${700 + offset} 996 ${770 + offset}" stroke="${courtLinesColor}" stroke-opacity="0.25" stroke-width="3" fill="none"/>
  
  <text x="92" y="${isSquare ? 82 : 110}" fill="${brandColor}" font-family="${fontStack}" font-size="${isSquare ? 28 : 34}" font-weight="900" letter-spacing="8">ACETRACK</text>
  <text x="92" y="${isSquare ? 154 : 196}" fill="${textTitleColor}" font-family="${fontStack}" font-size="${isSquare ? 64 : 72}" font-weight="900">Match Analytics</text>
  <text x="92" y="${isSquare ? 200 : 254}" fill="${textSubColor}" font-family="${fontStack}" font-size="${isSquare ? 26 : 30}">${safeLocation} · ${record.durationLabel}</text>
  
  <g filter="url(#shadow)">
    <!-- Main Card Body -->
    <rect x="92" y="${cardY}" width="896" height="${cardHeight}" rx="36" fill="${cardBgFill}" stroke="${borderStroke}" stroke-width="${borderStroke !== 'none' ? '3' : '0'}"/>
    
    <!-- Player Headshot Cards -->
    <circle cx="310" cy="${cardY + (isSquare ? 92 : 130)}" r="${isSquare ? 60 : 78}" fill="${theme === 'classic' ? '#eef8c7' : theme === 'neon' ? '#293029' : theme === 'cyberpunk' ? '#1f0d36' : '#ebd9d0'}"/>
    <text x="310" y="${cardY + (isSquare ? 108 : 148)}" fill="${theme === 'classic' ? '#536b16' : theme === 'neon' ? '#cdea5f' : theme === 'cyberpunk' ? '#ff007f' : '#d66840'}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 40 : 44}" font-weight="900">${safeInitials}</text>
    
    <circle cx="770" cy="${cardY + (isSquare ? 92 : 130)}" r="${isSquare ? 60 : 78}" fill="${theme === 'classic' ? '#f1f3ea' : theme === 'neon' ? '#252925' : theme === 'cyberpunk' ? '#18122d' : '#ebd9d0'}"/>
    <text x="770" y="${cardY + (isSquare ? 108 : 148)}" fill="${textSubColor}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 40 : 44}" font-weight="900">${safeOpponentInitials}</text>
    
    <circle cx="540" cy="${cardY + (isSquare ? 92 : 130)}" r="${isSquare ? 28 : 34}" fill="${theme === 'classic' ? '#fbfde9' : theme === 'neon' ? '#1d221d' : '#f4efe2'}"/>
    <text x="540" y="${cardY + (isSquare ? 100 : 140)}" fill="${textTitleColor}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 20 : 22}" font-weight="900">VS</text>
    
    <text x="310" y="${cardY + (isSquare ? 194 : 250)}" fill="${textTitleColor}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 34 : 38}" font-weight="900">${safeName}</text>
    <text x="310" y="${cardY + (isSquare ? 228 : 294)}" fill="${textSubColor}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 22 : 24}">${safeRating}</text>
    
    <text x="770" y="${cardY + (isSquare ? 194 : 250)}" fill="${textTitleColor}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 34 : 38}" font-weight="900">${safeOpponent}</text>
    <text x="770" y="${cardY + (isSquare ? 228 : 294)}" fill="${textSubColor}" text-anchor="middle" font-family="${fontStack}" font-size="${isSquare ? 22 : 24}">Opponent</text>

    ${isSquare ? `<line x1="132" y1="${cardY + 252}" x2="948" y2="${cardY + 252}" stroke="rgba(0,0,0,0.06)" stroke-width="2"/>` : ""}

    <!-- DASHBOARD CONTENT DEPENDING ON RATIO -->
    ${ratio === "1:1" ? `
      <!-- 1:1 Post Layout: Clean Side-by-side Dashboard with zero overlap -->
      
      <!-- Left Column: Sets and Stats -->
      ${options.showSets ? `
        <!-- Sets Mini Table -->
        <g transform="translate(132, ${cardY + 284})">
          <text x="0" y="0" fill="${textSubColor}" font-family="${fontStack}" font-size="18" font-weight="800" letter-spacing="1">SET BREAKDOWN</text>
          <g transform="translate(0, 14)">
            <!-- Header Row -->
            <rect width="380" height="32" fill="rgba(0,0,0,0.035)" rx="6"/>
            <text x="12" y="21" fill="${textSubColor}" font-family="${fontStack}" font-size="15" font-weight="700">PLAYER</text>
            <text x="210" y="21" fill="${textSubColor}" font-family="${fontStack}" font-size="15" font-weight="700" text-anchor="middle">S1</text>
            <text x="275" y="21" fill="${textSubColor}" font-family="${fontStack}" font-size="15" font-weight="700" text-anchor="middle">S2</text>
            <text x="340" y="21" fill="${textSubColor}" font-family="${fontStack}" font-size="15" font-weight="700" text-anchor="middle">S3</text>
            
            <!-- Player 1 Row -->
            <text x="12" y="58" fill="${textTitleColor}" font-family="${fontStack}" font-size="18" font-weight="800">${safeName.slice(0, 12)}</text>
            <text x="210" y="58" fill="${textTitleColor}" font-family="${fontStack}" font-size="18" font-weight="800" text-anchor="middle">${record.sets?.[0]?.games?.[0] ?? "-"}</text>
            <text x="275" y="58" fill="${textTitleColor}" font-family="${fontStack}" font-size="18" font-weight="800" text-anchor="middle">${record.sets?.[1]?.games?.[0] ?? "-"}</text>
            <text x="340" y="58" fill="${textTitleColor}" font-family="${fontStack}" font-size="18" font-weight="800" text-anchor="middle">${record.sets?.[2]?.games?.[0] ?? "-"}</text>
            
            <!-- Player 2 Row -->
            <text x="12" y="88" fill="${textSubColor}" font-family="${fontStack}" font-size="18" font-weight="800">${safeOpponent.slice(0, 12)}</text>
            <text x="210" y="88" fill="${textSubColor}" font-family="${fontStack}" font-size="18" font-weight="800" text-anchor="middle">${record.sets?.[0]?.games?.[1] ?? "-"}</text>
            <text x="275" y="88" fill="${textSubColor}" font-family="${fontStack}" font-size="18" font-weight="800" text-anchor="middle">${record.sets?.[1]?.games?.[1] ?? "-"}</text>
            <text x="340" y="88" fill="${textSubColor}" font-family="${fontStack}" font-size="18" font-weight="800" text-anchor="middle">${record.sets?.[2]?.games?.[1] ?? "-"}</text>
          </g>
        </g>
      ` : ""}

      ${options.showStats ? `
        <!-- Match Stats comparative bars -->
        <g transform="translate(132, ${options.showSets ? cardY + 432 : cardY + 290})">
          <!-- Aces -->
          <text x="0" y="0" fill="${textSubColor}" font-family="${fontStack}" font-size="15" font-weight="800">ACES (${p1Aces} vs ${p2Aces})</text>
          <rect x="0" y="10" width="380" height="8" rx="4" fill="rgba(0,0,0,0.06)"/>
          <rect x="0" y="10" width="${Math.round(3.8 * acesPct)}" height="8" rx="4" fill="${brandColor}" class="anim-bar-val"/>
          
          <!-- Winners -->
          <text x="0" y="42" fill="${textSubColor}" font-family="${fontStack}" font-size="15" font-weight="800">WINNERS (${p1Winners} vs ${p2Winners})</text>
          <rect x="0" y="52" width="380" height="8" rx="4" fill="rgba(0,0,0,0.06)"/>
          <rect x="0" y="52" width="${Math.round(3.8 * winnersPct)}" height="8" rx="4" fill="${brandColor}" class="anim-bar-val"/>
        </g>
      ` : ""}

      <!-- Right Column: Court Map -->
      ${options.showCourt ? `
        <g transform="translate(596, ${cardY + 296})">
          ${courtMapSvg}
        </g>
      ` : ""}

      ${commentaryText ? `
        <g transform="translate(132, ${cardY + 524})">
          <rect x="0" y="0" width="816" height="76" fill="rgba(0,0,0,0.03)" rx="16"/>
          <text x="20" y="30" fill="${textTitleColor}" font-family="${fontStack}" font-size="16" font-style="italic" font-weight="700">
            ${wrappedCommentary.slice(0, 2).map((line, idx) => `<tspan x="20" dy="${idx === 0 ? 0 : 24}">${line}</tspan>`).join("")}
          </text>
        </g>
      ` : ""}
    ` : `
      <!-- 9:16 Story Layout: Stacked Dashboard -->
      
      ${options.showSets ? `
        <!-- Sets Table full width -->
        <g transform="translate(100, ${cardY + 360})">
          <rect width="880" height="150" fill="rgba(0,0,0,0.02)" rx="18"/>
          <text x="30" y="40" fill="${textSubColor}" font-family="${fontStack}" font-size="22" font-weight="800">SET BREAKDOWN</text>
          
          <!-- Player Row 1 -->
          <text x="30" y="90" fill="${textTitleColor}" font-family="${fontStack}" font-size="26" font-weight="800">${safeName}</text>
          <text x="560" y="90" fill="${textTitleColor}" font-family="${fontStack}" font-size="28" font-weight="900" text-anchor="middle">${record.sets?.[0]?.games?.[0] ?? "-"}</text>
          <text x="680" y="90" fill="${textTitleColor}" font-family="${fontStack}" font-size="28" font-weight="900" text-anchor="middle">${record.sets?.[1]?.games?.[0] ?? "-"}</text>
          <text x="800" y="90" fill="${textTitleColor}" font-family="${fontStack}" font-size="28" font-weight="900" text-anchor="middle">${record.sets?.[2]?.games?.[0] ?? "-"}</text>
          
          <!-- Player Row 2 -->
          <text x="30" y="130" fill="${textSubColor}" font-family="${fontStack}" font-size="26" font-weight="800">${safeOpponent}</text>
          <text x="560" y="130" fill="${textSubColor}" font-family="${fontStack}" font-size="28" font-weight="900" text-anchor="middle">${record.sets?.[0]?.games?.[1] ?? "-"}</text>
          <text x="680" y="130" fill="${textSubColor}" font-family="${fontStack}" font-size="28" font-weight="900" text-anchor="middle">${record.sets?.[1]?.games?.[1] ?? "-"}</text>
          <text x="800" y="130" fill="${textSubColor}" font-family="${fontStack}" font-size="28" font-weight="900" text-anchor="middle">${record.sets?.[2]?.games?.[1] ?? "-"}</text>
        </g>
      ` : ""}

      ${options.showStats ? `
        <!-- Stats Bars full width -->
        <g transform="translate(100, ${cardY + 540})">
          <text x="0" y="0" fill="${textSubColor}" font-family="${fontStack}" font-size="22" font-weight="800">MATCH STATS</text>
          
          <!-- Aces Bar -->
          <text x="0" y="40" fill="${textTitleColor}" font-family="${fontStack}" font-size="20" font-weight="800">Aces: ${p1Aces} vs ${p2Aces}</text>
          <rect x="0" y="54" width="880" height="14" rx="7" fill="rgba(0,0,0,0.06)"/>
          <rect x="0" y="54" width="${Math.round(8.8 * acesPct)}" height="14" rx="7" fill="${brandColor}" class="anim-bar-val"/>
          
          <!-- Winners Bar -->
          <text x="0" y="110" fill="${textTitleColor}" font-family="${fontStack}" font-size="20" font-weight="800">Winners: ${p1Winners} vs ${p2Winners}</text>
          <rect x="0" y="124" width="880" height="14" rx="7" fill="rgba(0,0,0,0.06)"/>
          <rect x="0" y="124" width="${Math.round(8.8 * winnersPct)}" height="14" rx="7" fill="${brandColor}" class="anim-bar-val"/>
          
          <!-- Errors Bar -->
          <text x="0" y="180" fill="${textTitleColor}" font-family="${fontStack}" font-size="20" font-weight="800">Errors: ${p1Errors} vs ${p2Errors}</text>
          <rect x="0" y="194" width="880" height="14" rx="7" fill="rgba(0,0,0,0.06)"/>
          <rect x="0" y="194" width="${Math.round(8.8 * errorsPct)}" height="14" rx="7" fill="${brandColor}" class="anim-bar-val"/>
        </g>
      ` : ""}

      ${options.showCourt ? `
        <!-- Court Map Centered -->
        <g transform="translate(370, ${cardY + 800})">
          <text x="-270" y="80" fill="${textSubColor}" font-family="${fontStack}" font-size="22" font-weight="800">SHOT TRACKER</text>
          ${courtMapSvg}
        </g>
      ` : ""}

      ${commentaryText ? `
        <!-- Commentary Quote Box -->
        <g transform="translate(100, ${cardY + 1000})">
          <rect width="880" height="110" fill="rgba(0,0,0,0.02)" rx="18"/>
          <text x="30" y="40" fill="${textTitleColor}" font-family="${fontStack}" font-size="18" font-style="italic" font-weight="700">
            ${wrappedCommentary.map((line, idx) => `<tspan x="30" dy="${idx === 0 ? 0 : 26}">${line}</tspan>`).join("")}
          </text>
        </g>
      ` : ""}
    `}
  </g>
  
  <text x="92" y="${scoreY}" fill="${textSubColor}" font-family="${fontStack}" font-size="${isSquare ? 24 : 30}" font-weight="800" letter-spacing="1">FINAL SCORE</text>
  <text x="92" y="${scoreY + (isSquare ? 68 : 80)}" fill="${textTitleColor}" font-family="${fontStack}" font-size="${isSquare ? 58 : 64}" font-weight="900">${safeFinalScore}</text>
  
  <rect x="696" y="${winnerBadgeY}" width="292" height="68" rx="34" fill="${winnerBg}"/>
  <text x="842" y="${winnerBadgeY + 43}" fill="${winnerText}" text-anchor="middle" font-family="${fontStack}" font-size="24" font-weight="900">${safeWinner}</text>
  
  <text x="92" y="${footerY}" fill="${textSubColor}" font-family="${fontStack}" font-size="${isSquare ? 22 : 24}">Generated by AceTrack</text>
  
  <!-- Add Sticker overlay if selected -->
  ${stickerSvg}
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function shareMatchCard(card: string, onAction: (message: string) => void) {
  try {
    const pngUrl = await convertCardDataUrlToPng(card);
    const blob = await (await fetch(pngUrl)).blob();
    const isPng = blob.type === "image/png" || pngUrl.startsWith("data:image/png");
    const file = new File([blob], isPng ? "acetrack-match-card.png" : "acetrack-match-card.svg", {
      type: isPng ? "image/png" : "image/svg+xml"
    });
    const shareNavigator = navigator as Navigator & {
      canShare?: (data: { files?: File[] }) => boolean;
      share?: (data: { files?: File[]; text?: string; title?: string }) => Promise<void>;
    };

    if (shareNavigator.share && (!shareNavigator.canShare || shareNavigator.canShare({ files: [file] }))) {
      await shareNavigator.share({ files: [file], title: "AceTrack Match Card", text: "My AceTrack match card" });
      onAction("Share sheet opened");
      return;
    }

    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = "acetrack-match-card.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    onAction("PNG match card downloaded");
  } catch {
    onAction("Download the share card instead");
  }
}

function escapeSvg(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function CourtLines() {
  return <div className="court-lines" aria-hidden="true"><span /><span /><span /></div>;
}

function Portrait({
  initials,
  className = "",
  photoDataUrl
}: {
  initials: string;
  className?: string;
  photoDataUrl?: string;
}) {
  return (
    <div className={`portrait ${photoDataUrl ? "has-photo" : ""} ${className}`}>
      {photoDataUrl ? <img alt="" src={photoDataUrl} /> : <span>{initials}</span>}
    </div>
  );
}

function TennisBall() {
  return <div className="tennis-ball" aria-hidden="true" />;
}

function formatEquipmentLabel(label: string) {
  return label.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
}

// --- Momentum Chart Component ---
function MomentumChart({ history, finalState }: { history: MatchSnapshot[]; finalState: MatchState }) {
  const points: (0 | 1)[] = [];
  const allSnapshots = [...history, finalState];
  for (let i = 0; i < allSnapshots.length - 1; i++) {
    const prev = allSnapshots[i];
    const next = allSnapshots[i + 1];
    let winner: 0 | 1 = 0;
    if (next.sets.length > prev.sets.length) {
      const lastSet = next.sets[prev.sets.length];
      winner = lastSet.winner ?? 0;
    } else if (next.currentSet.games[0] > prev.currentSet.games[0]) {
      winner = 0;
    } else if (next.currentSet.games[1] > prev.currentSet.games[1]) {
      winner = 1;
    } else if (next.pointScore[0] > prev.pointScore[0]) {
      winner = 0;
    } else if (next.pointScore[1] > prev.pointScore[1]) {
      winner = 1;
    }
    points.push(winner);
  }

  if (points.length === 0) {
    return (
      <div className="momentum-card empty">
        <p className="eyebrow">Match Momentum</p>
        <p className="note">Play points to see match momentum timeline.</p>
      </div>
    );
  }

  let currentDiff = 0;
  const curve = [0];
  let minDiff = 0;
  let maxDiff = 0;
  points.forEach((winner) => {
    if (winner === 0) currentDiff += 1;
    else currentDiff -= 1;
    curve.push(currentDiff);
    if (currentDiff < minDiff) minDiff = currentDiff;
    if (currentDiff > maxDiff) maxDiff = currentDiff;
  });

  const width = 500;
  const height = 150;
  const paddingX = 35;
  const paddingY = 20;
  const chartWidth = width - 2 * paddingX;
  const chartHeight = height - 2 * paddingY;

  const absMax = Math.max(Math.abs(minDiff), Math.abs(maxDiff), 2);
  const yMin = -absMax;
  const yMax = absMax;

  const pointsCount = curve.length;
  const getX = (index: number) => paddingX + (index / (pointsCount - 1)) * chartWidth;
  const getY = (val: number) => {
    const ratio = (val - yMin) / (yMax - yMin);
    return height - paddingY - ratio * chartHeight;
  };

  const pathData = curve.map((val, idx) => `${getX(idx).toFixed(1)},${getY(val).toFixed(1)}`).join(" L ");
  const linePath = `M ${pathData}`;
  const baselineY = getY(0);
  const areaPath = `M ${getX(0).toFixed(1)},${baselineY.toFixed(1)} L ${pathData} L ${getX(pointsCount - 1).toFixed(1)},${baselineY.toFixed(1)} Z`;

  return (
    <div className="momentum-card">
      <div className="section-row">
        <p className="eyebrow">Match Momentum</p>
        <span className="momentum-legend">
          <span className="dot player0" /> {finalState.players[0]}
          <span className="dot player1" /> {finalState.players[1]}
        </span>
      </div>
      <div className="chart-container">
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" className="momentum-svg">
          <defs>
            <linearGradient id="momentumGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(159, 198, 58, 0.35)" />
              <stop offset="55%" stopColor="rgba(159, 198, 58, 0.05)" />
              <stop offset="100%" stopColor="rgba(105, 115, 101, 0.1)" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <line x1={paddingX} y1={baselineY} x2={width - paddingX} y2={baselineY} stroke="#e1e5e0" strokeDasharray="3 3" />
          <line x1={paddingX} y1={getY(yMax)} x2={width - paddingX} y2={getY(yMax)} stroke="#eef8c7" strokeWidth="1" strokeDasharray="2 2" />
          <line x1={paddingX} y1={getY(yMin)} x2={width - paddingX} y2={getY(yMin)} stroke="#f3f4f1" strokeWidth="1" strokeDasharray="2 2" />

          {/* Axis Labels */}
          <text x={paddingX - 10} y={getY(yMax) + 4} textAnchor="end" className="chart-y-label">+{yMax}</text>
          <text x={paddingX - 10} y={baselineY + 4} textAnchor="end" className="chart-y-label">0</text>
          <text x={paddingX - 10} y={getY(yMin) + 4} textAnchor="end" className="chart-y-label">-{yMax}</text>

          <text x={paddingX} y={getY(yMax) - 4} className="chart-label label-user">Lead {getCompactSideName(finalState.players[0])}</text>
          <text x={paddingX} y={getY(yMin) + 12} className="chart-label label-opp">Lead {getCompactSideName(finalState.players[1])}</text>

          {/* Filled Area */}
          <path d={areaPath} fill="url(#momentumGrad)" />

          {/* Trend Line */}
          <path d={linePath} fill="none" stroke="#536b16" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* End Marker */}
          <circle cx={getX(pointsCount - 1)} cy={getY(curve[pointsCount - 1])} r="5" fill="#9fc63a" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>
    </div>
  );
}

// --- Skills Radar Chart Component ---
function SkillsRadarChart({
  skills,
  proSkills
}: {
  skills: Array<[string, number]>;
  proSkills: readonly number[];
}) {
  const cx = 110;
  const cy = 110;
  const R = 75;
  const N = 6;
  const skillCodes = ["FH", "BH", "SRV", "VOL", "SLC", "MVT"];

  const concentricHexagons = [0.2, 0.4, 0.6, 0.8, 1.0].map((scale) => {
    const points: string[] = [];
    for (let i = 0; i < N; i++) {
      const angle = (i * 2 * Math.PI) / N - Math.PI / 2;
      const x = cx + R * scale * Math.cos(angle);
      const y = cy + R * scale * Math.sin(angle);
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return "M " + points.join(" L ") + " Z";
  });

  const userPoints: string[] = [];
  for (let i = 0; i < N; i++) {
    const angle = (i * 2 * Math.PI) / N - Math.PI / 2;
    const val = skills[i]?.[1] ?? 0;
    const scale = val / 100;
    const x = cx + R * scale * Math.cos(angle);
    const y = cy + R * scale * Math.sin(angle);
    userPoints.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const userPath = "M " + userPoints.join(" L ") + " Z";

  const proPoints: string[] = [];
  for (let i = 0; i < N; i++) {
    const angle = (i * 2 * Math.PI) / N - Math.PI / 2;
    const val = proSkills[i] ?? 0;
    const scale = val / 100;
    const x = cx + R * scale * Math.cos(angle);
    const y = cy + R * scale * Math.sin(angle);
    proPoints.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const proPath = "M " + proPoints.join(" L ") + " Z";

  const labelOffsets = [
    { x: 0, y: -12 },
    { x: 10, y: -4 },
    { x: 10, y: 12 },
    { x: 0, y: 16 },
    { x: -10, y: 12 },
    { x: -10, y: -4 }
  ];

  return (
    <div className="radar-chart-container">
      <svg viewBox="0 0 220 220" className="radar-svg">
        {concentricHexagons.map((path, idx) => (
          <path d={path} fill="none" stroke="#e1e5e0" strokeWidth="1" key={idx} />
        ))}
        {Array.from({ length: N }).map((_, i) => {
          const angle = (i * 2 * Math.PI) / N - Math.PI / 2;
          const x = cx + R * Math.cos(angle);
          const y = cy + R * Math.sin(angle);
          return <line x1={cx} y1={cy} x2={x} y2={y} stroke="#e1e5e0" strokeWidth="1" key={i} />;
        })}
        <path d={proPath} fill="rgba(105, 115, 101, 0.15)" stroke="#697365" strokeWidth="1.5" />
        <path d={userPath} fill="rgba(159, 198, 58, 0.28)" stroke="#536b16" strokeWidth="2.5" />
        {Array.from({ length: N }).map((_, i) => {
          const angle = (i * 2 * Math.PI) / N - Math.PI / 2;
          const x = cx + (R + 15) * Math.cos(angle);
          const y = cy + (R + 10) * Math.sin(angle);
          const code = skillCodes[i];
          const offset = labelOffsets[i];
          return (
            <text x={x + offset.x} y={y + offset.y} textAnchor="middle" className="radar-label" key={code}>
              {code}
            </text>
          );
        })}
      </svg>
      <div className="radar-legend">
        <span><i className="you" /> You</span>
        <span><i className="pro" /> Pro</span>
      </div>
    </div>
  );
}

// --- Apple Watch Companion Simulator Component ---
function AppleWatchSimulator({
  match,
  onAction,
  onClose
}: {
  match: MatchState;
  onAction: (type: "pointA" | "pointB" | "aceA" | "aceB" | "undo" | "end") => void;
  onClose: () => void;
}) {
  const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const compactNames = match.players.map(getCompactSideName);

  return (
    <div className="watch-simulator-overlay" role="dialog" aria-label="Apple Watch Simulator">
      <div className="watch-case">
        <div className="watch-crown" />
        <div className="watch-button" />
        <div className="watch-screen">
          <header className="watch-header">
            <span className="watch-app-name">🎾 AceTrack</span>
            <span className="watch-time">{timeString}</span>
          </header>
          
          <div className="watch-match-info">
            <span className="watch-vs">{compactNames[0]} vs {compactNames[1]}</span>
            <div className="watch-serving-row">
              <span className={match.server === 0 ? "active" : ""}>●</span>
              <span className="srv-lbl">SRV</span>
              <span className={match.server === 1 ? "active" : ""}>●</span>
            </div>
          </div>

          <div className="watch-score-display">
            <div className="watch-score-box">
              <span className="player-lbl">{compactNames[0]}</span>
              <span className="pts">{getPointDisplay(match)[0]}</span>
            </div>
            <div className="watch-score-box">
              <span className="player-lbl">{compactNames[1]}</span>
              <span className="pts">{getPointDisplay(match)[1]}</span>
            </div>
          </div>

          <div className="watch-actions-grid">
            <button className="watch-action-btn point-btn" onClick={() => onAction("pointA")}>
              + {compactNames[0]}
            </button>
            <button className="watch-action-btn point-btn" onClick={() => onAction("pointB")}>
              + {compactNames[1]}
            </button>
            <button className="watch-action-btn ace-btn" onClick={() => onAction("aceA")}>
              Ace {compactNames[0]}
            </button>
            <button className="watch-action-btn ace-btn" onClick={() => onAction("aceB")}>
              Ace {compactNames[1]}
            </button>
          </div>

          <footer className="watch-footer">
            <button className="watch-util-btn undo" onClick={() => onAction("undo")} aria-label="Undo">
              <RotateCcw size={12} /> Undo
            </button>
            <button className="watch-util-btn end" onClick={() => onAction("end")} aria-label="End Match">
              <Trophy size={12} /> End
            </button>
          </footer>
        </div>
      </div>
      <button className="close-watch-sim-btn" onClick={onClose}>
        <X size={18} /> Close Simulator
      </button>
    </div>
  );
}

// --- Poke Animation Component ---
function TennisPokeAnimation({ senderName, onComplete }: { senderName: string; onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 2200);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="poke-animation-overlay">
      <div className="flying-tennis-ball-container">
        <div className="flying-tennis-ball" />
      </div>
      <div className="poke-toast-card">
        <strong>🎾 {senderName} poked you!</strong>
        <span>Tap back to say hello!</span>
      </div>
    </div>
  );
}

// --- Highlight Playback Simulator Component ---
function HighlightVideoSimulator({
  clip,
  onClose,
  soundEnabled = true
}: {
  clip: HighlightClip;
  onClose: () => void;
  soundEnabled?: boolean;
}) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [camera, setCamera] = useState<"tactical" | "baseline" | "umpire">("tactical");
  
  // Animation state values
  const [progress, setProgress] = useState(0); // 0 to 1
  const [dustCircle, setDustCircle] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const [speedVal, setSpeedVal] = useState(115);

  // Constants
  const traj = clip.trajectory;
  const xStart = (traj.startX / 320) * 200 - 100;
  const yStart = (traj.startY / 160) * 400 - 200;
  const xEnd = (traj.endX / 320) * 200 - 100;
  const yEnd = (traj.endY / 160) * 400 - 200;

  // Compute a deterministic bounce spot
  const xBounce = xStart + (xEnd - xStart) * 0.6 + (Math.sin(traj.startX) * 15);
  const yBounce = yStart + (yEnd - yStart) * 0.65;

  // Sound flags to prevent repeated triggers
  const soundPlayedRef = useRef({ hitStart: false, bounce: false, hitEnd: false });

  // Reset function
  function restartAnimation() {
    setProgress(0);
    setIsPlaying(true);
    setDustCircle({ x: 0, y: 0, active: false });
    soundPlayedRef.current = { hitStart: false, bounce: false, hitEnd: false };
  }

  useEffect(() => {
    if (!isPlaying) return;

    let startTime: number | null = null;
    const duration = 2200; // 2.2 seconds animation

    let animId: number;

    const tick = (now: number) => {
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      setProgress(t);

      // Speedometer calculation
      if (t < 0.65) {
        setSpeedVal(Math.round(112 + (1 - t / 0.65) * 16));
      } else {
        setSpeedVal(Math.round(82 + (1 - (t - 0.65) / 0.35) * 12));
      }

      // Audio sync
      if (t >= 0 && !soundPlayedRef.current.hitStart) {
        soundPlayedRef.current.hitStart = true;
        if (soundEnabled) {
          playRacketHit();
        }
      }

      if (t >= 0.65 && !soundPlayedRef.current.bounce) {
        soundPlayedRef.current.bounce = true;
        
        // Compute screen coordinates of bounce for the dust splash
        const bounceScreen = project(xBounce, yBounce, 0, camera);
        setDustCircle({ x: bounceScreen.x, y: bounceScreen.y, active: true });

        if (soundEnabled) {
          playBallBounce();
        }
      }

      if (t >= 1.0 && !soundPlayedRef.current.hitEnd) {
        soundPlayedRef.current.hitEnd = true;
        if (soundEnabled) {
          if (clip.tag === "Ace" || clip.tag === "Winner") {
            playAceChime();
            setTimeout(() => playCrowdCheer(), 150);
          } else {
            playRacketHit();
          }
        }
        setIsPlaying(false);
      }

      if (t < 1) {
        animId = requestAnimationFrame(tick);
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, camera, clip, soundEnabled]);

  // Interpolate ball 3D position
  let ballX = 0;
  let ballY = 0;
  let ballZ = 0;

  const tBounce = 0.65;
  if (progress < tBounce) {
    const pct = progress / tBounce;
    ballX = xStart + (xBounce - xStart) * pct;
    ballY = yStart + (yBounce - yStart) * pct;
    ballZ = 45 * Math.sin(pct * Math.PI); // Parabola height
  } else {
    const pct = (progress - tBounce) / (1 - tBounce);
    ballX = xBounce + (xEnd - xBounce) * pct;
    ballY = yBounce + (yEnd - yBounce) * pct;
    ballZ = 18 * Math.sin(pct * Math.PI); // Smaller bounce height
  }

  // Projection math
  function project(x: number, y: number, z: number, view: string) {
    if (view === "baseline") {
      const scale = 300 / (y + 260);
      const screenX = 300 + x * 0.75 * scale;
      const screenY = 240 + y * 0.45 * scale - z * 0.85 * scale;
      return { x: screenX, y: screenY };
    } else if (view === "umpire") {
      const scale = 260 / (x + 220);
      const screenX = 300 + y * 0.8 * scale;
      const screenY = 180 + x * 0.35 * scale - z * 0.9 * scale;
      return { x: screenX, y: screenY };
    } else {
      // Tactical Broadcaster View
      const scale = 350 / (y + 450);
      const screenX = 300 + x * 1.4 * scale;
      const screenY = 180 + y * 0.6 * scale - z * 1.1 * scale;
      return { x: screenX, y: screenY };
    }
  }

  // Project ball and its shadow
  const ballPos = project(ballX, ballY, ballZ, camera);
  const shadowPos = project(ballX, ballY, 0, camera);

  // Draw perspective court lines
  const baselineBack = [[-100, -200, 0], [100, -200, 0]] as [number, number, number][];
  const baselineFront = [[-100, 200, 0], [100, 200, 0]] as [number, number, number][];
  const sidelineLeft = [[-100, -200, 0], [-100, 200, 0]] as [number, number, number][];
  const sidelineRight = [[100, -200, 0], [100, 200, 0]] as [number, number, number][];
  const serviceBack = [[-100, -100, 0], [100, -100, 0]] as [number, number, number][];
  const serviceFront = [[-100, 100, 0], [100, 100, 0]] as [number, number, number][];
  const serviceCenter = [[0, -100, 0], [0, 100, 0]] as [number, number, number][];
  
  // Net posts and net cord in 3D
  const netCord = [[-115, 0, 36], [115, 0, 36]] as [number, number, number][];
  const netBottom = [[-115, 0, 0], [115, 0, 0]] as [number, number, number][];
  const netPostLeft = [[-115, 0, 0], [-115, 0, 36]] as [number, number, number][];
  const netPostRight = [[115, 0, 0], [115, 0, 36]] as [number, number, number][];

  function getPath(pts: [number, number, number][]) {
    return pts.map((p, idx) => {
      const projected = project(p[0], p[1], p[2], camera);
      return `${idx === 0 ? "M" : "L"} ${projected.x.toFixed(1)} ${projected.y.toFixed(1)}`;
    }).join(" ");
  }

  // Get historical trajectory path for display
  const trajectoryPathPts: [number, number, number][] = [];
  const steps = 30;
  for (let i = 0; i <= steps * progress; i++) {
    const tVal = i / steps;
    let bx = 0;
    let by = 0;
    let bz = 0;
    if (tVal < tBounce) {
      const pct = tVal / tBounce;
      bx = xStart + (xBounce - xStart) * pct;
      by = yStart + (yBounce - yStart) * pct;
      bz = 45 * Math.sin(pct * Math.PI);
    } else {
      const pct = (tVal - tBounce) / (1 - tBounce);
      bx = xBounce + (xEnd - xBounce) * pct;
      by = yBounce + (yEnd - yBounce) * pct;
      bz = 18 * Math.sin(pct * Math.PI);
    }
    trajectoryPathPts.push([bx, by, bz]);
  }

  return (
    <div className="highlight-simulator-overlay" role="dialog" aria-label="Highlight Playback Simulator">
      <div className="playback-case">
        <div className="viewfinder-header">
          <span className="rec-indicator">
            <span className="red-dot" /> LIVE 3D REPLAY
          </span>
          <span className="playback-time">CLP #{clip.id.substring(0, 4).toUpperCase()}</span>
          <button className="playback-close" onClick={onClose} aria-label="Close clip">
            <X size={18} />
          </button>
        </div>

        <div className="playback-canvas-area">
          <svg viewBox="0 0 600 320" className="playback-court-svg">
            {/* Background grid representing space */}
            <rect width="600" height="320" fill="#141812" />
            
            {/* Perspective tennis court lines */}
            <path d={getPath(sidelineLeft)} stroke="rgba(255,255,255,0.7)" strokeWidth="3" fill="none" />
            <path d={getPath(sidelineRight)} stroke="rgba(255,255,255,0.7)" strokeWidth="3" fill="none" />
            <path d={getPath(baselineBack)} stroke="rgba(255,255,255,0.8)" strokeWidth="3" fill="none" />
            <path d={getPath(baselineFront)} stroke="rgba(255,255,255,0.8)" strokeWidth="3" fill="none" />
            
            <path d={getPath(serviceBack)} stroke="rgba(255,255,255,0.5)" strokeWidth="2" fill="none" />
            <path d={getPath(serviceFront)} stroke="rgba(255,255,255,0.5)" strokeWidth="2" fill="none" />
            <path d={getPath(serviceCenter)} stroke="rgba(255,255,255,0.5)" strokeWidth="2" fill="none" />

            {/* Net mesh background */}
            <path d={`${getPath(netPostLeft)} L ${project(115,0,36,camera).x} ${project(115,0,36,camera).y} L ${project(115,0,0,camera).x} ${project(115,0,0,camera).y} Z`} fill="rgba(255,255,255,0.06)" />
            
            {/* Net cord and posts */}
            <path d={getPath(netPostLeft)} stroke="#ffffff" strokeWidth="4" fill="none" />
            <path d={getPath(netPostRight)} stroke="#ffffff" strokeWidth="4" fill="none" />
            <path d={getPath(netCord)} stroke="#ffffff" strokeWidth="3.5" fill="none" />
            <path d={getPath(netBottom)} stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" fill="none" />

            {/* Historical ball trajectory trail in 3D */}
            {progress > 0 && (
              <path
                d={getPath(trajectoryPathPts)}
                fill="none"
                stroke="url(#trail-gradient)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            )}

            <defs>
              <linearGradient id="trail-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(205, 234, 95, 0.05)" />
                <stop offset="100%" stopColor="rgba(205, 234, 95, 0.95)" />
              </linearGradient>
              <radialGradient id="shadow-gradient">
                <stop offset="0%" stopColor="rgba(0,0,0,0.6)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
            </defs>

            {/* Ball shadow on court floor */}
            {isPlaying && progress < 1.0 && (
              <ellipse
                cx={shadowPos.x}
                cy={shadowPos.y}
                rx={Math.max(4, 10 - ballZ * 0.08)}
                ry={Math.max(2, 5 - ballZ * 0.04)}
                fill="url(#shadow-gradient)"
              />
            )}

            {/* Court bounce impact splash circle */}
            {dustCircle.active && (
              <circle
                cx={dustCircle.x}
                cy={dustCircle.y}
                r="18"
                fill="none"
                stroke="rgba(255, 255, 255, 0.5)"
                strokeWidth="2"
                style={{
                  transformOrigin: `${dustCircle.x}px ${dustCircle.y}px`,
                  animation: "dustExpand 0.4s ease-out forwards"
                }}
              />
            )}

            {/* 3D ball representation */}
            {isPlaying && progress < 1.0 && (
              <g>
                <circle
                  cx={ballPos.x}
                  cy={ballPos.y}
                  r={Math.max(4.5, 9 + ballZ * 0.05)}
                  fill="#cdea5f"
                  stroke="#1e2b11"
                  strokeWidth="1.5"
                  style={{
                    filter: "drop-shadow(0 0 6px #cdea5f)"
                  }}
                />
                {/* Ball seam effect */}
                <path
                  d={`M ${ballPos.x - 4} ${ballPos.y} Q ${ballPos.x} ${ballPos.y - 3} ${ballPos.x + 4} ${ballPos.y}`}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="1"
                  opacity="0.75"
                />
              </g>
            )}
          </svg>

          {/* Speedometer overlay */}
          <div className="speedometer-container">
            <span className="speed-title">SHOT SPEED</span>
            <span className="speed-number">{speedVal} <small>mph</small></span>
          </div>

          <div className="viewfinder-hud-bottom">
            <div>
              <h3>{clip.title}</h3>
              <p>{clip.pointInfo} · Spin: 2200 RPM</p>
            </div>
            <div className="hud-badge">{clip.tag}</div>
          </div>
        </div>

        <div className="playback-controls">
          <button className="hero-action compact" onClick={restartAnimation} style={{ width: "auto", margin: 0 }}>
            <RotateCcw size={16} /> Replay
          </button>
          
          {/* Camera perspective buttons */}
          <div className="camera-selector">
            <button className={camera === "tactical" ? "active" : ""} onClick={() => setCamera("tactical")} title="Tactical High-Cam">
              <Tv size={14} /> Tactical
            </button>
            <button className={camera === "baseline" ? "active" : ""} onClick={() => setCamera("baseline")} title="Court Baseline Cam">
              <Tv size={14} /> Baseline
            </button>
            <button className={camera === "umpire" ? "active" : ""} onClick={() => setCamera("umpire")} title="Chair Umpire Cam">
              <Tv size={14} /> Umpire
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
