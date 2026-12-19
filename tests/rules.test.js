import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD_HEIGHT, BOARD_WIDTH, WATER, edges, provinces } from '../src/layout.js'
import {
  CAPS, COST_TABLE, DEFAULT_CONFIG, ORDER_DEFS, PRESETS, SEASON_DEFS, createEngine, createGame,
  describeOrder, describeProvince, describeTurn, forecastCombat, projectPublicPlan, getProvinceIncome, getRoutes,
  getSeason, getSupplyStatus, inspect, legal, preview, resolve
} from '../src/rules.js'

const ids = provinces.map((p) => p.id)
const clone = (v) => structuredClone(v)
const owners = (game, byId) => ({ ...game, provinces: Object.fromEntries(ids.map((id) => [id, { ...game.provinces[id], ...(byId[id] ?? {}) }])) })
const turn = (state, west = [], east = []) => {
  const p = preview(state, west, east)
  assert.equal(p.ok, true, p.reason)
  return p.next
}
function polygonArea(polygon) {
  return polygon.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = polygon[(i + 1) % polygon.length]
    return sum + x * nextZ - nextX * z
  }, 0) / 2
}
function strictlyInside(point, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j]
    const cross = (point[0] - a[0]) * (b[1] - a[1]) - (point[1] - a[1]) * (b[0] - a[0])
    const dot = (point[0] - a[0]) * (point[0] - b[0]) + (point[1] - a[1]) * (point[1] - b[1])
    if (Math.abs(cross) < 1e-8 && dot <= 1e-8) return false
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside
  }
  return inside
}
function properCross(a, b, c, d) {
  const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0
}
function countMen(state) { return Object.values(state.provinces).reduce((n, p) => n + p.regiments, 0) }
function assertGoodsLedger(receipt) {
  for (const side of ['west', 'east']) for (const good of ['grain', 'steel', 'shells']) {
    const l = receipt.ledger[side]
    assert.equal(l.before[good] - l.spent[good] + l.gained[good] + l.gross[good] - l.waste[good], l.after[good], `${side} ${good}`)
  }
}
function assertTroopLedger(before, after, receipt) {
  const drafted = receipt.ledger.west.drafted + receipt.ledger.east.drafted
  const casualties = receipt.battles.reduce((n, b) => n + b.attackerLoss + b.defenderLoss, 0)
  assert.equal(countMen(before) + drafted - casualties, countMen(after), 'all troops including neutral guards')
}

test('Danube Bend constants, exact opening state, seasons, and definitions', () => {
  assert.deepEqual(CAPS, { grain: 8, steel: 6, shells: 6, morale: 5, slots: 4 })
  assert.deepEqual(COST_TABLE, { march: {}, assault: { shells: 2 }, reinforce: {}, bread: { grain: 2 }, requisition: {}, fortify: { steel: 2 }, works: { steel: 3 }, loop: { steel: 3 }, spur: { steel: 2 }, tradeGrain: { grain: 2 }, tradeSteel: { steel: 1 } })
  assert.deepEqual(Object.keys(ORDER_DEFS), Object.keys(COST_TABLE))
  assert.deepEqual(SEASON_DEFS.map((s) => [s.first, s.last]), [[1, 3], [4, 7], [8, 10]])
  const g = createGame(-1)
  assert.equal(g.seed, 0xffffffff)
  assert.equal(g.turn, 1); assert.equal(g.maxTurns, 10)
  assert.deepEqual(g.west, { grain: 5, steel: 2, shells: 2, morale: 3, score: 0, slots: 2, spur: false })
  assert.deepEqual(g.east, { grain: 4, steel: 2, shells: 2, morale: 3, score: 0, slots: 2, spur: false })
  assert.equal(DEFAULT_CONFIG.clock.territoryWin, 11)
  assert.equal(DEFAULT_CONFIG.clock.prestigeBaseOffset, 6)
  assert.equal(g.provinces.wNorth.regiments, 1)
  assert.equal(g.provinces.eNorth.regiments, 2)
  assert.deepEqual(ids.filter((id) => g.provinces[id].structures.includes('fort')), ['wNorth'])
  assert.deepEqual(Object.keys(DEFAULT_CONFIG.economy.nativeIncome).sort(), [...ids].sort())
  assert.equal(getSeason(4).id, 'frost'); assert.equal(getSeason(8).id, 'freeze'); assert.equal(getSeason(11), null)
  assert.deepEqual(getProvinceIncome(g, 'wFarm'), { grain: 2, steel: 0, shells: 0 })
  assert.deepEqual(getProvinceIncome(g, 'eNorth'), { grain: 0, steel: 1, shells: 0 })
  assert.deepEqual(getProvinceIncome(g, 'island'), { grain: 0, steel: 0, shells: 0 })
})

