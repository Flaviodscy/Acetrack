import { Play, Plus, Trophy, Users } from "lucide-react";
import { useState } from "react";
import type { FlexLadder } from "../backend/flexLadderRepository";
import type { UserProfile } from "../types/domain";

const LADDER_BANDS = ["2.5 – 3.0", "3.0 – 3.5", "3.5 – 4.0", "4.0 – 4.5", "4.5 – 5.0+"];

export function FlexLadderSection({
  currentUserId,
  ladders,
  profile,
  onChallengeMember,
  onCreateLadder,
  onToggleJoin
}: {
  currentUserId: string;
  ladders: FlexLadder[];
  profile: UserProfile;
  onChallengeMember: (playerName: string, playerId?: string) => void;
  onCreateLadder: (city: string, skillBand: string) => Promise<void>;
  onToggleJoin: (ladder: FlexLadder) => Promise<void>;
}) {
  const [openComposer, setOpenComposer] = useState(false);
  const [city, setCity] = useState(profile.location || "");
  const [skillBand, setSkillBand] = useState(LADDER_BANDS[2]);
  const [isCreating, setIsCreating] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!city.trim()) return;
    setIsCreating(true);
    try {
      await onCreateLadder(city, skillBand);
      setOpenComposer(false);
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <section className="flex-ladder-section">
      <div className="section-row">
        <div>
          <p className="eyebrow">City Flex Ladders</p>
          <h3>Monthly box leagues by NTRP</h3>
        </div>
        <button className="court-mini-btn primary" onClick={() => setOpenComposer((v) => !v)} type="button">
          <Plus size={13} /> {openComposer ? "Close" : "Start Ladder"}
        </button>
      </div>

      {openComposer && (
        <form className="flex-ladder-composer" onSubmit={handleSubmit}>
          <input
            required
            placeholder="City (e.g. Toronto)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <select value={skillBand} onChange={(e) => setSkillBand(e.target.value)}>
            {LADDER_BANDS.map((band) => (
              <option key={band} value={band}>
                NTRP {band}
              </option>
            ))}
          </select>
          <button className="hero-action compact" disabled={isCreating || !city.trim()} type="submit">
            {isCreating ? "Creating..." : "Create Box"}
          </button>
        </form>
      )}

      <div className="flex-ladder-grid">
        {ladders.map((ladder) => {
          const isMember = ladder.members.some((m) => m.userId === currentUserId);
          const isCreator = ladder.createdBy === currentUserId;
          const ranked = [...ladder.members].sort((a, b) => b.points - a.points || b.wins - a.wins);

          return (
            <article className="flex-ladder-card" key={ladder.id}>
              <div className="flex-ladder-head">
                <div>
                  <div className="court-badges-row">
                    <span className="ntrp-chip">NTRP {ladder.skillBand}</span>
                    <span className="court-env-pill outdoor">{ladder.city}</span>
                  </div>
                  <h4>{ladder.title}</h4>
                </div>
                {!isCreator && (
                  <button
                    className={isMember ? "court-mini-btn" : "court-mini-btn primary"}
                    disabled={!isMember && ladder.members.length >= 12}
                    onClick={() => onToggleJoin(ladder)}
                    type="button"
                  >
                    {isMember ? "Leave" : ladder.members.length >= 12 ? "Full" : "Join Box"}
                  </button>
                )}
              </div>

              <div className="flex-ladder-standings">
                {ranked.map((member, idx) => (
                  <div className="flex-ladder-row" key={member.userId}>
                    <span className="ladder-pos">#{idx + 1}</span>
                    <div className="ladder-member-info">
                      <strong>
                        {member.name}
                        {member.userId === currentUserId ? " (You)" : ""}
                      </strong>
                      <small>
                        {member.wins}W–{member.losses}L · {member.points} pts
                      </small>
                    </div>
                    {member.userId !== currentUserId && (
                      <button
                        className="court-mini-btn"
                        onClick={() => onChallengeMember(member.name, member.userId)}
                        type="button"
                      >
                        <Play size={11} /> Play
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex-ladder-footer">
                <span><Users size={13} /> {ladder.members.length} / 12 players</span>
                <span><Trophy size={13} /> Self-scheduled monthly box</span>
              </div>
            </article>
          );
        })}

        {!ladders.length && (
          <div className="court-empty-row">
            <strong>No local Flex Box Ladders yet</strong>
            <span>Tap <b>Start Ladder</b> to launch a monthly NTRP box league in your city.</span>
          </div>
        )}
      </div>
    </section>
  );
}
