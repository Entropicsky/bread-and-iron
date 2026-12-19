import * as THREE from 'three';
import './styles.css';
import { BOARD_WIDTH, BOARD_HEIGHT, provinces, edges } from './layout.js';
import {
  ACTIVE_CONFIG,
  createGame,
  legal,
  inspect,
  preview as previewTurn,
  getSeason,
  getRoutes,
  getSupplyStatus,
  getProvinceIncome,
  forecastCombat,
  projectPublicPlan,
  describeOrder,
} from './rules.js';
import { plan as planRival, DOCTRINES } from './rival.js';
import { makeLand } from './land.js';
import * as minis from './minis.js';
import { createRailNetwork } from './rails.js';
import { createVfx } from './vfx.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';

const PROVINCE_BY_ID = Object.fromEntries(provinces.map((p) => [p.id, p]));
const CAPITAL_ID = Object.fromEntries(
  provinces.filter((p) => p.terrain === 'capital').map((p) => [p.owner, p.id]),
);
const NEIGHBORS = Object.fromEntries(provinces.map((p) => [p.id, []]));
for (const e of edges) {
  NEIGHBORS[e.from].push(e.to);
  NEIGHBORS[e.to].push(e.from);
}

// W7-A live prefers-reduced-motion: read at boot AND on every `change` (see applyReducedMotion)
const reducedMotionQuery = (() => {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
  } catch {
    return null;
  }
})();
let reducedMotionActive = Boolean(reducedMotionQuery?.matches);

function prefersReducedMotion() {
  return reducedMotionActive;
}

function sharedSeamMidpoint(aId, bId) {
  const a = PROVINCE_BY_ID[aId]?.polygon;
  const b = PROVINCE_BY_ID[bId]?.polygon;
  if (!a || !b) return null;
  const shared = [];
  for (const va of a) {
    for (const vb of b) {
      if (Math.abs(va[0] - vb[0]) < 1e-4 && Math.abs(va[1] - vb[1]) < 1e-4) {
        if (!shared.some((s) => Math.abs(s[0] - va[0]) < 1e-4 && Math.abs(s[1] - va[1]) < 1e-4)) {
          shared.push(va);
        }
      }
    }
  }
  if (shared.length >= 2) {
    return [(shared[0][0] + shared[1][0]) * 0.5, (shared[0][1] + shared[1][1]) * 0.5];
  }
  if (aId && bId && PROVINCE_BY_ID[aId] && PROVINCE_BY_ID[bId]) {
    const pa = PROVINCE_BY_ID[aId].at;
    const pb = PROVINCE_BY_ID[bId].at;
    return [(pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5];
  }
  return null;
}

function buildFrame(st) {
  return {
    state: st,
    season: getSeason(st.turn) || { id: 'autumn', label: 'Autumn Campaign', t: 0, fordFrozen: false, portFrozen: false },
    supply: getSupplyStatus(st),
    routes: {
      west: getRoutes(st, 'west'),
      east: getRoutes(st, 'east'),
    },
  };
}

function provinceWorldPos(id, y = 0) {
  const p = PROVINCE_BY_ID[id];
  return p ? new THREE.Vector3(p.at[0], y, p.at[1]) : new THREE.Vector3(0, y, 0);
}

function hasPositiveIncome(inc) {
  return Boolean(inc && ((inc.grain || 0) > 0 || (inc.steel || 0) > 0 || (inc.shells || 0) > 0));
}

function orderMatchesHover(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

const FORD_PLACE_NAME = 'Northern Ford';

function describeOrderBrief(order, side = 'west') {
  if (!order || !order.type) return 'order';
  const name = order.type === 'tradeGrain' ? 'Trade Grain'
    : order.type === 'tradeSteel' ? 'Trade Steel'
    : order.type[0].toUpperCase() + order.type.slice(1);
  if (order.type === 'spur') return `${name} (${FORD_PLACE_NAME})`;
  if (order.to) return `${name} → ${PROVINCE_BY_ID[order.to]?.name || order.to}`;
  if (order.type === 'bread' || order.type === 'loop' || order.type === 'requisition') {
    const capId = CAPITAL_ID[side === 'east' ? 'east' : 'west'];
    return `${name} (${PROVINCE_BY_ID[capId]?.name || capId})`;
  }
  return name;
}

const NUMBER_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
function numWord(n) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  return NUMBER_WORDS[v] ?? String(v);
}
function capFirst(str) {
  return str ? str[0].toUpperCase() + str.slice(1) : str;
}

function encounterKeyOf(b) {
  if (!b) return null;
  return b.kind === 'intercept' ? `int:${[b.from, b.to].sort().join('|')}` : `tgt:${b.to}`;
}

function sideTitle(side) {
  return side === 'west' ? 'WEST' : side === 'east' ? 'EAST' : 'NEUTRAL';
}

const rootEl = document.getElementById('ui-root');
const canvas = document.getElementById('scene-canvas');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b1714');
// W10 golden-ochre Habsburg dusk: deeper warm fog, pushed back so the board itself stays crisp
scene.fog = new THREE.Fog('#1b1714', 60, 118);

const DEFAULT_CAM_OFFSET = new THREE.Vector3(0, 26.5, 16.5);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, -0.1, 0.2);
// W10 low-angle cinematic Dispatch swoop: canonical ~58° pitch drops toward an intimate ~45° oblique battle angle.
// Pure presentation (never touches state / scars / rival plan); zero under reduced motion; Skip snaps home.
const BATTLE_CAM_OFFSET = new THREE.Vector3(0, 15.8, 24.4);
const CHASE_CAM_OFFSET = new THREE.Vector3(0, 12.6, 23.0);
const CHASE_ZOOM = 0.44;
const SWOOP_DRIFT = 0.34; // fraction of the way the look-at drifts toward the decisive clash / bridge corridor
const SWOOP_ZOOM = 0.24; // dramatic diorama dip zoom (stacks under the decisive zoom-punch)
const SWOOP_DIP_RATE = 2.6; // snappy ~0.9 s to 90% dip
const SWOOP_RISE_RATE = 1.35; // ~1.7 s smooth rise back home at dawn / on R
const INSPECTOR_PAN_X = 3.8;
const INNER_HALF_W = BOARD_WIDTH * 0.5 - 1.0; // 17.0 playable half-width inside walnut frame
const INNER_HALF_D = BOARD_HEIGHT * 0.5 - 1.0; // 10.0 playable half-depth inside walnut frame

const camera = new THREE.OrthographicCamera(-18, 18, 11, -11, 0.5, 130);
const camState = {
  target: DEFAULT_CAM_TARGET.clone(),
  desiredTarget: DEFAULT_CAM_TARGET.clone(),
  zoom: 1.0,
  targetZoom: 1.0,
  shake: 0,
  shakeDirX: 1,
  shakeDirZ: 0.4,
  // W5-A single directional recoil (decisive impact only), decays fast
  recoil: 0,
  recoilDirX: 0,
  recoilDirZ: 0,
  zoomPunchActive: false,
  zoomPunchAge: 0,
  zoomPunchDur: 1.85,
  zoomPunchFocus: DEFAULT_CAM_TARGET.clone(),
  // W10 Dispatch swoop blend (0 = canonical DEFAULT_CAM_OFFSET, 1 = BATTLE_CAM_OFFSET)
  swoop: 0,
  swoopTarget: 0,
  swoopFocus: DEFAULT_CAM_TARGET.clone(),
  userPanned: false,
  isDragging: false,
  dragMoved: false,
  lastX: 0,
  lastY: 0,
  viewW: 36,
  viewH: 22,
  pbScale: 1,
};

const chase = {
  pose: null, focus: DEFAULT_CAM_TARGET.clone(), blend: 0, rumble: 0,
  beat: 0, braking: false, contact: false, reset: false,
};

function updateChase(dt) {
  const pose = resolving && fieldMotion() && !chase.reset ? rails.getLeadTrainPose?.() : null;
  const pos = pose?.pos;
  const valid = Number.isFinite(pos?.x) && Number.isFinite(pos?.z) && Number.isFinite(pose.speed);
  chase.pose = valid ? pose : null;
  const tracking = valid && !chase.contact;
  const speed = valid ? THREE.MathUtils.clamp(Math.abs(pose.speed), 0, 1) : 0;
  if (valid) {
    if (pose.braking && !chase.braking) audio.playBrakeScreech?.();
    chase.beat -= dt;
    if (speed > 0.03 && chase.beat <= 0) {
      audio.playRailRumble?.(speed);
      chase.beat = 0.61 - 0.22 * speed;
    }
  }
  chase.braking = Boolean(valid && pose.braking);
  if (tracking) {
    // Stay dynamically bounded inside the playable board as zoom changes so outer voids never intrude.
    const effZoom = Math.max(0.5, camera.zoom || 1);
    const visibleHalfW = (camState.viewW * 0.5) / effZoom;
    const visibleHalfD = (camState.viewH * 0.5) / effZoom;
    const maxFocusX = Math.max(0, INNER_HALF_W - visibleHalfW * 0.88);
    const maxFocusZ = Math.max(0, INNER_HALF_D - visibleHalfD * 0.88);
    const x = THREE.MathUtils.clamp(pos.x * 0.44, -maxFocusX, maxFocusX);
    const z = THREE.MathUtils.clamp(pos.z * 0.38, -maxFocusZ, maxFocusZ);
    chase.focus.x = THREE.MathUtils.clamp(THREE.MathUtils.damp(chase.focus.x, x, 5, dt), -maxFocusX, maxFocusX);
    chase.focus.z = THREE.MathUtils.clamp(THREE.MathUtils.damp(chase.focus.z, z, 5, dt), -maxFocusZ, maxFocusZ);
  }
  // Yield quickly to the decisive punch, then let dawn lift the camera at the old swoop rate.
  const rate = tracking ? 6.8 : resolving ? (chase.contact ? 12 : 3.4) : SWOOP_RISE_RATE;
  chase.blend = THREE.MathUtils.damp(chase.blend, tracking ? 1 : 0, rate, dt);
  chase.rumble = THREE.MathUtils.damp(chase.rumble, tracking ? speed : 0, 14, dt);
  if (!tracking && chase.blend < 0.001) {
    chase.blend = 0;
    chase.focus.copy(DEFAULT_CAM_TARGET);
  }
}

let ui = null;

function computeCameraFit() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  const topPad = h <= 740 ? 62 : 74;
  const botPad = h <= 740 ? 104 : 116;
  const sidePad = 4;

  // Temporarily aim camera at default target to measure exact projected 36x22 slab bounds.
  camera.position.copy(DEFAULT_CAM_TARGET).add(DEFAULT_CAM_OFFSET);
  camera.lookAt(DEFAULT_CAM_TARGET);
  camera.updateMatrixWorld(true);

  const halfW = BOARD_WIDTH * 0.5 + 0.12;
  const halfD = BOARD_HEIGHT * 0.5 + 0.12;
  const corners = [
    new THREE.Vector3(-halfW, -0.78, -halfD),
    new THREE.Vector3(halfW, -0.78, -halfD),
    new THREE.Vector3(-halfW, -0.78, halfD),
    new THREE.Vector3(halfW, -0.78, halfD),
    new THREE.Vector3(-halfW, 1.35, -halfD),
    new THREE.Vector3(halfW, 1.35, -halfD),
    new THREE.Vector3(-halfW, 1.35, halfD),
    new THREE.Vector3(halfW, 1.35, halfD),
  ];

  const invView = camera.matrixWorldInverse;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const v = new THREE.Vector3();
  for (const c of corners) {
    v.copy(c).applyMatrix4(invView);
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y);
    maxY = Math.max(maxY, v.y);
  }

  const slabSpanX = maxX - minX;
  const slabSpanY = maxY - minY;
  const availFracX = Math.max(0.5, (w - sidePad * 2) / w);
  const availFracY = Math.max(0.45, (h - topPad - botPad) / h);

  const reqViewW = slabSpanX / availFracX;
  const reqViewH = slabSpanY / availFracY;
  const viewW = Math.max(reqViewW, reqViewH * aspect);
  const viewH = viewW / aspect;

  // Offset vertical center slightly so the board sits centered in [topPad, h - botPad].
  const freeCenterBiasPx = (botPad - topPad) * 0.5;
  const centerShiftWorldY = (freeCenterBiasPx / h) * viewH;
  const centerY = (minY + maxY) * 0.5 - centerShiftWorldY;
  const centerX = (minX + maxX) * 0.5;

  camState.viewW = viewW;
  camState.viewH = viewH;

  camera.left = centerX - viewW * 0.5;
  camera.right = centerX + viewW * 0.5;
  camera.top = centerY + viewH * 0.5;
  camera.bottom = centerY - viewH * 0.5;
  camera.zoom = camState.zoom;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);

  // Opus U3: drive badge chit scale from actual screen pixels per world unit
  const pxPerUnit = w / Math.max(1, viewW);
  const pbScale = THREE.MathUtils.clamp(pxPerUnit / 40, 0.72, 1);
  camState.pbScale = pbScale;
  const pbScaleStr = pbScale.toFixed(3);
  rootEl.style.setProperty('--pb-scale', pbScaleStr);
  ui?.el?.style?.setProperty('--pb-scale', pbScaleStr);
}

// True Back-Lit Golden-Hour Sunset Lighting (36x22 Danube Bend):
// low-angle golden sunset key + cool twilight hemisphere + warm golden rim light
// W5-A three-step grayscale-safe ladder: cooler key, brighter cool fill
// W10 golden-ochre dusk chiaroscuro: richer amber key vs deeper indigo-slate fill (shadows moody, badges legible)
const hemiLight = new THREE.HemisphereLight('#788ca8', '#4a372a', 1.12);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#ffbd6a', 2.52);
sunLight.position.set(-22, 13.5, -10);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 96;
sunLight.shadow.camera.left = -25;
sunLight.shadow.camera.right = 25;
sunLight.shadow.camera.top = 18;
sunLight.shadow.camera.bottom = -18;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight('#ff8a3a', 1.22);
rimLight.position.set(18, 8, -16);
rimLight.castShadow = false;
scene.add(rimLight);

const wCapPos = PROVINCE_BY_ID[CAPITAL_ID.west]?.at || [-11.58, 0.43];
const eCapPos = PROVINCE_BY_ID[CAPITAL_ID.east]?.at || [11.58, 0.23];
const bakeryGlowWest = new THREE.PointLight('#ffad48', 0, 10.2, 1.45);
bakeryGlowWest.position.set(wCapPos[0], 1.45, wCapPos[1] - 0.85);
scene.add(bakeryGlowWest);

const bakeryGlowEast = new THREE.PointLight('#ffad48', 0, 10.2, 1.45);
bakeryGlowEast.position.set(eCapPos[0], 1.45, eCapPos[1] - 0.85);
scene.add(bakeryGlowEast);

// Temporary dynamic artillery flash light (orange-white 8 -> 0 over 220 ms)
const blastLight = new THREE.PointLight('#ffc470', 0, 15.0, 1.35);
blastLight.position.set(0, 1.2, 0);
scene.add(blastLight);

const blastState = {
  active: false,
  age: 0,
  duration: 0.22,
  peak: 8.0,
};

let budaFlareTimer = 0;

// W5.1-A war cinema: warm impact light lingers so fire paints river, trusses and SMS Maros
const IMPACT_LIGHT_PEAK = 4.6;
// W6-A: the warm fire light burns as long as the unburied furnace core (through the Battle Slip)
const IMPACT_LIGHT_DURATION = 1.35;
// W6-A: the assaulting loco fires from ON the attack bridge — firebox/headlamp flare at the muzzle
const ASSAULT_LOCO_FIRE_Y = 0.42;
const ASSAULT_LOCO_FLARE_PEAK = 6.4;
const ASSAULT_LOCO_FLARE_DUR = 0.32;
const IMPACT_LIGHT_DECAY_POW = 1.35;
// W7-A reduced motion: blast light never spikes — capped, eased in and out (no strobe)
const REDUCED_MOTION_LIGHT_PEAK = 1.2;
// Riverfront / island provinces whose blasts throw a crisp water shockwave ring
const WATERSIDE_TERRAIN = new Set(['port', 'bridgehead']);
function isWatersideBlast(toId, kind) {
  if (kind === 'intercept') return true;
  const p = provinces.find((pp) => pp.id === toId);
  return Boolean(p && WATERSIDE_TERRAIN.has(p.terrain));
}

function flashBlastLight(pos, peak = 8.0, duration = 0.22) {
  if (!pos) return;
  // Reduced motion: keep a soft warm light cue (smooth swell, see tick) but strip the flashing peak
  if (prefersReducedMotion()) peak = Math.min(peak, REDUCED_MOTION_LIGHT_PEAK);
  const x = pos.x ?? pos[0] ?? 0;
  const y = Math.max(0.85, (pos.y ?? 0.2) + 0.75);
  const z = pos.z ?? pos[1] ?? 0;
  blastLight.position.set(x, y, z);
  blastLight.intensity = peak;
  blastState.active = true;
  blastState.age = 0;
  blastState.duration = Math.max(0.05, duration);
  blastState.peak = peak;
}

// World construction
const land = makeLand();
scene.add(land.group);

const vfx = createVfx(scene);
vfx.setCamera?.(camera);
vfx.setReducedMotion?.(reducedMotionActive);
// W7-A: land's read-only open-water predicate (B's interface unchanged) → river fire reflection
const isInWaterPredicate = typeof land.debug?.isInWater === 'function' ? land.debug.isInWater : null;
const audio = createAudio();
const columns = new Map();
const blueprints = new Map();
const builds = new Set();
const plants = new Set();
const qaFreeze = overtureQuery()?.get('qa') === 'freeze';
const rails = createRailNetwork(provinces, edges, dispatchModel);
scene.add(rails.group);

const terrainMinis = {};
const soldierMinis = {};

for (const p of provinces) {
  const [x, z] = p.at;
  const owner = p.owner || 'neutral';
  const tMini = minis.model(p.terrain, owner, {
    structures: p.structures,
    morale: owner === 'neutral' ? 0 : 3,
    season: getSeason(1),
  });
  const offsetZ = p.terrain === 'capital' ? -1.45 : -1.25;
  tMini.position.set(x, 0, z + offsetZ);
  scene.add(tMini);
  terrainMinis[p.id] = tMini;

  const sMini = minis.model('soldiers', owner, {
    regiments: p.regiments,
  });
  sMini.position.set(x, 0, z + 1.15);
  sMini.rotation.y = owner === 'east' ? Math.PI : 0;
  scene.add(sMini);
  soldierMinis[p.id] = sMini;
}

// Game & orchestration state
let doctrine = DOCTRINES?.[0]?.id || 'adaptive';
let seed = 1887;
let state = createGame(seed);
let prevState = null;
let draftOrders = [];
// Private sealed rival plan — NEVER exposed to UI, rails staging, or debug snapshot during planning!
let rivalPlan = planRival(state, 'east', doctrine);
let publicRival = projectPublicPlan(state, 'east', rivalPlan?.orders ?? []);
let revealedOrders = null;
let revealedNote = '';
let screenMode = 'title';
let resolving = false;
let selectedId = null;
let targetId = null;
let hoverOrder = null;
let helpOpen = false;
let lastTurnEvents = [];
let dispatchDismissed = false;
let seasonBlend = 0;
let resolutionToken = 0;
let gazetteTimer = null;
let hitStopRemaining = 0;
let dispatchTimeScale = 1.0;
let qaDispatchTimeScale = 1.0;
// W6.2-A deterministic QA freeze-frame hook (inert unless window.__BREAD_AND_IRON__ calls it)
let qaPaused = false;
let qaPauseAtSlipTimer = null;
let qaPauseArmedDelayMs = null;
let barrageCraterSeq = 0;
let pendingFinishTurn = null;
let skippingDispatch = false;
const turnTimers = new Set();
let cachedPreview = null;
let cachedForecast = null;
let cachedInspection = null;
let cachedLegal = [];
let cachedFrame = null;
// W8-A cinematic director: opening valley sweep (title start only) + Turn-4 / Turn-8 season stingers.
// Pure presentation: never touches state, rivalPlan, revealedOrders, scars or the rules clock.
const CINE_INPUT_GUARD_MS = 180;
const CINE_BADGE_CLICK_GUARD_MS = 200;
let introActive = false;
let stingerActive = false;
let cineBadgeGuardId = null;
let cineBadgeGuardUntil = 0;
const cine = { kind: null, age: 0, dur: 0, keys: null, beats: [], startedAt: 0 };
const seasonStingersPlayed = new Set();
// W8-A2 once-per-match emotional consequence beats ('hunger' | 'cut' | 'blackout'). Presentation only:
// never touches state, scars, rivalPlan or revealedOrders; never blocks Skip; cleared on every new match.
const consequenceBeatsPlayed = new Set();
// W10 once-per-match film vignettes (Shogun-2-style cold-open cuts in ui's brass cinema plate). Presentation only:
// shown strictly at a SETTLED dawn (sealed East orders already resolved), never under reduced motion or a QA
// freeze, never on a Skip-settled dawn; cleared on Skip / New Match / Title / live reduced-motion toggle.
const VIGNETTES = {
  bridge: {
    id: 'bridge',
    src: './video/vig_bridge.mp4',
    tone: 'war',
    dur: 3.4,
    kicker: '1887 · IRON BRIDGES',
    headline: 'STEEL MEETS STEAM',
    subline: 'Two empires collide over one crossing.',
  },
  ovens: {
    id: 'ovens',
    src: './video/vig_ovens.mp4',
    tone: 'hunger',
    dur: 3.4,
    kicker: '1887 · BUDA BAKERY DISTRICT',
    headline: 'THE OVENS GROW COLD',
    subline: 'Every shell spent buys silence at home.',
  },
  winter: {
    id: 'winter',
    src: './video/vig_winter.mp4',
    tone: 'freeze',
    dur: 3.5,
    kicker: 'TURN 8 · DEEP FREEZE',
    headline: 'WINTER SEALS THE DANUBE',
    subline: 'Harbor trade locks shut. The Northern Ford hardens to ice.',
  },
};
const VIGNETTE_KEY_GUARD_MS = 150;
const vignettesPlayed = new Set();
let vignetteSeq = 0;
let vignetteLive = null; // { seq, id, then } while ui's cinema plate is up
let vignetteClosedAt = -Infinity;

