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

- **Second hires.** A receptionist and a server are included, because the engine needed no new code for them. (The server is now called the waitress. Her saved id is still `server`.)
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

## Livelier businesses, part 1

The design and its reasons: `docs/superpowers/specs/2026-12-23-livelier-businesses-design.md`.

| Decision | Why |
| --- | --- |
| Rushes, endless goals, orders and hands-on jobs are off unless a pack asks for them | A pack without them plays exactly as before, random numbers included |
| Whether everybody was happy in a rush is decided a minute after it ends | The crowd is still in line at the end. It used to be praised first and walk out afterwards |
| A clean rush pays coins; it is not a goal | A goal somebody cannot reach would hide every goal behind it |
| Café rushes start small and grow (`first`, `grow`) | A save with one helper went from losing 3% to over 20% when the first rush was full size |
| Cars and box orders take only 5% of the arrival bonuses (`arrivals.share`) | They took all of it. In a rush a box order came every few seconds, and only the player can pack one |
| The biggest café crowds come with an upgrade of their own, the newspaper, for a full team | A café saved before they existed must not get them overnight |
| Helpers and cleaning keep their speed; the pressure comes from more guests | Slowing helpers also worked, but a slow helper looks like a broken one |
| Day guests come only in a full house, nap for 8 seconds and pay less | Rooms were the limit, so nothing the player did mattered. Now cleaning fast does |
| Hands-on jobs never start by walking past, and a customer waiting for one never gives up | She may be in the middle of drawing |

A scripted player who starts a new job at most every two seconds, 40 minutes, 8 seeds. Medians, in minutes. "Lost" is everybody who left, rushes included.

| Harbor House | Garden wing | Restaurant | East rooms | Everything bought | Guests lost |
| --- | --- | --- | --- | --- | --- |
| Sample order | 7.0 | 12.5 | 16.2 | 21.6 | 3.7% |
| Sections first | 3.7 | 9.9 | 11.3 | 20.6 | 3.6% |
| Sections first, last one first | 3.7 | 11.1 | 7.7 | 20.5 | 3.0% |
| Sections last | 15.4 | 18.0 | 19.6 | 24.9 | 1.8% |

| Corner Café | Bakery | Bigger dining room | Drive-thru | Everything bought | Customers lost |
| --- | --- | --- | --- | --- | --- |
| Sample order | 1.3 | 21.5 | 24.1 | 28.0 | 2.8% |
| Sections first | 1.3 | 13.7 | 16.8 | 25.8 | 1.9% |
| Sections first, last one first | 23.2 | 23.2 | 17.2 | 32.3 | 3.7% |
| Sections last | 29.0 | 33.0 | 34.6 | 37.4 | 0.6% |

This is calmer than the 5 to 10% first aimed for. The stronger settings hurt old saves and players with few helpers most. `tests/packs/pace.ts` holds the rules: working must beat standing still in a rush, and old saves must stay fair.

## Livelier businesses, part 2: money and bathrooms

| Decision | Why |
| --- | --- |
| Guests leave their money where they were, and only the player picks it up and banks it. Piles never vanish | She asked for stacks of money to carry. A helper who did it would take the fun away, and a pile that vanished would punish a child for being busy |
| Piles and the purse are entries in `counters`. The café still pays at once | The save format is frozen, and only packs with `cash` use it |
| The register stands on the front desk | It takes no floor, so nobody walks further and no old save has anybody standing in it |
| Bathrooms are sold for a part of the hotel at a time, three rows in the shop | Eight rows would bury everything else |
| A room is offered again only when bed and bathroom are both clean, and helpers prefer the job that finishes such a pair | Without that preference they left pairs half done all over the hotel |
| A guest pays extra only if their own room has its bathroom | Buying the first set must not raise the price of a room without one |
| The floor of a bathroom that is not bought yet is a low step | It cannot be walked on, so that nobody can be trapped by buying it, and an invisible wall feels broken |
| Travelers wait 104 seconds, explorers 63 and day guests 70 | Carrying money and cleaning bathrooms takes time that the old limits did not allow for |
| New endless goals go at the **end** of the list | A save keeps the running one by its place. Added in the middle, one froze at 0 of 10 for good in a save from the live game. A test in each game pins the order |

Harbor House, measured as in part 1. Medians, in minutes.

| Buying order | Garden wing | First bathrooms | Restaurant | East rooms | Everything bought | Guests lost |
| --- | --- | --- | --- | --- | --- | --- |
| Sample order | 7.0 | 8.5 | 14.1 | 17.4 | 23.1 | 2.1% |
| Sections first | 3.9 | 12.7 | 10.3 | 11.9 | 23.1 | 1.7% |
| Sections first, last one first | 3.9 | 12.2 | 11.5 | 8.3 | 22.7 | 1.7% |
| Sections last | 14.4 | 7.2 | 15.7 | 17.3 | 24.6 | 0.7% |

