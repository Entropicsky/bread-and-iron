# Bread & Iron — Champion v3 optimizer review

**HOLD — match two is where I uninstall.** The combat inspector gives me the rival's committed answer key. My cheapest counter often burns two shells and one regiment to hold a whole bridge. Once I realize I can preview the exact morale, reinforcement and defense behind the enemy's visible line, I am shopping for guaranteed outcomes. The hidden game still has a war in it. Keep that part.

Reviewed `champion-v3`, `9b88a3fd3def0e586462c2179401445b558dcc08`. All tests use local production rules and rival code, with the specific in-memory changes described below. The responder is the existing one-step `liveReply` policy. Human win rates and optimal-play bounds are outside these measurements.

## The telegraph gives away the turn

East commits when the turn opens. Draft edits preview **all** of East's locked orders, including late reinforcements that change the resting garrison. The border inspector reads the same queue. Rail staging separately draws East's full loads. Submission uses the original queue. A player can sweep order type and regiment count until the exact predictor says capture, or replace only the last train to preserve an otherwise sound plan. Any lead-only release must feed the same filtered information into the cue, staging and forecasts. The private queue remains the resolution input. [Turn and staging](src/main.js:292) · [Border forecast](src/ui.js:295) · [Dispatch](src/main.js:541) · [Responder](lab/sim.js:282)

| Rule | Mode | Responder W–D–L | Win rate | Lift | One-man intercepts | Saved captures | Counter-punches | Swaps |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Stock | `hidden` | 57–0–123 | 31.7% | +0.0 pp | 39 | 23 | 0 | 0 |
| Stock | `lead_train` | 41–0–139 | 22.8% | −8.9 pp | 15 | 4 | 17 | 0 |
| Stock | `full_open` | 128–9–43 | 71.1% | +39.4 pp | 43 | 41 | 21 | 0 |
| Stock | `blank_reply` | 7–0–173 | 3.9% | −27.8 pp | 5 | 1 | 22 | 0 |
| Both n ≥ 2 | `hidden` | 59–0–121 | 32.8% | +0.0 pp | 0 | 0 | 0 | 7 |
| Both n ≥ 2 | `lead_train` | 38–0–142 | 21.1% | −11.7 pp | 0 | 0 | 20 | 4 |
| Both n ≥ 2 | `full_open` | 124–9–47 | 68.9% | +36.1 pp | 0 | 0 | 59 | 34 |
| Both A > 1 | `hidden` | 25–24–131 | 13.9% | +0.0 pp | 41 | 12 | 0 | 16 |
| Both A > 1 | `lead_train` | 29–2–149 | 16.1% | +2.2 pp | 8 | 8 | 17 | 0 |
| Both A > 1 | `full_open` | 128–9–43 | 71.1% | +57.2 pp | 41 | 41 | 30 | 6 |

Paired seeds `2900000–2900029`, three opponents, two responder seats and 180 games per row. The responder is Kolar on both banks. Lift uses each ruleset's own hidden control and counts outright wins. A **one-man intercept** requires a one-regiment order with actual outcome `intercept`. The earlier sweep counts all one-regiment battles on reverse edges. For stock lead, that broader count is **17**, including **2** with other outcomes. A **saved capture** is stricter. Delete just the small train, replay the same state and other orders, and the hostile train captures the tile. A **counter-punch** captures an enemy departure tile after changing the blind queue when that same tile survived the original blind queue against the full rival plan. A **swap** is a reverse-edge pair where both capture, counted once from the responder's seat.

- **One regiment stalls four.** Kolar mirror, West responding, seed `2900001`, T5. West replaces Loop with a 1-regiment Free Port → Soroksár Assault and keeps Bread. East first reinforces Soroksár by 3, then marches 4 toward Free Port. Without West's Assault, East wins **4 > 3** and kills the Port's three resting regiments. With it, East's gate is **4 > 2 + 2**, a tie. West also fails **2 > 2 + 4**. West pays two shells and loses one regiment. East loses one, returns three and takes nothing. Leave the second East train out of the forecast and the player loses the decisive input.
- **Counter-punch the empty departure.** Kolar mirror, West responding, seed `2900004`, T9. West keeps its 2-regiment Pest → Buda reinforcement. It replaces its second reinforcement with a 2-regiment Buda → Vác Assault. The rival just committed 4 from Vác toward Buda. Vác's resting defense is **0** after low morale and isolation. West captures with **3 > 0 + 2**. The blind plan held Buda but did not retake Vác. Full reveal gave West **30–0–0** in the mirror cell versus **10–0–20** blind.
- **The suggested additive rule already ships.** Reverse moves are classified before outcome. Combat uses strict `A > D + opposingA` for a breakthrough, and otherwise returns surviving regiments if the opposing column also fails its gate. The withdrawal shrinks resting defense before the comparison. The extra power of a tiny Assault is what changes that gate. The stock fixture gives the East march power 3 vs original defense 2, then 3 vs resting defense 1 plus West's 2. [Combat and troop return](src/rules.js:514)
- **Neither anti-intercept rule clears the exploit.** A two-regiment minimum on **both** directions removes every one-man block, yet the full-reveal win rate stays at **68.9%**, replaced in part by **34** reciprocal captures and **59** counter-punches. In the controlled fixture it trades the province West was trying to hold for the departing rival's province on the same edge. Requiring both columns to have effective power above 1 leaves **41** saved captures under full reveal. The one-regiment Assault in the fixture has power 2 and still freezes the march. Keep the intercept rule for this pass and close the information leak first.
- **Lead is a weaker oracle and a worse forecasting assumption.** It wins **41/180** versus **57/180** blind, but raises conquest **62.8% → 78.3%**. Using the same reply optimizer while assuming an empty rival queue yields **7/180** wins and **85.6%** conquest. Missing orders are dangerous when a player treats a partial forecast as exact. This experiment does not establish how a human who accounts for the missing trains would play.

