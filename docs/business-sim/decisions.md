# Business sim: decisions made during the build

Built unattended on 2026-12-22 from the [PRD](../PRDs/luna-business-sim-engine-prd.md) and the [approved design](../superpowers/specs/2026-12-22-business-sim-design.md). These are the choices made without asking, with the reason and how to undo each.

## Different from the PRD

| Choice | Why | To change it |
| --- | --- | --- |
| Saves use the existing `localStorage` repository, not IndexedDB | Writes finish even while iOS is hiding the page, and it already handles versions, damaged data, full storage and profile deletion | Give the game another `SaveStore` |
| Plain three.js, not React Three Fiber | React never re-renders per frame, and the view stays a function of snapshots | Replace `render/` |
| One distance map per destination instead of A* | Everyone going to the same place shares one map, and it doubles as the "can this be reached?" check for packs | `core/grid.ts` |
| People walk through each other | No jams in doorways, so nobody can get stuck | `systems/movement.ts` |
| Several prices and times differ from PRD §9.5 | With the PRD's numbers the hotel turned away about a third of its guests | `pack/pack.ts`, `pack/upgrades.ts` |
| Hotel starts with 40 coins, café with 10 (PRD: 120) | 120 bought the first upgrade before any work was done | same |
| Buying opens after the first customer is served | Teaches the job before the shop | `requires` in `pack/upgrades.ts` |

## Added or chosen

- **Second hires.** A receptionist and a server are included, because the engine needed no new code for them.
- **50 points per goal** on the player's total score, once ever. The receipt is written before the points, so a crash can lose a bonus but never pay it twice.
- **Restocking is free.** Nobody can run out of money and supplies together and be stuck.
- **A purchase names the level it was made from.** A double tap therefore buys once.
- **A tick changes a private copy of the world.** Snapshots given out are never changed.
- **One tab plays at a time**, with a "Play here" button in the other.
- **Panels pause the game**, so reading is never punished.
- **Both games look the same in all three themes.** Their colours belong to the business.
- **Developer panel** at `?debug`, in development builds only.

- **A save the game cannot use is set aside, not overwritten**, and the player is told. It is kept under `luna.v1.game.<game>-unreadable.<profile>`.
- **A set-aside save comes back by itself** when this version can read it and it was played longer. The other game takes its place, so both are kept. After "Start over" or opening a file, set-aside saves are kept but never come back by themselves.
- **There are two places for set-aside saves**, the second at `luna.v1.game.<game>-spare.<profile>`, so a save this version cannot read never pushes out a game it can.
- **When storage is full, nothing better is dropped to keep something worse.** In order: the playable game with the most play, the game being played, other playable games, then saves this version cannot read. A game the player continued or chose may therefore replace a save nobody can open. A new game that began by itself may not, because that save could be the player's real game from a newer version: it is played in memory, the "can't save" note shows, and "Start over" moves on.
- **When the device drops the 3D picture**, a message explains it and offers a way back to the hub.

## Found by the final review and fixed

Two independent reviewers read the branch and reported 18 problems. All were fixed. The ones a player would have noticed:

- Refilling could take stock from the very shelf being refilled, so "Refill" repeated forever. Fixing it also cut the café's lost customers from 5 to 1.
- Customers could order a pastry that had sold out.
- Tapping outside a panel, over the Back button, left the game.
- The hub card said "Play" instead of "Continue" right after a new game.

## Measured

Scripted tidy player, 8 seeds, 14 minutes of game time, medians:

| | Harbor House | Corner Café |
| --- | --- | --- |
| First hire | 2 min 19 s | 2 min 47 s |
| 50 happy customers | 10 min 45 s | 9 min 4 s |
| Customers lost | 0 | 1 |

A person is slower than the script. The PRD aims for a first hire in 3 to 6 minutes, so a real player should land inside it, but nobody has checked that yet.

Most draw calls seen in a busy scene: 91 in the hotel, 119 in the café (software rendering on a Mac).

## Not checked

- Speed, heat and touch feel on a real iPhone or iPad.
- Whether it is fun.
