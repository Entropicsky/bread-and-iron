# FV1 — Z3 Formal Verification Sweep · Bread & Iron (Danube Crisis, 1887)

> **VERDICT: `CONFIRMED_BUGS_FOUND` — 1 bug, P2 (latent, not on any shipping UI path).**
> The game's core rules are clean. Every invariant in turn resolution, resources, legality, supply, telegraph secrecy, victory and combat is **PROVED_SAFE** (the setup was shown to be reachable first, then Z3 found no counterexample) and the live JS engine agrees.
> The one confirmed bug: `describeProvince()` throws a `TypeError` when asked about a province the other side owns. The UI never makes that call today, so this is safe to fix after the freeze.

- **Z3:** `5.5.0` (`z3.get_version_string()`), offline via `uv`.
- **Runtime:** Z3 ≈ 1.1 s + live JS replay ≈ 32 s = **≈ 33.5 s total**.
- **Read-only:** nothing under `src/`, `tests/`, `serve.js`, `public/` was modified. No servers were touched, nothing was committed, and nothing was written to `/tmp`.
- **Rerun:**
  ```bash
  cd .
  uv run --offline --with z3-solver python3 playtests/formal-verification/verify_rules_z3.py
  ```
  The script runs `replay_witnesses.mjs`, which feeds the Z3 witnesses to the real `src/rules.js` and `src/ui.js` (`__internals`). Its seeds are fixed, so the scenario and exhaustive checks give the same results on every run. The fuzz checks run on a time budget, so their game and state counts change slightly from run to run.

## Bugs confirmed by JS replay

### FV-2d · P2 · `describeProvince()` crashes on a province owned by the other side
- **Where:** `src/rules.js:503` passes `provinceIncome(projected, id, { [side]: supply })`. It builds a supply map for the *asking* side only. Then `src/rules.js:163` reads `supply[tile.owner].supplied`. When `tile.owner` is the other side, `supply[tile.owner]` is `undefined`.
- **Minimal witness (reproduced verbatim on the live engine):**
  ```json
  {"call": "describeProvince(createGame(), 'west', 'eCap', [])",
   "result": "TypeError: Cannot read properties of undefined (reading 'supplied')"}
  ```
  The mirror call `describeProvince(createGame(), 'east', 'wCap', [])` throws the same error. Neutral targets (for example `west@island`) work.
- **Impact:** low today. Every current UI caller passes either the tile's owner (`ui.js:1543`) or a West-owned province (`ui.js:1105, 1520, 1745, 1762`, and `2496`, which is filtered by `ownerOf === 'west'`). `ui.js:1105` (`describeProvince(st,'west',wCap)`) would throw only if Buda were rendered after East captured it. A capital capture ends the game (`rules.js:690-693`), so this only matters if that panel renders on a terminal state. It is a public-API trap for future callers, such as rival AI or tooling.
- **Suggested minimal fix (post-freeze; do NOT edit `src/` now):** in `rules.js:503`, pass the full supply status instead:
  `income: provinceIncome(projected, id, getSupplyStatus(projected))`.
  Alternatively, guard `rules.js:163` with `!supply[tile.owner]?.supplied?.includes(id)`.

## Theorem table

Column notes:
- **Non-vac.** is the non-vacuity check: `sat` means the setup can actually occur, with a witness.
- **Z3** is the result of asking for a violation. `unsat` means no violation exists, so the property is proved.
- **JS replay** is the result from the live engine.

