# Block Party Implementation Plan

**Goal:** the game in `docs/superpowers/specs/2026-12-24-block-party-design.md`, live in the hub.

**Architecture:** a pure engine; a React hook holds the round; a three.js scene draws it and reports drags; an HTML board does the same without 3D.

**Tech Stack:** what the repo has. No new packages.

## Review Focus

- A finger taken away by the system mid-drag: the block goes back to the tray.
- A reload mid-round, or after the last move: same round, stars never paid twice.
- A damaged save: the round is dropped, best scores stay.
- A phone on its side: the lowest row can still be reached.
- Two profiles with the same score, or only one profile: the leaderboard still reads well.

## Tasks

- [x] 1. Shared helpers to `platform/three` and `platform/play`; Splash Fleet unchanged (its unit and e2e tests).
- [x] 2. `engine/shapes.ts`, `engine/game.ts`: `newGame(level, seed)`, `place(game, slot, x, y)`, `fits`, `spots`, `preview`. Tests for every rule and the difficulty slope.
- [x] 3. `save.ts` and `platform/play/Leaderboard.tsx`. Tests for damage, best scores, ranking.
- [x] 4. `ui/`: start, play and end, played through the HTML board in jsdom.
- [x] 5. `scene/`: board, blocks, tray, drag, clearing per theme. Layout tests.
- [x] 6. Hub card, README, `tests/e2e/blocks.spec.ts`, hub baselines, independent review, full checks, merge.