test('16 CCW provinces and the water face tile the 34 by 20 board inside a 36 by 22 slab', () => {
  assert.equal(BOARD_WIDTH, 36)
  assert.equal(BOARD_HEIGHT, 22)
  assert.deepEqual(ids, ['wFarm', 'wCap', 'wNorth', 'wHub', 'wWorks', 'papa', 'visegrad', 'island', 'port', 'nagymaros', 'eNorth', 'eHub', 'eWorks', 'eFarm', 'eCap', 'kecskemet'])
  assert.equal(edges.length, 24)
  assert.equal(new Set(edges.map(({ from, to }) => [from, to].sort().join('/'))).size, 24)
  assert.ok(edges.every(({ from, to }) => from !== to && ids.includes(from) && ids.includes(to)))
  assert.deepEqual(WATER.holes, ['island', 'port'])

  const width = BOARD_WIDTH / 2 - 1, height = BOARD_HEIGHT / 2 - 1
  const holeIds = new Set(WATER.holes)
  const landArea = provinces.reduce((sum, p) => sum + polygonArea(p.polygon), 0)
  const holeArea = provinces.filter((p) => holeIds.has(p.id)).reduce((sum, p) => sum + polygonArea(p.polygon), 0)
  const waterArea = polygonArea(WATER.outer) - holeArea
  assert.ok(Math.abs(landArea - 606.0122) < 1e-8)
  assert.ok(Math.abs(waterArea - 73.9878) < 1e-8)
  assert.ok(Math.abs(landArea + waterArea - 680) < 1e-8)

  for (const { id, at, polygon } of provinces) {
    assert.ok(polygon.length >= 7 && polygon.length <= 9, id)
    assert.ok(strictlyInside(at, polygon), `${id} anchor is inside its province`)
    if (holeIds.has(id)) assert.ok(polygon.every((point) => strictlyInside(point, WATER.outer)), id)
  }
  for (let i = 0; i < provinces.length; i++) for (let j = i + 1; j < provinces.length; j++) {
    const a = provinces[i].polygon, b = provinces[j].polygon
    assert.ok(!a.some((v) => strictlyInside(v, b)) && !b.some((v) => strictlyInside(v, a)), `${ids[i]}/${ids[j]} has no interior vertices`)
    for (let x = 0; x < a.length; x++) for (let y = 0; y < b.length; y++) {
      assert.equal(properCross(a[x], a[(x + 1) % a.length], b[y], b[(y + 1) % b.length]), false, `${ids[i]}/${ids[j]} has no crossed edges`)
    }
  }

  const segments = new Map()
  // The water's outer ring meets the banks. Island rings form both shores and holes.
  const rings = [WATER.outer, ...provinces.filter((p) => !holeIds.has(p.id)).map((p) => p.polygon)]
  for (const polygon of [WATER.outer, ...provinces.map((p) => p.polygon)]) {
    assert.ok(polygonArea(polygon) > 0, 'counter-clockwise winding')
    assert.ok(polygon.every(([x, z]) => Math.abs(x) <= width && Math.abs(z) <= height), 'inside the playable rectangle')
  }
  for (const polygon of rings) for (const [i, a] of polygon.entries()) {
    const b = polygon[(i + 1) % polygon.length]
    const key = [a.join(','), b.join(',')].sort().join('/')
    const matches = segments.get(key) ?? []
    matches.push([a, b])
    segments.set(key, matches)
  }

  let perimeter = 0
  for (const matches of segments.values()) {
    const [[a, b]] = matches
    assert.notDeepEqual(a, b, 'nonzero segment')
    const rim = (a[0] === b[0] && Math.abs(a[0]) === width) || (a[1] === b[1] && Math.abs(a[1]) === height)
    if (rim) {
      assert.equal(matches.length, 1, 'rim segment occurs once')
      perimeter += Math.hypot(b[0] - a[0], b[1] - a[1])
    } else {
      assert.deepEqual(matches, [[a, b], [b, a]], 'interior segment has an exact reversed match')
    }
  }
  assert.ok(Math.abs(perimeter - 108) < 1e-8)
})

test('both sides start with six supplied provinces, 16 regiments and a four-hop built approach', () => {
  const g = createGame(1887)
  const supply = getSupplyStatus(g)
  const pass = turn(g).history[0]
  const expectedGross = {
    west: { grain: 3, steel: 1, shells: 1 },
    east: { grain: 2, steel: 2, shells: 1 }
  }
  assert.deepEqual(ids.filter((id) => g.provinces[id].owner === null), ['visegrad', 'island', 'port', 'nagymaros'])
  for (const side of ['west', 'east']) {
    const own = ids.filter((id) => g.provinces[id].owner === side)
    const enemy = side === 'west' ? 'east' : 'west'
    const capital = DEFAULT_CONFIG.map.capitals[side]
    assert.equal(own.length, 6)
    assert.deepEqual(supply[side].supplied, own)
    assert.deepEqual(supply[side].cut, [])
    assert.equal(own.reduce((sum, id) => sum + g.provinces[id].regiments, 0), 16)
    assert.deepEqual(describeTurn(g, side).gross, expectedGross[side])
    assert.deepEqual(pass.ledger[side].gross, expectedGross[side])
    assert.equal(pass.ledger[side].scoreAfter, 0)

    for (const [withFord, expected] of [[false, 4], [true, 3]]) {
      const routes = getRoutes(withFord ? { ...g, [side]: { ...g[side], spur: true } } : g, side)
        .filter((route) => route.open)
      assert.equal(routes.filter(({ from, to }) => own.includes(from) && own.includes(to)).length, 7)
      const hops = new Map([[capital, 0]])
      const queue = [capital]
      for (const from of queue) {
        for (const route of routes) {
          const to = route.from === from ? route.to : route.to === from ? route.from : null
          if (!to || hops.has(to)) continue
          hops.set(to, hops.get(from) + 1)
          queue.push(to)
        }
      }
      assert.equal(Math.min(...ids.filter((id) => g.provinces[id].owner === enemy).map((id) => hops.get(id))), expected)
    }
  }
})

