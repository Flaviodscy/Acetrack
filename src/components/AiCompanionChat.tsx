import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Send,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  ChevronDown,
  ChevronUp,
  Palette,
  LifeBuoy,
  Check,
  X,
  Trophy
} from "lucide-react";
import {
  buildTelemetrySummary,
  createWelcomeMessage,
  generateCompanionReply,
  generateGameplan,
  type CompanionAction,
  type CompanionActionType,
  type CompanionContext,
  type CompanionMessage,
  type CourtSurface,
  type OpponentStyle
} from "../lib/aiCompanion";
import {
  MASCOT_ACCESSORIES,
  MASCOT_ARCHETYPES,
  MASCOT_PALETTES,
  MASCOT_PERSONALITIES,
  getPersonalitySpec,
  normalizeMascotConfig,
  resolveActiveMascot,
  saveLocalMascotConfig
} from "../lib/coachMascot";
import {
  listMySupportMessages,
  submitSupportMessage
} from "../backend/supportMessageRepository";
import { getPointDisplay } from "../lib/tennisScoring";
import { safeRandomId } from "../lib/safeId";
import type {
  CoachMascotConfig,
  SupportMessage,
  SupportMessageCategory
} from "../types/domain";
import { CoachMascotAvatar, type MascotMood } from "./CoachMascotAvatar";
import { MatchupForecastCard } from "./MatchupForecastCard";
import { CoachingTipsCard } from "./TennisNewsCard";
import { ProCompareView } from "./ProCompareView";
import {
  buildCoachProBenchmarkNote,
  computeUserCareerAverages,
  loadSelectedProBenchmark
} from "../lib/proStats";

const STORAGE_KEY = "acetrack:ai-companion-messages";
const MAX_MESSAGES = 40;

const SURFACES: CourtSurface[] = ["Hard", "Clay", "Grass"];
const OPPONENT_STYLES: OpponentStyle[] = [
  "Aggressive Baseliner",
  "Counterpuncher",
  "Big Server",
  "Serve & Volley",
  "Left-Hander"
];

const STARTER_PROMPTS = [
  "Review my matches",
  "Tip for this match",
  "Serve practice drill",
  "How does AI Camera work?",
  "Clay court tips",
  "Contact Admin Support"
];

const SUPPORT_CATEGORIES: Array<{ id: SupportMessageCategory; label: string }> = [
  { id: "support", label: "Support" },
  { id: "bug", label: "Bug Report" },
  { id: "feature", label: "Feature Idea" },
  { id: "question", label: "Question" }
];

function loadSavedMessages(): CompanionMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_MESSAGES) : [];
  } catch {
    return [];
  }
}

function saveMessages(messages: CompanionMessage[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_MESSAGES)));
  } catch {
    // Ignore storage errors
  }
}

