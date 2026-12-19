# Bread & Iron — Lead Design & Fun Audit (v0.1 → Champion v2/v3)

> **North Star:** *"The strategic depth of a Paradox game, the physical satisfaction of Factorio, and the approachability of a great board game."*
> **Scope Guardrail:** 1 river valley, 3 commodities (`grain`, `steel`, `shells`), trains/slots, 8 turns. Zero bloat.

---

## 1. Ruthless Mathematical Diagnosis of v0.1 (`src/rules.js`)

v0.1 nails **approachability** (7 orders, 8 turns, clean state), but fails **depth, asymmetry, and Factorio satisfaction**. Exact 8-turn math exposes six structural defects:

### Exact 8-Turn Resource & Slot Ledger (v0.1)
Each side starts identical (`4 grain, 2 steel, 2 shells`, `2 slots`) and gets 7 production ticks (`+2 grain, +1 steel, +1 shell`):
- **Total passive supply:** `18 grain` (9 `bread`), `9 steel`, `9 shells` (zero way to produce extra shells).
- **Total slots:** `16` without `loop`; **`22`** with Turn-1 `loop` (`1` build slot + `21` action slots).
- **Total useful resource-spending actions:** `9 bread + 9 shells = 18 slots`.

| Order | Cost | v0.1 Exact 8-Turn ROI & Verdict |
|---|---|---|
| `loop` | `2 steel` + `1 slot` | **STRICTLY DOMINANT T1 AUTOPILOT.** Net `+6` slots turns 16-slot scarcity into 3 spare slots, lets you spend 100% of grain + shells, AND unlocks 3-shell bursts a 2-slot rival can never match. |
| `works` | `3 steel` + `1 slot` | **MATHEMATICAL TRAP (NEGATIVE EV).** Total non-`works` steel sinks in the entire game = `loop (2) + spur (2) = 4 steel` vs `9` passive steel! `works` burns `3 steel + 1 slot` to generate steel that **cannot be spent on anything** and rots at the 6-cap. |
| `trade` | `1 grain` + `1 slot` | **DEAD CARD.** Trades useful grain + a slot for surplus steel you never need. |
| `spur` | `2 steel` + `1 slot` | **FREE-RIDER TRAP + NO-OP BUG.** `state.west.spur \|\| state.east.spur` (L33/L187) opens `ford` for *both* sides—you pay `2 steel + 1 slot` to hand your rival free access next turn. Worse, L34 (`!side.spur`) still lets the *second* side waste `2 steel + 1 slot` building a duplicate spur that does **literally nothing**. |
| `bread` | `2 grain` + `1 slot` | **SOLITAIRE CLICKER.** `+1 pt`, `-2 hunger`. Because passive grain funds **9 breads in 8 turns** and `loop` gives surplus slots, hunger (`floor(h/3)`) is a paper tiger—you can skip 2 straight turns (`h=2 → 0 penalty`) and wipe it with 1 bread. |
| `bridge` / `ford` | `1 shell` + `1 slot` | **INCUMBENT BLIND CHICKEN.** Each crossing is a `2 pt/turn` relative swing (`+1` you / `-1` rival) and ties preserve owner. With identical 9-shell budgets, combat devolves into blind shell-dump guessing with zero terrain or supply-line play. |

### Why v0.1 Feels Thin, Symmetric, and Solvable
1. **Broken Factorio Triangle (Siloed Resources):** Grain only buys bread; Steel has no repeatable sink after Turn 2; Shells materialize from thin air. There is **no "Bread vs. Iron" trade-off** because Grain and Shells never compete.
2. **Fake Asymmetry:** `RULES.md` promises *"western grain power vs. eastern coal power"* and the 3D map sculpts wheat vs. coal mines, yet `createGame()` deals identical hands and incomes.
3. **Flat 8-Turn Pacing (Cosmetic Winter):** Turn 1 and Turn 8 have identical rules and payouts. Snow and ice in `land.js`/`vfx.js` do nothing mechanically, so early leads snowball linearly with weak comeback drama.
4. **Pure Blind Resolution:** Without a physical staging telegraph on the tracks, guessing `bridge ×1` vs `bridge ×2` feels like blind RPS instead of reading an industrial opponent.

