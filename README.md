# Luna's Games

A kid-friendly, offline-first web app of small puzzle games. The first game is **Hide & Seek Cats**: hide one animal in every row, column and colour, with no two touching.

It is a plain website. Nothing has to be installed: it works in a Safari tab, and works offline after one visit. Adding it to the Home Screen is optional.

Stack: Vite, React 19, TypeScript (strict), Vitest, Playwright, `vite-plugin-pwa` (Workbox). Design spec: `docs/superpowers/specs/2026-12-20-luna-games-design.md`.

## Develop

Needs Node 24.

```bash
npm install
npm run dev          # Vite dev server (no service worker in dev)
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ locally, including the service worker
npm run bench        # puzzle generation timing
npm run gen:fallback # regenerate the bundled fallback puzzles
npm run gen:lots     # regenerate the parking lots of Parking Muddle
```

`?seed=1234` on the URL fixes the first puzzle (used by the E2E tests).

## Games and where their code lives

| Folder | What it is |
| --- | --- |
| `src/platform` | the hub, profiles, storage, themes and offline support. Only `games/registry.ts` knows which games exist |
| `src/games/<game>` | one game each. A game never imports another game |
| `src/games/splash-fleet` | a hidden-fleet game against four computer opponents. `engine/` is pure rules, `scene/` only draws, `ui/FlatBoard` is the board for keyboards, screen readers and devices without WebGL. Design, and what playing against a person would take: [`docs/superpowers/specs/2026-12-24-splash-fleet-design.md`](docs/superpowers/specs/2026-12-24-splash-fleet-design.md) |
| `src/games/block-party` | an endless block-fitting game that follows the player's theme. A scripted player in `engine/player.ts` tunes the levels. Design: [`docs/superpowers/specs/2026-12-24-block-party-design.md`](docs/superpowers/specs/2026-12-24-block-party-design.md) |
| `src/games/cat-stack` | Connect Four with cats, against four opponents. A match is saved as the list of columns played. Scripted matches in `engine/ai.test.ts` keep the opponents in order. Design: [`docs/superpowers/specs/2026-12-24-cat-stack-design.md`](docs/superpowers/specs/2026-12-24-cat-stack-design.md) |
| `src/games/parking-muddle` | Rush Hour with a cat at the wheel: 120 lots made by `scripts/generate-lots.ts`. A round is saved as the list of moves. `engine/round.test.ts` solves every lot and proves its fewest moves. Design: [`docs/superpowers/specs/2026-12-24-parking-muddle-design.md`](docs/superpowers/specs/2026-12-24-parking-muddle-design.md) |
| `src/games/treasure-shells` | Memory on a beach, with a crab that swaps shells. A round is saved as its seed and the squares picked. The scripted players in `engine/player.ts` keep the levels and star limits in order. Design: [`docs/superpowers/specs/2026-12-24-treasure-shells-design.md`](docs/superpowers/specs/2026-12-24-treasure-shells-design.md) |
| `src/games/paw-solitaire` | Klondike solitaire with four decks of pictures. Every deal can be won: `npm run gen:deals` finds them with the solver in `engine/solve.ts`, which also gives the hints. A round is saved as its deal and its moves. Design: [`docs/superpowers/specs/2026-12-24-paw-solitaire-design.md`](docs/superpowers/specs/2026-12-24-paw-solitaire-design.md) |
| `src/games/mahjong-garden` | Mahjong Solitaire: pairs of tiles, twelve shapes, four sets of pictures, and a butterfly that offers extra points. Boards are dealt backwards, so all of them can be cleared. A round is saved as its seed and its pairs. Design: [`docs/superpowers/specs/2026-12-24-mahjong-garden-design.md`](docs/superpowers/specs/2026-12-24-mahjong-garden-design.md) |
| `src/platform/play`, `src/platform/three` | what the board games share: level cards, rules, leaderboard, an accessible grid; the 3D canvas, camera and small effects |
| `src/engines/business-sim` | the engine behind Harbor House and Corner Café. It knows nothing about hotels, cafés or the hub |

ESLint enforces these borders (`eslint-rules/boundaries.js`).

A business game is a pack (map, jobs, prices, goals: `pack/`), some 3D props (`scene/kit.ts`) and a hub card. To try new prices without playing for an hour, let the scripted player do it:

```bash
npm run sim -- harbor-house --seeds 8 --minutes 14   # how fast a tidy player progresses
npm run sim -- corner-cafe --idle                    # what happens if nobody works
npm run sim -- corner-cafe --order sectionsFirst     # the same shop in another buying order
```

### Make a business bigger

A building is a main floor plan plus **sections** joined at doorways. To add one:

1. Draw it in `map.sections` in the game's `pack/map.ts`, with a door on the same tiles as a door of its neighbour.
2. Add what stands in it to `facilities`, and an upgrade that opens it (`openZone`).
3. Run the tests. A pack with a mistake is refused, and the message names the tiles.