test('no legal Turn 1 Northern Ford attack captures either endpoint', () => {
  const initial = createGame(1887)
  const spur = { type: 'spur' }, requisition = { type: 'requisition' }
  for (const [side, from, to] of [['west', 'wNorth', 'eNorth'], ['east', 'eNorth', 'wNorth']]) {
    const fordOrders = (prefix) => legal(initial, side, prefix).filter((order) => order.from === from && order.to === to)
    assert.deepEqual(fordOrders([]), [])
    let attacks = 0
    for (const prefix of [[spur], [requisition, spur], [spur, requisition]]) {
      assert.equal(inspect(initial, side, prefix).ok, true)
      for (const attack of fordOrders(prefix)) {
        const draft = [...prefix, attack]
        const next = side === 'west' ? turn(initial, draft) : turn(initial, [], draft)
        const [battle] = next.history[0].battles
        assert.equal(battle.result, 'repelled')
        assert.ok(battle.A <= battle.D)
        assert.equal(next.provinces[to].owner, initial.provinces[to].owner)
        attacks++
      }
    }
    assert.equal(attacks, side === 'west' ? 0 : 6)
    const reinforce = { type: 'reinforce', from: side === 'west' ? 'wFarm' : 'eCap', to: from, n: 1 }
    const draft = [reinforce, spur]
    const check = inspect(initial, side, draft)
    assert.equal(check.ok, true, check.reason)
    assert.equal(check.slots, 0)
    assert.deepEqual(fordOrders(draft), [])
  }
})

test('Baker & Gun Crew at seed 1887 resolves all three West openings against Kolar’s sealed Bread', () => {
  const initial = createGame(1887)
  const east = [{ type: 'assault', from: 'eWorks', to: 'port', n: 3 }, { type: 'bread' }]
  const marchIsland = { type: 'march', from: 'wHub', to: 'island', n: 4 }
  assert.deepEqual(projectPublicPlan(initial, 'east', east), {
    mode: 'lead_train', publicOrders: east.slice(0, 1), sealedSlots: 1, holds: false, forecastStatus: 'lead_train'
  })

  const cases = [
    {
      label: 'A', west: [marchIsland, { type: 'bread' }], island: ['west', 3], port: ['east', 2],
      powers: [4], lamps: 4, draft: 2, stars: [2, 2]
    },
    {
      label: 'B', west: [marchIsland, { type: 'assault', from: 'wWorks', to: 'port', n: 3 }],
      island: ['west', 3], port: [null, 1], powers: [4, 4], lamps: 2, draft: 1, stars: [1, 1]
    },
    {
      label: 'C', west: [{ type: 'reinforce', from: 'wCap', to: 'wWorks', n: 2 }, { type: 'assault', from: 'wWorks', to: 'port', n: 5 }],
      island: [null, 1], port: ['west', 4], powers: [6, 4], lamps: 2, draft: 1, stars: [1, 1]
    }
  ]
  for (const opening of cases) {
    const next = turn(initial, opening.west, east)
    assert.deepEqual(resolve(initial, opening.west, east), next)
    const receipt = next.history[0]
    assert.deepEqual(receipt.east, east)
    for (const id of ['island', 'port']) {
      const { owner, regiments } = next.provinces[id]
      assert.deepEqual([owner, regiments], opening[id], `${opening.label} ${id}`)
    }
    const portBattles = receipt.battles.filter((battle) => battle.to === 'port')
    assert.deepEqual(portBattles.map((battle) => battle.A), opening.powers)
    assert.deepEqual([receipt.ledger.west.moraleAfter, receipt.ledger.west.drafted], [opening.lamps, opening.draft])
    assert.deepEqual([next.west.score, next.east.score], opening.stars)
    if (opening.label === 'B') {
      for (const battle of portBattles) {
        assert.equal(battle.kind, 'race')
        assert.equal(battle.ownerAfter, null)
        assert.equal(battle.attackerLoss, 1)
        assert.equal(battle.returned, 2)
      }
    }
    if (opening.label === 'C') {
      assert.deepEqual(receipt.loads[0].path, ['wCap', 'papa', 'wWorks'])
    }
    assertGoodsLedger(receipt)
    assertTroopLedger(initial, next, receipt)
  }
})

test('seed 1887 opening: simultaneous March holds; West Assault captures Iron Island', () => {
  const initial = createGame()
  const held = turn(initial, [{ type: 'march', from: 'wHub', to: 'island', n: 4 }, { type: 'bread' }], [{ type: 'march', from: 'eHub', to: 'island', n: 4 }, { type: 'bread' }])
  assert.equal(held.provinces.island.owner, null)
  assert.equal(held.provinces.wHub.regiments, 4); assert.equal(held.provinces.eHub.regiments, 4)
  assert.equal(held.west.morale, 4); assert.equal(held.east.morale, 4)
  assert.equal(held.west.score, 1); assert.equal(held.east.score, 1)
  const won = turn(initial, [{ type: 'assault', from: 'wHub', to: 'island', n: 4 }, { type: 'bread' }], [{ type: 'march', from: 'eHub', to: 'island', n: 4 }, { type: 'bread' }])
  assert.equal(won.provinces.island.owner, 'west'); assert.equal(won.provinces.island.regiments, 3)
  assert.equal(won.provinces.wHub.regiments, 1); assert.equal(won.provinces.eHub.regiments, 4)
  assert.equal(won.west.score, 2); assert.equal(won.east.score, 1)
  assert.deepEqual([won.west.grain, won.west.steel, won.west.shells], [6, 3, 1])
  assertGoodsLedger(won.history.at(-1))
  assertTroopLedger(initial, won, won.history.at(-1))
  const noBread = turn(initial, [{ type: 'assault', from: 'wHub', to: 'island', n: 4 }, { type: 'march', from: 'wWorks', to: 'port', n: 3 }], [])
  assert.equal(noBread.west.morale, 2)
})

