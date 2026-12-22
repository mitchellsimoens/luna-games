# Luna Games — Business Simulation Engine
## Product requirements document & implementation blueprint

**Version:** 0.1 · December 22, 2026  
**Status:** Proposed for implementation  
**Platform:** Browser-first, desktop and mobile; TypeScript + Three.js  
**Reference product:** My Perfect Hotel (SayGames)  
**First business pack:** Harbor House (working title)  
**Engine working title:** Luna Business Engine (LBE)  
**Second-business validation:** Corner Café (working title)

> The objective is to learn how to build a complete active-management game, then reuse the same engine to build other businesses. This is a functional study of a genre, not a reproduction of a commercial game's art, maps, characters, interface, text, or proprietary balancing. All examples, content, values and layouts below are original proposals. Working titles require clearance if used commercially.

## 1. Executive summary

Build a reusable, deterministic service-business simulation framework with an interactive 3D browser client. A player runs a small establishment by moving through a space, fulfilling work, collecting revenue, investing in capacity, and employing NPCs to automate repetitive jobs. Businesses differ in their customer journeys, equipment, inventory, service workflows, expansion rules and presentation, but share the simulation runtime.

The hotel is the first full game. A coffee shop is a required second implementation, not a future aspiration: it must exercise the same runtime before we consider the architecture reusable. The hotel should remain fun without the café, and the café should not require hotel concepts in core code.

### Learning outcomes

- Game loops, fixed steps vs. frame rendering, vector movement, cameras and spatial queries.
- NPC state machines, pathfinding, reservations, work scheduling and resource logistics.
- Data-driven content authoring, progression graphs, economy balancing and simulation experiments.
- Three.js scene composition, model loading, animation, performance budgets and mobile touch input.
- State persistence, deterministic replays, testable gameplay and safe browser lifecycle behavior.
- Product iteration through a playable vertical slice rather than building a speculative universal engine.

### Target experience

Short, satisfying sessions of 3–15 minutes; continuous control of a visible character; clear local goals; constant feedback and meaningful tradeoffs. The player evolves from hands-on worker to manager. Automation creates new opportunities, not a reason to stop playing.

**Product pillars:** immediate interactions; readable operations; earned expansion; flexible automation; original visual identity; no paywall for core progress.

## 2. Reference product: publicly documented feature inventory

The iOS store page describes an active hospitality-management game with multiple properties, staffing, upgrades, and optional amenities. The Android store corroborates the service responsibilities; publisher announcements establish ongoing themed events. A 2022 third-party guide describes additional mechanics, which may have changed. Research was performed using public listings and guides, not a full hands-on audit of every version.

| Reference feature family | Evidence | LBE treatment |
|---|---|---|
| Accommodating and servicing guests, reinvesting earnings, hiring help | Official descriptions [R1, R2] | Core customer, work, economy and staffing systems |
| Progression through properties and improvement of guest rooms and service facilities | Official description [R2]; historical guide [R3] | Unlock graph and business portfolio |
| Staff/player mobility improvements | Historical guide [R3] | Actor stats and upgrade modifiers |
| Restrooms, vending, food service, parking and pool amenities | Official description [R2] | Composable facility/service definitions |
| Room appearance choices | Official description [R2] | Original decor catalog; appearance separate from numeric power |
| XP/levels, rewards, gated expansion, cash collection | Historical guide [R3] | Generic progression, rewards and accounting |
| Offline play | Store subtitle [R1]; historical guide [R3] | Local-first simulation; optional bounded offline accrual is a new proposed behavior |
| Optional accelerators, money rewards and advertising | Historical guide [R3]; store purchase listing [R1] | Generic timed modifiers; advertising excluded from MVP |
| Premium currency, no-ad offer, purchased pet | Current store purchase listing [R1] | Optional extensions; exact behavior not inferred from product names |
| Seasonal events, event passes, special visitors, persistent cosmetic rewards, rankings | Official version history and publisher announcements [R1, R4, R5] | Generic event framework, original events only, optional online leaderboard |
| Game Center support | Store listing [R1] | Not applicable to browser-only MVP |

**Known limits:** This is a broad feature-family inventory, not a complete verified list of current hotel stages, hidden systems, server behavior, every event, reward curve, or monetization configuration. It does not claim knowledge of the game's source code, AI, economy formulas, persistence or implementation architecture. Sections 3 onward are a new design, not confirmed behavior of the reference.

## 3. Scope, priority and release gates

P0 = vertical slice / core; P1 = complete first-game release; P2 = reusable ecosystem features / optional commercial services.

| Area | P0: vertical slice | P1: full hotel | P2: optional |
|---|---|---|---|
| Movement | Keyboard, touch steer, camera follow | Accessible alternate controls, camera zoom | Controller |
| Customers | Arrival, queue, one service chain, departure | Needs, patience, cohorts, branching workflows | Events, group bookings |
| Work | Manual tasks, progress, reservations | Logistics, multi-step work, task priorities | Advanced scheduling |
| Staffing | Hire one general worker, auto-assign | Multiple roles, upgrade, reassignment | Shift schedule, workforce planning |
| Economy | Revenue, expenses, affordance | Rewards, upgrades, fair progression | Premium / cosmetics shop |
| World | Small original hotel map, expandable wing | Multiple facilities and properties | Authoring tools, content packs |
| Presentation | Playable graybox + clear HUD | Original 3D assets, feedback, sound, polish | More themes |
| Persistence | Autosave, resume and export | Migrations, backups, offline summaries | Cloud sync |
| Reuse | Café proof-of-concept | Café playable mini-business | Retail, gym, restaurant, etc. |
| Connectivity | Single-player, local only | Static HTTPS hosting + optional installability | Account, events, validation |

**Non-goals:** native iOS app; Unity/Godot; custom rendering engine; multiplayer; full hotel accounting/operations realism; unconstrained construction editor; pixel-perfect recreation; production ads, token sales, or monetization during learning; backend requirement; arbitrary scripting by untrusted content packs.

**P0 exit gate:** play from first customer through two meaningful investments and first automation; reload mid-operation without duplicate money or lost reservations; five minutes of headless testing yields stable progress; café runs on the same code path with no hotel-specific changes to core (legitimate generalization allowed, covered by both suites).

**P1 release gate:** all required hotel facilities work, original content and UX complete, phone Safari and desktop tested, progression reachable without purchases, no reproducible blocking defects, data migrations tested. Run real-device performance and usability tests before making release claims.

## 4. Core gameplay loops

### 4.1 Moment-to-moment

1. Observe customer requests, queue length, inventory shortages and pending work.
2. Move to a task or choose a reachable task from the HUD.
3. Begin work explicitly or automatically on arrival when auto-interact is enabled.
4. Complete work, receive feedback, advance the customer/service state.
5. Revenue settles in the business ledger; optional cash collection is a visual/interaction layer.
6. Repeat while employees independently work and bottlenecks evolve.

