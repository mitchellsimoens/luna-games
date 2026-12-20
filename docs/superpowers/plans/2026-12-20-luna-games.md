# Luna's Games + Hide & Seek Cats Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship an offline-capable, ad-free web app at games.mitchell.io with local profiles, three themes, a game hub, and the first game: a generated Star Battle–style animal puzzle with exactly one solution per puzzle.

**Architecture:** A Vite + React + TypeScript single-page app. A pure-TS puzzle engine (no DOM, seeded RNG) runs in a Web Worker. A game-state reducer owns all rules, scoring and progression. React DOM renders the board, with CSS/SVG micro-animations. three.js (React Three Fiber) is lazy-loaded only for the win and unlock moments. All persistence goes through one storage module on top of `localStorage`. A service worker precaches everything for offline play.

**Tech Stack:** Node 24, npm, Vite 6, React 19, TypeScript (strict), zod, @react-three/fiber + @react-three/drei + three, vite-plugin-pwa, @fontsource/fredoka + @fontsource/nunito, Vitest + @testing-library/react + jsdom, Playwright (WebKit + Chromium), ESLint + Prettier.

**Spec:** `docs/superpowers/specs/2026-12-20-luna-games-design.md`

## Global Constraints

- No ads, upsells, or "watch for reward" UI anywhere.
- Every generated puzzle has **exactly one solution** and is fully solvable by the logic solver.
- Never require installation. The app works fully in a Safari tab. It works **offline after one visit**.
- Max content width `1024px`, centered. Use `viewport-fit=cover` and `env(safe-area-inset-*)`.
- Initial JS < 300 KB gzipped. three.js only in lazy chunks.
- No component reads or writes `localStorage` directly. Use `src/platform/storage/*` only.
- Immutable updates everywhere: reducers return new objects.
- All animations use transform, opacity, clip-path or filter only, and become instant under `prefers-reduced-motion: reduce`.
- Fonts are self-hosted (no Google Fonts at runtime). No third-party scripts.
- Profile name: trimmed, 1–20 characters (grapheme count), rendered as text only.
- Difficulty table (spec §6.2): easy 6×6, 5 lives, 3 hints, 100/50 · medium 8×8, 3, 2, 150/75 · hard 10×10, 3, 1, 200/100 · expert 10×10, 2, 0, 300/150.
- Completion bonus: `50 × livesRemaining × (workedPoints / 100)`.
- Wrong guess: −1 life, **no** point deduction. Hints free. Points banked only on a win.
- Double-tap window: **320ms**, same cell.
- Puzzle generation cap: **3000ms**, then fall back to the bundled set.
- Expert unlocks after **5 Hard wins**.
- Copy is in kid-friendly language. Puzzle working name: "Hide & Seek Cats". Platform name: "Luna's Games".

## Review Focus

1. **Double-tap on a tile that already has a black X**: it must guess (not leave the X removed or re-added). Two quick taps on *different* tiles must be two X toggles, not a guess. → tests in Task 12.
2. **`localStorage` throws** (quota full, or storage disabled): play continues in memory and a gentle "can't save right now" notice shows. Nothing crashes. → test in Task 9.
3. **Corrupt or old-version save data**: it's backed up under `…corrupt-<ts>` and the app starts clean for that key, without crashing. An older `schemaVersion` gets migrated. → tests in Task 9.
4. **A new deploy while a puzzle is in progress, or offline**: the new version activates only on the next launch, never mid-puzzle. Offline reload still plays. → E2E in Task 16.
5. **Reload or close mid-puzzle (including mid-drag or mid-animation)**: resuming restores marks, found animals, red X's, lives, hints left and score exactly. The drag in progress is simply dropped. → test in Task 13 and E2E in Task 16.

---

## File Structure

```
index.html  vite.config.ts  tsconfig.json  playwright.config.ts  eslint.config.js  .prettierrc
public/_headers  public/_redirects  public/icons/{icon-192,icon-512,apple-touch-icon}.png
scripts/generate-fallback.ts           # offline fallback puzzle builder (Node)
scripts/bench-generate.ts              # generation timing benchmark
src/main.tsx  src/App.tsx  src/styles/{global.css,layout.css}
src/platform/
  storage/{kv.ts,profileRepo.ts,gameSaveRepo.ts,schemas.ts}
  profiles/{profileName.ts,ProfilePicker.tsx,ProfileEditor.tsx,ProfileContext.tsx}
  theme/{themes.ts,ThemeRoot.tsx,cozy.css,candy.css,night.css}
  games/{types.ts,registry.ts}
  hub/{Hub.tsx,hub.css}
  pwa/{registerSW.ts,persist.ts,isStandalone.ts,InstallSuggestion.tsx}
  ui/{Button.tsx,Modal.tsx,Toast.tsx}
src/games/hide-seek/
  index.ts  HideSeekCard.tsx
  engine/{types.ts,rng.ts,grid.ts,placement.ts,regions.ts,uniqueness.ts,grade.ts,generate.ts}
  engine/logic/{state.ts,techniques.ts,solver.ts,explain.ts}
  engine/fallback/{easy,medium,hard,expert}.json
  worker/{generator.worker.ts,puzzleSource.ts}
  game/{config.ts,reducer.ts,scoring.ts,progression.ts,animals.ts,save.ts}
  ui/{GameScreen.tsx,Board.tsx,Cell.tsx,useBoardInput.ts,useBoardZoom.ts,ScoreRoll.tsx,Lives.tsx,RegionStrip.tsx,Toolbar.tsx,HintPanel.tsx,EndOverlay.tsx,board.css,motion.css}
  three/{Celebration.tsx,UnlockReveal.tsx,animalModels.tsx}
tests/e2e/{flow.spec.ts,offline.spec.ts,resume.spec.ts,themes.spec.ts,visual.spec.ts,helpers.ts}
```