---

## 2. Three Highest-Leverage, Zero-Bloat Evolutions (Champion v2 & v3)

All three stay strictly inside **`grain`, `steel`, `shells` + trains + 1 river valley**, require **zero new order buttons**, and leverage hooks already built in `CONTRACT.md` (`setUpgraded`, `setSpurBuilt`, `setSeason`, `setStaging`).

---

### Evolution 1 (Champion v2): Asymmetric Valley, Steel-to-Shell Foundry & Living Port
*Fixes every broken equation in v0.1 (`works`, `trade`, `spur`, symmetry, bread spam) while creating a true Factorio supply chain.*

#### Exact Rules Math & State Delta (`src/rules.js`)
- **State delta:** Add `market: 0` (`-1 | 0 | 1`) to root state; raise `CAPS.shells = 6` (fits 3-slot bursts cleanly).
- **True Geographic Asymmetry:**
  - **West (Grain Valley):** Start `{ grain: 5, steel: 1, shells: 1 }`; income **`+3 grain, +1 steel, +1 shell`**. *(Cannot T1-autopilot `loop`! Must trade or wait for T2.)*
  - **East (Iron Basin):** Start `{ grain: 2, steel: 3, shells: 2 }`; income **`+1 grain, +2 steel, +1 shell`**. *(Can rush T1 `works` or `loop`, but produces only 9 grain total—must import food or blitz!)*
- **Factorio Production Chain — `works` (`3 steel`, 1-time) = Cannon Foundry:**
  - At the start of each subsequent turn (after passive income), if `side.works && side.steel >= 1 && side.shells < CAPS.shells`, **auto-smelt `1 steel → +1 shell`**.
  - *Math check:* Steel now has a permanent repeatable sink! East nets `+1 steel, +2 shells/turn` (total demand ~16–18 steel vs 17 supply); West nets `+0 steel, +2 shells/turn` and must feed its foundry via Port grain exports!
- **Living Neutral Port — `trade` (1 button per side, shared `market ∈ {-1, 0, +1}`):**
  - West always exports Grain for Steel; East always exports Steel for Grain. Both settle at **start-of-turn `market`** (no West-first bias), then `market = clamp(market - westTrades + eastTrades, -1, 1)`.
  - `market = 0` (Balanced): West `2G → 1S` | East `1S → 2G`.
  - `market = -1` (Grain Glut): West `3G → 1S` | East **`1S → 3G`** *(bargain!)*.
  - `market = +1` (Steel Glut): West **`1G → 1S`** *(bargain!)* | East `2S → 2G`.
- **Anti-Spam `bread`:** Max **1 `bread` order per side per turn** ("One Ration Train per City"). Forces West's 10–14 surplus grain into the Danube Port instead of solitaire VP clicking.
- **Private Northern `spur`:** `ford` requires **`side.spur === true`** (Turns 1–6), not `west.spur || east.spur`. Removes the free-rider trap and the duplicate-spur bug.

#### 8-Turn Asymmetric Parity Check (v2 Economy)
| Power | Natural 8-Turn Supply | Core Structural Tension | Expected Post-Port Parity |
|---|---|---|---|
| **West (Grain Valley)** | `26 grain, 8 steel, 8 shells` | Food-secure (`16G` covers all 8 breads), steel-starved; must export `6–8G` at Port to fund `loop`/`spur`/`works` + feed foundry. | `~14 steel`, `~12 shells`, `0` famine risk |
| **East (Iron Basin)** | `9 grain, 17 steel, 9 shells` | Early steel/shell powerhouse (`T1 works` or `loop`!), food-starved (`4–7G` short); must import grain before Turn-7 Port freeze or blitz crossings. | `~13 steel`, `~14–15 shells`, high Winter famine risk |