## Kolar's collapse

**The reported 0–15 is real and seat-specific.** The first 15 baseline seeds reproduce West Kolar's **0–0–15** against both rivals. The baseline Kolar mirror is **13–0–17** from West over 30 seeds, or **43.3%**. I found **28.3%** in the prior sweep's balanced-steel *armistice* column. That number does not describe the baseline mirror. Across both banks, same-doctrine mirror wins necessarily balance. [Prior sweep](design/SIM_EXPERIMENTS.md:82)

**The isolated scoring fault is in the candidates Kolar gets to compare.** His `north: 1.72` makes a T1 Spur suggestion worth `1.85 × 1.72 = 3.182` instead of `1.554` at `0.84`. The dawn-prestige proxy also assigns the open ford `1.8232` instead of `0.8904` through T3 in a T1 preview. The eight-wide beam and ten-plan shortlist then spend slots on Spur lines. At seed `1887000` West, stock Kolar's ten candidates omit **March 4 to Iron Island + Bread**. With only `north: 0.84`, that candidate enters and wins with final search score **1.751**, versus **0.328** for the same Port Assault + Bread chosen by stock. The six modeled opponent queues are identical on this seed across the two settings. The Port score is also identical, making this a search coverage failure ahead of final ranking. [North hints and beam](src/rival.js:123) · [Dawn evaluation](src/rival.js:324) · [Final search](src/rival.js:469)

**The economy magnifies the bad search.** Stock West opens Port Assault + Bread in **20/30**, Island Assault + Bread in **10/30**, and March in **0/30**. All spend the starting two shells. West starts with two steel against Loop's three-steel cost, while East can build Loop in T1. For seed `1887000` against Novak, T1 Port Assault spends West's shells for a port pickup while Novak builds Loop and takes Iron Island. T2 Novak reinforces Iron Island twice and marches eight. West still has two departures and needs Requisition to Assault. West loses Port T3, Vác T4 and Buda T5. Improving `loop`, `pressure` and `garrison` alone also recovers wins, so `north` is a proved cause of a missed line and part of the loss spread. One weight does not explain every loss. [Opening economy and costs](src/config.js:38)

**Opponent modeling also matters.** Every doctrine's opponent shortlist uses `weights.adaptive`. This means tuning Kolar also changes what his rivals *think* he will do, and can change their actual queues. In the T1 witness, the stock reply shortlist includes Iron Island Assault + Loop but omits Eisenberg's actual Iron Island Assault + Bread. A separate ranking defect counts any chosen supply path that crosses a target as a disconnection. At the opening board, East's chosen path to Bánya is Szolnok → Gödöllő → Bánya. Delete Gödöllő and Bánya stays supplied through Pest. Kolar's `cut: 1.65` still credits this phantom cut by **0.9075** suggestion points for that target. That defect is real. Its share of the 0–15 result was unmeasured. [Supply estimate](src/rival.js:68) · [Opponent shortlist](src/rival.js:477)

| Kolar weights | West vs Eisenberg | West vs Novak | East vs Eisenberg | East vs Novak | Mixed score Δ | West mirror |
|---|---:|---:|---:|---:|---:|---:|
| Stock | 0–0–30 | 3–0–27 | 11–0–19 | 10–1–19 | 20.4% (+0.0 pp) | 13–0–17 |
| North · north 0.84 | 12–0–18 (+12 W) | 8–2–20 (+5 W) | 15–0–15 (+4 W) | 15–1–14 (+5 W) | 42.9% (+22.5 pp) | 9–0–21 |
| Logistics · loop 1.16, pressure 1.45, garrison 1.20 | 19–0–11 (+19 W) | 12–0–18 (+9 W) | 18–5–7 (+7 W) | 13–0–17 (+3 W) | 53.8% (+33.3 pp) | 6–0–24 |
| Combined · North + Logistics + centre 0.86 | 16–0–14 (+16 W) | 14–0–16 (+11 W) | 15–2–13 (+4 W) | 16–0–14 (+6 W) | 51.7% (+31.3 pp) | 17–0–13 |

| Kolar vs frozen stock opponents | West vs Eisenberg | West vs Novak | East vs Eisenberg | East vs Novak |
|---|---:|---:|---:|---:|
| north | 22–0–8 | 8–2–20 | 14–0–16 | 22–0–8 |
| logistics | 23–0–7 | 12–0–18 | 18–5–7 | 14–2–14 |
| combined | 23–1–6 | 18–0–12 | 25–2–3 | 24–0–6 |

The mixed grid has 120 games per row, 30 per ordered cell on seeds `1887000–1887029`. Mirrors add 30 games. Aggregate is points over 120 with draws worth half. Changing the whole shared rival factory is the deployment-shaped test. The separate **frozen opponents** control uses the stock planner for Eisenberg and Novak and the tuned planner only for Kolar. It confirms that combined tuning improves Kolar's own play even when the opponent code and weights are fixed. The remaining open question is robustness against a better reply search and new human tactics.