## Livelier businesses, part 5: outside

| Decision | Why |
|---|---|
| She plants, skims and parks a few times before the helper for it is sold, and each hire is a goal | She asked to do the jobs first. A helper means more once she knows the job |
| A swim is offered only while the pool is clean, and nobody waits for one | A dirty pool costs a little money, never a guest |
| Crowds come only once there is a room helper, not after just any hire | A gardener alone would have brought crowds with nobody to clean |
| Cars come every 105 seconds, whatever else is bought | They bring guests on top of a hotel that is often full. At 75 seconds too many gave up |
| Goals outside are shown once their place is bought | Goals for a pool nobody owns say nothing |
| The sets of sections a player can own are remembered while a pack loads | They were worked out again for every room layout, half of the loading time |

## Livelier businesses, part 4: floors

| Decision | Why |
|---|---|
| Upstairs guests ring for her, about three times a minute, and only she can answer (`pack/floorCalls.ts`) | With helpers on every floor nothing she did mattered. More arrivals alone only filled the line, which turns nobody away |
| Guests upstairs leave their money by the closet at the elevator (`payAt`), one stack per floor | At ten floors some 50 piles were waiting in rooms. She still carries it all to the one register |
| Bells may take at most 45% of her time, pinned in `tests/packs/towerPace*.test.ts` | A first version made standing still cost more, but kept her answering bells 80% of the time |
| At ten floors 60% of the rooms in use is enough, 70% below that | Guests walk up to the one desk one at a time, and 62 rooms are more than it can fill |
| Two `workSpeed` steps (`bell1`, `bell2`) instead of a second desk | Nothing new stands in the hall, where old saves have people walking |
| Decorating offers only the places on her own floor | There are more than sixty of them |
| A goal can have `needs`, and a new goal stops no endless goal that is running | "Open all ten floors" would have held up every smaller reward for hours |

## Livelier businesses, part 3: decorating

A pack's `decorating` names spots (a room, the kitchen), parts (bed, floor, walls) and options. The games keep theirs in `pack/decorating.ts` and draw the shapes in `scene/`.

| Decision | Why |
| --- | --- |
| Choices, things owned and layouts are numbers in `counters` | The save format is frozen. Options and layouts are therefore only ever added at the end |
| The first option of every part is the look from before decorating, and is free | An old save opens looking exactly as it did |
| Something bought once can be used everywhere it fits | Paying again for each of eight rooms would make her stop trying things |
| At least half of the options are free, and several of the best are prizes for goals | She can decorate from the first minute, and goals give something other than coins |
| The nicest place earns 15% more | Enough to feel, too little to be the only way to play |
| The first pack with other layouts is worked out from the first one and remembered (`content/layouts.ts`) | Everything that asks where something stands gets the same answer |
| Only a dead end can be rearranged: hotel rooms and the big dining room, not the café floor | People walk through the café to reach other rooms, and no layout may ever block the way |
| Layouts change only while nobody uses the place. Until then the choice waits (`wish.<spot>`), and the place is given to nobody new | A hotel room is free less than 3% of the time, and the game stands still while the sheet is open, so "try again soon" never came true |
| A round of endless goals has a fixed length (`endlessLap`) | It used to be the length of the list. One more goal in the list made the goal a save was in the middle of smaller |
| Decorating is not an endless goal | Two taps on free colors would have earned coins for ever |
| A prop that has to be turned over is turned inside a group | The scene sets the scale of each prop when it hops, which would turn it back |

## Found by the final review and fixed

Two independent reviewers read the branch and reported 18 problems. All were fixed. The ones a player would have noticed:

- Refilling could take stock from the very shelf being refilled, so "Refill" repeated forever. Fixing it also cut the café's lost customers from 5 to 1.
- Customers could order a pastry that had sold out.
- Tapping outside a panel, over the Back button, left the game.
- The hub card said "Play" instead of "Continue" right after a new game.

## Measured before the building sections

Scripted tidy player, 8 seeds, 14 minutes of game time, medians:

| | Harbor House | Corner Café |
| --- | --- | --- |
| First hire | 2 min 19 s | 2 min 47 s |
| 50 happy customers | 10 min 45 s | 9 min 4 s |
| Customers lost | 0 | 1 |

A person is slower than the script. The PRD aims for a first hire in 3 to 6 minutes, so a real player should land inside it, but nobody has checked that yet.