test('canonical cut-and-relief four-turn proof sequence', () => {
  let s = createGame()
  let beforeStep = s
  s = turn(s, [{ type: 'march', from: 'wHub', to: 'island', n: 4 }, { type: 'bread' }], [])
  assertGoodsLedger(s.history.at(-1)); assertTroopLedger(beforeStep, s, s.history.at(-1))
  assert.equal(s.west.morale, 4); assert.equal(s.east.morale, 2)
  assert.equal(s.provinces.island.regiments, 3); assert.equal(s.provinces.wCap.regiments, 5)
  const reinforcement = [{ type: 'reinforce', from: 'wCap', to: 'island', n: 2 }, { type: 'assault', from: 'island', to: 'eHub', n: 4 }]
  assert.equal(inspect(s, 'west', reinforcement).ok, true)
  assert.equal(inspect(s, 'west', [{ type: 'reinforce', from: 'wCap', to: 'island', n: 3 }]).ok, false)
  const beforeRelief = s
  s = turn(s, reinforcement, [])
  assertGoodsLedger(s.history.at(-1)); assertTroopLedger(beforeRelief, s, s.history.at(-1))
  assert.equal(s.provinces.eHub.owner, 'west'); assert.equal(s.provinces.eHub.regiments, 3); assert.equal(s.provinces.island.regiments, 1)
  assert.equal(s.west.morale, 3); assert.equal(s.east.morale, 1); assert.equal(s.west.slots, 3)
  const beforeCounter = s
  s = turn(s, [{ type: 'assault', from: 'eHub', to: 'eWorks', n: 2 }, { type: 'bread' }], [
    { type: 'reinforce', from: 'eCap', to: 'eFarm', n: 2 },
    { type: 'assault', from: 'eFarm', to: 'eHub', n: 2 }
  ])
  assertGoodsLedger(s.history.at(-1)); assertTroopLedger(beforeCounter, s, s.history.at(-1))
  assert.equal(s.provinces.eWorks.owner, 'west'); assert.equal(s.provinces.eWorks.regiments, 1)
  assert.equal(s.provinces.eHub.owner, 'east'); assert.equal(s.provinces.eHub.regiments, 1)
  assert.deepEqual(getSupplyStatus(s).west.cut, ['eWorks']); assert.equal(getProvinceIncome(s, 'eWorks').shells, 0)
  assert.equal(s.west.slots, 2)
  assert.deepEqual(s.history.at(-1).dusk.west.cut, ['eWorks'])
  const beforeReliefMarch = s
  s = turn(s, [{ type: 'march', from: 'wWorks', to: 'port', n: 3 }, { type: 'bread' }], [])
  assertGoodsLedger(s.history.at(-1)); assertTroopLedger(beforeReliefMarch, s, s.history.at(-1))
  assert.equal(s.provinces.port.owner, 'west')
  assert.deepEqual(getSupplyStatus(s).west.paths.eWorks, ['wCap', 'papa', 'wWorks', 'port', 'eWorks'])
  assert.ok(s.events.some((event) => event.kind === 'restore' && event.side === 'west' && event.id === 'eWorks'))
  assert.deepEqual(s.history.map((h) => h.ledger.west.scoreAfter), [2, 4, 6, 10])
  assert.deepEqual(s.history.map((h) => h.ledger.west.after.shells), [3, 2, 1, 3])
  assert.deepEqual(s.history.map((h) => h.ledger.west.spent), [
    { grain: 2, steel: 0, shells: 0 }, { grain: 0, steel: 0, shells: 2 },
    { grain: 2, steel: 0, shells: 2 }, { grain: 2, steel: 0, shells: 0 }
  ])
  assert.deepEqual(s.history.map((h) => h.ledger.west.gross), [
    { grain: 3, steel: 1, shells: 1 }, { grain: 3, steel: 1, shells: 1 },
    { grain: 3, steel: 1, shells: 1 }, { grain: 3, steel: 1, shells: 2 }
  ])
})

test('reinforcement permits two regiments by default and three with the legacy preset', () => {
  const initial = createGame(1887)
  const g = turn(initial, [{ type: 'march', from: 'wHub', to: 'island', n: 4 }, { type: 'bread' }])
  const transfer = { type: 'reinforce', from: 'wCap', to: 'island', n: 3 }
  assert.equal(DEFAULT_CONFIG.rails.maxReinforceMen, 2)
  for (const n of [1, 2]) assert.equal(inspect(g, 'west', [{ ...transfer, n }]).ok, true)
  const rejected = inspect(g, 'west', [transfer])
  assert.equal(rejected.ok, false)
  assert.equal(rejected.failedAt, 0)
  assert.deepEqual(rejected.board, g.provinces)
  assert.equal(rejected.slots, g.west.slots)
  assert.equal(rejected.steel, g.west.steel)
  assert.equal(rejected.grain, g.west.grain)

  const legacy = createEngine(PRESETS.legacy_reinforce3)
  const draft = [transfer, { type: 'assault', from: 'island', to: 'eHub', n: 5 }]
  const result = legacy.preview(g, draft, [])
  assert.equal(result.ok, true, result.reason)
  const next = legacy.resolve(g, draft, [])
  assert.deepEqual(next, result.next)
  assert.deepEqual(next.provinces.eHub, { owner: 'west', regiments: 4, structures: [] })
  assertGoodsLedger(next.history.at(-1))
  assertTroopLedger(g, next, next.history.at(-1))
})

