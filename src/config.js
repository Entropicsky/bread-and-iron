import { configDefaults, edges, provinces } from './layout.js'

const isPlainObject = (v) =>
  v !== null &&
  typeof v === 'object' &&
  !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)

function deepClone(value) {
  if (Array.isArray(value)) return value.map(deepClone)
  if (isPlainObject(value)) {
    const out = {}
    for (const key of Object.keys(value)) out[key] = deepClone(value[key])
    return out
  }
  return value
}

export function mergeConfig(overrides = {}) {
  const base = deepClone(DEFAULT_CONFIG)
  if (!isPlainObject(overrides)) return base
  const mergeInto = (target, patch) => {
    for (const key of Object.keys(patch)) {
      const val = patch[key]
      if (val === undefined) continue
      if (isPlainObject(val) && isPlainObject(target[key])) {
        mergeInto(target[key], val)
      } else {
        target[key] = deepClone(val)
      }
    }
    return target
  }
  return mergeInto(base, overrides)
}

export const DEFAULT_CONFIG = {
  id: 'baseline',
  label: 'Danube 1887 Baseline',
  map: {
    provinces,
    edges,
    ...configDefaults.map
  },
  clock: { ...configDefaults.clock },
  rails: {
    startingSlots: 2,
    maxSlots: 4,
    loopEnabled: true,
    loopExtraSlot: 1,
    hubPairExtraSlot: 1,
    ...configDefaults.rails,
    spurPrivate: true
  },
  telegraph: { ...configDefaults.telegraph },
  economy: {
    caps: { grain: 8, steel: 6, shells: 6, morale: 5, slots: 4 },
    starting: {
      west: { ...configDefaults.economy.starting.west },
      east: { ...configDefaults.economy.starting.east }
    },
    costs: {
      march: {},
      assault: { shells: 2 },
      reinforce: {},
      bread: { grain: 2 },
      requisition: {},
      fortify: { steel: 2 },
      works: { steel: 3 },
      loop: { steel: 3 },
      spur: { steel: 2 },
      tradeGrain: { grain: 2 },
      tradeSteel: { steel: 1 }
    },
    nativeIncome: configDefaults.economy.nativeIncome,
    worksShellYield: 1,
    tradeGrainGain: 1,
    tradeSteelGain: 2
  },
  combat: {
    assaultBarrage: 2,
    fortBonus: 1,
    riverPenalty: 1,
    cutPenalty: 1,
    neutralDefense: 1,
    portNavalSupport: 0,
    winterCutAttrition: 0
  },
  homeFront: {
    moraleStart: 3,
    highAt: 4,
    lowAt: 1,
    combatMod: 1,
    draftByMorale: [0, 0, 1, 1, 2, 2],
    reqShells: 2,
    reqMoraleMin: 2,
    reqMoraleLoss: 2,
    bombardMoraleLoss: 1,
    moraleFiveExtraSlot: false,
    moraleZeroMinusSlot: false,
    seasons: [
      { id: 'autumn', label: 'Autumn Campaign', first: 1, last: 3, t: 0, miss: 1, breadPoints: 1, fordFrozen: false, portFrozen: false },
      { id: 'frost', label: 'First Frost', first: 4, last: 7, t: 0.55, miss: 2, breadPoints: 1, fordFrozen: false, portFrozen: false },
      { id: 'freeze', label: 'Deep Freeze', first: 8, last: 10, t: 1, miss: 2, breadPoints: 2, fordFrozen: true, portFrozen: true }
    ]
  }
}

export const PRESETS = {
  baseline: {},
  legacy_reinforce3: {
    id: 'legacy_reinforce3',
    label: 'Legacy 3-Regiment Trains',
    rails: { maxReinforceMen: 3 }
  },
  razor_rails: {
    id: 'razor_rails',
    label: 'Razor-Scarce Rails (No Capital Loop)',
    rails: { loopEnabled: false, loopExtraSlot: 0 }
  },
  siege_ironclad: {
    id: 'siege_ironclad',
    label: 'Heavy Forts & Siege Guns',
    combat: { fortBonus: 2, assaultBarrage: 3 }
  },
  naval_danube: {
    id: 'naval_danube',
    label: 'SMS Maros River Monitor (+1 River Fire)',
    combat: { portNavalSupport: 1 }
  },
  brutal_winter: {
    id: 'brutal_winter',
    label: 'Brutal Deep Freeze Pockets',
    combat: { winterCutAttrition: 1 }
  },
  total_war_lamps: {
    id: 'total_war_lamps',
    label: 'Total War Living Cities (5 Lamps = +1 Train)',
    homeFront: { moraleFiveExtraSlot: true, moraleZeroMinusSlot: true }
  },
  blitz_8turn: {
    id: 'blitz_8turn',
    label: '8-Turn Blitz Campaign (10/16 Wins)',
    clock: { maxTurns: 8, territoryWin: 10 },
    homeFront: {
      seasons: [
        { id: 'autumn', label: 'Autumn Campaign', first: 1, last: 2, t: 0, miss: 1, breadPoints: 1, fordFrozen: false, portFrozen: false },
        { id: 'frost', label: 'First Frost', first: 3, last: 5, t: 0.55, miss: 2, breadPoints: 1, fordFrozen: false, portFrozen: false },
        { id: 'freeze', label: 'Deep Freeze', first: 6, last: 8, t: 1, miss: 2, breadPoints: 2, fordFrozen: true, portFrozen: true }
      ]
    }
  },
  danube_spicy: {
    id: 'danube_spicy',
    label: 'Danube Total War (Monitor + Winter + Lamps)',
    combat: { portNavalSupport: 1, winterCutAttrition: 1 },
    homeFront: { moraleFiveExtraSlot: true, moraleZeroMinusSlot: true }
  }
}

export function resolveActiveConfig() {
  const search = globalThis.location?.search
  if (typeof search === 'string' && search.length > 1) {
    try {
      const presetKey = new URLSearchParams(search).get('preset')
      if (presetKey && Object.prototype.hasOwnProperty.call(PRESETS, presetKey)) {
        return mergeConfig(PRESETS[presetKey])
      }
    } catch {
      // Ignore malformed query strings and fall back to baseline config.
    }
  }
  return mergeConfig({})
}