Unit tests sit next to their source files as `*.test.ts(x)`.

---

### Task 1: Project scaffold and tooling

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `playwright.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`, `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `preview`, `test` (vitest run), `test:watch`, `test:e2e` (playwright), `lint`, `typecheck` (`tsc --noEmit`). The Vitest environment is `jsdom` with `globals: true` and setup file `src/test/setup.ts` (imports `@testing-library/jest-dom`).

- [ ] **Step 1:** `npm create vite@latest . -- --template react-ts` (into the existing repo; keep `.gitignore`, `docs/`). Install the dev deps: `vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test eslint prettier`. Runtime (install **all** now so later parallel tasks never edit `package.json`): `zod three @react-three/fiber @react-three/drei @fontsource/fredoka @fontsource/nunito`; dev also: `vite-plugin-pwa tsx sharp @types/three`.
- [ ] **Step 2:** Write the failing `src/App.test.tsx`: renders `<App/>` and expects the text `Luna's Games`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (the template text differs).
- [ ] **Step 4:** Replace the `App` body with a `<main>` that contains an `<h1>Luna's Games</h1>`. Add to `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<title>Luna's Games</title>`.
- [ ] **Step 5:** `playwright.config.ts`: projects `iphone` (devices['iPhone 15']), `ipad` (devices['iPad (gen 7)']) and `chromium-desktop`. webServer: `npm run build && npm run preview -- --port 4173`, baseURL `http://localhost:4173`. Smoke test: `/` shows the heading.
- [ ] **Step 6:** Run `npm test && npm run typecheck && npm run lint && npx playwright install webkit chromium && npm run test:e2e`. Expected: all PASS.
- [ ] **Step 7:** Commit `chore: scaffold vite react ts app with vitest and playwright`.

---

### Task 2: Engine types, seeded RNG, grid helpers and solution placement

**Files:**
- Create: `src/games/hide-seek/engine/{types.ts,rng.ts,grid.ts,placement.ts}` + `rng.test.ts`, `grid.test.ts`, `placement.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
  export type CellIndex = number;            // r * n + c
  export interface Puzzle {
    n: number;
    regions: number[];      // length n*n, region id 0..n-1
    solution: number[];     // length n, solution[row] = col
    seed: number;
    difficulty: Difficulty;
  }
  // rng.ts
  export type Rng = () => number;            // [0,1)
  export function createRng(seed: number): Rng;            // mulberry32
  export function randInt(rng: Rng, maxExclusive: number): number;
  export function shuffle<T>(rng: Rng, items: readonly T[]): T[]; // returns new array
  // grid.ts
  export const idx: (n: number, r: number, c: number) => CellIndex;
  export const rowOf: (n: number, i: CellIndex) => number;
  export const colOf: (n: number, i: CellIndex) => number;
  export function neighbors8(n: number, i: CellIndex): CellIndex[];
  export function solutionCells(n: number, solution: number[]): CellIndex[];
  // placement.ts
  export function placeSolution(n: number, rng: Rng): number[];
  ```

- [ ] **Step 1: Write failing tests.**
  - `createRng(42)` yields the same first 5 values on two calls. `createRng(1)` ≠ `createRng(2)`.
  - `shuffle` does not mutate its input and returns a permutation.
  - `neighbors8(6, idx(6,0,0))` sorted equals `[1, 6, 7]`. A center cell has 8 neighbors.
  - `placeSolution(n, createRng(s))` for n ∈ {6,8,10} and s ∈ 1..50: it's a permutation of 0..n-1, and `|sol[r] - sol[r+1]| >= 2` for every r. Same seed → same result.
- [ ] **Step 2:** `npm test -- engine`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement. `placeSolution` = randomized backtracking row by row over `shuffle(rng, cols)`, skipping used columns and any column within 1 of the previous row's column.
- [ ] **Step 4:** `npm test -- engine`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): seeded rng, grid helpers, solution placement`.

---

### Task 3: Region growth

**Files:**
- Create: `src/games/hide-seek/engine/regions.ts`, `regions.test.ts`

**Interfaces:**
- Consumes: `Rng`, `grid.ts`, `solutionCells`
- Produces:
  ```ts
  export function growRegions(n: number, solution: number[], rng: Rng): number[];  // length n*n
  export function isRegionConnected(n: number, regions: number[], regionId: number): boolean;
  export function perturbRegions(n: number, regions: number[], solution: number[], rng: Rng): number[] | null; // new array or null if no legal move
  ```

- [ ] **Step 1: Write failing tests** (n ∈ {6,8,10}, seeds 1..30):
  - every cell gets an id in `0..n-1`, and exactly `n` distinct ids are used.
  - region `k` contains solution cell `k` (seed region id = solution row index), and exactly one solution cell.
  - every region is connected (`isRegionConnected`).
  - shape variety: across 30 seeds on 10×10, the largest region size ranges over at least 3 distinct values (guards against degenerate equal blobs).
  - `perturbRegions` output keeps all of the above and differs from its input in exactly one cell.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement `growRegions`: seed region `r` at `idx(n, r, solution[r])`. Repeatedly pick a random region (weighted by `rng()` so some grow faster) and add a random unassigned 4-neighbor of that region, until every cell is assigned. `perturbRegions`: pick a random boundary cell that isn't a solution cell, reassign it to an adjacent region, and accept only if the donor region stays connected.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(engine): randomized region growth and perturbation`.