#### Exact `inspect()` / `resolve()` Invariants (Implementation Guardrails)
- `bread`: legal at most once per queue (`breadCount <= 1`).
- `ford`: legal iff `state.turn >= 7 || side.spur || orders.includes('spur')`.
- `trade`: illegal on `turn >= 7` (except `turn === 7 && side.charter === 'icebreaker'`); checks start-of-turn `market` cost and prevents wasting into destination cap (`CAPS.steel` for West, `CAPS.grain` for East).
- `works` auto-smelt runs inside turn rollover *after* passive income (`if (side.works)` smelt `min(smeltCap, side.steel, CAPS.shells - side.shells)` where `smeltCap = side.charter === 'overdrive' ? 2 : 1`).

#### 3-Second 3D Readability
- **Asymmetry:** Wheat stacks west, iron ingots east—numbers on each depot visibly match the landscape.
- **Foundry chain:** Building `works` adds the second smoking stack + glowing furnace (`setUpgraded(true)`) and physically drops an extra brass shell crate onto the depot each turn. If steel hits `0`, the furnace dims.
- **Living Port:** One brass balance-beam/crate stack at `port` tilts toward wheat (`-1`) or iron (`+1`) with a 4-char badge (`2G⇄1S` / `GLUT`).
- **Private Spur:** Brass rails physically connect only the builder's depot to `ford`; the rival's bank stays bare mud until they build theirs.

#### Player Emotions & 200-Hour Depth
- *"Aha!"* — "If I dump grain at the Port as West to rush my Foundry, I'm handing starving East 3-for-1 grain next turn!"
- *"Wait, let me try that next match!"* — Playing West vs. East feels like two genuinely different games, and build order (`loop → works` vs `works → loop` vs `spur` flank vs Port embargo) branches from Turn 1.

---

### Evolution 2 (Champion v2): The 3-Act Danube Winter Curve (Autumn → Frost → Deep Freeze)
*Turns cosmetic snow/ice into a relentless Paradox escalation clock and guarantees dramatic Turn 7–8 reversals.*

#### Exact Rules Math & State Delta (`src/rules.js`)
- **State delta:** Zero new state fields—derived purely from `state.turn` (`season(turn)`):
  - **Turns 1–3 — Autumn Harvest:** Base rules. `bread` = `+1 pt`; crossings = `+1 pt/turn`; hunger penalizes at `≥ 3` (`-1 pt` at 3–5, `-2 pt` at 6). *(Safe to skip 1–2 early breads for bold engine openings.)*
  - **Turns 4–6 — First Frost:** Hunger threshold tightens to **`≥ 2`** (`-1 pt` at 2–3, `-2 pt` at 4+). Port shows ice-warning indicator ("Port Freezes Turn 7").
  - **Turns 7–8 — Deep Freeze:**
    1. **Port Freezes Shut:** `trade` is illegal (ice locks the harbor; whatever winter reserves you stockpiled are all you have).
    2. **Northern Ford Freezes Solid:** `ford` becomes legal for **both sides** even without `spur` (ice road across the shallows!).
    3. **Winter Stakes Double:** `bread` scores **`+2 pt`** (max 1/turn), owned `bridge` = **`+2 pt/turn`**, owned `ford` = **`+2 pt/turn`**.

#### 3-Second 3D Readability
- The 3D river (`land.setSeason`) and snowfall (`vfx.setSeason`) ARE the rules display: golden water (T1–3) → frosted banks + icy harbor ring (T4–6) → **frozen white ice bridge across `ford` + iced-in barges at `port` + `×2` brass banners on crossings** (T7–8).

#### Player Emotions & 200-Hour Depth
- *"Oh no!"* — Turn 5 as East: *"The Port freezes in 2 turns and I only have 2 grain left—do I dump steel now and feed West's foundry, or risk famine to smash the Bridge?"*
- *"WHAT A COMEBACK!"* — Turns 7–8 hold up to **12–16 points of relative swing** (`bridge` 4 + `ford` 4 + `bread`/hunger 4–6), keeping 4–5 point Turn-4 deficits alive without invalidating Turns 1–4 engine building.

---

### Evolution 3 (Champion v3): Staged Lead-Train Telegraph & Turn-4 Danube Charters
*Turns blind simultaneous turns into readable board-game bluffs AND converts Turns 1–3 Factorio builds into rules-bending Paradox identities.*