The engine draws it, sells it, saves it and checks that everybody can always get everywhere. The full steps, and how to add an optional stop (like a meal) or a lane for cars, are in [`docs/business-sim/decisions.md`](docs/business-sim/decisions.md#how-to-add-a-section). Never rename an id or add a field to a save: that file says why.

`npm run dev` and then `?debug` in the address adds a panel with 10× speed, tasks, stock and draw calls. Choices made during the build are in [`docs/business-sim/decisions.md`](docs/business-sim/decisions.md).

## Test

```bash
npm run lint
npm run typecheck
npm test                      # unit tests (Vitest)
npm test -- --coverage        # with coverage: ≥ 80% overall, ≥ 90% for src/games/hide-seek/engine and business-sim core, content, systems
npm run test:e2e              # Playwright: builds, serves on :4173, runs every project
npx playwright test --project=chromium-desktop --update-snapshots   # refresh visual baselines
```

E2E projects: `iphone` and `ipad` (WebKit) and `chromium-desktop`. Specs live in `tests/e2e`:

| Spec | Covers |
| --- | --- |
| `flow.spec.ts` | profile → drag-mark → wrong guess → win → score banked; losing on Expert gives a different new puzzle; deploy config sanity |
| `resume.spec.ts` | reload mid-puzzle restores marks, found animals, red X, lives and score; a drag in progress is dropped |
| `themes.spec.ts` | theme switching changes `data-theme` and the region colours |
| `offline.spec.ts` | offline reload plays a full puzzle; a new deploy waits and applies on the next launch (Chromium only) |
| `business.spec.ts` | Harbor House and Corner Café: first customer, hiring, reload mid-visit, a real 3D picture (Chromium); every browser either plays or explains why it cannot |
| `business-controls.spec.ts` | walking, panels, two tabs, offline, full storage, fit at small and wide sizes (Chromium) |
| `bakery.spec.ts` | the café's bakery: a box iced, packed and paid for, and a rush (every project) |
| `blocks.spec.ts` | Block Party: dragging with a mouse and a finger, keyboard play, the end of a round, the leaderboard, five screen sizes, reduced motion |
| `cats.spec.ts` | Cat Stack: dropping cats with a mouse, a finger and the keyboard, the end of a match, five screen sizes, reduced motion |
| `parking.spec.ts` | Parking Muddle: driving with a mouse, a finger and the keyboard, getting out, five screen sizes, reduced motion |
| `shells.spec.ts` | Treasure Shells: opening shells with a mouse, a finger and the keyboard, the crab's visit, the end of a round, five screen sizes, reduced motion |
| `solitaire.spec.ts` | Paw Solitaire: moving cards with a mouse, a finger and the keyboard, undo and hints, the end of a round, five screen sizes, reduced motion |
| `mahjong.spec.ts` | Mahjong Garden: taking tiles with a mouse, a finger and the keyboard, hints and undo, shuffling, the end of a round, five screen sizes, reduced motion |
| `decorate.spec.ts` | decorating in both games: choosing, buying once, prizes, and a reload (every project) |
| `floors.spec.ts` | the hotel's upper floors: picking a shape and a style, riding up and down, a reload upstairs, the full tower (every project) |
| `outside.spec.ts` | the hotel's garden, pool and front drive: planting, skimming, parking a car, and what a reload keeps (every project) |
| `business-sections.spec.ts` | the hamper, buying a section and walking in, a meal, a car at the window, saves from the live game (every project); draw calls in a full café (Chromium) |
| `splash.spec.ts` | Splash Fleet: hiding, a whole match with the keyboard, a reload, fit from 320 to 1440, reduced motion (every project); tapping and dragging on the 3D board (Chromium) |
| `visual.spec.ts` | screenshots at 320 / 375 / 768 / 1024 / 1440 for all three themes, no horizontal overflow, content ≤ 1024px and centred; win celebration paints WebGL (Chromium only) |

Service workers and WebGL are unreliable in Playwright WebKit, so most of those checks run on `chromium-desktop` only. `business-sections.spec.ts` does play the 3D games in WebKit. Visual baselines are Chromium screenshots in `tests/e2e/__screenshots__/` and are macOS-rendered: regenerate them if you run on another OS.

## Deploy (Cloudflare Workers static assets)

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 24 (`NODE_VERSION=24`) |
| Custom domain | `luna.mitchell.io` (set by `routes` in `wrangler.jsonc`) |

`public/_headers` ships a strict CSP (everything `'self'`, fonts are self-hosted, no third-party scripts), HSTS, `nosniff`, a referrer policy, a permissions policy and `frame-ancestors 'none'`. `/sw.js` is sent with `Cache-Control: no-cache` so browsers notice new versions. `wrangler.jsonc` deploys `dist/` as Workers static assets with `not_found_handling: "single-page-application"`, so any unknown path serves `index.html`. (Workers reject the Pages-style `/* /index.html 200` `_redirects` rule as an infinite loop, so there is no `_redirects` file.)

## How offline and updates work

- The service worker precaches the **whole app**: HTML, JS, CSS, fonts, icons, the lazy three.js chunks and the bundled fallback puzzles. After one online visit, the app opens and plays with no connection. Puzzle generation runs on the device, so gameplay never needs the network.
- **Updates never interrupt play.** A new deploy is downloaded in the background and waits. At the next launch (a fresh page load), the app asks the waiting version to take over before anything renders, so the player simply sees the new version. If that swap is slow, the app renders anyway and the new version applies the launch after; the page is never reloaded once it is on screen.
- Progress is saved to the device (`localStorage`, through `src/platform/storage` only) after every move, so closing or reloading mid-puzzle resumes exactly where the player was.
- Safari can clear a site's cache and saved data after about 7 days without a visit unless it is on the Home Screen. That is why a gentle, optional "Add to Home Screen" tip appears after the first win. The Home Screen app starts fresh: Safari and the Home Screen app keep separate saved data.
