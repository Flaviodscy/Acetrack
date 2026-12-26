import { Calendar, MapPin, Plus, Share2, Sparkles, Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { downloadOpenMatchCalendarIcs } from "../backend/openMatchRepository";
import type { OpenMatch, OpenMatchFormat, UserProfile } from "../types/domain";

export type OpenMatchPrefill = {
  courtName: string;
  city: string;
  environment: "indoor" | "outdoor" | "both";
};

const SKILL_RANGES = ["All Levels", "2.5 – 3.0", "3.0 – 3.5", "3.5 – 4.0", "4.0 – 4.5", "4.5 – 5.0+"];
const TIME_PRESETS = ["Today · 6:00 PM", "Tomorrow · 9:00 AM", "Tomorrow · 6:30 PM", "This Weekend · 10:00 AM"];

export function OpenMatchesBoard({
  currentUserId,
  highlightedMatchId,
  matches,
  prefill,
  profile,
  onCalendarExport,
  onClearHighlight,
  onClearPrefill,
  onCreateMatch,
  onDeleteMatch,
  onShareMatch,
  onToggleJoin
}: {
  currentUserId: string;
  highlightedMatchId?: string;
  matches: OpenMatch[];
  prefill?: OpenMatchPrefill;
  profile: UserProfile;
  onCalendarExport?: (match: OpenMatch) => void;
  onClearHighlight?: () => void;
  onClearPrefill?: () => void;
  onCreateMatch: (input: {
    courtName: string;
    city: string;
    environment: "indoor" | "outdoor" | "both";
    dateTimeLabel: string;
    format: OpenMatchFormat;
    skillRange: string;
    spotsTotal: number;
    note?: string;
  }) => Promise<void>;
  onDeleteMatch: (matchId: string) => Promise<void>;
  onShareMatch: (match: OpenMatch) => Promise<void>;
  onToggleJoin: (match: OpenMatch) => Promise<void>;
}) {
  const [filter, setFilter] = useState<"all" | "my-level" | "indoor" | "outdoor" | "singles" | "doubles">("all");
  const [composerOpen, setComposerOpen] = useState(Boolean(prefill));
  const [courtName, setCourtName] = useState(prefill?.courtName || "");
  const [city, setCity] = useState(prefill?.city || profile.location || "");
  const [environment, setEnvironment] = useState<"indoor" | "outdoor" | "both">(prefill?.environment || "outdoor");
  const [dateTimeLabel, setDateTimeLabel] = useState(TIME_PRESETS[0]);
  const [format, setFormat] = useState<OpenMatchFormat>("Singles");
  const [skillRange, setSkillRange] = useState(() =>
    profile.skillLevel ? matchSkillBand(profile.skillLevel) : "All Levels"
  );
  const [spotsTotal, setSpotsTotal] = useState(2);
  const [note, setNote] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setCourtName(prefill.courtName);
    setCity(prefill.city || profile.location || "");
    setEnvironment(prefill.environment);
    setComposerOpen(true);
  }, [prefill, profile.location]);

  const filteredMatches = matches
    .filter((match) => {
      if (highlightedMatchId && match.id === highlightedMatchId) return true;
      if (filter === "indoor") return match.environment === "indoor" || match.environment === "both";
      if (filter === "outdoor") return match.environment === "outdoor" || match.environment === "both";
      if (filter === "singles") return match.format === "Singles";
      if (filter === "doubles") return match.format === "Doubles";
      if (filter === "my-level" && profile.skillLevel) {
        return match.skillRange === "All Levels" || match.skillRange.includes(profile.skillLevel.replace("+", ""));
      }
      return true;
    })
    .sort((a, b) => {
      if (highlightedMatchId && a.id === highlightedMatchId) return -1;
      if (highlightedMatchId && b.id === highlightedMatchId) return 1;
      return 0;
    });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!courtName.trim()) return;
    setIsPosting(true);
    try {
      await onCreateMatch({
        courtName,
        city: city || profile.location || "Nearby",
        environment,
        dateTimeLabel,
        format,
        skillRange,
        spotsTotal: format === "Doubles" ? 4 : spotsTotal,
        note
      });
      setCourtName("");
      setNote("");
      setComposerOpen(false);
      onClearPrefill?.();
    } finally {
      setIsPosting(false);
    }
  }

  return (
    <div className="open-matches-shell">
      <article className="open-matches-hero">
        <div>
          <p className="eyebrow">Open Matches · Looking to Play</p>
          <h2>Post a hit or claim an open spot.</h2>
          <p>
            Create a level-matched hit at any indoor or outdoor court, or share the link so friends can join with one tap.
          </p>
        </div>
        <button
          className="hero-action compact"
          onClick={() => setComposerOpen((open) => !open)}
          type="button"
        >
          <Plus size={18} /> {composerOpen ? "Close Form" : "Post Open Match"}
        </button>
      </article>

      {composerOpen && (
        <form className="open-match-composer" onSubmit={handleSubmit}>
          <div className="section-row">
            <h3>Host a Hit</h3>
            {profile.skillLevel && <span className="ntrp-chip">Your NTRP {profile.skillLevel}</span>}
          </div>
          <div className="open-match-form-grid">
            <label>
              <span>Court / Club name</span>
              <input
                required
                placeholder="e.g. Ramsden Park Tennis Courts"
                value={courtName}
                onChange={(e) => setCourtName(e.target.value)}
              />
            </label>
            <label>
              <span>City / Area</span>
              <input
                placeholder="e.g. Toronto"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
            <label>
              <span>When</span>
              <input
                placeholder="Today · 6:00 PM"
                value={dateTimeLabel}
                onChange={(e) => setDateTimeLabel(e.target.value)}
              />
            </label>
            <label>
              <span>Format</span>
              <select
                value={format}
                onChange={(e) => {
                  const next = e.target.value as OpenMatchFormat;
                  setFormat(next);
                  setSpotsTotal(next === "Doubles" ? 4 : 2);
                }}
              >
                <option value="Singles">Singles (2 players)</option>
                <option value="Doubles">Doubles (4 players)</option>
                <option value="Casual Rally">Casual Rally (2–4 players)</option>
              </select>
            </label>
            <label>
              <span>Court Type</span>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as "indoor" | "outdoor" | "both")}
              >
                <option value="outdoor">Outdoor</option>
                <option value="indoor">Indoor</option>
                <option value="both">Indoor / Outdoor</option>
              </select>
            </label>
            <label>
              <span>Skill Level (NTRP)</span>
              <select value={skillRange} onChange={(e) => setSkillRange(e.target.value)}>
                {SKILL_RANGES.map((band) => (
                  <option key={band} value={band}>
                    {band}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="open-match-time-presets">
            {TIME_PRESETS.map((preset) => (
              <button
                className={dateTimeLabel === preset ? "active" : ""}
                key={preset}
                onClick={() => setDateTimeLabel(preset)}
                type="button"
              >
                {preset}
              </button>
            ))}
          </div>
          <label className="open-match-note-field">
            <span>Note (optional)</span>
            <input
              placeholder="Fresh balls provided, friendly set or warm-up rally"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="open-match-composer-actions">
            <button className="hero-action compact" disabled={isPosting || !courtName.trim()} type="submit">
              <UserPlus size={16} /> {isPosting ? "Posting..." : "Publish Open Match"}
            </button>
            <button
              className="ghost-button"
              onClick={() => {
                setComposerOpen(false);
                onClearPrefill?.();
              }}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="court-kind-pills">
        {(
          [
            ["all", "All Open Hits"],
            ["my-level", profile.skillLevel ? `My Level (${profile.skillLevel})` : "My Level"],
            ["indoor", "Indoor"],
            ["outdoor", "Outdoor"],
            ["singles", "Singles"],
            ["doubles", "Doubles"]
          ] as const
        ).map(([key, label]) => (
          <button
            className={filter === key ? "active" : ""}
            key={key}
            onClick={() => setFilter(key)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="open-match-list">
        {filteredMatches.map((match) => {
          const isHost = match.hostUserId === currentUserId;
          const hasJoined = match.participants.some((p) => p.userId === currentUserId);
          const spotsOpen = Math.max(0, match.spotsTotal - match.participants.length);
          const isFull = spotsOpen === 0;
          const envLabel =
            match.environment === "indoor" ? "Indoor" : match.environment === "both" ? "Indoor · Outdoor" : "Outdoor";
          const isHighlighted = highlightedMatchId === match.id;

          return (
            <article className={isHighlighted ? "open-match-card highlighted" : "open-match-card"} key={match.id}>
              {isHighlighted && (
                <div className="open-match-invite-banner">
                  <span><Sparkles size={13} /> Invited Hit · Claim your spot!</span>
                  {onClearHighlight && (
                    <button onClick={onClearHighlight} type="button">Dismiss</button>
                  )}
                </div>
              )}
              <div className="open-match-card-top">
                <div>
                  <div className="court-badges-row">
                    <span className={`court-env-pill ${match.environment}`}>{envLabel}</span>
                    <span className="ntrp-chip">{match.skillRange}</span>
                    <span className="court-quality-pill">{match.format}</span>
                  </div>
                  <h3>{match.courtName}</h3>
                  <p className="open-match-meta">
                    <span><MapPin size={13} /> {match.city}</span>
                    <span><Calendar size={13} /> {match.dateTimeLabel}</span>
                  </p>
                </div>
                <div className={`spots-badge ${isFull ? "full" : ""}`}>
                  <strong>{match.participants.length}/{match.spotsTotal}</strong>
                  <span>{isFull ? "Full" : `${spotsOpen} open`}</span>
                </div>
              </div>

              {match.note && <p className="open-match-note">{match.note}</p>}

              <div className="open-match-roster">
                <Users size={14} />
                <span>
                  Hosted by <strong>{match.hostName}</strong>
                  {match.participants.length > 1
                    ? ` + ${match.participants.slice(1).map((p) => p.name).join(", ")}`
                    : ""}
                </span>
              </div>

              <div className="open-match-card-actions">
                {!isHost && (
                  <button
                    className={hasJoined ? "court-mini-btn" : "court-mini-btn primary"}
                    disabled={!hasJoined && isFull}
                    onClick={() => onToggleJoin(match)}
                    type="button"
                  >
                    {hasJoined ? "Leave Spot" : isFull ? "Match Full" : "Join Spot"}
                  </button>
                )}
                <button
                  className="court-mini-btn"
                  onClick={() => {
                    downloadOpenMatchCalendarIcs(match);
                    onCalendarExport?.(match);
                  }}
                  type="button"
                >
                  <Calendar size={13} /> Calendar
                </button>
                <button className="court-mini-btn" onClick={() => onShareMatch(match)} type="button">
                  <Share2 size={13} /> Share Invite
                </button>
                {isHost && (
                  <button
                    aria-label={`Cancel ${match.courtName}`}
                    className="court-mini-btn danger"
                    onClick={() => onDeleteMatch(match.id)}
                    type="button"
                  >
                    <Trash2 size={13} /> Cancel
                  </button>
                )}
              </div>
            </article>
          );
        })}

        {!filteredMatches.length && (
          <div className="court-empty-row">
            <strong>No open matches posted yet</strong>
            <span>
              Tap <b>Post Open Match</b> above — or tap <b>Host Hit</b> on any discovered court in Nearby — to invite players around you.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function matchSkillBand(level: string): string {
  if (level === "2.5") return "2.5 – 3.0";
  if (level === "3.0") return "3.0 – 3.5";
  if (level === "3.5") return "3.5 – 4.0";
  if (level === "4.0") return "4.0 – 4.5";
  return "4.5 – 5.0+";
}
