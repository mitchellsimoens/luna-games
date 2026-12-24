# Splash Fleet: design

2026-12-24. Built unattended, so every choice below is Claude's unless it says "asked for".

## What and why

A Battleship-like game for Luna. **Asked for:** play against a computer with difficulty levels, three.js, several themes, micro-animations, freedom to change ships and board size. **Later, not now:** playing against another person.

Not a goal: war. Nothing is sunk; hidden friends are *found*. Losing is gentle and still earns stars.

## The game

- You hide a fleet; so does an animal opponent. Take turns throwing at one square of the other's board. First to find everything wins. You go first.
- Pieces are not all straight: 2, 3 and 4 in a line, an L of 3, a 2×2 block, and 5 in a line on the biggest board.
- Pieces never touch, not even at corners (the rule Luna knows from Hide & Seek). So when a piece is found, the squares around it are marked empty for free.
- **Big Splash:** when one of *your* friends is found, it leaves you one Big Splash (a plus of 5 squares). The side that is behind gets help. Both sides have the rule.

| Level | Opponent | Board | Pieces | How it thinks |
| --- | --- | --- | --- | --- |
| Easy | Pip the frog | 6×6 | 3 | guesses; often forgets to follow up a hit |
| Medium | Waddles the penguin | 8×8 | 4 | guesses, then always looks next to a hit |
| Hard | Rusty the fox | 9×9 | 5 | counts where pieces can still fit, but half its searching is guesses |
| Expert | Professor Hoot the owl | 10×10 | 6 | nearly always the likeliest square, and uses Big Splashes |

Tuned with a scripted player who simply looks next to every hit: it wins about 9 in 10 on Easy, 3 in 4 on Medium, half on Hard and 1 in 10 on Expert. `match.test.ts` keeps the slope.

Worlds (look and names only, same rules): **Mermaid Lagoon**, **Candy Kingdom**, **Starry Space**.

## Approaches considered

1. **One canvas, both boards always visible (chosen).** Your board is small, theirs is large. No camera trips between turns, so rounds are quick.
2. Camera flies between two full-size boards. Prettier once, tiring after forty turns.
3. HTML board with 3D only for celebrations, as in Hide & Seek. Lightest, but three.js was asked for.

## Shape of the code (`src/games/splash-fleet`)

- `engine/`: rules and opponents. Pure, seeded, no browser (ESLint checks). An opponent sees a `View` (marks and what is left), never the pieces.
- `content/`: worlds and opponents as data.
- `scene/`: three.js through react-three-fiber. Only draws; it decides nothing.
- `ui/`: screens, turn timing, and `FlatBoard`, an HTML grid. The grid gives keyboard and screen-reader play over the 3D picture, and *is* the board where WebGL is missing.
- `save.ts`: the match is saved after every throw. A finished match is cleared before stars are paid, so a reload cannot pay twice.

Reduced motion: no flying, bobbing or confetti; results just appear.

## Later: playing against a person

What is ready: moves are tiny (`{ cell, big }`), the rules are deterministic, and one side only ever needs the other's `View`.

| Option | What it takes | Trade-off |
| --- | --- | --- |
| **Room on a Durable Object over WebSocket (recommended)** | The first Worker script: `main`, an assets binding, and one Durable Object class in `wrangler.jsonc`. The room holds both fleets and answers throws. | Works on every network, nobody can peek, reconnecting is easy. Needs our server while playing. |
| WebRTC, truly peer-to-peer | *Still* a Worker to introduce the two devices, plus a TURN relay for networks that block direct links. | Little server traffic, but more moving parts, and each device must be trusted (or prove its fleet with a hash at the end). |
| Two players, one device | Nothing online: a "pass the iPad" screen between turns. | Smallest step, works offline; good first try. |

For either online option: join by a short picture code, no chat (fixed emoji only), no names sent, rooms expire. The CSP's `connect-src 'self'` should cover a same-origin `wss:`, but check on the oldest Safari we care about. Offline play against the computer stays as it is.