## Conquest pacing

| Arm | Conquest | Armistice | Capital / territory count | Draw | West parity | Pockets | Living City | Max rote |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Targets | 25–50% | 50–75% | — | <8% | 45–55% | ≥20% | ≥15% | <65% |
| Baseline · 10 turns, 9 holdings | 60.6% | 39.4% | 103/28 | 2.3% | 48.8% | 50.5% | 70.4% | 25.0% |
| H1 · capital sudden death off | 65.7% | 34.3% | 0/142 | 0.0% | 57.9% | 70.8% | 69.0% | 83.3% |
| H2 · starting capitals 3 → 5 | 75.5% | 24.5% | 108/55 | 0.0% | 45.4% | 40.7% | 66.2% | 58.3% |
| H3 · territory 9 → 10 | 59.3% | 40.7% | 125/3 | 2.3% | 47.9% | 48.6% | 71.3% | 25.0% |
| H3b · barrage 2 → 1 | 69.0% | 31.0% | 84/65 | 6.9% | 32.6% | 37.5% | 77.8% | 0.0% |
| H1 + H3 | 67.1% | 32.9% | 0/145 | 0.0% | 57.4% | 77.3% | 70.4% | 83.3% |
| H1 + H2 | 69.4% | 30.6% | 0/150 | 2.3% | 39.1% | 71.3% | 71.8% | 66.7% |
| Lead + tuned + H3 | 88.0% | 12.0% | 181/9 | 1.9% | 33.8% | 24.1% | 64.4% | 8.3% |
| Lead + tuned + six-turn clock | 59.3% | 40.7% | 120/8 | 0.0% | 50.5% | 19.0% | 35.6% | 0.0% |
| Lead + tuned + T10 / 12, stock occupation | 78.2% | 21.8% | 0/169 | 0.0% | 37.0% | 97.7% | 69.9% | 8.3% |
| Lead + tuned + T10 / 12, repaired occupation | 74.1% | 25.9% | 0/160 | 0.0% | 37.0% | 97.7% | 70.8% | 8.3% |
| Lead + tuned + T8 / 11, repaired occupation | 58.8% | 41.2% | 0/127 | 0.0% | 46.3% | 88.4% | 72.7% | 0.0% |
| **H4 · lead + tuned + T8 / 12, repaired occupation** | 38.0% | 62.0% | 0/82 | 0.0% | 46.3% | 89.8% | 73.6% | 0.0% |
| H4 · same settings, hidden | 20.8% | 79.2% | 0/45 | 8.3% | 36.1% | 74.5% | 69.0% | 0.0% |
| H4 · lead holdout | 39.4% | 60.6% | 0/85 | 0.5% | 42.8% | 88.4% | 72.7% | 0.0% |
| **Recommended · hidden + tuned + T10 / 12, repaired occupation** | 41.7% | 58.3% | 0/90 | 4.6% | 49.5% | 86.1% | 78.2% | 8.3% |
| **Recommended · hidden holdout** | 46.8% | 53.2% | 0/101 | 2.3% | 47.9% | 87.0% | 77.3% | 0.0% |

Each main row uses 216 games, 24 seeds `1887000–1887023` per ordered doctrine configuration. The holdout replaces that range with `1887100–1887123`. Draws are included in armistice endings. Pockets count games with a nonterminal dusk cut outside the capital. Living City replays the same legal queue and board with both opening morales set to **3**, then checks whether capture flips. Parity is West wins plus half the draws. Rote is the *maximum outright* win rate among five existing scripts × two banks × three opponents, measured on 12 seeds each for 360 separate blind games. The two holdout rows use the independent 20-seed rote follow-up. This is a worst-cell screen. Lead rows use one responder and alternate its seat by seed and doctrine cell, with the full queues still resolving.

- **H1 shifts the finish line and hands recruits to the occupier.** With instant capital victory disabled, there are **99** nonterminal capital losses, **0** rescues and **28** regiments drafted onto an enemy-owned capital on the turn it fell. Dusk supplied holdings and dawn income do correctly go to zero. The three-steel Loop can still be booked at an occupied capital if the tile lacks one, and an existing Loop still grants the displaced side a slot. Bread can use old stock on the enemy-owned capital. In the fixture, East falls with three holdings, zero supplied, zero gross income, +1 bread prestige and three slots, and its two recruits land in West-owned Szolnok. [Supply root](src/rules.js:126) · [Loop / Bread](src/rules.js:320) · [Dawn draft and slots](src/rules.js:738)
- **H2 adds attack material.** Two extra garrison regiments at each capital are mobile. The same capital can now donate the three-regiment reinforcement cap immediately and still hold two. Conquest rises **131 → 163**. Baseline has zero finishes by T3, while H2 has five.
- **H3 makes territory scarce and capitals even more attractive.** At ten holdings, territory endings fall **28 → 3**, but capital endings rise **103 → 125**. The net reduction is three games. Dropping Assault barrage from two to one fares worse on both conquest and parity.
- **The fixed recipe to fear under H1 is Loop + centre.** West's `loop-centre` wins **10/12** against Eisenberg under H1 versus **0/12** under baseline. Rote is less of a current danger than the full forecast. The stock ruleset's worst rote cell was East Loop + centre versus Kolar at **3/12**.

