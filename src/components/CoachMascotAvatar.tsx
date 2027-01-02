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

  const renderEarsOrTop = () => {
    if (mascot.archetype === "smash-fox") {
      return (
        <g>
          {/* Left & right fox ears */}
          <path d="M22 36 L14 10 L40 24 Z" fill={palette.primary} stroke={palette.secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M22 30 L18 16 L33 24 Z" fill="#fff4ea" opacity="0.9" />
          <path d="M78 36 L86 10 L60 24 Z" fill={palette.primary} stroke={palette.secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M78 30 L82 16 L67 24 Z" fill="#fff4ea" opacity="0.9" />
        </g>
      );
    }
    if (mascot.archetype === "spark-cat") {
      return (
        <g>
          {/* Sleek lynx/cat ears with tufts */}
          <path d="M24 38 L18 12 L42 25 Z" fill={palette.primary} stroke={palette.secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M25 32 L22 18 L36 26 Z" fill={palette.accent} />
          <path d="M76 38 L82 12 L58 25 Z" fill={palette.primary} stroke={palette.secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M75 32 L78 18 L64 26 Z" fill={palette.accent} />
        </g>
      );
    }
    if (mascot.archetype === "volley-bot") {
      return (
        <g>
          {/* Antenna */}
          <line x1="50" y1="22" x2="50" y2="9" stroke={palette.secondary} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="50" cy="8" r="5" fill={palette.primary} stroke={palette.secondary} strokeWidth="2" />
          {/* Side ear pods */}
          <rect x="10" y="42" width="9" height="20" rx="4" fill={palette.secondary} />
          <rect x="81" y="42" width="9" height="20" rx="4" fill={palette.secondary} />
        </g>
      );
    }
    if (mascot.archetype === "clay-owl") {
      return (
        <g>
          {/* Wise owl ear tufts */}
          <path d="M22 36 Q16 18 32 22 Z" fill={palette.accent} stroke={palette.secondary} strokeWidth="2" />
          <path d="M78 36 Q84 18 68 22 Z" fill={palette.accent} stroke={palette.secondary} strokeWidth="2" />
        </g>
      );
    }
    return null;
  };

  const renderBody = () => {
    if (mascot.archetype === "volley-bot") {
      return (
        <g>
          <rect x="18" y="22" width="64" height="62" rx="22" fill={`url(#grad-${uid})`} stroke={palette.secondary} strokeWidth="3" />
          {/* Visor screen */}
          <rect x="25" y="36" width="50" height="30" rx="13" fill={palette.secondary} />
        </g>
      );
    }
    return (
      <g>
        <circle cx="50" cy="54" r="34" fill={`url(#grad-${uid})`} stroke={palette.secondary} strokeWidth="3" />
        {/* Tennis ball seams for Ace */}
        {mascot.archetype === "ace-ball" && (
          <g stroke="rgba(255,255,255,0.88)" strokeWidth="2.8" fill="none" strokeLinecap="round">
            <path d="M23 33 Q37 54 23 75" />
            <path d="M77 33 Q63 54 77 75" />
          </g>
        )}
        {/* Cheek fur markings for Fox */}
        {mascot.archetype === "smash-fox" && (
          <path d="M20 58 Q36 52 50 66 Q64 52 80 58 Q74 84 50 86 Q26 84 20 58 Z" fill="#fff7ef" opacity="0.92" />
        )}
        {/* Owl feather spectacle rings */}
        {mascot.archetype === "clay-owl" && (
          <g fill="rgba(255,255,255,0.82)" stroke={palette.secondary} strokeWidth="1.5">
            <circle cx="38" cy="51" r="11" />
            <circle cx="62" cy="51" r="11" />
          </g>
        )}
        {/* Cat whiskers */}
        {mascot.archetype === "spark-cat" && (
          <g stroke={palette.secondary} strokeWidth="1.8" strokeLinecap="round" opacity="0.65">
            <line x1="17" y1="57" x2="29" y2="59" />
            <line x1="16" y1="63" x2="28" y2="63" />
            <line x1="83" y1="57" x2="71" y2="59" />
            <line x1="84" y1="63" x2="72" y2="63" />
          </g>
        )}
      </g>
    );
  };

  const renderFace = () => {
    const isBot = mascot.archetype === "volley-bot";
    const eyeFill = isBot ? palette.primary : palette.secondary;
    const eyeY = isBot ? 50 : 51;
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
            <circle cx="38" cy={eyeY} r={isBot ? 4.8 : 4.6} fill={eyeFill} />
            <circle cx="62" cy={eyeY} r={isBot ? 4.8 : 4.6} fill={eyeFill} />
            <circle cx={39.4 + pupilOffset} cy={eyeY - 1.5} r="1.6" fill="#ffffff" />
            <circle cx={63.4 + pupilOffset} cy={eyeY - 1.5} r="1.6" fill="#ffffff" />
          </g>
        )}

        {/* Rosy cheeks */}
        {!isBot && (
          <g fill="#ff7a8a" opacity="0.34">
            <ellipse cx="29" cy="60" rx="4.5" ry="2.6" />
            <ellipse cx="71" cy="60" rx="4.5" ry="2.6" />
          </g>
        )}

        {/* Nose / Beak */}
        {mascot.archetype === "clay-owl" && (
          <path d="M46 56 L54 56 L50 63 Z" fill="#f59e0b" stroke={palette.secondary} strokeWidth="1.2" strokeLinejoin="round" />
        )}
        {(mascot.archetype === "smash-fox" || mascot.archetype === "spark-cat") && (
          <path d="M47 58 L53 58 L50 61.5 Z" fill={palette.secondary} />
        )}

        {/* Mouth */}
        {mascot.archetype !== "clay-owl" && (
          mood === "thinking" ? (
            <circle cx="52" cy={isBot ? 60 : 66} r="3" fill={isBot ? palette.primary : palette.secondary} />
          ) : mood === "happy" ? (
            <path
              d={isBot ? "M41 58 Q50 66 59 58" : "M40 63 Q50 75 60 63 Z"}
              fill={isBot ? "none" : palette.secondary}
              stroke={isBot ? palette.primary : palette.secondary}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d={isBot ? "M42 59 Q50 64 58 59" : "M42 64 Q50 71 58 64"}
              fill="none"
              stroke={isBot ? palette.primary : palette.secondary}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )
        )}
      </g>
    );
  };

  const renderAccessory = () => {
    if (mascot.accessory === "headband") {
      return (
        <g>
          <path d="M18 39 Q50 29 82 39 L80 46 Q50 36 20 46 Z" fill={palette.secondary} />
          <path d="M21 41 Q50 33 79 41" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.8" />
        </g>
      );
    }
    if (mascot.accessory === "visor") {
      return (
        <g>
          <path d="M18 36 Q50 24 82 36 L85 43 Q50 33 15 43 Z" fill="#ffffff" stroke={palette.secondary} strokeWidth="2" />
          <path d="M15 43 Q50 37 85 43 Q50 48 15 43 Z" fill={palette.accent} />
        </g>
      );
    }
    if (mascot.accessory === "shades") {
      return (
        <g>
          <rect x="25" y="43" width="21" height="14" rx="5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.8" />
          <rect x="54" y="43" width="21" height="14" rx="5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="46" y1="49" x2="54" y2="49" stroke="#ffffff" strokeWidth="2.2" />
          <line x1="29" y1="47" x2="35" y2="47" stroke="rgba(255,255,255,0.55)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="58" y1="47" x2="64" y2="47" stroke="rgba(255,255,255,0.55)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    }
    if (mascot.accessory === "crown") {
      return (
        <g>
          <path
            d="M31 25 L35 10 L44 19 L50 7 L56 19 L65 10 L69 25 Z"
            fill="#f7cf54"
            stroke="#36280d"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="18" r="2.2" fill="#d9534f" />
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
        {renderEarsOrTop()}
        {renderBody()}
        {renderFace()}
        {renderAccessory()}
      </svg>
    </span>
  );
}