#### Exact Rules Math & State Delta (`src/rules.js` & `src/rival.js`)
- **State delta:** Add `charter: null | 'express' | 'overdrive' | 'icebreaker'` to each `sideState`, plus `stagedLead` preview from `rival.plan().orders[0]` before dispatch.
- **A. Staged Lead Train (Turns 1–8 — Physical Telegraph):**
  - Before the player commits orders, the rival's **Slot 1 order is physically staged on their depot turnout** (`rails.setStaging(side, [leadOrder])`), while Slots 2–3 stay sealed in the roundhouse (`?`).
  - *Rules impact:* Zero extra text! Turns every round into a crisp count-the-shells read: *"East staged an artillery train at the Bridge with 2 shells still in the shed—are they feinting 1 shell, or doubling up?"*
- **B. Turn-4 Danube Charter (Start of Turn 4 — 1 Click, Earned by Your T1–3 Build):**
  - At the dawn of First Frost (Turn 4), each side locks **1 permanent Charter** for Turns 4–8 (chosen only from Charters whose prerequisite you built, with a universal fallback):
    1. **Coupled Express** *(requires `loop`)*: Dispatching **2+ trains to the same crossing** in one round grants **`+1 bonus strength`** (`2 shells → 3 str`, `3 shells → 4 str`). *(Shatters incumbent Bridge turtling!)*
    2. **Krupp Overdrive** *(requires `works`)*: Your Cannon Foundry auto-smelts up to **`2 steel → 2 shells`** per turn (instead of `1 → 1`). *(Turns steel stockpiles into an artillery avalanche!)*
    3. **Icebreaker Syndicate** *(always eligible — shines with `spur`/Port builds)*: Your **Port stays open on Turn 7** (freezes only on Turn 8) AND your first `trade` each turn yields **`+1 bonus resource`** (`+1 steel` for West / `+1 grain` for East).

#### 3-Second 3D Readability
- **Lead Train:** You literally see a miniature brass locomotive + cargo car steaming on the rival's turnout pointing down the Bridge, Ford, or Port line before you click Dispatch.
- **Charter:** One stamped brass medallion beside your coat-of-arms + physical miniature upgrade (twin-headed ironclad engine for *Express*, white-hot twin furnace glow for *Overdrive*, black steam icebreaker moored at your Port bank for *Icebreaker*).

#### Player Emotions & 200-Hour Depth
- *"Aha!"* — "If I rush `loop` as West, I unlock *Coupled Express* and can crack East's Bridge tie-lock on Turn 7 with just 2 shells!"
- *"Wait, next game..."* — `2 asymmetric powers × 3 build paths × 3 Charters × 3 rival doctrines` creates **50+ distinct matchup arcs** without adding a single extra resource or menu screen.

---

## 3. Three Features to REFUSE (Anti-Bloat Discipline)

1. **REFUSE: Politics, Population Classes, Factions, or Approval Sliders** *(e.g., Peasants/Bourgeoisie/Military, parliament bills, war exhaustion).*
   - *Why:* `hunger` + `Winter` + glowing/dark city windows already communicate domestic strain viscerally. Faction bars dilute the 10-minute learnability and pull attention off the 3D map.
2. **REFUSE: Extra Commodities, Tech Trees, or Multi-Step Crafting Chains** *(e.g., Coal, Iron Ore, Gold/Treasury, 12-node tech tree).*
   - *Why:* `Grain ↔ Steel → Shells` across 1 valley is already a tight Factorio loop. Adding a 4th currency or tech tree destroys 3-second glanceability and turns crisp turns into bookkeeping.
3. **REFUSE: Tactical Hex Combat, Dice RNG, or Random Crisis Event Cards** *(e.g., combat rolls, random "Cholera / Derailment" draws, tile-by-tile armies).*
   - *Why:* Deterministic math + Staged Lead-Train bluffing + predictable Winter ensures every victory or defeat feels **earned**. Random card draws ruin high-skill 200-hour mastery.

---

## 4. "First 3 Minutes" Player-Emotion Beat Sheet

