// FV1-Z3FormalVerification — live JS replay gate for verify_rules_z3.py.
// Read-only: imports the real engine (src/rules.js) and UI helpers (src/ui.js __internals); writes nothing.
// Usage: node replay_witnesses.mjs   (stdin: JSON {witnesses:{...}})  -> stdout: JSON results keyed by theorem ID.
import * as R from '../../src/rules.js'
import { __internals as UI } from '../../src/ui.js'
import { provinces, edges } from '../../src/layout.js'

const T0 = Date.now()
const IDS = provinces.map((p) => p.id)
const CAPITAL = R.config.map.capitals
const out = {}
const input = JSON.parse(await new Promise((res) => { let s = ''; process.stdin.on('data', (d) => (s += d)); process.stdin.on('end', () => res(s || '{}')) }))
const W = input.witnesses ?? {}

// Deterministic PRNG (mulberry32) so every replay is reproducible.
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)]
const sum = (st) => IDS.reduce((n, id) => n + st.provinces[id].regiments, 0)

// ---------- invariant checker shared by FV-1 / FV-2 ----------
function invariantViolations(st) {
  const v = []
  for (const id of IDS) {
    const t = st.provinces[id]
    if (!Number.isInteger(t.regiments)) v.push(`${id}: non-integer regiments ${t.regiments}`)
    if (t.owner !== null && t.owner !== 'west' && t.owner !== 'east') v.push(`${id}: bad owner ${t.owner}`)
    if ((t.owner === 'west' || t.owner === 'east') && t.regiments < 1) v.push(`${id}: owned with ${t.regiments} regiments`)
    if (t.owner === null && t.regiments < 0) v.push(`${id}: neutral negative`)
  }
  for (const s of ['west', 'east']) {
    for (const g of ['grain', 'steel', 'shells']) if (!(st[s][g] >= 0 && st[s][g] <= R.CAPS[g])) v.push(`${s}.${g}=${st[s][g]} outside [0,${R.CAPS[g]}]`)
    if (!(st[s].morale >= 0 && st[s].morale <= R.CAPS.morale)) v.push(`${s}.morale=${st[s].morale}`)
    if (!(st[s].slots >= 1 && st[s].slots <= R.CAPS.slots)) v.push(`${s}.slots=${st[s].slots}`)
  }
  return v
}
// Regiment ledger: after = before - attackerLoss - defenderLoss(captured) + drafted - winter attrition(0 in baseline).
function ledgerCheck(prev, next) {
  const rec = next.history.at(-1)
  let losses = 0
  for (const b of rec.battles) { losses += b.attackerLoss; if (b.result === 'capture') losses += b.defenderLoss }
  const drafted = (rec.ledger.west.drafted ?? 0) + (rec.ledger.east.drafted ?? 0)
  const expect = sum(prev) - losses + drafted
  return expect === sum(next) ? null : `regiment ledger mismatch: expected ${expect}, got ${sum(next)}`
}
// Random legal queue via legal() (draws until no more legal orders or stop coin).
function randomQueue(r, st, side) {
  const q = []
  for (let k = 0; k < 5; k++) {
    const opts = R.legal(st, side, q)
    if (!opts.length || r() < 0.15) break
    q.push(pick(r, opts))
  }
  return q
}

