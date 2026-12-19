import * as defaultRules from './rules.js'

export const DOCTRINES = [
  { id: 'adaptive', name: 'Marshal Kolar', tagline: 'Cuts the railway behind you.' },
  { id: 'iron_chancellor', name: 'Baron Eisenberg', tagline: 'Concentrates troops for a breakthrough.' },
  { id: 'industrialist', name: 'Director Novak', tagline: 'Seizes your factories to fuel the advance.' }
]

export const DOCTRINE_WEIGHTS = {
  adaptive:         { land: 1, cut: 1.65, garrison: 1.05, pressure: 1.18, barrage: 0.85, city: 1.16, industry: 0.85, loop: 1, port: 1.77, north: 1.09, centre: 0.29, risk: 0.53 },
  iron_chancellor:  { land: 1.1, cut: 0.8, garrison: 1.2, pressure: 1.45, barrage: 1.25, city: 1.08, industry: 0.7, loop: 0.82, port: 1.20, north: 1.24, centre: 0.84, risk: 0.42 },
  industrialist:    { land: 0.95, cut: 0.95, garrison: 0.9, pressure: 0.9, barrage: 0.9, city: 1.04, industry: 1.6, loop: 1.16, port: 1.55, north: 1.34, centre: 0.3, risk: 0.44 }
}

// The rival has no access to the other commander's selected doctrine.
const OPPONENT_STYLE = {
  land: 1, cut: 1, garrison: 1, pressure: 1, barrage: 1, city: 1,
  industry: 1, loop: 1, port: 1, north: 1, centre: 1
}

const SIDES = ['west', 'east']
const GOODS = ['grain', 'steel', 'shells']
const other = (side) => side === 'west' ? 'east' : 'west'
const isAttack = ({ type }) => type === 'march' || type === 'assault'
const isTrade = ({ type }) => type === 'tradeGrain' || type === 'tradeSteel'
const ends = ({ from, to }) => [[from, to], [to, from]]
const orderKey = ({ type, from = '', to = '', n = '' }) => [type, from, to, n].join(':')
const queueKey = (orders) => orders.map(orderKey).join('|')
const beamKey = (orders) => orders.some(({ type }) => type === 'spur' || type === 'reinforce')
  ? queueKey(orders) : orders.map(orderKey).sort().join('|')
const ranked = (a, b) => b.value - a.value

export function supplyCuts(state, side, capital, routes, { supplied, paths }) {
  const neighbours = new Map(supplied.map((id) => [id, []]))
  for (const { from, to, open } of routes) {
    if (!open || !neighbours.has(from) || !neighbours.has(to)) continue
    if (state.provinces[from].owner !== side || state.provinces[to].owner !== side) continue
    neighbours.get(from).push(to)
    neighbours.get(to).push(from)
  }
  const cuts = {}
  for (const target of supplied) {
    // If the known path avoids the target, it still works after the capture.
    const affected = supplied.filter((id) => id !== target && paths[id].includes(target))
    if (!affected.length) continue
    if (target === capital) {
      cuts[target] = affected
      continue
    }
    const reached = new Set([capital])
    const queue = [capital]
    for (const id of queue) for (const next of neighbours.get(id)) {
      if (next === target || reached.has(next)) continue
      reached.add(next)
      queue.push(next)
    }
    cuts[target] = affected.filter((id) => !reached.has(id))
  }
  return cuts
}

