# Business Sim Engine + Harbor House + Corner Café: Design

**Date:** 2026-12-22
**Status:** Approved by Mitchell, 2026-12-22 (builder check: nothing blocking)
**Requirements source:** `docs/PRDs/luna-business-sim-engine-prd.md` (the PRD). This document says what is built now, where it lives, and where it departs from the PRD. Anything not mentioned here follows the PRD.

Decisions are marked **(Mitchell)** when he made them and **(call)** when they are Claude's proposal.

## 1. Intent

Learn how a complete active-management game is built, by building one, then prove its engine is reusable by running a second, different business on it. The games join Luna's Games, so they must also be fun and clear for a 10-year-old on an iPhone or iPad, with no ads or purchases.

## 2. Scope

**Goals: PRD milestones M0 to M3.** **(call, offered to Mitchell and not objected to)**
- M0: fixed clock, seeded RNG, commands and events, content schema, three.js graybox.
- M1: one full hotel visit: arrive, queue, check in, stay, check out, pay, restore the room.
- M2: hire a worker, upgrades, supplies, one map expansion, goals, tutorial, save and resume.
- M3: Corner Café on the same engine, with recipes, takeaway and dine-in orders, and tables.

**Non-goals now:** M4 to M6. No restroom, pool, parking, breakfast, laundry, decor, contracts, second site, offline earnings, sound, imported 3D models, cloud services or timed boosts.

**Anti-goals**
- Any game importing another game's code.
- The words hotel, room, guest, coffee or table, or any game id, in engine code.
- Changing Hide & Seek's behaviour, or risking existing profiles and saves.
- Money lost or duplicated by a reload.
- An engine that is tidy but a hotel that is not fun to play.

## 3. Approaches

