# Cat Stack design

Our Connect Four for Luna: cats drop into a tall frame, and four in a row win. Mitchell asked for it on 2026-12-24 ("Connect four is always a classic"), to be built like Block Party: three.js, micro-animations, the hub's themes.

**Goals:** a quick match that a child understands at once; four opponents from gentle to very clever; cats that feel alive. **Not goals (now):** online play, two players on one device, other board sizes.

## The rules

- 7 columns, 6 rows. You and the opponent take turns; a cat falls to the lowest free place of its column.
- Four cats of one side in a row win: across, up or slanting. A full board without four is a draw.
- You begin the first match at a level; after that the beginner alternates.

| Level | Opponent | How it plays |
| --- | --- | --- |
| Easy | Pip 🐸 | sees its own four, often wanders off; your cats and Pip's warn you when four is near |
| Medium | Waddles 🐧 | wins and blocks, looks no further, sometimes slips |
| Hard | Rusty 🦊 | looks a few turns ahead, rarely slips |
| Expert | Professor Hoot 🦉 | looks many turns ahead, never slips |

Scripted matches in `engine/ai.test.ts` keep each opponent stronger than the one before, and Easy winnable for a player who only blocks and wins.

## Decisions

- **A match is saved as the list of columns played.** Everything else follows from it, so a damaged save cannot hold an impossible board, and online play would only have to send one number per turn.
- **Looks follow the player's theme:** Cozy is knitted cats in a wooden frame, Candy is gummy cats in a pink one, Night is moonlit cats in a purple one.
- **The two sides differ by more than colour:** the opponent's cats have a dark mask and folded ears.
- **Aim, then let go.** A cat hovers over the column under the finger and drops when the finger lifts. A touch the system cancels drops nothing.
- **The leaderboard counts wins** at each level, from every profile's own save.
- **Stars:** 25, 50, 100 or 150 for a win, 10 for finishing any match. Paid after the match has left the save.
- The friends' names and faces are shared with Splash Fleet (`src/platform/play/friends.ts`).
- An HTML board underneath serves the keyboard, screen readers and devices without WebGL.

## Shape of the code

`src/games/cat-stack`: `engine/` (rules and opponents; pure, seeded), `content/`, `scene/` (draws, decides nothing), `ui/`, `save.ts`.
