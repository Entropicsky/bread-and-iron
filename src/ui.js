/* Bread & Iron — The Danube War Theater, 1887
 * Wave 3 · Pod W3-6: map-first war UI, contextual inspector, border forecasts, Danube Gazette.
 * Wave 4 · Pod W4-4: lead-train telegraph, un-occluded badges, kinetic battle slip, cold-start clarity.
 *
 * Leak guard: while a turn is being planned this module reads East's plan ONLY through vm.publicRival
 * (the public lead prefix). It never touches orders past publicOrders, never counts hidden orders and never
 * trusts vm.preview / vm.forecast (those may be built from the sealed plan). It re-derives every forecast
 * from the public prefix, so two different sealed tails render byte-identical markup.
 *
 * Single source of truth: this module imports ONLY ./layout.js (places) and ./rules.js (facts).
 * Every cost, cap, lock, forecast, season and help line is read from rules selectors
 * (describeOrder / describeTurn / describeProvince / forecastCombat / inspect / preview).
 * Nothing about the rules is typed in here.
 *
 * Plain ES module, no side effects on import. DOM work happens only inside createUI().
 * Pure HTML builders live at module level so Node can exercise them (see __internals).
 * Local art only (./art/*.jpg), inline SVG icons, no web fonts, no external URLs.
 */

import { provinces, edges } from './layout.js'
import * as RULES from './rules.js'
import {
  CAPS,
  SEASON_DEFS,
  COST_TABLE,
  ORDER_DEFS,
  getSeason,
  getRoutes,
  getSupplyStatus,
  describeOrder,
  describeTurn,
  describeProvince,
  forecastCombat,
  inspect,
  preview,
} from './rules.js'

/* ================================================================== data */

const SIDES = ['west', 'east']
const GOODS = ['grain', 'steel', 'shells']
const GOOD_NAME = { grain: 'Grain', steel: 'Steel', shells: 'Shells' }
const P = Object.fromEntries(provinces.map((p) => [p.id, p]))
const pname = (id) => P[id]?.name ?? String(id ?? '')
const TOTAL_PROVINCES = provinces.length
const CAPITAL = Object.fromEntries(provinces.filter((p) => p.terrain === 'capital').map((p) => [p.owner, p.id]))

const NEIGH = {}
for (const e of edges) {
  ;(NEIGH[e.from] ??= []).push(e.to)
  ;(NEIGH[e.to] ??= []).push(e.from)
}
const edgeOf = (a, b) => edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a)) || null

/* Commander art is local; names/taglines come from the rival module's DOCTRINES via vm.doctrines. */
const PERSONAS = {
  adaptive: { name: 'Marshal Kolar', tag: 'Cuts the railway behind you.', art: './art/cmd-kolar.jpg' },
  iron_chancellor: { name: 'Baron Eisenberg', tag: 'Concentrates troops for a breakthrough.', art: './art/cmd-eisenberg.jpg' },
  industrialist: { name: 'Director Novak', tag: 'Seizes your factories to fuel the advance.', art: './art/cmd-novak.jpg' },
}
const FALLBACK_DOCTRINES = Object.entries(PERSONAS).map(([id, p]) => ({ id, name: p.name, tagline: p.tag }))

const HOOK_DEFAULT = ['Autumn 1887.', 'Two powers, one river.', "Every train of shells steals bread from Buda's ovens."]
const HOOK_OTHER = ['Autumn 1887.', 'Two trains, ten turns.', "Every shell fired steals bread from Buda's ovens."]
function titleHookFor(doctrineId, seedVal) {
  const isDefault = (!doctrineId || doctrineId === 'adaptive') && Number(seedVal) === 1887
  return isDefault ? HOOK_DEFAULT : HOOK_OTHER
}
const HISTORICAL_NOTE =
  'This railway board compresses the valley. Buda and Pest had united with Óbuda as Budapest in 1873. Here Buda commands the West and Pest is an eastern junction. Vác serves the West despite its real east-bank location. Szolnok, on the Tisza, stands for the eastern rear. The front, Iron Island and Free Port are imagined.'
const LABEL_NUDGE = {
  island: { dx: 0, dy: 8 },
  iron_island: { dx: 0, dy: 8 },
  visegrad: { dx: -14, dy: -6 },
  nagymaros: { dx: 12, dy: 5 },
  eNorth: { dx: 16, dy: -31 },
  banya: { dx: 16, dy: -31 },
}
const INVITE_IDS = ['wHub', 'wWorks', 'wCap'] // West frontier provinces worth a first click on Turn 1
const STRUCT_NAME = { fort: 'Fort', works: 'Works', loop: 'Loop' }
const MOVE_TYPES = ['march', 'assault']
const LOCAL_ORDER = ['bread', 'requisition', 'loop', 'spur', 'tradeGrain', 'tradeSteel', 'works', 'fortify']

/* ================================================================== icons */

const ICONS = {
  grain: '<path d="M12 21V9"/><path d="M12 9c-2.4-.3-3.6-1.7-3.8-4 2.4.3 3.6 1.7 3.8 4zM12 9c2.4-.3 3.6-1.7 3.8-4-2.4.3-3.6 1.7-3.8 4zM12 15c-2.4-.3-3.6-1.7-3.8-4 2.4.3 3.6 1.7 3.8 4zM12 15c2.4-.3 3.6-1.7 3.8-4-2.4.3-3.6 1.7-3.8 4zM12 5c-.8-1-.8-2 0-3 .8 1 .8 2 0 3z"/>',
  steel: '<path d="M5 5.5h14M5 18.5h14M12 5.5v13"/><path d="M5 5.5v3M19 5.5v3M5 18.5v-3M19 18.5v-3"/>',
  shells: '<path d="M9 21v-8.5c0-3 1.4-6.2 3-8.5 1.6 2.3 3 5.5 3 8.5V21z"/><path d="M9 16h6M9 19.2h6"/>',
  bread: '<path d="M4 11.5C3 11.5 2.5 10.4 2.8 9.2 3.4 6.8 7 5 12 5s8.6 1.8 9.2 4.2c.3 1.2-.2 2.3-1.2 2.3H20v6.5c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2v-6.5z" fill="currentColor" fill-opacity="0.18"/><path d="M9.6 7.2l-1.3 2.5M14.8 7.2l-1.3 2.5"/>',
  march: '<path d="M4 12h14M13 6l6 6-6 6"/>',
  assault: '<path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.4 3.4M15.3 15.3l3.4 3.4M18.7 5.3l-3.4 3.4M8.7 15.3l-3.4 3.4"/><circle cx="12" cy="12" r="2.3"/>',
  reinforce: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
  requisition: '<path d="M12 4v10M8 10.5l4 4 4-4"/><path d="M5 20h14"/>',
  fortify: '<path d="M5 20V8h3V5h2v3h4V5h2v3h3v12z"/><path d="M10 20v-4h4v4"/>',
  works: '<path d="M3.5 20.5v-9l5 3v-3l5 3V6h3.5v14.5z"/><path d="M3 20.5h18"/><path d="M15 4c0-1 1-1.2 1-2"/>',
  loop: '<path d="M20 12a8 8 0 1 1-2.7-6"/><path d="M20.5 3.5v4.5H16"/>',
  spur: '<path d="M3 19.5h18"/><path d="M4 19.5h6c4 0 4-9 9-12"/><path d="M15 6.5l4.5 1-1 4.5"/>',
  trade: '<path d="M4 8h14.5l-3-3M20 16H5.5l3 3"/>',
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/>',
  land: '<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 8v8M8.5 10l7 4M15.5 10l-7 4"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9c1.4 1.7 1.4 4.3 0 6M18 6.5c2.6 3 2.6 8 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  music: '<path d="M9 18V6.2l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  musicoff: '<path d="M9 18V6.2l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
  cam: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="8.2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.4c.2-1.6 1.4-2.5 2.9-2.5 1.7 0 2.8 1 2.8 2.4 0 1.9-2.6 2.2-2.9 4.2"/><path d="M12 17.2v.1"/>',
  restart: '<path d="M4 12a8 8 0 1 0 2.7-6"/><path d="M3.5 3.5V8H8"/>',
  skip: '<path d="M5 5l7 7-7 7zM13 5l7 7-7 7z" fill="currentColor"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  lock: '<rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
  train: '<path d="M5 17V9a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8z"/><path d="M5 12h14"/><circle cx="8.5" cy="19.3" r="1.5"/><circle cx="15.5" cy="19.3" r="1.5"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
  river: '<path d="M3 8.5c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0"/><path d="M3 15c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0"/>',
  chevron: '<path d="M8 5l7 7-7 7"/>',
  cut: '<path d="M2.5 18.5h7M14.5 18.5h7"/><path d="M4.5 14.5v8M7.5 14.5v8M16.5 14.5v8M19.5 14.5v8"/><path d="M10.5 6l2 4.2-3 2.6 3 3.4"/>',
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
  swords: '<path d="M5 4.5l9.5 9.5M5 4.5V8l3.5.5M19 4.5L9.5 14M19 4.5V8l-3.5.5"/><path d="M12.5 12.5l3.2 3.2M11.5 12.5L8.3 15.7M6.2 17.8l1.8 1.8M17.8 17.8l-1.8 1.8"/>',
  bastion: '<path d="M12 2.8l7 2.6v6.1c0 4.4-2.9 7.7-7 9.7-4.1-2-7-5.3-7-9.7V5.4z"/><path d="M9 9.5V8h1.5v1h3V8H15v1.5M9 9.5h6v5.2H9z"/>',
  shuffle: '<path d="M3 7h3.2c5 0 5.6 10 10.8 10H21M3 17h3.2c1.6 0 2.8-.8 3.8-2M13.8 8.8C14.8 7.6 15.7 7 17.2 7H21"/><path d="M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5"/>',
  pin: '<path d="M12 21s-6-5.6-6-10.2A6 6 0 0 1 18 10.8C18 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2"/>',
  triL: '<polygon points="16.5,4.5 6.5,12 16.5,19.5" fill="currentColor"/>',
  triR: '<polygon points="7.5,4.5 17.5,12 7.5,19.5" fill="currentColor"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 8.5h2.2M3 15.5h2.2M18.8 8.5H21M18.8 15.5H21"/><path d="M10.2 9.2v5.6l4.6-2.8z" fill="currentColor"/>',
  replay: '<path d="M4.6 12a7.4 7.4 0 1 0 2.3-5.4"/><path d="M4.2 3.9v4.3h4.3"/><path d="M10.6 9.4v5.2l4.2-2.6z" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="4" height="14" rx="0.8" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="0.8" fill="currentColor"/>',
  fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
}
// order type -> icon, kept next to the data so no order is ever drawn with a missing glyph
const ORDER_ICON = { march: 'march', assault: 'assault', reinforce: 'reinforce', bread: 'bread', requisition: 'requisition', fortify: 'fortify', works: 'works', loop: 'loop', spur: 'spur', tradeGrain: 'trade', tradeSteel: 'trade' }

function ic(name, cls = '') {
  const body = ICONS[name]
  if (!body) return ''
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`
}

/* Owner polarity must survive grayscale: swallowtail (West) / war standard pennant (East) / lozenge (neutral). */
function flagSvg(owner, cls = '') {
  const shape =
    owner === 'west'
      ? '<path d="M5 2.5v19" class="fl-pole"/><path d="M5 4h14l-3.8 4.8L19 13.5H5z" class="fl-cloth"/>'
      : owner === 'east'
        ? '<path d="M5 2.5v19" class="fl-pole"/><path d="M5 4h13.5v9.5H5z" class="fl-cloth"/>'
        : '<path d="M12 3l7 9-7 9-7-9z" class="fl-cloth"/>'
  return `<svg class="flag o-${owner || 'neutral'} ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${shape}</svg>`
}

function lampSvg(on, cls = '') {
  return `<svg class="lamp ${on ? 'is-lit' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="lp-bail" d="M9 5.5V4a3 3 0 0 1 6 0v1.5"/><path class="lp-cap" d="M6.5 7.5L8.4 5.5h7.2l1.9 2z"/><rect class="lp-body" x="6.5" y="7.5" width="11" height="11" rx="1.6"/><path class="lp-flame" d="M12 9.6c1.5 1.7 2.2 3 2.2 4.2a2.2 2.2 0 1 1-4.4 0c0-1.2.7-2.5 2.2-4.2z"/><rect class="lp-base" x="5.5" y="18.5" width="13" height="2.4" rx="0.8"/></svg>`
}