---

### Task 4: Exact uniqueness counter

**Files:**
- Create: `src/games/hide-seek/engine/uniqueness.ts`, `uniqueness.test.ts`

**Interfaces:**
- Produces: `export function countSolutions(n: number, regions: number[], limit?: number): number;` (default `limit = 2`, stops early)

- [ ] **Step 1: Write failing tests.**
  - Fixture: the 6×6 map `["AAACCC","AACCEE","ADDCEE","FDDDEE","FFDDBE","FFBBBB"]` (A..F → 0..5). Assert the count against a brute-force helper written in the test file (it enumerates all permutations of 6 and checks regions and touching).
  - Property: for 40 random `growRegions` boards with n ∈ {5,6}, `countSolutions(n, regions, 1000)` equals brute force.
  - `countSolutions(n, regions)` never returns more than `limit`.
  - Performance: 50 random 10×10 boards each count in < 50ms in Node (`performance.now()`).
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement row-by-row backtracking with bitmasks: `usedCols`, `usedRegions`, previous row's column (adjacency), and early exit at `limit`.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(engine): bitmask solution counter`.

---

### Task 5: Logic solver (human-style techniques)

**Files:**
- Create: `src/games/hide-seek/engine/logic/{state.ts,techniques.ts,solver.ts,explain.ts}` + `techniques.test.ts`, `solver.test.ts`, `explain.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // state.ts
  export type Mark = 'unknown' | 'x' | 'animal';
  export type Tier = 'basic' | 'intermediate' | 'advanced';
  export type TechniqueId =
    | 'placed-elimination'   // basic: row/col/region/8-neighbors of a placed animal
    | 'single-candidate'     // basic: a row, col or region with one candidate left → place
    | 'region-in-one-line'   // basic: region's candidates all in one row/col → eliminate rest of that line
    | 'line-in-one-region'   // basic: a row/col's candidates all in one region → eliminate rest of that region
    | 'pigeonhole'           // intermediate: K regions confined to K lines (2 ≤ K < n) → eliminate other cells of those lines; and the line→region mirror
    | 'neighbor-wipeout'     // intermediate: placing here would remove every candidate of some row/col/region
    | 'contradiction';       // advanced: assume animal here, propagate basic+intermediate, reach a contradiction
  export interface Unit { kind: 'row' | 'col' | 'region'; index: number }
  export interface Deduction {
    technique: TechniqueId; tier: Tier;
    eliminate: CellIndex[]; place: CellIndex[];
    because: Unit[];        // the units that justify it (for hint highlighting)
  }
  export interface LogicBoard { n: number; regions: number[]; marks: Mark[] }
  export function applyDeduction(b: LogicBoard, d: Deduction): LogicBoard; // new board
  // techniques.ts — each returns the first deduction found or null
  export const TECHNIQUES: ReadonlyArray<{ id: TechniqueId; tier: Tier; find(b: LogicBoard): Deduction | null }>;
  // solver.ts
  export function nextDeduction(b: LogicBoard, maxTier?: Tier): Deduction | null; // cheapest technique first
  export function solveLogically(n: number, regions: number[], maxTier?: Tier):
    { solved: boolean; maxTierUsed: Tier | null; steps: Deduction[] };
  // explain.ts
  export function explainDeduction(d: Deduction, regionName: (id: number) => string, animal: string): string;
  ```
- Note: a deduction never eliminates a solution cell (the techniques are sound). Tests enforce this.