Most draw calls seen in a busy scene: 91 in the hotel, 119 in the café (software rendering on a Mac).

# Building sections and feedback from play

Built on 2026-12-22 from the [sections design](../superpowers/specs/2026-12-22-building-sections-design.md). Prices, times and layouts are in each game's `pack/`.

## Decisions

| Choice | Why |
| --- | --- |
| A building is a main plan plus sections joined at doorways | Adding to a business means drawing one more section, not redrawing the map. The player does not choose where a section goes, so every layout can be checked |
| Sections go to the right of or below the main plan | Saved positions stay correct |
| A section only ever adds floor, never takes it away | The reachability check relies on it: a spot reached with few sections is reached with more. A test guards it for both real maps |
| Every combination of sections a player could own is checked when a pack loads | A purchase must never leave somebody stuck |
| Signs are only pictures. Buying stays in Upgrades, under "Build" | It works by touch and keyboard already |
| The camera visits a new section for about 1.5 seconds | On a phone it is off screen when it is bought. Steering ends the visit, and it is skipped with reduced motion |
| The hamper takes back only endless items | Nothing of value can be lost by stopping there |
| A stay is scored at check-out, before the meal | A slow kitchen can cost the price of the meal, never a happy guest |
| Drivers do not lose patience in line, only at the window | Cars cannot pass each other, so a car in the middle has no way out |
| Cars come on their own clock, on top of people who walk in | Buying the drive-thru must not make the café emptier |
| The restaurant needs a room helper, a front desk helper and Quick hands, but no other section. The front desk helper needs only Room 3, no longer the garden wing | With nothing but happy guests required, buying it early cut happy guests by more than half. With the two helpers alone they still fell from 105 to 86 in 25 minutes; with Quick hands as well, from 107 to 103 |
| The East rooms need a room helper as well as the garden wing | With nobody hired, opening them cut happy guests from 51 to 42 and 13.5% were lost. With a room helper happy guests rise from 106 to 109, and 1.3% are lost |
| The garden wing can still be opened with nobody hired. Accepted | It is already sold that way on the live site. It costs a player who then hires nobody some happy guests, 58 to 51, and 8.0% are lost instead of 4.9%, over the 5% aim. Hiring a room helper brings that down to 0.7% |
| The bigger dining room needs two more tables, a barista, a cashier and a waitress | It brings twice as many people. With a cashier alone, 41% of customers were lost. With a barista too it was 4%, but anybody who also had both street signs made fewer people happy than before |
| Somebody who bought a section under the older, easier rules keeps it | Requirements are looked at only when buying |
| A place added later to an upgrade that a save already owns is open when that save loads | The player could never buy the upgrade again |
| The drive-thru needs a barista, a cashier and a waitress | In a busy café a scripted player lost 8.4% of customers with only a barista and a waitress, and 0.2% with a cashier as well |
| A second room helper, barista and waitress can be hired | With everything open, one of each could not keep up while the player did something else |
| What is on a table while people eat is worked out from their current stage | It needed no new field in the save |
| Fixed furniture, and each person, is one mesh | Every separate mesh costs two draw calls, one for its shadow |

## The save format is frozen

`World`, `Visit`, `Actor`, `Task` and `FacilityState` get no new fields, and no id in a save is renamed or removed. The site works offline, so a device may still open a new save with an older copy of the game. That copy refuses fields it does not know and puts the save away under a name the newer version does not look for, so the player would lose their place. Records are free lists, so new facts go there:

- open sections are ids in `zones`;
- new counts, "this visit has been scored" and the clock for cars are entries in `counters`.

A visit stores its stage as a number. New stages therefore go at the **end** of a customer's list and are reached with a `goto`.

`tests/fixtures/saves` holds saves recorded from the live game before this work. Never edit them. Each must load, keep its stages in order and play on for ten minutes (`tests/saves/describeSaves.ts`). `systems/savedShape.test.ts` guards the shape.

## How to add a section