/* =============================================================== helpers */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const cap1 = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')
const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const sideWord = (s) => (s === 'west' ? 'West' : s === 'east' ? 'East' : 'Neutral')
const otherSide = (s) => (s === 'west' ? 'east' : 'west')
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const costText = (cost) => {
  const parts = Object.entries(cost || {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${GOOD_NAME[k] || k}`)
  return parts.length ? parts.join(' + ') : 'no goods'
}

function setHTML(el, html) {
  if (!el || el.__html === html) return false
  el.__html = html
  el.innerHTML = html
  return true
}

/* Replace markup but give keyboard users their place back. */
function setHTMLKeep(el, html) {
  if (!el || el.__html === html) return false
  const active = typeof document !== 'undefined' ? document.activeElement : null
  const fk = active && el.contains(active) ? active.dataset?.fk : null
  el.__html = html
  el.innerHTML = html
  if (fk) {
    const next = [...el.querySelectorAll('[data-fk]')].find((n) => n.dataset.fk === fk)
    if (next && !next.disabled) next.focus({ preventScroll: true })
  }
  return true
}

function normDoctrines(list) {
  let arr = []
  if (Array.isArray(list)) arr = list
  else if (list && typeof list === 'object') arr = Object.values(list)
  arr = arr.filter((d) => d && d.id)
  return arr.length ? arr : FALLBACK_DOCTRINES
}

function persona(d) {
  const p = PERSONAS[d?.id]
  return {
    id: d?.id,
    name: d?.name || p?.name || cap1(d?.id || 'Rival'),
    tag: p?.tag || d?.tagline || '',
    art: p?.art || '',
  }
}

function parseSeedText(raw) {
  const t = String(raw ?? '').trim()
  if (!t) return 1887
  const n = Number(t)
  if (Number.isFinite(n)) return Math.trunc(n) >>> 0
  let h = 2166136261
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619)
  return h >>> 0
}

const ownerOf = (st, id) => st?.provinces?.[id]?.owner ?? null
const countOwned = (st, side) => provinces.reduce((n, p) => n + (st?.provinces?.[p.id]?.owner === side ? 1 : 0), 0)

/* Pure rail-spine choke-point analyzer: provinces of `owner(provId)` currently supplied that lose rail
   connection to CAPITAL[side] if `provId` falls. Uses only committed state + open routes (zero sealed leaks). */
function computeChokeCut(st, provId) {
  if (!st?.provinces || !provId) return []
  const side = st.provinces[provId]?.owner
  if (side !== 'west' && side !== 'east') return []
  const capId = CAPITAL[side]
  if (!capId || provId === capId || st.provinces[capId]?.owner !== side) return []
  const openRoutes = getRoutes(st, side).filter((r) => r.open)
  const reachable = (blockedId) => {
    const seen = new Set([capId])
    const q = [capId]
    while (q.length) {
      const cur = q.shift()
      for (const r of openRoutes) {
        const nxt = r.from === cur ? r.to : r.to === cur ? r.from : null
        if (!nxt || nxt === blockedId || seen.has(nxt)) continue
        if (st.provinces[nxt]?.owner !== side) continue
        seen.add(nxt)
        q.push(nxt)
      }
    }
    return seen
  }
  const before = reachable(null)
  if (!before.has(provId)) return []
  const after = reachable(provId)
  const severed = []
  for (const p of provinces) {
    if (p.id !== provId && p.id !== capId && before.has(p.id) && !after.has(p.id)) {
      severed.push(p.id)
    }
  }
  return severed
}

/* The territory goal lives in the rules. Prefer ACTIVE_CONFIG.clock.territoryWin / WIN_TERRITORY; else parse help. */
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen']
function territoryGoal(help) {
  const direct = Number(RULES.ACTIVE_CONFIG?.clock?.territoryWin ?? RULES.WIN_TERRITORY)
  if (Number.isFinite(direct) && direct > 0) return direct
  for (const line of Array.isArray(help) ? help : []) {
    const m = /\b(\d{1,2}|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)\s+provinces?\s+wins?/i.exec(String(line))
    if (m) {
      const v = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS.indexOf(m[1].toLowerCase())
      if (v > 0) return v
    }
  }
  return null
}

/* Order → readable text. Labels come from ORDER_DEFS; only names/numbers are assembled here. */
const orderLabel = (o) => ORDER_DEFS[o?.type]?.label ?? String(o?.type ?? 'Order')
function orderTitle(o) {
  if (!o) return ''
  if (o.from && o.to) return `${orderLabel(o)} ${o.n} · ${pname(o.from)} → ${pname(o.to)}`
  if (o.to) return `${orderLabel(o)} · ${pname(o.to)}`
  return orderLabel(o)
}
const orderKey = (o) => (o ? `${o.type}|${o.from ?? ''}|${o.to ?? ''}|${o.n ?? ''}` : '')
const sameTarget = (a, b) => a.type === b.type && a.from === b.from && a.to === b.to

const outcomeWord = (winner, victory, st) => {
  const label = winner === 'west' ? 'VICTORY' : winner === 'east' ? 'DEFEAT' : 'DRAW'
  return { label, reason: reasonText(victory, winner, st) }
}
function reasonText(victory, winner, st) {
  if (victory === 'capital') return 'CAPITAL TAKEN'
  if (victory === 'territory') return `TERRITORY (${countOwned(st, winner)}/${TOTAL_PROVINCES})`
  if (victory === 'armistice') return 'ARMISTICE'
  return ''
}

/* ============================================== public rival (lead train) */

const isMoveOrder = (o) => Boolean(o) && MOVE_TYPES.includes(o.type)
const isTrainOrder = (o) => Boolean(o) && (MOVE_TYPES.includes(o.type) || o.type === 'reinforce')

/**
 * East's PUBLIC telegraph: { mode, publicOrders, sealedSlots, holds, forecastStatus }.
 * Prefer vm.publicRival (main.js passes only this). Else ask the rules' own projection; else fall back to the
 * tested prefix orders.slice(0, 1). Nothing beyond publicOrders is ever read from here on.
 */
function publicRivalOf(vm) {
  const st = vm?.state
  const slots = Number.isFinite(st?.east?.slots) ? st.east.slots : 2
  let raw = vm?.publicRival && typeof vm.publicRival === 'object' ? vm.publicRival : null
  if (!raw) {
    const orders = Array.isArray(vm?.rivalPlan?.orders) ? vm.rivalPlan.orders : []
    raw = (typeof RULES.projectPublicPlan === 'function' ? RULES.projectPublicPlan(st, 'east', orders) : null) ?? null
    if (!raw || typeof raw !== 'object') {
      const lead = orders.slice(0, 1)
      raw = {
        mode: 'lead_train',
        publicOrders: lead,
        sealedSlots: Math.max(0, slots - (isTrainOrder(lead[0]) || lead[0]?.type === 'bread' ? 1 : 0)),
        holds: !orders.length,
        forecastStatus: !orders.length ? 'holds' : isTrainOrder(lead[0]) ? 'lead_train' : 'first_order',
      }
    }
  }
  const publicOrders = Array.isArray(raw.publicOrders) ? raw.publicOrders.filter(Boolean) : []
  const holds = typeof raw.holds === 'boolean' ? raw.holds : !publicOrders.length
  const sealedSlots = holds ? 0 : Number.isFinite(raw.sealedSlots) ? Math.max(0, Math.trunc(raw.sealedSlots)) : Math.max(0, slots - publicOrders.filter((o) => ORDER_DEFS[o.type]?.slots !== 0).length)
  const forecastStatus = raw.forecastStatus || (holds ? 'holds' : isTrainOrder(publicOrders[0]) ? 'lead_train' : 'first_order')
  return { mode: raw.mode || 'lead_train', publicOrders, sealedSlots, holds, forecastStatus }
}

/* The honest forecast heading + caveat for the current public rule. */
function forecastCopy(pubOrStatus) {
  const pub =
    typeof pubOrStatus === 'string'
      ? { mode: 'lead_train', forecastStatus: pubOrStatus, holds: pubOrStatus === 'holds' }
      : pubOrStatus || {}
  if (pub.holds || pub.forecastStatus === 'holds') return { head: 'East holds · garrison only', note: '' }
  if (pub.mode === 'hidden') return { head: 'Garrison only · East orders sealed', note: 'Sealed orders open at Dispatch and can change this result.' }
  if (pub.mode === 'full_open') return { head: "vs. East's full plan + garrison", note: '' }
  const known = Array.isArray(pub.publicOrders) && pub.publicOrders.length > 0 ? pub.publicOrders.length : 1
  return {
    head: `vs. East's ${known} known ${known === 1 ? 'order' : 'orders'} · sealed orders pending`,
    note: '',
  }
}

const surname = (name) => String(name ?? '').trim().split(/\s+/).pop() || 'East'
const PORT_ID = provinces.find((p) => p.terrain === 'port')?.id
/* Where a local order happens, never typed per order: capital orders at the capital, trade at the port. */
function orderWhere(o, side = 'east') {
  if (o?.to) return pname(o.to)
  if (['bread', 'requisition', 'loop'].includes(o?.type)) return pname(CAPITAL[side])
  if (['tradeGrain', 'tradeSteel'].includes(o?.type)) return pname(PORT_ID)
  return ''
}
const shortOrder = (o, side = 'east') => {
  const where = orderWhere(o, side)
  if (o?.from && o?.to) return `${orderLabel(o)} ${o.n} · ${pname(o.from)} → ${pname(o.to)}`.toUpperCase()
  return `${o?.n ? `${orderLabel(o)} ${o.n}` : orderLabel(o)}${where ? ` · ${where}` : ''}`.toUpperCase()
}

/* ====================================================== derived view data */

/**
 * One pass over the view-model: everything the HUD needs, computed by rules selectors only.
 * Returns null when there is no committed state yet.
 */
function derive(vm) {
  const st = vm?.state
  if (!st || !st.provinces) return null
  const draft = Array.isArray(vm.draftOrders) ? vm.draftOrders : []
  const pub = publicRivalOf(vm)
  const rivalOrders = pub.publicOrders
  const insp = vm.inspection || inspect(st, 'west', draft)
  // never vm.preview: main.js may build it from the sealed plan. The public prefix is all this view may know.
  const pv = preview(st, draft, rivalOrders)
  const pv0 = draft.length ? preview(st, [], rivalOrders) : pv
  const next = pv && pv.ok ? pv.next : null
  const next0 = pv0 && pv0.ok ? pv0.next : null
  const revealed = Array.isArray(vm.revealedOrders) ? vm.revealedOrders.filter(Boolean) : null
  const hoverO = vm.hoverOrder
  let previewInsp = insp
  let hoverNext = null
  if (hoverO && !draft.some((x) => sameTarget(x, hoverO))) {
    const trial = inspect(st, 'west', [...draft, hoverO])
    if (trial.ok) {
      previewInsp = trial
      if (hoverO.type === 'bread' || hoverO.type === 'requisition') {
        const hpv = preview(st, [...draft, hoverO], rivalOrders)
        if (hpv?.ok) hoverNext = hpv.next
      }
    }
  }
  const hoverForecast = isMoveOrder(hoverO) ? forecastCombat(st, 'west', hoverO, draft, rivalOrders) : null
  const receipt = next?.history?.at?.(-1)
  const battles = receipt && receipt.turn === st.turn ? receipt.battles || [] : []
  const turnW = describeTurn(st, 'west')
  const turnE = describeTurn(st, 'east')
  const supply = getSupplyStatus(st)
  const season = vm.seasonInfo || turnW.season || getSeason(st.turn)

  const pressure = {}
  for (const o of rivalOrders) if (MOVE_TYPES.includes(o.type) && o.to) (pressure[o.to] ??= []).push(o)
  const mine = {}
  draft.forEach((o, i) => {
    if (MOVE_TYPES.includes(o.type) && o.to) (mine[o.to] ??= []).push({ ...o, i })
  })

  const total = st.west.slots
  const left = Number.isFinite(insp?.slots) ? insp.slots : total
  const used = clamp(total - left, 0, Math.max(total, draft.length))
  const previewLeft = Number.isFinite(previewInsp?.slots) ? previewInsp.slots : left
  const previewUsed = clamp(total - previewLeft, 0, Math.max(total, draft.length + 1))
  return {
    vm,
    st,
    draft,
    pub,
    rivalOrders,
    revealed,
    insp,
    previewInsp,
    pv,
    next,
    hoverNext,
    next0,
    hoverForecast,
    battles,
    turnW,
    turnE,
    supply,
    season,
    pressure,
    mine,
    sel: vm.selectedId ?? null,
    tgt: vm.targetId ?? null,
    resolving: Boolean(vm.resolving),
    introActive: Boolean(vm.introActive),
    slots: { total, used, left, previewUsed },
    owned: { west: countOwned(st, 'west'), east: countOwned(st, 'east') },
    ownedNext: next ? { west: countOwned(next, 'west'), east: countOwned(next, 'east') } : null,
    ownedNext0: next0 ? { west: countOwned(next0, 'west'), east: countOwned(next0, 'east') } : null,
    goal: territoryGoal(turnW.help),
    lastTurn: st.maxTurns && st.turn === st.maxTurns,
  }
}

/** A forecast for one attack against East's PUBLIC lead + the standing garrison (a conditional, never "exact"). */
function forecastFor(d, order) {
  return forecastCombat(d.st, 'west', order, d.draft, d.rivalOrders)
}

/* ================================================================ top strip */

/* "4–5 = +1 combat, 2 troops; 0–1 = −1 combat, 0 troops", read from the rules' own home-front table. */
function lampRuleSummary() {
  const hf = RULES.ACTIVE_CONFIG?.homeFront || RULES.config?.homeFront
  const hi = Number(hf?.highAt)
  const lo = Number(hf?.lowAt)
  const mod = Number(hf?.combatMod)
  const hiDraft = hf?.draftByMorale?.[CAPS.morale]
  const loDraft = hf?.draftByMorale?.[0]
  if (!Number.isFinite(hi) || !Number.isFinite(mod)) {
    return '4–5 = +1 combat, 2 troops; 0–1 = −1 combat, 0 troops'
  }
  const hiTxt = `${hi}–${CAPS.morale} = +${mod} combat${Number.isFinite(hiDraft) ? `, ${plural(hiDraft, 'troop')}` : ''}`
  const loTxt = Number.isFinite(lo) ? `; 0–${lo} = −${mod} combat${Number.isFinite(loDraft) ? `, ${plural(loDraft, 'troop')}` : ''}` : ''
  return `${hiTxt}${loTxt}`
}

function lampRuleTitle() {
  return `City Lamps (morale): ${lampRuleSummary()}`
}

/* Five lamps, a plain "3/5" and the literal word LAMPS beside it, so the pips are never an unlabeled riddle.
   Every currently lit lamp shines equally bright amber; conditional dusk forecast reads "If unfed → 2/5" or "If fed → 4/5". */
function lampRowHtml(side, morale, projected, hint = '', extra = {}) {
  const ruleSummary = lampRuleSummary()
  const rule = `City Lamps (morale): ${ruleSummary}`
  const who = side === 'west' ? 'West' : 'East'
  const isFed = Boolean(extra.fed)
  const isReq = Boolean(extra.requisition)
  const isPreview = Boolean(extra.isPreview)
  const showDusk = projected != null && (projected !== morale || isPreview || isFed || isReq)
  const deltaCls = showDusk ? (projected < morale ? 'is-drop' : 'is-rise') : ''
  const previewCls = isPreview ? ' is-preview' : ''
  const duskPrefix = isFed ? (isPreview ? 'If fed' : 'Fed') : isReq ? 'If req.' : 'If unfed'
  const duskText = showDusk ? `${duskPrefix} → ${projected}/${CAPS.morale}` : ''
  const duskTip = showDusk
    ? isReq
      ? `${reqWarningText()} (${projected}/${CAPS.morale} lamps) · ${ruleSummary}`
      : `${isFed ? (isPreview ? 'If Buda is fed at dusk' : 'Buda fed — lamps at dusk') : 'If Buda goes unfed at dusk'}: ${projected}/${CAPS.morale} · ${ruleSummary}`
    : ''
  const eastNote = side === 'east' && projected == null ? " (dusk depends on East's sealed orders)" : ''
  const label = `${who} lamps: ${morale} of ${CAPS.morale} lit now${showDusk ? `, ${duskPrefix.toLowerCase()} ${projected}/${CAPS.morale} at dusk${hint ? ` ${hint}` : ''}` : eastNote}. ${rule}.`
  return `<span class="lamprow" title="${esc(label)}"><span class="lamps" role="img" aria-label="${esc(label)}">${lampsHtml(morale)}</span><b class="lamp-n" aria-hidden="true">${morale}/${CAPS.morale}</b><span class="lamp-w" aria-hidden="true">LAMPS</span>${showDusk ? `<span class="lamp-to ${deltaCls}${previewCls}" title="${esc(duskTip)}" aria-label="${esc(duskTip)}">${esc(duskText)}</span>` : ''}</span>`
}

function lampsHtml(n) {
  const out = []
  for (let i = 1; i <= CAPS.morale; i++) {
    out.push(lampSvg(i <= n, ''))
  }
  return out.join('')
}

/* Exact dawn storage-overflow advisory for West (public committed/drafted stocks + dawn gross vs CAPS). */
function westOverflowNudge(k, d) {
  if (!d?.st || d.lastTurn) return null
  const { st, insp, previewInsp, turnW } = d
  const activeInsp = previewInsp || insp
  const now = st.west[k]
  const after = Number.isFinite(activeInsp?.[k]) ? activeInsp[k] : now
  const gross = turnW?.gross?.[k] ?? 0
  const cap = CAPS[k]
  const overflow = gross > 0 ? Math.max(0, after + gross - cap) : 0
  if (overflow <= 0) return null
  const capName = pname(CAPITAL.west)
  const portName = pname(PORT_ID)
  const body =
    k === 'grain'
      ? d.season?.portFrozen
        ? `+${overflow} Grain wasted at dawn — burn in ${capName}'s ovens before it spills.`
        : `+${overflow} Grain wasted at dawn — burn in ${capName}'s ovens or trade at ${portName}.`
      : `+${overflow} ${GOOD_NAME[k]} wasted at dawn — invest or strike before it spills.`
  return { good: k, overflow, body, text: `STORES FULL: ${body}` }
}

function goodWest(k, d) {
  const { st, insp, previewInsp, turnW } = d
  const now = st.west[k]
  const activeInsp = previewInsp || insp
  const after = Number.isFinite(activeInsp?.[k]) ? activeInsp[k] : now
  const gross = turnW.gross?.[k] ?? 0
  const cap = CAPS[k]
  const atCap = after >= cap
  const full = atCap || after + gross > cap
  const spill = westOverflowNudge(k, d)
  const willOverflow = Boolean(spill)
  const moved = after !== now
  const hoverOnly = moved && after !== (Number.isFinite(insp?.[k]) ? insp[k] : now)
  const title = `${GOOD_NAME[k]}: ${now}/${cap}${atCap ? ' MAX' : ' in store'}${moved ? ` (${after} after ${hoverOnly ? 'hovered order' : 'your orders'})` : ''}. Current production +${gross} at dawn.${spill ? ` ${spill.text}` : ''}`
  const spillCls = willOverflow ? ' is-spill' : ''
  const botHtml = atCap
    ? `<span class="g-nm">${GOOD_NAME[k]}</span> <em class="g-full g-max${spillCls}">MAX</em>`
    : `<span class="g-nm">${GOOD_NAME[k]}</span> <em${spillCls ? ` class="${spillCls.trim()}"` : ''}>+${gross}</em>`
  return `<span class="good g-${k}${moved ? ' is-moved' : ''}${hoverOnly ? ' is-preview' : ''}${full ? ' is-full' : ''}${atCap ? ' is-cap' : ''}${willOverflow ? ' is-overflow' : ''}" title="${esc(title)}">
    <span class="g-top">${ic(k)}<b class="g-now">${now}</b><span class="g-cap">/${cap}</span>${moved ? `<i class="g-arrow" aria-hidden="true">→</i><b class="g-after">${after}</b>` : ''}</span>
    <span class="g-bot">${botHtml}</span>
    <span class="sr">${esc(title)}</span>
  </span>`
}

function goodEast(k, d) {
  const now = d.st.east[k]
  const gross = d.turnE.gross?.[k] ?? 0
  const cap = CAPS[k]
  const atCap = now >= cap
  const full = atCap || now + gross > cap
  const title = `East ${GOOD_NAME[k]}: ${now}/${cap}${atCap ? ' MAX' : ' in store'}. Current production +${gross} at dawn. The store holds ${cap}.`
  const botHtml = atCap
    ? `<span class="g-nm">${GOOD_NAME[k]}</span> <em class="g-full g-max">MAX</em>`
    : `<span class="g-nm">${GOOD_NAME[k]}</span> <em>+${gross}</em>`
  return `<span class="good g-${k} is-rival${full ? ' is-full' : ''}${atCap ? ' is-cap' : ''}" title="${esc(title)}">
    <span class="g-top">${ic(k)}<b class="g-now">${now}</b><span class="g-cap">/${cap}</span></span>
    <span class="g-bot">${botHtml}</span>
    <span class="sr">${esc(title)}</span>
  </span>`
}

function rivalDoc(d) {
  const id = d.vm.rivalPlan?.doctrine || d.vm.doctrine
  const list = normDoctrines(d.vm.doctrines)
  return persona(list.find((x) => x.id === id) || { id })
}

/* Expanded line for one PUBLIC order: "Soroksár → Free Port · 3 regiments · 2 Shells". */
function rivalOrderLine(d, o) {
  const def = ORDER_DEFS[o.type]
  const where = o.from && o.to ? `${pname(o.from)} → ${pname(o.to)}` : orderWhere(o)
  const cost = def?.slots === 0 ? '' : costText(COST_TABLE[o.type])
  const infoBits = [where, o.n ? plural(o.n, 'regiment') : ''].filter(Boolean).map((x) => esc(x))
  if (cost) infoBits.push(`<span class="rp-cost">${esc(cost)}</span>`)
  const what = o.n ? `${orderLabel(o)} ${o.n}` : orderLabel(o)
  return `<li class="rp-row"><span class="rp-ic">${ic(ORDER_ICON[o.type] || 'train')}</span><span class="rp-t"><b>${esc(what)}</b><i>${infoBits.join(' · ')}</i></span><span class="rp-d">${def?.slots === 0 ? 'no train' : '1 train'}</span></li>`
}

const Q_TIP = '? may run or stand idle.'

/* The sealed tail revealed at Dispatch: only what main.js hands over as vm.revealedOrders (public by then). */
function revealedTail(d) {
  if (!d.revealed) return null
  const lead = d.pub.publicOrders
  const same = lead.length && d.revealed[0] && orderKey(d.revealed[0]) === orderKey(lead[0])
  return same ? d.revealed.slice(lead.length) : d.revealed
}

/** The telegraph's words: one string (accessible name too) plus how many "?" stay sealed. */
function telegraphModel(d) {
  const { pub } = d
  const doc = rivalDoc(d)
  const lead = pub.publicOrders[0]
  const tail = revealedTail(d)
  if (tail) {
    const text = tail.length ? `SEALED → ${tail.map((o) => shortOrder(o)).join(' · ')}` : 'SEALED → NOTHING MORE'
    return { text, q: 0, kind: 'reveal' }
  }
  if (pub.mode === 'hidden' && !lead && !pub.holds) return { text: 'EAST · ALL ORDERS SEALED', q: pub.sealedSlots, kind: 'hidden' }
  if (pub.holds || !lead) return { text: 'EAST · HOLDS', q: 0, kind: 'holds' }
  const def = ORDER_DEFS[lead.type]
  if (isTrainOrder(lead) && lead.to) {
    return { text: `${surname(doc.name).toUpperCase()} · ${orderLabel(lead).toUpperCase()}${lead.n ? ` ${lead.n}` : ''} → ${pname(lead.to).toUpperCase()}`, q: pub.sealedSlots, kind: 'lead' }
  }
  const where = orderWhere(lead)
  const parts = ['EAST', orderLabel(lead).toUpperCase()]
  if (where && def?.slots !== 0) parts.push(where.toUpperCase())
  if (def?.slots === 0) parts.push('no train')
  return { text: parts.join(' · '), q: pub.sealedSlots, kind: 'home' }
}

function rivalChipHtml(d, ui) {
  if (!d.vm.rivalPlan && !d.vm.publicRival) return ''
  const doc = rivalDoc(d)
  const tg = telegraphModel(d)
  const qs = tg.q
    ? `<span class="rv-qs" aria-hidden="true">${Array.from({ length: tg.q }, () => `<b class="rv-q" title="${esc(Q_TIP)}">?</b>`).join('')}</span>`
    : ''
  const face = doc.art ? `<img class="rv-face" src="${esc(doc.art)}" alt="" width="34" height="34" draggable="false">` : `<span class="rv-face rv-ph">${ic('eye')}</span>`
  const tail = revealedTail(d)
  const rows = []
  for (const o of d.pub.publicOrders) rows.push(rivalOrderLine(d, o))
  if (tail) for (const o of tail) rows.push(rivalOrderLine(d, o))
  else for (let i = 0; i < d.pub.sealedSlots; i++) rows.push('<li class="rp-row is-sealed"><span class="rp-ic">' + ic('train') + '</span><span class="rp-t"><b>Sealed departure</b><i>Opens when you dispatch</i></span><span class="rp-d">?</span></li>')
  if (!rows.length) rows.push('<li class="rp-row is-pass"><span class="rp-t"><b>Holds position</b><i>No trains booked</i></span></li>')
  const note = tail ? '' : `<p class="rp-note">${esc(Q_TIP)} East locks its orders first. You see the first order; the rest open when you dispatch.</p>`
  const label = `Rival, East: ${doc.name}. ${tg.text}${tg.q ? ` (${tg.q} sealed)` : ''}.${tg.q ? ` ${Q_TIP}` : ''}`
  return `<div class="rv${ui.rivalOpen ? ' is-open' : ''}${d.resolving ? ' is-run' : ''}${tg.kind === 'reveal' ? ' is-reveal' : ''}" data-kind="${tg.kind}">
    <button type="button" class="rv-btn" data-act="rival-pop" data-fk="rival" aria-expanded="${ui.rivalOpen ? 'true' : 'false'}" aria-label="${esc(label)}" title="${esc(tg.q ? Q_TIP : label)}">
      ${face}
      <i class="rv-mark" aria-hidden="true">E</i>
      <span class="rv-t">${esc(tg.text)}</span>${qs}
    </button>
    <div class="rv-pop" role="group" aria-label="East's public telegraph">
      <div class="rv-pop-h">
        <h3>${tail ? 'Sealed orders, opened' : "East's lead train"} <small>${esc(doc.name)}</small></h3>
        <button type="button" class="rv-close" data-act="rival-close" data-fk="rival-x" aria-label="Close East's lead train details">${ic('close')}</button>
      </div>
      <ul>${rows.join('')}</ul>
      ${note}
    </div>
  </div>`
}

function seasonBadges(d) {
  const s = d.season || {}
  const out = []
  // Deep Freeze honesty: two distinct semantic pills — ice-teal opportunity (Ford open) vs muted slate restriction (Trade closed)
  if (s.fordFrozen) {
    const fordTip = 'Northern Ford is frozen open to both powers.'
    out.push(`<span class="sb sb-ice sb-ford" title="${esc(fordTip)}" aria-label="${esc(fordTip)}">Ford open</span>`)
  }
  if (s.portFrozen) {
    const portTip = `${pname(PORT_ID)} sea trade is closed, while southern rail bridges remain passable.`
    out.push(`<span class="sb sb-closed" title="${esc(portTip)}" aria-label="${esc(portTip)}">Trade closed</span>`)
  }
  if (s.breadPoints === 2) {
    const bTip = `Bread is worth +${s.breadPoints} prestige this season${s.miss ? `; missing Bread costs −${s.miss} lamps` : ''}.`
    out.push(`<span class="sb sb-bread" title="${esc(bTip)}" aria-label="${esc(bTip)}">Bread +${s.breadPoints} ★</span>`)
  }
  return out
}

function utilHtml(d) {
  const vm = d.vm
  const btn = (act, icon, tip, on = false, extra = '', cls = '') =>
    `<button type="button" class="ibtn${on ? ' is-on' : ''}${cls ? ` ${cls}` : ''}" data-act="${act}" data-fk="u-${act}" data-tip="${esc(tip)}" aria-label="${esc(tip)}"${extra}>${ic(icon)}</button>`
  // three groups, hairline-divided: sound | camera + help | restart alone (so nobody resets a match reaching for Mute)
  return `<div class="utils" role="toolbar" aria-label="Table controls">
    <div class="ug ug-sound" role="group" aria-label="Sound">
      ${btn('music', vm.musicMuted ? 'musicoff' : 'music', vm.musicMuted ? 'Music off — click to play' : 'Music on — click to mute', Boolean(vm.musicMuted))}
      ${btn('mute', vm.audioMuted ? 'mute' : 'sound', vm.audioMuted ? 'Master mute (music & effects) — muted, click to unmute' : 'Master mute (music & effects)', Boolean(vm.audioMuted))}
    </div>
    <div class="ug ug-view" role="group" aria-label="View">
      ${btn('cam', 'cam', 'Reset camera (R)')}
      ${btn('help', 'help', 'How to play (H)', Boolean(vm.showHelp))}
    </div>
    <div class="ug ug-reset" role="group" aria-label="Match">
      ${btn('restart-menu', 'restart', 'Restart the match…', false, ' aria-haspopup="true"', 'is-restart')}
    </div>
  </div>`
}

/* One power's COMMITTED value: [W 0] — [E 0]. Projections live in their own pill, never beside East's number. */
function raceCell(side, value) {
  const who = side === 'w' ? 'West' : 'East'
  return `<span class="rc rc-${side}" title="${who}: ${value}"><i class="rc-s" aria-hidden="true">${side === 'w' ? 'W' : 'E'}</i><b>${value}</b></span>`
}

const COMPACT_SEASON = { autumn: 'Autumn', frost: 'Frost', freeze: 'Freeze' }
function compactSeasonLabel(season) {
  if (!season) return ''
  return COMPACT_SEASON[season.id] || String(season.label || '').split(/\s+/)[0] || ''
}

function stripHtml(d, ui = {}) {
  const { st, owned, next, hoverNext, goal } = d
  const w = st.west
  const e = st.east
  // dusk lamps come from the public preview ledger (and live-update on Bread/Requisition hover)
  const activeNext = hoverNext || next
  const projW = activeNext && !activeNext.winner ? activeNext.west.morale : null
  const breadPlanned = d.draft.some((o) => o.type === 'bread') || (Boolean(hoverNext) && d.vm.hoverOrder?.type === 'bread')
  const reqPlanned = !breadPlanned && (d.draft.some((o) => o.type === 'requisition') || (Boolean(hoverNext) && d.vm.hoverOrder?.type === 'requisition'))
  const turn = clamp(st.turn || 1, 1, st.maxTurns || 10)
  const season = d.season || {}
  const nextSeason = d.turnW.nextSeason && d.turnW.nextSeason.id !== season.id ? d.turnW.nextSeason : null
  const badges = seasonBadges(d)
  const rest = ui.restartOpen
    ? `<div class="rs-pop" role="menu"><button type="button" role="menuitem" data-act="restart-same" data-fk="rs-same">Replay this seed</button><button type="button" role="menuitem" data-act="restart-new" data-fk="rs-new">New seed</button><button type="button" role="menuitem" class="ghost" data-act="restart-cancel" data-fk="rs-x">Keep playing</button></div>`
    : ''
  const goalTitle = `Provinces owned, of ${TOTAL_PROVINCES}.${goal ? ` Hold ${goal} to win the war.` : ''}`
  const draftNote =
    hoverNext
      ? 'with hovered order'
      : projW != null && d.draft.length === 0 && projW < w.morale
        ? 'if you do not feed the city'
        : projW != null
          ? "with your orders and East's lead train"
          : ''
  const turnLabelHtml = d.resolving
    ? `T<b>${turn}</b>/${st.maxTurns || 10} · LIVE`
    : `TURN <b>${turn}</b>/${st.maxTurns || 10}`
  const seasonLabelText = d.resolving ? compactSeasonLabel(season) : season.label || ''
  return `<header class="strip" aria-label="War status">
    <section class="pw side-west" aria-label="West, you">
      <div class="pw-id"><span class="pw-name">${flagSvg('west', 'pw-flag')}<span>WEST · YOU</span></span>
        ${lampRowHtml('west', w.morale, projW, draftNote, { isPreview: Boolean(hoverNext), fed: breadPlanned, requisition: reqPlanned, miss: season.miss || 0 })}
      </div>
      <div class="goods">${GOODS.map((k) => goodWest(k, d)).join('')}</div>
    </section>
    <section class="pc" aria-label="Races and calendar">
      <div class="race" role="group" aria-label="Committed prestige and territory, West then East">
        <div class="race-row"><span class="race-l">${ic('star')}<span class="race-t"><em>Prestige</em></span></span>${raceCell('w', w.score)}<i class="rc-div" aria-hidden="true">—</i>${raceCell('e', e.score)}</div>
        <div class="race-row"><span class="race-l">${ic('land')}<span class="race-t"><em>Land</em></span></span>${raceCell('w', owned.west)}<i class="rc-div" aria-hidden="true">—</i>${raceCell('e', owned.east)}</div>
        ${goal ? `<small class="race-goal" title="${esc(goalTitle)}">${goal} to win</small>` : ''}
      </div>
      <div class="turn" aria-label="Calendar">
        <div class="turn-r1"><span class="turn-l">${turnLabelHtml}</span><i class="turn-dot" aria-hidden="true">·</i><span class="turn-s ph-${esc(slug(season.id))}">${esc(seasonLabelText)}</span></div>
        <span class="turn-b">${badges.length ? badges.join('') : nextSeason ? `<span class="sb sb-next">Next: ${esc(nextSeason.label)}</span>` : ''}</span>
      </div>
    </section>
    <div class="strip-right">
      <section class="pe side-east" aria-label="East, rival">
        <div class="pw-id"><span class="pw-name">${flagSvg('east', 'pw-flag')}<span>EAST</span></span>
          ${lampRowHtml('east', e.morale, null)}
        </div>
        <div class="goods">${GOODS.map((k) => goodEast(k, d)).join('')}</div>
      </section>
      <div class="util-wrap">${utilHtml(d)}${rest}</div>
    </div>
    ${rivalChipHtml(d, ui)}
  </header>`
}

/* ============================================================ ribbon, deck */

/* Only West's own draft earns a pill here: the gain your booked orders add over passing, measured against East's
   PUBLIC lead only. East's turn is never pre-awarded and no ending is announced before the whistle. */
function draftPillHtml(d) {
  if (!d.draft.length || !d.next || !d.next0) return ''
  const dW = d.next.west.score - d.next0.west.score
  const lW = (d.ownedNext?.west ?? 0) - (d.ownedNext0?.west ?? 0)
  const bits = []
  if (dW) bits.push(`${signed(dW)} ★`)
  if (lW) bits.push(`${signed(lW)} land`)
  if (!bits.length) return ''
  const tip = "Your booked orders against East's public lead train only. Sealed orders can change this."
  return `<div class="ribbon is-draft" role="status" title="${esc(tip)}"><span class="rb-k">YOUR DRAFT</span><span class="rb-t"><b>${bits.join(' · ')}</b> vs East's lead only</span></div>`
}

function reqWarningText() {
  const loss = Number(RULES.ACTIVE_CONFIG?.homeFront?.reqMoraleLoss ?? 2)
  const cap = pname(CAPITAL.west)
  return `Strips ${loss} ${cap} ${loss === 1 ? 'lamp' : 'lamps'} for war goods — chimneys go dark`
}

function isTurn1Onboarding(d) {
  return Boolean(
    d &&
      d.st &&
      d.st.turn === 1 &&
      !d.st.winner &&
      !d.introActive &&
      !d.resolving &&
      d.draft.length === 0 &&
      d.sel == null &&
      d.tgt == null,
  )
}

function breadCrisisStakes(d, opts = {}) {
  const st = d?.st
  const morale = st?.west?.morale
  if (!Number.isFinite(morale) || morale > 2) return null
  const hf = RULES.ACTIVE_CONFIG?.homeFront || RULES.config?.homeFront || {}
  const lowAt = Number.isFinite(hf.lowAt) ? hf.lowAt : 1
  const combatMod = Number.isFinite(hf.combatMod) ? hf.combatMod : 1
  const reqLoss = Number.isFinite(hf.reqMoraleLoss) ? hf.reqMoraleLoss : 2
  const draftArr = Array.isArray(hf.draftByMorale) && hf.draftByMorale.length ? hf.draftByMorale : [0, 0, 1, 1, 2, 2]
  const draftAt = (m) => draftArr[clamp(Math.floor(m), 0, draftArr.length - 1)] ?? 0
  const cap = pname(CAPITAL.west)
  const lastTurn = Boolean(d.lastTurn)
  if (opts.action === 'requisition') {
    const afterReq = Math.max(0, morale - reqLoss)
    const text =
      afterReq <= 0
        ? `${plural(morale, 'lamp')} left — Requisition plunges ${cap} into blackout (−${combatMod} combat${lastTurn ? '' : ', 0 recruits'})`
        : `${plural(morale, 'lamp')} left — Requisition drops ${cap} to ${afterReq}/${CAPS.morale} lamps${afterReq <= lowAt ? ` (−${combatMod} combat)` : ''}`
    return { level: 'critical', tag: 'REQUISITION', text }
  }
  if (morale === 2) {
    const miss = Number.isFinite(d.season?.miss) ? d.season.miss : 1
    const nextLow = Math.max(0, morale - miss)
    const nextDraft = draftAt(nextLow)
    const penBit = nextLow <= lowAt ? ` & −${combatMod} combat` : ''
    const text = lastTurn
      ? `2 lamps left — one more dark dusk dims ${cap} to −${combatMod} combat`
      : nextDraft === 0
        ? `2 lamps left — one more dark dawn cuts you to 0 recruits${penBit}`
        : `2 lamps left — one more dark dawn cuts you to +${plural(nextDraft, 'recruit')}${penBit}`
    return { level: 'warn', tag: 'BREAD CRISIS', text }
  }
  if (morale === 1) {
    const text = lastTurn
      ? `1 lamp left — ${cap} on the brink of blackout (−${combatMod} combat)`
      : `1 lamp left — ${cap} on the brink of blackout (−${combatMod} combat, ${draftAt(1)} recruits)`
    return { level: 'critical', tag: 'BREAD CRISIS', text }
  }
  const text = lastTurn
    ? `0 lamps — ${cap} in blackout (−${combatMod} combat; feed to relight)`
    : `0 lamps — ${cap} in blackout (−${combatMod} combat, ${draftAt(0)} recruits; feed to relight)`
  return { level: 'critical', tag: 'BREAD CRISIS', text }
}

function breadCrisisHtml(d, id) {
  if (!d?.st || id !== CAPITAL.west || ownerOf(d.st, id) !== 'west') return ''
  const crisis = breadCrisisStakes(d)
  if (!crisis) return ''
  return `<p class="ops-strip is-crisis${crisis.level === 'critical' ? ' is-critical' : ''}" role="note" title="${esc(`${crisis.tag} · ${crisis.text}`)}"><span class="ops-k">${esc(crisis.tag)}</span><span class="ops-t">${esc(crisis.text)}</span></p>`
}

function ribbonHtml(d) {
  if (d.resolving) return ''
  const out = []
  if (d.lastTurn) out.push('<div class="ribbon is-final" role="status"><span class="rb-k">FINAL DISPATCH</span> · <span class="rb-t">Sealed orders open at the armistice</span></div>')
  if (d.vm.hoverOrder?.type === 'requisition') {
    const reqCrisis = breadCrisisStakes(d, { action: 'requisition' })
    out.push(`<div class="ribbon is-req-warn" role="status"><span class="rb-k">REQUISITION</span><span class="rb-t">${esc(reqCrisis ? reqCrisis.text : reqWarningText())}</span></div>`)
  } else if (d.vm.hoverOrder?.type === 'bread') {
    const crisis = breadCrisisStakes(d)
    if (crisis) {
      out.push(`<div class="ribbon is-bread-crisis${crisis.level === 'critical' ? ' is-critical' : ''}" role="status"><span class="rb-k">${esc(crisis.tag)}</span><span class="rb-t">${esc(crisis.text)}</span></div>`)
    }
  }
  const pill = draftPillHtml(d)
  if (pill) out.push(pill)
  return out.length ? `<div class="rb-stack">${out.join('')}</div>` : ''
}

/* One home-front summary per side from the settled ledger: visceral 1887 human consequence voice for Buda
   with 100% exact lamp/recruit/prestige numbers intact, and compact East ledger so the ticker never overflows.
   Written from numbers, so it reads the same muted, skipped or watched. No dawn is promised after a terminal turn. */
function homeSide(st, last, side) {
  const l = last.ledger?.[side]
  if (!l) return ''
  if (!Number.isFinite(l.moraleBefore) || !Number.isFinite(l.moraleAfter)) return l.dispatch || ''
  const fed = (last[side] || []).some((o) => o.type === 'bread')
  const req = (last[side] || []).some((o) => o.type === 'requisition')
  const lamps = `${l.moraleAfter}/${CAPS.morale} lamps`
  const pts = (l.breadPoints || 0) + (l.landPoints || 0)
  const starBit =
    l.breadPoints > 0 && l.landPoints > 0
      ? `+${pts} ★`
      : l.breadPoints > 0
        ? `Bread +${l.breadPoints} ★`
        : l.landPoints > 0
          ? `Land +${l.landPoints} ★`
          : ''
  if (side === 'west') {
    const cap = pname(CAPITAL.west)
    const recBit = !st.winner && Number.isFinite(l.drafted) ? (l.drafted > 0 ? `+${plural(l.drafted, 'recruit')}` : '0 recruits') : ''
    const shellBit = l.bombarded ? 'shelled' : ''
    const tail = (includeZeroRecruit = true) => {
      const bits = [includeZeroRecruit || l.drafted > 0 ? recBit : '', starBit, shellBit].filter(Boolean)
      return bits.length ? ` (${bits.join(', ')})` : ''
    }
    if (req && !fed) {
      return l.moraleAfter === 0
        ? `${cap} stripped dark (${lamps}) — chimneys go cold${tail(false)}`
        : `${cap} stripped to ${lamps} — chimneys go dark${tail()}`
    }
    if (fed) {
      if (req) return `${cap} fed & requisitioned (${lamps})${tail()}`
      if (l.moraleAfter < l.moraleBefore) return `${cap} fed under fire — ${lamps}${tail()}`
      return `Warm loaves in ${cap} — ${lamps} shine across the river${tail()}`
    }
    if (l.moraleAfter === 0) {
      return `${cap} goes dark (${lamps}) — bread riots stall recruits${tail(false)}`
    }
    if (l.moraleAfter === 1) {
      return `${cap} down to ${lamps} — families queue in the dark${tail()}`
    }
    if (l.moraleAfter < l.moraleBefore) {
      return `${cap} dims to ${lamps} — cold ovens before dawn${tail()}`
    }
    const extraBits = [recBit, starBit, shellBit].filter(Boolean)
    return `${cap} unfed (${[lamps, ...extraBits].join(', ')})`
  }
  const head = [fed ? 'fed' : 'unfed', l.bombarded ? 'shelled' : ''].filter(Boolean).join(', ')
  const detail = [lamps]
  if (!st.winner && Number.isFinite(l.drafted)) detail.push(`+${plural(l.drafted, 'troop')}`)
  if (l.breadPoints > 0 && l.landPoints > 0) detail.push(`+${pts} ★`)
  else if (l.breadPoints > 0) detail.push(`+${l.breadPoints} ★`)
  else if (l.landPoints > 0) detail.push(`Land +${l.landPoints} ★`)
  return `${head} (${detail.join(', ')})`
}

function homeSentences(st) {
  const last = st.history?.at?.(-1)
  if (!last) return null
  const w = homeSide(st, last, 'west')
  const e = homeSide(st, last, 'east')
  if (!w && !e) return null
  return { turn: last.turn, west: w, east: e }
}

/* Concise 1-clause last-turn combat recap grouped by encounter so Turn 2+ never forgets who fought or died. */
function battleRecap(last) {
  const rows = Array.isArray(last?.battles) ? last.battles : []
  if (!rows.length) return ''
  const groups = new Map()
  for (const b of rows) {
    let key
    if (b.kind === 'race') key = `race:${b.to}`
    else if (b.kind === 'intercept') key = `int:${[b.from, b.to].sort().join('|')}`
    else key = `single:${b.side}:${b.index}:${b.to}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(b)
  }
  const list = [...groups.values()]
  list.sort((ga, gb) => {
    const score = (g) => {
      const hasW = g.some((x) => x.side === 'west') ? 200 : 0
      const hasCap = g.some((x) => x.result === 'capture') ? 60 : 0
      const maxA = Math.max(...g.map((x) => x.A || 0))
      return hasW + hasCap + maxA
    }
    return score(gb) - score(ga)
  })
  const lead = list[0]
  const wRow = lead.find((x) => x.side === 'west')
  const eRow = lead.find((x) => x.side === 'east')
  let text = ''
  if (wRow && eRow && wRow.kind === 'race' && eRow.kind === 'race') {
    const place = pname(wRow.to)
    const win = wRow.result === 'capture' ? wRow : eRow.result === 'capture' ? eRow : null
    if (win) {
      const lose = win === wRow ? eRow : wRow
      text = `${win.side === 'west' ? 'West seized' : 'East took'} ${place} (${win.A}–${lose.A})`
    } else if (wRow.A === eRow.A) {
      const lossBit = wRow.attackerLoss === eRow.attackerLoss ? `${wRow.attackerLoss} lost ea.` : `W ${wRow.attackerLoss}/E ${eRow.attackerLoss} lost`
      text = `${place} tied (${wRow.A}–${eRow.A}), ${lossBit}`
    } else {
      text = `${place} guard held (${wRow.A}–${eRow.A} vs D ${wRow.D})`
    }
  } else if (wRow && eRow && wRow.kind === 'intercept') {
    const win = wRow.result === 'capture' ? wRow : eRow.result === 'capture' ? eRow : null
    if (win) {
      text = `${win.side === 'west' ? 'West seized' : 'East took'} ${pname(win.to)} (${win.A}–${win.D + (win.opposingA || 0)})`
    } else {
      text = `Clash on ${pname(wRow.to)}–${pname(eRow.to)} (${wRow.A}–${eRow.A})`
    }
  } else {
    const b = lead[0]
    const place = pname(b.to)
    if (b.result === 'capture') {
      text = `${b.side === 'west' ? 'West seized' : 'East took'} ${place} (${b.A}–${b.D})`
    } else if (b.surrendered > 0) {
      text = `${place} held, ${b.surrendered} ${sideWord(b.side)} surrendered`
    } else {
      text = `${place} held vs ${sideWord(b.side)} (${b.A}–${b.D})`
    }
  }
  if (list.length > 1) text += ` (+${list.length - 1} more)`
  return text
}

function tickerHtml(d, dismissedTurn) {
  if (d.resolving) return ''
  if (d.insp && d.insp.ok === false && d.draft.length) {
    return `<div class="tick is-warn" role="alert"><span class="tk-k">DRAFT BLOCKED</span><span class="tk-t">${esc(d.insp.reason)}</span></div>`
  }
  const ev = Array.isArray(d.vm.lastTurnEvents) ? d.vm.lastTurnEvents : []
  const last = d.st.history?.at?.(-1)
  const h = homeSentences(d.st)
  const recap = battleRecap(last)
  const note = typeof d.vm.revealedNote === 'string' ? d.vm.revealedNote.trim() : ''
  if (!h || (!ev.length && !note && !recap) || dismissedTurn === h.turn) return ''
  // Fold redundant sealed-Bread home-front note directly into East's capital attribution while preserving any combat/owner shift note.
  const isSealedBreadHomeNote = Boolean(
    note &&
      h.east &&
      /^fed\b/i.test(h.east) &&
      /^East['’]s sealed Bread lit\b/i.test(note) &&
      !/shifted|took|held|cut|intercept/i.test(note),
  )
  const eastSentence = isSealedBreadHomeNote
    ? h.east.endsWith(')')
      ? `${h.east.slice(0, -1)} via East's sealed Bread)`
      : `${h.east} via East's sealed Bread`
    : h.east
  const shownNote = isSealedBreadHomeNote ? '' : note
  const formatCapClause = (text, capName, cls) => {
    const eText = esc(text)
    const eCap = esc(capName)
    const idx = eText.indexOf(eCap)
    if (idx >= 0) {
      return `${eText.slice(0, idx)}<b class="${cls}">${eCap}</b>${eText.slice(idx + eCap.length)}`
    }
    return `<b class="${cls}">${eCap}</b> ${eText}`
  }
  const wCapName = pname(CAPITAL.west)
  const eCapName = pname(CAPITAL.east)
  const parts = []
  if (recap) parts.push(`<b class="tk-b">${esc(recap)}</b>`)
  if (h.west) parts.push(formatCapClause(h.west, wCapName, 'tk-w'))
  if (eastSentence) parts.push(formatCapClause(eastSentence, eCapName, 'tk-e'))
  const noteSelfLabeled = /\bsealed\b/i.test(shownNote) || /^East revealed\b/i.test(shownNote)
  if (shownNote) parts.push(noteSelfLabeled ? `<span class="tk-n-txt">${esc(shownNote)}</span>` : `<b class="tk-n">Sealed</b> ${esc(shownNote)}`)
  const plain = [
    recap,
    h.west && (h.west.includes(wCapName) ? h.west : `${wCapName} ${h.west}`),
    eastSentence && (eastSentence.includes(eCapName) ? eastSentence : `${eCapName} ${eastSentence}`),
    shownNote && (noteSelfLabeled ? shownNote : `Sealed ${shownNote}`),
  ]
    .filter(Boolean)
    .join(' | ')
  const tag = recap ? `TURN ${h.turn} RECAP` : `HOME FRONT · TURN ${h.turn}`
  return `<div class="tick" role="status" title="${esc(plain)}"><span class="tk-k">${tag}</span><span class="tk-t">${parts.join('<i class="tk-sep" aria-hidden="true"> | </i>')}</span><button type="button" class="tk-x" data-act="dismiss" data-fk="dismiss" aria-label="Dismiss turn recap">${ic('close')}</button></div>`
}

function chipHtml(d, o, i) {
  const def = ORDER_DEFS[o.type]
  const b = d.battles.find((x) => x.side === 'west' && x.index === i)
  const oc = b ? battleOutcome(b, ownerOf(d.st, o.to)) : null
  const route = o.from && o.to ? `${pname(o.from)} → ${pname(o.to)}` : o.to ? pname(o.to) : ''
  const head = o.n ? `${orderLabel(o)} ${o.n}` : orderLabel(o)
  const reqLoss = Number(RULES.ACTIVE_CONFIG?.homeFront?.reqMoraleLoss ?? 2)
  const runStatus = o.type === 'requisition' ? 'CHIMNEYS GO DARK' : def?.slots === 0 ? 'RESOLVING' : 'IN MOTION'
  const status = d.resolving
    ? runStatus
    : [o.type === 'requisition' ? `Strips ${reqLoss} ${reqLoss === 1 ? 'lamp' : 'lamps'}` : 'Queued', oc ? oc.label : '', def?.slots === 0 ? '0 trains' : ''].filter(Boolean).join(' · ')
  const label = d.resolving
    ? `${orderTitle(o)}. ${runStatus}`
    : `${orderTitle(o)}. ${o.type === 'requisition' ? `${reqWarningText()}. ` : ''}Queued${oc ? `; forecast ${oc.label}, against East's first order and the garrison` : ''}. Remove`
  const stateCls = d.resolving ? ' is-running' : oc ? ` ${oc.cls}` : ''
  return `<div class="qchip slot${stateCls}${def?.slots === 0 ? ' is-free' : ''}" data-slot-idx="${i}"${o.type === 'requisition' ? ` title="${esc(reqWarningText())}"` : ''}>
    <span class="qc-ic">${ic(ORDER_ICON[o.type])}</span>
    <span class="qc-txt"><b>${esc(head)}${route ? ` <i>${esc(route)}</i>` : ''}</b><em>${esc(status)}</em></span>
    ${d.resolving ? '' : `<button type="button" class="qc-x" data-act="remove" data-idx="${i}" data-fk="rm-${i}" aria-label="${esc(label)}" title="Take this order off the timetable">${ic('close')}</button>`}
  </div>`
}

/* Last-train Bread comparison: when West has booked 1+ orders, has exactly 1 train slot left, and Bread is not queued. */
function lastTrainBreadHint(d) {
  if (!d || d.resolving || d.st.winner) return null
  if (d.draft.length === 0 || d.slots.left !== 1) return null
  if (d.draft.some((o) => o.type === 'bread')) return null
  const capName = pname(CAPITAL.west)
  const desc = describeOrder(d.st, 'west', { type: 'bread' }, d.draft)
  if (!desc.ok) {
    return {
      ok: false,
      text: `Last train · Cannot feed ${capName}: ${desc.reason}`,
    }
  }
  const bo = breadOutlook(d)
  if (!bo) return null
  const phrase = (r) => `${plural(r.to, 'lamp')}${r.vol != null ? ` and ${plural(r.vol, 'volunteer')}` : ''}`
  return {
    ok: true,
    text: `Last train · Bread gives ${capName} ${phrase(bo.fed)}. Without it, ${phrase(bo.unfed)}.`,
  }
}

/* Turn 1's one urgent choice, written from East's PUBLIC lead and West's legal replies. Never a sealed order. */
function dilemmaHint(d) {
  const { st, pub } = d
  const capId = CAPITAL.west
  const cap = pname(capId)
  const lead = pub.publicOrders[0]
  const doc = rivalDoc(d)
  const who = surname(doc.name)
  const prov = describeProvince(st, 'west', capId, [])
  const canFeed = prov.actions.some((a) => a.order.type === 'bread' && a.ok)
  if (isMoveOrder(lead) && lead.to) {
    const targetName = pname(lead.to)
    const tOwner = ownerOf(st, lead.to)
    const verb = tOwner === 'west' ? 'defend' : 'contest'
    if (canFeed) return `${who} targets ${targetName}. Click ${cap} to feed, or ${targetName} to ${verb}.`
    return `${who} targets ${targetName}. Click ${targetName} to ${verb}.`
  }
  if (lead) {
    const head = `${who} opens with ${orderLabel(lead)}${lead.to ? ` at ${pname(lead.to)}` : ''}.`
    return canFeed ? `${head} Click ${cap} to feed, or any province to advance.` : `${head} Click any province to answer.`
  }
  return canFeed ? `${who} holds this turn. Click ${cap} to feed, or any province to advance.` : `${who} holds this turn. Click any province to order.`
}

function urgentFeedAvailable(d) {
  if (!d || d.resolving || d.st.winner || d.st.turn < 2) return false
  if (d.st.west.morale > 2 || d.draft.some((o) => o.type === 'bread')) return false
  return Boolean(describeOrder(d.st, 'west', { type: 'bread' }, d.draft)?.ok)
}

function slot1EmptyText(d) {
  const cap = pname(CAPITAL.west)
  if (d.introActive) {
    return 'Train 1 · Awaiting orders'
  }
  if (d.sel != null && d.tgt != null) {
    return `Train 1 · Queue ${pname(d.sel)} → ${pname(d.tgt)}`
  }
  if (d.sel != null) {
    return `Train 1 · Order at ${pname(d.sel)}`
  }
  if (d.st.turn === 1) {
    const lead = d.pub.publicOrders[0]
    if (isMoveOrder(lead) && lead.to) {
      const tOwner = ownerOf(d.st, lead.to)
      const verb = tOwner === 'west' ? 'defend' : 'contest'
      const shortTarget = lead.to === PORT_ID ? 'port' : pname(lead.to)
      return `Train 1 · Feed ${cap} or ${verb} ${shortTarget}`
    }
    return `Train 1 · Feed ${cap} or click a province`
  }
  if (urgentFeedAvailable(d)) {
    return `Train 1 · Feed ${cap}`
  }
  return 'Train 1 · Click any province'
}

function deckHtml(d, dismissedTurn) {
  const { draft, slots, resolving } = d
  const pendingSlots = !resolving && Number.isFinite(slots.previewUsed) && slots.previewUsed !== slots.used
  const pips = Array.from({ length: slots.total }, (_, i) => {
    const cls = i < slots.used ? ' is-used' : pendingSlots && i < slots.previewUsed ? ' is-preview' : ''
    return `<i class="pip${cls}"></i>`
  }).join('')
  const chips = draft.map((o, i) => chipHtml(d, o, i)).join('')
  const breadCue = lastTrainBreadHint(d)
  let holes = ''
  if (!resolving) {
    if (breadCue) {
      holes = breadCue.ok
        ? `<button type="button" class="qhole is-bread-cue" data-act="sel" data-id="${esc(CAPITAL.west)}" data-hover-bread="1" data-fk="last-bread" title="${esc(`${breadCue.text} Hover to preview ${pname(CAPITAL.west)}; click to open.`)}" aria-label="${esc(breadCue.text)}">${ic('bread', 'qh-ic')}<span>${esc(breadCue.text)}</span></button>`
        : `<span class="qhole is-bread-locked" role="note" title="${esc(breadCue.text)}">${ic('lock', 'qh-ic')}<span>${esc(breadCue.text)}</span></span>`
    } else {
      holes = Array.from({ length: Math.max(0, slots.left) }, (_, idx) => `<span class="qhole" aria-hidden="true">${idx === 0 && draft.length === 0 ? esc(slot1EmptyText(d)) : `Train ${draft.length + idx + 1} · Open slot`}</span>`).join('')
    }
  }
  const onboard = isTurn1Onboarding(d)
  const urgentFeed = !d.introActive && !resolving && draft.length === 0 && d.sel == null && urgentFeedAvailable(d)
  const capName = pname(CAPITAL.west)
  const hintText = onboard
    ? "Two trains at dawn — hold Free Port, feed Buda's ovens, or leave the city dark for war."
    : urgentFeed
      ? d.st.west.morale <= 1
        ? `${capName} at ${d.st.west.morale}/${CAPS.morale} lamps — feed to restore combat power.`
        : `${capName} at ${d.st.west.morale}/${CAPS.morale} lamps — feed or lose combat power.`
      : ''
  const hint = hintText ? `<p class="qhint${urgentFeed ? ' is-urgent' : ''}${onboard ? ' is-onboard' : ''}" role="note" title="${esc(hintText)}">${esc(hintText)}</p>` : ''
  const invalid = d.insp && d.insp.ok === false
  const canDispatch = !resolving && draft.length > 0 && !invalid
  const canPass = !resolving && draft.length === 0
  const dispatchWhy = resolving ? '' : draft.length === 0 ? 'Queue an order to dispatch' : invalid ? d.insp.reason : 'Send the booked trains out (Space)'
  const go = resolving
    ? `<button type="button" class="go go-skip" data-act="skip" data-fk="skip">${ic('skip')}<span>SKIP ANIMATION</span></button>`
    : `<button type="button" class="go go-pass" data-act="pass" data-fk="pass"${canPass ? '' : ' disabled aria-disabled="true"'} title="${esc(canPass ? 'End the turn with no orders: East acts unopposed.' : 'Pass is only for an empty timetable.')}"><span>PASS</span></button>
       <button type="button" class="go go-dispatch${canDispatch ? ' is-armed' : ''}" data-act="dispatch" data-fk="dispatch"${canDispatch ? '' : ' disabled aria-disabled="true"'} title="${esc(dispatchWhy)}" aria-label="${esc(canDispatch ? 'Dispatch trains' : `Dispatch trains — ${dispatchWhy}`)}">${canDispatch ? ic('train') : ic('lock', 'go-lock')}<span>DISPATCH TRAINS</span></button>`
  const depTitle = `${slots.used} of ${slots.total} trains booked${pendingSlots ? ` (${slots.previewUsed}/${slots.total} with staged order)` : ''}`
  const depNumHtml = pendingSlots
    ? `<b>${slots.used}<i class="dep-arr" aria-hidden="true">→</i><em class="dep-next">${slots.previewUsed}</em>/${slots.total}</b>`
    : `<b>${slots.used}/${slots.total}</b>`
  return `${tickerHtml(d, dismissedTurn)}
    <div class="bar">
      <div class="dep${pendingSlots ? ' is-preview' : ''}" title="${esc(depTitle)}">${depNumHtml} <span>TRAINS</span><span class="pips" aria-hidden="true">${pips}</span></div>
      <div class="queue${hint ? ' has-hint' : ''}${breadCue ? ' has-bread-cue' : ''}" aria-label="Timetable queue">${chips}${holes}${hint}${draft.length && !resolving ? `<button type="button" class="qclear" data-act="clear" data-fk="clear">Clear</button>` : ''}</div>
      <div class="gos">${go}</div>
    </div>`
}

/* ================================================================ inspector */

const ownerClass = (o) => (o === 'west' ? 'o-west' : o === 'east' ? 'o-east' : 'o-neutral')
const terrainName = (id) => cap1(P[id]?.terrain || '')

function routeChip(d, a, b) {
  const edge = edgeOf(a, b)
  if (!edge) return ''
  const r = getRoutes(d.st, 'west').find((x) => (x.from === edge.from && x.to === edge.to) || (x.from === edge.to && x.to === edge.from))
  const bits = [`<span class="rt-label">${esc(edge.label)}</span>`]
  if (edge.river && r?.riverPenalty > 0) {
    bits.push(`<span class="rt rt-river" title="River crossing: −${r.riverPenalty} attack power">${ic('river')}River −${r.riverPenalty}</span>`)
  }
  if (r && r.mode !== 'rail') {
    const modeLabel = r.mode === 'ice' ? 'ICE · 0 river' : r.mode === 'spur' ? 'YOUR SPUR' : 'CLOSED'
    bits.push(`<span class="rt rt-${r.mode}">${esc(modeLabel)}</span>`)
  }
  return bits.join('')
}

function factsHtml(d, id, prov) {
  const { st, supply } = d
  const tile = st.provinces[id]
  const owner = tile.owner
  const bits = []
  bits.push(`<span class="fact"><b>${prov.regiments}</b> ${prov.regiments === 1 ? 'regiment' : 'regiments'}</span>`)
  if (owner === 'west' || owner === 'east') {
    const cut = supply[owner].cut.includes(id)
    bits.push(cut ? `<span class="fact is-cut">${ic('cut')}CUT OFF</span>` : '<span class="fact is-ok">SUPPLIED</span>')
  }
  for (const s of prov.structures || []) bits.push(`<span class="stamp s-${esc(s)}">${ic(s === 'fort' ? 'fortify' : s === 'works' ? 'works' : s === 'loop' ? 'loop' : 'check')}${esc(STRUCT_NAME[s] || cap1(s))}</span>`)
  const inc = GOODS.filter((k) => prov.income?.[k] > 0).map((k) => `+${prov.income[k]} ${GOOD_NAME[k]}`)
  if (inc.length) bits.push(`<span class="fact is-inc">${esc(inc.join(' '))} / dawn</span>`)
  return `<div class="facts">${bits.join('')}</div>`
}

function pressureHtml(d, id) {
  const rp = d.pressure[id]
  if (!rp?.length) return ''
  return `<p class="warn">${rp.map((o) => `East's lead train, ${esc(orderLabel(o).toLowerCase())} ${o.n} from ${esc(pname(o.from))}, is aimed at ${esc(pname(id))}.`).join(' ')}</p>`
}

/* Pure reconnect-link finder for a friendly (West) isolated pocket; reads only committed state + open routes. */
function findReconnectLink(st, provId, supply) {
  if (!st?.provinces || !provId) return null
  const nb = Array.isArray(NEIGH?.[provId]) ? NEIGH[provId] : []
  if (!nb.length) return null
  const openRoutes = getRoutes(st, 'west').filter((r) => r.open)
  const openAdj = new Map()
  for (const r of openRoutes) {
    if (!openAdj.has(r.from)) openAdj.set(r.from, [])
    if (!openAdj.has(r.to)) openAdj.set(r.to, [])
    openAdj.get(r.from).push(r.to)
    openAdj.get(r.to).push(r.from)
  }
  const suppliedW = new Set(Array.isArray(supply?.west?.supplied) ? supply.west.supplied : [])
  const touchesSupplied = (id) => (openAdj.get(id) || []).some((x) => suppliedW.has(x))
  const directOpen = (openAdj.get(provId) || []).filter((n) => ownerOf(st, n) !== 'west')
  const directBridge = directOpen.find(touchesSupplied)
  if (directBridge) return directBridge
  if (directOpen.length) return directOpen[0]
  // Multi-province pocket: BFS through cut West tiles to find the nearest non-West link bordering the pocket.
  const seen = new Set([provId])
  const q = [provId]
  let fallback = null
  while (q.length) {
    const cur = q.shift()
    for (const nxt of openAdj.get(cur) || []) {
      if (ownerOf(st, nxt) !== 'west') {
        if (touchesSupplied(nxt)) return nxt
        if (!fallback) fallback = nxt
      } else if (!seen.has(nxt)) {
        seen.add(nxt)
        q.push(nxt)
      }
    }
  }
  if (fallback) return fallback
  return nb.find((n) => ownerOf(st, n) !== 'west') || null
}

function isolatedPocketHtml(d, id, prov = null) {
  const st = d?.st
  if (!st?.provinces || !id) return ''
  const owner = ownerOf(st, id)
  if (owner !== 'west' && owner !== 'east') return ''
  const isCut =
    prov && typeof prov.supplied === 'boolean'
      ? !prov.supplied
      : Boolean(d?.supply?.[owner]?.cut?.includes(id))
  if (!isCut) return ''
  const cutPen = Number(RULES.ACTIVE_CONFIG?.combat?.cutPenalty ?? 1)
  if (owner === 'west') {
    const linkId = findReconnectLink(st, id, d?.supply)
    const via = linkId ? `Reconnect via ${pname(linkId)}` : `Reconnect to ${pname(CAPITAL.west)}`
    const msg = `0 dawn output · −${cutPen} combat · ${via}`
    return `<p class="ops-strip is-pocket-west" role="note" title="${esc(`ISOLATED POCKET · ${msg}`)}"><span class="ops-k">ISOLATED POCKET</span><span class="ops-t">${esc(msg)}</span></p>`
  }
  const msg = `Starving at −${cutPen} combat · Strike before East reconnects`
  return `<p class="ops-strip is-pocket-east" role="note" title="${esc(`SEVERED POCKET · ${msg}`)}"><span class="ops-k">SEVERED POCKET</span><span class="ops-t">${esc(msg)}</span></p>`
}

function chokeCalloutHtml(st, provId) {
  const severed = computeChokeCut(st, provId)
  if (!severed.length) return ''
  const owner = ownerOf(st, provId)
  const name = pname(provId)
  const names = severed.map(pname).join(', ')
  const cutPen = Number(RULES.ACTIVE_CONFIG?.combat?.cutPenalty ?? 1)
  if (owner === 'west') {
    const msg = `Hold ${name} or ${names} starve without supply (0 output, −${cutPen} combat).`
    return `<p class="ops-strip is-spine" role="note" title="${esc(`LIFELINE · ${msg}`)}"><span class="ops-k">LIFELINE</span><span class="ops-t">${esc(msg)}</span></p>`
  }
  if (owner === 'east') {
    const msg = `Seize ${name} to trap ${names} behind enemy steel (0 output, no relief).`
    return `<p class="ops-strip is-cut-target" role="note" title="${esc(`SEVER SPINE · ${msg}`)}"><span class="ops-k">SEVER SPINE</span><span class="ops-t">${esc(msg)}</span></p>`
  }
  return ''
}

function overflowStripHtml(d, id) {
  if (!d || (id !== CAPITAL.west && id !== PORT_ID)) return ''
  const keys = id === PORT_ID ? ['grain', 'steel', 'shells'] : GOODS
  const spills = keys.map((k) => westOverflowNudge(k, d)).filter(Boolean)
  if (!spills.length) return ''
  return spills
    .map((s) => `<p class="ops-strip is-overflow" role="note" title="${esc(s.text)}"><span class="ops-k">STORES FULL</span><span class="ops-t">${esc(s.body || s.text.replace(/^STORES FULL:\s*/i, ''))}</span></p>`)
    .join('')
}

/* Factorio-grade throughput ROI & seasonal embargo countdown for infrastructure and Free Port trade cards. */
function orderRoiInfo(d, o) {
  const st = d?.st
  if (!st || !o?.type) return null
  const maxT = st.maxTurns || 10
  const remTurns = Math.max(0, maxT - (st.turn || 1))
  if (o.type === 'loop') {
    const extra = Number(RULES.ACTIVE_CONFIG?.rails?.loopExtraSlot ?? 1)
    if (remTurns >= 1) {
      const totalExtra = remTurns * extra
      return { text: `Third war train every dawn · +${totalExtra} ${totalExtra === 1 ? 'train' : 'trains'} before Armistice`, urgent: false }
    }
    return { text: 'Final turn — no remaining dawns for extra departures', urgent: false, muted: true }
  }
  if (o.type === 'works') {
    const yld = Number(RULES.ACTIVE_CONFIG?.economy?.worksShellYield ?? 1)
    if (remTurns >= 1) {
      return { text: `Munitions foundry · +${yld} ${yld === 1 ? 'Shell' : 'Shells'} every dawn (+${remTurns * yld} before Armistice)`, urgent: false }
    }
    return { text: 'Final turn — no remaining dawns for Shell output', urgent: false, muted: true }
  }
  if (o.type === 'spur') {
    if (d.season?.fordFrozen) return null
    const freezeTurn = SEASON_DEFS.find((s) => s.fordFrozen)?.first ?? 8
    return { text: `Northern rail flank · opens before Turn ${freezeTurn} ice`, urgent: false }
  }
  if (o.type === 'tradeGrain' || o.type === 'tradeSteel') {
    if (d.season?.portFrozen) return null
    const freezeTurn = SEASON_DEFS.find((s) => s.portFrozen)?.first ?? 8
    const left = freezeTurn - (st.turn || 1)
    if (left === 1) return { text: 'FINAL TRADE — Harbor locks next dawn!', urgent: true }
    if (left > 1) return { text: `Port trade · locks Turn ${freezeTurn} (${left} turns left)`, urgent: false }
    return null
  }
  return null
}

/* What feeding Buda changes by dusk, read from the public preview ledger and the rules' own draft count.
   The final turn has no dawn, so no volunteers are promised there. */
function breadOutlook(d) {
  const hasBread = d.draft.some((o) => o.type === 'bread')
  const without = hasBread ? d.draft.filter((o) => o.type !== 'bread') : d.draft
  const withB = hasBread ? d.draft : [...d.draft, { type: 'bread' }]
  const a = preview(d.st, without, d.rivalOrders)
  const b = preview(d.st, withB, d.rivalOrders)
  if (!a.ok || !b.ok) return null
  const row = (p) => {
    const l = p.next.history.at(-1)?.ledger?.west
    if (!l) return null
    const dawn = !p.next.winner && d.st.turn < d.st.maxTurns
    return { from: l.moraleBefore, to: l.moraleAfter, vol: dawn ? l.drafted : null }
  }
  const fed = row(b)
  const unfed = row(a)
  if (!fed || !unfed) return null
  const say = (r) => `${r.from} → ${r.to} lamps${r.vol != null ? ` · ${plural(r.vol, 'volunteer')} at dawn` : ''}`
  return { fed, unfed, text: `Fed: ${say(fed)}. Unfed: ${say(unfed)}.` }
}

function actionHtml(d, reg, a) {
  const o = a.order
  const key = reg.push(o) - 1
  const built = isBuilt(d, o)
  const qi = d.draft.findIndex((x) => sameTarget(x, o))
  const locked = !a.ok && !built && qi < 0
  const cls = ['act', locked ? 'is-locked' : '', built ? 'is-built' : '', qi >= 0 ? 'is-queued' : ''].filter(Boolean).join(' ')
  const cost = costText(a.cost)
  const stamp = built ? '<span class="act-stamp is-built">BUILT</span>' : qi >= 0 ? '<span class="act-stamp is-queued">QUEUED · tap to take back</span>' : ''
  const roi = !built ? orderRoiInfo(d, o) : null
  const label = `${a.label}. ${cost}. ${a.effect}${roi ? ` ${roi.text}` : ''}${locked ? ` Locked: ${a.reason}` : ''}${built ? ' Built.' : ''}${qi >= 0 ? ' Queued.' : ''}`
  return `<button type="button" class="${cls}" data-act="act" data-ak="${key}" data-fk="act-${o.type}-${o.to || ''}"${locked || built ? ' aria-disabled="true"' : ''} aria-label="${esc(label)}">
    <span class="act-top">${ic(ORDER_ICON[o.type])}<b class="act-name">${esc(a.label)}</b><span class="act-cost">${esc(cost)}</span></span>
    <span class="act-fx">${esc(a.effect)}</span>
    ${roi ? `<span class="act-roi${roi.urgent ? ' is-urgent' : ''}${roi.muted ? ' is-muted' : ''}">${esc(roi.text)}</span>` : ''}
    ${o.type === 'bread' && !built ? (() => { const bo = breadOutlook(d); return bo ? `<span class="act-tm">${esc(bo.text)}</span>` : '' })() : ''}
    ${o.type === 'requisition' && !built ? `<span class="act-tm is-req-warn">${esc(reqWarningText())}</span>` : ''}
    ${locked ? `<span class="act-lock">${ic('lock')}${esc(a.reason)}</span>` : ''}
    ${stamp}
  </button>`
}

function isBuilt(d, o) {
  const { st } = d
  if (o.type === 'fortify') return Boolean(st.provinces[o.to]?.structures.includes('fort'))
  if (o.type === 'works') return Boolean(st.provinces[o.to]?.structures.includes('works'))
  if (o.type === 'loop') return Boolean(st.provinces[CAPITAL.west]?.structures.includes('loop'))
  if (o.type === 'spur') return Boolean(st.west.spur)
  return false
}

function isThreeWayRace(b) {
  return Boolean(b && b.opposingA != null && b.kind !== 'intercept')
}

/* Owner-aware combat outcome stamp — never lies "HOLDS" when East captures a neutral crossing or takes West land. */
function battleOutcome(b, prevOwner = undefined) {
  if (!b) return { label: '', cls: '' }
  if (b.result === 'intercept') return { label: 'INTERCEPT', cls: 'res-intercept' }
  const before =
    prevOwner !== undefined
      ? prevOwner
      : b.kind === 'race'
        ? null
        : b.result === 'capture'
          ? otherSide(b.side)
          : b.ownerAfter
  if (b.ownerAfter === 'east') {
    if (before !== 'east') return { label: 'EAST TAKES', cls: 'res-danger' }
    return { label: 'EAST HOLDS', cls: 'res-repelled' }
  }
  if (b.ownerAfter === 'west') {
    if (b.result === 'capture' || before !== 'west') return { label: 'WEST TAKES', cls: 'res-capture' }
    return { label: 'WEST HOLDS', cls: 'res-capture' }
  }
  if (isThreeWayRace(b) && b.A === b.opposingA) {
    return { label: 'TIED · NEUTRAL', cls: 'res-tied' }
  }
  return { label: 'GUARD HOLDS', cls: 'res-guard' }
}

function compactBattleSummaryHtml(b) {
  if (!b) return ''
  if (isThreeWayRace(b)) {
    return `<span class="av av-3way" title="West (You) ${b.A} · Guard ${b.D} · East ${b.opposingA}">W ${b.A} · G ${b.D} · E ${b.opposingA}</span>`
  }
  if (b.opposingA != null) {
    return `<span class="av">A ${b.A} <em class="av-v">v</em> D ${b.D} + ${b.opposingA}</span>`
  }
  return `<span class="av">A ${b.A} <em class="av-v">v</em> D ${b.D}</span>`
}

function modeRowHtml(d, reg, id, order, desc, kind) {
  const f = forecastFor(d, order)
  const key = reg.push(order) - 1
  const b = f.ok ? f.battle : null
  const oc = b ? battleOutcome(b, ownerOf(d.st, id)) : null
  const free = desc.ok
  const head = `${desc.label} ${order.n}`
  const cost = costText(desc.cost)
  const tail = b
    ? `<span class="mode-stamp ${oc.cls}">${oc.label}</span><span class="mode-av">${compactBattleSummaryHtml(b)}</span>`
    : `<span class="act-lock">${ic('lock')}${esc(desc.reason || f.reason)}</span>`
  return `<button type="button" class="mode${free ? '' : ' is-locked'}" data-act="open" data-id="${esc(id)}" data-kind="${kind}" data-ak="${key}" data-fk="open-${id}-${kind}">
    <span class="mode-top">${ic(ORDER_ICON[order.type])}<b>${esc(head)}</b><span class="act-cost">${esc(cost)}</span></span>
    <span class="mode-bot">${tail}</span>
  </button>`
}

function targetCardHtml(d, reg, from, to, prov) {
  const tile = d.st.provinces[to]
  const owner = tile.owner
  const find = (type) => prov.actions.find((a) => a.order.type === type && a.order.to === to)
  const maxN = Math.max(1, find('march')?.order.n ?? prov.regiments - 1)
  const mk = (type) => find(type) || { order: { type, from, to, n: maxN }, ...describeOrder(d.st, 'west', { type, from, to, n: maxN }, d.draft) }
  const m = mk('march')
  const a = mk('assault')
  return `<div class="tgt ${ownerClass(owner)}">
    <button type="button" class="tgt-h" data-act="open" data-id="${esc(to)}" data-kind="march" data-fk="open-${to}">
      ${flagSvg(owner)}<span class="tgt-n"><b>${esc(pname(to))}</b><i>${sideWord(owner)} · ${tile.regiments} ${tile.regiments === 1 ? 'regiment' : 'regiments'}</i></span>
      <span class="tgt-r">${routeChip(d, from, to)}</span>
    </button>
    ${modeRowHtml(d, reg, to, m.order, m, 'march')}
    ${modeRowHtml(d, reg, to, a.order, a, 'assault')}
  </div>`
}

function reinforceRowHtml(d, reg, a) {
  const o = a.order
  const key = reg.push(o) - 1
  return `<button type="button" class="mode rein${a.ok ? '' : ' is-locked'}" data-act="open" data-id="${esc(o.to)}" data-kind="reinforce" data-ak="${key}" data-fk="open-${o.to}-r">
    <span class="mode-top">${ic('reinforce')}<b>Reinforce → ${esc(pname(o.to))}</b><span class="act-cost">up to ${o.n}</span></span>
    ${a.ok ? '' : `<span class="mode-bot"><span class="act-lock">${ic('lock')}${esc(a.reason)}</span></span>`}
  </button>`
}

function headerHtml(d, id, subtitle = '') {
  const tile = d.st.provinces[id]
  const owner = tile.owner
  return `<header class="in-h ${ownerClass(owner)}">
    ${flagSvg(owner, 'in-flag')}
    <div class="in-t"><h2>${esc(pname(id))}</h2><p>${sideWord(owner)} · ${esc(terrainName(id))}${subtitle ? ` · ${esc(subtitle)}` : ''}</p></div>
    <button type="button" class="in-x" data-act="sel-clear" data-fk="in-x" aria-label="Close inspector">${ic('close')}</button>
  </header>`
}

function originHtml(d, reg, id) {
  const prov = describeProvince(d.st, 'west', id, d.draft)
  const nb = NEIGH[id] || []
  const hostile = nb.filter((n) => ownerOf(d.st, n) !== 'west')
  const reins = prov.actions.filter((a) => a.order.type === 'reinforce')
  const local = LOCAL_ORDER.map((t) => prov.actions.find((a) => a.order.type === t)).filter(Boolean)
  const showLeadCaveat = hostile.length > 0 && d.pub.mode === 'lead_train' && !d.pub.holds
  return `${headerHtml(d, id, 'your province')}
    <div class="in-b">
      ${factsHtml(d, id, prov)}
      ${pressureHtml(d, id)}
      ${isolatedPocketHtml(d, id, prov)}
      ${breadCrisisHtml(d, id)}
      ${chokeCalloutHtml(d.st, id)}
      ${overflowStripHtml(d, id)}
      ${hostile.length ? `<h3>Cross the line</h3>${showLeadCaveat ? `<p class="fc-sub">${esc(forecastCopy(d.pub).head)}</p>` : ''}${hostile.map((to) => targetCardHtml(d, reg, id, to, prov)).join('')}` : ''}
      ${reins.length ? `<h3>Reinforce</h3><div class="reins">${reins.map((a) => reinforceRowHtml(d, reg, a)).join('')}</div>` : ''}
      ${local.length ? `<h3>At ${esc(pname(id))}</h3><div class="acts">${local.map((a) => actionHtml(d, reg, a)).join('')}</div>` : ''}
      ${!hostile.length && !reins.length && !local.length ? '<p class="muted">Nothing to order here.</p>' : ''}
    </div>`
}

function readOnlyHtml(d, reg, id) {
  const owner = d.st.provinces[id].owner
  const prov = describeProvince(d.st, owner || 'west', id, [])
  const friends = (NEIGH[id] || []).filter((n) => ownerOf(d.st, n) === 'west')
  const origins = friends
    .map((f) => {
      const reg2 = describeProvince(d.st, 'west', f, d.draft)
      return `<button type="button" class="origin" data-act="origin" data-id="${esc(f)}" data-fk="origin-${f}">${flagSvg('west')}<span><b>Select as origin</b><i>${esc(pname(f))} · ${reg2.regiments} ${reg2.regiments === 1 ? 'regiment' : 'regiments'}</i></span>${routeChip(d, f, id) ? `<span class="tgt-r">${routeChip(d, f, id)}</span>` : ''}</button>`
    })
    .join('')
  return `${headerHtml(d, id, owner ? 'rival territory' : 'unclaimed')}
    <div class="in-b">
      ${factsHtml(d, id, prov)}
      ${pressureHtml(d, id)}
      ${isolatedPocketHtml(d, id, prov)}
      ${chokeCalloutHtml(d.st, id)}
      <p class="muted">Read-only. Nothing is spent by looking.</p>
      ${origins ? `<h3>Attack from</h3><div class="origins">${origins}</div>` : '<p class="muted">None of your provinces borders this one.</p>'}
    </div>`
}

function stepperHtml(n, max, leave) {
  return `<div class="step" role="group" aria-label="Regiments to send">
    <span class="step-l">Send</span>
    <button type="button" class="step-b" data-act="step" data-d="-1" data-fk="step-m"${n <= 1 ? ' disabled aria-disabled="true"' : ''} aria-label="Send one fewer regiment">${ic('minus')}</button>
    <b class="step-n" aria-live="polite">${n}</b>
    <button type="button" class="step-b" data-act="step" data-d="1" data-fk="step-p"${n >= max ? ' disabled aria-disabled="true"' : ''} aria-label="Send one more regiment">${ic('plus')}</button>
    <span class="step-r">leaves ${leave} (max ${max})</span>
  </div>`
}

function pillsHtml(list) {
  return list.length ? `<div class="pills">${list.map((p) => `<span class="pill ${p.cls || ''}">${esc(p.t)}</span>`).join('')}</div>` : ''
}

function powerFormulaText(n, { morale = 0, cut = 0, river = 0, barrage = 0, monitor = 0, total = n } = {}) {
  const bits = [String(n)]
  if (morale > 0) bits.push(`+ ${morale} morale`)
  else if (morale < 0) bits.push(`− ${Math.abs(morale)} morale`)
  if (cut > 0) bits.push(`− ${cut} cut`)
  if (river > 0) bits.push(`− ${river} river`)
  if (barrage > 0) bits.push(`+ ${barrage} barrage`)
  if (monitor > 0) bits.push(`+ ${monitor} monitor`)
  return `${bits.join(' ')} = ${total}`
}

/**
 * The border comparison, conditional until the whistle. All numbers come from the forecast's battle against
 * East's PUBLIC lead train + garrison; the morale pills use the rules' own resolveBonus (describeTurn).
 */
function battleHtml(d, b, to, from) {
  const wb = d.turnW.resolveBonus
  const cutPen = Number(RULES.ACTIVE_CONFIG?.combat?.cutPenalty ?? 1)
  const owner = ownerOf(d.st, to)
  const db = owner === 'west' || owner === 'east' ? describeTurn(d.st, owner).resolveBonus : 0
  const opp = b.opposingA
  const threeWay = isThreeWayRace(b)
  const aPills = [{ t: threeWay ? `${b.n} reg` : plural(b.n, 'regiment'), cls: 'p-base' }]
  if (wb) aPills.push({ t: `Morale ${signed(wb)}`, cls: wb > 0 ? 'p-up' : 'p-dn' })
  if (b.cutOrigin) aPills.push({ t: `Cut −${b.cutOrigin * cutPen}`, cls: 'p-dn' })
  if (b.riverPenalty) aPills.push({ t: `River −${b.riverPenalty}`, cls: 'p-dn' })
  if (b.barrage) aPills.push({ t: `Barrage +${b.barrage}`, cls: 'p-up' })
  const wBaseSum = Math.max(0, b.n + wb - b.cutOrigin * cutPen - b.riverPenalty + b.barrage)
  if (b.A > wBaseSum) aPills.push({ t: `Monitor +${b.A - wBaseSum}`, cls: 'p-up' })
  const dPills = owner ? [{ t: `Garrison ${b.resting}`, cls: 'p-base' }] : [{ t: `Neutral guard (${b.D})`, cls: 'p-base' }]
  if (owner && db) dPills.push({ t: `Morale ${signed(db)}`, cls: db > 0 ? 'p-up' : 'p-dn' })
  if (b.cutTarget) dPills.push({ t: `Cut −${b.cutTarget * cutPen}`, cls: 'p-dn' })
  if (b.fort) dPills.push({ t: `Fort +${b.fort}`, cls: 'p-up' })
  const fc = forecastCopy(d.pub)
  const oc = battleOutcome(b, owner)
  let summaryNote = ''
  let cmpHtml = ''
  if (threeWay) {
    const lead = d.pressure[to]?.[0] || null
    const ef = lead ? forecastCombat(d.st, 'east', lead, [], []) : null
    const eb = ef?.ok ? ef.battle : null
    const eMod = d.turnE.resolveBonus
    const ePills = []
    let eastFormula = ''
    let eastRegTag = ''
    if (eb) {
      const eCut = eb.cutOrigin * cutPen
      const eRiver = eb.riverPenalty || 0
      const eBar = eb.barrage || 0
      const eBaseSum = Math.max(0, eb.n + eMod - eCut - eRiver + eBar)
      const eMon = eb.A > eBaseSum ? eb.A - eBaseSum : 0
      eastFormula = powerFormulaText(eb.n, { morale: eMod, cut: eCut, river: eRiver, barrage: eBar, monitor: eMon, total: opp })
      eastRegTag = `${eb.n} reg · A${opp}`
      ePills.push({ t: `${eb.n} reg`, cls: 'p-base' })
      if (eMod) ePills.push({ t: `Morale ${signed(eMod)}`, cls: eMod > 0 ? 'p-up' : 'p-dn' })
      if (eCut) ePills.push({ t: `Cut −${eCut}`, cls: 'p-dn' })
      if (eRiver) ePills.push({ t: `River −${eRiver}`, cls: 'p-dn' })
      if (eBar) ePills.push({ t: `Barrage +${eBar}`, cls: 'p-up' })
      if (eMon > 0) ePills.push({ t: `Monitor +${eMon}`, cls: 'p-up' })
    } else if (lead) {
      const eCut = lead.from && d.supply.east.cut.includes(lead.from) ? cutPen : 0
      const eRoute = lead.from ? getRoutes(d.st, 'east').find((r) => (r.from === lead.from && r.to === to) || (r.from === to && r.to === lead.from)) : null
      const eRiver = eRoute?.riverPenalty || 0
      const eBar = lead.type === 'assault' ? Number(RULES.ACTIVE_CONFIG?.combat?.assaultBarrage ?? 2) : 0
      if (lead.n) {
        eastFormula = powerFormulaText(lead.n, { morale: eMod, cut: eCut, river: eRiver, barrage: eBar, total: opp })
        eastRegTag = `${lead.n} reg · A${opp}`
      }
      ePills.push({ t: lead.n ? `${lead.n} reg` : 'Lead train', cls: 'p-base' })
      if (eMod) ePills.push({ t: `Morale ${signed(eMod)}`, cls: eMod > 0 ? 'p-up' : 'p-dn' })
      if (eCut) ePills.push({ t: `Cut −${eCut}`, cls: 'p-dn' })
      if (eRiver) ePills.push({ t: `River −${eRiver}`, cls: 'p-dn' })
      if (eBar) ePills.push({ t: `Barrage +${eBar}`, cls: 'p-up' })
    } else {
      ePills.push({ t: 'Lead train', cls: 'p-base' })
    }
    const gPills = owner ? [{ t: `Garrison ${b.resting}`, cls: 'p-base' }] : [{ t: 'Neutral', cls: 'p-base' }]
    if (b.fort) gPills.push({ t: `Fort +${b.fort}`, cls: 'p-up' })
    const westRegTag = `${b.n} reg · A${b.A}`
    cmpHtml = `<div class="cmp is-3way" role="group" aria-label="Three-way contested crossing: West (You) A ${b.A}, Guard D ${b.D}, East A ${opp}${eastFormula ? ` (${eastFormula})` : ''}">
      <div class="cmp-side is-a"><small>WEST · YOU</small><b class="cmp-big">A ${b.A}</b><span class="cmp-eq-tag">${esc(westRegTag)}</span>${pillsHtml(aPills)}</div>
      <div class="cmp-side is-g"><small>GUARD</small><b class="cmp-big">D ${b.D}</b>${pillsHtml(gPills)}</div>
      <div class="cmp-side is-e" title="${esc(eastFormula ? `East attack power: ${eastFormula}` : `East attack power A ${opp}`)}"><small>EAST</small><b class="cmp-big">A ${opp}</b>${eastRegTag ? `<span class="cmp-eq-tag">${esc(eastRegTag)}</span>` : ''}${pillsHtml(ePills)}</div>
    </div>`
    const eastExplain = eastFormula ? `East: ${eastFormula}. ` : ''
    summaryNote = `${eastExplain}3-way race: must beat D ${b.D} and rival.${fc.note ? ` ${fc.note}` : ''}`
  } else {
    let dShown = `D ${b.D}`
    if (opp != null && b.kind === 'intercept') {
      dShown = `D ${b.D} + ${opp}`
      summaryNote = `Head-on intercept: must beat D ${b.D} + ${opp} = ${b.D + opp}.${fc.note ? ` ${fc.note}` : ''}`
    } else if (fc.note) {
      summaryNote = fc.note
    }
    cmpHtml = `<div class="cmp">
      <div class="cmp-side is-a"><small>ATTACK</small><b class="cmp-big">A ${b.A}</b>${pillsHtml(aPills)}</div>
      <div class="cmp-vs">v</div>
      <div class="cmp-side is-d"><small>DEFENCE</small><b class="cmp-big">${esc(dShown)}</b>${pillsHtml(dPills)}</div>
    </div>`
  }
  const lost = `${b.attackerLoss} lost`
  let after
  if (b.result === 'capture') {
    after = `Takes ${esc(pname(to))} · ${b.occupiers} occupy · ${lost}${b.defenderLoss ? ` · ${plural(b.defenderLoss, 'defender')} removed` : ''}`
  } else {
    const bits = []
    if (b.returned) bits.push(`${b.returned} return`)
    if (b.surrendered) bits.push(`${b.surrendered} surrender`)
    const leadPhrase =
      b.result === 'intercept'
        ? 'Columns meet'
        : threeWay && b.ownerAfter === 'east'
          ? `East takes ${esc(pname(to))} (${opp} v ${b.A})`
          : threeWay && b.ownerAfter == null && b.A === opp
            ? `Tied race (${b.A}–${opp}) · neutral holds`
            : threeWay && b.ownerAfter == null
              ? `Guard holds (${b.A} v ${opp} vs D ${b.D})`
              : owner === 'east'
                ? 'East holds'
                : owner === 'west'
                  ? 'West holds'
                  : 'Guard holds'
    after = `${leadPhrase} · ${bits.join(' · ') || 'no survivors'} · ${lost}`
  }
  return `<p class="fc-head" title="${esc(fc.head)}">${esc(fc.head)}</p>
  <div class="verdict is-compact ${oc.cls}" role="status">
    <div class="v-txt"><span class="v-body">${after}</span><span class="v-flag ${ownerClass(b.ownerAfter)}">${flagSvg(b.ownerAfter)}<b>${sideWord(b.ownerAfter)}</b></span></div>
  </div>
  ${cmpHtml}
  ${summaryNote ? `<p class="opp">${esc(summaryNote)}</p>` : ''}`
}

/* The engine's generic March line reads oddly against a defended province; say what the column is actually doing. */
function effectText(desc, kind, ownerAfterTarget) {
  const e = String(desc?.effect ?? '')
  if (kind === 'march' && ownerAfterTarget !== 'west' && /^Moves the column over an open route\.?$/.test(e)) {
    return ownerAfterTarget === 'east' ? "Forces the crossing against East's garrison." : 'Forces the crossing against the neutral guard.'
  }
  return e
}

/**
 * The inspector model: markup, order registry and the staged (not yet booked) order.
 * stage = {key, n, kind, want}; returns the stage to keep.
 */
function inspectorModel(d, stage) {
  const { st, sel, tgt } = d
  if (sel == null && tgt == null) return null
  const reg = []
  const adj = (a, b) => (NEIGH[a] || []).includes(b)
  let mode
  let focus
  if (sel != null && ownerOf(st, sel) === 'west') {
    focus = sel
    if (tgt != null && tgt !== sel && ownerOf(st, tgt) === 'west') mode = 'reinforce'
    else if (tgt != null && tgt !== sel && adj(sel, tgt)) mode = 'compare'
    else mode = 'origin'
  } else {
    focus = sel ?? tgt
    mode = 'inspect'
  }
  if (!st.provinces[focus]) return null

  if (mode === 'origin') return { mode, focus, html: originHtml(d, reg, focus), reg, stage: { key: '', n: null, kind: 'march', want: stage.want }, staged: null, battle: null }
  if (mode === 'inspect') return { mode, focus, html: readOnlyHtml(d, reg, focus), reg, stage: { key: '', n: null, kind: 'march', want: stage.want }, staged: null, battle: null }

  const from = sel
  const to = tgt
  const key = `${from}>${to}`
  const prov = describeProvince(st, 'west', from, d.draft)
  let kind = stage.key === key ? stage.kind : stage.want && stage.want.to === to ? stage.want.kind : mode === 'reinforce' ? 'reinforce' : 'march'
  if (mode === 'reinforce') kind = 'reinforce'
  else if (kind !== 'assault') kind = 'march'
  const find = (type) => prov.actions.find((a) => a.order.type === type && a.order.to === to)
  const base = find(kind === 'reinforce' ? 'reinforce' : 'march')
  const max = Math.max(1, base?.order.n ?? prov.regiments - 1)
  const n = clamp(stage.key === key && stage.n != null ? stage.n : max, 1, max)
  const leave = Math.max(1, prov.regiments - n)
  const order = { type: kind, from, to, n }
  const desc = describeOrder(st, 'west', order, d.draft)
  const nextStage = { key, n, kind, want: null }
  const toTile = st.provinces[to]
  const title = `${pname(from)} → ${pname(to)}`
  let body

  if (mode === 'reinforce') {
    const toProv = describeProvince(st, 'west', to, d.draft)
    body = `<div class="in-route">${flagSvg('west')}<b>${esc(pname(from))}</b>${ic('chevron')}<b>${esc(pname(to))}</b></div>
      ${stepperHtml(n, max, leave)}
      <p class="calc">${esc(pname(from))} keeps <b>${leave}</b> · ${esc(pname(to))} becomes <b>${toProv.regiments + n}</b>.</p>
      <p class="effect">${esc(desc.effect)}</p>`
  } else {
    const dM = describeOrder(st, 'west', { type: 'march', from, to, n }, d.draft)
    const dA = describeOrder(st, 'west', { type: 'assault', from, to, n }, d.draft)
    const fM = forecastFor(d, { type: 'march', from, to, n })
    const fA = forecastFor(d, { type: 'assault', from, to, n })
    const bM = fM.ok ? fM.battle : null
    const bA = fA.ok ? fA.battle : null
    // why spend Shells: state real strategic stakes (ownership swing first, then result/losses)
    let why = ''
    let whyNone = false
    if (bM && bA) {
      const power = bA.A - bM.A
      const saved = bM.attackerLoss - bA.attackerLoss
      const place = pname(to)
      if (power <= 0) {
        why = 'no gain'
        whyNone = true
      } else if (bM.ownerAfter !== bA.ownerAfter) {
        if (bM.ownerAfter === 'east' && bA.ownerAfter == null) {
          why = `Stops East taking ${place} (+${power} power)`
        } else if (bM.ownerAfter === 'east' && bA.ownerAfter === 'west') {
          why = `Takes ${place} and stops East (+${power} power)`
        } else if (bA.ownerAfter === 'west') {
          why = `Takes ${place} (+${power} power)`
        } else {
          why = `Shifts control of ${place} (+${power} power)`
        }
      } else if (bM.result !== bA.result) {
        why = bA.result === 'capture' ? `Takes ${place} (+${power} power)` : `Changes the battle result (+${power} power)`
      } else if (saved > 0) {
        why = `Saves ${plural(saved, 'regiment')} (+${power} power)`
      } else {
        why = `+${power} power · same outcome vs East's known order`
        whyNone = true
      }
    }
    const seg = (k, dd, ff) => {
      const b = ff.ok ? ff.battle : null
      const oc = b ? battleOutcome(b, toTile.owner) : null
      const subLine = k === 'assault'
        ? `<span class="seg-cost" title="Assault costs ${esc(costText(dd.cost))}">${ic('shells')}<span class="seg-c">${esc(costText(dd.cost))}</span></span>`
        : '<span class="seg-cost is-free">No shells</span>'
      const resLine = b
        ? `<i class="seg-stamp ${oc.cls}">${oc.label}</i>`
        : `<span class="seg-err">${esc(dd.reason || ff.reason)}</span>`
      const powLine = b
        ? `<span class="seg-pow-row"><span class="seg-pow" title="West attack power ${b.A}">A ${b.A}</span></span>`
        : ''
      return `<button type="button" class="seg${kind === k ? ' is-on' : ''}${dd.ok ? '' : ' is-locked'}" role="radio" aria-checked="${kind === k}" data-act="kind" data-kind="${k}" data-fk="kind-${k}">
        <b class="seg-h">${esc(dd.label)}</b>
        <span class="seg-sub">${subLine}</span>
        <span class="seg-res">${resLine}</span>
        ${powLine}
      </button>`
    }
    const cur = kind === 'assault' ? fA : fM
    const battle = cur.ok ? cur.battle : null
    const edge = edgeOf(from, to)
    body = `<div class="in-route">${flagSvg('west')}<b>${esc(pname(from))}</b>${ic('chevron')}${flagSvg(toTile.owner)}<b>${esc(pname(to))}</b></div>
      <div class="in-rt">${routeChip(d, from, to)}</div>
      ${isolatedPocketHtml(d, to) || isolatedPocketHtml(d, from, prov)}
      ${chokeCalloutHtml(d.st, to)}
      <div class="segs" role="radiogroup" aria-label="March or Assault">${seg('march', dM, fM)}${seg('assault', dA, fA)}</div>
      ${why ? `<p class="seg-why${whyNone ? ' is-none' : ''}"><b>ASSAULT:</b> ${esc(why)}</p>` : ''}
      ${stepperHtml(n, max, leave)}
      ${battle ? battleHtml(d, battle, to, from) : `<p class="muted">${esc(cur.reason || desc.reason)}</p>`}`
    nextStage.battle = battle
    nextStage.edge = edge?.label
  }
  const lockLine = desc.ok ? '' : `<p class="lockline">${ic('lock')}<span>${esc(desc.reason)}</span></p>`
  const ctaLabel = kind === 'assault' ? 'QUEUE ASSAULT' : kind === 'reinforce' ? 'QUEUE REINFORCE' : 'QUEUE MARCH'
  const html = `${headerHtml(d, to, mode === 'reinforce' ? 'reinforce' : '')}
    <div class="in-b is-compare" aria-label="${esc(title)}">
      ${body}
      ${lockLine}
      <div class="in-cost"><span>${ic('train')}${desc.slots ? `${plural(desc.slots, 'train')} · ${esc(costText(desc.cost))}` : `no train · ${esc(costText(desc.cost))}`}</span></div>
      <button type="button" class="queue-btn" data-act="queue-stage" data-fk="queue-stage"${desc.ok ? '' : ' disabled aria-disabled="true"'}>${ctaLabel}</button>
      ${mode === 'reinforce' ? `<button type="button" class="origin" data-act="origin" data-id="${esc(to)}" data-fk="origin-${esc(to)}">${flagSvg('west')}<span><b>Select as origin</b><i>${esc(pname(to))}</i></span></button>` : ''}
      <p class="hint">Nothing spent until Dispatch Trains.</p>
    </div>`
  return { mode, focus: to, html, reg, stage: nextStage, staged: desc.ok || mode === 'compare' ? order : null, battle: nextStage.battle || null, from, to }
}

/* ============================================================== map badges */

function isFreezeSeason(season) {
  return Boolean(season && (season.id === 'freeze' || season.fordFrozen || (Number.isFinite(season.t) && season.t >= 0.7)))
}

const SEAM_TAG_DEFAULT_H = 21
const SEAM_NORTH_LIFT = Math.max(30, Math.round(SEAM_TAG_DEFAULT_H + 8))
const SEAM_STACK_GAP = 5
const PB_ROW_DEFAULT_H = 24

function computeThreatOffset(here, o0, opts = {}) {
  const {
    comparingPower = false,
    scale = 1,
    side = 'r',
    rowH = PB_ROW_DEFAULT_H,
    seamY = null,
    rowCenterY: explicitRowCenterY = null,
    stackGap = null,
  } = opts
  const extraLift = comparingPower
    ? Number.isFinite(stackGap)
      ? stackGap
      : Math.round(SEAM_STACK_GAP * scale)
    : 0
  let tx = side === 'r' ? Math.round(68 * scale) : -Math.round(68 * scale)
  let ty = comparingPower ? -Math.round(64 * scale) - extraLift : 0
  if (o0 && here && Number.isFinite(o0.x) && Number.isFinite(here.x) && Number.isFinite(o0.y) && Number.isFinite(here.y)) {
    const vx = o0.x - here.x
    const vy = o0.y - here.y
    const dist = Math.hypot(vx, vy)
    if (dist > 1) {
      const reach = clamp(dist * 0.4, Math.round(64 * scale), Math.round(92 * scale))
      tx = Math.round((vx / dist) * reach)
      ty = Math.round((vy / dist) * reach)
      const rowCenterY = Number.isFinite(explicitRowCenterY) ? explicitRowCenterY : Math.round(here.y) + 4 + rowH / 2
      if (comparingPower && Number.isFinite(seamY)) {
        ty = Number((seamY - extraLift - rowCenterY).toFixed(2))
      } else if (comparingPower && Math.abs(vx) >= Math.abs(vy) * 0.7) {
        const refSeamY = Number.isFinite(here.borderY) ? here.borderY - SEAM_NORTH_LIFT : null
        if (refSeamY != null && refSeamY <= rowCenterY - Math.round(24 * scale)) {
          ty = Number((Math.round(refSeamY) - extraLift - rowCenterY).toFixed(2))
        } else {
          ty -= Math.round(64 * scale) + extraLift
        }
      }
    }
  }
  return { tx, ty }
}

/* Downstream provinces that would be severed for the currently inspected or hovered choke point (empty when idle). */
function wouldCutMap(d, model, hoverFocusId = null) {
  const out = new Map()
  if (!d || d.resolving || d.st?.winner) return out
  const hoverTarget = hoverFocusId || (d.vm?.hoverOrder && isMoveOrder(d.vm.hoverOrder) ? d.vm.hoverOrder.to : null)
  const focusId =
    hoverTarget ??
    (model?.mode === 'compare'
      ? model.to
      : model?.mode === 'inspect' || model?.mode === 'origin'
        ? model.focus
        : null)
  if (!focusId) return out
  const severed = computeChokeCut(d.st, focusId)
  if (!severed.length) return out
  const side = ownerOf(d.st, focusId)
  for (const id of severed) out.set(id, { by: focusId, side })
  return out
}

function badgeModel(d, p, pos, opts = {}) {
  const { st, supply, insp } = d
  const id = p.id
  const tile = st.provinces[id]
  const owner = tile.owner
  const proj = insp?.board?.[id]
  const count = Number.isFinite(proj?.regiments) ? proj.regiments : tile.regiments
  const cut = (owner === 'west' || owner === 'east') && supply[owner].cut.includes(id)
  const rv = d.pressure[id] || []
  const mine = d.mine[id] || []
  const structs = tile.structures || []
  const rival = rivalDoc(d)
  const here = pos?.[id]
  const scale = Number.isFinite(opts?.scale) ? opts.scale : 1
  const nudge = LABEL_NUDGE[id]
  const herePos =
    here && Number.isFinite(here.x) && Number.isFinite(here.y)
      ? { ...here, x: here.x + (nudge?.dx ? nudge.dx * scale : 0), y: here.y + (nudge?.dy ? nudge.dy * scale : 0) }
      : here
  const freeze = isFreezeSeason(d.season)
  // Show opposing combat power ("EAST A4") only when West is comparing an attack on this province;
  // on resting turns display regiment count ("EAST 3") matching Kolar's lead-train banner.
  const comparingPower =
    !d.resolving &&
    (opts?.compareTarget === id ||
      Boolean(d.hoverForecast?.ok && d.hoverForecast.battle?.to === id) ||
      Boolean(d.sel != null && d.tgt === id && ownerOf(st, d.sel) === 'west' && ownerOf(st, id) !== 'west' && (NEIGH[d.sel] || []).includes(id)))
  // East's lead train is offset snugly onto the attacking arrow shaft (never smashing into the garrison chit)
  const threat = (o) => {
    const o0 = pos?.[o.from]
    const fromX = o0 && Number.isFinite(o0.x) ? o0.x : P[o.from]?.at?.[0] ?? 0
    const hereX = herePos && Number.isFinite(herePos.x) ? herePos.x : P[id]?.at?.[0] ?? 0
    const side = fromX < hereX ? 'l' : 'r'
    const { tx, ty } = computeThreatOffset(herePos, o0, {
      comparingPower,
      scale,
      side,
      seamY: opts?.seamY ?? null,
    })
    const ef = comparingPower ? forecastCombat(st, 'east', o, [], []) : null
    const eb = ef?.ok ? ef.battle : null
    const eastA = eb ? eb.A : null
    const cutPen = Number(RULES.ACTIVE_CONFIG?.combat?.cutPenalty ?? 1)
    const eastEq = eb
      ? powerFormulaText(eb.n, {
          morale: d.turnE.resolveBonus,
          cut: (eb.cutOrigin || 0) * cutPen,
          river: eb.riverPenalty || 0,
          barrage: eb.barrage || 0,
          total: eastA,
        })
      : ''
    const threatText = comparingPower && eastA != null ? `EAST ${o.n}→A${eastA}` : `EAST ${o.n}`
    const tip = `${rival.name}'s lead train: ${orderLabel(o)} ${o.n} from ${pname(o.from)} into ${pname(id)}${eastA != null ? ` (${eastEq ? `${eastEq}; ` : ''}attack power A${eastA})` : ''}. It is a march, not a garrison.`
    const innerThreat = side === 'r'
      ? `${ic('triL', 'bt-a')}<b>${threatText}</b>`
      : `<b>${threatText}</b>${ic('triR', 'bt-a')}`
    return `<span class="bp-threat is-${side}${comparingPower ? ' is-cmp' : ''}" data-from="${esc(o.from)}" data-comparing="${comparingPower ? '1' : '0'}" style="--tx:${tx}px;--ty:${ty}px" title="${esc(tip)}" aria-label="${esc(tip)}">${innerThreat}</span>`
  }
  const mineBadge = (o) => {
    const o0 = pos?.[o.from]
    const rot = o0 && here ? Math.round((Math.atan2(here.y - o0.y, here.x - o0.x) * 180) / Math.PI) : 90
    return `<span class="bp bp-mine" style="--rot:${rot}deg" title="${esc(`Your ${orderLabel(o).toLowerCase()} of ${o.n} from ${pname(o.from)}`)}">${ic('chevron')}<b>${o.n}</b>${o.type === 'assault' ? ic('assault', 'bp-a') : ''}</span>`
  }
  // Turn 1 or critically unfed (<= 2 lamps): Buda is unfed and unselected -> an unmistakable scored loaf priced from the config
  const breadDesc = id === CAPITAL.west && owner === 'west' ? describeOrder(st, 'west', { type: 'bread' }, d.draft) : null
  const feedCue = Boolean(breadDesc?.ok) && (st.turn === 1 || st.west.morale <= 2) && !d.introActive && !d.resolving && !d.draft.some((o) => o.type === 'bread') && d.sel !== id && d.tgt !== id
  const feedCost = feedCue ? costText(COST_TABLE.bread) : ''
  const outlook = feedCue ? breadOutlook(d) : null
  const feedTip = feedCue ? `Feed the city: book Bread here for ${feedCost}.${outlook ? ` ${outlook.text}` : ''}` : ''
  const showPlanningDelta = !d.resolving && count !== tile.regiments
  const showThreats = !d.resolving && rv.length > 0
  const showMine = !d.resolving && mine.length > 0
  const wc = opts?.wouldCut || null
  const wcEnemy = wc?.side === 'east'
  const wouldCutTag = wc ? (wcEnemy ? 'SEVERED' : 'CUT RISK') : ''
  const wouldCutTip = wc
    ? wcEnemy
      ? `SEVERED · Taking ${pname(wc.by)} cuts off rail supply here`
      : `CUT RISK · Losing ${pname(wc.by)} cuts off rail supply here`
    : ''
  const state = [
    showPlanningDelta ? `${count} after your orders, ${tile.regiments} now` : `${count}`,
    cut ? 'supply cut' : '',
    wouldCutTip,
    structs.length ? structs.map((s) => (s === 'fort' ? 'Fortified' : STRUCT_NAME[s] || s)).join(', ') : '',
    showThreats ? `${rival.name}'s lead train, ${rv.map((o) => `${orderLabel(o)} ${o.n}`).join(' and ')}, is aimed at it` : '',
    feedCue ? `Feed the city: Bread for ${feedCost}` : '',
  ].filter(Boolean)
  const label = `${p.name}, ${sideWord(owner)}, ${state.join('; ')}.`
  const onboardPulse = isTurn1Onboarding(d) && (id === (PORT_ID || 'port') || id === CAPITAL.west)
  const classes = [
    'pbadge',
    ownerClass(owner),
    cut ? 'is-cut' : '',
    wc ? 'is-would-cut' : '',
    wc ? (wcEnemy ? 'is-would-cut-enemy' : 'is-would-cut-friendly') : '',
    showThreats ? 'is-threat' : '',
    onboardPulse ? 'is-onboard-pulse' : '',
    feedCue ? 'is-feed' : '',
    freeze ? 'is-freeze' : '',
  ]
  const pills = `${feedCue ? `<span class="bp bp-feed" title="${esc(feedTip)}">${ic('bread')}<b>FEED · ${esc(feedCost)}</b></span>` : ''}${showMine ? mine.map(mineBadge).join('') : ''}`
  const inner = `<span class="pb-row"><span class="pb-main">${flagSvg(owner, 'pb-flag')}<b class="pb-n">${count}</b>${showPlanningDelta ? `<s class="pb-was" title="${tile.regiments} before your orders">${tile.regiments}</s>` : ''}${structs.map((s) => `<span class="pb-s s-${esc(s)}" title="${esc(s === 'fort' ? 'Fortified' : STRUCT_NAME[s] || s)}">${ic(s === 'fort' ? 'bastion' : s === 'works' ? 'works' : 'loop')}</span>`).join('')}${cut ? `<span class="pb-cut" role="img" aria-label="Supply cut" title="Supply cut">${ic('cut')}</span>` : ''}</span>${showThreats ? rv.map(threat).join('') : ''}</span>
    <span class="pb-name">${esc(p.name)}</span>
    <span class="pb-pills">${pills}</span>`
  return { classes, label, inner, count, wouldCutTag, wouldCutTip }
}

/* ============================================================== help card */

// G2 War-Room Operations Summary: the three ideas a new commander needs before the reference below
const HELP_OPS = [
  ['Supply line.', 'Stay linked to Buda by rail. Cut-off provinces earn nothing and fight weaker.'],
  ['Bread vs. iron.', 'Grain feeds Buda; Steel and Shells arm the front. Skip bread and the lamps go dark.'],
  ['Sealed dispatch.', 'Both sides seal orders, then resolve together. You see only East’s first order.'],
]

function helpHtml(vm) {
  const st = vm?.state
  const t = st ? describeTurn(st, 'west') : null
  const rows = Object.keys(COST_TABLE)
    .map((type) => {
      const def = ORDER_DEFS[type]
      const cost = costText(COST_TABLE[type])
      let effect = ''
      if (type === 'fortify') effect = '+1 defence at chosen province.'
      else if (type === 'works') effect = '+1 shell per dawn at chosen province.'
      else if (st) effect = def.effect(st, 'west', { type })
      return `<li><span class="h-ic">${ic(ORDER_ICON[type])}</span><b>${esc(def.label)}</b><span class="h-cost">${esc(cost)}</span><span class="h-dep">${def.slots ? '1 train' : 'no train'}</span>${effect ? `<span class="h-fx">${esc(effect)}</span>` : ''}</li>`
    })
    .join('')
  const seasons = SEASON_DEFS.map((s) => {
    const facts = [`missed Bread −${s.miss}`, `Bread +${s.breadPoints} ★`, s.fordFrozen ? 'ford open' : '', s.portFrozen ? 'trade closed (rails open)' : ''].filter(Boolean)
    return `<li class="ph-${esc(s.id)}"><b>${esc(s.label)}</b><span>Turns ${s.first}–${s.last}</span><i>${esc(facts.join(' · '))}</i></li>`
  }).join('')
  const caps = `${GOODS.map((k) => `${GOOD_NAME[k]} ${CAPS[k]}`).join(' · ')} · lamps ${CAPS.morale} · trains ${CAPS.slots}`
  // G2: the summary, Limits and Seasons already say these, so the war list skips the repeats
  const warLines = t ? t.help.filter((l) => !/^(Stocks cap|Seasons:|East locks)/.test(l)) : []
  return `<header><h2>How to play</h2><button type="button" class="ibtn" data-act="helpclose" data-fk="help-x" aria-label="Close help">${ic('close')}</button></header>
    <section class="h-ops" aria-label="War-room operations summary">
      <h3>War-room operations summary</h3>
      <ol class="h-ops-list">${HELP_OPS.map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(v)}</li>`).join('')}</ol>
    </section>
    <div class="h-grid">
      <section class="h-goal">
        <h3>The war</h3>
        <p class="h-p">${esc(t?.objective || 'Hold the Danube. Feed the city. Take the border provinces.')}</p>
        ${t ? `<ul class="h-lines">${warLines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p class="h-p">Start a match to see the full reference for the live board.</p>'}
        <h3>Limits</h3><p class="h-p">${esc(caps)}</p>
      </section>
      <section>
        <h3>Orders <small>cost · trains</small></h3>
        <ul class="h-orders">${rows}</ul>
      </section>
      <section>
        <h3>Seasons</h3>
        <ul class="h-seasons">${seasons}</ul>
        <h3>On the table</h3>
        <ul class="h-lines">
          <li>Click a province badge, or <kbd>Tab</kbd> to it and press <kbd>Enter</kbd>, to open it.</li>
          <li>Your province offers its orders. Click a rival or neutral neighbour for the border comparison, then <b>Queue Order</b>.</li>
          <li><kbd>Space</kbd> dispatches or skips · <kbd>R</kbd> resets the camera · <kbd>H</kbd> toggles this card.</li>
        </ul>
      </section>
    </div>
    <div class="h-geo">
      <h3>1887 · Central European Theater</h3>
      <p class="h-p">${esc(HISTORICAL_NOTE)}</p>
    </div>`
}

/* ============================================================== gazette */

function analyzeHistory(st) {
  const hist = Array.isArray(st.history) ? st.history : []
  const series = { west: [0], east: [0] }
  const labels = [0]
  const sums = {
    west: { land: 0, bread: 0, breadMeals: 0, captures: 0, lost: 0, orders: 0, cut: 0, cutsInflicted: 0 },
    east: { land: 0, bread: 0, breadMeals: 0, captures: 0, lost: 0, orders: 0, cut: 0, cutsInflicted: 0 },
  }
  for (const h of hist) {
    labels.push(h.turn)
    for (const s of SIDES) {
      const l = h.ledger?.[s]
      series[s].push(Number.isFinite(l?.scoreAfter) ? l.scoreAfter : series[s].at(-1))
      sums[s].land += l?.landPoints || 0
      sums[s].bread += l?.breadPoints || 0
      if ((h[s] || []).some((o) => o.type === 'bread')) sums[s].breadMeals += 1
      sums[s].orders += (h[s] || []).length
    }
    for (const ev of h.events || []) {
      if (ev.kind === 'cut' && sums[ev.side]) {
        sums[ev.side].cut += 1
        if (!/winter isolation/i.test(String(ev.text || ''))) {
          sums[otherSide(ev.side)].cutsInflicted += 1
        }
      }
    }
    for (const b of h.battles || []) {
      if (b.result === 'capture') sums[b.side].captures += 1
      sums[b.side].lost += b.attackerLoss || 0
      if (b.defenderLoss) sums[otherSide(b.side)].lost += b.defenderLoss
    }
  }
  const diff = series.west.map((v, i) => v - series.east[i])
  const westEverLed = diff.some((v) => v > 0)
  const eastEverLed = diff.some((v) => v < 0)
  const wireToWire = hist.length > 0 && westEverLed !== eastEverLed
  const isReversal = (idx) => {
    if (idx < 1 || idx >= diff.length) return false
    const prevSign = Math.sign(diff[idx - 1])
    const curSign = Math.sign(diff[idx])
    if (prevSign !== 0 && curSign !== 0 && prevSign !== curSign) return true
    if (prevSign === 0 && curSign !== 0) {
      for (let k = idx - 2; k >= 1; k--) {
        if (diff[k] !== 0) return Math.sign(diff[k]) !== curSign
      }
    }
    return false
  }
  const findPeakSwings = (endExclusive) => {
    let maxAmt = 0
    const found = []
    for (let t = 1; t < endExclusive; t++) {
      const delta = diff[t] - diff[t - 1]
      const amt = Math.abs(delta)
      if (amt <= 0) continue
      const side = delta > 0 ? 'west' : 'east'
      const reversal = isReversal(t)
      const extendsLead = Math.sign(diff[t]) === (side === 'west' ? 1 : -1)
      const rec = {
        i: t,
        turn: labels[t],
        amt,
        side,
        west: series.west[t],
        east: series.east[t],
        reversal,
        extendsLead,
      }
      if (amt > maxAmt) {
        maxAmt = amt
        found.length = 0
        found.push(rec)
      } else if (amt === maxAmt) {
        found.push(rec)
      }
    }
    return found
  }
  // Evaluate the full series so a smaller mid-campaign jump is never labeled "Decisive surge" beside a steeper final cliff.
  const swingTurns = findPeakSwings(diff.length)
  const swing = swingTurns.length
    ? {
        ...swingTurns[0],
        turns: swingTurns.map((s) => s.turn),
        indices: swingTurns.map((s) => s.i),
        all: swingTurns,
      }
    : null
  const oneSideFlatZero =
    hist.length > 0 &&
    (series.west.every((v) => v === 0) || series.east.every((v) => v === 0)) &&
    (series.west.some((v) => v > 0) || series.east.some((v) => v > 0))
  return { hist, series, labels, sums, diff, swing, wireToWire, oneSideFlatZero, played: hist.length }
}

function formatTurnList(turns) {
  if (!turns?.length) return ''
  const tags = turns.map((t) => `T${t}`)
  if (tags.length === 1) return tags[0]
  if (tags.length === 2) return `${tags[0]} & ${tags[1]}`
  return `${tags.slice(0, -1).join(', ')} & ${tags.at(-1)}`
}

function formatTurnSpan(turns) {
  if (!turns?.length) return ''
  if (turns.length === 1) return `T${turns[0]}`
  const contiguous = turns.every((t, i) => i === 0 || t === turns[i - 1] + 1)
  if (contiguous) return `T${turns[0]}–T${turns.at(-1)}`
  return formatTurnList(turns)
}

function niceCeil(v) {
  if (!Number.isFinite(v) || v <= 0) return 4
  if (v <= 10) return Math.ceil(v / 2) * 2
  if (v <= 40) return Math.ceil(v / 5) * 5
  return Math.ceil(v / 10) * 10
}

function chartSvg(an) {
  const W = 420
  const H = 192
  const L = 30
  const R = 68
  const T = 34
  const B = 26
  const iw = W - L - R
  const ih = H - T - B
  const n = Math.max(an.played, 1)
  const top = Math.max(...an.series.west, ...an.series.east, 1)
  const ymax = Math.max(4, niceCeil(top * 1.12))
  const step = ymax <= 10 ? 2 : ymax <= 20 && ymax % 10 !== 0 ? 5 : ymax <= 40 ? 10 : 20
  const yTicks = []
  for (let v = 0; v <= ymax; v += step) yTicks.push(v)
  const x = (i) => L + (iw * i) / n
  const y = (v) => T + ih * (1 - v / ymax)
  // Lift 0-value points slightly above the dark X-axis baseline so a 0-flatline stays crisp and visible
  const yPlot = (v, i, cls) => {
    const same = an.series.west[i] === an.series.east[i]
    if (v === 0) {
      if (same) return y(0) - (cls === 'w' ? 4.5 : 2.0)
      return y(0) - 3.5
    }
    return y(v) + (same ? (cls === 'w' ? -1.8 : 1.8) : 0)
  }
  const parts = []
  for (const v of yTicks) {
    if (v > 0) parts.push(`<line class="ch-grid" x1="${L}" x2="${x(n)}" y1="${y(v)}" y2="${y(v)}"/>`)
    parts.push(`<text class="ch-tick" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`)
  }
  parts.push(`<line class="ch-base" x1="${L}" x2="${x(n)}" y1="${y(0)}" y2="${y(0)}"/>`)
  const lw = an.series.west.at(-1)
  const le = an.series.east.at(-1)
  const peaks = an.swing?.all?.length ? an.swing.all : an.swing ? [an.swing] : []
  const samePeakSide = peaks.length > 1 && peaks.every((s) => s.side === peaks[0].side)
  // On tied peak swings, anchor on the decisive final/latest peak turn and ring every tied peak
  const primary = peaks.length ? peaks.at(-1) : null
  const peakIdxs = new Set(samePeakSide ? peaks.map((s) => s.i) : primary ? [primary.i] : [])
  const seenTicks = new Set()
  for (let i = 0; i <= n; i++) {
    const lbl = `T${an.labels[i] ?? i}`
    if (seenTicks.has(lbl)) continue
    seenTicks.add(lbl)
    parts.push(`<line class="ch-xt" x1="${x(i)}" x2="${x(i)}" y1="${y(0)}" y2="${y(0) + 3}"/><text class="ch-tick${peakIdxs.has(i) ? ' is-turn' : ''}" x="${x(i)}" y="${H - 8}" text-anchor="middle">${lbl}</text>`)
  }
  let callout = ''
  const ringCircles = []
  const ringDeltas = []
  if (primary) {
    const sx = x(primary.i)
    const pCls = primary.side === 'west' ? 'w' : 'e'
    const heading = primary.reversal ? 'TURNING POINT' : primary.extendsLead ? 'DECISIVE SURGE' : 'BIGGEST SWING'
    const turnList = samePeakSide ? formatTurnList(peaks.map((s) => s.turn)) : `T${primary.turn}`
    const pillText = samePeakSide
      ? `${heading} · ${turnList}: +${primary.amt} net/turn (${sideWord(primary.side)})`
      : `${heading} · ${turnList}: +${primary.amt} net (${sideWord(primary.side)})`
    const accentW = 7
    const pw = clamp(Math.round(pillText.length * 6.0 + 28), 212, W - 8)
    const px = clamp(sx - pw / 2, 4, W - pw - 4)
    parts.push(`<line class="ch-tp ${pCls}" x1="${sx}" x2="${sx}" y1="${24}" y2="${y(0)}"/>`)
    const ringList = samePeakSide ? peaks : [primary]
    const placedDeltas = []
    for (let idx = 0; idx < ringList.length; idx++) {
      const pk = ringList[idx]
      const cls = pk.side === 'west' ? 'w' : 'e'
      const cx = x(pk.i)
      const cy = yPlot(an.series[pk.side][pk.i], pk.i, cls)
      ringCircles.push(`<circle class="ch-ring ${cls}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7.4"/>`)
      const prev = placedDeltas.length ? placedDeltas[placedDeltas.length - 1] : null
      const adjPrev = Boolean(prev && pk.i - prev.i === 1)
      const adjNext = idx + 1 < ringList.length && ringList[idx + 1].i === pk.i + 1
      const minTopY = T + 14
      const maxBotY = y(0) - 8
      let nearTopGrid = cy < T + 20
      let anchor = pk.i <= 1 ? 'start' : 'end'
      if (adjPrev && prev.anchor === 'start') anchor = 'start'
      let dx = anchor === 'start' ? 11 : nearTopGrid ? -5 : -11
      let lblY = nearTopGrid ? clamp(Math.max(cy + 20, T + 20), T + 20, maxBotY) : clamp(cy - 10, minTopY, maxBotY)
      if (adjNext && !adjPrev && anchor === 'end') dx -= 2
      if (adjPrev) {
        dx += anchor === 'end' ? 5 : 4
        if (Math.abs(lblY - prev.ly) < 14) {
          if (nearTopGrid) {
            lblY = clamp(Math.max(lblY + 5, prev.ly + 14), T + 20, maxBotY)
          } else if (cy <= prev.cy && lblY - 5 >= minTopY && Math.abs(lblY - 5 - prev.ly) >= 13) {
            lblY = clamp(lblY - 5, minTopY, maxBotY)
          } else if (cy <= prev.cy && prev.ly - 14 >= minTopY) {
            lblY = clamp(prev.ly - 14, minTopY, maxBotY)
          } else {
            nearTopGrid = true
            dx = anchor === 'end' ? -2 : 11
            lblY = clamp(Math.max(cy + 20, prev.ly + 14), T + 20, maxBotY)
          }
        } else if (nearTopGrid) {
          lblY = clamp(lblY + 5, T + 20, maxBotY)
        } else if (lblY - 4 >= minTopY) {
          lblY = clamp(lblY - 4, minTopY, maxBotY)
        }
      }
      const lx = clamp(cx + dx, L + 4, W - R + 2)
      placedDeltas.push({ i: pk.i, cx, cy, lx, ly: lblY, anchor, nearTopGrid })
      ringDeltas.push(`<text class="ch-delta ${cls}" x="${lx.toFixed(1)}" y="${lblY.toFixed(1)}" text-anchor="${anchor}">+${pk.amt}</text>`)
    }
    callout = `<rect class="ch-pill ${pCls}" x="${px.toFixed(1)}" y="4" width="${pw}" height="18" rx="3"/><rect class="ch-pill-accent ${pCls}" x="${px.toFixed(1)}" y="4" width="${accentW}" height="18" rx="2"/><text class="ch-turn ${pCls}" x="${(px + accentW + (pw - accentW) / 2).toFixed(1)}" y="16" text-anchor="middle">${esc(pillText)}</text>`
  }
  const linePath = (arr, cls) => {
    const pts = arr.map((v, i) => `${x(i).toFixed(1)},${yPlot(v, i, cls).toFixed(1)}`).join(' ')
    return `<polyline class="ch-line ${cls}" points="${pts}"/>`
  }
  const lineDots = (arr, cls) =>
    arr
      .map((v, i) =>
        i
          ? `<circle class="ch-dot ${cls}" data-turn="${an.labels[i] ?? i}" cx="${x(i).toFixed(1)}" cy="${yPlot(v, i, cls).toFixed(1)}" r="${cls === 'w' ? '3.5' : '3.6'}"/>`
          : '',
      )
      .join('')
  parts.push(linePath(an.series.east, 'e'), linePath(an.series.west, 'w'), ringCircles.join(''), lineDots(an.series.east, 'e'), lineDots(an.series.west, 'w'), ringDeltas.join(''), callout)
  let yw = yPlot(lw, n, 'w')
  let ye = yPlot(le, n, 'e')
  if (Math.abs(yw - ye) < 13) {
    if (yw <= ye) {
      yw -= 6.5
      ye += 6.5
    } else {
      yw += 6.5
      ye -= 6.5
    }
  }
  const lx = x(n) + 9
  parts.push(`<text class="ch-end w" x="${lx}" y="${(yw + 4).toFixed(1)}">West ${lw}</text><text class="ch-end e" x="${lx}" y="${(ye + 4).toFixed(1)}">East ${le}</text>`)
  const swingWord = primary?.reversal ? 'Turning point' : primary?.extendsLead ? 'Decisive surge' : 'Biggest swing'
  const swingSpan = samePeakSide ? formatTurnList(peaks.map((s) => s.turn)) : primary ? `T${primary.turn}` : ''
  const swingLabel = primary
    ? ` ${swingWord} in ${swingSpan}, +${primary.amt} net${samePeakSide ? '/turn' : ''} to ${sideWord(primary.side)}.`
    : ''
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Prestige by turn through Turn ${an.labels[n] ?? n}: West ${lw}, East ${le}.${swingLabel}">${parts.join('')}</svg>`
}

function gazetteHeadline(st, winner, victory) {
  const turn = st.turn
  const wCap = pname(CAPITAL.west)
  const eCap = pname(CAPITAL.east)
  const fell = { west: ownerOf(st, CAPITAL.west) !== 'west', east: ownerOf(st, CAPITAL.east) !== 'east' }
  if (victory === 'capital') {
    if (fell.west && fell.east) return `BOTH CAPITALS FALL IN TURN ${turn}`
    return winner === 'west' ? `WEST TAKES ${eCap.toUpperCase()} IN TURN ${turn}` : `${wCap.toUpperCase()} FALLS TO THE EAST IN TURN ${turn}`
  }
  if (victory === 'territory') return `${sideWord(winner).toUpperCase()} COMMANDS ${countOwned(st, winner)} OF ${TOTAL_PROVINCES} PROVINCES BY TURN ${turn}`
  if (winner === 'draw') return `DEADLOCK ON THE DANUBE, ${st.west.score}–${st.east.score}`
  return `ARMISTICE: ${sideWord(winner).toUpperCase()} PREVAILS ${st[winner].score}–${st[otherSide(winner)].score}`
}

/* Lead deck line: always leads with the actual victory rule (territory/capital/armistice or tiebreak), prestige second. */
function victoryDeck(st, winner, victory, finishTurn) {
  const oW = countOwned(st, 'west')
  const oE = countOwned(st, 'east')
  const maxT = st.maxTurns || 10
  if (victory === 'territory' && winner !== 'draw') {
    const held = countOwned(st, winner)
    const heldWord = NUMBER_WORDS[held] || String(held)
    const early = finishTurn < maxT
    const lead = early
      ? `${sideWord(winner)} held ${heldWord} provinces. The war ended before the armistice.`
      : `${sideWord(winner)} held ${heldWord} provinces, reaching the territory majority on Turn ${finishTurn}.`
    return `${lead} Final prestige stood ${st[winner].score}–${st[otherSide(winner)].score}.`
  }
  if (victory === 'capital') {
    const fellW = ownerOf(st, CAPITAL.west) !== 'west'
    const fellE = ownerOf(st, CAPITAL.east) !== 'east'
    if (fellW && fellE) {
      const res = winner === 'draw' ? 'the war ended in a draw' : `${sideWord(winner)} prevailed on the tiebreak`
      return `Both capitals fell on Turn ${finishTurn}; ${res}. Final prestige stood ${st.west.score}–${st.east.score}.`
    }
    const fallen = pname(CAPITAL[otherSide(winner)])
    return `${fallen} fell on Turn ${finishTurn}, ending the war immediately. Final prestige stood ${st[winner].score}–${st[otherSide(winner)].score}.`
  }
  if (winner === 'draw') {
    return `Armistice on Turn ${finishTurn}: tied ${st.west.score}–${st.east.score} on prestige, ${oW}–${oE} on provinces, and ${st.west.morale}–${st.east.morale} on lamps.`
  }
  const lose = otherSide(winner)
  if (st[winner].score !== st[lose].score) {
    return `Armistice on Turn ${finishTurn}: ${sideWord(winner)} prevailed ${st[winner].score}–${st[lose].score} on prestige (${countOwned(st, winner)}–${countOwned(st, lose)} provinces).`
  }
  if (oW !== oE) {
    return `Armistice tiebreak on territory: prestige tied ${st.west.score}–${st.east.score}, and ${sideWord(winner)} held ${countOwned(st, winner)}–${countOwned(st, lose)} provinces.`
  }
  return `Armistice tiebreak on city lamps: prestige and territory tied, and ${sideWord(winner)} kept ${st[winner].morale}–${st[lose].morale} lamps lit.`
}

function pickDecisiveBattle(st, winner, victory) {
  const last = st.history?.at?.(-1)
  if (!last) return null
  const caps = (last.battles || []).filter((b) => b.result === 'capture')
  let pick = null
  if (victory === 'capital') pick = caps.find((b) => b.side === winner && Object.values(CAPITAL).includes(b.to))
  if (!pick && winner !== 'draw') pick = caps.filter((b) => b.side === winner).at(-1)
  if (!pick && caps.length) pick = caps.at(-1)
  return pick
}

/* One verified civilian consequence from the final turn ledger (never invented). */
function civilianConsequence(last) {
  if (!last?.ledger) return ''
  for (const side of SIDES) {
    const l = last.ledger[side]
    if (!l) continue
    const cap = pname(CAPITAL[side])
    if (l.bombarded) return `That evening ${cap} came under bombardment, leaving ${l.moraleAfter}/${CAPS.morale} lamps lit.`
  }
  for (const side of SIDES) {
    const l = last.ledger[side]
    if (!l) continue
    const cap = pname(CAPITAL[side])
    const fed = (last[side] || []).some((o) => o.type === 'bread')
    if (!fed && Number.isFinite(l.moraleAfter) && Number.isFinite(l.moraleBefore) && l.moraleAfter < l.moraleBefore) {
      return l.moraleAfter === 0
        ? `That evening ${cap} went unfed and fell dark (0/${CAPS.morale} lamps).`
        : `That evening ${cap} went unfed, slipping to ${l.moraleAfter}/${CAPS.morale} lamps.`
    }
  }
  for (const side of SIDES) {
    const l = last.ledger[side]
    if (!l) continue
    const cap = pname(CAPITAL[side])
    const fed = (last[side] || []).some((o) => o.type === 'bread')
    if (fed && Number.isFinite(l.moraleAfter)) {
      return `That evening a Bread train kept ${cap} at ${l.moraleAfter}/${CAPS.morale} lamps.`
    }
  }
  return ''
}

/** One vivid 1887 newspaper lead sentence from the final turn receipt (zero raw colon logs, never invented). */
function decisiveSentence(st, winner, victory) {
  const last = st.history?.at?.(-1)
  if (!last) return ''
  const pick = pickDecisiveBattle(st, winner, victory)
  const civ = civilianConsequence(last)
  const suffix = civ ? ` ${civ}` : ''
  if (pick) {
    const who = sideWord(pick.side)
    const from = pname(pick.from)
    const to = pname(pick.to)
    const occ = plural(pick.occupiers, 'regiment')
    if (pick.D === 0 && pick.opposingA == null) {
      return `Imperial dispatches from ${to} confirm that ${who} columns out of ${from} entered the approaches unopposed on Turn ${last.turn}, leaving ${occ} to raise their standard along the embankment.${suffix}`
    }
    if (pick.barrage > 0) {
      return `Field batteries out of ${from} broke the line at ${to} on Turn ${last.turn}, shattering the defenders under heavy shellfire before ${occ} secured the railway approaches.${suffix}`
    }
    if (pick.opposingA != null) {
      return `Rival columns converged on the approaches to ${to} on Turn ${last.turn}; ${who}'s ${plural(pick.n, 'regiment')} out of ${from} carried the crossing and left ${occ} commanding the bank.${suffix}`
    }
    const costBit = pick.attackerLoss > 0 ? ` at a cost of ${plural(pick.attackerLoss, 'regiment')}` : ''
    return `Telegraphs from the river confirm ${who}'s column out of ${from} forced the crossing into ${to} on Turn ${last.turn}${costBit}, leaving ${occ} entrenched along the far embankment.${suffix}`
  }
  const totalCaptures = (st.history || []).reduce(
    (n, h) => n + (h.battles || []).filter((b) => b.result === 'capture').length,
    0,
  )
  const groundClause = totalCaptures > 0 ? 'with the front line locked' : 'with no ground changing hands'
  const human = last.ledger?.west?.dispatch || last.ledger?.east?.dispatch
  if (human) return `By Turn ${last.turn}, the guns along the Danube Bend fell silent ${groundClause}.${suffix || ` ${human}`}`
  return `By Turn ${last.turn}, the guns along the Danube Bend fell silent ${groundClause}, leaving the corridor settled on the balance of Imperial prestige.${suffix}`
}

/** T10: one verified single-order replacement for West's last booked train. Empty when none. */
function t10Alternative(vm) {
  const st = vm.state
  const prev = vm.prevState || vm.preState || vm.turnStartState
  if (!prev || !st.winner || st.turn !== st.maxTurns) return ''
  const last = st.history?.at?.(-1)
  if (!last || last.turn !== st.turn || !last.west?.length) return ''
  const rank = (w) => (w === 'west' ? 2 : w === 'draw' ? 1 : 0)
  const actual = rank(st.winner)
  if (actual === 2) return ''
  const prefix = last.west.slice(0, -1)
  const booked = last.west.at(-1)
  const seen = new Set([orderKey(booked)])
  const cands = []
  for (const p of provinces) {
    if (ownerOf(prev, p.id) !== 'west') continue
    for (const a of describeProvince(prev, 'west', p.id, prefix).actions) {
      if (!a.ok) continue
      const o = a.order
      const maxN = MOVE_TYPES.includes(o.type) || o.type === 'reinforce' ? o.n : 0
      const variants = maxN ? Array.from({ length: maxN }, (_, i) => ({ ...o, n: i + 1 })) : [o]
      for (const v of variants) {
        const k = orderKey(v)
        if (!seen.has(k)) {
          seen.add(k)
          cands.push(v)
        }
      }
    }
  }
  let best = null
  for (const alt of cands) {
    const r = preview(prev, [...prefix, alt], last.east || [])
    if (!r.ok || !r.next.winner) continue
    const rk = rank(r.next.winner)
    if (rk <= actual) continue
    const sameType = alt.type === booked.type ? 1 : 0
    if (!best || rk > best.rk || (rk === best.rk && sameType > best.sameType)) best = { alt, rk, sameType, next: r.next }
  }
  if (!best) return ''
  const how = best.next.victory === 'capital' ? 'by taking a capital' : best.next.victory === 'territory' ? `by territory (${countOwned(best.next, 'west')}/${TOTAL_PROVINCES})` : 'on the armistice count'
  return `Verified against East's locked plan: ending with ${orderTitle(best.alt)} instead of ${orderTitle(booked)} would ${best.rk === 2 ? 'have won the war' : 'have forced a draw'} ${how}.`
}

/* "Winter 1887": the season the war actually ended in (ids come from the rules' season table). */
const DATELINE = { autumn: 'Autumn', frost: 'First Frost', freeze: 'Winter' }
function datelineFor(season) {
  return `${DATELINE[season?.id] || String(season?.label || 'Winter')} 1887`
}

/* Pure, deterministic historical turning-point detector reading ONLY st.history (zero state mutation).
   Priority: (a) decisive capital capture or capital hold under assault, (b) largest single-turn supply cut
   (>= 2 newly cut provinces, or 1 if key hub/works/farmland), (c) Free Port flip, (d) largest single-turn
   territory swing / battle loss (or home-front prestige swing if bloodless). Safe on empty history. */
const KEY_CUT_TERRAINS = new Set(['hub', 'works', 'farmland'])
function computeTurningPoint(st) {
  const hist = Array.isArray(st?.history) ? st.history : []
  if (!hist.length) return null
  const capIds = new Set(Object.values(CAPITAL).filter(Boolean))
  const portId = PORT_ID || 'port'
  const scorePair = (b) => (Number.isFinite(b?.A) && Number.isFinite(b?.D) ? ` (${b.A}–${b.D})` : '')
  const make = (turn, kind, side, headline) => ({
    turn,
    kind,
    side: side === 'west' || side === 'east' ? side : null,
    headline,
    line: `TURNING POINT · TURN ${turn} — ${headline}`,
  })

  // (a) Decisive capital capture, or capital hold if survived an assault
  let bestCapCapture = null
  let bestCapHold = null
  for (const h of hist) {
    const turn = Number.isFinite(h?.turn) ? h.turn : 0
    for (const b of Array.isArray(h?.battles) ? h.battles : []) {
      if (!b || !capIds.has(b.to)) continue
      if (b.result === 'capture') {
        const rank = turn * 100 + (b.barrage > 0 ? 10 : 0) + (b.side === 'west' ? 1 : 0)
        if (!bestCapCapture || rank >= bestCapCapture.rank) bestCapCapture = { turn, b, rank }
      } else if (b.barrage > 0 || b.type === 'assault') {
        const loss = (b.attackerLoss || 0) + (b.defenderLoss || 0)
        const rank = (b.barrage > 0 ? 100 : 0) + loss * 10 + (b.A || 0) + turn * 0.01
        if (!bestCapHold || rank >= bestCapHold.rank) bestCapHold = { turn, b, rank }
      }
    }
  }
  if (bestCapCapture) {
    const { turn, b } = bestCapCapture
    const fromBit = b.from ? ` from ${pname(b.from)}` : ''
    const verb = b.barrage > 0 ? 'shells and storms' : 'storms'
    return make(turn, 'capital_capture', b.side, `${sideWord(b.side)} ${verb} ${pname(b.to)}${fromBit}${scorePair(b)}`)
  }
  if (bestCapHold) {
    const { turn, b } = bestCapHold
    const defender = b.to === CAPITAL.west ? 'west' : b.to === CAPITAL.east ? 'east' : otherSide(b.side)
    return make(turn, 'capital_hold', defender, `${pname(b.to)} holds under ${sideWord(b.side)} assault${scorePair(b)}`)
  }

  // (b) Largest single-turn supply cut / encirclement (>= 2 newly cut, or 1 if key hub/works/farm)
  let bestCut = null
  let prevCutBySide = { west: new Set(), east: new Set() }
  for (const h of hist) {
    const turn = Number.isFinite(h?.turn) ? h.turn : 0
    const cutByVictim = { west: [], east: [] }
    for (const ev of Array.isArray(h?.events) ? h.events : []) {
      if (ev?.kind !== 'cut' || !ev.id || !cutByVictim[ev.side]) continue
      if (/winter isolation/i.test(String(ev.text || ''))) continue
      if (!cutByVictim[ev.side].includes(ev.id)) cutByVictim[ev.side].push(ev.id)
    }
    for (const victim of SIDES) {
      const duskCut = Array.isArray(h?.dusk?.[victim]?.cut) ? h.dusk[victim].cut : null
      if (!cutByVictim[victim].length && duskCut) {
        for (const id of duskCut) {
          if (!prevCutBySide[victim].has(id) && !cutByVictim[victim].includes(id)) cutByVictim[victim].push(id)
        }
      }
      if (duskCut) prevCutBySide[victim] = new Set(duskCut)
      const ids = cutByVictim[victim]
      if (!ids.length) continue
      const qualifies = ids.length >= 2 || (ids.length === 1 && KEY_CUT_TERRAINS.has(P[ids[0]]?.terrain))
      if (!qualifies) continue
      const weight =
        ids.length * 10 +
        (ids.some((id) => P[id]?.terrain === 'hub') ? 4 : 0) +
        (ids.some((id) => P[id]?.terrain === 'works') ? 3 : 0) +
        (ids.some((id) => P[id]?.terrain === 'farmland') ? 2 : 0)
      const rank = weight * 100 + turn
      if (!bestCut || rank > bestCut.rank) {
        bestCut = { turn, victim, inflictor: otherSide(victim), ids: [...ids], rank }
      }
    }
  }
  if (bestCut) {
    const { turn, victim, inflictor, ids } = bestCut
    const places =
      ids.length === 1
        ? pname(ids[0])
        : ids.length === 2
          ? `${pname(ids[0])} & ${pname(ids[1])}`
          : `${pname(ids[0])}, ${pname(ids[1])} + ${ids.length - 2} more`
    const headline =
      ids.length >= 2
        ? `${sideWord(inflictor)} severs ${sideWord(victim)} rails, cutting off ${places}`
        : `${sideWord(inflictor)} severs rail supply to ${places}`
    return make(turn, 'encirclement', inflictor, headline)
  }

  // (c) Free Port flip (port changing hands)
  let portOwner = P[portId]?.owner ?? null
  let bestPort = null
  for (const h of hist) {
    const turn = Number.isFinite(h?.turn) ? h.turn : 0
    for (const b of Array.isArray(h?.battles) ? h.battles : []) {
      if (!b || b.to !== portId || b.result !== 'capture') continue
      const prior = portOwner
      portOwner = b.side
      const score =
        (prior && prior !== b.side ? 30 : 0) +
        (b.opposingA != null ? 12 : 0) +
        (b.barrage > 0 ? 5 : 0) +
        (b.attackerLoss || 0) +
        (b.defenderLoss || 0)
      const rank = score * 100 + turn
      if (!bestPort || rank >= bestPort.rank) bestPort = { turn, b, prior, rank }
    }
  }
  if (bestPort) {
    const { turn, b, prior } = bestPort
    const portName = pname(portId)
    let headline
    if (prior && prior !== b.side) {
      headline = `${sideWord(b.side)} wrests ${portName} from ${sideWord(prior)}${scorePair(b)}`
    } else if (b.opposingA != null && Number.isFinite(b.A)) {
      headline = `${sideWord(b.side)} wins the race for ${portName} (${b.A}–${b.opposingA})`
    } else {
      headline = `${sideWord(b.side)} seizes ${portName} to command river trade${scorePair(b)}`
    }
    return make(turn, 'port_flip', b.side, headline)
  }

  // (d) Largest single-turn territory swing or battle loss
  let bestSwing = null
  let bestBattle = null
  let bestPrestige = null
  for (const h of hist) {
    const turn = Number.isFinite(h?.turn) ? h.turn : 0
    const battles = Array.isArray(h?.battles) ? h.battles : []
    const wCaps = battles.filter((b) => b?.result === 'capture' && b.side === 'west')
    const eCaps = battles.filter((b) => b?.result === 'capture' && b.side === 'east')
    const net = Math.abs(wCaps.length - eCaps.length)
    if (net >= 2) {
      const side = wCaps.length > eCaps.length ? 'west' : 'east'
      const list = side === 'west' ? wCaps : eCaps
      const rank = net * 100 + list.length * 10 + turn
      if (!bestSwing || rank >= bestSwing.rank) bestSwing = { turn, side, list, net, rank }
    }
    for (const b of battles) {
      if (!b) continue
      const loss = (b.attackerLoss || 0) + (b.defenderLoss || 0)
      const weight = (b.result === 'capture' ? 20 : 0) + loss * 6 + (b.barrage > 0 ? 4 : 0) + (b.A || 0)
      const rank = weight * 100 + turn
      if (!bestBattle || rank >= bestBattle.rank) bestBattle = { turn, b, loss, rank }
    }
    const lW = h?.ledger?.west
    const lE = h?.ledger?.east
    if (Number.isFinite(lW?.scoreAfter) && Number.isFinite(lW?.scoreBefore) && Number.isFinite(lE?.scoreAfter) && Number.isFinite(lE?.scoreBefore)) {
      const dNet = (lW.scoreAfter - lW.scoreBefore) - (lE.scoreAfter - lE.scoreBefore)
      const amt = Math.abs(dNet)
      if (amt > 0) {
        const rank = amt * 100 + turn
        if (!bestPrestige || rank >= bestPrestige.rank) {
          bestPrestige = { turn, side: dNet > 0 ? 'west' : 'east', amt, rank }
        }
      }
    }
  }
  if (bestSwing) {
    const { turn, side, list } = bestSwing
    const names = list.map((b) => pname(b.to))
    const span = names.length <= 2 ? names.join(' & ') : `${names[0]}, ${names[1]} + ${names.length - 2} more`
    return make(turn, 'territory_swing', side, `${sideWord(side)} sweeps ${span} in a single dawn`)
  }
  if (bestBattle) {
    const { turn, b, loss } = bestBattle
    if (b.result === 'capture') {
      const fromBit = b.from ? ` from ${pname(b.from)}` : ''
      return make(turn, 'battle', b.side, `${sideWord(b.side)} seizes ${pname(b.to)}${fromBit}${scorePair(b)}`)
    }
    const defender = otherSide(b.side)
    const lossBit = loss > 0 ? ` — ${plural(loss, 'regiment')} lost` : ''
    return make(turn, 'battle', defender, `${pname(b.to)} holds against ${sideWord(b.side)}${lossBit}`)
  }
  if (bestPrestige) {
    const { turn, side, amt } = bestPrestige
    return make(turn, 'territory_swing', side, `${sideWord(side)} opens a +${amt} prestige margin on the home front`)
  }
  return null
}

function gazetteHtml(vm, selDoctrine, doctrines) {
  const st = vm?.state
  if (!st) return '<div class="gz-sheet gz-empty"><p>The presses are warming…</p></div>'
  const an = analyzeHistory(st)
  const winner = st.winner || (st.west.score > st.east.score ? 'west' : st.east.score > st.west.score ? 'east' : 'draw')
  const out = outcomeWord(winner, st.victory, st)
  const oW = countOwned(st, 'west')
  const oE = countOwned(st, 'east')
  const oN = Math.max(0, TOTAL_PROVINCES - oW - oE)
  const goal = territoryGoal() || 11
  const doc = persona(doctrines.find((x) => x.id === (vm.doctrine || selDoctrine)) || { id: vm.doctrine || selDoctrine })
  const last = st.history?.at?.(-1)
  const finishTurn = last?.turn ?? st.turn
  const winterEnd = getSeason(finishTurn)?.fordFrozen
  const art = winterEnd ? './art/winter.jpg' : './art/press.jpg'
  const caption = winterEnd ? 'A freight train crosses the iced Danube bridge at dusk while a baker and a child watch from a lit doorway.' : 'A signal officer raises a lantern by the railway bridge as troops march along the river embankment.'
  const trailing = winner !== 'draw' && st[winner].score < st[otherSide(winner)].score
  const deck = victoryDeck(st, winner, st.victory, finishTurn)
  const decisivePick = pickDecisiveBattle(st, winner, st.victory)
  const decisive = decisiveSentence(st, winner, st.victory)
  const alt = t10Alternative(vm)
  const territoryHero = st.victory === 'territory'

  const pts = SIDES.map((s) => an.sums[s].land + an.sums[s].bread)
  const other = [st.west.score - pts[0], st.east.score - pts[1]]
  const landBase = Number(RULES.ACTIVE_CONFIG?.clock?.prestigeBaseOffset ?? 6)
  const rows = [
    { l: 'Connected territory (cumul.)', sub: `(over ${landBase}-prov baseline)`, a: an.sums.west.land, b: an.sums.east.land },
    { l: 'Bread prestige pts', a: an.sums.west.bread, b: an.sums.east.bread },
  ]
  if (other[0] || other[1]) rows.push({ l: 'Other prestige', a: other[0], b: other[1] })
  // lead = who is ahead on the line; neutral lines stay plain ink
  const lead = (r) => {
    if (r.neutral || r.a === r.b) return ''
    const westAhead = r.lowWins ? r.a < r.b : r.a > r.b
    return westAhead ? 'lead-w' : 'lead-e'
  }
  const rowHtml = (r) => `<tr class="${r.neutral ? 'is-neutral' : lead(r)}"><th>${esc(r.l)}${r.sub ? ` <small class="gz-th-sub">${esc(r.sub)}</small>` : ''}</th><td class="w">${r.a}</td><td class="e">${r.b}</td></tr>`
  const facts = [
    { l: 'Bread meals fed', a: an.sums.west.breadMeals, b: an.sums.east.breadMeals, neutral: true },
    { l: 'Provinces captured', a: an.sums.west.captures, b: an.sums.east.captures },
    { l: 'Supply cuts inflicted', a: an.sums.west.cutsInflicted, b: an.sums.east.cutsInflicted, neutral: true },
    { l: 'Regiments lost', a: an.sums.west.lost, b: an.sums.east.lost, neutral: true },
    { l: 'Orders booked', a: an.sums.west.orders, b: an.sums.east.orders, neutral: true },
  ]

  // Honest 1887 campaign notes: Astra's baker flourish on armistice defeat when West served more meals; factual notes otherwise (never blaming rail expansion when free Requisition can raise order totals).
  const wOrd = an.sums.west.orders
  const eOrd = an.sums.east.orders
  const wMeals = an.sums.west.breadMeals
  const eMeals = an.sums.east.breadMeals
  const turns = Math.max(1, an.played)
  const bakerDissent = st.victory === 'armistice' && winner === 'east' && wMeals > eMeals
  let tempoLine
  if (bakerDissent) {
    tempoLine = `Buda’s baker disputes the verdict. <em class="gz-baker-q">“Count suppers. We won ${wMeals}–${eMeals}.”</em>`
  } else if (wOrd < turns && eOrd > wOrd) {
    tempoLine = `West booked <b>${plural(wOrd, 'order')}</b> across ${plural(turns, 'turn')} against East's <b>${eOrd}</b>, leaving trains idle while rival columns took the crossings.`
  } else if (eOrd > wOrd) {
    tempoLine = `West booked <b>${plural(wOrd, 'order')}</b> against East's <b>${eOrd}</b> across ${plural(turns, 'turn')}, with <b>${wMeals}–${eMeals}</b> Bread suppers served.`
  } else if (wOrd > eOrd) {
    tempoLine = `West dispatched <b>${plural(wOrd, 'order')}</b> against East's <b>${eOrd}</b> across ${plural(turns, 'turn')}, with <b>${wMeals}–${eMeals}</b> Bread suppers served.`
  } else {
    tempoLine = `Both capitals booked <b>${plural(wOrd, 'order')}</b> apiece across ${plural(turns, 'turn')}, with <b>${wMeals}–${eMeals}</b> Bread suppers served.`
  }
  const cutBits = []
  if (an.sums.east.cut > 0) cutBits.push(`<b>${plural(an.sums.east.cut, 'East pocket')}</b>`)
  if (an.sums.west.cut > 0) cutBits.push(`<b>${plural(an.sums.west.cut, 'West pocket')}</b>`)
  const cutLine = cutBits.length ? ` Encirclements severed ${cutBits.join(' and ')}.` : ''
  const notes = `${tempoLine}${cutLine}`

  // Compact factual Dispatches summary from an.swing to balance Column 1 cleanly (zero blank void).
  const tp = computeTurningPoint(st)
  const tpHtml = tp
    ? `<p class="gz-tp${tp.side ? ` is-${tp.side}` : ''}" role="note"><span class="gz-tp-k">TURNING POINT · TURN ${tp.turn}</span> <span class="gz-tp-dash" aria-hidden="true">—</span> <span class="gz-tp-t">${esc(tp.headline)}</span></p>`
    : ''
  let wireHtml = ''
  if (an.swing) {
    const peaks = an.swing.all?.length ? an.swing.all : [an.swing]
    const sameSide = peaks.length > 1 && peaks.every((s) => s.side === peaks[0].side)
    const primary = peaks.at(-1)
    const wireHead = primary.reversal
      ? tp
        ? 'Dispatches · prestige reversal'
        : 'Turning point'
      : primary.extendsLead
        ? 'Dispatches · decisive surge'
        : 'Dispatches · biggest swing'
    const turnSpan = sameSide ? formatTurnList(peaks.map((s) => s.turn)) : `T${primary.turn}`
    const pScore = primary.side === 'west' ? primary.west : primary.east
    const oScore = primary.side === 'west' ? primary.east : primary.west
    const scorePair = pScore >= oScore ? `${pScore}–${oScore}` : `${sideWord(primary.side)} ${pScore}–${oScore} ${sideWord(otherSide(primary.side))}`
    const swingCopy = sameSide
      ? `${sideWord(primary.side)} gained +${primary.amt} net per turn across ${turnSpan}, reaching ${scorePair} by Turn ${primary.turn}.`
      : `${sideWord(primary.side)} swung the margin by +${primary.amt} net in ${turnSpan}, putting the tally at ${scorePair}.`
    wireHtml = `<div class="gz-wire"><h4>${esc(wireHead)}</h4><p>${esc(swingCopy)}</p></div>`
  }

  // Deduplicated condition badge (avoid repeating "TERRITORY (11/16)" across kicker, headline, and meta)
  const kickerWhy =
    st.victory === 'capital'
      ? 'CAPITAL CAPTURED'
      : st.victory === 'territory'
        ? 'TERRITORY MAJORITY'
        : st.victory === 'armistice'
          ? 'ARMISTICE COUNT'
          : out.reason
  const winnerHeld = winner !== 'draw' ? countOwned(st, winner) : oW
  const metaCondition =
    st.victory === 'capital'
      ? 'Capital fell'
      : st.victory === 'territory'
        ? `${winnerHeld} of ${TOTAL_PROVINCES} held · threshold ${goal}`
        : `${st.maxTurns || 10}-turn armistice`

  // Key Fronts strategic post-mortem: always include capitals, dynamically inject lead battle's to/from if absent
  const frontCell = (id) => {
    const ow = ownerOf(st, id)
    return `<span class="gf-chip ${ownerClass(ow)}"><b>${esc(pname(id))}</b><i>${sideWord(ow)}</i></span>`
  }
  const baseFronts = [CAPITAL.west, CAPITAL.east, 'island', PORT_ID || 'port', 'wHub', 'eHub']
  const extras = [decisivePick?.to, decisivePick?.from].filter((id) => id && P[id] && !baseFronts.includes(id))
  const keyFrontIds = [...new Set([CAPITAL.west, CAPITAL.east, ...extras, 'island', PORT_ID || 'port', 'wHub', 'eHub'])].slice(0, 6)
  const isArmistice = st.victory === 'armistice' || (!st.victory && finishTurn >= (st.maxTurns || 10))
  const frontsHeading = isArmistice ? 'KEY FRONTS AT THE ARMISTICE' : "KEY FRONTS AT WAR'S END"
  const reconcileText = `${oW} West · ${oE} East${oN > 0 ? ` · ${oN} Neutral` : ''}`
  const segW = ((oW / TOTAL_PROVINCES) * 100).toFixed(2)
  const segN = ((oN / TOTAL_PROVINCES) * 100).toFixed(2)
  const segE = ((oE / TOTAL_PROVINCES) * 100).toFixed(2)

  const docs = doctrines
    .map((x) => `<button type="button" class="gz-doc${x.id === selDoctrine ? ' is-on' : ''}" data-act="g-doctrine" data-id="${esc(x.id)}" data-fk="gd-${esc(x.id)}" aria-pressed="${x.id === selDoctrine}">${esc(persona(x).name)}</button>`)
    .join('')

  return `<article class="gz-sheet">
    <header class="gz-mast">
      <p class="gz-date"><span>Vienna · ${esc(datelineFor(getSeason(finishTurn)))}</span><span class="gz-extra">EXTRA EDITION</span><span>Seed ${esc(st.seed)}</span></p>
      <h2 class="gz-title">THE DANUBE GAZETTE</h2>
    </header>
    <div class="gz-head">
      <p class="gz-kicker"><span class="gz-res res-${out.label.toLowerCase()}">${out.label}</span>${kickerWhy ? `<span class="gz-why">${esc(kickerWhy)}</span>` : ''}${trailing ? `<span class="gz-trail">${sideWord(winner)} won while behind on prestige</span>` : ''}</p>
      <h3 class="gz-h">${esc(gazetteHeadline(st, winner, st.victory))}</h3>
      <p class="gz-deck">${esc(deck)}</p>
    </div>
    ${tpHtml}
    <div class="gz-cols">
      <div class="gz-a">
        <figure class="gz-fig"><img src="${art}" alt="" draggable="false"><figcaption>${esc(caption)}</figcaption></figure>
        <p class="gz-story"><strong class="gz-dateline">VIENNA —</strong> ${esc(decisive)}${alt ? ` <span class="gz-alt">${esc(alt)}</span>` : ''}</p>
        <div class="gz-notes${bakerDissent ? ' is-baker' : ''}"><h4>Campaign notes</h4><p>${notes}</p></div>
        ${wireHtml}
        <p class="gz-colophon">Danube Theater · ${an.played}/${st.maxTurns || 10} Turns · ${esc(datelineFor(getSeason(finishTurn)))}</p>
      </div>
      <div class="gz-b">
        <div class="gz-final${territoryHero ? ' is-territory-hero' : ' is-prestige-hero'}" role="group" aria-label="Final: West ${st.west.score}, East ${st.east.score} prestige; territory ${reconcileText}">
          <span class="gz-who w">WEST · YOU</span><span aria-hidden="true"></span><span class="gz-who e">EAST · RIVAL</span>
          <span class="gz-sub gz-sub-above${territoryHero ? '' : ' is-hero'}">PRESTIGE</span>
          <b class="gz-n w${territoryHero ? ' is-sec' : ' is-hero'}">${st.west.score}</b><i class="gz-dash${territoryHero ? ' is-sm' : ''}" aria-hidden="true">–</i><b class="gz-n e${territoryHero ? ' is-sec' : ' is-hero'}">${st.east.score}</b>
          <span class="gz-sub gz-sub-above is-div${territoryHero ? ' is-hero' : ''}">PROVINCES</span>
          <b class="gz-t w${territoryHero ? ' is-hero' : ' is-sec'}">${oW}</b><i class="gz-dash${territoryHero ? '' : ' is-sm'}" aria-hidden="true">–</i><b class="gz-t e${territoryHero ? ' is-hero' : ' is-sec'}">${oE}</b>
          <p class="gz-reconcile">${esc(reconcileText)} <span>(${TOTAL_PROVINCES} total)</span></p>
          <div class="gz-tbar" aria-hidden="true"><span class="tb-w" style="width:${segW}%"></span><span class="tb-e" style="width:${segE}%"></span>${oN > 0 ? `<span class="tb-n" style="width:${segN}%"></span>` : ''}</div>
        </div>
        <div class="gz-rival">
          ${doc.art ? `<img class="gz-face" src="${esc(doc.art)}" alt="" width="52" height="64" draggable="false">` : ''}
          <p><span>EAST · RIVAL</span><b>${esc(doc.name)}</b><i>${esc(doc.tag)}</i></p>
        </div>
        <dl class="gz-meta">
          <div><dt>Finished</dt><dd>Turn ${finishTurn} of ${st.maxTurns}</dd></div>
          <div><dt>Decided by</dt><dd>${esc(metaCondition)}</dd></div>
          <div><dt>Final lamps</dt><dd>W ${st.west.morale}/${CAPS.morale} · E ${st.east.morale}/${CAPS.morale}</dd></div>
        </dl>
        <section class="gz-fronts" aria-label="${esc(frontsHeading)}">
          <h4>${esc(frontsHeading)}</h4>
          <div class="gf-grid">
            ${keyFrontIds.map(frontCell).join('')}
          </div>
        </section>
      </div>
      <div class="gz-c">
        <section class="gz-chart">
          <div class="ch-top"><h4>Prestige through Turn ${an.labels[an.played] ?? st.turn}</h4><span class="ch-leg"><i class="w"></i>West<i class="e"></i>East</span></div>
          ${chartSvg(an)}
        </section>
        <table class="gz-box gz-box-ledger"><colgroup><col><col class="gz-col-n"><col class="gz-col-n"></colgroup><thead><tr><th>Ledger</th><th class="w">West</th><th class="e">East</th></tr></thead>
          <tbody class="gz-pts">${rows.map(rowHtml).join('')}<tr class="gz-total"><th>TOTAL</th><td class="w">${st.west.score}</td><td class="e">${st.east.score}</td></tr></tbody>
        </table>
        <p class="gz-ledger-note"><b>Prestige basis (cumulative):</b> +1 each dusk per supplied province above the ${landBase}-province starting baseline, plus seasonal Bread prestige points.</p>
        <table class="gz-box gz-box-stats"><colgroup><col><col class="gz-col-n"><col class="gz-col-n"></colgroup>
          <thead><tr class="gz-subhead"><th>Campaign stats</th><th class="w">West</th><th class="e">East</th></tr></thead>
          <tbody class="gz-facts">${facts.map(rowHtml).join('')}</tbody>
        </table>
      </div>
    </div>
    <footer class="gz-act">
      <div class="gz-docs"><span>Rival for Rematch</span>${docs}</div>
      <div class="gz-btns">
        <button type="button" class="gz-btn primary" data-act="g-rematch" data-fk="g-rematch">Rematch <small>New Seed</small></button>
        <button type="button" class="gz-btn" data-act="g-replay" data-fk="g-replay">Replay Seed <small>${esc(st.seed)}</small></button>
        <button type="button" class="gz-btn" data-act="g-title" data-fk="g-title">Title</button>
      </div>
    </footer>
  </article>`
}

/* Pure map seam tag builder (matches EAST <N>→A<P> attack power unit on opposing map arrow). */
function seamTagHtml(b, dirLeft = false) {
  const label = Number.isFinite(b?.n) && b.n > 0 ? `WEST ${b.n}→A${b.A}` : `WEST A${b.A}`
  return dirLeft ? `${ic('triL', 'bt-a')}<b>${label}</b>` : `<b>${label}</b>${ic('triR', 'bt-a')}`
}

/* Pure world punch-stamp copy formatter (authentic 1887 military-telegraph sting without crowding). */
function formatWorldCalloutText(text, tone = 'neutral') {
  const raw = String(text ?? '').trim()
  if (!raw) return ''
  if (raw === 'CAPTURED!') {
    if (tone === 'west') return 'SEIZED BY WEST'
    if (tone === 'east') return 'TAKEN BY EAST'
    return 'PROVINCE SEIZED'
  }
  if (raw === 'ENCIRCLED!') return 'RAIL LINE SEVERED'
  if (raw === 'HELD!') return 'GUARD HOLDS'
  return raw
}

/* Pure diegetic 1887 cinematic beat plate formatter (opening / war / frost / freeze). */
const CINEMATIC_BEAT_TONES = new Set(['opening', 'war', 'frost', 'freeze'])
function formatCinematicBeatHtml(beat) {
  if (!beat || typeof beat !== 'object') return null
  const kicker = beat.kicker ? String(beat.kicker).trim() : ''
  const title = beat.title ? String(beat.title).trim() : ''
  const detail = beat.detail ? String(beat.detail).trim() : ''
  if (!kicker && !title && !detail) return null
  const tone = CINEMATIC_BEAT_TONES.has(beat.tone) ? beat.tone : 'opening'
  const skippable = Boolean(beat.skippable)
  const html = `<div class="cbeat-card tone-${tone}"><span class="cbeat-rule" aria-hidden="true"></span>${kicker ? `<span class="cbeat-k">${esc(kicker)}</span>` : ''}${title ? `<b class="cbeat-t">${esc(title)}</b>` : ''}${detail ? `<span class="cbeat-d">${esc(detail)}</span>` : ''}${skippable ? '<span class="cbeat-skip">Click anywhere to take command</span>' : ''}</div>`
  return { html, tone, skippable }
}

/* Pure battle slip markup formatter (distinguishes tie, unequal fail, surrender, intercept, capture). */
function formatBattleSlipHtml(slip) {
  if (!slip || typeof slip !== 'object') return null
  let title = String(slip.title ?? '').trim()
  if (!title) return null
  const allowedTones = ['west', 'east', 'neutral', 'tie', 'intercept']
  const tone = allowedTones.includes(slip.tone) ? slip.tone : 'neutral'
  let outcome = slip.outcome ? String(slip.outcome).trim() : ''
  title = title.replace(/\bWEST TAKES IT\b/g, 'SEIZED BY WEST').replace(/\bEAST TAKES IT\b/g, 'TAKEN BY EAST')
  if (outcome === 'CAPTURED') {
    if (tone === 'west') outcome = title.includes('SEIZED BY WEST') ? 'CROSSING CARRIED' : 'SEIZED BY WEST'
    else if (tone === 'east') outcome = title.includes('TAKEN BY EAST') ? 'CROSSING LOST' : 'TAKEN BY EAST'
  } else if (outcome === 'ENCIRCLED' || outcome === 'CUT OFF') {
    outcome = 'RAIL LINE SEVERED'
  }
  const subtitle = slip.subtitle ? String(slip.subtitle).trim() : ''
  const detail = slip.detail ? String(slip.detail).trim() : ''
  const html = `<div class="slip-card tone-${tone}"><span class="slip-rule" aria-hidden="true"></span>${outcome ? `<span class="slip-k">${esc(outcome)}</span>` : ''}<b class="slip-t">${esc(title)}</b>${subtitle ? `<span class="slip-s">${esc(subtitle)}</span>` : ''}${detail ? `<span class="slip-d">${esc(detail)}</span>` : ''}</div>`
  return { html, tone }
}

/* Pure battle slip placement solver: prefers open floating bands near anchorY, then clear scan, then
   top or bottom-docked compact ribbon above .bar — always clearing .rv (+12px), forts, badges, bridges, toasts, and .utils. */
function chooseBattleSlipPlacement({
  w = 1440,
  h = 900,
  sw = 360,
  sh = 80,
  rw = 560,
  rh = 36,
  floor = 116,
  ceil = 790,
  anchorY = null,
  blockers = [],
  ringPad = 8,
  ribRingPad = 6,
} = {}) {
  const safeBlockers = Array.isArray(blockers)
    ? blockers.filter((o) => o && Number.isFinite(o.x0) && Number.isFinite(o.x1) && Number.isFinite(o.y0) && Number.isFinite(o.y1))
    : []
  const overlapArea = (x, y, bw, bh, pad) => {
    const ax0 = x - pad
    const ax1 = x + bw + pad
    const ay0 = y - pad
    const ay1 = y + bh + pad
    let total = 0
    for (const o of safeBlockers) {
      const ox = Math.min(ax1, o.x1) - Math.max(ax0, o.x0)
      if (ox <= 0) continue
      const oy = Math.min(ay1, o.y1) - Math.max(ay0, o.y0)
      if (oy > 0) total += ox * oy
    }
    return total
  }
  const x0 = clamp(Math.round(w / 2 - sw / 2), 10, Math.max(10, w - sw - 10))
  const minY = Math.round(floor)
  const maxY = Math.round(ceil - sh)
  const hasAnchor = Number.isFinite(anchorY)
  if (sw <= w - 20 && minY <= maxY) {
    // 1. Try candidate Y bands near anchorY (below then above the blast)
    if (hasAnchor) {
      const nearCands = [Math.round(anchorY + 115), Math.round(anchorY - sh - 115)]
      for (const cy of nearCands) {
        if (cy >= minY && cy <= maxY && overlapArea(x0, cy, sw, sh, ringPad) === 0) {
          return { mode: 'float', dock: 'float', x: x0, y: cy }
        }
      }
    }
    // 2. Scan for a completely clear band across [minY, maxY]
    const clearYs = []
    for (let cy = minY; cy <= maxY; cy += 6) {
      if (overlapArea(x0, cy, sw, sh, ringPad) === 0) clearYs.push(cy)
    }
    if (clearYs.length) {
      let bestY = clearYs[0]
      if (hasAnchor) {
        // Prefer clear bands closest to anchorY without sitting directly on top of the blast center
        const safeAway = clearYs.filter((cy) => Math.abs(cy + sh / 2 - anchorY) >= sh / 2 + 64)
        const pool = safeAway.length ? safeAway : clearYs
        bestY = pool.reduce((best, cy) => (Math.abs(cy + sh / 2 - anchorY) < Math.abs(best + sh / 2 - anchorY) ? cy : best), pool[0])
      }
      return { mode: 'float', dock: 'float', x: x0, y: bestY }
    }
  }
  // 3. Compact ribbon fallback: compare top band vs bottom-docked above .bar; never cover forts/bridges/Bánya when bottom is cleaner
  const rx0 = clamp(Math.round(w / 2 - rw / 2), 12, Math.max(12, w - rw - 12))
  const topRibY = clamp(Math.round(floor), 12, Math.max(12, Math.round(ceil - rh)))
  const botRibY = clamp(Math.round(ceil - rh), Math.min(topRibY, Math.max(12, Math.round(ceil - rh))), Math.max(12, Math.round(h - rh - 12)))
  const topOv = overlapArea(rx0, topRibY, rw, rh, ribRingPad)
  const botOv = overlapArea(rx0, botRibY, rw, rh, ribRingPad)
  if (topOv === 0 && (!hasAnchor || anchorY >= topRibY + rh + 60)) {
    return { mode: 'ribbon', dock: 'top', x: rx0, y: topRibY }
  }
  if (botOv === 0) {
    return { mode: 'ribbon', dock: 'bottom', x: rx0, y: botRibY }
  }
  if (topOv === 0) {
    return { mode: 'ribbon', dock: 'top', x: rx0, y: topRibY }
  }
  // If both collide, scan compact ribbon bands for any zero-overlap slot first
  const ribClear = []
  for (let cy = topRibY; cy <= botRibY; cy += 6) {
    if (overlapArea(rx0, cy, rw, rh, ribRingPad) === 0) ribClear.push(cy)
  }
  if (ribClear.length) {
    const pick = hasAnchor
      ? ribClear.reduce((best, cy) => (Math.abs(cy + rh / 2 - anchorY) < Math.abs(best + rh / 2 - anchorY) ? cy : best), ribClear[0])
      : ribClear.at(-1)
    return { mode: 'ribbon', dock: pick >= (topRibY + botRibY) / 2 ? 'bottom' : 'top', x: rx0, y: pick }
  }
  const useBottom = botOv <= topOv
  return { mode: 'ribbon', dock: useBottom ? 'bottom' : 'top', x: rx0, y: useBottom ? botRibY : topRibY }
}

/* ================================================================ createUI */

export function createUI(rootEl, handlers = {}) {
  if (!rootEl) throw new Error('createUI: rootEl is required')

  const has = (name) => typeof handlers?.[name] === 'function'
  const call = (name, ...args) => {
    try {
      const fn = handlers?.[name]
      if (typeof fn === 'function') return fn(...args)
    } catch (err) {
      console.error(`[ui] handler ${name} failed`, err)
    }
    return undefined
  }

  const root = document.createElement('div')
  root.className = 'bi-ui'
  root.dataset.screen = 'title'
  root.innerHTML = `
    <section class="scr scr-title" aria-label="Title">
      <div class="t-art" aria-hidden="true">
        <div class="t-art-stage" data-slot="t-art-stage">
          <img src="./art/title_bg_poster.jpg" alt="" draggable="false" decoding="sync">
          <video class="t-vid" src="./video/title_bg.mp4" poster="./art/title_bg_poster.jpg" autoplay loop muted playsinline preload="metadata" aria-hidden="true" data-slot="t-vid"></video>
          <canvas class="t-fx" width="1600" height="900" data-slot="t-fx"></canvas>
        </div>
      </div>
      <div class="t-wash" aria-hidden="true"></div>
      <div class="t-grain" aria-hidden="true"></div>
      <div class="t-col">
        <p class="t-kicker">1887 · CENTRAL EUROPEAN THEATER</p>
        <h1 class="t-mast"><span>BREAD</span><span class="amp">&amp; IRON</span></h1>
        <p class="t-sub"><em>The Danube Crisis</em></p>
        <p class="t-hook" data-slot="t-hook">${HOOK_DEFAULT.map((s) => `<span>${esc(s)}</span>`).join(' ')}</p>
        <div class="t-rival">
          <h2 class="t-label">Your rival</h2>
          <div class="t-docs" data-slot="t-docs" role="radiogroup" aria-label="Rival commander"></div>
        </div>
        <button class="t-cta" type="button" data-act="start" data-fk="start"><span class="t-cta-ic">${ic('play')}</span><span class="t-cta-l">START THE CRISIS</span></button>
        <div class="t-seed">
          <button class="t-tog" type="button" data-act="seed-toggle" data-fk="seed-toggle" data-slot="seed-btn" aria-expanded="false">${ic('shuffle')}<span>Seed #1887</span></button>
          <span class="t-seed-edit" data-slot="seed-edit" hidden>
            <input class="t-seed-in" type="text" inputmode="numeric" maxlength="24" value="1887" spellcheck="false" aria-label="Custom seed" data-slot="seed-in">
            <button class="t-dice" type="button" data-act="seed-random" data-fk="seed-random" aria-label="Random seed" title="Random seed">${ic('shuffle')}</button>
          </span>
          <button class="t-tog t-how" type="button" data-act="help" data-fk="t-help">${ic('help')}<span>How to play</span></button>
        </div>
        <div class="t-media">
          <button class="t-reel" type="button" data-act="trailer" data-fk="t-trailer" aria-haspopup="dialog">${ic('film')}<span>Watch Trailer</span></button>
          <button class="t-reel" type="button" data-act="overture" data-fk="t-overture">${ic('replay')}<span>Replay Intro</span></button>
        </div>
      </div>
    </section>

    <section class="scr scr-hud" aria-label="War table">
      <div class="strip-wrap" data-slot="strip"></div>
      <div class="ribbon-wrap" data-slot="ribbon" aria-live="polite"></div>
      <aside class="insp" data-slot="insp" hidden aria-label="Province inspector"></aside>
      <div class="deck" data-slot="deck"></div>
    </section>

    <section class="scr scr-gazette" aria-label="The Danube Gazette"><div class="gz-dim"></div><div class="gz-wrap" data-slot="gazette"></div></section>

    <div class="pins" data-slot="pins"></div>
    <svg class="seam-svg" data-slot="seam-svg" aria-hidden="true"><line class="seam-line" x1="0" y1="0" x2="0" y2="0"/><circle class="seam-dot" cx="0" cy="0" r="4"/></svg>
    <div class="seam-tag" data-slot="seam-tag" hidden role="status"></div>
    <div class="screen-pulse" data-slot="pulse" aria-hidden="true"></div>
    <div class="world-callouts" data-slot="callouts" aria-hidden="true"></div>
    <div class="cbeat" data-slot="cbeat" hidden role="status" aria-live="polite"></div>
    <div class="vig" data-slot="vig" hidden role="dialog" aria-modal="false" aria-label="Field dispatch film plate">
      <div class="vig-bd" aria-hidden="true"></div>
      <div class="vig-frame" data-slot="vig-frame">
        <div class="vig-letter vig-letter-top" aria-hidden="true"></div>
        <div class="vig-screen" data-slot="vig-screen"></div>
        <div class="vig-letter vig-letter-bot" aria-hidden="true"></div>
        <div class="vig-meta" data-slot="vig-meta"></div>
        <p class="vig-skip" aria-hidden="true">Click or Space to skip</p>
      </div>
    </div>
    <div class="slip" data-slot="slip" hidden role="status" aria-live="polite"></div>
    <div class="toasts" data-slot="toasts" aria-live="polite"></div>
    <div class="help" data-slot="help" hidden>
      <div class="help-bd" data-act="helpclose"></div>
      <div class="help-card" role="dialog" aria-label="How to play" data-slot="help-card"></div>
    </div>
    <div class="ovt" data-slot="ovt" hidden>
      <video class="ovt-vid" src="./video/title_bg.mp4" autoplay loop muted playsinline preload="metadata" aria-hidden="true" data-slot="ovt-vid"></video>
      <div class="ovt-vig" aria-hidden="true"></div>
      <div class="ovt-bar ovt-bar-top" aria-hidden="true"></div>
      <div class="ovt-bar ovt-bar-bot" aria-hidden="true"></div>
      <div class="ovt-card" data-slot="ovt-card" role="status" aria-live="polite"></div>
      <p class="ovt-hint" aria-hidden="true">Click or press any key to skip</p>
    </div>
    <div class="trl" data-slot="trl" hidden>
      <div class="trl-bd" data-act="trailer-close"></div>
      <div class="trl-card" role="dialog" aria-modal="true" aria-labelledby="trl-title" data-slot="trl-card">
        <span class="trl-rule" aria-hidden="true"></span>
        <header class="trl-h">
          <span class="trl-k">The Danube Crisis, 1887</span>
          <h2 class="trl-t" id="trl-title">Official Trailer</h2>
          <button type="button" class="trl-x" data-act="trailer-close" data-fk="trl-x" aria-label="Close trailer">${ic('close')}</button>
        </header>
        <div class="trl-screen" data-slot="trl-screen"></div>
        <div class="trl-bar" data-slot="trl-bar" hidden role="group" aria-label="Trailer controls">
          <button type="button" class="trl-btn trl-play" data-act="trl-play" data-slot="trl-play" aria-label="Pause trailer">${ic('pause')}</button>
          <div class="trl-rail" data-slot="trl-rail" role="slider" tabindex="0" aria-label="Seek trailer" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <span class="trl-rail-track" aria-hidden="true">
              <span class="trl-rail-fill" data-slot="trl-fill"></span>
              <span class="trl-rail-knob" data-slot="trl-knob"></span>
            </span>
          </div>
          <span class="trl-time" data-slot="trl-time" aria-live="off">0:00 / 0:00</span>
          <button type="button" class="trl-btn trl-mute" data-act="trl-mute" data-slot="trl-mute" aria-label="Mute trailer">${ic('sound')}</button>
          <button type="button" class="trl-btn trl-fs" data-act="trl-fs" data-slot="trl-fs" aria-label="Fullscreen trailer">${ic('fullscreen')}</button>
        </div>
      </div>
    </div>`
  rootEl.appendChild(root)

  const slot = (n) => root.querySelector(`[data-slot="${n}"]`)
  const el = {
    docs: slot('t-docs'),
    hook: slot('t-hook'),
    seedBtn: slot('seed-btn'),
    seedEdit: slot('seed-edit'),
    seedIn: slot('seed-in'),
    strip: slot('strip'),
    ribbon: slot('ribbon'),
    insp: slot('insp'),
    deck: slot('deck'),
    gazette: slot('gazette'),
    pins: slot('pins'),
    seamSvg: slot('seam-svg'),
    seamLine: root.querySelector('.seam-line'),
    seamDot: root.querySelector('.seam-dot'),
    seamTag: slot('seam-tag'),
    pulse: slot('pulse'),
    callouts: slot('callouts'),
    cbeat: slot('cbeat'),
    vig: slot('vig'),
    vigFrame: slot('vig-frame'),
    vigScreen: slot('vig-screen'),
    vigMeta: slot('vig-meta'),
    toasts: slot('toasts'),
    slip: slot('slip'),
    help: slot('help'),
    helpCard: slot('help-card'),
    ovt: slot('ovt'),
    ovtVid: slot('ovt-vid'),
    ovtCard: slot('ovt-card'),
    trl: slot('trl'),
    trlCard: slot('trl-card'),
    trlScreen: slot('trl-screen'),
    trlBar: slot('trl-bar'),
    trlPlay: slot('trl-play'),
    trlRail: slot('trl-rail'),
    trlFill: slot('trl-fill'),
    trlKnob: slot('trl-knob'),
    trlTime: slot('trl-time'),
    trlMute: slot('trl-mute'),
    trlFs: slot('trl-fs'),
    tArtStage: slot('t-art-stage'),
    tVid: slot('t-vid'),
    tFx: slot('t-fx'),
  }
  const coverImg = root.querySelector('.t-art img')
  coverImg.addEventListener('error', () => {
    coverImg.style.display = 'none'
  })
  // A missing portrait never leaves a broken-image glyph (error does not bubble: capture).
  root.addEventListener(
    'error',
    (ev) => {
      const t = ev.target
      if (t && t.tagName === 'IMG') t.style.visibility = 'hidden'
    },
    true
  )

  /* ----- local state ----- */
  let screen = 'title'
  let vm = null
  let d = null
  let doctrines = FALLBACK_DOCTRINES
  let selDoctrine = 'adaptive'
  let lastVmDoctrine
  let lastVmHelp
  let helpOpen = false
  let restartOpen = false
  let rivalOpen = false
  let lastRenderedTurn = null
  let seedOpen = false
  let seedTouched = false
  let dismissedTurn = null
  let stage = { key: '', n: null, kind: 'march', want: null }
  let reg = []
  let model = null
  let items = new Map()
  let lastHoverKey = ''
  let hoverChokeId = null
  let stagedKey = ''
  const badgeEls = new Map()
  const toastTimers = new Set()
  const calloutTimers = new Set()
  let calloutSeq = 0
  let pulseTimer = 0
  let recoilTimer = 0
  let slipTimer = 0
  let beatTimer = 0
  let prevDraftTurn = null
  let prevDraftLen = 0
  let lastRecoilAt = 0
  let lastRecoilKind = ''
  let ovtTimer = 0
  let trailerOpen = false
  let trailerReturnFocus = null
  let trailerVideo = null
  let trailerDragging = false
  let titleVidReady = false
  let titleVidFailed = false
  let ovtVidReady = false
  let ovtVidFailed = false
  let vigOpen = false
  let vigTimer = 0
  let vigDone = null
  let vigDoneFired = false
  let vigSeq = 0
  let lastInspProvId = null
  let titleFxRaf = 0
  let titleFxStart = 0
  let titleFxPrev = 0
  let titleFxClock = 0

  /* ----- Living 1887 woodblock Title atmosphere (pixel-locked to cover.jpg 1600×900) ----- */
  function createTitleAtmosphere(canvas) {
    const noop = { draw() {}, clear() {} }
    if (!canvas || typeof canvas.getContext !== 'function') return noop
    const ctx = canvas.getContext('2d')
    if (!ctx) return noop
    const W = 1600
    const H = 900

    const rng = (() => {
      let a = 18870517
      return () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
      }
    })()

    function bakePuff(size, coreCol, midCol, rimCol, seedOffset) {
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      const g = c.getContext('2d')
      if (!g) return null
      const cx = size * 0.5
      const cy = size * 0.5
      const r0 = size * 0.24
      // Sculpted woodblock cauliflower lobes (sharper falloff so billowing curls read cleanly, never muddy fog)
      const lobes = [
        [0, 0, 1.0],
        [-0.24, -0.09, 0.84],
        [0.24, -0.05, 0.78],
        [-0.14, 0.18, 0.7],
        [0.18, 0.15, 0.68],
        [0.02, -0.22, 0.72],
      ]
      for (let i = 0; i < lobes.length; i++) {
        const [ox, oy, sc] = lobes[i]
        const jx = Math.sin(seedOffset + i * 2.7) * 0.04
        const jy = Math.cos(seedOffset + i * 1.9) * 0.04
        const lx = cx + (ox + jx) * size * 0.48
        const ly = cy + (oy + jy) * size * 0.48
        const lr = r0 * sc * 1.2
        const grad = g.createRadialGradient(lx - lr * 0.18, ly - lr * 0.22, lr * 0.1, lx, ly, lr)
        grad.addColorStop(0, coreCol)
        grad.addColorStop(0.55, midCol)
        grad.addColorStop(0.84, rimCol)
        grad.addColorStop(1, rimCol.replace(/[\d.]+\)$/, '0)'))
        g.fillStyle = grad
        g.beginPath()
        g.arc(lx, ly, lr, 0, Math.PI * 2)
        g.fill()
      }
      // Subtle engraved upper-left parchment rim highlight (woodblock lighting cue)
      g.globalCompositeOperation = 'source-atop'
      const hl = g.createRadialGradient(cx - size * 0.16, cy - size * 0.18, size * 0.04, cx - size * 0.06, cy - size * 0.08, size * 0.42)
      hl.addColorStop(0, 'rgba(255, 245, 224, 0.28)')
      hl.addColorStop(1, 'rgba(255, 245, 224, 0)')
      g.fillStyle = hl
      g.fillRect(0, 0, size, size)
      g.globalCompositeOperation = 'source-over'
      return c
    }

    const sprLight = bakePuff(128, 'rgba(250, 240, 218, 0.88)', 'rgba(232, 216, 188, 0.62)', 'rgba(186, 170, 144, 0.16)', 0.4)
    const sprMid = bakePuff(128, 'rgba(154, 142, 128, 0.72)', 'rgba(104, 96, 86, 0.48)', 'rgba(66, 60, 54, 0.12)', 2.1)
    const sprDark = bakePuff(128, 'rgba(54, 50, 46, 0.82)', 'rgba(34, 31, 29, 0.56)', 'rgba(24, 22, 21, 0.10)', 4.3)
    if (!sprLight || !sprMid || !sprDark) return noop

    // 14 distinct sculpted billows (~6s transit) so the eye clearly tracks moving curls instead of a static smeared haze
    const stackPuffs = Array.from({ length: 14 }, (_, i) => ({
      u0: i / 14,
      speed: 0.145 + rng() * 0.035,
      ox: (rng() - 0.5) * 18,
      oy: (rng() - 0.5) * 4,
      driftY: (rng() - 0.45) * 32,
      scale: 0.78 + rng() * 0.34,
      rot: rng() * Math.PI * 2,
      rotSpd: (rng() - 0.5) * 0.48,
      phase: rng() * Math.PI * 2,
      wobble: 10 + rng() * 12,
      alpha: 0.78 + rng() * 0.22,
    }))

    const domeWisps = Array.from({ length: 5 }, (_, i) => ({
      u0: i / 5,
      speed: 0.2 + rng() * 0.05,
      ox: (rng() - 0.5) * 6,
      scale: 0.68 + rng() * 0.3,
      rot: rng() * Math.PI * 2,
      phase: rng() * Math.PI * 2,
    }))

    const cylPuffs = Array.from({ length: 7 }, (_, i) => ({
      u0: i / 7,
      speed: 0.28 + rng() * 0.06,
      ox: (rng() - 0.5) * 10,
      oy: (rng() - 0.5) * 6,
      dy: -10 + rng() * 26,
      scale: 0.58 + rng() * 0.3,
      rot: rng() * Math.PI * 2,
      phase: rng() * Math.PI * 2,
    }))

    const factoryStacks = [
      [1472, 517, 0.75],
      [1504, 540, 0.7],
    ]
    const factoryPuffs = Array.from({ length: 12 }, (_, i) => {
      const [x, y, sz] = factoryStacks[i % factoryStacks.length]
      return {
        x, y, sz,
        u0: (Math.floor(i / factoryStacks.length) + rng() * 0.65) / 3,
        speed: 0.14 + rng() * 0.05,
        rot: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
      }
    })

    const embers = Array.from({ length: 22 }, (_, i) => ({
      u0: i / 22,
      speed: 0.28 + rng() * 0.14,
      ox: (rng() - 0.5) * 22,
      lift: 38 + rng() * 88,
      reach: 150 + rng() * 230,
      rad: 2.0 + rng() * 1.9,
      phase: rng() * Math.PI * 2,
      freq: 7 + rng() * 8,
    }))

    const glints = Array.from({ length: 16 }, (_, i) => ({
      x0: 1286 + rng() * 160,
      y: 571 + rng() * 60,
      w: 18 + rng() * 34,
      h: 1.6 + rng() * 1.3,
      spd: 14 + rng() * 12,
      phase: rng() * Math.PI * 2,
      alpha: 0.24 + rng() * 0.22,
      gold: i % 3 !== 0,
    }))

    const smooth = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
      return t * t * (3 - 2 * t)
    }

    function drawPuff(spr, x, y, size, rot, alpha) {
      if (alpha <= 0.008 || size <= 2) return
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(x, y)
      ctx.rotate(rot)
      ctx.drawImage(spr, -size * 0.5, -size * 0.5, size, size)
      ctx.restore()
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H)

      // 1. Distant ironworks wisps (crisp tiny drifting puffs across the right valley; never drift over the red sun disk)
      for (const p of factoryPuffs) {
        const u = (p.u0 + t * p.speed) % 1
        const x = p.x - u * (74 + 30 * p.sz) + Math.sin(t * 1.1 + p.phase) * 6 * u
        const y = p.y - u * (54 + 22 * p.sz)
        if (x < 1380 && y < 410) continue
        const s = (14 + u * 36) * p.sz
        const a = smooth(0, 0.14, u) * (1 - smooth(0.45, 1, u)) * 0.54
        drawPuff(u < 0.35 ? sprMid : sprDark, x, y, s, p.rot + u * 0.85, a)
      }

      // 2. Main locomotive smokestack plume — distinct sculpted billows rising from (1104,223) and rolling left
      const puffPulse = 0.86 + 0.14 * Math.sin(t * ((Math.PI * 2) / 1.7))
      for (const p of stackPuffs) {
        const u = (p.u0 + t * p.speed) % 1
        const inv = 1 - u
        const p0x = 1104 + p.ox
        const p0y = 223 + p.oy
        const p1x = 945
        const p1y = 66 + p.driftY * 0.35
        const p2x = 610
        const p2y = 278 + p.driftY
        const x = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x
        const y = inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y + Math.sin(t * 1.6 + p.phase + u * 4.2) * p.wobble * u
        const s = (30 + u * 112) * p.scale * (u < 0.15 ? puffPulse : 1)
        const fadeIn = smooth(0, 0.06, u)
        const fadeOut = 1 - smooth(0.48, 1, u)
        const env = fadeIn * fadeOut * p.alpha
        const rot = p.rot + t * p.rotSpd

        // Crisp transition: bright warm steam puff leaving chimney -> cool dark woodblock curl -> clean dissolve
        if (u < 0.24) {
          drawPuff(sprLight, x, y, s * 0.96, rot, env * (1 - u / 0.24) * 0.68)
        }
        if (u > 0.08 && u < 0.72) {
          drawPuff(sprMid, x, y, s, rot + 0.4, env * 0.34 * smooth(0.08, 0.22, u) * (1 - smooth(0.44, 0.72, u)))
        }
        if (u > 0.12) {
          drawPuff(sprDark, x, y - 4 * u, s * 1.02, rot - 0.3, env * 0.52 * smooth(0.12, 0.3, u))
        }
      }

      // 3. Boiler-dome valve wisp (crisp bright steam)
      for (const p of domeWisps) {
        const u = (p.u0 + t * p.speed) % 1
        const x = 890 + p.ox - u * 112 + Math.sin(t * 1.5 + p.phase) * 7 * u
        const y = 356 - u * 58 + Math.cos(t * 1.2 + p.phase) * 4 * u
        const s = (16 + u * 38) * p.scale
        const a = smooth(0, 0.14, u) * (1 - smooth(0.48, 1, u)) * 0.56
        drawPuff(sprLight, x, y, s, p.rot + u * 0.7, a)
      }

      // 4. Pressurized cylinder exhaust puffs (rhythmic white steam jets clear of upper spoke detail)
      const chug = 0.62 + 0.38 * Math.pow(0.5 + 0.5 * Math.sin(t * ((Math.PI * 2) / 1.7)), 2)
      for (const p of cylPuffs) {
        const u = (p.u0 + t * p.speed) % 1
        const x = 1020 + p.ox - u * 140
        const y = 626 + p.oy + p.dy * u - Math.sin(u * Math.PI) * 8
        const s = (18 + u * 48) * p.scale
        const a = smooth(0, 0.1, u) * (1 - smooth(0.42, 1, u)) * 0.66 * chug
        drawPuff(sprLight, x, y, s, p.rot + u * 0.8, a)
      }

      // 5. Danube river surface shimmer beneath arched bridge (x: 1284..1460, y: 570..634)
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      for (const g of glints) {
        const x = 1286 + ((g.x0 - 1286 + t * g.spd) % 162)
        const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.1 + g.phase), 1.6)
        const edge = smooth(1286, 1304, x) * (1 - smooth(1426, 1456, x))
        const a = g.alpha * pulse * edge
        if (a <= 0.01) continue
        ctx.fillStyle = g.gold ? `rgba(255, 224, 152, ${a.toFixed(3)})` : `rgba(198, 222, 222, ${(a * 0.84).toFixed(3)})`
        ctx.fillRect(x - g.w * 0.5, g.y, g.w, g.h)
      }

      // 6. Headlamp beam cone, marker lanterns & lively firebox furnace glow
      const beamBreath = 0.72 + 0.28 * Math.sin(t * 1.65)
      const beam = ctx.createLinearGradient(1178, 279, 1392, 250)
      beam.addColorStop(0, `rgba(255, 226, 160, ${(0.16 * beamBreath).toFixed(3)})`)
      beam.addColorStop(0.55, `rgba(248, 206, 128, ${(0.072 * beamBreath).toFixed(3)})`)
      beam.addColorStop(1, 'rgba(248, 206, 128, 0)')
      ctx.fillStyle = beam
      ctx.beginPath()
      ctx.moveTo(1180, 252)
      ctx.lineTo(1392, 156)
      ctx.lineTo(1392, 348)
      ctx.lineTo(1180, 308)
      ctx.closePath()
      ctx.fill()

      const glowDot = (gx, gy, r, col, alpha) => {
        const gd = ctx.createRadialGradient(gx, gy, 0, gx, gy, r)
        gd.addColorStop(0, `rgba(${col}, ${alpha.toFixed(3)})`)
        gd.addColorStop(0.45, `rgba(${col}, ${(alpha * 0.42).toFixed(3)})`)
        gd.addColorStop(1, `rgba(${col}, 0)`)
        ctx.fillStyle = gd
        ctx.beginPath()
        ctx.arc(gx, gy, r, 0, Math.PI * 2)
        ctx.fill()
      }

      glowDot(1171, 279, 58, '255, 232, 168', 0.24 + 0.08 * Math.sin(t * 2.1))
      glowDot(1115, 538, 28, '255, 202, 112', 0.24 + 0.1 * Math.sin(t * 4.2 + 0.7))
      glowDot(1274, 536, 28, '255, 202, 112', 0.24 + 0.1 * Math.sin(t * 3.8 + 2.1))
      // Distinct warm orange firebox underglow beneath cab & rear wheels
      const firePulse = 0.28 + 0.16 * (0.5 + 0.5 * Math.sin(t * 3.3 + 0.4 * Math.sin(t * 7.1)))
      glowDot(858, 562, 82, '246, 112, 36', firePulse)
      glowDot(858, 574, 38, '255, 198, 92', firePulse * 0.78)

      // 7. Crisp streaking coal embers whipping out of the smokestack along the smoke arc
      for (const e of embers) {
        const u = (e.u0 + t * e.speed) % 1
        if (u > 0.82) continue
        const n = u / 0.82
        const x = 1104 + e.ox - n * e.reach + Math.sin(t * 3.4 + e.phase) * 14 * n
        const y = 218 - Math.sin(n * Math.PI * 0.76) * e.lift + n * 30
        const px = 1104 + e.ox - Math.max(0, n - 0.055) * e.reach + Math.sin(t * 3.4 + e.phase - 0.22) * 14 * Math.max(0, n - 0.055)
        const py = 218 - Math.sin(Math.max(0, n - 0.055) * Math.PI * 0.76) * e.lift + Math.max(0, n - 0.055) * 30
        const flick = 0.62 + 0.38 * Math.sin(t * e.freq + e.phase)
        const a = smooth(0, 0.1, n) * (1 - smooth(0.48, 1, n)) * flick * 0.96
        if (a <= 0.04) continue
        ctx.strokeStyle = `rgba(246, 116, 40, ${(a * 0.72).toFixed(3)})`
        ctx.lineWidth = e.rad * 0.9
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(x, y)
        ctx.stroke()
        glowDot(x, y, e.rad * 3.2, '248, 132, 46', a * 0.56)
        ctx.fillStyle = `rgba(255, 238, 178, ${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(x, y, e.rad * 0.78, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    function clear() {
      ctx.clearRect(0, 0, W, H)
    }

    return { draw, clear }
  }

  /* Bridge film/poster replaced cover.jpg, so disable cover.jpg-locked canvas smoke puffs on Title. */
  const titleFx = { draw() {}, clear() {} }
  const reducedMotionMq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

  function shouldPlayTitleVideo() {
    return (
      !destroyed &&
      !titleVidFailed &&
      screen === 'title' &&
      !root.classList.contains('is-overture') &&
      !trailerOpen &&
      !(typeof document !== 'undefined' && document.hidden) &&
      !reducedMotion()
    )
  }

  function shouldPlayOvtVideo() {
    return (
      !destroyed &&
      !ovtVidFailed &&
      screen === 'title' &&
      root.classList.contains('is-overture') &&
      !root.classList.contains('is-ovt-dissolve') &&
      !trailerOpen &&
      !(typeof document !== 'undefined' && document.hidden) &&
      !reducedMotion()
    )
  }

  function pauseAndResetVideo(v) {
    if (!v) return
    try {
      v.pause()
      if (v.currentTime > 0) v.currentTime = 0
    } catch {
      // ignore detached/uninitialized media
    }
  }

  function syncTitleVideo() {
    const v = el.tVid
    const stageEl = el.tArtStage
    if (!v || !stageEl) return
    const want = shouldPlayTitleVideo()
    if (want) {
      stageEl.classList.toggle('has-title-vid', titleVidReady)
      try {
        const pr = v.play()
        pr?.catch?.(() => {})
      } catch {
        // autoplay blocked or unsupported
      }
    } else if (screen === 'title' && trailerOpen && titleVidReady && !reducedMotion()) {
      // Keep the living bridge-train frame frozen behind the dimmed trailer theater (never flash the old poster)
      stageEl.classList.add('has-title-vid')
      try {
        v.pause()
      } catch {
        // ignore pause failure
      }
    } else {
      stageEl.classList.remove('has-title-vid')
      pauseAndResetVideo(v)
    }
  }

  function syncOvtVideo() {
    const v = el.ovtVid
    if (!v || !el.ovt) return
    const want = shouldPlayOvtVideo()
    if (want) {
      el.ovt.classList.toggle('has-ovt-vid', ovtVidReady)
      try {
        const pr = v.play()
        pr?.catch?.(() => {})
      } catch {
        // autoplay blocked or unsupported
      }
    } else {
      el.ovt.classList.remove('has-ovt-vid')
      pauseAndResetVideo(v)
    }
  }

  function shouldRunTitleFx() {
    return false
  }

  function stopTitleFx({ clear = false } = {}) {
    if (titleFxRaf) {
      cancelAnimationFrame(titleFxRaf)
      titleFxRaf = 0
    }
    titleFxStart = 0
    if (clear) titleFx.clear()
  }

  function tickTitleFx(now) {
    titleFxRaf = 0
    if (!shouldRunTitleFx()) {
      titleFx.clear()
      return
    }
    if (!titleFxStart) {
      titleFxStart = now
      titleFxPrev = now
    }
    const dt = Math.min(0.1, Math.max(0, (now - titleFxPrev) * 0.001))
    titleFxPrev = now
    titleFxClock += dt
    titleFx.draw(titleFxClock)
    titleFxRaf = requestAnimationFrame(tickTitleFx)
  }

  function syncTitleFx() {
    syncTitleVideo()
    syncOvtVideo()
    if (shouldRunTitleFx()) {
      if (!titleFxRaf) {
        titleFx.draw(titleFxClock)
        titleFxPrev = 0
        titleFxStart = 0
        titleFxRaf = requestAnimationFrame(tickTitleFx)
      }
    } else {
      stopTitleFx({ clear: true })
    }
  }

  if (el.tVid) {
    const onTitleVidReady = () => {
      if (destroyed || titleVidFailed) return
      titleVidReady = true
      syncTitleFx()
    }
    el.tVid.addEventListener('canplay', onTitleVidReady)
    el.tVid.addEventListener('playing', onTitleVidReady)
    el.tVid.addEventListener('error', () => {
      titleVidFailed = true
      titleVidReady = false
      syncTitleFx()
    })
  }
  if (el.ovtVid) {
    const onOvtVidReady = () => {
      if (destroyed || ovtVidFailed) return
      ovtVidReady = true
      syncOvtVideo()
    }
    el.ovtVid.addEventListener('canplay', onOvtVidReady)
    el.ovtVid.addEventListener('playing', onOvtVidReady)
    el.ovtVid.addEventListener('error', () => {
      ovtVidFailed = true
      ovtVidReady = false
      syncOvtVideo()
    })
  }

  /* ----- title ----- */
  function renderTitle() {
    const html = doctrines
      .map((x) => {
        const p = persona(x)
        const face = p.art ? `<img class="doc-face" src="${esc(p.art)}" alt="" width="64" height="64" draggable="false">` : `<span class="doc-face doc-ph">${ic('eye')}</span>`
        return `<button type="button" class="doc" role="radio" aria-checked="false" data-act="doctrine" data-id="${esc(x.id)}" data-fk="doc-${esc(x.id)}">
          ${face}
          <span class="doc-txt"><span class="doc-name">${esc(p.name)}</span><span class="doc-tag">${esc(p.tag)}</span></span>
          <span class="doc-stamp" aria-hidden="true">SELECTED</span>
        </button>`
      })
      .join('')
    setHTML(el.docs, html)
    el.docs.querySelectorAll('.doc').forEach((n) => {
      const on = n.dataset.id === selDoctrine
      n.classList.toggle('is-on', on)
      n.setAttribute('aria-checked', String(on))
      n.tabIndex = on ? 0 : -1
    })
    if (!seedTouched && vm?.state?.seed != null && document.activeElement !== el.seedIn) el.seedIn.value = String(vm.state.seed)
    updateSeedUi()
  }

  function updateSeedUi() {
    const seed = parseSeedText(el.seedIn.value)
    setHTML(el.seedBtn, `${ic('shuffle')}<span>Seed #${seed}</span>`)
    el.seedBtn.setAttribute('aria-label', `Seed #${seed}, ${seedOpen ? 'hide the map seed editor' : 'change the map seed'}`)
    el.seedBtn.setAttribute('aria-expanded', String(seedOpen))
    el.seedEdit.hidden = !seedOpen
    if (el.hook) {
      const lines = titleHookFor(selDoctrine, seed)
      setHTML(el.hook, lines.map((s) => `<span>${esc(s)}</span>`).join(' '))
    }
  }

  /* ----- hover / preview plumbing (onHoverOrder only ever previews, never spends) ----- */
  function sendHover(order) {
    const nextOrder = order || null
    const k = orderKey(nextOrder)
    if (k === lastHoverKey) return
    lastHoverKey = k
    const prevVm = vm
    call('onHoverOrder', nextOrder)
    // Ensure .strip and .deck reflect live hover (e.g. Bread dusk lamps, pending train count) immediately even if host doesn't synchronously re-render
    if (screen === 'playing' && vm?.state && (vm === prevVm || orderKey(vm.hoverOrder) !== k)) {
      const nextD = derive({ ...vm, hoverOrder: nextOrder })
      if (nextD) {
        d = nextD
        setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
        const rib = ribbonHtml(d)
        setHTMLKeep(el.ribbon, rib)
        el.ribbon.hidden = !rib
        setHTMLKeep(el.deck, deckHtml(d, dismissedTurn))
        layoutRivalPlate()
        if (isMoveOrder(nextOrder) || isMoveOrder(prevVm?.hoverOrder)) {
          renderBadges()
          layoutSeamTag()
        }
      }
    }
  }
  function restoreHover() {
    sendHover(model?.staged || null)
  }

  /* ----- HUD ----- */
  function renderHud() {
    if (!vm?.state) return
    d = derive(vm)
    if (!d) return
    // Collapse East's lead train popover automatically at the start of every turn and during dispatch
    if (d.st.turn !== lastRenderedTurn || d.resolving) {
      lastRenderedTurn = d.st.turn
      rivalOpen = false
    }
    if (!d.st.history?.length) dismissedTurn = null
    root.classList.toggle('is-resolving', d.resolving)
    root.classList.toggle('is-intro', d.introActive)
    root.classList.toggle('is-freeze', isFreezeSeason(d.season))
    setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
    const rib = ribbonHtml(d)
    setHTMLKeep(el.ribbon, rib)
    el.ribbon.hidden = !rib
    setHTMLKeep(el.deck, deckHtml(d, dismissedTurn))
    if (!d.resolving && !d.introActive && prevDraftTurn === d.st.turn) {
      if (d.draft.length > prevDraftLen) triggerDeckRecoil('queue')
      else if (d.draft.length < prevDraftLen) triggerDeckRecoil('undo')
    }
    prevDraftTurn = d.st.turn
    prevDraftLen = d.draft.length
    renderInspector()
    if (!model && lastHoverKey === orderKey({ type: 'bread' }) && !el.deck.querySelector('[data-hover-bread="1"]')) {
      sendHover(null)
    }
    renderBadges()
    layoutOverlays()
  }

  function updateInspScrollHint() {
    if (!el.insp || el.insp.hidden) {
      el.insp?.classList.remove('has-more')
      return
    }
    const more = el.insp.scrollHeight - el.insp.clientHeight - el.insp.scrollTop > 4
    el.insp.classList.toggle('has-more', more)
  }

  function focusProvinceBadge(id) {
    if (!id) return false
    const b = badgeEls.get(id) || el.pins?.querySelector?.(`.pbadge[data-id="${id}"]`)
    if (b && b.isConnected && typeof b.focus === 'function') {
      b.focus({ preventScroll: true })
      return true
    }
    return false
  }

  function renderInspector() {
    model = d.resolving ? null : inspectorModel(d, stage)
    if (!model) {
      el.insp.hidden = true
      el.insp.classList.remove('has-more')
      hoverChokeId = null
      stage = { key: '', n: null, kind: 'march', want: stage.want }
      reg = []
      if (stagedKey) {
        stagedKey = ''
        sendHover(null)
      }
      return
    }
    lastInspProvId = d?.sel ?? model.focus ?? lastInspProvId
    stage = model.stage
    reg = model.reg
    el.insp.dataset.mode = model.mode
    setHTMLKeep(el.insp, model.html)
    el.insp.hidden = false
    updateInspScrollHint()
    const k = `${model.mode}|${orderKey(model.staged)}`
    if (k !== stagedKey) {
      stagedKey = k
      sendHover(model.staged)
    }
  }

  /* ----- badges ----- */
  function ensureBadges() {
    if (badgeEls.size) return
    for (const p of provinces) {
      const b = document.createElement('button')
      b.type = 'button'
      b.tabIndex = 0
      b.className = 'pbadge'
      b.dataset.act = 'sel'
      b.dataset.id = p.id
      b.dataset.fk = `pb-${p.id}`
      el.pins.appendChild(b)
      badgeEls.set(p.id, b)
    }
  }

  function renderBadges() {
    ensureBadges()
    const pos = Object.fromEntries([...items.entries()].map(([k, v]) => [k, v]))
    const compareTarget =
      !d.resolving && model?.mode === 'compare' && model.battle
        ? model.to
        : !d.resolving && d.hoverForecast?.ok && d.hoverForecast.battle
          ? d.hoverForecast.battle.to
          : null
    const wcMap = wouldCutMap(d, model, hoverChokeId)
    for (const p of provinces) {
      const b = badgeEls.get(p.id)
      const m = badgeModel(d, p, pos, { compareTarget, wouldCut: wcMap.get(p.id) || null })
      const sel = d.sel === p.id
      const tgt = d.tgt === p.id
      b.className = [...m.classes, sel ? 'is-sel' : '', tgt ? 'is-tgt' : '', model && model.staged && (model.staged.from === p.id || model.staged.to === p.id) ? 'is-staged' : ''].filter(Boolean).join(' ')
      b.setAttribute('aria-label', `${m.label} ${sel ? 'Selected.' : 'Press Enter to select.'}`)
      b.setAttribute('aria-pressed', String(sel || tgt))
      if (m.wouldCutTip) {
        b.dataset.cutTag = m.wouldCutTag
        b.title = m.wouldCutTip
      } else {
        delete b.dataset.cutTag
        if (b.title) b.removeAttribute('title')
      }
      setHTML(b, m.inner)
    }
    layoutBadges()
  }

  function layoutBadges() {
    ensureBadges()
    const scale = parseFloat(getComputedStyle(root).getPropertyValue('--pb-scale')) || 1
    for (const p of provinces) {
      const b = badgeEls.get(p.id)
      const it = items.get(p.id)
      const show = Boolean(it && it.visible !== false && Number.isFinite(it.x) && Number.isFinite(it.y)) && screen === 'playing'
      if (!show) {
        if (b.__shown !== false) {
          b.style.display = 'none'
          b.__shown = false
        }
        continue
      }
      if (b.__shown !== true) {
        b.style.display = ''
        b.__shown = true
      }
      // the stand is the anchor; apply per-province screen-px LABEL_NUDGE scaled by --pb-scale while honoring maxY / boardRimPx clamps
      const nudge = LABEL_NUDGE[p.id]
      const bx = it.x + (nudge?.dx ? nudge.dx * scale : 0)
      let by = it.y + (nudge?.dy ? nudge.dy * scale : 0)
      if (Number.isFinite(it.maxY)) by = Math.min(by, it.maxY)
      if (Number.isFinite(it.boardRimPx)) {
        const bh = b.offsetHeight || Math.round(40 * scale)
        by = Math.min(by, it.boardRimPx - bh - 8)
      }
      b.__bx = bx
      b.__by = by
      const tf = `translate(${Math.round(bx)}px,${Math.round(by)}px) translate(-50%,4px)`
      if (b.__tf !== tf) {
        b.__tf = tf
        b.style.transform = tf
      }
      // Keep any EAST N / EAST A<N> threat pill offset cleanly toward the attacking edge midpoint on pan/zoom/resize
      const rowH = b.querySelector('.pb-row')?.offsetHeight || PB_ROW_DEFAULT_H
      const threats = b.querySelectorAll('.bp-threat[data-from]')
      for (const th of threats) {
        const o0 = items.get(th.dataset.from)
        if (o0 && Number.isFinite(o0.x) && Number.isFinite(o0.y)) {
          const { tx, ty } = computeThreatOffset(
            { x: bx, y: by, borderY: it.borderY },
            o0,
            { comparingPower: th.dataset.comparing === '1', scale, side: o0.x < bx ? 'l' : 'r', rowH },
          )
          const key = `${tx},${ty}`
          if (th.__tkey !== key) {
            th.__tkey = key
            th.style.setProperty('--tx', `${tx}px`)
            th.style.setProperty('--ty', `${ty}px`)
          }
        }
      }
    }
  }

  /* ----- overlay placement: inspector flank, seam tag ----- */
  function rootRect() {
    const r = root.getBoundingClientRect()
    return { w: r.width || window.innerWidth, h: r.height || window.innerHeight, left: r.left, top: r.top }
  }

  function layoutInspector() {
    if (el.insp.hidden || !model) return
    const { w } = rootRect()
    const panelW = el.insp.offsetWidth || 280
    const ids = [d.sel, d.tgt].filter((x) => x != null)
    const xs = ids.map((id) => items.get(id)).filter((it) => it && it.visible !== false && Number.isFinite(it.x)).map((it) => it.x)
    const bx = items.get(d.tgt)?.borderX
    if (Number.isFinite(bx)) xs.push(bx)
    let side
    if (xs.length) {
      const leftEdge = 10 + panelW
      const rightEdge = w - 10 - panelW
      const clearL = Math.min(...xs.map((x) => x - leftEdge))
      const clearR = Math.min(...xs.map((x) => rightEdge - x))
      side = clearL === clearR ? ((P[d.sel ?? d.tgt]?.at?.[0] ?? 0) < 0 ? 'right' : 'left') : clearL > clearR ? 'left' : 'right'
    } else {
      side = (P[d.sel ?? d.tgt]?.at?.[0] ?? 0) < 0 ? 'right' : 'left'
    }
    el.insp.classList.toggle('side-left', side === 'left')
    el.insp.classList.toggle('side-right', side === 'right')
  }

  function seamSource() {
    if (!d || d.resolving) return null
    if (model?.battle && model.from != null && model.to != null) return { battle: model.battle, from: model.from, to: model.to, exact: true }
    const f = d.hoverForecast // re-derived from East's public lead; vm.forecast may be built from the sealed plan
    if (f?.ok && f.battle) return { battle: f.battle, from: f.battle.from, to: f.battle.to, exact: false }
    return null
  }

  function layoutSeamTag() {
    const src = screen === 'playing' ? seamSource() : null
    const tag = el.seamTag
    if (!src) {
      if (!tag.hidden) tag.hidden = true
      el.seamSvg.classList.remove('is-on')
      return
    }
    const b = src.battle
    const a = items.get(src.from)
    const t = items.get(src.to)
    let sx = null
    let sy = null
    if (d.sel === src.from && t && Number.isFinite(t.borderX) && Number.isFinite(t.borderY)) {
      sx = t.borderX
      sy = t.borderY
    } else if (a && t && Number.isFinite(a.x) && Number.isFinite(t.x)) {
      sx = (a.x + t.x) / 2
      sy = (a.y + t.y) / 2
    }
    if (sx == null) {
      tag.hidden = true
      el.seamSvg.classList.remove('is-on')
      return
    }
    const oc = battleOutcome(b, ownerOf(d.st, src.to))
    const dirLeft = Boolean(a && t && Number.isFinite(a.x) && Number.isFinite(t.x) && a.x > t.x)
    const html = seamTagHtml(b, dirLeft)
    if (tag.__html !== html) {
      tag.__html = html
      tag.innerHTML = html
    }
    tag.className = `seam-tag is-west ${dirLeft ? 'is-l' : 'is-r'} ${oc.cls}`
    tag.hidden = false
    const { w, h } = rootRect()
    const tw = tag.offsetWidth || 84
    const th = tag.offsetHeight || 22
    const topB = (parseFloat(getComputedStyle(root).getPropertyValue('--top-h')) || 76) + 6
    const botB = h - (parseFloat(getComputedStyle(root).getPropertyValue('--bot-h')) || 105) - 6
    const obstacles = []
    const scale = parseFloat(getComputedStyle(root).getPropertyValue('--pb-scale')) || 1
    const badgeRect = (id) => {
      const b2 = badgeEls.get(id)
      const it = items.get(id)
      if (!b2 || !it || b2.__shown !== true) return null
      const nudge = LABEL_NUDGE[id]
      const bx = it.x + (nudge?.dx ? nudge.dx * scale : 0)
      const by = it.y + (nudge?.dy ? nudge.dy * scale : 0)
      const bw = b2.offsetWidth
      const bh = b2.offsetHeight
      return { x0: bx - bw / 2 - 4, x1: bx + bw / 2 + 4, y0: by, y1: by + 4 + bh + 4 }
    }
    for (const id of [src.from, src.to]) {
      const r = badgeRect(id)
      if (r) obstacles.push(r)
    }
    if (!el.insp.hidden) {
      const r = el.insp.getBoundingClientRect()
      const rr = root.getBoundingClientRect()
      obstacles.push({ x0: r.left - rr.left - 6, x1: r.right - rr.left + 6, y0: r.top - rr.top - 6, y1: r.bottom - rr.top + 6 })
    }
    const hit = (x, y) => obstacles.some((o) => x - tw / 2 < o.x1 && x + tw / 2 > o.x0 && y - th / 2 < o.y1 && y + th / 2 > o.y0)
    // Shift ~30px north of the crossing so WEST A<N> aligns in the same upper arc band as EAST A<N> and clears Free Port's badge.
    const northY = -Math.max(30, Math.round(th + 8))
    const cand = [
      [0, northY],
      [0, northY - (th + 10)],
      [0, Math.max(36, Math.round(th + 10))],
      [-(tw / 2 + 24), northY],
      [tw / 2 + 24, northY],
      [-(tw / 2 + 24), 0],
      [tw / 2 + 24, 0],
    ]
    let px = sx
    let py = sy
    let moved = false
    for (const [ox, oy] of cand) {
      const x = clamp(sx + ox, tw / 2 + 6, w - tw / 2 - 6)
      const y = clamp(sy + oy, topB + th / 2, botB - th / 2)
      px = x
      py = y
      moved = Math.abs(x - sx) > 2 || Math.abs(y - sy) > 2
      if (!hit(x, y)) break
    }
    tag.style.transform = `translate(${Math.round(px)}px,${Math.round(py)}px) translate(-50%,-50%)`
    el.seamSvg.classList.add('is-on')
    el.seamSvg.setAttribute('width', String(w))
    el.seamSvg.setAttribute('height', String(h))
    el.seamDot.setAttribute('cx', String(Math.round(sx)))
    el.seamDot.setAttribute('cy', String(Math.round(sy)))
    el.seamLine.setAttribute('x1', String(Math.round(sx)))
    el.seamLine.setAttribute('y1', String(Math.round(sy)))
    el.seamLine.setAttribute('x2', String(Math.round(px)))
    el.seamLine.setAttribute('y2', String(Math.round(py)))
    el.seamLine.style.display = moved ? '' : 'none'
    // Give any opposing EAST <N>→A<P> comparison tag on the same crossing +5px vertical separation from WEST <N>→A<P>
    const tb = badgeEls.get(src.to)
    if (tb && tb.__shown === true && Number.isFinite(tb.__bx) && Number.isFinite(tb.__by)) {
      const rr = root.getBoundingClientRect?.()
      const pbRowEl = tb.querySelector('.pb-row')
      const rowH = pbRowEl?.offsetHeight || PB_ROW_DEFAULT_H
      const rowRect = pbRowEl?.getBoundingClientRect?.()
      const tagRect = tag.getBoundingClientRect?.()
      const targetCenterY =
        rr && tagRect && tagRect.height > 0 && Number.isFinite(tagRect.top)
          ? tagRect.top - rr.top + tagRect.height / 2
          : Math.round(py)
      const exactRowCenterY =
        rr && rowRect && rowRect.height > 0 && Number.isFinite(rowRect.top)
          ? rowRect.top - rr.top + rowRect.height / 2
          : Math.round(tb.__by) + 4 + rowH / 2
      const threats = tb.querySelectorAll('.bp-threat[data-from][data-comparing="1"]')
      for (const thEl of threats) {
        const o0 = items.get(thEl.dataset.from)
        if (o0 && Number.isFinite(o0.x) && Number.isFinite(o0.y)) {
          const side = o0.x < tb.__bx ? 'l' : 'r'
          const thW = thEl.offsetWidth || tw
          const base = computeThreatOffset({ x: tb.__bx, y: tb.__by, borderY: t?.borderY }, o0, {
            comparingPower: true,
            scale,
            side,
            rowH,
            rowCenterY: exactRowCenterY,
          })
          const horizDist = Math.abs(tb.__bx + base.tx - px)
          const stackedSameBand = horizDist < (tw + thW) / 2 + 6
          const oppositeFlank = !stackedSameBand && ((px - tb.__bx) * base.tx <= 0 || horizDist >= tw)
          const stackGap = stackedSameBand ? Math.round(th + SEAM_STACK_GAP) : Math.round(SEAM_STACK_GAP * scale)
          const aligned = oppositeFlank || stackedSameBand
            ? computeThreatOffset({ x: tb.__bx, y: tb.__by, borderY: t?.borderY }, o0, {
                comparingPower: true,
                scale,
                side,
                rowH,
                seamY: targetCenterY,
                rowCenterY: exactRowCenterY,
                stackGap,
              })
            : base
          const key = `${aligned.tx},${aligned.ty}`
          if (thEl.__tkey !== key) {
            thEl.__tkey = key
            thEl.style.setProperty('--tx', `${aligned.tx}px`)
            thEl.style.setProperty('--ty', `${aligned.ty}px`)
          }
        }
      }
    }
  }

  /* Keep the rival telegraph / SEALED reveal pill flush beneath .strip and cleanly clear of BÁNYA's fort AND [2] badge. */
  function layoutRivalPlate() {
    const rv = el.strip.querySelector('.rv')
    const stripEl = el.strip.querySelector('.strip')
    if (!rv || !stripEl) return
    const isReveal = rv.classList.contains('is-reveal')
    const rr = rootRect()
    const sr = stripEl.getBoundingClientRect?.()
    const stripLeft = sr && Number.isFinite(sr.left) && sr.width > 0 ? sr.left - rr.left : 8
    const stripW = (sr && sr.width > 0 ? sr.width : stripEl.offsetWidth) || Math.max(320, rr.w - 16)
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(root) : null
    const topH = (cs && parseFloat(cs.getPropertyValue('--top-h'))) || 76
    const stripBot = sr && Number.isFinite(sr.bottom) && sr.height > 0 ? sr.bottom - rr.top : topH - 2
    const scale = (cs && parseFloat(cs.getPropertyValue('--pb-scale'))) || 1
    const rvW = rv.offsetWidth || (isReveal ? 224 : 300)
    const rvH = rv.offsetHeight || (isReveal ? 24 : 32)
    const topBlockers = []
    let eNorthMinX = null
    let wNorthMaxX = null
    const vertSlack = isReveal ? 40 : 14
    for (const p of provinces) {
      const b = badgeEls.get(p.id)
      const it = items.get(p.id)
      if (!b || !it || b.__shown !== true || !Number.isFinite(it.x) || !Number.isFinite(it.y)) continue
      const nudge = LABEL_NUDGE[p.id]
      const bx = it.x + (nudge?.dx ? nudge.dx * scale : 0)
      let by = it.y + (nudge?.dy ? nudge.dy * scale : 0)
      if (Number.isFinite(it.maxY)) by = Math.min(by, it.maxY)
      const bh = b.offsetHeight || Math.round(40 * scale)
      if (Number.isFinite(it.boardRimPx)) by = Math.min(by, it.boardRimPx - bh - 8)
      const bw = b.offsetWidth || Math.round(56 * scale)
      const padX = p.id === 'eNorth' ? 12 : 8
      const badgeBlk = { id: p.id, x0: bx - bw / 2 - padX, x1: bx + bw / 2 + padX, y0: by - 10, y1: by + 4 + bh + 10 }
      if (badgeBlk.y0 < stripBot + rvH + vertSlack && badgeBlk.y1 > stripBot - 8) topBlockers.push(badgeBlk)
      // Also guard the northern fortification / circular garrison stand footprint (especially Bánya's fort ring).
      const fortR = p.id === 'eNorth' ? Math.round(44 * scale) : Math.round(28 * scale)
      const fortBlk = {
        id: `${p.id}:fort`,
        x0: it.x - fortR,
        x1: it.x + fortR,
        y0: it.y - Math.round(44 * scale),
        y1: it.y + Math.round(30 * scale),
      }
      if (fortBlk.y0 < stripBot + rvH + vertSlack && fortBlk.y1 > stripBot - 8) topBlockers.push(fortBlk)
      if (p.id === 'eNorth') eNorthMinX = Math.min(badgeBlk.x0, fortBlk.x0)
      if (p.id === 'wNorth') wNorthMaxX = Math.max(badgeBlk.x1, fortBlk.x1)
    }
    const minCx = stripLeft + 10 + rvW / 2
    const maxCx = stripLeft + stripW - 10 - rvW / 2
    const centerCx = clamp(stripLeft + stripW / 2, minCx, Math.max(minCx, maxCx))
    const overlapAt = (cx) => {
      const l = cx - rvW / 2
      const r = cx + rvW / 2
      let total = 0
      for (const blk of topBlockers) {
        const ov = Math.min(r, blk.x1) - Math.max(l, blk.x0)
        if (ov > 0) total += ov
      }
      return total
    }
    if (!isReveal && (!topBlockers.length || overlapAt(centerCx) === 0)) {
      if (rv.style.left) rv.style.left = ''
      return
    }
    // For SEALED reveal banners, dock left into open Danube water north of Visegrád, clear of Bánya's fort & [2] badge.
    let preferredCx = centerCx
    const cands = []
    if (isReveal) {
      const vis = items.get('visegrad')
      const maxLeftOfBanya = eNorthMinX != null ? eNorthMinX - rvW / 2 - 10 : stripLeft + stripW * 0.38
      if (wNorthMaxX != null && eNorthMinX != null) {
        const channelMid = (wNorthMaxX + eNorthMinX) / 2
        const visAim = vis && Number.isFinite(vis.x) ? vis.x + Math.round(24 * scale) : channelMid
        const minRightOfKomarom = Math.max(minCx, wNorthMaxX + rvW / 2 + 6)
        preferredCx = minRightOfKomarom <= maxLeftOfBanya ? clamp(visAim, minRightOfKomarom, maxLeftOfBanya) : channelMid
        cands.push(preferredCx, channelMid, maxLeftOfBanya)
      } else if (vis && Number.isFinite(vis.x)) {
        preferredCx = clamp(Math.min(vis.x + Math.round(24 * scale), maxLeftOfBanya), minCx, Math.max(minCx, maxCx))
        cands.push(preferredCx, maxLeftOfBanya)
      } else {
        preferredCx = clamp(Math.min(stripLeft + stripW * 0.37, maxLeftOfBanya), minCx, Math.max(minCx, maxCx))
        cands.push(preferredCx)
      }
      cands.push(stripLeft + stripW * 0.38, stripLeft + stripW * 0.34)
    }
    for (const blk of topBlockers) {
      cands.push(blk.x0 - rvW / 2 - 8)
      cands.push(blk.x1 + rvW / 2 + 8)
    }
    cands.push(stripLeft + stripW * 0.34, stripLeft + stripW * 0.66, centerCx)
    let bestCx = clamp(preferredCx, minCx, Math.max(minCx, maxCx))
    let bestOv = overlapAt(bestCx)
    let bestDist = 0
    for (const raw of cands) {
      if (!Number.isFinite(raw)) continue
      const cx = clamp(raw, minCx, Math.max(minCx, maxCx))
      const ov = overlapAt(cx)
      const dist = Math.abs(cx - preferredCx)
      if (ov < bestOv || (ov === bestOv && dist < bestDist)) {
        bestOv = ov
        bestCx = cx
        bestDist = dist
      }
    }
    rv.style.left = `${Math.round(bestCx - stripLeft)}px`
  }

  function layoutOverlays() {
    if (screen !== 'playing' || !d) return
    layoutBadges()
    layoutRivalPlate()
    layoutInspector()
    layoutSeamTag()
  }

  function setProjectedLabels(list) {
    const next = new Map()
    for (const it of Array.isArray(list) ? list : []) if (it && it.id != null) next.set(String(it.id), it)
    items = next
    if (screen === 'playing' && d) {
      // rival pill direction depends on screen positions; refresh only when something actually moved
      layoutOverlays()
    }
  }

  /* ----- kinetic ink slip: one decisive encounter, one receipt ----- */
  function clearSlip() {
    clearTimeout(slipTimer)
    slipTimer = 0
    if (!el.slip.hidden) el.slip.hidden = true
    el.slip.classList.remove('is-in', 'is-ribbon', 'is-bottom')
    el.slip.style.left = ''
    el.slip.style.top = ''
    el.slip.__html = ''
  }

  /**
   * showBattleSlip({ title, outcome, subtitle, detail, tone, ms, anchorY, bridgeRects }) shows a crisp letterpress card; null clears it at once.
   * Prefers floating placement near anchorY in an open band covering no garrison badge, fort, bridge truss, rival seal, toast, utility bar, or Skip control.
   * Falls back to a compact ribbon (docking cleanly above .bar when top bands are blocked).
   * Returns true when displayed and false when null/invalid/off-screen.
   */
  function showBattleSlip(slip) {
    if (!slip || typeof slip !== 'object' || screen !== 'playing') {
      clearSlip()
      return false
    }
    const built = formatBattleSlipHtml(slip)
    if (!built) {
      clearSlip()
      return false
    }
    const html = built.html
    const same = el.slip.__html === html && !el.slip.hidden
    el.slip.__html = html
    el.slip.innerHTML = html
    el.slip.classList.remove('is-ribbon', 'is-bottom')
    el.slip.style.visibility = 'hidden'
    el.slip.hidden = false
    const { w, h } = rootRect()
    const sw = el.slip.offsetWidth || 360
    const sh = el.slip.offsetHeight || 80
    // Measure compact ribbon dimensions while hidden so top-vs-bottom clearance is exact
    el.slip.classList.add('is-ribbon')
    const rw = el.slip.offsetWidth || Math.min(680, Math.max(260, w - 24))
    const rh = el.slip.offsetHeight || 36
    el.slip.classList.remove('is-ribbon')

    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(root) : null
    const topH = (cs && parseFloat(cs.getPropertyValue('--top-h'))) || 76
    const botH = (cs && parseFloat(cs.getPropertyValue('--bot-h'))) || 105
    const scale = (cs && parseFloat(cs.getPropertyValue('--pb-scale'))) || 1
    const rr = root.getBoundingClientRect()
    const rawRect = (n) => {
      const r = n?.getBoundingClientRect?.()
      if (!r) return null
      const rw0 = Number.isFinite(r.width) ? r.width : r.right - r.left
      const rh0 = Number.isFinite(r.height) ? r.height : r.bottom - r.top
      if (!(rw0 > 0 || rh0 > 0)) return null
      return { x0: r.left - rr.left, x1: r.right - rr.left, y0: r.top - rr.top, y1: r.bottom - rr.top }
    }
    const padRect = (n, px = 8, py = 6) => {
      const r = rawRect(n)
      if (!r) return null
      return { x0: r.x0 - px, x1: r.x1 + px, y0: r.y0 - py, y1: r.y1 + py }
    }

    const blockers = []
    const seenNameEls = new Set()
    for (const [id, b] of badgeEls) {
      if (b.__shown !== true) continue
      const r = padRect(b, 8, 6)
      if (r) {
        blockers.push({ ...r, y1: Math.max(r.y1, (items.get(id)?.y ?? 0) + 4 + (b.offsetHeight || 36) + 6) })
      }
      const nameEl = b.querySelector?.('.pb-name')
      if (nameEl) {
        seenNameEls.add(nameEl)
        const nr = padRect(nameEl, 10, 10)
        if (nr) blockers.push(nr)
      }
    }
    // Explicitly guard every visible .pb-name (+10px safety pad) so Battle Slip never slices across a province label
    for (const nameEl of root.querySelectorAll?.('.pb-name') || []) {
      if (seenNameEls.has(nameEl)) continue
      const parent = nameEl.closest?.('.pbadge')
      if (parent && (parent.__shown === false || parent.style?.display === 'none')) continue
      const nr = padRect(nameEl, 10, 10)
      if (nr) blockers.push(nr)
    }
    // Guard Bánya (eNorth) fort/stand and Komárom star fort (wNorth padded north by 48 * scale)
    const eNorth = items.get('eNorth')
    if (eNorth && eNorth.visible !== false && Number.isFinite(eNorth.x) && Number.isFinite(eNorth.y)) {
      blockers.push({
        x0: eNorth.x - Math.round(52 * scale),
        x1: eNorth.x + Math.round(52 * scale),
        y0: eNorth.y - Math.round(52 * scale),
        y1: eNorth.y + Math.round(44 * scale),
      })
    }
    const wNorth = items.get('wNorth')
    if (wNorth && wNorth.visible !== false && Number.isFinite(wNorth.x) && Number.isFinite(wNorth.y)) {
      blockers.push({
        x0: wNorth.x - Math.round(56 * scale),
        x1: wNorth.x + Math.round(56 * scale),
        y0: wNorth.y - Math.round(48 * scale),
        y1: wNorth.y + Math.round(36 * scale),
      })
    }
    // Guard projected bridge rects (+10px pad); if caller omitted bridgeRects, infer Gorge Viaduct band from Visegrád ↔ Nagymaros
    const bridgeRects = Array.isArray(slip.bridgeRects) ? slip.bridgeRects : []
    let addedBridge = false
    for (const br of bridgeRects) {
      if (!br || typeof br !== 'object') continue
      let box = null
      if (Number.isFinite(br.x0) && Number.isFinite(br.x1) && Number.isFinite(br.y0) && Number.isFinite(br.y1)) {
        box = { x0: br.x0 - 10, x1: br.x1 + 10, y0: br.y0 - 10, y1: br.y1 + 10 }
      } else if (Number.isFinite(br.left) && Number.isFinite(br.right) && Number.isFinite(br.top) && Number.isFinite(br.bottom)) {
        box = { x0: br.left - rr.left - 10, x1: br.right - rr.left + 10, y0: br.top - rr.top - 10, y1: br.bottom - rr.top + 10 }
      } else if (Number.isFinite(br.x) && Number.isFinite(br.y) && Number.isFinite(br.width) && Number.isFinite(br.height)) {
        box = { x0: br.x - 10, x1: br.x + br.width + 10, y0: br.y - 10, y1: br.y + br.height + 10 }
      }
      if (box && box.x1 > box.x0 && box.y1 > box.y0) {
        blockers.push(box)
        addedBridge = true
      }
    }
    if (!addedBridge) {
      const vis = items.get('visegrad')
      const nag = items.get('nagymaros')
      if (vis && nag && vis.visible !== false && nag.visible !== false && Number.isFinite(vis.x) && Number.isFinite(nag.x)) {
        const bx0 = Math.min(vis.x, nag.x) + Math.round(24 * scale)
        const bx1 = Math.max(vis.x, nag.x) - Math.round(24 * scale)
        const midY = (vis.y + nag.y) / 2
        if (bx1 > bx0) {
          blockers.push({ x0: bx0, x1: bx1, y0: midY - Math.round(28 * scale), y1: midY + Math.round(18 * scale) })
        }
      }
    }
    if (!el.insp.hidden) {
      const ir = padRect(el.insp, 8, 6)
      if (ir) blockers.push(ir)
    }
    const utilsEl = root.querySelector('.utils')
    if (utilsEl) {
      const ur = padRect(utilsEl, 8, 8)
      if (ur) blockers.push(ur)
    }
    for (const toastEl of el.toasts?.children || []) {
      const tr = padRect(toastEl, 8, 10)
      if (tr) blockers.push(tr)
    }
    const stripEl = root.querySelector('.strip')
    const plate = root.querySelector('.rv')
    const barEl = root.querySelector('.bar')
    const deckEl = barEl || root.querySelector('.deck')
    // +12px top buffer below .rv (covering .slip-card's 7px brass outer ring so it NEVER touches E SEALED)
    let floor = topH + 12
    if (stripEl) {
      const sr = rawRect(stripEl)
      if (sr && sr.y1 > sr.y0) floor = Math.max(floor, sr.y1 + 12)
    }
    if (plate) {
      const pr = rawRect(plate)
      if (pr && pr.y1 > pr.y0) {
        floor = Math.max(floor, pr.y1 + 12)
        blockers.push({ x0: pr.x0 - 8, x1: pr.x1 + 8, y0: pr.y0 - 6, y1: pr.y1 + 12 })
      }
    }
    if (!el.ribbon.hidden) {
      const rbr = rawRect(el.ribbon)
      if (rbr && rbr.y1 > rbr.y0) floor = Math.max(floor, rbr.y1 + 12)
    }
    let ceil = h - botH - 12
    if (deckEl) {
      const dr = rawRect(deckEl)
      if (dr && dr.y1 > dr.y0 && dr.y0 > floor) {
        ceil = barEl ? Math.min(h - 12, dr.y0 - 12) : Math.min(ceil, dr.y0 - 12)
      }
    }
    const anchorY = Number.isFinite(slip.anchorY) ? slip.anchorY : null
    const placement = chooseBattleSlipPlacement({ w, h, sw, sh, rw, rh, floor, ceil, anchorY, blockers })
    if (placement.mode === 'ribbon') {
      el.slip.classList.add('is-ribbon')
      el.slip.classList.toggle('is-bottom', placement.dock === 'bottom')
      el.slip.style.left = ''
      el.slip.style.top = `${Math.round(placement.y)}px`
    } else {
      el.slip.style.left = `${Math.round(placement.x)}px`
      el.slip.style.top = `${Math.round(placement.y)}px`
    }
    el.slip.style.visibility = ''
    if (!same) {
      el.slip.classList.remove('is-in')
      void el.slip.offsetWidth // restart the drop-in
    }
    el.slip.classList.add('is-in')
    clearTimeout(slipTimer)
    const ms = Number.isFinite(slip.ms) ? clamp(slip.ms, 300, 6000) : 4000 // safety net: dispatch normally clears it with null
    slipTimer = setTimeout(clearSlip, ms)
    return true
  }

  /* ----- visceral war feedback: screen-edge vignette pulse, world punch-stamps & deck recoil ----- */
  const PULSE_DURATIONS = {
    impact: 460,
    'capture-west': 580,
    'capture-east': 580,
    dark: 620,
    hearth: 560,
    freeze: 640,
  }
  const CALLOUT_TONES = new Set(['assault', 'loss', 'west', 'east', 'neutral', 'cut', 'hearth', 'dark'])

  function reducedMotion() {
    try {
      return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    } catch {
      return false
    }
  }

  function clearScreenPulse() {
    clearTimeout(pulseTimer)
    pulseTimer = 0
    if (el.pulse) {
      el.pulse.className = 'screen-pulse'
    }
  }

  function triggerScreenPulse(tone) {
    if (!tone || !PULSE_DURATIONS[tone] || screen !== 'playing' || reducedMotion()) {
      clearScreenPulse()
      return
    }
    clearTimeout(pulseTimer)
    el.pulse.className = 'screen-pulse'
    void el.pulse.offsetWidth
    el.pulse.className = `screen-pulse is-on tone-${tone}`
    pulseTimer = setTimeout(clearScreenPulse, PULSE_DURATIONS[tone])
  }

  function clearWorldCallouts() {
    calloutTimers.forEach((t) => clearTimeout(t))
    calloutTimers.clear()
    if (el.callouts) el.callouts.innerHTML = ''
  }

  function spawnWorldCallout(x, y, text, tone = 'neutral') {
    if (x == null || !el.callouts) {
      clearWorldCallouts()
      return
    }
    if (screen !== 'playing') return
    const msg = String(text ?? '').trim()
    if (!msg || !Number.isFinite(x) || !Number.isFinite(y)) return
    const { w, h } = rootRect()
    const safeX = clamp(Math.round(x), 64, Math.max(64, w - 64))
    const safeY = clamp(Math.round(y), 86, Math.max(86, h - 116))
    const cleanTone = CALLOUT_TONES.has(tone) ? tone : 'neutral'
    const formatted = formatWorldCalloutText(msg, cleanTone)
    if (!formatted) return
    const tilt = ((calloutSeq++ % 2 === 0 ? -1 : 1) * (1.8 + (calloutSeq % 3) * 0.55)).toFixed(2)
    const node = document.createElement('div')
    node.className = `wcallout tone-${cleanTone}`
    node.style.left = `${safeX}px`
    node.style.top = `${safeY}px`
    node.style.setProperty('--tilt', `${tilt}deg`)
    node.textContent = formatted
    el.callouts.appendChild(node)
    while (el.callouts.children.length > 8) el.callouts.firstElementChild.remove()
    const timer = setTimeout(() => {
      calloutTimers.delete(timer)
      node.remove()
    }, 1350)
    calloutTimers.add(timer)
  }

  /* ----- diegetic 1887 cinematic beat plate (paired with Pod W8-A in main.js) ----- */
  function clearCinematicBeat() {
    clearTimeout(beatTimer)
    beatTimer = 0
    if (!el.cbeat) return
    el.cbeat.classList.remove('is-in')
    if (!el.cbeat.hidden) el.cbeat.hidden = true
    el.cbeat.__html = ''
    el.cbeat.innerHTML = ''
  }

  function showCinematicBeat(beat) {
    if (!beat || typeof beat !== 'object' || screen !== 'playing' || !el.cbeat) {
      clearCinematicBeat()
      return false
    }
    const built = formatCinematicBeatHtml(beat)
    if (!built) {
      clearCinematicBeat()
      return false
    }
    clearTimeout(beatTimer)
    beatTimer = 0
    const same = el.cbeat.__html === built.html && !el.cbeat.hidden
    el.cbeat.__html = built.html
    el.cbeat.innerHTML = built.html
    el.cbeat.hidden = false
    if (!same) {
      el.cbeat.classList.remove('is-in')
      if (!reducedMotion()) void el.cbeat.offsetWidth
    }
    el.cbeat.classList.add('is-in')
    if (Number.isFinite(beat.ms) && beat.ms > 0) {
      beatTimer = setTimeout(clearCinematicBeat, clamp(beat.ms, 300, 12000))
    }
    return true
  }

  function clearDeckRecoil() {
    clearTimeout(recoilTimer)
    recoilTimer = 0
    if (!el.deck) return
    el.deck.classList.remove('is-recoil', 'is-recoil-dispatch', 'is-recoil-queue', 'is-recoil-undo')
    el.deck.querySelectorAll('.slot.is-just-booked').forEach((n) => n.classList.remove('is-just-booked'))
  }

  function triggerDeckRecoil(kind = 'dispatch') {
    if (kind === null || kind === false || !el.deck || screen !== 'playing' || reducedMotion()) {
      clearDeckRecoil()
      return
    }
    const mode = kind === 'queue' || kind === 'undo' || kind === 'dispatch' ? kind : 'dispatch'
    const now = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()
    if (recoilTimer && mode === lastRecoilKind && now - lastRecoilAt < 45) return
    clearDeckRecoil()
    lastRecoilKind = mode
    lastRecoilAt = now
    void el.deck.offsetWidth
    if (mode === 'queue') {
      el.deck.classList.add('is-recoil-queue')
      const slots = el.deck.querySelectorAll('.slot.qchip')
      const newest = slots.length ? slots[slots.length - 1] : null
      if (newest) {
        void newest.offsetWidth
        newest.classList.add('is-just-booked')
      }
      recoilTimer = setTimeout(clearDeckRecoil, 180)
      return
    }
    if (mode === 'undo') {
      el.deck.classList.add('is-recoil-undo')
      recoilTimer = setTimeout(clearDeckRecoil, 160)
      return
    }
    el.deck.classList.add('is-recoil', 'is-recoil-dispatch')
    recoilTimer = setTimeout(clearDeckRecoil, 220)
  }

  /* ----- 1887 Brass-Bezel Vignette Cinema Plate (frozen W10 cross-pod contract) ----- */
  const VIG_TONES = new Set(['war', 'hunger', 'freeze'])

  function finishVignette({ notify = true } = {}) {
    const cb = vigDone
    const shouldNotify = notify && !vigDoneFired && typeof cb === 'function'
    vigDone = null
    vigDoneFired = true
    vigOpen = false
    vigSeq++
    clearTimeout(vigTimer)
    vigTimer = 0
    if (el.vigScreen) {
      const v = el.vigScreen.querySelector('video')
      if (v) {
        try {
          v.pause()
          v.removeAttribute('src')
          v.load()
        } catch {
          // Detached or unsupported media element.
        }
      }
      el.vigScreen.replaceChildren()
    }
    if (el.vigMeta) {
      el.vigMeta.replaceChildren()
      el.vigMeta.hidden = false
    }
    if (el.vig) {
      el.vig.classList.remove('is-in', 'tone-war', 'tone-hunger', 'tone-freeze')
      delete el.vig.dataset.vigId
      el.vig.hidden = true
    }
    if (shouldNotify) {
      try {
        cb()
      } catch (err) {
        console.error('[ui] vignette onDone failed', err)
      }
    }
  }

  function clearVignette() {
    finishVignette({ notify: true })
  }

  function showVignette({ id = '', src = '', kicker = '', headline = '', subline = '', dur = 3.4, tone = 'war', onDone } = {}) {
    if (destroyed || reducedMotion() || !el.vig || !el.vigScreen || !el.vigMeta) return false
    finishVignette({ notify: false })
    vigOpen = true
    vigDone = typeof onDone === 'function' ? onDone : null
    vigDoneFired = false
    const token = ++vigSeq
    const cleanTone = VIG_TONES.has(tone) ? tone : 'war'
    el.vig.dataset.vigId = String(id ?? '')
    el.vig.classList.remove('tone-war', 'tone-hunger', 'tone-freeze', 'is-in')
    el.vig.classList.add(`tone-${cleanTone}`)
    el.vig.setAttribute('aria-label', [kicker, headline].filter(Boolean).join(' — ') || 'Field dispatch film plate')

    const kText = String(kicker ?? '')
    const hText = String(headline ?? '')
    const sText = String(subline ?? '')
    el.vigMeta.innerHTML = `${kText ? `<span class="vig-k">${esc(kText)}</span>` : ''}${hText ? `<b class="vig-h">${esc(hText)}</b>` : ''}${sText ? `<span class="vig-s">${esc(sText)}</span>` : ''}`
    el.vigMeta.hidden = !(kText || hText || sText)

    const showBroadsheet = () => {
      if (!vigOpen || token !== vigSeq) return
      const v = el.vigScreen.querySelector('video')
      if (v) {
        try {
          v.pause()
          v.removeAttribute('src')
          v.load()
        } catch {
          // ignore
        }
      }
      el.vigMeta.hidden = true
      el.vigScreen.innerHTML = `<div class="vig-broadsheet" role="status"><span class="vig-bs-rule" aria-hidden="true"></span>${kText ? `<span class="vig-bs-k">${esc(kText)}</span>` : ''}<span class="vig-bs-orn" aria-hidden="true"><i></i></span>${hText ? `<b class="vig-bs-h">${esc(hText)}</b>` : ''}<span class="vig-bs-orn" aria-hidden="true"><i></i></span>${sText ? `<span class="vig-bs-s">${esc(sText)}</span>` : ''}</div>`
    }

    const durSec = Number.isFinite(Number(dur)) && Number(dur) > 0 ? Number(dur) : 3.4
    const ms = clamp(Math.round(durSec * 1000), 300, 30000)
    vigTimer = setTimeout(() => {
      if (token === vigSeq) finishVignette({ notify: true })
    }, ms)

    if (src) {
      const v = document.createElement('video')
      v.className = 'vig-video'
      v.autoplay = true
      v.muted = true
      v.playsInline = true
      v.setAttribute('autoplay', '')
      v.setAttribute('muted', '')
      v.setAttribute('playsinline', '')
      v.preload = 'auto'
      v.addEventListener('ended', () => {
        if (token === vigSeq) finishVignette({ notify: true })
      }, { once: true })
      v.addEventListener('error', showBroadsheet, { once: true })
      v.src = String(src)
      el.vigScreen.replaceChildren(v)
      try {
        v.play?.()?.catch?.(() => {})
      } catch {
        // autoplay rejected: timer still guarantees completion
      }
    } else {
      showBroadsheet()
    }

    el.vig.hidden = false
    void el.vig.offsetWidth
    el.vig.classList.add('is-in')
    return true
  }

  /* ----- G1 pre-Title overture overlay (letterbox, brass story plates, crest) ----- */
  function overtureCardHtml(beat) {
    if (!beat || typeof beat !== 'object') return ''
    if (beat.crest) {
      return `<div class="ovt-crest"><span class="ovt-crest-rule" aria-hidden="true"></span><h2 class="ovt-mast"><span>BREAD</span> <span class="amp">&amp; IRON</span></h2><p class="ovt-crest-sub">${esc(beat.kicker || '')}</p></div>`
    }
    return `<div class="ovt-plate"><span class="ovt-plate-rule" aria-hidden="true"></span><span class="ovt-k">${esc(beat.kicker || '')}</span><strong class="ovt-t">${esc(beat.title || '')}</strong><span class="ovt-d">${esc(beat.detail || '')}</span></div>`
  }

  function clearOverture() {
    clearTimeout(ovtTimer)
    ovtTimer = 0
    root.classList.remove('is-overture', 'is-ovt-dissolve')
    el.ovt.classList.remove('has-ovt-vid')
    pauseAndResetVideo(el.ovtVid)
    el.ovt.hidden = true
    el.ovtCard.innerHTML = ''
    el.ovtCard.__html = ''
    el.ovtCard.classList.remove('is-in', 'is-crest')
  }

  /** phase: 'play' (show beat) | 'dissolve' (0.45 s cross-fade to Title) | 'off' (Title restored; optional dissolve). */
  function setOverture({ phase = 'off', beat = null, dissolve = false, focusStart = false } = {}) {
    if (phase === 'play') {
      clearTimeout(ovtTimer)
      ovtTimer = 0
      closeTrailer({ restoreFocus: false })
      if (helpOpen) {
        if (has('onToggleHelp')) call('onToggleHelp')
        else showHelp(false)
      }
      root.classList.remove('is-ovt-dissolve')
      root.classList.add('is-overture')
      el.ovt.hidden = false
      syncTitleFx()
      if (beat) {
        const html = overtureCardHtml(beat)
        if (html !== el.ovtCard.__html) {
          el.ovtCard.__html = html
          el.ovtCard.innerHTML = html
          el.ovtCard.classList.toggle('is-crest', Boolean(beat.crest))
          el.ovtCard.classList.remove('is-in')
          void el.ovtCard.offsetWidth
          el.ovtCard.classList.add('is-in')
        }
      }
      return true
    }
    if (phase === 'dissolve') {
      if (!el.ovt.hidden) root.classList.add('is-ovt-dissolve')
      syncTitleFx()
      return true
    }
    // off
    root.classList.remove('is-overture')
    if (dissolve && !el.ovt.hidden && !reducedMotion()) {
      root.classList.add('is-ovt-dissolve')
      clearTimeout(ovtTimer)
      ovtTimer = setTimeout(clearOverture, 460)
    } else {
      clearOverture()
    }
    syncTitleFx()
    if (focusStart && screen === 'title') root.querySelector('.t-cta')?.focus({ preventScroll: true })
    return true
  }

  /* ----- G1 Watch Trailer theater (custom 1887 engraved-brass transport bar) ----- */
  const TRAILER_FALLBACK = 'Official trailer reel is being mastered in the press room\u00a0\u2014 Replay Intro previews the live 3D Danube opening.'

  function fmtMediaTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00'
    const s = Math.floor(sec)
    const m = Math.floor(s / 60)
    const r = s % 60
    return `${m}:${String(r).padStart(2, '0')}`
  }

  function syncTrailerControls() {
    const v = trailerVideo
    if (!v || !el.trlBar || el.trlBar.hidden) return
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0
    const cur = Number.isFinite(v.currentTime) && v.currentTime >= 0 ? v.currentTime : 0
    const pct = dur > 0 ? clamp((cur / dur) * 100, 0, 100) : 0
    if (el.trlFill) el.trlFill.style.width = `${pct.toFixed(2)}%`
    if (el.trlKnob) el.trlKnob.style.left = `${pct.toFixed(2)}%`
    if (el.trlRail) {
      el.trlRail.setAttribute('aria-valuenow', String(Math.round(pct)))
      el.trlRail.setAttribute('aria-valuetext', `${fmtMediaTime(cur)} of ${fmtMediaTime(dur)}`)
    }
    if (el.trlTime) el.trlTime.textContent = `${fmtMediaTime(cur)} / ${fmtMediaTime(dur)}`
    if (el.trlPlay) {
      const paused = v.paused || v.ended
      setHTML(el.trlPlay, ic(paused ? 'play' : 'pause'))
      el.trlPlay.setAttribute('aria-label', paused ? 'Play trailer' : 'Pause trailer')
      el.trlPlay.classList.toggle('is-paused', paused)
    }
    if (el.trlMute) {
      const muted = Boolean(v.muted || v.volume === 0)
      setHTML(el.trlMute, ic(muted ? 'mute' : 'sound'))
      el.trlMute.setAttribute('aria-label', muted ? 'Unmute trailer' : 'Mute trailer')
      el.trlMute.classList.toggle('is-muted', muted)
    }
  }

  function toggleTrailerPlay() {
    const v = trailerVideo
    if (!v) return
    try {
      if (v.paused || v.ended) {
        if (v.ended) v.currentTime = 0
        v.play()?.catch?.(() => {})
      } else {
        v.pause()
      }
    } catch {
      // ignore unsupported media state
    }
    syncTrailerControls()
  }

  function toggleTrailerMute() {
    const v = trailerVideo
    if (!v) return
    v.muted = !v.muted
    syncTrailerControls()
  }

  function toggleTrailerFullscreen() {
    const target = el.trlScreen || trailerVideo
    if (!target) return
    try {
      if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {})
      else if (typeof target.requestFullscreen === 'function') target.requestFullscreen()?.catch?.(() => {})
      else if (trailerVideo && typeof trailerVideo.webkitEnterFullscreen === 'function') trailerVideo.webkitEnterFullscreen()
    } catch {
      // fullscreen unsupported in headless/sandbox
    }
  }

  function seekTrailerRatio(ratio) {
    const v = trailerVideo
    if (!v) return
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0
    if (dur <= 0) return
    try {
      v.currentTime = clamp(ratio, 0, 1) * dur
    } catch {
      // ignore seek error before metadata
    }
    syncTrailerControls()
  }

  function seekTrailerFromPointer(ev) {
    if (!el.trlRail) return
    const r = el.trlRail.getBoundingClientRect()
    if (r.width <= 0) return
    seekTrailerRatio((ev.clientX - r.left) / r.width)
  }

  function showTrailerFallback() {
    if (!trailerOpen) return
    trailerVideo = null
    if (el.trlBar) el.trlBar.hidden = true
    el.trlScreen.innerHTML = `<div class="trl-fallback" role="status"><p>${esc(TRAILER_FALLBACK)}</p><button type="button" class="trl-intro" data-act="trailer-intro" data-fk="trl-intro">${ic('replay')}<span>Replay Intro</span></button></div>`
    el.trlScreen.querySelector('.trl-intro')?.focus({ preventScroll: true })
  }

  function openTrailer() {
    if (trailerOpen || screen !== 'title' || root.classList.contains('is-overture')) return false
    trailerOpen = true
    trailerReturnFocus = document.activeElement
    const v = document.createElement('video')
    v.className = 'trl-video'
    v.controls = false
    v.playsInline = true
    v.setAttribute('playsinline', '')
    v.preload = 'metadata'
    v.poster = './art/title_bg_poster.jpg'
    v.addEventListener('error', showTrailerFallback, { once: true })
    v.addEventListener('click', toggleTrailerPlay)
    for (const evName of ['loadedmetadata', 'durationchange', 'timeupdate', 'play', 'pause', 'ended', 'volumechange']) {
      v.addEventListener(evName, syncTrailerControls)
    }
    v.src = './video/trailer.mp4'
    trailerVideo = v
    el.trlScreen.replaceChildren(v)
    if (el.trlBar) el.trlBar.hidden = false
    el.trl.hidden = false
    syncTrailerControls()
    syncTitleFx()
    v.play()?.catch?.(() => {})
    call('onTrailer', true)
    el.trlCard.querySelector('.trl-x')?.focus({ preventScroll: true })
    return true
  }

  function closeTrailer({ restoreFocus = true } = {}) {
    if (!trailerOpen) return false
    trailerOpen = false
    trailerDragging = false
    const v = trailerVideo || el.trlScreen.querySelector('video')
    trailerVideo = null
    if (v) {
      try {
        v.pause()
        v.removeAttribute('src')
        v.load()
      } catch {
        // Detached or unsupported media element: removal below still stops playback.
      }
    }
    el.trlScreen.replaceChildren()
    if (el.trlBar) el.trlBar.hidden = true
    el.trl.hidden = true
    syncTitleFx()
    call('onTrailer', false)
    const back = trailerReturnFocus
    trailerReturnFocus = null
    if (restoreFocus && back?.isConnected && screen === 'title') back.focus?.({ preventScroll: true })
    return true
  }

  function playOvertureFromUi() {
    const started = call('onPlayOverture')
    if (started === false && reducedMotion()) showToast('The intro glide rests while Reduce Motion is on.', 'info')
  }

  /* ----- help ----- */
  function refreshHelp() {
    setHTML(el.helpCard, helpHtml(vm))
  }
  function showHelp(v) {
    helpOpen = Boolean(v)
    if (helpOpen) refreshHelp()
    el.help.hidden = !helpOpen
    if (helpOpen) el.helpCard.querySelector('[data-fk="help-x"]')?.focus({ preventScroll: true })
  }

  /* ----- toasts ----- */
  function showToast(text, kind = 'info') {
    if (!text) return
    const t = document.createElement('div')
    t.className = `toast k-${slug(kind) || 'info'}`
    t.textContent = String(text)
    el.toasts.appendChild(t)
    while (el.toasts.children.length > 3) el.toasts.firstElementChild.remove()
    const timer = setTimeout(() => {
      toastTimers.delete(timer)
      t.classList.add('out')
      const rm = setTimeout(() => {
        toastTimers.delete(rm)
        t.remove()
      }, 400)
      toastTimers.add(rm)
    }, 3200)
    toastTimers.add(timer)
  }

  /* ----- screens ----- */
  function setScreen(mode) {
    if (mode !== 'title' && mode !== 'playing' && mode !== 'gazette') return
    if (mode !== 'title') closeTrailer({ restoreFocus: false })
    screen = mode
    root.dataset.screen = mode
    restartOpen = false
    rivalOpen = false
    lastRenderedTurn = null
    if (mode !== 'playing') {
      finishVignette({ notify: false })
      clearSlip()
      clearCinematicBeat()
      clearScreenPulse()
      clearWorldCallouts()
      clearDeckRecoil()
      root.classList.remove('is-intro')
      prevDraftTurn = null
      prevDraftLen = 0
      sendHover(null)
      stage = { key: '', n: null, kind: 'march', want: null }
      model = null
      hoverChokeId = null
      stagedKey = ''
      lastInspProvId = null
      el.seamTag.hidden = true
      el.seamSvg.classList.remove('is-on')
    }
    if (mode === 'title') renderTitle()
    if (mode === 'playing') renderHud()
    if (mode === 'gazette') renderGazette()
    syncTitleFx()
  }

  function renderGazette() {
    setHTMLKeep(el.gazette, gazetteHtml(vm, selDoctrine, doctrines))
    const img = el.gazette.querySelector('.gz-fig img')
    if (img && !img.__bound) {
      img.__bound = true
      img.addEventListener('error', () => {
        img.style.display = 'none'
      })
    }
  }

  function render(v) {
    if (!v) return
    vm = v
    if ('hoverOrder' in v) lastHoverKey = orderKey(v.hoverOrder || null)
    if (v.doctrines) doctrines = normDoctrines(v.doctrines)
    if (v.doctrine && v.doctrine !== lastVmDoctrine) {
      lastVmDoctrine = v.doctrine
      selDoctrine = v.doctrine
    }
    if (typeof v.showHelp === 'boolean' && v.showHelp !== lastVmHelp) {
      lastVmHelp = v.showHelp
      showHelp(v.showHelp)
    } else if (helpOpen) refreshHelp()
    try {
      if (screen === 'title') renderTitle()
      else if (screen === 'playing') renderHud()
      else if (screen === 'gazette') renderGazette()
    } catch (err) {
      console.error('[ui] render failed', err)
    }
  }

  /* ----- events ----- */
  function stageOrder() {
    return model?.staged || null
  }

  function onClick(ev) {
    const t = ev.target.closest?.('[data-act]')
    if (!t || !root.contains(t)) return
    if (t.disabled || t.getAttribute('aria-disabled') === 'true') {
      if (t.dataset.act === 'act') {
        const o = reg[Number(t.dataset.ak)]
        if (o && d) {
          const desc = describeOrder(d.st, 'west', o, d.draft)
          if (!desc.ok && desc.reason) showToast(desc.reason, 'warn')
        }
      }
      return
    }
    const act = t.dataset.act
    switch (act) {
      case 'start':
        call('onStart', { doctrine: selDoctrine, seed: parseSeedText(el.seedIn.value) })
        break
      case 'trailer':
        openTrailer()
        break
      case 'trailer-close':
        closeTrailer()
        break
      case 'trl-play':
        toggleTrailerPlay()
        break
      case 'trl-mute':
        toggleTrailerMute()
        break
      case 'trl-fs':
        toggleTrailerFullscreen()
        break
      case 'overture':
        playOvertureFromUi()
        break
      case 'trailer-intro':
        closeTrailer({ restoreFocus: false })
        playOvertureFromUi()
        break
      case 'doctrine':
      case 'g-doctrine':
        selDoctrine = t.dataset.id
        if (screen === 'title') renderTitle()
        else renderGazette()
        call('onDoctrineChange', selDoctrine)
        break
      case 'seed-toggle':
        seedOpen = !seedOpen
        updateSeedUi()
        if (seedOpen) el.seedIn.focus()
        break
      case 'seed-random':
        seedTouched = true
        el.seedIn.value = String(Math.floor(Math.random() * 900000) + 100)
        updateSeedUi()
        break
      case 'sel':
        call('onSelect', t.dataset.id)
        break
      case 'sel-clear': {
        const restoreId = lastInspProvId || d?.sel || model?.focus || null
        const hadFocusInside = Boolean(el.insp?.contains?.(document.activeElement))
        stage = { key: '', n: null, kind: 'march', want: null }
        call('onSelect', null)
        if (hadFocusInside) focusProvinceBadge(restoreId)
        break
      }
      case 'open': {
        const to = t.dataset.id
        stage = { key: '', n: null, kind: 'march', want: { to, kind: t.dataset.kind || 'march' } }
        call('onSelect', to)
        break
      }
      case 'origin': {
        // explicit "Select as origin": clear, then pick the friendly province
        stage = { key: '', n: null, kind: 'march', want: null }
        if (has('onSelectOrigin')) call('onSelectOrigin', t.dataset.id)
        else {
          call('onSelect', null)
          call('onSelect', t.dataset.id)
        }
        break
      }
      case 'kind':
        if (model && (model.mode === 'compare')) {
          stage = { ...stage, kind: t.dataset.kind === 'assault' ? 'assault' : 'march' }
          renderHud()
        }
        break
      case 'step':
        if (model && (model.mode === 'compare' || model.mode === 'reinforce')) {
          stage = { ...stage, n: (stage.n ?? 1) + Number(t.dataset.d) }
          renderHud()
        }
        break
      case 'queue-stage': {
        const o = stageOrder()
        if (o) {
          call('onQueue', o)
          stage = { key: '', n: null, kind: 'march', want: null }
        }
        break
      }
      case 'act': {
        const o = reg[Number(t.dataset.ak)]
        if (!o || !d) break
        const qi = d.draft.findIndex((x) => sameTarget(x, o))
        if (qi >= 0) call('onRemoveDraftAt', qi)
        else call('onQueue', o)
        break
      }
      case 'remove':
        call('onRemoveDraftAt', Number(t.dataset.idx))
        break
      case 'clear':
        call('onClearDraft')
        break
      case 'dispatch':
        call('onDispatch')
        break
      case 'pass':
        call('onPass')
        break
      case 'skip':
        call('onSkipAnim')
        break
      case 'dismiss':
        dismissedTurn = homeSentences(d?.st || vm?.state || {})?.turn ?? null
        call('onDismissDispatch')
        if (d) setHTMLKeep(el.deck, deckHtml(d, dismissedTurn))
        break
      case 'mute':
        call('onToggleMute')
        break
      case 'music':
        call('onToggleMusic')
        break
      case 'cam':
        call('onResetCamera')
        break
      case 'help':
      case 'helpclose':
        if (act === 'helpclose' && !helpOpen) break
        if (has('onToggleHelp')) call('onToggleHelp')
        else showHelp(!helpOpen)
        break
      case 'rival-pop':
        rivalOpen = !rivalOpen
        if (d) {
          setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
          layoutRivalPlate()
        }
        break
      case 'rival-close':
        rivalOpen = false
        if (d) {
          setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
          layoutRivalPlate()
        }
        break
      case 'restart-menu':
        restartOpen = !restartOpen
        if (d) {
          setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
          layoutRivalPlate()
        }
        break
      case 'restart-cancel':
        restartOpen = false
        if (d) {
          setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
          layoutRivalPlate()
        }
        break
      case 'restart-same':
      case 'restart-new':
        restartOpen = false
        if (d) {
          setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
          layoutRivalPlate()
        }
        call('onRestart', { sameSeed: act === 'restart-same', doctrine: selDoctrine })
        break
      case 'g-rematch':
        call('onRestart', { sameSeed: false, doctrine: selDoctrine })
        break
      case 'g-replay':
        call('onRestart', { sameSeed: true, doctrine: selDoctrine })
        break
      case 'g-title':
        setScreen('title')
        call('onTitle')
        break
      default:
    }
  }

  const HOVER_SEL = '[data-ak], [data-hover-bread="1"], .tgt-h[data-id]'
  function hoverOrderOf(target) {
    const bCue = target?.closest?.('[data-hover-bread="1"]')
    if (bCue && root.contains(bCue)) return { type: 'bread' }
    const n = target?.closest?.('[data-ak]')
    if (!n || !root.contains(n)) return undefined
    return reg[Number(n.dataset.ak)] || null
  }
  function hoverChokeOf(target) {
    const tBtn = target?.closest?.('.tgt-h[data-id]')
    if (tBtn && root.contains(tBtn)) return tBtn.dataset.id || null
    const n = target?.closest?.('[data-ak]')
    if (n && root.contains(n)) {
      const o = reg[Number(n.dataset.ak)]
      if (o && isMoveOrder(o) && o.to) return o.to
    }
    return null
  }
  function setHoverChoke(nextId) {
    const clean = nextId || null
    if (clean === hoverChokeId) return
    hoverChokeId = clean
    if (screen === 'playing' && d) renderBadges()
  }
  function onOver(ev) {
    const o = hoverOrderOf(ev.target)
    if (o) sendHover(o)
    setHoverChoke(hoverChokeOf(ev.target))
  }
  function onOut(ev) {
    const from = ev.target?.closest?.(HOVER_SEL)
    if (!from) return
    const to = ev.relatedTarget?.closest?.(HOVER_SEL)
    if (to === from) return
    setHoverChoke(to ? hoverChokeOf(to) : null)
    restoreHover()
  }
  function onEnterCapture(ev) {
    const o = hoverOrderOf(ev.target)
    if (o) sendHover(o)
    const ch = hoverChokeOf(ev.target)
    if (ch) setHoverChoke(ch)
  }
  function onLeaveCapture(ev) {
    const t = ev.target
    if (!t || !t.matches?.(HOVER_SEL)) return
    const to = ev.relatedTarget?.closest?.(HOVER_SEL)
    if (to === t) return
    setHoverChoke(to ? hoverChokeOf(to) : null)
    restoreHover()
  }

  function onDocPointer(ev) {
    const inside = (sel) => ev.target.closest?.(sel)
    let dirty = false
    if (restartOpen && !inside('.util-wrap')) {
      restartOpen = false
      dirty = true
    }
    if (rivalOpen && !inside('.rv')) {
      rivalOpen = false
      dirty = true
    }
    if (dirty && d && screen === 'playing') {
      setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
      layoutRivalPlate()
    }
  }

  function onKey(ev) {
    if (vigOpen && (ev.key === 'Escape' || ev.key === ' ' || ev.key === 'Enter')) {
      ev.preventDefault()
      ev.stopPropagation()
      finishVignette({ notify: true })
      return
    }
    if (trailerOpen) {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        ev.stopPropagation()
        closeTrailer()
        return
      }
      if (ev.key === ' ' && trailerVideo && !ev.defaultPrevented) {
        const tg = ev.target
        if (!tg || tg.tagName !== 'BUTTON') {
          ev.preventDefault()
          ev.stopPropagation()
          toggleTrailerPlay()
          return
        }
      }
    }
    if (ev.key === 'Escape') {
      if (helpOpen) {
        ev.preventDefault()
        ev.stopPropagation()
        if (has('onToggleHelp')) call('onToggleHelp')
        else showHelp(false)
        return
      }
      if (restartOpen || rivalOpen) {
        ev.preventDefault()
        ev.stopPropagation()
        restartOpen = false
        rivalOpen = false
        if (d && screen === 'playing') {
          setHTMLKeep(el.strip, stripHtml(d, { restartOpen, rivalOpen }))
          layoutRivalPlate()
        }
        return
      }
      if (screen === 'playing' && !el.insp.hidden) {
        const tag = ev.target?.tagName
        if (tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return
        const restoreId = lastInspProvId || d?.sel || model?.focus || null
        ev.preventDefault()
        ev.stopPropagation()
        stage = { key: '', n: null, kind: 'march', want: null }
        call('onSelect', null)
        focusProvinceBadge(restoreId)
        return
      }
    }
  }

  // Space/Enter on a focused control belongs to that control, never to the board's dispatch hotkey.
  function onRootKey(ev) {
    if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault()
      ev.stopPropagation()
      return
    }
    const tgt = ev.target
    // G1 trailer theater: aria-modal focus trap (Tab / Shift+Tab cycle inside the dialog)
    if (trailerOpen && ev.key === 'Tab') {
      const nodes = [...el.trlCard.querySelectorAll('button, [role="slider"], video, [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled && !n.hidden && !n.closest?.('[hidden]'))
      if (nodes.length) {
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        const inside = el.trlCard.contains(document.activeElement)
        if (ev.shiftKey && (document.activeElement === first || !inside)) {
          ev.preventDefault()
          last.focus()
        } else if (!ev.shiftKey && (document.activeElement === last || !inside)) {
          ev.preventDefault()
          first.focus()
        }
      }
    }
    if (trailerOpen && tgt === el.trlRail && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
      const dur = Number.isFinite(trailerVideo?.duration) && trailerVideo.duration > 0 ? trailerVideo.duration : 0
      if (dur > 0) {
        ev.preventDefault()
        ev.stopPropagation()
        const step = ev.shiftKey ? 10 : 5
        seekTrailerRatio(((trailerVideo.currentTime || 0) + (ev.key === 'ArrowRight' ? step : -step)) / dur)
      }
      return
    }
    if ((ev.key === ' ' || ev.key === 'Enter') && tgt && (tgt.tagName === 'BUTTON' || tgt.tagName === 'INPUT')) ev.stopPropagation()
    if (screen === 'title' && tgt?.classList?.contains('doc') && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) {
      ev.preventDefault()
      const ids = doctrines.map((x) => x.id)
      const i = ids.indexOf(selDoctrine)
      const step = ev.key === 'ArrowDown' || ev.key === 'ArrowRight' ? 1 : -1
      selDoctrine = ids[(i + step + ids.length) % ids.length]
      renderTitle()
      el.docs.querySelector('.doc.is-on')?.focus()
      call('onDoctrineChange', selDoctrine)
    }
  }

  root.addEventListener('click', onClick)
  root.addEventListener('pointerover', onOver)
  root.addEventListener('pointerout', onOut)
  root.addEventListener('mouseover', onOver)
  root.addEventListener('mouseout', onOut)
  root.addEventListener('mouseenter', onEnterCapture, true)
  root.addEventListener('mouseleave', onLeaveCapture, true)
  root.addEventListener('pointerenter', onEnterCapture, true)
  root.addEventListener('pointerleave', onLeaveCapture, true)
  root.addEventListener('focusin', onOver)
  root.addEventListener('focusout', onOut)
  root.addEventListener('keydown', onRootKey)
  document.addEventListener('pointerdown', onDocPointer, true)
  document.addEventListener('keydown', onKey)
  el.seedIn.addEventListener('input', () => {
    seedTouched = true
    updateSeedUi()
  })
  el.seedIn.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') call('onStart', { doctrine: selDoctrine, seed: parseSeedText(el.seedIn.value) })
    ev.stopPropagation()
  })
  const onVigClick = () => {
    if (vigOpen) finishVignette({ notify: true })
  }
  const onInspScroll = () => updateInspScrollHint()
  const onRailDown = (ev) => {
    if (!trailerOpen || !trailerVideo) return
    ev.preventDefault()
    trailerDragging = true
    try {
      el.trlRail.setPointerCapture?.(ev.pointerId)
    } catch {
      // Synthetic PointerEvents carry no active pointer id.
    }
    seekTrailerFromPointer(ev)
  }
  const onRailMove = (ev) => {
    if (!trailerDragging) return
    seekTrailerFromPointer(ev)
  }
  const onRailUp = (ev) => {
    if (!trailerDragging) return
    trailerDragging = false
    try {
      el.trlRail.releasePointerCapture?.(ev.pointerId)
    } catch {
      // ignore unmatched pointer capture
    }
  }
  el.vig?.addEventListener('click', onVigClick)
  el.insp?.addEventListener('scroll', onInspScroll, { passive: true })
  el.trlRail?.addEventListener('pointerdown', onRailDown)
  el.trlRail?.addEventListener('pointermove', onRailMove)
  el.trlRail?.addEventListener('pointerup', onRailUp)
  el.trlRail?.addEventListener('pointercancel', onRailUp)
  const onResize = () => {
    if (screen === 'playing' && d) {
      layoutOverlays()
      updateInspScrollHint()
    }
  }
  const onVisibility = () => syncTitleFx()
  const onMotionChange = () => syncTitleFx()
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onVisibility)
  reducedMotionMq?.addEventListener?.('change', onMotionChange)

  let destroyed = false
  function destroy() {
    if (destroyed) return
    destroyed = true
    stopTitleFx({ clear: true })
    root.removeEventListener('click', onClick)
    root.removeEventListener('pointerover', onOver)
    root.removeEventListener('pointerout', onOut)
    root.removeEventListener('mouseover', onOver)
    root.removeEventListener('mouseout', onOut)
    root.removeEventListener('mouseenter', onEnterCapture, true)
    root.removeEventListener('mouseleave', onLeaveCapture, true)
    root.removeEventListener('pointerenter', onEnterCapture, true)
    root.removeEventListener('pointerleave', onLeaveCapture, true)
    root.removeEventListener('focusin', onOver)
    root.removeEventListener('focusout', onOut)
    root.removeEventListener('keydown', onRootKey)
    document.removeEventListener('pointerdown', onDocPointer, true)
    document.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibility)
    reducedMotionMq?.removeEventListener?.('change', onMotionChange)
    toastTimers.forEach((t) => clearTimeout(t))
    toastTimers.clear()
    clearWorldCallouts()
    clearScreenPulse()
    clearCinematicBeat()
    clearDeckRecoil()
    el.vig?.removeEventListener('click', onVigClick)
    el.insp?.removeEventListener('scroll', onInspScroll)
    el.trlRail?.removeEventListener('pointerdown', onRailDown)
    el.trlRail?.removeEventListener('pointermove', onRailMove)
    el.trlRail?.removeEventListener('pointerup', onRailUp)
    el.trlRail?.removeEventListener('pointercancel', onRailUp)
    clearTimeout(slipTimer)
    finishVignette({ notify: false })
    closeTrailer({ restoreFocus: false })
    clearOverture()
    pauseAndResetVideo(el.tVid)
    pauseAndResetVideo(el.ovtVid)
    root.remove()
  }

  el.helpCard.innerHTML = helpHtml(null)
  renderTitle()
  syncTitleFx()

  return {
    setScreen,
    render,
    setProjectedLabels,
    getInspectorSide: () => (el.insp.hidden ? null : el.insp.classList.contains('side-left') ? 'left' : 'right'),
    showToast,
    showHelp,
    showBattleSlip,
    showCinematicBeat,
    showVignette,
    clearVignette,
    isVignetteOpen: () => vigOpen,
    triggerScreenPulse,
    spawnWorldCallout,
    triggerDeckRecoil,
    setOverture,
    openTrailer,
    closeTrailer,
    isTrailerOpen: () => trailerOpen,
    destroy,
    dispose: destroy,
    el: root,
  }
}