### 4.2 Session loop

Serve customers → improve capacity or staff → increase throughput → introduce new workflows → optimize the operation.

### 4.3 Long-term loop

Complete service goals → earn reputation → unlock facility and property choices → develop a portfolio → optionally return to earlier businesses.

### 4.4 Original differentiators

- A service quality score improves through timely, reliable operations; the player chooses which department needs intervention.
- A lightweight operations board identifies real bottlenecks (waiting, blocked equipment, understaffing and shortages). Employees can be reassigned.
- Optional service contracts create changing operational goals (e.g., complete a set of clean-room bookings with low waits), giving experienced players reasons to continue active play.
- Room decor is an expression choice, not an advertising gate. Capacity and productivity upgrades remain earned in play.

## 5. Architecture: what the word “engine” means

Three.js is the graphics layer, not the business simulator. LBE is a framework for service-business games, not a generic game engine replacement. Reuse begins with a constrained common domain: customers request services, resources and workers fulfill work, facilities provide capacity, revenue finances improvements.

```mermaid
flowchart TB
  UI[DOM HUD / input] --> CMD[Typed commands]
  CMD --> SIM[LBE simulation]
  PACK[Validated business content pack] --> SIM
  SIM --> SNAP[World snapshots / domain events]
  SNAP --> UI
  SNAP --> VIEW[Three.js scene adapter]
  VIEW --> FX[Models / animations / audio]
  SIM --> SAVE[Save repository]
  TEST[Headless tests and economy runner] --> SIM
  SAVE --> IDB[IndexedDB]
```

### 5.1 Dependency boundaries

| Package | Responsibility | Must not depend on |
|---|---|---|
| engine-core | Clock, domain state, commands, events, RNG, lifecycle, validation | Three.js, window, storage, React, hotel |
| engine-systems | Navigation, task assignment, queues, services, inventory, economy, unlocks | Specific packs, renderer |
| content-schema | Serializable definitions and semantic validation, asset references | UI or runtime state |
| pack-hotel | Hotel rules via definitions, original maps, props, terminology | Café, core internals |
| pack-cafe | Café equivalents | Hotel, core internals |
| renderer-three | Scene, rendering, camera, picking, interpolation, FX, assets | Mutating authoritative gameplay state |
| client-web | Browser lifecycle, DOM UI, input adapters, audio, persistence | Business-specific switch statements for common operations |
| tools-sim | Seeded headless runs, scenario editor/validation, replay | Browser, graphics |
| app | Composition root selecting the pack and injecting ports | Unnecessary business logic |

Recommended TypeScript monorepo using pnpm workspaces, Vite, Three.js (pinned version), Vitest and Playwright. A React-based HUD is optional; plain DOM is sufficient. No need for a large ECS library in v1: typed component records, systems and indexes are easier to test. Avoid per-frame React updates and avoid overengineering an event-bus microservice architecture.

```text
apps/play/
packages/engine-core/
packages/engine-systems/
packages/content-schema/
packages/renderer-three/
packages/client-web/
packages/pack-hotel/
packages/pack-cafe/
tools/sim-cli/
tests/scenarios/
assets/                 # original or appropriately licensed
```

### 5.2 Portable domain model

Use stable string IDs and immutable definitions. State references definition IDs rather than importing pack-specific classes.

| Entity/component | Required data |
|---|---|
| World | tick, seeded RNG state, active site, revisions |
| Site | site definition ID, unlocked zones, objectives, facility IDs, currency wallets |
| Actor | ID, position (fixed-point 2D), facing, speed, inventory, role, current task |
| Customer | actor ID, archetype ID, journey state, patience, satisfaction, reservations, visit ID |
| Worker | actor ID, skills, permitted tasks, assignment, current claim, efficiency |
| Facility | definition ID, location, operating state, slots, upgrades, inventory, reservation IDs |
| Service request | visit, service ID, created tick, deadline, target, current stage, status |
| Task | workflow/stage, target, prerequisites, required skill, duration, inputs, outputs, claim lease |
| Queue | queue ID, ordered customers, capacity, service points, priority policy |
| Item stack | item definition, quantity, owner/container, capacity |
| Wallet/ledger | currency, integer minor units, transaction ID, reason, amount, tick |
| Unlock/goal | condition definitions, completion state, reward receipt ID |
| Modifier | target stat, operation, magnitude, source, duration |
| Presentation | mesh/animation/icon/audio IDs, visible state mapping (not a gameplay rule) |

Use discriminated unions and versioned schema IDs. Prefer composition (skill tags, slots, resource inputs/outputs) over subclassing Customer → HotelGuest → VIPHotelGuest. The core must not contain concepts like beds, coffee or hotel stars; those are content.

## 6. Runtime functional requirements

### E-001 Simulation clock and commands (P0)

- Advance fixed 50 ms simulation ticks (20 Hz) while visible and unpaused. Simulated time independent of render rate.
- All authoritative mutations happen in a documented system order: ingest queued commands → clock/spawns → navigation → interaction/queue updates → claims and work progress → commit effects/ledger → progression → snapshot/events.
- Deliberately resolve same-tick conflicts by stable IDs and ordering. A task completed by a worker and player at the same tick commits once.
- Use seeded integer PRNG, stable sort order, quantized positions and integer currency. No wall clock or Math.random inside simulation.
- A renderer can send commands; it cannot mutate state directly. Every accepted/rejected command returns a typed outcome.
- Keep a bounded catch-up accumulator (maximum five steps/frame, excess becomes pause/drift rather than an uncontrolled loop). On backgrounding, suspend active simulation and save; do not try to catch up by rendering thousands of frames.
- Expose step(n), snapshot(), restore(), enqueue(command), seed, and replay/checksum interfaces. Determinism target: identical state hashes for identical pack version, seed, commands, ticks and engine version on supported runtimes.

**Acceptance:** scripted play at 30 and 60 FPS renders the same headless state for the same tick-quantized input; repeated replay has the same hash; long frame stall does not duplicate rewards.

### E-002 World, movement and navigation (P0/P1)

- Content defines walkable geometry, entrances/exits, task targets, queue slots, obstacles, expansion links and spawn areas.
- P0: planar tile/grid navigation with A*; player direct steering uses swept/step-based collision against a matching walkable grid. Treat world x/z as 2D domain coordinates. Camera and mesh transforms cannot decide whether movement is valid.
- NPCs route to a reachable interaction anchor with deterministic tie-breakers. Avoid replanning every frame; reserve queue positions and gently separate actors. Narrow paths must remain traversable.
- Player can use WASD/arrows, a touch joystick, or P1 tap-to-target with accessible cancel. Pointer capture prevents stuck movement; dead zone, normalized diagonals, camera-relative inputs.
- P1: map expansion unlocks new walkable nodes and invalidates relevant paths. Provide recovery if a path is blocked: replan, release claim and retry, or return to a safe entrance. No teleporting through occupied barriers during normal play.
- Player and NPC have speed attributes and temporary modifiers. Carrying items may alter movement only if defined by content.
- Elevation/floors use connected zones via portal links; no full vertical physics required in P0. Display current floor and transition to valid anchors.
- Validate that every unlocked task and exit is reachable at initial and post-expansion configurations.