// ---------- FV-1 / FV-2: randomized full-game fuzz across all legal queues ----------
{
  const r = rng(1887)
  let games = 0, turns = 0, viol = [], parity = [], legalNotInspect = 0
  const budgetMs = 8000
  while (Date.now() - T0 < budgetMs) {
    let st = R.createGame(Math.floor(r() * 1e9)); games++
    while (!st.winner && st.turn <= st.maxTurns) {
      const wq = randomQueue(r, st, 'west'), eq = randomQueue(r, st, 'east')
      // FV-2a: every queue built purely from legal() must pass inspect().
      if (!R.inspect(st, 'west', wq).ok || !R.inspect(st, 'east', eq).ok) legalNotInspect++
      // FV-2c: describeProvince action ok-flags must match inspect() on the same draft (own provinces only; see FV-2d).
      if (turns % 7 === 0) for (const id of IDS) if (st.provinces[id].owner === 'west') {
        for (const a of R.describeProvince(st, 'west', id, wq).actions) {
          const ok = R.inspect(st, 'west', [...wq, a.order]).ok
          if (ok !== a.ok) parity.push({ turn: st.turn, id, order: a.order, describe: a.ok, inspect: ok })
        }
      }
      const pv = R.preview(st, wq, eq)
      if (!pv.ok) { viol.push({ kind: 'preview rejected legal queues', reason: pv.reason }); break }
      const nx = pv.next
      const iv = invariantViolations(nx); const lc = ledgerCheck(st, nx)
      if (iv.length || lc) viol.push({ turn: st.turn, iv, lc, wq, eq, seed: st.seed })
      st = nx; turns++
      if (viol.length > 5) break
    }
    if (viol.length > 5) break
  }
  out['FUZZ'] = { games, turns, violations: viol.slice(0, 5), legalNotInspect, describeParityMismatches: parity.slice(0, 5), ms: Date.now() - T0 }
}

// ---------- targeted scenario replays (FV-1a..e) ----------
function scenario(mut) { const st = R.createGame(1); mut(st); return st }
function runScenario(id, st, wq, eq, check) {
  const pv = R.preview(st, wq, eq)
  if (!pv.ok) { out[id] = { replayed: false, reason: pv.reason }; return }
  const iv = invariantViolations(pv.next), lc = ledgerCheck(st, pv.next)
  out[id] = { replayed: true, invariants: iv, ledger: lc, battles: pv.next.history.at(-1).battles.map((b) => ({ side: b.side, from: b.from, to: b.to, kind: b.kind, A: b.A, D: b.D, result: b.result, owner: pv.next.provinces[b.to].owner, regs: pv.next.provinces[b.to].regiments })), extra: check ? check(pv.next) : null }
}
// Mutual neutral race at Iron Island (wHub & eHub both 5 regiments): equal strength -> stays neutral.
runScenario('FV-1a/race-tie', R.createGame(1), [{ type: 'march', from: 'wHub', to: 'island', n: 3 }], [{ type: 'march', from: 'eHub', to: 'island', n: 3 }], (n) => ({ islandOwner: n.provinces.island.owner }))
runScenario('FV-1a/race-win', R.createGame(1), [{ type: 'march', from: 'wHub', to: 'island', n: 4 }], [{ type: 'march', from: 'eHub', to: 'island', n: 2 }], (n) => ({ islandOwner: n.provinces.island.owner }))
// Cross-border swap A->B and B->A (Iron Bridge: west owns island, east eHub).
{
  const st = scenario((s) => { s.provinces.island.owner = 'west'; s.provinces.island.regiments = 4 })
  runScenario('FV-1b/swap', st, [{ type: 'march', from: 'island', to: 'eHub', n: 3 }], [{ type: 'march', from: 'eHub', to: 'island', n: 4 }])
}
// Withdrawal when origin captured: west island->port (neutral, fails) while east takes island from eHub.
{
  const st = scenario((s) => { s.provinces.island.owner = 'west'; s.provinces.island.regiments = 2; s.turn = 2 })
  runScenario('FV-1c/origin-captured', st, [{ type: 'march', from: 'wWorks', to: 'port', n: 1 }, { type: 'march', from: 'island', to: 'eHub', n: 1 }], [{ type: 'assault', from: 'eHub', to: 'island', n: 4 }])
}
// Barrage + multi-front convergence on both capitals (both capitals fall in one turn).
{
  const st = scenario((s) => {
    s.provinces.eFarm.owner = 'west'; s.provinces.eFarm.regiments = 9
    s.provinces.wFarm.owner = 'east'; s.provinces.wFarm.regiments = 9
    s.west.shells = 4; s.east.shells = 4
  })
  runScenario('FV-5c/both-capitals', st, [{ type: 'march', from: 'eFarm', to: 'eCap', n: 8 }], [{ type: 'march', from: 'wFarm', to: 'wCap', n: 8 }], (n) => ({ winner: n.winner, victory: n.victory }))
}