// Seasonal atmosphere colors (moody dark war-room mahogany/slate backdrop: autumn -> frost -> Deep Freeze)
// W10: autumn = golden-ochre Habsburg dusk; First Frost / Deep Freeze = cobalt-steel twilight (cool slate fill vs a
// crisp pale amber-gold low sun) so lanterns, brass padlocks and artillery fire pop like film frames.
const autumnBg = new THREE.Color('#1b1714');
const frostBg = new THREE.Color('#1c2027');
const winterBg = new THREE.Color('#16202b');
const autumnSun = new THREE.Color('#ffbd6a');
const winterSun = new THREE.Color('#f3dfb8');
const autumnHemiSky = new THREE.Color('#788ca8');
const winterHemiSky = new THREE.Color('#6f90bb');
const autumnHemiGround = new THREE.Color('#4a372a');
const winterHemiGround = new THREE.Color('#36485a');
const autumnRim = new THREE.Color('#ff8a3a');
const winterRim = new THREE.Color('#9cc2e6');
const LIGHT_SUN_I = [2.52, 2.12];
const LIGHT_HEMI_I = [1.12, 1.14];
const LIGHT_RIM_I = [1.22, 1.12];
const tmpColor = new THREE.Color();

function commitRivalPlanForTurn() {
  if (state.winner) {
    rivalPlan = null;
    publicRival = null;
    return;
  }
  rivalPlan = planRival(state, 'east', doctrine);
  publicRival = projectPublicPlan(state, 'east', rivalPlan?.orders ?? []);
}

function recomputeDerived() {
  cachedFrame = buildFrame(state);
  cachedInspection = inspect(state, 'west', draftOrders);
  cachedLegal = legal(state, 'west', draftOrders);
  // Strict leak boundary: during planning, previews & forecasts use ONLY publicRival.publicOrders!
  const publicEastOrders = publicRival?.publicOrders ?? [];
  cachedPreview = !state.winner ? previewTurn(state, draftOrders, publicEastOrders) : null;
  if (hoverOrder && ['march', 'assault'].includes(hoverOrder.type)) {
    cachedForecast = forecastCombat(state, 'west', hoverOrder, draftOrders, publicEastOrders);
  } else {
    cachedForecast = null;
  }
}

// Public-only dusk lamp delta for hovering Bread / Requisition (uses publicRival.publicOrders, never the sealed plan)
function previewDuskLampDelta(order) {
  if (!order || state.winner) return 0;
  const publicEastOrders = publicRival?.publicOrders ?? [];
  const base = previewTurn(state, draftOrders, publicEastOrders);
  const withOrder = previewTurn(state, [...draftOrders, order], publicEastOrders);
  if (!base?.ok || !withOrder?.ok) return 0;
  const before = base.next?.west?.morale;
  const after = withOrder.next?.west?.morale;
  if (!Number.isFinite(before) || !Number.isFinite(after)) return 0;
  return after - before;
}

function getPreviewLoad(order) {
  if (!order) return null;
  let load = null;
  const trial = inspect(state, 'west', [...draftOrders, order]);
  if (trial.ok && trial.loads.length > 0) load = trial.loads[trial.loads.length - 1];
  else load = cachedInspection?.loads?.find((l) => JSON.stringify(l.order) === JSON.stringify(order)) || null;

  // For march/assault orders, preview ONLY the single contested edge [order.from, order.to] (no supply tail back to Buda).
  if ((order.type === 'march' || order.type === 'assault') && order.from && order.to) {
    if (load) return { ...load, path: [order.from, order.to] };
    return {
      side: 'west',
      order,
      path: [order.from, order.to],
      cut: Boolean(cachedFrame?.supply?.west?.cut?.includes(order.from)),
    };
  }
  return load;
}

function syncThreatArc() {
  if (screenMode !== 'playing' || resolving || state.winner) {
    rails.setThreatArc?.(null);
    return;
  }
  // Strict leak boundary: ONLY East's public lead order may drive the threat arc.
  const lead = publicRival?.publicOrders?.[0];
  if (lead && (lead.type === 'march' || lead.type === 'assault') && lead.from && lead.to) {
    rails.setThreatArc?.(lead.from, lead.to, { isAssault: lead.type === 'assault' });
  } else {
    rails.setThreatArc?.(null);
  }
}

function syncInspectorCameraPan() {
  if (camState.zoomPunchActive || camState.isDragging) return;
  const inspOpen = screenMode === 'playing' && !resolving && !state.winner && (selectedId !== null || targetId !== null);
  if (!inspOpen) {
    if (!camState.userPanned) {
      camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
    }
    return;
  }
  if (camState.userPanned) return;
  const side = ui?.getInspectorSide?.();
  if (side === 'left') {
    camState.desiredTarget.set(DEFAULT_CAM_TARGET.x - INSPECTOR_PAN_X, DEFAULT_CAM_TARGET.y, DEFAULT_CAM_TARGET.z);
  } else {
    // Camera right vector is (+1, 0, 0); adding +3.8 to desiredTarget.x shifts the 3D board LEFT on screen,
    // clearing Soroksár, Kecskemét, and East's right frame completely out from behind the right-side Inspector.
    camState.desiredTarget.set(DEFAULT_CAM_TARGET.x + INSPECTOR_PAN_X, DEFAULT_CAM_TARGET.y, DEFAULT_CAM_TARGET.z);
  }
}

function syncWorldFromState({ hideDeparting = false, submittedWest = [], submittedEast = [] } = {}) {
  if (!cachedFrame) recomputeDerived();
  const frame = cachedFrame;
  const season = frame.season;
  const supply = frame.supply;
  land.sync?.(frame);
  rails.sync?.(frame);

  const leavingCount = {};
  if (hideDeparting) {
    for (const o of [...submittedWest, ...submittedEast]) {
      if ((o.type === 'march' || o.type === 'assault' || o.type === 'reinforce') && o.from) {
        leavingCount[o.from] = (leavingCount[o.from] || 0) + (o.n || 0);
      }
    }
  }

  for (const p of provinces) {
    const tile = state.provinces[p.id];
    const owner = tile.owner || 'neutral';
    const morale = owner === 'neutral' ? 0 : (state[owner]?.morale ?? 0);
    const isSupplied = owner === 'west' || owner === 'east'
      ? Boolean(supply?.[owner]?.supplied?.includes(p.id))
      : true;
    const tMini = terrainMinis[p.id];
    if (tMini?.userData) {
      tMini.userData.setOwner?.(owner);
      tMini.userData.setStructures?.(tile.structures);
      tMini.userData.setMorale?.(morale);
      tMini.userData.setSeason?.(season);
      tMini.userData.setSupplied?.(isSupplied);
    }
    const sMini = soldierMinis[p.id];
    if (sMini?.userData) {
      sMini.userData.setOwner?.(owner);
      const shownCount = hideDeparting
        ? Math.max(1, tile.regiments - (leavingCount[p.id] || 0))
        : tile.regiments;
      sMini.userData.setCount?.(shownCount);
      sMini.rotation.y = owner === 'east' ? Math.PI : 0;
    }
  }

  if (!resolving) {
    syncBlueprints();
    const westLoads = cachedInspection?.loads ?? [];
    // Strict leak boundary: ONLY East's public prefix is ever staged on rails!
    const eastPublicOrders = publicRival?.publicOrders ?? [];
    const eastInsp = eastPublicOrders.length ? inspect(state, 'east', eastPublicOrders) : { loads: [] };
    const eastPublicLoads = eastInsp.loads ?? [];
    if (typeof rails.stage === 'function') {
      rails.stage(westLoads, publicRival, eastPublicLoads);
    } else {
      rails.setStaging?.(westLoads, eastPublicLoads);
    }
  }

  syncThreatArc();
  // W8-A2: season id drives the procedural Danube ambient bed (river hush → valley breeze → frozen wind)
  audio.setSeason?.(season.t, season.id);
}

function buildViewModel() {
  if (!cachedFrame) recomputeDerived();
  return {
    state,
    prevState,
    draftOrders,
    inspection: cachedInspection,
    legalOrders: cachedLegal,
    // Strict public-plan boundary: NEVER pass raw sealed rivalPlan to ui.render()!
    publicRival,
    revealedOrders,
    revealedNote,
    doctrine,
    doctrines: DOCTRINES,
    resolving,
    selectedId,
    targetId,
    hoverOrder,
    forecast: cachedForecast,
    preview: cachedPreview,
    seasonInfo: cachedFrame.season,
    lastTurnEvents: dispatchDismissed ? [] : lastTurnEvents,
    audioMuted: audio.isMuted?.() ?? false,
    musicMuted: audio.isMusicMuted?.() ?? false,
    showHelp: helpOpen,
    introActive,
    cinematicActive: cine.kind !== null,
  };
}

function renderUI() {
  ui?.render(buildViewModel());
  syncInspectorCameraPan();
}

function clearCapitalPreviewMorale() {
  terrainMinis[CAPITAL_ID.west]?.userData?.setPreviewMorale?.(0);
}

function clearSelection() {
  if (selectedId === null && targetId === null) return;
  selectedId = null;
  targetId = null;
  hoverOrder = null;
  camState.userPanned = false;
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  recomputeDerived();
  renderUI();
}

function selectProvince(id) {
  if (screenMode !== 'playing' || resolving || state.winner) return;
  if (id && id === cineBadgeGuardId && performance.now() < cineBadgeGuardUntil) {
    cineBadgeGuardId = null;
    cineBadgeGuardUntil = 0;
    return;
  }
  if (id === null || !PROVINCE_BY_ID[id]) {
    clearSelection();
    return;
  }
  endCinematic({ render: false });
  audio.unlock?.();
  audio.playClick?.();
  const clickedOwner = state.provinces[id]?.owner;
  const selOwner = selectedId ? state.provinces[selectedId]?.owner : null;

  if (selectedId === null) {
    selectedId = id;
    targetId = null;
  } else if (id === selectedId) {
    targetId = null;
  } else if (selOwner === 'west') {
    if (clickedOwner === 'west') {
      targetId = id;
    } else if (NEIGHBORS[selectedId]?.includes(id)) {
      targetId = id;
    } else {
      selectedId = id;
      targetId = null;
    }
  } else {
    selectedId = id;
    targetId = null;
  }

  camState.userPanned = false;
  hoverOrder = null;
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  recomputeDerived();
  renderUI();
}

function selectOrigin(id) {
  if (screenMode !== 'playing' || resolving || state.winner) return;
  if (!id || !PROVINCE_BY_ID[id]) return;
  audio.unlock?.();
  audio.playClick?.();
  selectedId = id;
  targetId = null;
  camState.userPanned = false;
  hoverOrder = null;
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  recomputeDerived();
  renderUI();
}

function queueOrder(order) {
  if (screenMode !== 'playing' || resolving || state.winner || !order) return;
  audio.unlock?.();
  const candidate = [...draftOrders, order];
  const check = inspect(state, 'west', candidate);
  if (!check.ok) {
    audio.playError?.();
    ui.showToast(check.reason || 'Order cannot be queued.', 'warn');
    return;
  }
  draftOrders = candidate;
  targetId = null;
  hoverOrder = null;
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  if (order.type === 'assault') {
    audio.playLever?.();
    audio.playBreech?.();
  } else {
    audio.playQueue?.(order.type);
  }
  // W8-A tactile booking: steam hisses from the booking depot (origin, else Buda) + deck kick
  const steamOriginId = order.from && PROVINCE_BY_ID[order.from] ? order.from : CAPITAL_ID.west;
  const steamPos = provinceWorldPos(steamOriginId, 0.18);
  vfx.spawnCylinderSteam?.(new THREE.Vector3(steamPos.x - 0.9, 0.18, steamPos.z), 0);
  ui.triggerDeckRecoil?.('queue');
  // W8.5 first-5-minutes beckon: after Turn 1's first booking, Buda's ovens glow warm toward Train 2's Bread
  // (3D light + VFX only — zero DOM/onboarding-pulse mutation)
  if (state.turn === 1 && draftOrders.length === 1 && !draftOrders.some((o) => o.type === 'bread') && !prefersReducedMotion()) {
    budaFlareTimer = Math.max(budaFlareTimer, 1.1);
    vfx.spawnBreadGlow?.(provinceWorldPos(CAPITAL_ID.west, 0.3));
  }
  recomputeDerived();
  syncWorldFromState();
  renderUI();
}

function sanitizeDraft(orders) {
  const kept = [];
  const dropped = [];
  for (const order of orders) {
    const trial = [...kept, order];
    if (inspect(state, 'west', trial).ok) kept.push(order);
    else dropped.push(order);
  }
  return { kept, dropped };
}

function removeDraftAt(idx) {
  if (resolving || idx < 0 || idx >= draftOrders.length) return;
  audio.unlock?.();
  const removed = draftOrders[idx];
  const remaining = draftOrders.filter((_, i) => i !== idx);
  const { kept, dropped } = sanitizeDraft(remaining);
  draftOrders = kept;
  hoverOrder = null;
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  audio.playUndo?.();
  ui.triggerDeckRecoil?.('undo');
  if (dropped.length > 0) {
    ui.showToast(
      `Dropped ${dropped.map(describeOrderBrief).join(', ')} — ${describeOrderBrief(removed)} funded or unlocked it.`,
      'warn',
    );
  }
  recomputeDerived();
  syncWorldFromState();
  renderUI();
}

function clearDraft() {
  if (resolving || draftOrders.length === 0) return;
  audio.unlock?.();
  draftOrders = [];
  hoverOrder = null;
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  audio.playUndo?.();
  ui.triggerDeckRecoil?.('undo');
  recomputeDerived();
  syncWorldFromState();
  renderUI();
}

function resetQaPause() {
  if (qaPauseAtSlipTimer) clearTimeout(qaPauseAtSlipTimer);
  qaPauseAtSlipTimer = null;
  qaPauseArmedDelayMs = null;
  qaPaused = false;
}

function armQaPauseAfterSlip() {
  if (qaPauseArmedDelayMs === null) return;
  const delay = qaPauseArmedDelayMs;
  qaPauseArmedDelayMs = null;
  if (qaPauseAtSlipTimer) clearTimeout(qaPauseAtSlipTimer);
  qaPauseAtSlipTimer = setTimeout(() => {
    qaPauseAtSlipTimer = null;
    qaPaused = true;
  }, delay);
}

function scheduleTurnTimeout(fn, ms, token) {
  const scaledMs = Math.max(0, Math.round(ms / qaDispatchTimeScale));
  const run = () => {
    turnTimers.delete(id);
    if (token !== resolutionToken) return;
    // QA freeze-frame: hold dispatch sequencing until unpaused (never ends dispatch mid-freeze)
    if (qaPaused) {
      id = setTimeout(run, 50);
      turnTimers.add(id);
      return;
    }
    fn();
  };
  let id = setTimeout(run, scaledMs);
  turnTimers.add(id);
  return id;
}

const SCAR_STAND_OFFSET_Z = 1.15;
const SCAR_MIN_GAP = 0.9;
const SCAR_RADIUS = 0.72;

/**
 * ONE ragged charcoal bowl per encounter: off the garrison stand along the incoming attack axis,
 * on dry ground inside the target province. Keyed by turn + encounter so Skip derivation is idempotent.
 */
function addEncounterScar(turnNo, battle, fallbackPos = null) {
  if (!battle && !fallbackPos) return -1;
  const key = battle ? `${turnNo}:${encounterKeyOf(battle)}` : `${turnNo}:pos:${Math.round((fallbackPos.x ?? 0) * 10)},${Math.round((fallbackPos.z ?? 0) * 10)}`;
  if (land.hasScar?.(key)) return -1;
  if (!battle) return land.addCrater?.(fallbackPos, SCAR_RADIUS, { key }) ?? -1;
  const targetId = battle.kind === 'intercept' && battle.result !== 'capture' ? null : battle.to;
  if (!targetId) {
    // Line intercept with no capture: scar the dry ground nearest the clash on the defending side
    const mid = crossingWorldPos(battle.from, battle.to, true);
    return land.addCrater?.(mid, SCAR_RADIUS, { key, provinceId: battle.to }) ?? -1;
  }
  const tp = PROVINCE_BY_ID[targetId];
  const fp = PROVINCE_BY_ID[battle.from];
  if (!tp) return -1;
  const standX = tp.at[0];
  const standZ = tp.at[1] + SCAR_STAND_OFFSET_Z;
  let dx = fp ? standX - fp.at[0] : 0;
  let dz = fp ? standZ - (fp.at[1] + SCAR_STAND_OFFSET_Z) : -1;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  const gap = SCAR_MIN_GAP + 0.15;
  const pos = new THREE.Vector3(standX - dx * gap, 0.25, standZ - dz * gap);
  return land.addCrater?.(pos, SCAR_RADIUS, { key, provinceId: targetId }) ?? -1;
}

/** Derive any missing barrage scars once from the exact settlement receipt (Skip-safe, idempotent). */
function deriveMissingScars(turnNo, receipt) {
  let added = 0;
  const seen = new Set();
  for (const b of receipt?.battles || []) {
    if (!(b.barrage > 0)) continue;
    const k = encounterKeyOf(b);
    if (seen.has(k)) continue;
    seen.add(k);
    if (addEncounterScar(turnNo, b) >= 0) added += 1;
  }
  return added;
}

// Dispatch owns the motion clock. Reuse the railway's moving soldier slot for attacks so
// cut marches, bridge holds and interceptions all follow the same curves as their trains.
function fieldMotion() {
  return !prefersReducedMotion() && !qaFreeze && !qaPaused && !skippingDispatch;
}

function disposeFieldMini(root) {
  root.removeFromParent();
  if (root.userData.dispose) {
    root.userData.dispose();
    return;
  }
  const resources = new Set();
  root.traverse((part) => {
    if (part.geometry) resources.add(part.geometry);
    if (part.material) for (const mat of [part.material].flat()) resources.add(mat);
  });
  for (const resource of resources) resource.dispose();
}

function fieldBox(parent, material, w, h, d, x, y, z, angle = 0) {
  const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  part.position.set(x, y, z);
  part.rotation.z = angle;
  part.castShadow = true;
  parent.add(part);
  return part;
}

