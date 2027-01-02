# AceTrack Product And UI Standards

AceTrack should feel real, reliable, minimal, premium, and consistent.

## Product Truth

- Do not invent users, nearby players, friends, match history, highlights, rankings, or challenges.
- If real data does not exist, show a clear empty state such as "Nobody in your area yet" or "No saved matches yet."
- Nearby players must come from real GPS-enabled AceTrack users only.
- Match points, match level, and player progress must be earned from saved match data, not manually edited.
- When a match is played against a known AceTrack user, saving the match must write a match record for both players so each person sees it in their Matches section.
- Match records saved for the opponent must be mirrored from their perspective, with their name first and win/loss/progression calculated for their side.
- Skills can be self-set, then adjusted by post-match opponent feedback.
- A player should not vote for their own skills. Post-match feedback must clearly distinguish "opponent votes for you" from "you vote for opponent."
- Challenges, pokes, friend requests, and share cards must perform real actions, not just show placeholder messages.
- Accepted friend requests must appear in the Friends list for both users. The app should recover from accepted requests even if a friendship document is missing.
- Sending a challenge must create a real incoming challenge for the other user. XP/profile reward failures must not make the challenge action look broken.

## Visual Direction & Mandatory Design System (Always Enforce)

Every page, component, modal, and future update in AceTrack MUST follow the unified **Sunlit Court & Liquid Glass** design system defined in `.agents/rules/design-system.md` and `src/styles.css`:

1. **Visual Hierarchy:** Every screen has one clear focal element or dominant metric at the top stage; secondary content steps down cleanly in size and contrast. Never let two elements compete equally for primary attention.
2. **Strict 8-Point Spacing Grid:** Every margin, padding, and gap must be a multiple of `8px` (`0, 8, 16, 24, 32, 40, 48, 64, 104px`). Do not introduce arbitrary spacing values (`4px`, `5px`, `10px`, `12px`, `14px`, `18px`, `22px`, etc.).
3. **Strict 4-Size Type Scale:** Use at most **4 font sizes** per screen with clear weight contrast:
   - `48px` (`800`) — Single dominant hero stat / live point score
   - `24px` (`800`) — Screen titles (`h1`), primary KPI counters, featured card headlines
   - `16px` (`600–800`) — Card titles, buttons, inputs, body text
   - `12px` (`500–700`) — Eyebrows (uppercase, `0.08em`), subtitles, captions, badges, metadata
4. **Full-Bleed Sunlit Court Hero:** Every screen opens with an edge-to-edge deep tennis court emerald hero (`#1d4024` → `#132a18` → `#0c1b0f`) with subtle white architectural court lines, dashed `#cdea5f` net line, and curved `32px` bottom corners sitting over the warm chalk `#f5f7ee` canvas. No boxed header cards floating in blank white space.
5. **Layered Apple Liquid Glass:**
   - Hero controls, stat stages, and segmented tabs float over the dark emerald hero as translucent dark-hero glass (`rgba(255,255,255,0.20)` → `rgba(255,255,255,0.07)`, `backdrop-filter: blur(20–24px) saturate(180%)`, thin `1px` specular white rim, soft shadow).
   - Content cards on `#f5f7ee` warm chalk use frosted light glass (`rgba(255,255,255,0.92)` → `rgba(248,250,239,0.82)`, `border-radius: 24px`, `1px` white rim, subtle elevation shadow).
   - Primary CTAs use signature electric lime glass (`linear-gradient(135deg, #daf56e, #c1e447)`) with `#16220a` ink.
   - Mobile & tablet bottom navigation (`< 1024px`) MUST remain a **floating frosted translucent glass island** (`position: absolute`, `border-radius: 999px`, `backdrop-filter: blur(24px) saturate(190%)`, `16px` bottom lift) with **NO solid bar strip** behind or underneath it — page content scrolls full height (`100%`) behind the island.
6. **Ambient Late-Afternoon Light:** Every hero includes the subtle upper-right golden-hour highlight (`rgba(255, 212, 128, 0.40)` blending through warm lime) and gentle lower-left deep-forest vignette (`rgba(5, 13, 6, 0.54)`).
7. **Mobile-First & Accessibility (Non-Negotiable):**
   - Mobile (`390×844`) first, then tablet (`768×1024`) and desktop (`>= 1024px`), with `0px` horizontal overflow.
   - Every interactive button, tab, chip, input, select, and link must have a tap target `>= 44px` (`48px` on the 8pt grid).
   - Maintain high readable text contrast on both dark glass (`#ffffff` / `#dcf77c`) and light glass (`#16220a` / `#3e4d33`), and respect `prefers-reduced-transparency: reduce`.
   - Never add new CSS frameworks or UI libraries without explicit user approval; style using CSS and existing components.
   - Never clip headings, stack horizontal tabs vertically on desktop, squeeze names into narrow columns, or allow modals/cards to overlap.

## Screen Expectations

- Home should show real pending challenges as a clear card/banner with Accept and Dismiss.
- Match setup and live scoring should be usable in portrait and landscape.
- Singles match setup must show only two player fields. Do not render disabled or empty partner boxes unless doubles is selected.
- Live Match should prioritize tripod use: big readable score, simple point controls, correct serving side, and a clean full-screen landscape layout.
- Live Match must never float set tables, player labels, or controls over the main score. In tight landscape, hide secondary panels before allowing overlap.
- Match Cards should use real saved match data and produce a shareable social card.
- Social should support real nearby discovery, friend requests, friends, pokes, and challenges.
- Friends should have an accessible profile view with clear Challenge and Message actions.
- Profile should show earned points, match level, skills, vote counts, and editable identity/equipment.
- Admin should manage real profiles without fake seed users.

## QA Checklist

- Check Home, Match Setup, Live Match, Match Complete, Match Cards, Social, Profile, Account, and Admin after meaningful changes.
- Verify key buttons by clicking them where possible.
- Verify mobile spacing and desktop responsive layout at narrow phones, large phones, responsive tablet widths, and desktop. Specifically check that social request/friend cards, match cards, and bottom navigation do not overlap or hide content.
- Run `npm test` and `npm run build`.
- Deploy Firebase Hosting and Firestore rules when frontend or rules change.