| Approach | Trade-off |
|---|---|
| **A. Games in Luna's hub, engine as a separate library folder** ✅ **(Mitchell)** | Reuses profiles, offline support and hosting. Shares the site's releases. Boundaries come from lint, not package walls. |
| B. Separate app in a pnpm monorepo (the PRD's layout) | Strongest isolation, but needs a second shell, host and offline setup, and restructures a working repo. |
| C. Engine inside the hotel's folder, extracted when the café arrives | Least work first, but the café would import from the hotel, which is the mixing Mitchell ruled out. |

## 4. Code structure and boundaries

**(Mitchell)** One game's code never mixes with another's. The hub is the only place that knows about all of them.

```text
src/
  platform/                 shell: hub, profiles, storage, PWA, themes
    avatars/                NEW: animal list moved out of hide-seek
    games/registry.ts       the ONLY platform file that imports games
  engines/business-sim/     a library, not a game
    core/                   state types, clock, RNG, commands, events, hash
    content/                zod schemas and semantic validation for packs
    systems/                navigation, visits, tasks, workers, stock, economy, goals
    render/                 three.js view of snapshots
    client/                 game loop, input, HUD, save session, tab lock
    index.ts                public API for the browser
    headless.ts             public API with no DOM or three.js
  games/
    hide-seek/              unchanged apart from the animal list import
    harbor-house/           hub card, pack data, props, screen wiring
    corner-cafe/            hub card, pack data, props, screen wiring
scripts/sim.ts              headless runner
```

| Code in | May import | Must not import |
|---|---|---|
| `core`, `content`, `systems` | each other downward (`systems` → `content` → `core`), zod | three, React, DOM globals, `render`, `client`, platform, games |
| `render` | `core`, `content` types, three | React, `systems`, `client`, platform, games |
| `client` | everything in the engine, React | platform, games |
| `games/X` | the engine's `index.ts` or `headless.ts`, platform | `games/Y`, engine internals |
| `platform` | itself; games only from `registry.ts` | engines |

- ESLint enforces every row, including a ban on `window`, `document`, `Date`, `performance` and `Math.random` in `core`, `content` and `systems`. A test feeds the rules deliberately bad imports and expects them to fail, so the boundary itself is tested.
- The engine never imports the platform. Each game's `Screen` passes in what it needs: the pack, props, a save store, the profile id, and exit and score callbacks.
- **Existing leak to fix first:** `Avatar.tsx`, `ProfileEditor.tsx`, `profileRepo.ts` and `schemas.ts` import `games/hide-seek/game/animals`. That module moves to `platform/avatars`, and Hide & Seek imports it from there. Ids and stored data do not change.

## 5. Engine

**Simulation.** 20 Hz fixed step. The public surface is `createSim(pack, seed)` with `step(n)`, `enqueue(command)`, `snapshot()`, `restore()` and `hash()`. Snapshots are plain JSON and are never mutated after they are handed out. **(call)** Inside a tick, systems mutate a tick-private copy, because rebuilding every nested object per change is slower and harder to read. Positions are integers (1000 per tile) and money is an integer. System order follows PRD E-001.

**Packs.** Plain typed data validated by zod plus semantic checks: references, duplicate ids, reachability before and after each expansion, unlock cycles, terminal workflow states. A bad pack is refused with a message naming the problem.

**Visits.** A customer follows a declarative list of stages built from a small set of primitives: queue, reserve a slot, walk, labour task, timed wait, consume, produce, settle, branch by weighted choice, release. A primitive is added only when the hotel or the café needs it, and it must have an engine test using neutral names.

**Work.** The player and workers use the same tasks, claims and completion code. A claim is exclusive and has a lease. Inputs are reserved at claim and consumed at completion. Leaving a task resets its progress and frees its inputs.

**Money.** Every change goes through one ledger function with a unique id built from the visit, stage or purchase. The balance is stored; the save keeps the last 200 entries. Because stage advance and payment commit in the same tick, a reload cannot pay twice.

## 6. Client

**Rendering. (call)** Plain three.js, not React Three Fiber, although Hide & Seek uses it. The view keeps a map of entity id to object and interpolates between snapshots, so React never re-renders per frame. All props are built from primitives in code. Games supply prop builders by key; unknown keys get a labelled placeholder box. Orthographic angled camera follows the player.

**Look.** Miniature diorama. Hotel: teal, navy, warm timber, brass. Café: cream and terracotta. Engine HUD styling uses its own `--biz-*` CSS variables, set by each game. The games look the same under all three profile themes. **(call)**

**Controls.** WASD or arrows; on touch, a joystick appears where the thumb lands. Standing at a task does it automatically. The task list also has a "Go" button per task that walks the player there, which is the accessible route and works with a keyboard alone.

**HUD (portrait phone)**

```text
┌──────────────────────────┐
│ ‹ Harbor House   🪙 144 ⏸│
│ ★ Goal: 3 / 5 happy stays│
│                          │
│       [3D scene]         │
│    guest ♥ · room 🧹     │
│                          │
│ [Tasks 2] [Upgrades] [Team]
└──────────────────────────┘
```

Icons always carry a text label or accessible name. Panels pause the game. Disabled purchases say why.

**Copy.** Short, plain sentences a 10-year-old can read.

**Lifecycle.** Hidden page or lost WebGL context: pause and save; rebuild the view on return. No WebGL2: a friendly message with a way back to the hub.

## 7. Saves

**(call)** Use the existing `createGameSaveRepo` (`localStorage`), **not** the PRD's IndexedDB.
- It already handles versions, migrations, corrupt-data backup, a full-storage warning and deletion with the profile.
- Its writes are synchronous, so a save made while iOS is hiding the page finishes. An IndexedDB write may not.
- Snapshots should be well under 100 KB. A test fails if the reference load exceeds 250 KB.

Autosave every 10 seconds, after each purchase or goal, and when the page is hidden. The previous good save is kept in a second key and tried if the main one fails validation or invariants. Saves are per profile and per game.

Export downloads a JSON file. Import checks size, schema, pack id and invariants, then asks before replacing.

Two tabs: the Web Locks API allows one active tab per save. A second tab shows "Playing in another tab" with a "Play here" button; the first tab then stops saving. Where Web Locks is missing, a revision check before each save prevents silent overwrites.

## 8. The games

**Harbor House.** Starts with a desk, two rooms, a supply closet and 120 credits, using the PRD §9.5 numbers as first values. First investments: a third room, faster walking, and an attendant who restores rooms. The wing expansion opens more floor and rooms. Restoring a room uses one linen from a free, unlimited closet, carried in limited amounts, so a player can never get permanently stuck.

**Corner Café.** Counter, drink machine, pastry case, ingredient store, pickup shelf and tables. Customers choose takeaway or dine-in. Drinks consume ingredients. Used tables need clearing. One barista can be hired. It is small, but playable from the hub, with its own card.

**Hub.** Each game has its own card showing its progress. Each completed goal adds 50 to the profile's total score, once. **(call)** A per-profile record of goals already paid is kept outside the importable save and written before the score is added, so a crash can lose a bonus but an import or restore can never pay one twice.

**Tuning.** Purchases unlock after the first served customer, because the 120 starting credits would otherwise cover the first upgrade immediately. **(call)** Headless runs with a scripted player adjust the numbers toward the PRD targets: first customer served within 15 seconds, first upgrade in 1 to 3 minutes, first worker in 3 to 6. Whether it is fun still needs Mitchell and Luna.

## 9. Testing and done

- Tests first for engine behaviour. Coverage at least 90% for `core`, `content` and `systems`, 80% overall.
- PRD scenarios T01 to T22 and T25 to T27 are covered, except T05's structural change and T16's offline credit, which belong to later milestones. Each test names its scenario.
- 100 seeded runs per game, including overload, check the PRD's blocking invariants every tick.
- Playwright plays both games in Chromium at desktop and phone sizes: first customer, purchase, hire, reload mid-visit, offline reload. WebKit checks the HUD, or the fallback message if it has no WebGL.
- Existing Hide & Seek tests pass. The only edits allowed to them are import paths and hub expectations that change because there are more games.
- Screenshots are looked at, not just compared.

**Done** means the PRD's P0 exit gate and M3 gate pass, plus lint, typecheck, unit tests, E2E and build. Real-phone performance and feel are reported as not tested.

## 10. Unattended working rules

- Branch `feat/business-sim`, with a local commit per finished piece. No push and no merge, because Cloudflare builds this repo.
- No new runtime dependencies expected. Any that prove necessary are logged with a reason.
- Choices made along the way go in `docs/business-sim/decisions.md`. Claude writes all the code; nothing is left as an exercise.
- If one piece is stuck, record it, continue with what does not depend on it, and report it plainly. Never weaken a test to get past it.

## 11. Left to the builder

Exact schema fields, pathfinding details, task scoring weights, map layouts, prop shapes, prices after tuning, HUD spacing and wording.