test('public plan projection reveals only the exact lead order and sealed slot count', () => {
  const state = createGame()
  const tailA = [{ type: 'assault', from: 'eHub', to: 'island', n: 4 }]
  const tailB = [{ type: 'assault', from: 'eWorks', to: 'port', n: 3 }]
  const eastA = [{ type: 'bread' }, ...tailA]
  const eastB = [{ type: 'bread' }, ...tailB]
  const west = [{ type: 'march', from: 'wHub', to: 'island', n: 4 }]
  const a = projectPublicPlan(state, 'east', eastA)
  const b = projectPublicPlan(state, 'east', eastB)
  assert.deepEqual(a, b)
  assert.deepEqual(a.publicOrders, [{ type: 'bread' }]); assert.equal(a.sealedSlots, 1)
  assert.deepEqual(preview(state, west, a.publicOrders), preview(state, west, b.publicOrders))

  const dispatchedA = turn(state, west, eastA)
  const dispatchedB = turn(state, west, eastB)
  assert.deepEqual(dispatchedA.history[0].east, eastA)
  assert.deepEqual(dispatchedB.history[0].east, eastB)
  assert.equal(dispatchedA.provinces.island.owner, 'east')
  assert.equal(dispatchedA.provinces.port.owner, null)
  assert.equal(dispatchedB.provinces.island.owner, 'west')
  assert.equal(dispatchedB.provinces.island.regiments, 3)
  assert.equal(dispatchedB.provinces.port.owner, 'east')
  const requisition = projectPublicPlan(state, 'east', [{ type: 'requisition' }, { type: 'bread' }])
  assert.deepEqual(requisition.publicOrders, [{ type: 'requisition' }]); assert.equal(requisition.sealedSlots, state.east.slots)
  const empty = projectPublicPlan(state, 'east', [])
  assert.equal(empty.holds, true); assert.deepEqual(empty.publicOrders, []); assert.equal(empty.sealedSlots, state.east.slots)
  assert.equal(empty.forecastStatus, 'holds')
})

test('public plan full-open and hidden controls do not mutate the default config', () => {
  const snapshot = clone(DEFAULT_CONFIG), state = createGame()
  const orders = [{ type: 'bread' }, { type: 'assault', from: 'eHub', to: 'island', n: 4 }]
  const fullOpen = createEngine({ telegraph: { mode: 'full_open' } })
  const full = fullOpen.projectPublicPlan(state, 'east', orders)
  assert.deepEqual(full.publicOrders, orders); assert.equal(full.sealedSlots, 0); assert.equal(full.forecastStatus, 'exact')
  full.publicOrders[0].type = 'requisition'; assert.equal(orders[0].type, 'bread')
  const hidden = createEngine({ telegraph: { mode: 'hidden' } }).projectPublicPlan(state, 'east', orders)
  assert.deepEqual(hidden.publicOrders, []); assert.equal(hidden.sealedSlots, state.east.slots); assert.equal(hidden.forecastStatus, 'hidden')
  assert.deepEqual(DEFAULT_CONFIG, snapshot)
})

test('inspect is strict, prefix-preserving, cost-aware, capped, and projection is immutable', () => {
  const g = createGame(), frozen = clone(g)
  const valid = inspect(g, 'west', [{ type: 'bread' }, { type: 'march', from: 'wHub', to: 'island', n: 4 }])
  assert.equal(valid.ok, true); assert.equal(valid.grain, 3); assert.equal(valid.slots, 0)
  assert.equal(valid.board.wHub.regiments, 1); assert.equal(valid.board.island.owner, null); assert.equal(valid.loads.length, 2)
  for (const bad of [null, 'bread', [{ type: 'bread', extra: true }], [{ type: 'march', from: 'wHub', to: 'island', n: 0 }], [{ type: 'march', from: 'wHub', to: 'island', n: 4 }, { type: 'assault', from: 'wHub', to: 'island', n: 1 }], [{ type: 'tradeSteel' }]]) {
    const x = inspect(g, 'west', bad); assert.equal(x.ok, false); assert.ok(Number.isInteger(x.failedAt)); assert.ok(x.loads.length <= (Array.isArray(bad) ? bad.length : 0))
  }
  assert.equal(inspect(g, 'invalid', []).failedAt, -1)
  assert.deepEqual(legal(g, 'west').every((o) => inspect(g, 'west', [o]).ok), true)
  assert.deepEqual(g, frozen)
  const orders = [{ type: 'bread' }, { type: 'march', from: 'wHub', to: 'island', n: 4 }], originalOrders = clone(orders)
  preview(g, orders, [])
  assert.deepEqual(orders, originalOrders)
  const pred = preview(g, [{ type: 'bread' }, { type: 'loop' }], [])
  assert.equal(pred.ok, false); assert.strictEqual(pred.next, g)
  assert.deepEqual(g, frozen)
})

test('trade funding, removal dependency, overflow, structures, and descriptive selectors', () => {
  let g = createGame()
  g = owners(g, { port: { owner: 'west' } })
  g = { ...g, west: { ...g.west, grain: 2, steel: 2 } }
  assert.equal(inspect(g, 'west', [{ type: 'tradeGrain' }, { type: 'loop' }]).ok, true)
  assert.equal(inspect(g, 'west', [{ type: 'loop' }]).ok, false)
  assert.equal(inspect({ ...g, west: { ...g.west, grain: 7, steel: 3 } }, 'west', [{ type: 'tradeSteel' }]).ok, false)
  const built = turn(g, [{ type: 'tradeGrain' }, { type: 'loop' }], [])
  assert.ok(built.provinces.wCap.structures.includes('loop')); assert.equal(built.west.slots, 3)
  const description = describeOrder(g, 'west', { type: 'tradeGrain' })
  assert.equal(description.cargo, 'grain'); assert.equal(typeof description.effect, 'string')
  assert.ok(describeProvince(g, 'west', 'wCap').actions.some((a) => a.order.type === 'requisition'))
  assert.equal(describeTurn(g, 'west').capacity, 2)
})

