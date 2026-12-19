import test from 'node:test'
import assert from 'node:assert/strict'
import * as rules from '../src/rules.js'
import { DOCTRINES, DOCTRINE_WEIGHTS, createRival, plan, supplyCuts } from '../src/rival.js'

const SIDES = ['west', 'east']
const BREAD = { type: 'bread' }
const attack = (type, from, to, n) => ({ type, from, to, n })

function assertPlan(engine, state, side, doctrine, result) {
  const { orders, focus, threatTarget, intent } = result
  const first = orders[0]
  const { capitals, portId, edges } = engine.config.map
  assert.deepEqual(Object.keys(result).sort(), ['doctrine', 'focus', 'intent', 'orders', 'threatTarget'])
  assert.equal(result.doctrine, doctrine)
  assert.equal(focus, first?.type ?? null)
  assert.ok(intent.length > 0 && intent.split(/\s+/).length <= 10, intent)
  const inspected = engine.inspect(state, side, orders)
  assert.ok(inspected.ok, `${side} ${doctrine} T${state.turn}: ${inspected.reason}`)
  if (first?.to) assert.equal(threatTarget, first.to)
  else if (['bread', 'loop', 'requisition'].includes(focus)) assert.equal(threatTarget, capitals[side])
  else if (['tradeGrain', 'tradeSteel'].includes(focus)) assert.equal(threatTarget, portId)
  else if (focus === 'spur') {
    const ford = edges.find((e) => e.frozenOpen)
    const { paths } = engine.getSupplyStatus(state)[side]
    const nearest = engine.config.map.provinces.filter(({ id }) => [ford.from, ford.to].includes(id) && paths[id])
      .sort((a, b) => paths[a.id].length - paths[b.id].length)[0]
    assert.equal(threatTarget, nearest.id)
    assert.equal(threatTarget, inspected.loads[0].path.at(-1))
  } else assert.equal(threatTarget, null)
  if (engine.getSeason(state.turn)?.portFrozen) assert.ok(orders.every(({ type }) => !type.startsWith('trade')))
  if (!engine.config.rails.loopEnabled) assert.ok(orders.every(({ type }) => type !== 'loop'))
}

function freezeDeep(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeDeep(child)
    Object.freeze(value)
  }
  return value
}

test('the three doctrine identities and tunable numeric weights stay public', () => {
  assert.deepEqual(DOCTRINES, [
    { id: 'adaptive', name: 'Marshal Kolar', tagline: 'Cuts the railway behind you.' },
    { id: 'iron_chancellor', name: 'Baron Eisenberg', tagline: 'Concentrates troops for a breakthrough.' },
    { id: 'industrialist', name: 'Director Novak', tagline: 'Seizes your factories to fuel the advance.' }
  ])
  const override = { adaptive: { cut: 2.75 } }
  const rival = createRival(rules, override)
  assert.equal(rival.DOCTRINES, DOCTRINES)
  for (const { id } of DOCTRINES) {
    assert.ok(Object.values(rival.weights[id]).every(Number.isFinite))
    assert.deepEqual(rival.weights[id], { ...DOCTRINE_WEIGHTS[id], ...override[id] })
  }
  assert.notEqual(DOCTRINE_WEIGHTS.adaptive.cut, 2.75)
})

test('Eisenberg values Free Port at 1.20 on either bank', () => {
  assert.equal(DOCTRINE_WEIGHTS.iron_chancellor.port, 1.20)
})

test('Seed 1887 preserves Kolar’s sealed Bread and all three Baker & Gun Crew replies', () => {
  const state = rules.createGame(1887)
  assert.equal(Object.keys(state.provinces).length, 16)
  assert.equal(rules.config.rails.maxReinforceMen, 2)
  assert.equal(rules.config.clock.territoryWin, 11)
  assert.equal(state.east.steel, 2)

  const result = plan(state, 'east', 'adaptive')
  const lead = attack('assault', 'eWorks', 'port', 3)
  assert.deepEqual(result.orders, [lead, BREAD])
  assertPlan(rules, state, 'east', 'adaptive', result)
  const publicPlan = rules.projectPublicPlan(state, 'east', result.orders)
  assert.equal(publicPlan.mode, 'lead_train')
  assert.deepEqual(publicPlan.publicOrders, [lead])
  assert.equal(publicPlan.sealedSlots, 1)

  const islandMarch = attack('march', 'wHub', 'island', 4)
  const cases = [
    { west: [islandMarch, BREAD], island: 'west', port: 'east', lamps: 4, drafts: 2, prestige: [2, 2] },
    { west: [islandMarch, attack('assault', 'wWorks', 'port', 3)],
      island: 'west', port: null, lamps: 2, drafts: 1, prestige: [1, 1] },
    { west: [{ type: 'reinforce', from: 'wCap', to: 'wWorks', n: 2 }, attack('assault', 'wWorks', 'port', 5)],
      island: null, port: 'west', lamps: 2, drafts: 1, prestige: [1, 1] }
  ]
  for (const { west, island, port, lamps, drafts, prestige } of cases) {
    const preview = rules.preview(state, west, result.orders)
    assert.ok(preview.ok, preview.reason)
    const next = rules.resolve(state, west, result.orders)
    assert.deepEqual(next, preview.next)
    assert.equal(next.provinces.island.owner, island)
    assert.equal(next.provinces.port.owner, port)
    const { moraleAfter, drafted } = next.history.at(-1).ledger.west
    assert.deepEqual([moraleAfter, drafted], [lamps, drafts])
    assert.deepEqual([next.west.score, next.east.score], prestige)
  }
})