1. In the game's `pack/map.ts`, add to `map.sections`: `id`, `label`, `icon`, `at` (the tile of its top-left corner on the whole map) and `rows`. `#` is wall, `.` and `:` are floor in two colours, `~` is road, and a space is not part of the section. A pack may have any number of sections, as long as a player could own no more than 512 combinations of them, so make later ones require earlier ones.
2. Choose `at` so that its edge wall lies on its neighbour's. Only wall may overlap wall. Stay to the right of or below the main plan.
3. Give both sides a door on the same tiles, one or two side by side, in the wall and with floor directly behind. The main plan's doors are in `map.doors`. A door that meets nothing is allowed and stays a wall.
4. Inside `map.sections`, positions count from the section's own corner. Everything outside it (facilities, queues, hire spots, start and end of a lane) uses the whole map.
5. Add the facilities with `unlocked: false`, and an upgrade with `{ kind: 'openZone', zone: '<section id>' }` and an `unlockFacility` for each one that comes with it.
6. If the section is reached through another bought section, name that one's upgrade in `requires.upgrades`. Requirements on counters do not count for this. Anything sold later inside the section must require its upgrade too.
7. Add its props to `scene/`, a goal that counts `buy.<upgrade id>`, and the upgrade to `samplePlan`.
8. Load the pack by running the tests. A mistake is refused with the ids and tiles in the message.
9. Check the pace: `npm run sim -- <game> --seeds 20 --minutes 30`, also with `--order sectionsFirst`. Then check a player who buys only what the section needs, with `describeEarlySection` from `tests/packs/describeShop.ts`: make it require whatever helpers that takes.

Then the section is drawn, signposted, sold under "Build", saved and included in the soak without further code.

## How to add a level

1. Give the section `level: 1` or higher, and coordinates that neither share nor touch a tile of another level. It needs no doors.
2. Name every level in `map.levels`, the ground (0) included.
3. Add a lift to `map.lifts` with one stop per level: the level, a free floor tile (whole-map coordinates) and its section.
4. Sell it like any section. A `hire` effect may name a `level`, and that worker then only takes jobs there.
5. `props.lift` in the scene kit changes how the stops look.

A long chain of upgrades marks each one `quiet`, so the shop lists only the next. Harbor House builds Floor 2 to 10 in `pack/floors.ts` from the shapes in `pack/floorShapes.ts`.

A ride is kept in the counter `lift.<actorId>` and a tied worker in `level.<actorId>`, because the save format is frozen. Somebody riding has `step` set to the stop they are going to. On a keyboard the player rides with the level's number or Page Up and Page Down; the arrow keys only steer.

## How to add an optional stop

Something a customer may do before going home, such as a meal.

1. Put the new stages at the end of the customer's list, after the last one there is.
2. Point the old ending at them with a `goto`: first `score`, then a `choose`. Each option for the stop has a `weight`, a `goto` and `whileFree: '<tag of the place>'`. Add one plain option that goes to the final `leave`.
3. For each option: `reserve` the tag, `walk`, the tasks, `settle`, `release`, then on to `leave`. Release one place before reserving another.
4. The upgrade that unlocks the places, or one it requires, must also unlock everything else the tasks happen at, and the shelf that finished things are put on. The checks cover the first of these, not the shelf.
5. Goals and tips can count `visits.leftEarly`: people who gave up on the extra.

Example: `pack/meals.ts` in Harbor House.

## How to let her pick a shape and a style

For a section reached only by lift, which is what a new floor is.

1. Give the section `plans`: 2 to 4. The first is only `{ id, label }` and means the section as written. Each other one has `rows` of the same size, `doors`, `decor`, `facilities` (every facility of the section: `at`, `size`, `work`, `slots`, `prop?`, `pileAt?`) and, for decorating spots that move, `areas`. All positions count from the section's corner.
2. The section must not share or touch a wall with another, one upgrade must open it, and its spots cannot have `layouts`. Every plan keeps the lift stops on floor, joined to each other. `content/planReach.ts` says why that lets each plan be checked alone.
3. An upgrade may have `sets`: `{ id, label, colors, parts: { <partId>: <optionId> } }`, free options only.

The choice is the counter `plan.<section>`; a set writes the usual `style.` counters. `effectivePack` builds the pack for it, so anything that asks about tiles must use that. `buy` takes `plan` and `set`; a scripted player takes `choices`.

## How to add decorating

1. Add `decorating` to the pack: `spots` (an area on the floor, its facilities and part ids) and `parts` (`floor`, `walls` or `prop`, each with options). The first option is today's look and is free. Option and layout lists only grow at the end, because a save keeps the number.
2. A `layouts` entry moves facilities inside the area; the first moves nothing. A spot with layouts must be a dead end: everything else has to be reachable with its whole area filled.
3. A prop builder takes a second argument, `{ colors, option }`, when the player has chosen something. One that ignores it still works.

In a building with levels, a spot lies on one level and no layout may cover a lift. Picking a spot on another level in the sheet shows that level until the sheet closes.

Choices are saved in counters only: `style.<spot>.<part>`, `owned.<part>.<option>`, `layout.<spot>`. `wish.<spot>` is one more than a layout that waits for the place to be free. Goals can count `decorated`.