test('winter opens the ford to both, rejects Spur and trade, and leaves south viaducts open', () => {
  let g = createGame()
  for (let t = 1; t <= 7; t++) g = turn(g, [], [])
  assert.equal(g.turn, 8)
  for (const side of ['west', 'east']) {
    const routes = getRoutes(g, side)
    assert.equal(routes.find((r) => r.label === 'Northern Ford').mode, 'ice')
    assert.equal(routes.find((r) => r.label === 'Quay West').open, true)
    assert.equal(routes.find((r) => r.label === 'Quay East').open, true)
    assert.equal(inspect(g, side, [{ type: 'spur' }]).ok, false)
    const portOpen = { ...owners(createGame(), { port: { owner: side } }), turn: 7 }
    const portFrozen = { ...portOpen, turn: 8 }
    for (const type of ['tradeGrain', 'tradeSteel']) {
      assert.equal(inspect(portOpen, side, [{ type }]).ok, true)
      const rejected = inspect(portFrozen, side, [{ type }])
      assert.equal(rejected.ok, false)
      assert.match(rejected.reason, /port is frozen/)
    }
  }
  const ice = preview(g, [], [{ type: 'march', from: 'eNorth', to: 'wNorth', n: 1 }])
  assert.equal(ice.ok, true)
  const battle = ice.next.history.at(-1).battles[0]
  assert.equal(battle.riverPenalty, 0)
  for (let mask = 0; mask < 4; mask++) {
    const base = createGame()
    const t7 = { ...base, turn: 7, west: { ...base.west, spur: Boolean(mask & 1) }, east: { ...base.east, spur: Boolean(mask & 2) } }
    assert.equal(getRoutes(t7, 'west').find((r) => r.label === 'Northern Ford').mode, mask & 1 ? 'spur' : 'closed')
    const t8 = turn(t7, [], [])
    for (const side of ['west', 'east']) assert.equal(getRoutes(t8, side).find((r) => r.label === 'Northern Ford').mode, 'ice')
  }
})

test('missed bread morale, requisition and winter combat modifiers match the formula', () => {
  let g = { ...createGame(), turn: 3 }
  g = turn(g, [], [])
  assert.equal(g.turn, 4); assert.equal(g.west.morale, 2)
  g = turn(g, [], [])
  assert.equal(g.west.morale, 0)
  const reqState = { ...createGame(), west: { ...createGame().west, morale: 3, shells: 4 } }
  const req = turn(reqState, [{ type: 'requisition' }, { type: 'bread' }], [])
  assert.equal(req.west.morale, 2); assert.equal(req.west.shells, 6)
  const fortified = owners(createGame(), { island: { owner: 'east', regiments: 4, structures: ['fort'] }, eHub: { owner: 'west' } })
  const f = { ...fortified, west: { ...fortified.west, morale: 4 }, east: { ...fortified.east, morale: 1 } }
  const failed = forecastCombat(f, 'west', { type: 'march', from: 'wHub', to: 'island', n: 3 }, [], [])
  assert.equal(failed.exact, true); assert.equal(failed.battle.A, 3); assert.equal(failed.battle.D, 3); assert.equal(failed.battle.result, 'repelled')
  const assault = forecastCombat(f, 'west', { type: 'assault', from: 'wHub', to: 'island', n: 3 }, [], [])
  assert.equal(assault.battle.A, 5); assert.equal(assault.battle.result, 'capture')
  assert.equal(forecastCombat(f, 'west', { type: 'march', from: 'wHub', to: 'island', n: 3 }, []).exact, false)
})

test('cut status, Spur timing, private routes, and supply paths are deterministic', () => {
  const g = createGame()
  const cut = owners(g, { wCap: { owner: 'east' } })
  assert.ok(getSupplyStatus(cut).west.cut.includes('wWorks'))
  const spur = { type: 'spur' }
  const fordMarch = { type: 'march', from: 'eNorth', to: 'wNorth', n: 1 }
  assert.equal(inspect(g, 'east', [spur, fordMarch]).ok, true)
  assert.equal(inspect(g, 'east', [fordMarch, spur]).ok, false)
  assert.equal(getRoutes({ ...g, west: { ...g.west, spur: true } }, 'west').find((r) => r.label === 'Northern Ford').mode, 'spur')
  assert.equal(getRoutes({ ...g, west: { ...g.west, spur: true } }, 'east').find((r) => r.label === 'Northern Ford').mode, 'closed')
})

test('mutual neutral race and counter-march receipts resolve simultaneously', () => {
  const g = createGame()
  const winter = { ...owners(g, { wNorth: { regiments: 3 }, eNorth: { regiments: 4 } }), turn: 8 }
  const race = turn(winter, [{ type: 'march', from: 'wNorth', to: 'eNorth', n: 2 }], [{ type: 'march', from: 'eNorth', to: 'wNorth', n: 3 }])
  assert.equal(race.history[0].battles.length, 2)
  assert.ok(race.history[0].battles.every((b) => b.kind === 'intercept'))
  assert.ok(race.history[0].battles.every((b) => b.result === 'intercept' && b.opposingA !== null))
  const crossing = turn(g, [{ type: 'march', from: 'wHub', to: 'island', n: 4 }], [{ type: 'march', from: 'eHub', to: 'island', n: 4 }])
  assert.ok(crossing.history[0].battles.every((b) => b.kind === 'race'))
  assert.ok(crossing.history[0].battles.every((b) => b.opposingA !== null && b.result === 'repelled'))
  const strong = { ...g, turn: 8, west: { ...g.west, morale: 4 }, east: { ...g.east, morale: 0 },
    provinces: { ...g.provinces, wNorth: { ...g.provinces.wNorth, regiments: 4 }, eNorth: { ...g.provinces.eNorth, regiments: 4 } } }
  const broken = turn(strong, [{ type: 'march', from: 'wNorth', to: 'eNorth', n: 3 }], [{ type: 'march', from: 'eNorth', to: 'wNorth', n: 3 }])
  const westFight = broken.history[0].battles.find((b) => b.side === 'west')
  const eastFight = broken.history[0].battles.find((b) => b.side === 'east')
  assert.equal(westFight.result, 'capture'); assert.equal(eastFight.result, 'repelled')
  assert.equal(westFight.ownerAfter, 'west'); assert.equal(eastFight.surrendered, 2)
  assertTroopLedger(strong, broken, broken.history[0])
})