function seededTie(key) {
  let value = 2166136261
  for (let i = 0; i < key.length; i++) value = Math.imul(value ^ key.charCodeAt(i), 16777619)
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

export function createRival(engine, weightOverrides = {}) {
  const { map, clock, rails, economy, combat, homeFront } = engine.config
  const { CAPS, COST_TABLE } = engine
  const { capitals, hubs, portId, provinces } = map
  const strategicSites = new Set([...hubs, ...provinces.filter(({ terrain }) => terrain === 'works').map(({ id }) => id)])
  const centre = provinces.find(({ terrain }) => terrain === 'bridgehead')?.id
  const ford = map.edges.find((edge) => edge.frozenOpen)
  const names = Object.fromEntries(provinces.map(({ id, name }) => [id, name]))
  const capitalNeighbours = Object.fromEntries(SIDES.map((side) => [side, new Set(map.edges.flatMap(ends)
    .filter(([from]) => from === capitals[side]).map(([, to]) => to))]))
  const weights = Object.fromEntries(DOCTRINES.map(({ id }) => [
    id, { ...DOCTRINE_WEIGHTS[id], ...weightOverrides[id] }
  ]))
  const bonus = (morale) => morale <= homeFront.lowAt ? -homeFront.combatMod : morale >= homeFront.highAt ? homeFront.combatMod : 0
  const canPay = (stock, type) => GOODS.every((good) => stock[good] >= (COST_TABLE[type][good] ?? 0))
  const preview = (state, side, mine, theirs) =>
    side === 'west' ? engine.preview(state, mine, theirs) : engine.preview(state, theirs, mine)

  function context(state, side, style, supply) {
    const foe = other(side)
    const board = state.provinces
    const routes = engine.getRoutes(state, side)
    const enemyRoutes = engine.getRoutes(state, foe)
    const season = engine.getSeason(state.turn)
    const remaining = state.maxTurns - state.turn
    const owned = provinces.filter(({ id }) => board[id].owner === side).map(({ id }) => id)
    const localSupply = new Set(supply[side].supplied)
    const enemySupply = new Set(supply[foe].supplied)
    const cuts = supplyCuts(state, foe, capitals[foe], enemyRoutes, supply[foe])
    const targetValue = {}
    const threatened = {}
    const front = {}
    const hasNavalSupport = board[portId]?.owner === side && localSupply.has(portId) && !season?.portFrozen
    const enemyNaval = board[portId]?.owner === foe && enemySupply.has(portId) && !season?.portFrozen

    for (const { id, terrain } of provinces) {
      const supplied = localSupply.has(id) || enemySupply.has(id)
      const income = supplied ? economy.nativeIncome[id] ?? {} : {}
      const severed = cuts[id]?.length ?? 0
      const enemyHomeland = id === capitals[foe] || capitalNeighbours[foe].has(id)
      targetValue[id] = 3.1 * style.land + (hubs.includes(id) ? 0.7 : 0) +
        (id === portId ? 0.9 * style.port : 0) + (id === centre ? 0.65 * style.centre : 0) +
        (terrain === 'works' ? 0.65 * style.industry : 0) +
        ((income.steel ?? 0) + (income.grain ?? 0) * 0.25) * 0.25 * style.industry +
        (enemyHomeland ? 0.65 * style.pressure : 0) + Math.min(4, severed) * 0.55 * style.cut
      if (id === capitals[foe]) targetValue[id] += clock.capitalWinsImmediately ? 13 : 4
    }

    for (const route of routes) for (const [from, to] of ends(route)) {
      if (board[from].owner === side && board[to].owner !== side && (route.open || route.frozenOpen)) {
        front[from] = Math.max(front[from] ?? 0, (route.open ? 1 : 0.55) * targetValue[to])
      }
    }
    for (const route of enemyRoutes) for (const [from, to] of ends(route)) {
      if (!route.open || board[from].owner !== foe || board[to].owner !== side) continue
      const supplied = enemySupply.has(from)
      const armed = supplied && (canPay(state[foe], 'assault') ||
        (state[foe].morale >= homeFront.reqMoraleMin &&
          state[foe].shells + homeFront.reqShells >= (COST_TABLE.assault.shells ?? 0) &&
          state[foe].shells + homeFront.reqShells <= CAPS.shells))
      const naval = enemyNaval && route.river && route.mode !== 'ice' ? combat.portNavalSupport : 0
      const reserves = to === capitals[side] && supplied && state[foe].slots >= 2
        ? Math.max(0, ...supply[foe].supplied.filter((id) => id !== from)
          .map((id) => Math.min(rails.maxReinforceMen, board[id].regiments - 1))) : 0
      const available = board[from].regiments - 1 + reserves
      const attack = available + bonus(state[foe].morale) - route.riverPenalty -
        (supplied ? 0 : combat.cutPenalty) + naval + (armed ? combat.assaultBarrage : 0)
      threatened[to] = Math.max(threatened[to] ?? 0, available > 0 ? attack : 0)
    }
    return {
      state, side, foe, style, board, routes, season, remaining, owned, localSupply, enemySupply,
      targetValue, threatened, front, hasNavalSupport
    }
  }

  function suggestions(view, node) {
    const { state, side, foe, style, board, season, remaining, owned, enemySupply, targetValue, threatened, front } = view
    const { orders, projected } = node
    const ownCapital = capitals[side]
    const pos = projected?.board ?? board
    const stock = projected ?? state[side]
    const routes = projected?.routes ?? view.routes
    const used = (type) => orders.some((order) => order.type === type)
    const supplied = used('spur')
      ? new Set(engine.getSupplyStatus({ ...state, [side]: { ...state[side], spur: true } })[side].supplied)
      : view.localSupply
    const neutralNavalSupport = pos[portId]?.owner === side && supplied.has(portId) && !season?.portFrozen
    const opts = []
    const add = (order, value) => {
      if (canPay(stock, order.type)) opts.push({ order, value })
    }
    const openingMorale = bonus(state[side].morale)
    const fort = (id) => Number(pos[id].structures.includes('fort')) * combat.fortBonus
    const safety = (id, garrison) => garrison + openingMorale + fort(id) - (supplied.has(id) ? 0 : combat.cutPenalty) - (threatened[id] ?? 0)

    if (stock.slots > 0) {
      if (!used('bread')) {
        const without = Math.max(0, state[side].morale - (season?.miss ?? 0))
        add({ type: 'bread' }, (1.2 + (season?.breadPoints ?? 0) + Math.min(3, state[side].morale + 1 - without) * 0.44) * style.city)
      }
      if (remaining > 0 && rails.loopEnabled && !pos[ownCapital].structures.includes('loop')) {
        add({ type: 'loop' }, (0.7 + remaining * 0.42) * rails.loopExtraSlot * style.loop)
      }
      if (remaining > 0 && !used('spur') && !state[side].spur && !season?.fordFrozen &&
          routes.some((r) => r.frozenOpen && (supplied.has(r.from) || supplied.has(r.to)))) {
        add({ type: 'spur' }, (0.95 + Math.min(3, remaining) * 0.3) * style.north)
      }
      if (supplied.has(portId) && !season?.portFrozen && !orders.some(isTrade)) {
        if (stock.grain + economy.tradeSteelGain <= CAPS.grain) {
          add({ type: 'tradeSteel' }, remaining > 0 ? (stock.grain <= (COST_TABLE.bread.grain ?? 0) ? 2.35 : 0.6) * style.port : 0)
        }
        if (stock.steel + economy.tradeGrainGain <= CAPS.steel) {
          add({ type: 'tradeGrain' }, remaining > 0 ? (stock.steel < (COST_TABLE.loop.steel ?? 0) ? 1.65 : 0.5) * style.port : 0)
        }
      }

      for (const route of routes) for (const [from, to] of ends(route)) {
        if (!route.open || pos[from].owner !== side || pos[to].owner === side ||
            orders.some((o) => isAttack(o) && (o.from === from || o.to === to))) continue
        const available = pos[from].regiments - 1
        if (available < 1) continue
        const target = pos[to]
        const canCounter = target.owner === foe && target.regiments > 1
        const guard = target.owner ? Math.max(0, target.regiments + bonus(state[foe].morale) + fort(to) -
          (enemySupply.has(to) ? 0 : combat.cutPenalty)) : combat.neutralDefense
        const navalSupport = target.owner ? view.hasNavalSupport : neutralNavalSupport
        const base = openingMorale - route.riverPenalty - (supplied.has(from) ? 0 : combat.cutPenalty) +
          (navalSupport && route.river && route.mode !== 'ice' ? combat.portNavalSupport : 0)
        for (const type of ['march', 'assault']) {
          if (type === 'assault' && !supplied.has(from) || !canPay(stock, type)) continue
          const mod = base + (type === 'assault' ? combat.assaultBarrage : 0)
          const kill = guard - mod + 1
          const hold = Math.floor(safety(from, pos[from].regiments))
          const sizes = new Set([available, Math.min(available, Math.max(1, kill)), Math.min(available, hold)])
          if (canCounter && threatened[from] > 0) sizes.add(1)
          for (const n of sizes) {
            if (n < 1 || (!target.owner && Math.max(0, n + mod) <= guard)) continue
            const margin = n + mod - guard
            const exposed = Math.max(0, -safety(from, pos[from].regiments - n)) -
              Math.max(0, -safety(from, pos[from].regiments))
            const shellPrice = type === 'assault' ? 0.4 / style.barrage : 0
            const reliability = margin > 0 ? 1 + 0.11 * Math.min(5, margin) : Math.max(0.18, 0.77 + 0.095 * margin)
            const lane = route.frozenOpen ? 0.27 * style.north : 0
            add({ type, from, to, n }, (targetValue[to] + lane) * reliability + 0.09 * Math.min(8, n) -
              exposed * (from === ownCapital ? 2.2 : 0.24) - shellPrice)
          }
        }
      }

      for (const { id, terrain } of provinces) {
        if (!supplied.has(id)) continue
        const danger = threatened[id] > 0 ? Math.max(0, 2 - safety(id, pos[id].regiments)) : 0
        if (!pos[id].structures.includes('fort')) {
          add({ type: 'fortify', to: id }, (front[id] ? 0.65 : 0.05) + Math.min(3, danger) * (id === ownCapital ? 4.5 : 0.55))
        }
        if (remaining > 0 && (terrain === 'farmland' || terrain === 'mine') && !pos[id].structures.includes('works')) {
          add({ type: 'works', to: id }, (0.2 + remaining * 0.24) * style.industry / (stock.shells >= CAPS.shells - 1 ? 1.6 : 1))
        }
        if (!front[id] && !danger) continue
        const donors = owned.filter((from) => from !== id && supplied.has(from) && pos[from].regiments > 1)
          .map((from) => ({
            from,
            n: Math.min(pos[from].regiments - 1, rails.maxReinforceMen,
              threatened[from] > 0 && !(id === ownCapital && threatened[id] > 0)
                ? Math.max(0, Math.floor(safety(from, pos[from].regiments))) : Infinity)
          }))
          .filter(({ n }) => n > 0)
          .sort((a, b) => (b.n - a.n) || Number(Boolean(front[a.from])) - Number(Boolean(front[b.from])))
        for (const { from, n } of donors.slice(0, 2)) {
          const spearhead = Math.min(7, front[id] ?? 0) * 0.18 * style.pressure
          const value = spearhead + Math.min(n, danger) * (id === ownCapital ? 6 : 0.85) +
            n * (front[from] ? 0.11 : 0.30) * style.garrison
          add({ type: 'reinforce', from, to: id, n }, value)
          const exact = Math.ceil(Math.max(1, -safety(id, pos[id].regiments)))
          if (danger && exact < n) add({ type: 'reinforce', from, to: id, n: exact }, value - 0.3)
        }
      }
    }
    if (!used('requisition') && state[side].morale >= homeFront.reqMoraleMin &&
        stock.shells + homeFront.reqShells <= CAPS.shells && stock.slots > 0 &&
        (stock.shells < (COST_TABLE.assault.shells ?? 0) * Math.min(2, stock.slots))) {
      add({ type: 'requisition' }, -0.9)
    }
    return opts
  }

  // Group equivalent *projections*, retaining order dependencies that change
  // troop reservations, costs, or attack conditions. This keeps the beam from
  // filling with different ways to write the same timetable.
  function planPool(view, prefix = [], capitalStrikes = []) {
    const { state, side } = view
    const root = { orders: prefix, value: 0, projected: prefix.length ? engine.inspect(state, side, prefix) : null }
    const candidates = [root]
    let beam = [root]
    const maxDepth = Math.min(root.projected?.slots ?? state[side].slots, CAPS.slots, rails.maxSlots) + 1
    const visited = new Set()
    const openingSuggestions = suggestions(view, root).sort(ranked)
    for (let depth = 0; depth < maxDepth && beam.length; depth++) {
      const extensions = []
      for (const node of beam) for (const { order, value } of node === root ? openingSuggestions : suggestions(view, node)) {
        extensions.push({ orders: [...node.orders, order], value: node.value + value })
      }
      extensions.sort(ranked)
      beam = []
      const shapes = new Map()
      for (const entry of extensions) {
        if (beam.length === 8) break
        const { orders } = entry
        const last = orders.at(-1)
        const attack = orders.filter(isAttack)
        const shape = attack.map((o) => `${o.from}>${o.to}`).sort().join('|') ||
          (last.type === 'reinforce' ? `reinforce:${last.to}` : last.type)
        // On the first departure, give each attack edge one representative
        // before attack sizes or March/Assault variants can crowd out a front.
        if ((shapes.get(shape) ?? 0) >= (depth === 0 ? 1 : 2)) continue
        const key = beamKey(orders)
        if (visited.has(key)) continue
        const projected = engine.inspect(state, side, orders)
        if (!projected.ok) continue
        visited.add(key)
        entry.projected = projected
        beam.push(entry)
        shapes.set(shape, (shapes.get(shape) ?? 0) + 1)
        if (!orders.some((o) => o.type === 'requisition') || orders.filter((o) => o.type === 'assault').length *
            (COST_TABLE.assault.shells ?? 0) > state[side].shells) candidates.push(entry)
      }

      // Explore enablers even when they lose a departure in the provisional ranking.
      if (depth === 0 || depth === 1) {
        for (const type of ['spur', 'requisition', 'tradeGrain', 'tradeSteel', 'reinforce']) {
          const entry = extensions.find(({ orders }) => orders.at(-1).type === type &&
            !visited.has(beamKey(orders)))
          if (!entry) continue
          const projected = engine.inspect(state, side, entry.orders)
          if (!projected.ok) continue
          entry.projected = projected
          visited.add(beamKey(entry.orders))
          beam.push(entry)
          if (!entry.orders.some((o) => o.type === 'requisition')) candidates.push(entry)
        }
      }
    }
    // Keep both affordable approaches to the neutral central crossing with
    // bread, even if mixed attacks fill the ordinary two-departure beam.
    const bread = openingSuggestions.find(({ order }) => order.type === 'bread')
    if (!prefix.length && bread && state[side].slots >= 2 && view.board[centre]?.owner === null) {
      for (const type of ['march', 'assault']) {
        const strike = openingSuggestions.find(({ order }) => order.type === type && order.to === centre)
        if (!strike) continue
        const orders = [strike.order, bread.order]
        if (visited.has(beamKey(orders))) continue
        const projected = engine.inspect(state, side, orders)
        if (projected.ok) candidates.push({ orders, projected, value: strike.value + bread.value })
      }
    }

    const capital = capitals[side]
    const danger = view.threatened[capital] > 0
    const reinforceCapital = ({ order }) => ['reinforce', 'fortify'].includes(order.type) && order.to === capital
    if (!prefix.length && danger) {
      let defence = root
      while (defence.orders.length < state[side].slots) {
        const option = suggestions(view, defence).filter(reinforceCapital).sort(ranked)[0]
        if (!option) break
        const orders = [...defence.orders, option.order]
        const projected = engine.inspect(state, side, orders)
        if (!projected.ok) break
        defence = { orders, projected, value: defence.value + option.value, capitalDefence: true }
        candidates.push(defence)
      }
    }
    if (capitalStrikes.length) {
      const attackers = new Set(capitalStrikes.flatMap(({ orders }) => orders
        .filter((order) => isAttack(order) && order.to === capital).map(({ from }) => from)))
      const defences = [root]
      for (const { order, value } of openingSuggestions.filter(reinforceCapital)) {
        const orders = [...prefix, order]
        const projected = engine.inspect(state, side, orders)
        if (projected.ok) defences.push({ orders, value, projected })
      }
      for (const defence of defences) {
        for (const { order, value } of defence === root ? openingSuggestions : suggestions(view, defence)) {
          if (order.type !== 'assault' || order.from !== capital || !attackers.has(order.to)) continue
          const orders = [...defence.orders, order]
          const projected = engine.inspect(state, side, orders)
          if (projected.ok) candidates.push({ orders, projected, value: defence.value + value, capitalCounter: true })
        }
      }
    }

    const capitalPower = (order) => order.n + (order.type === 'assault' ? combat.assaultBarrage : 0)
    const strongestCapitalStrike = openingSuggestions
      .filter(({ order }) => isAttack(order) && order.to === capitals[view.foe])
      .sort((a, b) => capitalPower(b.order) - capitalPower(a.order))[0]
    if (!prefix.length && strongestCapitalStrike) {
      const { order, value } = strongestCapitalStrike
      const orders = [order]
      const projected = engine.inspect(state, side, orders)
      if (projected.ok) candidates.push({ orders, projected, value, capitalStrike: true })
    }
    return candidates
  }

  function reinforcedThreat(view) {
    const { state, side, foe, localSupply, board, routes, targetValue } = view
    if (state[side].slots < 2) return null
    const options = []
    const donors = [...localSupply].sort((a, b) =>
      Number(a === capitals[side]) - Number(b === capitals[side]) ||
      (view.threatened[a] ?? 0) - (view.threatened[b] ?? 0) ||
      board[b].regiments - board[a].regiments)
    for (const route of routes) for (const [from, to] of ends(route)) {
      if (!route.open || !localSupply.has(from) || board[to].owner !== foe ||
          !(strategicSites.has(to) || board[to].structures.includes('works'))) continue
      const donor = donors.find((id) => id !== from && board[id].regiments > 1)
      if (!donor) continue
      const n = Math.min(rails.maxReinforceMen, board[donor].regiments - 1)
      const reinforce = { type: 'reinforce', from: donor, to: from, n }
      const available = board[from].regiments - 1
      const armed = canPay(state[side], 'assault')
      const strike = { type: armed ? 'assault' : 'march', from, to, n: available + n }
      const orders = [reinforce, strike]
      const after = preview(state, side, orders, [])
      if (!after.ok || after.next.provinces[to].owner !== side) continue
      const alone = available > 0 ? preview(state, side, [{ ...strike, n: available }], []) : null
      const needsReserves = alone?.next.provinces[to].owner !== side
      const value = targetValue[to] + 0.35 * after.next.provinces[to].regiments + Number(needsReserves)
      options.push({ orders, value })
    }
    return options.sort(ranked)[0] ?? null
  }

  function valueAfter(view, next) {
    const { state, side, foe, style, remaining } = view
    const { ledger, dusk, dawn } = next.history.at(-1)
    const season = engine.getSeason(next.turn)
    if (next.winner && next.winner !== 'draw') {
      const victory = next.victory === 'armistice' ? 160 : 210
      return next.winner === side ? victory : -victory * 1.18
    }
    if (next.winner === 'draw') return 0
    const supply = dawn ?? dusk
    const board = next.provinces
    const urgency = state[side].score - state[foe].score
    const territory = ledger[side].supplied - ledger[foe].supplied
    const late = remaining <= 2 ? 1.55 : 0.8
    let value = late * (next[side].score - next[foe].score) +
      territory * style.land * (2.1 + Math.min(remaining, 5) * 0.18) +
      (supply[foe].cut.length - supply[side].cut.length) * 1.05 * style.cut

    for (const player of SIDES) {
      const opponent = other(player)
      const sign = player === side ? 1 : -1
      const capital = capitals[player]
      const data = next[player]
      const cap = board[capital]
      const stock = Math.min(data.grain, (COST_TABLE.bread.grain ?? 0) * 2) * 0.28 * style.city +
        Math.min(data.shells, (COST_TABLE.assault.shells ?? 0) * 2) * 0.40 * style.barrage +
        Math.min(data.steel, 4) * 0.18 * style.industry
      const food = Math.min(ledger[player].gross.grain, COST_TABLE.bread.grain ?? 0)
      const material = ledger[player].gross.shells * 0.56 + ledger[player].gross.steel * 0.24 + food * 0.4
      const investment = (data.slots - rails.startingSlots) * style.loop * (0.84 + Math.min(remaining, 7) * 0.41)
      const fordValue = data.spur && !season?.fordFrozen
        ? Math.min(3, Math.max(0, season.last + 1 - next.turn)) * 0.53 * style.north : 0
      const port = board[portId]?.owner === player && supply[player].supplied.includes(portId)
        ? (season?.portFrozen ? 0.15 : 0.9) * style.port : 0
      const bridgehead = board[centre]?.owner === player && supply[player].supplied.includes(centre) ? style.centre : 0
      value += sign * (stock + investment + fordValue + port + bridgehead + material * style.industry * (0.68 + remaining * 0.20) +
        (data.morale * 0.38 + bonus(data.morale) * 0.76) * style.city)

      const connected = new Set(supply[player].supplied)
      const reachable = new Set(supply[opponent].supplied)
      let bestCapitalAttack = 0
      let bestPressure = 0
      let weakestGarrison = 0
      let troops = 0
      for (const { id } of provinces) {
        if (board[id].owner !== player) continue
        troops += Math.min(board[id].regiments, id === capital ? 7 : 11) * (connected.has(id) ? 1 : 0.62)
      }
      for (const route of map.edges) {
        const { from, to } = route
        const owned = board[from].owner === player ? from : board[to].owner === player ? to : null
        if (!owned) continue
        const target = owned === from ? to : from
        if (board[target].owner === player || (!route.railBuilt && (!route.frozenOpen ||
            (!data.spur && (rails.spurPrivate || !next[opponent].spur) && !season?.fordFrozen)))) continue
        const onIce = route.frozenOpen && season?.fordFrozen
        const supplyPenalty = connected.has(owned) ? 0 : combat.cutPenalty
        const barrage = connected.has(owned) && canPay(data, 'assault') ? combat.assaultBarrage : 0
        const attack = board[owned].regiments - 1 + bonus(data.morale) - supplyPenalty -
          (route.river && !onIce ? combat.riverPenalty : 0) + barrage
        const defender = board[target]
        const defense = defender.owner ? defender.regiments + bonus(next[opponent].morale) +
          Number(defender.structures.includes('fort')) * combat.fortBonus -
          (reachable.has(target) ? 0 : combat.cutPenalty) : combat.neutralDefense
        const portLane = route.from === portId || route.to === portId
        const lane = route.frozenOpen ? 0.3 * style.north : portLane ? 0.28 * style.port : 0
        const pressure = Math.min(5, Math.max(0, attack)) * 0.35 +
          Math.min(4, Math.max(0, attack - defense + 2)) * 0.34 + lane
        bestPressure = Math.max(bestPressure, pressure)
        if (defender.owner === opponent && target !== capitals[opponent]) {
          const strategic = Number(hubs.includes(target)) + Number(target === portId) +
            Number((economy.nativeIncome[target]?.shells ?? 0) > 0) +
            Number(capitalNeighbours[opponent].has(target))
          weakestGarrison = Math.max(weakestGarrison, Math.min(4, Math.max(0, attack - defense)) * (0.45 + strategic * 0.32))
        }
        if (target === capitals[opponent] && clock.capitalWinsImmediately) {
          const desperate = (player === side ? urgency : -urgency) < -remaining * 2 ? 1.24 : 1
          const capitalPressure = (2.2 + Math.min(5, Math.max(0, attack)) * 0.36 +
            Math.min(6, Math.max(0, attack - defense + 1)) * 1.65) * desperate
          bestCapitalAttack = Math.max(bestCapitalAttack, capitalPressure)
        }
      }
      const remainingHoldings = Math.max(0, clock.territoryWin - ledger[player].owned)
      value += sign * (0.53 * style.garrison * troops + bestPressure * style.pressure + bestCapitalAttack * (player === side ? 0.90 : 1.33) +
        weakestGarrison * (player === side ? 0.50 : 0.95) +
        (remainingHoldings === 1 ? 1.7 : 0) + Number(cap.owner === player && cap.structures.includes('fort')) * 0.35)
    }
    return value
  }

  function shortlist(view, candidates, limit, { threat, capitalStrikes = [] } = {}) {
    const { state, side } = view
    const capital = capitals[side]
    const considered = new Map()
    const pool = candidates.toSorted(ranked).filter(({ orders, capitalStrike, capitalDefence, capitalCounter }) => {
      if (capitalCounter) return false
      if (capitalStrike || capitalDefence) return true
      const attacks = orders.filter(isAttack).map(({ from, to }) => `${from}>${to}`).sort()
      const defense = orders.some((o) => ['fortify', 'reinforce'].includes(o.type) && o.to === capitals[side])
      const family = attacks.length ? attacks.join('|') : orders.map(({ type }) => type).sort().join('|')
      const key = `${family}|${defense}`
      const count = considered.get(key) ?? 0
      if (count >= (attacks.length ? 5 : 2)) return false
      considered.set(key, count + 1)
      return true
    })
    const choices = pool.map(({ orders, value: hint, capitalStrike, capitalDefence, projected }) => {
      const result = preview(state, side, orders, [])
      const value = result.ok ? valueAfter(view, result.next) : -Infinity
      const tile = projected?.board[capitals[side]]
      const guard = tile ? tile.regiments + Number(tile.structures.includes('fort')) * combat.fortBonus : 0
      return { orders, value: value + hint * 0.07, capitalStrike, capitalDefence, guard }
    }).sort(ranked)
    const isReply = limit === 6
    const found = []
    const seen = new Set()
    const add = (entry) => {
      if (!entry || found.length >= limit) return
      const key = queueKey(entry.orders)
      if (seen.has(key)) return
      seen.add(key)
      found.push(entry)
    }
    add(choices[0])
    if (isReply) {
      add(choices.find(({ orders }) => !orders.length))
      add(choices.find(({ capitalStrike }) => capitalStrike))
    }
    add(choices.filter(({ capitalDefence }) => capitalDefence).sort((a, b) => b.guard - a.guard)[0])
    if (capitalStrikes.length) {
      // Keep the best sortie separately from the static garrison so both reach scenario scoring.
      const counters = candidates.filter(({ capitalCounter }) => capitalCounter).map(({ orders }) => {
        let held = 0, value = 0
        for (const { orders: strike } of capitalStrikes) {
          const result = preview(state, side, orders, strike)
          if (!result.ok) continue
          held += Number(result.next.provinces[capital].owner === side)
          value += valueAfter(view, result.next)
        }
        return { orders, held, value }
      })
      add(counters.filter(({ held }) => held).sort((a, b) => b.held - a.held || ranked(a, b))[0])
    }
    if (isReply) add(threat)
    const attackTargets = new Set(choices.flatMap(({ orders }) => orders.filter(isAttack).map(({ to }) => to)))
    // Every real front gets a representative, including a punch at a capital
    // that may only work when its garrison is dispatched somewhere else.
    const fronts = [...attackTargets].map((id) => choices.find(({ orders }) => orders.some((o) => isAttack(o) && o.to === id))).sort(ranked)
    add(fronts.find(({ orders }) => orders.some((o) => isAttack(o) && o.to === capitals[view.foe])))
    add(choices.find(({ orders }) => orders.length && !orders.some(isAttack) &&
      orders.some((o) => (o.type === 'reinforce' || o.type === 'fortify') && o.to === capitals[side])))
    if (isReply) add(choices.find(({ orders }) => orders.some((o) => o.type === 'bread') &&
      orders.some((o) => isAttack(o) && (o.to === centre || hubs.includes(o.to)))))
    if (!isReply) {
      for (const type of ['march', 'assault']) {
        add(choices.find(({ orders }) => orders.some((o) => o.type === 'bread') &&
          orders.some((o) => o.to === centre && o.type === type)))
      }
      add(choices.find(({ orders }) => orders.some((o) => o.type === 'spur')))
    }
    for (const entry of fronts.slice(0, isReply ? 3 : 4)) add(entry)
    const first = found[0]?.orders.find(isAttack)
    if (first) add(choices.find(({ orders }) =>
      orders.some((o) => isAttack(o) && o.to === first.to && o.type !== first.type)))
    add(choices.find(({ orders }) => orders.some((o) => o.type === 'bread') && orders.some(isAttack)))
    for (const entry of choices) {
      if (found.length >= limit) break
      add(entry)
    }
    return found
  }

  function describe(state, side, doctrine, orders) {
    const lead = orders[0]
    const focus = lead?.type ?? null
    let threatTarget = lead?.to ?? null
    if (lead && ['bread', 'requisition', 'loop'].includes(focus)) threatTarget = capitals[side]
    if (lead && isTrade(lead)) threatTarget = portId
    if (focus === 'spur') {
      const paths = engine.getSupplyStatus(state)[side].paths
      threatTarget = provinces.filter(({ id }) => (id === ford?.from || id === ford?.to) && paths[id])
        .sort((a, b) => paths[a.id].length - paths[b.id].length)[0]?.id ?? null
    }
    const place = names[threatTarget] ?? 'the front'
    const intent = {
      march: `March on ${place}.`, assault: `Shell and assault ${place}.`,
      reinforce: `Send reserves to ${place}.`, fortify: `Fortify ${place}.`,
      works: `Build a shell workshop at ${place}.`, loop: `Add a dispatch siding at ${place}.`,
      spur: `Open the ford from ${place}.`, bread: `Send bread to ${place}.`,
      requisition: `Requisition shells at ${place}.`, tradeGrain: `Trade grain for steel at ${place}.`,
      tradeSteel: `Trade steel for grain at ${place}.`
    }
    return { orders, doctrine, intent: intent[focus] ?? (state.winner ? 'The dispatches are over.' : 'Hold all trains.'), focus, threatTarget }
  }

  function plan(state, side = 'east', doctrine = 'adaptive') {
    const player = SIDES.includes(side) ? side : 'east'
    const chosen = Object.hasOwn(weights, doctrine) ? doctrine : 'adaptive'
    if (state.winner || state.turn > state.maxTurns) return describe(state, player, chosen, [])
    const supply = engine.getSupplyStatus(state)
    const mine = context(state, player, weights[chosen], supply)
    const enemy = context(state, mine.foe, OPPONENT_STYLE, supply)
    const replies = shortlist(enemy, planPool(enemy), 6, { threat: reinforcedThreat(enemy) })
    const capital = capitals[player]
    const capitalStrikes = replies.filter(({ orders }) => {
      if (!orders.some((order) => isAttack(order) && order.to === capital)) return false
      const result = preview(state, player, [], orders)
      return result.ok && result.next.provinces[capital].owner === mine.foe
    })
    const candidates = shortlist(mine, planPool(mine, [], capitalStrikes), 10, { capitalStrikes })
    const seed = `${state.seed}|${state.turn}|${player}|${chosen}|`
    // An unfed Island holder can bolster the crossing before the next battle.
    const reserveGuard = chosen === 'adaptive' && state.turn === 2 &&
      state.provinces.island?.owner === mine.foe && enemy.threatened.island > 0 &&
      state.provinces[portId]?.owner === null && state[mine.foe].morale < state[player].morale
      ? [
          { type: 'bread' },
          { type: 'reinforce', from: capitals[mine.foe], to: 'island',
            n: Math.min(rails.maxReinforceMen, state.provinces[capitals[mine.foe]].regiments - 1) }
        ]
      : null
    const risk = mine.style.risk
    const jitter = state.turn === 1 ? 2.65 : 0.48
    let best = { orders: [], value: -Infinity }
    for (const { orders } of candidates) {
      let sum = 0, worst = Infinity
      for (const reply of replies) {
        const result = preview(state, player, orders, reply.orders)
        const value = result.ok ? valueAfter(mine, result.next) : -1000
        worst = Math.min(worst, value)
        sum += value
      }
      const riskValue = risk * worst + (1 - risk) * sum / replies.length
      const scenario = reserveGuard ? preview(state, player, orders, reserveGuard) : null
      const value = (scenario?.ok ? 0.75 * riskValue + 0.25 * valueAfter(mine, scenario.next) : riskValue) +
        jitter * seededTie(seed + queueKey(orders))
      if (value > best.value) best = { orders, value }
    }
    const orders = engine.inspect(state, player, best.orders).ok ? best.orders : []
    return describe(state, player, chosen, orders)
  }

  // Lab responders reuse the ordinary planner's public-board search and valuation.
  function modelPlans(state, side, prefix = []) {
    const view = context(state, side, OPPONENT_STYLE, engine.getSupplyStatus(state))
    return shortlist(view, planPool(view, prefix), 10).map(({ orders }) => orders)
  }

  function evaluator(state, side) {
    const view = context(state, side, weights.adaptive, engine.getSupplyStatus(state))
    return (next) => valueAfter(view, next)
  }

  return { DOCTRINES, weights, plan, modelPlans, evaluator }
}

const defaultRival = createRival(defaultRules)
export function plan(state, side = 'east', doctrine = 'adaptive') {
  return defaultRival.plan(state, side, doctrine)
}