**Acceptance:** diagonal speed equals axial speed; no wall crossing at low/high frame rates; NPC queue positions do not overlap beyond tolerance; invalid anchors yield validation errors; cancelled path releases claims.

### E-003 Customer arrival and journey (P0/P1)

- Spawn customers using pack-configured rate, capacity limits, archetype weights, business hours (optional), and seed. Suppress spawns if entry/queue is full.
- Customers create service requests through a declarative finite workflow. Each stage may require a resource, free facility slot, employee or timed autonomous activity.
- FIFO is default queue discipline; explicitly configured priority may break ties. Patience declines while waiting, not while an accepted service is actively underway.
- Support request variants, cancellation on timeout and departure. Clear all owned reservations, queued requests and timers on exit.
- Satisfaction changes from wait, successful/failed service and quality. Use readable indicators, not only color.
- P1: optional services based on archetype preferences, cooldown and facility availability; guests can decline optional requests. An unavailable prerequisite should not stall their primary journey.
- Keep customer simulation event-driven; no LLM or network call for NPC decisions.

**Acceptance:** customer can complete one visit end-to-end, leave dissatisfied if unserved, and never occupy two mutually exclusive facilities. A full business does not spawn unbounded customers.

### E-004 Facilities, capacity and reservations (P0)

- Facilities support instance creation, occupancy slots, inventory, operational state and independently configurable service definitions.
- Generic slot states: available, reserved, in-use, unavailable (e.g., maintenance). Workflows define how slots return to available.
- Reservation is atomic for the required set of resources. Release on completion, cancel, lease timeout, despawn or forced relocation. Queued request does not reserve partially.
- Prevent duplicate assignment even if multiple actors compete for last capacity.
- Facility upgrades may change slot capacity, service quality, timing, storage, revenue or visuals. Capacity changes never evict active occupants or lose their resources; defer unsafe operations.
- Facility states are independent of visuals; e.g., dirty tile overlays are triggered by reported state.

**Acceptance:** two eligible customers competing for one slot yield exactly one reservation; upgrade mid-service preserves reservations; occupancy equals reservation/usage records after load.

### E-005 Tasks and workflows (P0/P1)

Tasks are generic units of player/worker labor and workflows are ordered or branching compositions of tasks and autonomous steps.

Task lifecycle: Pending → Claimed → Travelling → InProgress → Completed. Alternate terminal outcomes: Cancelled, Failed; retryable work returns to Pending. Completion is transactional and idempotent.

- A service or facility state change generates eligible tasks; tasks use stable deduplication keys (request ID + stage + target).
- A worker or player claims an eligible task; validate prerequisites, skill, resource capacity, position and claim lease. Claim is exclusive.
- Duration is measured in ticks. Leaving a task cancels or pauses progress according to its definition. P0 defaults to reset unfinished progress, releasing inputs not consumed.
- Reserve inputs before work; consume them only when completion commits. Apply outputs, rewards and next stage atomically. If a prerequisite goes invalid, abort and release.
- Supported reusable primitives: wait, reserve, route, perform, consume, produce, transfer, transact, release, emit event, advance state, choose next edge, grant objective progress.
- Config condition operators: equality, numeric comparisons, all/any/not, tag matching, has resource, available slots, prerequisite complete. No arbitrary eval or untrusted JS.
- Declarative workflows must have bounded loops or explicit external triggers, reachable terminal states and valid reference IDs. Extensions use reviewed typed registries, not arbitrary config scripts.

**Acceptance:** interruption cannot consume inventory or grant partial revenue incorrectly; duplicate completion is ignored; work with insufficient input reports actionable reason.

### E-006 Worker scheduling and automation (P0/P1)

- Hire from defined role catalog with cost, skills, default speed, carrying capacity and service efficiency. P0 has one worker; P1 supports multiple instances/roles.
- Assignment filters open tasks by role permission, reachability, prerequisite resources, area and existing ownership.
- Simple deterministic scoring: urgency + age bonus + player-defined priority – travel cost – switching cost. Stable tie-break by ID. Reevaluate on completion, cancellation, new urgent task, or small periodic intervals; do not constantly preempt.
- Worker claims task, routes, completes, then returns to idle anchor or chooses next task. If resource is missing, logistics tasks may be generated. Reserve before moving.
- Player and employee use identical workflow primitives, claims and completion, with different control sources.
- P1 role specialization, upgrade, assign department, pause/reassign safely after current task. Display idle/working/blocked and cause. No wages or dismissal in P0; costs are upfront investments.
- Player may help when staff bottlenecked, but cannot double-claim tasks. Staff are useful without always outperforming the player.

**Acceptance:** one employee can repeatedly complete their permitted tasks without input; two workers never duplicate work; unreachable task becomes blocked rather than spinning; supply shortage resolves when stock is restored.

### E-007 Inventory and logistics (P0/P1)

- Items have stable IDs, units, stack limits, optional tags and presentation keys.
- Containers (actor, facility, storage) have capacities and allowed tags; support quantity caps and reservations.
- Transfer takes from source only what target can receive. Never create negative quantity or exceed capacity. Committed transfers are recorded with reason and IDs.
- Replenishment triggers at low threshold; jobs can pick up from storage and deliver to target. Prevent multiple idle delivery jobs for same deficit.
- P0 abstract infinite supply source for selected starter resources plus finite carrying capacity. P1 selected supplies cost money or require production, bounded stock, and automatic restocking with explicit affordance.
- Full container, unavailable supplier or invalid destination leaves task actionable, not silently lost.
- Represent consumables and reusable equipment separately. Optional reusable items travel through clean/in-use/dirty states, rather than being conjured or duplicated.

**Acceptance:** carrying/storage/consumption conservation verified under cancellation, simultaneous transfers and save/load.

### E-008 Economy, currency and settlements (P0/P1)

- Multiple configurable currencies supported, but P0 uses a single earned site credit account. No premium currency necessary.
- Ledger is authoritative, integer-valued, with unique transaction IDs and audit trail. Rejected purchases cannot change balance or unlock state.
- Settle service revenue exactly once at a defined milestone, not on animation completion. Tips or bonuses have independent event IDs.
- Optionally represent earned-but-uncollected credits in a pending account and transfer to spendable wallet through interaction; never mint money twice. P0 credits automatically; later physical pickups can be enabled per pack and accessible alternate collection provided.
- Costs: hiring, room/facility unlocking, supplies if enabled, productivity, capacity and upgrades. Avoid recurring wages and upkeep until core is balanced.
- Economy system provides quotes with cost and effect preview; revalidate prerequisites and balance at commit time.
- Report earnings/minute, conversion rate, service bottlenecks, throughput and investment payback in dev overlay and operations summary.

