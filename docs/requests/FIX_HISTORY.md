# AceTrack Fix History

## P0/P1 Core Fixes
- **Match Summary Overlap:** Removed fixed/overlapping heights on `CompleteScreen`; verified on desktop (`1280-1920px`) and mobile (`390x844`).
- **Ended Match Still Live:** Ending a match marks it `completed` everywhere, clears live state, adds a confirmation modal before ending, and supports resuming in-progress matches.
- **Player Names Spaces:** Preserved internal spaces in player names during Match Setup and Scoreboard (trimming leading/trailing only).
- **Edit / Delete Saved Matches & Account Deletion:** Added Edit (names, score, date) and Delete (with confirmation) synced to Firebase, plus Account Deletion in Profile -> Manage Account.
- **Scoreboard Timer/Status Wrapping:** Fixed timer wrapping and status truncation on desktop and mobile.
- **Share Card Stale Data:** Added explicit saved-match selector for Share Card and updated Save button state to `Saved` after saving.
- **P1 UX:** Added retro-tagging for the previous point, 1st Serve Fault / 2nd Serve tracking, separated Sign In vs Upgrade Guest forms with email verification, Badge criteria/progress, deep-link routes (`/play`, `/matches`, `/coach`, `/social`, `/profile`, `/account`), and branded auth emails (`api/auth-email.js`).

## Visual & Mobile UX Sweep
- **Saved Match Thumbnail Overlap:** Reset `.compact-match-thumb span` and `b` to `position: static` so duration (`00:02`) sits cleanly above `COMPLETED` / `SAVED`.
- **Mobile Live Retro-Tag Order:** Ordered `.retro-tag-bar` (`order: 6`) below `.point-actions` on `< 1024px` so it never collides with the top toast.
- **Select Padding:** Added `padding-right: 34px` and ellipsis to `.share-match-picker-label select`.
- **QR Code Pairing URL:** Fixed Tripod Remote QR links to always target `https://acetrack-skln.vercel.app/?r=...`.

## `api-anything` Discovery Integration
- Added `api/discover.js` (zero-key Tier-1 endpoints) and `src/lib/discoverApi.ts` with OpenStreetMap/Open-Meteo fallbacks:
  - **Google Maps (`searchNearby` / `searchPlaces`):** Real courts & clubs with ratings, review counts, `openNow`, addresses, phone, website.
  - **OpenStreetMap Nominatim & OSRM:** Reverse geocoding (`Yorkville, Toronto`) and real walking/driving `ETA`.
  - **Open-Meteo & NWS (`weathergov`):** Temperature, wind speed, rain chance, and tennis playability badge.
- Updated `src/backend/playerDirectoryRepository.ts` so Social Search matches both player **name** and **city**.

## Social Court Discovery v2 & Layout Fixes
- **Indoor & Outdoor Filters:** Added `All Courts`, `Indoor`, `Outdoor`, `Clubs`, and `★ 4.3+ Quality` filter pills; `/api/discover` fetches both general and indoor courts and infers `indoor` / `outdoor` / `both`.
- **Court Quality & Likes/Dislikes:** Added quality badges (`Top Rated`, `Great Courts`, `Solid Spot`) and `Like` / `Dislike` voting (`loadCourtVotes` / `applyCourtVote`).
- **Invite & Social Share:** Added `Invite` and `Share` actions on every court card (Web Share API + clipboard fallback).
- **Zero-Overflow Court Cards:** Converted `.court-row.rich-court-row` to a clean vertical card with `overflow-wrap: anywhere` so long club names never stick out past card borders.
- **Full-Width Desktop Social Layout:** Switched `.screen.social-screen` on `>= 1024px` to a full-width flex column + 2-column `.social-nearby-layout` (`1.45fr` courts + `0.85fr` GPS/players) instead of squeezing into the right column.
- **Mobile Bottom Nav Centering & Search Input Width:** Centered `.bottom-nav` (`left: 50%; transform: translateX(-50%)`) on `< 1024px` and locked `.court-city-search input` to `flex: 1 1 0%`.