// ---------- FV-2b trade/removal dependency witness ----------
{
  const w = W['FV-2b'] ?? { grain: 7 }
  const st = scenario((s) => { s.provinces.port.owner = 'west'; s.provinces.port.regiments = 1; s.west.grain = w.grain })
  const full = R.inspect(st, 'west', [{ type: 'bread' }, { type: 'tradeSteel' }])
  const removed = R.inspect(st, 'west', [{ type: 'tradeSteel' }])
  out['FV-2b'] = { replayed: true, fullOk: full.ok, afterRemovingBreadOk: removed.ok, reason: removed.reason }
}

// ---------- FV-2d describeProvince on an enemy-owned province ----------
{
  const st = R.createGame(1)
  const res = {}
  for (const [side, id] of [['west', 'eCap'], ['east', 'wCap'], ['west', 'island']]) {
    try { const d = R.describeProvince(st, side, id, []); res[`${side}@${id}`] = { ok: true, owner: d.owner, actions: d.actions.length } }
    catch (e) { res[`${side}@${id}`] = { threw: `${e.constructor.name}: ${e.message}` } }
  }
  out['FV-2d'] = { replayed: true, results: res }
}

// ---------- FV-3 choke-cut parity: random states incl. neutral, all seasons, all spur combos ----------
function flipSupplyDiff(st, p) {
  const side = st.provinces[p].owner
  const before = R.getSupplyStatus(st)[side].supplied
  const st2 = structuredClone(st); st2.provinces[p].owner = side === 'west' ? 'east' : 'west'
  const after = new Set(R.getSupplyStatus(st2)[side].supplied)
  return before.filter((q) => q !== p && !after.has(q))
}
{
  const r = rng(42)
  let states = 0, checks = 0, mismatches = [], capitalCase = []
  const replayZ3 = W['FV-3'] ?? []
  const evalState = (st) => {
    for (const p of IDS) {
      const side = st.provinces[p].owner
      if (side !== 'west' && side !== 'east') continue
      const ui = [...UI.computeChokeCut(st, p)].sort()
      const rules = flipSupplyDiff(st, p).sort()
      checks++
      if (JSON.stringify(ui) !== JSON.stringify(rules)) (p === CAPITAL[side] ? capitalCase : mismatches).push({ turn: st.turn, spur: [st.west.spur, st.east.spur], p, ui, rules, owners: Object.fromEntries(IDS.map((i) => [i, st.provinces[i].owner])) })
    }
  }
  for (const wz of replayZ3) { const st = R.createGame(1); st.turn = wz.turn; st.west.spur = wz.wspur; st.east.spur = wz.espur; for (const i of IDS) st.provinces[i].owner = wz.owners[i]; evalState(st) }
  const t = Date.now()
  while (Date.now() - t < 6000) {
    const st = R.createGame(1)
    st.turn = 1 + Math.floor(r() * 10); st.west.spur = r() < 0.5; st.east.spur = r() < 0.5
    for (const i of IDS) { const x = r(); st.provinces[i].owner = x < 0.45 ? 'west' : x < 0.9 ? 'east' : null }
    if (r() < 0.7) { st.provinces.wCap.owner = 'west'; st.provinces.eCap.owner = 'east' }
    evalState(st); states++
  }
  // UI CAPITAL map is derived from terrain; it must equal config.map.capitals.
  const uiCap = Object.fromEntries(provinces.filter((p) => p.terrain === 'capital').map((p) => [p.owner, p.id]))
  out['FV-3'] = { replayed: true, randomStates: states, checks, z3WitnessStates: replayZ3.length, mismatches: mismatches.slice(0, 3), mismatchCount: mismatches.length, capitalSelfCaseCount: capitalCase.length, capitalSelfExample: capitalCase[0] ? { p: capitalCase[0].p, ui: capitalCase[0].ui, rules: capitalCase[0].rules } : null, capitalMapEqual: JSON.stringify(uiCap) === JSON.stringify(CAPITAL) }
}

