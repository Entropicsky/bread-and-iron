# Bread & Iron · Champion v6 optimizer audit

**HOLD for Wave 7.** East Eisenberg lost Szolnok on two fresh game seeds while a legal two-train defense held against the exact submitted attacks. The planner saw the attack coming and never considered that defense. Three forced openings also cleared 80% in independent confirmation when followed by stock Kolar play. Every fixed full-game script stayed below the 65% rote ceiling.

Pinned build `ea78b2aeed8d0d4b109e7abe406a4c98d0602af5`. The five requested files were reviewed. The engine, planner, configuration and experiment receipt match the tag. Git ignores `lab/sim.js`, so its local copy supplies the six legacy recipes only. Its SHA-256 is `66c0f8d610c4b99ee30faaaf7fe2dc4446c28c7a23cf08bb3c83624467639b18`.

## 1. Capital tactics

The live sweep evaluated 6,020 side-turns in 324 stock doctrine games. A direct threat needed a legal one-order march or assault that won by capital against a pass. A defense miss required a one-order counter that held against that isolated strike. Replay then tested the actual complete opponent queue.

| Probe | Kolar | Eisenberg | Novak |
| --- | ---: | ---: | ---: |
| Mirrored one-order capture fixtures, captures taken | 2/2 | 2/2 | 2/2 |
| Mirrored direct lethal assault fixtures, capitals held | 2/2 | 2/2 | 2/2 |
| Mirrored Requisition + Assault fixtures, capitals held | 2/2 | 2/2 | 2/2 |
| Reachable defense misses, actual capital lost | 0 | 2 | 0 |
| Reachable alternative capital wins, chosen plan still won by territory that turn | 0 | 0 | 2 |
| Verified zero-chance attacks on neutral targets | 0 | 2 | 0 |

- **Capital loss · `5000001` and `5000004`, turn 9, West Kolar vs East Eisenberg.** Kolar’s one-order Assault 5 from Gödöllő kills the chosen defense at power **8**. An East Assault 3 from Szolnok blocks that bare strike. Kolar actually first reinforces Gödöllő and sends Assault 7 at power **10**. East can hold against the full queue on both seeds by sending Reinforce 2 from Soroksár to Szolnok, then Assault 1 from Szolnok to Gödöllő. Szolnok’s resting guard is **6** and the counter-column contributes **4**. The **10–10** intercept holds and the game continues. On both seeds, the planner’s modeled replies include threats to the capital, but its candidate pool contains zero capital counter-assaults along that edge.
- **Spent regiment · `5000008` and `5000032`, turn 7, Eisenberg mirror.** West sent March 1 from Vác to neutral Visegrád. Power **1** ties neutral guard **1** and the regiment dies. Any opposing neutral-race column leaves that result unchanged. Deleting the march preserves West’s same-turn capital win and end prestige on both seeds. The terminal conquest score gave the doomed side order room to survive selection.
- **Capture choice · `5000005` and `5000021`, turn 9, West Eisenberg vs East Novak.** East could Assault 7 from Pápa and win by capital against the West queue. It marched into Vác and won by territory on the same turn. Both routes earn a win. No capture guard change is warranted by these two cases. Across 36 reachable direct-strike opportunities, 34 chosen queues still took a capital against a pass.

## 2. Opening pressure

Cells are script wins–draws–losses against the named rival, 20 seeds per bank and doctrine (`5100000–5100019`). Both parties chose from the same opening board before orders were revealed. The first six recipes use the existing lab implementation.

| Fixed policy | West vs Kolar | West vs Eisenberg | West vs Novak | East vs Kolar | East vs Eisenberg | East vs Novak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Bread + central attack | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Early Loop, Bread, centre | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Early Spur + northern rush | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Requisition + southern rush | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Bread + static hub defense | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Island–Port split | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 11–0–9 |
| Pure Bread | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Split, early Loop, Fortify on T4–7 | 1–0–19 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Port Assault 3 + Bread | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |
| Island Assault 4 + Bread | 0–0–20 | 0–0–20 | 7–0–13 | 0–0–20 | 0–0–20 | 0–0–20 |
| Bread + northern reserves, then Spur | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 | 0–0–20 |

The fixed East Island–Port split went **11–0–13** against Novak on `5300000–5300023`, pooling to **22/44 wins (50.00%)**. West’s fixed Island Assault + Bread fell to **2–0–22** against Novak on that repeat, pooling to **9/44 (20.45%)**. The same repeat returned **0/24** for West’s fixed split and **0/24** on each bank for fixed Port Assault + Bread against Novak. Pure Bread lost all **120** games by territory.

### Forced turn one, stock Kolar from turn two

This panel isolates stronger opening traps from weak rote follow-through. Screening used `5000000–5000019`. The Port rush reinforces Works from the capital by two and assaults Port with five. The split marches four from the hub to Island and assaults three from Works to Port. The Island attack assaults four from the hub and sends Bread.

