# Luna's feedback + buildings that grow: Design

**Date:** 2026-12-22
**Status:** Approach and feature list approved by Mitchell, 2026-12-22, who then asked for it to be built with subagents. Builder check done; its four questions are settled below as Claude's calls.
**Builds on:** `2026-12-22-business-sim-design.md`. Its boundaries, testing rules and anti-goals still apply.

Decisions are marked **(Luna)**, **(Mitchell)**, or **(call)** for Claude's proposals.

## 1. Intent

Luna played both games and liked them. She wants to put sheets down, hire someone for every job so she can do other things, and see her building get bigger. Mitchell wants "bigger" to be a system any future business can use: a restaurant's dining room, a factory's production lines, a school's campus.

## 2. Scope

**Goals**
- Hotel: a hamper, a new block of rooms, a walk-in restaurant.
- Café: a cashier, an easier-to-find waitress, more goals, a bigger dining room, a drive-thru.
- Engine: building sections that join at doorways.
- Existing saves keep working.

**Non-goals:** building the restaurant, factory or school games; choosing where a section goes; moving or selling sections; upper floors; a put-back spot in the café.

**Anti-goals:** Luna losing progress; anyone getting stuck because of a purchase; one game's words or code in the engine or in the other game.

## 3. Approaches

| Approach | Trade-off |
|---|---|
| **A. Sections with doorways** ✅ **(Mitchell)** | Each addition is its own floor plan and lists its doorways. More engine work now; adding to a business later means adding one section. |
| B. One finished map with hidden parts | Quicker now, but every new idea means redrawing the whole map, and doorways are only implied. |
| C. Player picks the plot | More personal, but far more layouts to test. Ruled out: "This isn't an open world". **(Mitchell)** |

## 4. Building sections (engine)

**Data.** A pack's map becomes a main section plus any number of extra ones. Each section has an id, label, floor plan, fixed position, decor, and doorways. A doorway names its tiles, one or two wide, and the section edge it is on.

**Joining.** Two sections connect where their doorways meet. A doorway is solid wall until the sections on both sides are open, then it becomes floor. A doorway with nothing attached yet is allowed: it marks where something could be added later. **(Mitchell)**

**Position.** The main section keeps its current coordinates, and additions go to its right or below. Saved positions therefore stay correct. **(call)**

**Pack checks.** A pack is refused, naming the problem, when:
- sections overlap anywhere except a shared wall;
- a buyable section has no doorway meeting a section that must be bought before it;
- any work spot, customer spot or hire spot cannot be reached from the entrance, in **every** combination of sections a player could own, not only the shortest buying order;
- a locked section has no upgrade that opens it.

**Saves.** Open sections are stored in the existing `zones` list. The hotel's garden wing becomes a section with the id `wing` and the same coordinates, so anyone who owns it still does.

**What the player sees**
- **Not bought:** grass, plus a sign with the section's icon, name and price. The sign appears once the section next to it is open. It is only a picture; buying stays in Upgrades, which works by touch and keyboard. **(call)**
- **Buying:** Upgrades gets a "Build" group at the top. **(call)**
- **Bought:** floor, walls and furniture rise in about a second. With reduced motion they simply appear. The section is usable at once.

## 5. Quick fixes

**Hamper (Luna).** It stands in the hall by the rooms. When the player stops there, every sheet in their hands goes back. Walking past does nothing. Sheets are free and endless, so nothing is lost. In the engine this is a facility that takes back listed items; only endless items may be listed.

**Closet (call).** Walking past picks up only what dirty rooms need now. Stopping there fills the basket. The hamper is far enough away that one stop never triggers both.

**Café staff**
- **Cashier (Luna):** takes orders at the counter, and at the drive-thru window once it exists.
- **Waitress (Luna):** the existing server, renamed. Brings drinks to tables, hands over takeaway and pastries, clears tables. The saved id stays `server`.
- All three hires can be bought after the first customer, in any order. **(call)**

