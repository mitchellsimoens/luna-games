# Luna's Feedback + Building Sections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Luna's quick fixes, then let each business grow by whole sections joined at doorways.

**Architecture:** Section floor plans are pack data. `buildGrid` composes open sections into one grid, so navigation, saves and rendering keep one coordinate system. New customer behaviour is a few optional pack fields. Games only supply data and props.

**Tech Stack:** TypeScript 6 strict, zod 4, three.js 0.187, React 19, Vitest 5, Playwright 1.66.

**Spec:** `docs/superpowers/specs/2026-12-22-building-sections-design.md`

## Global Constraints

- Branch `feat/building-sections`. Local commits only. **Never push or merge.**
- Nothing under `src/engines` may name a particular business; `neutral.test.ts` and `eslint.config.js` enforce this. `src/games/X` never imports `src/games/Y`.
- `core`, `content` and `systems` use no DOM, `Date`, `Math.random` or three.js. Positions and money are integers.
- Never rename or remove a saved id: facility, task, item, archetype, role, upgrade, queue, zone, goal or stage. New stages go at the **end** of an archetype's list.
- **`worldSchema` does not change.** No new field on `World`, `Visit`, `Actor`, `Task` or `FacilityState`: an old cached copy of the site would hide such a save where it cannot be brought back. New state goes in the existing `counters`, under a documented key, removed when no longer needed.
- Save files in `tests/fixtures/saves/` are never regenerated or edited after Task 1.
- Player-facing text: short plain sentences a 10-year-old can read. Icons have a text label or accessible name.
- Files stay under 400 lines, functions under 50. Coverage at least 90% for `core`, `content`, `systems`; 80% overall.
- Test first. Each task ends with `npm run lint`, `npm run typecheck` and the full `npx vitest run` passing, then one conventional commit ending `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. A save made mid-visit on the live site loads and every customer finishes (Task 1, re-run by every later task).
2. A save where someone stands where new furniture now is: they move to free floor (Task 2).
3. Sections bought in an unusual order: every open work spot is reachable (Task 4).
4. The restaurant opens while guests are already staying: they may eat, and none gets stuck (Task 8).
5. A car gives up while its drink is being made or carried: the drink is discarded and the lane moves on (Task 9).

---

### Task 1: Record live saves

**Files:**
- Create: `scripts/record-saves.ts`, `tests/fixtures/saves/*.json`, `src/games/harbor-house/pack/saves.test.ts`, `src/games/corner-cafe/pack/saves.test.ts`

**Interfaces:**
- Produces: `tests/fixtures/saves/<game>-<name>.json`, each `{ stages: Record<archetypeId, stageId[]>, world: World }`.

- [ ] **Step 1:** Write the script. For each game use `soak` with its `samplePlan`. Save worlds at ticks 300, 2400, 7200 and 16800 (seed 1), plus one at tick 4000 with seed 2 and `arrivals.everyTicks: 60` (name `busy`), and one at the first tick after 6000 where a `task` stage is active and the player carries something (name `mid-visit`).
- [ ] **Step 2:** Run it once with `npx tsx scripts/record-saves.ts`; it refuses to overwrite existing files.
- [ ] **Step 3:** Write the tests, one case per file:

```ts
const world = parseWorld(saved.world, pack)          // does not throw
expect(world.wallet).toBe(saved.world.wallet)
for (const [id, stages] of Object.entries(saved.stages))
  expect(pack.archetypes.find((a) => a.id === id)!.stages.slice(0, stages.length).map((s) => s.id)).toEqual(stages)
// Then 12_000 ticks (10 minutes) with nextCommands({ shoppingList: [], works: true }), checkInvariants empty every tick,
// and every visit id present in the save has left by the end.
```

- [ ] **Step 4:** Run both; expected PASS on unchanged packs. Commit `test: record live saves so later changes cannot break them`.

### Task 2: Put things back, and bring back set-aside saves (engine)

**Files:**
- Modify: `content/schema.ts`, `content/validate.ts`, `core/types.ts`, `systems/staff.ts`, `systems/setup.ts`, `systems/sim.ts`, `systems/testPack.ts`, `client/saveSession.ts`; the two games' `*Screen.tsx`, which supply the `SaveStore`; `src/platform/storage/slotStore.ts` if it cannot read a set-aside copy yet
- Test: `systems/work.test.ts`, `systems/sim.test.ts`, `content/content.test.ts`, `client/saving.test.ts` (all under `src/engines/business-sim/`)

**Interfaces:**
- Produces: facility field `takesBack: string[]` (default `[]`); event `{ type: 'putBack'; item: string; qty: number }`; counter `putBack`; `moveOutOfWalls(world: World, pack: Pack): World` in `setup.ts`, called by `parseWorld` after `addMissingContent`; `SaveStore.loadAside(): unknown`.

- [ ] **Step 1:** Failing tests:
  - player stopped at a `takesBack` facility with 2 of the item: carries 0, one `putBack` event with `qty: 2`, counter is 2;
  - player steering past it: still carries 2;
  - player with an owned task: still carries 2;
  - items not listed stay in hand;
  - steering past a `prefill` shelf with no open job: picks up nothing; with one open job needing 1: picks up 1; stopped there: fills to the carry limit;
  - a pack whose `takesBack` lists an unknown item, or one with no endless supply, is refused by name;
  - on `open()`, a set-aside save that this version can use and whose `tick` is greater than the main save's becomes the game, and the main save becomes the set-aside copy; one that is unusable or has a lower or equal `tick` is left alone; deleting a profile still deletes its set-aside copy;
  - a save with an actor inside a solid loads with that actor on the nearest walkable tile and `step` and `dest` cleared; an unaffected save is unchanged.
- [ ] **Step 2:** Run them; expected FAIL.
- [ ] **Step 3:** Implement. "Stopped" means `steer` is zero and the player owns no task. Nearest tile: smallest squared distance, ties by lowest tile index, and it must be reachable from the entrance.
- [ ] **Step 4:** Tests pass. Commit `feat(engine): put endless items back and rescue people from new furniture`.

### Task 3: Hamper, cashier, waitress and goals

**Files:**
- Modify: `src/games/harbor-house/pack/{pack,map}.ts`, `scene/kit.ts`; `src/games/corner-cafe/pack/{pack,upgrades}.ts`; both `pack.test.ts`; café `scene/kit.ts` for the new staff look; engine client event text if `putBack` needs a message

**Interfaces:**
- Consumes: `takesBack`, `putBack`.
- Produces: facility `hamper` (label `Hamper`, `takesBack: ['linen']`), café role and upgrade `cashier`.

- [ ] **Step 1:** Failing tests: hamper work spot is at least 3 tiles from the closet's; stopping at the hamper with sheets leaves none; café `cashier` role has skills `['counter']`; `barista`, `cashier` and `server` upgrades require only one finished visit; `server` role and upgrade labels contain `Waitress`/`waitress`; a café with all three hired and an idle player serves at least 10 customers in 5 minutes; goal ids that existed before are all still present.
- [ ] **Step 2:** Implement. Hamper stands in the hall by the rooms and blocks no doorway. A tip teaches it: `Too many sheets? Stop at the hamper to put them back.` (counter `putBack`, until 1), placed after the existing tips. Hotel goals added: `happy100`. Café goals added: `hireCashier`, `hireWaitress`, `team` (counter `hired`, target 3), `happy100`, `happy200`.
- [ ] **Step 3:** Replace the "every goal is done in 12 minutes" expectations with: every goal's counter can be reached by the sample plan within 40 minutes, for one seed.
- [ ] **Step 4:** `npm run sim` for both games, 8 seeds, 14 minutes. Script's median first hire is between 2 and 4 minutes; lost under 5% of finished visits. Put the table in the report.
- [ ] **Step 5:** All checks and existing `business.spec.ts` pass. Commit `feat: hamper, cashier, waitress and more goals`.

### Task 4: Sections that join at doorways (engine)

**Files:**
- Create: `content/sections.ts`, `content/sections.test.ts`
- Modify: `content/{schema,validate,packGrid}.ts`, `systems/testPack.ts`, `render/stage.ts` (only enough to keep drawing), `src/games/harbor-house/pack/map.ts`

**Interfaces:**
- Produces, in the pack: `map.doors: Door[]` for the main section and `map.sections: Section[]`, replacing `map.zones`.

```ts
type Door = { id: string; tiles: Tile[] }            // 1 or 2 touching wall tiles, in the section's own coordinates
type Section = { id: string; label: string; icon: string; at: Tile; rows: string[]; doors: Door[]; decor: Decor[] }
```

- Produces, in `sections.ts`:

```ts
export const MAIN = 'main'
export type PlanTile = { x: number; y: number; char: string; sections: string[] }
export function planTiles(pack: Pack): PlanTile[]                                    // world coordinates, shared walls merged
export function openDoors(pack: Pack, open: readonly string[]): Tile[]               // both sides open
export function closedDoors(pack: Pack, open: readonly string[]): Tile[]             // on an open section, not usable yet
export function neighbours(pack: Pack, sectionId: string): string[]
export function sectionAt(pack: Pack, t: Tile): string | null                        // for hiding furniture in closed sections
export function mapSize(pack: Pack): { width: number; height: number }
```

- `World.zones` keeps its name and holds open extra sections. Effect `openZone` keeps its name.

- [ ] **Step 1:** Failing tests with a neutral three-section pack: doors meet when both sections list the same world tile, and that tile is wall in both; closed door is not walkable, open door is; closed section floor is not walkable; overlap on anything but shared wall is refused; a section with no door to one bought before it is refused; a door with nothing attached is accepted and reported by `closedDoors`; a section no upgrade opens is refused; a spot blocked only in one unusual ownership combination is refused, naming the combination.
- [ ] **Step 2:** Implement. For the combination check, enumerate every set of section-opening upgrades that is closed under `requires.upgrades`. Refuse more than 8 extra sections.
- [ ] **Step 3:** Convert the garden wing, id `wing`. Walkable tiles must be identical before and after, with the wing closed and open: record both grids from the old code first and assert equality.
- [ ] **Step 4:** All saves tests pass. Commit `feat(engine): building sections joined at doorways`.

### Task 5: Watching the building grow (render and client)

**Files:**
- Modify: `render/{stage,facilities,view,kit}.ts`, `client/panels.tsx`, `client/business-game.css`, both games' `scene/kit.ts`
- Test: `client/BusinessGame.test.tsx`, `tests/e2e/business.spec.ts`

**Interfaces:**
- Produces: `SceneKit.ground: string` and `SceneKit.door: string`; `upgradeGroup(pack, upgrade): 'build' | 'other'` (`build` when it has an `openZone` effect).

- [ ] **Step 1:** Failing component test: Upgrades shows a `Build` heading first with the section upgrades under it, then `More upgrades`.
- [ ] **Step 2:** Implement drawing: closed sections are plain ground with no walls, furniture or lock signs; closed doors on open sections look like a closed door; a sign with icon, name and price stands just past the door once a neighbour is open; on buying, floor, walls and furniture rise over 1 second, or appear at once with reduced motion. Loading a save never replays it. Floor and walls stay instanced.
- [ ] **Step 3:** Browser test on phone and desktop: from a prepared save, buy the garden wing, then use a Go button for a job inside and see it finish.
- [ ] **Step 4:** Look at screenshots at 320, 768 and 1440 wide, before and after buying, and describe them in the report. Commit `feat(engine): sections appear when bought`.

### Task 6: East rooms and bigger dining room

**Files:**
- Modify: hotel `pack/{map,pack,upgrades}.ts`; café `pack/{map,pack,upgrades}.ts`; both `pack.test.ts`; `scene/kit.ts` as needed

**Interfaces:**
- Produces: hotel section and upgrade `east` (requires `wing`), rooms `room6` (opens with it), `room7`, `room8`; café section and upgrade `dining`, tables `table5` to `table8`. Goals `east` and `dining`.

- [ ] **Step 1:** Failing tests: guests sleep in room 6 after buying `east`; customers sit at table 5 after buying `dining`; each new facility is used within 10 minutes of being bought.
- [ ] **Step 2:** Implement. `east` joins the wing's far wall. `dining` joins the café's right wall below the counter line, leaving the kitchen's right wall free for Task 9.
- [ ] **Step 3:** Extend `samplePlan`, rerun the sim table for 30 minutes, tune. Commit `feat: new hotel rooms and a bigger dining room`.

### Task 7: Optional stops and customers on a lane (engine)

**Files:**
- Modify: `content/{schema,validate,packGrid}.ts`, `core/types.ts`, `systems/{visits,movement,context,setup,invariants}.ts`, `systems/testPack.ts`, `render/{actors,kit,stage}.ts`
- Test: `systems/visits.test.ts`, `systems/sim.test.ts`, `content/content.test.ts`

**Interfaces:**
- Produces:
  - choice option field `whileFree?: string` (a facility tag): offered only while an open facility with it has a free slot. A `choose` stage must keep one ungated option.
  - map character `~`: lane. Vehicles use only lane; everyone else uses only floor.
  - archetype fields `section?: string` (appears only while open), `lane?: { start: Tile; end: Tile }`, `arrivals?: { everyTicks: number; max: number }` (own clock and limit, outside `arrivals.maxCustomers`).
  - stage kind `score`: counts `visits.done`, and `visits.happy` when due, now, and refills patience. The counter `scored.<visitId>`, removed when the visit is gone, stops the end of the visit counting again. Giving up after it counts `visits.leftEarly`, not `visits.lost`.
  - queue stage field `patient?: boolean` (default `false`): patience does not run down in that line.
  - the counter `nextSpawn.<archetypeId>` holds the tick of the next own-clock arrival; missing means the section has only just opened.
  - `SceneKit.vehicles?: VehicleLook[]` with `{ body: string; trim: string }`; lane customers are drawn as vehicles facing their direction.

- [ ] **Step 1:** Failing tests: `whileFree` is never picked when all slots are taken or the section is closed; lane customers never leave lane tiles and walkers never enter them, checked every tick for 5 minutes; none appear while the section is closed; normal arrivals are the same with and without a closed-section archetype for the same seed; a lane customer who gives up drives to `end` and the next one moves up; made-to-order items owed to them are discarded; a world using every new feature still parses with an exact copy of today's `worldSchema`; a visit scored happy that later gives up leaves `visits.happy` and `visits.done` at one each and `visits.lost` at zero; nobody in a `patient` line gives up; unreachable `start`, `end`, queue or slot on the lane is refused.
- [ ] **Step 2:** Implement and pass. Commit `feat(engine): optional stops and customers on a lane`.

### Task 8: Walk-in restaurant

**Files:**
- Create: `src/games/harbor-house/pack/meals.ts`
- Modify: hotel `pack/{map,pack,upgrades}.ts`, `pack.test.ts`, `scene/kit.ts`

**Interfaces:**
- Consumes: sections, `whileFree`.
- Produces: section and upgrade `restaurant` (no `wing` needed); tables tagged `diningTable`, a stove, a serving shelf; roles and upgrades `cook` and `waiter`; goals `restaurant` and `meals10`.

- [ ] **Step 1:** Failing tests: with it closed nobody eats; with it open about half of guests with a free table eat (40 to 60% over 200 choices); a meal is cooked, carried, eaten, paid and cleared; the player alone can do every job; with cook and waiter hired it runs with an idle player; a guest who gives up on food keeps the room payment and the happy stay, and is not counted as lost; happy guests per 10 minutes do not drop after buying the restaurant; mid-stay saves loaded after buying it finish.
- [ ] **Step 2:** Implement. Existing `checkOut` gains a `goto` to new stages appended at the end: `score`, then the choice. Two dishes, both `madeToOrder`, no ingredients.
- [ ] **Step 3:** Sim table, tune. Commit `feat(harbor-house): a restaurant guests can walk into`.

### Task 9: Drive-thru

**Files:**
- Create: `src/games/corner-cafe/pack/driveThru.ts`
- Modify: café `pack/{map,pack,upgrades}.ts`, `pack.test.ts`, `scene/kit.ts`

**Interfaces:**
- Consumes: sections, lane customers.
- Produces: section and upgrade `driveThru`, facility `window` (one slot on the lane), archetype `driver`, goals `driveThru` and `cars10`.

- [ ] **Step 1:** Failing tests: cars come only once it is open; one is served while at most three wait; only the car at the window can give up; order at the window, drink made at a machine, carried to the window, paid; cashier takes window orders; waitress carries to the window; a car leaving early wastes its drink and the next moves up; walk-in arrivals do not drop.
- [ ] **Step 2:** Implement. It joins the kitchen's right wall.
- [ ] **Step 3:** Sim table, tune. Commit `feat(corner-cafe): drive-thru`.

### Task 10: Whole-game checks and docs

**Files:**
- Modify: `tests/e2e/business.spec.ts`, both `soak.test.ts`, `scripts/sim.ts` if needed, `README.md`, `docs/business-sim/decisions.md`

- [ ] **Step 1:** Soak: 100 seeds per game, rotating at least three buying orders including sections first.
- [ ] **Step 2:** Browser tests, phone and desktop: use the hamper; buy a section and walk in; serve a meal; serve a car; open a recorded save from Task 1.
- [ ] **Step 3:** Pacing: every section bought within 30 minutes of scripted play; lost under 5%. Café with everything open under 200 draw calls.
- [ ] **Step 4:** Run the whole Playwright suite. Update visual baselines only where the change is intended, after looking at each.
- [ ] **Step 5:** Docs: how to add a section, the decisions made, what was not tested. Commit `test: whole-game checks for sections` and `docs: building sections`.
