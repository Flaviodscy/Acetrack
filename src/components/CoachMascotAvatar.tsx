import { getPaletteSpec } from "../lib/coachMascot";
import type { CoachMascotConfig } from "../types/domain";

export type MascotMood = "idle" | "thinking" | "happy" | "support";

export function CoachMascotAvatar({
  mascot,
  mood = "idle",
  size = 56,
  className = ""
}: {
  mascot: CoachMascotConfig;
  mood?: MascotMood;
  size?: number;
  className?: string;
}) {
  const palette = getPaletteSpec(mascot.palette);
  const uid = `${mascot.archetype}-${mascot.palette}-${size}`;

  const renderBody = () => {
    // 1. Classic Tennis Ball ("Ace")
    if (mascot.archetype === "ace-ball") {
      return (
        <g>
          <circle cx="50" cy="54" r="34" fill={`url(#grad-${uid})`} stroke={palette.secondary} strokeWidth="3" />
          <g stroke="rgba(255,255,255,0.92)" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M23 33 Q37 54 23 75" />
            <path d="M77 33 Q63 54 77 75" />
          </g>
        </g>
      );
    }

    // 2. Power Tennis Racket ("Racket")
    if (mascot.archetype === "smash-racket") {
      return (
        <g>
          {/* Racket throat & grip */}
          <path d="M40 73 L46 84 L54 84 L60 73" fill="none" stroke={palette.secondary} strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="46" y="83" width="8" height="12" rx="3" fill={palette.secondary} />
          <line x1="46" y1="87" x2="54" y2="89" stroke={palette.primary} strokeWidth="1.6" />
          <line x1="46" y1="91" x2="54" y2="93" stroke={palette.primary} strokeWidth="1.6" />
          {/* Racket head frame */}
          <ellipse cx="50" cy="48" rx="28" ry="32" fill="#ffffff" stroke={palette.secondary} strokeWidth="6" />
          <ellipse cx="50" cy="48" rx="28" ry="32" fill={`url(#grad-${uid})`} opacity="0.28" />
          <ellipse cx="50" cy="48" rx="28" ry="32" fill="none" stroke={palette.primary} strokeWidth="3" />
          {/* Crisp tennis strings */}
          <g stroke={palette.secondary} strokeWidth="1.1" opacity="0.26">
            <line x1="36" y1="20" x2="36" y2="76" />
            <line x1="43" y1="17" x2="43" y2="79" />
            <line x1="50" y1="16" x2="50" y2="80" />
            <line x1="57" y1="17" x2="57" y2="79" />
            <line x1="64" y1="20" x2="64" y2="76" />
            <line x1="25" y1="34" x2="75" y2="34" />
            <line x1="22" y1="43" x2="78" y2="43" />
            <line x1="22" y1="53" x2="78" y2="53" />
            <line x1="25" y1="62" x2="75" y2="62" />
          </g>
        </g>
      );
    }

    // 3. Grand Slam Trophy ("Champ")
    if (mascot.archetype === "champ-trophy") {
      return (
        <g>
          {/* Twin curved trophy handles */}
          <path d="M24 34 C11 34 11 56 26 57" fill="none" stroke={palette.secondary} strokeWidth="5" strokeLinecap="round" />
          <path d="M24 34 C11 34 11 56 26 57" fill="none" stroke={palette.primary} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M76 34 C89 34 89 56 74 57" fill="none" stroke={palette.secondary} strokeWidth="5" strokeLinecap="round" />
          <path d="M76 34 C89 34 89 56 74 57" fill="none" stroke={palette.primary} strokeWidth="2.4" strokeLinecap="round" />
          {/* Pedestal stem & base */}
          <rect x="44" y="74" width="12" height="10" rx="2" fill={palette.accent} stroke={palette.secondary} strokeWidth="2.2" />
          <path d="M32 88 Q32 82 40 82 L60 82 Q68 82 68 88 L70 92 L30 92 Z" fill={palette.secondary} />
          {/* Main championship cup */}
          <path
            d="M24 27 L76 27 L73 56 Q71 76 50 76 Q29 76 27 56 Z"
            fill={`url(#grad-${uid})`}
            stroke={palette.secondary}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Rim highlight */}
          <rect x="21" y="24" width="58" height="7" rx="3.5" fill={palette.primary} stroke={palette.secondary} strokeWidth="2.5" />
          {/* Subtle shine */}
          <path d="M33 36 L34 54" stroke="rgba(255,255,255,0.65)" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    }

    // 4. Courtside Serve Ball Machine ("Cannon")
    if (mascot.archetype === "ball-machine") {
      return (
        <g>
          {/* Ball hopper on top with mini tennis balls peeking out */}
          <circle cx="41" cy="21" r="7" fill="#d9ff4d" stroke={palette.secondary} strokeWidth="2" />
          <circle cx="59" cy="21" r="7" fill="#d9ff4d" stroke={palette.secondary} strokeWidth="2" />
          <circle cx="50" cy="17" r="7.5" fill="#d9ff4d" stroke={palette.secondary} strokeWidth="2" />
          <path d="M27 29 L33 21 L67 21 L73 29 Z" fill={palette.accent} stroke={palette.secondary} strokeWidth="2.5" strokeLinejoin="round" />
          {/* Wheels */}
          <rect x="25" y="83" width="12" height="8" rx="4" fill={palette.secondary} />
          <rect x="63" y="83" width="12" height="8" rx="4" fill={palette.secondary} />
          {/* Machine body */}
          <rect x="18" y="28" width="64" height="57" rx="18" fill={`url(#grad-${uid})`} stroke={palette.secondary} strokeWidth="3" />
          {/* Digital display visor */}
          <rect x="25" y="39" width="50" height="29" rx="12" fill={palette.secondary} />
          {/* Ball launch port */}
          <circle cx="50" cy="76" r="5" fill={palette.secondary} />
          <circle cx="50" cy="76" r="2.2" fill="#d9ff4d" />
        </g>
      );
    }

    // 5. Fresh Pressurized Tennis Ball Can ("Pop")
    return (
      <g>
        {/* Cylindrical tube body */}
        <rect x="24" y="24" width="52" height="65" rx="14" fill={`url(#grad-${uid})`} stroke={palette.secondary} strokeWidth="3" />
        {/* Metallic pop-top lid rim */}
        <ellipse cx="50" cy="25" rx="26" ry="7" fill="#e2e8f0" stroke={palette.secondary} strokeWidth="2.5" />
        <path d="M44 25 L56 25" stroke={palette.secondary} strokeWidth="2.2" strokeLinecap="round" />
        {/* Crisp label band + mini tennis ball emblem at bottom */}
        <rect x="26" y="37" width="48" height="36" fill="rgba(255,255,255,0.22)" />
        <line x1="26" y1="37" x2="74" y2="37" stroke="rgba(255,255,255,0.75)" strokeWidth="2" />
        <line x1="26" y1="73" x2="74" y2="73" stroke="rgba(255,255,255,0.75)" strokeWidth="2" />
        <circle cx="50" cy="81" r="4.5" fill="#d9ff4d" stroke={palette.secondary} strokeWidth="1.6" />
      </g>
    );
  };

  const renderFace = () => {
    const isMachine = mascot.archetype === "ball-machine";
    const eyeFill = isMachine ? palette.primary : palette.secondary;
    const eyeY =
      mascot.archetype === "smash-racket"
        ? 46
        : mascot.archetype === "champ-trophy"
          ? 49
          : mascot.archetype === "ball-can"
            ? 52
            : 51;
    const mouthY = eyeY + 11;
    const pupilOffset = mood === "thinking" ? 2.2 : 0;

    return (
      <g>
        {/* Eyes */}
        {mood === "happy" ? (
          <g stroke={eyeFill} strokeWidth="3.2" fill="none" strokeLinecap="round">
            <path d={`M33 ${eyeY + 1} Q38 ${eyeY - 6} 43 ${eyeY + 1}`} />
            <path d={`M57 ${eyeY + 1} Q62 ${eyeY - 6} 67 ${eyeY + 1}`} />
          </g>
        ) : (
          <g className="mascot-eyes">
            <circle cx="38" cy={eyeY} r={isMachine ? 4.8 : 4.5} fill={eyeFill} />
            <circle cx="62" cy={eyeY} r={isMachine ? 4.8 : 4.5} fill={eyeFill} />
            <circle cx={39.4 + pupilOffset} cy={eyeY - 1.5} r="1.6" fill="#ffffff" />
            <circle cx={63.4 + pupilOffset} cy={eyeY - 1.5} r="1.6" fill="#ffffff" />
          </g>
        )}

        {/* Rosy cheeks */}
        {!isMachine && (
          <g fill="#ff7a8a" opacity="0.34">
            <ellipse cx="30" cy={eyeY + 8} rx="4.2" ry="2.4" />
            <ellipse cx="70" cy={eyeY + 8} rx="4.2" ry="2.4" />
          </g>
        )}

        {/* Mouth */}
        {mood === "thinking" ? (
          <circle cx="52" cy={mouthY + 1} r="2.8" fill={eyeFill} />
        ) : mood === "happy" ? (
          <path
            d={isMachine ? `M41 ${mouthY - 2} Q50 ${mouthY + 6} 59 ${mouthY - 2}` : `M40 ${mouthY} Q50 ${mouthY + 11} 60 ${mouthY} Z`}
            fill={isMachine ? "none" : eyeFill}
            stroke={eyeFill}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d={`M42 ${mouthY} Q50 ${mouthY + 7} 58 ${mouthY}`}
            fill="none"
            stroke={eyeFill}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        )}
      </g>
    );
  };

  const renderAccessory = () => {
    const bandOffsetY =
      mascot.archetype === "smash-racket"
        ? -4
        : mascot.archetype === "ball-can"
          ? 2
          : 0;

    if (mascot.accessory === "headband") {
      return (
        <g transform={`translate(0, ${bandOffsetY})`}>
          <path d="M20 38 Q50 29 80 38 L78 44 Q50 35 22 44 Z" fill={palette.secondary} />
          <path d="M23 40 Q50 33 77 40" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.85" />
        </g>
      );
    }
    if (mascot.accessory === "visor") {
      return (
        <g transform={`translate(0, ${bandOffsetY})`}>
          <path d="M20 35 Q50 24 80 35 L83 41 Q50 32 17 41 Z" fill="#ffffff" stroke={palette.secondary} strokeWidth="2" />
          <path d="M17 41 Q50 36 83 41 Q50 46 17 41 Z" fill={palette.accent} />
        </g>
      );
    }
    if (mascot.accessory === "shades") {
      const sy = mascot.archetype === "smash-racket" ? 39 : 43;
      return (
        <g>
          <rect x="25" y={sy} width="21" height="13" rx="5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.8" />
          <rect x="54" y={sy} width="21" height="13" rx="5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="46" y1={sy + 6} x2="54" y2={sy + 6} stroke="#ffffff" strokeWidth="2.2" />
          <line x1="29" y1={sy + 4} x2="35" y2={sy + 4} stroke="rgba(255,255,255,0.55)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="58" y1={sy + 4} x2="64" y2={sy + 4} stroke="rgba(255,255,255,0.55)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    }
    if (mascot.accessory === "crown") {
      return (
        <g>
          <path
            d="M32 23 L36 9 L44 17 L50 6 L56 17 L64 9 L68 23 Z"
            fill="#f7cf54"
            stroke="#36280d"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="16" r="2.2" fill="#d9534f" />
        </g>
      );
    }
    if (mascot.accessory === "whistle") {
      return (
        <g>
          <path d="M35 83 Q50 93 65 83" stroke={palette.secondary} strokeWidth="2" fill="none" />
          <rect x="44" y="83" width="12" height="8" rx="4" fill="#e2e8f0" stroke={palette.secondary} strokeWidth="1.8" />
          <circle cx="55" cy="87" r="2.2" fill={palette.accent} />
        </g>
      );
    }
    return null;
  };

  return (
    <span
      className={`coach-mascot-avatar is-${mood} ${className}`.trim()}
      style={{
        width: size,
        height: size,
        boxShadow: `0 8px 20px ${palette.glow}`
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={mascot.name}>
        <defs>
          <radialGradient id={`grad-${uid}`} cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
            <stop offset="28%" stopColor={palette.primary} />
            <stop offset="100%" stopColor={palette.accent} />
          </radialGradient>
        </defs>
        {renderBody()}
        {renderFace()}
        {renderAccessory()}
      </svg>
    </span>
  );
}