// ---------- FV-4 telegraph non-interference ----------
{
  const r = rng(7)
  let pairs = 0, leaks = []
  const t = Date.now()
  while (Date.now() - t < 3000) {
    const st = R.createGame(Math.floor(r() * 1e6))
    st.turn = 1 + Math.floor(r() * 9)
    const a = randomQueue(r, st, 'east')
    if (!a.length) continue
    const b = [a[0], ...randomQueue(r, st, 'east').slice(1)]
    const pa = JSON.stringify(R.projectPublicPlan(st, 'east', a)), pb = JSON.stringify(R.projectPublicPlan(st, 'east', b))
    pairs++
    if (pa !== pb) leaks.push({ a, b, pa, pb })
    // forecastCombat called the UI way: public prefix only -> must be identical for both sealed tails.
    const wq = R.legal(st, 'west', []).filter((o) => o.type === 'march' || o.type === 'assault')
    if (wq.length) {
      const o = pick(r, wq)
      const fa = JSON.stringify(R.forecastCombat(st, 'west', o, [], JSON.parse(pa).publicOrders))
      const fb = JSON.stringify(R.forecastCombat(st, 'west', o, [], JSON.parse(pb).publicOrders))
      if (fa !== fb) leaks.push({ kind: 'forecast', o })
    }
  }
  out['FV-4'] = { replayed: true, pairs, leaks: leaks.slice(0, 3), leakCount: leaks.length }
}

// ---------- FV-5 compareSides / bakerDissent witnesses (via resolve on a constructed T10 state) ----------
{
  const w = W['FV-5d'] ?? null
  if (w) {
    // Armistice turn: east wins on score though west served more bread meals.
    const st = R.createGame(1); st.turn = st.maxTurns; st.west.score = w.wScore; st.east.score = w.eScore
    const pv = R.preview(st, [{ type: 'bread' }], [])
    const nx = pv.next
    out['FV-5d'] = { replayed: pv.ok, winner: nx.winner, victory: nx.victory, wScore: nx.west.score, eScore: nx.east.score }
  }
}

// ---------- FV-6 Turn-1 exhaustive: every legal queue for one side vs. the passive rival ----------
function enumerateQueues(st, side, cap = 400000) {
  const seen = new Set(), queues = []
  const dfs = (q) => {
    queues.push(q)
    if (queues.length > cap) return
    for (const o of R.legal(st, side, q)) {
      const nq = [...q, o]
      const key = nq.map((x) => JSON.stringify(x)).sort().join('|')
      if (seen.has(key)) continue
      seen.add(key); dfs(nq)
    }
  }
  dfs([])
  return queues
}
{
  const st = R.createGame(1887)
  const res = {}
  for (const side of ['west', 'east']) {
    const qs = enumerateQueues(st, side)
    let hits = []
    let maxOwned = 0
    for (const q of qs) {
      const nx = side === 'west' ? R.resolve(st, q, []) : R.resolve(st, [], q)
      const owned = IDS.filter((i) => nx.provinces[i].owner === side).length
      maxOwned = Math.max(maxOwned, owned)
      const bad = []
      if (nx.provinces.eCap.owner !== 'east') bad.push('eCap'); if (nx.provinces.wCap.owner !== 'west') bad.push('wCap')
      if (nx.provinces.wNorth.owner !== 'west') bad.push('wNorth'); if (nx.provinces.eNorth.owner !== 'east') bad.push('eNorth')
      if (owned >= R.WIN_TERRITORY) bad.push('territory')
      if (bad.length) hits.push({ q, bad })
    }
    res[side] = { queues: qs.length, maxOwned, hits: hits.slice(0, 3), hitCount: hits.length }
  }
  out['FV-6c'] = { replayed: true, ...res }
}

out.totalMs = Date.now() - T0
process.stdout.write(JSON.stringify(out))
process.exit(0)