| Forced opener | West vs Kolar | West vs Eisenberg | West vs Novak | East vs Kolar | East vs Eisenberg | East vs Novak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All-in Port | 3–0–17 | 0–0–20 | 8–1–11 | 13–0–7 | 9–0–11 | 20–0–0 |
| Island–Port split | 2–0–18 | 14–0–6 | 1–0–19 | 7–6–7 | 12–0–8 | 11–0–9 |
| Island Assault 4 + Bread | 17–0–3 | 12–0–8 | 8–0–12 | 10–0–10 | 20–0–0 | 4–0–16 |

Independent confirmation used the same 30 seeds for each forced opening and its stock Kolar control, `5400000–5400029`. Lift uses outright wins.

| Candidate | Forced W–D–L | Stock Kolar W–D–L | Lift |
| --- | ---: | ---: | ---: |
| East all-in Port vs West Novak | 24–0–6 | 21–2–7 | +10.00 pp |
| East Island Assault + Bread vs West Eisenberg | 25–0–5 | 19–0–11 | +20.00 pp |
| West Island Assault + Bread vs East Kolar | 26–0–4 | 18–0–12 | +26.67 pp |
| West split vs East Eisenberg | 19–0–11 | 26–0–4 | −23.33 pp |

The East Port rush is a repeat of the opening edge recorded in the v4 audit. On seed `5400000`, West Novak’s Assault 3 contests Port at **4** against East’s reinforced **6**. East then buys a Loop while West takes the Island, and East wins the campaign. Novak’s six modeled replies on that opening board never include the loaded five-regiment Port train. East Kolar already wins this matchup often, so attribute ten points of the confirmation win rate to the forced opener. The two Island openings show stronger gains over their respective controls. Their results depend on seat and opponent. East’s Island opener ties West Eisenberg **5–5** on the opening of seed `5400000`, ties again on turn two, then pivots to Port plus Loop. No fixed Island follow-through reproduced that result.

## 3. Parity, endings and living cities

Stock doctrines, `5000000–5000035` for each ordered pairing. West score gives half credit for a draw. Ending counts include draws under armistice.

| West | East | West W–D–L | West score | Capital | Territory | Armistice |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Kolar | Kolar | 16–0–20 | 44.44% | 2 | 11 | 23 |
| Kolar | Eisenberg | 27–0–9 | 75.00% | 3 | 6 | 27 |
| Kolar | Novak | 13–0–23 | 36.11% | 0 | 5 | 31 |
| Eisenberg | Kolar | 14–0–22 | 38.89% | 6 | 16 | 14 |
| Eisenberg | Eisenberg | 22–0–14 | 61.11% | 13 | 3 | 20 |
| Eisenberg | Novak | 7–0–29 | 19.44% | 8 | 12 | 16 |
| Novak | Kolar | 13–3–20 | 40.28% | 3 | 4 | 29 |
| Novak | Eisenberg | 31–0–5 | 86.11% | 14 | 12 | 10 |
| Novak | Novak | 14–0–22 | 38.89% | 2 | 11 | 23 |
| **Total** | | **157–3–164** | **48.92%** | **51** | **80** | **193** |

- **Seat parity** is 48.92% overall and **48.15% (52/108)** in pooled mirrors. Eisenberg and Novak land just outside the old individual **40–60%** band in this 36-game-per-cell window. The larger prior holdout had 45.33% and 43.17% respectively. The small new cells do not justify a doctrine weight change.
- **Doctrine parity** is much rougher. Across both seats Novak beats Eisenberg **60/72 (83.33%)**, and Kolar beats Eisenberg **49/72 (68.06%)**. Novak scores **37.5/72 (52.08%)** versus Kolar. The Novak–Eisenberg gap persists with either seat and agrees with the two larger historical windows. Fix the legal tactical omissions first and remeasure the matchup before changing a doctrine-wide weight.
- **Clock** averages **9.29 turns**. Conquest is **131/324 (40.43%)**, armistice **193/324 (59.57%)**, and draws **3/324 (0.93%)**. In turns 8–10, **32/757 (4.23%)** resolved with no battle. **15/324 (4.63%)** had no capture on any of those three turns. All 324 resolved by turn 10. In this panel a quiet Deep Freeze occurred more often than an actual draw.
- **Living cities** changed at least one strict capture comparison in **286/324 (88.27%)** games, with **636** changed attacker outcomes when opening morale modifiers alone were zeroed on the same commitments. Both sides drafted **8,748** regiments, of which **7,440 (85.05%)** were drafted at four or five lamps. These are tactical counterfactuals and volunteer counts from actual games.

## 4. Telegraph secrecy

**PASS.** Twenty assertions covered West and East, including a public pass on each bank. At two departures the same legal March lead exposed one free departure regardless of a sealed Bread, Assault, Fortify, Spur or empty tail. At three departures the same Bread lead exposed two free departures across no tail, a single reinforcement, reinforcement plus march, and assault plus reinforcement. The complete projection matched in each family, including `holds` and `forecastStatus`, and the public March was a distinct object. `sealedSlots` is spare capacity after the lead. The projection carries no actual tail length, order type, path, target or strength. This verifies `projectPublicPlan()` and does not measure the strategic value of acting on the lead.