test('withdrawal with a captured origin surrenders the surviving column', () => {
  const g = owners(createGame(), { visegrad: { owner: 'east', regiments: 4 }, nagymaros: { owner: 'east' }, island: { owner: 'east', regiments: 8, structures: ['fort'] } })
  const result = turn(g, [{ type: 'march', from: 'wHub', to: 'island', n: 4 }], [{ type: 'march', from: 'visegrad', to: 'wHub', n: 3 }])
  const west = result.history[0].battles.find((b) => b.side === 'west')
  assert.equal(result.provinces.wHub.owner, 'east')
  assert.equal(west.surrendered, 3); assert.equal(west.returned, 0); assert.equal(west.attackerLoss, 4)
})

test('ten holdings continue play and the eleventh wins despite a prestige deficit', () => {
  const ten = owners(createGame(), {
    visegrad: { owner: 'west' }, island: { owner: 'west' }, nagymaros: { owner: 'west' },
    port: { owner: 'west', regiments: 5 }, eWorks: { regiments: 1 }
  })
  ten.east.score = 99
  assert.equal(turn(ten).winner, null)
  const territory = turn(ten, [{ type: 'march', from: 'port', to: 'eWorks', n: 4 }])
  assert.equal(territory.winner, 'west')
  assert.equal(territory.victory, 'territory')
  assert.equal(territory.history[0].ledger.west.owned, 11)
  assert.ok(territory.west.score < territory.east.score)
})

test('one capital falls immediately and simultaneous falls use prestige to break the tie', () => {
  const base = createGame()
  const foothold = owners(base, { eFarm: { owner: 'west', regiments: 5 }, eCap: { regiments: 1 } })
  const west = [{ type: 'march', from: 'eFarm', to: 'eCap', n: 4 }]
  const single = turn(foothold, west)
  assert.equal(single.victory, 'capital')
  assert.equal(single.winner, 'west')
  assert.equal(single.turn, 1)
  assert.equal(single.provinces.eCap.owner, 'west')

  const capitals = owners(foothold, { wFarm: { owner: 'east', regiments: 5 }, wCap: { regiments: 1 } })
  capitals.east = { ...capitals.east, score: 1 }
  const east = [{ type: 'march', from: 'wFarm', to: 'wCap', n: 4 }]
  const mutual = turn(capitals, west, east)
  assert.equal(mutual.victory, 'capital')
  assert.equal(mutual.winner, 'east')
  assert.equal(mutual.provinces.wCap.owner, 'east')
  assert.equal(mutual.provinces.eCap.owner, 'west')
})

test('Turn 10 armistice compares final prestige and can end in an exact draw', () => {
  const t10 = { ...createGame(), turn: 10 }
  const breadWin = turn(t10, [{ type: 'bread' }])
  assert.equal(breadWin.winner, 'west')
  assert.equal(breadWin.victory, 'armistice')
  assert.equal(breadWin.west.score, 2)
  const draw = turn(t10)
  assert.equal(draw.turn, 10)
  assert.equal(draw.winner, 'draw')
  assert.equal(draw.victory, 'armistice')
  assert.deepEqual(draw.history[0].ledger.west.gross, { grain: 0, steel: 0, shells: 0 })
  assert.equal(resolve(draw), draw)
})

test('both passes run ten turns, terminal turns pay no final income, and replay is inert', () => {
  let g = createGame()
  const openingGrain = g.west.grain
  g = turn(g, [], [])
  assert.equal(g.west.grain, Math.min(CAPS.grain, openingGrain + 3))
  while (!g.winner) g = turn(g, [], [])
  assert.equal(g.turn, 10); assert.equal(g.winner, 'draw'); assert.equal(g.history.length, 10)
  const terminal = g
  assert.strictEqual(resolve(g, [{ type: 'bread' }], []), terminal)
  assert.strictEqual(preview(g, [], []).next, terminal)
  assert.deepEqual(g.history.at(-1).ledger.west.gross, { grain: 0, steel: 0, shells: 0 })
})

test('goods and regiment conservation hold through complete deterministic games', () => {
  let g = createGame(1887)
  for (let i = 0; i < 10; i++) {
    if (g.winner) break
    const before = clone(g)
    const w = g.west.grain >= 2 && g.west.morale < 5 ? [{ type: 'bread' }] : []
    const e = g.east.grain >= 2 && g.east.morale < 5 ? [{ type: 'bread' }] : []
    const next = turn(g, w, e)
    const receipt = next.history.at(-1)
    assertGoodsLedger(receipt)
    assertTroopLedger(before, next, receipt)
    g = next
  }
  assert.equal(g.winner, 'draw')
  const battleStart = createGame()
  const battleEnd = turn(battleStart, [{ type: 'assault', from: 'wHub', to: 'island', n: 4 }], [{ type: 'march', from: 'eHub', to: 'island', n: 4 }])
  assertGoodsLedger(battleEnd.history[0]); assertTroopLedger(battleStart, battleEnd, battleEnd.history[0])
})

test('all exposed selectors return useful immutable canonical views', () => {
  const g = createGame(), before = clone(g)
  assert.equal(describeOrder(g, 'west', { type: 'bread' }).label, 'Bread')
  assert.equal(describeProvince(g, 'west', 'wHub').name, 'Vác')
  assert.equal(describeTurn(g, 'west').season.id, 'autumn')
  assert.equal(forecastCombat(g, 'west', { type: 'assault', from: 'wHub', to: 'island', n: 4 }, [], []).exact, true)
  assert.deepEqual(g, before)
})

