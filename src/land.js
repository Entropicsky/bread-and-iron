import * as THREE from 'three';
import {
  BOARD_WIDTH,
  BOARD_HEIGHT,
  provinces,
  edges,
  CAPITAL_SIDINGS,
  WATER,
  RIVER_SPINE,
  RIVER_BRANCHES,
  FORD_REACH,
  MAROS_PATH,
  RAIL_VIA,
  MOUNTAIN_RANGES,
  WHEAT_TERRACES,
  PINE_CLUSTERS,
} from './layout.js';

// ── Deterministic PRNG (seeded LCG-style mulberry; no global randomness) ──────
function createRng(seed = 1887) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Math & Geometry Helpers ──────────────────────────────────────────────────
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function periodicNoise(u, v, period) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

function periodicFbm(u, v, basePeriod = 4) {
  let sum = 0;
  let amp = 0.52;
  let p = basePeriod;
  for (let i = 0; i < 4; i++) {
    sum += amp * periodicNoise(u, v, p);
    p *= 2;
    amp *= 0.48;
  }
  return sum;
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-8 ? clamp((wx * vx + wz * vz) / lenSq, 0, 1) : 0;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function pointInPolygon(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolygonEdges(px, pz, poly) {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const d = distToSegment(px, pz, a[0], a[1], b[0], b[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

function distToPolyline(px, pz, pts) {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < minD) minD = d;
  }
  return minD;
}

function signedAreaXZ(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

// ── Spatial Constants (36 × 22 walnut slab framing the 34 × 20 playable bend) ─
const OUTER_HALF_W = BOARD_WIDTH / 2;   // 18.0
const OUTER_HALF_D = BOARD_HEIGHT / 2;  // 11.0
const FRAME_RAIL_W = 1.0;
const INNER_HALF_W = OUTER_HALF_W - FRAME_RAIL_W; // 17.0 playable half-width
const INNER_HALF_D = OUTER_HALF_D - FRAME_RAIL_W; // 10.0 playable half-depth

const LAND_TOP_Y = 0.0;
const WATER_Y = -0.16;
const BED_Y = -0.40;
const FRAME_BASE_Y = -0.56; // shallow slab: underside tucked inside the walnut skirt
const FRAME_TOP_Y = 0.22;
const FORD_SILL_DEPTH = Number.isFinite(FORD_REACH?.depth) ? FORD_REACH.depth : 0.08;

// ── Five-Ink Viennese Woodblock & Grayscale-Safe Faction Palette ─────────────
const PALETTE = {
  ink: new THREE.Color('#162e32'),
  inkCharcoal: new THREE.Color('#2c3335'),

  // W11 weathered Habsburg sage-verdigris (no toy green): linear W/E >= 3.0× in every season
  // W12.1: lifted Autumn West floor (Rec.709 W–E >= 38 Autumn, >= 72 Deep Freeze on terrain luma alone)
  westFace: new THREE.Color('#84a395'),
  westFaceFrost: new THREE.Color('#99b8ac'),
  westFaceFreeze: new THREE.Color('#adc9be'),
  // Deep Freeze (t >= 0.75) frosted winter coat: crisp pale glacier-sage (West)
  // W10: widened Deep Freeze West-vs-East felt luminance split (West glacier-verdigris L≈184 vs East oxblood L≈107;
  // W/E linear >= 2.75x, +30% wider grayscale gap while staying 55+ sRGB below Neutral snow #eef0ea)
  westFaceCoat: new THREE.Color('#adc9be'),
  westSkirt: new THREE.Color('#3d6358'),

  // W7.1-A / W10 four-step ladder: River < Pack Ice < East oxblood < West verdigris < Neutral snow across ALL seasons
  // W11 weathered smoked iron-oxide / dried oxblood-umber (no ketchup red)
  eastFace: new THREE.Color('#7d3a2c'),
  eastFaceFrost: new THREE.Color('#894638'),
  eastFaceFreeze: new THREE.Color('#8f483a'),
  eastFaceCoat: new THREE.Color('#a35849'),
  // W12.1: luma-preserving cool hoarfrost wash blended onto East faces in Deep Freeze (chills, never lifts)
  eastHoarfrostTint: new THREE.Color('#e6eef4'),
  // Subtle frost-rime emissive tint applied through eastFrostTex on emissiveMap (lifts mid-value frost texture in Deep Freeze)
  eastFrostEmissive: new THREE.Color('#6d4940'),
  eastFrostVein: 'rgba(216, 232, 240, 0.35)',
  eastSkirt: new THREE.Color('#421712'),
  eastSkirtFrost: new THREE.Color('#5a3d39'),

  // W6.2-A: warm parchment-sand in Autumn (not blinding winter snow); still the bright rung
  // W11 aged survey parchment
  neutralFace: new THREE.Color('#d4c4a2'),
  neutralFaceFrost: new THREE.Color('#dcd2ba'),
  neutralFaceFreeze: new THREE.Color('#e5dfd1'),
  neutralFaceCoat: new THREE.Color('#ece9e1'),
  neutralSkirt: new THREE.Color('#847052'),

  // Deepened petrol-blue Danube: clearly below East oxblood in grayscale in EVERY season
  riverBed: new THREE.Color('#10262f'),
  // W12.1: a touch deeper so the darker Autumn East oxblood (#6c2f24) still clears River in Rec.709
  riverAutumn: new THREE.Color('#183848'),
  riverFrost: new THREE.Color('#1b3d4c'), // W12.1: keeps River < East margin under the deeper East frost
  riverFreeze: new THREE.Color('#173140'),
  currentAutumn: new THREE.Color('#254f60'),
  currentFrost: new THREE.Color('#285466'),
  currentFreeze: new THREE.Color('#1e3e50'),
  // Muted dark-petrol wavy current ripples (never bright lane stripes)
  riverRipple: new THREE.Color('#0e252c'),
  foam: new THREE.Color('#e2f0f3'),
  // Frost-season shoreline skim tint (multiplies the frost-variant ice texture; unchanged look in Frost)
  skimIce: new THREE.Color('#cde4ec'),
  // W7.2: Deep Freeze skim target — deep cold petrol-slate so frozen channels stay below East oxblood
  skimIceFreeze: new THREE.Color('#426172'),
  // W7.2: deep wintry petrol-slate pack ice (Rec.601 L: light 81.2 / dark 55.6 / rim 107 shards only)
  // River + Ice < East oxblood < West verdigris < Neutral snow in BOTH colour and grayscale
  packIceLight: new THREE.Color('#3b5868'),
  packIceRim: new THREE.Color('#537384'),
  packIceDark: new THREE.Color('#263d4a'),
  // Pre-W7.2 frost palette, kept ONLY for the Frost-season shoreline skim texture variant
  packIceFrostLight: new THREE.Color('#6e8e9d'),
  packIceFrostRim: new THREE.Color('#94b0bd'),
  packIceFrostDark: new THREE.Color('#4e6c7c'),
  fordIce: new THREE.Color('#dcebf0'),
  // Subtle dark-slate shoal (no bright yellow dots in the northern inlet)
  fordGravel: new THREE.Color('#4c5a5c'),
  fordGravelFrost: new THREE.Color('#5d6b6e'),
  cobble: new THREE.Color('#3a4649'),
  cobbleLight: new THREE.Color('#465356'),
  // Deep Freeze FORD OPEN ice apron
  fordApron: new THREE.Color('#a9e6f0'),
  fordApronEdge: new THREE.Color('#e9fbff'),
  fordRut: new THREE.Color('#202e34'),
  // W5.1-A FORD OPEN causeway + warm approach beacons
  fordCauseway: new THREE.Color('#d2e4ea'), // W12.1: softened so grayscale Deep Freeze has no blown-out ford wedge
  fordBeaconEmissive: new THREE.Color('#ffc040'),
  // W7-B: soft warm lamplight halo confined to the causeway shoulders
  fordBeaconHalo: new THREE.Color('#ffcf7a'),
  pennantVermilion: new THREE.Color('#c94528'),
  beaconAmber: new THREE.Color('#ffb43a'),
  beaconIce: new THREE.Color('#7ff2ff'),
  beaconIron: new THREE.Color('#1f282c'),
  // Free Port pack-ice cracks (muted slate-blue, never harsh black)
  packIceCrack: new THREE.Color('#2c4856'),
  // Harbor boom chains & ice-lock clasp
  boomBrass: new THREE.Color('#f0c24a'),
  // W5.1-A: dark matte charcoal wrought iron with crisp pale specular
  boomIron: new THREE.Color('#181e22'),
  boomBrassGlow: new THREE.Color('#8a6416'),
  boomBuoy: new THREE.Color('#ee4426'),
  // W7.2 chunky nautical float: bright ivory top cap + dark-ink waterline outline
  boomBuoyCap: new THREE.Color('#f7f3e8'),
  boomBuoyInk: new THREE.Color('#142228'),
  rime: new THREE.Color('#e6eef0'),
  snowCap: new THREE.Color('#ebe5d8'),
  snowBright: new THREE.Color('#f1f4f4'),
  // W6.1-A seated pine snow: softer cool-white, blended warmly into the evergreen cones
  // W6.2-A: soft winter sage-slate dusting (blended 0.20 toward pineMid at use) — never stark paper cones
  pineSnow: new THREE.Color('#c4d3d6'),
  pineSnowWarm: new THREE.Color('#e6e2d6'),
  // W6.1-A pale icy foam rim under the dark harbor boom + feathered slush under the northern ford
  boomIceRim: new THREE.Color('#eef6f8'),
  fordSlush: new THREE.Color('#b8ccd4'),
  // W5.1-A dramatic woodcut snow ridges on every hill
  // W6-A: a touch softer/cooler so flat-shaded crest facets read as snow-dusted rock, not foil
  snowCrest: new THREE.Color('#e3eaed'),
  // W5.1-A pale frost rime dusting on East winter province borders (face stays dark)
  eastRime: new THREE.Color('#c9d6dc'),

  // Broad cartographic hill massifs: warm earth/olive base -> slate -> pale limestone crown
  limeBase: new THREE.Color('#7d7a5c'),
  limeMid: new THREE.Color('#948f7c'),
  limeCap: new THREE.Color('#a9a184'),
  bakonyBase: new THREE.Color('#7b8656'),
  bakonyMid: new THREE.Color('#98986b'),
  bakonyCap: new THREE.Color('#a8a67e'),
  matraBase: new THREE.Color('#665d4c'),
  matraMid: new THREE.Color('#7a746a'),
  matraCap: new THREE.Color('#918a7c'),
  alfoldStraw: new THREE.Color('#b8974f'),
  // Muted winter hill tint (matte, never stark white putty)
  reliefFrost: new THREE.Color('#b9c3c2'),
  reliefInk: new THREE.Color('#162e32'),

  // Organic contoured golden hillside fields with warm-ochre furrows
  wheatAutumn: new THREE.Color('#ffffff'), // strips carry golden-ochre vertex colors
  wheatFrost: new THREE.Color('#e9e3d6'),
  wheatFreeze: new THREE.Color('#f2f2ee'),
  wheatGold: new THREE.Color('#d9ad4c'),
  wheatOchre: new THREE.Color('#c3923a'),
  wheatStraw: new THREE.Color('#e2c070'),
  furrowInk: new THREE.Color('#a8782e'),
  furrowInkFrost: new THREE.Color('#8c8d86'),
  barnRoofRed: new THREE.Color('#9c3b2a'),

  // Dark pit colliery framed by pale limestone spoil lip (Bánya eNorth)
  collieryEarth: new THREE.Color('#3a2e26'),
  collieryEarthFrost: new THREE.Color('#544940'),
  collieryBench: new THREE.Color('#2f2620'),
  collieryBenchFrost: new THREE.Color('#4a4139'),
  collieryCut: new THREE.Color('#1f1a17'),
  collierySpoilDark: new THREE.Color('#2b2d30'),
  collierySpoilMid: new THREE.Color('#4a4e52'),
  collieryLip: new THREE.Color('#d9c29a'),
  collieryLipFrost: new THREE.Color('#e5d8bd'),
  timberLight: new THREE.Color('#8b7b66'),
  timberDark: new THREE.Color('#685846'),
  headframeIron: new THREE.Color('#262d31'),

  // Danube spruce conifers
  pineDark: new THREE.Color('#365a4b'),
  pineMid: new THREE.Color('#446b58'),
  pineLight: new THREE.Color('#4d7863'),
  pineFrost: new THREE.Color('#709088'),
  pineFreeze: new THREE.Color('#6c8b85'),
  // W5.1-A tight dark evergreen silhouettes in winter (never puffy white-blue cotton balls)
  // W6-A rich readable evergreen under white layered snow crowns (never tiny black flecks)
  pineWinter: new THREE.Color('#1a3a2f'),
  trunk: new THREE.Color('#5b4130'),

  // Walnut slab, tarnished brass & SMS Maros
  walnut: new THREE.Color('#4a2f1e'),
  walnutDark: new THREE.Color('#3d2a1c'),
  walnutCove: new THREE.Color('#362115'),
  // Warm mahogany bounce so the south (+Z, away from the sun) skirt never reads as a black bar
  walnutEmissive: new THREE.Color('#3a2010'),
  brass: new THREE.Color('#b89242'),
  brassBright: new THREE.Color('#dfb95a'),
  brassDark: new THREE.Color('#6e5320'),
  marosHull: new THREE.Color('#1b2830'),
  marosHullDark: new THREE.Color('#10181d'),
  marosIvory: new THREE.Color('#f2ecde'),
  marosGun: new THREE.Color('#252e33'),

  // Visceral board hooks
  // W5.1-A: cool charred basalt & ash — zero warm brown anywhere in the crater ring
  // W6-A sculpted basalt: stepped cool-slate lip bevel + inner rubble facets around a deep charcoal core
  // W6.1-A cool blue-slate albedos: the warm #ffc98a sun multiplies these into neutral basalt grey
  // (neutral greys went umber-brown under it) and they separate cleanly from dark river water
  // W7.2: smoky basalt-slate pit (out of pitch-black oil / cave-mouth territory; Rec.601 L 60.7)
  // W7.4 sculpted rim-lit artillery pit: deeper bowl vs brighter NW-lit raised rim (colour + grayscale)
  craterCharcoal: new THREE.Color('#262d36'),
  craterLip: new THREE.Color('#82909d'),
  craterLipHi: new THREE.Color('#cdd7de'),
  craterRubble: new THREE.Color('#707d8a'),
  // W8-B dry warm dusty blast ash (never an oily blue-black puddle)
  craterSoot: new THREE.Color('#57534e'),
  // W8-B concave NW-sun optical sculpting (inverse of a bump): NW inner wall faces AWAY from the
  // sun, SE inner wall faces INTO it; NW outer lip crest catches it, SE outer slope drops away.
  craterWallShade: new THREE.Color('#25272b'), // NW inner bowl wall — deep matte dry shadow
  craterWallLit: new THREE.Color('#b8ab96'), // SE inner bowl wall — sunlit excavated dry clay
  craterCrestLit: new THREE.Color('#d8d0c0'), // NW outer raised lip — bright matte stone-earth crest
  craterCrestShade: new THREE.Color('#8c8274'), // SE crest top — dusty half-light
  craterSlopeShade: new THREE.Color('#42403e'), // SE outer slope — crisp dry-earth drop shadow
  // W8.1-A fractured blast lip: bright torn crest teeth vs dark charred scorch cracks in the notches
  craterCrestHi: new THREE.Color('#e4dccb'),
  craterScorchCrack: new THREE.Color('#383430'),
  craterBasalt: new THREE.Color('#3d3833'), // dark fractured basalt rubble chunks on the lip
  craterSlopeLit: new THREE.Color('#c2b9a8'), // NW outer slope — sun-facing dry earth
  craterFloor: new THREE.Color('#4c463f'), // dug-out dry floor
  craterSkirtLit: new THREE.Color('#a39b8e'), // NW dusty ejecta skirt
  craterSkirtShade: new THREE.Color('#6e6860'), // SE dusty ejecta skirt
  craterAsh: new THREE.Color('#827a70'), // W8-B dry dusty ash the bowl embers cool toward
  // Tight crisp inner spark cluster (never a wide brown puddle)
  craterEmber: new THREE.Color('#ff9a3c'),
  craterEmberRest: new THREE.Color('#ff7a2a'),
  // Crisp pale ash / masonry rim chips
  craterMasonry: new THREE.Color('#edf3f6'), // W6.1-A / W7.4 crisp pale cool stone chips on the NW crest
  craterTimber: new THREE.Color('#232a32'),
  craterSnow: new THREE.Color('#eef2f2'),
  distressAmber: new THREE.Color('#ffb02e'),
  distressVermilion: new THREE.Color('#e8401c'),
  flashWest: new THREE.Color('#f4ead0'),
  flashEast: new THREE.Color('#ff6a3d'),
  flashBrass: new THREE.Color('#ffd27a'),
  flashBarrage: new THREE.Color('#ff3b1f'),
  // W10 1887 Danube twilight atmosphere: valley mist, golden-ochre dusk water glint, urban quays, ford railheads
  mistAutumn: new THREE.Color('#ebd6a9'),
  mistFrost: new THREE.Color('#d0dce4'),
  mistFreeze: new THREE.Color('#b0cae0'),
  duskGlintAutumn: new THREE.Color('#df9a42'),
  duskGlintFrost: new THREE.Color('#a4b6c2'),
  duskGlintFreeze: new THREE.Color('#7ca2bc'),
  quayCoping: new THREE.Color('#979082'),
  quayCopingWinter: new THREE.Color('#8c9497'),
  quayMasonry: new THREE.Color('#5a574f'),
  railheadBerm: new THREE.Color('#7b7466'),
  railheadBermWinter: new THREE.Color('#949c9e'),
  railheadTimber: new THREE.Color('#5a3e28'),
  railheadBuffer: new THREE.Color('#8d2f22'),
  railheadLantern: new THREE.Color('#ffb83c'),
  railheadLanternEmissive: new THREE.Color('#ff9d22'),
};

// ── Exact Water Seams, Rails & Reserved Footprints from layout.js ────────────
const PROVINCE_BY_ID = new Map(provinces.map((p) => [p.id, p]));

function vKey(v) {
  return `${Math.round(v[0] * 100)},${Math.round(v[1] * 100)}`;
}
function eKey(a, b) {
  const ka = vKey(a);
  const kb = vKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

function isFrameEdge(a, b) {
  return (
    (Math.abs(Math.abs(a[0]) - INNER_HALF_W) < 1e-3 && Math.abs(a[0] - b[0]) < 1e-3) ||
    (Math.abs(Math.abs(a[1]) - INNER_HALF_D) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3)
  );
}

const WATER_OUTER = WATER.outer.map((p) => [p[0], p[1]]);
const WATER_HOLES = WATER.holes
  .map((id) => PROVINCE_BY_ID.get(id)?.polygon)
  .filter(Boolean)
  .map((poly) => poly.map((p) => [p[0], p[1]]));

const WATER_SEAMS = [];
for (let i = 0; i < WATER_OUTER.length; i++) {
  const a = WATER_OUTER[i];
  const b = WATER_OUTER[(i + 1) % WATER_OUTER.length];
  if (!isFrameEdge(a, b)) WATER_SEAMS.push({ a, b });
}
for (const hole of WATER_HOLES) {
  for (let i = 0; i < hole.length; i++) {
    WATER_SEAMS.push({ a: hole[i], b: hole[(i + 1) % hole.length] });
  }
}
const WATER_SEAM_KEYS = new Set(WATER_SEAMS.map((s) => eKey(s.a, s.b)));

// ── 2-Pass Chaikin Shore Smoothing (shared by water rings & rendered province faces) ─
// A vertex is pinned when a land-land border or the frame meets it, so the smoothed
// water rings and the smoothed province shores stay vertex-identical (no gaps, no kinks).
const SHORE_PINNED = new Set();
for (const p of provinces) {
  const n = p.polygon.length;
  for (let i = 0; i < n; i++) {
    const a = p.polygon[i];
    const b = p.polygon[(i + 1) % n];
    if (!WATER_SEAM_KEYS.has(eKey(a, b))) {
      SHORE_PINNED.add(vKey(a));
      SHORE_PINNED.add(vKey(b));
    }
  }
}

function chaikinShoreRing(poly, passes = 2) {
  const n0 = poly.length;
  let pts = poly.map((v) => [v[0], v[1]]);
  let pinned = poly.map((v) => SHORE_PINNED.has(vKey(v)));
  let smooth = poly.map((v, i) => WATER_SEAM_KEYS.has(eKey(v, poly[(i + 1) % n0])));
  for (let pass = 0; pass < passes; pass++) {
    const n = pts.length;
    const oPts = [];
    const oPin = [];
    const oSmooth = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const fixed = pinned[i] || !smooth[i] || !smooth[(i + n - 1) % n];
      if (fixed) {
        oPts.push(a);
        oPin.push(true);
        oSmooth.push(smooth[i]);
      }
      if (smooth[i]) {
        oPts.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        oPin.push(false);
        oSmooth.push(true);
        oPts.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
        oPin.push(false);
        oSmooth.push(true);
      }
    }
    pts = oPts;
    pinned = oPin;
    smooth = oSmooth;
  }
  return { pts, smooth };
}

// Open-polyline Chaikin for [x, z, halfWidth] current lines (endpoints kept)
function chaikinOpen(points, passes = 2) {
  let pts = points.map((p) => [p[0], p[1], Number.isFinite(p[2]) ? p[2] : 0.3]);
  for (let pass = 0; pass < passes; pass++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2] * 0.75 + b[2] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, a[2] * 0.25 + b[2] * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

const WATER_OUTER_SMOOTH = chaikinShoreRing(WATER_OUTER).pts;
const WATER_HOLES_SMOOTH = WATER_HOLES.map((h) => chaikinShoreRing(h).pts);
const SMOOTH_WATER_SEAMS = [];
{
  const pushRing = (ring) => {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if (!isFrameEdge(a, b)) SMOOTH_WATER_SEAMS.push({ a, b });
    }
  };
  pushRing(WATER_OUTER_SMOOTH);
  for (const h of WATER_HOLES_SMOOTH) pushRing(h);
}

function isInWater(x, z) {
  if (!pointInPolygon(x, z, WATER_OUTER_SMOOTH)) return false;
  for (const h of WATER_HOLES_SMOOTH) if (pointInPolygon(x, z, h)) return false;
  return true;
}

function distToWaterSeams(x, z) {
  let m = Infinity;
  for (const s of SMOOTH_WATER_SEAMS) {
    const d = distToSegment(x, z, s.a[0], s.a[1], s.b[0], s.b[1]);
    if (d < m) m = d;
  }
  return m;
}

function provinceAt(x, z) {
  for (const p of provinces) if (pointInPolygon(x, z, p.polygon)) return p;
  return null;
}

const RAIL_LINES = edges
  .map((e) => {
    const a = PROVINCE_BY_ID.get(e.from);
    const b = PROVINCE_BY_ID.get(e.to);
    if (!a || !b) return null;
    return [a.at, ...(RAIL_VIA?.[`${e.from}>${e.to}`] ?? []), b.at];
  })
  .filter(Boolean);

function distToRails(x, z) {
  let m = Infinity;
  for (const line of RAIL_LINES) {
    const d = distToPolyline(x, z, line);
    if (d < m) m = d;
  }
  return m;
}

// Building (z-1.25 / capitals z-1.45), soldier stand (z+1.15), badge (z+1.77) + capital yards
const FOOTPRINT_BOXES = [];
for (const p of provinces) {
  const [ax, az] = p.at;
  const isCap = p.terrain === 'capital';
  FOOTPRINT_BOXES.push({ cx: ax, cz: az - (isCap ? 1.45 : 1.25), hx: isCap ? 1.80 : 1.42, hz: isCap ? 1.10 : 0.94 });
  FOOTPRINT_BOXES.push({ cx: ax, cz: az + 1.15, hx: 1.0, hz: 0.60 });
  FOOTPRINT_BOXES.push({ cx: ax, cz: az + 1.77, hx: 1.12, hz: 0.20 });
}
for (const s of Object.values(CAPITAL_SIDINGS ?? {})) {
  FOOTPRINT_BOXES.push({
    cx: (s.xMin + s.xMax) * 0.5,
    cz: (s.zMin + s.zMax) * 0.5,
    hx: (s.xMax - s.xMin) * 0.5,
    hz: (s.zMax - s.zMin) * 0.5,
  });
}

function distToFootprints(x, z) {
  let m = Infinity;
  for (const b of FOOTPRINT_BOXES) {
    const dx = Math.max(0, Math.abs(x - b.cx) - b.hx);
    const dz = Math.max(0, Math.abs(z - b.cz) - b.hz);
    const d = Math.hypot(dx, dz);
    if (d < m) m = d;
  }
  return m;
}

function distToSeams(x, z) {
  let m = Infinity;
  for (const p of provinces) {
    const d = distToPolygonEdges(x, z, p.polygon);
    if (d < m) m = d;
  }
  return m;
}

// ── Broad Cartographic Hill Massifs (smooth low-poly height fields) ─────────
const MASSIF_MAX_PEAK = 0.42;
const isAlfoldRange = (range) => /alf[oö]ld/i.test(range.name);

// Envelope samples along the stated range centerline
function sampleRange(range) {
  const pts = range.points;
  const segLens = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    total += l;
  }
  const count = Math.max(10, Math.ceil(total * 6));
  const samples = [];
  for (let k = 0; k <= count; k++) {
    const u = k / count;
    let dist = u * total;
    let seg = 0;
    while (seg < segLens.length - 1 && dist > segLens[seg]) {
      dist -= segLens[seg];
      seg++;
    }
    const a = pts[seg];
    const b = pts[seg + 1];
    const f = segLens[seg] > 1e-6 ? clamp(dist / segLens[seg], 0, 1) : 0;
    const env = 0.42 + 0.58 * smoothstep(0, 0.3, u) * smoothstep(1, 0.7, u);
    samples.push({ x: lerp(a[0], b[0], f), z: lerp(a[1], b[1], f), env });
  }
  return samples;
}

// Smooth lattice value noise (1-unit cells) for organic massif silhouettes
function valueNoise(x, z) {
  return periodicNoise(x / 64, z / 64, 64);
}

const MASSIFS = MOUNTAIN_RANGES.filter((r) => !isAlfoldRange(r)).map((range) => {
  const isMatra = /m[aá]tra/i.test(range.name);
  const isBakony = /bakony/i.test(range.name);
  return {
    range,
    samples: sampleRange(range),
    reach: range.radius * 1.9,
    // Low, matte engraved topographic rises (never towering clay-potato blobs)
    peak: Math.min(MASSIF_MAX_PEAK, range.height * 0.38),
    base: isBakony ? PALETTE.bakonyBase : isMatra ? PALETTE.matraBase : PALETTE.limeBase,
    mid: isBakony ? PALETTE.bakonyMid : isMatra ? PALETTE.matraMid : PALETTE.limeMid,
    cap: isBakony ? PALETTE.bakonyCap : isMatra ? PALETTE.matraCap : PALETTE.limeCap,
  };
});

// Subtly-stepped engraved contour terraces: flat treads joined by short soft risers
function terraceStep(h, peak) {
  if (!(h > 0)) return 0;
  const step = Math.max(0.04, peak / 5);
  const k = h / step;
  const base = Math.floor(k);
  const f = k - base;
  return Math.min(MASSIF_MAX_PEAK, (base + smoothstep(0.62, 1.0, f)) * step);
}

// Clearance mask: massifs fade to nothing before rails, anchors, water & the frame
function massifMask(x, z) {
  if (Math.abs(x) > INNER_HALF_W - 0.05 || Math.abs(z) > INNER_HALF_D - 0.05) return 0;
  if (isInWater(x, z)) return 0;
  return (
    smoothstep(0.10, 0.48, distToRails(x, z)) *
    smoothstep(0.04, 0.40, distToFootprints(x, z)) *
    smoothstep(0.06, 0.40, distToWaterSeams(x, z)) *
    smoothstep(0.05, 0.35, INNER_HALF_W - Math.abs(x)) *
    smoothstep(0.05, 0.35, INNER_HALF_D - Math.abs(z))
  );
}

function massifRawHeight(m, x, z) {
  const ss = m.samples;
  let best = Infinity;
  let env = 0;
  for (let k = 0; k < ss.length - 1; k++) {
    const a = ss[k];
    const b = ss[k + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const l2 = vx * vx + vz * vz;
    const t = l2 > 1e-9 ? clamp(((x - a.x) * vx + (z - a.z) * vz) / l2, 0, 1) : 0;
    const d = Math.hypot(x - (a.x + vx * t), z - (a.z + vz * t));
    if (d < best) {
      best = d;
      env = lerp(a.env, b.env, t);
    }
  }
  const reach = m.reach * (0.82 + 0.36 * valueNoise(x * 1.1 + 7.3, z * 1.1 - 2.1));
  const q = best / reach;
  if (q >= 1) return 0;
  const fall = (1 - q * q) * (1 - q * q);
  const raw = Math.min(m.peak, m.peak * env * fall * (0.88 + 0.12 * valueNoise(x * 1.7, z * 1.7)));
  return terraceStep(raw, m.peak);
}

function massifHeightAt(x, z) {
  let h = 0;
  for (const m of MASSIFS) {
    const v = massifRawHeight(m, x, z);
    if (v > h) h = v;
  }
  return h > 0 ? h * massifMask(x, z) : 0;
}

// Massif skin sits slightly below the plate so its footprint dissolves on an organic contour
const MASSIF_SINK = 0.012;

// Terrain height of the relief at (x, z) — used to seat conifers and scars on slopes
function reliefHeightAt(x, z) {
  return Math.max(0, massifHeightAt(x, z) - MASSIF_SINK);
}

function distToRanges(x, z) {
  let m = Infinity;
  for (const r of MOUNTAIN_RANGES) {
    const reach = isAlfoldRange(r) ? r.radius : r.radius * 1.9;
    const d = distToPolyline(x, z, r.points) - reach;
    if (d < m) m = d;
  }
  return m;
}

// ── SMS Maros cubic Bézier patrol (4 [x,z] controls) ─────────────────────────
function marosBezier(t, out) {
  const P = MAROS_PATH;
  const u = 1 - t;
  const b0 = u * u * u;
  const b1 = 3 * u * u * t;
  const b2 = 3 * u * t * t;
  const b3 = t * t * t;
  out[0] = b0 * P[0][0] + b1 * P[1][0] + b2 * P[2][0] + b3 * P[3][0];
  out[1] = b0 * P[0][1] + b1 * P[1][1] + b2 * P[2][1] + b3 * P[3][1];
  // Derivative
  const d0 = 3 * u * u;
  const d1 = 6 * u * t;
  const d2 = 3 * t * t;
  out[2] = d0 * (P[1][0] - P[0][0]) + d1 * (P[2][0] - P[1][0]) + d2 * (P[3][0] - P[2][0]);
  out[3] = d0 * (P[1][1] - P[0][1]) + d1 * (P[2][1] - P[1][1]) + d2 * (P[3][1] - P[2][1]);
  return out;
}

// Strict offset keeping a 1:1 vertex correspondence (clamped miters), inward for CCW x,z rings
function offsetPolygonStrict(poly, insets) {
  const n = poly.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const p = poly[(i + n - 1) % n];
    const c = poly[i];
    const q = poly[(i + 1) % n];
    const d0 = insets[(i + n - 1) % n];
    const d1 = insets[i];
    let ax = c[0] - p[0];
    let az = c[1] - p[1];
    const la = Math.hypot(ax, az) || 1;
    ax /= la;
    az /= la;
    let bx = q[0] - c[0];
    let bz = q[1] - c[1];
    const lb = Math.hypot(bx, bz) || 1;
    bx /= lb;
    bz /= lb;
    const n0x = -az;
    const n0z = ax;
    const n1x = -bz;
    const n1z = bx;
    const cross = ax * bz - az * bx;
    let ox;
    let oz;
    if (Math.abs(cross) < 1e-4) {
      ox = n1x * d1;
      oz = n1z * d1;
    } else {
      const px = n0x * d0;
      const pz = n0z * d0;
      const rx = n1x * d1 - px;
      const rz = n1z * d1 - pz;
      const s = (rx * bz - rz * bx) / cross;
      ox = px + ax * s;
      oz = pz + az * s;
      const lim = Math.max(d0, d1) * 3.0 + 0.02;
      const m = Math.hypot(ox, oz);
      if (m > lim) {
        ox *= lim / m;
        oz *= lim / m;
      }
    }
    out[i] = [c[0] + ox, c[1] + oz];
  }
  return out;
}

function makeShapeFromXZ(pts, holes = []) {
  const shape = new THREE.Shape();
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  shape.closePath();

  for (const hPts of holes) {
    const path = new THREE.Path();
    for (let i = 0; i < hPts.length; i++) {
      const [x, z] = hPts[i];
      if (i === 0) path.moveTo(x, -z);
      else path.lineTo(x, -z);
    }
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
}

function subdivideFlatGeo(geo) {
  const srcPos = geo.attributes.position;
  const srcUv = geo.attributes.uv;
  const idx = geo.index;
  const triCount = idx ? idx.count / 3 : srcPos.count / 3;
  const newPos = new Float32Array(triCount * 4 * 9);
  const newUv = new Float32Array(triCount * 4 * 6);
  let pOff = 0;
  let uOff = 0;

  const emitTri = (ax, ay, az, au, av, bx, by, bz, bu, bv, cx, cy, cz, cu, cv) => {
    newPos[pOff++] = ax; newPos[pOff++] = ay; newPos[pOff++] = az;
    newPos[pOff++] = bx; newPos[pOff++] = by; newPos[pOff++] = bz;
    newPos[pOff++] = cx; newPos[pOff++] = cy; newPos[pOff++] = cz;
    newUv[uOff++] = au; newUv[uOff++] = av;
    newUv[uOff++] = bu; newUv[uOff++] = bv;
    newUv[uOff++] = cu; newUv[uOff++] = cv;
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    const ax = srcPos.getX(i0), ay = srcPos.getY(i0), az = srcPos.getZ(i0);
    const bx = srcPos.getX(i1), by = srcPos.getY(i1), bz = srcPos.getZ(i1);
    const cx = srcPos.getX(i2), cy = srcPos.getY(i2), cz = srcPos.getZ(i2);
    const au = srcUv.getX(i0), av = srcUv.getY(i0);
    const bu = srcUv.getX(i1), bv = srcUv.getY(i1);
    const cu = srcUv.getX(i2), cv = srcUv.getY(i2);

    const abx = (ax + bx) * 0.5, aby = (ay + by) * 0.5, abz = (az + bz) * 0.5;
    const bcx = (bx + cx) * 0.5, bcy = (by + cy) * 0.5, bcz = (bz + cz) * 0.5;
    const cax = (cx + ax) * 0.5, cay = (cy + ay) * 0.5, caz = (cz + az) * 0.5;
    const abu = (au + bu) * 0.5, abv = (av + bv) * 0.5;
    const bcu = (bu + cu) * 0.5, bcv = (bv + cv) * 0.5;
    const cau = (cu + au) * 0.5, cav = (cv + av) * 0.5;

    emitTri(ax, ay, az, au, av, abx, aby, abz, abu, abv, cax, cay, caz, cau, cav);
    emitTri(abx, aby, abz, abu, abv, bx, by, bz, bu, bv, bcx, bcy, bcz, bcu, bcv);
    emitTri(cax, cay, caz, cau, cav, bcx, bcy, bcz, bcu, bcv, cx, cy, cz, cu, cv);
    emitTri(abx, aby, abz, abu, abv, bcx, bcy, bcz, bcu, bcv, cax, cay, caz, cau, cav);
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
  geo.dispose();
  return out;
}

function makeFlatPolyGeometry(pts, yLevel = 0, holes = [], uvScale = 0.22, bankDarken = false) {
  const shape = makeShapeFromXZ(pts, holes);
  let geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);

  const rawPos = geo.attributes.position;
  const rawUv = geo.attributes.uv;
  for (let i = 0; i < rawPos.count; i++) {
    // Exact y so pick raycasts and seam ties stay deterministic
    rawPos.setY(i, yLevel);
    rawUv.setXY(i, rawPos.getX(i) * uvScale, rawPos.getZ(i) * uvScale);
  }
  rawPos.needsUpdate = true;
  rawUv.needsUpdate = true;

  if (bankDarken) {
    // Two midpoint subdivision passes, then darken 20% within 1.2 units of the water seams
    geo = subdivideFlatGeo(geo);
    geo = subdivideFlatGeo(geo);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const d = distToWaterSeams(pos.getX(i), pos.getZ(i));
      const bankFactor = 1.0 - smoothstep(0.0, 1.2, d);
      const shade = lerp(1.0, 0.80, bankFactor);
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  geo.computeVertexNormals();
  return geo;
}

// W11: Sutherland–Hodgman clip of a (possibly concave) XZ polygon against one axis-aligned cell
function clipPolygonToCell(pts, x0, z0, x1, z1) {
  let out = pts;
  const planes = [
    (p) => p[0] - x0, (p) => x1 - p[0], (p) => p[1] - z0, (p) => z1 - p[1],
  ];
  for (const side of planes) {
    if (out.length === 0) break;
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const dc = side(cur);
      const dp = side(prev);
      if (dc >= 0) {
        if (dp < 0) {
          const t = dp / (dp - dc);
          out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
        }
        out.push(cur);
      } else if (dp >= 0) {
        const t = dp / (dp - dc);
        out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
      }
    }
  }
  return out;
}

function distToClosedRing(px, pz, ring) {
  let m = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const d = distToSegment(px, pz, a[0], a[1], b[0], b[1]);
    if (d < m) m = d;
  }
  return m;
}

// W11 province floor: the exact same carved outline, re-triangulated on a world grid so per-vertex
// ink-edge AO, rail-bed AO, shoreline darkening & macro soil patina interpolate smoothly (no fan streaks).
// Falls back to the legacy fan if the clipped area ever drifts from the polygon area.
function makeSurveyFaceGeometry(pts, yLevel, provinceId, uvScale = 0.55) {
  const cell = FACE_GRID_CELL;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const positions = [];
  const indices = [];
  let area = 0;
  const gx0 = Math.floor(minX / cell);
  const gz0 = Math.floor(minZ / cell);
  const gx1 = Math.ceil(maxX / cell);
  const gz1 = Math.ceil(maxZ / cell);
  for (let gz = gz0; gz < gz1; gz++) {
    for (let gx = gx0; gx < gx1; gx++) {
      const piece = clipPolygonToCell(pts, gx * cell, gz * cell, (gx + 1) * cell, (gz + 1) * cell);
      if (piece.length < 3) continue;
      const pa = Math.abs(signedAreaXZ(piece));
      if (pa < 1e-7) continue;
      const contour = piece.map(([x, z]) => new THREE.Vector2(x, z));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      const base = positions.length / 3;
      for (const [x, z] of piece) positions.push(x, yLevel, z);
      for (const t of tris) {
        indices.push(base + t[0], base + t[1], base + t[2]);
        const a = piece[t[0]], b = piece[t[1]], c = piece[t[2]];
        area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * 0.5;
      }
    }
  }
  const polyArea = Math.abs(signedAreaXZ(pts));
  let geo;
  if (positions.length === 0 || Math.abs(area - polyArea) > polyArea * 0.002) {
    geo = makeFlatPolyGeometry(pts, yLevel, [], uvScale, false);
    geo.userData.surveyGrid = false;
  } else {
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const uvs = new Float32Array((positions.length / 3) * 2);
    for (let i = 0, n = positions.length / 3; i < n; i++) {
      uvs[i * 2] = positions[i * 3] * uvScale;
      uvs[i * 2 + 1] = positions[i * 3 + 2] * uvScale;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    orientIndexedUp(geo);
    // Exactly flat floor: explicit +Y normals (clip slivers would otherwise average to zero normals)
    const normals = new Float32Array(positions.length);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.userData.surveyGrid = true;
  }
  geo.userData.surveyArea = area;
  geo.userData.polygonArea = polyArea;

  // Per-vertex survey wash: shoreline bank darkening, ink-border AO (terrain pressed against the key
  // block), rail-bed AO, macro world-space soil patina and province soil bias.
  const soilKind = PROVINCE_SOIL[provinceId] ?? null;
  const soil = SOIL_BIAS[soilKind] ?? [1, 1, 1];
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const bank = lerp(1.0, 0.80, 1.0 - smoothstep(0.0, 1.2, distToWaterSeams(x, z)));
    const eT = 1.0 - smoothstep(0.04, 0.85, distToClosedRing(x, z, pts));
    const edge = lerp(1.0, 0.74, eT * eT * (0.6 + 0.4 * eT));
    const rail = lerp(1.0, 0.90, 1.0 - smoothstep(0.20, 0.62, distToRails(x, z)));
    // tea-stain / soil patina in world space (never repeats with the texture tile): 0.82..1.07
    const macro = lerp(0.82, 1.07, smoothstep(0.24, 0.76, worldSoilFbm(x, z)));
    // smoky iron-cinder mottling around the works & colliery towns (world space, non-repeating)
    const cinder = soilKind === 'works' ? lerp(1.0, 0.84, smoothstep(0.52, 0.80, worldValueNoise(x * 1.35 + 3.1, z * 1.35 - 7.7))) : 1.0;
    const shade = Math.min(bank, edge) * (bank < 0.999 && edge < 0.999 ? 0.97 : 1.0) * rail * macro * cinder;
    colors[i * 3] = shade * soil[0];
    colors[i * 3 + 1] = shade * soil[1];
    colors[i * 3 + 2] = shade * soil[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function makeOutlineRibbonGeometry(outerPts, innerPts, yLevel) {
  const n = Math.min(outerPts.length, innerPts.length);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < n; i++) {
    const o = outerPts[i];
    const inn = innerPts[i];
    positions.push(o[0], yLevel, o[1]);
    positions.push(inn[0], yLevel, inn[1]);
    uvs.push(i / n, 0, i / n, 1);
  }
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const o0 = i * 2;
    const i0 = i * 2 + 1;
    const o1 = next * 2;
    const i1 = next * 2 + 1;
    indices.push(o0, i0, o1);
    indices.push(i0, i1, o1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  orientIndexedUp(geo);
  geo.computeVertexNormals();
  return geo;
}

// Flip triangle winding where needed so every flat ribbon faces +Y
function orientIndexedUp(geo) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t);
    const b = idx.getX(t + 1);
    const c = idx.getX(t + 2);
    const abx = pos.getX(b) - pos.getX(a);
    const abz = pos.getZ(b) - pos.getZ(a);
    const acx = pos.getX(c) - pos.getX(a);
    const acz = pos.getZ(c) - pos.getZ(a);
    const ny = abz * acx - abx * acz;
    if (ny < 0) {
      idx.setX(t + 1, c);
      idx.setX(t + 2, b);
    }
  }
  idx.needsUpdate = true;
}

// Bank skirt dropping from the plate to the bed; outward normal from CCW winding
function makeSkirtGeometry(topPts, topY, botY, flare = 0.04) {
  const n = topPts.length;
  const positions = [];
  const uvs = [];
  const indices = [];
  const ccw = signedAreaXZ(topPts) > 0 ? 1 : -1;
  let vIdx = 0;
  for (let i = 0; i < n; i++) {
    const a = topPts[i];
    const b = topPts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const ox = (dz / len) * ccw;
    const oz = (-dx / len) * ccw;
    const axBot = clamp(a[0] + ox * flare, -INNER_HALF_W, INNER_HALF_W);
    const azBot = clamp(a[1] + oz * flare, -INNER_HALF_D, INNER_HALF_D);
    const bxBot = clamp(b[0] + ox * flare, -INNER_HALF_W, INNER_HALF_W);
    const bzBot = clamp(b[1] + oz * flare, -INNER_HALF_D, INNER_HALF_D);
    positions.push(a[0], topY, a[1]);
    positions.push(b[0], topY, b[1]);
    positions.push(bxBot, botY, bzBot);
    positions.push(axBot, botY, azBot);
    uvs.push(0, 1, len * 0.4, 1, len * 0.4, 0, 0, 0);
    // Triangle (a, b, bBot) normal = (b-a) × (bBot-a); order it to face outward along (ox, oz)
    const nx = ox;
    const nz = oz;
    const e1x = b[0] - a[0];
    const e1y = 0;
    const e1z = b[1] - a[1];
    const e2x = bxBot - a[0];
    const e2y = botY - topY;
    const e2z = bzBot - a[1];
    const crx = e1y * e2z - e1z * e2y;
    const crz = e1x * e2y - e1y * e2x;
    if (crx * nx + crz * nz >= 0) {
      indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx, vIdx + 2, vIdx + 3);
    } else {
      indices.push(vIdx, vIdx + 2, vIdx + 1, vIdx, vIdx + 3, vIdx + 2);
    }
    vIdx += 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Ribbon along an [x, z, halfWidth] polyline (inset current, sill, pack-ice sheet), clipped at the rim
function makePolylineRibbonGeometry(points, yLevel, { widthScale = 1, extra = 0, uvAlong = 0.25 } = {}) {
  const n = points.length;
  const positions = [];
  const uvs = [];
  const indices = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const x = points[i][0];
    const z = points[i][1];
    const hw0 = Number.isFinite(points[i][2]) ? points[i][2] : 0.3;
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0];
    let tz = next[1] - prev[1];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const nx = -tz;
    const nz = tx;
    const hw = Math.max(0.02, hw0 * widthScale + extra);
    if (i > 0) acc += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
    positions.push(clamp(x + nx * hw, -INNER_HALF_W, INNER_HALF_W), yLevel, clamp(z + nz * hw, -INNER_HALF_D, INNER_HALF_D));
    positions.push(clamp(x - nx * hw, -INNER_HALF_W, INNER_HALF_W), yLevel, clamp(z - nz * hw, -INNER_HALF_D, INNER_HALF_D));
    uvs.push(0, acc * uvAlong, 1, acc * uvAlong);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  orientIndexedUp(geo);
  geo.computeVertexNormals();
  return geo;
}

// Polyline arc-length sampler (allocation-free reads into a scratch array)
function makePolylineSampler(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = cum[cum.length - 1] || 1;
  return {
    total,
    sample(f, out) {
      const d = clamp(f, 0, 1) * total;
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const a = points[i - 1];
      const b = points[i];
      const seg = cum[i] - cum[i - 1] || 1;
      const t = clamp((d - cum[i - 1]) / seg, 0, 1);
      out[0] = lerp(a[0], b[0], t);
      out[1] = lerp(a[1], b[1], t);
      out[2] = lerp(Number.isFinite(a[2]) ? a[2] : 0.3, Number.isFinite(b[2]) ? b[2] : 0.3, t);
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      out[3] = dx / l;
      out[4] = dz / l;
      return out;
    },
  };
}

// W6.1-A: pure-Node RGBA feather (soft falloff across width and at both ends) for the ford slush skirt
function makeSlushFeatherTexture(w = 32, h = 64) {
  const bytes = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const v = Math.abs(j / (h - 1) - 0.5) * 2;
    const ends = 1 - smoothstep(0.62, 1.0, v);
    for (let i = 0; i < w; i++) {
      const u = Math.abs(i / (w - 1) - 0.5) * 2;
      const side = 1 - smoothstep(0.3, 1.0, u);
      const n = 0.88 + 0.12 * hash2(i * 1.7, j * 2.3);
      const o = (j * w + i) * 4;
      bytes[o] = 255;
      bytes[o + 1] = 255;
      bytes[o + 2] = 255;
      bytes[o + 3] = Math.round(255 * side * ends * n);
    }
  }
  const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// W7-B: pure-Node radial feathered glow DataTexture for tight elongated ford beacon halos
function makeRadialGlowTexture(size = 64) {
  const bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const dy = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const r = Math.min(1, Math.hypot(dx, dy));
      const falloff = Math.pow(1 - r, 2.1) * (1 - smoothstep(0.72, 1.0, r));
      const o = (y * size + x) * 4;
      bytes[o] = 255;
      bytes[o + 1] = 255;
      bytes[o + 2] = 255;
      bytes[o + 3] = Math.round(255 * falloff);
    }
  }
  const tex = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// W7-B: soft feathered alpha DataTexture breaking up solid white backing behind the harbor boom
function makeBoomFeatherTexture(w = 32, h = 64) {
  const bytes = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const v = Math.abs(j / (h - 1) - 0.5) * 2;
    const ends = 1 - smoothstep(0.68, 1.0, v);
    for (let i = 0; i < w; i++) {
      const u = Math.abs(i / (w - 1) - 0.5) * 2;
      const side = Math.pow(1 - smoothstep(0.12, 1.0, u), 1.4);
      const breakUp = 0.62 + 0.38 * hash2(i * 2.1 + 4.3, j * 1.9 + 7.1);
      const o = (j * w + i) * 4;
      bytes[o] = 255;
      bytes[o + 1] = 255;
      bytes[o + 2] = 255;
      bytes[o + 3] = Math.round(255 * side * ends * breakUp);
    }
  }
  const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// W10: pure-Node wispy translucent Danube valley mist ribbon DataTexture (zero hard edges)
function makeMistTexture(w = 128, h = 64) {
  const bytes = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const v = j / (h - 1);
    const edgeV = Math.sin(v * Math.PI);
    const softV = Math.pow(Math.max(0, edgeV), 1.65);
    for (let i = 0; i < w; i++) {
      const u = i / (w - 1);
      const edgeU = Math.sin(u * Math.PI);
      const softU = Math.pow(Math.max(0, edgeU), 1.45);
      const fbm = periodicFbm(u * 1.4 + 0.13, v * 1.1 + 0.29, 3);
      const wisp = smoothstep(0.24, 0.78, fbm);
      const alpha = softU * softV * (0.35 + 0.65 * wisp);
      const o = (j * w + i) * 4;
      bytes[o] = 255;
      bytes[o + 1] = 255;
      bytes[o + 2] = 255;
      bytes[o + 3] = Math.round(clamp(alpha, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// W10: pure-Node repeating golden-ochre dusk water specular glint DataTexture
function makeDuskSheenTexture(w = 128, h = 256) {
  const bytes = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const waveA = Math.sin((v * 18 + periodicNoise(u, v, 4) * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      const waveB = periodicFbm(u * 2.0 + 0.19, v * 3.0 + 0.41, 4);
      const glint = Math.pow(clamp(waveA * 0.58 + waveB * 0.42, 0, 1), 3.6);
      const sparkle = smoothstep(0.54, 0.86, periodicNoise(u + 0.37, v + 0.61, 16)) * 0.35;
      const a = clamp(glint * 0.88 + sparkle * glint, 0, 1);
      const o = (y * w + x) * 4;
      bytes[o] = 255;
      bytes[o + 1] = 246;
      bytes[o + 2] = 220;
      bytes[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 3.0);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// Ragged unit disc / annulus outlines for persistent blast craters (deterministic)
function raggedRing(rng, count, rMin, rMax) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const r = lerp(rMin, rMax, rng());
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

// ── Node-Safe Procedural Canvas & Data Textures ──────────────────────────────
function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, wrap = THREE.RepeatWrapping } = {}) {
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  if (srgb && 'SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Crisp 4-step painted-woodblock toon gradient (wide carved tonal range: 96/150/212/255)
function buildToonGradientMap() {
  const bytes = new Uint8Array([
    96, 96, 96, 255,
    150, 150, 150, 255,
    212, 212, 212, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(bytes, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// ── W11 1887 Imperial Survey Cartographic & Grit Texture Pack ────────────────
// One shared, seamless, pure-JS RGBA pixel generator (identical bytes in browser & Node; no canvas):
//   colorMap  (sRGB)  : tea-stained rag paper, rotated strip-field parcels, copperplate contours,
//                       slope hachures, paper fibres, stipple grit & soot/cinder mottling
//   neutralMap(sRGB)  : same survey sheet, lighter patina + fine diagonal engraved crosshatch so
//                       Neutral keeps the bright rung and stays distinct from West in grayscale
//   bumpMap   (linear): engraved ink grooves, stipple pits, fibre ridges & furrow strips
//   roughnessMap (lin): matte rag paper (~0.86–1.0 × material roughness), inked lines a touch smoother
const SURVEY_GRIT_SIZE = 1024;
// World units per texture tile on province floors (faces carry uv = world * 0.55)
const SURVEY_GRIT_TILE_WORLD = 7.2;
const SURVEY_FACE_UV_SCALE = 0.55;

function makeTileLattice(period, seed) {
  const rng = createRng(seed);
  const lat = new Float32Array(period * period);
  for (let i = 0; i < lat.length; i++) lat[i] = rng();
  return { period, lat };
}

// Seamless smooth value noise on the unit tile (u, v in any range; wraps every 1.0)
function sampleTileLattice(L, u, v) {
  const p = L.period;
  const x = u * p;
  const y = v * p;
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fx = x - fx0;
  const fy = y - fy0;
  const x0 = ((fx0 % p) + p) % p;
  const y0 = ((fy0 % p) + p) % p;
  const x1 = x0 + 1 === p ? 0 : x0 + 1;
  const y1 = y0 + 1 === p ? 0 : y0 + 1;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = L.lat[y0 * p + x0];
  const b = L.lat[y0 * p + x1];
  const c = L.lat[y1 * p + x0];
  const d = L.lat[y1 * p + x1];
  const ab = a + (b - a) * sx;
  const cd = c + (d - c) * sx;
  return ab + (cd - ab) * sy;
}

// Fast integer white-noise hash in [0, 1)
function pixHash(x, y, salt) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Anti-aliased wrapped capsule stroke accumulated into a Float32 alpha buffer (max-blend)
function strokeCapsule(buf, size, x0, y0, x1, y1, width, alpha) {
  const r = width * 0.5;
  const minX = Math.floor(Math.min(x0, x1) - r - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + r + 1);
  const minY = Math.floor(Math.min(y0, y1) - r - 1);
  const maxY = Math.ceil(Math.max(y0, y1) + r + 1);
  const vx = x1 - x0;
  const vy = y1 - y0;
  const len2 = vx * vx + vy * vy || 1e-6;
  for (let py = minY; py <= maxY; py++) {
    const wy = ((py % size) + size) % size;
    for (let px = minX; px <= maxX; px++) {
      const cx = px + 0.5 - x0;
      const cy = py + 0.5 - y0;
      let t = (cx * vx + cy * vy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = cx - vx * t;
      const dy = cy - vy * t;
      const d = Math.sqrt(dx * dx + dy * dy);
      const cov = r + 0.5 - d;
      if (cov <= 0) continue;
      const a = alpha * (cov >= 1 ? 1 : cov);
      const wx = ((px % size) + size) % size;
      const o = wy * size + wx;
      if (a > buf[o]) buf[o] = a;
    }
  }
}

function strokeDisc(buf, size, cx, cy, rad, alpha) {
  strokeCapsule(buf, size, cx, cy, cx + 0.001, cy, rad * 2, alpha);
}

function buildSurveyGritPixels(size = SURVEY_GRIT_SIZE) {
  const N = size;
  const inv = 1 / N;
  const rng = createRng(1887110);

  // Fields: relief height (contours/hachures), tea-stain patina, soot mottling, parcel warp
  const hL = [makeTileLattice(2, 18871), makeTileLattice(4, 18872), makeTileLattice(8, 18873)];
  const pL = [makeTileLattice(3, 18874), makeTileLattice(6, 18875), makeTileLattice(12, 18876), makeTileLattice(24, 18877)];
  const sL = [makeTileLattice(10, 18878), makeTileLattice(20, 18879), makeTileLattice(40, 18880)];
  const wL = [makeTileLattice(5, 18881), makeTileLattice(5, 18882)];

  // 1. Relief height field H (periodic; smooth so copperplate contours stay clean)
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = y * inv;
    for (let x = 0; x < N; x++) {
      const u = x * inv;
      H[y * N + x] = sampleTileLattice(hL[0], u, v) * 0.56
        + sampleTileLattice(hL[1], u + 0.21, v + 0.37) * 0.30
        + sampleTileLattice(hL[2], u + 0.53, v + 0.11) * 0.14;
    }
  }

  // 2. Ink buffers (dark umber engraving, pale fibre bleach, stipple/cinder pits)
  const inkDark = new Float32Array(N * N);
  const inkLight = new Float32Array(N * N);
  const pits = new Float32Array(N * N);
  const hach = new Float32Array(N * N);
  const LEVELS = 15;
  const gradAt = (x, y) => {
    const xl = x === 0 ? N - 1 : x - 1;
    const xr = x === N - 1 ? 0 : x + 1;
    const yu = y === 0 ? N - 1 : y - 1;
    const yd = y === N - 1 ? 0 : y + 1;
    return [(H[y * N + xr] - H[y * N + xl]) * 0.5 * LEVELS, (H[yd * N + x] - H[yu * N + x]) * 0.5 * LEVELS];
  };

  // Lehmann slope hachures: short strokes down the fall line between contours, denser on steep ground
  const HSTEP = 11;
  for (let gy = 0; gy < N; gy += HSTEP) {
    for (let gx = 0; gx < N; gx += HSTEP) {
      const sx = (gx + rng() * HSTEP) | 0;
      const sy = (gy + rng() * HSTEP) | 0;
      const [ddx, ddy] = gradAt(sx % N, sy % N);
      const g = Math.hypot(ddx, ddy);
      const steep = smoothstep(0.016, 0.05, g);
      if (steep <= 0.02 || rng() > 0.35 + steep * 0.65) continue;
      const len = 6 + steep * 12;
      const nx = ddx / (g || 1);
      const ny = ddy / (g || 1);
      // W12.1: Lehmann hachures ×1.45 so the slope engraving reads at 1440×900 and 1:1 Buda close-up
      strokeCapsule(hach, N, sx, sy, sx - nx * len, sy - ny * len, 1.7 + steep * 0.9, (0.10 + steep * 0.14) * 1.45);
    }
  }

  // Weathered rag-paper fibres (short curved dark & pale threads)
  for (let i = 0; i < 2600; i++) {
    const x0 = rng() * N;
    const y0 = rng() * N;
    const a0 = rng() * Math.PI * 2;
    const len = 10 + rng() * 38;
    const bend = (rng() - 0.5) * 0.9;
    const xm = x0 + Math.cos(a0) * len * 0.5;
    const ym = y0 + Math.sin(a0) * len * 0.5;
    const x1 = xm + Math.cos(a0 + bend) * len * 0.5;
    const y1 = ym + Math.sin(a0 + bend) * len * 0.5;
    const dark = rng() < 0.55;
    const w = 1.0 + rng() * 0.8;
    const al = dark ? 0.05 + rng() * 0.06 : 0.08 + rng() * 0.08;
    const buf = dark ? inkDark : inkLight;
    strokeCapsule(buf, N, x0, y0, xm, ym, w, al);
    strokeCapsule(buf, N, xm, ym, x1, y1, w, al);
  }

  // Stipple grit + cinder flecks (weighted toward sooty patches)
  for (let i = 0; i < 11000; i++) {
    const x = rng() * N;
    const y = rng() * N;
    const soot = sampleTileLattice(sL[0], x * inv, y * inv);
    if (rng() > 0.35 + soot * 0.75) continue;
    const big = rng() < 0.03;
    strokeDisc(pits, N, x, y, big ? 1.3 + rng() * 1.2 : 0.5 + rng() * 0.8, big ? 0.20 + rng() * 0.12 : 0.08 + rng() * 0.16);
  }

  // Low-frequency fields (patina, soot, parcel warp) at half resolution, reused per 2×2 block
  const HN = N >> 1;
  const hInv = 1 / HN;
  const PAT = new Float32Array(HN * HN);
  const SOOT = new Float32Array(HN * HN);
  const WU = new Float32Array(HN * HN);
  const WV = new Float32Array(HN * HN);
  for (let y = 0; y < HN; y++) {
    const v = (y + 0.25) * hInv;
    for (let x = 0; x < HN; x++) {
      const u = (x + 0.25) * hInv;
      const o = y * HN + x;
      PAT[o] = sampleTileLattice(pL[0], u, v) * 0.30 + sampleTileLattice(pL[1], u + 0.3, v + 0.7) * 0.34
        + sampleTileLattice(pL[2], u + 0.6, v + 0.2) * 0.22 + sampleTileLattice(pL[3], u + 0.9, v + 0.5) * 0.14;
      SOOT[o] = sampleTileLattice(sL[0], u, v) * 0.55 + sampleTileLattice(sL[1], u + 0.4, v + 0.8) * 0.30
        + sampleTileLattice(sL[2], u + 0.7, v + 0.1) * 0.15;
      WU[o] = (sampleTileLattice(wL[0], u, v) - 0.5) * 0.12;
      WV[o] = (sampleTileLattice(wL[1], u, v) - 0.5) * 0.12;
    }
  }

  const color = new Uint8Array(N * N * 4);
  const neutral = new Uint8Array(N * N * 4);
  const bump = new Uint8Array(N * N * 4);
  const rough = new Uint8Array(N * N * 4);

  // Aged survey rag paper & umber-sepia copperplate ink
  const PAPER_R = 249, PAPER_G = 242, PAPER_B = 227;
  const INK_R = 76, INK_G = 60, INK_B = 46;
  const PARCELS = 6;
  const XH = 27; // neutral engraved crosshatch pitch (px)

  for (let y = 0; y < N; y++) {
    const v = y * inv;
    for (let x = 0; x < N; x++) {
      const u = x * inv;
      const o = y * N + x;

      const ho = (y >> 1) * HN + (x >> 1);
      // Tea-stained watercolour patina with soft tide-line blooms
      const pat = PAT[ho];
      const patN = clamp((pat - 0.28) / 0.44, 0, 1);
      const tide = Math.exp(-Math.pow((pat - 0.47) / 0.010, 2)) * 0.05 + Math.exp(-Math.pow((pat - 0.62) / 0.008, 2)) * 0.04;

      // Soot / cinder mottling
      const sootF = SOOT[ho];
      const soot = smoothstep(0.56, 0.80, sootF);

      // Rotated strip-field parcel patchwork beneath the wash (domain-warped, seamless cell grid)
      const wu = u + WU[ho];
      const wv = v + WV[ho];
      // staggered estate rows so field boundaries never line up into a survey grid
      const cv = wv * PARCELS;
      const cj = Math.floor(cv);
      const cellJ = ((cj % PARCELS) + PARCELS) % PARCELS;
      const cu = wu * PARCELS + pixHash(cellJ, 5, 67) * 0.9;
      const ci = Math.floor(cu);
      const fu = cu - ci;
      const fv = cv - cj;
      const cellI = ((ci % PARCELS) + PARCELS) % PARCELS;
      const ch = pixHash(cellI, cellJ, 71);
      const ang = (Math.floor(ch * 6) / 6) * Math.PI + 0.21;
      const freq = 5 + Math.floor(pixHash(cellI, cellJ, 73) * 6);
      const along = fu * Math.cos(ang) + fv * Math.sin(ang);
      const strip = Math.sin(along * freq * Math.PI * 2);
      const fieldTint = 1 + (pixHash(cellI, cellJ, 79) - 0.5) * 0.075;
      const edgePx = Math.min(fu, 1 - fu, fv, 1 - fv) * (N / PARCELS);
      const hedge = edgePx < 1.8 ? (1 - edgePx / 1.8) * 0.068 * (0.4 + pixHash(cellI, cellJ, 83)) : 0;

      // Copperplate contour lines (index contour every 5th level)
      const xl = x === 0 ? N - 1 : x - 1;
      const xr = x === N - 1 ? 0 : x + 1;
      const yu = y === 0 ? N - 1 : y - 1;
      const yd = y === N - 1 ? 0 : y + 1;
      const gx = (H[y * N + xr] - H[y * N + xl]) * 0.5 * LEVELS;
      const gy = (H[yd * N + x] - H[yu * N + x]) * 0.5 * LEVELS;
      const g = Math.sqrt(gx * gx + gy * gy);
      const f = H[o] * LEVELS;
      const fr = Math.round(f);
      const dPx = Math.abs(f - fr) / Math.max(g, 1e-4);
      const isIndex = ((fr % 5) + 5) % 5 === 0;
      const halfW = isIndex ? 1.15 : 0.85;
      const contour = clamp(halfW + 0.5 - dPx, 0, 1) * smoothstep(0.004, 0.010, g) * (isIndex ? 0.45 : 0.33); // W12.1: bolder 1887 copperplate engraving

      const grain = pixHash(x, y, 7) - 0.5;
      const grain2 = pixHash(x >> 1, y >> 1, 11) - 0.5;

      // Base shade: macro patina 0.80..1.04, tide lines, parcel tint & furrow strips, grain, soot
      // (most macro tone lives in non-repeating world-space vertex colour; the tile keeps a gentle wash)
      let shade = (0.86 + patN * 0.17 - tide) * fieldTint * (1 + strip * 0.028) * (1 - hedge)
        + grain * 0.035 + grain2 * 0.03;
      shade *= 1 - soot * 0.055;
      const nShade = 1 - (1 - Math.min(shade, 1.0)) * 0.62 + grain * 0.01;

      const engrave = Math.max(contour, hach[o]);
      const darkA = Math.min(0.85, engrave + inkDark[o] + pits[o]);
      const lightA = inkLight[o];

      // Colour sheet
      let r = PAPER_R * shade * (1 - soot * 0.015);
      let gg = PAPER_G * shade * (1 - soot * 0.03);
      let b = PAPER_B * shade;
      r += (255 - r) * lightA; gg += (252 - gg) * lightA; b += (243 - b) * lightA;
      r += (INK_R - r) * darkA; gg += (INK_G - gg) * darkA; b += (INK_B - b) * darkA;
      const p4 = o * 4;
      color[p4] = r > 255 ? 255 : r < 0 ? 0 : r;
      color[p4 + 1] = gg > 255 ? 255 : gg < 0 ? 0 : gg;
      color[p4 + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
      color[p4 + 3] = 255;

      // Neutral sheet: lighter wash, softer ink, fine diagonal engraved crosshatch
      const d1 = ((x + y) % XH + XH) % XH;
      const d2 = ((x - y) % XH + XH) % XH;
      const xh = (Math.min(d1, XH - d1) < 0.9 ? 1 : 0) + (Math.min(d2, XH - d2) < 0.9 ? 1 : 0);
      const nDarkA = Math.min(0.7, engrave * 0.7 + inkDark[o] * 0.8 + pits[o] * 0.7 + xh * 0.075);
      let nr = 253 * nShade, ng = 249 * nShade, nb = 239 * nShade;
      nr += (255 - nr) * lightA * 0.6; ng += (253 - ng) * lightA * 0.6; nb += (246 - nb) * lightA * 0.6;
      nr += (INK_R - nr) * nDarkA; ng += (INK_G - ng) * nDarkA; nb += (INK_B - nb) * nDarkA;
      neutral[p4] = nr > 255 ? 255 : nr < 0 ? 0 : nr;
      neutral[p4 + 1] = ng > 255 ? 255 : ng < 0 ? 0 : ng;
      neutral[p4 + 2] = nb > 255 ? 255 : nb < 0 ? 0 : nb;
      neutral[p4 + 3] = 255;

      // Bump: engraved grooves & pits pressed into the sheet, fibre ridges, furrow strips, tooth
      const h = 0.56 + (patN - 0.5) * 0.10 + strip * 0.05 + grain * 0.12 + grain2 * 0.08
        + lightA * 0.35 - inkDark[o] * 0.4 - engrave * 1.05 - pits[o] * 1.1 - soot * 0.05 - hedge * 0.6;
      const hb = (h < 0 ? 0 : h > 1 ? 1 : h) * 255;
      bump[p4] = hb; bump[p4 + 1] = hb; bump[p4 + 2] = hb; bump[p4 + 3] = 255;

      // Roughness: matte paper tooth; inked strokes slightly burnished, soot chalky
      const rv = clamp(0.95 + grain * 0.06 + soot * 0.05 - engrave * 0.28 - (1 - patN) * 0.04, 0.78, 1.0) * 255;
      rough[p4] = rv; rough[p4 + 1] = rv; rough[p4 + 2] = rv; rough[p4 + 3] = 255;
    }
  }

  return { size: N, color, neutral, bump, rough };
}

function surveyDataTexture(bytes, size, { srgb, repeat }) {
  const tex = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.repeat.set(repeat, repeat);
  if (srgb && 'SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Pixels are read-only after generation: memoise so repeated makeLand() (tests, HMR) skip the ~200 ms pass
let _surveyGritPixelCache = null;
function buildSurveyGritTextures() {
  if (!_surveyGritPixelCache) _surveyGritPixelCache = buildSurveyGritPixels(SURVEY_GRIT_SIZE);
  const px = _surveyGritPixelCache;
  const repeat = 1 / (SURVEY_FACE_UV_SCALE * SURVEY_GRIT_TILE_WORLD);
  return {
    pixels: px,
    colorMap: surveyDataTexture(px.color, px.size, { srgb: true, repeat }),
    neutralMap: surveyDataTexture(px.neutral, px.size, { srgb: true, repeat }),
    bumpMap: surveyDataTexture(px.bump, px.size, { srgb: false, repeat }),
    roughnessMap: surveyDataTexture(px.rough, px.size, { srgb: false, repeat }),
  };
}

// Dark weathered-oak war-room desk planks (pure-JS, 512², sRGB #1c1612 – #282019 with plank seams)
function buildOakDeskTexture(size = 512) {
  const N = size;
  const inv = 1 / N;
  const bytes = new Uint8Array(N * N * 4);
  const PLANKS = 6;
  const ringL = makeTileLattice(4, 18890);
  const fineL = makeTileLattice(32, 18891);
  const knotL = makeTileLattice(8, 18892);
  for (let y = 0; y < N; y++) {
    const v = y * inv;
    const plank = Math.floor(v * PLANKS);
    const fv = v * PLANKS - plank;
    const pOff = pixHash(plank, 3, 91);
    const seamPx = Math.min(fv, 1 - fv) * (N / PLANKS);
    const seam = seamPx < 1.6 ? 1 - seamPx / 1.6 : 0;
    for (let x = 0; x < N; x++) {
      const u = x * inv;
      const warp = sampleTileLattice(ringL, u + pOff, v) * 0.9;
      const ring = Math.sin((fv * 9 + warp * 6 + pOff * 13) * Math.PI * 2);
      const fine = sampleTileLattice(fineL, u * 0.25 + pOff, v * 4 % 1) - 0.5;
      const knot = smoothstep(0.78, 0.92, sampleTileLattice(knotL, u + pOff * 3, v));
      const grain = pixHash(x, y, 17) - 0.5;
      const t = clamp(0.5 + ring * 0.22 + fine * 0.35 + grain * 0.18 + (pOff - 0.5) * 0.3 - knot * 0.5, 0, 1);
      // #1c1612 (28,22,18) → #282019 (40,32,25)
      let r = 28 + 12 * t;
      let g = 22 + 10 * t;
      let b = 18 + 7 * t;
      const dark = 1 - seam * 0.45;
      const o = (y * N + x) * 4;
      bytes[o] = r * dark;
      bytes[o + 1] = g * dark;
      bytes[o + 2] = b * dark;
      bytes[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(bytes, N, N, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Non-periodic world-space value-noise fbm for macro soil patina in face vertex colours
function worldValueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}

function worldSoilFbm(x, z) {
  return worldValueNoise(x * 0.31 + 11.3, z * 0.31 - 4.7) * 0.55
    + worldValueNoise(x * 0.74 - 2.1, z * 0.74 + 8.9) * 0.30
    + worldValueNoise(x * 1.9 + 5.5, z * 1.9 + 1.3) * 0.15;
}

// W7-B: pure-Node emissiveMap frost rime for East winter faces — base #000000 (zero darkening),
// soft cool-frost branching veins (#ffeef0 / #d8e8f0) and sparse rime speckles so frost lightens oxblood.
function buildEastFrostTexture() {
  const size = 256;
  const bytes = new Uint8Array(size * size * 4);
  // Base is pure #000000 with alpha 255
  for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255;

  const blendPx = (px, py, r, g, b, a) => {
    if (a <= 0) return;
    const x = ((Math.round(px) % size) + size) % size;
    const y = ((Math.round(py) % size) + size) % size;
    const o = (y * size + x) * 4;
    bytes[o] = Math.min(255, Math.round(bytes[o] + r * a));
    bytes[o + 1] = Math.min(255, Math.round(bytes[o + 1] + g * a));
    bytes[o + 2] = Math.min(255, Math.round(bytes[o + 2] + b * a));
  };

  const paintDisc = (cx, cy, rad, r, g, b, alpha) => {
    const ri = Math.ceil(rad);
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rad) continue;
        const w = (1 - d / Math.max(0.001, rad)) * alpha;
        blendPx(cx + dx, cy + dy, r, g, b, w);
      }
    }
  };

  const rng = createRng(188731);
  // Branching cool-frost veins (#ffeef0 warm frost rim and #d8e8f0 icy rime)
  for (let i = 0; i < 32; i++) {
    let x = rng() * size;
    let y = rng() * size;
    let ang = rng() * Math.PI * 2;
    const cool = i % 2 === 0;
    const vr = cool ? 216 : 255;
    const vg = cool ? 232 : 238;
    const vb = cool ? 240 : 240;
    const rad = 0.8 + rng() * 0.9;
    const alpha = 0.35 + rng() * 0.35;
    for (let sgi = 0; sgi < 6; sgi++) {
      ang += (rng() - 0.5) * 1.25;
      const len = 8 + rng() * 20;
      const steps = Math.max(4, Math.ceil(len * 1.4));
      const nx = x + Math.cos(ang) * len;
      const ny = y + Math.sin(ang) * len;
      for (let st = 0; st <= steps; st++) {
        const f = st / steps;
        paintDisc(lerp(x, nx, f), lerp(y, ny, f), rad, vr, vg, vb, alpha * 0.45);
      }
      x = nx;
      y = ny;
    }
  }
  // Sparse frost rime speckles
  for (let i = 0; i < 110; i++) {
    const cool = i % 3 !== 0;
    paintDisc(
      rng() * size,
      rng() * size,
      1.0 + rng() * 2.4,
      cool ? 216 : 255,
      cool ? 232 : 238,
      240,
      0.22 + rng() * 0.28,
    );
  }

  const tex = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Luminous mid-value slate-petrol Danube water currents (bright neutral base so #2e6170 is NEVER crushed black!)
function buildWaterTexture() {
  const c = makeCanvas(256, 512);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const rng = createRng(188702);

  // High neutral base keeps material tint (#2e6170) true instead of darkening it
  ctx.fillStyle = '#e8f0f2';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle mid-tone current troughs
  for (let i = 0; i < 48; i++) {
    const xBase = 6 + rng() * 244;
    const yStart = rng() * 512;
    const segLen = 64 + rng() * 160;
    ctx.strokeStyle = `rgba(148, 178, 186, ${0.28 + rng() * 0.18})`;
    ctx.lineWidth = 2.0 + rng() * 3.2;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      const y = (yStart + f * segLen) % 512;
      const x = xBase + Math.sin(f * Math.PI * 2) * 3.8;
      if (s === 0 || y < 22) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Crisp pale woodblock ripple lines (reads cleanly in both color & grayscale!)
  for (let i = 0; i < 72; i++) {
    const xBase = 8 + rng() * 240;
    const yStart = rng() * 512;
    const segLen = 40 + rng() * 120;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 + rng() * 0.34})`;
    ctx.lineWidth = 1.2 + rng() * 1.8;
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const y = (yStart + f * segLen) % 512;
      const x = xBase + Math.sin(f * Math.PI * 2 + 0.6) * 2.8;
      if (s === 0 || y < 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return finalizeTexture(c, { repeatX: 2.0, repeatY: 3.0, srgb: true });
}

// Grounded dark-earth & coal-slate woodblock texture for Bánya colliery terrace
function buildCollieryTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const rng = createRng(188766);

  ctx.fillStyle = '#ddd6cc';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 8 + rng() * 34;
    const h = 3 + rng() * 8;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(65, 52, 40, 0.18)' : 'rgba(255, 248, 236, 0.14)';
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = 'rgba(30, 26, 22, 0.22)';
  ctx.lineWidth = 1.0;
  for (let y = 8; y < size; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rng() - 0.5) * 4);
    ctx.stroke();
  }
  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}

// High-contrast cracked blue-white pack-ice texture for Free Port closure
function buildPackIceTexture(opts = {}) {
  const size = 256;
  const c = makeCanvas(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const rng = createRng(188799);
  const frost = Boolean(opts.frost);
  const base = frost ? PALETTE.packIceFrostLight : PALETTE.packIceLight;
  const rim = frost ? PALETTE.packIceFrostRim : PALETTE.packIceRim;
  const dark = frost ? PALETTE.packIceFrostDark : PALETTE.packIceDark;
  // getHexString() returns display sRGB (THREE.Color stores linear components)
  const rgba = (c, a) => {
    const h = parseInt(c.getHexString(), 16);
    return `rgba(${(h >> 16) & 255}, ${(h >> 8) & 255}, ${h & 255}, ${a})`;
  };

  // W7.2: deep petrol-slate pack ice (#3b5868 apron, #537384 rim shards, #263d4a inner floes);
  // the frost variant keeps the W7.1 cool river-ice palette for the Frost-season shoreline skim
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 14 + rng() * 38;
    ctx.fillStyle = rng() > 0.48 ? rgba(rim, frost ? 0.40 : 0.34) : rgba(dark, 0.38);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s, y + (rng() - 0.5) * s * 0.8);
    ctx.lineTo(x + s * 0.4, y + s * 0.78);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 20; i++) {
    let x = rng() * size;
    let y = rng() * size;
    let ang = rng() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(44, 72, 86, 0.48)';
    ctx.lineWidth = 1.4 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      ang += (rng() - 0.5) * 1.0;
      const len = 16 + rng() * 32;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return finalizeTexture(c, { repeatX: 1.5, repeatY: 1.5, srgb: true });
}

// Cracked-ice & packed-snow rut canvas texture for Northern Ford solid frozen ice road
function buildFordIceTexture() {
  const w = 128;
  const h = 512;
  const c = makeCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const rng = createRng(188755);

  ctx.fillStyle = '#d4e6ed';
  ctx.fillRect(0, 0, w, h);

  // Subtle fractured glacial pressure planes
  for (let i = 0; i < 36; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rx = 18 + rng() * 34;
    const ry = 22 + rng() * 48;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(246, 250, 252, 0.48)' : 'rgba(92, 134, 150, 0.22)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rx, y + (rng() - 0.5) * ry * 0.7);
    ctx.lineTo(x + rx * 0.35, y + ry);
    ctx.closePath();
    ctx.fill();
  }

  // Two parallel packed-snow sleigh / supply-wagon wheel ruts running north-south
  for (const rutX of [w * 0.34, w * 0.66]) {
    ctx.fillStyle = 'rgba(248, 252, 255, 0.72)';
    ctx.fillRect(rutX - 6, 0, 12, h);
    ctx.strokeStyle = 'rgba(34, 62, 72, 0.44)';
    ctx.lineWidth = 2.0;
    for (const edgeOff of [-6, 6]) {
      ctx.beginPath();
      for (let y = 0; y <= h; y += 16) {
        const x = rutX + edgeOff + Math.sin(y * 0.04 + rutX) * 1.1;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Crisp branching dark-petrol ice stress cracks across the frozen sheet
  for (let i = 0; i < 18; i++) {
    let x = rng() * w;
    let y = rng() * h;
    let ang = (rng() - 0.5) * 1.2 + (rng() > 0.5 ? 0 : Math.PI);
    ctx.strokeStyle = 'rgba(22, 46, 50, 0.54)';
    ctx.lineWidth = 1.15 + rng() * 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      ang += (rng() - 0.5) * 0.9;
      const len = 10 + rng() * 20;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}

// Rich museum-cabinet walnut woodgrain texture (flowing cathedral swirls + satin sheen + pores)
function buildWalnutTexture() {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const cathedral = Math.sin(u * Math.PI * 2 * 1.5) * 0.22 + Math.cos(u * Math.PI * 2 * 3.0) * 0.06;
      const ringNoise = periodicFbm(u + 0.11, v + 0.23, 4) * 0.28;
      const ring = Math.sin((v * 9.5 + cathedral + ringNoise) * Math.PI * 2) * 0.5 + 0.5;
      const sheen = Math.sin(u * Math.PI * 2 * 2 + 0.4) * 0.06;
      const pore = (hash2(x * 0.4, y * 1.9) - 0.5) * 0.09;

      // Warm chestnut-walnut mid-tone to dark espresso grain lines
      const t = clamp(ring * 0.72 + sheen + pore + 0.12, 0.0, 1.0);
      const idx = (y * w + x) * 4;
      d[idx] = Math.round(lerp(42, 98, t));
      d[idx + 1] = Math.round(lerp(24, 62, t));
      d[idx + 2] = Math.round(lerp(15, 39, t));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Fine dark open-grain walnut pores running along the rail length
  const rng = createRng(188704);
  for (let i = 0; i < 820; i++) {
    ctx.fillStyle = rng() > 0.35 ? 'rgba(18, 10, 5, 0.24)' : 'rgba(138, 96, 58, 0.11)';
    ctx.fillRect(rng() * w, rng() * h, 18 + rng() * 52, rng() > 0.85 ? 2 : 1);
  }
  return finalizeTexture(c, { repeatX: 2.0, repeatY: 1, srgb: true });
}

// Refined engraved cartographic map-border scale ticks
function buildScaleBorderTexture() {
  const c = makeCanvas(1024, 64);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(0, 0, 1024, 64);

  ctx.fillStyle = '#b48f40';
  ctx.fillRect(0, 4, 1024, 3);
  ctx.fillRect(0, 57, 1024, 3);

  const count = 32;
  const step = 1024 / count;
  for (let i = 0; i < count; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(196, 162, 88, 0.44)';
      ctx.fillRect(i * step + 1, 14, step - 2, 36);
    } else {
      ctx.fillStyle = 'rgba(22, 46, 50, 0.32)';
      ctx.fillRect(i * step + 1, 14, step - 2, 36);
    }
    ctx.fillStyle = 'rgba(232, 218, 184, 0.46)';
    ctx.fillRect(i * step, 10, 2, 44);
  }
  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}
// ── SMS Maros — 1887 Danube Casemate Ironclad River Monitor (High-Contrast) ──
function buildSmsMaros(regGeo, regMat, toonMap) {
  const root = new THREE.Group();
  root.name = 'sms-maros-monitor';

  const hullMat = regMat(new THREE.MeshToonMaterial({ color: PALETTE.marosHull, gradientMap: toonMap }));
  const hullDarkMat = regMat(new THREE.MeshToonMaterial({ color: PALETTE.marosHullDark, gradientMap: toonMap }));
  const deckHouseMat = regMat(new THREE.MeshToonMaterial({ color: PALETTE.marosIvory, gradientMap: toonMap }));
  const gunMat = regMat(new THREE.MeshToonMaterial({ color: PALETTE.marosGun, gradientMap: toonMap }));
  const inkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink, side: THREE.BackSide }));
  const brassMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.brassBright, roughness: 0.34, metalness: 0.68 }));
  const ensignMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.marosIvory, side: THREE.DoubleSide }));
  const ensignStripeMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.inkCharcoal, side: THREE.DoubleSide }));

  // Beveled mid-slate monitor hull (+Z bow forward when patrolling south)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 0.56);
  hullShape.lineTo(0.16, 0.28);
  hullShape.lineTo(0.17, -0.34);
  hullShape.lineTo(0.12, -0.52);
  hullShape.lineTo(-0.12, -0.52);
  hullShape.lineTo(-0.17, -0.34);
  hullShape.lineTo(-0.16, 0.28);
  hullShape.closePath();

  const hullGeo = regGeo(new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 2,
  }));
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.rotateY(Math.PI);

  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.castShadow = true;
  root.add(hullMesh);

  // Bold dark petrol-ink (#162e32) hull outline + solid waterline collar for pack-ice & slate-water pop
  const hullInk = new THREE.Mesh(hullGeo, inkMat);
  hullInk.scale.set(1.08, 1.10, 1.05);
  root.add(hullInk);

  const collarInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink }));
  const collarGeo = regGeo(new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.044,
    bevelEnabled: false,
  }));
  collarGeo.rotateX(-Math.PI / 2);
  collarGeo.rotateY(Math.PI);
  const waterlineCollar = new THREE.Mesh(collarGeo, collarInkMat);
  waterlineCollar.position.set(0, -0.008, 0);
  waterlineCollar.scale.set(1.13, 1.0, 1.07);
  waterlineCollar.name = 'sms-maros-waterline-collar';
  root.add(waterlineCollar);

  // Crisp frosted ivory-brass hull gunwale/rim highlight (#f2ecde) for Deep Freeze pack-ice pop
  const rimShape = new THREE.Shape();
  rimShape.moveTo(0, 0.57);
  rimShape.lineTo(0.175, 0.285);
  rimShape.lineTo(0.185, -0.345);
  rimShape.lineTo(0.132, -0.53);
  rimShape.lineTo(-0.132, -0.53);
  rimShape.lineTo(-0.185, -0.345);
  rimShape.lineTo(-0.175, 0.285);
  rimShape.closePath();
  const rimHole = new THREE.Path();
  rimHole.moveTo(0, 0.48);
  rimHole.lineTo(0.125, 0.25);
  rimHole.lineTo(0.132, -0.32);
  rimHole.lineTo(0.088, -0.47);
  rimHole.lineTo(-0.088, -0.47);
  rimHole.lineTo(-0.132, -0.32);
  rimHole.lineTo(-0.125, 0.25);
  rimHole.closePath();
  rimShape.holes.push(rimHole);
  const rimGeo = regGeo(new THREE.ExtrudeGeometry(rimShape, { depth: 0.022, bevelEnabled: false }));
  rimGeo.rotateX(-Math.PI / 2);
  rimGeo.rotateY(Math.PI);
  const hullRim = new THREE.Mesh(rimGeo, deckHouseMat);
  hullRim.position.set(0, 0.094, 0);
  hullRim.name = 'sms-maros-rim-highlight';
  root.add(hullRim);

  // Crisp ivory raised deck strip for instant readability against slate water & pack ice
  const deckGeo = regGeo(new THREE.BoxGeometry(0.24, 0.026, 0.78));
  const deckStrip = new THREE.Mesh(deckGeo, deckHouseMat);
  deckStrip.position.set(0, 0.110, -0.01);
  root.add(deckStrip);

  // Bright frosted ivory bow chevron strip
  const bowTrim = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.06, 0.024, 0.20)), deckHouseMat);
  bowTrim.position.set(0, 0.112, 0.42);
  root.add(bowTrim);

  // Bright ivory armored casemate deckhouse with brass brow rim & dark ink edge
  const caseGeo = regGeo(new THREE.CylinderGeometry(0.098, 0.132, 0.11, 6));
  caseGeo.scale(0.98, 1.0, 1.40);
  const casemate = new THREE.Mesh(caseGeo, deckHouseMat);
  casemate.position.set(0, 0.155, 0.04);
  casemate.castShadow = true;
  casemate.name = 'sms-maros-deckhouse';
  root.add(casemate);

  const caseInk = new THREE.Mesh(caseGeo, inkMat);
  caseInk.position.copy(casemate.position);
  caseInk.scale.set(1.08, 1.08, 1.07);
  root.add(caseInk);

  const browGeo = regGeo(new THREE.CylinderGeometry(0.106, 0.106, 0.022, 6));
  browGeo.scale(0.98, 1.0, 1.38);
  const brow = new THREE.Mesh(browGeo, brassMat);
  brow.position.set(0, 0.212, 0.04);
  root.add(brow);

  // Bright brass forward turret drum + twin dark guns with brass muzzle rings
  const turretGeo = regGeo(new THREE.CylinderGeometry(0.068, 0.078, 0.07, 10));
  const turret = new THREE.Mesh(turretGeo, brassMat);
  turret.position.set(0, 0.245, 0.08);
  turret.castShadow = true;
  turret.name = 'sms-maros-turret';
  root.add(turret);

  const barrelGeo = regGeo(new THREE.CylinderGeometry(0.015, 0.020, 0.21, 8));
  barrelGeo.rotateX(Math.PI / 2);
  const muzzleGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.028, 8));
  muzzleGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.032, 0.032]) {
    const barrel = new THREE.Mesh(barrelGeo, gunMat);
    barrel.position.set(sx, 0.242, 0.21);
    root.add(barrel);
    const ring = new THREE.Mesh(muzzleGeo, brassMat);
    ring.position.set(sx, 0.242, 0.305);
    root.add(ring);
  }

  // Prominent high-contrast pale-cream funnel with dark soot crown
  const funnelGeo = regGeo(new THREE.CylinderGeometry(0.040, 0.044, 0.24, 10));
  const funnel = new THREE.Mesh(funnelGeo, deckHouseMat);
  funnel.position.set(0, 0.215, -0.15);
  funnel.castShadow = true;
  funnel.name = 'sms-maros-funnel';
  root.add(funnel);
  const funnelInk = new THREE.Mesh(funnelGeo, inkMat);
  funnelInk.position.copy(funnel.position);
  funnelInk.scale.set(1.12, 1.03, 1.12);
  root.add(funnelInk);
  const soot = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.043, 0.042, 0.045, 10)), hullDarkMat);
  soot.position.set(0, 0.32, -0.15);
  root.add(soot);

  // Pilot mast + crisp ivory Danube ensign
  const mast = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.010, 0.012, 0.27, 6)), hullDarkMat);
  mast.position.set(0, 0.215, -0.35);
  root.add(mast);
  const flag = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.16, 0.088)), ensignMat);
  flag.position.set(0, 0.305, -0.43);
  flag.rotation.y = Math.PI / 2;
  root.add(flag);
  const flagBar = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.16, 0.026)), ensignStripeMat);
  flagBar.position.set(0.002, 0.305, -0.43);
  flagBar.rotation.y = Math.PI / 2;
  root.add(flagBar);

  // Soft white bow V-wake + trailing chevron (hidden & 0 opacity when frozen)
  const wakeMat = regMat(new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  }));
  const wakeOuterMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.foam,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  }));
  const wakeGroup = new THREE.Group();
  const wakeCoreGeo = regGeo(new THREE.PlaneGeometry(0.048, 0.62).rotateX(-Math.PI / 2));
  const wakeOuterGeo = regGeo(new THREE.PlaneGeometry(0.072, 0.80).rotateX(-Math.PI / 2));
  const bowGeo = regGeo(new THREE.PlaneGeometry(0.036, 0.22).rotateX(-Math.PI / 2));
  for (const side of [-1, 1]) {
    const core = new THREE.Mesh(wakeCoreGeo, wakeMat);
    core.position.set(side * 0.19, 0.014, -0.68);
    core.rotation.y = side * 0.34;
    wakeGroup.add(core);

    const outer = new THREE.Mesh(wakeOuterGeo, wakeOuterMat);
    outer.position.set(side * 0.26, 0.011, -0.78);
    outer.rotation.y = side * 0.42;
    wakeGroup.add(outer);

    const bow = new THREE.Mesh(bowGeo, wakeMat);
    bow.position.set(side * 0.10, 0.015, 0.49);
    bow.rotation.y = -side * 0.52;
    wakeGroup.add(bow);
  }
  root.add(wakeGroup);

  // 1.35× presence: bold dark-iron hull reads instantly against the darkened Danube
  root.scale.setScalar(MAROS_SCALE);
  root.userData.wakeGroup = wakeGroup;
  root.userData.wakeMat = wakeMat;
  root.userData.wakeOuterMat = wakeOuterMat;
  root.userData.flag = flag;
  return root;
}

// ── Main Factory ─────────────────────────────────────────────────────────────
const MAROS_SCALE = 1.35;
const CRATER_POOL_SIZE = 32;
const SLAM_DURATION = 0.38;
const PULSE_DURATION = 1.8;
const CRATER_EMBER_DURATION = 2.6;
const CRATER_EMBER_REST = 0.38;
// W5-A: one ragged bowl per encounter, capped by province size (no 0.95 floor pile-up)
const CRATER_MIN_RADIUS = 0.32;
const CRATER_DEFAULT_RADIUS = 0.72;
const CRATER_MAX_FACE_FRAC = 0.18;
// W8-B: light dry scattered blast ash over matte parchment / winter snow (never an oil spill)
const CRATER_SOOT_FRESH = 0.30;
// W8.1-A torn artillery-blasted lip: ±18–24% notched blast scallops on the outer rim crest
const CRATER_LIP_NOTCH = [0.18, 0.24];
const CRATER_RUBBLE_SCALE = 1.25; // masonry / basalt chunk size boost
const CRATER_LIP_RUBBLE_EXTRA = 3; // + asymmetric cluster of chunks sitting on the torn lip
// W7.2 Deep Freeze pack-ice translucency (sheet + floes)
const PACK_ICE_BASE_OPACITY = 0.52;
const PACK_ICE_FLOE_OPACITY = 0.62;
const CRATER_SOOT_OLD = 0.22;
// W5.1-A: ember glow is a tight inner spark cluster (outer radius in unit-crater space)
const CRATER_EMBER_MAX_R = 0.14;
// W5.1-A: per-province crater anchors (offset from p.at) on clean dry ground clear of badges & bridges.
// Free Port: northwest quadrant, away from the ◇ badge / garrison stand and the southern bridge edge.
// W6-A: nudged west, clear of the dock plinth (x >= 0.42), the ◇ badge and the dashed target ring.
// W6.2-A: curated dry-ground anchors (Node-verified inside each polygon, off water, >= 1.39 from rail
// centrelines, clear of building/stand/badge footprints and >= 5.0 from the harbor boom):
// Vác south of the stand (off the northern castle-spur/orchard tracks), Iron Island east flank (away
// from the southern harbor boom + western causeway), Csepel/Soroksár/Pest southern dry ground.
// W7.2: port & island nudged inward from the eastern waterline (Node grid search: port distWater
// 0.82 → 1.00 with the centre held just east of the 2.45-wide plinth; island 0.90 → 1.09).
// W7.3: port moved out of the dock crane's long ESE afternoon cast shadow onto the sunny NW apron
// (west of the 1.8-wide dock plinth, north of the west bridge). Node grid search: dx < -0.65,
// centre sunlit, plinth clearance 0.40, rails 1.17, distWater 0.98, 0 wet vertices post-clamp.
export const CRATER_SAFE_SPOTS = {
  port: [-1.3, -1.0],
  wHub: [-0.4, 2.75],
  island: [1.14, -1.42],
  wWorks: [-1.85, 1.55],
  eWorks: [-1.65, 1.5],
  eHub: [0.5, 2.65],
};
const PINE_SNOW_SAGE_BLEND = 0.20;
const NEUTRAL_EMISSIVE_FLOOR = 0.20;
// W11 matte PBR floors: MeshToon's 4-step gradient lit the flat floor at 0.83 for BOTH the low NW sun
// (N·L 0.49) and the rim (N·L 0.32); Lambert gives N·L. Luminance-weighted toon/PBR irradiance ratio is
// ≈1.68 under the autumn rig, so floor/skirt/river albedos carry this parity gain (slightly under 1.68 so
// the weathered palette reads a touch deeper, never muddier than the old cel slabs).
const PBR_TOON_PARITY = 1.62;
// Skirts lost toon's back-face floor (0.38–0.59 irradiance on shaded sides): warm self-bounce instead
const SKIRT_BOUNCE = 0.34;
const SURVEY_BUMP_SCALE = 0.095; // W12.1: deeper engraved relief (never smooth matte)
const SURVEY_ROUGHNESS = 0.90;
// Face vertex-colour grid (world units) so border AO, rail AO & soil patina interpolate smoothly
const FACE_GRID_CELL = 0.42;
// W11 dark weathered-oak war-room desk under the walnut frame
const OAK_DESK_Y = BED_Y - 0.16;
const OAK_DESK_W = 132;
const OAK_DESK_D = 96;
// Per-province soil bias (RGB multipliers on the faction wash): harvest ochre, iron cinder, rocky slate-ochre
const SOIL_BIAS = {
  farm: [1.045, 1.0, 0.88],
  works: [0.90, 0.895, 0.915],
  rock: [0.965, 0.955, 0.915],
};
const PROVINCE_SOIL = {
  wFarm: 'farm', eFarm: 'farm', kecskemet: 'farm', papa: 'farm',
  wWorks: 'works', eWorks: 'works', eNorth: 'works', eHub: 'works',
  wNorth: 'rock', visegrad: 'rock', nagymaros: 'rock',
};
// W5.1-A: lowered crest thresholds so EVERY hill carries woodcut snow ridges
const RELIEF_SNOW_NORMAL_Y = 0.62;
const RELIEF_DRIFT_FLOOR = 0.2;
const RELIEF_SNOW_HEIGHT_FRAC = 0.32; // of MASSIF_MAX_PEAK (absolute, not per-massif peak)
const RELIEF_SNOW_NOISE = 0.38;
// W6-A readable winter conifers: scaled up cleanly 1.65–1.75×
export const CONIFER_SCALE = 1.7;
// W6-A soft snow-crest band: wider gradient on noise, slope and height (no crumpled-foil facets)
const RELIEF_SNOW_NOISE_BAND = 0.36; // W6.1-A wider, softer gouge band
const RELIEF_SNOW_DRIFT = 0.62; // W6.1-A smooth drift floor across the snow line
const RELIEF_SNOW_SLOPE_BAND = 0.16;
const RELIEF_SNOW_HEIGHT_BAND = 0.35;

export function makeLand() {
  const group = new THREE.Group();
  group.name = 'danube-woodblock-board';

  // Resource registries for complete deterministic dispose()
  const geometries = [];
  const materials = [];
  const textures = [];
  const regGeo = (g) => { geometries.push(g); return g; };
  const regMat = (m) => { materials.push(m); return m; };
  const regTex = (t) => { if (t) textures.push(t); return t; };

  const toonMap = regTex(buildToonGradientMap());
  // W11 1887 Imperial Survey grit pack: one pure-JS pixel pass → colour/neutral/bump/roughness DataTextures
  const surveyGrit = buildSurveyGritTextures();
  const surveyColorTex = regTex(surveyGrit.colorMap);
  const surveyNeutralTex = regTex(surveyGrit.neutralMap);
  const surveyBumpTex = regTex(surveyGrit.bumpMap);
  const surveyRoughTex = regTex(surveyGrit.roughnessMap);
  // Skirts carry uv = (along * 0.4, 0..1 over ~0.42 tall): share the image source, re-scale the repeat
  const skirtTex = (t) => {
    const c = regTex(t.clone());
    c.repeat.set(0.45, 0.075);
    return c;
  };
  const skirtColorTex = skirtTex(surveyGrit.colorMap);
  const skirtNeutralTex = skirtTex(surveyGrit.neutralMap);
  const skirtBumpTex = skirtTex(surveyGrit.bumpMap);
  const skirtRoughTex = skirtTex(surveyGrit.roughnessMap);
  const oakDeskTex = regTex(buildOakDeskTexture());
  const eastFrostTex = regTex(buildEastFrostTexture());
  const waterTex = regTex(buildWaterTexture());
  const collieryTex = regTex(buildCollieryTexture());
  const packIceTex = regTex(buildPackIceTexture());
  // W7.2: Frost-season shoreline skim keeps the W7.1 cool river-ice texture (Frost frames unchanged)
  const skimIceTex = regTex(buildPackIceTexture({ frost: true }));
  const fordIceTex = regTex(buildFordIceTexture());
  const walnutTex = regTex(buildWalnutTexture());
  const scaleBorderTex = regTex(buildScaleBorderTexture());

  const rng = createRng(1887404);
  const toon = (color, extra = {}) => regMat(new THREE.MeshToonMaterial({ color, gradientMap: toonMap, ...extra }));
  const flatUp = (w, d) => regGeo(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2));
  // W11 matte engraved-survey PBR (floors & skirts): never cel-shaded plastic slabs
  const surveyMat = (color, { map, bumpMap, roughnessMap, ...extra } = {}) => regMat(new THREE.MeshStandardMaterial({
    color,
    map,
    bumpMap,
    bumpScale: SURVEY_BUMP_SCALE,
    roughnessMap,
    roughness: SURVEY_ROUGHNESS,
    metalness: 0.02,
    ...extra,
  }));

  // ── 0. Dark weathered-oak war-room desk (wide monitors sit on an 1887 general's desk, not a void) ──
  const oakDeskGeo = regGeo(new THREE.PlaneGeometry(OAK_DESK_W, OAK_DESK_D, 44, 32).rotateX(-Math.PI / 2));
  {
    const pos = oakDeskGeo.attributes.position;
    const uv = oakDeskGeo.attributes.uv;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // distance outside the walnut frame footprint → soft radial vignette toward #120e0b
      const ox = Math.max(0, Math.abs(x) - BOARD_WIDTH * 0.5);
      const oz = Math.max(0, Math.abs(z) - BOARD_HEIGHT * 0.5);
      const out = Math.hypot(ox, oz * 1.25);
      const v = lerp(1.0, 0.42, smoothstep(1.5, 34, out));
      cols[i * 3] = v;
      cols[i * 3 + 1] = v * 0.985;
      cols[i * 3 + 2] = v * 0.97;
      // world-scaled plank UVs (~11 units per texture tile along the grain)
      uv.setXY(i, x / 11, z / 9.5);
    }
    oakDeskGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    uv.needsUpdate = true;
  }
  const oakDeskMat = regMat(new THREE.MeshStandardMaterial({
    color: oakDeskTex ? 0xffffff : new THREE.Color('#221b15'),
    map: oakDeskTex,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  }));
  const oakDesk = new THREE.Mesh(oakDeskGeo, oakDeskMat);
  oakDesk.name = 'war-room-oak-desk';
  oakDesk.position.set(0, OAK_DESK_Y, 0);
  oakDesk.receiveShadow = true;
  oakDesk.castShadow = false;
  oakDesk.raycast = () => {};
  group.add(oakDesk);

  // ── 1. Closed 36 × 22 Walnut Slab, Brass Corner Mounts & Engraved Border ────
  const frameGroup = new THREE.Group();
  frameGroup.name = 'walnut-slab-frame';

  // Warm mahogany emissive bounce: the south +Z skirt faces away from the north sunset sun and
  // must read as rich carved mahogany, never a flat black bar
  const WALNUT_GLOW = 0.48;
  const walnutMat = regMat(new THREE.MeshStandardMaterial({
    color: walnutTex ? 0xffffff : PALETTE.walnut,
    map: walnutTex,
    roughness: 0.60,
    metalness: 0.05,
    emissive: PALETTE.walnutEmissive.clone(),
    emissiveIntensity: WALNUT_GLOW,
  }));
  const walnutDarkMat = regMat(new THREE.MeshStandardMaterial({
    color: PALETTE.walnutDark,
    roughness: 0.78,
    metalness: 0.03,
    emissive: PALETTE.walnutEmissive.clone(),
    emissiveIntensity: WALNUT_GLOW,
  }));
  const walnutCoveMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.walnutCove, roughness: 0.66, metalness: 0.04 }));
  const brassMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.brass, roughness: 0.40, metalness: 0.70 }));
  const brassDarkMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.brassDark, roughness: 0.56, metalness: 0.52 }));
  const borderScaleMat = regMat(new THREE.MeshStandardMaterial({
    color: scaleBorderTex ? 0xffffff : PALETTE.walnutCove,
    map: scaleBorderTex,
    roughness: 0.58,
    metalness: 0.16,
  }));

  // Watertight underside slab tucked fully inside the walnut rail skirt (never peeks below the frame)
  const SLAB_TUCK = FRAME_RAIL_W * 0.5;
  const bottomSlab = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(BOARD_WIDTH - SLAB_TUCK * 2, BED_Y - FRAME_BASE_Y - 0.02, BOARD_HEIGHT - SLAB_TUCK * 2)),
    walnutDarkMat
  );
  bottomSlab.position.set(0, (FRAME_BASE_Y + 0.02 + BED_Y) * 0.5, 0);
  bottomSlab.receiveShadow = false;
  bottomSlab.name = 'walnut-slab-base';
  frameGroup.add(bottomSlab);

  // Continuous petrol-blue riverbed under the whole 34 × 20 interior (y = -0.40)
  const bedMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.riverBed }));
  const bedMesh = new THREE.Mesh(flatUp(INNER_HALF_W * 2, INNER_HALF_D * 2), bedMat);
  bedMesh.position.set(0, BED_Y + 0.001, 0);
  bedMesh.name = 'danube-bed';
  frameGroup.add(bedMesh);

  // Four 1.0-wide walnut rails: x ∈ ±[17, 18], z ∈ ±[10, 11], full-depth skirt down to a warm bevel
  const FRAME_BEVEL_H = 0.07;
  const railH = FRAME_TOP_Y - (FRAME_BASE_Y + FRAME_BEVEL_H);
  const railY = (FRAME_TOP_Y + FRAME_BASE_Y + FRAME_BEVEL_H) * 0.5;
  const railZ = INNER_HALF_D + FRAME_RAIL_W * 0.5;
  const railX = INNER_HALF_W + FRAME_RAIL_W * 0.5;
  for (const r of [
    { w: BOARD_WIDTH, d: FRAME_RAIL_W, x: 0, z: -railZ },
    { w: BOARD_WIDTH, d: FRAME_RAIL_W, x: 0, z: railZ },
    { w: FRAME_RAIL_W, d: INNER_HALF_D * 2, x: -railX, z: 0 },
    { w: FRAME_RAIL_W, d: INNER_HALF_D * 2, x: railX, z: 0 },
  ]) {
    const rail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(r.w, railH, r.d)), walnutMat);
    rail.position.set(r.x, railY, r.z);
    rail.receiveShadow = true;
    rail.castShadow = true;
    frameGroup.add(rail);
  }

  // Warm beveled dark-walnut (#3d2a1c) foot: slightly inset chamfer band, unlit by shadows
  const bevelMat = regMat(new THREE.MeshStandardMaterial({
    color: PALETTE.walnutDark,
    roughness: 0.62,
    metalness: 0.04,
    emissive: PALETTE.walnutEmissive.clone(),
    emissiveIntensity: WALNUT_GLOW,
  }));
  const BEVEL_IN = 0.05;
  for (const r of [
    { w: BOARD_WIDTH - BEVEL_IN * 2, d: FRAME_RAIL_W - BEVEL_IN, x: 0, z: -(railZ - BEVEL_IN * 0.5) },
    { w: BOARD_WIDTH - BEVEL_IN * 2, d: FRAME_RAIL_W - BEVEL_IN, x: 0, z: railZ - BEVEL_IN * 0.5 },
    { w: FRAME_RAIL_W - BEVEL_IN, d: BOARD_HEIGHT - BEVEL_IN * 2, x: -(railX - BEVEL_IN * 0.5), z: 0 },
    { w: FRAME_RAIL_W - BEVEL_IN, d: BOARD_HEIGHT - BEVEL_IN * 2, x: railX - BEVEL_IN * 0.5, z: 0 },
  ]) {
    const foot = new THREE.Mesh(regGeo(new THREE.BoxGeometry(r.w, FRAME_BEVEL_H, r.d)), bevelMat);
    foot.position.set(r.x, FRAME_BASE_Y + FRAME_BEVEL_H * 0.5, r.z);
    foot.name = 'walnut-bevel-foot';
    frameGroup.add(foot);
  }

  // Recessed outer crown molding
  for (const m of [
    { w: BOARD_WIDTH - 0.16, d: 0.22, x: 0, z: -(OUTER_HALF_D - 0.19) },
    { w: BOARD_WIDTH - 0.16, d: 0.22, x: 0, z: OUTER_HALF_D - 0.19 },
    { w: 0.22, d: BOARD_HEIGHT - 0.6, x: -(OUTER_HALF_W - 0.19), z: 0 },
    { w: 0.22, d: BOARD_HEIGHT - 0.6, x: OUTER_HALF_W - 0.19, z: 0 },
  ]) {
    const crown = new THREE.Mesh(regGeo(new THREE.BoxGeometry(m.w, 0.03, m.d)), walnutCoveMat);
    crown.position.set(m.x, FRAME_TOP_Y - 0.008, m.z);
    frameGroup.add(crown);
  }

  // Thin brass fillet at the playable lip
  for (const b of [
    { w: INNER_HALF_W * 2 + 0.08, d: 0.045, x: 0, z: -(INNER_HALF_D + 0.022) },
    { w: INNER_HALF_W * 2 + 0.08, d: 0.045, x: 0, z: INNER_HALF_D + 0.022 },
    { w: 0.045, d: INNER_HALF_D * 2 + 0.08, x: -(INNER_HALF_W + 0.022), z: 0 },
    { w: 0.045, d: INNER_HALF_D * 2 + 0.08, x: INNER_HALF_W + 0.022, z: 0 },
  ]) {
    const bead = new THREE.Mesh(regGeo(new THREE.BoxGeometry(b.w, 0.018, b.d)), brassMat);
    bead.position.set(b.x, FRAME_TOP_Y + 0.002, b.z);
    frameGroup.add(bead);
  }

  // Engraved cartographic scale border on the rail tops (no decorative grid)
  for (const t of [
    { w: INNER_HALF_W * 2 + 0.4, d: 0.24, x: 0, z: -(INNER_HALF_D + 0.24), rotY: 0 },
    { w: INNER_HALF_W * 2 + 0.4, d: 0.24, x: 0, z: INNER_HALF_D + 0.24, rotY: 0 },
    { w: INNER_HALF_D * 2 + 0.4, d: 0.24, x: -(INNER_HALF_W + 0.24), z: 0, rotY: Math.PI / 2 },
    { w: INNER_HALF_D * 2 + 0.4, d: 0.24, x: INNER_HALF_W + 0.24, z: 0, rotY: Math.PI / 2 },
  ]) {
    const strip = new THREE.Mesh(flatUp(t.w, t.d), borderScaleMat);
    strip.position.set(t.x, FRAME_TOP_Y + 0.004, t.z);
    strip.rotation.y = t.rotY;
    strip.name = 'engraved-scale-border';
    frameGroup.add(strip);
  }

  // Tarnished-brass L corner mounts with patina backing and rivets
  const rivetGeo = regGeo(new THREE.CylinderGeometry(0.036, 0.048, 0.026, 8));
  const cornerBossGeo = regGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.030, 8));
  const patAGeo = regGeo(new THREE.BoxGeometry(1.42, 0.016, 0.34));
  const patBGeo = regGeo(new THREE.BoxGeometry(0.34, 0.016, 1.42));
  const capAGeo = regGeo(new THREE.BoxGeometry(1.32, 0.028, 0.27));
  const capBGeo = regGeo(new THREE.BoxGeometry(0.27, 0.028, 1.32));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const patA = new THREE.Mesh(patAGeo, brassDarkMat);
      patA.position.set(sx * (OUTER_HALF_W - 0.72), FRAME_TOP_Y + 0.008, sz * (OUTER_HALF_D - 0.18));
      frameGroup.add(patA);
      const patB = new THREE.Mesh(patBGeo, brassDarkMat);
      patB.position.set(sx * (OUTER_HALF_W - 0.18), FRAME_TOP_Y + 0.008, sz * (OUTER_HALF_D - 0.72));
      frameGroup.add(patB);
      const capA = new THREE.Mesh(capAGeo, brassMat);
      capA.position.set(sx * (OUTER_HALF_W - 0.67), FRAME_TOP_Y + 0.016, sz * (OUTER_HALF_D - 0.15));
      frameGroup.add(capA);
      const capB = new THREE.Mesh(capBGeo, brassMat);
      capB.position.set(sx * (OUTER_HALF_W - 0.15), FRAME_TOP_Y + 0.016, sz * (OUTER_HALF_D - 0.67));
      frameGroup.add(capB);
      const boss = new THREE.Mesh(cornerBossGeo, brassMat);
      boss.position.set(sx * (OUTER_HALF_W - 0.20), FRAME_TOP_Y + 0.030, sz * (OUTER_HALF_D - 0.20));
      boss.name = 'brass-corner-mount';
      frameGroup.add(boss);
      for (const offset of [0.50, 0.82, 1.14]) {
        const rA = new THREE.Mesh(rivetGeo, brassMat);
        rA.position.set(sx * (OUTER_HALF_W - offset), FRAME_TOP_Y + 0.028, sz * (OUTER_HALF_D - 0.15));
        frameGroup.add(rA);
        const rB = new THREE.Mesh(rivetGeo, brassMat);
        rB.position.set(sx * (OUTER_HALF_W - 0.15), FRAME_TOP_Y + 0.028, sz * (OUTER_HALF_D - offset));
        frameGroup.add(rB);
      }
    }
  }
  group.add(frameGroup);

  // ── 2. Watertight Organic S-Curving Danube (WATER.outer with island/port holes) ─
  // 2-pass Chaikin channel + island/port shorelines: curving alluvial water, no polygon kinks
  const outerCCW = signedAreaXZ(WATER_OUTER_SMOOTH) > 0;
  const holeRings = WATER_HOLES_SMOOTH.map((h) => ((signedAreaXZ(h) > 0) === outerCCW ? h.slice().reverse() : h.slice()));
  // W11: matte PBR river (parity-gained in applySeason) — no cel-shaded plastic water slab
  const waterMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.riverAutumn.clone(), map: waterTex, roughness: 0.62, metalness: 0.0 }));
  const waterMesh = new THREE.Mesh(regGeo(makeFlatPolyGeometry(WATER_OUTER_SMOOTH, WATER_Y, holeRings, 0.16)), waterMat);
  waterMesh.receiveShadow = true;
  waterMesh.name = 'danube-water';
  group.add(waterMesh);

  // W10: golden-ochre dusk water specular reflection sheen (subtly cools to pale steel in Deep Freeze)
  const duskSheenTex = regTex(makeDuskSheenTexture(128, 256));
  const waterSheenMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.duskGlintAutumn.clone(),
    map: duskSheenTex,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const waterSheenMesh = new THREE.Mesh(regGeo(makeFlatPolyGeometry(WATER_OUTER_SMOOTH, WATER_Y + 0.0065, holeRings, 0.22)), waterSheenMat);
  waterSheenMesh.name = 'danube-dusk-sheen';
  waterSheenMesh.renderOrder = 1;
  group.add(waterSheenMesh);

  // Subtle inset current ribbons along the Chaikin-smoothed spine and both reconnecting arms
  const currentMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.currentAutumn.clone(), roughness: 0.66, metalness: 0.0 }));
  const currentGroup = new THREE.Group();
  currentGroup.name = 'danube-current';
  const currentLines = [RIVER_SPINE, ...RIVER_BRANCHES.map((b) => b.points)].map((l) => chaikinOpen(l, 2));
  for (const line of currentLines) {
    const ribbon = new THREE.Mesh(regGeo(makePolylineRibbonGeometry(line, WATER_Y + 0.004, { widthScale: 0.82 })), currentMat);
    currentGroup.add(ribbon);
  }
  group.add(currentGroup);

  // Muted dark-petrol wavy current ripples drifting along every current line (pooled, allocation-free)
  const rippleMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.riverRipple, transparent: true, opacity: 0.22, depthWrite: false }));
  const rippleGeo = (() => {
    // Short sinuous brush stroke: tapered, gently wavy ribbon along local +Z
    const seg = 14;
    const len = 0.56;
    const positions = [];
    const indices = [];
    for (let i = 0; i <= seg; i++) {
      const f = i / seg;
      const zc = (f - 0.5) * len;
      const xc = Math.sin(f * Math.PI * 2.2) * 0.035;
      const hw = 0.016 * Math.sin(f * Math.PI) + 0.002;
      positions.push(xc - hw, 0, zc, xc + hw, 0, zc);
    }
    for (let i = 0; i < seg; i++) {
      const k = i * 2;
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    orientIndexedUp(g);
    g.computeVertexNormals();
    return regGeo(g);
  })();
  const rippleGroup = new THREE.Group();
  rippleGroup.name = 'danube-ripples';
  const rippleLines = [];
  const samplers = currentLines.map((l) => makePolylineSampler(l));
  const scratch = [0, 0, 0, 0, 0];
  samplers.forEach((sampler, li) => {
    const count = Math.max(4, Math.round(sampler.total * 1.1));
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(rippleGeo, rippleMat);
      m.name = 'danube-current-ripple';
      rippleGroup.add(m);
      rippleLines.push({
        mesh: m,
        sampler,
        phase: (i + hash2(li, i) * 0.6) / count,
        lat: (i % 2 === 0 ? 1 : -1) * (0.15 + hash2(i + 7, li + 3) * 0.45),
        speed: 0.022 / Math.max(0.6, sampler.total / 10),
      });
    }
  });
  group.add(rippleGroup);

  function placeRipples(t, flow) {
    for (const r of rippleLines) {
      const f = (((r.phase + t * r.speed * flow) % 1) + 1) % 1;
      r.sampler.sample(f, scratch);
      const nx = -scratch[4];
      const nz = scratch[3];
      r.mesh.position.set(scratch[0] + nx * scratch[2] * r.lat, WATER_Y + 0.008, scratch[1] + nz * scratch[2] * r.lat);
      r.mesh.rotation.y = Math.atan2(scratch[3], scratch[4]);
    }
  }

  // W10: delicate low-lying translucent drifting Danube valley mist ribbons (strictly below LAND_TOP_Y & bridges!)
  const mistTex = regTex(makeMistTexture(128, 64));
  const mistMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.mistAutumn.clone(),
    map: mistTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const mistGeo = flatUp(1.0, 1.0);
  const mistGroup = new THREE.Group();
  mistGroup.name = 'danube-valley-mist';
  const mistRibbons = [];
  samplers.forEach((sampler, li) => {
    const count = li === 0 ? 10 : 4;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.name = 'danube-mist-ribbon';
      m.renderOrder = 3;
      const len = 1.65 + hash2(li + 13, i + 7) * 1.15;
      const wid = 0.74 + hash2(i + 19, li + 5) * 0.52;
      m.scale.set(wid, 1, len);
      mistGroup.add(m);
      mistRibbons.push({
        mesh: m,
        sampler,
        phase: (i + 0.25 + hash2(li + 31, i + 11) * 0.5) / count,
        lat: (i % 2 === 0 ? 1 : -1) * (0.06 + hash2(i + 23, li + 17) * 0.28),
        yOff: WATER_Y + 0.056 + hash2(li + 3, i + 41) * 0.028,
        speed: 0.0085 / Math.max(0.7, sampler.total / 10),
        swayPhase: hash2(i + 53, li + 29) * Math.PI * 2,
      });
    }
  });
  group.add(mistGroup);

  function placeMist(t, flow) {
    const drift = 0.22 + 0.78 * flow;
    for (const r of mistRibbons) {
      const f = (((r.phase + t * r.speed * drift) % 1) + 1) % 1;
      r.sampler.sample(f, scratch);
      const nx = -scratch[4];
      const nz = scratch[3];
      const sway = Math.sin(t * 0.35 + r.swayPhase) * 0.12;
      const px = scratch[0] + nx * (scratch[2] * r.lat + sway);
      const pz = scratch[1] + nz * (scratch[2] * r.lat + sway);
      // Keep the harbor-boom padlock window clear during Deep Freeze so padlock & buoys stay razor-sharp
      const nearPadlock = portFrozen && Math.hypot(px - boomRefX, pz - boomRefZ) < 2.25;
      r.mesh.visible = !nearPadlock;
      if (!nearPadlock) {
        r.mesh.position.set(px, r.yOff, pz);
        r.mesh.rotation.y = Math.atan2(scratch[3], scratch[4]);
      }
    }
  }

  // First Frost skim-ice shelves on the water side of every smoothed cut bank (no autumn foam stripes)
  const skimIceMat = toon(PALETTE.skimIce.clone(), { map: skimIceTex, transparent: true, opacity: 0.0, depthWrite: false });
  const unitStrip = flatUp(1, 1);
  const bankGroup = new THREE.Group();
  bankGroup.name = 'danube-banks';
  for (const s of SMOOTH_WATER_SEAMS) {
    const dx = s.b[0] - s.a[0];
    const dz = s.b[1] - s.a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.02) continue;
    let nx = -dz / len;
    let nz = dx / len;
    const mx = (s.a[0] + s.b[0]) * 0.5;
    const mz = (s.a[1] + s.b[1]) * 0.5;
    if (!isInWater(mx + nx * 0.06, mz + nz * 0.06)) {
      nx = -nx;
      nz = -nz;
    }
    const shelf = new THREE.Mesh(unitStrip, skimIceMat);
    // W6-A organic rim: deterministic width jitter so the shoreline ice never reads as a ruled cut
    const wj = 0.11 + hash2(mx * 7.3, mz * 5.1) * 0.08;
    shelf.position.set(mx + nx * (wj * 0.5 + 0.01), WATER_Y + 0.011, mz + nz * (wj * 0.5 + 0.01));
    shelf.rotation.y = -Math.atan2(dz, dx);
    shelf.scale.set(len * 1.04, 1, wj);
    bankGroup.add(shelf);
  }
  group.add(bankGroup);

  // Northern Ford: shallow gravel sill (0.08 below surface) with low-water cobbles
  const fordGroup = new THREE.Group();
  fordGroup.name = 'northern-ford';
  const fordPts = FORD_REACH?.points ?? [];
  const sillMat = toon(PALETTE.fordGravel.clone(), { transparent: true, opacity: 0.34, depthWrite: false });
  if (fordPts.length >= 2) {
    const sill = new THREE.Mesh(regGeo(makePolylineRibbonGeometry(fordPts, WATER_Y + 0.003, { widthScale: 1.0, extra: 0.06 })), sillMat);
    sill.name = 'ford-gravel-sill';
    fordGroup.add(sill);
  }
  const cobbleGeo = regGeo(new THREE.CylinderGeometry(0.05, 0.065, 0.1, 5));
  const cobbleMats = [toon(PALETTE.cobble), toon(PALETTE.cobbleLight)];
  const fordSampler = fordPts.length >= 2 ? makePolylineSampler(fordPts) : null;
  const cobbles = [];
  if (fordSampler) {
    for (let i = 0; i < 22; i++) {
      fordSampler.sample((i + 0.5) / 22, scratch);
      const lat = (hash2(i, 41) - 0.5) * 1.7;
      const nx = -scratch[4];
      const nz = scratch[3];
      const sy = 0.6 + hash2(i, 43) * 0.35;
      const c = new THREE.Mesh(cobbleGeo, cobbleMats[i % 2]);
      // Dark slate stones resting on the sill, crowns held just under the surface (awash, never bright dots)
      c.position.set(scratch[0] + nx * scratch[2] * lat, WATER_Y - 0.004 - 0.05 * sy, scratch[1] + nz * scratch[2] * lat);
      c.scale.set(0.8 + hash2(i, 47) * 0.6, sy, 0.7 + hash2(i, 53) * 0.5);
      c.rotation.y = hash2(i, 59) * Math.PI;
      fordGroup.add(c);
      cobbles.push(c);
    }
  }
  // Deep Freeze: cracked, rutted ice road across the ford + frozen reach sheet
  const fordIceMat = toon(fordIceTex ? 0xffffff : PALETTE.fordIce, { map: fordIceTex, transparent: true, opacity: 0.0, depthWrite: false });
  const fordSheetMat = toon(PALETTE.fordIce.clone(), { map: packIceTex, transparent: true, opacity: 0.0, depthWrite: false });
  if (fordPts.length >= 2) {
    const sheet = new THREE.Mesh(regGeo(makePolylineRibbonGeometry(fordPts, WATER_Y + 0.016, { widthScale: 1.0, extra: 0.4 })), fordSheetMat);
    sheet.name = 'ford-ice-sheet';
    fordGroup.add(sheet);
  }
  const fordVia = RAIL_VIA?.[`${FORD_REACH?.from}>${FORD_REACH?.to}`] ?? [];
  const fordRoadA = fordVia[0] ?? [-6.0, -7.9];
  const fordRoadB = fordVia[2] ?? [-3.4, -8.0];
  const roadLen = Math.hypot(fordRoadB[0] - fordRoadA[0], fordRoadB[1] - fordRoadA[1]);
  const fordIceRoad = new THREE.Mesh(flatUp(0.66, roadLen), fordIceMat);
  fordIceRoad.position.set((fordRoadA[0] + fordRoadB[0]) * 0.5, WATER_Y + 0.02, (fordRoadA[1] + fordRoadB[1]) * 0.5);
  fordIceRoad.rotation.y = Math.atan2(fordRoadB[0] - fordRoadA[0], fordRoadB[1] - fordRoadA[1]);
  fordIceRoad.name = 'ford-ice-road';
  fordGroup.add(fordIceRoad);

  // Deep Freeze "FORD OPEN": wide frozen pale-cyan apron bank-to-bank, packed wheel ruts, shore beacons
  const fordOpenGroup = new THREE.Group();
  fordOpenGroup.name = 'ford-open-ice-apron';
  const fordMid = fordVia[1] ?? [(fordRoadA[0] + fordRoadB[0]) * 0.5, (fordRoadA[1] + fordRoadB[1]) * 0.5];
  const fdx = (fordRoadB[0] - fordRoadA[0]) / Math.max(1e-6, roadLen);
  const fdz = (fordRoadB[1] - fordRoadA[1]) / Math.max(1e-6, roadLen);
  const fsx = -fdz;
  const fsz = fdx;
  const APRON_HALF_ALONG = 1.25; // along the crossing (bank to bank)
  const APRON_HALF_ACROSS = 0.82; // along the river reach
  const makeApronRing = (scale, seed) => {
    const ring = [];
    const N = 28;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wob = 1 + 0.07 * Math.sin(a * 3 + seed) + (hash2(i, seed) - 0.5) * 0.06;
      const la = Math.cos(a) * APRON_HALF_ALONG * scale * wob;
      const lc = Math.sin(a) * APRON_HALF_ACROSS * scale * wob;
      ring.push([fordMid[0] + fdx * la + fsx * lc, fordMid[1] + fdz * la + fsz * lc]);
    }
    if (signedAreaXZ(ring) < 0) ring.reverse();
    return ring;
  };
  const fordApronEdgeMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.fordApronEdge.clone(), transparent: true, opacity: 0.0, depthWrite: false }));
  const fordApronMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.fordApron.clone(), transparent: true, opacity: 0.0, depthWrite: false }));
  const apronEdge = new THREE.Mesh(regGeo(makeFlatPolyGeometry(makeApronRing(1.08, 2.3), WATER_Y + 0.024, [], 0.5)), fordApronEdgeMat);
  apronEdge.name = 'ford-apron-rim';
  apronEdge.renderOrder = 1;
  fordOpenGroup.add(apronEdge);
  const apron = new THREE.Mesh(regGeo(makeFlatPolyGeometry(makeApronRing(1.0, 2.3), WATER_Y + 0.028, [], 0.5)), fordApronMat);
  apron.name = 'ford-ice-apron';
  apron.renderOrder = 2;
  fordOpenGroup.add(apron);
  // W5.1-A: the wide apron blob read as the whole northern river turning white — keep it off
  apron.visible = false;
  apronEdge.visible = false;
  // W5-A FORD OPEN = bright band over dark river: full-width pale ice road bank-to-bank (Komárom–Bánya)
  const FORD_ROAD_EXTEND = 0.45;
  const FORD_SLUSH_W = 2.1;
  const fordRoadLen = roadLen + FORD_ROAD_EXTEND * 2;
  const fordRoadMid = [(fordRoadA[0] + fordRoadB[0]) * 0.5, (fordRoadA[1] + fordRoadB[1]) * 0.5];
  const fordOpenRoadMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.fordCauseway.clone(), transparent: true, opacity: 0.0, depthWrite: false }));
  const fordOpenRoad = new THREE.Mesh(flatUp(0.86, fordRoadLen), fordOpenRoadMat);
  fordOpenRoad.position.set(fordRoadMid[0], WATER_Y + 0.03, fordRoadMid[1]);
  fordOpenRoad.rotation.y = Math.atan2(fdx, fdz);
  fordOpenRoad.name = 'ford-open-ice-road';
  fordOpenRoad.renderOrder = 3;
  fordOpenGroup.add(fordOpenRoad);
  // W6.1-A: feathered slush skirt under the ice road so the northern river-to-ice edge beneath the
  // Bánya bridge melts into a smooth slush transition (matching the cracked southern sheet)
  const fordSlushMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.fordSlush.clone(),
    map: regTex(makeSlushFeatherTexture()),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  }));
  const fordSlush = new THREE.Mesh(flatUp(FORD_SLUSH_W, fordRoadLen + 0.7), fordSlushMat);
  fordSlush.position.set(fordRoadMid[0], WATER_Y + 0.026, fordRoadMid[1]);
  fordSlush.rotation.y = Math.atan2(fdx, fdz);
  fordSlush.name = 'ford-slush-feather';
  fordSlush.renderOrder = 2;
  fordOpenGroup.add(fordSlush);
  // Two DARK packed cart ruts running the full road length
  const fordRutMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.fordRut.clone(), transparent: true, opacity: 0.0, depthWrite: false }));
  const rutLen = fordRoadLen - 0.1;
  const fordRuts = [];
  for (const off of [-0.17, 0.17]) {
    const rut = new THREE.Mesh(flatUp(0.07, rutLen), fordRutMat);
    rut.position.set(fordRoadMid[0] + fsx * off, WATER_Y + 0.034, fordRoadMid[1] + fsz * off);
    rut.rotation.y = Math.atan2(fdx, fdz);
    rut.name = 'ford-wheel-rut';
    rut.renderOrder = 4;
    fordOpenGroup.add(rut);
    fordRuts.push(rut);
  }
  // Taller open-crossing shore beacons (0.78), paired amber lanterns and a vermilion pennant on each bank
  const BEACON_POLE_H = 1.02;
  const FORD_BEACON_NORTH_TUCK = 0.16;
  const beaconPoleGeo = regGeo(new THREE.CylinderGeometry(0.024, 0.034, BEACON_POLE_H, 6));
  // W6-A: larger bright glowing amber lanterns flanking BOTH bank entrances
  const BEACON_LAMP_R = 0.15;
  const beaconLampGeo = regGeo(new THREE.OctahedronGeometry(BEACON_LAMP_R, 0));
  const beaconCapGeo = regGeo(new THREE.ConeGeometry(0.07, 0.07, 6));
  // W7-B: elongated feathered ground light halo confined to causeway shoulders (never spills onto turf/water)
  const beaconHaloGeo = regGeo(new THREE.PlaneGeometry(0.62, 0.26).rotateX(-Math.PI / 2));
  const beaconHaloTex = regTex(makeRadialGlowTexture(64));
  const beaconIronMat = toon(PALETTE.beaconIron);
  const beaconLampMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.beaconAmber.clone(), emissive: PALETTE.fordBeaconEmissive.clone(), emissiveIntensity: 3.2, roughness: 0.4, metalness: 0.1, toneMapped: false }));
  const beaconHaloMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.fordBeaconHalo.clone(),
    map: beaconHaloTex,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  }));
  const beaconArmGeo = regGeo(new THREE.BoxGeometry(0.30, 0.026, 0.026));
  const pennantGeo = regGeo(new THREE.PlaneGeometry(0.22, 0.12));
  const pennantMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.pennantVermilion.clone(), side: THREE.DoubleSide }));
  const fordBeacons = [];
  // W5.1-A: FOUR approach beacons — one each side of the causeway mouth on both banks
  const beaconSpots = [];
  for (const sgn of [-1, 1]) for (const lat of [-1, 1]) beaconSpots.push([sgn, lat]);
  for (const [sgn, lat] of beaconSpots) {
    const reach = roadLen * 0.5 + FORD_ROAD_EXTEND * 0.6;
    // W6.2-A: upper (northern, -z) pair tucked 0.16 toward the causeway centreline, off the frame bezel
    const latOff = fsz * lat < 0 ? 0.62 - FORD_BEACON_NORTH_TUCK : 0.62;
    const bx = fordRoadMid[0] + fdx * reach * sgn + fsx * latOff * lat;
    const bz = fordRoadMid[1] + fdz * reach * sgn + fsz * latOff * lat;
    const by = isInWater(bx, bz) ? WATER_Y + 0.03 : LAND_TOP_Y;
    const beacon = new THREE.Group();
    beacon.name = 'ford-open-beacon';
    beacon.position.set(bx, by, bz);
    const pole = new THREE.Mesh(beaconPoleGeo, beaconIronMat);
    pole.position.y = BEACON_POLE_H * 0.5;
    pole.castShadow = true;
    pole.name = 'ford-beacon-pole';
    beacon.add(pole);
    const arm = new THREE.Mesh(beaconArmGeo, beaconIronMat);
    arm.position.y = BEACON_POLE_H - 0.04;
    arm.rotation.y = Math.atan2(fdx, fdz) + Math.PI / 2;
    beacon.add(arm);
    // Paired amber lanterns hanging from the crossarm
    let lamp = null;
    for (const side of [-1, 1]) {
      const l = new THREE.Mesh(beaconLampGeo, beaconLampMat);
      l.position.set(fdx * 0.13 * side, BEACON_POLE_H - 0.13, fdz * 0.13 * side);
      l.name = 'ford-beacon-lamp';
      beacon.add(l);
      if (!lamp) lamp = l;
    }
    const cap = new THREE.Mesh(beaconCapGeo, beaconIronMat);
    cap.position.y = BEACON_POLE_H + 0.04;
    beacon.add(cap);
    const pennant = new THREE.Mesh(pennantGeo, pennantMat);
    pennant.name = 'ford-beacon-pennant';
    pennant.position.set(fsx * 0.12 * lat, BEACON_POLE_H - 0.02 + 0.08, fsz * 0.12 * lat);
    pennant.rotation.y = Math.atan2(fsx, fsz) + Math.PI / 2;
    beacon.add(pennant);
    const halo = new THREE.Mesh(beaconHaloGeo, beaconHaloMat);
    // W7-B: align 0.62 long axis to causeway tangent and tuck -lat * 0.12 inward toward causeway center
    halo.position.set(-fsx * lat * 0.12, 0.012, -fsz * lat * 0.12);
    halo.rotation.y = Math.atan2(fdx, fdz) + Math.PI / 2;
    halo.renderOrder = 5;
    halo.name = 'ford-beacon-halo';
    beacon.add(halo);
    fordOpenGroup.add(beacon);
    fordBeacons.push({ beacon, lamp, halo });
  }
  fordOpenGroup.visible = false;
  fordGroup.add(fordOpenGroup);

  // W10: Grounded Northern Ford railheads (wFord/eFord dry-bank approaches) — timber/stone bumper stops,
  // ballast berms & twin warm amber staging lanterns clear of Turn 8's moving ice road!
  const fordRailheadGroup = new THREE.Group();
  fordRailheadGroup.name = 'northern-ford-railheads';
  const fordBermMat = toon(PALETTE.railheadBerm.clone());
  const fordHeadwallMat = toon(PALETTE.quayMasonry.clone());
  const fordTimberMat = toon(PALETTE.railheadTimber.clone());
  const fordBufferMat = toon(PALETTE.railheadBuffer.clone());
  const fordStagingLanternMat = regMat(new THREE.MeshStandardMaterial({
    color: PALETTE.railheadLantern.clone(),
    emissive: PALETTE.railheadLanternEmissive.clone(),
    emissiveIntensity: 2.5,
    roughness: 0.38,
    metalness: 0.12,
    toneMapped: false,
  }));
  const fordStagingHaloMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.fordBeaconHalo.clone(),
    map: beaconHaloTex,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  }));
  const stagingPostGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.030, 0.42, 6));
  const stagingHoodGeo = regGeo(new THREE.ConeGeometry(0.068, 0.055, 6));
  const stagingLampGeo = regGeo(new THREE.OctahedronGeometry(0.064, 0));
  const stagingHaloGeo = flatUp(0.42, 0.42);
  const fordBumpers = [];
  const fordStagingLanterns = [];
  const fordYaw = Math.atan2(fdx, fdz);
  for (const dirSign of [-1, 1]) {
    // Walk outward from fordMid along the crossing axis until exiting open water onto dry cut-bank ground
    let bankDist = 0.4;
    for (let d = 0.2; d <= 2.4; d += 0.04) {
      if (!isInWater(fordMid[0] + fdx * d * dirSign, fordMid[1] + fdz * d * dirSign)) {
        bankDist = d;
        break;
      }
    }
    const anchorDist = bankDist + 0.34;
    const rx = fordMid[0] + fdx * anchorDist * dirSign;
    const rz = fordMid[1] + fdz * anchorDist * dirSign;
    const head = new THREE.Group();
    head.name = dirSign < 0 ? 'ford-railhead-west' : 'ford-railhead-east';
    head.position.set(rx, LAND_TOP_Y, rz);
    head.rotation.y = fordYaw;

    // Grounded ballast berm tapering smoothly onto the bank + cut-stone water-edge retaining headwall
    const berm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.84, 0.055, 0.56)), fordBermMat);
    berm.position.set(0, 0.024, 0);
    berm.receiveShadow = true;
    head.add(berm);
    const headwall = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.88, 0.24, 0.14)), fordHeadwallMat);
    headwall.position.set(0, -0.06, -dirSign * 0.26);
    headwall.castShadow = true;
    headwall.receiveShadow = true;
    head.add(headwall);

    // Timber & iron-strapped bumper stop capping the railhead before freeze (hides when fordFrozen!)
    const bumper = new THREE.Group();
    bumper.name = 'ford-railhead-bumper';
    const tie = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.62, 0.075, 0.12)), fordTimberMat);
    tie.position.set(0, 0.075, -dirSign * 0.12);
    tie.castShadow = true;
    bumper.add(tie);
    const beam = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.56, 0.11, 0.095)), fordBufferMat);
    beam.position.set(0, 0.195, -dirSign * 0.10);
    beam.castShadow = true;
    bumper.add(beam);
    for (const bx of [-0.17, 0.17]) {
      const post = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.24, 0.08)), fordTimberMat);
      post.position.set(bx, 0.14, -dirSign * 0.06);
      bumper.add(post);
      const brace = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.055, 0.26, 0.055)), beaconIronMat);
      brace.position.set(bx, 0.13, dirSign * 0.06);
      brace.rotation.x = dirSign * 0.62;
      bumper.add(brace);
      const cap = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.095, 0.095, 0.04)), brassMat);
      cap.position.set(bx, 0.195, -dirSign * 0.155);
      bumper.add(cap);
    }
    head.add(bumper);
    fordBumpers.push(bumper);

    // Twin warm amber staging lanterns flanking the approach shoulders (lat ±0.50: clear of 0.86 ice road!)
    for (const lat of [-1, 1]) {
      const lx = lat * 0.50;
      const lz = dirSign * 0.02;
      const post = new THREE.Mesh(stagingPostGeo, beaconIronMat);
      post.position.set(lx, 0.21, lz);
      post.castShadow = true;
      head.add(post);
      const lamp = new THREE.Mesh(stagingLampGeo, fordStagingLanternMat);
      lamp.position.set(lx, 0.44, lz);
      lamp.name = 'ford-staging-lantern';
      head.add(lamp);
      const hood = new THREE.Mesh(stagingHoodGeo, brassMat);
      hood.position.set(lx, 0.51, lz);
      head.add(hood);
      const halo = new THREE.Mesh(stagingHaloGeo, fordStagingHaloMat);
      halo.position.set(lx, 0.015, lz);
      halo.renderOrder = 4;
      head.add(halo);
      fordStagingLanterns.push({ lamp, halo });
    }
    fordRailheadGroup.add(head);
  }
  fordGroup.add(fordRailheadGroup);
  group.add(fordGroup);

  // Free Port pack ice: jagged floes locking the basin and SMS Maros when portFrozen
  const packIceGroup = new THREE.Group();
  packIceGroup.name = 'port-locked-pack-ice';
  const packIceBaseMat = toon(packIceTex ? 0xffffff : PALETTE.packIceLight, {
    map: packIceTex,
    transparent: true,
    opacity: PACK_ICE_BASE_OPACITY,
    depthWrite: false,
  });
  // W7.2: translucent deep-slate floes (<= 0.65) so the dark river reads through the pack
  const packIceSlabMat = toon(PALETTE.packIceDark, { transparent: true, opacity: PACK_ICE_FLOE_OPACITY, depthWrite: false });
  // Muted slate-blue floe crack outlines (never harsh black)
  const packIceInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.packIceCrack, side: THREE.BackSide, transparent: true, opacity: 0.45, depthWrite: false }));
  const portBasinLines = [RIVER_SPINE.slice(12), ...RIVER_BRANCHES.filter((b) => /soroksar/i.test(b.id)).map((b) => b.points)]
    .map((l) => chaikinOpen(l, 2));
  for (const line of portBasinLines) {
    if (line.length < 2) continue;
    const sheet = new THREE.Mesh(regGeo(makePolylineRibbonGeometry(line, WATER_Y + 0.02, { widthScale: 1.24, extra: 0.14, uvAlong: 0.4 })), packIceBaseMat);
    packIceGroup.add(sheet);
  }
  const marosScratch = [0, 0, 0, 0];
  // W8.7: decouple SMS Maros frozen pose northward (MAROS_FROZEN_T = 0.30) from the harbor boom anchor
  // (BOOM_REF_T = 0.58) so both boom chains, north buoys, and the south-chain padlock stay clear of the
  // bridge abutment AND clear of SMS Maros's pale stern/wake in color, grayscale, and 1280x720.
  const BOOM_REF_T = 0.58;
  marosBezier(BOOM_REF_T, marosScratch);
  const boomRefX = marosScratch[0];
  const boomRefZ = marosScratch[1];
  const boomRefHeading = Math.atan2(marosScratch[2], marosScratch[3]);
  const boomLockHeading = boomRefHeading + 0.32;
  const bfx = Math.sin(boomLockHeading);
  const bfz = Math.cos(boomLockHeading);
  const bsx = Math.cos(boomLockHeading);
  const bsz = -Math.sin(boomLockHeading);
  const MAROS_FROZEN_T = 0.30;
  marosBezier(MAROS_FROZEN_T, marosScratch);
  const marosFrozenX = marosScratch[0];
  const marosFrozenZ = marosScratch[1];
  const marosFrozenHeading = Math.atan2(marosScratch[2], marosScratch[3]);
  // Frozen pose heading (matches updateMonitorPose) + hull frame for a hull-hugging ice fit
  const marosLockHeading = marosFrozenHeading + 0.32;
  const mfx = Math.sin(marosLockHeading);
  const mfz = Math.cos(marosLockHeading);
  const msx = Math.cos(marosLockHeading);
  const msz = -Math.sin(marosLockHeading);
  const hullLocal = (x, z) => {
    const dx = x - marosFrozenX;
    const dz = z - marosFrozenZ;
    return [dx * mfx + dz * mfz, dx * msx + dz * msz];
  };
  const floeGeo = regGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.06, 5));
  const addFloe = (fx, fz, i) => {
    if (!isInWater(fx, fz)) return;
    const s = 0.62 + hash2(i, 6.3) * 0.7;
    const floe = new THREE.Mesh(floeGeo, i % 2 === 0 ? packIceBaseMat : packIceSlabMat);
    floe.position.set(fx, WATER_Y + 0.028 + hash2(i, 2.9) * 0.018, fz);
    floe.scale.set(s * 1.15, 0.65 + hash2(i, 8.2) * 0.65, s * 0.85);
    floe.rotation.set((hash2(i, 3.3) - 0.5) * 0.22, hash2(i, 5.5) * Math.PI * 2, (hash2(i, 7.7) - 0.5) * 0.22);
    packIceGroup.add(floe);
    const ink = new THREE.Mesh(floeGeo, packIceInkMat);
    ink.position.copy(floe.position);
    ink.scale.set(floe.scale.x * 1.07, floe.scale.y * 1.08, floe.scale.z * 1.07);
    ink.rotation.copy(floe.rotation);
    packIceGroup.add(ink);
  };
  let floeIdx = 0;
  for (const line of portBasinLines) {
    const sampler = makePolylineSampler(line);
    const count = Math.round(sampler.total * 2.2);
    for (let i = 0; i < count; i++) {
      sampler.sample((i + 0.5) / count, scratch);
      const lat = (hash2(floeIdx, 1.1) - 0.5) * 1.6;
      const fx = scratch[0] - scratch[4] * scratch[2] * lat;
      const fz = scratch[1] + scratch[3] * scratch[2] * lat;
      // Clear only the hull footprint itself (no smooth wake-like oval around the frozen monitor)
      const [la, lw] = hullLocal(fx, fz);
      if ((la / 0.9) ** 2 + (lw / 0.36) ** 2 < 1) { floeIdx++; continue; }
      addFloe(fx, fz, floeIdx++);
    }
  }
  // Tight jagged collar of floes hugging the hull outline (ellipse in hull frame, no clear halo)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (hash2(i, 91) - 0.5) * 0.25;
    const ra = 0.94 + hash2(i, 93) * 0.1;
    const rw = 0.42 + hash2(i, 97) * 0.06;
    if (Math.sin(a) > 0.86) continue; // leave room for the ice-lock clasp on the starboard beam
    const la = Math.cos(a) * ra;
    const lw = Math.sin(a) * rw;
    addFloe(marosFrozenX + mfx * la + msx * lw, marosFrozenZ + mfz * la + msz * lw, 400 + i);
  }

  // High-contrast golden-iron harbor boom chains across the frozen port apron
  const harborBoomGroup = new THREE.Group();
  harborBoomGroup.name = 'port-harbor-boom';
  // W7-B: lift brass clasp/links emissive to 0.6 so brass separates cleanly from dark iron and pale ice in grayscale
  const boomBrassMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.boomBrass, roughness: 0.42, metalness: 0.55, emissive: PALETTE.boomBrassGlow, emissiveIntensity: 0.6 }));
  const boomIronMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.boomIron, roughness: 0.5, metalness: 0.62 }));
  const boomShadowMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.boomIron, transparent: true, opacity: 0.48, depthWrite: false }));
  // W7.2: chunky unmistakable nautical floats (r 0.215 × h 0.185) spaced 0.96 apart along each chain
  const BOOM_BUOY_RADIUS = 0.25; // W7.3 bolder vermilion/ivory floats at 1280x720 + grayscale
  const BOOM_BUOY_HEIGHT = 0.215;
  const BOOM_BUOY_SPACING = 0.96;
  const BOOM_BUOY_MIN_SPACING = 0.86; // short chains: floor so two floats still fit between bollards
  const BOOM_BUOY_END_MARGIN = 0.26;
  const BOOM_BUOY_PADLOCK_GAP = 0.88; // W8.3 float centre ↔ padlock centre (clears the 0.88 + 0.09 inked padlock half-width 0.485 + 0.285 ink ring)
  const BOOM_BUOY_CAP_H = 0.065;
  const BOOM_BUOY_INK_R = 0.285; // scaled with the float so the dark-ink waterline outline stays visible
  const boomBuoyGeo = regGeo(new THREE.CylinderGeometry(BOOM_BUOY_RADIUS, BOOM_BUOY_RADIUS, BOOM_BUOY_HEIGHT, 16));
  const boomBuoyMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.boomBuoy, roughness: 0.58, metalness: 0.06, emissive: '#941e0c', emissiveIntensity: 0.52 }));
  const boomBuoyCapGeo = regGeo(new THREE.CylinderGeometry(BOOM_BUOY_RADIUS * 0.80, BOOM_BUOY_RADIUS * 0.98, BOOM_BUOY_CAP_H, 16));
  const boomBuoyCapMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.boomBuoyCap, roughness: 0.48, metalness: 0.04, emissive: '#8a867c', emissiveIntensity: 0.34 }));
  // Crisp dark-ink waterline outline: a torus hugging the float base + a flat ink disc beneath it
  const boomBuoyInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.boomBuoyInk }));
  const boomBuoyCollarGeo = regGeo(new THREE.TorusGeometry(BOOM_BUOY_INK_R - 0.02, 0.022, 6, 20).rotateX(Math.PI / 2));
  const boomBuoyInkDiscGeo = regGeo(new THREE.CircleGeometry(BOOM_BUOY_INK_R, 20).rotateX(-Math.PI / 2));
  const boomBuoyEyeGeo = regGeo(new THREE.TorusGeometry(0.042, 0.013, 5, 10));
  // W5.1-A: doubled wrought-iron boom (0.075 → 0.145), dark matte charcoal with crisp pale specular
  const BOOM_LINK_RADIUS = 0.145;
  const boomLinkGeo = regGeo(new THREE.TorusGeometry(BOOM_LINK_RADIUS, 0.05, 8, 14));
  // Crisp pale iron specular highlight strip riding the top of each link
  const boomSpecMat = regMat(new THREE.MeshBasicMaterial({ color: 0xc9d3d8 }));
  const boomSpecGeo = regGeo(new THREE.TorusGeometry(BOOM_LINK_RADIUS, 0.014, 4, 10, Math.PI * 0.5));
  const boomPostGeo = regGeo(new THREE.CylinderGeometry(0.07, 0.085, 0.26, 7));
  const boomChains = [];
  const BOOM_ICE_RIM_W = 0.48;
  const boomFeatherTex = regTex(makeBoomFeatherTexture());
  // W7-B: soft feathered alpha backing (no solid pasted white rectangle) + crisp 0.05-wide ice ribbon at WATER_Y + 0.006
  const boomIceRimMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.boomIceRim, map: boomFeatherTex, transparent: true, opacity: 0.58, depthWrite: false }));
  const boomIceRibbonMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.boomIceRim, transparent: true, opacity: 0.92, depthWrite: false }));
  const LINK_STEP = 0.23;
  const BOOM_Y = WATER_Y + 0.15;
  // W8.4: the padlock hangs on the SOUTH harbor-mouth chain (boomChains[1]) in wide-open navy water,
  // clear of the IRON ISLAND / FREE PORT badges at 1440x900 AND 1280x720 (Node-projected >= 22 px); it
  // sits in the narrow band between SMS Maros's stern (behind it) and the west rail bridge (in front of
  // it). The northern chain under Iron Island carries evenly spaced floats only.
  const PADLOCK_HOST_CHAIN = 1;
  for (const along of [-1.3, 1.3]) {
    const links = [];
    for (let w = -2.6; w <= 2.6 + 1e-6; w += LINK_STEP) {
      const lx = boomRefX + bfx * along + bsx * w;
      const lz = boomRefZ + bfz * along + bsz * w;
      if (!isInWater(lx, lz)) continue;
      links.push([lx, lz, w]);
    }
    if (links.length < 2) continue;
    const chain = new THREE.Group();
    chain.name = 'harbor-boom-chain';
    const yaw = Math.atan2(bsx, bsz);
    const midIdx = Math.floor(links.length / 2);
    // W8.4: the padlock hangs one link off-centre on its host chain, on the side AWAY from the FREE PORT
    // badge (which hangs below the port anchor), so the tall shackle never crowds the badge or the Maros
    // (brass clasp links follow it)
    const isPadlockChain = boomChains.length === PADLOCK_HOST_CHAIN;
    let lockIdx = midIdx;
    if (isPadlockChain && links.length >= 5) {
      const portAt = PROVINCE_BY_ID.get('port')?.at ?? [boomRefX, boomRefZ];
      const badgeX = portAt[0];
      const badgeZ = portAt[1] + 1.49; // main.js badge anchor: p.at[1] + 1.15 + 0.34
      const dPrev = Math.hypot(links[midIdx - 1][0] - badgeX, links[midIdx - 1][1] - badgeZ);
      const dNext = Math.hypot(links[midIdx + 1][0] - badgeX, links[midIdx + 1][1] - badgeZ);
      lockIdx = dNext >= dPrev ? midIdx + 1 : midIdx - 1;
    }
    links.forEach(([lx, lz], li) => {
      const isBrassClaspLink = isPadlockChain && Math.abs(li - lockIdx) === 1;
      const link = new THREE.Mesh(boomLinkGeo, isBrassClaspLink ? boomBrassMat : boomIronMat);
      link.position.set(lx, BOOM_Y, lz);
      // Alternate flat / upright links so the chain reads as interlocked iron, not a rope
      if (li % 2 === 0) link.rotation.set(Math.PI / 2, 0, yaw - Math.PI / 2);
      else link.rotation.set(0, yaw + Math.PI / 2, 0);
      link.scale.set(1.0, 0.72, 1.0);
      link.castShadow = true;
      chain.add(link);
      if (li % 2 === 1 && !isBrassClaspLink) {
        const spec = new THREE.Mesh(boomSpecGeo, boomSpecMat);
        spec.position.set(lx, BOOM_Y + 0.004, lz);
        spec.rotation.set(0, yaw + Math.PI / 2, Math.PI * 0.25);
        spec.name = 'harbor-boom-spec';
        chain.add(spec);
      }
    });
    const [ax, az, aw] = links[0];
    const [bx, bz, bw] = links[links.length - 1];
    const chainLen = Math.hypot(bx - ax, bz - az);
    const span = chainLen + LINK_STEP;
    const ux = chainLen > 1e-6 ? (bx - ax) / chainLen : bsx;
    const uz = chainLen > 1e-6 ? (bz - az) / chainLen : bsz;
    // W7-B: thin 0.05-wide #eef6f8 ice rim ribbon at WATER_Y + 0.006 beneath the full horizontal span (12.2:1 over navy water)
    const iceRibbon = new THREE.Mesh(flatUp(0.05, span + 0.16), boomIceRibbonMat);
    iceRibbon.position.set((ax + bx) * 0.5, WATER_Y + 0.006, (az + bz) * 0.5);
    iceRibbon.rotation.y = yaw;
    iceRibbon.renderOrder = 1;
    iceRibbon.name = 'harbor-boom-ice-ribbon';
    chain.add(iceRibbon);
    // W7-B: soft feathered foam backing (broken alpha, zero pasted rectangle edge)
    const rim = new THREE.Mesh(flatUp(BOOM_ICE_RIM_W, span + 0.24), boomIceRimMat);
    rim.position.set((ax + bx) * 0.5, WATER_Y + 0.088, (az + bz) * 0.5);
    rim.rotation.y = yaw;
    rim.renderOrder = 1;
    rim.name = 'harbor-boom-ice-rim';
    chain.add(rim);
    const under = new THREE.Mesh(flatUp(0.20, span), boomShadowMat);
    under.position.set((ax + bx) * 0.5, WATER_Y + 0.094, (az + bz) * 0.5);
    under.rotation.y = yaw;
    under.renderOrder = 2;
    under.name = 'harbor-boom-shadow';
    chain.add(under);
    // W7.1-A: enlarged vermilion painted floats with pale collar/cap stripe & dark mooring eye
    // W7.2: centred, generously spaced floats — mirrored pairs flanking the padlock on its host
    // chain (when the span allows), evenly spread (>= 0.86 apart) between the bollards otherwise
    const buoyDs = [];
    const bMin = BOOM_BUOY_END_MARGIN;
    const bMax = chainLen - BOOM_BUOY_END_MARGIN;
    if (isPadlockChain) {
      // mirrored float pairs flank the (off-centre) padlock link, not the bare chain midpoint
      const mid = Math.hypot(links[lockIdx][0] - ax, links[lockIdx][1] - az);
      for (let k = 0; ; k++) {
        const off = BOOM_BUOY_PADLOCK_GAP + k * BOOM_BUOY_SPACING;
        if (mid - off < bMin || mid + off > bMax) break;
        buoyDs.push(mid - off, mid + off);
      }
    } else if (bMax >= bMin) {
      const span = bMax - bMin;
      const n = Math.max(1, Math.floor(span / BOOM_BUOY_MIN_SPACING + 1e-6) + 1);
      const stepD = n > 1 ? Math.min(BOOM_BUOY_SPACING * 1.25, span / (n - 1)) : 0;
      const first = chainLen * 0.5 - (stepD * (n - 1)) / 2;
      for (let k = 0; k < n; k++) buoyDs.push(first + k * stepD);
    }
    for (const d of buoyDs) {
      const buoy = new THREE.Mesh(boomBuoyGeo, boomBuoyMat);
      buoy.position.set(ax + ux * d, BOOM_Y + 0.022, az + uz * d);
      buoy.castShadow = true;
      buoy.name = 'harbor-boom-buoy';
      const half = BOOM_BUOY_HEIGHT * 0.5;
      const cap = new THREE.Mesh(boomBuoyCapGeo, boomBuoyCapMat);
      cap.position.y = half + BOOM_BUOY_CAP_H * 0.5 - 0.004;
      cap.name = 'harbor-boom-buoy-cap';
      buoy.add(cap);
      const collar = new THREE.Mesh(boomBuoyCollarGeo, boomBuoyInkMat);
      collar.position.y = -half + 0.012;
      collar.name = 'harbor-boom-buoy-ink';
      buoy.add(collar);
      const inkDisc = new THREE.Mesh(boomBuoyInkDiscGeo, boomBuoyInkMat);
      // sits just above the feathered ice rim / boom shadow planes so the ink ring is never veiled
      inkDisc.position.y = -half + 0.022;
      inkDisc.name = 'harbor-boom-buoy-ink-disc';
      buoy.add(inkDisc);
      const eye = new THREE.Mesh(boomBuoyEyeGeo, boomIronMat);
      eye.position.y = half + BOOM_BUOY_CAP_H + 0.03;
      buoy.add(eye);
      chain.add(buoy);
    }
    for (const [px, pz] of [[ax - bsx * 0.06, az - bsz * 0.06], [bx + bsx * 0.06, bz + bsz * 0.06]]) {
      const post = new THREE.Mesh(boomPostGeo, boomIronMat);
      post.position.set(px, WATER_Y + 0.15, pz);
      post.name = 'harbor-boom-bollard';
      chain.add(post);
    }
    harborBoomGroup.add(chain);
    boomChains.push({ chain, links: links.length, span: aw - bw, mid: links[midIdx], lockAt: links[lockIdx], lockIdx, midIdx, yaw, isPadlockChain });
  }
  // Single tarnished brass padlock on the south harbor-mouth chain (one link off-centre, away from SMS Maros)
  let boomPadlock = null;
  if (boomChains.length) {
    const host = boomChains[PADLOCK_HOST_CHAIN] ?? boomChains[0];
    const [mx, mz] = host.lockAt;
    boomPadlock = new THREE.Group();
    boomPadlock.name = 'harbor-boom-padlock';
    // W8.3 camera-tilted iconic padlock: the tabletop camera looks down ~58° from +Z, so a padlock
    // standing upright with its face along the chain was seen edge-on and its tall U-shackle was
    // foreshortened flat onto the brass (a tiny gold chip in colour, gone in grayscale / 1280).
    // Now its width runs ALONG the chain, its face turns to the +Z camera side, and it tilts back
    // 38° so the full front-face silhouette + wide-open U-arch window read from the tabletop view.
    const PADLOCK_TILT = (38 * Math.PI) / 180;
    const PADLOCK_LIFT = 0.14; // rides just above the chain links so nothing clips the keyhole
    // W8.4: hangs off the chain toward the camera (+Z) so the 38° back-tilted shackle hooks over the
    // links, at 0.88 scale, clear of the IRON ISLAND / FREE PORT badges at 1440x900 AND 1280x720.
    // W8.6: droop 0.35 → 0.11 (0.24 north) lifts the brass foot off the north edge of the west rail-bridge
    // abutment, which sits in FRONT of the padlock and was clipping its base (Node raster: 0 px abutment/
    // pier and 0 px bollard contact at 1440x900 + 1280x720; a west nudge would touch the west bollard).
    // The padlock in turn sits in FRONT of SMS Maros's stern tip, separated by its dark-ink bevel.
    const PADLOCK_DROOP_Z = -0.10;
    const PADLOCK_SCALE = 0.88;
    const yawA = host.yaw + Math.PI / 2;
    const faceYaw = Math.cos(yawA) >= 0 ? yawA : host.yaw - Math.PI / 2; // local +Z face → +Z camera side
    boomPadlock.position.set(mx, BOOM_Y + PADLOCK_LIFT, mz + PADLOCK_DROOP_Z);
    boomPadlock.rotation.set(-PADLOCK_TILT, faceYaw, 0, 'YXZ');
    boomPadlock.scale.setScalar(PADLOCK_SCALE);
    // W8.3 bolder grayscale-proof padlock: burnished matte brass body framed by a crisp dark-ink
    // bevel, a bold dark-ink keyhole, and a thick dark-iron U-shackle with a bright pale-steel
    // outer edge so the open arch window over dark navy water pops in colour AND grayscale
    const PADLOCK_W = 0.88;
    const PADLOCK_H = 1.12; // overall height incl. the shackle arch
    const PADLOCK_DEPTH = 0.26;
    // W8.6: bolder dark-ink bevel (0.09 → 0.125) + 22% thicker shackle tube so the open U-arch and the
    // framed brass body survive the 1280x720 downscale and Rec.709 grayscale against SMS Maros's pale hull
    const PADLOCK_INK_PAD = 0.125; // dark-ink bevel plate is this much wider/taller than the brass body
    const PADLOCK_INK = '#0c1418';
    const SHACKLE_R = 0.31; // arch centreline radius
    const SHACKLE_TUBE = 0.095;
    const KEYHOLE = [0.17, 0.31]; // W8.7b slightly bolder keyhole for crisp 1280x720 legibility
    const bodyH = 0.62;
    const SHACKLE_LEG = PADLOCK_H - bodyH - SHACKLE_R - SHACKLE_TUBE; // straight legs lift the arch clear (open window)
    const bodyY = bodyH * 0.5 - 0.08; // body foot sits on the lifted chain line
    const bodyTop = bodyY + bodyH * 0.5;
    // W8.7b: brightened burnished brass (#f4c848 / #fce07a / emissive 0.48) pops cleanly against dark
    // river water in Rec.709 grayscale and frames the unlit #0c1418 keyhole at crisp contrast
    // W12.1: burnished gold face #e8be56 reads as gold (not pale yellow) inside the ivory halo
    const PADLOCK_BRASS = { color: '#f4c848', face: '#e8be56', roughness: 0.62, emissive: '#7a5812', emissiveIntensity: 0.56 };
    const padBrassMat = regMat(new THREE.MeshStandardMaterial({
      color: new THREE.Color(PADLOCK_BRASS.color), roughness: PADLOCK_BRASS.roughness, metalness: 0.28,
      emissive: new THREE.Color(PADLOCK_BRASS.emissive), emissiveIntensity: PADLOCK_BRASS.emissiveIntensity,
    }));
    const padFaceMat = regMat(new THREE.MeshStandardMaterial({
      color: new THREE.Color(PADLOCK_BRASS.face), roughness: PADLOCK_BRASS.roughness, metalness: 0.24,
      emissive: new THREE.Color(PADLOCK_BRASS.emissive), emissiveIntensity: PADLOCK_BRASS.emissiveIntensity,
    }));
    const padInkMat = regMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(PADLOCK_INK), roughness: 0.82, metalness: 0.1 }));
    // Unlit keyhole ink: stays a crisp near-black slot under every season light (no lit-grey wash)
    const padKeyholeMat = regMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(PADLOCK_INK) }));
    const padShackleMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.boomIron, roughness: 0.58, metalness: 0.45 }));
    const PADLOCK_STEEL = '#eef4f8'; // W12.1: brighter pale-steel outer shackle highlight
    const padSteelMat = regMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(PADLOCK_STEEL) }));
    // W12.1: pale-ivory parchment medallion halo, slightly raised behind the dark-ink bevel, so the closed
    // padlock pops off the dark river in colour AND Rec.709 grayscale (ivory | ink | gold | ink keyhole)
    const PADLOCK_HALO = '#efe5cb';
    const PADLOCK_HALO_PAD = 0.12; // halo plate is this much wider/taller than the ink bevel
    const padHaloMat = regMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(PADLOCK_HALO) }));
    const halo = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(PADLOCK_W + PADLOCK_INK_PAD + PADLOCK_HALO_PAD, bodyH + PADLOCK_INK_PAD + PADLOCK_HALO_PAD, PADLOCK_DEPTH - 0.08)),
      padHaloMat,
    );
    halo.name = 'harbor-boom-padlock-halo';
    halo.position.y = bodyY;
    boomPadlock.add(halo);
    const ink = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(PADLOCK_W + PADLOCK_INK_PAD, bodyH + PADLOCK_INK_PAD, PADLOCK_DEPTH - 0.04)),
      padInkMat,
    );
    ink.name = 'harbor-boom-padlock-ink';
    ink.position.y = bodyY;
    boomPadlock.add(ink);
    const body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(PADLOCK_W, bodyH, PADLOCK_DEPTH)), padBrassMat);
    body.name = 'harbor-boom-padlock-body';
    body.position.y = bodyY;
    body.castShadow = true;
    boomPadlock.add(body);
    // Raised matte face plates front & back, each with a bold oversized dark-ink keyhole
    const khHeadR = KEYHOLE[0] * 0.5;
    const khSlotW = KEYHOLE[0] * 0.56;
    const khSlotH = KEYHOLE[1] - khHeadR * 1.4;
    const khHeadGeo = regGeo(new THREE.CylinderGeometry(khHeadR, khHeadR, 0.014, 18).rotateX(Math.PI / 2));
    const khSlotGeo = regGeo(new THREE.BoxGeometry(khSlotW, khSlotH, 0.014));
    const khTopY = bodyY + 0.02 + KEYHOLE[1] * 0.5;
    const faceGeo = regGeo(new THREE.BoxGeometry(PADLOCK_W * 0.78, bodyH * 0.74, 0.02));
    for (const zf of [-1, 1]) {
      const emboss = new THREE.Mesh(faceGeo, padFaceMat);
      emboss.name = 'harbor-boom-padlock-face';
      emboss.position.set(0, bodyY, zf * (PADLOCK_DEPTH * 0.5 + 0.01));
      boomPadlock.add(emboss);
      const keyhole = new THREE.Group();
      keyhole.name = 'harbor-boom-padlock-keyhole';
      keyhole.position.set(0, 0, zf * (PADLOCK_DEPTH * 0.5 + 0.026));
      const head = new THREE.Mesh(khHeadGeo, padKeyholeMat);
      head.position.y = khTopY - khHeadR;
      keyhole.add(head);
      const slot = new THREE.Mesh(khSlotGeo, padKeyholeMat);
      slot.position.y = khTopY - khHeadR - khSlotH * 0.5;
      keyhole.add(slot);
      keyhole.userData.size = [KEYHOLE[0], KEYHOLE[1]];
      boomPadlock.add(keyhole);
    }
    // Tall open U-shackle: two straight iron legs rising out of the body + a half-torus arch,
    // with a bright pale-steel edge riding the outer camera-facing rim of the whole U
    const shackle = new THREE.Group();
    shackle.name = 'harbor-boom-padlock-shackle';
    const legLen = SHACKLE_LEG + 0.05; // legs seat 0.05 into the brass body
    const legGeo = regGeo(new THREE.CylinderGeometry(SHACKLE_TUBE, SHACKLE_TUBE, legLen, 12));
    const STEEL_TUBE = 0.034; // W12.1: thicker pale-steel outer rim (was 0.026) // W8.6: +24% pale-steel rim so the open U-arch never thins out at 1280x720
    const steelR = SHACKLE_R + SHACKLE_TUBE * 0.42;
    const steelZ = SHACKLE_TUBE * 0.6;
    const steelLegGeo = regGeo(new THREE.CylinderGeometry(STEEL_TUBE, STEEL_TUBE, SHACKLE_LEG, 8));
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, padShackleMat);
      leg.position.set(sx * SHACKLE_R, bodyTop - 0.05 + legLen * 0.5, 0);
      leg.castShadow = true;
      shackle.add(leg);
      const steelLeg = new THREE.Mesh(steelLegGeo, padSteelMat);
      steelLeg.name = 'harbor-boom-padlock-steel-edge';
      steelLeg.position.set(sx * steelR, bodyTop + SHACKLE_LEG * 0.5, steelZ);
      shackle.add(steelLeg);
    }
    const arch = new THREE.Mesh(regGeo(new THREE.TorusGeometry(SHACKLE_R, SHACKLE_TUBE, 12, 28, Math.PI)), padShackleMat);
    arch.position.y = bodyTop + SHACKLE_LEG;
    arch.castShadow = true;
    shackle.add(arch);
    const steelArch = new THREE.Mesh(regGeo(new THREE.TorusGeometry(steelR, STEEL_TUBE, 8, 28, Math.PI)), padSteelMat);
    steelArch.name = 'harbor-boom-padlock-steel-edge';
    steelArch.position.set(0, bodyTop + SHACKLE_LEG, steelZ);
    shackle.add(steelArch);
    boomPadlock.add(shackle);
    const totalH = bodyH + SHACKLE_LEG + SHACKLE_R + SHACKLE_TUBE;
    boomPadlock.userData.size = [PADLOCK_W, totalH];
    boomPadlock.userData.inkSize = [PADLOCK_W + PADLOCK_INK_PAD, bodyH + PADLOCK_INK_PAD];
    boomPadlock.userData.bodyH = bodyH;
    boomPadlock.userData.shackle = {
      r: SHACKLE_R, tube: SHACKLE_TUBE, leg: SHACKLE_LEG, steelEdge: PADLOCK_STEEL, steelTube: STEEL_TUBE,
      // open negative-space window inside the U (width × height above the body top)
      window: [2 * (SHACKLE_R - SHACKLE_TUBE), SHACKLE_LEG + SHACKLE_R - SHACKLE_TUBE],
    };
    boomPadlock.userData.keyhole = KEYHOLE.slice();
    boomPadlock.userData.tilt = { deg: 38, lift: PADLOCK_LIFT, faceYaw, order: 'YXZ' };
    boomPadlock.userData.mount = { chain: boomChains.indexOf(host), lockIdx: host.lockIdx, droopZ: PADLOCK_DROOP_Z, scale: PADLOCK_SCALE };
    boomPadlock.userData.brass = { ...PADLOCK_BRASS };
    boomPadlock.userData.inkColor = PADLOCK_INK;
    boomPadlock.userData.inkPad = PADLOCK_INK_PAD;
    boomPadlock.userData.halo = { color: PADLOCK_HALO, pad: PADLOCK_HALO_PAD, size: [PADLOCK_W + PADLOCK_INK_PAD + PADLOCK_HALO_PAD, bodyH + PADLOCK_INK_PAD + PADLOCK_HALO_PAD] };
    boomPadlock.userData.mats = { brass: padBrassMat, face: padFaceMat, ink: padInkMat, keyhole: padKeyholeMat, shackle: padShackleMat, steel: padSteelMat, halo: padHaloMat };
    host.chain.add(boomPadlock);
  }

  // Crisp brass-and-iron ice-lock clasp right beside SMS Maros
  const lockClasp = new THREE.Group();
  lockClasp.name = 'maros-ice-lock-clasp';
  lockClasp.position.set(marosFrozenX + msx * 0.5, WATER_Y + 0.07, marosFrozenZ + msz * 0.5);
  lockClasp.rotation.y = marosLockHeading;
  const claspPlate = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.2, 0.05, 0.28)), boomIronMat);
  claspPlate.position.y = 0.025;
  lockClasp.add(claspPlate);
  const claspBand = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 0.03, 0.06)), boomBrassMat);
  claspBand.position.y = 0.062;
  lockClasp.add(claspBand);
  const claspShackle = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.075, 0.02, 6, 12, Math.PI)), boomIronMat);
  claspShackle.position.set(-0.1, 0.05, 0);
  claspShackle.rotation.y = Math.PI / 2;
  lockClasp.add(claspShackle);
  const claspPinGeo = regGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 6));
  for (const pz of [-0.1, 0.1]) {
    const pin = new THREE.Mesh(claspPinGeo, boomBrassMat);
    pin.position.set(0.05, 0.06, pz);
    lockClasp.add(pin);
  }
  for (let k = 0; k < 3; k++) {
    const link = new THREE.Mesh(boomLinkGeo, k === 1 ? boomBrassMat : boomIronMat);
    link.position.set(-0.17 - k * 0.09, 0.05, 0);
    link.rotation.set(k % 2 === 0 ? Math.PI / 2 : 0, Math.PI / 2, 0);
    link.scale.setScalar(0.7);
    lockClasp.add(link);
  }
  harborBoomGroup.add(lockClasp);
  packIceGroup.add(harborBoomGroup);
  packIceGroup.visible = false;
  group.add(packIceGroup);

  // ── 3. Sixteen Irregular Cartographic Provinces + exact y = 0 pick meshes ────
  const pickMeshes = [];
  const provinceVisuals = new Map();
  const pickMat = regMat(new THREE.MeshBasicMaterial({ side: THREE.FrontSide, visible: false }));
  const rimeRimMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.rime, transparent: true, opacity: 0.0, depthWrite: false }));

  for (const p of provinces) {
    const pickGeo = regGeo(makeFlatPolyGeometry(p.polygon, LAND_TOP_Y, [], 0.25));
    const pickMesh = new THREE.Mesh(pickGeo, pickMat);
    pickMesh.name = `pick-${p.id}`;
    pickMesh.userData.provinceId = p.id;
    group.add(pickMesh);
    pickMeshes.push(pickMesh);

    // Rendered face uses the same 2-pass Chaikin shore as the water rings (picks stay exact)
    const shore = chaikinShoreRing(p.polygon, 2);
    const shorePts = shore.pts;
    const n = shorePts.length;
    const insets = shorePts.map((v, i) => {
      const w = shorePts[(i + 1) % n];
      if (isFrameEdge(v, w)) return 0.0;
      if (shore.smooth[i]) return 0.03;
      return 0.025;
    });
    const carvedPts = offsetPolygonStrict(shorePts, insets);

    const provGroup = new THREE.Group();
    provGroup.name = `province-${p.id}`;

    const faceMat = surveyMat(PALETTE.neutralFace.clone(), {
      map: surveyColorTex, bumpMap: surveyBumpTex, roughnessMap: surveyRoughTex, vertexColors: true,
    });
    const faceMesh = new THREE.Mesh(regGeo(makeSurveyFaceGeometry(carvedPts, LAND_TOP_Y, p.id)), faceMat);
    faceMesh.receiveShadow = true;
    faceMesh.name = `face-${p.id}`;
    provGroup.add(faceMesh);

    const skirtMat = surveyMat(PALETTE.neutralSkirt.clone(), {
      map: skirtColorTex, bumpMap: skirtBumpTex, roughnessMap: skirtRoughTex,
    });
    const skirtMesh = new THREE.Mesh(regGeo(makeSkirtGeometry(carvedPts, LAND_TOP_Y, BED_Y - 0.02, 0.03)), skirtMat);
    skirtMesh.receiveShadow = true;
    provGroup.add(skirtMesh);

    // Single crisp #162e32 petrol key-block ink border (0.11 wide)
    const inkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink.clone() }));
    const inkInner = offsetPolygonStrict(carvedPts, carvedPts.map(() => 0.11));
    const inkBorder = new THREE.Mesh(regGeo(makeOutlineRibbonGeometry(carvedPts, inkInner, LAND_TOP_Y + 0.0055)), inkMat);
    inkBorder.name = `ink-border-${p.id}`;
    provGroup.add(inkBorder);

    // Thin frost rime crust hugging the inner border (seasonal only; zero autumn halo)
    const rimeOuter = offsetPolygonStrict(carvedPts, carvedPts.map(() => 0.115));
    const rimeInner = offsetPolygonStrict(carvedPts, carvedPts.map(() => 0.19));
    provGroup.add(new THREE.Mesh(regGeo(makeOutlineRibbonGeometry(rimeOuter, rimeInner, LAND_TOP_Y + 0.0025)), rimeRimMat));

    // Supply-cut distress band (amber ↔ vermilion pulse), hidden at rest
    const distressMat = regMat(new THREE.MeshBasicMaterial({
      color: PALETTE.distressAmber.clone(),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }));
    const distressInner = offsetPolygonStrict(carvedPts, carvedPts.map(() => 0.58));
    const distress = new THREE.Mesh(regGeo(makeOutlineRibbonGeometry(inkInner, distressInner, LAND_TOP_Y + 0.0075)), distressMat);
    distress.name = `supply-cut-pulse-${p.id}`;
    distress.visible = false;
    provGroup.add(distress);

    group.add(provGroup);
    provinceVisuals.set(p.id, {
      id: p.id,
      owner: p.owner ?? null,
      provGroup,
      faceMat,
      skirtMat,
      inkMat,
      distress,
      distressMat,
      slamT: -1,
      flashColor: new THREE.Color(),
      pulseT: -1,
    });
  }

  // W10: Crisp 1887 Habsburg cut-stone embankment quay wall edges along urban riverbanks (eHub, wHub, port, island, wCap)
  const URBAN_QUAY_PROVINCES = new Set(['wCap', 'wHub', 'eHub', 'port', 'island']);
  const quayGroup = new THREE.Group();
  quayGroup.name = 'danube-urban-quays';
  const quayCopingMat = toon(PALETTE.quayCoping.clone());
  const quayMasonryMat = toon(PALETTE.quayMasonry.clone());
  const quayBollardMat = toon(PALETTE.beaconIron.clone());
  const quayGlintMat = regMat(new THREE.MeshBasicMaterial({
    color: PALETTE.duskGlintAutumn.clone(),
    map: mistTex,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const quayPilasterGeo = regGeo(new THREE.BoxGeometry(0.065, 0.22, 0.075));
  const quayBollardGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.065, 6));
  const quayGlintGeo = flatUp(1.0, 1.0);
  for (const p of provinces) {
    if (!URBAN_QUAY_PROVINCES.has(p.id)) continue;
    const shore = chaikinShoreRing(p.polygon, 2);
    const shorePts = shore.pts;
    const n = shorePts.length;
    const insets = shorePts.map((v, i) => {
      const w = shorePts[(i + 1) % n];
      if (isFrameEdge(v, w)) return 0.0;
      if (shore.smooth[i]) return 0.03;
      return 0.025;
    });
    const carvedPts = offsetPolygonStrict(shorePts, insets);
    const parent = provinceVisuals.get(p.id).provGroup;
    for (let i = 0; i < n; i++) {
      if (!shore.smooth[i]) continue;
      const a = carvedPts[i];
      const b = carvedPts[(i + 1) % n];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.08) continue;
      const mx = (a[0] + b[0]) * 0.5;
      const mz = (a[1] + b[1]) * 0.5;
      let nx = -dz / len;
      let nz = dx / len;
      if (!isInWater(mx + nx * 0.08, mz + nz * 0.08)) {
        nx = -nx;
        nz = -nz;
      }
      const rotY = -Math.atan2(dz, dx);
      // Dressed stone embankment coping curb hugging the carved waterfront border
      const coping = new THREE.Mesh(regGeo(new THREE.BoxGeometry(len + 0.02, 0.024, 0.082)), quayCopingMat);
      coping.position.set(mx - nx * 0.038, LAND_TOP_Y + 0.012, mz - nz * 0.038);
      coping.rotation.y = rotY;
      coping.receiveShadow = true;
      parent.add(coping);
      // Vertical dressed ashlar masonry face dropping to the waterline
      const wallH = LAND_TOP_Y - (WATER_Y - 0.03);
      const wall = new THREE.Mesh(regGeo(new THREE.BoxGeometry(len + 0.015, wallH, 0.036)), quayMasonryMat);
      wall.position.set(mx + nx * 0.008, (LAND_TOP_Y + WATER_Y - 0.03) * 0.5, mz + nz * 0.008);
      wall.rotation.y = rotY;
      parent.add(wall);
      // Spaced stone buttress pilasters + mooring bollards clear of bridge abutments
      if (len >= 0.42 && distToRails(mx, mz) > 0.58) {
        const pil = new THREE.Mesh(quayPilasterGeo, quayMasonryMat);
        pil.position.set(mx + nx * 0.022, LAND_TOP_Y - 0.095, mz + nz * 0.022);
        pil.rotation.y = rotY;
        parent.add(pil);
        const bol = new THREE.Mesh(quayBollardGeo, quayBollardMat);
        bol.position.set(mx - nx * 0.04, LAND_TOP_Y + 0.042, mz - nz * 0.04);
        parent.add(bol);
      }
      // Subtle warm golden urban waterfront reflection streak on open river water beside the quay
      const wx = mx + nx * 0.24;
      const wz = mz + nz * 0.24;
      if (len >= 0.35 && isInWater(wx, wz)) {
        const glint = new THREE.Mesh(quayGlintGeo, quayGlintMat);
        glint.position.set(wx, WATER_Y + 0.0095, wz);
        glint.rotation.y = rotY;
        glint.scale.set(len * 0.92, 1, 0.34);
        glint.renderOrder = 2;
        quayGroup.add(glint);
      }
    }
  }
  group.add(quayGroup);

  const featureParent = (x, z) => {
    const p = provinceAt(x, z);
    return p ? provinceVisuals.get(p.id).provGroup : group;
  };

  // ── 4. Broad Low-Poly Cartographic Hill Massifs + crisp Alföld straw wash ────
  const reliefGroup = new THREE.Group();
  reliefGroup.name = 'danube-bend-relief';
  const reliefBodies = [];
  const tmpHillCol = new THREE.Color();

  for (const m of MASSIFS) {
    const pts = m.range.points;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [px, pz] of pts) {
      x0 = Math.min(x0, px); x1 = Math.max(x1, px);
      z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
    }
    const pad = m.reach * 1.25;
    x0 = Math.max(-INNER_HALF_W, x0 - pad); x1 = Math.min(INNER_HALF_W, x1 + pad);
    z0 = Math.max(-INNER_HALF_D, z0 - pad); z1 = Math.min(INNER_HALF_D, z1 + pad);
    const step = 0.17;
    const nx = Math.max(2, Math.ceil((x1 - x0) / step));
    const nz = Math.max(2, Math.ceil((z1 - z0) / step));
    // Jittered lattice → organic low-poly facets; height fades into the plate on a soft contour
    const grid = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const edgeI = i === 0 || i === nx;
        const edgeJ = j === 0 || j === nz;
        let x = x0 + (i / nx) * (x1 - x0);
        let z = z0 + (j / nz) * (z1 - z0);
        if (!edgeI) x += (hash2(i * 3.1 + m.peak, j * 1.7) - 0.5) * step * 0.45;
        if (!edgeJ) z += (hash2(i * 2.3, j * 4.1 + m.peak) - 0.5) * step * 0.45;
        const h = massifRawHeight(m, x, z) * massifMask(x, z);
        const wet = isInWater(x, z);
        grid.push({ x, z, h, y: h - MASSIF_SINK, wet });
      }
    }
    const positions = [];
    const colors = [];
    const pushV = (v) => {
      positions.push(v.x, v.y, v.z);
      const f = clamp(v.h / Math.max(1e-6, m.peak), 0, 1);
      tmpHillCol.copy(m.base).lerp(m.mid, smoothstep(0.05, 0.6, f)).lerp(m.cap, smoothstep(0.6, 1.0, f) * 0.7);
      // Engraved contour: each tread edge (riser) shades a touch darker; feather the toe into the ground
      const stepH = Math.max(0.04, m.peak / 5);
      const fr = (v.h / stepH) % 1;
      const riser = v.h > 1e-4 && fr > 0.02 && fr < 0.98 ? 0.9 : 1.0;
      const toe = lerp(0.9, 1.0, smoothstep(0.0, 0.08, v.h));
      tmpHillCol.multiplyScalar(riser * toe);
      colors.push(tmpHillCol.r, tmpHillCol.g, tmpHillCol.b);
    };
    const tri = (a, b, c) => {
      if (a.y <= 0 && b.y <= 0 && c.y <= 0) return;
      if (a.wet || b.wet || c.wet) return;
      // Face +Y
      const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
      if (ny >= 0) { pushV(a); pushV(b); pushV(c); } else { pushV(a); pushV(c); pushV(b); }
    };
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const g00 = grid[j * (nx + 1) + i];
        const g10 = grid[j * (nx + 1) + i + 1];
        const g01 = grid[(j + 1) * (nx + 1) + i];
        const g11 = grid[(j + 1) * (nx + 1) + i + 1];
        if ((i + j) % 2 === 0) { tri(g00, g10, g11); tri(g00, g11, g01); }
        else { tri(g00, g10, g01); tri(g10, g11, g01); }
      }
    }
    if (!positions.length) continue;
    const bodyGeo = regGeo(new THREE.BufferGeometry());
    bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    bodyGeo.computeVertexNormals();
    // W5-A woodcut snow crests: flat-ish, high facets take ragged white gouges in Deep Freeze
    const nrm = bodyGeo.attributes.normal;
    const snowMask = new Float32Array(positions.length / 3);
    const snowHeight = Math.min(RELIEF_SNOW_HEIGHT_FRAC * MASSIF_MAX_PEAK, 0.6 * m.peak);
    for (let vi = 0; vi < snowMask.length; vi++) {
      const vx = positions[vi * 3];
      const vz = positions[vi * 3 + 2];
      const vh = positions[vi * 3 + 1] + MASSIF_SINK;
      // W6-A: soft multiplicative gradient (slope × height × noise) instead of hard per-vertex cuts
      const slopeK = smoothstep(RELIEF_SNOW_NORMAL_Y - RELIEF_SNOW_SLOPE_BAND * 0.5, RELIEF_SNOW_NORMAL_Y + RELIEF_SNOW_SLOPE_BAND, nrm.getY(vi));
      const heightK = smoothstep(snowHeight * (1 - RELIEF_SNOW_HEIGHT_BAND * 0.5), snowHeight * (1 + RELIEF_SNOW_HEIGHT_BAND), vh);
      if (slopeK <= 0 || heightK <= 0) continue;
      const ragged = periodicFbm(vx * 0.21 + 0.37, vz * 0.21 + 0.11, 3) * 0.85 + hash2(vx * 13.1, vz * 7.7) * 0.15;
      const noiseK = smoothstep(RELIEF_SNOW_NOISE - RELIEF_SNOW_NOISE_BAND * 0.4, RELIEF_SNOW_NOISE + RELIEF_SNOW_NOISE_BAND, ragged);
      // W6.1-A: soft snow-drift floor under the ragged gouges so crests read smoothly drifted, not mottled
      snowMask[vi] = Math.max(slopeK * heightK * noiseK, RELIEF_SNOW_DRIFT * heightK * (0.55 + 0.45 * slopeK));
    }
    const baseColors = Float32Array.from(colors);
    const bodyMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      flatShading: true,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.0,
    }));
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.name = `relief-massif-${m.range.name}`;
    body.castShadow = true;
    body.receiveShadow = true;
    reliefGroup.add(body);
    let crestVerts = 0;
    for (let vi = 0; vi < snowMask.length; vi++) if (snowMask[vi] > 0) crestVerts += 1;
    reliefBodies.push({ bodyMat, isAlfold: false, bodyGeo, baseColors, snowMask, name: m.range.name, crestVerts });
  }
  group.add(reliefGroup);

  // Great Alföld: crisp, faint warm-ochre stipple strictly inside Kecskemét (no scratched streaks)
  const alfoldMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.alfoldStraw.clone(), transparent: true, opacity: 0.30, depthWrite: false }));
  const alfoldMeshes = [];
  const ALFOLD_PROVINCE = 'kecskemet';
  for (const range of MOUNTAIN_RANGES.filter(isAlfoldRange)) {
    const sampler = makePolylineSampler(range.points.map((q) => [q[0], q[1], range.radius]));
    const byProv = new Map();
    const scr = [0, 0, 0, 0, 0];
    const dots = Math.round(sampler.total / 0.11);
    let si = 0;
    for (let k = 0; k < dots; k++) {
      sampler.sample((k + 0.5) / dots, scr);
      for (const lane of [-0.7, -0.35, 0.0, 0.35, 0.7]) {
        si++;
        const lat = (lane + (hash2(k, si) - 0.5) * 0.22) * range.radius;
        const along = (hash2(si, 3.7) - 0.5) * 0.08;
        const cx = scr[0] - scr[4] * lat + scr[3] * along;
        const cz = scr[1] + scr[3] * lat + scr[4] * along;
        const prov = provinceAt(cx, cz);
        if (!prov || prov.id !== ALFOLD_PROVINCE) continue;
        if (distToPolygonEdges(cx, cz, prov.polygon) <= 0.24 || isInWater(cx, cz)) continue;
        if (distToRails(cx, cz) <= 0.18 || distToFootprints(cx, cz) <= 0.1) continue;
        // Small crisp 4-point stipple lozenge (≈0.03 across)
        const rr = 0.012 + hash2(si, 8.3) * 0.008;
        const rot = hash2(si, 5.1) * Math.PI;
        const ca = Math.cos(rot) * rr;
        const sa = Math.sin(rot) * rr;
        const list = byProv.get(prov.id) ?? [];
        list.push(cx + ca, 0, cz + sa, cx - sa * 0.7, 0, cz + ca * 0.7, cx - ca, 0, cz - sa);
        list.push(cx + ca, 0, cz + sa, cx - ca, 0, cz - sa, cx + sa * 0.7, 0, cz - ca * 0.7);
        byProv.set(prov.id, list);
      }
    }
    for (const [pid, list] of byProv) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      const idx = [];
      for (let i = 0; i < list.length / 3; i++) idx.push(i);
      g.setIndex(idx);
      orientIndexedUp(g);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(regGeo(g), alfoldMat);
      mesh.position.y = LAND_TOP_Y + 0.006;
      mesh.name = `alfold-stipple-${pid}`;
      provinceVisuals.get(pid).provGroup.add(mesh);
      alfoldMeshes.push(mesh);
    }
  }

  // ── 5. Woodcut Spruce: three uneven firs within 0.23 of every pine point ─────
  const pineMats = [toon(PALETTE.pineDark.clone()), toon(PALETTE.pineMid.clone()), toon(PALETTE.pineLight.clone())];
  const trunkMat = toon(PALETTE.trunk);
  const pineInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink, side: THREE.BackSide }));
  const baseRingMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.36, depthWrite: false }));
  const pineSnowMat = toon(PALETTE.pineSnow.clone().lerp(PALETTE.pineMid, PINE_SNOW_SAGE_BLEND));
  const pineSnowMeshes = [];
  // W5.1-A: tight pointed conical evergreen tiers (tall & narrow, never puffy)
  const tierGeo1 = regGeo(new THREE.ConeGeometry(0.15, 0.30, 7));
  const tierGeo2 = regGeo(new THREE.ConeGeometry(0.112, 0.28, 7));
  const tierGeo3 = regGeo(new THREE.ConeGeometry(0.072, 0.25, 7));
  const trunkGeo = regGeo(new THREE.CylinderGeometry(0.022, 0.030, 0.13, 6));
  const baseRingGeo = regGeo(new THREE.RingGeometry(0.068, 0.108, 12).rotateX(-Math.PI / 2));
  // W5.1-A crisp white pointed peak cap (no squat mid-tier dust blob)
  const pineCapGeo = regGeo(new THREE.ConeGeometry(0.068, 0.17, 7));
  // W6-A layered snow shelves: open frustum bands draped over each tier's visible upper slope
  const snowBandGeo = (r, h) => regGeo(new THREE.CylinderGeometry(r * (1 - 0.55) * 1.07, r * (1 - 0.28) * 1.07, h * 0.27, 7, 1, true));
  const snowBandGeo1 = snowBandGeo(0.15, 0.30);
  const snowBandGeo2 = snowBandGeo(0.112, 0.28);
  const conifers = [];

  function addConifer(x, z, scale, idx) {
    const t = new THREE.Group();
    t.name = `conifer-${idx}`;
    const parent = featureParent(x, z);
    t.position.set(x, reliefHeightAt(x, z), z);
    const sc = scale * CONIFER_SCALE;
    t.scale.set(sc, sc * (0.92 + hash2(idx, 17) * 0.3), sc);
    const ring = new THREE.Mesh(baseRingGeo, baseRingMat);
    ring.position.y = 0.005;
    t.add(ring);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.065;
    t.add(trunk);
    const mat = pineMats[idx % pineMats.length];
    const rotY = (idx * 0.5) % Math.PI;
    for (const tr of [
      { geo: tierGeo1, y: 0.22, ink: 1.055 },
      { geo: tierGeo2, y: 0.37, ink: 1.060 },
      { geo: tierGeo3, y: 0.51, ink: 1.068 },
    ]) {
      const m = new THREE.Mesh(tr.geo, mat);
      m.position.y = tr.y;
      m.rotation.y = rotY;
      m.castShadow = true;
      t.add(m);
      const ink = new THREE.Mesh(tr.geo, pineInkMat);
      ink.position.y = tr.y;
      ink.rotation.y = rotY;
      ink.scale.set(tr.ink, 1.03, tr.ink);
      t.add(ink);
    }
    for (const sb of [
      { geo: snowBandGeo1, y: 0.22 - 0.15 + 0.30 * 0.415 },
      { geo: snowBandGeo2, y: 0.37 - 0.14 + 0.28 * 0.415 },
    ]) {
      const band = new THREE.Mesh(sb.geo, pineSnowMat);
      band.name = 'conifer-snow-shelf';
      band.position.y = sb.y;
      band.rotation.y = rotY;
      band.visible = false;
      t.add(band);
      pineSnowMeshes.push(band);
    }
    const cap = new THREE.Mesh(pineCapGeo, pineSnowMat);
    cap.name = 'conifer-snow-peak';
    cap.position.y = 0.6;
    cap.visible = false;
    t.add(cap);
    pineSnowMeshes.push(cap);
    parent.add(t);
    conifers.push({ x, z, cluster: Math.floor(idx / 3) });
  }

  PINE_CLUSTERS.forEach(([cx, cz], ci) => {
    const base = hash2(ci, 3.7) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const a = base + k * 2.094 + (rng() - 0.5) * 0.7;
      const r = 0.09 + rng() * 0.13; // <= 0.22 < 0.23
      addConifer(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.66 + rng() * 0.38, ci * 3 + k);
    }
  });

  // ── 6. Wheat Terraces: 5 curving opaque furrows + grounded barn & tall stook ─
  const wheatGroup = new THREE.Group();
  wheatGroup.name = 'wheat-terraces';
  const wheatMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.wheatAutumn.clone(), vertexColors: true, roughness: 0.9, metalness: 0 }));
  const furrowMat = toon(PALETTE.furrowInk.clone(), { transparent: false, opacity: 1.0, depthWrite: true });
  const fenceInkMat = toon(new THREE.Color('#2c241d'));
  const barnWallMat = toon(new THREE.Color('#9e7a54'));
  const barnRoofMat = toon(PALETTE.barnRoofRed.clone());
  const barnPlinthMat = toon(new THREE.Color('#4a3a2c'));
  const barnInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink, side: THREE.BackSide }));
  const haystackMat = toon(new THREE.Color('#e3bf63'));
  const haystackSnowMat = toon(PALETTE.snowBright.clone());
  const farmSnowMeshes = [];
  const barnRoofGeo = regGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.34, 3));
  barnRoofGeo.rotateZ(Math.PI / 2);
  barnRoofGeo.rotateX(Math.PI / 6);
  const barnWallGeo = regGeo(new THREE.BoxGeometry(0.31, 0.13, 0.21));
  const barnDoorGeo = regGeo(new THREE.BoxGeometry(0.068, 0.082, 0.018));
  const barnRidgeGeo = regGeo(new THREE.BoxGeometry(0.35, 0.018, 0.020));
  const barnPlinthGeo = flatUp(0.44, 0.32);
  const stookBaseGeo = regGeo(new THREE.CylinderGeometry(0.068, 0.084, 0.08, 7));
  const stookConeGeo = regGeo(new THREE.ConeGeometry(0.076, 0.24, 7));
  const stookBandGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.016, 7));
  const stookSnowGeo = regGeo(new THREE.ConeGeometry(0.05, 0.06, 7));
  const cartBedGeo = regGeo(new THREE.BoxGeometry(0.22, 0.058, 0.125));
  const cartRailGeo = regGeo(new THREE.BoxGeometry(0.22, 0.022, 0.012));
  const cartShaftGeo = regGeo(new THREE.BoxGeometry(0.095, 0.012, 0.012));
  const cartWheelGeo = regGeo(new THREE.CylinderGeometry(0.050, 0.050, 0.016, 10));
  cartWheelGeo.rotateX(Math.PI / 2);
  const cartSackGeo = regGeo(new THREE.SphereGeometry(0.044, 7, 5));
  const hayrickBaseGeo = regGeo(new THREE.BoxGeometry(0.26, 0.095, 0.145));
  const hayrickTopGeo = regGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.26, 3));
  hayrickTopGeo.rotateZ(Math.PI / 2);
  hayrickTopGeo.rotateX(Math.PI / 6);
  const hayrickSnowGeo = regGeo(new THREE.BoxGeometry(0.22, 0.024, 0.095));
  const hedgeTuftGeo = regGeo(new THREE.DodecahedronGeometry(0.058, 0));
  const hedgePostGeo = regGeo(new THREE.BoxGeometry(0.018, 0.078, 0.018));
  const hedgeRailGeo = regGeo(new THREE.BoxGeometry(0.32, 0.014, 0.014));
  const hedgeSnowGeo = regGeo(new THREE.DodecahedronGeometry(0.042, 0));
  const hedgeMat = toon(new THREE.Color('#4a5c3d'));
  const cartSackMat = toon(new THREE.Color('#d8b366'));
  const farmsteads = [];

  function addBarn(x, z, rotY) {
    const barn = new THREE.Group();
    barn.name = 'farm-barn';
    barn.position.set(x, LAND_TOP_Y, z);
    barn.rotation.y = rotY;
    barn.scale.setScalar(1.3);
    const plinth = new THREE.Mesh(barnPlinthGeo, barnPlinthMat);
    plinth.position.y = 0.004;
    barn.add(plinth);
    const walls = new THREE.Mesh(barnWallGeo, barnWallMat);
    walls.position.y = 0.065;
    walls.castShadow = true;
    walls.receiveShadow = true;
    barn.add(walls);
    const wallsInk = new THREE.Mesh(barnWallGeo, barnInkMat);
    wallsInk.position.copy(walls.position);
    wallsInk.scale.setScalar(1.07);
    barn.add(wallsInk);
    const door = new THREE.Mesh(barnDoorGeo, fenceInkMat);
    door.position.set(0, 0.042, 0.106);
    barn.add(door);
    const roof = new THREE.Mesh(barnRoofGeo, barnRoofMat);
    roof.scale.set(1.0, 0.72, 1.0);
    roof.position.y = 0.168;
    roof.castShadow = true;
    barn.add(roof);
    const roofInk = new THREE.Mesh(barnRoofGeo, barnInkMat);
    roofInk.scale.set(1.04, 0.76, 1.06);
    roofInk.position.copy(roof.position);
    barn.add(roofInk);
    const ridge = new THREE.Mesh(barnRidgeGeo, fenceInkMat);
    ridge.position.y = 0.258;
    barn.add(ridge);
    const snow = new THREE.Mesh(barnRoofGeo, haystackSnowMat);
    snow.scale.set(0.96, 0.36, 0.90);
    snow.position.set(0, 0.214, 0);
    snow.visible = false;
    barn.add(snow);
    farmSnowMeshes.push(snow);
    featureParent(x, z).add(barn);
  }

  function addStook(x, z, scale) {
    const stack = new THREE.Group();
    stack.name = 'hay-stook';
    stack.position.set(x, LAND_TOP_Y, z);
    stack.scale.set(scale, scale * 1.35, scale);
    const base = new THREE.Mesh(stookBaseGeo, haystackMat);
    base.position.y = 0.04;
    base.castShadow = true;
    stack.add(base);
    const cone = new THREE.Mesh(stookConeGeo, haystackMat);
    cone.position.y = 0.2;
    cone.castShadow = true;
    stack.add(cone);
    for (const m of [base, cone]) {
      const ink = new THREE.Mesh(m.geometry, barnInkMat);
      ink.position.copy(m.position);
      ink.scale.set(1.08, 1.05, 1.08);
      stack.add(ink);
    }
    const band = new THREE.Mesh(stookBandGeo, fenceInkMat);
    band.position.y = 0.082;
    stack.add(band);
    const snow = new THREE.Mesh(stookSnowGeo, haystackSnowMat);
    snow.position.y = 0.30;
    snow.visible = false;
    stack.add(snow);
    farmSnowMeshes.push(snow);
    featureParent(x, z).add(stack);
  }

  function addGrainCart(x, z, rotY) {
    const cart = new THREE.Group();
    cart.name = 'farm-grain-cart';
    cart.position.set(x, LAND_TOP_Y, z);
    cart.rotation.y = rotY;
    cart.scale.setScalar(1.18);
    const bed = new THREE.Mesh(cartBedGeo, barnWallMat);
    bed.position.y = 0.072;
    bed.castShadow = true;
    bed.receiveShadow = true;
    cart.add(bed);
    const bedInk = new THREE.Mesh(cartBedGeo, barnInkMat);
    bedInk.position.copy(bed.position);
    bedInk.scale.setScalar(1.08);
    cart.add(bedInk);
    for (const sz of [-0.058, 0.058]) {
      const rail = new THREE.Mesh(cartRailGeo, fenceInkMat);
      rail.position.set(0, 0.108, sz);
      cart.add(rail);
    }
    for (const sz of [-0.036, 0.036]) {
      const shaft = new THREE.Mesh(cartShaftGeo, barnWallMat);
      shaft.position.set(0.145, 0.062, sz);
      cart.add(shaft);
    }
    for (const wx of [-0.068, 0.068]) {
      for (const wz of [-0.070, 0.070]) {
        const wheel = new THREE.Mesh(cartWheelGeo, fenceInkMat);
        wheel.position.set(wx, 0.050, wz);
        wheel.castShadow = true;
        cart.add(wheel);
      }
    }
    for (const sx of [-0.046, 0.044]) {
      const sack = new THREE.Mesh(cartSackGeo, cartSackMat);
      sack.position.set(sx, 0.122, 0);
      sack.scale.set(1.12, 0.72, 0.92);
      sack.castShadow = true;
      cart.add(sack);
      const sackInk = new THREE.Mesh(cartSackGeo, barnInkMat);
      sackInk.position.copy(sack.position);
      sackInk.scale.set(1.20, 0.78, 0.99);
      cart.add(sackInk);
    }
    const snow = new THREE.Mesh(hayrickSnowGeo, haystackSnowMat);
    snow.scale.set(0.76, 0.7, 0.95);
    snow.position.set(0, 0.152, 0);
    snow.visible = false;
    cart.add(snow);
    farmSnowMeshes.push(snow);
    featureParent(x, z).add(cart);
  }

  function addHayrick(x, z, rotY) {
    const rick = new THREE.Group();
    rick.name = 'farm-hayrick';
    rick.position.set(x, LAND_TOP_Y, z);
    rick.rotation.y = rotY;
    rick.scale.setScalar(1.15);
    const base = new THREE.Mesh(hayrickBaseGeo, haystackMat);
    base.position.y = 0.048;
    base.castShadow = true;
    base.receiveShadow = true;
    rick.add(base);
    const top = new THREE.Mesh(hayrickTopGeo, haystackMat);
    top.position.y = 0.125;
    top.scale.set(1.0, 0.85, 1.0);
    top.castShadow = true;
    rick.add(top);
    for (const m of [base, top]) {
      const ink = new THREE.Mesh(m.geometry, barnInkMat);
      ink.position.copy(m.position);
      ink.scale.set(m.scale.x * 1.07, m.scale.y * 1.06, m.scale.z * 1.07);
      rick.add(ink);
    }
    for (const px of [-0.11, 0.11]) {
      const post = new THREE.Mesh(hedgePostGeo, fenceInkMat);
      post.position.set(px, 0.055, 0.078);
      rick.add(post);
    }
    const snow = new THREE.Mesh(hayrickSnowGeo, haystackSnowMat);
    snow.position.set(0, 0.175, 0);
    snow.visible = false;
    rick.add(snow);
    farmSnowMeshes.push(snow);
    featureParent(x, z).add(rick);
  }

  function addHedgerow(x, z, rotY, seed = 0) {
    const hedge = new THREE.Group();
    hedge.name = 'farm-hedgerow';
    hedge.position.set(x, LAND_TOP_Y, z);
    hedge.rotation.y = rotY;
    const offsets = [-0.12, -0.04, 0.04, 0.12];
    offsets.forEach((ox, idx) => {
      const sc = 0.82 + 0.28 * hash2(seed + idx, 7.1);
      const oz = (hash2(seed, idx * 2.3) - 0.5) * 0.035;
      const tuft = new THREE.Mesh(hedgeTuftGeo, hedgeMat);
      tuft.position.set(ox, 0.042 * sc, oz);
      tuft.scale.set(1.15 * sc, 0.88 * sc, 0.95 * sc);
      tuft.castShadow = true;
      tuft.receiveShadow = true;
      hedge.add(tuft);
      const tuftInk = new THREE.Mesh(hedgeTuftGeo, barnInkMat);
      tuftInk.position.copy(tuft.position);
      tuftInk.scale.copy(tuft.scale).multiplyScalar(1.08);
      hedge.add(tuftInk);
      if (idx % 2 === 0) {
        const snow = new THREE.Mesh(hedgeSnowGeo, haystackSnowMat);
        snow.position.set(ox, 0.072 * sc, oz);
        snow.scale.set(1.05 * sc, 0.52 * sc, 0.85 * sc);
        snow.visible = false;
        hedge.add(snow);
        farmSnowMeshes.push(snow);
      }
    });
    for (const px of [-0.15, 0, 0.15]) {
      const post = new THREE.Mesh(hedgePostGeo, fenceInkMat);
      post.position.set(px, 0.039, 0.048);
      hedge.add(post);
    }
    const rail = new THREE.Mesh(hedgeRailGeo, fenceInkMat);
    rail.position.set(0, 0.056, 0.048);
    hedge.add(rail);
    featureParent(x, z).add(hedge);
  }

  const farmClearance = (x, z) => Math.min(
    distToRails(x, z),
    distToFootprints(x, z),
    distToSeams(x, z),
    distToRanges(x, z),
    ...PINE_CLUSTERS.map((pc) => Math.hypot(x - pc[0], z - pc[1]) - 0.45),
    INNER_HALF_W - 0.2 - Math.abs(x),
    INNER_HALF_D - 0.2 - Math.abs(z)
  );

  WHEAT_TERRACES.forEach((wt, ti) => {
    const [cx, cz] = wt.at;
    const ang = Number.isFinite(wt.angle) ? wt.angle : 0;
    const ux = Math.cos(ang);
    const uz = Math.sin(ang);
    const vx = -uz;
    const vz = ux;
    const parent = featureParent(cx, cz);
    const terrace = new THREE.Group();
    terrace.name = `wheat-terrace-${ti}`;

    // Irregular organic field patch (low harmonics, elongated along the furrow angle)
    const patch = [];
    const PN = 26;
    const ph1 = hash2(ti, 1.3) * Math.PI * 2;
    const ph2 = hash2(ti, 2.9) * Math.PI * 2;
    for (let i = 0; i < PN; i++) {
      const a = (i / PN) * Math.PI * 2;
      const r = 0.47 * (1 + 0.13 * Math.sin(a * 2 + ph1) + 0.08 * Math.sin(a * 3 + ph2) + (hash2(ti, i) - 0.5) * 0.05);
      const lu = Math.cos(a) * r * 1.22;
      const lv = Math.sin(a) * r * 0.86;
      patch.push([cx + ux * lu + vx * lv, cz + uz * lu + vz * lv]);
    }
    if (signedAreaXZ(patch) < 0) patch.reverse();
    // Flat, crisp organic golden-ochre terraced crop strips (no domed mounds): each strip is a
    // sinuous band clipped to the patch ellipse, stepping up 3 mm per terrace, separated by
    // thin turf/hedgerow dividers so the field blends into the farm ground.
    const STRIPS = 5;
    const STRIP_PITCH = 0.15;
    const STRIP_HALF = 0.058;
    const stripShades = [PALETTE.wheatGold, PALETTE.wheatOchre, PALETTE.wheatStraw, PALETTE.wheatGold, PALETTE.wheatOchre];
    const tmpStripCol = new THREE.Color();
    const stripY = (f) => LAND_TOP_Y + 0.004 + f * 0.003;
    for (let f = 0; f < STRIPS; f++) {
      const off = (f - (STRIPS - 1) / 2) * STRIP_PITCH;
      const top = [];
      const bot = [];
      const SEG = 18;
      for (let sIdx = 0; sIdx <= SEG; sIdx++) {
        const u = lerp(-0.7, 0.7, sIdx / SEG);
        const bow = 0.035 * Math.sin((sIdx / SEG) * Math.PI * 1.4 + f * 0.7 + ti);
        for (const [arr, dv] of [[top, STRIP_HALF], [bot, -STRIP_HALF]]) {
          const v = off + bow + dv;
          const x = cx + ux * u + vx * v;
          const z = cz + uz * u + vz * v;
          if (pointInPolygon(x, z, patch) && distToPolygonEdges(x, z, patch) > 0.03) arr.push([x, z]);
        }
      }
      if (top.length < 3 || bot.length < 3) continue;
      const strip = top.concat(bot.reverse());
      if (signedAreaXZ(strip) < 0) strip.reverse();
      const sg = new THREE.ShapeGeometry(makeShapeFromXZ(strip));
      sg.rotateX(-Math.PI / 2);
      const sp = sg.attributes.position;
      const scol = new Float32Array(sp.count * 3);
      tmpStripCol.copy(stripShades[(f + ti) % stripShades.length]);
      for (let i = 0; i < sp.count; i++) {
        sp.setY(i, stripY(f));
        const n = 0.97 + 0.05 * valueNoise(sp.getX(i) * 5.0, sp.getZ(i) * 5.0);
        scol[i * 3] = tmpStripCol.r * n;
        scol[i * 3 + 1] = tmpStripCol.g * n;
        scol[i * 3 + 2] = tmpStripCol.b * n;
      }
      sp.needsUpdate = true;
      sg.setAttribute('color', new THREE.BufferAttribute(scol, 3));
      sg.computeVertexNormals();
      const stripMesh = new THREE.Mesh(regGeo(sg), wheatMat);
      stripMesh.name = 'wheat-crop-strip';
      stripMesh.receiveShadow = true;
      terrace.add(stripMesh);

      // Crisp warm-ochre furrow line down each strip's spine (flat, opaque)
      const spine = [];
      for (let sIdx = 1; sIdx < SEG; sIdx++) {
        const u = lerp(-0.7, 0.7, sIdx / SEG);
        const bow = 0.035 * Math.sin((sIdx / SEG) * Math.PI * 1.4 + f * 0.7 + ti);
        const x = cx + ux * u + vx * (off + bow);
        const z = cz + uz * u + vz * (off + bow);
        if (pointInPolygon(x, z, patch) && distToPolygonEdges(x, z, patch) > 0.08) spine.push([x, z, 0.008]);
      }
      if (spine.length >= 3) {
        const furrow = new THREE.Mesh(regGeo(makePolylineRibbonGeometry(spine, stripY(f) + 0.0015)), furrowMat);
        furrow.name = 'wheat-furrow';
        terrace.add(furrow);
      }
    }
    parent.add(terrace);

    // Clearest nearby spots for the barn and its stook (deterministic search)
    const cands = [];
    for (let i = 0; i < 48; i++) {
      for (const rr of [0.92, 1.05, 1.18]) {
        const a = (i / 48) * Math.PI * 2;
        const x = cx + Math.cos(a) * rr;
        const z = cz + Math.sin(a) * rr;
        if (!provinceAt(x, z) || isInWater(x, z)) continue;
        if (pointInPolygon(x, z, patch) || distToPolygonEdges(x, z, patch) < 0.3) continue;
        cands.push([farmClearance(x, z), x, z]);
      }
    }
    cands.sort((a, b) => b[0] - a[0]);
    const barnSpot = cands[0];
    const stookSpot = cands.find((c) => Math.hypot(c[1] - barnSpot[1], c[2] - barnSpot[2]) > 0.36) ?? cands[1];
    addBarn(barnSpot[1], barnSpot[2], Math.atan2(cx - barnSpot[1], cz - barnSpot[2]));
    addStook(stookSpot[1], stookSpot[2], 1.0);
    // Two smaller golden sheaves leaning beside the main stook
    const sheafSpots = [];
    for (const c of cands) {
      if (sheafSpots.length >= 2) break;
      const dS = Math.hypot(c[1] - stookSpot[1], c[2] - stookSpot[2]);
      const dB = Math.hypot(c[1] - barnSpot[1], c[2] - barnSpot[2]);
      if (dS > 0.16 && dS < 0.42 && dB > 0.34 && c[0] > 0.1) sheafSpots.push(c);
    }
    for (const sp of sheafSpots) addStook(sp[1], sp[2], 0.68);

    const occupied = [barnSpot, stookSpot, ...sheafSpots];
    const pickClearSpot = (minSep, minClear = 0.16) => cands.find((c) => (
      c[0] >= minClear
      && occupied.every((o) => Math.hypot(c[1] - o[1], c[2] - o[2]) >= minSep)
    ));
    // Field-edge wooden grain cart, oblong hayrick, and rustic hedgerow accents strictly inside farmClearance
    const cartSpot = pickClearSpot(0.36, 0.18);
    if (cartSpot) {
      occupied.push(cartSpot);
      addGrainCart(cartSpot[1], cartSpot[2], Math.atan2(barnSpot[1] - cartSpot[1], barnSpot[2] - cartSpot[2]) + 0.4);
    }
    const hayrickSpot = pickClearSpot(0.34, 0.16);
    if (hayrickSpot) {
      occupied.push(hayrickSpot);
      addHayrick(hayrickSpot[1], hayrickSpot[2], Math.atan2(cx - hayrickSpot[1], cz - hayrickSpot[2]) + Math.PI * 0.5);
    }
    const hedgerowSpots = [];
    for (let h = 0; h < 2; h++) {
      const hs = pickClearSpot(0.36, 0.15);
      if (!hs) break;
      occupied.push(hs);
      hedgerowSpots.push([hs[1], hs[2]]);
      const tangentAngle = Math.atan2(hs[2] - cz, hs[1] - cx);
      addHedgerow(hs[1], hs[2], -tangentAngle, ti * 11 + h * 5);
    }
    farmsteads.push({
      terrace: [cx, cz],
      barn: [barnSpot[1], barnSpot[2]],
      stook: [stookSpot[1], stookSpot[2]],
      cart: cartSpot ? [cartSpot[1], cartSpot[2]] : null,
      hayrick: hayrickSpot ? [hayrickSpot[1], hayrickSpot[2]] : null,
      hedgerows: hedgerowSpots,
    });
  });

  // ── 7. Bánya Colliery: dark pit, pale limestone spoil lip, spoked brass wheel ─
  const quarryGroup = new THREE.Group();
  quarryGroup.name = 'banya-colliery';
  const earthMat = toon(PALETTE.collieryEarth.clone(), { map: collieryTex });
  const benchMat = toon(PALETTE.collieryBench.clone(), { map: collieryTex });
  const coalCutMat = toon(PALETTE.collieryCut.clone());
  const spoilDarkMat = toon(PALETTE.collierySpoilDark);
  const spoilMidMat = toon(PALETTE.collierySpoilMid);
  const collieryLipMat = toon(PALETTE.collieryLip.clone());
  const collieryInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink }));
  const collieryBackInkMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.ink, side: THREE.BackSide }));

  const qC = [-0.55, -6.50];
  const makePitPoly = (sx, sz) => {
    const pts = [
      [qC[0] - sx, qC[1] - sz * 0.85],
      [qC[0] + sx * 0.90, qC[1] - sz * 0.96],
      [qC[0] + sx * 1.00, qC[1] + sz * 0.48],
      [qC[0] + sx * 0.58, qC[1] + sz * 0.96],
      [qC[0] - sx * 0.92, qC[1] + sz * 0.82],
    ];
    return signedAreaXZ(pts) > 0 ? pts : pts.reverse();
  };
  // Crisp pale-limestone (#d9c29a) quarry pad: the bright ground plate that makes the headframe pop
  {
    const padPoly = makePitPoly(0.74, 0.64);
    const padGeo = regGeo(new THREE.ExtrudeGeometry(makeShapeFromXZ(padPoly), { depth: 0.008, bevelEnabled: false }));
    padGeo.rotateX(-Math.PI / 2);
    const pad = new THREE.Mesh(padGeo, collieryLipMat);
    pad.position.y = LAND_TOP_Y - 0.002;
    pad.receiveShadow = true;
    pad.name = 'banya-limestone-pad';
    quarryGroup.add(pad);
    const padIn = offsetPolygonStrict(padPoly, padPoly.map(() => 0.035));
    quarryGroup.add(new THREE.Mesh(regGeo(makeOutlineRibbonGeometry(padPoly, padIn, LAND_TOP_Y + 0.0075)), collieryInkMat));
  }
  for (const t of [
    { sx: 0.50, sz: 0.44, h: 0.016, y: 0.008, mat: earthMat, lipMat: collieryLipMat, lipW: 0.075 },
    { sx: 0.37, sz: 0.32, h: 0.020, y: 0.020, mat: benchMat, lipMat: collieryLipMat, lipW: 0.045 },
    { sx: 0.24, sz: 0.20, h: 0.022, y: 0.036, mat: coalCutMat, lipMat: collieryInkMat, lipW: 0.03 },
  ]) {
    const outer = makePitPoly(t.sx, t.sz);
    const geo = regGeo(new THREE.ExtrudeGeometry(makeShapeFromXZ(outer), { depth: t.h, bevelEnabled: false }));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, t.mat);
    mesh.position.y = LAND_TOP_Y + t.y;
    mesh.receiveShadow = true;
    quarryGroup.add(mesh);
    const lipIn = offsetPolygonStrict(outer, outer.map(() => t.lipW));
    quarryGroup.add(new THREE.Mesh(regGeo(makeOutlineRibbonGeometry(outer, lipIn, LAND_TOP_Y + t.y + t.h + 0.002)), t.lipMat));
  }

  // Twin-leg iron mine headframe (1.3×) over the shaft with a bright spoked brass winding wheel
  const headframe = new THREE.Group();
  headframe.name = 'banya-headframe';
  headframe.position.set(qC[0], 0, qC[1] - 0.04);
  headframe.scale.setScalar(1.3);
  const ironMat = toon(PALETTE.headframeIron);
  const wheelBrassMat = regMat(new THREE.MeshStandardMaterial({ color: PALETTE.brassBright, roughness: 0.32, metalness: 0.55, emissive: PALETTE.brassDark, emissiveIntensity: 0.35 }));
  const legGeo = regGeo(new THREE.BoxGeometry(0.036, 0.34, 0.036));
  for (const [dx, rz] of [[-0.09, -0.22], [0.07, 0.22]]) {
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(dx, 0.18, 0);
    leg.rotation.z = rz;
    leg.castShadow = true;
    headframe.add(leg);
  }
  // Raking back-strut for the classic twin-leg headframe silhouette
  const strut = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.026, 0.36, 0.026)), ironMat);
  strut.position.set(-0.01, 0.17, 0.10);
  strut.rotation.x = -0.5;
  headframe.add(strut);
  const crossbar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 0.034, 0.044)), ironMat);
  crossbar.position.set(-0.01, 0.33, 0);
  headframe.add(crossbar);

  const wheelGroup = new THREE.Group();
  wheelGroup.name = 'banya-winding-wheel';
  wheelGroup.position.set(-0.01, 0.39, 0);
  // W5-A: larger open rim + three thin bars (six spokes) so daylight reads through the wheel
  const wheelRimGeo = regGeo(new THREE.TorusGeometry(0.125, 0.017, 6, 20));
  const wheelRim = new THREE.Mesh(wheelRimGeo, wheelBrassMat);
  wheelRim.castShadow = true;
  wheelGroup.add(wheelRim);
  const wheelRimInk = new THREE.Mesh(wheelRimGeo, collieryBackInkMat);
  wheelRimInk.scale.set(1.08, 1.08, 1.15);
  wheelGroup.add(wheelRimInk);
  wheelGroup.add(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.042, 8).rotateX(Math.PI / 2)), collieryInkMat));
  const spokeGeo = regGeo(new THREE.BoxGeometry(0.010, 0.236, 0.010));
  const WHEEL_SPOKE_BARS = 3;
  for (let i = 0; i < WHEEL_SPOKE_BARS; i++) {
    const spoke = new THREE.Mesh(spokeGeo, wheelBrassMat);
    spoke.name = 'banya-wheel-spoke';
    spoke.rotation.z = (i * Math.PI) / WHEEL_SPOKE_BARS;
    wheelGroup.add(spoke);
  }
  headframe.add(wheelGroup);
  const cable = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5)), collieryInkMat);
  cable.position.set(0.03, 0.22, 0);
  cable.name = 'banya-drop-cable';
  headframe.add(cable);
  quarryGroup.add(headframe);

  // Coal-slate spoil heaps on the pit shoulder
  const spoilGeo = regGeo(new THREE.ConeGeometry(0.15, 0.13, 6));
  for (const sp of [
    { dx: 0.36, dz: -0.18, s: 1.0, mat: spoilDarkMat },
    { dx: 0.40, dz: 0.10, s: 0.74, mat: spoilMidMat },
  ]) {
    const mound = new THREE.Mesh(spoilGeo, sp.mat);
    mound.position.set(qC[0] + sp.dx, 0.016 + 0.065 * sp.s, qC[1] + sp.dz);
    mound.scale.setScalar(sp.s);
    mound.rotation.y = 0.45;
    mound.castShadow = true;
    quarryGroup.add(mound);
    const mInk = new THREE.Mesh(spoilGeo, collieryBackInkMat);
    mInk.position.copy(mound.position);
    mInk.scale.set(sp.s * 1.08, sp.s * 1.06, sp.s * 1.08);
    mInk.rotation.copy(mound.rotation);
    quarryGroup.add(mInk);
  }
  featureParent(qC[0], qC[1]).add(quarryGroup);

  // ── 8. SMS Maros on the cubic Bézier patrol ──────────────────────────────────
  const smsMaros = buildSmsMaros(regGeo, regMat, toonMap);
  group.add(smsMaros);

  // ── 9. Persistent Crater Pool (32, zero runtime allocations) ────────────────
  const scarGroup = new THREE.Group();
  scarGroup.name = 'battle-scars';
  group.add(scarGroup);
  const craterRng = createRng(1887911);
  // W7.1-A: organic asymmetric crater with NW-lit rim crescent & SE-shaded bowl (breaks washer symmetry)
  const RIM_SEG = 22;
  const NW_LIGHT_X = -0.85;
  const NW_LIGHT_Z = -0.52;
  const NW_ANGLE = Math.atan2(NW_LIGHT_Z, NW_LIGHT_X);
  const makeCraterBody = (rng) => {
    const pitX = (rng() - 0.5) * 0.16;
    const pitZ = (rng() - 0.5) * 0.16;
    const ph1 = rng() * Math.PI * 2;
    const ph2 = rng() * Math.PI * 2;
    const rings = [
      { r: 0.0, y: 0.005, col: PALETTE.craterFloor, jit: 0, center: 1.0 },
      { r: 0.22, y: 0.009, col: PALETTE.craterWallShade, jit: 0.08, center: 0.85 },
      { r: 0.40, y: 0.022, col: PALETTE.craterWallShade, jit: 0.11, center: 0.55, rubble: true },
      { r: 0.54, y: 0.050, col: PALETTE.craterWallShade, jit: 0.12, center: 0.25 },
      { r: 0.66, y: 0.092, col: PALETTE.craterCrestLit, jit: 0.13, center: 0.05 },
      { r: 0.82, y: 0.036, col: PALETTE.craterSlopeShade, jit: 0.14, center: 0.0 },
      { r: 1.00, y: 0.002, col: PALETTE.craterSkirtShade, jit: 0.15, center: 0.0 },
    ];
    const LIP_LO = 3;
    const LIP_HI = 4;
    const LIP_OUT = 5;
    const lobe = [];
    const lift = [];
    // W8.1-A: signed per-vertex notch (+ = torn crest tooth thrown outward, − = blasted scallop)
    const notch = [];
    const ph3 = rng() * Math.PI * 2;
    for (let k = 0; k < RIM_SEG; k++) {
      const a = (k / RIM_SEG) * Math.PI * 2;
      lobe.push(clamp(1.0 + 0.22 * Math.cos(2 * a + ph1) + 0.15 * Math.sin(3 * a + ph2) + (rng() - 0.5) * 0.18, 0.72, 1.32));
      lift.push(0.65 + rng() * 0.65);
      const tooth = (k % 2 === 0 ? 1 : -1) * lerp(CRATER_LIP_NOTCH[0], CRATER_LIP_NOTCH[1], rng());
      notch.push(clamp(tooth + 0.05 * Math.cos(5 * a + ph3), -CRATER_LIP_NOTCH[1], CRATER_LIP_NOTCH[1]));
    }
    // notch weight per ring: inner bowl untouched, crest half, outer slope / skirt carry the full scallop
    const notchW = [0, 0, 0, 0, 0.5, 0.92, 1.0];
    const positions = [];
    const colors = [];
    const indices = [];
    const c = new THREE.Color();
    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      for (let k = 0; k < RIM_SEG; k++) {
        const a = (k / RIM_SEG) * Math.PI * 2;
        const lobeK = lerp(1, lobe[k], ring.r > 0 ? Math.min(1, ring.jit * 6.5) : 0);
        // W8.1-A: torn scallops never grow the footprint past the old 1.32 lobe envelope
        const rr = ring.r * clamp(lobeK * (1 + notch[k] * notchW[ri]), 0.6, 1.32);
        const nwDot = Math.cos(a) * NW_LIGHT_X + Math.sin(a) * NW_LIGHT_Z;
        const toothUp = notch[k] > 0;
        let yy = ri === LIP_HI || ri === LIP_OUT || ri === LIP_LO
          ? ring.y * lift[k] * (0.85 + 0.25 * Math.max(0, nwDot))
          : ring.y;
        // fractured crest: teeth stand proud, notches are blasted down into the lip
        if (ri === LIP_HI) yy *= toothUp ? 1.18 : 0.62;
        else if (ri === LIP_OUT) yy *= toothUp ? 1.1 : 0.7;
        positions.push(pitX * ring.center + Math.cos(a) * rr, yy, pitZ * ring.center + Math.sin(a) * rr);
        // W8-B concave optical cue: w = 1 on the NW (sun) side, 0 on the SE side
        const w = smoothstep(-0.55, 0.55, nwDot);
        if (ri === 0) {
          c.copy(PALETTE.craterFloor);
        } else if (ri <= LIP_LO) {
          // inner bowl walls (incl. the upper inner wall below the crest): NW in shadow, SE sunlit
          c.copy(PALETTE.craterWallLit).lerp(PALETTE.craterWallShade, w);
          if (ri === 1) c.lerp(PALETTE.craterFloor, 0.12);
          if (ring.rubble && k % 2 === 0) c.lerp(PALETTE.craterCrestShade, 0.1);
        } else if (ri === LIP_HI) {
          c.copy(PALETTE.craterCrestShade).lerp(PALETTE.craterCrestLit, w);
          // W8.1-A: NW crest teeth catch the sun crisp & bright; notches are dark charred cracks
          if (toothUp) c.lerp(PALETTE.craterCrestHi, 0.75 * w);
          else c.lerp(PALETTE.craterScorchCrack, 0.72);
        } else if (ri === LIP_OUT) {
          c.copy(PALETTE.craterSlopeShade).lerp(PALETTE.craterSlopeLit, w);
          if (!toothUp) c.lerp(PALETTE.craterScorchCrack, 0.55);
        } else {
          c.copy(PALETTE.craterSkirtShade).lerp(PALETTE.craterSkirtLit, w);
        }
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let ri = 0; ri < rings.length - 1; ri++) {
      for (let k = 0; k < RIM_SEG; k++) {
        const a0 = ri * RIM_SEG + k;
        const a1 = ri * RIM_SEG + ((k + 1) % RIM_SEG);
        const b0 = a0 + RIM_SEG;
        const b1 = a1 + RIM_SEG;
        indices.push(a0, b1, b0, a0, a1, b1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    // Faces up/outward
    const pos = g.attributes.position;
    const idx = g.index;
    for (let t = 0; t < idx.count; t += 3) {
      const i0 = idx.getX(t), i1 = idx.getX(t + 1), i2 = idx.getX(t + 2);
      const ny = (pos.getZ(i1) - pos.getZ(i0)) * (pos.getX(i2) - pos.getX(i0)) - (pos.getX(i1) - pos.getX(i0)) * (pos.getZ(i2) - pos.getZ(i0));
      if (ny < 0) { idx.setX(t + 1, i2); idx.setX(t + 2, i1); }
    }
    g.computeVertexNormals();
    return g;
  };
  // W7.1-A: 6 irregular chunky radial dark ejecta wedges (4 directional lobe, 2 ragged off-axis)
  const makeSootRays = (rng) => {
    const positions = [];
    const lobeCenter = rng() * Math.PI * 2;
    const fanHalf = (58 * Math.PI) / 180;
    const totalWedges = 6;
    for (let k = 0; k < totalWedges; k++) {
      const inFan = k < 4;
      const a = inFan
        ? lobeCenter + lerp(-fanHalf, fanHalf, (k + 0.5) / 4) + (rng() - 0.5) * 0.24
        : lobeCenter + Math.PI + (k === 4 ? -0.75 : 0.72) + (rng() - 0.5) * 0.48;
      // W8.1-A: tighter radial reach + narrower blades — charred blast teeth hugging the torn lip
      const len = inFan ? 1.0 + rng() * 0.44 : 0.92 + rng() * 0.26;
      const w = 0.11 + rng() * 0.11;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, pz = ca;
      const r0 = 0.56 + rng() * 0.12;
      positions.push(
        ca * r0 + px * w, 0, sa * r0 + pz * w,
        ca * len, 0, sa * len,
        ca * r0 - px * w, 0, sa * r0 - pz * w
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const ids = [];
    for (let i = 0; i < positions.length / 3; i++) ids.push(i);
    g.setIndex(ids);
    orientIndexedUp(g);
    g.computeVertexNormals();
    return g;
  };
  // W7.1-A: 2–3 broken snow-drift crescent patches strictly on the NW-lit windward lip (zero SE ring)
  const makeCraterSnowArcs = (rng, variantIdx) => {
    const nArcs = 2 + (variantIdx % 2); // 2 or 3 crescent patches on NW side
    const positions = [];
    const indices = [];
    let vBase = 0;
    const nwMin = NW_ANGLE - 1.10;
    const nwMax = NW_ANGLE + 1.10;
    for (let k = 0; k < nArcs; k++) {
      const slotSpan = (nwMax - nwMin) / nArcs;
      const a0 = nwMin + k * slotSpan + lerp(0.06, 0.22, rng());
      const span = clamp(slotSpan * lerp(0.55, 0.78, rng()), 0.32, 0.85);
      const steps = 6;
      const rMid = lerp(0.62, 0.82, rng());
      const wBase = lerp(0.07, 0.14, rng());
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const a = a0 + u * span;
        const taper = Math.sin(u * Math.PI);
        const rJit = rMid + (rng() - 0.5) * 0.08;
        const w = wBase * (0.20 + 0.80 * taper);
        const rIn = Math.max(0.42, rJit - w * 0.5);
        const rOut = rJit + w * 0.5;
        const ca = Math.cos(a), sa = Math.sin(a);
        positions.push(ca * rIn, 0, sa * rIn);
        positions.push(ca * rOut, 0, sa * rOut);
      }
      for (let s = 0; s < steps; s++) {
        const p0 = vBase + s * 2;
        const p1 = p0 + 1;
        const p2 = p0 + 2;
        const p3 = p0 + 3;
        indices.push(p0, p2, p1, p1, p2, p3);
      }
      vBase += (steps + 1) * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    orientIndexedUp(g);
    g.computeVertexNormals();
    return g;
  };
  const craterBodyGeos = [];
  const craterRayGeos = [];
  const craterGlowGeos = [];
  const craterSnowGeos = [];
  for (let v = 0; v < 3; v++) {
    craterBodyGeos.push(regGeo(makeCraterBody(craterRng)));
    craterRayGeos.push(regGeo(makeSootRays(craterRng)));
    const glow = raggedRing(craterRng, 14, CRATER_EMBER_MAX_R * 0.72, CRATER_EMBER_MAX_R);
    if (signedAreaXZ(glow) < 0) glow.reverse();
    craterGlowGeos.push(regGeo(makeFlatPolyGeometry(glow, 0, [], 1)));
    craterSnowGeos.push(regGeo(makeCraterSnowArcs(craterRng, v)));
  }
  const splinterStoneGeo = regGeo(new THREE.BoxGeometry(0.09, 0.05, 0.07));
  const splinterTimberGeo = regGeo(new THREE.BoxGeometry(0.16, 0.025, 0.035));
  // W8-B: fully matte dry earth — low neutral emissive floor, zero glossy sheen
  const craterBodyMat = toon(0xffffff, { vertexColors: true, emissive: 0x24211e, emissiveIntensity: 0.14 });
  const makeCraterRayMat = () => regMat(new THREE.MeshBasicMaterial({ color: PALETTE.craterSoot.clone(), transparent: true, opacity: CRATER_SOOT_FRESH, depthWrite: false }));
  const craterSnowMat = toon(PALETTE.craterSnow, { transparent: true, opacity: 0.0, depthWrite: false });
  const splinterStoneMat = toon(PALETTE.craterMasonry);
  const splinterTimberMat = toon(PALETTE.craterTimber);
  const splinterBasaltMat = toon(PALETTE.craterBasalt);
  const craterPool = [];
  for (let i = 0; i < CRATER_POOL_SIZE; i++) {
    const root = new THREE.Group();
    root.name = `crater-${i}`;
    const v = i % 3;
    const rayMat = makeCraterRayMat();
    // Per-slot cloned geometries (pre-allocated once at startup, zero runtime allocations) so
    // shoreline vertices can be clamped onto dry ground per crater placement without mutating shared pools.
    const rayGeo = regGeo(craterRayGeos[v].clone());
    const baseRayPos = new Float32Array(rayGeo.attributes.position.array);
    const rays = new THREE.Mesh(rayGeo, rayMat);
    rays.name = 'crater-soot-rays';
    rays.position.y = 0.001;
    root.add(rays);
    const bodyGeo = regGeo(craterBodyGeos[v].clone());
    const baseBodyPos = new Float32Array(bodyGeo.attributes.position.array);
    const body = new THREE.Mesh(bodyGeo, craterBodyMat);
    body.name = 'crater-bowl-lip';
    body.position.y = 0.002;
    body.receiveShadow = true;
    root.add(body);
    // Warm ember glow in the bowl, cooling to a faint ash haze (per-crater material)
    const emberMat = regMat(new THREE.MeshBasicMaterial({ color: PALETTE.craterEmber.clone(), transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false }));
    const ember = new THREE.Mesh(craterGlowGeos[(v + 1) % 3], emberMat);
    ember.name = 'crater-ember-glow';
    ember.position.y = 0.014;
    root.add(ember);
    const snowGeo = regGeo(craterSnowGeos[(v + 2) % 3].clone());
    const baseSnowPos = new Float32Array(snowGeo.attributes.position.array);
    const snow = new THREE.Mesh(snowGeo, craterSnowMat);
    snow.name = 'crater-snow';
    snow.position.y = 0.082;
    root.add(snow);
    // W7-B: 10 rubble chips — 60% (6) thrown into ±50° directional ejecta fan, 40% (4) around rim
    // W8.1-A: + 3 chunky masonry/basalt lumps clustered asymmetrically on the torn lip (13 total)
    const baseSplinters = 10;
    const splinterCount = baseSplinters + CRATER_LIP_RUBBLE_EXTRA;
    const fanSplinters = 6;
    const fanHalf = (50 * Math.PI) / 180;
    const lipClusterA = fanHalf + 0.55 + hash2(i + 7.7, 3.3) * 1.4;
    const splinters = [];
    for (let k = 0; k < splinterCount; k++) {
      if (k >= baseSplinters) {
        const j = k - baseSplinters;
        const basalt = j !== 1;
        const sp = new THREE.Mesh(splinterStoneGeo, basalt ? splinterBasaltMat : splinterStoneMat);
        sp.name = 'crater-splinter';
        const a = lipClusterA + (j - 1) * 0.3 + (hash2(i + j * 1.7, 5.5) - 0.5) * 0.16;
        const rr = 0.68 + hash2(j + 3.9, i * 2.1) * 0.16;
        const bx = Math.cos(a) * rr;
        const bz = Math.sin(a) * rr;
        const by = 0.05;
        const sc = (0.7 + hash2(i * 1.9 + j, j * 4.3) * 0.5) * CRATER_RUBBLE_SCALE;
        sp.position.set(bx, by, bz);
        sp.scale.set(sc, sc * (0.8 + 0.4 * hash2(j, i + 2.2)), sc);
        sp.rotation.set((hash2(i, j + 6.6) - 0.5) * 1.1, hash2(j, i + 1.4) * Math.PI, (hash2(i + 5.1, j) - 0.5) * 0.9);
        root.add(sp);
        splinters.push({ mesh: sp, bx, by, bz });
        continue;
      }
      const stone = k % 2 === 0;
      const sp = new THREE.Mesh(stone ? splinterStoneGeo : splinterTimberGeo, stone ? splinterStoneMat : splinterTimberMat);
      sp.name = 'crater-splinter';
      const inFan = k < fanSplinters;
      const a = inFan
        ? lerp(-fanHalf, fanHalf, hash2(i + 1.3, k * 3.1 + 0.7))
        : fanHalf + 0.25 + hash2(i + 4.1, k * 2.7) * (Math.PI * 2 - 2 * fanHalf - 0.5);
      const rr = inFan
        ? 1.05 + hash2(k + 2.3, i * 1.9) * 0.90
        : 0.62 + hash2(k, i * 1.9) * 0.52;
      const bx = Math.cos(a) * rr;
      const bz = Math.sin(a) * rr;
      const by = 0.035;
      const sc = (0.6 + hash2(i * 2.3 + k, k * 5.7) * 0.6) * (stone ? CRATER_RUBBLE_SCALE : 1);
      sp.position.set(bx, by, bz);
      sp.scale.setScalar(sc);
      sp.rotation.set((hash2(i, k + 4.4) - 0.5) * 0.9, hash2(k, i + 9.1) * Math.PI, (hash2(i + 3.3, k) - 0.5) * 0.7);
      root.add(sp);
      splinters.push({ mesh: sp, bx, by, bz });
    }
    root.visible = false;
    scarGroup.add(root);
    craterPool.push({
      root,
      bodyGeo,
      baseBodyPos,
      rayGeo,
      baseRayPos,
      snowGeo,
      baseSnowPos,
      splinters,
      emberMat,
      rayMat,
      age: 0,
      turnAge: 0,
      active: false,
      key: null,
      provinceId: null,
    });
  }
  let craterCursor = 0;

  // ── Season, owner & animation state ─────────────────────────────────────────
  let currentSeasonT = 0;
  let lastAppliedSeasonT = -1;
  let fordFrozen = false;
  let portFrozen = false;
  let lastElapsed = 0;
  let disposed = false;
  const tmpColor = new THREE.Color();
  const hoarScratch = new THREE.Color();
  const EAST_HOARFROST_WASH = 0.34;

  // Deep Freeze (t >= 0.75) lays a full frosted winter coat over every province face
  const deepFreezeCoat = (seasonT) => smoothstep(0.62, 0.75, seasonT);

  function applyOwnerAndSeason(vis, seasonT) {
    const tFrost = smoothstep(0.0, 0.55, seasonT);
    const tFreeze = smoothstep(0.55, 1.0, seasonT);
    const tCoat = deepFreezeCoat(seasonT);
    if (!vis.baseEmissive) vis.baseEmissive = new THREE.Color();
    if (vis.owner === 'west') {
      tmpColor.copy(PALETTE.westFace).lerp(PALETTE.westFaceFrost, tFrost).lerp(PALETTE.westFaceFreeze, tFreeze).lerp(PALETTE.westFaceCoat, tCoat);
      vis.faceMat.map = surveyColorTex;
      vis.skirtMat.map = skirtColorTex;
      vis.skirtMat.color.copy(PALETTE.westSkirt);
      vis.baseEmissive.setRGB(0, 0, 0);
      vis.baseEmissiveMap = null;
      vis.baseEmissiveIntensity = 1.0;
    } else if (vis.owner === 'east') {
      tmpColor.copy(PALETTE.eastFace).lerp(PALETTE.eastFaceFrost, tFrost).lerp(PALETTE.eastFaceFreeze, tFreeze).lerp(PALETTE.eastFaceCoat, tCoat);
      if (tCoat > 0) {
        // W12.1: crisp hoarfrost desaturation — blend toward a cool tint at the SAME linear luminance,
        // so Winter visibly chills the East bank while River < East < West < Neutral and W–E >= 72 hold
        const lum = 0.2126 * tmpColor.r + 0.7152 * tmpColor.g + 0.0722 * tmpColor.b;
        const h = PALETTE.eastHoarfrostTint;
        const hLum = 0.2126 * h.r + 0.7152 * h.g + 0.0722 * h.b;
        hoarScratch.copy(h).multiplyScalar(lum / hLum);
        tmpColor.lerp(hoarScratch, tCoat * EAST_HOARFROST_WASH);
      }
      // W7-B: keep the survey sheet on map (zero darkening); apply subtle frost rime via emissiveMap
      vis.faceMat.map = surveyColorTex;
      vis.skirtMat.map = skirtColorTex;
      if (tCoat >= 0.5 && eastFrostTex) {
        vis.baseEmissive.copy(PALETTE.eastFrostEmissive);
        vis.baseEmissiveMap = eastFrostTex;
        vis.baseEmissiveIntensity = lerp(0.38, 0.46, clamp((tCoat - 0.5) * 2, 0, 1));
      } else {
        vis.baseEmissive.setRGB(0, 0, 0);
        vis.baseEmissiveMap = null;
        vis.baseEmissiveIntensity = 1.0;
      }
      // W7.1-A: bright pale frost-rime lip on East winter skirt (0.82) separates islands from dark navy water
      vis.skirtMat.color.copy(PALETTE.eastSkirt).lerp(PALETTE.eastSkirtFrost, tFrost * 0.55 + tFreeze * 0.45).lerp(PALETTE.eastRime, tCoat * 0.82);
    } else {
      tmpColor.copy(PALETTE.neutralFace).lerp(PALETTE.neutralFaceFrost, tFrost).lerp(PALETTE.neutralFaceFreeze, tFreeze).lerp(PALETTE.neutralFaceCoat, tCoat);
      vis.faceMat.map = surveyNeutralTex || surveyColorTex;
      vis.skirtMat.map = skirtNeutralTex || skirtColorTex;
      vis.skirtMat.color.copy(PALETTE.neutralSkirt);
      // W5-A neutral sun-immunity floor: Neutral keeps the bright rung under the warm key and in Deep Freeze
      vis.baseEmissive.copy(tmpColor).multiplyScalar(NEUTRAL_EMISSIVE_FLOOR);
      vis.baseEmissiveMap = null;
      vis.baseEmissiveIntensity = 1.0;
    }
    vis.faceMat.color.copy(tmpColor).multiplyScalar(PBR_TOON_PARITY);
    // W7.1-A: keep West Free Port tightly aligned with West mainland (<= 8 sRGB gray diff)
    if (vis.id === 'port' && vis.owner === 'west') {
      vis.faceMat.color.multiplyScalar(0.95);
    }
    // W11: skirts keep their palette tone under matte PBR (parity gain + warm self-bounce on shaded sides)
    vis.skirtMat.emissive.copy(vis.skirtMat.color).multiplyScalar(SKIRT_BOUNCE);
    vis.skirtMat.color.multiplyScalar(PBR_TOON_PARITY);
    if (vis.slamT < 0 && vis.pulseT < 0) {
      vis.faceMat.emissive.copy(vis.baseEmissive);
      vis.faceMat.emissiveMap = vis.baseEmissiveMap;
      vis.faceMat.emissiveIntensity = vis.baseEmissiveIntensity;
    }
    vis.faceMat.needsUpdate = true;
  }

  function applySeason(seasonT) {
    currentSeasonT = clamp(Number.isFinite(seasonT) ? seasonT : 0, 0, 1);
    const tFrost = smoothstep(0.0, 0.55, currentSeasonT);
    const tFreeze = smoothstep(0.55, 1.0, currentSeasonT);

    for (const vis of provinceVisuals.values()) applyOwnerAndSeason(vis, currentSeasonT);

    // Deepened Danube holds dark winter navy-slate #173140 in Deep Freeze
    waterMat.color.copy(PALETTE.riverAutumn).lerp(PALETTE.riverFrost, tFrost).lerp(PALETTE.riverFreeze, tFreeze).multiplyScalar(PBR_TOON_PARITY);
    currentMat.color.copy(PALETTE.currentAutumn).lerp(PALETTE.currentFrost, tFrost).lerp(PALETTE.currentFreeze, tFreeze * 0.6).multiplyScalar(PBR_TOON_PARITY);
    waterSheenMat.color.copy(PALETTE.duskGlintAutumn).lerp(PALETTE.duskGlintFrost, tFrost).lerp(PALETTE.duskGlintFreeze, tFreeze);
    waterSheenMat.opacity = lerp(0.21, 0.07, tFrost * 0.45 + tFreeze * 0.55);
    mistMat.color.copy(PALETTE.mistAutumn).lerp(PALETTE.mistFrost, tFrost).lerp(PALETTE.mistFreeze, tFreeze);
    mistMat.opacity = lerp(0.34, 0.30, tFrost) * lerp(1.0, 0.85, tFreeze);
    quayCopingMat.color.copy(PALETTE.quayCoping).lerp(PALETTE.quayCopingWinter, tFrost * 0.4 + tFreeze * 0.6);
    quayGlintMat.color.copy(PALETTE.duskGlintAutumn).lerp(PALETTE.duskGlintFrost, tFrost * 0.6).lerp(PALETTE.duskGlintFreeze, tFreeze * 0.7);
    quayGlintMat.opacity = lerp(0.16, 0.05, tFrost * 0.45 + tFreeze * 0.55);
    fordBermMat.color.copy(PALETTE.railheadBerm).lerp(PALETTE.railheadBermWinter, tFrost * 0.45 + tFreeze * 0.55);
    for (const b of fordBumpers) b.visible = !fordFrozen;
    rippleMat.opacity = lerp(0.22, 0.06, tFreeze);
    rimeRimMat.opacity = clamp(tFrost * 0.14 + tFreeze * 0.10, 0, 0.24);
    // W6-A: Deep Freeze rim calms to the cracked southern-sheet tone (no flat bright-blue cut)
    skimIceMat.opacity = clamp(tFrost * 0.76 - tFreeze * 0.18, 0, 0.82);
    // W7.2: Deep Freeze skim settles fully onto deep petrol-slate (never brighter than East oxblood)
    skimIceMat.color.copy(PALETTE.skimIce).lerp(PALETTE.skimIceFreeze, tFreeze);

    // Ford: gravel at low water; continuous ice road in Deep Freeze
    const fordIce = fordFrozen ? 1 : 0;
    // W5.1-A: ONLY the causeway is painted bright — the reach & apron stay dark navy-slate water
    fordIceMat.opacity = 0.0;
    fordSheetMat.opacity = 0.0;
    sillMat.color.copy(PALETTE.fordGravel).lerp(PALETTE.fordGravelFrost, tFrost);
    sillMat.opacity = fordFrozen ? 0.0 : 0.34;
    for (const c of cobbles) c.visible = !fordFrozen;
    fordOpenGroup.visible = fordFrozen;
    fordApronMat.opacity = 0.0;
    fordApronEdgeMat.opacity = 0.0;
    fordRutMat.opacity = 0.95 * fordIce;
    fordOpenRoadMat.opacity = 0.90 * fordIce;
    fordSlushMat.opacity = 0.76 * fordIce;

    packIceGroup.visible = portFrozen;

    wheatMat.color.copy(PALETTE.wheatAutumn).lerp(PALETTE.wheatFrost, tFrost).lerp(PALETTE.wheatFreeze, tFreeze);
    furrowMat.color.copy(PALETTE.furrowInk).lerp(PALETTE.furrowInkFrost, tFrost);
    for (const sm of farmSnowMeshes) sm.visible = currentSeasonT >= 0.42;

    // W5-A: ridges catch snow first (light dusting in frost), crests gouge white in Deep Freeze
    const ridgeSnow = clamp(tFrost * 0.22 + tFreeze * 0.9, 0, 0.9);
    for (const rb of reliefBodies) {
      // Matte muted frost tint only — zero emissive lift, so no stark white putty blobs in winter
      rb.bodyMat.color.setRGB(1, 1, 1).lerp(PALETTE.reliefFrost, tFrost * 0.10 + tFreeze * 0.10);
      rb.bodyMat.emissive.setRGB(0, 0, 0);
      if (rb.snowMask && rb.bodyGeo) {
        // snowMask is a soft 0..1 gradient (W6-A) so crest transitions stay smooth
        const colAttr = rb.bodyGeo.attributes.color;
        const arr = colAttr.array;
        const sb = PALETTE.snowCrest;
        for (let vi = 0; vi < rb.snowMask.length; vi++) {
          // W6.1-A: lower facets take a soft even dusting in Deep Freeze (no olive/charcoal mottling)
          const k = Math.max(rb.snowMask[vi] * ridgeSnow, RELIEF_DRIFT_FLOOR * tFreeze);
          const b = vi * 3;
          arr[b] = rb.baseColors[b] + (sb.r - rb.baseColors[b]) * k;
          arr[b + 1] = rb.baseColors[b + 1] + (sb.g - rb.baseColors[b + 1]) * k;
          arr[b + 2] = rb.baseColors[b + 2] + (sb.b - rb.baseColors[b + 2]) * k;
        }
        colAttr.needsUpdate = true;
      }
    }
    alfoldMat.opacity = lerp(0.30, 0.12, tFrost * 0.6 + tFreeze * 0.4);

    // W5-A: dark-tree + white-cap silhouettes (halved canopy greying, bigger caps)
    // W5.1-A: winter darkens the evergreens to #142922 so white peaks read crisply
    pineMats[0].color.copy(PALETTE.pineDark).lerp(PALETTE.pineWinter, tFrost * 0.4 + tFreeze * 0.6);
    pineMats[1].color.copy(PALETTE.pineMid).lerp(PALETTE.pineWinter, tFrost * 0.38 + tFreeze * 0.62);
    pineMats[2].color.copy(PALETTE.pineLight).lerp(PALETTE.pineWinter, tFrost * 0.36 + tFreeze * 0.64);
    const showPineSnow = currentSeasonT >= 0.38;
    // W6.1-A: snow seated into the cones (soft cool-white, a breath of evergreen) — no vector stickers
    // W6.2-A: natural winter dusting seated on dark conifers (sage-slate blend, smaller caps)
    pineSnowMat.color.copy(PALETTE.pineSnow).lerp(PALETTE.pineMid, PINE_SNOW_SAGE_BLEND);
    for (const cap of pineSnowMeshes) {
      cap.visible = showPineSnow;
      cap.scale.setScalar(lerp(0.76, 0.86, tFreeze));
    }

    earthMat.color.copy(PALETTE.collieryEarth).lerp(PALETTE.collieryEarthFrost, tFrost * 0.45 + tFreeze * 0.30);
    benchMat.color.copy(PALETTE.collieryBench).lerp(PALETTE.collieryBenchFrost, tFrost * 0.40 + tFreeze * 0.25);
    collieryLipMat.color.copy(PALETTE.collieryLip).lerp(PALETTE.collieryLipFrost, tFrost * 0.40 + tFreeze * 0.30);

    // Persistent craters take a light broken NW snow dusting in winter (no bright circular ring)
    craterSnowMat.opacity = clamp(tFrost * 0.14 + tFreeze * 0.30, 0, 0.44);

    lastAppliedSeasonT = currentSeasonT;
  }

  function updateMonitorPose(elapsed) {
    const ud = smsMaros.userData;
    if (portFrozen) {
      // Locked in pack ice short of the quay — zero wake on ice
      smsMaros.position.set(marosFrozenX, WATER_Y + 0.048, marosFrozenZ);
      smsMaros.rotation.set(-0.055, marosFrozenHeading + 0.32, 0.115);
      ud.wakeGroup.visible = false;
      ud.wakeMat.opacity = 0;
      ud.wakeOuterMat.opacity = 0;
      ud.flag.rotation.z = 0;
      return;
    }
    // Back-and-forth along the cubic with cosine-eased reversals
    const phase = elapsed * 0.22;
    const u = (1 - Math.cos(phase)) * 0.5;
    const vel = Math.sin(phase);
    marosBezier(u, marosScratch);
    const headingFwd = Math.atan2(marosScratch[2], marosScratch[3]);
    const turnEase = smoothstep(-0.32, 0.32, vel);
    const heading = headingFwd + Math.PI * (1 - turnEase);
    const bob = Math.sin(elapsed * 1.9) * 0.006;
    const roll = Math.sin(elapsed * 1.3) * 0.022;
    smsMaros.position.set(marosScratch[0], WATER_Y + 0.020 + bob, marosScratch[1]);
    smsMaros.rotation.set(0, heading, roll);
    ud.wakeGroup.visible = true;
    const wakeFade = smoothstep(0.0, 0.65, currentSeasonT);
    const speedFade = clamp(Math.abs(vel) * 1.4, 0.18, 1.0);
    ud.wakeMat.opacity = lerp(0.7, 0.34, wakeFade) * speedFade;
    ud.wakeOuterMat.opacity = lerp(0.4, 0.18, wakeFade) * speedFade;
    ud.flag.rotation.z = Math.sin(elapsed * 3.8) * 0.08;
  }

  // ── Visceral board hooks ────────────────────────────────────────────────────
  function toneColor(tone, out) {
    if (tone === 'west') return out.copy(PALETTE.flashWest);
    if (tone === 'east') return out.copy(PALETTE.flashEast);
    if (tone === 'barrage' || tone === 'shell' || tone === 'bombard') return out.copy(PALETTE.flashBarrage);
    if (tone && typeof tone === 'object' && tone.isColor) return out.copy(tone);
    if (typeof tone === 'string' && tone.charCodeAt(0) === 35) return out.set(tone);
    return out.copy(PALETTE.flashBrass);
  }

  function slamProvince(id, tone) {
    const vis = provinceVisuals.get(id);
    if (!vis || disposed) return false;
    toneColor(tone, vis.flashColor);
    vis.slamT = 0;
    if (vis.faceMat.emissiveMap !== null) {
      vis.faceMat.emissiveMap = null;
      vis.faceMat.emissiveIntensity = 1.0;
      vis.faceMat.needsUpdate = true;
    }
    return true;
  }

  function pulseSupplyCut(id) {
    const vis = provinceVisuals.get(id);
    if (!vis || disposed) return false;
    vis.pulseT = 0;
    vis.distress.visible = true;
    if (vis.faceMat.emissiveMap !== null) {
      vis.faceMat.emissiveMap = null;
      vis.faceMat.emissiveIntensity = 1.0;
      vis.faceMat.needsUpdate = true;
    }
    return true;
  }

  // Province inradius & area cache for crater size caps (≤ 18% of the province face)
  const provinceCraterCap = new Map();
  for (const p of provinces) {
    const inr = distToPolygonEdges(p.at[0], p.at[1], p.polygon);
    const area = Math.abs(signedAreaXZ(p.polygon));
    const byInr = 0.42 * inr;
    const byArea = Math.sqrt((CRATER_MAX_FACE_FRAC * area) / Math.PI);
    provinceCraterCap.set(p.id, Math.max(CRATER_MIN_RADIUS, Math.min(1, byInr, byArea)));
  }

  // Walk a candidate toward its province anchor until it sits on dry ground inside the province
  function dryCraterSpot(x, z, provId) {
    const target = provId ? provinces.find((p) => p.id === provId) : provinceAt(x, z);
    if (!target) return { x, z, prov: provinceAt(x, z) };
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const cx = lerp(x, target.at[0], t);
      const cz = lerp(z, target.at[1], t);
      const prov = provinceAt(cx, cz);
      if (prov && prov.id === target.id && !isInWater(cx, cz)) return { x: cx, z: cz, prov };
    }
    return { x: target.at[0], z: target.at[1], prov: target };
  }

  function styleCraterAge(c) {
    if (c.turnAge <= 0) {
      c.rayMat.opacity = CRATER_SOOT_FRESH;
      return;
    }
    if (c.turnAge === 1) {
      // Turn N+1: embers at rest, heavy fresh soot
      c.emberMat.color.copy(PALETTE.craterEmberRest);
      c.emberMat.opacity = CRATER_EMBER_REST;
      c.rayMat.opacity = CRATER_SOOT_FRESH;
      return;
    }
    // Turn N+2+: cold soot fan, persistent charcoal lip
    c.emberMat.opacity = 0;
    c.rayMat.opacity = CRATER_SOOT_OLD;
  }

  // W7-B: pull any crater vertex/splinter overhanging water radially inward onto dry ground (0/154 wet vertices)
  function clampCraterToDryGround(c) {
    const cx = c.root.position.x;
    const cz = c.root.position.z;
    const yaw = c.root.rotation.y;
    const sx = c.root.scale.x;
    const sz = c.root.scale.z;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const isDry = (px, pz) => !isInWater(px, pz) && distToWaterSeams(px, pz) >= 0.05;
    const findDryScale = (lx, lz) => {
      const rx = lx * sx;
      const rz = lz * sz;
      const dx = rx * cosY + rz * sinY;
      const dz = -rx * sinY + rz * cosY;
      if (isDry(cx + dx, cz + dz)) return 1;
      let lo = 0;
      let hi = 1;
      for (let it = 0; it < 10; it++) {
        const mid = (lo + hi) * 0.5;
        if (!isDry(cx + dx * mid, cz + dz * mid)) hi = mid;
        else lo = mid;
      }
      return lo * 0.94;
    };
    const clampGeo = (geo, basePos, recomputeNormals) => {
      const attr = geo.attributes.position;
      const arr = attr.array;
      let changed = false;
      for (let i = 0; i < basePos.length; i += 3) {
        const lx = basePos[i];
        const ly = basePos[i + 1];
        const lz = basePos[i + 2];
        const k = findDryScale(lx, lz);
        arr[i] = lx * k;
        arr[i + 1] = ly;
        arr[i + 2] = lz * k;
        if (k < 1) changed = true;
      }
      attr.needsUpdate = true;
      if (recomputeNormals && changed) geo.computeVertexNormals();
    };
    clampGeo(c.bodyGeo, c.baseBodyPos, true);
    clampGeo(c.rayGeo, c.baseRayPos, false);
    clampGeo(c.snowGeo, c.baseSnowPos, false);
    // W8.4: vertex-exact splinter clamp — the centre-only test let tilted chips overhang the shore band
    // (Iron Island east waterline). Pull each chip inward until EVERY one of its vertices sits on dry ground.
    const splinterDry = (sp, k) => {
      const ofs = sp.ofs;
      for (let j = 0; j < ofs.length; j += 2) {
        const rx = (sp.bx * k + ofs[j]) * sx;
        const rz = (sp.bz * k + ofs[j + 1]) * sz;
        if (!isDry(cx + rx * cosY + rz * sinY, cz - rx * sinY + rz * cosY)) return false;
      }
      return true;
    };
    for (const sp of c.splinters) {
      if (!sp.ofs) {
        // root-local XZ offsets of every vertex from the splinter's base position (rotation + scale baked)
        sp.mesh.position.set(sp.bx, sp.by, sp.bz);
        sp.mesh.updateMatrix();
        const pos = sp.mesh.geometry.attributes.position;
        const v = new THREE.Vector3();
        sp.ofs = new Float32Array(pos.count * 2);
        for (let j = 0; j < pos.count; j++) {
          v.fromBufferAttribute(pos, j).applyMatrix4(sp.mesh.matrix);
          sp.ofs[j * 2] = v.x - sp.bx;
          sp.ofs[j * 2 + 1] = v.z - sp.bz;
        }
      }
      let k = 1;
      if (!splinterDry(sp, 1)) {
        let lo = 0;
        let hi = 1;
        for (let it = 0; it < 12; it++) {
          const mid = (lo + hi) * 0.5;
          if (splinterDry(sp, mid)) lo = mid;
          else hi = mid;
        }
        k = splinterDry(sp, lo) ? lo : 0;
      }
      sp.mesh.position.set(sp.bx * k, sp.by, sp.bz * k);
      sp.mesh.visible = k > 0.25 && splinterDry(sp, k);
    }
  }

  /**
   * Place ONE ragged charcoal bowl. opts.key dedupes per encounter (derive-on-Skip safe);
   * opts.provinceId keeps it on that province's dry ground. Returns pool slot or -1.
   */
  function addCrater(worldPos, radius = CRATER_DEFAULT_RADIUS, opts = {}) {
    if (disposed || worldPos == null) return -1;
    let x;
    let z;
    if (Array.isArray(worldPos)) {
      x = worldPos[0];
      z = worldPos.length >= 3 ? worldPos[2] : worldPos[1];
    } else {
      x = worldPos.x;
      z = worldPos.z;
    }
    if (!Number.isFinite(x) || !Number.isFinite(z)) return -1;
    const key = opts && opts.key != null ? String(opts.key) : null;
    if (key) {
      const existing = craterPool.findIndex((c) => c.active && c.key === key);
      if (existing >= 0) return existing;
    }
    x = clamp(x, -INNER_HALF_W + 0.3, INNER_HALF_W - 0.3);
    z = clamp(z, -INNER_HALF_D + 0.3, INNER_HALF_D - 0.3);
    const safe = opts?.provinceId ? CRATER_SAFE_SPOTS[opts.provinceId] : null;
    if (safe) {
      const sp = provinces.find((p) => p.id === opts.provinceId);
      if (sp) {
        x = sp.at[0] + safe[0];
        z = sp.at[1] + safe[1];
      }
    }
    const spot = dryCraterSpot(x, z, opts?.provinceId ?? null);
    x = spot.x;
    z = spot.z;
    const prov = spot.prov;
    const cap = prov ? provinceCraterCap.get(prov.id) ?? 1 : 1;
    const want = Number.isFinite(radius) && radius > 0 ? radius : CRATER_DEFAULT_RADIUS;
    const r = clamp(Math.min(want, cap), CRATER_MIN_RADIUS, 1);

    const slot = craterCursor;
    craterCursor = (craterCursor + 1) % CRATER_POOL_SIZE;
    const c = craterPool[slot];
    const parent = prov ? provinceVisuals.get(prov.id).provGroup : scarGroup;
    if (c.root.parent !== parent) parent.add(c.root);
    const y = prov ? reliefHeightAt(x, z) + 0.004 : WATER_Y + 0.004;
    c.root.position.set(x, y, z);
    // Keep NW-lit crescent & SE-shaded bowl aligned to the NW sun (±15° organic jitter)
    c.root.rotation.set(0, (hash2(slot, x * 3.1 + z * 1.7) - 0.5) * 0.52, 0);
    // W7-B: non-uniform elliptical root scale (1.0, y, 0.78..0.98) so craters read as organic shell hits
    const ellipZ = 0.78 + 0.20 * hash2(slot, 19.3);
    c.root.scale.set(r, clamp(r / 0.75, 1.0, 1.4), r * ellipZ);
    clampCraterToDryGround(c);
    c.root.visible = true;
    c.active = true;
    c.age = 0;
    c.turnAge = 0;
    c.key = key;
    c.provinceId = prov ? prov.id : null;
    c.radius = r;
    c.emberMat.color.copy(PALETTE.craterEmber);
    c.emberMat.opacity = 0.9;
    styleCraterAge(c);
    return slot;
  }

  /** Advance every live scar by one turn (call once per Dispatch, before new scars land). */
  function advanceScarTurn() {
    if (disposed) return 0;
    let n = 0;
    for (const c of craterPool) {
      if (!c.active) continue;
      c.turnAge += 1;
      c.age = CRATER_EMBER_DURATION;
      styleCraterAge(c);
      n += 1;
    }
    return n;
  }

  function hasScar(key) {
    return key != null && craterPool.some((c) => c.active && c.key === String(key));
  }

  function resetProvinceFx(vis) {
    vis.slamT = -1;
    vis.pulseT = -1;
    vis.provGroup.position.y = 0;
    if (vis.baseEmissive) vis.faceMat.emissive.copy(vis.baseEmissive);
    else vis.faceMat.emissive.setRGB(0, 0, 0);
    const nextMap = vis.baseEmissiveMap ?? null;
    if (vis.faceMat.emissiveMap !== nextMap) {
      vis.faceMat.emissiveMap = nextMap;
      vis.faceMat.needsUpdate = true;
    }
    vis.faceMat.emissiveIntensity = vis.baseEmissiveIntensity ?? 1.0;
    vis.inkMat.color.copy(PALETTE.ink);
    vis.distressMat.opacity = 0;
    vis.distress.visible = false;
  }

  function clearScars() {
    for (const c of craterPool) {
      c.active = false;
      c.age = 0;
      c.turnAge = 0;
      c.key = null;
      c.provinceId = null;
      c.rayMat.opacity = CRATER_SOOT_FRESH;
      c.emberMat.opacity = 0;
      c.emberMat.color.copy(PALETTE.craterEmber);
      c.root.visible = false;
      if (c.root.parent !== scarGroup) scarGroup.add(c.root);
      c.root.position.set(0, 0, 0);
      c.root.scale.set(1, 1, 1);
    }
    craterCursor = 0;
    for (const vis of provinceVisuals.values()) resetProvinceFx(vis);
  }

  function slamOffset(t) {
    // 0 → -0.28 → +0.09 → 0 over the slam window
    if (t < 0.22) {
      const k = t / 0.22;
      return -0.28 * (1 - (1 - k) * (1 - k));
    }
    if (t < 0.55) return lerp(-0.28, 0.09, easeInOut((t - 0.22) / 0.33));
    if (t < 1) return 0.09 * (1 - easeInOut((t - 0.55) / 0.45));
    return 0;
  }

  function updateProvinceFx(dt) {
    for (const vis of provinceVisuals.values()) {
      if (vis.slamT < 0 && vis.pulseT < 0) continue;
      let er = 0;
      let eg = 0;
      let eb = 0;
      if (vis.slamT >= 0) {
        vis.slamT += dt / SLAM_DURATION;
        const t = Math.min(1, vis.slamT);
        vis.provGroup.position.y = slamOffset(t);
        const flash = (1 - t) * (1 - t);
        er += vis.flashColor.r * flash * 0.55;
        eg += vis.flashColor.g * flash * 0.55;
        eb += vis.flashColor.b * flash * 0.55;
        vis.inkMat.color.copy(vis.flashColor).lerp(PALETTE.ink, Math.min(1, t * 1.6));
        if (vis.slamT >= 1) {
          vis.slamT = -1;
          vis.provGroup.position.y = 0;
          vis.inkMat.color.copy(PALETTE.ink);
        }
      }
      if (vis.pulseT >= 0) {
        vis.pulseT += dt / PULSE_DURATION;
        const t = Math.min(1, vis.pulseT);
        const wave = Math.abs(Math.sin(t * Math.PI * 3));
        const fade = Math.sqrt(1 - t);
        vis.distressMat.color.copy(PALETTE.distressAmber).lerp(PALETTE.distressVermilion, wave);
        vis.distressMat.opacity = 0.82 * wave * fade;
        er += PALETTE.distressVermilion.r * wave * fade * 0.28;
        eg += PALETTE.distressAmber.g * wave * fade * 0.12;
        if (vis.pulseT >= 1) {
          vis.pulseT = -1;
          vis.distressMat.opacity = 0;
          vis.distress.visible = false;
        }
      }
      if (vis.slamT < 0 && vis.pulseT < 0) {
        if (vis.baseEmissive) vis.faceMat.emissive.copy(vis.baseEmissive);
        else vis.faceMat.emissive.setRGB(0, 0, 0);
        const nextMap = vis.baseEmissiveMap ?? null;
        if (vis.faceMat.emissiveMap !== nextMap) {
          vis.faceMat.emissiveMap = nextMap;
          vis.faceMat.needsUpdate = true;
        }
        vis.faceMat.emissiveIntensity = vis.baseEmissiveIntensity ?? 1.0;
      } else {
        vis.faceMat.emissive.setRGB(er, eg, eb);
        if (vis.baseEmissive && !vis.baseEmissiveMap) vis.faceMat.emissive.add(vis.baseEmissive);
      }
    }
  }

  function updateCraters(dt) {
    for (const c of craterPool) {
      if (!c.active) continue;
      if (c.turnAge === 0 && c.age < CRATER_EMBER_DURATION) {
        c.age += dt;
        const t = Math.min(1, c.age / CRATER_EMBER_DURATION);
        // Warm ember fades gently into a faint, persistent cool-ash haze
        // Keeps a subtle warm smoldering ember/soot glow into the next turn (settles at 0.38)
        c.emberMat.color.copy(PALETTE.craterEmber).lerp(PALETTE.craterAsh, smoothstep(0.0, 1.0, t) * 0.55);
        c.emberMat.opacity = lerp(0.9, CRATER_EMBER_REST, smoothstep(0.0, 1.0, t));
      }
    }
  }

  // FORD OPEN shore beacons + W10 northern railhead staging lanterns breathing gently
  function updateFordBeacons(elapsed) {
    const sw = 0.5 + 0.5 * Math.sin(elapsed * 2.1);
    fordStagingLanternMat.emissiveIntensity = 2.25 + 0.45 * sw;
    fordStagingHaloMat.opacity = 0.20 + 0.08 * sw;
    if (!fordOpenGroup.visible) return;
    const w = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
    // W6-A: stay warm amber (only a hint of ice) so the lanterns pop in color AND grayscale
    beaconLampMat.color.copy(PALETTE.beaconAmber).lerp(PALETTE.beaconIce, w * 0.2);
    // W7-B: keep feathered elongated halos subtle (<= 0.36) and tight inside causeway shoulders even at peak
    beaconHaloMat.opacity = 0.24 + 0.12 * (1 - w);
    const hsAlong = 0.94 + 0.10 * w;
    const hsAcross = 0.86 + 0.10 * w;
    for (const b of fordBeacons) b.halo.scale.set(hsAlong, 1, hsAcross);
  }

  // Initialize opening Autumn state
  applySeason(0);
  placeRipples(0, 1);
  placeMist(0, 1);
  updateMonitorPose(0);

  // ── Public Scene Contract ────────────────────────────────────────────────────
  function sync(frame) {
    if (disposed) return;
    const season = frame?.season;
    const nextSeasonT = typeof season === 'number'
      ? season
      : typeof season?.t === 'number'
        ? season.t
        : currentSeasonT;
    const safeT = clamp(Number.isFinite(nextSeasonT) ? nextSeasonT : currentSeasonT, 0, 1);
    const nextFord = typeof season?.fordFrozen === 'boolean' ? season.fordFrozen : safeT >= 0.78;
    const nextPort = typeof season?.portFrozen === 'boolean' ? season.portFrozen : safeT >= 0.78;

    let changed = nextFord !== fordFrozen || nextPort !== portFrozen;
    fordFrozen = nextFord;
    portFrozen = nextPort;

    const provState = frame?.state?.provinces;
    if (provState && typeof provState === 'object') {
      for (const p of provinces) {
        const entry = provState[p.id];
        if (!entry) continue;
        const owner = entry.owner === 'west' || entry.owner === 'east' ? entry.owner : null;
        const vis = provinceVisuals.get(p.id);
        if (vis && vis.owner !== owner) {
          vis.owner = owner;
          changed = true;
        }
      }
    }
    if (changed || Math.abs(safeT - lastAppliedSeasonT) > 1e-4) applySeason(safeT);
    updateMonitorPose(lastElapsed);
  }

  function update(dt, elapsed) {
    if (disposed) return;
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const t = Number.isFinite(elapsed) ? elapsed : lastElapsed + safeDt;
    lastElapsed = t;

    const flow = lerp(1.0, 0.0, smoothstep(0.55, 0.92, currentSeasonT));
    if (waterTex) waterTex.offset.y = (waterTex.offset.y - 0.05 * flow * safeDt) % 1;
    if (duskSheenTex) duskSheenTex.offset.y = (duskSheenTex.offset.y - 0.032 * flow * safeDt) % 1;
    placeRipples(t, flow);
    placeMist(t, flow);
    wheelGroup.rotation.z = -t * 0.9;

    updateProvinceFx(safeDt);
    updateCraters(safeDt);
    updateMonitorPose(t);
    updateFordBeacons(t);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const tx of textures) tx.dispose();
    geometries.length = 0;
    materials.length = 0;
    textures.length = 0;
    group.removeFromParent();
  }

  return {
    group,
    pickMeshes,
    sync,
    update,
    dispose,
    slamProvince,
    addCrater,
    addScorch: addCrater,
    advanceScarTurn,
    hasScar,
    pulseSupplyCut,
    clearScars,
    // Read-only diagnostics for tests and tooling
    debug: {
      craterPool,
      provinceVisuals,
      smsMaros,
      farmsteads,
      conifers,
      collieryCenter: qC,
      headframe,
      wheelGroup,
      rippleMat,
      waterMat,
      waterSheenMat,
      mistGroup,
      mistMat,
      quayGroup,
      fordRailheadGroup,
      fordBumpers,
      fordStagingLanterns,
      alfoldMeshes,
      reliefGroup,
      fordOpenGroup,
      fordBeacons,
      fordApronMat,
      packIceGroup,
      packIceInkMat,
      harborBoomGroup,
      boomChains,
      boomPadlock,
      boomLinkRadius: BOOM_LINK_RADIUS,
      boomBuoyRadius: BOOM_BUOY_RADIUS,
      boomBuoy: {
        radius: BOOM_BUOY_RADIUS, height: BOOM_BUOY_HEIGHT, spacing: BOOM_BUOY_SPACING,
        capH: BOOM_BUOY_CAP_H, inkR: BOOM_BUOY_INK_R, minSpacing: BOOM_BUOY_MIN_SPACING,
        padlockGap: BOOM_BUOY_PADLOCK_GAP,
      },
      packIce: { baseMat: packIceBaseMat, slabMat: packIceSlabMat, baseOpacity: PACK_ICE_BASE_OPACITY, floeOpacity: PACK_ICE_FLOE_OPACITY },
      fordOpenRoad,
      fordOpenRoadMat,
      fordRutMat,
      fordRuts,
      beaconPoleHeight: BEACON_POLE_H,
      lockClasp,
      walnutMats: [walnutMat, walnutDarkMat, bevelMat],
      deepFreezeCoat,
      craterMinRadius: CRATER_MIN_RADIUS,
      craterMaxFaceFrac: CRATER_MAX_FACE_FRAC,
      provinceCraterCap,
      craterSootFresh: CRATER_SOOT_FRESH,
      craterLip: { notch: CRATER_LIP_NOTCH, rubbleScale: CRATER_RUBBLE_SCALE, lipRubbleExtra: CRATER_LIP_RUBBLE_EXTRA },
      craterBodyMat,
      craterPalette: {
        charcoal: PALETTE.craterCharcoal, soot: PALETTE.craterSoot, lip: PALETTE.craterLip,
        lipHi: PALETTE.craterLipHi, rubble: PALETTE.craterRubble, chips: PALETTE.craterMasonry,
        wallShade: PALETTE.craterWallShade, wallLit: PALETTE.craterWallLit,
        crestLit: PALETTE.craterCrestLit, slopeShade: PALETTE.craterSlopeShade,
      },
      boomIceRim: PALETTE.boomIceRim,
      boomIron: PALETTE.boomIron,
      pineSnow: PALETTE.pineSnow,
      craterSootOld: CRATER_SOOT_OLD,
      neutralEmissiveFloor: NEUTRAL_EMISSIVE_FLOOR,
      reliefBodies,
      pineMats,
      pineSnowMeshes,
      coniferScale: CONIFER_SCALE,
      skimIceMat,
      beaconLampMat,
      beaconLampRadius: BEACON_LAMP_R,
      eastFrostTex,
      palette: PALETTE,
      craterEmberRest: CRATER_EMBER_REST,
      massifMaxPeak: MASSIF_MAX_PEAK,
      waterOuterSmooth: WATER_OUTER_SMOOTH,
      waterHolesSmooth: WATER_HOLES_SMOOTH,
      massifHeightAt,
      marosScale: MAROS_SCALE,
      applySeasonForTest: (t) => applySeason(t),
      marosBezier: (t) => marosBezier(t, [0, 0, 0, 0]),
      reliefHeightAt,
      isInWater,
      distToRails,
      distToFootprints,
      distToWaterSeams,
      // W11 survey grit pack & war-room desk
      surveyTextures: {
        color: surveyColorTex, neutral: surveyNeutralTex, bump: surveyBumpTex, roughness: surveyRoughTex,
        skirt: { color: skirtColorTex, neutral: skirtNeutralTex, bump: skirtBumpTex, roughness: skirtRoughTex },
        tileWorld: SURVEY_GRIT_TILE_WORLD, size: SURVEY_GRIT_SIZE,
      },
      pbrToonParity: PBR_TOON_PARITY,
      oakDesk,
    },
  };
}