**Goals (Luna).** The café gains: hire a cashier, hire a waitress, hire the whole team, open the bigger dining room, open the drive-thru, serve 10 cars, and 100 and 200 happy customers. The hotel gains: open the new rooms, open the restaurant, serve 10 meals, 100 happy guests. Existing goal ids do not change. A goal already met by an old save completes on load and pays as usual.

## 6. New sections

**Hotel: East rooms.** Through the far side of the garden wing: a hall and three bedrooms. The section comes with one room ready; the other two are separate purchases. **(call)** It needs a room helper first (added after the final review).

**Hotel: Restaurant (Mitchell).** Through the lobby's right wall, extending down beside and below it. A kitchen with a stove, and four tables. It does not need the garden wing. It does need a room helper, a front desk helper and Quick hands (added after the final review).
- After checking out, about half the guests want a meal, but only while the restaurant is open and has a free table. Everyone else leaves as they do now.
- Two dishes. Cook at the stove, carry to the table, guest eats, guest pays, table is cleared. Ingredients are free and never run out. **(call)**
- Luna can do every job. A cook and a waiter can be hired.
- Diners are hotel guests only, not people from the street. **(call)**
- The stay is scored at check-out, and the guest's patience refills for the meal. Giving up on food loses only the meal's money; it never undoes a happy stay or counts as a lost guest. **(call)**

**Café: Bigger dining room.** Through the right wall: four more tables. It needs the two extra tables and one of each helper first (added after the final review).

**Café: Drive-thru (Mitchell).** Through the kitchen's right wall: a small room with a window onto a lane outside.
- Cars pull up in line, order at the window, wait for a drink, pay and drive off. Up to three wait behind the one being served.
- Luna or a helper takes the order at the window, makes the drink at the machines, and carries it to the window.
- Drivers do not give up in line. Only the car at the window can, and it drives straight out, so no car passes through another. A car that gives up counts as a lost customer. **(call)**
- Cars only drive on the lane, and people never walk on it. Cars come only once the drive-thru is open, and add to normal arrivals rather than replacing them.

**Engine pieces these need**, each tested with neutral names:
- a customer choice offered only while a place with a given tag is open and free;
- a customer type that appears only once a section is open, with its own arrival rate, start, end and travel surface;
- a step that scores the visit so far and refills patience;
- a line whose members do not lose patience;
- a vehicle look for a customer.

## 7. Keeping saves safe

- Before anything changes, record real saves from the live version: both games, early and late, including mid-visit. They become permanent test files, and each must load and play on for ten minutes without breaking a rule.
- A visit stores its step as a number, so new steps go at the **end** of a customer's list and are reached by a jump. A test compares the old order with the new.
- If a saved person would be standing inside something new, they move to the nearest free floor on load.
- Ids in saves are never renamed.
- An older cached copy of the site may not read a newer save. It sets that save aside and starts fresh. When the newer site next opens, it compares the two and brings back the set-aside save if it has been played longer. The other one becomes the set-aside copy, so neither is lost. **(call)**

## 8. Testing and done

- Tests first for engine work. Coverage stays at or above 90% for `core`, `content` and `systems`, and 80% overall.
- 100 seeded runs per game check every rule each tick, buying sections in several orders.
- The scripted player tunes prices. First hire stays between 2 and 4 minutes for the script. All sections should be affordable within about 30 minutes of its play, and customers lost stay under 5%.
- Browser tests, phone and desktop: use the hamper, buy a section and walk into it, serve a meal, serve a car, load an old save.
- The camera still follows the player on the bigger maps, checked in screenshots at 320 to 1440 wide.
- The café with everything open stays under 200 draw calls, against 119 today.
- Speed and feel on a real iPhone or iPad are reported as not tested.

## 9. Order of work

Each stage ends with a playable, fully tested build.

1. **Quick fixes:** save test files, hamper, closet, cashier, waitress, goals.
2. **Sections:** the engine system, garden wing converted, East rooms, bigger dining room.
3. **Walk-in restaurant and drive-thru.**

Work happens on `feat/building-sections` with local commits. Pushing to `main` deploys the site, so that waits for Mitchell's yes.

## 10. Left to the builder

Exact tile layouts, prices, timings, dish names, colours and prop shapes, and how sections are represented in code.