The H4 headline number holds on conquest and fails on balance. Its fresh seeds `1887100–1887123` give **85/216** conquests, **131/216** armistices and **42.8%** West parity. West was **100–0–116** in the first grid and **92–1–123** on the holdout. Responders win **32/216** and **27/216**, respectively. Across both lead grids, **0 of 340** nonterminal capital losses are followed by a rescue. Switching the same H4 config to hidden makes the clock a bigger problem: on fresh seeds, conquest falls to **29/216 (13.4%)**, draws rise to **22/216 (10.2%)**, and West parity drops to **26.9%**.

The recommended hidden ten-turn arm is the only candidate I would put in the next playtest. It clears all seven measured targets on both core seed ranges. It produces **90** and **101** territorial conquests, no capital endings, no recruits gifted to the occupier, and **one recapture in 284 nonterminal capital losses**. Most games run to T10 (**163/216** and **158/216**). This is an occupation-and-attrition game with occasional relief, and its high pocket rate largely reflects capital isolation. Avoid selling it as a reliable comeback system. The independent rote follow-up, `2900100–2900119` across the same 30 cells, found **0/600** script wins for both T8 and T10. The phase ends at T8 under H4, so Deep Freeze has only one playable turn. The ten-turn arm preserves T8–T10.

The thresholds measure overall distributions. Even the recommended clock leaves individual bad matchups. For the first recommended grid, West Eisenberg beat East Eisenberg **18–4–2**, while West Eisenberg lost **4–1–19** to East Novak. The grid and holdout support testing the candidate with players. A release claim still needs evidence that defending and recapturing a city is worth playing out.

## Patch card

1. **Remove exact rival information before dispatch.** Use `hidden` as the next test's default. Feed the UI a doctrine and the published cue only. Under hidden, supply the standing-garrison forecast without an enemy-orders argument. Redact the rival manifest, exact preview results, enemy staging and the pre-dispatch telemetry snapshot. Keep the real committed queue for dispatch and the post-turn Gazette. If reintroducing `lead_train`, reveal only the first committed queue item, including its actual type, route and size. Mark the forecast as partial. The measured mode exposes one queue item, so Bread and zero-slot Requisition can be the lead. [Manifest](src/ui.js:384) · [Telemetry](src/main.js:964)
2. **Use the combined Kolar weights as the next test defaults.** The five changes to `DOCTRINE_WEIGHTS.adaptive` are `north: 1.72 → 0.84`, `loop: 0.90 → 1.16`, `pressure: 1.05 → 1.45`, `garrison: 0.95 → 1.20`, and `centre: 0.47 → 0.86`. Combined trades 1.7 points of aggregate mixed score versus Logistics for a better worst mixed cell (**14/30** wins versus **12/30**) and a much healthier West mirror (**17/30** versus **6/30**). Keep the simulated base weights elsewhere. When tuning again, run a fixed-opponent control so a changed reply model cannot masquerade as stronger play.
3. **Prototype the following exact config with all four occupation guards.** Use `DEFAULT_CONFIG.clock` in [config.js](src/config.js:23) and run the same tests. Keep starting capital regiments at **3**, `assaultBarrage: 2` and `fortBonus: 1`.

   ```js
   clock: {
     maxTurns: 10,
     territoryWin: 12,
     capitalWinsImmediately: false,
     prestigeBaseOffset: 5
   }
   ```

   Guard dawn draft by capital ownership, grant the Loop slot only when the side still owns its own capital, and require ownership of a side's capital to book its Loop or Bread. The in-memory patch below shows the exact operations used. The territory threshold and ownership guards are one tested package. Keep the stock `A > D + opposingA` rule while isolating the information change. For the next playable check, set up a capital loss with a surviving adjacent relief force and see if the defender has two materially different ways to finish the war.

**Would I play 50?** With full reveal, no. It's a turn-by-turn spreadsheet where the other side fills in the answers. Give me a real guess about where the next train goes, give Kolar enough bandwidth to do more than posture at the ford, and make taking a capital create a fight for the relief route. Then I want my rematch. This version gets two.

## Reproduce locally

Run from the game root with Node 25, after saving this report. The function runs inline Node, reads the harness below and imports game source from tagged Git blobs. `lab/sim.js` is ignored by Git and was supplied with the workspace. The runner checks its blob hash (`5652bd0833790e904907bb9ac376070cbcb11833`) before loading the local helper. It writes no simulation outputs to disk. Each command prints raw counts and either matchup cells or a witness. Run the arms in parallel in a local shell if desired.

```sh
git rev-parse --short champion-v3   # 9b88a3f

run() {
  node --input-type=module -e "$(awk '
    /^<!-- optimizer-harness-start -->$/ { inside=1; next }
    /^<!-- optimizer-harness-end -->$/ { inside=0 }
    inside && !/^```/ { print }
  ' playtests/v3-optimizer.md)" "$@"
}

run fixtures
run witnesses
for rule in stock min2 minPower; do run reveal "$rule"; done
MODES=blank_reply run reveal stock

for weight in control north logistics combined; do run weights "$weight"; done
for weight in north logistics combined; do run controlAI baseline "$weight"; done