export function AiCompanionChat({
  context,
  userEmail,
  onRunAction,
  onSaveMascot,
  onNotify
}: {
  context: CompanionContext;
  userEmail?: string;
  onRunAction: (action: CompanionActionType) => void;
  onSaveMascot?: (config: CoachMascotConfig) => Promise<void> | void;
  onNotify?: (message: string) => void;
}) {
  const [mascot, setMascot] = useState<CoachMascotConfig>(() =>
    resolveActiveMascot(context.profile.coachMascot)
  );
  const [mascotDraft, setMascotDraft] = useState<CoachMascotConfig>(() =>
    resolveActiveMascot(context.profile.coachMascot)
  );
  const [showStudio, setShowStudio] = useState(false);
  const [savingMascot, setSavingMascot] = useState(false);
  const [showProCompare, setShowProCompare] = useState(false);
  const [cachedProVersion, setCachedProVersion] = useState(0);

  const [showSupport, setShowSupport] = useState(false);
  const [supportCategory, setSupportCategory] = useState<SupportMessageCategory>("support");
  const [supportText, setSupportText] = useState("");
  const [includeChatContext, setIncludeChatContext] = useState(true);
  const [sendingSupport, setSendingSupport] = useState(false);
  const [mySupportTickets, setMySupportTickets] = useState<SupportMessage[]>([]);

  const [messages, setMessages] = useState<CompanionMessage[]>(() => {
    const saved = loadSavedMessages();
    return saved.length > 0 ? saved : [createWelcomeMessage(context)];
  });
  const [draft, setDraft] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [justReplied, setJustReplied] = useState(false);
  const [showBuilder, setShowBuilder] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : false
  );
  const [surface, setSurface] = useState<CourtSurface>("Hard");
  const [opponentStyle, setOpponentStyle] = useState<OpponentStyle>("Aggressive Baseliner");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (context.profile.coachMascot) {
      const resolved = resolveActiveMascot(context.profile.coachMascot);
      setMascot(resolved);
      if (!showStudio) {
        setMascotDraft(resolved);
      }
    }
  }, [context.profile.coachMascot, showStudio]);

  useEffect(() => {
    if (!showSupport) return;
    let active = true;
    void listMySupportMessages(context.ownerUserId).then((items) => {
      if (active) setMySupportTickets(items);
    });
    return () => {
      active = false;
    };
  }, [showSupport, context.ownerUserId]);

  useEffect(() => {
    saveMessages(messages);
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isThinking]);

  const proBenchmarkNote = useMemo(() => {
    const cachedPro = loadSelectedProBenchmark();
    if (!cachedPro) return "";
    const userAvg = computeUserCareerAverages(context.matchRecords, context.ownerUserId);
    return buildCoachProBenchmarkNote(cachedPro, userAvg);
  }, [context.matchRecords, context.ownerUserId, cachedProVersion, showProCompare]);

  const activeContext = useMemo<CompanionContext>(
    () => ({
      ...context,
      proBenchmarkNote,
      profile: {
        ...context.profile,
        coachMascot: mascot
      }
    }),
    [context, mascot, proBenchmarkNote]
  );

  const personalitySpec = useMemo(() => getPersonalitySpec(mascot.personality), [mascot.personality]);

  const mascotMood: MascotMood = isThinking
    ? "thinking"
    : showSupport
      ? "support"
      : justReplied
        ? "happy"
        : "idle";

  const telemetryLine = useMemo(() => {
    if (context.isMatchLive && context.liveMatch) {
      const [p0, p1] = getPointDisplay(context.liveMatch);
      return `Live: ${context.liveMatch.currentSet.games[0]}–${context.liveMatch.currentSet.games[1]} (${p0}–${p1})`;
    }
    const mCount = context.matchRecords.length;
    return `${personalitySpec.label} · ${mCount} match${mCount === 1 ? "" : "es"} · ${context.profile.xp} XP`;
  }, [context, personalitySpec.label]);

  function appendMessage(msg: CompanionMessage) {
    setMessages((current) => [...current, msg].slice(-MAX_MESSAGES));
  }

  function triggerHappyMood() {
    setJustReplied(true);
    window.setTimeout(() => setJustReplied(false), 2400);
  }

  function handleActionClick(actionType: CompanionActionType) {
    if (actionType === "open-support") {
      setShowStudio(false);
      setShowProCompare(false);
      setShowSupport(true);
      return;
    }
    if (actionType === "open-pro-compare") {
      setShowStudio(false);
      setShowSupport(false);
      setShowProCompare(true);
      return;
    }
    onRunAction(actionType);
  }

  async function submitPrompt(rawText: string) {
    const text = rawText.trim();
    if (!text || isThinking) return;

    const userMessage: CompanionMessage = {
      id: `u-${safeRandomId()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString()
    };

    const historySnapshot = [...messages, userMessage];
    setMessages(historySnapshot.slice(-MAX_MESSAGES));
    setDraft("");
    setIsThinking(true);

    const localFallback = generateCompanionReply(text, activeContext);

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 9000);
      const response = await fetch("/api/coach-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telemetry: buildTelemetrySummary(activeContext),
          proBenchmark: proBenchmarkNote || undefined,
          mascot: {
            name: mascot.name,
            archetype: mascot.archetype,
            personality: mascot.personality,
            personalityDirective: personalitySpec.promptDirective
          },
          messages: historySnapshot.slice(-10).map((m) => ({ role: m.role, content: m.content }))
        }),
        signal: controller.signal
      }).finally(() => window.clearTimeout(timer));

      if (response.ok) {
        const data = (await response.json()) as { reply?: string };
        if (data.reply && data.reply.trim()) {
          appendMessage({
            id: `a-${safeRandomId()}`,
            role: "assistant",
            content: data.reply.trim(),
            createdAt: new Date().toISOString(),
            source: "live-llm",
            actions: localFallback.actions
          });
          setIsThinking(false);
          triggerHappyMood();
          return;
        }
      }
    } catch {
      // Seamless deterministic fallback — no noisy errors
    }

    appendMessage({
      id: `a-${safeRandomId()}`,
      role: "assistant",
      createdAt: new Date().toISOString(),
      ...localFallback
    });
    setIsThinking(false);
    triggerHappyMood();
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void submitPrompt(draft);
  }

  function handleBuildGameplan() {
    const userMessage: CompanionMessage = {
      id: `u-${safeRandomId()}`,
      role: "user",
      content: `Build a ${surface} court gameplan vs ${opponentStyle}.`,
      createdAt: new Date().toISOString()
    };
    const plan = generateGameplan(surface, opponentStyle, activeContext);
    const botMessage: CompanionMessage = {
      id: `a-${safeRandomId()}`,
      role: "assistant",
      createdAt: new Date().toISOString(),
      ...plan
    };
    setMessages((current) => [...current, userMessage, botMessage].slice(-MAX_MESSAGES));
    triggerHappyMood();
  }

  function clearChat() {
    const welcome = createWelcomeMessage(activeContext);
    setMessages([welcome]);
    saveMessages([welcome]);
  }

  function openMascotStudio() {
    setMascotDraft(mascot);
    setShowSupport(false);
    setShowProCompare(false);
    setShowStudio((prev) => !prev);
  }

  function openSupportDrawer() {
    setShowStudio(false);
    setShowProCompare(false);
    setShowSupport((prev) => !prev);
  }

  function openProCompare() {
    setShowStudio(false);
    setShowSupport(false);
    setShowProCompare((prev) => !prev);
  }

  async function handleSaveMascot() {
    const next = normalizeMascotConfig({ ...mascotDraft, customized: true });
    setSavingMascot(true);
    try {
      setMascot(next);
      saveLocalMascotConfig(next);
      if (onSaveMascot) {
        await onSaveMascot(next);
      }
      setShowStudio(false);
      triggerHappyMood();
      const spec = getPersonalitySpec(next.personality);
      appendMessage({
        id: `a-${safeRandomId()}`,
        role: "assistant",
        content: `Hey ${context.profile.name}! I'm ${next.name} now — ${spec.greetingPrefix}`,
        createdAt: new Date().toISOString(),
        source: "on-device"
      });
      onNotify?.(`Coach mascot "${next.name}" saved`);
    } finally {
      setSavingMascot(false);
    }
  }

  async function handleSendSupportMessage(event: FormEvent) {
    event.preventDefault();
    if (!supportText.trim() || sendingSupport) return;

    setSendingSupport(true);
    try {
      const recentContext = includeChatContext
        ? messages
            .slice(-4)
            .map((m) => `${m.role === "user" ? "User" : mascot.name}: ${m.content.slice(0, 220)}`)
            .join("\n")
        : undefined;

      const { item, syncedToCloud } = await submitSupportMessage({
        userId: context.ownerUserId,
        userName: context.profile.name || "AceTrack Player",
        userEmail,
        category: supportCategory,
        message: supportText,
        mascotName: mascot.name,
        recentContext
      });

      setMySupportTickets((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
      setSupportText("");
      setShowSupport(false);
      triggerHappyMood();

      appendMessage({
        id: `a-${safeRandomId()}`,
        role: "assistant",
        content: syncedToCloud
          ? `Sent! Your ${supportCategory} message is in the AceTrack Admin Inbox. You can check back under "Support" anytime to see the admin's reply.`
          : `Saved your ${supportCategory} note locally! Sign in with an account so your message syncs directly to the AceTrack Admin Inbox.`,
        createdAt: new Date().toISOString(),
        source: "on-device"
      });
      onNotify?.(syncedToCloud ? "Message sent to Admin Support" : "Support message saved locally");
    } catch {
      onNotify?.("Could not send support message");
    } finally {
      setSendingSupport(false);
    }
  }

  return (
    <section className="screen content coach-chat-screen">
      <header className="coach-chat-header">
        <div className="coach-chat-title">
          <button
            type="button"
            className="coach-mascot-header-trigger"
            onClick={openMascotStudio}
            aria-label={`Customize ${mascot.name} mascot`}
            title="Customize your AI Coach mascot"
          >
            <CoachMascotAvatar mascot={mascot} mood={mascotMood} size={52} />
          </button>
          <div>
            <h1>{mascot.name}</h1>
            <p className="coach-telemetry-line">{telemetryLine}</p>
          </div>
        </div>
        <div className="coach-header-actions">
          <button
            type="button"
            className={showProCompare ? "ghost-button coach-action-btn is-active" : "ghost-button coach-action-btn"}
            onClick={openProCompare}
            aria-expanded={showProCompare}
          >
            <Trophy size={15} />
            <span>Compare Pro</span>
          </button>
          <button
            type="button"
            className={showStudio ? "ghost-button coach-action-btn is-active" : "ghost-button coach-action-btn"}
            onClick={openMascotStudio}
            aria-expanded={showStudio}
          >
            <Palette size={15} />
            <span>Customize</span>
          </button>
          <button
            type="button"
            className={showSupport ? "ghost-button coach-action-btn is-active" : "ghost-button coach-action-btn"}
            onClick={openSupportDrawer}
            aria-expanded={showSupport}
          >
            <LifeBuoy size={15} />
            <span>Support</span>
          </button>
          <button
            type="button"
            className="ghost-button coach-clear-btn"
            onClick={clearChat}
            aria-label="Clear chat"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </header>

      {/* Compare with a Pro (AcesAPI cached view) */}
      {showProCompare && (
        <ProCompareView
          matchRecords={context.matchRecords}
          ownerUserId={context.ownerUserId}
          userName={context.profile.name}
          onClose={() => {
            setShowProCompare(false);
            setCachedProVersion((v) => v + 1);
          }}
          onStartMatch={() => onRunAction("start-match")}
        />
      )}

      {/* Mascot Customization Studio */}
      {showStudio && (
        <section className="coach-studio-panel" aria-label="Customize AI Coach Mascot">
          <div className="coach-studio-head">
            <div>
              <p className="eyebrow">Personal Mascot Studio</p>
              <h2>Make your AI Coach uniquely yours</h2>
              <p className="coach-studio-sub">Pick a look, name, and coaching style — you can change this anytime.</p>
            </div>
            <button type="button" className="text-button" onClick={() => setShowStudio(false)} aria-label="Close studio">
              <X size={18} />
            </button>
          </div>

          <div className="coach-studio-grid">
            <div className="coach-studio-preview">
              <CoachMascotAvatar mascot={mascotDraft} mood="happy" size={112} />
              <strong>{mascotDraft.name || "Ace"}</strong>
              <span>{getPersonalitySpec(mascotDraft.personality).label}</span>
              <p className="coach-studio-quote">
                &ldquo;{getPersonalitySpec(mascotDraft.personality).greetingPrefix}&rdquo;
              </p>
            </div>

            <div className="coach-studio-controls">
              <label className="coach-studio-field">
                <span>Mascot Name</span>
                <input
                  type="text"
                  maxLength={24}
                  value={mascotDraft.name}
                  onChange={(e) => setMascotDraft((cur) => ({ ...cur, name: e.target.value }))}
                  placeholder="e.g. Ace, Rafa, Nova..."
                />
              </label>

              <div className="coach-studio-field">
                <span>Character</span>
                <div className="coach-archetype-grid">
                  {MASCOT_ARCHETYPES.map((arch) => {
                    const selected = mascotDraft.archetype === arch.id;
                    return (
                      <button
                        type="button"
                        key={arch.id}
                        className={selected ? "coach-archetype-card active" : "coach-archetype-card"}
                        onClick={() =>
                          setMascotDraft((cur) => {
                            const isDefaultName = MASCOT_ARCHETYPES.some((a) => a.defaultName === cur.name);
                            return {
                              ...cur,
                              archetype: arch.id,
                              name: isDefaultName ? arch.defaultName : cur.name
                            };
                          })
                        }
                      >
                        <CoachMascotAvatar
                          mascot={{ ...mascotDraft, archetype: arch.id }}
                          mood={selected ? "happy" : "idle"}
                          size={40}
                        />
                        <strong>{arch.label}</strong>
                        <small>{arch.tagline}</small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="coach-studio-field">
                <span>Color Theme</span>
                <div className="coach-pill-row">
                  {MASCOT_PALETTES.map((pal) => (
                    <button
                      type="button"
                      key={pal.id}
                      className={mascotDraft.palette === pal.id ? "coach-chip active" : "coach-chip"}
                      onClick={() => setMascotDraft((cur) => ({ ...cur, palette: pal.id }))}
                    >
                      <span
                        className="coach-color-dot"
                        style={{ backgroundColor: pal.primary, borderColor: pal.secondary }}
                      />
                      {pal.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="coach-studio-field">
                <span>Accessory</span>
                <div className="coach-pill-row">
                  {MASCOT_ACCESSORIES.map((acc) => (
                    <button
                      type="button"
                      key={acc.id}
                      className={mascotDraft.accessory === acc.id ? "coach-chip active" : "coach-chip"}
                      onClick={() => setMascotDraft((cur) => ({ ...cur, accessory: acc.id }))}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="coach-studio-field">
                <span>Coaching Personality</span>
                <div className="coach-pill-row">
                  {MASCOT_PERSONALITIES.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      className={mascotDraft.personality === p.id ? "coach-chip active" : "coach-chip"}
                      onClick={() => setMascotDraft((cur) => ({ ...cur, personality: p.id }))}
                      title={p.description}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="coach-studio-footer">
                <button type="button" className="ghost-button" onClick={() => setShowStudio(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="hero-action compact"
                  disabled={savingMascot}
                  onClick={() => void handleSaveMascot()}
                >
                  <Check size={16} /> {savingMascot ? "Saving..." : "Save My Mascot"}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Direct Admin Support Drawer */}
      {showSupport && (
        <section className="coach-support-panel" aria-label="Message Admin Support">
          <div className="coach-studio-head">
            <div>
              <p className="eyebrow">Direct to AceTrack Admin</p>
              <h2>Message Admin Support</h2>
            </div>
            <button type="button" className="text-button" onClick={() => setShowSupport(false)} aria-label="Close support">
              <X size={18} />
            </button>
          </div>

          <form className="coach-support-form" onSubmit={handleSendSupportMessage}>
            <div className="coach-pill-row">
              {SUPPORT_CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  className={supportCategory === cat.id ? "coach-chip active" : "coach-chip"}
                  onClick={() => setSupportCategory(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              maxLength={2000}
              value={supportText}
              onChange={(e) => setSupportText(e.target.value)}
              placeholder="Need help, spotted a bug, or have a feature idea? Write directly to the AceTrack admin..."
              aria-label="Support message to admin"
            />

            <label className="coach-support-checkbox">
              <input
                type="checkbox"
                checked={includeChatContext}
                onChange={(e) => setIncludeChatContext(e.target.checked)}
              />
              <span>Attach recent chat messages for context</span>
            </label>

            <div className="coach-studio-footer">
              <button type="button" className="ghost-button" onClick={() => setShowSupport(false)}>
                Cancel
              </button>
              <button
                type="submit"
                className="hero-action compact"
                disabled={!supportText.trim() || sendingSupport}
              >
                <Send size={15} /> {sendingSupport ? "Sending..." : "Send to Admin"}
              </button>
            </div>
          </form>

          {mySupportTickets.length > 0 && (
            <div className="coach-support-history">
              <h3>Your Recent Support Messages</h3>
              <div className="coach-support-list">
                {mySupportTickets.slice(0, 5).map((ticket) => (
                  <article key={ticket.id} className="coach-support-ticket">
                    <div className="coach-support-ticket-meta">
                      <span className={`support-status-pill is-${ticket.status}`}>{ticket.status}</span>
                      <span className="support-cat-tag">{ticket.category}</span>
                      <small>{new Date(ticket.createdAt).toLocaleDateString()}</small>
                    </div>
                    <p>{ticket.message}</p>
                    {ticket.adminReply && (
                      <div className="coach-support-reply">
                        <strong>Admin Reply:</strong>
                        <p>{ticket.adminReply}</p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <div className="coach-chat-layout">
        <div className="coach-sidebar-stack">
          <aside className="coach-builder-card">
            <button
              type="button"
              className="coach-builder-toggle"
              aria-expanded={showBuilder}
              onClick={() => setShowBuilder((prev) => !prev)}
            >
              <span className="coach-builder-label">
                <SlidersHorizontal size={16} />
                <strong>Build Gameplan</strong>
              </span>
              {showBuilder ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {showBuilder && (
              <div className="coach-builder-body">
                <div className="coach-field-group">
                  <span className="coach-field-label">Court Surface</span>
                  <div className="coach-pill-row">
                    {SURFACES.map((s) => (
                      <button
                        type="button"
                        key={s}
                        className={surface === s ? "coach-chip active" : "coach-chip"}
                        onClick={() => setSurface(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="coach-field-group">
                  <span className="coach-field-label">Opponent Style</span>
                  <div className="coach-pill-row">
                    {OPPONENT_STYLES.map((style) => (
                      <button
                        type="button"
                        key={style}
                        className={opponentStyle === style ? "coach-chip active" : "coach-chip"}
                        onClick={() => setOpponentStyle(style)}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="hero-action compact coach-generate-btn"
                  onClick={handleBuildGameplan}
                >
                  <Sparkles size={16} /> Generate Gameplan
                </button>
              </div>
            )}
          </aside>

          <MatchupForecastCard
            matchRecords={context.matchRecords}
            ownerUserId={context.ownerUserId}
            yourName={context.profile.name}
          />

          <CoachingTipsCard />
        </div>

        <div className="coach-chat-main">
          <div className="coach-starter-row" role="list" aria-label="Quick prompts">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                type="button"
                key={prompt}
                className="coach-starter-chip"
                onClick={() => {
                  if (prompt === "Contact Admin Support") {
                    setShowStudio(false);
                    setShowSupport(true);
                  } else {
                    void submitPrompt(prompt);
                  }
                }}
                disabled={isThinking}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="chat-thread" role="log" aria-live="polite">
            {messages.map((msg) => (
              <article
                key={msg.id}
                className={msg.role === "user" ? "chat-bubble is-user" : "chat-bubble is-assistant"}
              >
                {msg.role === "assistant" && (
                  <div className="chat-assistant-head">
                    <CoachMascotAvatar mascot={mascot} mood="idle" size={26} />
                    <span className="chat-source-badge">
                      {mascot.name} · {msg.source === "live-llm" ? "Live AI" : "Coach"}
                    </span>
                  </div>
                )}
                <p>{msg.content}</p>
                {msg.bullets && msg.bullets.length > 0 && (
                  <ul className="chat-bullets">
                    {msg.bullets.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="chat-action-row">
                    {msg.actions.map((action: CompanionAction) => (
                      <button
                        type="button"
                        key={action.type}
                        className="chat-action-pill"
                        onClick={() => handleActionClick(action.type)}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}

            {isThinking && (
              <div className="chat-bubble is-assistant is-typing" aria-label={`${mascot.name} is thinking`}>
                <CoachMascotAvatar mascot={mascot} mood="thinking" size={26} />
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form className="chat-composer" onSubmit={handleFormSubmit}>
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={`Ask ${mascot.name} anything about tennis, stats, or support…`}
              aria-label={`Message ${mascot.name}`}
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={!draft.trim() || isThinking}
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