/* Pure builders, exposed for Node smoke tests only (no DOM needed). */
export const __internals = {
  derive,
  stripHtml,
  deckHtml,
  ribbonHtml,
  tickerHtml,
  inspectorModel,
  badgeModel,
  helpHtml,
  gazetteHtml,
  analyzeHistory,
  chartSvg,
  gazetteHeadline,
  victoryDeck,
  decisiveSentence,
  t10Alternative,
  territoryGoal,
  costText,
  parseSeedText,
  orderTitle,
  battleOutcome,
  battleRecap,
  lastTrainBreadHint,
  titleHookFor,
  forecastCopy,
  routeChip,
  seamTagHtml,
  computeThreatOffset,
  formatBattleSlipHtml,
  formatCinematicBeatHtml,
  formatWorldCalloutText,
  chooseBattleSlipPlacement,
  isTurn1Onboarding,
  homeSide,
  homeSentences,
  reqWarningText,
  niceCeil,
  seasonBadges,
  lampRowHtml,
  utilHtml,
  powerFormulaText,
  computeChokeCut,
  chokeCalloutHtml,
  isolatedPocketHtml,
  breadCrisisStakes,
  breadCrisisHtml,
  computeTurningPoint,
  wouldCutMap,
  orderRoiInfo,
  westOverflowNudge,
  LABEL_NUDGE,
  HISTORICAL_NOTE,
}
