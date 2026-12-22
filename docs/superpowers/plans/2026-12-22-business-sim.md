# Business Sim Implementation Plan

> **For agentic workers:** execute with superpowers:executing-plans, inline. Mitchell approved an unattended build, so there is no plan-review stop.

**Goal:** A reusable service-business engine, with Harbor House and Corner Café playable from Luna's hub.

**Architecture:** `src/engines/business-sim` is a library: pure layers (`core`, `content`, `systems`), a three.js view (`render`), and a React client (`client`). Each game is a pack plus prop builders plus thin platform wiring. Lint enforces the boundaries.

**Tech stack:** existing TypeScript 6, React 19, three 0.187, zod 4, Vitest 5, Playwright. No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-business-sim-design.md`

## Global constraints
- 20 ticks per second; at most 5 steps per frame. Positions are integers, 1000 per tile. Money is an integer.
- No game, hotel or café words in the engine. No game imports another game.
- `core`, `content`, `systems`: no DOM, `Date`, `performance`, `Math.random`, three or React.
- Local commits only. Never push. Never edit an existing test except import paths and hub expectations caused by new games.

## Review focus (each has a test in the owning task)
1. Player walks off, or a customer leaves, while someone carries a made item: nobody ends up stuck holding it (Task 4).
2. Player arrives at a task a worker has claimed but not started: the player takes it (Task 4).
3. Buy tapped twice quickly: charged once (Task 5).
4. Window loses focus with a key held: the player stops (Task 8).
5. Main save is damaged: the backup loads (Task 7).

## Core interfaces
- `World`, `Actor`, `Visit`, `Task`, `FacilityState`, `Command`, `SimEvent` in `core/types.ts`: plain JSON.
- `Pack` = `z.infer<typeof packSchema>` in `content/schema.ts`; `loadPack(raw: unknown): Pack` throws `PackError` with `problems: string[]`.
- `createSim(pack: Pack, seed: number, world?: World): Sim`; `Sim = { step(n?): SimEvent[]; enqueue(c: Command): void; snapshot(): World; restore(w: unknown): void; hash(): string }`.
- `checkInvariants(world, pack): string[]`; `parseWorld(raw, pack): World`; `quote(world, pack, upgradeId): Quote`.
- `SaveStore = { load(): unknown; save(w: World): void; loadBackup(): unknown; saveBackup(w: World): void; clear(): void }`.
- `BusinessGame` props: `{ pack, scene: SceneKit, store, lockName, seed?, onExit(), onGoal(goalId) }`.

## Tasks
- [x] **1. Boundaries.** Move `hide-seek/game/animals.ts` to `platform/avatars/animals.ts`. Add `eslint-rules/boundaries.js` with a table-driven rule and tests of bad and good imports.
- [x] **2. Core and content.** Types, RNG, hash, grid and distance fields, pack schema, semantic validation. Tests: RNG sequence, equal hash for equal state, no corner cutting, T20 bad reference, unlock cycle, unreachable anchor.
- [x] **3. Visits.** Spawn, queue, reserve, wait, settle, choose, release, patience. Tests T01, T03, T04, T12, using a neutral test pack.
- [x] **4. Work.** Claims, player and worker tasks, carrying, restock, made-to-order cleanup. Tests T02, T06, T07, T10, T11, T19, T21 and focus 1 and 2.
- [x] **5. Economy and goals.** Ledger, purchases, stats, goals, tips. Tests T05, T08, T09, focus 3.
- [x] **6. Sim, invariants, policy, runner.** Replay parity (T26), 100 seeds (T22), save mid-visit, save size, `scripts/sim.ts`.
- [x] **7. Platform services and saves.** `createSlotStore`, `bankOnce`, save session, tab lock, export and import. Tests T13, T14, T15, T27, focus 5.
- [x] **8. Render and client.** Scene view, loop, input, HUD, context loss, no-WebGL fallback. Tests T16 pause, T17, T25, focus 4.
- [x] **9. Harbor House.** Pack, props, card, registry. 100-seed run and pacing targets.
- [x] **10. Corner Café.** Pack, props, card. PRD §10 scenarios 1 to 7. Test that engine source has no pack words.
- [x] **11. E2E, screenshots, docs, full check, whole-branch review and fixes.**