| Time | Game Moment | What the Player Sees (Zero-Wall-of-Text) | Target Emotion |
|---|---|---|---|
| **0:00–0:20** | Title → Match Start | Secessionist cover lifts smoothly onto the carved Danube tabletop: golden wheat west, dark terraced mines east, brass tracks glinting. | **Tactile Wonder** — *"I want to touch these trains."* |
| **0:20–0:55** | Turn 1 Planning | 2 brass slots waiting; East's staged locomotive sits aimed at the Bridge; hovering `trade` highlights the Port spline and tilts the `2G⇄1S` scale. | **Instant Clarity** — *"Wait, I have grain and need steel; they have steel and need grain!"* |
| **0:55–1:25** | First Dispatch | Whistle blows, twin trains chug across the diorama, artillery smoke pops at the Bridge, golden shimmer hits the city. | **Factorio Dopamine** — *"Watching my choices physically move feels awesome."* |
| **1:25–2:05** | Turns 2–3 Engine | Building `works` ignites the second furnace and drops a real shell crate next turn; building `spur` lays gleaming track to the Ford while East's bank is still mud. | **Cleverness** — *"My engine is humming—let's see them answer the northern flank!"* |
| **2:05–2:40** | Turn 4 First Frost | Frost rims the Danube; 3 brass Charters fan out based on what you built; Port flashes *"Freezes T7"*. | **Escalation / Identity** — *"Oh! Winter's coming and my build unlocked Coupled Express!"* |
| **2:40–3:00+** | Turn 7 Deep Freeze | Ice locks the Port, freezes the Ford passable, and flips crossing banners to `×2`. Final 2-turn shell count begins. | **Heart-Pounding Drama** — *"One more match—I want to try East with Krupp Overdrive!"* |

---

## 5. Testable Hypotheses for `lab/sim.js` & Live Browser Playtests

### Simulation Telemetry Targets (`node lab/sim.js`, ≥ 1,000 matches)
| Metric | v0.1 Expected Failure | v2/v3 Target Pass Band | What Failure Diagnoses |
|---|---|---|---|
| **West vs. East Win Rate** (same doctrine) | ~50/50 (trivial mirror) | **46%–54%** each | >56% West → tune West start grain `5→4` or `market` shift; >56% East → tune East start shells `2→1`. |
| **Draw Rate** | High (>15% mirror) | **< 8%** | Too many draws → Winter ×2 stakes or Charter edge too weak. |
| **Turn-1 Opening Diversity** | `loop` >85% both sides | No single T1 queue **> 55%**; ≥3 distinct viable T1 pairs/side | >65% one opener → reprice `loop` (`2→3` steel) or adjust starting steel. |
| **Dead-Card Elimination** (`works`, `trade`, `spur`) | `works`/`trade` near 0% or negative win-rate delta | Each picked in **≥ 25%** of matches with **non-negative win-rate delta** (within ±6% of mean) | Negative EV on `works` → raise `CAPS.shells` or lower `works` cost `3→2`; dead `trade` → widen `market` bargain. |
| **Turn-4 Deficit Comeback Rate** | <15% (flat snowball) | **25%–38%** (trailing at end of T4 wins by T8) | <20% → Deep Freeze swing too mild; >45% → T1–4 feel pointless (trim T7–8 crossing bonus to `+1` on Ford, `+2` on Bridge). |
| **Charter Pick & Win Balance** (v3) | N/A | Each of 3 Charters picked **20%–48%**, win rates within **±5%** | Runaway Charter → tune *Icebreaker* bonus or *Overdrive* cap. |

### Live Browser Playtest Checks (Human Feel, Not Just Bots)
1. **3-Second Comprehension Test:** Show Turn 1 and Turn 7 screenshots to a fresh observer—can they identify (a) who has grain vs. steel, (b) where the rival's Lead Train is headed, and (c) that the Port is frozen / Ford is icy on Turn 7 **without reading any rules panel**?
2. **No-Autopilot Test:** Play 3 consecutive matches as West and 3 as East; verify at least 2 distinct Turn-1 openings and 2 distinct Turn-4 Charters feel genuinely tempting.
3. **Final-Turn Tension Test:** Track whether Turn 7 & Turn 8 require pausing to count the rival's remaining shells and grain before clicking Dispatch—if Turn 8 is ever a foregone autopilot click, deepen the Deep Freeze crossing/famine swing.