**Acceptance:** 1000 seeded transactions preserve nonnegative spendable wallet; failed quote or repeated purchase command cannot spend twice; reload during FX yields one settled transaction.

### E-009 Progression and expansion (P0/P1)

- Graph of prerequisites (goal, reputation, prior upgrade, facility/zone, currency). Content author defines required conditions and prices.
- Unlocks are repeat-safe and persisted. Reveal locked content with reasons and expected benefit. Purchasing an expansion opens geometry and creates only configured facilities.
- Progression tracks service milestones and reputation independently of currency. Level/rank is derived from thresholds and cannot regress from cosmetic choices.
- Rewards grant on milestone completion with unique reward receipt. Avoid feedback loops granting unlimited currency from qualifying purchases.
- P1 multiple property/site definitions, persistent per-site state, explicit completion criteria, choice of next site. Unvisited sites remain suspended in first release; optional offline accrual separately calculated.
- Upgrades support bounded level chains, modifiers e.g. speed, service duration, throughput, quality and storage. Multiplication order explicit; display resulting values.
- Decor selection changes asset IDs and optional non-power badges; grant no extra rank for paid skins.

**Acceptance:** unlock graph has no cyclic mandatory prerequisites; no inaccessible required goal; all milestone rewards claim once; switching sites preserves independent site state.

### E-010 Goals, onboarding and rewards (P0/P1)

- Goals listen to domain events or evaluate state conditions. Support counts, spend, service quality and facility/worker unlocks.
- Tutorial is a generic step graph: highlight control, perform first move, fulfill first service, purchase improvement, hire employee. No hard-coded hotel tutorial in engine.
- Tutorial is dismissible, skippable/resettable; must not gate basic controls permanently. Resume correctly after refresh.
- P1 service contracts with optional constraints and time budgets, fixed transparent reward, cooldown, clear failure outcome. Failure does not erase previous progress.
- Daily challenge and streak mechanics optional; never punish absence. Offline core unaffected.

**Acceptance:** tutorial transitions once when the expected event occurs; reload resumes or skips correctly; goals aren't completed from presentation-only actions.

### E-011 Timed modifiers, cosmetics and live content (P1/P2)

- Generic additive/multiplicative stats with explicit scope, cap and duration, resolved in deterministic order; expiry based on active ticks unless specifically defined otherwise.
- Optional earned timed bonuses; no ad gating, paid speed progression or unbounded bonus stacking in MVP.
- Cosmetic registry, unlock flags, selection, preview; no movement or service advantage from appearance alone. Original costumes and companion designs may be added.
- P2 event definitions: start/end UTC, isolated event objectives/currency, unique reward receipts, event pack, and fallback when event unavailable. Cosmetic rewards retained if policy says so. Event expiry resolves inventory/reset behavior explicitly.
- Optional event pass and leaderboards are later products. A public leaderboard needs server-side validation or authoritative simulation; do not trust local saves. No randomized paid prizes in this design.

**Acceptance:** modifier expires once, event cannot claim twice, locked skin cannot equip, expired event doesn't break main save. Offline core always works.

## 7. Three.js web client functional requirements

### V-001 Scene and presentation

Use a distinctive stylized miniature-diorama aesthetic: angled orthographic view, original characters and signage, soft teal/navy hotel furnishings with warm timber and brass accents; café uses cream and terracotta. These are proposed design choices, not a mandate to reproduce reference visuals.

- Render immutable scene definitions (original geometry/models, stable anchor IDs) and dynamic snapshot entities; renderer maintains ID → Object3D map.
- Orthographic follow camera, optional zoom and bounded camera panning, floor cutaways where needed. Keep character and actionable targets visible even near map edges. Separate camera jitter/animation from simulation.
- Use GLTFLoader for original glTF/GLB models, AnimationMixer for per-entity idle/walk/work loops, texture/mesh reuse, responsive canvas.
- Repeated furniture/props can use InstancedMesh. Pool transient FX and indicators; dispose unused GPU resources on site change. Avoid assigning individual dynamic shadows to all NPCs.
- State overlays: progress, queue positions, work requests, blocked status, item count, goal marker; use symbols or label plus color.
- Animations: walk, interact, carry, clean, prepare, idle, satisfied departure, level-up feedback; always have fallback if animation missing.
- Audio: light service sounds and music controls, user-gesture audio unlock, mute by default until permitted. No audio dependency for gameplay.
- Model load failures show placeholder with same anchors, bounds and behavior. Clear load error, option retry without state loss.

### V-002 Rendering and simulation synchronization

Use WebGLRenderer and setAnimationLoop (see [T1]). Accumulate elapsed frame time into fixed simulation ticks, interpolate position between last/current snapshots for visual smoothness. Do not tie animation event callbacks to work completion. Apply render FX from domain event IDs once; skip stale cosmetic effects after load. Render no active frames while hidden/paused except when needed for UI.

Three.js axes: domain coordinates mapped to X/Z; Y is visual elevation, except explicit floor/portal metadata. Renderer picking uses raycaster to map canvas selection to validated entity/anchor IDs; authoritative command validates distance and availability.

### V-003 Controls, screen layout and accessibility

- Mobile: portrait-friendly responsive layout with touch steer, thumb-reachable interactions, readable top-level balance, goal and menu; landscape supported. CSS safe-area insets. Only suppress scroll/gesture on active gameplay input region.
- Desktop: keyboard movement, mouse selection, pause via Escape, accessible menus; no key conflicts when typing.
- Original HUD: compact site name and ledger, operations status, current objective, collapsible management drawer, selected facility/work context. Use semantic HTML for actionable controls and labels.
- Panels: pause/settings, purchase quote, staff roster, site portfolio, operations board, goal log, cosmetic selection, save export/import. No redundant confirmation for trivial movement; confirm destructive reset/import and large spends if configured.
- Show actions with disabled reason (cost, skill, prerequisite, capacity or stock). Text size and colors readable; reduce motion, audio toggle, high contrast, keyboard focus, touch targets ~44 CSS pixels.
- Pointer cancellation, blur and visibility change reset movement. In modals pause simulation in local single-player mode; ensure resumed input is neutral.

### V-004 Browser lifecycle

- Run entirely within modern browser; target Safari on iPhone/iPad and latest desktop Safari/Chrome/Edge/Firefox. Initial support matrix is a testing target, not a verified compatibility claim.
- WebGL2 capability check and helpful fallback page. Handle context loss: pause/save, dispose/recreate graphics when restored, recover world from last authoritative snapshot.
- Mobile page visibility and suspend handling: checkpoint periodically and on visibility changes; do not rely solely on unload. Browser throttling may stop animation loops [T3].
- HTTPS static assets; no required game server. P1 optional service worker for cached app shell and first-pack assets after first load. Version assets by hash; do not mix incompatible manifests/runtime.
- First-load offline is not possible without prior cache. Local saves do not survive deliberate site-data deletion; expose export/import.
- PWA installation optional; game remains functional as a website. No native store features required.

