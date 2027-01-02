---
trigger: always_on
description: Mandatory AceTrack Sunlit Court & Liquid Glass design system rules that every agent and UI update must follow across all screens.
---

# AceTrack Mandatory Design System Rules

Every time any agent creates, modifies, or styles a page, section, card, modal, or control in AceTrack, it **MUST** follow these six design pillars and technical constraints. Do not introduce conflicting themes, solid footer bars, off-grid spacing, extra font sizes, or low-contrast glass.

## 1. Visual Hierarchy
- Every screen must have **one dominant focal element or stat** at the top stage (e.g., Win Rate `%` on Home, Live Point Score on Live Match, Profile Hero Card on Profile, Final Score Card on Match Complete, Segmented Mode Hero on Matches/Social).
- Everything else steps down in size, weight, and contrast. If two blocks compete for attention, demote one.
- Keep primary actions unmistakable using the signature electric lime glass CTA (`#daf56e` → `#c1e447` with `#16220a` ink).

## 2. Strict 8-Point Spacing Grid
- **Every `margin`, `padding`, `gap`, `row-gap`, and `column-gap` MUST be a multiple of `8px`**: `0, 8, 16, 24, 32, 40, 48, 64, 104px`.
- Forbidden: random spacing values (`2px`, `4px`, `5px`, `6px`, `10px`, `12px`, `14px`, `18px`, `20px`, `22px`, `28px`, `42px`).
- Standard container rhythm:
  - Mobile screen padding: `24px 16px 104px` (gap `16px`)
  - Tablet (`>= 720px`) screen padding: `32px 32px 104px` (gap `24px`)
  - Desktop (`>= 1024px`) screen padding: `32px 40px 64px` (gap `24px`)
  - Card padding: `24px 16px` (or `24px` on tablet/desktop), nested items `16px`, inner gaps `8px` or `16px`.

## 3. Strict 4-Size Type Scale
- Maximum **4 font sizes** per screen across the entire app:
  - **`48px`** (`font-weight: 800`, `line-height: 1`, `letter-spacing: -0.04em`) — Single dominant hero number / live point score.
  - **`24px`** (`font-weight: 800`, `line-height: 1.2`, `letter-spacing: -0.02em`) — Screen `h1`, featured KPI counters, primary headline.
  - **`16px`** (`font-weight: 600–800`, `line-height: 1.4`) — Card titles, buttons, inputs, primary body copy.
  - **`12px`** (`font-weight: 500–700`, `line-height: 1.35`) — Eyebrows (uppercase, `0.08em`), subtitles, captions, badges, chips, metadata.
- Never add arbitrary intermediate sizes (`11px`, `13px`, `14px`, `15px`, `18px`, `20px`, `28px`).

## 4. Full-Bleed Sunlit Court Hero
- The top of every screen is an **edge-to-edge** deep tennis court emerald backdrop (`::before`, `border-radius: 0 0 32px 32px`):
  - Base gradient: `linear-gradient(158deg, #1d4024 0%, #132a18 52%, #0c1b0f 100%)`
  - Subtle architectural court lines SVG (`rgba(255,255,255,0.09–0.12)`) + dashed electric lime net line (`#cdea5f` at `0.26` opacity).
  - Always size hero height so hero glass panels sit **100% framed inside the emerald hero** (never dangling half-over white chalk), and adjust with `:has(...)` when conditional banners appear.
- Page canvas below the hero is always warm chalk `#f5f7ee` (never stark `#ffffff` or mismatched dark cards).

## 5. Layered Apple Liquid Glass & Floating Island Nav
- **Dark-hero glass panels** (stat stages, profile hero, match setup box, segmented hero tabs, hero icon buttons):
  - `background: linear-gradient(148deg, rgba(255, 255, 255, 0.20), rgba(255, 255, 255, 0.07))`
  - `border: 1px solid rgba(255, 255, 255, 0.32)`
  - `backdrop-filter: blur(20–24px) saturate(180%)`
  - `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 24px 48px rgba(7, 16, 8, 0.30)`
- **Light-canvas glass cards** (content cards on `#f5f7ee`):
  - `background: linear-gradient(150deg, rgba(255, 255, 255, 0.92), rgba(248, 250, 239, 0.82))`
  - `border: 1px solid rgba(255, 255, 255, 0.96)`
  - `border-radius: 24px` (nested cards `16px`, pills `999px`)
- **Mobile & Tablet Bottom Navigation (`< 1024px`):**
  - MUST be a **floating frosted translucent glass island** (`position: absolute`, `bottom: max(16px, env(safe-area-inset-bottom, 16px))`, `border-radius: 999px`, `backdrop-filter: blur(24px) saturate(190%)`, translucent gradient `rgba(255,255,255,0.62)` → `rgba(245,247,238,0.44)`).
  - **NEVER** put a solid opaque bar strip underneath or behind `.bottom-nav`. The `.screen.content` container must fill `100%` viewport height so content scrolls smoothly behind the island.
  - Provide a solid fallback under `@media (prefers-reduced-transparency: reduce)`.

## 6. Ambient Late-Afternoon Court Light
- Every screen hero pairs `::before` with a non-interactive `::after` light layer:
  - Upper-right warm golden-hour highlight: `radial-gradient(ellipse 76% 62% at 94% 2%, rgba(255, 212, 128, 0.40) 0%, rgba(205, 234, 95, 0.16) 36%, transparent 72%)`
  - Lower-left gentle deep-forest vignette: `radial-gradient(ellipse 70% 62% at 4% 98%, rgba(5, 13, 6, 0.54) 0%, transparent 66%)`
- Keep it directional and subtle — never a flat wash over the entire page.

## Brand Palette (Do Not Drift)
- Primary Ink: `#16220a` (secondary ink `#3e4d33` / `#4b5743`)
- Warm Chalk Surface: `#f5f7ee`
- Electric Lime Accent: `#cdea5f` (gradient `#daf56e` → `#c1e447`; dark-hero eyebrow `#dcf77c`)
- Court Emerald Hero: `#1d4024` → `#132a18` → `#0c1b0f`
- Golden-Hour Ambient Glow: `rgba(255, 212, 128, 0.40)`

## Mandatory Verification Before Finishing Any UI Change
1. **Accessibility:** Readable contrast on glass (`#ffffff`/`#dcf77c` on dark emerald; `#16220a`/`#3e4d33` on light chalk/lime); **every interactive tap target `>= 44px` (`48px` on the 8pt grid)**.
2. **Responsive Check:** Verify **Mobile (`390×844`)**, **Tablet (`768×1024`)**, and **Desktop (`1280×800`)** with Playwright screenshots and confirm `0px` horizontal overflow, no vertical stacking of horizontal segmented tabs, no clipped text, and no overlap.
3. **Zero New Dependencies:** Use pure CSS and existing components unless the user explicitly approves adding a library.
4. **Build & Tests:** Run `npm test && npm run build` and ensure all tests and TypeScript/Vite builds pass.