- [ ] **Step 1: Write failing tests**, one hand-built `LogicBoard` fixture per technique (5×5 or 6×6), asserting the exact `eliminate`/`place`, the `technique` and the `tier`. Plus:
  - soundness: for 200 random unique puzzles (generated via Tasks 2–4), every deduction from `solveLogically` keeps all solution cells non-`x`.
  - `solveLogically` on the Task 4 fixture returns `solved: true`.
  - `nextDeduction(b, 'basic')` never returns an intermediate or advanced technique.
  - `explainDeduction` for `region-in-one-line` with regionName `purple`, row index 2, animal `cat` returns `"The purple color only fits in row 3, so nothing else in row 3 can be a cat."` Write one exact-string test per technique, with copy written in this style.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement. `contradiction` tries each unknown cell in index order: set it to `animal`, run `basic`+`intermediate` to a fixpoint, and if any row, col or region ends up with zero candidates and no animal, eliminate that cell.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(engine): tiered logic solver with kid-friendly explanations`.

---

### Task 6: Grading, generation and benchmark

**Files:**
- Create: `src/games/hide-seek/engine/{grade.ts,generate.ts}` + tests, `scripts/bench-generate.ts`

**Interfaces:**
- Consumes: Tasks 2–5
- Produces:
  ```ts
  // grade.ts
  export const DIFFICULTY_SIZE: Record<Difficulty, number> = { easy: 6, medium: 8, hard: 10, expert: 10 };
  export function gradeMatches(d: Difficulty, r: ReturnType<typeof solveLogically>): boolean;
  //   easy: solved with maxTier 'basic'; medium/hard: solved with maxTier ≤ 'intermediate';
  //   expert: solved AND maxTierUsed === 'advanced'
  // generate.ts
  export function generatePuzzle(difficulty: Difficulty, seed: number,
    opts?: { maxAttempts?: number; deadlineMs?: number }): Puzzle | null;
  ```
  The attempt loop: `rng = createRng(seed)`, then `placeSolution` → `growRegions` → while `countSolutions > 1` and fewer than 30 perturbations, `perturbRegions` → if unique, solve with the difficulty's tier cap and check `gradeMatches` → else start a new attempt. Return `null` past `maxAttempts` (default 200) or `deadlineMs`.

- [ ] **Step 1: Write failing tests:** for each difficulty and seeds 1..10 (skip `null` results, but assert at least 8/10 non-null for easy/medium): `countSolutions === 1`, `solveLogically(...).solved`, `gradeMatches` true, `n === DIFFICULTY_SIZE[d]`, `regions[idx(n,r,solution[r])] === r`. Same seed → deep-equal puzzle.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** `scripts/bench-generate.ts` (run via `npx tsx`): generates 50 per difficulty and prints the success rate plus p50/p95 ms. Add script `bench`. Record the results in the commit message. **If hard or expert p95 > 1000ms in Node** (a phone is roughly 2–3× slower), note it. Task 7's fallback set then becomes the primary source for that difficulty, and the prefetch covers the latency.
- [ ] **Step 6:** Commit `feat(engine): graded unique puzzle generation (+bench results)`.

---

### Task 7: Fallback puzzles and worker-backed puzzle source

**Files:**
- Create: `scripts/generate-fallback.ts`, `src/games/hide-seek/engine/fallback/{easy,medium,hard,expert}.json`, `src/games/hide-seek/worker/{generator.worker.ts,puzzleSource.ts}`, `puzzleSource.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface PuzzleSource {
    next(difficulty: Difficulty, seed?: number): Promise<Puzzle>; // uses prefetched if available
    prefetch(difficulty: Difficulty): void;
  }
  export function createPuzzleSource(deps?: {
    spawn?: () => Worker; timeoutMs?: number /* 3000 */; fallback?: Record<Difficulty, Puzzle[]>;
    randomSeed?: () => number;
  }): PuzzleSource;
  ```
  Worker message: in `{ id, difficulty, seed }`, out `{ id, puzzle: Puzzle | null }`.

- [ ] **Step 1:** `generate-fallback.ts` writes 30 puzzles per difficulty (seeds 1000+) to the JSON files. Add script `gen:fallback`. Run it and commit the JSON.
- [ ] **Step 2: Write failing tests** with a fake `spawn` (an object with `postMessage`/`onmessage`):
  - the worker answers → resolves that puzzle.
  - the worker answers `null` or exceeds `timeoutMs` (fake timers) → resolves a fallback puzzle of that difficulty, never the same one twice in a row.
  - `prefetch('easy')` then `next('easy')` → resolves without a new worker request.
  - an explicit `seed` bypasses the prefetch cache.
  - every fallback JSON entry passes `countSolutions === 1` and `gradeMatches` (validates the data file).
- [ ] **Step 3:** Run. Expected FAIL.
- [ ] **Step 4:** Implement (`new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' })`).
- [ ] **Step 5:** Run. Expected PASS.
- [ ] **Step 6:** Commit `feat(game): worker puzzle source with timeout fallback`.

---

### Task 8: Game rules: config, reducer and scoring

**Files:**
- Create: `src/games/hide-seek/game/{config.ts,scoring.ts,reducer.ts}` + `scoring.test.ts`, `reducer.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // config.ts
  export const DIFFICULTY: Record<Difficulty, { lives: number; hints: number; worked: number; guessed: number }>;
  //   easy {5,3,100,50} medium {3,2,150,75} hard {3,1,200,100} expert {2,0,300,150}
  // scoring.ts
  export function isWorkedOut(puzzle: Puzzle, marks: CellMark[], cell: CellIndex): boolean;
  export function completionBonus(d: Difficulty, livesLeft: number): number; // 50*lives*(worked/100)
  // reducer.ts
  export type CellMark = 'empty' | 'x' | 'red' | 'found';
  export interface GameState {
    puzzle: Puzzle; marks: CellMark[]; lives: number; hintsLeft: number; score: number;
    status: 'playing' | 'won' | 'lost'; undo: CellMark[][]; lastPoints: number | null; startedAt: number;
  }
  export type GameAction =
    | { type: 'toggleX'; cell: CellIndex }
    | { type: 'paintX'; cells: CellIndex[]; mode: 'add' | 'remove' }   // one undo step
    | { type: 'guess'; cell: CellIndex }
    | { type: 'undo' } | { type: 'eraseAll' } | { type: 'useHint' };
  export function newGame(puzzle: Puzzle, now: number): GameState;
  export function gameReducer(s: GameState, a: GameAction): GameState;
  ```
  "Ruled out" for `isWorkedOut` = mark `x`, `red`, or a cell eliminated by a `found` animal (same row/col/region, or touching).