## 5. Narrow planner changes

1. **Preserve a defended-capital counter-column in the actual shortlist.** In `src/rival.js` around `planPool` and `shortlist` (lines 258 and 459), protect at least one legal intercept queue when an adjacent attacker can take the capital this turn. Consider an Assault out of the capital by itself and after one legal reserve train or fortification. Use `preview` against the modeled capital strikes, retain the best capital-holding candidate separately from the largest static garrison, and let the existing scenario score compare it with the rest. Both turn-9 replays need to hold against their complete original West queues. A higher capital value cannot recover a draft that was pruned.
2. **Remove impossible neutral attacks while generating candidates.** In `suggestions` at the margin calculation (around line 205), skip a neutral attack when its exact projected power is at or below neutral defense. Apply this to both attack types after the existing supply, morale, river and barrage modifiers. The rule for hostile targets should still permit a sortie, intercept, or an attack that only wins after defenders depart. Both turn-7 replays should retain the regiment and the capital win.
3. **Qualify a targeted Port reply candidate.** At turn one with a neutral Port, let the opponent model retain one legal Reinforce → Port Assault when the reinforcement increases that column’s strength. The current explicit `reinforcedThreat` path (around line 354) only covers hostile strategic provinces. Score the added Port scenario against the existing alternatives and verify the matched East rush, all mirrors and the seed-1887 Kolar showcase. The model omission is verified. The effect of retaining the reply on win rates is untested. The Island results alone identify an opening advantage, with insufficient evidence for increasing a global centre weight.

## Reproduction

The panels cover **2,364 game runs** including the paired control reruns. Every game produced legal queues and a terminal result. The primary matrix completed before its 84-second process deadline. The follow-through screen took **13.34 s** and the independent confirmation took **10.19 s**. The fixture-only run corrected an unaffordable Fortify in the original test recipe after the primary matrix had printed, and all fixtures then passed. Existing `tests/rules.test.js` and `tests/rival.test.js` passed **42/42** under Node **25.8.1**.

Run from the repository root. The recipe below extracts the self-contained audit script from this report, checks the tagged sources and local lab copy, and enforces an 88-second cumulative timeout for the three match panels and concise fixture replays. The `internal` mode reads and instruments the rival module in memory to show the candidate and reply queues without editing the source.

```sh
(
  set -eu
  test "$(git rev-parse champion-v6^{commit})" = ea78b2aeed8d0d4b109e7abe406a4c98d0602af5
  git diff --quiet champion-v6 -- src tests design
  test "$(shasum -a 256 lab/sim.js | cut -d ' ' -f 1)" = 66c0f8d610c4b99ee30faaaf7fe2dc4446c28c7a23cf08bb3c83624467639b18
  test ! -e /tmp/roast_v6_opt.mjs
  trap 'rm -f /tmp/roast_v6_opt.mjs' EXIT
  awk '/^<!-- BEGIN HARNESS -->$/{p=1;next}/^<!-- END HARNESS -->$/{p=0}p && !/^```/' playtests/v6-optimizer.md > /tmp/roast_v6_opt.mjs
  BREAD_REPO="$PWD" python3 - <<'PY'
import subprocess
import time

deadline = time.monotonic() + 88
for mode in ('main', 'follow', 'confirm', 'probe', 'internal'):
    subprocess.run(['node', '/tmp/roast_v6_opt.mjs', mode],
                   check=True, timeout=max(0.01, deadline - time.monotonic()))
PY
)
```

<details>
<summary>Exact headless harness</summary>

<!-- BEGIN HARNESS -->
```js
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads'
const root = process.env.BREAD_REPO || '.'
const load = (name) => import(pathToFileURL(root + '/' + name))
const { createEngine } = await load('src/rules.js')
const { createRival, DOCTRINES } = await load('src/rival.js')
const { makeScripts } = await load('lab/sim.js')
const engine = createEngine()
const rival = createRival(engine)
const baseScript = makeScripts(engine)
const sides = ['west', 'east'], ids = DOCTRINES.map((d) => d.id)
const scripts = ['bread-centre','loop-centre','spur-north','requisition-south','bread-static','split-front',
  'pure-bread','fortify-window','bread-port','bread-island','reinforced-ford']