## 8. Data-driven business packs: contract

Every pack provides manifest, world layouts, facilities, services, workflow graphs, roles, items, economy values, customer archetypes, objectives, unlocks, labels/localization, assets, UI theme and supported engine version. IDs globally namespaced (e.g., hotel.room.standard); cross-pack references only to declared common primitives.

**Validation before starting:** schema validation, references/currency/skills, duplicate IDs, reachable unlock graph, spawn/exit paths, task anchors, queue and slot capacity, nonnegative amounts/durations, no unbounded internal workflow transitions, asset fallback coverage. Reject incompatible pack with useful diagnostics.

Illustrative JSON shape (not final schema; IDs/values original):

```json
{
  "id": "harbor-house",
  "schemaVersion": 1,
  "engineVersion": "^0.1.0",
  "currency": { "id": "credits", "initialMinorUnits": 120 },
  "roles": [
    { "id": "hotel.attendant", "skills": ["turnover", "stock"], "hireCost": 150 }
  ],
  "services": [
    {
      "id": "hotel.overnight",
      "queue": "hotel.arrivals",
      "slotTag": "lodging",
      "stages": [
        { "id": "assign", "kind": "reserveSlot" },
        { "id": "welcome", "kind": "perform", "skill": "welcome", "durationTicks": 30 },
        { "id": "stay", "kind": "wait", "durationTicks": 600 },
        { "id": "depart", "kind": "settle", "revenue": 24 },
        { "id": "turnover", "kind": "createWork", "task": "hotel.restoreRoom" }
      ]
    }
  ]
}
```

At the final stage, the service visit releases its reservation and a turnover job marks the slot unavailable until restoration completes. Define this as one atomic effect set; the simplified JSON above omits explicit target binding, location, branch guards and effect schemas. Production schema must specify each. No free-form JS in packs. Use JSON Schema or runtime validators (e.g. Zod), generate TypeScript types from a single contract or maintain verified equivalence. Never use dynamic eval.

## 9. Hotel pack — Harbor House

### 9.1 Concept and content progression

An original small harbor inn grows into a destination retreat. The player starts with a reception desk, two clean guest rooms, a service closet and a modest waiting nook. Add a new wing, amenities, staff, operational goals and then a distinct lodge property. Maps are original logical layouts authored for short routes and visible bottlenecks.

- Site A: Harbor House — starter inn, desk, small room wing, closet, pantry.
- Site B: Orchard Retreat — new guest flow, more service capacity, leisure facilities.
- P1 permits return to existing sites. Each has its own earned balance, unlocks and stored state; account cosmetics and reputation milestones shared. Transfer of money between sites is off by default to keep progression meaningful.

### 9.2 Primary guest journey

```mermaid
stateDiagram-v2
  [*] --> Arriving
  Arriving --> Waiting: queue has space
  Waiting --> Departed: patience expired
  Waiting --> Admitted: service + available room
  Admitted --> InRoom
  InRoom --> OptionalService: request amenity
  OptionalService --> InRoom: complete or abandon
  InRoom --> CheckingOut: stay finished
  CheckingOut --> Departed: settle / release
  Departed --> [*]
```

- Arrival → join reception queue → reserve ready room → reception work → move to room → visit timed stay → optional amenity → check out → revenue settlement → depart.
- A room stays unavailable after checkout until the turnover workflow completes. Each guest has a visit ID and unique settlement.
- If no room is ready, guest waits; urgent room restoration gets higher scheduler priority. If patience expires before admission, release reservations and record lost demand.
- P1 guest profiles vary stay duration, amenity preference, patience, spending and quality expectations within bounded ranges. No real personal data or stereotypical protected traits.
- Checkout auto settles for P0; physical cash pickup and explicit checkout-work variants can be enabled later if useful. Clean room restoration earns no separate fake customer charge.
- Display guest intent and room availability in HUD. Optional amenities must not monopolize a room or create an endless loop; cap optional requests per visit.

### 9.3 Facilities and operational requirements

| Facility | Guest-facing flow | Player/staff work | Revenue and upgrades | Priority |
|---|---|---|---|---|
| Reception | Arrive, queue, room assignment, checkout | Welcome/check in, optional checkout | Room visit settlement; additional counter, speed | P0 |
| Guest room | Reserve ready room, occupy, depart | Restore after departure; deliver item if required | Rate/quality, room capacity, decor | P0 |
| Service closet | No customer access | Pick up supplies; return used items | Storage/carrying capacity; stocked access | P0 |
| Restroom | Wait, occupy free stall, exit | Replenish tissue; restore if needed | Optional service credits; capacity/storage | P1 |
| Snack station | Queue, purchase, leave | Refill products from pantry | Per sale; quantity/capacity/selection | P1 |
| Breakfast lounge | Seat, order, eat, leave | Prepare, carry meal, clear table | Meal; seats, prep speed, table turnaround | P1 |
| Parking area | Arrive at gate, receive slot, depart | Admit vehicle, resolve occupancy/release | Parking fee; slots, gate service time | P1 |
| Leisure courtyard / pool | Request visit, occupy lounge slot, leave | Deliver fresh towels, tidy loungers, return laundry | Amenity fee; lounge/towel capacity | P1 |
| Laundry / utility | Internal dirty-to-clean transformation | Carry returned linens, process and restock | Enables room/leisure throughput; cycle time | P1 |
| Decor studio | No guest queue | Preview & apply original styles when safe | Cosmetic choices; separate upgrade stats | P1 |

Facility-specific detail:

- **Room:** available/ready → reserved → occupied → turnover required → restoring → ready. Ready is the only assignable state. Restoration needs eligible staff and supplies; completion clears dirty marker and updates reputation. Visual clean/dirty states are derived.
- **Restroom:** a visit consumes a tissue unit; if none, block entry or offer alternate facility. Refill action transfers stock. Guest leaves after timer; no real hygiene simulation required.
- **Snack station:** purchase reserves a product, commits debit of stock and revenue once; no vend when out of stock. Refill creates logistics task.
- **Breakfast lounge:** table reservation → capture order → prepare item using ingredient stock → deliver → eat → settle → dirty table → clear. Cook and server skills can differ. Cancelled order releases unproduced inputs and assigns cleanup if necessary.
- **Parking:** vehicle proxy (optional low-poly representation); reserve bay only after successful admission. Release at depart/timeout. Avoid simulating vehicle physics.
- **Pool:** lounge slot and clean towel reservation → use → return dirty towel → tidy lounge → available. Hotel guest may skip if full; towel shortage signals replenishment. No water physics.
- **Laundry:** input dirty items → process timed batch → clean output. Block start if output capacity unavailable; transfer returns inventory. Require no real water or energy modeling.
- **Decor:** preview available styles, confirm cosmetic change, defer unsafe geometry changes until slots free. Layout edits never move occupied guests.