test('Turn-two Kolar considers the Island reserve after East’s Island–Port split', () => {
  const opening = rules.createGame(2900000)
  const split = [attack('march', 'eHub', 'island', 4), attack('assault', 'eWorks', 'port', 3)]
  const start = rules.preview(opening, plan(opening, 'west').orders, split)
  assert.ok(start.ok, start.reason)
  const state = start.next
  assert.equal(state.turn, 2)
  assert.equal(state.provinces.island.owner, 'east')
  assert.equal(state.provinces.port.owner, null)
  assert.ok(state.east.morale < state.west.morale)

  const reserve = [BREAD, { type: 'reinforce', from: 'eCap', to: 'island', n: 2 }]
  let modeled = 0
  const rival = createRival({
    ...rules,
    preview(position, west, east) {
      if (JSON.stringify(east) === JSON.stringify(reserve)) modeled++
      return rules.preview(position, west, east)
    }
  })
  const response = rival.plan(state, 'west', 'adaptive')
  assert.ok(modeled > 0, 'Kolar previews the public reserve reply before choosing')
  const counter = rules.preview(state, response.orders, reserve)
  assert.ok(counter.ok, counter.reason)
  assert.equal(counter.next.provinces.island.owner, 'west')
  assert.equal(counter.next.provinces.port.owner, 'west')
  const blindMarch = rules.preview(state, [attack('march', 'wHub', 'island', 4), BREAD], reserve)
  assert.ok(blindMarch.ok, blindMarch.reason)
  assert.equal(blindMarch.next.history.at(-1).battles[0].result, 'repelled')

  modeled = 0
  rival.plan({ ...state, east: { ...state.east, morale: state.west.morale } }, 'west', 'adaptive')
  assert.equal(modeled, 0, 'Equal opening morale leaves the reserve scenario off')
})

test('Kolar weight overrides leave the other doctrines and their opponent model alone', () => {
  const stock = createRival(rules)
  const overridden = createRival(rules, { adaptive: { north: 8, centre: 0, cut: 12, port: 12 } })
  const state = rules.createGame(1887)
  for (const { id } of DOCTRINES.slice(1)) for (const side of SIDES) {
    assert.deepEqual(overridden.plan(state, side, id), stock.plan(state, side, id))
  }
})

test('Kolar compares central march and assault plans even with an attractive Spur', () => {
  for (const side of SIDES) {
    const state = rules.createGame(1887000)
    const checked = new Set()
    const engine = {
      ...rules,
      preview(start, west, east) {
        const [mine, theirs] = side === 'west' ? [west, east] : [east, west]
        if (theirs.length && mine.some(({ type }) => type === 'bread')) {
          const strike = mine.find(({ to }) => to === 'island')
          if (strike?.n === 4) checked.add(strike.type)
        }
        return rules.preview(start, west, east)
      }
    }
    createRival(engine, { adaptive: { north: 1.72 } }).plan(state, side, 'adaptive')
    assert.deepEqual(checked, new Set(['march', 'assault']))
  }
})