test('regression: legal() reflects post-reinforce strength and post-spur routes', () => {
  let s = createGame()
  s = turn(s, [{ type: 'march', from: 'wHub', to: 'island', n: 4 }, { type: 'bread' }], [])
  const postReinforce = legal(s, 'west', [{ type: 'reinforce', from: 'wCap', to: 'island', n: 2 }])
  assert.ok(postReinforce.some((o) => o.type === 'assault' && o.from === 'island' && o.to === 'eHub' && o.n === 4))
  const afterSpur = legal(createGame(), 'east', [{ type: 'spur' }])
  assert.ok(afterSpur.some((o) => o.type === 'march' && o.from === 'eNorth' && o.to === 'wNorth' && o.n === 1))
})

test('regression: counter-march uses full defence power and neutral race ties stay neutral', () => {
  const g = createGame()
  const cm = turn(g, [{ type: 'march', from: 'wHub', to: 'island', n: 3 }], [{ type: 'march', from: 'eHub', to: 'island', n: 3 }])
  assert.equal(cm.provinces.island.owner, null)
  const race = cm.history[0].battles
  assert.equal(race.length, 2)
  assert.ok(race.every((b) => b.ownerAfter === null && b.result === 'repelled'))

  // Direct counter-march over winter ice with strong garrison vs small enemy column
  const cmState = {
    ...g,
    turn: 8,
    provinces: {
      ...g.provinces,
      wNorth: { owner: 'west', regiments: 6, structures: ['fort'] },
      eNorth: { owner: 'east', regiments: 3, structures: [] }
    }
  }
  const cmPreview = preview(
    cmState,
    [{ type: 'march', from: 'wNorth', to: 'eNorth', n: 1 }],
    [{ type: 'march', from: 'eNorth', to: 'wNorth', n: 2 }]
  )
  assert.equal(cmPreview.ok, true)
  const wBattle = cmPreview.next.history[0].battles.find((b) => b.side === 'west')
  assert.equal(wBattle.result, 'intercept')
  assert.equal(wBattle.surrendered, 0)
})

test('dawn ice reconnects the isolated Bánya pocket and emits a restore event', () => {
  const t7 = { ...owners(createGame(), { eNorth: { owner: 'west' } }), turn: 7 }
  assert.deepEqual(getSupplyStatus(t7).west.cut, ['eNorth'])
  assert.equal(getProvinceIncome(t7, 'eNorth').steel, 0)
  const t8 = turn(t7)
  const receipt = t8.history[0]
  assert.deepEqual(receipt.dusk.west.cut, ['eNorth'])
  assert.deepEqual(receipt.dawn.west.paths.eNorth, ['wCap', 'wFarm', 'wNorth', 'eNorth'])
  assert.deepEqual(receipt.dawn.west.cut, [])
  assert.equal(receipt.ledger.west.gross.steel, 2)
  const restored = receipt.events.filter((event) => event.kind === 'restore')
  assert.deepEqual(restored.map(({ side, id }) => [side, id]), [['west', 'eNorth']])
})

test('parameterized createEngine presets work in isolation without mutating DEFAULT_CONFIG', () => {
  const baselineSnapshot = clone(DEFAULT_CONFIG)

  const razor = createEngine(PRESETS.razor_rails)
  const rg = razor.createGame()
  assert.equal(razor.inspect(rg, 'west', [{ type: 'loop' }]).ok, false)

  const siege = createEngine(PRESETS.siege_ironclad)
  const sg = owners(siege.createGame(), { island: { owner: 'east', regiments: 2, structures: ['fort'] } })
  const sf = siege.forecastCombat(sg, 'west', { type: 'assault', from: 'wHub', to: 'island', n: 3 }, [], [])
  assert.equal(sf.battle.fort, 1)
  assert.equal(sf.battle.D, 4) // 2 reg + fortBonus 2
  assert.equal(sf.battle.A, 5) // 3 - river 1 + assaultBarrage 3

  const naval = createEngine(PRESETS.naval_danube)
  const ng = owners(naval.createGame(), { port: { owner: 'west', regiments: 2 } })
  const riverMarch = { type: 'march', from: 'wHub', to: 'island', n: 2 }
  assert.equal(naval.forecastCombat(ng, 'west', riverMarch, [], []).battle.A, 2)
  assert.equal(naval.forecastCombat({ ...ng, turn: 8 }, 'west', riverMarch, [], []).battle.A, 1)
  const cutPort = owners(ng, { wWorks: { owner: 'east' } })
  assert.equal(naval.forecastCombat(cutPort, 'west', riverMarch, [], []).battle.A, 1)

  const brutal = createEngine(PRESETS.brutal_winter)
  const bg = {
    ...owners(brutal.createGame(), { wHub: { owner: 'east' }, eWorks: { owner: 'west', regiments: 3 } }),
    turn: 8
  }
  const bNext = brutal.resolve(bg, [], [])
  assert.equal(bNext.provinces.eWorks.regiments, 2)

  const totalWar = createEngine(PRESETS.total_war_lamps)
  const twg = { ...totalWar.createGame(), west: { ...totalWar.createGame().west, morale: 4 } }
  const twNext = totalWar.resolve(twg, [{ type: 'bread' }], [])
  assert.equal(twNext.west.morale, 5)
  assert.equal(twNext.west.slots, 3)

  const blitz = createEngine(PRESETS.blitz_8turn)
  const blitzStart = blitz.createGame()
  assert.equal(blitz.config.label, '8-Turn Blitz Campaign (10/16 Wins)')
  assert.equal(blitzStart.maxTurns, 8)
  assert.equal(blitz.WIN_TERRITORY, 10)
  assert.equal(blitz.getSeason(6).id, 'freeze')
  const ten = owners(blitzStart, Object.fromEntries(['visegrad', 'island', 'port', 'nagymaros'].map((id) => [id, { owner: 'west' }])))
  assert.equal(blitz.resolve(ten).victory, 'territory')
  assert.equal(blitz.resolve({ ...blitzStart, turn: 8 }).victory, 'armistice')

  assert.deepEqual(DEFAULT_CONFIG, baselineSnapshot)
})