## How to add a lane

For customers who drive.

1. Draw `~` one tile wide, in one section only, with a wall between it and any floor and no door touching it.
2. In this order along it: start, places in line from back to front, the place where they are served, end. Leave at least 2 tiles from each stop to the next, up to the place they are served.
3. In `queues`, `slots` lists the **front** place first.
4. The window is a facility on the wall between: `work` on the floor inside, one place in `slots` on the lane outside.
5. The customer has `section`, `lane: { start, end }` and `arrivals: { everyTicks, max }`. Their stages are `queue` with `patient: true`, `reserve`, `walk`, tasks, `settle`, `release`, `leave`.
6. Set the colours with `lane` and `vehicles` in the scene kit. `visits.done.<customer id>` counts them.

Example: `pack/driveThru.ts` in Corner Café.

### Limits of the lane checks

- Movement has no direction. The checks make a lane one-way by refusing any where the shortest route goes over a tile twice, passes another place where somebody is served, or joins the line from the front. In practice that means one window per lane.
- A lane has exactly one line, and it must be patient. A line or a place is for walkers or for drivers, never both.
- After `release` a driver must leave at once; stopping again is refused.
- A new car waits until the start of the lane is clear. Spacing is not otherwise checked while the game runs, and the checks assume cars about 1.5 tiles long.
- Cars move at walking speed.

## Measured before rushes

Both games are busier now; see part 1 above for the present numbers. Scripted player, real prices, 30 minutes of game time, 24 seeds for each buying order, every rule checked on every tick. No rule was ever broken, and every run bought everything. Times are medians in minutes.

| Harbor House | Garden wing | Restaurant | East rooms | Everything bought | Guests lost, median and 90th percentile |
| --- | --- | --- | --- | --- | --- |
| Sample order | 5.3 | 11.7 | 15.2 | 20.6 | 0% and 0% |
| Sections first | 2.9 | 8.4 | 10.5 | 19.6 | 0% and 0% |
| Sections first, last one first | 2.9 | 10.0 | 6.3 | 19.4 | 0% and 0% |
| Sections last | 14.9 | 17.3 | 19.4 | 24.5 | 0% and 0% |

| Corner Café | Bigger dining room | Drive-thru | Everything bought | Customers lost, median and 90th percentile |
| --- | --- | --- | --- | --- |
| Sample order | 13.5 | 15.3 | 17.8 | 0% and 0.2% |
| Sections first | 10.8 | 13.2 | 18.4 | 0% and 1.6% |
| Sections first, last one first | 14.3 | 9.2 | 19.4 | 0% and 0.3% |
| Sections last | 18.1 | 19.8 | 19.8 | 0% and 0.3% |

**Opening sections before hiring misses the aim of losing fewer than 5%.** Every section therefore needs helpers first, except the garden wing, where this is accepted. The orders above hide it, because they go on to hire. Below, the player buys the list and then nothing more: 25 minutes, 24 seeds, averages.

| Bought | Happy, without and with the last one | Lost, without and with |
| --- | --- | --- |
| Room 3, then the garden wing | 58 and 51 | 4.9% and 8.0% |
| What the East rooms need, then the East rooms | 106 and 109 | 0.7% and 1.3% |
| What the restaurant needs, then the restaurant | 107 and 103 | 0% and 0% |
| What the dining room needs, then the dining room | 130 and 225 | 2.7% and 1.6% |
| What the drive-thru needs, then the drive-thru | 146 and 156 | 0.1% and 0.1% |

`tests/packs/describeShop.ts` checks all but the first. It works out what each one needs from `requires`, so it follows a change to the rules.

Most draw calls in one frame, café full with everything open, 1440 x 900, production build: 152. The limit is 200, and a browser test checks it.

## What a factory or a school would still need from the engine

- **Work that starts by itself.** A job starts only from a customer's visit, from a place they have left, or from a refill.
- **A production line.** A refill comes only from a supply that never runs out (`content/validate.ts`), so parts cannot move from machine to machine yet.
- **Other vehicles.** Every vehicle is the same small car.
- **A timetable.** Nothing can happen at a set time, such as a lesson or a delivery.

## Not tested

- A real phone or tablet: speed, heat, battery and how touch feels. The browser tests imitate an iPhone and an iPad in WebKit on a Mac, and steer with a dragged mouse, not a finger.
- Whether it is fun, and how long a child takes to get anywhere. All pacing numbers come from a scripted player that never hesitates.
- A game with more than three added sections. Eight were tried only with made-up packs in engine tests.
- The Decorate sheet lists only the places on the player's level.
