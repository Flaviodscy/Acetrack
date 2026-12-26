import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Send, Sparkles, SlidersHorizontal, Trash2, ChevronDown, ChevronUp } from "lucide-react";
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
import { getPointDisplay } from "../lib/tennisScoring";
import { safeRandomId } from "../lib/safeId";
import { CoachingTipsCard } from "./TennisNewsCard";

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
  "Analyze my matches",
  "Live match tip",
  "Serve drill",
  "How do I use AI Camera?",
  "Clay court strategy"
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
  onRunAction
}: {
  context: CompanionContext;
  onRunAction: (action: CompanionActionType) => void;
}) {
  const [messages, setMessages] = useState<CompanionMessage[]>(() => {
    const saved = loadSavedMessages();
    return saved.length > 0 ? saved : [createWelcomeMessage(context)];
  });
  const [draft, setDraft] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [showBuilder, setShowBuilder] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : false
  );
  const [surface, setSurface] = useState<CourtSurface>("Hard");
  const [opponentStyle, setOpponentStyle] = useState<OpponentStyle>("Aggressive Baseliner");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveMessages(messages);
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isThinking]);

  const telemetryLine = useMemo(() => {
    if (context.isMatchLive && context.liveMatch) {
      const [p0, p1] = getPointDisplay(context.liveMatch);
      return `Live: ${context.liveMatch.currentSet.games[0]}–${context.liveMatch.currentSet.games[1]} (${p0}–${p1})`;
    }
    const mCount = context.matchRecords.length;
    return `${mCount} saved match${mCount === 1 ? "" : "es"} · ${context.cameraClipCount} clip${context.cameraClipCount === 1 ? "" : "s"} · ${context.profile.xp} Ace XP`;
  }, [context]);

  function appendMessage(msg: CompanionMessage) {
    setMessages((current) => [...current, msg].slice(-MAX_MESSAGES));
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

    const localFallback = generateCompanionReply(text, context);

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const response = await fetch("/api/coach-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telemetry: buildTelemetrySummary(context),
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
    const plan = generateGameplan(surface, opponentStyle, context);
    const botMessage: CompanionMessage = {
      id: `a-${safeRandomId()}`,
      role: "assistant",
      createdAt: new Date().toISOString(),
      ...plan
    };
    setMessages((current) => [...current, userMessage, botMessage].slice(-MAX_MESSAGES));
  }

  function clearChat() {
    const welcome = createWelcomeMessage(context);
    setMessages([welcome]);
    saveMessages([welcome]);
  }

  return (
    <section className="screen content coach-chat-screen">
      <header className="coach-chat-header">
        <div className="coach-chat-title">
          <span className="coach-chat-avatar" aria-hidden="true">
            <Sparkles size={20} />
          </span>
          <div>
            <h1>AI Coach</h1>
            <p className="coach-telemetry-line">{telemetryLine}</p>
          </div>
        </div>
        <button
          type="button"
          className="ghost-button coach-clear-btn"
          onClick={clearChat}
          aria-label="Clear chat"
        >
          <Trash2 size={15} />
          <span>Clear</span>
        </button>
      </header>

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

          <CoachingTipsCard />
        </div>

        <div className="coach-chat-main">
          <div className="coach-starter-row" role="list" aria-label="Quick prompts">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                type="button"
                key={prompt}
                className="coach-starter-chip"
                onClick={() => void submitPrompt(prompt)}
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
                  <span className="chat-source-badge">
                    {msg.source === "live-llm" ? "AI Companion · Live" : "AI Coach · On-device"}
                  </span>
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
                        onClick={() => onRunAction(action.type)}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}

            {isThinking && (
              <div className="chat-bubble is-assistant is-typing" aria-label="Coach is thinking">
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
              placeholder="Ask about your matches, live score, drills, or AI Camera…"
              aria-label="Message AI Coach"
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