### 9.4 Staff catalog

| Role | Skill tags | Core duties | Upgrade levers |
|---|---|---|---|
| Front-desk host | welcome | Admit/checkout visitors | Speed, handling duration |
| Attendant | turnover, stock | Restore rooms and supplies | Speed, work duration, carry capacity |
| Runner | transport, stock | Replenishment, delivery | Speed, carry capacity |
| Prep worker | prepare | Prepare breakfast items | Batch/duration |
| Server | deliver, clear | Meal delivery, clear tables | Speed, work duration |
| Grounds host | admit, leisure | Gate and outdoor amenity operations | Speed, handling |
| Utility worker | process, transport | Linen processing | Batch capacity, duration |

Initial player has all starter skills. Roles are definitions, not code classes. Hire availability and controlled area are unlock conditions. Employees reserve work; when idle display reason (no tasks, missing stock, inaccessible target). Staff can be reassigned to compatible departments.

### 9.5 Initial pacing and economy hypothesis

All example numbers are proposed tuning seeds; validate by headless runs and playtesting. At 20 Hz:

| Parameter | Initial value |
|---|---:|
| Starting wallet | 120 credits |
| Ready rooms | 2 |
| Arrival interval | 12 seconds (with floor/cap on backlog) |
| Guest patience | 35 seconds |
| Check-in base work | 1.5 seconds |
| Stay duration | 30 seconds |
| Room turnaround base work | 3 seconds + travel |
| Room checkout revenue | 24 credits |
| First room expansion | 90 credits |
| First attendant | 150 credits |
| Move speed | 2.5 grid units/sec |
| First speed upgrade | 60 credits, +15% |
| First reputation milestone | 5 satisfied stays |
| Additional rooms | 160, 230, 320 credits |
| Typical amenity charge | 3–12 credits |

Model throughput as minimum of arrival rate, room availability cycle rate, desk handling and turnover service rate. For instance, two rooms with 30-second stay and 3-second turnaround alone support ~3.6 visits/minute before travel and waiting. Desk/arrival bottlenecks reduce that. Revenue ≈ completed visits/min × room rate + amenity completions/min × fee – enabled expenses. At 3 completed visits/min and 24 credits each, gross room revenue is ~72/min; first hire at 150 should be attainable within a few productive minutes from initial balance. Do not assume actual player yields until measured.

Targets: first customer served within 15 seconds; initial upgrade within 1–3 minutes; first worker within 3–6 minutes (depending on investment order); see a useful automation benefit within two worker jobs; no progression stalls if the player makes reasonable purchases. Guarantee a free starter service and recovery supply route.

Example reputation: completed satisfactory visit +1; optional contract bonuses; rank thresholds 5, 15, 35, 70 completed quality units (proposed). Avoid a single mandatory upgrade order: extra capacity vs speed vs automation should feel distinct. If inventory purchases can consume all credits, always retain a recoverable low-cost service path.

### 9.6 Hotel completion and long-term goals

- Deliver guest service quality target, unlock original property zones, operate key departments, and meet capacity goal to complete site.
- Optional hotel contracts: reduce average queue wait; complete a run of clean room checkouts; stay stocked across service period; balance lounge and room throughput.
- Player sees why goals are unmet and chooses improvement. Site completion opens next business location, not a forced reset.
- Cosmetic collections and event-themed decor are independent of mandatory progression. No imported/reference hotel levels, dialogue, art, skins, names or exact upgrade curve.

## 10. Reusability proof — Corner Café

A small counter-service coffee shop tests services with produced items, multiple concurrent orders and table turnover, not merely renaming hotel rooms.

**Café journey:** enter → take place in order queue → place order → pay after fulfillment → choose takeaway exit or sit in a table slot → finish → leave → table becomes unavailable pending cleaning.

**Facilities:** counter/order queue, beverage machine (production), pastry display (inventory), ingredient store (stock), pickup shelf (handoff), tables (reservable slots), dish station (cleanup).

**Tasks:** take order, make beverage (consume ingredients/create beverage), package/deliver, settle order, clear table, replenish ingredients. Staff: cashier, barista, runner. Upgrade larger counter throughput, second machine, storage, more seats. New customer preferences affect order recipes and patience.

**Pack-only changes:** recipes and item IDs, workflows/conditions, equipment slots, roles, queue locations, prices, original café props and theme, goals, terminology, layout, tutorials. Shared engine supports all directly via definitions.

**Validation scenarios:**

1. A takeaway order uses no table; a dine-in order reserves one table; both pay once.
2. Simultaneous baristas cannot produce two drinks against one recipe's reserved ingredients.
3. Out-of-stock item creates replenishment work and is unavailable until restored.
4. A dirty table cannot be assigned; cleaner frees its slot.
5. A canceled order releases unconsumed inputs; if a drink was produced, route to waste/refund policy.
6. Save/load after payment before customer's departure must produce one receipt.
7. Hotel and café tests pass against the same compiled engine; no checks such as `if (packId === 'harbor-house')` within generic packages.

### Future businesses

| Business | Reuse | Likely legitimate new primitive |
|---|---|---|
| Retail shop | Stock, shelves, cart, checkout, queue, staff | Multi-item basket |
| Car wash | Arrival, service slot, wait, cleaning, upsell | Vehicle-size/slot constraints |
| Restaurant | Order, recipe, production, tables, serve and clear | Multi-dish synchronization |
| Gym | Membership/visit, equipment reservation, sanitation, capacity | Recurring subscription if desired |
| Laundromat | Batch processing, machine slots, timed wait, collection | Customer-owned item lifecycle |
| Salon | Appointments, chair slot, skills, service queue | Booking/appointment scheduler |

Don't implement these hypotheses until needed. A new pack must use existing primitives where natural; if a genuine shared primitive is missing, add it with generic API and tests, not a special case.

## 11. Persistence, offline and privacy

### S-001 Local saves

- IndexedDB repository stores save slots, pack/engine/schema versions, revision, authoritative world snapshot, RNG state, tick, task claims, ledger receipts, progression, settings and last saved wall-clock timestamp. Asset objects and DOM state excluded.
- Serialize state into plain structured data. Put main save and backup revision in one transaction. Keep most recent good snapshot; validate/cross-check invariant on load. Checkpoint every ~10 seconds and after critical purchases/rewards with throttled writes; visibility change triggers best-effort save.
- Explicit migration chain vN → vN+1, immutable inputs, migration tests and backup before commit. Missing pack/version shows error and export option, never silently reset.
- Export/import JSON with schema + integrity validation. Treat imports as untrusted, size limit, reject unknown executable content, confirm overwrite. No promise of tamper resistance for local saves.
- Single writer per save slot across tabs: use browser coordination with a lease/revision guard and explicit conflict resolution. If another tab owns the save, enter read-only or offer takeover after lease expires. Compare revisions in transaction.
- Storage quota/blocked errors visible, keep current in-memory state and allow export. Explicitly label local-only persistence.