- [ ] **Step 1: Write failing tests** (use the Task 4 fixture as a `Puzzle`):
  - `toggleX` on `found`/`red` is a no-op. `paintX` skips them, and one `undo` reverts the whole paint.
  - `guess` correct → `found`, score += 50 when not worked out, += 100 after X-ing the rest of that row.
  - `guess` wrong → `red`, lives −1, score unchanged. A second guess on a `red` cell is a no-op.
  - lives reach 0 → `status: 'lost'`. Any action after won/lost is a no-op.
  - the last animal found → `status: 'won'`, score includes `completionBonus`.
  - `undo` never reverts a guess. `eraseAll` clears only `x` and is undoable.
  - `useHint` decrements `hintsLeft` (min 0) and doesn't change the score.
  - `lastPoints` is set on a correct guess and `null` otherwise (drives the "+N" float).
  - the reducer never mutates its input (deep-freeze the state in tests).
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement. Cap the undo stack at 100.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(game): rules reducer and scoring`.

---

### Task 9: Storage layer, schemas and profiles

**Files:**
- Create: `src/platform/storage/{kv.ts,schemas.ts,profileRepo.ts,gameSaveRepo.ts}`, `src/platform/profiles/profileName.ts` + tests

**Interfaces:**
- Produces:
  ```ts
  // kv.ts — versioned envelope { schemaVersion, data } on localStorage
  export interface KvResult<T> { ok: true; value: T } | { ok: false; reason: 'unavailable' | 'quota' | 'corrupt' };
  export function readVersioned<T>(key: string, schema: ZodType<T>, version: number,
    migrations?: Record<number, (old: unknown) => unknown>): T | null;  // corrupt → backup to `${key}.corrupt-${Date.now()}`, return null
  export function writeVersioned<T>(key: string, version: number, data: T): KvResult<void>;
  export const storageStatus: { subscribe(fn: (ok: boolean) => void): () => void }; // flips false on write failure
  // keys
  export const PROFILES_KEY = 'luna.v1.profiles';
  export const gameSaveKey = (gameId: string, profileId: string) => `luna.v1.game.${gameId}.${profileId}`;
  // profileName.ts
  export function validateProfileName(raw: string, existing: string[]):
    { ok: true; name: string } | { ok: false; error: 'empty' | 'too-long' | 'duplicate' };
  // profileRepo.ts
  export type ThemeId = 'cozy' | 'candy' | 'night';
  export interface Profile { id: string; name: string; avatar: AnimalId; theme: ThemeId; createdAt: number; totalScore: number }
  export interface ProfileRepo { list(): Profile[]; get(id: string): Profile | null;
    create(i: { name: string; avatar: AnimalId; theme: ThemeId }): Profile;
    update(id: string, patch: Partial<Omit<Profile, 'id' | 'createdAt'>>): Profile; remove(id: string): void }
  export function createProfileRepo(): ProfileRepo;
  // gameSaveRepo.ts
  export interface GameSaveRepo<T> { load(profileId: string): T | null; save(profileId: string, data: T): void; clear(profileId: string): void }
  export function createGameSaveRepo<T>(gameId: string, schema: ZodType<T>, version: number,
    migrations?: Record<number, (old: unknown) => unknown>): GameSaveRepo<T>;
  ```
  `AnimalId` comes from Task 10's `animals.ts`. Define that file's type first in this task if needed (`export type AnimalId = 'cat' | 'dog' | …`).

- [ ] **Step 1: Write failing tests:**
  - name: `"  Luna  "` → `Luna`. `""` → empty. 21 graphemes → too-long. `"👩‍👧‍👦"×20` counts as 20 (use `Intl.Segmenter`) → ok. `"luna"` vs existing `["Luna"]` → duplicate (case-insensitive).
  - profile CRUD round-trips. `remove` also clears that profile's game saves (by key prefix).
  - corrupt JSON in `PROFILES_KEY` → `list()` returns `[]`, and a `luna.v1.profiles.corrupt-*` key exists with the original text.
  - a v0 envelope with a migration registered → migrated data returned and rewritten as v1.
  - `localStorage.setItem` throwing `QuotaExceededError` → `writeVersioned` returns `{ok:false,reason:'quota'}`, `storageStatus` emits `false`, and no throw escapes the repos.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement (`crypto.randomUUID()` for ids).
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(platform): versioned storage, profile repo, game save repo`.

---

### Task 10: Progression, animals and the Hide & Seek save schema

**Files:**
- Create: `src/games/hide-seek/game/{animals.ts,progression.ts,save.ts}` + tests

**Interfaces:**
- Produces:
  ```ts
  // animals.ts
  export type AnimalId = 'cat'|'dog'|'bunny'|'fox'|'panda'|'frog'|'owl'|'penguin'|'koala'|'tiger';
  export const ANIMALS: ReadonlyArray<{ id: AnimalId; emoji: string; name: string; unlockLevel: number }>;
  //   unlockLevel: cat 1, dog 3, bunny 5, fox 7, panda 9, frog 11, owl 13, penguin 15, koala 17, tiger 19
  // progression.ts
  export function xpForLevel(level: number): number;  // cumulative: Math.round(400 * (level - 1) ** 1.5)
  export function levelForXp(xp: number): number;
  export function applyWin(save: HideSeekSave, d: Difficulty, score: number): { save: HideSeekSave; newlyUnlocked: AnimalId[] };
  export function applyLoss(save: HideSeekSave, d: Difficulty): HideSeekSave;
  export function isDifficultyUnlocked(save: HideSeekSave, d: Difficulty): boolean; // expert needs stats.hard.won >= 5
  // save.ts
  export interface HideSeekSave {
    xp: number; level: number; unlockedAnimals: AnimalId[]; activeAnimal: AnimalId;
    stats: Record<Difficulty, { played: number; won: number; bestScore: number }>;
    inProgress: { state: GameState } | null;
  }
  export const HIDE_SEEK_SAVE_VERSION = 1;
  export const hideSeekSaveSchema: ZodType<HideSeekSave>;
  export function emptySave(): HideSeekSave;
  ```