for arm in baseline H1 H2 H3 H3b H1H3 H1H2; do run core "$arm"; done
run compound H3
run compound T6
run compound longTerritory
for arm in longTerritory long11 T8Medium T8Long; do RULE=occupied run compound "$arm"; done
RULE=occupied SEED=1887100 run compound T8Long
RULE=occupied SEED=1887100 run screen longTerritory
MAX_TURNS=8 run roteHoldout
MAX_TURNS=10 run roteHoldout
```

<!-- optimizer-harness-start -->
```js
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'

const commit = '9b88a3fd3def0e586462c2179401445b558dcc08'
const root = new URL('./', import.meta.url)
const labHash = execFileSync('git', ['hash-object', 'lab/sim.js'], { encoding: 'utf8', timeout: 5000 }).trim()
assert.equal(labHash, '5652bd0833790e904907bb9ac376070cbcb11833', 'Use the lab/sim.js reviewed with champion-v3')
const sourceAt = path => execFileSync('git', ['show', commit + ':' + path], {
  encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024
})
registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith(root.href + 'src/')) {
      return nextLoad(url, context)
    }
    const path = decodeURIComponent(url.slice(root.href.length))
    return { format: 'module', source: sourceAt(path), shortCircuit: true }
  }
})
const { createEngine: originalEngine } = await import('./src/rules.js')
const { createRival } = await import('./src/rival.js')
const { DEFAULT_CONFIG } = await import('./src/config.js')
const { liveReply, makeScripts } = await import('./lab/sim.js')

