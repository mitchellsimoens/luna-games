# Treasure Shells design

Our Memory for Luna, who likes memory games: find the pairs hidden in shells on a beach. Now and then a crab swaps two of them. Built like the games before it: three.js, micro-animations, the hub's themes.

**Goals:** a memory game with a twist that is fair; a clear slope; no way to lose. **Not goals:** timers, playing against somebody, online play.

## The rules

- Open two shells. The same treasure stays open; two different ones close again. That is one turn.
- After some turns without a pair the crab comes and swaps two closed shells, in plain sight. At least one of them has been opened before, or the swap would mean nothing. The header counts down to it. It leaves the last four shells alone.

| Level | Shells | The crab comes after | Swaps shells | Three stars | Two stars |
| --- | --- | --- | --- | --- | --- |
| Easy | 4×3 | 4 misses | next to each other | 11 turns | 16 |
| Medium | 4×4 | 3 | next to each other | 15 | 23 |
| Hard | 5×4 | 3 | up to 2 apart | 20 | 32 |
| Expert | 6×5 | 2 | anywhere | 33 | 55 |

- **Points:** 10 for a pair, and 5 more for every pair in a row, up to 30. The leaderboard shows the most points at each level.
- **Peek:** once in a round all shells open for a moment. It costs the third star and 20 points.

## Decisions

- **Star limits were measured.** `engine/player.ts` plays with a good or a bad memory; the tests keep the levels in order.
- **All shells look the same.** With different shells you could follow the crab without remembering anything.
- **The crab's swap is always shown:** the shells travel in an arc. With reduced motion they change places at once, both are held up and ringed until the next shell is opened, and the text says so. The visit waits while a dialog or another app covers the shells, and is shown again when the round was left in the middle of it. Screen readers hear which squares.
- **The player waits for the crab, and for nothing else.** After a miss the next tap closes the shells early.
- **A round is saved as its seed and the squares that were picked,** so the crab does the same after a reload.
- **Looks follow the player's theme:** Cozy is a warm beach, Candy is a sugar beach, Night is moonlit with glowing shells.
- An HTML board underneath serves the keyboard, screen readers and devices without WebGL.

## Shape of the code

`src/games/treasure-shells`: `engine/` (rules, levels, scripted player; pure), `content/` (treasures, looks), `scene/` (draws, decides nothing), `ui/`, `save.ts`.
