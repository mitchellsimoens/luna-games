# Block Party design

A block-fitting game for Luna, who plays *Wood Block* a lot. Agreed with Mitchell on 2026-12-24.

**Goals:** a fun, slightly challenging endless game; three.js with micro-animations; the hub's existing themes; a best score per profile and a leaderboard for the device. **Not goals:** rotating blocks, timers, anything online.

## The rules

- A square board, partly filled at the start. Three blocks wait in the tray. Drag one onto the board; it lands on empty squares only.
- Full rows and columns clear, both at once if both are full. After all three are placed, three new ones come.
- The round ends when none of the waiting blocks fits anywhere. Blocks cannot be turned: choosing where each goes is the challenge.
- **Points:** 1 per square placed, plus 10 × lines × multiplier. The multiplier is the lines cleared at once, plus the clearing moves in a row before this one (counting at most 5 of those).
- A round never starts stuck: the first few threes always fit in some order, each in at least five places.

| Level | Board | Filled | Blocks |
| --- | --- | --- | --- |
| Easy | 8×8 | a little | small; the three always fit in some order |
| Medium | 8×8 | about a third | mixed; at least one of the three fits |
| Hard | 8×8 | almost half | bigger and more awkward; at least one of the three fits |
| Expert | 7×7 | two fifths | any, no help |

A scripted player tunes this; `engine/game.test.ts` keeps the slope.

## Decisions

- **Looks follow the player's theme** instead of a picker of their own: Cozy is painted wooden blocks that tumble away, Candy is glossy sweets that pop, Night is glowing crystals that shatter.
- **The leaderboard stores nothing.** It reads each profile's own save, per level. Deleting a profile removes it.
- **The best score is saved as it happens,** so leaving a round, or starting another, never loses it. Stars are paid once, when a round ends, after it has left the save.
- **A dragged block floats above the finger,** less so near the bottom of the screen, so the lowest row stays in reach. It snaps to the nearest place it fits, less than a square away.
- **Tap a block, then tap a square** works too: for small hands, keyboards, screen readers and devices without WebGL, through an HTML board.

## Approaches

1. **three.js (chosen):** blocks really tumble, pop and shatter. Dragging needs care on a real iPad.
2. HTML and CSS: simpler dragging, flatter clearing.

## Shape of the code

`src/games/block-party`: `engine/` (pure, seeded), `content/looks.ts` (a look per theme), `scene/` (draws, decides nothing), `ui/`, `save.ts`. The camera, canvas, motion and random numbers moved from Splash Fleet to `src/platform/three` and `src/platform/play`, because a game may not import another game.