function fallbackColumn(side) {
  const root = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xe0ae58, metalness: 0.46 });
  const coat = new THREE.MeshStandardMaterial({ color: side === 'west' ? 0x183b40 : 0x532622 });
  const ink = new THREE.MeshStandardMaterial({ color: 0x191918 });
  const silk = new THREE.MeshStandardMaterial({ color: side === 'west' ? 0x3fc8b3 : 0xe65335 });
  for (const [r, y, mat] of [[0.54, 0.042, brass], [0.49, 0.085, ink]]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 20), mat);
    base.position.y = y;
    root.add(base);
  }
  const rank = [0, 1, 2].map((i) => {
    const man = new THREE.Group();
    man.position.set(i === 1 ? 0.2 : -0.16, 0.12, (i - 1) * 0.25);
    root.add(man);
    fieldBox(man, coat, 0.18, 0.36, 0.19, 0, 0.22, 0);
    fieldBox(man, brass, 0.13, 0.13, 0.13, 0.02, 0.46, 0);
    fieldBox(man, ink, 0.18, 0.115, 0.17, 0, 0.565, 0);
    fieldBox(man, ink, 0.035, 0.65, 0.035, 0.12, 0.42, 0.1, -0.35);
    return man;
  });
  fieldBox(root, brass, 0.035, 1.12, 0.035, -0.32, 0.67, 0);
  fieldBox(root, silk, 0.43, 0.23, 0.03, -0.52, 1.08, 0);
  fieldBox(root, brass, 0.43, 0.035, 0.035, -0.52, 1.08, 0);
  root.userData.update = (_, age) => rank.forEach((man, i) => {
    man.position.y = 0.12 + Math.abs(Math.sin(age * 12 + i * 1.1)) * 0.074;
  });
  return root;
}

function dispatchModel(kind, side, opts) {
  if (kind !== 'soldiers') return minis.model(kind, side, opts);
  const column = minis.createMarchColumn?.(side, opts.regiments, opts) ?? fallbackColumn(side);
  const carrier = new THREE.Group();
  carrier.add(column);
  columns.set(carrier, { column, side, age: 0, beat: 0 });
  carrier.userData.dispose = () => {
    if (!columns.delete(carrier)) return;
    carrier.removeFromParent();
    disposeFieldMini(column);
  };
  return carrier;
}

// Reinforcements have a troop wagon but no attack slot. Follow their resolved friendly
// path, including intermediate stations, never a straight line through hostile territory.
function startReinforcement(load) {
  if (!fieldMotion() || !load || load.path.length < 2) return;
  const carrier = dispatchModel('soldiers', load.side, { regiments: load.order.n });
  columns.get(carrier).load = load;
  carrier.position.copy(provinceWorldPos(load.order.from));
  scene.add(carrier);
}

function updateColumns(dt) {
  for (const [carrier, march] of columns) {
    if (!carrier.visible) continue;
    const { column, side, load } = march;
    column.visible = fieldMotion();
    if (!column.visible) continue;
    march.age += dt;
    if (load) {
      const path = load.path;
      const progress = easeInOutCubic(Math.min(1, march.age / 1.08)) * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(progress));
      const p = rails.getTrackPoint?.(path[i], path[i + 1], progress - i);
      if (p) {
        const dx = p.x - carrier.position.x;
        const dz = p.z - carrier.position.z;
        if (Math.hypot(dx, dz) > 0.001) carrier.rotation.y = Math.atan2(-dz, dx);
        carrier.position.copy(p);
      }
    }
    column.userData.update?.(dt, march.age);
    march.beat -= dt;
    if (march.beat <= 0) {
      march.beat += 0.29;
      vfx.spawnMarchDust?.(carrier.position, { side });
      audio.playMarchCadence?.();
    }
  }
}

function fallbackScaffold() {
  const root = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xe0ad65, transparent: true, opacity: 0.78, depthWrite: false });
  for (const z of [-0.64, 0.64]) {
    for (const sign of [-1, 1]) {
      fieldBox(root, wood, 0.085, 1.22, 0.085, sign * 0.87, 0.61, z);
      fieldBox(root, wood, 1.97, 0.061, 0.062, 0, 0.59, z, sign * 0.49);
    }
    fieldBox(root, wood, 1.98, 0.088, 0.14, 0, 1.13, z);
  }
  for (const x of [-0.87, 0.87]) fieldBox(root, wood, 0.12, 0.08, 1.38, x, 1.19, 0);
  return root;
}

const BUILD_SLOTS = { fortify: 'structureFort', works: 'structureWorks', loop: 'structureLoop', spur: null };
const fordEdge = edges.find((edge) => edge.frozenOpen);
function buildSite(order, side) {
  if (order.type === 'spur') return crossingWorldPos(fordEdge.from, fordEdge.to, true);
  return terrainMinis[order.to ?? CAPITAL_ID[side]].position.clone();
}

function scaffold(kind, side, pos, opts) {
  const frame = minis.createScaffoldBlueprint?.(kind, side, opts) ?? fallbackScaffold();
  frame.position.copy(pos);
  scene.add(frame);
  return frame;
}

function removeBlueprint(order) {
  const frame = blueprints.get(order);
  if (frame) disposeFieldMini(frame);
  blueprints.delete(order);
}

function syncBlueprints() {
  for (const order of blueprints.keys()) if (!draftOrders.includes(order)) removeBlueprint(order);
  if (screenMode !== 'playing') return;
  for (const order of draftOrders) {
    if (!Object.hasOwn(BUILD_SLOTS, order.type) || blueprints.has(order)) continue;
    const isCapital = (order.to ?? CAPITAL_ID.west) === CAPITAL_ID.west;
    blueprints.set(order, scaffold(order.type, 'west', buildSite(order, 'west'), { isCapital }));
  }
}

function revealBuild(order, side) {
  const kind = order.type;
  const pos = buildSite(order, side);
  audio.playBuildHammer?.(kind);
  // The railway owns the trestle. Only animate the carpenters' frame there.
  const slot = BUILD_SLOTS[kind];
  const structure = slot && terrainMinis[order.to ?? CAPITAL_ID[side]].userData[slot];
  if (structure) structure.visible = true;
  if (!fieldMotion()) return removeBlueprint(order);
  vfx.spawnBuildBurst?.(pos, kind);
  // Hand the queued West frame to the crew. East gets its first frame at arrival.
  const isCapital = (order.to ?? CAPITAL_ID[side]) === CAPITAL_ID[side];
  const frame = blueprints.get(order) ?? scaffold(kind, side, pos, { isCapital });
  blueprints.delete(order);
  const build = { frame, structure, pos, side, age: 0, height: frame.scale.y, baseY: structure?.position.y };
  builds.add(build);
  frame.scale.y *= 0.04;
  if (structure) structure.position.y -= 0.85;
}

function finishBuild(build) {
  const { frame, structure, baseY } = build;
  disposeFieldMini(frame);
  if (structure) structure.position.y = baseY;
  builds.delete(build);
}

function plantFlag(id, side) {
  const flag = soldierMinis[id]?.userData?.mainFlag?.root;
  if (!flag || !fieldMotion()) {
    audio.playFlagPlant?.();
    return;
  }
  plants.add({ flag, side, age: 0, baseY: flag.position.y, scale: flag.scale.clone() });
  flag.position.y += 0.86;
  flag.scale.multiplyScalar(1.8);
}

function finishPlant(plant) {
  plant.flag.position.y = plant.baseY;
  plant.flag.scale.copy(plant.scale);
  plants.delete(plant);
}

function updateField(dt) {
  if (fieldMotion()) {
    for (const frame of blueprints.values()) frame.userData.update?.(dt);
  }
  for (const build of builds) {
    const { frame, structure, baseY, height, pos, side } = build;
    build.age += dt;
    frame.userData.update?.(dt);
    const u = Math.min(1, build.age / 0.65);
    const rise = 1 - (1 - u) ** 3;
    frame.scale.y = height * (0.04 + 0.96 * rise) * (1 - THREE.MathUtils.smoothstep(u, 0.72, 1));
    if (structure) structure.position.y = baseY - 0.85 * (1 - rise);
    if (u >= 1) {
      vfx.spawnMarchDust?.(pos, { side, count: 4 });
      finishBuild(build);
    }
  }
  for (const plant of plants) {
    const { flag, side, baseY, scale, age } = plant;
    plant.age += dt;
    const drop = Math.min(1, plant.age / 0.12);
    const settle = THREE.MathUtils.clamp((plant.age - 0.12) / 0.27, 0, 1);
    flag.position.y = baseY + 0.86 * (1 - drop * drop) + 0.065 * Math.sin(settle * Math.PI * 2) * (1 - settle);
    flag.scale.copy(scale).multiplyScalar(1.8 - 0.8 * THREE.MathUtils.smoothstep(settle, 0, 1));
    if (age < 0.12 && plant.age >= 0.12) {
      audio.playFlagPlant?.();
      const foot = flag.getWorldPosition(new THREE.Vector3());
      foot.y = 0.12;
      vfx.spawnMarchDust?.(foot, { side, count: 6 });
    }
    if (settle >= 1) finishPlant(plant);
  }
}

function clearField() {
  for (const carrier of columns.keys()) carrier.userData.dispose();
  for (const order of blueprints.keys()) removeBlueprint(order);
  for (const build of builds) finishBuild(build);
  for (const plant of plants) finishPlant(plant);
}

function clearTurnTimers() {
  for (const id of turnTimers) clearTimeout(id);
  turnTimers.clear();
}

function cancelAllDispatchTransients({ snapSwoop = true } = {}) {
  endCinematic({ render: false });
  clearField();
  // W10: the Dispatch swoop snaps home on Skip / New Match / Title; a natural dawn glides back up instead
  if (snapSwoop) snapCameraToDefault();
  else releaseBattleSwoop();
  clearTurnTimers();
  hitStopRemaining = 0;
  camState.recoil = 0;
  dispatchTimeScale = 1.0;
  pendingFinishTurn = null;
  skippingDispatch = false;
  camState.zoomPunchActive = false;
  camState.zoomPunchAge = 0;
  camState.targetZoom = 1.0;
  camState.userPanned = false;
  camState.target.copy(DEFAULT_CAM_TARGET);
  camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
  camState.shake = 0;
  blastState.active = false;
  blastLight.intensity = 0;
  vfx.clearTransients?.();
  for (const p of provinces) {
    soldierMinis[p.id]?.userData?.resetCombatMotion?.();
    terrainMinis[p.id]?.userData?.resetCombatMotion?.();
  }
  ui?.spawnWorldCallout?.(null);
  ui?.triggerScreenPulse?.(null);
  ui?.showBattleSlip?.(null);
}

/** W7-A: every radial vignette / strobe pulse goes through here — none under reduced motion. */
function screenPulse(tone) {
  ui?.triggerScreenPulse?.(prefersReducedMotion() ? null : tone);
}

/**
 * W7-A live reduced-motion switch (boot + matchMedia `change`). On: kill camera punch, shake,
 * recoil, hit-stop, blast-light spikes, vignette pulse and deck kick immediately, and tell the VFX
 * director to stop particle flashes. Off: normal motion returns on the next beat (no residue).
 * Destinations, losses, Battle Slip and recap are untouched either way.
 */
function applyReducedMotion(flag) {
  reducedMotionActive = Boolean(flag);
  vfx.setReducedMotion?.(reducedMotionActive);
  if (reducedMotionActive) {
    // W8-A: cancel any live intro sweep / season stinger (snap home, clear the beat card)
    endCinematic();
    // G1: a live overture ends in 0 ms (no dissolve) and lands on the Title
    finishOverture({ dissolve: false });
    hitStopRemaining = 0;
    camState.shake = 0;
    camState.recoil = 0;
    // W10: zero pitch dip under reduced motion
    if (resolving || chase.blend > 0 || camState.swoop > 0) snapCameraToDefault();
    for (const build of builds) finishBuild(build);
    for (const plant of plants) finishPlant(plant);
    for (const { column } of columns.values()) column.visible = false;
    if (camState.zoomPunchActive) {
      camState.zoomPunchActive = false;
      camState.targetZoom = 1.0;
      if (!camState.userPanned) camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
    }
    dispatchTimeScale = 1.0;
    if (blastState.active) blastState.peak = Math.min(blastState.peak, REDUCED_MOTION_LIGHT_PEAK);
    ui?.triggerScreenPulse?.(null);
    // ui gates the deck kick on the same media query: a call while reduced clears any live kick
    ui?.triggerDeckRecoil?.();
    // W10: a live film vignette closes in 0 ms; this dawn's static stinger / beat card still follows
    cancelVignette({ resume: true });
  }
  return reducedMotionActive;
}

function projectToScreen(worldVec) {
  const rect = rootEl.getBoundingClientRect();
  const rw = Math.max(1, rect.width || window.innerWidth);
  const rh = Math.max(1, rect.height || window.innerHeight);
  projVec.set(
    worldVec.x ?? worldVec[0] ?? 0,
    worldVec.y !== undefined ? worldVec.y : 0.45,
    worldVec.z ?? worldVec[1] ?? 0,
  ).project(camera);
  return {
    x: (projVec.x * 0.5 + 0.5) * rw,
    y: (-projVec.y * 0.5 + 0.5) * rh,
  };
}

function crossingWorldPos(fromId, toId, isIntercept = false) {
  if (isIntercept && fromId && toId) {
    const railMid = rails.getEdgeMidpoint?.(fromId, toId);
    if (railMid) {
      return railMid.isVector3
        ? railMid.clone()
        : new THREE.Vector3(railMid.x ?? railMid[0] ?? 0, railMid.y ?? 0.32, railMid.z ?? railMid[1] ?? 0);
    }
    const seam = sharedSeamMidpoint(fromId, toId);
    if (seam) return new THREE.Vector3(seam[0], 0.32, seam[1]);
  }
  return provinceWorldPos(toId || fromId || 'island', 0.32);
}

const ZOOM_PUNCH_PEAK = 0.26;
const ZOOM_PUNCH_DUR = 1.85;
const ZOOM_PUNCH_SNAP = 0.10;
const HIT_STOP_SECONDS = 0.068;
const HIT_STOP_SCALE = 0.05;
const RECOIL_PEAK = 0.70;
const RECOIL_DECAY = 2.6;

function triggerZoomPunch(focusWorldPos) {
  if (!fieldMotion() || chase.reset || !focusWorldPos) return;
  camState.zoomPunchActive = true;
  camState.zoomPunchAge = 0;
  camState.zoomPunchDur = ZOOM_PUNCH_DUR;
  camState.zoomPunchFocus.set(
    THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.x, focusWorldPos.x, 0.4),
    DEFAULT_CAM_TARGET.y,
    THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.z, focusWorldPos.z, 0.4),
  );
}

/**
 * W10: begin the low-angle Dispatch swoop toward the clash / bridge corridor. Strictly visual: refused under
 * reduced motion (P1: camera stays locked at DEFAULT_CAM_OFFSET) and while a QA freeze-frame is held.
 */
function beginBattleSwoop(focusWorldPos) {
  if (!fieldMotion()) return false;
  camState.swoopTarget = 1;
  if (focusWorldPos) {
    camState.swoopFocus.set(
      THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.x, focusWorldPos.x, SWOOP_DRIFT),
      DEFAULT_CAM_TARGET.y,
      THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.z, focusWorldPos.z, SWOOP_DRIFT),
    );
  } else {
    camState.swoopFocus.copy(DEFAULT_CAM_TARGET);
  }
  return true;
}

/** Rise smoothly at dawn or snap home on R, Skip, screen exit and reduced motion. */
function releaseBattleSwoop({ snap = false } = {}) {
  camState.swoopTarget = 0;
  chase.pose = null;
  chase.beat = 0;
  chase.braking = false;
  chase.rumble = 0;
  if (snap) {
    chase.blend = 0;
    chase.focus.copy(DEFAULT_CAM_TARGET);
    camState.swoop = 0;
    camState.swoopFocus.copy(DEFAULT_CAM_TARGET);
  }
}

// ---------------------------------------------------------------------------
// W8-A cinematic director
// ---------------------------------------------------------------------------
const cineTmp = new THREE.Vector3();