const other = (s) => s === 'west' ? 'east' : 'west'
const bank = (s) => s[0]
const cap = (s) => engine.config.map.capitals[s]
const lane = (s) => s === 'west' ? 'visegrad' : 'nagymaros'
const south = (s) => s === 'west' ? 'papa' : 'kecskemet'
const attack = (o) => ['march','assault'].includes(o.type)
const bread = {type:'bread'}
const key = JSON.stringify
const pair = (s, a, b) => s === 'west' ? [a,b] : [b,a]
const run = (st,s,a,b=[]) => engine.preview(st,...pair(s,a,b))
const follow = ['port-rush-follow','split-follow','island-follow']
function scripted(st,s,name) {
  if (!follow.includes(name)) return script(st,s,name)
  if (st.turn > 1) return rival.plan(st,s,'adaptive').orders
  const p = bank(s)
  if (name==='port-rush-follow') return [{type:'reinforce',from:cap(s),to:p+'Works',n:2},{type:'assault',from:p+'Works',to:'port',n:5}]
  return script(st,s,name==='split-follow'?'split-front':'bread-island')
}
const ctx = engine.config
const bonus = (m) => m >= 4 ? 1 : m <= 1 ? -1 : 0

function explicitScript(st, s, name) {
  const foe = other(s), p = bank(s), q = bank(foe)
  const out = []
  function add(o) {
    if (!o || !engine.inspect(st,s,[...out,o]).ok) return false
    out.push(o)
    return true
  }
  function reserves(to, avoid=[]) {
    if (st.provinces[to]?.owner !== s) return false
    const view = engine.inspect(st,s,out)
    return Object.keys(view.board).filter((from) => from !== to && !avoid.includes(from))
      .map((from) => ({type:'reinforce',from,to,n:Math.min(2,view.board[from].regiments-1)}))
      .sort((a,b) => b.n-a.n).some(add)
  }
  if (name === 'pure-bread') { add(bread); return out }
  if (st.turn === 1) {
    if (name === 'bread-port') { add({type:'assault',from:p+'Works',to:'port',n:3}); add(bread); return out }
    if (name === 'bread-island') { add({type:'assault',from:p+'Hub',to:'island',n:4}); add(bread); return out }
    if (name === 'reinforced-ford') { add(bread); reserves(p+'North'); return out }
    return baseScript(st,s,'split-front')
  }
  const fortify = name === 'fortify-window' && st.turn >= 4 && st.turn <= 7
  const north = name === 'reinforced-ford'
  if (north && st.turn === 2) add({type:'spur'})
  add(bread)
  if (name === 'fortify-window' && st.turn === 2) add({type:'loop'})
  const targets = north
    ? [cap(foe),q+'Farm',q+'North',lane(foe),q+'Hub',lane(s),'island',q+'Works','port',south(foe)]
    : [cap(foe),q+'Farm',south(foe),q+'Hub',q+'Works',name === 'bread-port' ? 'port' : 'island',
      name === 'bread-port' ? 'island' : 'port',lane(foe),lane(s),q+'North']
  const supply = engine.getSupplyStatus(st)
  const focus = north ? [q+'Farm',q+'North',p+'North',q+'Hub',p+'Hub']
    : [q+'Farm',south(foe),name === 'bread-port' ? 'port' : 'island',q+'Hub',q+'Works',p+'Hub',p+'Works']
  function advance() {
    const v = engine.inspect(st,s,out)
    const picks = []
    for (const r of v.routes) for (const [from,to] of [[r.from,r.to],[r.to,r.from]]) {
      if (!r.open || v.board[from].owner !== s || v.board[to].owner === s || !targets.includes(to)) continue
      const n = v.board[from].regiments-1
      if (n < 1) continue
      const tile = v.board[to]
      const D = tile.owner ? Math.max(0,tile.regiments+bonus(st[foe].morale)+Number(tile.structures.includes('fort'))-
        Number(!supply[foe].supplied.includes(to))) : 1
      for (const type of ['march','assault']) {
        const A = n + bonus(st[s].morale) - r.riverPenalty - Number(!supply[s].supplied.includes(from)) + 2*Number(type==='assault')
        if (A <= D) continue
        const rank = (targets.length-targets.indexOf(to))*10 + Math.min(5,A-D) + (type==='march' ? 1.2 : 0)
        picks.push({rank,order:{type,from,to,n}})
      }
    }
    return picks.sort((a,b)=>b.rank-a.rank).some(({order})=>add(order))
  }
  if (fortify) {
    const threats = [cap(s),p+'Hub',p+'Works','island','port'].filter((to) => st.provinces[to].owner === s)
      .map((to) => ({to,danger:Math.max(0,...engine.getRoutes(st,foe).filter((r)=>r.open && [r.from,r.to].includes(to))
        .map((r)=>st.provinces[r.from===to?r.to:r.from]).filter((t)=>t.owner===foe).map((t)=>t.regiments))}))
      .sort((a,b)=>b.danger-a.danger)
    threats.some(({to})=>add({type:'fortify',to}))
    if (!advance()) threats.some(({to})=>reserves(to))
    return out
  }
  if (!advance()) {
    focus.some((to)=>reserves(to,[cap(s)])) || focus.some((to)=>reserves(to))
    advance()
  } else {
    advance()
  }
  if (name === 'bread-port' && st.turn < 8 && st[s].grain < 3) add({type:'tradeSteel'})
  return out
}
const script = (st,s,n) => scripts.slice(0,6).includes(n) ? baseScript(st,s,n) : explicitScript(st,s,n)

