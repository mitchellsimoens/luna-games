# Paw Solitaire design

The classic solitaire (Klondike) for Luna, with animals on the cards. Built like the games before it: three.js, micro-animations, the hub's themes.

**Goals:** a card game that a child can start alone; no hopeless deals; pictures to choose from. **Not goals:** timers, betting scores, other solitaires, online play.

## The rules

- Seven columns, going down, red on black and black on red. Only kings go to empty places. Homes go from ace to king.

| Level | Turns | Columns | Through the pack | A casual player wins |
| --- | --- | --- | --- | --- |
| Easy | 1 card | all face up | as often as you like | at least 10 of 12 tries |
| Medium | 1 card | face down | as often as you like | 5 to 10 |
| Hard | 3 cards | face down | as often as you like | 2 to 6 |
| Expert | 3 cards | face down | 3 times | whatever, but it can be won |

- **Points:** 10 for a card at home; at the end 2 for every move under 300. A hint costs 20. The leaderboard shows the most points of a won round at each level.
- **Stars:** winning is the hard part, so only hints cost stars: none is three stars, up to three is two. Undo is free, but still counts as a move.

## Decisions

- **Every deal can be won.** `npm run gen:deals` keeps deals that the solver wins, and sorts them by how often a scripted casual player wins. A single round can still be lost by playing it badly, so undo has no limit.
- **A hint comes from the same solver,** from where the player is now. It leads to a win. When none is found, the game says so for free, and suggests undoing.
- **Tap or drag.** A tapped card goes home, or else to the next column that takes it; tapping again moves it on. So everything can be done with taps, and with the keyboard. While dragging, all places that fit light up.
- **Decks:** Paws, Sea, Sweets, Space. A picture for each suit, royals that grow from jack to king, and a back. The rank and the suit stay in the corners, or covered cards could not be read. Themes choose the table, the paper and the inks; decks choose the pictures.
- **A round is saved as its deal and its moves.** Undo replays all moves but the last.
- **Cards are always readable:** the camera looks almost straight down, long columns move closer together, and on wide screens the pack and the homes stand beside the columns.
- An HTML table underneath serves the keyboard, screen readers and devices without WebGL.

## Shape of the code

`src/games/paw-solitaire`: `engine/` (rules, solver, scripted player; pure), `content/` (deals, decks, looks), `scene/` (draws, decides nothing; `paint.ts` paints all cards of a deck on one sheet), `ui/`, `save.ts`. The deck chooser is `src/platform/play/StylePicker.tsx`, for other games too.
