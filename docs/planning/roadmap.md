# Roadmap

How the pile of ideas is sequenced. Companion: `vision.md` (why + the rules).
Buckets are **Now / Next / Later / Someday**, plus a cross-cutting **Platform
foundations** workstream and **Investigations**. Write a per-feature doc only when an
item reaches "Next".

## Status snapshot (built)

- **Metronome engine**: `useMetronome`, drift-free look-ahead scheduler, visual beat,
  `playCue` tones (PRs #2, #7).
- **Progress & state**: `useProgress` + `storage.js`, versioned save blob, lifetime,
  streak, and per-day practice history (PRs #3, #9).
- **Session runner**: stepped-tempo blocks, block editor, goal-BPM ramp builder,
  completion cues (PR #7).
- **Challenges**: daily + weekly auto challenges derived from practice history (PR #9).
- **Onboarding + profile**: first-run setup (skippable), editable from the profile
  button; goals drive the challenge targets. Stored on-device.
- **Saved presets**: name and save a session plan, auto-load the last one used, update
  or delete it; offered after each session.
- **Session logging + History tab**: every free or runner session is recorded with an id
  and timestamps; the History tab shows lifetime hours, this week, and a session list.
- **Shop / studio**: built, then hidden from the UI along with the points card (files
  kept; PRs #4, #8).

## Now: finish the solo core

- ~~Surface lifetime hours~~ Done: shown on the History tab.
- ~~Decide the orphaned Practice Points card~~ Done: hidden (PR #8).
- **Free session mode**: largely covered now that the Metronome tab logs sessions.
  Revisit only if a dedicated "just practice" timer is still wanted.
- ~~Pause button for sessions~~ Done. Pause / Resume keeps your place in the block; paused
  time doesn't count towards practice or the logged duration.

## Next: the heart of the method (all solo, high personal value)

1. ~~Stepped-tempo session runner~~ Done (PR #7).
2. ~~Savable presets~~ Done. After a session you're offered to save it; the Session tab
   opens on your most recently used preset, with load, update, and delete.
3. ~~Session logging + history~~ Done. Runner and free practice both feed lifetime
   hours, the streak, and challenges.
4. ~~Light onboarding~~ Done (on-device). Instruments, level, genres, focus areas, and
   goals; goals set the challenge targets. Using answers to suggest presets is a
   possible follow-up.

## Later: content & reward polish

- ~~Song-length steps for the goal builder~~ Done (v1). Optional Steps and Song (m:ss)
  fields: each tempo step is a whole number of plays, the adjusted total is shown, and the
  running view shows "Play X of N". Follow-ups done: a Minutes / Plays switch for the
  plan's steps (when a song length is known), and a tempo staircase chart that previews
  the plan and shows progress during a session.
- ~~Time signatures, accent and subdivisions~~ Done (v1). Quick picks 2/4, 3/4, 4/4
  and 6/8, or Custom (1 to 16 over 4 or 8). BPM counts the bottom-number note. A switch
  accents beat 1 (higher and louder). Subdivisions add quiet clicks between beats:
  2 per beat, triplets, 4 per beat, or swing. One setting per session plan, saved with
  presets. Possible follow-ups: per-beat accents (built, then left out for simplicity),
  a time signature per step, 2/2 and x/16.
- ~~Tap tempo and +/- buttons~~ Done. - and + step by 1 (hold to keep going), the BPM
  number can be typed (applied on Enter or tapping away), and Tap sets the tempo from the
  average of recent taps.
- **Data export / import**: download the save data as a file and load it back, as a
  backup before accounts exist.
- **Badges / medals / rewards**: plan now, but needs **human-designed art** (no AI
  visuals), so hold the visual polish until assets exist. Logic can use `mdi` placeholders.
- **Practice tips / guided templates**: curated, science-backed guidance shown during
  sessions. Content-heavy (research + writing by the author), not code-heavy.
- **Personalised practice suggestions**: use onboarding + history to suggest what to work on.

## Someday: platform (needs backend; deliberate later decision)

Do not build the UI for these until the backend exists and there are real users. Keep
the data model ready for them (see Platform foundations).
Accounts, sign-in, and the security rules for all of this are planned in
`accounts-and-security.md`.

- **Social feed**: what friends practiced; reactions/comments.
- **Comparison-safe custom feed**: toggle to see *who* practiced, not *how much*
  (a `vision.md` principle; design it in when the feed is built).
- **Teacher mode**: "I teach / I'm learning / both" at onboarding; students under a
  teacher; teacher sees student feeds, leaves comments; grad-cap badge; events
  (lessons, recitals); messaging. This is effectively a second product, so scope it as one.

## Platform foundations: do incrementally, starting now

Cheap now, prevents a rewrite later. The point is backend-*ready*, not a backend yet.

- **Explicit domain entities with stable IDs + timestamps**: `Profile`, `Project`,
  `Session`, `Preset`, `Challenge`, `Badge`. Give each a `uuid` and `updatedAt` so they
  can sync/merge later.
- ~~A repository/storage layer~~ Partly done: storage goes through a swappable async
  adapter and loads before the app mounts, so it's ready for native storage on mobile.
  Per-entity repositories are deferred until backend sync, since the single save blob
  maps onto tables at sync time (see `accounts-and-security.md`).
- ~~A "current profile" concept~~ Done: the on-device profile from onboarding.
- ~~Pick a target backend direction~~ Decided: Neon (Postgres, Neon Auth, Data API).
  Schema with Row Level Security in `db/`; see `accounts-and-security.md`.
- **Keep state serialisable and sync-shaped** (no functions in stored state, deterministic
  IDs, no reliance on array position).

## Mobile delivery: iOS + Android (see `mobile.md`)

Approach: **Capacitor**, which wraps the existing Vue app: one codebase → web + iOS +
Android, no new language.

- ~~iOS shell~~ Done: Capacitor 8 with an Xcode project (Swift Package Manager, no
  CocoaPods), running in the iPhone simulator with saved data surviving a relaunch.
  `npm run ios` builds, syncs, and opens it in Xcode.
- ~~Run on the author's iPhone~~ Done: free Apple ID, steps in `mobile.md`.
- **Mobile polish**: (status-bar colour, bottom tab bar, playing with the silent switch
  on, the app icon, native storage, keeping the screen awake, and playing alongside other
  apps' audio done) a launch screen. Details in `mobile.md`.
- **Android**: not started (Android Studio, then `cap add android`).

## Investigations (research before planning)

- **Music material feasibility**: what's actually possible for a slow-downer with
  YouTube / Spotify / Songsterr / MuseScore? Known walls: Spotify API won't slow tracks;
  YouTube embeds only do fixed speeds; MuseScore in-app viewing isn't openly available;
  Songsterr is its own app. Likely realistic scope: a speed-adjustable player for files
  the *user* owns. Produce a findings note before this area gets a plan.

## Dependency notes

- Presets → Stepped-tempo runner.
- Onboarding → the features it configures (runner, challenges, presets).
- Social & Teacher → Platform foundations (backend, accounts).
- Badge visuals → human-designed assets.
