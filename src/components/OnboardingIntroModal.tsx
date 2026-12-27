import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  MapPin,
  Play,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap
} from "lucide-react";
import { NTRP_LEVELS, PLAY_STYLES } from "../lib/careerAnalytics";
import type { UserProfile } from "../types/domain";

const ONBOARDING_STORAGE_KEY = "acetrack:onboarding-seen:v1";

export function hasCompletedOnboarding(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
  } catch {
    // Ignore storage quota errors
  }
}

export function OnboardingIntroModal({
  profile,
  onClose,
  onCompleteSetup
}: {
  profile: UserProfile;
  onClose: () => void;
  onCompleteSetup: (patch: {
    name?: string;
    location?: string;
    skillLevel?: string;
    playStyle?: string;
  }) => Promise<void> | void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(() => (profile.name === "Player" ? "" : profile.name));
  const [city, setCity] = useState(() =>
    /add your club|home area/i.test(profile.location) ? "" : profile.location
  );
  const [skillLevel, setSkillLevel] = useState(profile.skillLevel || "3.5");
  const [playStyle, setPlayStyle] = useState(profile.playStyle || "All-Court");
  const [isSaving, setIsSaving] = useState(false);

  const totalSteps = 4;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        markOnboardingCompleted();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function handleSkip() {
    markOnboardingCompleted();
    onClose();
  }

  async function handleFinish() {
    setIsSaving(true);
    try {
      markOnboardingCompleted();
      await onCompleteSetup({
        name: name.trim() || undefined,
        location: city.trim() || undefined,
        skillLevel: skillLevel || undefined,
        playStyle: playStyle || undefined
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="onboarding-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to AceTrack quick setup"
    >
      <div className="onboarding-card">
        <header className="onboarding-header">
          <div className="onboarding-progress" aria-label={`Step ${step + 1} of ${totalSteps}`}>
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
                className={idx === step ? "onboarding-dot active" : idx < step ? "onboarding-dot done" : "onboarding-dot"}
                onClick={() => setStep(idx)}
              />
            ))}
          </div>
          <button
            type="button"
            className="onboarding-skip"
            onClick={handleSkip}
            aria-label="Skip intro"
          >
            Skip <X size={15} />
          </button>
        </header>

        <div className="onboarding-body">
          {step === 0 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <Play size={22} />
                <span>STEP 1 OF 4 · COURTSIDE SCORING</span>
              </div>
              <h2>Score every point with one tap.</h2>
              <p className="onboarding-lead">
                AceTrack keeps live tennis scoring effortless between points—even offline with zero cell signal.
              </p>

              <div className="onboarding-feature-list">
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Zap size={18} /></span>
                  <div>
                    <strong>1-Tap Point + Retro-Tagging</strong>
                    <small>Tap <b>Point</b> first, then optionally tag the last point as an Ace, Winner, or Error.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Sparkles size={18} /></span>
                  <div>
                    <strong>Honest 1st-Serve Tracking</strong>
                    <small>Tap <b>1st Serve Fault</b> once to track 1st-serve %, 2nd serves, and double faults accurately.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Trophy size={18} /></span>
                  <div>
                    <strong>Instant Match Cards &amp; Career H2H</strong>
                    <small>Every saved match updates your Head-to-Head rivalries, AI Coach tips, and string hours.</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <Camera size={22} />
                <span>STEP 2 OF 4 · AI CAMERA &amp; REMOTE</span>
              </div>
              <h2>Turn two phones into a pro line-calling rig.</h2>
              <p className="onboarding-lead">
                Record point clips with a TV scoreboard overlay, AI line calls, and hands-free remote scoring.
              </p>

              <ol className="onboarding-steps-list">
                <li>
                  <span className="step-num">1</span>
                  <div>
                    <strong>Mount Phone A high on the fence or tripod</strong>
                    <small>Tap <b>Start Match → High Tripod Setup</b>. Screen wake lock keeps the camera alive.</small>
                  </div>
                </li>
                <li>
                  <span className="step-num">2</span>
                  <div>
                    <strong>Pair Phone B or Apple Watch (No login needed)</strong>
                    <small>Scan the QR code or enter the <b>6-digit code</b> on your second device.</small>
                  </div>
                </li>
                <li>
                  <span className="step-num">3</span>
                  <div>
                    <strong>Aim court lines &amp; score remotely</strong>
                    <small>Lock tracking from the baseline, review dead-time trimmed clips, or broadcast live.</small>
                  </div>
                </li>
              </ol>

              <div className="onboarding-tip-strip">
                <Smartphone size={16} />
                <span>Only have one phone? Use manual 1-tap scoring or Voice Umpire hands-free!</span>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <MapPin size={22} />
                <span>STEP 3 OF 4 · COURTS, HITS &amp; LADDERS</span>
              </div>
              <h2>Find indoor &amp; outdoor courts and players around you.</h2>
              <p className="onboarding-lead">
                Open the <b>Social</b> tab to discover real courts, check live conditions, and organize hits in seconds.
              </p>

              <div className="onboarding-feature-list">
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><MapPin size={18} /></span>
                  <div>
                    <strong>Indoor, Outdoor &amp; Live Weather</strong>
                    <small>Search any city or use GPS to see ratings, open hours, wind/rain playability, and walking/driving ETA.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Users size={18} /></span>
                  <div>
                    <strong>Host Open Hits &amp; Share Invites</strong>
                    <small>Tap <b>Host Hit</b> on any court, pick an NTRP band, and share a link with 1-tap Calendar export.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Trophy size={18} /></span>
                  <div>
                    <strong>Monthly City Flex Box Ladders</strong>
                    <small>Join or launch a local NTRP box league in <b>Social → Hits</b> to play level-matched sets.</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <Check size={22} />
                <span>STEP 4 OF 4 · 15-SECOND SETUP</span>
              </div>
              <h2>Personalize your court profile.</h2>
              <p className="onboarding-lead">
                Set your name, city, and NTRP skill level so courts, Open Hits, and match cards are ready out of the box.
              </p>

              <div className="onboarding-setup-form">
                <div className="onboarding-input-row">
                  <label>
                    <span>Your name</span>
                    <input
                      placeholder="e.g. Flavio"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>City or home club</span>
                    <input
                      placeholder="e.g. Toronto"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                </div>

                <div className="onboarding-picker-block">
                  <span>Skill Level (NTRP)</span>
                  <div className="onboarding-pill-grid">
                    {NTRP_LEVELS.map((lvl) => (
                      <button
                        key={lvl.value}
                        type="button"
                        className={skillLevel === lvl.value ? "active" : ""}
                        onClick={() => setSkillLevel(lvl.value)}
                        title={lvl.summary}
                      >
                        <strong>{lvl.value}</strong>
                        <small>{lvl.label.split("·")[1]?.trim()}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="onboarding-picker-block">
                  <span>Play Style</span>
                  <div className="onboarding-style-pills">
                    {PLAY_STYLES.map((style) => (
                      <button
                        key={style}
                        type="button"
                        className={playStyle === style ? "active" : ""}
                        onClick={() => setPlayStyle(style)}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <footer className="onboarding-footer">
          {step > 0 ? (
            <button type="button" className="ghost-button" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span className="onboarding-step-label">Quick Tour · 30 sec</span>
          )}

          {step < totalSteps - 1 ? (
            <button type="button" className="hero-action compact" onClick={() => setStep((s) => s + 1)}>
              Next <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="hero-action compact"
              disabled={isSaving}
              onClick={handleFinish}
            >
              <Check size={16} /> {isSaving ? "Saving..." : "Start Playing"}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
