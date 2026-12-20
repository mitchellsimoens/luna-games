# Luna's Games: Platform + First Game ("Hide & Seek Cats") Design

**Date:** 2026-12-20
**Status:** Draft, awaiting approval
**Host:** `luna.mitchell.io` (Cloudflare Workers static assets; originally planned as `games.mitchell.io` on Pages)

---

## 1. Intent and the why

A small collection of games for Luna (age 10) and her friends to play on iPhone and iPad. The first game is a version of a puzzle Luna already loves: a Star Battle–style logic puzzle ("1 queen per row/column/region, none touching"), played with animals instead of queens. She plays it in an ad-filled commercial app. This one has **no ads at all**, looks and feels delightful, and grows with her: animals to unlock, difficulty to pick, and themes to choose from.

It's built for kids in general, with Luna as the first player. Friends may play on their own devices, and occasionally on the same device. A shared leaderboard *might* come someday, but these projects tend to have a limited lifespan. So everything is designed for local-only today, with one clean seam where a server could plug in later.

**Success looks like:** Luna adds it to her Home Screen, plays it without asking for the other app, and a friend can make her own profile on the same iPad.

## 2. Goals, non-goals, anti-goals

**Goals**
- A **platform shell** that holds multiple games: profiles → game hub → game.
- **Multiple local profiles** per device (name + avatar + theme + progress).
- **Game 1: Hide & Seek Cats** (working name), with randomly generated puzzles that each have exactly one solution, 4 difficulties, lives, hints, scoring and animal unlocks.
- **Three themes** from day one (Cozy, Candy, Night), selectable per profile.
- **Polished micro-animations** (approved in the mockup session, see §7).
- **Works offline** after one visit, in a Safari tab or from the Home Screen. Adding to the Home Screen is **supported but optional**.
- Responsive across iPhone and iPad. On wider screens the layout stops growing at a max width and centers horizontally.

**Non-goals (for now)**
- User accounts, logins, a server database, syncing profiles across devices.
- A leaderboard (but storage is shaped so one could be added, §5.2).
- Profile backup/restore codes (a possible later addition. It would fix Safari → Home Screen moves and new devices, and the storage module in §5.2 makes it easy to add).
- Requiring installation. It must work fully as a normal website.
- Native App Store apps.
- Additional games (the hub has a "more coming" spot, and the plugin contract in §5.4 makes adding them cheap).

**Anti-goals: things that would make this a failure even if it "works"**
- **Any ads**, upsells, fake "watch a video for a reward" buttons, or anything that looks like them.
- A puzzle where a valid-by-the-rules cat gets a red X. Every puzzle must have **exactly one solution**.
- Losing a kid's progress unexpectedly (the iOS 7-day storage wipe, or a schema change wiping saves).
- A frozen screen while a puzzle generates.
- Feeling like a pixel-for-pixel clone of the commercial game. Our own name, art direction, animals and themes.

## 3. Constraints