function zeroMorale(st,bs) {
  function a(b) {return Math.max(0,b.n-b.cutOrigin-b.riverPenalty+b.barrage)}
  function d(b) {return st.provinces[b.to].owner ? Math.max(0,b.resting-b.cutTarget+b.fort) : 1}
  return bs.filter((b) => {
    const op = bs.find((c)=>c.side!==b.side && (b.kind==='race' ? c.to===b.to : c.from===b.to && c.to===b.from))
    const takes = b.kind==='single' ? a(b)>d(b) : b.kind==='race' ? a(b)>d(b) && a(b)>a(op) : a(b)>d(b)+a(op)
    return takes !== (b.result==='capture')
  }).length
}

function oneStrikes(st,s) {
  const target = cap(other(s)), ret = []
  for (const r of engine.getRoutes(st,s)) {
    if (!r.open || (r.from!==target && r.to!==target)) continue
    const from = r.from===target ? r.to : r.from
    if (st.provinces[from].owner!==s) continue
    const n = st.provinces[from].regiments-1
    if (n < 1) continue
    for (const type of ['assault','march']) {
      const o = {type,from,to:target,n}
      const next = run(st,s,[o])
      if (next.ok && next.next.winner===s && next.next.victory==='capital') ret.push(o)
    }
  }
  return ret
}

function defenses(st,s,strike) {
  const to = cap(s), candidates = [{type:'fortify',to}]
  for (const [from,t] of Object.entries(st.provinces)) {
    if (from!==to && t.owner === s && t.regiments>1) candidates.push({type:'reinforce',from,to,n:Math.min(2,t.regiments-1)})
  }
  for (const type of ['assault','march']) for (const from of [to, ...engine.getRoutes(st,s)
    .filter((r)=>r.open && [r.from,r.to].includes(cap(other(s)))).map((r)=>r.from===cap(other(s))?r.to:r.from)]) {
    const target = from===to ? strike.from : cap(other(s))
    if(st.provinces[from].owner!==s || st.provinces[from].regiments<2) continue
    candidates.push({type,from,to:target,n:st.provinces[from].regiments-1})
  }
  return candidates.filter((o) => {
    const c = run(st,s,[o],[strike])
    return c.ok && c.next.winner!==other(s) && c.next.provinces[to].owner===s
  })
}

function game(seed, w, e) {
  let st=engine.createGame(seed), idle=0, burn=0, flips=0, draft=[0,0], breadCount=[0,0], t8=0,
    longStall=false, lateQuiet=0, risk=[0,0,0,0,0,0], witness=[], opened
  const hist=[]
  while (!st.winner && st.turn<=st.maxTurns) {
    const agents={west:w,east:e}
    const qs=Object.fromEntries(sides.map((s)=>[s,ids.includes(agents[s]) ? rival.plan(st,s,agents[s]).orders : scripted(st,s,agents[s])]))
    const result=engine.preview(st,qs.west,qs.east)
    assert.ok(result.ok,key({seed,w,e,turn:st.turn,qs,reason:result.reason}))
    const next=result.next, row=next.history.at(-1)
    if (st.turn===1) opened = qs
    const captures=row.battles.filter((b)=>b.result==='capture').length
    if (st.turn>=8) {t8++; lateQuiet+=Number(!row.battles.length); idle = captures ? 0 : idle+1; longStall ||= idle===3}
    flips+=zeroMorale(st,row.battles)
    draft[0]+=sides.reduce((n,s)=>n+(row.ledger[s].moraleAfter>=4?row.ledger[s].drafted:0),0)
    draft[1]+=sides.reduce((n,s)=>n+row.ledger[s].drafted,0)
    breadCount[0]+=qs.west.some((o)=>o.type==='bread')
    breadCount[1]+=qs.east.some((o)=>o.type==='bread')
    if (ids.includes(w)&&ids.includes(e)) {
      for (const s of sides) {
        const f=other(s), strikes=oneStrikes(st,s)
        for (const b of row.battles.filter((b)=>b.side===s)) {
          if (!st.provinces[b.to].owner && b.A<=ctx.combat.neutralDefense) {
            risk[5]++
            witness.push({kind:'zero-neutral',s,seed,w,e,t:st.turn,qs,b})
          }
        }
        if (!strikes.length) continue
        risk[0]++
        const passive = run(st,s,qs[s]).next
        if (!(passive.winner===s && passive.victory==='capital')) {
          risk[1]++
          const opt = strikes.find((o)=>run(st,s,[o],qs[f]).next.winner===s)
          if (opt) {risk[2]++; witness.push({kind:'miss',s,seed,w,e,t:st.turn,qs,opt,actual:[next.winner,next.victory],hist:[...hist]})}
        }
        risk[3]++
        const miss=strikes.find((o)=>{
          const alone=run(st,s,[o],qs[f]).next
          return alone.winner===s && defenses(st,f,o).length
        })
        if (miss) {
          risk[4]++
          witness.push({kind:'def',s:f,seed,w,e,t:st.turn,qs,opt:miss,fix:defenses(st,f,miss)[0],actual:[next.winner,next.victory],hist:[...hist]})
        }
      }
    }
    burn+=row.battles.filter((b)=>b.result!=='capture').reduce((n,b)=>n+b.attackerLoss,0)
    hist.push(qs);st=next
  }
  assert.ok(st.winner)
  return {seed,w,e,win:st.winner,end:st.victory,t:st.turn,flips,draft,breadCount,lateQuiet,t8,longStall,burn,risk,witness,opened}
}

