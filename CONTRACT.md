# Bread & Iron • The Danube Crisis, 1887 — Shared Module Contract

ES modules, plain JS, named exports. No side effects or automatic work on import.
Project root: `.`. Production assets local only (`/art/*.jpg`).
No git commits, servers, or edits outside your assigned files.

## Studio Motto & Core Values
> **"Iterate like a fucking mad man until you find the fun."**
**Humble** (evidence over ego) · **Entrepreneurial** (own outcomes end-to-end) · **Pragmatic** (workable beats perfect) · **Scientific** (hypotheses + playtest + sim data) · **Relentless** (push through rough edges) · **Fearless** (bold swings when play plateaus).

## Design North Star & 30-Second Hook Gate
> "The strategic depth of a Paradox game, the physical satisfaction of Factorio, and the approachability of a great board game."
Two industrial powers fighting over **one single river valley**. Razor-tight 3 commodities (`grain`, `steel`, `shells`) + train slots/routes. Zero bloat.
**Core Unique Hook:** War and civilian survival competing for the **same scarce rail capacity** — every train sent with shells to seize a crossing is a train that can't carry grain or steel. Do **not** bolt on extra parallel systems or extra resources to simulate depth.
**30-Second Hook Gate:** Cold load → immediate wonder → 1-click Start → clear living tension → satisfying first train run within 30–60 seconds.

## Visual Palette & Reference
Art references (READ-ONLY): `local-references/art/{cover,atlas,works,winter,press,front}.png`
Optimized runtime copies: `/art/{cover,atlas,works,winter,press,front}.jpg`
Palette (5-ink block print + diorama):
- Midnight petrol / Ink: `#162e32`
- Fibrous cream paper: `#f4ebd9`
- Vermilion sun / East rival: `#b64126`
- Petrol teal / West player: `#1a6e70`
- Wheat ochre / Grain: `#edc77e`
- Tarnished brass / Rails & trims: `#c59b43`
- Steel slate: `#6f8087`

## 1. Core Simulation (`src/rules.js` — LOCKED v0.1, see `RULES.md`)
- Exports: `createGame(seed = 1887)`, `legal(state, side)`, `inspect(state, side, orders)`, `resolve(state, westOrders, eastOrders)` (plus constants if present).
- Immutable: never mutates input `state`.
- `side = 'west' | 'east'`.
- `state = { seed, turn: 1..8, maxTurns: 8, west, east, bridge, ford, events: [], history: [], winner: null | 'west' | 'east' | 'draw' }`.
- `sideState = { grain, steel, shells, score, slots, works: boolean, spur: boolean, hunger: number }`.
- `bridge, ford = { owner: null | side, west: number, east: number }`.
- Orders: `'bread'`, `'bridge'`, `'ford'`, `'spur'`, `'works'`, `'loop'`, `'trade'`.
- `inspect(state, side, orders)` → `{ ok, reason, grain, steel, shells, slots }`.

## 2. Rival AI & Balance Lab (`src/rival.js`, `tests/rival.test.js`, `lab/sim.js`)
- `src/rival.js` exports:
  - `DOCTRINES` — array/map of `{ id, name, tagline }` for `'adaptive'`, `'iron_chancellor'`, `'industrialist'`.
  - `plan(state, side = 'east', doctrine = 'adaptive')` → `{ orders: string[], intent: string, focus: string, doctrine: string, threatTarget: 'bridge' | 'ford' | 'bread' | 'works' | 'loop' | 'spur' | 'trade' | null }`.
  - Deterministic given `(state, side, doctrine)`. ALWAYS returns a legal queue (`inspect(state, side, orders).ok === true`).
- `lab/sim.js`: Runnable via `node lab/sim.js`, runs ≥ 1,000 seeded matches (including doctrine vs doctrine & heuristic baselines), prints concise JSON/text telemetry (win%, draw%, avg score margin, opening diversity, Turn-4 deficit comeback rate, order pick frequencies).

## 3. Board Coordinate System (`src/layout.js`)
- World `+Y` up, `+X` east (right), `+Z` south (down).
- Camera: slightly oblique orthographic from `(0, 19, 15)` looking at `(0, 0, 0)`, frustum width ~20.
- Ground `y = 0`, river water `y = -0.18`.
- `sites`: `{ wCity, wFarm, wMill, wDepot, eCity, eMine, eMill, eDepot, bridge, ford, port }`.
- `routes`: 12 site-key pairs connecting depots to domestic hubs and Danube crossings/port.

## 4. 3D Tabletop Terrain (`src/land.js`)
- Only imports `three` (and optionally `src/layout.js`). No DOM beyond offscreen `<canvas>` for procedural textures (guard if absent in Node).
- Exports `makeLand()` returning a `THREE.Group` with `.userData.update(dt, elapsed)` and `.userData.setSeason(t)` (`t` in `0..1`, autumn → winter) AND also expose `.group = group`? Better: return `THREE.Group` directly AND attach `group.group = group; group.update = ...; group.setSeason = ...;` so both `const land = makeLand(); scene.add(land)` and `land.update(...)` work seamlessly.
- Winding carved Danube river down `x ≈ 0`, passing through `x = 0` at `z = -2.9` (`ford`), `z = 0.6` (`bridge`), and `z = 3.7` (`port`). Walnut beveled frame, painted-wood province reliefs, raised brass hairline borders, carved ivory alpine rim peaks, wheat furrows west, coal terrace cuts east, animated water + winter ice edges.