function easeInOutCubic(u) {
  const x = THREE.MathUtils.clamp(u, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Cubic ease-in-out between camera keys; writes target into `out`, returns zoom. */
function sampleCineKeys(keys, t, out) {
  if (t <= keys[0].t) {
    out.copy(keys[0].target);
    return keys[0].zoom;
  }
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (t <= b.t) {
      const u = easeInOutCubic((t - a.t) / Math.max(1e-4, b.t - a.t));
      out.lerpVectors(a.target, b.target, u);
      return THREE.MathUtils.lerp(a.zoom, b.zoom, u);
    }
  }
  const last = keys[keys.length - 1];
  out.copy(last.target);
  return last.zoom;
}

/** Hard snap to the canonical tabletop framing (camera matrices updated now, so a same-gesture pick is exact). */
function snapCameraToDefault() {
  camState.zoomPunchActive = false;
  camState.userPanned = false;
  camState.target.copy(DEFAULT_CAM_TARGET);
  camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
  camState.zoom = 1.0;
  camState.targetZoom = 1.0;
  camState.shake = 0;
  camState.recoil = 0;
  releaseBattleSwoop({ snap: true });
  camera.zoom = 1.0;
  camera.updateProjectionMatrix();
  camera.position.copy(DEFAULT_CAM_TARGET).add(DEFAULT_CAM_OFFSET);
  camera.lookAt(DEFAULT_CAM_TARGET);
  camera.updateMatrixWorld(true);
}

/** End or cancel any live cinematic: snap camera home (if it moved), clear the beat card, optionally re-render. */
function endCinematic({ render = true } = {}) {
  if (!cine.kind) return false;
  const movedCamera = Boolean(cine.keys);
  cine.kind = null;
  cine.age = 0;
  cine.dur = 0;
  cine.keys = null;
  cine.beats = [];
  introActive = false;
  stingerActive = false;
  if (movedCamera) snapCameraToDefault();
  ui?.showCinematicBeat?.(null);
  if (render && ui) renderUI();
  return true;
}

function fireDueCineBeats() {
  for (const b of cine.beats) {
    if (b.fired || cine.age < b.t) continue;
    b.fired = true;
    try {
      b.fn();
    } catch {
      // Presentation-only beat: never let a VFX/UI hiccup break the director.
    }
    if (!cine.kind) return;
  }
}

function startCinematic(kind, { dur, keys = null, beats = [] }) {
  endCinematic({ render: false });
  cine.kind = kind;
  cine.age = 0;
  cine.dur = dur;
  cine.keys = keys;
  cine.beats = beats.map((b) => ({ ...b, fired: false }));
  cine.startedAt = performance.now();
  introActive = kind === 'intro';
  stingerActive = kind === 'frost' || kind === 'freeze';
  if (keys) {
    releaseBattleSwoop({ snap: true });
    camState.zoomPunchActive = false;
    camState.userPanned = false;
    camState.shake = 0;
    camState.recoil = 0;
  }
  fireDueCineBeats();
}

function updateCinematic(dt) {
  if (!cine.kind) return;
  if (cine.keys && prefersReducedMotion()) {
    endCinematic();
    return;
  }
  cine.age += dt;
  fireDueCineBeats();
  if (!cine.kind) return;
  if (cine.age >= cine.dur) {
    endCinematic();
    return;
  }
  if (cine.keys) {
    const z = sampleCineKeys(cine.keys, cine.age, cineTmp);
    camState.target.copy(cineTmp);
    camState.desiredTarget.copy(cineTmp);
    camState.zoom = z;
    camState.targetZoom = z;
  }
}

/** Public skip: cancels the opening sweep or a season stinger instantly. */
function skipIntro() {
  return endCinematic();
}

const OPENING_BEAT_BUDA = {
  kicker: 'AUTUMN 1887 · DANUBE VALLEY',
  title: 'BUDA HOLDS THREE WARM LAMPS',
  detail: 'Two scarce trains must feed the city and hold the river.',
  tone: 'opening',
  skippable: true,
};
const OPENING_BEAT_THREAT = {
  kicker: 'EASTERN TELEGRAPH INTERCEPTED',
  title: 'FREE PORT UNDER THREAT',
  detail: 'Lead train sighted — second order sealed until Dispatch.',
  tone: 'war',
  skippable: true,
};
const FROST_BEAT = {
  kicker: 'TURN 4 · FIRST FROST',
  title: 'THE DANUBE COOLS',
  detail: 'Winter is closing in on both banks.',
  tone: 'frost',
  skippable: true,
};
const FREEZE_BEAT = {
  kicker: 'TURN 8 · DEEP FREEZE',
  title: 'HARBOR LOCKED · NORTHERN FORD OPEN',
  detail: 'Trade freezes shut. Armies can cross the northern ice.',
  tone: 'freeze',
  skippable: true,
};

const WALNUT_HALF_W = BOARD_WIDTH * 0.5 + 0.12; // outer walnut rim half-width (matches computeCameraFit)
/**
 * W10 horizontal framing balance for the opening sweep / overture: a beat may only lean a small fraction of the
 * spare width toward its subject, so the walnut frame reads evenly on both flanks (no dark void past the west
 * rim, no cropped east rim / eastern depot) at any viewport aspect.
 */
function centeredSweepX(leanX, zoom) {
  const halfVis = (camState.viewW * 0.5) / Math.max(0.5, zoom);
  // Whole frame already visible: stay near dead-centre so the dark margins match; cropped: lean <= 40% of the crop.
  const lim = halfVis >= WALNUT_HALF_W ? 0.25 : Math.min(0.6, Math.max(0.25, (WALNUT_HALF_W - halfVis) * 0.4));
  return THREE.MathUtils.clamp(leanX, -lim, lim);
}

/**
 * ~3.8 s opening valley sweep (title start only). Reduced motion: never starts (0 ms, no glide).
 * Beat 1 Buda hearth → Beat 2 Free Port / Soroksár threat → Beat 3 pull back to the command table.
 */
function startOpeningSweep() {
  if (prefersReducedMotion()) return false;
  const y = DEFAULT_CAM_TARGET.y;
  const buda = provinceWorldPos(CAPITAL_ID.west, 0.3);
  const port = provinceWorldPos('port', 0.3);
  const soroksar = provinceWorldPos('eWorks', 0.3);
  // Strict leak boundary: only East's PUBLIC lead train may be shown here.
  const lead = publicRival?.publicOrders?.[0] || null;
  const leadOriginId = lead?.from && PROVINCE_BY_ID[lead.from] ? lead.from : CAPITAL_ID.east;
  // W10: beats lean only slightly toward Buda / the Free Port (centeredSweepX) so the walnut-framed valley sits
  // luxuriously centered — no dark void past the west rim, east rim + eastern depot kept in frame.
  const beat1StartX = centeredSweepX((buda.x + 10.6) * 0.3, 1.13);
  const beat1PeakX = centeredSweepX((buda.x + 9.8) * 0.3, 1.16);
  const beat2X = centeredSweepX((port.x + soroksar.x) * 0.5 * 0.2, 1.28);
  const keys = [
    { t: 0, target: new THREE.Vector3(beat1StartX, y, buda.z + 0.1), zoom: 1.13 },
    { t: 1.35, target: new THREE.Vector3(beat1PeakX, y, buda.z + 0.35), zoom: 1.16 },
    { t: 2.7, target: new THREE.Vector3(beat2X, y, (port.z + soroksar.z) * 0.5 - 3.6), zoom: 1.28 },
    { t: 3.8, target: DEFAULT_CAM_TARGET.clone(), zoom: 1.0 },
  ];
  startCinematic('intro', {
    dur: 3.8,
    keys,
    beats: [
      {
        t: 0,
        fn: () => {
          // Warm brass motif (audio.playTurnStart) already sounds on the same frame in startNewMatch.
          vfx.spawnBreadGlow?.(new THREE.Vector3(buda.x, 0.3, buda.z - 0.85));
          ui?.showCinematicBeat?.(OPENING_BEAT_BUDA);
        },
      },
      {
        t: 1.35,
        fn: () => {
          audio.playLever?.(0);
          audio.playClick?.();
          const lp = provinceWorldPos(leadOriginId, 0.18);
          vfx.spawnCylinderSteam?.(new THREE.Vector3(lp.x + 0.9, 0.18, lp.z), Math.PI);
          ui?.showCinematicBeat?.(OPENING_BEAT_THREAT);
          // W8.5: brass sounder stamps the intercepted wire; East's distant iron-works horn rides the steam vent
          audio.playTelegraphClick?.(0.95);
          if (!audio.isMuted?.()) audio.playWhistle?.('east');
        },
      },
    ],
  });
  return true;
}

/* ===================================================================== */
/* G1 First-Visit Pre-Landing 1887 Overture (7.2 s, plays over the live Danube diorama BEFORE the Title)  */
/* Pure presentation: never touches state, rivalPlan, publicRival, scars or the rules clock. While active */
/* screenMode stays 'title' (so no badges / pins / HUD), and the Title card is hidden by ui.setOverture.  */
/* ===================================================================== */
const OVERTURE_SEEN_KEY = 'bi_overture_seen_v1';
const OVERTURE_DUR = 7.2;
const OVERTURE_DISSOLVE = 0.45;
const OVERTURE_INPUT_GUARD_MS = 250;
const OVERTURE_CLICK_SWALLOW_MS = 450;
const OVERTURE_BEAT_1 = {
  kicker: 'AUTUMN 1887 · DANUBE VALLEY',
  title: 'TWO EMPIRES. ONE RIVER.',
  detail: 'Only two trains leave the yard at dawn.',
};
const OVERTURE_BEAT_2 = {
  kicker: 'WAR VS. WINTER',
  title: 'EVERY SHELL STEALS BREAD',
  detail: 'Feed Buda’s ovens — or arm the front against an unseen rival.',
};
const OVERTURE_CREST = { crest: true, kicker: 'THE DANUBE CRISIS, 1887' };
const overture = {
  active: false,
  age: 0,
  keys: null,
  beats: [],
  startedAt: 0,
  swallowClickUntil: 0,
  pitch: 0,
  dissolving: false,
};
// Title-screen idle drift eases back in after the overture instead of popping (canvas is visible under the dissolve).
let titleDriftGain = 1;

function overtureQuery() {
  try {
    return new URLSearchParams(window.location?.search || '');
  } catch {
    return null;
  }
}

function hasSeenOverture() {
  try {
    return window.localStorage?.getItem(OVERTURE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markOvertureSeen() {
  try {
    window.localStorage?.setItem(OVERTURE_SEEN_KEY, '1');
  } catch {
    // Private browsing / sandboxed storage: the overture simply may replay next visit.
  }
}

/** Cubic ease between overture keys; writes target into `out`, returns { zoom, pitch }. */
function sampleOvertureKeys(keys, t, out) {
  if (t <= keys[0].t) {
    out.copy(keys[0].target);
    return { zoom: keys[0].zoom, pitch: keys[0].pitch };
  }
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (t <= b.t) {
      const u = easeInOutCubic((t - a.t) / Math.max(1e-4, b.t - a.t));
      out.lerpVectors(a.target, b.target, u);
      return { zoom: THREE.MathUtils.lerp(a.zoom, b.zoom, u), pitch: THREE.MathUtils.lerp(a.pitch, b.pitch, u) };
    }
  }
  const last = keys[keys.length - 1];
  out.copy(last.target);
  return { zoom: last.zoom, pitch: last.pitch };
}

/**
 * Start (or restart) the overture. Refused on reduced motion (P1: 0 ms, no glide) and outside the Title screen.
 * Beat 1 (0–2.4 s) low glide past dusk Buda's bakery lamps → Beat 2 (2.4–5.0 s) Free Port & the iron truss
 * bridge → Beat 3 (5.0–7.2 s) pull-back to the whole valley + crest, 0.45 s cross-dissolve into the Title.
 */
function playOverture() {
  if (prefersReducedMotion() || screenMode !== 'title') return false;
  ui?.closeTrailer?.();
  endCinematic({ render: false });
  const y = DEFAULT_CAM_TARGET.y;
  const buda = provinceWorldPos(CAPITAL_ID.west, 0.3);
  const port = provinceWorldPos('port', 0.3);
  const island = provinceWorldPos('island', 0.3);
  // W10: same centered framing as the opening sweep (small lean toward the subject, walnut rims balanced).
  const b1StartX = centeredSweepX((buda.x + 10.6) * 0.3, 1.15);
  const b1EndX = centeredSweepX((buda.x + 9.6) * 0.3, 1.18);
  const b2X = centeredSweepX((island.x + port.x) * 0.5, 1.2);
  const b2Z = THREE.MathUtils.clamp((island.z + port.z) * 0.5 - 0.4, -5.5, 5.5);
  // G2: Beats 1–2 pull back ~5–6% and sit a touch north (Beat 1 a touch east) so Komárom and the top-row towns
  // clear the letterbox bar without widening the dark margin past the walnut frame.
  overture.keys = [
    { t: 0, target: new THREE.Vector3(b1StartX, y, buda.z - 0.75), zoom: 1.15, pitch: 1 },
    { t: 2.4, target: new THREE.Vector3(b1EndX, y, buda.z - 0.4), zoom: 1.18, pitch: 0.85 },
    { t: 5.0, target: new THREE.Vector3(b2X, y, b2Z - 0.65), zoom: 1.2, pitch: 0.45 },
    { t: 6.6, target: DEFAULT_CAM_TARGET.clone(), zoom: 1.0, pitch: 0 },
    { t: OVERTURE_DUR, target: DEFAULT_CAM_TARGET.clone(), zoom: 1.0, pitch: 0 },
  ];
  overture.beats = [
    {
      t: 0,
      fn: () => {
        budaFlareTimer = 1.6;
        vfx.spawnBreadGlow?.(new THREE.Vector3(buda.x, 0.3, buda.z - 0.85));
        ui?.setOverture?.({ phase: 'play', beat: OVERTURE_BEAT_1 });
      },
    },
    {
      t: 2.4,
      fn: () => {
        ui?.setOverture?.({ phase: 'play', beat: OVERTURE_BEAT_2 });
        const steamAt = new THREE.Vector3(port.x - 0.7, 0.2, port.z - 2.4);
        vfx.spawnCylinderSteam?.(steamAt, Math.PI * 0.5);
        flashBlastLight(new THREE.Vector3(port.x - 0.4, 0.35, port.z - 2.0), 2.4, 0.55);
        if (!audio.isMuted?.()) audio.playTelegraphClick?.(0.75);
      },
    },
    { t: 5.0, fn: () => ui?.setOverture?.({ phase: 'play', beat: OVERTURE_CREST }) },
    {
      t: OVERTURE_DUR - OVERTURE_DISSOLVE,
      fn: () => {
        overture.dissolving = true;
        ui?.setOverture?.({ phase: 'dissolve' });
      },
    },
  ].map((b) => ({ ...b, fired: false }));
  overture.active = true;
  overture.age = 0;
  overture.dissolving = false;
  overture.startedAt = performance.now();
  camState.zoomPunchActive = false;
  camState.userPanned = false;
  camState.shake = 0;
  camState.recoil = 0;
  titleDriftGain = 0;
  updateOverture(0);
  return true;
}

/**
 * End the overture (natural end or skip): camera home to DEFAULT_CAM_TARGET @ zoom 1.0, Title restored,
 * seen-flag written. `dissolve` cross-fades the Title in (0.45 s) and stays interactive the whole time.
 */
function finishOverture({ dissolve = true, focusStart = false } = {}) {
  if (!overture.active) return false;
  overture.active = false;
  overture.age = 0;
  overture.keys = null;
  overture.beats = [];
  overture.pitch = 0;
  overture.dissolving = false;
  markOvertureSeen();
  snapCameraToDefault();
  ui?.setOverture?.({ phase: 'off', dissolve: dissolve && !prefersReducedMotion(), focusStart });
  if (ui) renderUI();
  return true;
}

function skipOverture(opts = {}) {
  return finishOverture({ dissolve: true, ...opts });
}

function updateOverture(dt) {
  if (!overture.active) return;
  if (prefersReducedMotion()) {
    finishOverture({ dissolve: false });
    return;
  }
  // First live frame may carry boot / shader-compile time: never let it eat into Beat 1
  overture.age += overture.age === 0 ? Math.min(dt, 1 / 30) : dt;
  for (const b of overture.beats) {
    if (b.fired || overture.age < b.t) continue;
    b.fired = true;
    try {
      b.fn();
    } catch {
      // Presentation-only beat: never let a VFX/UI hiccup strand the overture.
    }
    if (!overture.active) return;
  }
  if (overture.age >= OVERTURE_DUR) {
    finishOverture({ dissolve: false });
    return;
  }
  const s = sampleOvertureKeys(overture.keys, overture.age, cineTmp);
  camState.target.copy(cineTmp);
  camState.desiredTarget.copy(cineTmp);
  camState.zoom = s.zoom;
  camState.targetZoom = s.zoom;
  overture.pitch = s.pitch;
}

/** Any click / Space / Enter / Escape / key skips instantly; the skipping gesture is consumed (never starts a match). */
function onOvertureSkipInput(e) {
  if (!overture.active) {
    if (e.type === 'click' && performance.now() < overture.swallowClickUntil) {
      overture.swallowClickUntil = 0;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    return;
  }
  if (e.type === 'keydown') {
    if (e.repeat || e.metaKey || e.ctrlKey || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn'].includes(e.key)) return;
  }
  // Consume the input either way so a skip keystroke never reaches the Title's Enter/Space-to-start.
  e.preventDefault();
  e.stopImmediatePropagation();
  if (performance.now() - overture.startedAt < OVERTURE_INPUT_GUARD_MS) return;
  if (e.type === 'pointerdown') overture.swallowClickUntil = performance.now() + OVERTURE_CLICK_SWALLOW_MS;
  skipOverture({ focusStart: e.type === 'keydown' });
}

// G1 Watch Trailer theater: hush music + ambience while the reel plays, then restore exactly. audio.setMuted()
// persists its flag, so the raw saved preference is snapshotted and written back untouched (P2 mute persistence).
const MUTE_PREF_KEY = 'bread-and-iron.muted'; // mirrors audio.js STORAGE_KEY (read/restore only)
let trailerHush = null;

function readRawPref(key) {
  try {
    return window.localStorage?.getItem(key) ?? null;
  } catch {
    return undefined;
  }
}

function restoreRawPref(key, raw) {
  if (raw === undefined) return;
  try {
    if (raw === null) window.localStorage?.removeItem(key);
    else window.localStorage?.setItem(key, raw);
  } catch {
    // Storage unavailable: nothing was persisted either.
  }
}

function setTrailerAudio(open) {
  if (open) {
    if (trailerHush) return;
    const rawPref = readRawPref(MUTE_PREF_KEY);
    trailerHush = {
      muted: audio.isMuted?.() ?? false,
      ambience: audio.getAmbienceState?.()?.active ?? false,
      rawPref,
    };
    audio.setAmbienceActive?.(false);
    if (!trailerHush.muted) {
      audio.setMuted?.(true);
      restoreRawPref(MUTE_PREF_KEY, rawPref);
    }
  } else {
    if (!trailerHush) return;
    const hush = trailerHush;
    trailerHush = null;
    if (!hush.muted) {
      audio.setMuted?.(false);
      restoreRawPref(MUTE_PREF_KEY, hush.rawPref);
    }
    if (hush.ambience) audio.setAmbienceActive?.(true);
  }
  if (ui) renderUI();
}

/** First visit only (bi_overture_seen_v1), ?overture=1 forces, ?skipOverture=1 / reduced motion bypass in 0 ms. */
function maybeStartBootOverture() {
  const q = overtureQuery();
  if (prefersReducedMotion() || q?.get('skipOverture') === '1') return false;
  if (q?.get('overture') !== '1' && hasSeenOverture()) return false;
  return playOverture();
}

/**
 * Turn-4 First Frost / Turn-8 Deep Freeze stinger, once per season per match, only after the turn has settled.
 * Reduced motion: stinger audio + static beat card only — zero camera glide, zero shake, no spark burst.
 */
function maybeStartSeasonStinger(prevSeasonId, nextSeasonId) {
  if (state.winner || screenMode !== 'playing' || resolving) return false;
  const id = nextSeasonId;
  if ((id !== 'frost' && id !== 'freeze') || prevSeasonId === id) return false;
  if (seasonStingersPlayed.has(id)) return false;
  seasonStingersPlayed.add(id);
  audio.playSeasonStinger?.(id);
  const reduced = prefersReducedMotion();
  if (id === 'frost') {
    startCinematic('frost', { dur: 2.4, beats: [{ t: 0, fn: () => ui?.showCinematicBeat?.(FROST_BEAT) }] });
    return true;
  }
  const harborBoom = provinceWorldPos('port', 0.3);
  harborBoom.z -= 0.6;
  const ford = crossingWorldPos('wNorth', 'eNorth', true);
  const y = DEFAULT_CAM_TARGET.y;
  const keys = reduced
    ? null
    : [
        { t: 0, target: DEFAULT_CAM_TARGET.clone(), zoom: 1.0 },
        {
          t: 0.7,
          target: new THREE.Vector3(
            THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.x, harborBoom.x, 0.45),
            y,
            THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.z, harborBoom.z, 0.4),
          ),
          zoom: 1.22,
        },
        {
          t: 1.3,
          target: new THREE.Vector3(
            THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.x, ford.x, 0.3),
            y,
            THREE.MathUtils.lerp(DEFAULT_CAM_TARGET.z, ford.z, 0.3),
          ),
          zoom: 1.16,
        },
        { t: 2.0, target: DEFAULT_CAM_TARGET.clone(), zoom: 1.0 },
      ];
  const beats = [{ t: 0, fn: () => ui?.showCinematicBeat?.(FREEZE_BEAT) }];
  if (!reduced) {
    // Cold-ice spark burst at the harbor boom, synced to the stinger's ice crack (~0.47 s)
    beats.push({ t: 0.47, fn: () => vfx.spawnClash?.(harborBoom) });
  }
  // Camera returns smoothly to DEFAULT_CAM_TARGET by 2.0 s; brass beat card lingers 0.8 s cleanly on the resting winter board.
  startCinematic('freeze', { dur: 2.8, keys, beats });
  return true;
}

const CONSEQUENCE_BEATS = {
  hunger: {
    dur: 3.4,
    card: {
      kicker: 'BUDA AT DUSK · LAMPS DIM',
      title: 'COLD OVENS ALONG THE RIVER',
      detail: 'Unfed families draw curtains — fewer recruits answer dawn.',
      tone: 'war',
      skippable: true,
    },
  },
  cut: {
    dur: 3.4,
    card: {
      kicker: 'RAIL LINE SEVERED',
      title: 'POCKET CUT OFF BEHIND STEEL',
      detail: 'Isolated garrisons lose supply until the rail is retaken.',
      tone: 'war',
      skippable: true,
    },
  },
  blackout: {
    dur: 3.6,
    card: {
      kicker: 'BUDA IN DARKNESS · 0/5 LAMPS',
      title: 'NOT A SINGLE BAKERY LIT',
      detail: 'Feed the capital or fight with a broken home front.',
      tone: 'war',
      skippable: true,
    },
  },
  turn7: {
    dur: 3.4,
    card: {
      kicker: 'TURN 7 · LAST AUTUMN TRADE',
      title: 'DEEP FREEZE NEXT DAWN',
      detail: 'Free Port locks shut and the Northern Ford ice opens in 1 turn.',
      tone: 'frost',
      skippable: true,
    },
  },
  turn10: {
    dur: 3.4,
    card: {
      kicker: 'TURN 10 · WINTER 1887',
      title: 'FINAL TWO TRAINS OF THE WAR',
      detail: 'Armistice at dusk. Every lamp, province, and supper counts.',
      tone: 'opening',
      skippable: true,
    },
  },
};

/**
 * W8-A2 / W8.2: once-per-match consequence & Turn-7/Turn-10 anticipation beats, strictly after a turn has settled
 * (same on the Skip path), never alongside a season stinger, never after a winner. Static card only — zero camera
 * keys, so reduced motion is honoured by construction. Any click / key / dispatch / selection cancels instantly.
 */
function maybeStartConsequenceBeat({ turn = state.turn, moraleBefore, moraleAfter, fedWest, newlyCutCount, hungerSighPlayed, cutSnapPlayed }) {
  if (state.winner || screenMode !== 'playing' || resolving || cine.kind) return false;
  const before = Number(moraleBefore);
  const after = Number(moraleAfter);
  const nextTurn = Number(turn ?? state.turn);
  const dropped = Number.isFinite(before) && Number.isFinite(after) && after < before;
  const queue = [];
  if (dropped && after <= 0 && !consequenceBeatsPlayed.has('blackout')) {
    queue.push('blackout');
    // Total blackout subsumes the first-dimming beat.
    consequenceBeatsPlayed.add('hunger');
  } else if (dropped && !fedWest && after <= 2 && !consequenceBeatsPlayed.has('hunger')) {
    queue.push('hunger');
  }
  if (newlyCutCount > 0 && !consequenceBeatsPlayed.has('cut')) queue.push('cut');
  if (nextTurn === 7 && !consequenceBeatsPlayed.has('turn7')) queue.push('turn7');
  if (nextTurn === 10 && !consequenceBeatsPlayed.has('turn10')) queue.push('turn10');
  if (!queue.length) return false;

  let t = 0;
  const beats = [];
  for (const id of queue) {
    consequenceBeatsPlayed.add(id);
    const def = CONSEQUENCE_BEATS[id];
    beats.push({
      t,
      fn: () => {
        ui?.showCinematicBeat?.(def.card);
        audio.playTelegraphClick?.(0.85);
        if (id === 'cut') {
          if (!cutSnapPlayed) audio.playRailSnap?.();
        } else if (id === 'hunger' || id === 'blackout') {
          if (!hungerSighPlayed) {
            audio.playLampChange?.(false);
            audio.playHungerSigh?.(after);
          }
        }
      },
    });
    t += def.dur;
  }
  startCinematic(`consequence:${queue.join('+')}`, { dur: t, keys: null, beats });
  return true;
}

/** W10: which once-per-match film vignette (if any) belongs to this settled dawn. */
function pickDawnVignette({ enteringFreeze = false, unfedDrop = false, hadCombat = false } = {}) {
  if (enteringFreeze && !vignettesPlayed.has('winter')) return 'winter';
  if (unfedDrop && !vignettesPlayed.has('ovens')) return 'ovens';
  if (hadCombat && !vignettesPlayed.has('bridge')) return 'bridge';
  return null;
}

function vignettesAllowed() {
  if (prefersReducedMotion() || qaPaused || qaPauseArmedDelayMs !== null || qaPauseAtSlipTimer) return false;
  if (overtureQuery()?.get('vignettes') === '0') return false;
  return typeof ui?.showVignette === 'function';
}

function runVignetteThen(then) {
  if (typeof then !== 'function') return;
  try {
    then();
  } catch {
    // Presentation-only continuation: never let a beat hiccup strand the dawn.
  }
}

/** ui onDone (natural end, click / Space / Escape skip, missing video): resume the dawn exactly once. */
function completeVignette(seq) {
  if (!vignetteLive || vignetteLive.seq !== seq) return;
  const { then } = vignetteLive;
  vignetteLive = null;
  vignetteClosedAt = performance.now();
  runVignetteThen(then);
}

/**
 * Open one film vignette (once per match). Returns false — and the caller continues the dawn itself — when
 * reduced motion, a QA freeze, ?vignettes=0, an unmounted ui.showVignette or a refused plate says no.
 */
function playVignette(id, then = null) {
  const def = VIGNETTES[id];
  if (!def || vignettesPlayed.has(id) || vignetteLive || !vignettesAllowed()) return false;
  if (state.winner || screenMode !== 'playing' || resolving) return false;
  const seq = ++vignetteSeq;
  vignetteLive = { seq, id, then: null };
  let shown = false;
  try {
    shown = Boolean(ui?.showVignette?.({ ...def, onDone: () => completeVignette(seq) }));
  } catch {
    shown = false;
  }
  if (!shown) {
    if (vignetteLive?.seq === seq) vignetteLive = null;
    return false;
  }
  vignettesPlayed.add(id);
  audio.playVignetteCue?.(def.tone);
  if (vignetteLive?.seq === seq) vignetteLive.then = then;
  else runVignetteThen(then); // plate closed synchronously (e.g. video refused): continue the dawn now
  return true;
}

/**
 * Close the plate from main (Skip / New Match / Title / submit / P1 toggle). The pending continuation is dropped
 * unless `resume` (live reduced-motion toggle: the static stinger / beat card still belongs to this dawn).
 */
function cancelVignette({ resume = false } = {}) {
  vignetteSeq += 1;
  const live = vignetteLive;
  vignetteLive = null;
  if (live) vignetteClosedAt = performance.now();
  ui?.clearVignette?.();
  if (live && resume) runVignetteThen(live.then);
  return Boolean(live);
}

/** Player skip (Space / Escape / Enter / QA hook): close the plate and continue the dawn exactly once. */
function skipVignette() {
  const live = vignetteLive;
  const wasOpen = Boolean(live) || Boolean(ui?.isVignetteOpen?.());
  ui?.clearVignette?.();
  if (live) completeVignette(live.seq);
  return wasOpen;
}

/** Capture phase, registered first: no key ever reaches the war table behind (or just after) the cinema plate. */
function onVignetteKeyGuard(e) {
  const open = Boolean(vignetteLive) || Boolean(ui?.isVignetteOpen?.());
  if (!open && performance.now() - vignetteClosedAt >= VIGNETTE_KEY_GUARD_MS) return;
  if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn'].includes(e.key)) return;
  if (open && !e.repeat && (e.key === 'Escape' || e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter')) skipVignette();
  e.preventDefault();
  e.stopImmediatePropagation();
}

function onCinematicSkipInput(e) {
  if (!cine.kind) return;
  if (e.type === 'keydown') {
    if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
  }
  const badge = (e.type === 'pointerdown' || e.type === 'click')
    ? e.target?.closest?.('.pbadge[data-id]')
    : null;
  // Clicking a province badge mid-sweep or mid-stinger both cancels the camera sweep cleanly
  // AND selects that province immediately (guarding the trailing click against double-toggle for 200 ms),
  // so snapping the camera out from under the pointer never swallows the player's first badge click.
  if (badge && (introActive || stingerActive)) {
    const hitProvId = badge.dataset.id;
    endCinematic({ render: false });
    if (hitProvId && PROVINCE_BY_ID[hitProvId]) {
      selectProvince(hitProvId);
      cineBadgeGuardId = hitProvId;
      cineBadgeGuardUntil = performance.now() + CINE_BADGE_CLICK_GUARD_MS;
    } else if (ui) {
      renderUI();
    }
    return;
  }
  // The same gesture that started a cinematic (e.g. the click after a Skip pointerup) must not cancel it.
  if (performance.now() - cine.startedAt < CINE_INPUT_GUARD_MS) return;
  // Never preventDefault / stopPropagation: the player's click or key proceeds to its province or button.
  endCinematic();
}

/**
 * Group simultaneous rows at the same target/crossing into encounters and pick
 * the single highest-priority decisive clash:
 *   1. Capital attacked/captured
 *   2. Outcome changed by East's sealed order(s)
 *   3. Player-contested route (including tied races & holds!)
 *   4. Any other battle
 */
function pickDecisiveEncounter(turnReceipt, publicPreviewState) {
  const battles = Array.isArray(turnReceipt?.battles) ? turnReceipt.battles : [];
  if (!battles.length) return null;

  const publicBattles = publicPreviewState?.history?.at?.(-1)?.battles || [];
  const pubByKey = new Map(publicBattles.map((b) => [`${b.side}:${b.from}>${b.to}`, b]));

  const groups = new Map();
  for (const b of battles) {
    const key = encounterKeyOf(b);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  }

  let best = null;
  let bestScore = -1;
  for (const rows of groups.values()) {
    const primary = rows.find((r) => r.side === 'west') || rows[0];
    const involvesCapital = rows.some((r) => r.to === CAPITAL_ID.west || r.to === CAPITAL_ID.east);
    const involvesPlayer = rows.some((r) => r.side === 'west' || prevState?.provinces?.[r.to]?.owner === 'west');
    const changedVsPublic = rows.some((r) => {
      const pb = pubByKey.get(`${r.side}:${r.from}>${r.to}`);
      if (!pb) return r.side === 'east';
      return pb.result !== r.result || pb.ownerAfter !== r.ownerAfter || pb.attackerLoss !== r.attackerLoss;
    });
    const isCapture = rows.some((r) => r.result === 'capture');
    const isRaceTie = rows.length >= 2 && rows.every((r) => r.kind === 'race' && r.result !== 'capture');
    let score = 0;
    if (involvesCapital) score += 1000;
    if (changedVsPublic) score += 400;
    if (involvesPlayer) score += 200;
    if (isCapture) score += 60;
    if (isRaceTie) score += 45;
    score += primary.A + (primary.barrage || 0) * 10;

    if (score > bestScore) {
      bestScore = score;
      best = { rows, primary, changedVsPublic, key: encounterKeyOf(primary) };
    }
  }
  return best;
}

const SLIP_MIN_HOLD_MS = 1400;

function sideWord(side) {
  return side === 'west' ? 'West' : side === 'east' ? 'East' : 'Guard';
}

/**
 * Structured ink slip for the selected decisive encounter (W5-B renders it).
 * { title, outcome, detail, tone, ms, kind, counts, summary, note, encounterKey }
 * kind ∈ race-capture | race-tie | race-fail | intercept-capture | intercept-surrender | intercept-hold |
 *        capture | surrender | hold
 */
function buildEncounterSlip(encounter) {
  if (!encounter || !encounter.rows?.length) return null;
  const { rows, primary } = encounter;
  const place = (PROVINCE_BY_ID[primary.to]?.name || primary.to).toUpperCase();
  const wRow = rows.find((r) => r.side === 'west');
  const eRow = rows.find((r) => r.side === 'east');
  const base = { ms: 2100, encounterKey: encounter.key || encounterKeyOf(primary), fallback: 'ribbon' };
  const lossPhrase = (w, e) => (w === e
    ? `Each side lost ${numWord(w)}.`
    : `West lost ${numWord(w)}, East ${numWord(e)}.`);
  const returnPhrase = (w, e) => {
    if (!w && !e) return '';
    if (w === e) return ` ${capFirst(numWord(w))} returned to each bank.`;
    return ` ${capFirst(numWord(w))} returned west, ${numWord(e)} east.`;
  };

  // Race on a neutral prize (both banks entered the same target)
  if (wRow && eRow && wRow.kind === 'race' && eRow.kind === 'race') {
    const counts = {
      west: wRow.A, guard: wRow.D, east: eRow.A,
      westLost: wRow.attackerLoss, eastLost: eRow.attackerLoss,
      westReturned: wRow.returned, eastReturned: eRow.returned,
      surrendered: (wRow.surrendered || 0) + (eRow.surrendered || 0),
    };
    const summary = `West ${wRow.A} · Guard ${wRow.D} · East ${eRow.A}`;
    const winnerRow = wRow.result === 'capture' ? wRow : eRow.result === 'capture' ? eRow : null;
    if (winnerRow) {
      const loser = winnerRow === wRow ? eRow : wRow;
      const note = `${sideWord(winnerRow.side)} takes it with ${numWord(winnerRow.occupiers)} left. ${sideWord(loser.side)} lost ${numWord(loser.attackerLoss)}${loser.returned ? `, ${numWord(loser.returned)} returned` : ''}.`;
      return { ...base, kind: 'race-capture', title: `${place} · ${sideTitle(winnerRow.side)} TAKES IT`, outcome: `${sideTitle(winnerRow.side)} WINS THE RACE`, detail: `${summary} · ${note}`, summary, note, counts, tone: winnerRow.side };
    }
    const tie = wRow.A === eRow.A;
    const note = tie
      ? `Tied at ${wRow.A}–${eRow.A}. ${lossPhrase(wRow.attackerLoss, eRow.attackerLoss)}${returnPhrase(wRow.returned, eRow.returned)}`
      : `West ${wRow.A} and East ${eRow.A} both failed against the guard. ${lossPhrase(wRow.attackerLoss, eRow.attackerLoss)}${returnPhrase(wRow.returned, eRow.returned)}`;
    return { ...base, kind: tie ? 'race-tie' : 'race-fail', title: `${place} · GUARD HOLDS`, outcome: tie ? 'TIED RACE' : 'BOTH ASSAULTS FAIL', detail: `${summary} · ${note.trim()}`, summary, note: note.trim(), counts, tone: 'neutral' };
  }

  // Head-on intercept on a shared border: defence plus opposing attack
  const iRow = rows.find((r) => r.kind === 'intercept') || (primary.kind === 'intercept' ? primary : null);
  if (iRow) {
    const w = wRow || (iRow.side === 'west' ? iRow : null);
    const e = eRow || (iRow.side === 'east' ? iRow : null);
    const counts = {
      west: w?.A ?? null, east: e?.A ?? null, westDefence: e?.D ?? null, eastDefence: w?.D ?? null,
      westLost: w?.attackerLoss ?? 0, eastLost: e?.attackerLoss ?? 0,
      westReturned: w?.returned ?? 0, eastReturned: e?.returned ?? 0,
      surrendered: (w?.surrendered || 0) + (e?.surrendered || 0),
    };
    const summary = `West ${counts.west ?? '—'} v East ${counts.east ?? '—'} on the line`;
    const winnerRow = rows.find((r) => r.result === 'capture');
    if (winnerRow) {
      const wPlace = (PROVINCE_BY_ID[winnerRow.to]?.name || winnerRow.to).toUpperCase();
      const note = `${sideWord(winnerRow.side)} ${winnerRow.A} beat defence ${winnerRow.D} plus ${winnerRow.opposingA ?? 0}; ${numWord(winnerRow.occupiers)} occupy.`;
      return { ...base, kind: 'intercept-capture', title: `${wPlace} · ${sideTitle(winnerRow.side)} BREAKS THROUGH`, outcome: 'BREAKTHROUGH', detail: `${summary} · ${note}`, summary, note, counts, tone: winnerRow.side };
    }
    const surrRow = rows.find((r) => (r.surrendered || 0) > 0);
    if (surrRow) {
      const note = `${sideWord(surrRow.side)} column broke: ${numWord(surrRow.surrendered)} surrendered.`;
      return { ...base, kind: 'intercept-surrender', title: `${place} · ${sideTitle(surrRow.side)} COLUMN SURRENDERS`, outcome: 'SURRENDER ON THE LINE', detail: `${summary} · ${note}`, summary, note, counts, tone: surrRow.side === 'west' ? 'east' : 'west' };
    }
    const note = `${lossPhrase(counts.westLost, counts.eastLost)}${returnPhrase(counts.westReturned, counts.eastReturned)}`.trim();
    return { ...base, kind: 'intercept-hold', title: `${place} · COLUMNS INTERCEPT · LINE HOLDS`, outcome: 'CLASH ON THE LINE', detail: `${summary} · ${note}`, summary, note, counts, tone: 'neutral' };
  }

  // Single battle (capture, surrender or hold)
  const b = primary;
  const defender = b.ownerAfter && b.result !== 'capture' ? sideWord(b.ownerAfter) : 'Guard';
  const summary = `${sideWord(b.side)} ${b.A} · ${defender} ${b.D}`;
  const counts = {
    [b.side]: b.A, defence: b.D, attackerLost: b.attackerLoss, defenderLost: b.defenderLoss || 0,
    returned: b.returned || 0, surrendered: b.surrendered || 0, occupiers: b.occupiers || 0,
  };
  if (b.result === 'capture') {
    const note = `${sideWord(b.side)} takes it ${b.A}–${b.D} with ${numWord(b.occupiers)} left.`;
    return { ...base, kind: 'capture', title: `${place} · ${sideTitle(b.side)} TAKES IT`, outcome: 'CAPTURED', detail: `${summary} · ${note}`, summary, note, counts, tone: b.side };
  }
  const holder = sideTitle(b.ownerAfter);
  if ((b.surrendered || 0) > 0) {
    const note = `${sideWord(b.side)} lost ${numWord(b.attackerLoss)}; ${numWord(b.surrendered)} surrendered.`;
    return { ...base, kind: 'surrender', title: `${place} · ${holder} HOLDS`, outcome: 'COLUMN SURRENDERS', detail: `${summary} · ${note}`, summary, note, counts, tone: b.ownerAfter || 'neutral', ms: 2000 };
  }
  const note = `${sideWord(b.side)} lost ${numWord(b.attackerLoss)}.${b.returned ? ` ${capFirst(numWord(b.returned))} returned.` : ''}`;
  return { ...base, kind: 'hold', title: `${place} · ${holder} HOLDS`, outcome: b.ownerAfter ? 'GARRISON HOLDS' : 'GUARD HOLDS', detail: `${summary} · ${note}`, summary, note, counts, tone: b.ownerAfter || 'neutral', ms: 2000 };
}

/**
 * Name the sealed East order that genuinely changed a fight, proven by comparing the actual
 * receipt against the public-lead forecast. Returns { order, text, battleTo } or null.
 */
function findRevealedChange(nextSt, submittedEast, publicOrders, publicNext) {
  const pubCount = Array.isArray(publicOrders) ? publicOrders.length : 0;
  if (!Array.isArray(submittedEast) || submittedEast.length <= pubCount || !publicNext) return null;
  const sealedTail = submittedEast.slice(pubCount);
  const actual = nextSt.history?.at?.(-1);
  const pub = publicNext.history?.at?.(-1);
  if (!actual || !pub) return null;
  const relates = (o, id) => o && (o.to === id || o.from === id);
  for (const bt of actual.battles || []) {
    const pb = (pub.battles || []).find((x) => x.side === bt.side && x.index === bt.index && x.to === bt.to);
    const changed = !pb || pb.result !== bt.result || pb.ownerAfter !== bt.ownerAfter || pb.attackerLoss !== bt.attackerLoss;
    if (!changed) continue;
    const culprit = sealedTail.find((o) => relates(o, bt.to) || relates(o, bt.from));
    if (!culprit) continue;
    const where = PROVINCE_BY_ID[bt.to]?.name || bt.to;
    return { order: culprit, battleTo: bt.to, text: `East revealed ${describeOrderBrief(culprit, 'east')} — it changed ${where}.` };
  }
  return null;
}

function buildRevealedNote(prevSt, nextSt, submittedEast, publicOrders, publicNext) {
  const pubCount = Array.isArray(publicOrders) ? publicOrders.length : 0;
  if (!Array.isArray(submittedEast) || submittedEast.length <= pubCount) return '';
  const sealedTail = submittedEast.slice(pubCount);
  if (!sealedTail.length) return '';

  const actualReceipt = nextSt.history?.at?.(-1);
  const pubReceipt = publicNext?.history?.at?.(-1);
  if (!actualReceipt || !pubReceipt) return '';

  // W5-A: name the exact sealed order that changed a combat outcome (proven against the public forecast)
  const proven = findRevealedChange(nextSt, submittedEast, publicOrders, publicNext);
  if (proven) return proven.text;

  // Did a sealed order change any province owner?
  for (const p of provinces) {
    if (nextSt.provinces[p.id]?.owner !== publicNext.provinces[p.id]?.owner) {
      const leadSealed = sealedTail.find((o) => o.to === p.id || o.from === p.id);
      if (leadSealed) return `East revealed ${describeOrderBrief(leadSealed, 'east')} — it shifted ${p.name}.`;
    }
  }
  const sealedBread = sealedTail.find((o) => o.type === 'bread');
  if (sealedBread) {
    return `East's sealed Bread lit ${PROVINCE_BY_ID[CAPITAL_ID.east]?.name || 'Szolnok'}.`;
  }
  return `East revealed ${sealedTail.map((o) => describeOrderBrief(o, 'east')).join(', ')}.`;
}

function startNewMatch({ nextSeed, nextDoctrine } = {}) {
  // W8-A: the opening sweep plays only for a fresh campaign launched from the Title screen
  const fromTitle = screenMode === 'title';
  // G1: START THE CRISIS (or any start path) clears a live overture and any open trailer reel instantly
  finishOverture({ dissolve: false });
  ui?.closeTrailer?.();
  resolutionToken += 1;
  resetQaPause();
  if (gazetteTimer) {
    clearTimeout(gazetteTimer);
    gazetteTimer = null;
  }
  cancelAllDispatchTransients();
  audio.unlock?.();
  if (typeof nextSeed === 'number' && Number.isFinite(nextSeed)) seed = nextSeed >>> 0;
  if (nextDoctrine) doctrine = nextDoctrine;
  state = createGame(seed);
  prevState = null;
  draftOrders = [];
  revealedOrders = null;
  revealedNote = '';
  selectedId = null;
  targetId = null;
  hoverOrder = null;
  lastTurnEvents = [];
  dispatchDismissed = false;
  resolving = false;
  rails.setResolving?.(false);
  helpOpen = false;
  rails.skip?.();
  rails.previewRoute?.(null);
  vfx.clear?.();
  land.clearScars?.();
  barrageCraterSeq = 0;
  seasonStingersPlayed.clear();
  consequenceBeatsPlayed.clear();
  // W10 P4: every fresh match / rematch / replay gets all three film vignettes again
  cancelVignette();
  vignettesPlayed.clear();
  // W8-A2: hush any distant ice groan from the last campaign; the bed glides back to the autumn river
  audio.setAmbienceActive?.(true);
  commitRivalPlanForTurn();
  screenMode = 'playing';
  ui.setScreen('playing');
  if (fromTitle) startOpeningSweep();
  recomputeDerived();
  syncWorldFromState();
  renderUI();

  // Start beat: low steam whistle breath + bright Buda headlamp flare if unmuted
  audio.playTurnStart?.();
  if (!audio.isMuted?.()) {
    audio.playWhistle?.('west');
  }
  budaFlareTimer = 1.6;
  const budaStart = provinceWorldPos(CAPITAL_ID.west, 0.35);
  flashBlastLight(new THREE.Vector3(budaStart.x - 1.2, 0.6, budaStart.z + 0.2), 3.6, 0.65);
  vfx.spawnCylinderSteam?.(new THREE.Vector3(budaStart.x - 2.2, 0.2, budaStart.z), 0);
}

function submitTurn(ordersOverride = null) {
  if (screenMode !== 'playing' || resolving || state.winner) return;
  endCinematic({ render: false });
  cancelVignette();
  audio.unlock?.();
  const submittedWest = Array.isArray(ordersOverride) ? [...ordersOverride] : [...draftOrders];
  const submittedEast = rivalPlan?.orders ? [...rivalPlan.orders] : [];
  const publicEastOrders = publicRival?.publicOrders ? [...publicRival.publicOrders] : [];

  const check = previewTurn(state, submittedWest, submittedEast);
  if (!check.ok) {
    audio.playError?.();
    ui.showToast(check.reason || 'Dispatch could not resolve.', 'warn');
    return;
  }

  const publicCheck = previewTurn(state, submittedWest, publicEastOrders);
  const nextState = check.next;
  const turnReceipt = nextState.history[nextState.history.length - 1];
  const token = ++resolutionToken;
  let settled = false;

  const prevSupply = getSupplyStatus(state);
  const prevSeason = getSeason(state.turn);
  const nextSeason = getSeason(nextState.turn);
  const computedRevealNote = buildRevealedNote(
    state,
    nextState,
    submittedEast,
    publicEastOrders,
    publicCheck.ok ? publicCheck.next : null,
  );

  const decisiveEncounter = pickDecisiveEncounter(turnReceipt, publicCheck.ok ? publicCheck.next : null);
  const decisiveSlip = buildEncounterSlip(decisiveEncounter);

  // Determine newly cut provinces (encirclement moments!)
  const newlyCut = [];
  for (const side of ['west', 'east']) {
    const duskCut = turnReceipt?.dusk?.[side]?.cut || [];
    const openedSupplied = prevSupply?.[side]?.supplied || [];
    for (const id of duskCut) {
      if (openedSupplied.includes(id)) newlyCut.push({ side, id });
    }
  }

  prevState = state;
  resolving = true;
  chase.reset = false;
  chase.contact = false;
  rails.setResolving?.(true);
  skippingDispatch = false;
  const turnNo = state.turn;
  // Previous nights' scars age one step before tonight's fight lands (ember → soot → old soot)
  land.advanceScarTurn?.();
  const revealedChange = findRevealedChange(nextState, submittedEast, publicEastOrders, publicCheck.ok ? publicCheck.next : null);
  if (decisiveSlip && revealedChange && decisiveEncounter?.rows?.some((r) => r.to === revealedChange.battleTo)) {
    decisiveSlip.revealed = revealedChange.text;
    decisiveSlip.detail = `${decisiveSlip.detail} · ${revealedChange.text}`;
  }
  const battleCount = Array.isArray(turnReceipt?.battles) ? turnReceipt.battles.length : 0;
  const hasCombat = battleCount > 0;
  // Stretch contested combat dispatch to ~3.6–4.0s so explosions, zoom-punch, battle slip, and punch-stamps breathe cleanly (still instant on Skip).
  dispatchTimeScale = !hasCombat || prefersReducedMotion() ? 1.0 : (battleCount >= 3 ? 0.9 : 0.78);
  const minCombatHoldMs = hasCombat && !prefersReducedMotion() ? 3750 : 0;
  if (hasCombat) vfx.beginBattleWind?.();
  const dispatchStartMs = performance.now();
  // Unseal rival plan strictly at Dispatch / confirmed Pass!
  revealedOrders = [...submittedEast];
  revealedNote = computedRevealNote;
  selectedId = null;
  targetId = null;
  hoverOrder = null;
  camState.userPanned = false;
  camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
  clearCapitalPreviewMorale();
  rails.previewRoute?.(null);
  rails.setThreatArc?.(null);
  if (typeof rails.stage === 'function') {
    rails.stage([], null, []);
  } else {
    rails.setStaging?.([], []);
  }
  syncWorldFromState({ hideDeparting: true, submittedWest, submittedEast });
  renderUI();
  // W10: low-angle cinematic swoop down into the valley as the trains roll toward a fight (orders already
  // unsealed above; visual only, refused under reduced motion / QA freeze, snapped home by Skip)
  if (hasCombat) {
    const swoopAt = decisiveEncounter?.primary;
    beginBattleSwoop(swoopAt ? crossingWorldPos(swoopAt.from, swoopAt.to, swoopAt.kind === 'intercept') : null);
  }

  // 0.0s Throttle Slam: regulator + steam hiss + whistle + bottom-deck recoil + bilateral cylinder jets!
  const westDeparting = submittedWest.some((o) => o.type !== 'requisition');
  const eastDeparting = submittedEast.some((o) => o.type !== 'requisition');
  // W8-A: crisp brass telegraph punch the instant West commits DISPATCH TRAINS (audio only; never blocks Skip)
  if (submittedWest.length > 0) {
    audio.playBreech?.(0.02);
    if (!westDeparting && !eastDeparting && !prefersReducedMotion()) ui.triggerDeckRecoil?.('dispatch');
  }
  if (westDeparting || eastDeparting) {
    audio.playThrottle?.();
    // W8.5 dual-faction dispatch whistles: West's brass chime, then East's iron horn +220 ms behind
    // (tracked turn timer → cleared by Skip / New Match / Title via clearTurnTimers)
    if (westDeparting && !audio.isMuted?.()) audio.playWhistle?.('west');
    if (eastDeparting) {
      const playEastWhistle = () => {
        if (settled || token !== resolutionToken || skippingDispatch || audio.isMuted?.()) return;
        audio.playWhistle?.('east');
      };
      if (westDeparting) scheduleTurnTimeout(playEastWhistle, 220, token);
      else playEastWhistle();
    }
    audio.playChug?.(2.55);
    if (!prefersReducedMotion()) {
      ui.triggerDeckRecoil?.('dispatch');
      camState.shake = Math.max(camState.shake, 0.14);
    }
    if (westDeparting) {
      const wp = provinceWorldPos(CAPITAL_ID.west, 0.16);
      vfx.spawnCylinderSteam?.(new THREE.Vector3(wp.x - 1.8, 0.16, wp.z), 0);
      if (submittedWest.some((o) => o.type === 'assault')) {
        vfx.spawnEmbers?.(new THREE.Vector3(wp.x - 1.2, 0.36, wp.z), 12);
      }
    }
    if (eastDeparting) {
      const ep = provinceWorldPos(CAPITAL_ID.east, 0.16);
      vfx.spawnCylinderSteam?.(new THREE.Vector3(ep.x + 1.8, 0.16, ep.z), Math.PI);
      if (submittedEast.some((o) => o.type === 'assault')) {
        vfx.spawnEmbers?.(new THREE.Vector3(ep.x + 1.2, 0.36, ep.z), 12);
      }
    }
  }

  // Index battles by side:index so each combat beat fires rich visceral FX cleanly once
  const battleByKey = new Map();
  for (const b of turnReceipt?.battles || []) {
    battleByKey.set(`${b.side}:${b.index}`, b);
  }
  // W5-A: ONE fight owns the camera — only the selected encounter's rows drive punch, hit-stop, recoil and slip
  const decisiveKeys = new Set((decisiveEncounter?.rows || []).map((r) => `${r.side}:${r.index}`));
  const isDecisive = (b) => Boolean(b && decisiveKeys.has(`${b.side}:${b.index}`));
  const salvoLaunched = new Set();
  const contactTriggered = new Set();
  // W7-A: the bright fireball (and its light swell) is keyed ONCE per encounter — when both
  // batteries hit the same clash the second salvo spends on earth, debris and smoke only.
  const fireballEncounters = new Set();
  // W7-A: scars are created strictly in the settlement receipt's stable encounter order, so
  // Skip-derived and full-play scars land in identical pool slots (slot-dependent rotation).
  const scarOrder = [];
  {
    const seenScar = new Set();
    for (const rb of turnReceipt?.battles || []) {
      if (!(rb.barrage > 0)) continue;
      const k = encounterKeyOf(rb);
      if (seenScar.has(k)) continue;
      seenScar.add(k);
      scarOrder.push({ key: k, battle: rb });
    }
  }
  const scarLanded = new Set();
  let scarCursor = 0;
  const landEncounterScar = (b) => {
    const k = encounterKeyOf(b);
    if (!k) return;
    scarLanded.add(k);
    // Flush every encounter whose blast has landed, never skipping ahead of an earlier one
    while (scarCursor < scarOrder.length && scarLanded.has(scarOrder[scarCursor].key)) {
      addEncounterScar(turnNo, scarOrder[scarCursor].battle);
      scarCursor += 1;
    }
  };
  let artilleryCount = 0;
  let zoomPunched = false;
  let decisiveHitDone = false;
  let slipAttempted = false;
  let slipShown = false;
  let cutsTriggered = false;
  const breadBellRung = { west: false, east: false };
  let hungerSighPlayed = false;

  const triggerDecisiveFocus = () => {
    if (!decisiveEncounter || settled || token !== resolutionToken || zoomPunched) return;
    zoomPunched = true;
    const p = decisiveEncounter.primary;
    const focus = crossingWorldPos(p.from, p.to, p.kind === 'intercept');
    triggerZoomPunch(focus);
  };

  const triggerDecisiveSlip = () => {
    if (!decisiveSlip || slipAttempted || settled || token !== resolutionToken) return;
    slipAttempted = true;
    // Hold legibly ≥ 1.4 s, stretched with the slowed combat clock and the QA time scale
    const clockScale = Math.max(0.2, qaDispatchTimeScale * Math.min(1, dispatchTimeScale || 1));
    const scaledMs = Math.min(6000, Math.round(Math.max(SLIP_MIN_HOLD_MS, decisiveSlip.ms || 2100) / clockScale));
    // W7-A: anchor the slip to the fight (projected impact Y) and hand UI the bridge rects to avoid
    let anchorY;
    let bridgeRects = [];
    try {
      const p = decisiveEncounter?.primary;
      if (p) {
        const cp = crossingWorldPos(p.from, p.to, p.kind === 'intercept');
        anchorY = projectToScreen(new THREE.Vector3(cp.x, 0.65, cp.z)).y;
      }
      const rect = rootEl.getBoundingClientRect();
      const rw = Math.max(1, rect.width || window.innerWidth);
      const rh = Math.max(1, rect.height || window.innerHeight);
      bridgeRects = rails.getBridgeScreenRects?.(camera, rw, rh) || [];
    } catch {
      bridgeRects = [];
    }
    const slipPayload = { ...decisiveSlip, ms: scaledMs, bridgeRects };
    if (Number.isFinite(anchorY)) slipPayload.anchorY = anchorY;
    const result = ui.showBattleSlip?.(slipPayload);
    slipShown = Boolean(result);
    // W8.5: East's unmasked sealed train lands like a telegraph intercept (public reveal text only)
    if (decisiveSlip.revealed) audio.playTelegraphClick?.(0.65);
    if (window.__BREAD_AND_IRON__) window.__BREAD_AND_IRON__.__lastSlip = { shown: slipShown, kind: decisiveSlip.kind, at: performance.now() };
    if (slipShown) armQaPauseAfterSlip();
  };

  const decisiveImpactPunch = (fromPos, toPos) => {
    if (decisiveHitDone) return;
    decisiveHitDone = true;
    chase.contact = true;
    triggerDecisiveFocus();
    if (prefersReducedMotion()) return;
    hitStopRemaining = HIT_STOP_SECONDS;
    camState.recoil = RECOIL_PEAK;
    camState.recoilDirX = toPos.x - fromPos.x;
    camState.recoilDirZ = toPos.z - fromPos.z;
  };

  const triggerBattleContact = (b) => {
    if (!b || settled || token !== resolutionToken) return;
    const key = `${b.side}:${b.index}`;
    if (contactTriggered.has(key)) return;
    contactTriggered.add(key);
    const decisive = isDecisive(b);

    const fromPos = provinceWorldPos(b.from, 0.25);
    const toPos = provinceWorldPos(b.to, 0.25);
    const clashPos = crossingWorldPos(b.from, b.to, b.kind === 'intercept');
    const dx = toPos.x - fromPos.x;
    const dz = toPos.z - fromPos.z;

    // Physical bayonet lunge on attacking & defending stands
    soldierMinis[b.from]?.userData?.lungeToward?.(dx, dz);
    soldierMinis[b.to]?.userData?.lungeToward?.(-dx, -dz);
    if (fieldMotion()) {
      const near = clashPos.clone().lerp(fromPos, 0.24);
      const far = b.kind === 'intercept' ? clashPos.clone().lerp(toPos, 0.24) : soldierMinis[b.to].position.clone();
      near.y = far.y = 0.51;
      vfx.spawnRifleBurst?.(near, far);
    }

    if (!b.barrage) {
      // March: rifle smoke and bayonets only — never heavy shellfire
      vfx.spawnVolley?.(fromPos, toPos);
      vfx.spawnClash?.(clashPos);
      audio.playVolley?.();
      audio.playClash?.();
      if (decisive) decisiveImpactPunch(fromPos, toPos);
      else if (!prefersReducedMotion()) {
        camState.shake = Math.max(camState.shake, 0.12);
        camState.shakeDirX = dx;
        camState.shakeDirZ = dz;
      }
    } else {
      vfx.spawnClash?.(clashPos);
      audio.playClash?.();
    }

    // Tin casualty kicks + inked loss punch-stamps pushed cleanly outward/upward clear of colliding trains
    const outDir = Math.abs(dx) > 0.25 ? -Math.sign(dx) : 0;
    if (b.attackerLoss > 0) {
      soldierMinis[b.from]?.userData?.kickCasualties?.(b.attackerLoss);
      const sp = projectToScreen(new THREE.Vector3(fromPos.x, 0.55, fromPos.z + SCAR_STAND_OFFSET_Z));
      ui.spawnWorldCallout?.(sp.x + outDir * 24, sp.y - 54, `-${b.attackerLoss} ${b.attackerLoss === 1 ? 'MAN' : 'MEN'}`, 'loss');
    }
    if (b.defenderLoss > 0) {
      soldierMinis[b.to]?.userData?.kickCasualties?.(b.defenderLoss);
      const sp = projectToScreen(new THREE.Vector3(toPos.x, 0.55, toPos.z + SCAR_STAND_OFFSET_Z));
      ui.spawnWorldCallout?.(sp.x, sp.y - 58, `-${b.defenderLoss} ${b.defenderLoss === 1 ? 'MAN' : 'MEN'}`, 'loss');
    } else if (b.result !== 'capture' && !decisive) {
      // Decisive holds are told by the slip — no duplicate HELD stamp underneath it
      const sp = projectToScreen(new THREE.Vector3(clashPos.x, 0.55, clashPos.z));
      ui.spawnWorldCallout?.(sp.x, sp.y - 12, 'HELD!', 'neutral');
    }

    if (decisive) triggerDecisiveSlip();
  };

  const launchAssaultSalvo = (b) => {
    if (!b || !b.barrage || settled || token !== resolutionToken) return;
    const key = `${b.side}:${b.index}`;
    if (salvoLaunched.has(key)) return;
    salvoLaunched.add(key);

    const decisive = isDecisive(b);
    // W6-A: the assaulting locomotive is held physically ON the attack bridge (~48% across from → to)
    // and fires the barrage from there: bright firebox/headlamp flare + muzzle flash at the loco.
    const enginePos = rails.getAssaultEnginePos?.(b.side, b.index);
    const fromPos = enginePos
      ? new THREE.Vector3(enginePos.x, Math.max(ASSAULT_LOCO_FIRE_Y, (enginePos.y || 0) + 0.3), enginePos.z)
      : provinceWorldPos(b.from, 0.3);
    const crossing = crossingWorldPos(b.from, b.to, b.kind === 'intercept');
    const waterside = isWatersideBlast(b.to, b.kind);
    const encounterKey = encounterKeyOf(b);
    audio.playShellWhistle?.();
    flashBlastLight(fromPos, enginePos ? ASSAULT_LOCO_FLARE_PEAK : 5.2, enginePos ? ASSAULT_LOCO_FLARE_DUR : 0.14);
    if (enginePos) vfx.spawnEmbers?.(fromPos, 6);

    vfx.spawnArtillerySalvo?.(fromPos, crossing, (impactPos, info = {}) => {
      if (settled || token !== resolutionToken) return;
      if (decisive) {
        // 60–75 ms hit-stop + one directional recoil + zoom crest — first decisive impact only
        decisiveImpactPunch(fromPos, crossing);
        screenPulse('impact');
      } else if (!prefersReducedMotion()) {
        camState.shake = Math.max(camState.shake, 0.16);
        camState.shakeDirX = crossing.x - fromPos.x;
        camState.shakeDirZ = crossing.z - fromPos.z;
      }
      const firstFireball = !fireballEncounters.has(encounterKey);
      fireballEncounters.add(encounterKey);
      // W5.1-A: blastLight lingers (peak 4.6) so the fire paints river water, trusses and SMS Maros.
      // W7-A: keyed once per encounter — the second battery never re-spikes the light.
      if (firstFireball) flashBlastLight(impactPos, IMPACT_LIGHT_PEAK, IMPACT_LIGHT_DURATION);
      if (artilleryCount < 3) {
        artilleryCount += 1;
        audio.playArtillery?.();
      }
      vfx.spawnImpact?.(impactPos, true, {
        dirX: info.dirX,
        dirZ: info.dirZ,
        water: waterside,
        isInWater: isInWaterPredicate,
        fireball: firstFireball,
      });
      landEncounterScar(b);
      if (!decisive) {
        const sp = projectToScreen(new THREE.Vector3(impactPos.x, 0.65, impactPos.z));
        const barrageVal = b.barrage || ACTIVE_CONFIG?.combat?.assaultBarrage || 2;
        ui.spawnWorldCallout?.(sp.x, sp.y - 26, `BARRAGE +${barrageVal}!`, 'assault');
      }
      triggerBattleContact(b);
    });
  };

  const triggerEncirclementBeats = () => {
    if (cutsTriggered || !newlyCut.length || settled || token !== resolutionToken) return;
    cutsTriggered = true;
    for (const { id } of newlyCut) {
      const cutPos = provinceWorldPos(id, 0.22);
      land.pulseSupplyCut?.(id);
      const neighbor = (NEIGHBORS[id] || []).find((nb) => nextState.provinces[nb]?.owner !== nextState.provinces[id]?.owner)
        || NEIGHBORS[id]?.[0];
      if (neighbor) rails.pulseCutEdge?.(id, neighbor);
      vfx.spawnRailSnap?.(cutPos);
      audio.playRailSnap?.();
      const sp = projectToScreen(new THREE.Vector3(cutPos.x, 0.55, cutPos.z));
      ui.spawnWorldCallout?.(sp.x, sp.y - 20, 'ENCIRCLED!', 'cut');
    }
  };

  // NOTE: no early zoom timer — the punch is spent strictly on the decisive encounter's actual contact.

  const finishTurn = () => {
    if (settled || token !== resolutionToken) return;
    settled = true;
    pendingFinishTurn = null;
    const settledBySkip = skippingDispatch;
    cancelAllDispatchTransients({ snapSwoop: settledBySkip });
    // Derive any missing barrage scars once from the exact settlement receipt (Skip-safe)
    deriveMissingScars(turnNo, turnReceipt);
    state = nextState;
    lastTurnEvents = state.events ? [...state.events] : [];
    dispatchDismissed = false;
    draftOrders = [];
    resolving = false;
    rails.setResolving?.(false);
    revealedOrders = null;
    commitRivalPlanForTurn();
    recomputeDerived();
    syncWorldFromState();

    // Trigger warm dawn production pulse on connected producing sites.
    if (!state.winner) {
      for (const p of provinces) {
        if (hasPositiveIncome(getProvinceIncome(state, p.id))) {
          terrainMinis[p.id]?.userData?.pulseProduction?.();
        }
      }
      if (prevSeason?.id !== 'freeze' && nextSeason?.id === 'freeze') {
        screenPulse('freeze');
      }
    }

    renderUI();

    if (state.winner) {
      audio.playVictory?.(state.winner === 'west' ? true : state.winner === 'east' ? false : 'draw');
      gazetteTimer = setTimeout(() => {
        if (token !== resolutionToken) return;
        screenMode = 'gazette';
        ui.setScreen('gazette');
        renderUI();
      }, 950);
    } else {
      audio.playTurnStart?.();
      const westLedger = turnReceipt?.ledger?.west;
      const moraleBefore = westLedger?.moraleBefore ?? prevState?.west?.morale;
      const moraleAfter = westLedger?.moraleAfter ?? state.west.morale;
      const fedWest = submittedWest.some((o) => o.type === 'bread') || (westLedger?.breadPoints ?? 0) > 0;
      const continueDawn = () => {
        // W8-A: First Frost (T4) / Deep Freeze (T8) stinger strictly after the turn has settled
        const stingerStarted = maybeStartSeasonStinger(prevSeason?.id, nextSeason?.id);
        // W8-A2: once-per-match consequence beat — only when no season stinger owns this dawn
        if (!stingerStarted) {
          maybeStartConsequenceBeat({
            turn: state.turn,
            moraleBefore,
            moraleAfter,
            fedWest,
            newlyCutCount: newlyCut.length,
            hungerSighPlayed,
            cutSnapPlayed: cutsTriggered,
          });
        }
      };
      // W10: one film vignette may open this settled dawn (Deep Freeze > first unfed Buda dawn > first battle);
      // the stinger / beat card follows when the cut ends or is skipped, so the two never overlap.
      const vigId = settledBySkip
        ? null
        : pickDawnVignette({
          enteringFreeze: prevSeason?.id !== 'freeze' && nextSeason?.id === 'freeze',
          unfedDrop: !fedWest && Number.isFinite(Number(moraleBefore)) && Number(moraleAfter) < Number(moraleBefore),
          hadCombat: hasCombat,
        });
      const afterVignette = () => {
        if (token !== resolutionToken || state.winner || screenMode !== 'playing' || resolving) return;
        continueDawn();
      };
      if (!(vigId && playVignette(vigId, afterVignette))) continueDawn();
    }
  };
  pendingFinishTurn = finishTurn;

  const onRailsComplete = () => {
    if (settled || token !== resolutionToken) return;
    // Decisive encounter whose contact beat never fired (e.g. capture with no arrival beat): show it now, once
    if (decisiveSlip && !slipAttempted && !skippingDispatch) triggerDecisiveSlip();
    if (skippingDispatch || minCombatHoldMs <= 0) {
      finishTurn();
      return;
    }
    const elapsedMs = performance.now() - dispatchStartMs;
    const targetHoldMs = minCombatHoldMs / qaDispatchTimeScale;
    const remaining = Math.min(1100, (targetHoldMs - elapsedMs) * qaDispatchTimeScale);
    if (remaining > 60) {
      scheduleTurnTimeout(finishTurn, remaining, token);
    } else {
      finishTurn();
    }
  };

  function ringBakery(side) {
    if (breadBellRung[side]) return;
    breadBellRung[side] = true;
    audio.playBread?.();
    if (!fieldMotion()) return;
    const capital = terrainMinis[CAPITAL_ID[side]];
    const hearth = capital.getObjectByName('bakery-awning') ?? capital;
    vfx.spawnBreadHearthWave?.(hearth.getWorldPosition(new THREE.Vector3()));
  }

  rails.dispatchTrains(turnReceipt, {
    puffCb: ({ pos, heading, type, isAssault }) => {
      if (settled || token !== resolutionToken || !pos) return;
      // Older rails only emit piston beats. Once pose tracking is available the rail
      // director drives the stack and cylinders directly, once per engine.
      if (!rails.getLeadTrainPose && fieldMotion()) {
        if (type === 'cylinderSteam') vfx.spawnCylinderJet?.(pos, heading, { assault: isAssault });
        else {
          vfx.spawnLocoTrail?.(pos, heading, { assault: isAssault });
          audio.playRailRumble?.(isAssault ? 0.72 : 0.45);
        }
      }
      if (type === 'cylinderSteam') {
        vfx.spawnCylinderSteam?.(pos, heading || 0);
      } else {
        vfx.spawnSteam?.(pos, isAssault ? 2 : 1, isAssault ? 0.92 : 0.72);
        if (isAssault) vfx.spawnEmbers?.(pos, 4);
      }
    },
    onBeat: ({ phase, side, index, id, pos }) => {
      if (settled || token !== resolutionToken) return;
      const worldPos = pos ? pos.clone() : provinceWorldPos(id || CAPITAL_ID[side] || 'island', 0.45);
      const sideOrders = side === 'west' ? submittedWest : submittedEast;
      const order = index != null ? sideOrders[index] : null;
      const battle = index != null ? battleByKey.get(`${side}:${index}`) : null;

      if (phase === 'depart') {
        if (order?.type === 'reinforce') {
          startReinforcement(turnReceipt.loads.find((load) => load.side === side && load.index === index));
        }
        vfx.spawnSteam?.(worldPos, 3, 0.82);
        if (order?.type === 'assault') vfx.spawnEmbers?.(worldPos, 10);
        if (order?.type === 'requisition') audio.playQueue?.('requisition');
      } else if (phase === 'arrive') {
        if (order?.type === 'assault' && battle) {
          launchAssaultSalvo(battle);
        } else if (order?.type === 'march' && battle) {
          triggerBattleContact(battle);
        } else if (order?.type === 'reinforce') {
          for (const [carrier, { load }] of columns) {
            if (load?.side === side && load.index === index) carrier.userData.dispose();
          }
        } else if (order?.type === 'bread') {
          vfx.spawnBreadGlow?.(worldPos);
          ringBakery(side);
        } else if (order && Object.hasOwn(BUILD_SLOTS, order.type)) {
          revealBuild(order, side);
          vfx.spawnBuild?.(worldPos);
          audio.playBuild?.();
        } else if (order?.type === 'tradeGrain' || order?.type === 'tradeSteel') {
          vfx.spawnBuild?.(worldPos);
          audio.playTrade?.();
        } else if (order?.type === 'requisition') {
          audio.playRequisitionWarn?.();
        }
      } else if (phase === 'fire') {
        if (battle) {
          launchAssaultSalvo(battle);
        } else {
          vfx.spawnImpact?.(worldPos, true, { water: isWatersideBlast(id, null), isInWater: isInWaterPredicate });
          flashBlastLight(worldPos, IMPACT_LIGHT_PEAK, IMPACT_LIGHT_DURATION);
          // W7-A: no position-keyed scar here — scars come only from barrage encounters (receipt
          // order), exactly as the Skip path derives them; a stray `pos:` key broke parity.
          if (!prefersReducedMotion()) camState.shake = Math.max(camState.shake, 0.18);
          if (artilleryCount < 3) {
            artilleryCount += 1;
            audio.playArtillery?.();
          }
        }
      } else if (phase === 'flag') {
        const winner = side === 'west' || side === 'east' ? side : battle?.side || 'west';
        land.slamProvince?.(id, winner);
        audio.playCapture?.(winner === 'west');
        screenPulse(winner === 'west' ? 'capture-west' : 'capture-east');
        vfx.spawnBuild?.(worldPos);
        const sp = projectToScreen(new THREE.Vector3(worldPos.x, 0.6, worldPos.z));
        if (!isDecisive(battle)) ui.spawnWorldCallout?.(sp.x, sp.y - 24, 'CAPTURED!', winner);
        if (id && nextState.provinces[id]) {
          soldierMinis[id]?.userData?.setOwner?.(winner);
          soldierMinis[id]?.userData?.setCount?.(nextState.provinces[id].regiments);
          plantFlag(id, winner);
        }
        if (isDecisive(battle) && contactTriggered.size === 0) triggerDecisiveSlip();
        triggerEncirclementBeats();
      } else if (phase === 'home') {
        // Ensure any encirclement beat fires even if no capture beat occurred on a different edge
        triggerEncirclementBeats();
        const ledger = turnReceipt?.ledger?.[side];
        const capId = CAPITAL_ID[side];
        const capPos = provinceWorldPos(capId, 0.45);
        const fed = sideOrders.some((o) => o.type === 'bread') || (ledger?.breadPoints ?? 0) > 0;
        const mBefore = ledger?.moraleBefore ?? 0;
        const mAfter = ledger?.moraleAfter ?? mBefore;
        const net = mAfter - mBefore;
        const sp = projectToScreen(new THREE.Vector3(capPos.x, 0.8, capPos.z - 1.1));
        const lampWord = (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} LAMP${Math.abs(n) === 1 ? '' : 'S'}`;
        if (fed && !breadBellRung[side]) {
          // Delivery had no arrival beat: still ring the bakery bell exactly once
          ringBakery(side);
        }
        if (net > 0) {
          audio.playLampChange?.(true);
          if (fed) vfx.spawnBreadGlow?.(capPos);
          vfx.spawnLampBurst?.(capPos, true);
          if (side === 'west') screenPulse('hearth');
          ui.spawnWorldCallout?.(sp.x, sp.y - 18, lampWord(net), 'hearth');
        } else if (net < 0) {
          audio.playLampChange?.(false);
          if (side === 'west' && !fed) {
            // W8-A2: unfed dawn drop — cooling iron oven + low muted horn sigh (darker at <= 1 lamp)
            audio.playHungerSigh?.(mAfter);
            hungerSighPlayed = true;
          }
          vfx.spawnLampBurst?.(capPos, false);
          if (side === 'west') screenPulse('dark');
          ui.spawnWorldCallout?.(sp.x, sp.y - 18, mAfter <= 1 ? `CITY DARK · ${lampWord(net)}` : lampWord(net), 'dark');
        } else if (fed) {
          // Fed but capped (5/5) or offset by bombardment / Requisition: say so honestly
          const why = mAfter >= 5 ? `LAMPS FULL ${mAfter}/5` : `LAMPS HELD ${mAfter}/5`;
          ui.spawnWorldCallout?.(sp.x, sp.y - 18, why, 'hearth');
        }
      }
    },
    onComplete: onRailsComplete,
  });
}

function dispatchTurn() {
  if (draftOrders.length === 0) return;
  submitTurn(draftOrders);
}

function passTurn() {
  if (draftOrders.length > 0) return;
  submitTurn([]);
}

function skipAnimation() {
  if (!resolving) return;
  resetQaPause();
  // W10: Skip snaps straight back to DEFAULT_CAM_OFFSET (presentation only — summary & scars untouched)
  releaseBattleSwoop({ snap: true });
  cancelVignette();
  const finish = pendingFinishTurn;
  skippingDispatch = true;
  clearTurnTimers();
  rails.skip?.();
  // If rails had already finished and we were in the post-combat hold window, finish immediately.
  if (resolving && typeof finish === 'function') {
    finish();
  }
}

function resetCamera() {
  endCinematic({ render: false });
  chase.reset = resolving;
  snapCameraToDefault();
}

ui = createUI(rootEl, {
  onStart: ({ doctrine: nextDoctrine, seed: nextSeed } = {}) => {
    startNewMatch({ nextSeed: nextSeed ?? seed, nextDoctrine: nextDoctrine ?? doctrine });
  },
  onSelect: (id) => selectProvince(id),
  onSelectOrigin: (id) => selectOrigin(id),
  onHoverOrder: (order) => {
    if (orderMatchesHover(hoverOrder, order)) return;
    const prevType = hoverOrder?.type || null;
    const prevRoute = hoverOrder ? `${hoverOrder.from}>${hoverOrder.to}` : '';
    const nextRoute = order ? `${order.from}>${order.to}` : '';
    hoverOrder = order || null;
    if (screenMode === 'playing' && !resolving) {
      // Tactile lever clunk when toggling March <-> Assault on the same active route
      if (order && prevType && prevType !== order.type && prevRoute === nextRoute && (order.type === 'march' || order.type === 'assault')) {
        audio.playLever?.();
      }
      const capMini = terrainMinis[CAPITAL_ID.west];
      if (order?.type === 'bread' || order?.type === 'requisition') {
        // Dusk lamps preview from the PUBLIC preview (draft + this order vs draft alone) — never a hard-coded +1
        const delta = previewDuskLampDelta(order);
        capMini?.userData?.setPreviewMorale?.(delta);
        // W8-A coalesced (>= 450 ms) hover cue: warm chime on Bread, muted tick on Requisition
        const cued = audio.playHoverCue?.(order.type);
        if (order.type === 'requisition') {
          screenPulse('dark');
          if (cued !== false) audio.playRequisitionWarn?.();
        }
      } else {
        capMini?.userData?.setPreviewMorale?.(0);
      }
      rails.previewRoute?.(hoverOrder ? getPreviewLoad(hoverOrder) : null);
      recomputeDerived();
      renderUI();
    }
  },
  onQueue: (order) => queueOrder(order),
  onRemoveDraftAt: (idx) => removeDraftAt(idx),
  onClearDraft: () => clearDraft(),
  onDispatch: () => dispatchTurn(),
  onPass: () => passTurn(),
  onSkipAnim: () => skipAnimation(),
  onRestart: ({ sameSeed, doctrine: nextDoctrine } = {}) => {
    const nextSeed = sameSeed ? seed : ((seed + 17) >>> 0);
    startNewMatch({ nextSeed, nextDoctrine: nextDoctrine ?? doctrine });
  },
  onDoctrineChange: (nextDoctrine) => {
    doctrine = nextDoctrine;
    if (!state.winner && screenMode === 'playing' && !resolving) {
      commitRivalPlanForTurn();
      recomputeDerived();
      syncWorldFromState();
    }
    renderUI();
  },
  onToggleMute: () => {
    audio.unlock?.();
    audio.setMuted?.(!audio.isMuted?.());
    renderUI();
  },
  onToggleMusic: () => {
    audio.unlock?.();
    audio.setMusicMuted?.(!audio.isMusicMuted?.());
    renderUI();
  },
  onToggleHelp: () => {
    helpOpen = !helpOpen;
    ui.showHelp?.(helpOpen);
    renderUI();
  },
  onResetCamera: () => resetCamera(),
  // G1 Title media row: Replay Intro + Watch Trailer theater (temporary hush never overwrites the saved mute pref)
  onPlayOverture: () => playOverture(),
  onTrailer: (open) => setTrailerAudio(Boolean(open)),
  onDismissDispatch: () => {
    dispatchDismissed = true;
    renderUI();
  },
  onTitle: () => {
    resolutionToken += 1;
    resetQaPause();
    cancelVignette();
    vignettesPlayed.clear();
    if (gazetteTimer) {
      clearTimeout(gazetteTimer);
      gazetteTimer = null;
    }
    cancelAllDispatchTransients();
    rails.skip?.();
    // A build or capture can already have landed while another train is still moving.
    // Restore the last settled board before leaving Dispatch, without staging another turn.
    if (resolving) syncWorldFromState();
    rails.previewRoute?.(null);
    rails.setThreatArc?.(null);
    resolving = false;
    draftOrders = [];
    rails.setResolving?.(false);
    revealedOrders = null;
    selectedId = null;
    targetId = null;
    hoverOrder = null;
    helpOpen = false;
    screenMode = 'title';
    // W8-A2: the war-room title is quiet — fade the river/wind bed and silence ice groans immediately
    audio.setAmbienceActive?.(false);
    ui.setScreen('title');
    renderUI();
  },
});

// Raycasting strictly on land.pickMeshes
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function pickProvinceAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(land.pickMeshes, false);
  if (hits.length === 0) return null;
  // Shared seam hits: earliest layout entry wins if equidistant hits appear.
  const firstDist = hits[0].distance;
  let bestId = hits[0].object.userData.provinceId;
  let bestIdx = provinces.findIndex((p) => p.id === bestId);
  for (let i = 1; i < hits.length && hits[i].distance - firstDist < 1e-4; i++) {
    const id = hits[i].object.userData.provinceId;
    const idx = provinces.findIndex((p) => p.id === id);
    if (idx >= 0 && (bestIdx < 0 || idx < bestIdx)) {
      bestId = id;
      bestIdx = idx;
    }
  }
  return bestId || null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (screenMode !== 'playing') return;
  audio.unlock?.();
  camState.isDragging = true;
  camState.dragMoved = false;
  camState.lastX = e.clientX;
  camState.lastY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (screenMode !== 'playing') return;
  if (camState.isDragging) {
    const dx = e.clientX - camState.lastX;
    const dy = e.clientY - camState.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      camState.dragMoved = true;
      camState.userPanned = true;
    }
    camState.zoomPunchActive = false;
    const scaleX = (camState.viewW / Math.max(1, window.innerWidth)) / camState.zoom;
    const scaleZ = (camState.viewH / Math.max(1, window.innerHeight)) / camState.zoom;
    camState.target.x = THREE.MathUtils.clamp(camState.target.x - dx * scaleX, -8.5, 8.5);
    camState.target.z = THREE.MathUtils.clamp(camState.target.z - dy * scaleZ * 1.15, -5.5, 5.5);
    camState.desiredTarget.copy(camState.target);
    camState.lastX = e.clientX;
    camState.lastY = e.clientY;
  } else if (!resolving) {
    const id = pickProvinceAt(e.clientX, e.clientY);
    canvas.style.cursor = id ? 'pointer' : 'grab';
  }
});

window.addEventListener('pointerup', (e) => {
  if (!camState.isDragging) return;
  camState.isDragging = false;
  if (screenMode !== 'playing' || camState.dragMoved) return;
  if (resolving) {
    skipAnimation();
    return;
  }
  const id = pickProvinceAt(e.clientX, e.clientY);
  selectProvince(id);
});

canvas.addEventListener('wheel', (e) => {
  if (screenMode !== 'playing') return;
  e.preventDefault();
  camState.zoomPunchActive = false;
  camState.targetZoom = THREE.MathUtils.clamp(camState.targetZoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.85, 2.0);
}, { passive: false });

canvas.addEventListener('dblclick', () => resetCamera());

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  // G1: the overture owns every key (skip); the trailer theater owns its own keys (Space = video play/pause)
  if (overture.active || ui?.isTrailerOpen?.()) return;
  // W10: the film vignette owns every key (Escape / Space / Enter skip it in onVignetteKeyGuard) — never act behind it
  if (vignetteLive || ui?.isVignetteOpen?.()) return;
  const tag = e.target?.tagName;
  if (e.key === 'Escape') {
    if (e.defaultPrevented || (tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag))) return;
    if (helpOpen) {
      helpOpen = false;
      ui.showHelp?.(false);
      renderUI();
    } else if (screenMode === 'playing') {
      clearSelection();
    }
    return;
  }
  if (tag && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return;
  if (screenMode === 'title') {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startNewMatch();
    }
    return;
  }
  if (e.key === 'm' || e.key === 'M') {
    audio.setMuted?.(!audio.isMuted?.());
    renderUI();
    return;
  }
  if (e.key === 'h' || e.key === 'H' || e.key === '?') {
    helpOpen = !helpOpen;
    ui.showHelp?.(helpOpen);
    renderUI();
    return;
  }
  if (e.key === 'r' || e.key === 'R') {
    resetCamera();
    return;
  }
  if (screenMode !== 'playing') return;
  if (e.key === ' ') {
    e.preventDefault();
    if (resolving) skipAnimation();
    else if (draftOrders.length > 0) dispatchTurn();
    return;
  }
  if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
    if (!resolving && draftOrders.length > 0) removeDraftAt(draftOrders.length - 1);
  }
});

// Opus U3 Lower Badges: anchor cleanly below soldier stand and clamp ALL badges strictly inside projected playable board rect
const projVec = new THREE.Vector3();
const boardCornerVec = new THREE.Vector3();
function updateProjectedLabels() {
  if (screenMode !== 'playing') {
    ui.setProjectedLabels?.([]);
    return;
  }
  const rect = rootEl.getBoundingClientRect();
  const rw = Math.max(1, rect.width || window.innerWidth);
  const rh = Math.max(1, rect.height || window.innerHeight);

  // Compute exact projected screen rect of the 34x20 playable board (inside the walnut frame)
  let boardLeft = Infinity;
  let boardRight = -Infinity;
  let boardTop = Infinity;
  let boardBottom = -Infinity;
  for (const sx of [-INNER_HALF_W, INNER_HALF_W]) {
    for (const sz of [-INNER_HALF_D, INNER_HALF_D]) {
      boardCornerVec.set(sx, 0.0, sz).project(camera);
      const cx = (boardCornerVec.x * 0.5 + 0.5) * rw;
      const cy = (-boardCornerVec.y * 0.5 + 0.5) * rh;
      if (cx < boardLeft) boardLeft = cx;
      if (cx > boardRight) boardRight = cx;
      if (cy < boardTop) boardTop = cy;
      if (cy > boardBottom) boardBottom = cy;
    }
  }
  const minX = boardLeft + 26;
  const maxX = boardRight - 26;
  const minY = boardTop + 20;
  // Badge hangs below its anchor (chit + compact nameplate); reserve bottom clearance so Pápa/Csepel/Free Port/Soroksár/Kecskemét sit strictly inside playable turf above the walnut rail
  // W5-A: badge (chit + nameplate) height + 8 px keeps the whole bottom row inside the walnut rim
  const badgeH = Math.max(54, Math.round(68 * (camState.pbScale || 1)));
  const bottomClear = badgeH + 8;
  const maxY = boardBottom - bottomClear;

  const items = provinces.map((p) => {
    projVec.set(p.at[0], 0.02, p.at[1] + 1.15 + 0.34).project(camera);
    let x = (projVec.x * 0.5 + 0.5) * rw;
    let y = (-projVec.y * 0.5 + 0.5) * rh;
    if (minX <= maxX) x = THREE.MathUtils.clamp(x, minX, maxX);
    if (minY <= maxY) y = THREE.MathUtils.clamp(y, minY, maxY);
    const visible = projVec.z >= -1 && projVec.z <= 1 && x >= -40 && x <= rw + 40 && y >= -40 && y <= rh + 40;
    let borderX = null;
    let borderY = null;
    if (selectedId && selectedId !== p.id && NEIGHBORS[selectedId]?.includes(p.id)) {
      const railMid = rails.getEdgeMidpoint?.(selectedId, p.id);
      const mid = railMid
        ? [railMid.x ?? railMid[0] ?? 0, railMid.z ?? railMid[1] ?? 0]
        : sharedSeamMidpoint(selectedId, p.id);
      if (mid) {
        projVec.set(mid[0], 0.35, mid[1]).project(camera);
        borderX = (projVec.x * 0.5 + 0.5) * rw;
        borderY = (-projVec.y * 0.5 + 0.5) * rh;
      }
    }
    return { id: p.id, x, y, borderX, borderY, visible, maxY, badgeH, boardBottom };
  });

  ui.setProjectedLabels?.(items);
}

// Animation loop
let lastTime = performance.now();
let fpsSmooth = 60;
const clockStart = performance.now();

function tick(now) {
  requestAnimationFrame(tick);
  if (qaPaused) {
    // QA freeze-frame (dt = 0): re-render the exact frame; no timers, particles, camera or slip advance
    lastTime = now;
    renderer.render(scene, camera);
    return;
  }
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  // G1: the overture keeps true wall-clock time (7.2 s even on slow GPUs), capped so a hidden tab never leaps ahead
  const overtureDt = Math.min(0.25, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = (now - clockStart) / 1000;
  fpsSmooth = fpsSmooth * 0.92 + (1 / rawDt) * 0.08;

  // W5.1-A: stale resting threat / preview arrows stay suppressed for the whole combat resolution
  rails.setResolving?.(resolving);

  // Dynamic orange-white artillery flash decay (runs even through hit-stop so flash pops!)
  const dispatchScale = resolving ? qaDispatchTimeScale : 1.0;
  if (blastState.active) {
    blastState.age += rawDt * dispatchScale;
    if (blastState.age >= blastState.duration) {
      blastState.active = false;
      blastLight.intensity = 0;
    } else {
      const u = blastState.age / blastState.duration;
      // Reduced motion: smooth swell-and-fade (no instant spike / strobe); otherwise flash decay
      blastLight.intensity = prefersReducedMotion()
        ? Math.min(blastState.peak, REDUCED_MOTION_LIGHT_PEAK) * Math.sin(Math.PI * u)
        : blastState.peak * Math.pow(1 - u, IMPACT_LIGHT_DECAY_POW);
    }
  }

  // 60–75 ms hit-stop on the FIRST decisive impact only: world clock drops to 5% (never under reduced motion)
  let simDt = rawDt;
  if (hitStopRemaining > 0 && prefersReducedMotion()) hitStopRemaining = 0;
  if (hitStopRemaining > 0) {
    hitStopRemaining = Math.max(0, hitStopRemaining - rawDt);
    simDt = rawDt * HIT_STOP_SCALE;
  }

  // Zoom-punch toward the decisive contact: fast snap (u < 0.10) to a 0.26 crest, hold, glide home
  if (camState.zoomPunchActive && prefersReducedMotion()) {
    camState.zoomPunchActive = false;
    camState.targetZoom = 1.0;
    camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
  }
  if (camState.zoomPunchActive && rawDt > 0) {
    camState.zoomPunchAge += rawDt * dispatchScale;
    if (camState.zoomPunchAge >= camState.zoomPunchDur) {
      camState.zoomPunchActive = false;
      camState.targetZoom = 1.0;
      camState.desiredTarget.copy(DEFAULT_CAM_TARGET);
    } else {
      const u = camState.zoomPunchAge / camState.zoomPunchDur;
      let punch;
      if (u < ZOOM_PUNCH_SNAP) punch = Math.sin((u / ZOOM_PUNCH_SNAP) * Math.PI * 0.5);
      else if (u < 0.68) punch = 1.0;
      else punch = Math.cos(((u - 0.68) / 0.32) * Math.PI * 0.5);
      camState.targetZoom = 1.0 + ZOOM_PUNCH_PEAK * punch;
      camState.desiredTarget.lerpVectors(DEFAULT_CAM_TARGET, camState.zoomPunchFocus, punch);
    }
  }

  // W8-A cinematic director owns the camera while an intro sweep / season stinger glides
  updateCinematic(rawDt);
  // G1 overture director owns the camera on the pre-Title diorama glide
  updateOverture(overtureDt);

  camState.target.lerp(camState.desiredTarget, Math.min(1, rawDt * 8.5));
  camState.zoom = THREE.MathUtils.lerp(camState.zoom, camState.targetZoom, Math.min(1, rawDt * (camState.zoomPunchActive ? 22 : 10)));
  // W10 Dispatch swoop blend (visual only; dt-driven, so it freezes with the QA freeze-frame)
  if (prefersReducedMotion()) {
    camState.swoop = 0;
    camState.swoopTarget = 0;
  } else if (camState.swoop !== camState.swoopTarget) {
    const swoopRate = camState.swoopTarget > camState.swoop ? SWOOP_DIP_RATE : SWOOP_RISE_RATE;
    camState.swoop = THREE.MathUtils.lerp(camState.swoop, camState.swoopTarget, Math.min(1, rawDt * swoopRate * dispatchScale));
    if (Math.abs(camState.swoop - camState.swoopTarget) < 1e-3) camState.swoop = camState.swoopTarget;
  }
  const swoop = camState.swoop;
  updateChase(simDt * dispatchScale);
  const follow = chase.blend;
  camera.zoom = camState.zoom * (1 + THREE.MathUtils.lerp(SWOOP_ZOOM * swoop, CHASE_ZOOM, follow));
  camera.updateProjectionMatrix();

  // Directional impact shake
  const rumble = follow * chase.rumble * 0.026;
  let sx = rumble * Math.sin(elapsed * 43);
  let sy = rumble * Math.cos(elapsed * 57);
  let sz = 0;
  if (prefersReducedMotion() || qaFreeze || (resolving && chase.reset)) {
    camState.shake = 0;
    camState.recoil = 0;
  }
  if (camState.shake > 0.002) {
    const dirLen = Math.hypot(camState.shakeDirX, camState.shakeDirZ) || 1;
    const dx = camState.shakeDirX / dirLen;
    const dz = camState.shakeDirZ / dirLen;
    const wave = Math.sin(elapsed * 64);
    const cross = Math.cos(elapsed * 51);
    sx += (dx * wave * 0.75 + cross * 0.45) * camState.shake;
    sy += cross * camState.shake * 0.6;
    sz = (dz * wave * 0.75 + cross * 0.35) * camState.shake;
    camState.shake = Math.max(0, camState.shake - rawDt * RECOIL_DECAY);
  }
  // One directional recoil (~6–9 px at 1440), decays within ~240 ms
  if (camState.recoil > 0.002) {
    const rl = Math.hypot(camState.recoilDirX, camState.recoilDirZ) || 1;
    const k = camState.recoil * 0.25;
    sx += (camState.recoilDirX / rl) * k;
    sz += (camState.recoilDirZ / rl) * k;
    camState.recoil = Math.max(0, camState.recoil - rawDt * RECOIL_DECAY);
  }

  titleDriftGain = overture.active ? 0 : Math.min(1, titleDriftGain + rawDt / 1.2);
  const driftX = screenMode === 'title' ? Math.sin(elapsed * 0.14) * 0.9 * titleDriftGain : 0;
  // G1 overture: gently lower the camera pitch (~58° -> ~51°) for the low dusk glide, easing home by Beat 3
  const ovtPitch = overture.active ? overture.pitch : 0;
  // Blend between the two views instead of adding two pans on top of the impact punch.
  const battleY = THREE.MathUtils.lerp(DEFAULT_CAM_OFFSET.y, BATTLE_CAM_OFFSET.y, swoop);
  const battleZ = THREE.MathUtils.lerp(DEFAULT_CAM_OFFSET.z, BATTLE_CAM_OFFSET.z, swoop);
  const camOffY = THREE.MathUtils.lerp(battleY, CHASE_CAM_OFFSET.y, follow);
  const camOffZ = THREE.MathUtils.lerp(battleZ, CHASE_CAM_OFFSET.z, follow);
  const swoopDX = (camState.swoopFocus.x - DEFAULT_CAM_TARGET.x) * swoop * (1 - follow)
    + (chase.focus.x - DEFAULT_CAM_TARGET.x) * follow;
  const swoopDZ = (camState.swoopFocus.z - DEFAULT_CAM_TARGET.z) * swoop * (1 - follow)
    + (chase.focus.z - DEFAULT_CAM_TARGET.z) * follow;
  camera.position.set(
    DEFAULT_CAM_OFFSET.x + camState.target.x + sx + driftX + swoopDX,
    camOffY * (1 - 0.12 * ovtPitch) + sy,
    camOffZ * (1 + 0.14 * ovtPitch) + camState.target.z + sz + swoopDZ,
  );
  camera.lookAt(camState.target.x + driftX * 0.35 + swoopDX, camState.target.y, camState.target.z + swoopDZ);

  // Smooth seasonal lighting & atmosphere (Opus U1 golden-hour autumn -> crisp winter)
  const targetSeason = cachedFrame?.season?.t ?? 0;
  seasonBlend = THREE.MathUtils.lerp(seasonBlend, targetSeason, Math.min(1, rawDt * 1.8));
  if (simDt > 0) {
    land.update?.(simDt, elapsed);
    vfx.setSeason?.(seasonBlend);
  }

  if (seasonBlend <= 0.55) {
    tmpColor.copy(autumnBg).lerp(frostBg, seasonBlend / 0.55);
  } else {
    tmpColor.copy(frostBg).lerp(winterBg, (seasonBlend - 0.55) / 0.45);
  }
  scene.background.copy(tmpColor);
  scene.fog.color.copy(tmpColor);
  sunLight.color.copy(autumnSun).lerp(winterSun, seasonBlend);
  sunLight.intensity = THREE.MathUtils.lerp(LIGHT_SUN_I[0], LIGHT_SUN_I[1], seasonBlend);
  hemiLight.color.copy(autumnHemiSky).lerp(winterHemiSky, seasonBlend);
  hemiLight.groundColor.copy(autumnHemiGround).lerp(winterHemiGround, seasonBlend);
  hemiLight.intensity = THREE.MathUtils.lerp(LIGHT_HEMI_I[0], LIGHT_HEMI_I[1], seasonBlend);
  rimLight.color.copy(autumnRim).lerp(winterRim, seasonBlend);
  rimLight.intensity = THREE.MathUtils.lerp(LIGHT_RIM_I[0], LIGHT_RIM_I[1], seasonBlend);

  // Opus U1 Capital hearth PointLights: un-gated golden-hour warmth!
  const wLit = (state.west.morale || 0) / 5;
  const eLit = (state.east.morale || 0) / 5;
  if (budaFlareTimer > 0) budaFlareTimer = Math.max(0, budaFlareTimer - rawDt);
  const startFlare = budaFlareTimer > 0 ? Math.sin((budaFlareTimer / 1.6) * Math.PI) * 0.85 : 0;
  // W10: warmer town windows against the deeper dusk; winter twilight lets the lanterns pop harder
  const wTargetGlow = wLit * (1.22 + seasonBlend * 0.6) + startFlare;
  const eTargetGlow = eLit * (1.22 + seasonBlend * 0.6);
  bakeryGlowWest.intensity = THREE.MathUtils.lerp(bakeryGlowWest.intensity, wTargetGlow, Math.min(1, rawDt * 3.5));
  bakeryGlowEast.intensity = THREE.MathUtils.lerp(bakeryGlowEast.intensity, eTargetGlow, Math.min(1, rawDt * 3.5));

  if (simDt > 0) {
    const motionDt = resolving ? simDt * qaDispatchTimeScale : simDt;
    for (const p of provinces) {
      terrainMinis[p.id]?.userData?.update?.(motionDt, elapsed);
      soldierMinis[p.id]?.userData?.update?.(motionDt, elapsed);
    }
    const railsDt = resolving ? simDt * dispatchTimeScale * qaDispatchTimeScale : simDt;
    rails.update?.(railsDt, elapsed, vfx);
    updateColumns(railsDt);
    updateField(motionDt);
    vfx.update?.(motionDt, elapsed, camera);
  }
  updateProjectedLabels();

  renderer.render(scene, camera);
}

// Boot
window.addEventListener('resize', computeCameraFit);
// W7-A: live reduced-motion — honour a mid-game OS/browser toggle in both directions
applyReducedMotion(reducedMotionQuery?.matches);
try {
  const onReducedMotionChange = (e) => applyReducedMotion(Boolean(e?.matches));
  if (typeof reducedMotionQuery?.addEventListener === 'function') reducedMotionQuery.addEventListener('change', onReducedMotionChange);
  else reducedMotionQuery?.addListener?.(onReducedMotionChange);
} catch {
  // matchMedia unsupported: stay on the boot value
}
window.addEventListener('pagehide', resetQaPause);
// G1 overture skip (capture phase, registered first): consumes the skipping click/key so it never starts a match
window.addEventListener('pointerdown', onOvertureSkipInput, true);
window.addEventListener('click', onOvertureSkipInput, true);
window.addEventListener('keydown', onOvertureSkipInput, true);
// W10 film-vignette key guard (capture phase, ahead of the cinematic skip): Escape / Space / Enter skip the plate
window.addEventListener('keydown', onVignetteKeyGuard, true);
// W8-A instant non-blocking cinematic skip (capture phase; never eats the click/key)
window.addEventListener('pointerdown', onCinematicSkipInput, true);
window.addEventListener('click', onCinematicSkipInput, true);
window.addEventListener('keydown', onCinematicSkipInput, true);
window.addEventListener('wheel', onCinematicSkipInput, { capture: true, passive: true });
computeCameraFit();
recomputeDerived();
syncWorldFromState();
ui.setScreen('title');
renderUI();
// G1: first visit only (or ?overture=1) — reduced motion / ?skipOverture=1 land straight on the Title
maybeStartBootOverture();
requestAnimationFrame(tick);

// Read-only telemetry handle for automated playtests & diagnostics (strict public-plan leak boundary!)
window.__BREAD_AND_IRON__ = {
  setDispatchTimeScale(mult) {
    const n = Number(mult);
    qaDispatchTimeScale = Number.isFinite(n) ? THREE.MathUtils.clamp(n, 0.2, 2.0) : 1.0;
    return qaDispatchTimeScale;
  },
  setPaused(flag) {
    qaPaused = Boolean(flag);
    if (!qaPaused) {
      if (qaPauseAtSlipTimer) clearTimeout(qaPauseAtSlipTimer);
      qaPauseAtSlipTimer = null;
      qaPauseArmedDelayMs = null;
    }
    return qaPaused;
  },
  pauseAtNextSlip(delayMs = 260) {
    if (qaPauseAtSlipTimer) clearTimeout(qaPauseAtSlipTimer);
    qaPauseAtSlipTimer = null;
    qaPauseArmedDelayMs = Math.max(0, Number(delayMs) || 0);
    return qaPauseArmedDelayMs;
  },
  /** W7-A read-only exact-scar snapshot (Skip-vs-full parity): key, slot, province, transform, age. */
  getScars() {
    const pool = land.debug?.scars || land.debug?.craterPool || [];
    const out = [];
    for (let slot = 0; slot < pool.length; slot++) {
      const c = pool[slot];
      if (!c || !c.active) continue;
      const r = c.root;
      out.push({
        slot,
        key: c.key ?? null,
        provinceId: c.provinceId ?? null,
        position: r ? [r.position.x, r.position.y, r.position.z] : null,
        rotationY: r ? r.rotation.y : null,
        scale: r ? [r.scale.x, r.scale.y, r.scale.z] : null,
        radius: c.radius ?? null,
        variant: c.variant ?? null,
        turnAge: c.turnAge ?? null,
        age: c.age ?? null,
      });
    }
    return out;
  },
  getReducedMotion() {
    return prefersReducedMotion();
  },
  /** W8-A: cancel the opening sweep / season stinger instantly (true if one was live). */
  skipIntro() {
    return skipIntro();
  },
  /** W10: close a live film vignette instantly and continue the dawn (true if one was open). */
  skipVignette() {
    return skipVignette();
  },
  /** G1: end the pre-Title overture instantly (true if it was live); writes bi_overture_seen_v1. */
  skipOverture() {
    return skipOverture();
  },
  /** G1: replay the 7.2 s overture on demand from the Title (false under reduced motion or mid-match). */
  playOverture() {
    return playOverture();
  },
  getStateSummary() {
    return {
      turn: state.turn,
      maxTurns: state.maxTurns,
      winner: state.winner,
      victory: state.victory,
      west: { ...state.west },
      east: { ...state.east },
      publicRival: publicRival ? structuredClone(publicRival) : null,
      historyLength: state.history.length,
      resolving,
      screenMode,
    };
  },
  get snapshot() {
    const snap = {
      preset: ACTIVE_CONFIG?.id || 'baseline',
      screenMode,
      seed,
      doctrine,
      turn: state.turn,
      maxTurns: state.maxTurns,
      winner: state.winner,
      victory: state.victory,
      selectedId,
      targetId,
      west: { ...state.west },
      east: { ...state.east },
      provinces: Object.fromEntries(provinces.map((p) => [p.id, { ...state.provinces[p.id], structures: [...state.provinces[p.id].structures] }])),
      supply: cachedFrame?.supply ?? getSupplyStatus(state),
      draftOrders: [...draftOrders],
      legalCount: cachedLegal.length,
      publicRival: publicRival ? structuredClone(publicRival) : null,
      revealedOrders: revealedOrders ? structuredClone(revealedOrders) : null,
      resolving,
      seasonInfo: cachedFrame?.season ?? getSeason(state.turn),
      musicMuted: audio.isMusicMuted?.() ?? false,
      audioMuted: audio.isMuted?.() ?? false,
      fps: Math.round(fpsSmooth),
      historyLength: state.history.length,
      describeOrderSample: describeOrder(state, 'west', { type: 'bread' }, draftOrders),
      lastSlip: window.__BREAD_AND_IRON__?.__lastSlip ? { ...window.__BREAD_AND_IRON__.__lastSlip } : null,
      paused: qaPaused,
      reducedMotion: prefersReducedMotion(),
      introActive,
      stingerActive,
      cinematic: cine.kind,
      overtureActive: overture.active,
      consequenceBeats: [...consequenceBeatsPlayed],
      vignettesPlayed: [...vignettesPlayed],
      vignetteOpen: Boolean(vignetteLive) || Boolean(ui?.isVignetteOpen?.()),
      battleSwoop: Math.round(camState.swoop * 1000) / 1000,
      chaseActive: Boolean(chase.pose && !chase.contact),
      leadTrainPose: chase.pose ? { ...chase.pose, pos: { ...chase.pose.pos } } : null,
      field: { blueprints: blueprints.size, columns: columns.size, builds: builds.size, plants: plants.size },
    };
    // Non-enumerable so JSON / structuredClone / Playwright serialization of the snapshot stays clean
    Object.defineProperty(snap, 'skipIntro', { value: () => skipIntro(), enumerable: false });
    return snap;
  },
};