- [ ] **Step 1: Write failing tests:** `xpForLevel(1)=0`, `xpForLevel(2)=400`, `levelForXp(399)=1`, `levelForXp(400)=2`. A win crossing level 3 returns `newlyUnlocked: ['dog']`. `applyWin` updates played/won/bestScore and clears `inProgress`. `applyLoss` increments played only. Expert is locked at 4 hard wins and unlocked at 5. `hideSeekSaveSchema` round-trips a save containing a mid-game `GameState`.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(game): xp levels, animal unlocks, save schema`.

---

### Task 11: Themes and the platform shell (profiles → hub)

**Files:**
- Create: `src/platform/theme/*`, `src/platform/games/{types.ts,registry.ts}`, `src/platform/profiles/{ProfilePicker.tsx,ProfileEditor.tsx,ProfileContext.tsx}`, `src/platform/hub/*`, `src/platform/ui/*`, `src/games/hide-seek/{index.ts,HideSeekCard.tsx}`, `src/styles/*`; modify `src/App.tsx`, `src/main.tsx`
- Test: `themes.test.ts`, `ProfilePicker.test.tsx`, `ProfileEditor.test.tsx`, `Hub.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  // themes.ts
  export interface ThemeMeta { id: ThemeId; label: string; regionNames: string[] /* 10 */; regionColors: string[] /* 10 hex, mirrors CSS */ }
  export const THEMES: Record<ThemeId, ThemeMeta>;
  // ThemeRoot.tsx — sets data-theme on a wrapper; CSS files define --bg, --ink, --board, --board-shadow,
  //   --cell-radius, --cell-border, --x-ink, --chip, --chip-border, --chip-shadow, --region-0..--region-9
  // games/types.ts
  export interface GameDefinition { id: string; title: string;
    HubCard: React.ComponentType<{ profile: Profile; onPlay(options: unknown): void }>;
    Screen: React.LazyExoticComponent<React.ComponentType<{ profile: Profile; options: unknown; onExit(): void;
      onScore(delta: number): void }>> }
  export const GAMES: GameDefinition[]; // registry.ts
  // App.tsx route state: { name: 'profiles' } | { name: 'editProfile'; id?: string } | { name: 'hub' } | { name: 'game'; gameId: string; options: unknown }
  ```
  No router library is needed. Use `history.pushState` so the iOS back-swipe returns to the hub.
- Values: copy the three palettes from the prototype (`.superpowers/brainstorm/*/content/animations.html`: `.cozy`, `.candy`, `.night`) and extend each to 10 region colors.

- [ ] **Step 1: Write failing tests:**
  - themes: every theme has 10 `regionColors`. Every pair within a theme has CIEDE2000 ΔE ≥ 12 (normal vision) and ≥ 8 under a deuteranopia simulation (Brettel/Viénot matrix, implemented in the test helper). `--x-ink` vs each region color has contrast ≥ 3:1.
  - ProfilePicker: no profiles → shows only "Add". With 2 profiles → 2 bubbles with names and scores, plus "Saved only on this device".
  - ProfileEditor: an invalid name shows the matching kid-friendly message. Save calls `repo.create` with the trimmed name, the avatar from `ANIMALS` (unlockLevel 1–5 offered) and the theme. Delete asks for confirmation.
  - Hub: shows "Hi, {name}!", the Hide & Seek card with the level, next unlock, 4 difficulty buttons (Expert disabled until unlocked) and a "Play {Difficulty}" button, plus the "More games coming later" card.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement, matching the approved mockups (`screens.html`) in the profile's theme. Layout: `max-width: 1024px; margin-inline: auto`, safe-area padding. Self-host fonts via `@fontsource/fredoka` (display) and `@fontsource/nunito` (body).
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected PASS.
- [ ] **Step 5:** Commit `feat(platform): themes, profiles, hub, game registry`.

---

### Task 12: Board, cells, input and micro-animations

**Files:**
- Create: `src/games/hide-seek/ui/{Board.tsx,Cell.tsx,useBoardInput.ts,useBoardZoom.ts,board.css,motion.css}` + `useBoardInput.test.tsx`, `useBoardZoom.test.ts`, `Board.test.tsx`

**Interfaces:**
- Consumes: `GameState`, `GameAction`
- Produces:
  ```ts
  export function Board(props: { state: GameState; dispatch(a: GameAction): void; animal: string /* emoji */;
    highlight?: { cells: CellIndex[]; units: Unit[] } }): JSX.Element;
  export function useBoardInput(opts: { getCellAt(x: number, y: number): CellIndex | null;
    getMark(c: CellIndex): CellMark; dispatch(a: GameAction): void; doubleTapMs?: number /* 320 */ }): PointerHandlers;
  export function useBoardZoom(enabled: boolean): { scale: number; tx: number; ty: number; handlers: PointerHandlers };   // PointerHandlers = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } React handlers; Size = { width: number; height: number } // two-finger only
  export function clampZoom(scale: number, tx: number, ty: number, viewport: Size, content: Size): { scale; tx; ty }; // scale 1..2.2
  ```
  Input: the first pointerdown on a cell dispatches `toggleX` immediately. Moving to other cells collects them and, on pointerup, dispatches one `paintX` (the first cell is reverted from the stroke and included in it, so the whole drag is one undo step). A second pointerdown on the **same** cell within 320ms first dispatches `undo` (reverting the first tap's toggle), then `guess`. Multi-touch (2 pointers) is routed to zoom and never marks. Zoom is enabled only when `n === 10 && viewportWidth < 600`.

- [ ] **Step 1: Write failing tests** (RTL `fireEvent.pointerDown/Move/Up` with mocked `getCellAt`):
  - tap → `toggleX(c)`.
  - drag over c1→c2→c3 → the state ends with c1..c3 as `x`, and a single `undo` clears all three.
  - double-tap on an `empty` cell → final `guess(c)` and the cell is not left as `x`. **Double-tap on a cell that was already `x`** → `guess(c)` and the X is gone (Review Focus 1).
  - taps on c1 then c2 within 320ms → two toggles, no guess (Review Focus 1).
  - a second pointer down → no mark actions dispatched.
  - `clampZoom` keeps the content edges within the viewport and clamps scale to [1, 2.2].
  - Board renders `n*n` cells with `data-mark` attributes and `aria-label`s like `"Row 2, column 3, purple, marked no"`.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement. Port the animations exactly from `animations.html`: black X two-stroke draw (140ms, second stroke +80ms, settle), red X slam + shake + ring, animal squash-and-stretch pop + 10-sparkle burst. Board CSS: `touch-action: none; user-select: none`. Add a `prefers-reduced-motion` override in `motion.css`.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(game-ui): board input, zoom, and micro-animations`.

