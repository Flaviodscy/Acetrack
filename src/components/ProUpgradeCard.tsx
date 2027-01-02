import { Check, Sparkles, Zap } from "lucide-react";
import { useState } from "react";
import { getFirebaseAuth } from "../backend/firebaseClient";
import type { PlanTier } from "../types/domain";

const PRO_PERKS = [
  "AI Camera Line Calls & Auto-Scoring",
  "Unlimited AI Coach Match Breakdowns",
  "Broadcast TV Score Bug & Dead-Time Highlight Reels",
  "City Flex Ladders & Priority Open Hits"
];

export function ProUpgradeCard({
  currentPlan,
  email,
  isAdmin,
  userId,
  onAction
}: {
  currentPlan: PlanTier;
  email?: string | null;
  isAdmin: boolean;
  userId?: string;
  onAction: (message: string) => void;
}) {
  const [loadingPlan, setLoadingPlan] = useState<"pro" | "elite" | null>(null);
  const [statusNote, setStatusNote] = useState("");

  async function startCheckout(plan: "pro" | "elite") {
    setLoadingPlan(plan);
    setStatusNote("");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const auth = await getFirebaseAuth();
      const idToken = await auth?.currentUser?.getIdToken().catch(() => undefined);
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch("/api/stripe-checkout", {
        method: "POST",
        headers,
        body: JSON.stringify({
          plan,
          userId,
          email,
          origin: window.location.origin
        })
      });
      const data = (await res.json()) as { configured?: boolean; url?: string; message?: string; error?: string };
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      const msg = data.message || data.error || "Stripe checkout is not configured yet.";
      setStatusNote(msg);
      onAction(msg);
    } catch {
      const msg = "Could not reach billing service. Try again shortly.";
      setStatusNote(msg);
      onAction(msg);
    } finally {
      setLoadingPlan(null);
    }
  }

  const isPaid = isAdmin || currentPlan === "pro" || currentPlan === "elite";

  return (
    <article className="pro-upgrade-card">
      <div className="pro-upgrade-head">
        <div>
          <p className="eyebrow">AceTrack Membership</p>
          <h2>{isAdmin ? "Super Admin · Free Forever" : isPaid ? `Active: ${currentPlan.toUpperCase()}` : "Upgrade to AceTrack Pro"}</h2>
        </div>
        <span className="pro-upgrade-badge">
          <Sparkles size={14} /> {isPaid ? "Unlocked" : "Pro · Elite"}
        </span>
      </div>

      <ul className="pro-perks-list">
        {PRO_PERKS.map((perk) => (
          <li key={perk}>
            <Check size={14} /> <span>{perk}</span>
          </li>
        ))}
      </ul>

      {!isPaid && (
        <div className="pro-upgrade-actions">
          <button
            className="hero-action compact"
            disabled={loadingPlan !== null}
            onClick={() => startCheckout("pro")}
            type="button"
          >
            <Zap size={16} /> {loadingPlan === "pro" ? "Opening Stripe..." : "Upgrade to Pro"}
          </button>
          <button
            className="ghost-button"
            disabled={loadingPlan !== null}
            onClick={() => startCheckout("elite")}
            type="button"
          >
            {loadingPlan === "elite" ? "Opening..." : "Go Elite"}
          </button>
        </div>
      )}

      {statusNote && <p className="pro-upgrade-note">{statusNote}</p>}
    </article>
  );
}