- **Devices:** iPhone and iPad Safari, mainly as a Home Screen web app. Touch first. Must handle safe-area insets (notch and home indicator), portrait on iPhone, and both orientations on iPad.
- **Max content width:** `1024px` (iPad Pro 13" portrait), centered horizontally on anything wider.
- **Hosting:** static site on Cloudflare Pages. Paid Workers exist on the account but aren't needed now.
- **Storage:** on-device only (`localStorage`). Data per profile is about 1–2 KB, far under the ~5 MB limit. iOS Safari can evict a site's storage after 7 days without a visit **unless it was added to the Home Screen**, so the app gently suggests installing, without requiring it (§5.3).
- **Repo:** local git now, with a remote added later by Mitchell.
- **Performance budget** (from the user's web rules): initial JS < 300 KB gz (app page), with three.js **lazy-loaded** outside that budget. LCP < 2.5s, INP < 200ms, CLS < 0.1.
- **Accessibility:** respect `prefers-reduced-motion`, sufficient contrast in all themes, and a minimum 44pt touch target (boards whose cells would be smaller must still be usable: see §6.6).

## 4. Approaches considered

| Approach | Summary | Trade-off |
|---|---|---|
| **A. DOM board + three.js for big moments** ✅ *chosen* | Board, menus and profiles are React DOM with CSS/SVG animations. three.js (via React Three Fiber) is lazy-loaded only for celebrations, animal-unlock reveals and possibly animated menu backgrounds. | Precise taps, crisp rendering, low battery, fast first load. The board is flat (layered shadows, no real 3D tilt). |
| B. Whole board in three.js | Every tile is a 3D mesh with lighting, and taps are resolved by raycasting. | Most "game-like" depth, but much harder input handling, harder crisp text and X's, more battery drain, and the approved animations would have to be redone in 3D. |
| C. DOM board with three.js effects layered behind it | Two synchronized render layers. | The hardest to build and keep aligned, for little gain over A. Dropped. |

**Decision (Mitchell):** A for this game. Other future games may choose differently, so the platform must not assume every game is DOM-based (each game owns its own rendering; see §5.4).

**Stack (Claude's call, stated to Mitchell):** Vite + TypeScript + React. React Three Fiber (`@react-three/fiber`, `@react-three/drei`) for three.js scenes. Vitest for unit tests, Playwright for E2E at iPhone and iPad viewports. `vite-plugin-pwa` for the manifest and service worker.

## 5. Platform design

### 5.1 Screens and flow

```
Who's playing?  ──►  Game hub  ──►  Game (Hide & Seek Cats)
(profile picker)     (per profile)      │
     ▲  add/edit profile   │ settings   └─► win / lose ─► next puzzle or back to hub
```

1. **Who's playing?** A grid of profile bubbles (avatar, name, total score) and an "Add" bubble. Footer: "Saved only on this device."
2. **Add / edit profile:** name (1–20 chars, trimmed, rendered as text only), pick an avatar animal (from the starter set), pick a theme. Delete a profile with a confirmation.
3. **Game hub:** "Hi, {name}!", a switch-profile button, settings (theme), game cards. Hide & Seek Cats' card shows the level, the next animal to unlock and the 4 difficulty buttons, plus a "Play {difficulty}" button. A "More games coming later" placeholder card.
4. **Game screen:** §6.

Mockups from the session: `.superpowers/brainstorm/*/content/screens.html` and `animations.html` (the latter is a working interactive prototype of the board, themes and animations, and the reference for feel).

### 5.2 Data and storage

All persistence goes through **one storage module** with a repository-style interface. No component touches `localStorage` directly, so a future leaderboard or sync backend only replaces this module.

```ts
interface ProfileRepo {
  list(): Profile[]; get(id): Profile | null;
  create(input): Profile; update(id, patch): Profile; remove(id): void;
}
interface GameSaveRepo<TSave> {           // namespaced per game id + profile id
  load(profileId): TSave | null; save(profileId, data: TSave): void; clear(profileId): void;
}
```

- Single key per concern, e.g. `luna.v1.profiles`, `luna.v1.game.hide-seek.{profileId}`.
- Each stored blob has a `schemaVersion`. Migrations run on load. On parse failure, keep a backup copy (`…​.corrupt-{timestamp}`) rather than silently discarding it, and show a friendly message.
- Immutable updates (return new objects; never mutate stored state in place).
- Validate everything read from storage with a schema (zod or a small hand-rolled validator). Storage is untrusted input.

**Profile shape (v1)**
```ts
{ id: string (uuid), name: string, avatar: AnimalId, theme: 'cozy'|'candy'|'night',
  createdAt: number, totalScore: number }
```

**Hide & Seek save shape (v1)**
```ts
{ xp: number, level: number, unlockedAnimals: AnimalId[], activeAnimal: AnimalId,
  stats: { [difficulty]: { played, won, bestScore } },
  inProgress: { difficulty, puzzle, marks, found, wrong, lives, hintsLeft, score, startedAt } | null }
```

### 5.3 Offline and optional Home Screen install

**Decision (Mitchell):** installing is **never required**. It's a plain website that works fully in a Safari tab. Adding it to the Home Screen is supported and gently suggested, but it's optional. (It is not an App Store app.)

**Offline (required):** a service worker precaches the **entire app**: HTML, JS, CSS, self-hosted fonts, animal art, the lazy three.js chunks and the bundled fallback puzzles. That way, a device that visited once on Wi-Fi can open and play later with no connection, in a Safari tab or from the Home Screen. Puzzle generation is already on-device, so nothing in gameplay needs the network.
- Update strategy: when a new version is deployed, it's downloaded in the background and applied on the next launch. Never mid-puzzle.
- E2E test: load once, go offline, reload, then create a profile and finish an Easy puzzle.
- Known iOS limit: Safari can clear a site's cache *and* saved data if the site isn't opened for ~7 days, unless it's on the Home Screen. That's the main reason the install suggestion exists.

**Install support (optional):** web app manifest (name, icons, `display: standalone`, theme color), so "Add to Home Screen" gives an app icon, full screen and the storage protection above.
- Call `navigator.storage.persist()` on first profile creation.
- In Safari (not standalone), show a **non-blocking** suggestion **after the first win** (not before playing): "Add to your Home Screen to play like an app and keep your progress safe," with the Share → Add to Home Screen steps pictured. It can be dismissed, won't nag again, and is reachable from settings.
- That suggestion has to say plainly that **the Home Screen app starts fresh**: iOS keeps Safari's and the Home Screen app's saved data separate, so profiles made in Safari don't carry over. (A backup/restore code could fix this later; see §2 non-goals.)

### 5.4 Game plugin contract

Each game is a lazily loaded module registered in a game registry:

```ts
interface GameDefinition {
  id: string;                 // 'hide-seek'
  title: string;
  hubCard: React.ComponentType<{ profile: Profile }>;
  screen: React.LazyExoticComponent<React.ComponentType<{ profile: Profile; options: unknown }>>;
}
```

The platform gives a game the current profile, the theme (as CSS custom properties) and a `GameSaveRepo` for that game. The game owns its own rendering (DOM, canvas or three.js) and its own scoring. The game reports score deltas to the platform so `Profile.totalScore` can be shown on the profile picker.

### 5.5 Themes

- Themes are **sets of CSS custom properties** (background, ink, board surface, 10+ region colors, X ink, radii, borders, shadows, chip and button styles), applied on a root element, as in the prototype.
- Three at launch: **Cozy** (warm cream, soft shadows), **Candy** (bold colors, thick outlines, hard offset shadows), **Night** (dark violet gradient, glowing jewel tones, glassy board).
- The theme is stored per profile. Switching animates a color cross-fade.
- Region palettes need **10 distinct colors per theme** (for 10×10 boards), and they must stay distinguishable for common color-vision deficiencies. As a backup, each region can also have a faint pattern or texture (a builder call on whether it's needed after a contrast check).
- Adding a theme = adding one token file. No component changes.

### 5.6 Layout

- iPhone portrait: stacked layout (header → lives/strip → board → tools), as in the mockups.
- iPad: same stack, with the board scaled to `min(available width, available height − chrome)`. Landscape iPad may put the tools beside the board (builder call).
- Max width 1024px, centered. Use `env(safe-area-inset-*)` and `viewport-fit=cover`.
- Disable double-tap-to-zoom and text selection on the board (`touch-action: none` on the board, `manipulation` elsewhere).

## 6. Game 1: Hide & Seek Cats

### 6.1 Rules

An N×N grid divided into N colored regions. The solution has exactly N animals such that:
1. each **row** has exactly one,
2. each **column** has exactly one,
3. each **color region** has exactly one,
4. no two animals **touch**, including diagonally.

Each puzzle has **exactly one** solution.

### 6.2 Difficulties

| Difficulty | Board | Lives | Hints | Base points per cat (worked out / guessed) |
|---|---|---|---|---|
| Easy | 6×6 | 5 | 3 | 100 / 50 |
| Medium | 8×8 | 3 | 2 | 150 / 75 |
| Hard | 10×10 | 3 | 1 | 200 / 100 |
| Expert | 10×10, needs advanced deductions | 2 | 0 | 300 / 150 |

Board size is the visible difficulty knob. The real difficulty is graded by a **logic solver** (§6.3): Easy puzzles must be solvable with basic deductions only, and Expert puzzles must *require* at least one advanced deduction. Point values are Claude's proposal (tunable constants in one config file).

### 6.3 Puzzle generation (the core engine)

Pure TypeScript with no DOM, run in a **Web Worker**. Always **pre-generate the next puzzle** in the background so "new puzzle" is instant.

1. **Place the solution:** randomized backtracking places N animals, one per row and column, with no two touching.
2. **Grow regions:** seed each region at one solution cell, then grow regions by randomized flood fill until every cell is assigned. Bias the growth toward varied shapes and sizes (avoid all-blob or all-snake regions).
3. **Check uniqueness:** a fast exact solver (bitmask backtracking) counts solutions, stopping at 2. If there's more than one, perturb regions (move boundary cells between adjacent regions, keeping regions connected and the solution valid) and re-check, or restart after K attempts.
4. **Grade difficulty:** a separate **human-style logic solver** solves step by step using tiered techniques:
   - *Basic:* the cell's row, column or region is already used; cells touching a placed animal; a region confined to one row or column eliminates the rest of that row or column; a single remaining candidate.
   - *Intermediate:* K regions confined to K rows/columns (pigeonhole); a cell whose placement would leave some region empty is eliminated.
   - *Advanced:* short "what if" chains (try a cell, propagate basics, contradiction ⇒ eliminate).
   The highest tier needed decides the grade. Keep the puzzle if the grade matches the requested difficulty, otherwise regenerate. *(Claude's call)* The grade-to-difficulty mapping:
   - **Easy (6×6):** solvable with *basic* only.
   - **Medium (8×8):** solvable with *basic + intermediate* (needing no intermediate step is fine).
   - **Hard (10×10):** solvable with *basic + intermediate*. The jump in board size is the step up from Medium.
   - **Expert (10×10):** *requires* at least one *advanced* step.
   A puzzle that has exactly one solution but that the logic solver **can't finish** is always **discarded**, because hints and grading depend on the solver. Hard and Expert rejection rates must be measured early (a generation benchmark is one of the first engine tasks). If they blow the time budget, the bundled fallback set grows, generated offline by a Node script that uses the same engine.
5. **Time budget:** a 10×10 Hard or Expert puzzle should normally generate in < 1s on a recent iPhone. If generation exceeds a cap (e.g. 3s), fall back to a small bundled set of pre-generated puzzles per difficulty.
6. **Seeded RNG:** puzzles are generated from a seed, so a puzzle can be reproduced from `(seed, difficulty)` for testing and a possible future "play the same puzzle as a friend" feature.

The logic solver is also used for **hints** (§6.5). It is **not** used for scoring: "worked out" is judged from the player's marks (§6.7).

### 6.4 Interaction

- **Tap** a tile: toggle a **black X** (a note meaning "no animal here").
- **Tap and drag:** paint black X's across every tile the finger passes over. The paint mode (add or remove) is set by the first tile's state.
- **Double-tap** a tile: **guess** an animal there.
  - Correct: the animal pops in (§7), and that region's dot in the color strip lights up.
  - Wrong: a **red X** appears permanently on that tile (it's now known not to be an animal), and one life is lost.
- The first tap of a double-tap must not leave a stray X (the prototype handles this by reverting the first tap's toggle when the second tap arrives within ~320ms).
- Found animals and red X tiles can't be changed.
- **Undo** reverts black-X edits only (single taps and whole drags as one step). Guesses can't be undone.
- **Eraser** clears all black X's (with undo available).

### 6.5 Hints

Using a hint asks the logic solver for the **next deduction** from the current state. It then highlights the cells involved and shows a one-line kid-friendly explanation, e.g. *"The purple color only fits in row 3, so nothing else in row 3 can be a cat."* The hint offers a button to apply it (place those X's). If the next step is a forced animal, the tile pulses (the hint does not place it; the player still double-taps).

If the player's X's are wrong (an X on the actual solution cell), the hint says so and highlights that X first.

### 6.6 Small screens

A 10×10 board on an iPhone gives cells of about 34pt, below the 44pt touch guideline. Mitigations: maximize board width (thin chrome), and support **pinch to zoom and pan** on the board for 10×10 on phones. Exact behavior is a builder call, tested on a real iPhone.

### 6.7 Scoring

- Per correct animal: the **"worked out"** value if, at the moment of the guess, every other cell in that animal's row, **or** its column, **or** its region was already ruled out (a black X, red X or a placed animal eliminating it). Otherwise the **"guessed"** value. *(Claude's call: judged from the board's marks, not by the solver. This matches Mitchell's description, "clears out the row and column," and is cheap and easy for a kid to understand. Since the guess was correct, the X's that made it worked out were necessarily correct too.)*
- Wrong guess: **lose a life only, no point deduction** (agreed: double punishment is too harsh for kids).
- Puzzle completion bonus: `+50 × lives remaining` (scaled by difficulty).
- Hints don't cost points (the limited count is cost enough). *Claude's call.*
- A puzzle's score is **banked to the profile only on a win**. On a loss, that puzzle's points are lost. *Claude's call.*
- Score display: **slot-machine digit roll** plus a floating "+N" (chosen in the session).

### 6.8 Losing

At 0 lives: a "Out of hearts!" moment, then a **brand-new puzzle** at the same difficulty, **not** a reset of the same one (Mitchell's requirement).

### 6.9 Levels and animal unlocks

- Wins earn **XP** equal to the puzzle's score. The level rises at XP thresholds (a gentle curve: early levels come quickly).
- Levels unlock new **animals**, so it's a collection, not just a cat game. Starter: 🐱 cat. Proposed unlock order: dog, bunny, fox, panda, frog, owl, penguin, … (final list and art style are builder calls, §8).
- The player picks which unlocked animal "hides" in their puzzles (the hub or a settings picker). The animal is cosmetic only.
- **Expert** unlocks after winning 5 Hard puzzles (Claude's call). Easy, Medium and Hard are open from the start.
- Unlocking a new animal plays the **three.js reveal** (§7).

### 6.10 In-progress save

The current puzzle state is saved to the profile after every change. Opening the game resumes it. Starting a different difficulty while a puzzle is in progress asks "Leave this puzzle?" (it counts as abandoned, not lost: no stats change).

## 7. Motion design (approved in the prototype)

All animations are CSS/SVG unless noted, use only compositor-friendly properties (transform, opacity, clip-path, filter), and collapse to instant under `prefers-reduced-motion`.

| Event | Animation |
|---|---|
| Black X | Two quick pencil strokes (stroke-dashoffset, ~140ms each, the second offset 80ms) plus a small scale settle. Subtle, because it happens hundreds of times. |
| Red X | Thicker red strokes slammed in (scale from 1.8), the tile shakes, and a red ring pulses outward. |
| Heart lost | Heart bulges and wobbles, then fades to grayscale. |
| Animal found | Squash-and-stretch pop from below, a sparkle burst, and the region's strip dot pops to full color with the animal icon. |
| Score change | Slot-machine roll per changed digit with slight overshoot, plus a floating "+N". |
| Theme switch | Color cross-fade. |
| Win | **three.js celebration** (lazy-loaded): e.g. all found animals hop and confetti in 3D, then the score summary. |
| Animal unlock | **three.js reveal** of the new animal (simple stylized 3D model or a 3D card flip). |

Haptics: iOS Safari doesn't support the Vibration API, so there are none for now.

## 8. Left to the builder

- Exact component structure, routing library (or none) and state management (React state/context is likely enough).
- Exact region-growing heuristics and perturbation strategy, as long as the uniqueness, grading and time budget in §6.3 are met.
- XP curve numbers and the animal unlock list and order.
- Animal art: emoji for now is acceptable; custom SVG illustrations are a later upgrade. 3D models for the unlock reveal can be simple, built from primitives.
- iPad landscape arrangement and the phone pinch-zoom details (§5.6, §6.6).
- Avatar choices for profiles (likely the starter animals).
- Icon and splash art for the PWA.
- Whether region patterns are needed for color-blind accessibility after a contrast check.

## 9. Testing

- **Engine (Vitest, high coverage, written first):** solution placement validity; region connectivity; uniqueness checker vs brute force on small boards; logic solver techniques (each with hand-built fixtures); grading; seeded reproducibility; generation time-budget tests.
- **Platform:** storage repos (round-trip, migrations, corrupt data handling, validation), profile CRUD, scoring rules, XP/levels.
- **E2E (Playwright, WebKit + Chromium, iPhone and iPad viewports):** create profile → play Easy with a fixed seed → mark X's by tap and drag → wrong guess loses a life → correct guesses → win → score banked; lose → a new puzzle is generated (different seed); resume an in-progress puzzle after reload; theme switching.
- Visual regression screenshots at 320, 375, 768, 1024 and 1440 for the three themes.

## 10. Deployment

- Cloudflare Pages project building `npm run build` → `dist/`, custom domain `luna.mitchell.io`. (Shipped as a Worker with static assets: see `wrangler.jsonc`.)
- `_headers` file with CSP (`default-src 'self'`; fonts self-hosted, no third-party scripts), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `frame-ancestors 'none'`.
- SPA fallback via `_redirects` (`/* /index.html 200`).
- Fonts self-hosted (no Google Fonts at runtime) so offline and CSP both work.

## 11. Working name

"Hide & Seek Cats" is a placeholder (and with more animals, it may become "Hide & Seek Pets" or something Luna names). The platform name is also open (e.g. "Luna's Games").
