import { DEFAULT_CONFIG, PRESETS, mergeConfig, resolveActiveConfig } from './config.js'

export { DEFAULT_CONFIG, PRESETS }

const SIDES = ['west', 'east']
const GOOD_KEYS = ['grain', 'steel', 'shells']
const clone = (value) => structuredClone(value)
const validSide = (side) => SIDES.includes(side)
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const isPlainObject = (v) =>
  v !== null &&
  typeof v === 'object' &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)

export function createEngine(overrides = {}) {
  const config = mergeConfig(overrides)
  const provinces = config.map.provinces
  const edges = config.map.edges
  const CAPITAL = config.map.capitals
  const HUBS = config.map.hubs
  const PORT_ID = config.map.portId
  const PROVINCE_BY_ID = Object.fromEntries(provinces.map((p) => [p.id, p]))
  const FORD_EDGE = edges.find((e) => e.frozenOpen) ?? null
  const FORD_ENDPOINTS = FORD_EDGE ? [FORD_EDGE.from, FORD_EDGE.to] : []

  const CAPS = { ...config.economy.caps }
  const SEASON_DEFS = config.homeFront.seasons.map((s) => ({ ...s }))
  const COST_TABLE = Object.fromEntries(
    Object.entries(config.economy.costs).map(([k, v]) => [k, { ...v }])
  )
  const { clock, rails, economy, combat, homeFront } = config

  const effect = {
    march: () => 'Moves the column over an open route.',
    assault: () => `Fires a ${COST_TABLE.assault.shells ?? 2}-shell barrage (+${combat.assaultBarrage}) before the comparison.`,
    reinforce: () => `Moves 1–${rails.maxReinforceMen} troops between supplied friendly provinces.`,
    bread: (s, side) => `Feeds ${PROVINCE_BY_ID[CAPITAL[side]]?.name ?? CAPITAL[side]} and lights one lamp.`,
    requisition: () => `Seizes ${homeFront.reqShells} shells and costs ${homeFront.reqMoraleLoss} lamps at dusk.`,
    fortify: (s, side, o) => `Adds +${combat.fortBonus} defence at ${PROVINCE_BY_ID[o.to]?.name ?? o.to}.`,
    works: (s, side, o) => `Adds +${economy.worksShellYield} shell per supplied dawn at ${PROVINCE_BY_ID[o.to]?.name ?? o.to}.`,
    loop: (s, side) =>
      rails.loopEnabled
        ? `Adds +${rails.loopExtraSlot} departure next turn at ${PROVINCE_BY_ID[CAPITAL[side]]?.name ?? CAPITAL[side]}.`
        : 'Capital Loop is disabled in this preset.',
    spur: () =>
      rails.spurPrivate
        ? 'Opens the Northern Ford for this power before freeze.'
        : 'Opens the Northern Ford for both powers before freeze.',
    tradeGrain: () => `Exports ${COST_TABLE.tradeGrain.grain ?? 2} Grain for ${economy.tradeGrainGain} Steel at ${PROVINCE_BY_ID[PORT_ID]?.name ?? 'the port'}.`,
    tradeSteel: () => `Exports ${COST_TABLE.tradeSteel.steel ?? 1} Steel for ${economy.tradeSteelGain} Grain at ${PROVINCE_BY_ID[PORT_ID]?.name ?? 'the port'}.`
  }

  const cargo = {
    march: 'troops', assault: 'shells', reinforce: 'troops', bread: 'grain', requisition: null,
    fortify: 'steel', works: 'steel', loop: 'steel', spur: 'steel', tradeGrain: 'grain', tradeSteel: 'steel'
  }

  const ORDER_DEFS = Object.fromEntries(
    Object.keys(COST_TABLE).map((type) => [type, {
      type,
      label: type === 'tradeGrain' ? 'Trade Grain' : type === 'tradeSteel' ? 'Trade Steel' : type[0].toUpperCase() + type.slice(1),
      slots: type === 'requisition' ? 0 : 1,
      cargo: cargo[type],
      effect: effect[type]
    }])
  )

  const seasonAt = (turn) => SEASON_DEFS.find((s) => turn >= s.first && turn <= s.last) ?? null
  const getSeason = (turn) => seasonAt(turn)
  const resolveBonus = (morale) =>
    morale <= homeFront.lowAt ? -homeFront.combatMod : morale >= homeFront.highAt ? homeFront.combatMod : 0
  const draftFor = (morale) => {
    const idx = clamp(Math.floor(morale), 0, homeFront.draftByMorale.length - 1)
    return homeFront.draftByMorale[idx] ?? 0
  }

  function computeSlots(side, board, supplied, morale) {
    const capTile = board[CAPITAL[side]]
    const hasLoop = rails.loopEnabled && Boolean(capTile?.structures?.includes('loop'))
    const hasHubs = HUBS.length > 0 && HUBS.every((id) => supplied.includes(id))
    let total = rails.startingSlots
      + (hasLoop ? rails.loopExtraSlot : 0)
      + (hasHubs ? rails.hubPairExtraSlot : 0)
    if (homeFront.moraleFiveExtraSlot && morale >= CAPS.morale) total += 1
    if (homeFront.moraleZeroMinusSlot && morale <= 0) total -= 1
    return clamp(total, 1, Math.min(rails.maxSlots, CAPS.slots))
  }

  function createGame(seed = 1887) {
    return {
      seed: seed >>> 0,
      turn: 1,
      maxTurns: clock.maxTurns,
      west: clone(economy.starting.west),
      east: clone(economy.starting.east),
      provinces: Object.fromEntries(
        provinces.map((p) => [p.id, { owner: p.owner, regiments: p.regiments, structures: [...p.structures] }])
      ),
      events: [],
      history: [],
      winner: null,
      victory: null
    }
  }

  function edgeBetween(from, to) {
    return edges.find((e) => (e.from === from && e.to === to) || (e.from === to && e.to === from))
  }

  function routesFor(state, side) {
    const season = getSeason(state.turn)
    return edges.map((edge) => {
      let mode = 'closed'
      if (edge.railBuilt) mode = 'rail'
      else if (edge.frozenOpen && season?.fordFrozen) mode = 'ice'
      else if (edge.frozenOpen && (
        (validSide(side) && state[side]?.spur) ||
        (!rails.spurPrivate && (state.west?.spur || state.east?.spur))
      )) mode = 'spur'
      const open = mode !== 'closed'
      return { ...edge, open, mode, riverPenalty: edge.river && mode !== 'ice' ? combat.riverPenalty : 0 }
    })
  }
  const getRoutes = (state, side) => routesFor(state, side)

  function bfs(state, side, start, allowedOwner = side) {
    const routes = routesFor(state, side).filter((r) => r.open)
    const paths = {}
    if (!PROVINCE_BY_ID[start] || state.provinces?.[start]?.owner !== allowedOwner) return paths
    paths[start] = [start]
    const queue = [start]
    while (queue.length) {
      const current = queue.shift()
      for (const route of routes) {
        const next = route.from === current ? route.to : route.to === current ? route.from : null
        if (!next || paths[next] || state.provinces?.[next]?.owner !== allowedOwner) continue
        paths[next] = [...paths[current], next]
        queue.push(next)
      }
    }
    return paths
  }

  function supplyFor(state, side) {
    const paths = bfs(state, side, CAPITAL[side])
    const owned = provinces.filter((p) => state.provinces[p.id]?.owner === side).map((p) => p.id)
    const supplied = owned.filter((id) => paths[id])
    return {
      supplied,
      cut: owned.filter((id) => !paths[id]),
      paths: Object.fromEntries(supplied.map((id) => [id, paths[id]]))
    }
  }
  const getSupplyStatus = (state) => ({ west: supplyFor(state, 'west'), east: supplyFor(state, 'east') })

  function nativeIncome(id) {
    const entry = economy.nativeIncome[id]
    return entry ? { grain: entry.grain ?? 0, steel: entry.steel ?? 0, shells: entry.shells ?? 0 } : { grain: 0, steel: 0, shells: 0 }
  }

  function provinceIncome(state, id, supply = getSupplyStatus(state)) {
    const tile = state.provinces?.[id]
    if (!tile || !validSide(tile.owner) || !supply[tile.owner].supplied.includes(id)) {
      return { grain: 0, steel: 0, shells: 0 }
    }
    const base = nativeIncome(id)
    return { ...base, shells: base.shells + (tile.structures.includes('works') ? economy.worksShellYield : 0) }
  }
  const getProvinceIncome = (state, provId) => provinceIncome(state, provId)

  function initialFailure() {
    return { ok: false, reason: '', failedAt: -1, grain: 0, steel: 0, shells: 0, slots: 0, morale: 0, board: {}, routes: [], loads: [] }
  }
  function emptyBoard(state) {
    return Object.fromEntries(provinces.map((p) => [p.id, clone(state.provinces[p.id])]))
  }
  function routePath(state, side, from, to, owner = side) {
    const routes = routesFor(state, side).filter((r) => r.open)
    const paths = { [from]: [from] }
    const queue = [from]
    while (queue.length) {
      const id = queue.shift()
      if (id === to) return paths[id]
      for (const r of routes) {
        const n = r.from === id ? r.to : r.to === id ? r.from : null
        if (n && !paths[n] && state.provinces[n]?.owner === owner) { paths[n] = [...paths[id], n]; queue.push(n) }
      }
    }
    return null
  }
  function routeEntry(state, side, from, to) {
    return routesFor(state, side).find((r) => (r.from === from && r.to === to) || (r.from === to && r.to === from))
  }
  function strictOrder(order) {
    if (!isPlainObject(order) || typeof order.type !== 'string' || !ORDER_DEFS[order.type]) return false
    const ownKeys = Reflect.ownKeys(order)
    if (ownKeys.some((key) => typeof key !== 'string')) return false
    const descriptors = Object.getOwnPropertyDescriptors(order)
    if (Object.values(descriptors).some((d) => !d.enumerable || !('value' in d))) return false
    const keys = ownKeys.sort().join(',')
    const expected = ({
      march: 'from,n,to,type',
      assault: 'from,n,to,type',
      reinforce: 'from,n,to,type',
      bread: 'type',
      requisition: 'type',
      fortify: 'to,type',
      works: 'to,type',
      loop: 'type',
      spur: 'type',
      tradeGrain: 'type',
      tradeSteel: 'type'
    })[order.type]
    return keys === expected && Object.values(order).every((v) => typeof v !== 'function' && !(v instanceof Date))
  }
  function failInspect(ctx, reason, at) { ctx.ok = false; ctx.reason = reason; ctx.failedAt = at; return ctx }

  function inspectInternal(state, side, orders) {
    if (!validSide(side) || !state?.[side]) return initialFailure()
    const sideState = state[side]
    const ctx = {
      ok: true, reason: '', failedAt: null,
      grain: sideState.grain, steel: sideState.steel, shells: sideState.shells, slots: sideState.slots, morale: sideState.morale,
      board: emptyBoard(state), routes: routesFor(state, side), loads: [],
      _accepted: [], _drafted: [], _used: new Set(), _origins: new Set(), _targets: new Set(),
      _goodsGained: { grain: 0, steel: 0, shells: 0 }, _goodsSpent: { grain: 0, steel: 0, shells: 0 },
      _bread: false, _requisition: false, _spur: Boolean(sideState.spur), _columnMeta: []
    }
    if (state.winner || state.turn > state.maxTurns) return failInspect(ctx, 'The war is over.', -1)
    if (!Array.isArray(orders)) return failInspect(ctx, 'Orders must be an array.', -1)
    for (let index = 0; index < orders.length; index++) {
      const order = orders[index]
      if (!strictOrder(order)) return failInspect(ctx, 'Order must be an exact plain object with a known type and fields.', index)
      const { type } = order
      const def = ORDER_DEFS[type]
      const siteBuild = type === 'fortify' || type === 'works'
      const repeatable = siteBuild || ['march', 'assault', 'reinforce'].includes(type)
      if ((!repeatable && ctx._used.has(type)) || ((type === 'tradeGrain' || type === 'tradeSteel') && (ctx._used.has('tradeGrain') || ctx._used.has('tradeSteel')))) {
        return failInspect(ctx, `${def.label} may be used only once this turn.`, index)
      }
      if (type === 'fortify' && ctx._used.has(`fortify:${order.to}`)) return failInspect(ctx, 'A site may be fortified only once this turn.', index)
      if (type === 'works' && ctx._used.has(`works:${order.to}`)) return failInspect(ctx, 'A site may receive Works only once this turn.', index)
      if (type === 'loop' && !rails.loopEnabled) return failInspect(ctx, 'Capital Loop is disabled in this preset.', index)
      if (ctx.slots < def.slots) return failInspect(ctx, 'Not enough departures remain.', index)

      const cost = COST_TABLE[type]
      for (const good of GOOD_KEYS) {
        const amount = cost[good] ?? 0
        if (ctx[good] < amount) return failInspect(ctx, `Not enough ${good} for ${def.label}.`, index)
      }
      const capCheckGain = (good, gain) => ctx[good] + gain <= CAPS[good]
      if (type === 'requisition') {
        if (sideState.morale < homeFront.reqMoraleMin) {
          return failInspect(ctx, `Requisition requires opening morale of at least ${homeFront.reqMoraleMin}.`, index)
        }
        if (!capCheckGain('shells', homeFront.reqShells)) return failInspect(ctx, 'Shells would exceed the rack cap.', index)
      }
      if (type === 'tradeGrain' && !capCheckGain('steel', economy.tradeGrainGain)) return failInspect(ctx, 'Steel would exceed the rack cap.', index)
      if (type === 'tradeSteel' && !capCheckGain('grain', economy.tradeSteelGain)) return failInspect(ctx, 'Grain would exceed the rack cap.', index)

      const season = getSeason(state.turn)
      const projectedSide = { ...state[side], spur: ctx._spur }
      const supplyState = { ...state, [side]: projectedSide, provinces: ctx.board }
      const supply = supplyFor(supplyState, side)
      const friendly = (id) => Boolean(PROVINCE_BY_ID[id] && ctx.board[id]?.owner === side)
      const supplied = (id) => supply.supplied.includes(id)
      const reserveColumn = () => {
        if (ctx._origins.has(order.from)) return 'Only one March or Assault may leave an origin this turn.'
        if (ctx._targets.has(order.to)) return 'Only one March or Assault may enter a target this turn.'
        ctx._origins.add(order.from); ctx._targets.add(order.to)
        return ''
      }
      let path = null, loadCargo = def.cargo, returnCargo = null, cut = false
      if (type === 'march' || type === 'assault') {
        if (typeof order.from !== 'string' || typeof order.to !== 'string' || !Number.isInteger(order.n) || order.n < 1) {
          return failInspect(ctx, 'Movement needs locations and a positive whole-number strength.', index)
        }
        if (!friendly(order.from)) return failInspect(ctx, 'The column must start in a friendly province.', index)
        if (ctx.board[order.to]?.owner === side) return failInspect(ctx, 'Marches and Assaults target hostile or neutral provinces.', index)
        const route = ctx.routes.find((r) => (r.from === order.from && r.to === order.to) || (r.from === order.to && r.to === order.from))
        if (!route?.open) return failInspect(ctx, 'No open route joins those provinces.', index)
        if (type === 'assault' && !supplied(order.from)) return failInspect(ctx, 'An Assault needs a supplied origin.', index)
        if (order.n > ctx.board[order.from].regiments - 1) return failInspect(ctx, 'The column must leave one regiment behind.', index)
        const duplicateColumn = reserveColumn()
        if (duplicateColumn) return failInspect(ctx, duplicateColumn, index)
        path = supplied(order.from) ? [...(supply.paths[order.from] ?? [order.from]), order.to] : [order.from, order.to]
        cut = !supplied(order.from)
        ctx._columnMeta.push({ index, cutOrigin: cut, riverPenalty: route.riverPenalty })
        ctx.board[order.from].regiments -= order.n
      } else if (type === 'reinforce') {
        if (typeof order.from !== 'string' || typeof order.to !== 'string' || !Number.isInteger(order.n) || order.n < 1 || order.n > rails.maxReinforceMen) {
          return failInspect(ctx, `Reinforcement needs two locations and one to ${rails.maxReinforceMen} regiments.`, index)
        }
        if (order.from === order.to || !friendly(order.from) || !friendly(order.to)) {
          return failInspect(ctx, 'Reinforcement needs distinct friendly endpoints.', index)
        }
        if (!supplied(order.from) || !supplied(order.to)) {
          return failInspect(ctx, 'Both reinforcement endpoints must be supplied.', index)
        }
        path = routePath(supplyState, side, order.from, order.to)
        if (!path) return failInspect(ctx, 'No friendly open rail path joins those sites.', index)
        if (order.n > ctx.board[order.from].regiments - 1) return failInspect(ctx, 'Reinforcement must leave one regiment behind.', index)
        ctx.board[order.from].regiments -= order.n
        ctx.board[order.to].regiments += order.n
        loadCargo = 'troops'
      } else if (['fortify', 'works'].includes(type)) {
        if (typeof order.to !== 'string' || !friendly(order.to)) return failInspect(ctx, 'Construction must target a friendly province.', index)
        if (!supplied(order.to)) return failInspect(ctx, 'Construction needs a supplied site.', index)
        const tile = ctx.board[order.to]
        if (type === 'fortify') {
          if (tile.structures.includes('fort')) return failInspect(ctx, 'That province already has a fort.', index)
          tile.structures.push('fort')
        } else {
          if (!['farmland', 'mine'].includes(PROVINCE_BY_ID[order.to].terrain)) return failInspect(ctx, 'Works can be built only on farmland or a mine.', index)
          if (tile.structures.includes('works')) return failInspect(ctx, 'That province already has Works.', index)
          tile.structures.push('works')
        }
        path = supply.paths[order.to] ?? [order.to]
        loadCargo = 'steel'
      } else if (type === 'loop') {
        const cap = CAPITAL[side]
        if (sideState.morale < 0) return failInspect(ctx, 'Invalid morale.', index)
        if (ctx.board[cap].structures.includes('loop')) return failInspect(ctx, 'The capital already has a Loop.', index)
        ctx.board[cap].structures.push('loop')
        path = [cap]
        loadCargo = 'steel'
      } else if (type === 'bread') {
        path = [CAPITAL[side]]; loadCargo = 'grain'; ctx._bread = true
      } else if (type === 'requisition') {
        path = []; loadCargo = null; ctx._requisition = true
      } else if (type === 'spur') {
        if (season?.fordFrozen) return failInspect(ctx, 'The ford is frozen open; Spur cannot be built.', index)
        if (ctx._spur) return failInspect(ctx, 'This power already has a private spur.', index)
        const endpoints = FORD_ENDPOINTS.filter(supplied)
        if (!endpoints.length) return failInspect(ctx, 'At least one Ford endpoint must be supplied.', index)
        ctx._spur = true
        ctx.routes = routesFor({ ...state, [side]: { ...sideState, spur: true } }, side)
        const paths = supplyFor({ ...state, [side]: { ...sideState, spur: true }, provinces: ctx.board }, side).paths
        const nearest = endpoints.sort((a, b) =>
          (paths[a]?.length ?? 999) - (paths[b]?.length ?? 999) ||
          provinces.findIndex((p) => p.id === a) - provinces.findIndex((p) => p.id === b)
        )[0]
        path = paths[nearest] ?? [CAPITAL[side]]
        loadCargo = 'steel'
      } else if (type === 'tradeGrain' || type === 'tradeSteel') {
        if (season?.portFrozen) return failInspect(ctx, 'The port is frozen; trade is closed.', index)
        if (!friendly(PORT_ID) || !supplied(PORT_ID)) {
          return failInspect(ctx, `Trade requires an owned, supplied ${PROVINCE_BY_ID[PORT_ID]?.name ?? 'port'}.`, index)
        }
        path = supply.paths[PORT_ID] ?? [CAPITAL[side], PORT_ID]
        loadCargo = type === 'tradeGrain' ? 'grain' : 'steel'
        returnCargo = type === 'tradeGrain' ? 'steel' : 'grain'
      }

      for (const good of GOOD_KEYS) {
        const amount = cost[good] ?? 0
        ctx[good] -= amount; ctx._goodsSpent[good] += amount
      }
      if (type === 'requisition') { ctx.shells += homeFront.reqShells; ctx._goodsGained.shells += homeFront.reqShells }
      if (type === 'tradeGrain') { ctx.steel += economy.tradeGrainGain; ctx._goodsGained.steel += economy.tradeGrainGain }
      if (type === 'tradeSteel') { ctx.grain += economy.tradeSteelGain; ctx._goodsGained.grain += economy.tradeSteelGain }
      ctx.slots -= def.slots
      if (!siteBuild && !['march', 'assault', 'reinforce'].includes(type)) ctx._used.add(type)
      if (type === 'fortify' || type === 'works') ctx._used.add(`${type}:${order.to}`)
      if (type === 'bread') ctx._used.add('bread')
      if (path === null) path = [CAPITAL[side]]
      ctx.loads.push({ side, index, order: clone(order), cargo: loadCargo, path: [...path], returnCargo, cut })
      ctx._accepted.push(clone(order))
      ctx._drafted.push(type)
    }
    ctx.morale = clamp(sideState.morale + Number(ctx._bread) - homeFront.reqMoraleLoss * Number(ctx._requisition), 0, CAPS.morale)
    return ctx
  }

  function inspect(state, side, orders) {
    const result = inspectInternal(state, side, orders)
    return {
      ok: result.ok, reason: result.reason, failedAt: result.failedAt,
      grain: result.grain, steel: result.steel, shells: result.shells, slots: result.slots, morale: result.morale,
      board: result.board, routes: result.routes, loads: result.loads
    }
  }

  // Bugfix #1: generate candidates from inspected.board (post-reinforce / post-spur projection), not state.provinces.
  function legal(state, side, draft = []) {
    if (!validSide(side) || !Array.isArray(draft)) return []
    const inspected = inspectInternal(state, side, draft)
    if (!inspected.ok) return []
    const sideBoard = inspected.board
    const candidates = []
    for (const type of Object.keys(COST_TABLE)) {
      if (['march', 'assault', 'reinforce'].includes(type)) {
        for (const from of provinces) for (const to of provinces) {
          if (from.id === to.id) continue
          if (type !== 'reinforce' && sideBoard[from.id]?.owner === side && sideBoard[to.id]?.owner !== side && edgeBetween(from.id, to.id)) {
            const max = Math.max(1, sideBoard[from.id].regiments - 1)
            for (let n = 1; n <= max; n++) candidates.push({ type, from: from.id, to: to.id, n })
          } else if (type === 'reinforce' && sideBoard[from.id]?.owner === side && sideBoard[to.id]?.owner === side) {
            const max = Math.min(rails.maxReinforceMen, Math.max(1, sideBoard[from.id].regiments - 1))
            for (let n = 1; n <= max; n++) candidates.push({ type, from: from.id, to: to.id, n })
          }
        }
      } else if (['fortify', 'works'].includes(type)) {
        for (const p of provinces) if (sideBoard[p.id]?.owner === side) candidates.push({ type, to: p.id })
      } else if (['bread', 'requisition', 'loop', 'spur', 'tradeGrain', 'tradeSteel'].includes(type)) {
        candidates.push({ type })
      }
    }
    return candidates.filter((order) => inspectInternal(state, side, [...draft, order]).ok)
  }

  function describeOrder(state, side, order, draft = []) {
    const def = isPlainObject(order) ? ORDER_DEFS[order.type] : null
    const checked = inspectInternal(state, side, [...(Array.isArray(draft) ? draft : []), order])
    const effectText = def ? def.effect(state, side, order) : 'Unknown order.'
    return {
      label: def?.label ?? 'Unknown order',
      cost: def ? { ...COST_TABLE[order.type] } : {},
      slots: def?.slots ?? 0,
      cargo: def?.cargo ?? null,
      effect: effectText,
      ok: checked.ok,
      reason: checked.reason
    }
  }

  function grossFor(state, side) {
    const supply = supplyFor(state, side)
    const total = { grain: 0, steel: 0, shells: 0 }
    for (const id of supply.supplied) for (const good of GOOD_KEYS) total[good] += provinceIncome(state, id, { [side]: supply })[good]
    return total
  }

  function describeTurn(state, side) {
    if (!validSide(side)) {
      return { season: null, nextSeason: null, capacity: 0, gross: { grain: 0, steel: 0, shells: 0 }, resolveBonus: 0, draftCount: 0, help: [], objective: '' }
    }
    const season = getSeason(state.turn), nextSeason = getSeason(state.turn + 1), supply = supplyFor(state, side)
    const morale = state[side].morale
    const capacity = computeSlots(side, state.provinces, supply.supplied, morale)
    const seasonSummary = SEASON_DEFS.map((s) => `${s.label} ${s.first}–${s.last}`).join('; ')
    const help = [
      `Stocks cap at ${CAPS.grain} Grain, ${CAPS.steel} Steel, and ${CAPS.shells} Shells; morale caps at ${CAPS.morale}.`,
      'Prestige ties break by owned provinces, then morale, then draw.',
      `Seasons: ${seasonSummary}.`,
      `Combat: neutral guard ${combat.neutralDefense}; morale −${homeFront.combatMod} at 0–${homeFront.lowAt} or +${homeFront.combatMod} at ${homeFront.highAt}–${CAPS.morale}; cut origin −${combat.cutPenalty}; cut target −${combat.cutPenalty}; open river crossing −${combat.riverPenalty}; fort +${combat.fortBonus}; Assault barrage +${combat.assaultBarrage}.`,
      `Bread adds one lamp and seasonal prestige; missed bread costs the seasonal miss; Requisition adds ${homeFront.reqShells} Shells and costs ${homeFront.reqMoraleLoss} lamps.`,
      'East locks its orders first. You see the first order. The rest open when you dispatch. Both sides fight together. A forecast assumes no further East orders.',
      `${clock.capitalWinsImmediately ? 'Capital capture wins immediately; ' : ''}${clock.territoryWin} provinces wins by territory; otherwise turn ${clock.maxTurns} is an armistice.`
    ]
    if (combat.portNavalSupport > 0) help.push(`River Monitor: holding supplied ${PROVINCE_BY_ID[PORT_ID]?.name ?? 'port'} pre-freeze adds +${combat.portNavalSupport} on open river attacks.`)
    if (combat.winterCutAttrition > 0) help.push(`Deep Freeze pockets lose ${combat.winterCutAttrition} regiment per dawn (minimum 1 garrison).`)
    if (!rails.loopEnabled) help.push('Capital Loop is disabled; train slots come solely from holding both central hubs.')
    if (homeFront.moraleFiveExtraSlot || homeFront.moraleZeroMinusSlot) {
      help.push(`Total War lamps: ${CAPS.morale} lamps adds +1 departure; 0 lamps cuts −1 departure (min 1, max ${Math.min(rails.maxSlots, CAPS.slots)}).`)
    }
    return {
      season, nextSeason, capacity, gross: grossFor(state, side),
      resolveBonus: resolveBonus(morale), draftCount: draftFor(morale), help,
      objective: `Connect holdings, keep ${PROVINCE_BY_ID[CAPITAL[side]]?.name ?? CAPITAL[side]} lit, and win by ${clock.capitalWinsImmediately ? 'capital, ' : ''}territory (${clock.territoryWin}/${provinces.length}), or armistice (T${clock.maxTurns}).`
    }
  }

  function describeProvince(state, side, id, draft = []) {
    const base = PROVINCE_BY_ID[id], inspected = inspectInternal(state, side, draft)
    if (!base || !state.provinces[id]) {
      return { name: '', owner: null, regiments: 0, structures: [], income: { grain: 0, steel: 0, shells: 0 }, supplied: false, actions: [] }
    }
    if (!validSide(side) || !state[side]) {
      return { name: base.name, owner: state.provinces[id].owner, regiments: state.provinces[id].regiments, structures: [...state.provinces[id].structures], income: getProvinceIncome(state, id), supplied: false, actions: [] }
    }
    const tile = inspected.board[id] ?? state.provinces[id]
    const projected = { ...state, provinces: inspected.board, [side]: { ...state[side], spur: inspected._spur || state[side].spur } }
    const supply = supplyFor(projected, side), actions = [], own = tile.owner === side
    const add = (order) => actions.push({ order, ...describeOrder(state, side, order, draft) })
    if (own) {
      const adjacent = edges.filter((e) => e.from === id || e.to === id).map((e) => e.from === id ? e.to : e.from)
      for (const target of adjacent) {
        const other = inspected.board[target]
        if (other.owner !== side) {
          const n = Math.max(1, tile.regiments - 1)
          add({ type: 'march', from: id, to: target, n })
          add({ type: 'assault', from: id, to: target, n })
        }
      }
      for (const target of provinces) {
        if (target.id !== id && inspected.board[target.id].owner === side) {
          add({ type: 'reinforce', from: id, to: target.id, n: Math.min(rails.maxReinforceMen, Math.max(1, tile.regiments - 1)) })
        }
      }
      if (id === CAPITAL[side]) {
        add({ type: 'bread' })
        if (rails.loopEnabled) add({ type: 'loop' })
        add({ type: 'requisition' })
      }
      if (FORD_ENDPOINTS.includes(id)) add({ type: 'spur' })
      if (id === PORT_ID) { add({ type: 'tradeGrain' }); add({ type: 'tradeSteel' }) }
      if (['farmland', 'mine'].includes(base.terrain)) add({ type: 'works', to: id })
      add({ type: 'fortify', to: id })
    }
    return {
      name: base.name, owner: tile.owner, regiments: tile.regiments,
      structures: [...tile.structures], income: provinceIncome(projected, id, { [side]: supply }),
      supplied: supply.supplied.includes(id), actions
    }
  }

  function navalSupportFor(state, side, board, supply, route) {
    if (!combat.portNavalSupport || !route?.river || route.mode === 'ice') return 0
    const season = getSeason(state.turn)
    if (season?.portFrozen) return 0
    return board[PORT_ID]?.owner === side && supply[side]?.supplied?.includes(PORT_ID) ? combat.portNavalSupport : 0
  }

  function battlePower(n, morale, cutOrigin, riverPenalty, barrage, navalBonus = 0) {
    return Math.max(0, n + resolveBonus(morale) - Number(cutOrigin) * combat.cutPenalty - riverPenalty + barrage + navalBonus)
  }
  function defencePower(tile, morale, cutTarget, neutral = false) {
    if (neutral) return combat.neutralDefense
    return Math.max(0, tile.regiments + resolveBonus(morale) - Number(cutTarget) * combat.cutPenalty + Number(tile.structures.includes('fort')) * combat.fortBonus)
  }

  function battleFor(state, side, index, order, ctx, board, openingSupply, enemyColumns = []) {
    const { from, to, n, type } = order
    const target = board[to], origin = board[from], ownSide = state[side]
    const route = routeEntry({ ...state, [side]: { ...state[side], spur: Boolean(state[side].spur || ctx._spur) } }, side, from, to)
    const booked = ctx._columnMeta.find((m) => m.index === index)
    const cutOrigin = booked?.cutOrigin ?? !openingSupply[side].supplied.includes(from)
    const targetOwner = target.owner
    const targetCut = validSide(targetOwner) && !openingSupply[targetOwner].supplied.includes(to)
    const neutral = targetOwner === null
    const barrage = type === 'assault' ? combat.assaultBarrage : 0
    const riverPenalty = booked?.riverPenalty ?? route?.riverPenalty ?? 0
    const navalBonus = navalSupportFor(state, side, board, openingSupply, route)
    const A = battlePower(n, ownSide.morale, cutOrigin, riverPenalty, barrage, navalBonus)
    const enemy = enemyColumns.find((c) => c.order.from === to && c.order.to === from)
    const raceEnemy = neutral ? enemyColumns.find((c) => c.order.to === to && c.side !== side) : null
    const opposingA = enemy?.A ?? raceEnemy?.A ?? null
    const D = defencePower(target, targetOwner ? state[targetOwner].morale : homeFront.moraleStart, targetCut, neutral)
    let result = 'repelled', captured = false, attackerLoss = 0, defenderLoss = 0, occupiers = 0, returned = 0, surrendered = 0
    if (enemy) {
      // Bugfix #2: pass boolean neutral=false (4th arg) to defencePower instead of riverPenalty.
      const originD = defencePower(origin, state[side].morale, !openingSupply[side].supplied.includes(from), false)
      if (A > D + enemy.A) {
        captured = true; result = 'capture'; occupiers = Math.max(1, n - 1); attackerLoss = n - occupiers; defenderLoss = target.regiments
      } else if (enemy.A > originD + A) {
        result = 'repelled'; attackerLoss = 1; surrendered = Math.max(0, n - 1)
      } else {
        result = 'intercept'; attackerLoss = 1; returned = Math.max(0, n - 1)
      }
    } else if (raceEnemy) {
      const strongest = Math.max(A, raceEnemy.A), bothBeat = strongest > D && strongest > Math.min(A, raceEnemy.A)
      if (bothBeat && A > raceEnemy.A) {
        captured = true; result = 'capture'; occupiers = Math.max(1, n - 1); defenderLoss = target.regiments; attackerLoss = n - occupiers
      } else {
        result = 'repelled'; attackerLoss = 1; returned = Math.max(0, n - 1)
      }
    } else if (A > D) {
      captured = true; result = 'capture'; occupiers = Math.max(1, n - 1); attackerLoss = n - occupiers; defenderLoss = target.regiments
    } else {
      attackerLoss = 1; returned = Math.max(0, n - 1)
    }
    // Bugfix #3: on a neutral race tie (or when neither beats D), ownerAfter stays neutral (null).
    const rivalWinsRace = Boolean(raceEnemy && raceEnemy.A > D && raceEnemy.A > A)
    const ownerAfter = captured ? side : rivalWinsRace ? raceEnemy.side : targetOwner
    return {
      side, index, from, to, kind: enemy ? 'intercept' : raceEnemy ? 'race' : 'single', n,
      resting: target.regiments, attackMorale: ownSide.morale, defenceMorale: targetOwner ? state[targetOwner].morale : 0,
      cutOrigin: Number(cutOrigin), cutTarget: Number(targetCut), riverPenalty, barrage,
      fort: Number(target.structures.includes('fort')), A, D, opposingA, result, ownerAfter,
      occupiers, returned, surrendered, attackerLoss: attackerLoss + surrendered, defenderLoss
    }
  }

  function makeTurn(state, westOrders, eastOrders, wctx, ectx) {
    const contexts = { west: wctx, east: ectx }, ordersBySide = { west: westOrders, east: eastOrders }
    const opening = getSupplyStatus(state)
    const board = emptyBoard(state), sideData = { west: clone(state.west), east: clone(state.east) }
    const loads = [...wctx.loads, ...ectx.loads]
    for (const side of SIDES) {
      const ctx = contexts[side]
      for (const good of GOOD_KEYS) sideData[side][good] = ctx[good]
      // Bugfix #5: propagate private spur directly from ctx._spur || state[side].spur.
      sideData[side].spur = Boolean(ctx._spur || state[side].spur)
    }
    // Merge disjoint troop reservations and construction deltas cleanly onto the base board.
    for (const p of provinces) {
      const id = p.id, base = state.provinces[id], chosen = clone(base)
      for (const side of SIDES) {
        const ctxTile = contexts[side].board[id]
        if (base.owner === side || ctxTile.owner === side) {
          chosen.regiments += ctxTile.regiments - base.regiments
          chosen.structures = [...new Set([...chosen.structures, ...ctxTile.structures.filter((s) => !base.structures.includes(s))])]
        }
      }
      board[id] = chosen
    }
    const preBattleSupply = getSupplyStatus({ ...state, ...sideData, provinces: board })
    const columns = []
    for (const side of SIDES) for (const load of contexts[side].loads) {
      const o = load.order
      if (o.type !== 'march' && o.type !== 'assault') continue
      const route = routeEntry({ ...state, [side]: { ...state[side], spur: sideData[side].spur } }, side, o.from, o.to)
      const booked = contexts[side]._columnMeta.find((m) => m.index === load.index)
      const cutOrigin = booked?.cutOrigin ?? !opening[side].supplied.includes(o.from)
      const riverPenalty = booked?.riverPenalty ?? route?.riverPenalty ?? 0
      const barrage = o.type === 'assault' ? combat.assaultBarrage : 0
      const navalBonus = navalSupportFor(state, side, board, preBattleSupply, route)
      columns.push({ side, index: load.index, order: o, A: battlePower(o.n, state[side].morale, cutOrigin, riverPenalty, barrage, navalBonus) })
    }
    const battles = []
    for (const col of columns) {
      const oppCols = columns.filter((x) => x.side !== col.side)
      battles.push(battleFor(state, col.side, col.index, col.order, contexts[col.side], board, preBattleSupply, oppCols))
    }
    battles.sort((a, b) => SIDES.indexOf(a.side) - SIDES.indexOf(b.side) || a.index - b.index)

    for (const b of battles) if (b.result === 'capture') { board[b.to].owner = b.side; board[b.to].regiments = b.occupiers }
    for (const b of battles) if (b.result !== 'capture') {
      if (board[b.from].owner === b.side) board[b.from].regiments += b.returned
      else {
        const lost = b.returned
        if (lost > 0) { b.surrendered += lost; b.attackerLoss += lost; b.returned = 0 }
      }
    }

    const duskSupply = getSupplyStatus({ ...state, provinces: board, west: sideData.west, east: sideData.east })
    const season = getSeason(state.turn)
    const bombarded = {
      west: battles.some((b) => b.side === 'east' && b.to === CAPITAL.west && b.barrage > 0),
      east: battles.some((b) => b.side === 'west' && b.to === CAPITAL.east && b.barrage > 0)
    }
    const ledgers = {}
    const events = []
    const addEvent = (kind, side, id, index, text, points = 0) => events.push({ kind, side, id, index, text, points })
    for (const side of SIDES) for (const [index, order] of ordersBySide[side].entries()) {
      const id = order.to ?? order.from ?? (order.type === 'bread' || order.type === 'loop' ? CAPITAL[side] : null)
      addEvent('order', side, id, index, `${ORDER_DEFS[order.type].label} ordered.`)
    }
    for (const side of SIDES) {
      for (const id of opening[side].cut) if (duskSupply[side].supplied.includes(id)) addEvent('restore', side, id, null, `${PROVINCE_BY_ID[id].name} reconnected to supply.`)
      for (const id of duskSupply[side].cut) if (opening[side].supplied.includes(id)) addEvent('cut', side, id, null, `${PROVINCE_BY_ID[id].name} was cut off.`)
    }
    for (const side of SIDES) {
      const sd = sideData[side], prev = state[side], ownCount = provinces.filter((p) => board[p.id].owner === side).length
      const suppliedCount = duskSupply[side].supplied.length
      const bread = ordersBySide[side].some((o) => o.type === 'bread')
      const req = ordersBySide[side].some((o) => o.type === 'requisition')
      const moraleAfter = clamp(
        prev.morale + (bread ? 1 : -(season?.miss ?? 0)) - homeFront.reqMoraleLoss * Number(req) - homeFront.bombardMoraleLoss * Number(bombarded[side]),
        0, CAPS.morale
      )
      const landPoints = Math.max(0, suppliedCount - clock.prestigeBaseOffset)
      const breadPoints = bread ? (season?.breadPoints ?? 0) : 0
      const scoreBefore = prev.score, scoreAfter = scoreBefore + landPoints + breadPoints
      sd.morale = moraleAfter; sd.score = scoreAfter
      addEvent('home', side, CAPITAL[side], null, `${PROVINCE_BY_ID[CAPITAL[side]].name}: morale ${prev.morale} to ${moraleAfter}.`)
      if (landPoints || breadPoints) addEvent('prestige', side, null, null, `${landPoints} connected territory and ${breadPoints} bread prestige.`, landPoints + breadPoints)
      const capName = PROVINCE_BY_ID[CAPITAL[side]].name
      const dispatch = req
        ? `${capName} requisitioned ${homeFront.reqShells} shells.`
        : bombarded[side]
          ? `${capName} came under bombardment.`
          : moraleAfter >= homeFront.highAt && prev.morale < homeFront.highAt
            ? `${capName} welcomed volunteers.`
            : moraleAfter <= homeFront.lowAt && prev.morale > homeFront.lowAt
              ? `${capName} fell quiet.`
              : bread
                ? `${capName} was fed.`
                : 'The city missed bread.'
      const spent = { grain: 0, steel: 0, shells: 0 }, gained = { grain: 0, steel: 0, shells: 0 }
      for (const o of ordersBySide[side]) {
        for (const good of GOOD_KEYS) spent[good] += COST_TABLE[o.type][good] ?? 0
        if (o.type === 'requisition') gained.shells += homeFront.reqShells
        if (o.type === 'tradeGrain') gained.steel += economy.tradeGrainGain
        if (o.type === 'tradeSteel') gained.grain += economy.tradeSteelGain
      }
      ledgers[side] = {
        before: { grain: prev.grain, steel: prev.steel, shells: prev.shells }, spent, gained,
        gross: { grain: 0, steel: 0, shells: 0 }, waste: { grain: 0, steel: 0, shells: 0 },
        after: { grain: sd.grain, steel: sd.steel, shells: sd.shells },
        moraleBefore: prev.morale, moraleAfter, bombarded: bombarded[side], drafted: 0,
        slotsBefore: prev.slots, slotsAfter: prev.slots, owned: ownCount, supplied: suppliedCount,
        landPoints, breadPoints, scoreBefore, scoreAfter, dispatch
      }
    }
    for (const b of battles) addEvent(b.result === 'capture' ? 'capture' : 'battle', b.side, b.to, b.index, `${PROVINCE_BY_ID[b.to].name}: ${b.result}.`)

    let winner = null, victory = null
    const capitalFalls = { west: board[CAPITAL.west].owner !== 'west', east: board[CAPITAL.east].owner !== 'east' }
    if (clock.capitalWinsImmediately && (capitalFalls.west || capitalFalls.east)) {
      victory = 'capital'
      winner = capitalFalls.west && capitalFalls.east ? compareSides(sideData, board) : capitalFalls.west ? 'east' : 'west'
    } else if (provinces.filter((p) => board[p.id].owner === 'west').length >= clock.territoryWin) {
      winner = 'west'; victory = 'territory'
    } else if (provinces.filter((p) => board[p.id].owner === 'east').length >= clock.territoryWin) {
      winner = 'east'; victory = 'territory'
    } else if (state.turn === state.maxTurns) {
      winner = compareSides(sideData, board); victory = 'armistice'
    }
    const terminal = Boolean(winner)
    if (terminal) {
      for (const side of SIDES) ledgers[side].dispatch = `${PROVINCE_BY_ID[CAPITAL[side]].name} ends with ${sideData[side].morale} lamps lit.`
      addEvent('victory', winner === 'draw' ? null : winner, null, null, `${victory} victory: ${winner}.`)
    }
    const turnReceipt = { turn: state.turn, west: clone(westOrders), east: clone(eastOrders), loads, battles, dusk: duskSupply, dawn: null, ledger: ledgers, events }
    if (terminal) {
      for (const side of SIDES) {
        ledgers[side].gross = { grain: 0, steel: 0, shells: 0 }
        ledgers[side].waste = { grain: 0, steel: 0, shells: 0 }
        ledgers[side].drafted = 0
        ledgers[side].slotsAfter = sideData[side].slots
      }
      return { ...state, ...sideData, provinces: board, winner, victory, events, history: [...state.history, turnReceipt] }
    }

    const nextTurn = state.turn + 1
    const dawnSeason = getSeason(nextTurn)
    const dawnState = { ...state, turn: nextTurn, provinces: board, ...sideData }
    const dawn = getSupplyStatus(dawnState)
    for (const side of SIDES) {
      // Bugfix #7: emit restore event for provinces reconnected at dawn (e.g., T7 -> T8 winter ice).
      for (const id of duskSupply[side].cut) {
        if (dawn[side].supplied.includes(id)) {
          addEvent('restore', side, id, null, `${PROVINCE_BY_ID[id].name} reconnected over winter ice.`)
        }
      }
      if (combat.winterCutAttrition > 0 && dawnSeason?.fordFrozen) {
        for (const id of dawn[side].cut) {
          if (id === CAPITAL[side]) continue
          const loss = Math.min(board[id].regiments - 1, combat.winterCutAttrition)
          if (loss > 0) {
            board[id].regiments -= loss
            addEvent('cut', side, id, null, `${PROVINCE_BY_ID[id].name} lost ${loss} regiment${loss === 1 ? '' : 's'} to winter isolation.`)
          }
        }
      }
      const sd = sideData[side], gross = { grain: 0, steel: 0, shells: 0 }
      for (const id of dawn[side].supplied) for (const good of GOOD_KEYS) gross[good] += provinceIncome(dawnState, id, dawn)[good]
      const waste = { grain: 0, steel: 0, shells: 0 }
      for (const good of GOOD_KEYS) {
        const raw = sd[good] + gross[good]
        waste[good] = Math.max(0, raw - CAPS[good])
        sd[good] = Math.min(CAPS[good], raw)
      }
      const drafted = draftFor(sd.morale)
      board[CAPITAL[side]].regiments += drafted
      const slotsAfter = computeSlots(side, board, dawn[side].supplied, sd.morale)
      sd.slots = slotsAfter
      ledgers[side].gross = gross; ledgers[side].waste = waste
      ledgers[side].after = { grain: sd.grain, steel: sd.steel, shells: sd.shells }
      ledgers[side].drafted = drafted; ledgers[side].slotsAfter = slotsAfter
      if (drafted) addEvent('draft', side, CAPITAL[side], null, `${drafted} volunteer${drafted === 1 ? '' : 's'} joined at dawn.`)
      addEvent('income', side, null, null, `Dawn income: ${gross.grain} Grain, ${gross.steel} Steel, ${gross.shells} Shells.`)
    }
    if (season?.id !== dawnSeason?.id) addEvent('season', null, null, null, `${dawnSeason.label} begins.`)
    turnReceipt.dawn = dawn
    turnReceipt.events = events
    return { ...state, ...sideData, turn: nextTurn, provinces: board, winner: null, victory: null, events, history: [...state.history, turnReceipt] }
  }

  function compareSides(sides, board) {
    const rank = (side) => [sides[side].score, provinces.filter((p) => board[p.id].owner === side).length, sides[side].morale]
    const a = rank('west'), b = rank('east')
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i] ? 'west' : 'east'
    return 'draw'
  }

  function preview(state, westOrders, eastOrders) {
    if (state?.winner || state?.turn > state?.maxTurns) return { ok: true, reason: '', next: state }
    const w = inspectInternal(state, 'west', westOrders), e = inspectInternal(state, 'east', eastOrders)
    if (!w.ok) return { ok: false, reason: `West: ${w.reason}`, next: state }
    if (!e.ok) return { ok: false, reason: `East: ${e.reason}`, next: state }
    return { ok: true, reason: '', next: makeTurn(state, clone(westOrders), clone(eastOrders), w, e) }
  }
  const resolve = (state, westOrders = [], eastOrders = []) => preview(state, westOrders, eastOrders).next

  function forecastCombat(state, side, order, draftOrders = [], enemyOrders) {
    const exact = arguments.length >= 5
    if (!validSide(side) || !Array.isArray(draftOrders) || (enemyOrders !== undefined && !Array.isArray(enemyOrders)) || !order || !['march', 'assault'].includes(order.type)) {
      return { ok: false, reason: 'A valid side, order queues, and one March or Assault are required.', battle: null, exact }
    }
    const mine = [...draftOrders, clone(order)]
    const theirs = enemyOrders ?? []
    const west = side === 'west' ? mine : theirs, east = side === 'east' ? mine : theirs
    const result = preview(state, west, east)
    if (!result.ok) return { ok: false, reason: result.reason, battle: null, exact }
    const battle = result.next.history.at(-1)?.battles.find((b) => b.side === side && b.index === mine.length - 1) ?? null
    return { ok: Boolean(battle), reason: battle ? '' : 'No matching battle was resolved.', battle, exact }
  }

  function projectPublicPlan(state, side, rivalOrders) {
    const mode = config.telegraph?.mode ?? 'lead_train'
    if (mode === 'full_open') {
      const publicOrders = Array.isArray(rivalOrders) ? clone(rivalOrders) : []
      return { mode, publicOrders, sealedSlots: 0, holds: publicOrders.length === 0, forecastStatus: 'exact' }
    }
    if (mode === 'hidden') {
      return {
        mode, publicOrders: [], sealedSlots: Math.max(0, state?.[side]?.slots ?? 0),
        holds: !Array.isArray(rivalOrders) || rivalOrders.length === 0, forecastStatus: 'hidden'
      }
    }
    const publicOrders = Array.isArray(rivalOrders) ? rivalOrders.slice(0, 1).map((o) => clone(o)) : []
    const usedPublicSlots = publicOrders.reduce((n, o) => n + (ORDER_DEFS[o.type]?.slots ?? 1), 0)
    const holds = !Array.isArray(rivalOrders) || rivalOrders.length === 0
    const forecastStatus = holds ? 'holds' : (publicOrders[0] && ['march', 'assault'].includes(publicOrders[0].type)) ? 'lead_train' : 'first_order'
    return { mode: 'lead_train', publicOrders, sealedSlots: Math.max(0, (state?.[side]?.slots ?? 0) - usedPublicSlots), holds, forecastStatus }
  }

  return {
    config, CAPS, SEASON_DEFS, COST_TABLE, ORDER_DEFS, WIN_TERRITORY: clock.territoryWin,
    createGame, getSeason, getRoutes, getSupplyStatus, getProvinceIncome,
    legal, inspect, describeOrder, describeTurn, describeProvince,
    forecastCombat, projectPublicPlan, preview, resolve
  }
}

export const ACTIVE_CONFIG = resolveActiveConfig()
const defaultEngine = createEngine(ACTIVE_CONFIG)

export const {
  config, CAPS, SEASON_DEFS, COST_TABLE, ORDER_DEFS, WIN_TERRITORY,
  createGame, getSeason, getRoutes, getSupplyStatus, getProvinceIncome,
  legal, inspect, describeOrder, describeTurn, describeProvince,
  forecastCombat, projectPublicPlan, preview, resolve
} = defaultEngine