| ID | Property | Non-vac. | Z3 | JS replay | Classification | Scope |
|---|---|---|---|---|---|---|
| FV-1a | Grain/steel/shells stay in `[0, CAPS]` through any accepted queue + dawn clamp (`rules.js:246-259, 355-361, 741-745`) | sat | **unsat** | fuzz ~85 full games / ~850 turns, 0 violations | PROVED_SAFE | symbolic: all 11⁶ order-type sequences, any opening stock, any gross ≥ 0 |
| FV-1b | Morale stays in `[0,5]` (`rules.js:649-652`) | sat | **unsat** | fuzz 0 violations | PROVED_SAFE | any opening morale, seasonal miss, bread/req/bombard |
| FV-1c | Each column conserves troops: `n = occupiers + loss + returned + surrendered`; capture ⇒ occupiers ≥ 1; a return to a captured origin becomes surrender (`rules.js:540-571, 618-624`) | sat | **unsat** | fuzz plus a full-board regiment ledger every turn: 0 mismatches | PROVED_SAFE | all 3 battle kinds × 6 branches, origin held/captured |
| FV-1d | Cross-border swap A→B / B→A never produces a double capture (`rules.js:544-546`) | sat | **unsat** | `island⇄eHub` replay: intercept/intercept, invariants clean | PROVED_SAFE | all non-negative powers |
| FV-1e | Neutral race: never two captures; a tie stays neutral (`rules.js:552-565`) | sat | **unsat** | Island 3v3 → both repelled, owner `null`; 4v2 → West captures | PROVED_SAFE | both race powers symbolic, D = neutral guard 1 |
| FV-1f | Every origin keeps ≥ 1 regiment after any 6 departures (`rules.js:283, 289, 302-303`) | sat | **unsat** | fuzz 0 owned-province `<1` | PROVED_SAFE | 6 departures of arbitrary size |
| FV-2a | `legal()` n-range covers every n that `inspect()` accepts; `legal()` ⊆ `inspect()` by construction (`rules.js:396-409` vs `283/291/302`) | sat | **unsat** | 0 `legal`-built queues rejected; 0 `describeProvince`/`inspect` ok-flag mismatches | PROVED_SAFE | garrison 1..40, move + reinforce |
| FV-2b | Removing an earlier spend can invalidate a later trade (`[bread, tradeSteel]` ok at grain 7, `[tradeSteel]` alone overflows the cap) (`rules.js:251, 259`) | sat | sat | reproduced: `Grain would exceed the rack cap.` | MODEL_SCOPE_NOTE | Intended. The cap gate is evaluated on the running stock and the engine re-inspects the whole queue. UI queue removal must re-validate later orders, which `inspect` already forces. |
| FV-2d | `describeProvince` on an enemy-owned province | sat | sat | **TypeError reproduced** | **CONFIRMED_BUG (P2)** | see above |
| FV-3a / 3b | `ui.computeChokeCut(st,p)` ≡ `supplyFor` before-minus-after when p flips to the enemy, for every West/East non-capital p (`ui.js:226-257` vs `rules.js:110-153`) | sat | **unsat** | ~27k random states / ~396k province checks: 0 mismatches; UI `CAPITAL` map ≡ `config.map.capitals` | PROVED_SAFE | symbolic over **all 3¹⁶ owner maps (incl. neutral)** × Deep Freeze ford (`turn ≥ 8`) × both private Spur flags; 16-step reachability (≥ graph diameter) |
| FV-3c / 3d | Capital self-query: UI returns `[]` while the rules' flip would sever everything | sat | sat | reproduced (expected) | MODEL_SCOPE_NOTE | Intentional early return at `ui.js:230`; a capital fall ends the game (`rules.js:690-693`) |
| FV-4a | `projectPublicPlan` (lead_train) output is identical for any two rival queues sharing the lead order. It does not depend on the sealed count, types, targets or amounts (`rules.js:804-808`). | sat | **unsat** | ~215 same-lead pairs: 0 differences | PROVED_SAFE | lead type × tail length 1..6 × slots 0..4 |
| FV-4b | UI `forecastCombat` callers only ever receive the public prefix or `[]` (`ui.js:373, 395, 451, 1615, 1961`) | n/a | n/a | forecasts byte-identical across different sealed tails | PROVED_SAFE | static source check plus JS fuzz |
| FV-5a | `compareSides` is side-symmetric; draw ⇔ all 3 keys tie (`rules.js:762-767`) | sat | **unsat** | fuzz | PROVED_SAFE | symbolic keys |
| FV-5b | West and East cannot both reach 11 territories, so the West-first check order at `rules.js:694-697` is harmless | sat | **unsat** | — | PROVED_SAFE | owned counts on 16 provinces |
| FV-5c | Both capitals fall in one turn → `victory='capital'`, `winner=compareSides` (can be `'draw'`) | sat | sat | reproduced: `eFarm(9)→eCap` + `wFarm(9)→wCap` ⇒ `{winner:'draw', victory:'capital'}` | MODEL_SCOPE_NOTE | Designed tiebreak. `ui.js:2358` prints "BOTH CAPITALS FALL"; the banner reads DRAW · CAPITAL TAKEN. It needs a pre-placed adjacency, and Turn-1 reachability is excluded by FV-6c. |
| FV-5d | `bakerDissent` reachable (armistice, East wins, West ate more meals) (`ui.js:2723, 2771`) | sat | sat (witness) | T10 resolve: `winner=east, victory=armistice, W2–E3` with West the only side to feed bread | PROVED_SAFE (reachable) | |
| FV-5e | `bakerDissent` never fires on a draw or a West win; equal meals never trigger it | sat | **unsat** | — | PROVED_SAFE | symbolic tiebreak keys |
| FV-6a | `battlePower` ≥ 0, monotone in n and morale; a cut origin never helps (`rules.js:515-517`) | sat | **unsat** | — | PROVED_SAFE | integers; `max(0,·)` removes negatives and NaN for integer inputs |
| FV-6b | `defencePower` ≥ 0, monotone in garrison; a fort never hurts; a cut never helps (`rules.js:518-521`) | sat | **unsat** | — | PROVED_SAFE | integers |
| FV-6c | No legal Turn-1 queue captures `wCap`/`eCap`/`wNorth`/`eNorth` or reaches 11 provinces | sat | **unsat** ×3 (West ford, East ford, territory) + no capital adjacency | **exhaustive:** all 3,972 West and 4,295 East legal T1 queues resolved: 0 hits, max owned 8 | PROVED_SAFE | baseline preset; slot budget 2 (Spur + column + reinforce needs 3); East ford assault max A=2 vs wNorth D=2 (fort) |

## Notes on modelling scope
- **Baseline preset only** (`DEFAULT_CONFIG`). The `PRESETS` variants (siege_ironclad, blitz_8turn, naval_danube, etc.) change constants and were not separately proved. FV-6c in particular depends on `fortBonus: 1`, `assaultBarrage: 2` and `startingSlots: 2`. Under `siege_ironclad` the fort is +2 and the barrage +3, so East's T1 ford assault would be A = 3 vs D = 3, which is still safe, but it is unproved here.
- **Abstraction:** FV-1 and FV-6 transcribe arithmetic and branch structure. The bounded-randomized, full-board JS fuzz and the regiment ledger cover how those pieces combine. FV-3 is a full symbolic proof of the reachability parity.
- **Queue removal (FV-2b) is not a bug**, but it is a UX watch item. If the UI ever removes a queued order without re-inspecting the rest of the queue, a later trade could silently become illegal. `preview` would still reject it, so the engine itself stays safe.

## Files
- `verify_rules_z3.py`: Z3 theorems, with a source line cited for each, plus orchestration and the verdict.
- `replay_witnesses.mjs`: the live JS replay gate (scenarios, fuzz, exhaustive Turn-1 enumeration, choke parity, telegraph non-interference).