test('the cut evaluator sees both banks’ new pockets and surviving rail paths', () => {
  const fixtures = [
    { side: 'west', capital: 'wCap', gate: 'wFarm', isolated: 'wNorth', alternate: 'visegrad', rear: 'papa', works: 'wWorks' },
    { side: 'east', capital: 'eCap', gate: 'eFarm', isolated: 'eNorth', alternate: 'nagymaros', rear: 'kecskemet', works: 'eWorks' }
  ]
  for (const { side, capital, gate, isolated, alternate, rear, works } of fixtures) {
    const state = rules.createGame()
    const cuts = () => supplyCuts(state, side, capital, rules.getRoutes(state, side), rules.getSupplyStatus(state)[side])
    assert.deepEqual(cuts()[gate], [isolated])
    assert.ok(rules.getSupplyStatus(state)[side].paths[works].includes(rear))
    assert.deepEqual(cuts()[rear], [])
    state.provinces[alternate].owner = side
    assert.ok(rules.getSupplyStatus(state)[side].paths[isolated].includes(gate))
    assert.deepEqual(cuts()[gate], [])
    for (const target of rules.getSupplyStatus(state)[side].supplied) {
      const captured = structuredClone(state)
      captured.provinces[target].owner = side === 'west' ? 'east' : 'west'
      assert.deepEqual(cuts()[target] ?? [], rules.getSupplyStatus(captured)[side].cut)
    }
  }
})

test('same inputs give byte-identical plans on either bank without touching state or Math.random', () => {
  const state = freezeDeep(rules.createGame(42917))
  const original = JSON.stringify(state)
  const random = Math.random
  const forbidden = () => assert.fail('planning called Math.random')
  Math.random = forbidden
  try {
    for (const { id } of DOCTRINES) for (const side of SIDES) {
      const result = plan(state, side, id)
      assertPlan(rules, state, side, id, result)
      assert.equal(JSON.stringify(result), JSON.stringify(plan(state, side, id)))
      assert.equal(Math.random, forbidden)
    }
    assert.equal(JSON.stringify(state), original)
    assert.equal(JSON.stringify(plan(state)), JSON.stringify(plan(state, 'east', 'adaptive')))
  } finally {
    Math.random = random
  }
})

test('all doctrines dispatch legal queues throughout full games on both seats and rule presets', () => {
  const presets = Object.values(rules.PRESETS)
  for (const [index, preset] of presets.entries()) {
    const engine = rules.createEngine(preset)
    const rival = createRival(engine)
    let state = engine.createGame(1887000 + index)
    while (!state.winner) {
      const queues = SIDES.map((side, seat) => {
        const { id } = DOCTRINES[(index + seat + state.turn) % DOCTRINES.length]
        const result = rival.plan(state, side, id)
        assertPlan(engine, state, side, id, result)
        return result.orders
      })
      const { ok, next } = engine.preview(state, ...queues)
      assert.ok(ok && next !== state)
      state = next
    }
    assert.ok(state.turn <= engine.config.clock.maxTurns)
    assert.equal(state.history.length, state.turn)
  }
})

test('the doctrines choose distinct strategies across the same committed positions', () => {
  const opening = rules.preview(rules.createGame(1888),
    [attack('assault', 'wHub', 'island', 4), BREAD],
    [attack('assault', 'eWorks', 'port', 3), BREAD])
  assert.ok(opening.ok, opening.reason)
  const supplyTurn = [{ type: 'loop' }, BREAD]
  const buildup = rules.preview(opening.next, supplyTurn, supplyTurn)
  assert.ok(buildup.ok, buildup.reason)
  const strategy = (orders) => orders.map(({ type, to }) => [type, to].join(':')).sort().join('|')
  const byDoctrine = DOCTRINES.map(({ id }) => JSON.stringify(
    [opening.next, buildup.next].flatMap((state) => SIDES.map((side) => strategy(plan(state, side, id).orders)))
  ))
  assert.equal(new Set(byDoctrine).size, DOCTRINES.length)
})

function capitalFixture(side, protect) {
  const engine = rules.createEngine()
  const { capitals, hubs, provinces, edges } = engine.config.map
  const state = engine.createGame(400)
  const foe = side === 'west' ? 'east' : 'west'
  const ownHub = hubs.find((id) => state.provinces[id].owner === side)
  const foeHub = hubs.find((id) => state.provinces[id].owner === foe)
  const centre = provinces.find(({ terrain }) => terrain === 'bridgehead').id
  const ownArsenal = provinces.find(({ terrain, owner }) => terrain === 'works' && owner === side).id
  const invaded = protect ? side : foe
  const gate = provinces.find(({ id, terrain, owner }) => owner === invaded && terrain === 'farmland' &&
    edges.some(({ from, to }) => from === capitals[invaded] && to === id)).id
  state.provinces[centre] = { owner: protect ? foe : side, regiments: 2, structures: [] }
  if (protect) {
    state.provinces[ownHub] = { owner: foe, regiments: 2, structures: [] }
    state.provinces[gate] = { owner: foe, regiments: 4, structures: [] }
    state.provinces[capitals[side]].regiments = 6
    state.provinces[ownArsenal].regiments = 7
  } else {
    state.provinces[foeHub] = { owner: side, regiments: 8, structures: [] }
    state.provinces[gate] = { owner: side, regiments: 6, structures: [] }
    state.provinces[capitals[foe]].regiments = 2
  }
  return { engine, state, foe, foeHub, gate, capitals }
}

