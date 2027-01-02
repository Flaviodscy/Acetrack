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
                <span>STEP 1 OF 4 · EASY SCORING</span>
              </div>
              <h2>Score every point with one tap.</h2>
              <p className="onboarding-lead">
                Keep score easily on any court — even offline with no cell signal.
              </p>

              <div className="onboarding-feature-list">
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Zap size={18} /></span>
                  <div>
                    <strong>One tap per point</strong>
                    <small>Tap who won the point. Made a mistake? Tap <b>Undo</b> anytime.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Sparkles size={18} /></span>
                  <div>
                    <strong>Simple serve &amp; shot tracking</strong>
                    <small>Optional buttons let you mark a missed 1st serve, an Ace, or a Winner when you want.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Trophy size={18} /></span>
                  <div>
                    <strong>Photo match cards &amp; personal Coach</strong>
                    <small>Save your match to see your stats, share a photo card, or chat with your custom AI Coach.</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <Camera size={22} />
                <span>STEP 2 OF 4 · OPTIONAL CAMERA &amp; REMOTE</span>
              </div>
              <h2>Optional: Film your match or use a 2nd phone.</h2>
              <p className="onboarding-lead">
                Only have one phone? You&apos;re already set. With two phones, you can record points and score from afar.
              </p>

              <ol className="onboarding-steps-list">
                <li>
                  <span className="step-num">1</span>
                  <div>
                    <strong>Place Phone A on a fence or tripod</strong>
                    <small>Open <b>Start Match → More ways to play → Film with a 2nd phone</b>.</small>
                  </div>
                </li>
                <li>
                  <span className="step-num">2</span>
                  <div>
                    <strong>Connect Phone B or your Watch (no login needed)</strong>
                    <small>Scan the QR code or type the <b>6-digit code</b> on your second device.</small>
                  </div>
                </li>
                <li>
                  <span className="step-num">3</span>
                  <div>
                    <strong>Score remotely &amp; save highlight clips</strong>
                    <small>Control the scoreboard from the baseline or share a live score link with family and friends.</small>
                  </div>
                </li>
              </ol>

              <div className="onboarding-tip-strip">
                <Smartphone size={16} />
                <span>You can skip this completely and just score with simple taps or Voice Umpire!</span>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <MapPin size={22} />
                <span>STEP 3 OF 4 · COURTS &amp; HITTING PARTNERS</span>
              </div>
              <h2>Find courts and players near you.</h2>
              <p className="onboarding-lead">
                Open the <b>Social</b> tab anytime to check local courts, weather, and friendly matches.
              </p>

              <div className="onboarding-feature-list">
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><MapPin size={18} /></span>
                  <div>
                    <strong>Nearby courts &amp; live weather</strong>
                    <small>Search any city or use GPS to see indoor/outdoor courts, rain risk, and directions.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Users size={18} /></span>
                  <div>
                    <strong>Invite players for a hit</strong>
                    <small>Post an open session on any court, pick a skill level, and share the invite link.</small>
                  </div>
                </div>
                <div className="onboarding-feature-item">
                  <span className="onboarding-icon"><Trophy size={18} /></span>
                  <div>
                    <strong>Friendly local leagues</strong>
                    <small>Join or start a monthly flex ladder in <b>Social → Hits</b> to play players at your level.</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="onboarding-slide">
              <div className="onboarding-hero-badge">
                <Check size={22} />
                <span>STEP 4 OF 4 · QUICK PROFILE (OPTIONAL)</span>
              </div>
              <h2>Tell us your name so your scoreboard is ready.</h2>
              <p className="onboarding-lead">
                Everything here is optional — you can change it anytime on your Profile tab.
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
                  <span>Your Tennis Level (optional)</span>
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