---

### Task 13: Game screen: HUD, hints, win/lose, save and resume

**Files:**
- Create: `src/games/hide-seek/ui/{GameScreen.tsx,ScoreRoll.tsx,Lives.tsx,RegionStrip.tsx,Toolbar.tsx,HintPanel.tsx,EndOverlay.tsx}` + `GameScreen.test.tsx`, `ScoreRoll.test.tsx`; modify `src/games/hide-seek/index.ts`

**Interfaces:**
- Consumes: `PuzzleSource`, `gameReducer`, `nextDeduction`, `explainDeduction`, `applyWin`/`applyLoss`, `GameSaveRepo<HideSeekSave>`, `THEMES[theme].regionNames`
- Produces: the `GameDefinition` for `hide-seek` with `options: { difficulty: Difficulty; seed?: number }`. The `seed` comes from the URL `?seed=` (used by E2E, and later for friend sharing).

- [ ] **Step 1: Write failing tests** (mock `PuzzleSource` returning the fixture):
  - HUD: back button, difficulty label, ScoreRoll, `lives` hearts, a region strip with one dot per region (`data-done` when found), toolbar with Hint (badge = hintsLeft, disabled at 0), Undo and Eraser.
  - ScoreRoll: renders 4+ digit columns, and changing the value sets each changed column's `transform` to the new digit offset (slot roll, overshoot easing in CSS). A `+N` float appears when `lastPoints` is set.
  - Hint: converts the state to a `LogicBoard` (`x`/`red` → `x`, `found` → `animal`). If any `x` sits on a solution cell, it shows "One of your X's is hiding a {animal}!" and highlights that cell. Otherwise it shows `explainDeduction(...)` with the `because` units highlighted and an "Apply" button that dispatches `paintX(eliminate, 'add')`. A `place` deduction pulses the cell and never places it.
  - every state change → `repo.save` called with `inProgress.state` equal to the current state (Review Focus 5). Mounting with an existing `inProgress` for the same difficulty resumes it exactly. A different difficulty → "Leave this puzzle?" modal, and confirming doesn't touch the stats.
  - win → `applyWin` saved, `onScore(score)` called, EndOverlay "You found them all!" with score, then "Next puzzle" and "Back to games". Any `newlyUnlocked` animal queues the unlock reveal.
  - lose → `applyLoss`, "Out of hearts!" overlay, and "New puzzle" requests a **new** puzzle (`source.next` called again, not the same seed).
  - after mount, `source.prefetch(difficulty)` is called.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement. Layout as in the mockup. On iPad landscape (`min-aspect-ratio: 4/3` and width ≥ 1000px) the toolbar moves beside the board.
- [ ] **Step 4:** Run. Expected PASS.
- [ ] **Step 5:** Commit `feat(game-ui): game screen with hints, scoring HUD, save/resume`.

---

### Task 14: three.js celebration and unlock reveal (lazy)

**Files:**
- Create: `src/games/hide-seek/three/{Celebration.tsx,UnlockReveal.tsx,animalModels.tsx}` + `three.test.tsx`; modify `EndOverlay.tsx`

**Interfaces:**
- Produces: `export default function Celebration(p: { animal: AnimalId; count: number; onDone(): void })` and `export default function UnlockReveal(p: { animal: AnimalId; onDone(): void })`, both imported via `React.lazy`.

