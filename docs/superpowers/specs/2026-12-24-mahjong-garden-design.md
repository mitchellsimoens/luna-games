# Mahjong Garden design

Mahjong Solitaire for Luna: take pairs of tiles off a pile, and flowers grow where they were. It is the matching game, not the table game for four. Built like the games before it: three.js, micro-animations, the hub's themes.

**Goals:** a calm matching game; no hopeless piles; pictures to choose from; one thing to think about beyond matching. **Not goals:** timers, real mahjong rules, online play.

## The rules

- A tile can be taken when nothing lies on it and its left or its right side is free. Two free tiles with the same picture go together. Every picture is there four times (one of them sometimes twice).

| Level | Tiles | Layers | Shapes | Stuck tiles |
| --- | --- | --- | --- | --- |
| Easy | 36–40 | 2 | Heart, Butterfly, Fish | darker |
| Medium | 66–72 | 3–4 | Cat, House, Flower | darker |
| Hard | 100–110 | 3–4 | Castle, Pyramid, Turtle | look for yourself |
| Expert | 126–140 | 4–5 | Mountain, Two hills, Volcano | look for yourself |

- **The butterfly** sits on a tile that has a partner now, and flies on after every pair. Taking its picture brings 10 points more, then 20, up to 40 in a row. Always following it is worth about three times as many points, but gets stuck more often: that is the choice in the game.
- **Points:** 10 for a pair, plus the butterfly. Undo costs 5, a hint 20, a shuffle 30. The leaderboard shows the most points of a cleared garden at each level.
- **Stars:** hints and shuffles cost them: none is three stars, up to three is two. Undo is free of that.

## Decisions

- **Boards are dealt backwards:** the full pile is cleared two free tiles at a time, and each two get the same picture. So there is always a way. Playing badly can still end without a pair; then you shuffle or undo. A shuffle is dealt the same way. When the last tiles lie on top of each other no pictures would help, and the game says so.
- **Eight by nine tiles at most,** so that a tile stays big enough for a finger on a phone. The classic turtle is fifteen wide.
- **Tile sets:** Critters, Garden, Treats, Toys, with 36 pictures each and their own colour of tile. Themes choose the garden and what grows: flowers, lollipops or stars.
- **A hint follows a way to the end** when a search finds one; if not it still shows a pair, and says that it may not be enough.
- **A round is saved as its seed and its pairs;** undo replays all but the last. It also remembers when the last hint was paid, so the same hint never costs twice.
- An HTML board underneath serves the keyboard, screen readers and devices without WebGL. The arrows visit only tiles that can be taken.

## Shape of the code

`src/games/mahjong-garden`: `engine/` (shapes, dealing, rules, search; pure), `content/` (tile sets, looks), `scene/` (draws, decides nothing), `ui/`, `save.ts`. Pictures are painted on one sheet with `src/platform/three/sheet.ts`, which Paw Solitaire uses too.