test('every doctrine defends its threatened capital even against a reinforced assault', () => {
  for (const side of SIDES) {
    const { engine, state, foe, gate, foeHub, capitals } = capitalFixture(side, true)
    const rival = createRival(engine)
    const threat = [
      { type: 'reinforce', from: foeHub, to: gate, n: 2 },
      attack('assault', gate, capitals[side], 5)
    ]
    const preview = (orders) => engine.preview(state, ...(side === 'west' ? [orders, threat] : [threat, orders]))
    assert.equal(preview([]).next.winner, foe)
    for (const { id } of DOCTRINES) {
      const { orders } = rival.plan(state, side, id)
      const result = preview(orders)
      assert.ok(result.ok)
      assert.equal(result.next.provinces[capitals[side]].owner, side, `${id} lost ${side} capital`)
    }
  }
})

test('Eisenberg compares capital counter-assaults and holds Szolnok against both turn-nine queues', () => {
  const reserve = { type: 'reinforce', from: 'wCap', to: 'eFarm', n: 2 }
  const strike = attack('assault', 'eFarm', 'eCap', 7)
  const replays = [
    [5000001, [reserve, strike, attack('march', 'port', 'eWorks', 1)]],
    [5000004, [reserve, strike, reserve, BREAD]]
  ]
  for (const [seed, west] of replays) {
    const state = rules.createGame(seed)
    state.turn = 9
    Object.assign(state.west, { grain: 8, steel: 6, shells: 2, morale: 5, score: 20, slots: 4 })
    Object.assign(state.east, { grain: 7, steel: 6, shells: 4, morale: 4, score: 11, slots: 2 })
    for (const id of ['wFarm', 'wHub', 'wWorks']) state.provinces[id].regiments = 1
    for (const [id, owner, regiments, structures = []] of [
      ['wCap', 'west', 6, ['loop']], ['island', 'west', 1], ['port', 'west', 2],
      ['nagymaros', 'east', 6], ['eHub', 'west', 1], ['eWorks', 'east', 3],
      ['eFarm', 'west', 6], ['eCap', 'east', 4]
    ]) state.provinces[id] = { owner, regiments, structures }

    const eastReserve = { type: 'reinforce', from: 'eWorks', to: 'eCap', n: 2 }
    const staticDefence = rules.preview(state, west, [eastReserve, { type: 'fortify', to: 'eCap' }])
    assert.ok(staticDefence.ok, staticDefence.reason)
    assert.equal(staticDefence.next.provinces.eCap.owner, 'west')
    const evaluated = new Set()
    const rival = createRival({
      ...rules,
      preview(position, westOrders, eastOrders) {
        if (westOrders.some(({ from, to, n }) => from === 'eFarm' && to === 'eCap' && n === 7) &&
            eastOrders.some(({ type, from, to }) => type === 'assault' && from === 'eCap' && to === 'eFarm')) {
          evaluated.add(eastOrders.length === 1 ? 'alone' : eastOrders[0].type)
        }
        return rules.preview(position, westOrders, eastOrders)
      }
    })
    const { orders } = rival.plan(state, 'east', 'iron_chancellor')
    assert.deepEqual(evaluated, new Set(['alone', 'reinforce', 'fortify']))
    assert.deepEqual(orders[0], eastReserve)
    assert.ok(orders.some(({ type, from, to }) => type === 'assault' && from === 'eCap' && to === 'eFarm'))
    const result = rules.preview(state, west, orders)
    assert.ok(result.ok, result.reason)
    assert.equal(result.next.provinces.eCap.owner, 'east')
    assert.equal(result.next.winner, null)
    assert.equal(result.next.history.at(-1).battles.find(({ to }) => to === 'eCap').result, 'intercept')
  }
})

