import { useEffect, useMemo, useState, type FormEvent } from "react";
import { renderSVG } from "uqr";
import { Check, Copy, Link2, Lock, Radio, Share2, Smartphone, Video, Watch, X } from "lucide-react";
import { formatPairCode, normalizePairCode, redeemRemotePairCode, type RedeemedRemoteSession } from "../backend/matchRemoteRepository";

export function TripodPairingModal({
  initialMode = "host",
  pairCode,
  remoteUrl,
  players,
  aiCameraReady,
  broadcastActive,
  onPaired,
  onCopyLink,
  onShareLink,
  onClose
}: {
  initialMode?: "host" | "join";
  pairCode?: string;
  remoteUrl?: string;
  players?: [string, string];
  aiCameraReady?: boolean;
  broadcastActive?: boolean;
  onPaired: (session: RedeemedRemoteSession) => void;
  onCopyLink?: () => void;
  onShareLink?: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"host" | "join">(pairCode ? initialMode : "join");
  const [codeInput, setCodeInput] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (initialMode === "host" && pairCode) {
      setMode("host");
    }
  }, [initialMode, pairCode]);

  const qrSvg = useMemo(() => {
    if (!remoteUrl) return "";
    try {
      return renderSVG(remoteUrl, { ecc: "M", border: 3 });
    } catch {
      return "";
    }
  }, [remoteUrl]);

  const formattedCode = pairCode ? formatPairCode(pairCode) : "";

  async function copySixDigitCode() {
    if (!pairCode) return;
    try {
      await navigator.clipboard.writeText(pairCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  }

  async function handleJoinSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = normalizePairCode(codeInput);
    if (!cleaned) {
      setJoinError("Enter the 6-digit code shown on your mounted tripod phone.");
      return;
    }
    setJoining(true);
    setJoinError("");
    try {
      const session = await redeemRemotePairCode(cleaned);
      onPaired(session);
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : "Could not connect to tripod.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="tripod-modal-backdrop" role="dialog" aria-modal="true" aria-label="High Tripod Remote Setup">
      <div className="tripod-modal-card">
        <header className="tripod-modal-head">
          <div>
            <p className="eyebrow"><span className="status-dot" /> High Tripod Remote</p>
            <h2>{mode === "host" ? "Pair Phone or Watch" : "Control a Mounted Tripod"}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close pairing dialog">
            <X size={20} />
          </button>
        </header>

        {pairCode && (
          <div className="tripod-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "host"}
              className={mode === "host" ? "active" : ""}
              onClick={() => setMode("host")}
            >
              <Smartphone size={15} /> Mount This Phone
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "join"}
              className={mode === "join" ? "active" : ""}
              onClick={() => setMode("join")}
            >
              <Watch size={15} /> Enter 6-Digit Code
            </button>
          </div>
        )}

        {mode === "host" && pairCode ? (
          <div className="tripod-host-body">
            <div className="tripod-readiness-row" aria-label="Tripod phone readiness">
              <span className={aiCameraReady ? "tripod-pill is-ready" : "tripod-pill"}>
                <Video size={13} /> {aiCameraReady ? "AI Camera Ready" : "Camera Standby"}
              </span>
              <span className={broadcastActive ? "tripod-pill is-ready" : "tripod-pill"}>
                <Radio size={13} /> {broadcastActive ? "Viewfinder Live" : "Connecting Feed"}
              </span>
              <span className="tripod-pill is-ready">
                <Lock size={13} /> Wake Lock On
              </span>
            </div>

            {qrSvg && (
              <div className="tripod-qr-frame" aria-label="Scan QR code with second phone or iPad">
                <div className="tripod-qr-svg" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <span>Scan with your 2nd phone camera</span>
              </div>
            )}

            <div className="tripod-code-box">
              <span className="tripod-code-label">6-Digit Tripod Code (no login needed)</span>
              <button
                type="button"
                className="tripod-code-value"
                onClick={copySixDigitCode}
                title="Copy 6-digit code"
              >
                <strong>{formattedCode}</strong>
                <span>{copiedCode ? <Check size={16} /> : <Copy size={16} />}</span>
              </button>
              <p>
                {players ? `${players[0]} vs ${players[1]} · ` : ""}
                On your 2nd phone or Apple Watch, tap <b>Pair Tripod Remote</b> and enter this code to aim court lines, lock tracking, and score remotely.
              </p>
            </div>

            <div className="tripod-modal-actions">
              {onCopyLink && (
                <button type="button" className="ghost-button" onClick={onCopyLink}>
                  <Link2 size={16} /> Copy Link
                </button>
              )}
              {onShareLink && (
                <button type="button" className="ghost-button" onClick={onShareLink}>
                  <Share2 size={16} /> AirDrop / Share
                </button>
              )}
              <button type="button" className="hero-action compact" onClick={onClose}>
                Done — Phone Mounted
              </button>
            </div>
          </div>
        ) : (
          <form className="tripod-join-body" onSubmit={handleJoinSubmit}>
            <p className="tripod-join-intro">
              Enter the <b>6-digit code</b> displayed on your mounted tripod phone. Works on a 2nd smartphone, iPad, or Apple Watch browser — no sign-in required.
            </p>
            <label className="tripod-code-input-label" htmlFor="tripod-pair-code-input">
              <span>Tripod Pairing Code</span>
              <input
                id="tripod-pair-code-input"
                name="tripod-pair-code"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-1p-ignore="true"
                data-lpignore="true"
                autoFocus
                maxLength={7}
                placeholder="482 915"
                value={formatPairCode(codeInput)}
                onChange={(e) => {
                  setCodeInput(e.target.value.replace(/\D+/g, "").slice(0, 6));
                  setJoinError("");
                }}
              />
            </label>
            {joinError && <p className="tripod-join-error" role="alert">{joinError}</p>}
            <button type="submit" className="hero-action compact" disabled={joining}>
              {joining ? "Connecting…" : "Connect to Tripod"}
            </button>
            <p className="tripod-join-hint">
              Tip: Mount Phone A high on the fence/tripod first, or open its QR code directly from <b>Set the court</b>.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
