# Livelier businesses: Design

**Date:** 2026-12-23
**Status:** Approved by Mitchell, who asked for all five parts to be built unattended with Sonnet subagents, each going live when finished.
**Builds on:** `2026-12-22-business-sim-design.md` and `2026-12-22-building-sections-design.md`. Their boundaries, testing rules and anti-goals still apply. Decisions are marked **(Luna)**, **(Mitchell)** or **(call)**.

## Why

Everything is bought in 20 to 30 minutes, every minute is alike, and helpers leave the player little to do. Luna likes being the owner, loves boxing croissants, and wants to make rooms hers **(Luna)**.

## The five parts, in order (Mitchell)

1. **Bakery and rush hour.** Details below.
2. **Money piles and bathrooms (hotel).** Payments become stacks that only the player carries to the register; they never vanish. Bathrooms are an upgrade: guests pay more, and bed and bathroom must both be clean. Existing rooms get a bathroom corner. The café keeps paying at once (call).
3. **Decorating (both).** Choose from sets: bed or tables, walls, floor, colours, layout. Basics free. Nicer rooms earn a little more. Nothing can block a door; layouts change only when the room is empty.
4. **New floors (hotel).** An elevator, one floor on screen at a time, a choice of room shapes and style per floor, helpers per floor. Up to 10 (call).
5. **Outside (hotel).** Pool, garden, covered entrance with parked cars and a spinning door. She does each job first, then hires a pool helper, gardener and valet; each hire is a goal (Mitchell).

**Later:** bills such as rent and electricity (Mitchell), best with an end-of-day report. A missed bill is a setback, never the end of the game.

**Anti-goals:** lost progress or coins; anyone stuck; helpers doing the jobs that are hers; one game's words or code in the engine or the other game.

## Approaches

Chosen by Mitchell over the alternative in brackets: a drawn close-up for icing (stand and wait); only the player collects money (hire a collector); decorating from sets (free placement); one floor on screen (all side by side); real outdoor jobs (scenery).

## Part 1

**Rushes (engine, both games).** A pack may describe a rush. Warning, crowd, end, then a quiet gap. Extra arrivals add to the other arrival bonuses. Every payment during a rush gains a tip. First planned once somebody is hired (call). The start is one counter, `rush.at`; everything else follows from the clock.

**Endless goals (engine, both games).** Once every goal in the list is done, the game offers one from `endlessGoals`, then another. Pays coins, not hub points (call).

**Hands-on jobs (engine).** Only the player does them. They never start by walking past: a button appears nearby, and Jobs lists them (call). The world keeps running. The customer does not lose patience. Leaving for later is always possible.

**Orders (engine).** An `order` stage decides what a customer wants, kept in `want.<visit>.<item>` counters until they leave.

**Bakery (café).** A room below the main café, the first cheap thing to buy. Customers for boxes come there, on their own clock, and never give up. In the close-up she draws icing on each treat, may copy one to all, then puts the treats that match the order in the box. Drawings are not kept (call). Every step works by touch, mouse and keyboard.

**Menu (café).** Muffins and donuts join box orders. Lemonade and soda are ready-made drinks that anybody may order. Each is an upgrade and a goal.

**How busy.** Measured with a scripted player that pauses two seconds between jobs, closer to a child than the instant one (call). Normal play: 5 to 10% leave. In a rush: up to 20%.