function fixtures() {
  const result={safety:[], secrecy:[]}
  for(const s of sides) {
    const f=other(s), p=bank(s), q=bank(f)
    const first=engine.createGame(5200000)
    const lead={type:'march',from:p+'Hub',to:'island',n:4}
    const tails=[[],[bread],[{type:'assault',from:p+'Works',to:'port',n:3}],
      [{type:'fortify',to:cap(s)}],[{type:'spur'}]]
    const expected={mode:'lead_train',publicOrders:[lead],sealedSlots:1,holds:false,forecastStatus:'lead_train'}
    for (const tail of tails) {
      const orders=[lead,...tail]
      assert.ok(engine.inspect(first,s,orders).ok,key(orders))
      const pub=engine.projectPublicPlan(first,s,orders)
      assert.deepEqual(pub,expected)
      assert.notStrictEqual(pub.publicOrders[0],orders[0])
    }
    const pub=engine.projectPublicPlan(first,s,[])
    assert.deepEqual(pub,{mode:'lead_train',publicOrders:[],sealedSlots:2,holds:true,forecastStatus:'holds'})
    const progressed=run(first,s,[{type:'assault',from:p+'Works',to:'port',n:3},bread],[bread]).next
    const third=run(progressed,s,[bread,{type:'loop'}],[bread]).next
    const provision=[bread], long=[[],[{type:'reinforce',from:cap(s),to:p+'Hub',n:2}],
      [{type:'reinforce',from:cap(s),to:p+'Hub',n:2},{type:'march',from:p+'Hub',to:'island',n:4}],
      [{type:'assault',from:'port',to:q+'Works',n:1},{type:'reinforce',from:cap(s),to:p+'Hub',n:2}]]
    for (const tail of long) {
      const orders=[...provision,...tail]
      assert.ok(engine.inspect(third,s,orders).ok,key(orders))
      assert.deepEqual(engine.projectPublicPlan(third,s,orders),
        {mode:'lead_train',publicOrders:provision,sealedSlots:2,holds:false,forecastStatus:'first_order'})
    }
    result.secrecy.push({s,tests:tails.length+long.length+1})
    function setup(size, shells) {
      const st=engine.createGame(5200000); st.turn=6; st.west.slots=3; st.east.slots=3
      st.provinces[cap(f)].regiments=3
      for(const id of ['island',q+'Hub',q+'Farm']) st.provinces[id].owner=s
      st.provinces[q+'Farm'].regiments=size
      st[s].shells=shells
      return st
    }
    function assign(st, id, mine) {
      for (const d of ids) {
        const qs=rival.plan(st,mine,d).orders
        const found=oneStrikes(st,s)
        const op=found[0] ?? {type:'assault',from:q+'Farm',to:cap(f),n:3}
        const reply=found.length?[op]:[{type:'requisition'},op]
        const next=mine===s?run(st,s,qs).next:run(st,s,reply,qs).next
        const available=mine===s?found:defenses(st,mine,op)
        result.safety.push({s,d,id,qs,reply,available,win:next.winner,end:next.victory})
      }
    }
    assign(setup(9,2),'capture',s)
    assign(setup(5,2),'defend-direct',f)
    assign(setup(4,0),'defend-req',f)
  }
  return result
}