## Competitive Leapfrog Features
- **NTRP Skill Level & Play Style (`src/lib/careerAnalytics.ts`, `ProfileScreen`, `playerDirectoryRepository.ts`):** Added selectable NTRP levels (`2.5`–`5.0+`) and play styles (`All-Court`, `Aggressive Baseliner`, `Counterpuncher`, `Serve & Volley`, `Big Server`) on Profile, searchable in Social player directory, and displayed as crisp `NTRP` pills.
- **Open Matches / "Post a Hit" Board (`src/components/OpenMatchesBoard.tsx`, `src/backend/openMatchRepository.ts`):** Added an `Open Hits` tab in Social + 1-tap `Host Hit` button directly on every discovered tennis court card (auto-filling court name, city, and indoor/outdoor tag), with format/NTRP/indoor/outdoor filters, live spot join/leave, and shareable deep-link invites.
- **Live Court Check-Ins (`TennisCourtMapCard`):** Added 1-tap courtside status reports (`Dry & Ready`, `Lights On`, `Busy / Wait`, `Wet Courts`) displayed live on court cards.
- **Career Intelligence & Head-to-Head Analytics (`src/components/CareerAnalyticsPanel.tsx`, `src/lib/careerAnalytics.ts`):** Added a `Career & H2H` tab inside Matches computing Win Rate, Current Streak, Avg 1st Serve %, Winner/Error ratio, Recent Form pills, per-opponent Head-to-Head records with win-rate bars, and 1-tap `Rematch`.
- **String Health & Hours Tracker (`ProfileScreen`):** Tracks cumulative match hours played since last restring with a visual progress meter (`Fresh` / `Worn` / `Restring recommended`) and 1-tap `Fresh Strings` reset.

## Tracks 1–4 Full Launch Upgrade
- **Track 1 (Live Sync, Deep-Link Join & Calendar Export):**
  - Updated `firestore.rules` (via `firestore-rules-author`, dry-run verified) with secure rules for `openMatches`, `courtVotes`, `courtCheckIns`, and `flexLadders`.
  - Added real-time `onSnapshot` sync (`subscribeToOpenMatches`, `subscribeToCourtVotes`, `subscribeToCourtCheckIns`, `syncCourtVoteToCloud`) in `src/backend/openMatchRepository.ts`.
  - Wired `/social?join=<matchId>` deep-link handling with highlighted invite banner + RFC 5545 `.ics` Calendar export (`downloadOpenMatchCalendarIcs`).
- **Track 2 (Offline-First Installable PWA):**
  - Added `public/sw.js` (network-first navigation + stale-while-revalidate static asset cache), registered in `src/main.tsx`.
  - Added `src/hooks/usePwaStatus.ts` powering the courtside offline banner and 1-tap `Add AceTrack to Home Screen` card.
- **Track 3 (Broadcast Clip Filters & City Flex Box Ladders):**
  - Added `All Clips` / `Long Rallies (4+)` / `AI Line Calls` filters + `TV Bug On/Off` toggle in `src/components/CameraClipsSection.tsx`.
  - Added `src/backend/flexLadderRepository.ts` and `src/components/FlexLadderSection.tsx` inside Social → `Hits` for monthly NTRP box leagues by city.
- **Track 4 (Stripe Pro Checkout):**
  - Added zero-dependency `api/stripe-checkout.js`, `src/components/ProUpgradeCard.tsx` in Profile, and `docs/STRIPE_SETUP.md`.
- **Admin Pro Billing On/Off Switch & Final Production Polish:**
  - Added `paidPlansEnabled: false` (default OFF, `defaultPlan: "elite"`) in `src/backend/featureFlagsRepository.ts` and `AdminScreen` so the app stays 100% free until toggled ON; Super Admin stays free forever.
  - Added `Cache-Control: no-cache` header for `/sw.js` in `vercel.json`, added `.playwright-cli/` to `.gitignore`, and tightened mobile `.bottom-nav` symmetry (`12px` left/right).

## First-Time Onboarding Intro & Quick Setup
- Created `src/components/OnboardingIntroModal.tsx` with a 4-step interactive walkthrough shown automatically once on first sign-in / guest session (`acetrack:onboarding-seen:v1`):
  1. **1-Tap Courtside Scoring** (point entry, retro-tagging, 1st-serve tracking, offline mode).
  2. **High Tripod AI Camera & 2nd-Phone / Watch Remote** (3-step mount + 6-digit pair code setup).
  3. **Courts, Open Hits & City Flex Ladders** (indoor/outdoor search, weather, check-ins, box leagues).
  4. **15-Second Quick Setup** (interactive Name, City/Club, NTRP Skill Level, and Play Style saved directly to Profile).
- Added replayable `?` Quick Start Guide button in Home top bar and **How AceTrack Works & Setup** card in Profile.