setTimeout(() => { console.error('Experiment deadline'); process.exit(124) }, 240_000).unref()
const S = ['west', 'east']
const D = ['adaptive', 'iron_chancellor', 'industrialist']
const scripts = ['bread-centre', 'loop-centre', 'spur-north', 'requisition-south', 'bread-static']
const foe = side => S[1 - S.indexOf(side)]
const capture = b => b.result === 'capture'
const attack = o => o.type === 'march' || o.type === 'assault'
const weights = {
  control: {},
  north: { adaptive: { north: 0.84 } },
  logistics: { adaptive: { loop: 1.16, pressure: 1.45, garrison: 1.20 } },
  combined: { adaptive: { north: 0.84, loop: 1.16, pressure: 1.45, garrison: 1.20, centre: 0.86 } }
}
const configs = {
  baseline: {},
  H1: { clock: { capitalWinsImmediately: false } },
  H2: { map: { provinces: DEFAULT_CONFIG.map.provinces.map(p => p.terrain === 'capital' ? { ...p, regiments: 5 } : p) } },
  H3: { clock: { territoryWin: 10 } },
  H3b: { combat: { assaultBarrage: 1 } },
  H1H3: { clock: { capitalWinsImmediately: false, territoryWin: 10 } },
  H1H2: { clock: { capitalWinsImmediately: false }, map: { provinces: DEFAULT_CONFIG.map.provinces.map(p => p.terrain === 'capital' ? { ...p, regiments: 5 } : p) } }
}
function engineFor(config, rule = 'stock') {
  if (rule === 'stock') return Promise.resolve(originalEngine(config))
  const original = sourceAt('src/rules.js')
  const old = 'const enemy = enemyColumns.find((c) => c.order.from === to && c.order.to === from)'
  const conditions = {
    min2: ' && n >= 2 && c.order.n >= 2',
    minPower: ' && A > 1 && c.A > 1',
  }
  assert.ok(original.includes(old))
  let patched = original
  if (rule === 'occupied') {
    patched = patched
      .replace("rails.loopEnabled && Boolean(capTile", "rails.loopEnabled && capTile?.owner === side && Boolean(capTile")
      .replace("const drafted = draftFor(sd.morale)", "const drafted = board[CAPITAL[side]].owner === side ? draftFor(sd.morale) : 0")
      .replace("if (sideState.morale < 0) return failInspect(ctx, 'Invalid morale.', index)", "if (!friendly(cap)) return failInspect(ctx, 'Loop needs an owned capital.', index)")
      .replace("path = [CAPITAL[side]]; loadCargo = 'grain'; ctx._bread = true", "if (!friendly(CAPITAL[side])) return failInspect(ctx, 'Bread needs an owned capital.', index)\n        path = [CAPITAL[side]]; loadCargo = 'grain'; ctx._bread = true")
  } else {
    assert.ok(conditions[rule])
    patched = patched.replace(old, old.slice(0, -1) + conditions[rule] + ')')
  }
  const source = patched
    .replace(/from '([.]\/[^']+)'/g, (_, path) => "from '" + new URL(path, new URL('./src/rules.js', import.meta.url)).href + "'")
  return import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
    .then(({ createEngine }) => createEngine(config))
}
function runner(engine, tuning = {}) {
  const { plan } = createRival(engine, tuning)
  const script = makeScripts(engine)
  const caps = engine.config.map.capitals
  const cache = new Map()
  const planned = (state, side, agent) => {
    if (!D.includes(agent)) return script(state, side, agent)
    if (state.turn !== 1) return plan(state, side, agent).orders
    const key = [state.seed, side, agent].join()
    if (!cache.has(key)) cache.set(key, plan(state, side, agent).orders)
    return cache.get(key)
  }
  const preview = (state, orders) => {
    const result = engine.preview(state, orders.west, orders.east)
    assert.ok(result.ok, result.reason)
    return result.next
  }
  return (seed, west, east, responder = null, mode = 'hidden', metrics = false, trace = false) => {
    let state = engine.createGame(seed)
    const g = { seed, west, east, responder, mode, changed: 0, clashes: 0, one: 0, soloBlock: 0, counter: 0, landFlip: 0, turnFlip: 0, swap: 0, fallen: 0, rescue: 0, gift: 0, pocket: false, living: false, bothHome: false, turns: [], witness: null }
    while (!state.winner) {
      const orders = { west: planned(state, 'west', west), east: planned(state, 'east', east) }
      const blind = orders[responder]
      let before
      if (responder && mode !== 'hidden') {
        const enemy = orders[foe(responder)]
        const forecast = mode === 'lead_train' ? enemy.slice(0, 1)
          : mode === 'dest_lead'
            ? enemy.slice(0, 1).map(o => attack(o) ? { ...o, type: 'march', n: 1 } : o)
            : mode === 'blank_reply' ? [] : enemy
        const reply = liveReply(engine, state, responder, blind, forecast)
        if (reply.changed) {
          g.changed++
          before = preview(state, orders)
          orders[responder] = reply.orders
        }
      }
      const next = preview(state, orders)
      const record = next.history.at(-1)
      const battles = record.battles
      if (metrics) {
        g.pocket ||= !next.winner && S.some(side => record.dusk[side].cut.some(id => id !== caps[side]))
        if (!g.living && battles.length && S.some(side => Math.abs(state[side].morale - 2.5) >= 1.5)) {
          const neutral = preview({ ...state, west: { ...state.west, morale: 3 }, east: { ...state.east, morale: 3 } }, orders)
          const alternate = neutral.history.at(-1).battles
          g.living ||= battles.some((b, i) => capture(b) !== capture(alternate[i]))
        }
        for (const side of S) {
          const opening = state.provinces[caps[side]].owner === side
          const closing = next.provinces[caps[side]].owner === side
          if (opening && !closing && !next.winner) {
            g.fallen++
            if (record.ledger[side].drafted > 0) g.gift += record.ledger[side].drafted
          }
          if (!opening && closing) g.rescue++
        }
        g.bothHome ||= S.every(side => battles.some(b => capture(b) && b.to === caps[side]))
      }
      if (responder) {
        const other = foe(responder)
        if (before) {
          g.landFlip += Number(before[responder].score - before[other].score < next[responder].score - next[other].score)
          g.turnFlip += Number(before.winner !== next.winner)
        }
        for (const b of battles.filter(b => b.side === responder)) {
          const opp = battles.find(o => o.side === other && o.from === b.to && o.to === b.from)
          if (b.kind === 'intercept') {
            g.clashes++
            if (b.n === 1 && b.result === 'intercept') g.one++
          }
          if (opp && capture(b) && capture(opp)) g.swap++
          if (opp && b.n === 1 && b.result === 'intercept' && opp.result === 'intercept') {
            const trimmed = preview(state, { ...orders, [responder]: orders[responder].filter((_, i) => i !== b.index) })
            const without = trimmed.history.at(-1).battles.find(o => o.side === other && o.index === opp.index)
            if (capture(without)) {
              g.soloBlock++
              g.witness ??= { turn: state.turn, blind, orders, b, opp, without }
            }
          }
          if (before && capture(b) && attacksOpening(b, other) &&
              (before.history.at(-1).battles.some(o => o.side === other && attack(orders[other][o.index]) && o.from === b.to)) &&
              before.provinces[b.to].owner !== responder) { g.counter++; g.counterWitness ??= { turn: state.turn, blind, orders, battle: b, before: before.history.at(-1).battles } }
        }
      }
      if (trace) g.turns.push({ turn: state.turn, orders, battles: battles.map(b => [b.side,b.from,b.to,b.n,b.A,b.D,b.result]), score: S.map(side => next[side].score), slots: S.map(side => next[side].slots) })
      state = next
    }
    return Object.assign(g, { winner: state.winner, end: state.victory, turn: state.turn, margin: state.west.score - state.east.score })
    function attacksOpening(b, other) { return state.provinces[b.to].owner === other }
  }
}
const wdl = (games, side) => [games.filter(g => g.winner === side).length, games.filter(g => g.winner === 'draw').length, games.filter(g => g.winner === foe(side)).length]
const total = (games, key) => games.reduce((sum, g) => sum + Number(g[key]), 0)
const grid = (n, first, run, args = []) => D.flatMap(west => D.flatMap(east => Array.from({ length: n }, (_, i) => run(first + i, west, east, ...args))))
function coreSummary(games) {
  return { n: games.length, wdl: wdl(games, 'west'),
    ends: Object.fromEntries(['capital','territory','armistice'].map(end => [end, games.filter(g => g.end === end).length])),
    turns: Object.fromEntries(Array.from({length:10}, (_, i) => [i + 1, games.filter(g => g.turn === i + 1).length])),
    pocket: total(games, 'pocket'), living: total(games, 'living'),
    fallen: total(games, 'fallen'), rescue: total(games, 'rescue'), gift: total(games, 'gift'),
    cells: D.flatMap(w => D.map(e => [w, e, ...wdl(games.filter(g => g.west === w && g.east === e), 'west')]))
  }
}
function roteSummary(run, n, first) {
  const rows = S.flatMap(side => scripts.flatMap(script => D.map(doctrine => {
    const pair = side === 'west' ? [script, doctrine] : [doctrine, script]
    const games = Array.from({ length: n }, (_, i) => run(first + i, ...pair))
    return { side, script, doctrine, wdl: wdl(games, side) }
  })))
  return { n: n * rows.length, perCell: n, max: Math.max(...rows.map(r => r.wdl[0])), worst: rows.filter(r => r.wdl[0] === Math.max(...rows.map(r => r.wdl[0]))) }
}
process.on('unhandledRejection', error => { console.error(error); process.exit(1) })
const task = process.argv[1]
if (['core', 'weights', 'reveal'].includes(task)) {
  const [kind, name, arg] = process.argv.slice(1)
  if (kind === 'core') {
    const run = runner(await engineFor(configs[name]), weights[arg] ?? {})
    console.log(name, 'CORE', JSON.stringify(coreSummary(grid(24, 1887000, run, [null,'hidden',true]))))
    console.log(name, 'ROTE', JSON.stringify(roteSummary(run, 12, 2900000)))
  } else if (kind === 'weights') {
    const run = runner(await engineFor(configs.baseline), weights[name])
    for (const side of S) for (const d of D.slice(1)) {
      const pair = side === 'west' ? ['adaptive', d] : [d, 'adaptive']
      const games = Array.from({length:30}, (_,i) => run(1887000+i, ...pair, null, 'hidden', false, true))
      const opening = Object.groupBy(games, g => JSON.stringify(g.turns[0].orders[side].map(({type, to}) => [type,to])))
      console.log(name, side, d, JSON.stringify({
        first15: wdl(games.slice(0,15), side), total: wdl(games,side),
        opening: Object.entries(opening).map(([orders, rows]) => [JSON.parse(orders), rows.length]),
        T1loop: games.filter(g => g.turns[0].orders[side].some(o=>o.type==='loop')).length,
        T1island: games.filter(g => g.turns[0].battles.some(b=>b[0]===side && b[2]==='island' && b.at(-1)==='capture')).length,
        T1port: games.filter(g => g.turns[0].battles.some(b=>b[0]===side && b[2]==='port' && b.at(-1)==='capture')).length
      }))
      if (name === 'control' && side === 'west') console.log('TRACE', JSON.stringify(games[0]))
    }
    const mirror = Array.from({length:30},(_,i)=>run(1887000+i,'adaptive','adaptive'))
    console.log(name,'MIRROR',JSON.stringify(wdl(mirror,'west')))
  } else if (kind === 'reveal') {
    const [config, style, nString] = (arg ?? 'baseline/control/30').split('/')
    const n = Number(nString)
    const run = runner(await engineFor(configs[config], name), weights[style])
    for (const mode of (process.env.MODES ?? 'hidden,lead_train,full_open').split(',')) {
      const games = S.flatMap(side => D.flatMap(d => {
        const pair = side === 'west' ? ['adaptive', d] : [d, 'adaptive']
        return Array.from({length:n}, (_,i) => run(2900000+i, ...pair, side, mode, true))
      }))
      console.log(name,config,style,mode,JSON.stringify({
        ...coreSummary(games), wins:games.filter(g=>g.winner===g.responder).length,
        cells:S.flatMap(side=>D.map(d=>[side,d,...wdl(games.filter(g=>g.responder===side&&g[foe(side)]===d),side)])),
        ...Object.fromEntries(['changed','clashes','one','soloBlock','counter','landFlip','turnFlip','swap'].map(k=>[k,total(games,k)])),
        witness:games.find(g=>g.witness)?.witness
      }))
    }
  }
  process.exit(0)
} else if (task === 'fixtures') {
  const march = (from,to,n) => ({type:'march',from,to,n})
  const assault = (from,to,n) => ({type:'assault',from,to,n})
  const fullGame = await engineFor({})
  const fixture = fullGame.createGame()
  Object.assign(fixture.provinces.island,{ owner:'west',regiments:2 })
  const w = [assault('island','eHub',1)], e = [march('eHub','island',4)]
  for (const rule of ['stock','min2','minPower']) {
    const eng = await engineFor({}, rule)
    for (const mine of [[], w]) {
      const {ok,reason,next} = eng.preview(fixture,mine,e)
      assert.ok(ok,reason)
      console.log(rule, mine.length, JSON.stringify(next.history.at(-1).battles.map(b => [b.kind,b.side,b.n,b.A,b.D,b.opposingA,b.result,b.attackerLoss,b.returned])))
    }
  }
  const campaign = await engineFor(configs.H1)
  const state = campaign.createGame()
  Object.assign(state.provinces.eHub,{owner:'west',regiments:6})
  state.provinces.eCap.structures.push('loop')
  const trial = campaign.preview(state,[march('eHub','eCap',5)],[{type:'bread'}])
  assert.ok(trial.ok,trial.reason)
  const next = trial.next
  console.log('fallen capital fixture',JSON.stringify({winner:next.winner,capital:next.provinces.eCap,east:next.history.at(-1).ledger.east,supply:next.history.at(-1).dawn.east,ghostLoop:campaign.inspect({...next,provinces:{...next.provinces,eCap:{...next.provinces.eCap,structures:[]}}},'east',[{type:'loop'}]).ok}))
  const own = (await engineFor({})).createGame(1887000)
  const rivalSource = sourceAt('src/rival.js')
    .replace('const value = risk * worst + (1 - risk) * sum / replies.length + jitter * seededTie(seed + queueKey(orders))', `const value = risk * worst + (1 - risk) * sum / replies.length + jitter * seededTie(seed + queueKey(orders))
        if (state.turn === 1 && player === 'west') console.log('eval', JSON.stringify({orders,worst,mean:sum/replies.length,value,replies:replies.map(e=>e.orders)}))`)
    .replace("from './rules.js'", "from '" + new URL('./src/rules.js', import.meta.url).href + "'")
  const {createRival: debug} = await import('data:text/javascript;base64,'+Buffer.from(rivalSource).toString('base64'))
  for(const name of Object.keys(weights)){
    console.log('EVAL',name)
    console.log('PICK',JSON.stringify(debug(fullGame,weights[name]).plan(own,'west','adaptive').orders))
  }
  process.exit(0)
} else if (task === 'witnesses') {
  const run = runner(await engineFor({}))
  const hold = run(2900001, 'adaptive', 'adaptive', 'west', 'full_open')
  const counter = run(2900004, 'adaptive', 'adaptive', 'west', 'full_open')
  assert.equal(hold.witness?.turn, 5)
  assert.equal(counter.counterWitness?.turn, 9)
  console.log(JSON.stringify({ hold: hold.witness, counter: counter.counterWitness }))
  const engine = await engineFor({})
  const state = engine.createGame(1887000)
  const occupation = { ...state, provinces: { ...state.provinces, eFarm: { ...state.provinces.eFarm, owner: 'west' } } }
  console.log(JSON.stringify({ before: engine.getSupplyStatus(state).east.paths.eNorth, after: engine.getSupplyStatus(occupation).east.paths.eNorth }))
  process.exit(0)
} else if (task === 'roteHoldout') {
  const clock={capitalWinsImmediately:false,territoryWin:12}
  const n=Number(process.env.MAX_TURNS ?? 10)
  const run=runner(await engineFor({clock:{...clock,maxTurns:n}},'occupied'),weights.combined)
  const result=roteSummary(run,20,2900100)
  console.log(n,JSON.stringify({...result,worst:result.worst.slice(0,6)}))
  process.exit(0)
} else {
  Object.assign(configs, {
    T6Territory10: { clock: { maxTurns: 6, territoryWin: 10 } },
    T8Long: {clock:{maxTurns:8,capitalWinsImmediately:false,territoryWin:12}},
    T8Medium: {clock:{maxTurns:8,capitalWinsImmediately:false,territoryWin:11}},
    long11: {clock:{capitalWinsImmediately:false,territoryWin:11}},
    T8: { clock: { maxTurns: 8 } },
    T7: { clock: { maxTurns: 7 } },
    T6: { clock: { maxTurns: 6 } },
    T8Territory10: { clock: { maxTurns: 8, territoryWin: 10 } },
    T7Territory10: { clock: { maxTurns: 7, territoryWin: 10 } },
    longTerritory: { clock: { capitalWinsImmediately: false, territoryWin: 12 } },
  })
  const [kind, name, arg] = process.argv.slice(1)
  const hidden = runner(await engineFor(configs[name], process.env.RULE ?? 'stock'), weights.combined)
  if (kind === 'screen') {
    const games = grid(24,Number(process.env.SEED ?? 1887000),hidden,[null,'hidden',true])
    console.log(name, 'CORE', JSON.stringify(coreSummary(games)))
  } else if (kind === 'compound') {
    const run = hidden
    const first = Number(process.env.SEED ?? 1887000)
    const games = D.flatMap(w => D.flatMap(e => Array.from({length:24},(_,i) =>
      run(first+i,w,e,S[(i+D.indexOf(w)+D.indexOf(e))%2],'lead_train',true))))
    console.log(name, 'LEAD', JSON.stringify({ ...coreSummary(games), responderWins:games.filter(g=>g.winner===g.responder).length,
      ...Object.fromEntries(['changed','clashes','one','soloBlock','counter','landFlip','turnFlip','swap'].map(k=>[k,total(games,k)])) }))
    const firstBlind = grid(24,first,run,[null,'hidden',true])
    console.log(name,'PAIRED HIDDEN',JSON.stringify(coreSummary(firstBlind)))
    const rote = roteSummary(run,12,2900000)
    console.log(name,'ROTE',JSON.stringify({...rote,worst:rote.worst.slice(0,2)}))
  } else if (kind === 'controlAI') {
    const eng = await engineFor({})
    const control = createRival(eng)
    const tuned = createRival(eng,weights[arg])
    for(const side of S) for(const d of D.slice(1)) {
      const games=Array.from({length:30}, (_,i)=>{
        let state=eng.createGame(1887000+i)
        while(!state.winner){
          const a=tuned.plan(state,side,'adaptive').orders
          const b=control.plan(state,foe(side),d).orders
          const resolved=eng.preview(state,...(side==='west'?[a,b]:[b,a]))
          assert.ok(resolved.ok,resolved.reason)
          state=resolved.next
        }
        return state
      })
      console.log(arg,side,d,JSON.stringify(wdl(games,side)))
    }
  }
  process.exit(0)
}
```
<!-- optimizer-harness-end -->