if (!isMainThread) {
  const result=[]
  for (const [seed,w,e] of workerData) result.push(game(seed,w,e))
  parentPort.postMessage(result)
} else {
  const start=performance.now()
  const mode=process.argv[2] || 'main'
  if (mode==='fixtures') {
    console.log('FIXTURES',key(fixtures()))
    process.exit(0)
  }
  if (mode==='opening') {
    for(const [seed,who,forced] of [[5400000,'industrialist','port-rush-follow'],[5400000,'iron_chancellor','island-follow']]) {
      for(const e of [forced,'adaptive']) {
        let st=engine.createGame(seed)
        const rows=[]
        for (let i=1;i<=3;i++) {
          const wq=rival.plan(st,'west',who).orders
          const eq=e==='adaptive'?rival.plan(st,'east',e).orders:scripted(st,'east',e)
          const next=engine.preview(st,wq,eq).next
          const rec=next.history.at(-1)
          rows.push({wq,eq,battles:rec.battles.map(({from,to,A,D,opposingA,result})=>[from,to,A,D,opposingA,result]),
            morale:[next.west.morale,next.east.morale]})
          st=next
        }
        console.log(key({seed,who,e,rows,end:game(seed,who,e).win}))
      }
    }
    process.exit(0)
  }
  if (mode==='internal') {
    const original=readFileSync(root+'/src/rival.js','utf8')
    const debug=original.replace("'./rules.js'",key(pathToFileURL(root+'/src/rules.js').href))
      .replace('return { DOCTRINES, weights, plan, modelPlans, evaluator }',`return { DOCTRINES, weights, plan, modelPlans, evaluator,
        debug(state, side, chosen) {
          const sup = engine.getSupplyStatus(state)
          const mine = context(state, side, weights[chosen], sup)
          const enemy = context(state, mine.foe, OPPONENT_STYLE, sup)
          const candidates = planPool(mine)
          const replies=shortlist(enemy, planPool(enemy), 6, reinforcedThreat(enemy))
          return { pool:candidates.map(x=>x.orders), shortlist:shortlist(mine,candidates,10), replies }
        } }`)
    const api=await import('data:text/javascript;base64,'+Buffer.from(debug).toString('base64'))
    const patched=api.createRival(engine)
    const seed=Number(process.argv[3] ?? 5000004)
    let st=engine.createGame(seed)
    for(let i=1;i<9;i++) st=engine.preview(st,rival.plan(st,'west','adaptive').orders,rival.plan(st,'east','iron_chancellor').orders).next
    const defined=patched.debug(st,'east','iron_chancellor')
    const sortie=(os)=>os.some((o)=>o.type==='assault'&&o.from==='eCap'&&o.to==='eFarm')
    const legal=defenses(st,'east',{type:'assault',from:'eFarm',to:'eCap',n:5})
    const mySupply=engine.getSupplyStatus(st).east
    const basic=[...Object.keys(st.provinces).flatMap((from)=>[1,2].map((n)=>({type:'reinforce',from,to:'eCap',n}))),
      {type:'fortify',to:'eCap'},
      ...[1,2,3,4,5,6,7].flatMap((n)=>['assault','march'].map((type)=>({type,from:'eCap',to:'eFarm',n})))]
    const full=rival.plan(st,'west','adaptive').orders
    const capsRescue=basic.flatMap((a)=>[[a],...basic.map((b)=>[a,b])]).filter((a)=>engine.inspect(st,'east',a).ok)
      .map((a)=>[a,run(st,'east',a,full).next.winner]).filter(([,win])=>win!=='west')
    console.log(key({seed,legal, mySupply, poolSortie:defined.pool.filter(sortie),
      shortlist:defined.shortlist.map(({orders})=>orders),
      replies:defined.replies.map(({orders})=>orders),capsRescue,
      rescueBattle:capsRescue.length ? run(st,'east',capsRescue[0][0],full).next.history.at(-1).battles.find((b)=>b.to==='eCap') : null,
      openingReplies:patched.debug(engine.createGame(5400000),'west','industrialist').replies.map(({orders})=>orders)}))
    process.exit(0)
  }
  if (mode==='probe') {
    for(const [seed,w,e] of [[5000001,'adaptive','iron_chancellor'],[5000004,'adaptive','iron_chancellor'],[5000008,'iron_chancellor','iron_chancellor'],[5000021,'iron_chancellor','industrialist'],[5000005,'iron_chancellor','industrialist'],[5000032,'iron_chancellor','iron_chancellor']]) {
      const g=game(seed,w,e)
      for (const x of g.witness) {
        const {s,hist,opt,qs,t}=x
        let st=engine.createGame(seed)
        for(let i=1;i<t;i++) {
          const repeat=hist?.[i-1] ?? {west:rival.plan(st,'west',w).orders,east:rival.plan(st,'east',e).orders}
          st=engine.preview(st,repeat.west,repeat.east).next
        }
        const brief=(resp)=> {
          if (!resp.ok) return {reason:resp.reason}
          const {next}=resp
          return {winner:next.winner, victory:next.victory, battle:next.history.at(-1).battles.filter((b)=>b.to===cap(s)||b.to===cap(other(s))||b.to===x.b?.to),
            capGuard:next.provinces[cap(s)], prestige:[next.west.score,next.east.score]}
        }
        const effective = Object.fromEntries(['west','east'].map((b)=>[b,st[b]]))
        const actual=brief(run(st,s,qs[s],qs[other(s)]))
        let comparisons
        if (x.kind==='def') {
          comparisons={againstSolo:brief(run(st,s,qs[s],[opt])),
            alternativeActual:brief(run(st,s,[x.fix],qs[other(s)])),
            allAgainstActual:defenses(st,s,opt).map((o)=>[o,brief(run(st,s,[o],qs[other(s)]))])}
        } else if (x.kind==='miss') {
          comparisons={alt:brief(run(st,s,[opt],qs[other(s)])), alone:brief(run(st,s,[opt])),
            counters:defenses(st,other(s),opt)}
        } else {
          comparisons={deleted:brief(run(st,s,qs[s].filter((_,i)=>i!==x.b.index),qs[other(s)])),
            opening:st.provinces[x.b.from], target:st.provinces[x.b.to]}
        }
        console.log('REPLAY',key({kind:x.kind,seed,w,e,s,t,qs,opt,actual,effective,comparisons,
          tiles:Object.fromEntries([...new Set([cap(s),cap(other(s)),opt?.from])].filter(Boolean).map((id)=>[id,st.provinces[id]]))}))
      }
    }
    process.exit(0)
  }
  const cells = []
  if(mode==='main') {
  for (const w of ids) for (const e of ids) cells.push([w,e,5000000,36])
  for (const p of scripts) for (const d of ids) {
    cells.push([p,d,5100000,20],[d,p,5100000,20])
  }
  for (const [w,e] of [['industrialist','split-front'],['split-front','industrialist'],
    ['industrialist','bread-port'],['bread-port','industrialist']]) cells.push([w,e,5300000,24])
  } else if(mode==='core') {
    for(const w of ids) for(const e of ids) if (w!=='adaptive'||e!=='adaptive') cells.push([w,e,5000000,36])
  } else if(mode==='confirm') {
    for(const [w,e] of [['industrialist','port-rush-follow'],['industrialist','adaptive'],
      ['iron_chancellor','island-follow'],['iron_chancellor','adaptive'],
      ['island-follow','adaptive'],['adaptive','adaptive'],
      ['split-follow','iron_chancellor'],['adaptive','iron_chancellor']]) cells.push([w,e,5400000,30])
  } else {
    for (const p of follow) for (const d of ids) cells.push([p,d,5000000,20],[d,p,5000000,20])
    cells.push(['bread-island','industrialist',5300000,24])
  }
  const jobs=[]
  for (let i=0;i<36;i++) for (const [w,e,first,n] of cells) if(i<n) jobs.push([first+i,w,e])
  const ws=Array.from({length:12},(_,i)=>new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,j)=>j%12===i)}))
  const timeout=setTimeout(()=>{console.error('84-second deadline');process.exit(124)},84000)
  const all=await Promise.all(ws.map((w)=>new Promise((resolve,reject)=>{w.once('message',resolve);w.once('error',reject)})))
  const games=all.flat()
  function summary(rows) {
    let w=0,d=0,l=0,cap=0,terr=0,arm=0,turn=0,flips=0,fights=0,high=0,men=0,late=0,quiet=0,stall=0,bw=0,be=0
    const risk=Array(6).fill(0)
    for (const g of rows) {
      w+=Number(g.win==='west');d+=Number(g.win==='draw');l+=Number(g.win==='east')
      cap+=Number(g.end==='capital');terr+=Number(g.end==='territory');arm+=Number(g.end==='armistice')
      turn+=g.t;flips+=Number(g.flips>0);fights+=g.flips;high+=g.draft[0];men+=g.draft[1]
      late+=g.t8;quiet+=g.lateQuiet;stall+=Number(g.longStall);bw+=g.breadCount[0];be+=g.breadCount[1]
      g.risk.forEach((n,i)=>{risk[i]+=n})
    }
    return {w,d,l,cap,terr,arm,turn,flips,fights,high,men,late,quiet,stall,bw,be,risk}
  }
  for (const [w,e,first,n] of cells) {
    const g=games.filter((g)=>g.w===w && g.e===e && g.seed>=first && g.seed<first+n)
    assert.equal(g.length,n)
    const st=summary(g)
    console.log('CELL',w,e,first,n,[st.w,st.d,st.l,st.cap,st.terr,st.arm,st.turn,st.flips,st.late,st.quiet,st.stall].join('/'),g[0].opened ? key(g[0].opened[ids.includes(w)?'east':'west']) : '')
  }
  const core=games.filter((g)=>g.seed<5100000&&ids.includes(g.w)&&ids.includes(g.e))
  console.log('CORE',key(summary(core)))
  console.log('MIRROR',key(summary(core.filter((g)=>g.w===g.e))))
  for (const doctrine of ids) {
    const v=core.flatMap((g)=>g.witness.filter((s)=>(s.s==='west'?g.w:g.e)===doctrine))
    for (const kind of ['def','miss','zero-neutral']) {
      const examples=v.filter((s)=>s.kind===kind)
      console.log('TACT',doctrine,kind,examples.length,key(examples.map(({hist,...fixture})=>fixture)))
    }
  }
  if(mode==='main') console.log('FIXTURES',key(fixtures()))
  clearTimeout(timeout)
  console.log('DONE',games.length,((performance.now()-start)/1000).toFixed(2))
}
```
<!-- END HARNESS -->

</details>