### S-002 Offline behavior

Two meanings: (1) website loaded/cached and network absent, play entirely as normal; (2) time spent with tab closed or suspended, optional passive earnings. P0 provides (1) after load; P1 can cache assets and implement (2).

Proposed P1 offline accrual: from a snapshot of configured automated production/service capacity, estimate conservative net earnings over clamped elapsed wall time (max two hours; no player-dependent work). Apply once per resume interval with a unique receipt in same transaction as timestamp update. Do not simulate every absent guest or advance temporary active-tick bonuses. If clock moves backwards, credit zero; cap extreme jumps. If no automated revenue, zero. Show calculation and claim/no-claim behavior clearly. Client clock is not trusted for public rankings or purchases.

### S-003 Optional online extensions

No required network or backend. User authentication, shared scores, sync and cross-device progress are separate P2 projects. If added, isolate via ports: SaveSync, Leaderboard, Entitlements, EventFeed. HTTPS static hosting such as Cloudflare Pages is sufficient for MVP; a Worker/database only if those services become necessary. Validate authoritative economic claims server-side if competitive. Do not advertise impossible offline/background execution.

For a family-oriented Luna Games project, keep telemetry local by default, no trackers or ad SDKs. Opt-in diagnostics if published; document stored data, allow deletion and export, minimize permissions. Any paid offering, child-directed release or online accounts requires separate privacy/platform review.

## 12. Economy and content tooling

- Headless scenario runner accepts pack, map, policy, seed, ticks, spawn overrides. Run seeded automated actor or scripted commands, with or without staff. Produce CSV or JSON for throughput, cash, utilization, average wait, abandon rate, advancement time, queue maxima and invariant failures.
- Dev-only inspector shows entity ID, workflow state, claimed task, navigation path, facility slots, inventory, RNG seed, current tick and recent domain events; fast-forward, step, pause and replay. Disable cheats/debug commands in normal game.
- Content validation CLI checks pack structure, graph reachability and resource conservation. Add schema version tests. Optional map authoring later; begin with simple JSON grid/anchors and debug overlay.
- Use original placeholder primitive meshes until simulation is sound; then model in Blender or another tool and import glTF. Asset catalog names mapping to original model/texture/animations; asset license manifest. Separate logical collision and anchors from mesh geometry.
- Balance regression baseline: run at least 100 seeds for standard and overloaded scenarios, publish median and tails; no invariant failures. Track automated earnings vs active play, avoid either strategy dominating without meaningful tradeoffs.

## 13. Non-functional requirements (initial budgets)

Targets, not measured claims.

| Category | Target / acceptance |
|---|---|
| Performance | Desktop 60 FPS target; representative mobile Safari ≥30 FPS sustained in 10-minute run; profile on actual phone |
| Simulation | 20 Hz, ≤5 ms p95 per core tick on target desktop and ≤10 ms mobile at reference load |
| Reference load | 60 active NPCs, 20 facilities, 150 tasks; no unbounded entity/task growth |
| Rendering | Aim ≤150 draw calls in typical mobile view, reasonable geometry/texture budget, adjustable pixel ratio max ~1.5 initially; measured rather than assumed |
| Loading | Initial playable graybox ≤3 s after assets on normal connection; target compressed first pack ≤15 MB, progressive load further packs |
| Responsiveness | Input acknowledged next tick, visual feedback in ≤100 ms under normal load |
| Reliability | 60-minute soak; save corruption and denied storage recover gracefully |
| Accessibility | Keyboard navigation and controls; touch targets; text/symbol for state; reduced motion/mute; no reliance on sound alone |
| Security | No eval for pack definitions, sanitize DOM labels, CSP when hosting, validate import, no secrets in client bundle |
| Maintainability | Strict TypeScript, portable core with no DOM/Three imports, schema validation, repeatable build/test, versioned content |
| Privacy | No external calls required; no tracking by default |

Reference real-device targets to select at milestone M0. Use profiling before introducing Web Workers; a main-thread fixed-step core is simplest first. If measurements require a worker, keep commands/snapshots serialized and test worker and synchronous adapters equivalently. Do not introduce network or physics engines solely for abstraction.

## 14. Testing strategy and acceptance scenarios

### Levels of tests

- Unit (Vitest): money arithmetic, reservations, item transfer, PRNG, condition evaluation, task selection, modifiers, progression.
- Integration/headless: seeded multi-agent workflows, state transitions, migrations, replay parity and invariants. Use simulated clocks, not real sleeps.
- Browser (Playwright): desktop/mobile viewport, keyboard/touch-like paths, panels, reload, storage failures, offline cached experience, resize, pause. WebKit browser automation does not substitute for physical iOS testing.
- Visual/QA: original scene readability, occlusion, model fallbacks, touch ergonomics, animation/audio, frame pacing and WebGL context recovery.
- Balance: scenarios completed by manual play and automated policy; reproduce issues by seed + command log.

| ID | Scenario | Expected result |
|---|---|---|
| T01 | Fresh start, enter first task | Clear instruction; customer assigned available slot |
| T02 | Both actor sources claim task | One owner, one completion |
| T03 | Last room competed for | One reservation, other customer stays queued |
| T04 | Wait exceeds patience | Departs, releases reservations, no charge |
| T05 | Occupied room upgraded | Valid reservation retained; deferred structural update |
| T06 | Walk off active task | Cancel per policy; resources returned, no money |
| T07 | Refill when target nearly full | Transfer limited to free capacity |
| T08 | Purchase with insufficient funds | Rejection, unchanged state |
| T09 | Duplicate purchase or completion command | Idempotent result; no extra money |
| T10 | Hire attendant and leave alone | Attendant resolves matching pending turnover jobs |
| T11 | Worker route blocked by expansion | Replan or release with visible reason |
| T12 | Refresh during room stay / checkout | Same guest and timers, one eventual settlement |
| T13 | Refresh during purchase animation | Only committed upgrade retained; no duplicate spend |
| T14 | Two tabs save same slot | Single-writer guard prevents silent overwrite |
| T15 | Corrupt/older save | Restore backup or migrate; no silent reset |
| T16 | Background tab then return | Pause/save; bounded offline credit if enabled |
| T17 | Lost WebGL context | Recreate render state, preserve simulation |
| T18 | Network disconnected after load | Core game fully playable without remote calls |
| T19 | Low-money and shortage | Recovery route remains available |
| T20 | New pack with invalid reference or unlock cycle | Reject before running with diagnostic |
| T21 | Café order with recipe and table | Generic services/claims/inventory work |
| T22 | 100 seeded runs + stress | No negative money/items, duplicate IDs or leaked reservations |
| T23 | Switch property and return | Independent site states intact |
| T24 | Expired optional bonus/event | Valid expiry and receipt; base game unaffected |
| T25 | Keyboard/touch cancel and modal overlay | No stuck movement or accidental purchase |
| T26 | Identical input schedule, different rendering FPS | Same headless result and ledger |
| T27 | Save quota denied | Visible warning and manual export still available |