## 5. 3D Miniatures (`src/minis.js`)
- Only imports `three`. No DOM access.
- Exports `model(kind, side = 'neutral', opts = {})` returning shadow-casting `THREE.Group` grounded at `y = 0`.
- `kind`: `'city' | 'farm' | 'mine' | 'mill' | 'depot' | 'port' | 'soldiers' | 'engine' | 'wagon'`.
- `side`: `'west' | 'east' | 'neutral'`.
- `opts`: `{ cargo?: 'grain' | 'steel' | 'shells' | null, upgraded?: boolean }`.
- Footprints: `city` ~2.2×1.6 h≤1.6; buildings ~1.6×1.2 h≤1.3; `soldiers` ~0.8 wide; `engine` ~0.85 long × 0.38 wide facing `+X`; `wagon` ~0.65 long × 0.34 wide facing `+X`.
- Optional `.userData` hooks on returned groups:
  - `setLit(intensity)` (0..1 warm amber windows on `city`)
  - `setFurnaceGlow(intensity)` (0..1 firebox/stack glow on `mill`/`engine`)
  - `setUpgraded(bool)` (show/hide extra stack/furnace on `mill`)
  - `setCargo(type)` (`'grain' | 'steel' | 'shells' | null` on `wagon`)
  - `setBannerOwner(side)` (`'west' | 'east' | 'neutral'` on `soldiers`/structures)
  - `spinWheels(radians)` (on `engine`/`wagon`)

## 6. 3D Railways, Trains & VFX (`src/rails.js`, `src/vfx.js`)
- `src/rails.js` exports `createRailNetwork(sites, routes, modelFn)` returning:
  - `group`: `THREE.Group` to add to scene.
  - `setSpurBuilt(side, bool)`: show/hide northern rail spur + half-trestle to `ford` (`wDepot`↔`ford`, `eDepot`↔`ford`, plus full ford crossing when either built).
  - `setLoopBuilt(side, bool)`: show/hide physical passing-loop siding + extra semaphore at depot.
  - `setCrossingOwner(id, owner)`: update crossing banner/lantern color (`'bridge' | 'ford'`, `'west' | 'east' | null`).
  - `previewRoute(order, side)`: highlight exact route spline for hover/preview (`null` clears).
  - `setStaging(side, orders)`: place visible waiting miniature wagons/trains near depot/approaches reflecting queued or telegraphed orders.
  - `dispatchTrains(westOrders, eastOrders, { onArrive, onComplete, duration })`: animate locomotives + cargo wagons along route curves; invokes `onArrive(side, order, worldPos)` at midpoint/arrival and `onComplete()` when finished. Also supports `skip()`.
  - `update(dt, elapsed)`: advance trains/pulses/animations.
- `src/vfx.js` exports `createVfx(scene)` returning:
  - `spawnSteam(pos, count, scale)`
  - `spawnArtillery(pos)` (muzzle flash, smoke ring, sparks)
  - `spawnBuild(pos)` (brass/dust burst ring)
  - `spawnBreadGlow(pos)` (warm golden shimmer)
  - `setSeason(t)` (`0..1`, snow density)
  - `update(dt, elapsed)`

## 7. Procedural Web Audio (`src/audio.js`)
- Zero external assets, pure Web Audio API, safe before user gesture and under Node/no-AudioContext.
- Exports `createAudio()` returning:
  - `unlock()`, `setMuted(bool)`, `isMuted()`
  - `playClick()`, `playQueue(order)`, `playUndo()`, `playWhistle()`, `playChug(duration)`, `playBuild()`, `playArtillery()`, `playBread()`, `playTrade()`, `playError()`, `playTurnStart()`, `playVictory(won)`
  - `setSeason(t)` (optional gentle wind ambience)

## 8. Cover-Art UI, HUD & Danube Gazette (`src/ui.js`, `src/styles.css`)
- Exports `createUI(rootEl, handlers)` returning controller object:
  - `setScreen(mode)`: `'title' | 'playing' | 'gazette'`
  - `render(vm)`: updates all panels from clean view-model:
    `{ state, draftOrders, inspection, legalOrders, rivalPlan, doctrine, doctrines, resolving, hoverOrder, hoverSite, seasonInfo, projectedSites, lastTurnEvents, audioMuted, showHelp }`
  - `showToast(text, kind)`
  - `setProjectedLabels(items)` (`[{ id, x, y, label, sub, tone, active, owner }]` positioned cleanly in viewport px)
  - `showHelp(bool)`
- `handlers`: `{ onStart({ doctrine, seed }), onToggleOrder(order), onRemoveDraftAt(idx), onClearDraft(), onDispatch(), onHoverOrder(order), onSkipAnim(), onRestart({ sameSeed, doctrine }), onDoctrineChange(doctrine), onToggleMute(), onToggleHelp(), onResetCamera() }`
- Uses `/art/cover.jpg`, `/art/press.jpg`, `/art/winter.jpg` (optional `/art/atlas.jpg`).
- Strictly uncluttered: >=75% unobstructed 3D diorama during `playing`! Zero walls of text.