- [ ] **Step 1: Write failing tests:** with `prefers-reduced-motion` mocked to reduce, EndOverlay renders a static summary and never imports the three chunk (`vi.mock` spy). Otherwise it renders `<Suspense>` with the lazy component. `onDone` fires after a 2.5s celebration (fake timers).
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement with `@react-three/fiber` + `drei`: Celebration = `count` stylized animals built from primitives (sphere head, cone ears, colored per region) hop in a ring while 3D confetti falls. UnlockReveal = a card that spins in and flips to reveal the animal model and its name. Use `frameloop="demand"` once finished and dispose on unmount.
- [ ] **Step 4:** Run `npm test && npm run build`, then check `dist/` with `npx vite-bundle-visualizer` or the build output. Expected: the main entry chunk is < 300 KB gzipped, and `three` only appears in lazy chunks.
- [ ] **Step 5:** Commit `feat(game-ui): lazy three.js celebration and unlock reveal`.

---

### Task 15: Offline, PWA and install suggestion

**Files:**
- Create: `src/platform/pwa/{registerSW.ts,persist.ts,isStandalone.ts,InstallSuggestion.tsx}` + tests, `public/icons/*`; modify `vite.config.ts`, `App.tsx`, `ProfileEditor.tsx`

**Interfaces:**
- Produces: `isStandalone(): boolean` (`matchMedia('(display-mode: standalone)')` or `navigator.standalone`), `requestPersist(): Promise<boolean>`, `<InstallSuggestion trigger="first-win" />`.
- Config: `VitePWA({ registerType: 'prompt', injectRegister: false, workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg,json}'], navigateFallback: '/index.html' }, manifest: { name: "Luna's Games", short_name: 'Games', display: 'standalone', start_url: '/', theme_color: '#f8efe6', background_color: '#f8efe6', icons: [...] } })`. Make sure the lazy three chunk and the fallback JSON are matched by `globPatterns`.
- Update policy: `registerSW` registers with `onNeedRefresh` storing a flag only. On the next app launch (`main.tsx`, before rendering), if a waiting worker exists, call `updateSW(true)`. Never reload during play.

- [ ] **Step 1: Write failing tests:** InstallSuggestion shows only when `!isStandalone()`, after the first win, and not if dismissed (flag via kv). Its copy includes "starts fresh". `requestPersist` is called once on first profile creation and tolerates `navigator.storage` being undefined. `onNeedRefresh` doesn't call `location.reload`.
- [ ] **Step 2:** Run. Expected FAIL.
- [ ] **Step 3:** Implement. Icons: generate 192/512/apple-touch PNGs from a simple SVG (a cat face on a cozy background) with a one-off `sharp` script, and commit the PNGs.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected PASS, and `dist/sw.js` lists the three chunk and the fallback JSON.
- [ ] **Step 5:** Commit `feat(platform): offline service worker, persist request, install suggestion`.

---

### Task 16: Deploy config, E2E and visual checks

**Files:**
- Create: `public/_headers`, `public/_redirects`, `tests/e2e/{helpers.ts,flow.spec.ts,offline.spec.ts,resume.spec.ts,themes.spec.ts,visual.spec.ts}`, `README.md`

**Interfaces:**
- Consumes: `generatePuzzle` (E2E imports it in Node to know the solution for `?seed=`).
- `_headers` for `/*`: `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`, plus `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. `/sw.js` additionally gets `Cache-Control: no-cache`. `_redirects`: `/* /index.html 200`.

- [ ] **Step 1: Write the E2E specs** (they run against `preview`, which serves `public/_headers` only on Pages, so also assert the CSP meta-free build has no inline scripts by grepping `dist/index.html` for `<script>` without `src`):
  - flow: create profile "Luna" → hub → Easy with `?seed=1234` → drag-mark a row → double-tap a wrong cell (red X, hearts 4) → double-tap all solution cells → win overlay → back to hub, profile score > 0.
  - lose: with an Expert-unlocked fixture save (seeded into localStorage), make 2 wrong guesses → "Out of hearts!" → New puzzle → the board's region layout differs.
  - resume: mark 3 X's and find 1 animal, reload → identical marks, lives and score (Review Focus 5).
  - offline: load, wait for `navigator.serviceWorker.ready`, `context.setOffline(true)`, reload → create a profile and win Easy seed 1234 (Review Focus 4).
  - update: build A is active mid-puzzle, a new SW waits → no reload happens while playing. Reopening the page activates the new version.
  - themes: switching the profile theme changes the `data-theme` attribute and the region colors.
  - visual: screenshots of profiles, hub and game (cozy/candy/night) at widths 320, 375, 768, 1024 and 1440. At 1440 the content is ≤ 1024px wide and centered. Nothing overflows horizontally at any width.
- [ ] **Step 2:** Run `npm run test:e2e`. Fix the app until everything passes (tests change only if they're wrong).
- [ ] **Step 3:** README: dev commands, test commands, Cloudflare Pages setup (build `npm run build`, output `dist`, Node 24, custom domain `games.mitchell.io`), and how the offline/update behavior works.
- [ ] **Step 4:** Run the full gate: `npm run lint && npm run typecheck && npm test -- --coverage && npm run test:e2e && npm run build`. Expected: all pass, coverage ≥ 80% overall and ≥ 90% for `src/games/hide-seek/engine`.
- [ ] **Step 5:** Commit `test: e2e flows, offline, resume, visual; deploy headers and README`.