test('Eisenberg skips tied neutral attacks while keeping the turn-seven capital win', () => {
  const replays = [
    { seed: 5000008, eastTarget: 'wHub' },
    { seed: 5000032, eastTarget: 'papa' },
    { seed: 5000032, eastTarget: 'papa', neutralDefense: 3 }
  ]
  for (const { seed, eastTarget, neutralDefense = 1 } of replays) {
    const engine = rules.createEngine({ combat: { neutralDefense } })
    const state = engine.createGame(seed)
    state.turn = 7
    Object.assign(state.west, { grain: 8, steel: 6, shells: neutralDefense === 1 ? 0 : 2, morale: 2, score: 8, slots: 3 })
    Object.assign(state.east, { grain: 8, steel: 5, shells: 2, morale: 1, score: 8, slots: 3 })
    for (const id of ['wFarm', 'nagymaros', 'eNorth', 'eWorks']) state.provinces[id].regiments = 1
    for (const [id, owner, regiments, structures = []] of [
      ['wCap', 'west', 5], ['wHub', 'west', 2], ['wWorks', 'east', 2, ['fort']],
      ['island', 'west', 2], ['port', 'east', 1], ['eHub', 'west', 1],
      ['eCap', 'east', 1, ['loop']], ['kecskemet', 'west', 1]
    ]) state.provinces[id] = { owner, regiments, structures }

    const type = neutralDefense === 1 ? 'march' : 'assault'
    const doomed = attack(type, 'wHub', 'visegrad', 1)
    const { battle } = engine.forecastCombat(state, 'west', doomed)
    assert.equal(battle.A, battle.D)
    assert.equal(battle.result, 'repelled')

    const rival = createRival({
      ...engine,
      preview(position, west, east) {
        assert.ok(west.every((order) => !(order.from === doomed.from && order.to === doomed.to && order.n === doomed.n)),
          'the impossible neutral attack should never reach preview')
        return engine.preview(position, west, east)
      }
    })
    const { orders } = rival.plan(state, 'west', 'iron_chancellor')
    const east = [{ type: 'fortify', to: 'eCap' }, BREAD, attack('march', 'wWorks', eastTarget, 1)]
    const result = engine.preview(state, orders, east)
    assert.ok(result.ok, result.reason)
    assert.equal(result.next.winner, 'west')
    assert.equal(result.next.victory, 'capital')
  }
})

test('the reply budget covers a reinforced breakthrough into a hub or works', () => {
  for (const [crossing, target] of [['island', 'wHub'], ['port', 'wWorks']]) {
    const state = rules.createGame(1887)
    state.provinces[crossing] = { owner: 'east', regiments: 4, structures: [] }
    state.provinces[target].regiments = 5
    const checked = new Map()
    const engine = {
      ...rules,
      preview(start, west, east) {
        const result = rules.preview(start, west, east)
        if (west.length && east.length) checked.set(JSON.stringify(east), east)
        return result
      }
    }
    createRival(engine).plan(state, 'west', 'adaptive')
    // The crossing has four regiments, so an unreinforced column sends three.
    assert.equal(rules.resolve(state, [], [attack('assault', crossing, target, 3)]).provinces[target].owner, 'west')
    const reinforced = [...checked.values()].find(([lead, strike]) => lead.type === 'reinforce' &&
      lead.to === crossing && strike?.type === 'assault' && strike.from === crossing && strike.to === target)
    assert.ok(reinforced, target)
    assert.equal(rules.resolve(state, [], reinforced).provinces[target].owner, 'east')
    // Pass is always the other reply and has no orders to collect here.
    assert.ok(checked.size <= 5)
  }
})

test('every doctrine takes an available winning capital even far behind in prestige', () => {
  for (const side of SIDES) {
    const { engine, state, foe, capitals } = capitalFixture(side, false)
    const rival = createRival(engine)
    state[foe].score = 20
    for (const { id } of DOCTRINES) {
      const { orders } = rival.plan(state, side, id)
      assert.ok(orders.some(({ to, type }) => to === capitals[foe] && ['march', 'assault'].includes(type)))
      const game = engine.preview(state, ...(side === 'west' ? [orders, []] : [[], orders])).next
      assert.equal(game.winner, side)
      assert.equal(game.victory, 'capital')
    }
  }
})

test('terminal plans pass without attempting another dispatch', () => {
  const state = { ...rules.createGame(), winner: 'draw', victory: 'armistice' }
  for (const { id } of DOCTRINES) {
    const result = plan(state, 'east', id)
    assert.deepEqual(result.orders, [])
    assert.equal(result.focus, null)
    assert.equal(result.threatTarget, null)
  }
})

test('warmed average decision latency across openings and midgames stays below 60 ms', () => {
  const states = []
  let state = rules.createGame(1887015)
  for (let i = 0; i < 4 && !state.winner; i++) {
    states.push(state)
    state = rules.resolve(state, plan(state, 'west').orders, plan(state, 'east').orders)
  }
  const start = performance.now()
  let count = 0
  for (const board of states) for (const side of SIDES) for (const { id } of DOCTRINES) {
    plan(board, side, id)
    count++
  }
  const average = (performance.now() - start) / count
  assert.ok(average < 60, `averaged ${average.toFixed(2)} ms across ${count} decisions`)
})