Blocking invariants: nonnegative wallet/stock; one owner per task/slot; every settlement unique; every active entity references valid content; no orphan claims or inventory reservations after cancel/despawn; no impossible mandatory progression; simulation advances independent of render timing.

## 15. Implementation roadmap

| Milestone | Deliverable | Readiness gate |
|---|---|---|
| M0 — foundation | Repo, strict TS, commands/events schema, fixed clock, seeded RNG, test/CI, first Three.js graybox, real browser test | Sim with no canvas; same seed replay; live phone/desktop render |
| M1 — service slice | One room/service chain, player controls, queues/slots, work, currency and task HUD | End-to-end visit, collect settlement, restore |
| M2 — automation and growth | Staff scheduler, hire/upgrade, inventory, map expansion, goals, save | 10-minute playable hotel; reload and concurrency tests |
| M3 — reuse gate | Tiny café authored from exact same abstractions, recipes and tables, headless comparisons | Both packs pass; zero business-specific branches in core |
| M4 — hotel completion | All P1 facilities, quality and contract systems, second site, content and pacing | At least one completion path; all facility acceptance scenarios pass |
| M5 — polish | Original assets, UI/accessibility, sound, browser lifecycle, cache, budget profiling | Usability on actual phones and desktop; no blockers |
| M6 — platform maturity | Pack authoring, additional businesses, optional services as justified | Each new primitive reviewed against multiple packs; no regression |

For solo learning, finish M0–M2 before adding fancy graphics. M3 is non-negotiable before full hotel build-out. Define small implementation stories for each E/V/S feature and test; each pull request must state requirements covered, tests added, assumptions and demo steps. Pin dependencies and record decisions in ADRs.

### Suggested first implementation backlog

1. Create core tests for deterministic ticks, spawn, queue and unique reservations.
2. Add headless service simulator with one generic facility and one worker, no renderer.
3. Add typed input commands, collision/pathfinding, task claims and domain events.
4. Connect Three.js placeholder scene to snapshot, implement WASD + touch.
5. Create hotel pack (two rooms), revenue ledger and operations HUD.
6. Add one expansion and employee automation, prove progression and economy.
7. Save/restore mid-visit/mid-task, migration and failure behavior.
8. Package café data including recipe and table workflow; fix only shared abstractions.
9. Profile slower devices and expand hotel amenities.
10. Add polished original assets and accessible UX, then deploy static build.

### Definition of done for a feature

- Functional behavior and explicit rejection/failure cases implemented.
- Tests deterministic and passing; no regression in either pack.
- Relevant configuration and authoring examples documented; engine has no pack-specific logic.
- Persistence and lifecycle implications verified.
- Debug state is inspectable; player-facing interaction clear.
- Issues, assumptions or intentionally postponed work recorded.

## 16. Risks and decisions still open

| Risk | Mitigation |
|---|---|
| Building a universal engine before a game | Two small concrete games; only generalize proven shared semantics |
| Recreating reference instead of learning genre | Original mechanics emphasis, layouts, assets, terms and tuning; no reference assets |
| NPC deadlock or conflicting reservations | Atomic leases, stable scheduling, bounded retries and scenario tests |
| Progression too grindy or automation too strong | Fast headless balance runs + real playtesting, no paid rescue mechanics |
| Mobile browser throttling and GPU loss | Separate simulation from render, suspend/save, profile and recover |
| Local data eviction/multi-tab races | Export/backup, single writer, revision checks, clear recovery |
| Content DSL becomes a programming language | Small typed primitive catalog, validate graphs, reviewed extensions only |
| Impossible to prove every reference feature | Explicit evidence map and scope; don't invent hidden rules |

**Decisions made for this draft:** browser-only; TypeScript; Three.js render adapter; 20 Hz deterministic fixed step; initial grid navigation; static deployment; data-driven task/workflow packs; single-player local storage; hotel first, café reuse proof; no mandatory ads or IAP; initial pacing targets and original art direction. These are proposals except browser and Three.js, which were user requirements. Benchmark and refine any numeric defaults.

Open decisions before production: exact supported device baseline, final title and art style, actual offline accrual policy, economy and staff tuning based on playtests, whether assets are authored or commissioned, PWA cache scope, whether a public game requires a backend, privacy/monetization policy, how deep the room customization editor should become. Do not block first playable slice on those choices.

## 17. Sources and research notes

Public research retrieved December 22, 2026. The feature study is paraphrased; no reference assets or game levels are included. Third-party guides are dated observations, not guarantees about the current build.

- **R1 — Apple App Store, My Perfect Hotel:** https://apps.apple.com/us/app/my-perfect-hotel/id1635760774 — iOS description, version history, purchase listings and platform features.
- **R2 — Google Play, My Perfect Hotel:** https://play.google.com/store/apps/details?id=com.master.hotelmaster — independent official platform listing for service/facility feature families.
- **R3 — Level Winner, My Perfect Hotel guide (2022):** https://www.levelwinner.com/my-perfect-hotel-saygames-guide-tips-tricks-strategies/ — historical player-facing mechanics such as upgrades, progression, movement and optional boosts. Lower confidence for current behavior.
- **R4 — SayGames, A New Destination Opens (April 23, 2026):** https://blog.say.games/posts/a-new-destination-opens-the-barbie-dream-hotel-in-my-perfect-hotel — evidence for event content, separate location and retained cosmetics, not design material to copy.
- **R5 — SayGames, GamesBeat interview (June 16, 2026):** https://blog.say.games/posts/why-saygames-teamed-up-with-barbie-for-my-perfect-hotels-first-third-party-ip-integration--exclusive-interview-with-gamesbeat — event/live-service context.
- **T1 — Three.js WebGLRenderer docs:** https://threejs.org/docs/pages/WebGLRenderer — rendering and animation loop.
- **T2 — Three.js InstancedMesh docs:** https://threejs.org/docs/pages/InstancedMesh.html — repeated assets and draw call reduction.
- **T3 — MDN requestAnimationFrame:** https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame — visibility/throttling rationale.

---

**Success criterion:** Luna Games can build a second, distinctly different service business mostly by creating a content pack, while the first hotel remains a complete, fun game. The engine has earned its abstractions only when both run on the same tested runtime.
