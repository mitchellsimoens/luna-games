# Parking Muddle design

Our Rush Hour for Luna: a cat's car is stuck in a full parking lot. Slide the others out of the way and drive out. Mitchell, 2026-12-24: "Rush Hour sounds good", solvable puzzles that get harder; built unattended, like the games before it: three.js, micro-animations, the hub's themes.

**Goals:** 120 puzzles that can all be solved; a clear slope; no way to lose. **Not goals:** timers, online play, a puzzle editor.

## The rules

- 6×6 squares. Cars are 2 or 3 long and only drive forwards and back. The cat's car leaves on the right of the third row.
- A move is one car, however far it drives. Driving the same car again right away is still the same move, and driving it back takes the move away.

| Level | Puzzles | Fewest moves |
| --- | --- | --- |
| Easy | 30 | 3 to 7 |
| Medium | 30 | 8 to 13 |
| Hard | 30 | 14 to 21 |
| Expert | 30 | 22 to 30 |

- **Three stars** for the fewest moves plus a quarter, **two** for up to twice as many, **one** for getting out at all. A hint costs the third star.
- Undo, start over and hints are always there. A hint shows the next car of a shortest way out, from wherever the cars are now.

## Decisions

- **The puzzles are made beforehand** by `npm run gen:lots` and checked by tests: each is solved, and its fewest moves are proven by trying everything.
- **All puzzles are open.** The game offers the first unsolved one; a child who is stuck can go to another.
- **The leaderboard counts stars** at each level, from every profile's own save.
- **Hub stars are paid for new stars only,** so solving an easy puzzle again and again earns nothing: 5, 10, 20 or 30 for each.
- **A round is saved as its list of moves,** so undo works after a reload and a damaged save cannot hold an impossible lot.
- **Looks follow the player's theme:** Cozy is wooden toys on a wooden tray, Candy is shiny sweets, Night is cars with their lights on.
- Drag a car, or tap it and use the arrows. An HTML lot underneath serves the keyboard, screen readers and devices without WebGL.
- **One round at a time.** Picking the waiting puzzle goes on with it; the start screen says that another one ends it.
- **No two cars in a lot share a colour and a shape,** so "try the blue bus" can only mean one.

## Shape of the code

`src/games/parking-muddle`: `engine/` (rules and solver; pure), `content/` (puzzles, looks), `scene/` (draws, decides nothing), `ui/`, `save.ts`.
