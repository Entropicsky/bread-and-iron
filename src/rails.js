import * as THREE from 'three';
import { OBB } from 'three/addons/math/OBB.js';
import {
  CAPITAL_SIDINGS,
  WATER,
  RIVER_SPINE,
  RIVER_BRANCHES,
  FORD_REACH,
  RAIL_VIA,
} from './layout.js';

// Slim threat target ring radii (was 0.68–0.92 / 0.50–0.62 for Assault, 0.56–0.72 for March)
const THREAT_RING = {
  outerIn: (isAssault) => (isAssault ? 0.80 : 0.66),
  outerOut: (isAssault) => (isAssault ? 0.88 : 0.73),
  innerIn: 0.70,
  innerOut: 0.735,
};

// W5.1-A arrow trim: arrowheads stop OUTSIDE the target ring at the attacker's clock face
// (West → 9 o'clock, East → 3 o'clock) so scar, ring, arrow and harbour badge never fuse.
const ARROW_RING_GAP = 0.3; // cone centre sits this far beyond the ring's outer edge
const ARROW_CONE = { assault: [0.17, 0.34], march: [0.14, 0.3] };
const PREVIEW_ARROW_TRIM = 1.12; // ribbon arrowhead stops this far short of the target centre
const PREVIEW_ARROW_SCALE = { assault: 1.0, march: 0.95 };
const ARROW_CASING_SCALE = 1.26; // W6-A dark rim around arrowheads

// W5-A arc anchoring: arcs spring from the garrison stand (not the province centre north of it)
const STAND_OFFSET_Z = 1.15;
const ARC_STAND_Y = 0.18;
// Overlays (threat/preview rings, arcs) draw above land.js battle scars (scarGroup renders at default order)
const OVERLAY_RENDER_ORDER = 30;

// Broken (dashed) ring so active battle scars stay readable underneath the target reticle.
function makeDashedRingGeometry(inner, outer, dashes = 12, fill = 0.68) {
  const positions = [];
  const step = (Math.PI * 2) / dashes;
  for (let d = 0; d < dashes; d++) {
    const seg = new THREE.RingGeometry(inner, outer, 5, 1, d * step, step * fill).toNonIndexed();
    const arr = seg.attributes.position.array;
    for (let i = 0; i < arr.length; i++) positions.push(arr[i]);
    seg.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

const PALETTE = {
  ink: 0x162e32,
  cream: 0xf7f1e3,
  ivory: 0xe6e2d4,
  west: 0x1a6e70,
  westLight: 0x7fb3a8,
  westBright: 0x3eb8bc,
  east: 0x8e2c1e,
  eastBright: 0xc94528,
  kruppCrimson: 0xd93822,
  // W11 weathered imperial cinnabar (was mobile-neon #ff4a20); assault still reads by thicker shaft,
  // higher apex, amber core & ivory chevrons, all inside the crisp #141e22 charcoal arrow casing
  threatVermilion: 0xd93e1e,
  wheat: 0xedc77e,
  brass: 0xc59b43,
  brassGusset: 0xd4a84f,
  brassBright: 0xffd878,
  bufferCrimson: 0x702b2a,
  amber: 0xe09b2d,
  amberLantern: 0xffbc4a,
  amberCore: 0xffe299,
  amberWhite: 0xfff4d2,
  // West preview: electric verdigris-teal with crisp pale-gold chevrons (never fuses with East's crimson threat arc)
  westPreviewTeal: 0x3fd8cc,
  westPreviewTealCore: 0xb4fff6,
  westPreviewGold: 0xffe496,
  iceCyan: 0x7de6f2,
  iceSnow: 0xeef3f6,
  iceRut: 0xcad6de,
  // W5.1-A FORD OPEN causeway: bright pale-blue ice spanning dark water, two dark longitudinal wagon ruts
  fordCauseway: 0xdbf3f8,
  fordCausewayEdge: 0x9cc4d2,
  fordRut: 0x202e34,
  // W5.1-A gentle pale ballast-shoulder edge so routes pop off East's crimson/dark terrain
  ballastEdge: 0xf0e8d4, // W6-A: brighter pale shoulder so East rail topology scans in grayscale
  steel: 0x62737c,
  iron: 0x3e505c,
  ironDark: 0x2c3942,
  flangeBright: 0xe8e4d8,
  railTop: 0xebe6da, // W6.1-A brighter metallic steel rail-top sheen so East's network pops at 1280×720
  quayCopper: 0x486e66,
  quayCopperDark: 0x325049,
  timber: 0x4b3626,
  timberLight: 0x6e5038,
  // W6.1-A lifted pale ballast bed (East rail legibility in grayscale); W11 warmer weathered gravel at
  // the same Rec.709 value (188.7 -> 187.0) so rail topology still scans in grayscale
  ballast: 0xc6baa5,
  arrowCasing: 0x141e22, // W6-A: crisp dark charcoal rim around assault arrowheads
  stone: 0x9b9588,
  stoneDark: 0x6f695f,
  chockWood: 0x5c3e24,
  idlePad: 0x465156,
  activePad: 0xd4a84f,
};

// Normative vertical elevations
const BOARD_TOP_Y = 0;
const WATER_Y = -0.16;
const RIVER_BED_Y = -0.40;
const RAIL_CROWN_Y = 0.08;
const BRIDGE_DECK_Y = 0.22;
const SLEEPER_THICKNESS = 0.022;
const SLEEPER_LENGTH = 0.056;
const RAIL_HEIGHT = 0.024;
const RAIL_WIDTH = 0.03;
const GAUGE = 0.19;
const RAIL_HALF_GAUGE = GAUGE * 0.5;

// Capital siding spec strictly inside CAPITAL_SIDINGS.{west,east}
const SIDING_LEN = 3.15;
const SIDING_Z_OFFSETS = [-1.095, -0.365, 0.365, 1.095];
const CAR_SPACING = 0.78;
const RECOIL_DIST = 0.12;
// W5.1-A: assaulting locomotive holds on the bridgehead through impact + Battle Slip, then resolves
const ASSAULT_HOLD_AFTER = 0.7; // s after the fire/arrive beat the loco stays parked & visible
const ASSAULT_RESOLVE_DUR = 0.6; // roll-back (hold/tie) or advance-in (capture) duration
// W6-A: assault locos hold physically ON the attack bridge edge (fraction of from → to)
// W6.1-A: assaulting locomotives sit boldly mid-span over the Danube (~58–62% across the final edge)
const BRIDGE_HOLD_FRAC = 0.6;
const BRIDGE_HOLD_MIN = 0.58;
const BRIDGE_HOLD_MAX = 0.62;

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeHeavySteam(t) {
  const x = clamp01(t);
  // Heavy steam inertia pickup followed by smooth braking
  const accel = Math.pow(x, 1.55);
  const smooth = x * x * (3 - 2 * x);
  return accel * 0.45 + smooth * 0.55;
}

function smoothstep(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function headingFromTangent(t) {
  return Math.atan2(-t.z, t.x);
}

function pitchFromTangent(t) {
  const horiz = Math.hypot(t.x, t.z);
  return Math.atan2(t.y, Math.max(1e-5, horiz));
}

function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function ownerColor(side) {
  if (side === 'west') return PALETTE.westLight;
  if (side === 'east') return PALETTE.east;
  return PALETTE.brass;
}

function ownerAccent(side) {
  if (side === 'west') return PALETTE.westBright;
  if (side === 'east') return PALETTE.eastBright;
  return PALETTE.brassBright;
}

function isSealedLoad(load) {
  return !load || load.sealed === true || load.hidden === true || load.public === false;
}

/**
 * Exact 2D segment-segment intersection in (x, z) plane.
 */
function intersectSegments2D(ax, az, bx, bz, cx, cz, dx, dz) {
  const rX = bx - ax;
  const rZ = bz - az;
  const sX = dx - cx;
  const sZ = dz - cz;
  const denom = rX * sZ - rZ * sX;
  if (Math.abs(denom) < 1e-12) return null;
  const t = ((cx - ax) * sZ - (cz - az) * sX) / denom;
  const u = ((cx - ax) * rZ - (cz - az) * rX) / denom;
  if (t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) {
    const tc = clamp01(t);
    return { t: tc, x: ax + tc * rX, z: az + tc * rZ };
  }
  return null;
}

/**
 * Smooth interior polyline corners with clamped quadratic Bezier fillets (0.35 radius default)
 * while preserving exact start/end anchor points and preventing overshoot.
 */
function smoothCenterline2D(pts2D, filletRadius = 0.35, arcSteps = 5) {
  if (!Array.isArray(pts2D) || pts2D.length < 3 || filletRadius <= 1e-4) {
    return pts2D.map((p) => [Number(p[0]), Number(p[1])]);
  }
  const out = [[pts2D[0][0], pts2D[0][1]]];
  for (let i = 1; i < pts2D.length - 1; i++) {
    const a = pts2D[i - 1];
    const b = pts2D[i];
    const c = pts2D[i + 1];
    const ux = a[0] - b[0];
    const uz = a[1] - b[1];
    const vx = c[0] - b[0];
    const vz = c[1] - b[1];
    const lenU = Math.hypot(ux, uz);
    const lenV = Math.hypot(vx, vz);
    if (lenU < 1e-4 || lenV < 1e-4) {
      out.push([b[0], b[1]]);
      continue;
    }
    const dux = ux / lenU;
    const duz = uz / lenU;
    const dvx = vx / lenV;
    const dvz = vz / lenV;
    const cosAngle = Math.max(-1, Math.min(1, dux * dvx + duz * dvz));
    if (cosAngle < -0.996 || cosAngle > 0.96) {
      out.push([b[0], b[1]]);
      continue;
    }
    const trim = Math.min(filletRadius, lenU * 0.42, lenV * 0.42);
    const inX = b[0] + dux * trim;
    const inZ = b[1] + duz * trim;
    const outX = b[0] + dvx * trim;
    const outZ = b[1] + dvz * trim;
    for (let s = 0; s <= arcSteps; s++) {
      const t = s / arcSteps;
      const omt = 1 - t;
      const px = omt * omt * inX + 2 * omt * t * b[0] + t * t * outX;
      const pz = omt * omt * inZ + 2 * omt * t * b[1] + t * t * outZ;
      const prev = out[out.length - 1];
      if (!prev || Math.hypot(px - prev[0], pz - prev[1]) > 1e-4) {
        out.push([px, pz]);
      }
    }
  }
  const last = pts2D[pts2D.length - 1];
  const prev = out[out.length - 1];
  if (!prev || Math.hypot(last[0] - prev[0], last[1] - prev[1]) > 1e-5) {
    out.push([last[0], last[1]]);
  } else {
    out[out.length - 1] = [last[0], last[1]];
  }
  return out;
}

/**
 * Construct exact organic centerline from RAIL_VIA with gentle corner-fillet smoothing,
 * reversing bit-exact when queried backwards.
 */
function buildEdgeCenterline2D(fromId, toId, provMap) {
  const orig = provMap.get(fromId);
  const dest = provMap.get(toId);
  if (!orig || !dest) return [];
  const fwdKey = `${fromId}>${toId}`;
  const revKey = `${toId}>${fromId}`;
  if (RAIL_VIA[fwdKey]) {
    const raw = [orig.at, ...RAIL_VIA[fwdKey], dest.at].map((p) => [Number(p[0]), Number(p[1])]);
    return smoothCenterline2D(raw, 0.35, 5);
  }
  if (RAIL_VIA[revKey]) {
    const canonical = [dest.at, ...RAIL_VIA[revKey], orig.at].map((p) => [Number(p[0]), Number(p[1])]);
    return smoothCenterline2D(canonical, 0.35, 5).reverse();
  }
  return [
    [Number(orig.at[0]), Number(orig.at[1])],
    [Number(dest.at[0]), Number(dest.at[1])],
  ];
}

/**
 * Cumulative 2D arc-lengths for a sequence of [x, z] coordinates.
 */
function computeCumulativeDists2D(pts2D) {
  const dists = [0];
  let total = 0;
  for (let i = 1; i < pts2D.length; i++) {
    total += Math.hypot(pts2D[i][0] - pts2D[i - 1][0], pts2D[i][1] - pts2D[i - 1][1]);
    dists.push(total);
  }
  return { dists, totalLen: total };
}

/**
 * Sample [x, z] along a 2D polyline at arc-length distance d.
 */
function sample2DAtDist(pts2D, dists, totalLen, d) {
  if (pts2D.length === 0) return [0, 0];
  if (pts2D.length === 1 || totalLen < 1e-9) return [pts2D[0][0], pts2D[0][1]];
  const cd = Math.max(0, Math.min(totalLen, d));
  let idx = 0;
  while (idx < dists.length - 2 && dists[idx + 1] < cd) idx++;
  const d0 = dists[idx];
  const d1 = dists[idx + 1];
  const f = d1 > d0 ? (cd - d0) / (d1 - d0) : 0;
  return [
    pts2D[idx][0] + (pts2D[idx + 1][0] - pts2D[idx][0]) * f,
    pts2D[idx][1] + (pts2D[idx + 1][1] - pts2D[idx][1]) * f,
  ];
}

/**
 * Intersect a 2D polyline against WATER.outer and named island hole polygons.
 * Returns sorted unique hit records { poly, d, x, z }.
 */
function intersectPolylineWithCutBanks(pts2D, dists, bankPolygons) {
  const hits = [];
  for (let i = 0; i < pts2D.length - 1; i++) {
    const [ax, az] = pts2D[i];
    const [bx, bz] = pts2D[i + 1];
    const segLen = dists[i + 1] - dists[i];
    if (segLen < 1e-9) continue;

    for (const poly of bankPolygons) {
      const ring = poly.ring;
      if (!Array.isArray(ring) || ring.length < 3) continue;
      for (let j = 0; j < ring.length; j++) {
        const [cx, cz] = ring[j];
        const [dx, dz] = ring[(j + 1) % ring.length];
        const hit = intersectSegments2D(ax, az, bx, bz, cx, cz, dx, dz);
        if (!hit) continue;
        const d = dists[i] + hit.t * segLen;
        if (!hits.some((h) => Math.abs(h.d - d) < 1e-3)) {
          hits.push({ poly: poly.name, d, x: hit.x, z: hit.z });
        }
      }
    }
  }
  hits.sort((a, b) => a.d - b.d);
  return hits;
}

/**
 * Find local river current direction from RIVER_SPINE and RIVER_BRANCHES so bridge pier
 * cutwaters orient cleanly into the Danube flow.
 */
const RIVER_SEGMENTS = (() => {
  const segs = [];
  const pushLine = (pts) => {
    if (!Array.isArray(pts)) return;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1] });
    }
  };
  pushLine(RIVER_SPINE);
  if (Array.isArray(RIVER_BRANCHES)) {
    for (const br of RIVER_BRANCHES) pushLine(br?.points);
  }
  return segs;
})();

function getChannelFlowAngle(x, z, fallbackAngle = Math.PI * 0.5) {
  let bestDistSq = Infinity;
  let bestAngle = fallbackAngle;
  for (const s of RIVER_SEGMENTS) {
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-9) continue;
    const t = clamp01(((x - s.ax) * dx + (z - s.az) * dz) / lenSq);
    const px = s.ax + t * dx;
    const pz = s.az + t * dz;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestAngle = Math.atan2(-dz, dx);
    }
  }
  return bestAngle;
}

/**
 * Exact piecewise-linear 3D polyline retaining exact RAIL_VIA vertices and distances.
 * Guarantees zero spline overshoot and bit-exact reversed return paths.
 */
class PolylineCurve3 {
  constructor(points3) {
    this.points = points3.map((p) => p.clone());
    this.dists = [0];
    let total = 0;
    for (let i = 1; i < this.points.length; i++) {
      total += this.points[i].distanceTo(this.points[i - 1]);
      this.dists.push(total);
    }
    this.totalLen = total;
  }

  getLength() {
    return this.totalLen;
  }

  _sampleAtDist(dist, extrapolate = false) {
    const pts = this.points;
    const dists = this.dists;
    if (pts.length === 0) {
      return { pos: new THREE.Vector3(), tan: new THREE.Vector3(1, 0, 0) };
    }
    if (pts.length === 1 || this.totalLen < 1e-8) {
      return { pos: pts[0].clone(), tan: new THREE.Vector3(1, 0, 0) };
    }

    if (extrapolate && dist < 0) {
      const tan = new THREE.Vector3().subVectors(pts[1], pts[0]);
      if (tan.lengthSq() > 1e-10) tan.normalize();
      else tan.set(1, 0, 0);
      return { pos: pts[0].clone().addScaledVector(tan, dist), tan };
    }
    if (extrapolate && dist > this.totalLen) {
      const n = pts.length;
      const tan = new THREE.Vector3().subVectors(pts[n - 1], pts[n - 2]);
      if (tan.lengthSq() > 1e-10) tan.normalize();
      else tan.set(1, 0, 0);
      return { pos: pts[n - 1].clone().addScaledVector(tan, dist - this.totalLen), tan };
    }

    const cd = Math.max(0, Math.min(this.totalLen, dist));
    let idx = 0;
    while (idx < dists.length - 2 && dists[idx + 1] < cd) idx++;
    const d0 = dists[idx];
    const d1 = dists[idx + 1];
    const f = d1 > d0 ? (cd - d0) / (d1 - d0) : 0;
    const pos = new THREE.Vector3().lerpVectors(pts[idx], pts[idx + 1], f);
    const tan = new THREE.Vector3().subVectors(pts[idx + 1], pts[idx]);
    if (tan.lengthSq() > 1e-10) tan.normalize();
    else tan.set(1, 0, 0);
    return { pos, tan };
  }

  getPointAt(u) {
    return this._sampleAtDist(clamp01(u) * this.totalLen).pos;
  }

  getTangentAt(u) {
    return this._sampleAtDist(clamp01(u) * this.totalLen).tan;
  }

  getPointAtDist(dist, extrapolate = false) {
    return this._sampleAtDist(dist, extrapolate).pos;
  }

  getTangentAtDist(dist, extrapolate = false) {
    return this._sampleAtDist(dist, extrapolate).tan;
  }

  sampleDistances(maxStep = 0.25, extraDists = []) {
    const raw = [];
    for (let i = 0; i < this.dists.length; i++) raw.push(this.dists[i]);
    for (const ed of extraDists) {
      if (ed >= 0 && ed <= this.totalLen) raw.push(ed);
    }
    if (maxStep > 0 && this.totalLen > 0) {
      const steps = Math.ceil(this.totalLen / maxStep);
      for (let i = 1; i < steps; i++) raw.push((this.totalLen * i) / steps);
    }
    raw.sort((a, b) => a - b);
    const out = [];
    for (const d of raw) {
      if (out.length === 0 || d - out[out.length - 1] > 1e-4) out.push(d);
    }
    if (out.length === 1) out.push(this.totalLen);
    return out;
  }
}

/**
 * Sample a 3D ribbon following exact polyline corners with clamped miter joins
 * so rails, ballast, overlays, and ice roads stay watertight even around sharp 90° turns.
 */
function buildRibbonGeometry(curve, opts = {}) {
  const {
    segments = 48,
    bottomWidth = 0.34,
    topWidth = 0.25,
    yBottomOffset = -0.08,
    yTopOffset = -0.032,
    clampBottomToBoard = false,
    offsetX = 0,
    skipFn = null,
    extraDists = [],
    heightOffsetAt = null,
    widthScaleAt = null,
  } = opts;

  const positions = [];
  const uvs = [];
  const indices = [];

  const totalLen = Math.max(1e-6, curve.getLength());

  const maxStep = totalLen / Math.max(4, segments);
  const sampleDists = typeof curve.sampleDistances === 'function'
    ? curve.sampleDistances(maxStep, extraDists)
    : Array.from({ length: segments + 1 }, (_, i) => (i / segments) * totalLen);

  const pts = sampleDists.map((d) =>
    typeof curve.getPointAtDist === 'function'
      ? curve.getPointAtDist(d)
      : curve.getPointAt(d / totalLen)
  );
  const count = pts.length;
  if (count < 2) {
    const empty = new THREE.BufferGeometry();
    empty.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
    empty.setIndex([]);
    return empty;
  }

  // Per-segment right unit vectors in XZ
  const segRights = [];
  for (let i = 0; i < count - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dz = pts[i + 1].z - pts[i].z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-7) {
      segRights.push(new THREE.Vector3(-dz / len, 0, dx / len));
    } else {
      segRights.push(segRights.length > 0 ? segRights[segRights.length - 1].clone() : new THREE.Vector3(0, 0, 1));
    }
  }

  // Clamped bisector normals for clean sharp-corner ribbons
  const rights = [];
  for (let i = 0; i < count; i++) {
    if (i === 0) {
      rights.push(segRights[0].clone());
    } else if (i === count - 1) {
      rights.push(segRights[count - 2].clone());
    } else {
      const r0 = segRights[i - 1];
      const r1 = segRights[i];
      const bis = new THREE.Vector3().addVectors(r0, r1);
      if (bis.lengthSq() < 1e-6) {
        rights.push(r1.clone());
      } else {
        bis.normalize();
        const dot = Math.max(0.62, bis.dot(r1));
        const scale = Math.min(1.38, 1 / dot);
        rights.push(bis.multiplyScalar(scale));
      }
    }
  }

  const pushVertex = (p, r, lat, y, uvU, uvV) => {
    positions.push(p.x + r.x * lat, y, p.z + r.z * lat);
    uvs.push(uvU, uvV);
  };
  const pushSection = (p, r, d) => {
    const y = p.y + (heightOffsetAt?.(d) ?? 0);
    const bottom = y + yBottomOffset;
    const yb = clampBottomToBoard ? Math.max(BOARD_TOP_Y - 0.002, bottom) : bottom;
    const yt = y + yTopOffset;
    const scale = widthScaleAt?.(d) ?? 1;
    const hb = bottomWidth * 0.5 * scale;
    const ht = topWidth * 0.5 * scale;
    pushVertex(p, r, offsetX - hb, yb, d, 0);
    pushVertex(p, r, offsetX - ht, yt, d, 0.25);
    pushVertex(p, r, offsetX + ht, yt, d, 0.75);
    pushVertex(p, r, offsetX + hb, yb, d, 1);
  };

  let vCursor = 0;
  for (let i = 0; i < count - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const dMid = (sampleDists[i] + sampleDists[i + 1]) * 0.5;
    if (skipFn) {
      const pMid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
      if (skipFn(pMid, dMid / totalLen, dMid)) continue;
    }

    pushSection(p0, rights[i], sampleDists[i]);
    pushSection(p1, rights[i + 1], sampleDists[i + 1]);

    const a = vCursor;
    const b = vCursor + 4;
    indices.push(a + 0, a + 1, b + 0, a + 1, b + 1, b + 0);
    indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
    vCursor += 8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pure, zero-DOM Three.js railway, war column, crossing, ice road, targeting arc & supply overlay
 * manager for Bread & Iron — The Danube Crisis, 1887 (Wave 4: 16-Province Danube Bend).
 */
export function createRailNetwork(provinces, edges, modelFn) {
  const group = new THREE.Group();
  group.name = 'railNetwork';

  let disposed = false;

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTextures = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };

  const makeStdMat = (color, opts = {}) =>
    trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.12, ...opts }));
  const makeBasicMat = (color, opts = {}) =>
    trackMat(new THREE.MeshBasicMaterial({ color, ...opts }));

  const MATS = {
    ink: makeStdMat(PALETTE.ink, { roughness: 0.85, metalness: 0.08 }),
    ballast: makeStdMat(PALETTE.ballast, { roughness: 0.94, metalness: 0.02 }),
    timber: makeStdMat(PALETTE.timber, { roughness: 0.88, metalness: 0.04 }),
    timberLight: makeStdMat(PALETTE.timberLight, { roughness: 0.82, metalness: 0.04 }),
    brassRail: makeStdMat(PALETTE.brass, { roughness: 0.34, metalness: 0.65 }),
    brassGusset: makeStdMat(PALETTE.brassGusset, { roughness: 0.36, metalness: 0.6 }),
    iron: makeStdMat(PALETTE.iron, { roughness: 0.48, metalness: 0.56 }),
    ironDark: makeStdMat(PALETTE.ironDark, { roughness: 0.55, metalness: 0.5 }),
    flangeBright: makeStdMat(PALETTE.flangeBright, { roughness: 0.38, metalness: 0.35 }),
    railTop: makeStdMat(PALETTE.railTop, {
      roughness: 0.26,
      metalness: 0.5,
      emissive: PALETTE.railTop,
      emissiveIntensity: 0.16,
    }),
    quayCopper: makeStdMat(PALETTE.quayCopper, { roughness: 0.5, metalness: 0.38 }),
    quayCopperDark: makeStdMat(PALETTE.quayCopperDark, { roughness: 0.58, metalness: 0.32 }),
    bufferCrimson: makeStdMat(PALETTE.bufferCrimson, { roughness: 0.62, metalness: 0.16 }),
    stone: makeStdMat(PALETTE.stone, { roughness: 0.9, metalness: 0.04 }),
    stoneDark: makeStdMat(PALETTE.stoneDark, { roughness: 0.92, metalness: 0.04 }),
    iceSnow: makeStdMat(PALETTE.iceSnow, { roughness: 0.78, metalness: 0.04 }),
    iceRut: makeStdMat(PALETTE.iceRut, { roughness: 0.72, metalness: 0.08 }),
    iceRail: makeStdMat(PALETTE.steel, { roughness: 0.38, metalness: 0.55 }),
    fordCauseway: makeStdMat(PALETTE.fordCauseway, { roughness: 0.6, metalness: 0.04, transparent: true, opacity: 0.96 }),
    fordCausewayEdge: makeStdMat(PALETTE.fordCausewayEdge, { roughness: 0.7, metalness: 0.04 }),
    fordRut: makeStdMat(PALETTE.fordRut, { roughness: 0.9, metalness: 0.02 }),
    ballastEdge: makeStdMat(PALETTE.ballastEdge, { roughness: 0.82, metalness: 0.04 }),
    brassMarker: makeStdMat(PALETTE.brassGusset, { roughness: 0.35, metalness: 0.65 }),
    westSupply: makeBasicMat(PALETTE.westLight, { transparent: true, opacity: 0.48, depthWrite: false }),
    eastSupply: makeBasicMat(PALETTE.east, { transparent: true, opacity: 0.48, depthWrite: false }),
    amberCut: makeStdMat(PALETTE.amber, {
      emissive: PALETTE.amber,
      emissiveIntensity: 0.45,
      roughness: 0.42,
      metalness: 0.2,
    }),
    amberBright: makeBasicMat(PALETTE.wheat),
    chock: makeStdMat(PALETTE.chockWood, { roughness: 0.85, metalness: 0.06 }),
    idlePad: makeBasicMat(PALETTE.idlePad, { transparent: true, opacity: 0.35, depthWrite: false }),
    activePad: makeBasicMat(PALETTE.activePad, { transparent: true, opacity: 0.45, depthWrite: false }),
  };

  // Index provinces and water cut-bank polygons from layout
  const provMap = new Map();
  for (const p of provinces) {
    provMap.set(p.id, p);
  }

  const bankPolygons = [];
  if (WATER?.outer) {
    bankPolygons.push({ name: 'outer', ring: WATER.outer });
  }
  if (Array.isArray(WATER?.holes)) {
    for (const holeId of WATER.holes) {
      const holeProv = provMap.get(holeId);
      if (holeProv?.polygon) {
        bankPolygons.push({ name: holeId, ring: holeProv.polygon });
      }
    }
  }

  const findCapitalId = (side) => {
    const cap = provinces.find((p) => p.terrain === 'capital' && p.owner === side);
    if (cap) return cap.id;
    return provinces.find((p) => p.owner === side)?.id || provinces[0]?.id || null;
  };
  const capIds = {
    west: findCapitalId('west'),
    east: findCapitalId('east'),
  };

  function getProvPos(id, y = RAIL_CROWN_Y) {
    const p = provMap.get(id);
    if (!p) return new THREE.Vector3(0, y, 0);
    return new THREE.Vector3(p.at[0], y, p.at[1]);
  }

  // W5-A: garrison / soldier-stand origin (stands sit at p.at[1] + 1.15; badges project from the same anchor)
  function getStandPos(id, y = ARC_STAND_Y) {
    const p = provMap.get(id);
    if (!p) return new THREE.Vector3(0, y, 0);
    return new THREE.Vector3(p.at[0], y, p.at[1] + STAND_OFFSET_Z);
  }

  // W5.1-A: land on the attacker's clock face (West 9 o'clock / East 3 o'clock) when it approaches
  // from that flank; otherwise fall back to the chord rim landing.
  function clockLanding(originPos, targetPos, rimRadius, side) {
    const dx = originPos.x - targetPos.x;
    const dz = originPos.z - targetPos.z;
    const sign = side === 'west' ? -1 : side === 'east' ? 1 : 0;
    if (sign !== 0 && Math.sign(dx) === sign && Math.abs(dx) > Math.abs(dz) * 0.35) {
      return new THREE.Vector3(targetPos.x + sign * rimRadius, targetPos.y, targetPos.z);
    }
    const len = Math.hypot(dx, dz) || 1;
    const pull = Math.min(rimRadius, len * 0.45);
    return new THREE.Vector3(targetPos.x + (dx / len) * pull, targetPos.y, targetPos.z + (dz / len) * pull);
  }

  // Flat breech washer ring at the firing stand (renders just under the projected DOM badges).
  function buildBreechWasher(pos, color, geoList, matList, parent) {
    const geo = new THREE.RingGeometry(0.12, 0.20, 20);
    geo.rotateX(-Math.PI / 2);
    geoList.push(geo);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
    });
    matList.push(mat);
    const washer = new THREE.Mesh(geo, mat);
    washer.name = 'breechWasher';
    washer.renderOrder = OVERLAY_RENDER_ORDER - 1;
    washer.position.set(pos.x, pos.y + 0.004, pos.z);
    parent.add(washer);
    return washer;
  }

  // Layer groups
  const tracksLayer = new THREE.Group();
  tracksLayer.name = 'railsTracks';
  const bridgesLayer = new THREE.Group();
  bridgesLayer.name = 'railsBridges';
  const sidingsLayer = new THREE.Group();
  sidingsLayer.name = 'railsSidings';
  const supplyLayer = new THREE.Group();
  supplyLayer.name = 'railsSupply';
  const cutLayer = new THREE.Group();
  cutLayer.name = 'railsCutMarkers';
  const previewLayer = new THREE.Group();
  previewLayer.name = 'railsPreview';
  const threatLayer = new THREE.Group();
  let resolvingLock = false; // W5.1-A: arrows suppressed while combat resolves
  threatLayer.name = 'railsThreatArc';
  const stagingLayer = new THREE.Group();
  stagingLayer.name = 'railsStaging';
  const transientLayer = new THREE.Group();
  transientLayer.name = 'railsTransient';
  const flashLayer = new THREE.Group();
  flashLayer.name = 'railsCutFlashes';

  group.add(
    tracksLayer,
    bridgesLayer,
    sidingsLayer,
    supplyLayer,
    cutLayer,
    previewLayer,
    threatLayer,
    stagingLayer,
    transientLayer,
    flashLayer
  );

  // Build primitives
  function addBoxMesh(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addStrut(parent, a, b, thickness, mat, widthZ = thickness) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) return null;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, thickness, widthZ)), mat);
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(1, 0, 0),
      dir.clone().normalize()
    );
    mesh.quaternion.copy(q);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function buildTrackGeometryOnCurve(parent, curve, opts = {}) {
    const {
      ballast = true,
      skipBallastFn = null,
      skipSleepersFn = null,
      skipRailsFn = null,
      extraDists = [],
      sleeperSpacing = 0.24,
      sleeperWidth = 0.30,
      sleeperMat = MATS.timber,
      railMat = MATS.brassRail,
      ballastBottomW = 0.44,
      ballastTopW = 0.32,
      inkCurb = false,
      ballastHeightAt = null,
      railHeightAt = null,
      railWidthAt = null,
    } = opts;

    const len = curve.getLength();
    const segs = Math.max(12, Math.ceil(len * 8));

    if (ballast) {
      const geo = trackGeo(
        buildRibbonGeometry(curve, {
          segments: segs,
          bottomWidth: ballastBottomW,
          topWidth: ballastTopW,
          yBottomOffset: -0.085,
          yTopOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.008,
          clampBottomToBoard: true,
          skipFn: skipBallastFn,
          extraDists,
          heightOffsetAt: ballastHeightAt,
        })
      );
      const mesh = new THREE.Mesh(geo, MATS.ballast);
      mesh.receiveShadow = true;
      parent.add(mesh);
      // W5.1-A: gentle pale shoulder edge highlight on both ballast edges
      for (const sgn of [-1, 1]) {
        const edgeGeo = trackGeo(
          buildRibbonGeometry(curve, {
            segments: segs,
            bottomWidth: 0.034,
            topWidth: 0.024,
            yBottomOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.002,
            yTopOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.012,
            offsetX: sgn * (ballastTopW * 0.5 - 0.012),
            skipFn: skipBallastFn,
            extraDists,
            heightOffsetAt: ballastHeightAt,
          })
        );
        const edge = new THREE.Mesh(edgeGeo, MATS.ballastEdge);
        edge.name = 'railEdgeHighlight';
        parent.add(edge);
      }
    }

    if (inkCurb) {
      for (const sgn of [-1, 1]) {
        const curbGeo = trackGeo(
          buildRibbonGeometry(curve, {
            segments: segs,
            bottomWidth: 0.04,
            topWidth: 0.028,
            yBottomOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT - 0.012,
            yTopOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.014,
            offsetX: sgn * (ballastTopW * 0.5 + 0.01),
            skipFn: skipBallastFn,
            extraDists,
          })
        );
        parent.add(new THREE.Mesh(curbGeo, MATS.ink));
      }
    }

    // Wooden sleepers aligned to exact polyline pitch & yaw
    const count = Math.max(3, Math.floor(len / sleeperSpacing));
    const dummy = new THREE.Object3D();
    const transforms = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const d = u * len;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      if (skipSleepersFn && skipSleepersFn(p, u, d, t)) continue;
      dummy.position.set(p.x, p.y - RAIL_HEIGHT - SLEEPER_THICKNESS * 0.45, p.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(0, headingFromTangent(t), pitchFromTangent(t));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      transforms.push(dummy.matrix.clone());
    }

    if (transforms.length > 0) {
      const sleeperGeo = trackGeo(new THREE.BoxGeometry(SLEEPER_LENGTH, SLEEPER_THICKNESS, sleeperWidth));
      const inst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, transforms.length);
      inst.receiveShadow = true;
      for (let i = 0; i < transforms.length; i++) inst.setMatrixAt(i, transforms[i]);
      inst.instanceMatrix.needsUpdate = true;
      parent.add(inst);
    }

    // Double brass/steel rails crowning cleanly at p.y
    for (const sgn of [-1, 1]) {
      const railGeo = trackGeo(
        buildRibbonGeometry(curve, {
          segments: segs,
          bottomWidth: RAIL_WIDTH * 1.18,
          topWidth: RAIL_WIDTH * 0.88,
          yBottomOffset: -RAIL_HEIGHT,
          yTopOffset: 0,
          offsetX: sgn * RAIL_HALF_GAUGE,
          skipFn: skipRailsFn,
          extraDists,
          heightOffsetAt: railHeightAt,
          widthScaleAt: railWidthAt,
        })
      );
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.castShadow = true;
      rail.receiveShadow = true;
      parent.add(rail);

      // W6.1-A crisp metallic #ebe6da rail-top sheen so East tracks read unmistakably in color & grayscale
      const crownGeo = trackGeo(
        buildRibbonGeometry(curve, {
          segments: segs,
          bottomWidth: RAIL_WIDTH * 0.68,
          topWidth: RAIL_WIDTH * 0.50,
          yBottomOffset: -0.005,
          yTopOffset: 0.003,
          offsetX: sgn * RAIL_HALF_GAUGE,
          skipFn: skipRailsFn,
          extraDists,
          heightOffsetAt: railHeightAt,
          widthScaleAt: railWidthAt,
        })
      );
      const crown = new THREE.Mesh(crownGeo, MATS.railTop);
      crown.receiveShadow = true;
      parent.add(crown);
    }
  }

  // Tracking registries
  const edgeRecords = [];
  const edgeByPair = new Map();
  const fordMasts = [];
  const signals = [];
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.042, 0.58, 6));
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.39, 0.093, 0.059));
  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.067, 0.098, 0.066));
  const lensGeo = trackGeo(new THREE.SphereGeometry(0.064, 8, 6));
  const bladeRed = makeStdMat(PALETTE.kruppCrimson, { emissive: 0x9c180c, emissiveIntensity: 0.35 });
  const stripeIvory = makeBasicMat(PALETTE.cream);
  const stopLens = makeBasicMat(0xd63321);
  const clearLens = makeBasicMat(0xc7ff83);
  const bridgeLanternRecords = [];
  const trussBridges = [];
  let fordCrossing = null;

  // Lower-quadrant semaphore. The Ford keeps its separate ownership pennant and ice lantern.
  function buildSignalMast(x, z, facingSign, ford = false) {
    const mast = new THREE.Group();
    mast.position.set(x, 0, z);
    const blade = new THREE.Group();
    blade.name = 'semaphore-blade';
    blade.position.set(0, 0.52, 0.05);
    const bar = new THREE.Mesh(bladeGeo, bladeRed);
    bar.position.x = 0.185 * facingSign;
    const stripe = new THREE.Mesh(stripeGeo, stripeIvory);
    stripe.position.x = 0.287 * facingSign;
    blade.add(bar, stripe);
    const lens = new THREE.Mesh(lensGeo, stopLens);
    lens.name = 'semaphore-lamp';
    lens.position.set(0, 0.52, 0.111);
    mast.add(blade, lens);
    mast.userData.signal = { blade, lens, facingSign, lift: 0, requested: false };
    signals.push(mast.userData.signal);
    if (!ford) {
      const post = new THREE.Mesh(postGeo, MATS.ironDark);
      post.position.y = 0.29;
      mast.add(post);
      return mast;
    }

    addBoxMesh(mast, 0.16, 0.14, 0.16, MATS.stoneDark, 0, 0.06, 0);
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.026, 0.96, 8)),
      MATS.brassGusset
    );
    pole.position.y = 0.56;
    pole.castShadow = true;
    mast.add(pole);

    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 8, 8)), MATS.brassGusset);
    finial.position.y = 1.05;
    mast.add(finial);

    const lampHouse = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.062, 0.11, 8)),
      MATS.ironDark
    );
    lampHouse.position.y = 0.72;
    mast.add(lampHouse);

    const lampMat = makeStdMat(PALETTE.ironDark, {
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.15,
    });
    const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.054, 10, 8)), lampMat);
    lamp.position.y = 0.72;
    mast.add(lamp);

    const haloMat = makeBasicMat(PALETTE.amberLantern, {
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 10, 8)), haloMat);
    halo.position.y = 0.72;
    halo.visible = false;
    mast.add(halo);

    const pennantShape = new THREE.Shape();
    pennantShape.moveTo(0, 0.09);
    pennantShape.lineTo(0.32 * facingSign, 0);
    pennantShape.lineTo(0, -0.09);
    pennantShape.closePath();
    const pennantGeo = trackGeo(new THREE.ExtrudeGeometry(pennantShape, { depth: 0.014, bevelEnabled: false }));
    pennantGeo.translate(0, 0, -0.007);

    const pennantMat = makeStdMat(PALETTE.ironDark, { roughness: 0.65, metalness: 0.15 });
    const pennantPivot = new THREE.Group();
    pennantPivot.position.set(0, 0.91, 0);
    const pennant = new THREE.Mesh(pennantGeo, pennantMat);
    pennant.castShadow = true;
    pennantPivot.add(pennant);
    mast.add(pennantPivot);

    mast.userData.state = 'closed';
    mast.userData.basePhase = x * 1.4 + z * 0.8;
    mast.userData.pennantPivot = pennantPivot;
    mast.userData.setMode = (mode, side) => {
      mast.userData.state = mode;
      if (mode === 'closed') {
        lampMat.color.setHex(PALETTE.ironDark);
        lampMat.emissive.setHex(0x000000);
        lampMat.emissiveIntensity = 0;
        halo.visible = false;
        haloMat.opacity = 0;
        pennantMat.color.setHex(PALETTE.ironDark);
        pennantMat.emissive.setHex(0x000000);
        pennantMat.emissiveIntensity = 0;
        pennantPivot.rotation.z = -0.52 * facingSign;
      } else if (mode === 'ice') {
        lampMat.color.setHex(PALETTE.iceCyan);
        lampMat.emissive.setHex(PALETTE.iceCyan);
        lampMat.emissiveIntensity = 1.6;
        haloMat.color.setHex(PALETTE.amberLantern);
        haloMat.opacity = 0.42;
        halo.visible = true;
        pennantMat.color.setHex(PALETTE.iceSnow);
        pennantMat.emissive.setHex(PALETTE.iceCyan);
        pennantMat.emissiveIntensity = 0.28;
        pennantPivot.rotation.z = 0;
      } else {
        const col = ownerColor(side);
        const bright = ownerAccent(side);
        lampMat.color.setHex(bright);
        lampMat.emissive.setHex(PALETTE.amberLantern);
        lampMat.emissiveIntensity = 1.65;
        haloMat.color.setHex(PALETTE.amberLantern);
        haloMat.opacity = 0.4;
        halo.visible = true;
        pennantMat.color.setHex(col);
        pennantMat.emissive.setHex(col);
        pennantMat.emissiveIntensity = 0.2;
        pennantPivot.rotation.z = 0;
      }
    };
    mast.userData.setMode('closed', null);
    fordMasts.push(mast);
    return mast;
  }

  /**
   * Build a stone pier with river-aligned cutwaters seated strictly to RIVER_BED_Y (-0.40).
   */
  function addSeatedRiverPier(parent, x, z, deckY, widthAlong, widthAcross, trackYaw, cutwater = true) {
    const pierHeight = deckY - RIVER_BED_Y;
    const pierCenterY = (deckY + RIVER_BED_Y) * 0.5;
    const pierGroup = new THREE.Group();
    pierGroup.position.set(x, 0, z);
    pierGroup.userData.isBridgePier = true;

    const flowYaw = cutwater ? getChannelFlowAngle(x, z, trackYaw + Math.PI * 0.5) : trackYaw;
    pierGroup.rotation.y = cutwater ? trackYaw : trackYaw;

    addBoxMesh(pierGroup, widthAlong, pierHeight, widthAcross, MATS.stone, 0, pierCenterY, 0);
    addBoxMesh(pierGroup, widthAlong + 0.08, 0.052, widthAcross + 0.08, MATS.flangeBright, 0, deckY - 0.036, 0);
    addBoxMesh(pierGroup, widthAlong + 0.05, 0.044, widthAcross + 0.05, MATS.stoneDark, 0, WATER_Y + 0.06, 0);

    if (cutwater) {
      const cutGeo = trackGeo(new THREE.CylinderGeometry(widthAlong * 0.46, widthAlong * 0.62, pierHeight - 0.04, 4));
      for (const wz of [-1, 1]) {
        const cut = new THREE.Mesh(cutGeo, MATS.stone);
        cut.position.set(0, pierCenterY - 0.02, wz * (widthAcross * 0.5));
        cut.rotation.y = Math.PI * 0.25 + (flowYaw - (trackYaw + Math.PI * 0.5)) * 0.2;
        cut.castShadow = true;
        cut.receiveShadow = true;
        pierGroup.add(cut);
      }
    }

    parent.add(pierGroup);
    return pierGroup;
  }

  /**
   * Build portal lantern pair with flare state for crossing war trains.
   */
  function addPortalLanterns(parent, pPos, rightVec, deckY, trussZ, lampMat, haloMat, halosOut) {
    for (const sgn of [-1, 1]) {
      const lx = pPos.x + rightVec.x * sgn * trussZ;
      const lz = pPos.z + rightVec.z * sgn * trussZ;
      const globe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 8, 6)), lampMat);
      globe.position.set(lx, deckY + 0.30, lz);
      parent.add(globe);

      const halo = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 8, 6)), haloMat);
      halo.position.set(lx, deckY + 0.30, lz);
      parent.add(halo);
      halosOut.push(halo);
    }
  }

  /**
   * Curved polyline-following riveted soot-black/gunmetal iron truss bridge
   * (Gorge Viaduct `visegrad <-> nagymaros` and Iron Bridges `wHub <-> island`, `island <-> eHub`).
   * Bright `#e8e4d8` top flanges for crisp grayscale readability; piers seated to y = -0.40.
   */
  function buildCurvedIronTrussBridge(curve, dStart, dEnd, edgePairKey) {
    const bridge = new THREE.Group();
    bridge.name = `ironTrussBridge:${edgePairKey}`;
    const spanLen = Math.max(0.8, dEnd - dStart);
    const deckY = BRIDGE_DECK_Y;
    const deckHalfW = 0.31;
    const trussZ = 0.315;
    const bays = Math.max(4, Math.min(10, Math.round(spanLen / 0.68)));

    const bayPts = [];
    const bayRights = [];
    const bayYaws = [];
    const topYs = [];

    for (let i = 0; i <= bays; i++) {
      const f = i / bays;
      const d = dStart + spanLen * f;
      const p = curve.getPointAtDist(d);
      p.y = deckY;
      const t = curve.getTangentAtDist(d);
      const r = new THREE.Vector3(-t.z, 0, t.x);
      if (r.lengthSq() > 1e-6) r.normalize();
      else r.set(0, 0, 1);

      const norm = Math.abs(f * 2 - 1);
      const archLift = i === 0 || i === bays ? 0.04 : 0.70 + (1 - norm * norm) * (spanLen > 3 ? 0.28 : 0.18);
      bayPts.push(p);
      bayRights.push(r);
      bayYaws.push(headingFromTangent(t));
      topYs.push(deckY + archLift);
    }

    // End masonry abutments seated strictly at actual cut-bank intersections down to y = -0.40
    for (const endIdx of [0, bays]) {
      const ep = bayPts[endIdx];
      const yaw = bayYaws[endIdx];
      const r = bayRights[endIdx];
      const abut = addSeatedRiverPier(bridge, ep.x, ep.z, deckY, 0.38, 0.96, yaw, false);
      for (const wz of [-0.41, 0.41]) {
        const px = ep.x + r.x * wz;
        const pz = ep.z + r.z * wz;
        addBoxMesh(bridge, 0.11, 0.28, 0.11, MATS.stoneDark, px, deckY + 0.10, pz, 0, yaw, 0);
        addBoxMesh(bridge, 0.13, 0.04, 0.13, MATS.flangeBright, px, deckY + 0.26, pz, 0, yaw, 0);
      }
      abut.userData.isAbutment = true;
    }

    // Intermediate river piers with cutwaters seated down to y = -0.40
    const pierIndices = spanLen > 3 ? [2, 4, 6].filter((i) => i < bays) : [Math.floor(bays * 0.5)];
    for (const pi of pierIndices) {
      const pp = bayPts[pi];
      addSeatedRiverPier(bridge, pp.x, pp.z, deckY, 0.22, 0.80, bayYaws[pi], true);
    }

    // Bay-by-bay curved trusswork, open stringers, Pratt X-diagonals & bright top flanges
    for (let i = 0; i < bays; i++) {
      const p0 = bayPts[i];
      const p1 = bayPts[i + 1];
      const r0 = bayRights[i];
      const r1 = bayRights[i + 1];
      const yaw0 = bayYaws[i];

      // Cross floorbeam
      addBoxMesh(bridge, 0.045, 0.045, deckHalfW * 2 + 0.08, MATS.ironDark, p0.x, deckY - 0.068, p0.z, 0, yaw0, 0);

      // Open longitudinal steel deck stringers (daylight shines through onto river!)
      for (const sz of [-0.10, 0.10, -deckHalfW, deckHalfW]) {
        const s0 = new THREE.Vector3(p0.x + r0.x * sz, deckY - 0.056, p0.z + r0.z * sz);
        const s1 = new THREE.Vector3(p1.x + r1.x * sz, deckY - 0.056, p1.z + r1.z * sz);
        addStrut(bridge, s0, s1, 0.054, MATS.iron, 0.042);
      }
      // Crisp bright outer deck fascia trim for grayscale readability
      for (const sz of [-deckHalfW - 0.022, deckHalfW + 0.022]) {
        const f0 = new THREE.Vector3(p0.x + r0.x * sz, deckY - 0.026, p0.z + r0.z * sz);
        const f1 = new THREE.Vector3(p1.x + r1.x * sz, deckY - 0.026, p1.z + r1.z * sz);
        addStrut(bridge, f0, f1, 0.026, MATS.flangeBright, 0.018);
      }

      for (const sgn of [-1, 1]) {
        const off = sgn * trussZ;
        const p0b = new THREE.Vector3(p0.x + r0.x * off, deckY - 0.01, p0.z + r0.z * off);
        const p1b = new THREE.Vector3(p1.x + r1.x * off, deckY - 0.01, p1.z + r1.z * off);
        const p0t = new THREE.Vector3(p0.x + r0.x * off, topYs[i], p0.z + r0.z * off);
        const p1t = new THREE.Vector3(p1.x + r1.x * off, topYs[i + 1], p1.z + r1.z * off);

        // Lower & upper gunmetal/soot-black chords
        addStrut(bridge, p0b, p1b, 0.050, MATS.ironDark);
        addStrut(bridge, p0t, p1t, 0.052, MATS.iron, 0.058);

        // BRIGHT #e8e4d8 top flange cap strip (crisp grayscale silhouette against pale water!)
        addStrut(
          bridge,
          new THREE.Vector3(p0t.x, p0t.y + 0.036, p0t.z),
          new THREE.Vector3(p1t.x, p1t.y + 0.036, p1t.z),
          0.028,
          MATS.flangeBright,
          0.090
        );

        // Vertical posts & riveted brass gussets
        if (i > 0) {
          addStrut(bridge, p0b, p0t, 0.038, MATS.iron);
          addBoxMesh(bridge, 0.085, 0.085, 0.068, MATS.brassGusset, p0t.x, p0t.y, p0t.z, 0, yaw0, 0, false);
        }

        // Open Pratt X-diagonals / end portals
        if (i > 0 && i < bays - 1) {
          addStrut(bridge, p0b, p1t, 0.028, MATS.iron);
          addStrut(bridge, p1b, p0t, 0.028, MATS.iron);
          const mid = new THREE.Vector3().addVectors(p0b, p1t).multiplyScalar(0.5);
          addBoxMesh(bridge, 0.058, 0.058, 0.044, MATS.brassGusset, mid.x, mid.y, mid.z, 0, yaw0, 0, false);
        } else if (i === 0) {
          addStrut(bridge, p0b, p1t, 0.054, MATS.ironDark);
        } else {
          addStrut(bridge, p0t, p1b, 0.054, MATS.ironDark);
        }
      }

      // Overhead portal tie beams + bright cap strips + sway X-bracing
      if (i > 0) {
        const l0 = new THREE.Vector3(p0.x - r0.x * trussZ, topYs[i], p0.z - r0.z * trussZ);
        const r0t = new THREE.Vector3(p0.x + r0.x * trussZ, topYs[i], p0.z + r0.z * trussZ);
        addStrut(bridge, l0, r0t, 0.042, MATS.ironDark);
        addStrut(
          bridge,
          new THREE.Vector3(l0.x, l0.y + 0.032, l0.z),
          new THREE.Vector3(r0t.x, r0t.y + 0.032, r0t.z),
          0.022,
          MATS.flangeBright,
          0.068
        );
        if (i < bays - 1) {
          const l1 = new THREE.Vector3(p1.x - r1.x * trussZ, topYs[i + 1], p1.z - r1.z * trussZ);
          const r1t = new THREE.Vector3(p1.x + r1.x * trussZ, topYs[i + 1], p1.z + r1.z * trussZ);
          addStrut(bridge, l0, r1t, 0.022, MATS.brassGusset);
          addStrut(bridge, r0t, l1, 0.022, MATS.brassGusset);
        }
      }
    }

    // Final cross floorbeam at dEnd
    addBoxMesh(
      bridge,
      0.045,
      0.045,
      deckHalfW * 2 + 0.08,
      MATS.ironDark,
      bayPts[bays].x,
      deckY - 0.068,
      bayPts[bays].z,
      0,
      bayYaws[bays],
      0
    );

    // Bridge portal lanterns that flare bright amber when a war train crosses!
    const lampMat = makeStdMat(PALETTE.amberCore, {
      emissive: PALETTE.amberLantern,
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.1,
    });
    const haloMat = makeBasicMat(PALETTE.amberLantern, {
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const halos = [];
    addPortalLanterns(bridge, bayPts[0], bayRights[0], deckY, trussZ, lampMat, haloMat, halos);
    addPortalLanterns(bridge, bayPts[bays], bayRights[bays], deckY, trussZ, lampMat, haloMat, halos);

    bridgeLanternRecords.push({
      pairKey: edgePairKey,
      dStart,
      dEnd,
      lampMat,
      haloMat,
      halos,
      flare: 0,
    });

    return bridge;
  }

  /**
   * Curved green-copper (#486e66) stone-arch quay viaduct for Free Port (`wWorks <-> port`, `port <-> eWorks`).
   * Remains rail-open year-round; masonry piers seated strictly to y = -0.40.
   */
  function buildCurvedQuayViaduct(curve, dStart, dEnd, edgePairKey) {
    const viaduct = new THREE.Group();
    viaduct.name = `quayViaduct:${edgePairKey}`;
    const spanLen = Math.max(0.8, dEnd - dStart);
    const deckY = BRIDGE_DECK_Y;
    const deckHalfW = 0.31;
    const arches = 3;

    const pts = [];
    const rights = [];
    const yaws = [];
    for (let i = 0; i <= arches; i++) {
      const d = dStart + (spanLen * i) / arches;
      const p = curve.getPointAtDist(d);
      p.y = deckY;
      const t = curve.getTangentAtDist(d);
      const r = new THREE.Vector3(-t.z, 0, t.x);
      if (r.lengthSq() > 1e-6) r.normalize();
      else r.set(0, 0, 1);
      pts.push(p);
      rights.push(r);
      yaws.push(headingFromTangent(t));
    }

    // Masonry end abutments and intermediate piers seated strictly down to y = -0.40
    for (let i = 0; i <= arches; i++) {
      const isEnd = i === 0 || i === arches;
      const p = pts[i];
      const pier = addSeatedRiverPier(
        viaduct,
        p.x,
        p.z,
        deckY,
        isEnd ? 0.34 : 0.17,
        isEnd ? 0.88 : 0.74,
        yaws[i],
        !isEnd
      );
      if (isEnd) pier.userData.isAbutment = true;
    }

    // Open green-copper stone-arch bays + limestone coping flanges + riveted copper side railings
    for (let i = 0; i < arches; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const r0 = rights[i];
      const r1 = rights[i + 1];
      const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
      const bayLen = p0.distanceTo(p1);
      const yaw = headingFromTangent(new THREE.Vector3().subVectors(p1, p0).normalize());

      const archRadius = Math.max(0.18, bayLen * 0.42);
      const archGeo = trackGeo(new THREE.TorusGeometry(archRadius, 0.052, 6, 14, Math.PI));
      for (const az of [-0.26, 0.26]) {
        const ring = new THREE.Mesh(archGeo, MATS.quayCopper);
        ring.position.set(
          mid.x + (r0.x + r1.x) * 0.5 * az,
          deckY - 0.36,
          mid.z + (r0.z + r1.z) * 0.5 * az
        );
        ring.rotation.y = yaw;
        ring.castShadow = true;
        ring.receiveShadow = true;
        viaduct.add(ring);
      }

      // Riveted green-copper keystone tie plate + deck slab
      addBoxMesh(viaduct, 0.09, 0.09, 0.62, MATS.quayCopperDark, mid.x, deckY - 0.085, mid.z, 0, yaw, 0);
      addBoxMesh(viaduct, bayLen + 0.12, 0.072, deckHalfW * 2 + 0.08, MATS.stoneDark, mid.x, deckY - 0.068, mid.z, 0, yaw, 0);

      // Bright limestone coping flanges + green-copper riveted railings
      for (const sgn of [-1, 1]) {
        const pz = sgn * (deckHalfW + 0.045);
        const f0 = new THREE.Vector3(p0.x + r0.x * pz, deckY - 0.015, p0.z + r0.z * pz);
        const f1 = new THREE.Vector3(p1.x + r1.x * pz, deckY - 0.015, p1.z + r1.z * pz);
        addStrut(viaduct, f0, f1, 0.042, MATS.flangeBright, 0.068);

        const rail0 = new THREE.Vector3(f0.x, deckY + 0.145, f0.z);
        const rail1 = new THREE.Vector3(f1.x, deckY + 0.145, f1.z);
        addStrut(viaduct, rail0, rail1, 0.028, MATS.quayCopper, 0.028);

        for (let k = 0; k <= 2; k++) {
          const kf = k / 2;
          const px = f0.x + (f1.x - f0.x) * kf;
          const pzPost = f0.z + (f1.z - f0.z) * kf;
          addBoxMesh(viaduct, 0.03, 0.16, 0.03, MATS.quayCopperDark, px, deckY + 0.07, pzPost, 0, yaw, 0, false);
        }
      }
    }

    // Quay portal lanterns that flare bright amber when a war train crosses!
    const lampMat = makeStdMat(PALETTE.amberCore, {
      emissive: PALETTE.amberLantern,
      emissiveIntensity: 1.0,
      roughness: 0.28,
      metalness: 0.12,
    });
    const haloMat = makeBasicMat(PALETTE.amberLantern, {
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const halos = [];
    addPortalLanterns(viaduct, pts[0], rights[0], deckY, deckHalfW + 0.045, lampMat, haloMat, halos);
    addPortalLanterns(viaduct, pts[arches], rights[arches], deckY, deckHalfW + 0.045, lampMat, haloMat, halos);

    bridgeLanternRecords.push({
      pairKey: edgePairKey,
      dStart,
      dEnd,
      lampMat,
      haloMat,
      halos,
      flare: 0,
    });

    return viaduct;
  }

  /**
   * Build the Northern Ford crossing elements strictly anchored at cut banks (dStart, dEnd):
   * - Closed: stone abutments seated to y = -0.40 + crimson buffer stops + subtle brass shore markers
   *           (NO crosswalk dashes floating in the water!)
   * - Private Spur: full-span timber-and-brass trestle with owning-bank lantern lit
   * - Deep Freeze: continuous compacted rutted snow-and-dark-sleeper ice road distinct from a truss bridge
   */
  function buildNorthernFordElements(curve, dStart, dEnd, crossPt) {
    const fordGroup = new THREE.Group();
    fordGroup.name = 'northernFordCrossing';
    bridgesLayer.add(fordGroup);

    const pStart = curve.getPointAtDist(dStart);
    const pEnd = curve.getPointAtDist(dEnd);
    const dir = new THREE.Vector3().subVectors(pEnd, pStart).normalize();
    const angY = headingFromTangent(dir);
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

    // 1. Subtle brass shore alignment markers strictly on the DRY BANKS (ZERO water dashes!)
    const shoreMarkers = new THREE.Group();
    shoreMarkers.name = 'fordShoreMarkers';
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 0.28, 6));
    const capGeo = trackGeo(new THREE.OctahedronGeometry(0.048, 0));
    for (const [pt, landDir] of [[pStart, -1], [pEnd, 1]]) {
      for (const sgn of [-1, 1]) {
        const sx = pt.x + dir.x * landDir * 0.36 + perp.x * sgn * 0.34;
        const sz = pt.z + dir.z * landDir * 0.36 + perp.z * sgn * 0.34;
        const post = new THREE.Mesh(postGeo, MATS.timber);
        post.position.set(sx, 0.11, sz);
        shoreMarkers.add(post);

        const cap = new THREE.Mesh(capGeo, MATS.brassMarker);
        cap.position.set(sx, 0.28, sz);
        shoreMarkers.add(cap);
      }
    }
    fordGroup.add(shoreMarkers);

    // Closed crossing: stone abutments seated strictly to y = -0.40 + crimson buffer stops
    const closedWorks = new THREE.Group();
    closedWorks.name = 'fordUnbuiltAbutments';
    const abutHeight = BRIDGE_DECK_Y - RIVER_BED_Y; // 0.62 -> bottom exactly y = -0.40
    const abutCenterY = (BRIDGE_DECK_Y + RIVER_BED_Y) * 0.5; // -0.09
    for (const [bank, p, landSign] of [['west', pStart, -1], ['east', pEnd, 1]]) {
      const abutment = new THREE.Group();
      abutment.position.set(p.x + dir.x * landSign * 0.14, 0, p.z + dir.z * landSign * 0.14);
      abutment.rotation.y = angY;
      abutment.userData.bank = bank;
      abutment.userData.isBridgePier = true;

      addBoxMesh(abutment, 0.44, abutHeight, 0.80, MATS.stoneDark, 0, abutCenterY, 0);
      addBoxMesh(abutment, 0.50, 0.06, 0.88, MATS.stone, 0, BRIDGE_DECK_Y - 0.02, 0);
      // Timber end-tie & crimson buffer stops capping the unfinished rail ends
      addBoxMesh(abutment, 0.12, 0.08, 0.54, MATS.timberLight, landSign * 0.14, RAIL_CROWN_Y + 0.04, 0);
      for (const railZ of [-RAIL_HALF_GAUGE, RAIL_HALF_GAUGE]) {
        addBoxMesh(abutment, 0.12, 0.22, 0.085, MATS.bufferCrimson, landSign * 0.18, RAIL_CROWN_Y + 0.14, railZ);
      }
      closedWorks.add(abutment);
    }
    fordGroup.add(closedWorks);

    // 2. Full-span timber-and-brass trestle (visible when west.spur OR east.spur)
    const spurTrestle = new THREE.Group();
    spurTrestle.name = 'fordSpurTrestle';
    const bentCount = 6;
    const pileHeight = RAIL_CROWN_Y - RIVER_BED_Y;
    const pileCenterY = (RAIL_CROWN_Y + RIVER_BED_Y) * 0.5;
    const pileGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.040, pileHeight, 6));
    const capGeoTrestle = trackGeo(new THREE.BoxGeometry(0.10, 0.052, 0.58));
    const braceGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.48, 0.024));
    const brassCollarGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.038, 0.62));

    for (let i = 0; i <= bentCount; i++) {
      const d = dStart + ((dEnd - dStart) * i) / bentCount;
      const p = curve.getPointAtDist(d);
      const t = curve.getTangentAtDist(d);
      const bent = new THREE.Group();
      bent.position.set(p.x, 0, p.z);
      bent.rotation.y = headingFromTangent(t);
      bent.userData.isBridgePier = true;

      for (const pz of [-0.19, 0, 0.19]) {
        const pile = new THREE.Mesh(pileGeo, MATS.timber);
        pile.position.set(0, pileCenterY, pz);
        pile.castShadow = true;
        bent.add(pile);
      }
      const cap = new THREE.Mesh(capGeoTrestle, MATS.timberLight);
      cap.position.set(0, RAIL_CROWN_Y - 0.068, 0);
      bent.add(cap);

      const collar = new THREE.Mesh(brassCollarGeo, MATS.brassGusset);
      collar.position.set(0, RAIL_CROWN_Y - 0.038, 0);
      bent.add(collar);

      const b1 = new THREE.Mesh(braceGeo, MATS.timber);
      b1.position.set(0, -0.16, 0);
      b1.rotation.x = 0.72;
      bent.add(b1);
      const b2 = new THREE.Mesh(braceGeo, MATS.timber);
      b2.position.set(0, -0.16, 0);
      b2.rotation.x = -0.72;
      bent.add(b2);
      spurTrestle.add(bent);
    }

    // Continuous trestle track spanning exact cut-bank gap
    const trestleSubPts = [];
    for (let i = 0; i <= 10; i++) {
      const d = dStart + ((dEnd - dStart) * i) / 10;
      const p = curve.getPointAtDist(d);
      trestleSubPts.push(new THREE.Vector3(p.x, RAIL_CROWN_Y, p.z));
    }
    const trestleCurve = new PolylineCurve3(trestleSubPts);
    buildTrackGeometryOnCurve(spurTrestle, trestleCurve, {
      ballast: false,
      sleeperSpacing: 0.16,
      sleeperWidth: 0.44,
      sleeperMat: MATS.timberLight,
      railMat: MATS.brassRail,
    });

    for (let i = 0; i < trestleSubPts.length - 1; i++) {
      const a = trestleSubPts[i];
      const b = trestleSubPts[i + 1];
      const t = new THREE.Vector3().subVectors(b, a).normalize();
      const r = new THREE.Vector3(-t.z, 0, t.x).normalize();
      for (const sz of [-0.16, 0.16]) {
        addStrut(
          spurTrestle,
          new THREE.Vector3(a.x + r.x * sz, RAIL_CROWN_Y - 0.052, a.z + r.z * sz),
          new THREE.Vector3(b.x + r.x * sz, RAIL_CROWN_Y - 0.052, b.z + r.z * sz),
          0.044,
          MATS.timber,
          0.052
        );
      }
      for (const gz of [-0.27, 0.27]) {
        addStrut(
          spurTrestle,
          new THREE.Vector3(a.x + r.x * gz, RAIL_CROWN_Y + 0.08, a.z + r.z * gz),
          new THREE.Vector3(b.x + r.x * gz, RAIL_CROWN_Y + 0.08, b.z + r.z * gz),
          0.026,
          MATS.brassGusset,
          0.026
        );
      }
    }

    const westTag = addBoxMesh(
      spurTrestle,
      0.18,
      0.055,
      0.032,
      makeStdMat(PALETTE.westLight),
      pStart.x + dir.x * 0.28 + perp.x * 0.30,
      RAIL_CROWN_Y + 0.14,
      pStart.z + dir.z * 0.28 + perp.z * 0.30,
      0,
      angY,
      0,
      false
    );
    const eastTag = addBoxMesh(
      spurTrestle,
      0.18,
      0.055,
      0.032,
      makeStdMat(PALETTE.east),
      pEnd.x - dir.x * 0.28 - perp.x * 0.30,
      RAIL_CROWN_Y + 0.14,
      pEnd.z - dir.z * 0.28 - perp.z * 0.30,
      0,
      angY,
      0,
      false
    );
    fordGroup.add(spurTrestle);

    // 3. Deep Freeze continuous compacted rutted snow & dark-sleeper ice road
    // Clearly distinct from a truss bridge: low winter surface, compacted snow ruts, zero overhead steel.
    const iceRoad = new THREE.Group();
    iceRoad.name = 'fordIceRoad';

    const icePadStart = Math.max(0, dStart - 0.55);
    const icePadEnd = Math.min(curve.getLength(), dEnd + 0.55);
    const icePts = [];
    for (let i = 0; i <= 14; i++) {
      const d = icePadStart + ((icePadEnd - icePadStart) * i) / 14;
      const p = curve.getPointAtDist(d);
      icePts.push(new THREE.Vector3(p.x, RAIL_CROWN_Y, p.z));
    }
    const iceCurve = new PolylineCurve3(icePts);

    const iceBedGeo = trackGeo(
      buildRibbonGeometry(iceCurve, {
        segments: 28,
        bottomWidth: 0.96,
        topWidth: 0.78,
        yBottomOffset: -0.26,
        yTopOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.008,
        clampBottomToBoard: false,
      })
    );
    // W5.1-A: bright pale-blue ice causeway (#dbf3f8 @ 0.96) — NOT a railroad trestle
    const iceBed = new THREE.Mesh(iceBedGeo, MATS.fordCauseway);
    iceBed.name = 'fordIceCauseway';
    iceBed.receiveShadow = true;
    iceRoad.add(iceBed);

    for (const sgn of [-1, 1]) {
      const curbGeo = trackGeo(
        buildRibbonGeometry(iceCurve, {
          segments: 24,
          bottomWidth: 0.052,
          topWidth: 0.036,
          yBottomOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT - 0.01,
          yTopOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.022,
          offsetX: sgn * 0.40,
        })
      );
      const curb = new THREE.Mesh(curbGeo, MATS.fordCausewayEdge);
      curb.name = 'fordCausewayEdge';
      iceRoad.add(curb);

      const rutGeo = trackGeo(
        buildRibbonGeometry(iceCurve, {
          segments: 24,
          bottomWidth: 0.095,
          topWidth: 0.078,
          yBottomOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.002,
          yTopOffset: -SLEEPER_THICKNESS - RAIL_HEIGHT + 0.015,
          offsetX: sgn * 0.2,
        })
      );
      // TWO longitudinal dark wagon ruts running bank-to-bank (zero perpendicular sleepers / rails)
      const rut = new THREE.Mesh(rutGeo, MATS.fordRut);
      rut.name = 'fordWagonRut';
      iceRoad.add(rut);
    }
    iceRoad.userData.longitudinalRuts = 2;
    iceRoad.userData.crossBars = 0;
    fordGroup.add(iceRoad);

    // 4. Independent bank signal masts positioned safely on dry banks
    const westMast = buildSignalMast(
      pStart.x - dir.x * 0.34 + perp.x * 0.56,
      pStart.z - dir.z * 0.34 + perp.z * 0.56,
      1, true
    );
    const eastMast = buildSignalMast(
      pEnd.x + dir.x * 0.34 + perp.x * 0.56,
      pEnd.z + dir.z * 0.34 + perp.z * 0.56,
      -1, true
    );
    fordGroup.add(westMast, eastMast);

    // Preserve shallow ford reach reference metadata for downstream inspection
    const fordDepth = Number(FORD_REACH?.depth ?? 0.08);

    return {
      fordGroup,
      surveyStakes: shoreMarkers,
      shoreMarkers,
      closedWorks,
      spurTrestle,
      iceRoad,
      westTag,
      eastTag,
      westMast,
      eastMast,
      trestleCurve,
      crossPt,
      fordDepth,
    };
  }

  // Construct all 24 Danube Bend edges from exact RAIL_VIA centerlines
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const provA = provMap.get(edge.from);
    const provB = provMap.get(edge.to);
    if (!provA || !provB) continue;

    const pts2D = buildEdgeCenterline2D(edge.from, edge.to, provMap);
    const { dists: dists2D, totalLen: totalLen2D } = computeCumulativeDists2D(pts2D);

    const isRiver = Boolean(edge.river);
    const isFord = isRiver && !edge.railBuilt && Boolean(edge.frozenOpen);
    const isViaduct =
      isRiver &&
      !isFord &&
      (provA.terrain === 'port' || provB.terrain === 'port');
    const isIronBridge = isRiver && !isFord && !isViaduct;

    let crossPt = null;
    let dBridgeStart = totalLen2D * 0.5;
    let dBridgeEnd = totalLen2D * 0.5;
    let curve;

    if (isRiver) {
      const hits = intersectPolylineWithCutBanks(pts2D, dists2D, bankPolygons);
      if (hits.length >= 2) {
        dBridgeStart = hits[0].d;
        dBridgeEnd = hits[hits.length - 1].d;
      } else {
        dBridgeStart = Math.max(0.2, totalLen2D * 0.35);
        dBridgeEnd = Math.min(totalLen2D - 0.2, totalLen2D * 0.65);
      }
      const dCross = (dBridgeStart + dBridgeEnd) * 0.5;
      const mid2D = sample2DAtDist(pts2D, dists2D, totalLen2D, dCross);
      crossPt = { x: mid2D[0], z: mid2D[1] };

      const deckY = isFord ? RAIL_CROWN_Y : BRIDGE_DECK_Y;
      const rampPadStart = Math.min(1.6, Math.max(0.45, dBridgeStart * 0.55));
      const rampPadEnd = Math.min(1.6, Math.max(0.45, (totalLen2D - dBridgeEnd) * 0.55));
      const rampStart = Math.max(0, dBridgeStart - rampPadStart);
      const rampEnd = Math.min(totalLen2D, dBridgeEnd + rampPadEnd);

      const breakDists = [...dists2D, dBridgeStart, dBridgeEnd];
      if (!isFord) {
        for (let s = 1; s < 6; s++) {
          breakDists.push(rampStart + (dBridgeStart - rampStart) * (s / 6));
          breakDists.push(dBridgeEnd + (rampEnd - dBridgeEnd) * (s / 6));
        }
      }
      breakDists.sort((a, b) => a - b);

      const uniqueDists = [];
      for (const d of breakDists) {
        if (d < 0 || d > totalLen2D) continue;
        if (uniqueDists.length === 0 || d - uniqueDists[uniqueDists.length - 1] > 1e-4) {
          uniqueDists.push(d);
        }
      }

      const pts3 = uniqueDists.map((d) => {
        const [x, z] = sample2DAtDist(pts2D, dists2D, totalLen2D, d);
        let y = RAIL_CROWN_Y;
        if (!isFord) {
          if (d >= dBridgeStart - 1e-4 && d <= dBridgeEnd + 1e-4) {
            y = deckY;
          } else if (d < dBridgeStart && d > rampStart) {
            const r = smoothstep((d - rampStart) / Math.max(1e-4, dBridgeStart - rampStart));
            y = RAIL_CROWN_Y + (deckY - RAIL_CROWN_Y) * r;
          } else if (d > dBridgeEnd && d < rampEnd) {
            const r = smoothstep((rampEnd - d) / Math.max(1e-4, rampEnd - dBridgeEnd));
            y = RAIL_CROWN_Y + (deckY - RAIL_CROWN_Y) * r;
          }
        }
        return new THREE.Vector3(x, y, z);
      });
      curve = new PolylineCurve3(pts3);
    } else {
      curve = new PolylineCurve3(pts2D.map(([x, z]) => new THREE.Vector3(x, RAIL_CROWN_Y, z)));
    }

    const edgeGroup = new THREE.Group();
    edgeGroup.name = `edge:${edge.from}>${edge.to}`;
    tracksLayer.add(edgeGroup);

    const pk = pairKey(edge.from, edge.to);
    const extraBreakDists = isRiver ? [dBridgeStart, dBridgeEnd] : [];

    if (isFord) {
      const skipGap = (_p, _u, d) => d > dBridgeStart + 1e-4 && d < dBridgeEnd - 1e-4;
      buildTrackGeometryOnCurve(edgeGroup, curve, {
        skipBallastFn: skipGap,
        skipSleepersFn: skipGap,
        skipRailsFn: skipGap,
        extraDists: extraBreakDists,
        inkCurb: true,
      });
      fordCrossing = buildNorthernFordElements(curve, dBridgeStart, dBridgeEnd, crossPt);
    } else if (isIronBridge) {
      const skipDeckBallast = (_p, _u, d) => d > dBridgeStart + 1e-4 && d < dBridgeEnd - 1e-4;
      buildTrackGeometryOnCurve(edgeGroup, curve, {
        skipBallastFn: skipDeckBallast,
        extraDists: extraBreakDists,
        inkCurb: true,
      });
      const trussBridge = buildCurvedIronTrussBridge(curve, dBridgeStart, dBridgeEnd, pk);
      bridgesLayer.add(trussBridge);
      trussBridges.push({ pairKey: pk, mesh: trussBridge });
    } else if (isViaduct) {
      const skipDeckBallast = (_p, _u, d) => d > dBridgeStart + 1e-4 && d < dBridgeEnd - 1e-4;
      buildTrackGeometryOnCurve(edgeGroup, curve, {
        skipBallastFn: skipDeckBallast,
        extraDists: extraBreakDists,
        inkCurb: true,
      });
      bridgesLayer.add(buildCurvedQuayViaduct(curve, dBridgeStart, dBridgeEnd, pk));
    } else {
      buildTrackGeometryOnCurve(edgeGroup, curve, {
        inkCurb: true,
      });
    }

    const rec = {
      index: i,
      edge,
      from: edge.from,
      to: edge.to,
      pairKey: pk,
      pts2D,
      curve,
      edgeGroup,
      length: curve.getLength(),
      isRiver,
      isFord,
      isIronBridge,
      isViaduct,
      dBridgeStart,
      dBridgeEnd,
      uBridgeStart: dBridgeStart / Math.max(1e-6, curve.getLength()),
      uBridgeEnd: dBridgeEnd / Math.max(1e-6, curve.getLength()),
      crossPt,
    };
    if (isFord) {
      rec.masts = [fordCrossing.westMast, fordCrossing.eastMast];
    } else {
      // Sample the existing shoulder, staying on the longer dry approach at a bridge.
      const farBank = rec.length - dBridgeEnd;
      const u = !isRiver ? 0.5 : dBridgeStart > farBank
        ? 0.69 * rec.uBridgeStart : 1 - 0.69 * (1 - rec.uBridgeEnd);
      const p = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u);
      // At the Vác orchard switch the usual shoulder faces the parallel Buda grain line.
      const offset = (tangent.x > 0 ? 0.44 : -0.44) * (pk === pairKey('wFarm', 'wHub') ? -1 : 1);
      const mast = buildSignalMast(p.x - tangent.z * offset, p.z + tangent.x * offset, tangent.z * offset > 0 ? -1 : 1);
      edgeGroup.add(mast);
      rec.masts = [mast];
    }
    for (const mast of rec.masts) mast.name = `signal:${pk}`;
    edgeRecords.push(rec);
    edgeByPair.set(pk, rec);
  }

  // Parallel Capital Sidings strictly inside CAPITAL_SIDINGS.{west,east}
  // W12-HeroRails: each yard sits on a beveled cinder apron; its live bays feed a turnout ladder lead
  // that merges tangentially into the adjacent capital main line (edge curve is sampled, never altered).
  // Unbuilt Loop bays read as graded gravel earthwork beds with survey stakes.
  const YARD_LEAD_GAP = 0.29; // nose → ladder lead lateral offset (quarter-turn radius)
  const YARD_MERGE_CLEAR = 0.8; // lead runs at least this far past the last junction before merging
  const YARD_APRON_TOP_Y = 0.014;
  const YARD_MAIN_PAIRS = { west: ['wCap', 'papa'], east: ['eCap', 'kecskemet'] };

  function makeYardSurface(base, contrast, soot = false) {
    const size = 256;
    const pixels = new Uint8Array(size * size * 4);
    const grain = (x, z) => {
      const n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
      return ((Math.imul(n ^ (n >>> 13), 1274126177) >>> 16) & 255) / 255;
    };
    const red = (base >>> 16) & 255;
    const green = (base >>> 8) & 255;
    const blue = base & 255;
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const stone = grain((x + (z & 2)) >> 1, z >> 1);
        const fine = grain(x + 37, z + 71);
        const speckle = contrast * (stone + 0.55 * fine - 0.775);
        const streak = soot ? 4 * Math.sin((z * 13) * Math.PI * 2 / size + Math.sin(x * Math.PI * 2 / size)) : 0;
        const delta = Math.round(speckle + streak);
        const i = (z * size + x) * 4;
        pixels[i] = red + delta;
        pixels[i + 1] = green + delta;
        pixels[i + 2] = blue + delta;
        pixels[i + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(pixels, size, size);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    ownedTextures.push(texture);
    return texture;
  }

  // Project the grit in world space so it stays the same size across ribbons and apron bevels.
  function mapYardSurface(geometry) {
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < positions.count; i++) {
      uv.setXY(i, positions.getX(i) / 1.45, positions.getZ(i) / 1.45);
    }
    return geometry;
  }

  const gravelMap = makeYardSurface(0xc9bea8, 76);
  const YARD_MATS = {
    cinder: makeStdMat(0xffffff, { map: makeYardSurface(0x3c3834, 27, true), roughness: 0.97, metalness: 0.03 }),
    gravelBed: makeStdMat(0xffffff, { map: gravelMap, roughness: 0.98, metalness: 0.02 }),
    gravelBerm: makeStdMat(0xfff3df, { map: gravelMap, roughness: 0.96, metalness: 0.02 }),
    sleeperTrace: makeStdMat(0xbba98e, { map: gravelMap, roughness: 0.98, metalness: 0.02 }),
    coal: makeStdMat(0x1c1b1a, { roughness: 0.82, metalness: 0.16 }),
    stakeFlag: makeStdMat(0xe5cd90, { roughness: 0.62, metalness: 0.25 }),
  };
  const yardGeo = {
    sleeperTrace: trackGeo(mapYardSurface(new THREE.BoxGeometry(0.057, 0.008, 0.25))),
    stake: trackGeo(new THREE.BoxGeometry(0.018, 0.13, 0.018)),
    flag: trackGeo(new THREE.BoxGeometry(0.05, 0.028, 0.006)),
    standPost: trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.17, 6)),
    standDisc: trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.012, 10)),
    tank: trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.13, 12)),
    hoop: trackGeo(new THREE.TorusGeometry(0.117, 0.008, 4, 14)),
    coalHeap: trackGeo(new THREE.ConeGeometry(0.12, 0.11, 7)),
  };

  function yardBezierPts(p0, p1, p2, p3, n = 14) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const it = 1 - t;
      out.push(new THREE.Vector3(
        it * it * it * p0.x + 3 * it * it * t * p1.x + 3 * it * t * t * p2.x + t * t * t * p3.x,
        it * it * it * p0.y + 3 * it * it * t * p1.y + 3 * it * t * t * p2.y + t * t * t * p3.y,
        it * it * it * p0.z + 3 * it * it * t * p1.z + 3 * it * t * t * p2.z + t * t * t * p3.z,
      ));
    }
    return out;
  }

  // Exact merge point on the built capital main-line curve: first N–S running sample past the ladder.
  function findYardMerge(side, leadX, minZ, dirSign) {
    const capId = capIds[side];
    const [a, b] = YARD_MAIN_PAIRS[side];
    const recs = [edgeByPair.get(pairKey(a, b))].filter(Boolean);
    if (recs.length === 0) {
      for (const r of edgeRecords) if (r.from === capId || r.to === capId) recs.push(r);
    }
    let best = null;
    for (const rec of recs) {
      const N = 400;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const p = rec.curve.getPointAt(u);
        const tan = rec.curve.getTangentAt(u);
        if (Math.abs(tan.z) < 0.8 || p.z < minZ) continue;
        const lateral = dirSign * (p.x - leadX); // main must sit on the capital side of the lead
        if (lateral < 0.08 || lateral > 0.9) continue;
        const score = (p.z - minZ) + lateral * 0.5;
        if (!best || score < best.score) {
          const T = tan.clone().setY(0).normalize();
          if (T.z < 0) T.negate();
          best = { score, rec, u, point: p.clone(), tangent: T };
        }
      }
    }
    return best;
  }

  function addYardStake(parent, x, z, flagDir = 1) {
    const stake = new THREE.Mesh(yardGeo.stake, MATS.timberLight);
    stake.position.set(x, YARD_APRON_TOP_Y + 0.065, z);
    stake.castShadow = true;
    parent.add(stake);
    const flag = new THREE.Mesh(yardGeo.flag, YARD_MATS.stakeFlag);
    flag.position.set(x + flagDir * 0.025, YARD_APRON_TOP_Y + 0.118, z);
    parent.add(flag);
  }

  function addSwitchStand(parent, x, z, dirSign) {
    const post = new THREE.Mesh(yardGeo.standPost, MATS.ironDark);
    post.position.set(x, YARD_APRON_TOP_Y + 0.085, z);
    post.castShadow = true;
    parent.add(post);
    addBoxMesh(parent, 0.07, 0.012, 0.07, MATS.timber, x, YARD_APRON_TOP_Y + 0.006, z, 0, 0, 0, false);
    // Throw lever laid toward the yard throat, brass handle
    addBoxMesh(parent, 0.15, 0.012, 0.016, MATS.iron, x + dirSign * 0.06, YARD_APRON_TOP_Y + 0.05, z, 0, 0, dirSign * 0.42, false);
    addBoxMesh(parent, 0.022, 0.022, 0.022, MATS.brassGusset, x + dirSign * 0.125, YARD_APRON_TOP_Y + 0.08, z, 0, 0, 0, false);
    const disc = new THREE.Mesh(yardGeo.standDisc, MATS.bufferCrimson);
    disc.rotation.set(0, 0, Math.PI / 2);
    disc.position.set(x, YARD_APRON_TOP_Y + 0.185, z);
    parent.add(disc);
  }

  function buildYardApron(parent, box, side, dirSign, bayZs) {
    const inset = 0.06;
    const bevel = 0.04;
    const x0 = box.xMin + inset;
    const x1 = box.xMax - inset;
    const z0 = box.zMin + inset;
    const z1 = box.zMax - inset;
    const r = 0.12;
    // Shape lives in (x, -z) so rotateX(-PI/2) lays it flat and extrudes upward
    const shape = new THREE.Shape();
    shape.moveTo(x0 + r, -z0);
    shape.lineTo(x1 - r, -z0);
    shape.quadraticCurveTo(x1, -z0, x1, -z0 - r);
    shape.lineTo(x1, -z1 + r);
    shape.quadraticCurveTo(x1, -z1, x1 - r, -z1);
    shape.lineTo(x0 + r, -z1);
    shape.quadraticCurveTo(x0, -z1, x0, -z1 + r);
    shape.lineTo(x0, -z0 - r);
    shape.quadraticCurveTo(x0, -z0, x0 + r, -z0);
    const apronGeo = trackGeo(new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    }));
    apronGeo.rotateX(-Math.PI / 2);
    mapYardSurface(apronGeo);
    const apron = new THREE.Mesh(apronGeo, YARD_MATS.cinder);
    apron.name = `yardApron:${side}`;
    apron.receiveShadow = true;
    parent.add(apron);

    // Timber kerb border: rear + flanks closed, nose side broken only where bay roads leave the yard
    const kerbW = 0.05;
    const kerbH = 0.032;
    const kerbY = YARD_APRON_TOP_Y + kerbH * 0.5 - 0.004;
    const bx0 = box.xMin + 0.035;
    const bx1 = box.xMax - 0.035;
    const bz0 = box.zMin + 0.035;
    const bz1 = box.zMax - 0.035;
    const rearX = dirSign > 0 ? bx0 : bx1;
    const noseX = dirSign > 0 ? bx1 : bx0;
    addBoxMesh(parent, kerbW, kerbH, bz1 - bz0, MATS.timber, rearX, kerbY, (bz0 + bz1) * 0.5, 0, 0, 0, false);
    addBoxMesh(parent, bx1 - bx0, kerbH, kerbW, MATS.timber, (bx0 + bx1) * 0.5, kerbY, bz0, 0, 0, 0, false);
    addBoxMesh(parent, bx1 - bx0, kerbH, kerbW, MATS.timber, (bx0 + bx1) * 0.5, kerbY, bz1, 0, 0, 0, false);
    const gaps = bayZs.map((z) => [z - 0.25, z + 0.25 + YARD_LEAD_GAP * 0.5]);
    let cursor = bz0;
    for (const [g0, g1] of gaps) {
      if (g0 - cursor > 0.06) {
        addBoxMesh(parent, kerbW, kerbH, g0 - cursor, MATS.timber, noseX, kerbY, (cursor + g0) * 0.5, 0, 0, 0, false);
      }
      cursor = Math.max(cursor, g1);
    }
    if (bz1 - cursor > 0.06) {
      addBoxMesh(parent, kerbW, kerbH, bz1 - cursor, MATS.timber, noseX, kerbY, (cursor + bz1) * 0.5, 0, 0, 0, false);
    }
  }

  function buildYardDepot(parent, box, startX, dirSign) {
    // Rear coal bunker in the north margin strip
    const cx = startX + dirSign * 0.58;
    const cz = box.zMin + 0.24;
    addBoxMesh(parent, 0.64, 0.018, 0.28, MATS.timber, cx, YARD_APRON_TOP_Y + 0.009, cz, 0, 0, 0, false);
    addBoxMesh(parent, 0.64, 0.11, 0.03, MATS.timber, cx, YARD_APRON_TOP_Y + 0.055, cz - 0.125);
    addBoxMesh(parent, 0.03, 0.09, 0.28, MATS.timber, cx - 0.305, YARD_APRON_TOP_Y + 0.045, cz);
    addBoxMesh(parent, 0.03, 0.09, 0.28, MATS.timber, cx + 0.305, YARD_APRON_TOP_Y + 0.045, cz);
    addBoxMesh(parent, 0.02, 0.1, 0.24, MATS.timberLight, cx, YARD_APRON_TOP_Y + 0.05, cz, 0, 0, 0, false);
    for (const ox of [-0.15, 0.15]) {
      const heap = new THREE.Mesh(yardGeo.coalHeap, YARD_MATS.coal);
      heap.scale.set(1.15, 1, 0.95);
      heap.position.set(cx + ox, YARD_APRON_TOP_Y + 0.07, cz + 0.01);
      heap.castShadow = true;
      parent.add(heap);
    }
    // Timber water stand in the south margin strip
    const wx = startX + dirSign * 0.46;
    const wz = box.zMax - 0.22;
    for (const [lx, lz] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) {
      addBoxMesh(parent, 0.026, 0.27, 0.026, MATS.timber, wx + lx, YARD_APRON_TOP_Y + 0.135, wz + lz);
    }
    addBoxMesh(parent, 0.2, 0.016, 0.2, MATS.timberLight, wx, YARD_APRON_TOP_Y + 0.275, wz, 0, 0, 0, false);
    const tank = new THREE.Mesh(yardGeo.tank, MATS.ironDark);
    tank.position.set(wx, YARD_APRON_TOP_Y + 0.35, wz);
    tank.castShadow = true;
    parent.add(tank);
    for (const hy of [0.31, 0.39]) {
      const hoop = new THREE.Mesh(yardGeo.hoop, MATS.brassGusset);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(wx, YARD_APRON_TOP_Y + hy, wz);
      parent.add(hoop);
    }
    // Swung-in spout arm pointing toward the bay roads
    addBoxMesh(parent, 0.026, 0.026, 0.2, MATS.iron, wx, YARD_APRON_TOP_Y + 0.33, wz - 0.17, 0.18, 0, 0, false);
  }

  const capitalBays = { west: [], east: [] };
  const yardBays = { west: [], east: [] };
  const yardActive = { west: -1, east: -1 };
  for (const side of ['west', 'east']) {
    const box = CAPITAL_SIDINGS?.[side];
    const capId = capIds[side];
    if (!capId || !box) continue;

    const dirSign = side === 'west' ? 1 : -1; // West noses face east (+X), East noses face west (-X)
    const centerX = (box.xMin + box.xMax) * 0.5;
    const centerZ = (box.zMin + box.zMax) * 0.5;
    const heading = side === 'west' ? 0 : Math.PI;
    const startX = centerX - dirSign * (SIDING_LEN * 0.5);
    const endX = centerX + dirSign * (SIDING_LEN * 0.5);
    const bayZs = SIDING_Z_OFFSETS.map((o) => centerZ + o);

    const yardGroup = new THREE.Group();
    yardGroup.name = `capitalYard:${side}`;
    sidingsLayer.add(yardGroup);
    buildYardApron(yardGroup, box, side, dirSign, bayZs);
    buildYardDepot(yardGroup, box, startX, dirSign);

    // Ladder lead: runs N–S beside the yard noses, then eases tangentially into the capital main line
    const leadX = endX + dirSign * YARD_LEAD_GAP;
    const junctions = bayZs.map((z) => new THREE.Vector3(leadX, RAIL_CROWN_Y, z + YARD_LEAD_GAP));
    const lastJ = junctions[junctions.length - 1];
    const merge = findYardMerge(side, leadX, lastJ.z + YARD_MERGE_CLEAR, dirSign);
    let leadCurve = null;
    if (merge) {
      const M = merge.point;
      const T = merge.tangent;
      const span = lastJ.distanceTo(M);
      const k = span * 0.42;
      const tail = yardBezierPts(
        lastJ,
        new THREE.Vector3(lastJ.x, lastJ.y, lastJ.z + k),
        new THREE.Vector3(M.x - T.x * k, M.y, M.z - T.z * k),
        M,
        18
      );
      leadCurve = new PolylineCurve3([junctions[0], ...tail]);
      const leadLen = leadCurve.getLength();
      const ballastEnd = leadLen - 0.56;
      const ballastTaperStart = ballastEnd - 0.22;
      const railTaperStart = leadLen - 0.18;

      // The approaches run alongside the main before converging. Check the built ties as well as the trim.
      const mainSleepers = merge.rec.edgeGroup.children.find((mesh) => mesh.isInstancedMesh);
      const mainTies = [];
      if (mainSleepers) {
        const matrix = new THREE.Matrix4();
        mainSleepers.geometry.computeBoundingBox();
        for (let i = 0; i < mainSleepers.count; i++) {
          mainSleepers.getMatrixAt(i, matrix);
          mainTies.push(new OBB().fromBox3(mainSleepers.geometry.boundingBox).applyMatrix4(matrix));
        }
      }
      const leadTie = new OBB();
      leadTie.halfSize.set(SLEEPER_LENGTH * 0.5 + 0.002, SLEEPER_THICKNESS * 0.5, 0.152);
      const tieRotation = new THREE.Matrix4();
      const tieAngles = new THREE.Euler(0, 0, 0, 'YXZ');
      buildTrackGeometryOnCurve(yardGroup, leadCurve, {
        ballastBottomW: 0.42,
        ballastTopW: 0.30,
        sleeperSpacing: 0.21,
        sleeperWidth: 0.30,
        extraDists: [ballastTaperStart, ballastEnd, railTaperStart],
        skipBallastFn: (_p, _u, d) => d > ballastEnd,
        ballastHeightAt: (d) => -0.006 - 0.038 * smoothstep((d - ballastTaperStart) / 0.22),
        skipSleepersFn: (p, _u, d, t) => {
          if (d < 0.05 || d > leadLen - 0.48) return true;
          leadTie.center.set(p.x, p.y - RAIL_HEIGHT - SLEEPER_THICKNESS * 0.45, p.z);
          tieRotation.makeRotationFromEuler(tieAngles.set(0, headingFromTangent(t), pitchFromTangent(t)));
          leadTie.rotation.setFromMatrix4(tieRotation);
          return mainTies.some((tie) => leadTie.intersectsOBB(tie));
        },
        // Seat the branch just below the continuous main and taper the two rail tips into the frog.
        railHeightAt: (d) => -0.007 * smoothstep((d - (leadLen - span)) / Math.max(0.01, span * 0.45)),
        railWidthAt: (d) => clamp01((leadLen - d) / 0.18),
      });
      yardGroup.userData.merge = { pairKey: merge.rec.pairKey, u: merge.u, x: M.x, y: M.y, z: M.z };
    }

    for (let b = 0; b < 4; b++) {
      const z = bayZs[b];
      const activeGroup = new THREE.Group();
      activeGroup.name = `yardBay:${side}:${b}:iron`;
      const bedGroup = new THREE.Group();
      bedGroup.name = `yardBay:${side}:${b}:earthwork`;
      yardGroup.add(activeGroup, bedGroup);

      const sidingCurve = new PolylineCurve3([
        new THREE.Vector3(startX, RAIL_CROWN_Y, z),
        new THREE.Vector3(endX, RAIL_CROWN_Y, z),
      ]);
      buildTrackGeometryOnCurve(activeGroup, sidingCurve, {
        ballastBottomW: 0.42,
        ballastTopW: 0.30,
        sleeperSpacing: 0.21,
        sleeperWidth: 0.30,
        inkCurb: false,
      });

      // Buffer stop strictly inside rear end of siding box
      addBoxMesh(activeGroup, 0.06, 0.16, 0.34, MATS.timber, startX + dirSign * 0.04, RAIL_CROWN_Y + 0.05, z);
      addBoxMesh(activeGroup, 0.04, 0.07, 0.36, MATS.brassGusset, startX + dirSign * 0.08, RAIL_CROWN_Y + 0.08, z, 0, 0, 0, false);

      // Curved turnout from the bay nose into the ladder lead (zero gap at both ends)
      const J = junctions[b];
      const nose = new THREE.Vector3(endX, RAIL_CROWN_Y, z);
      const h = YARD_LEAD_GAP * 0.56;
      const turnoutCurve = new PolylineCurve3(yardBezierPts(
        nose,
        new THREE.Vector3(endX + dirSign * h, RAIL_CROWN_Y, z),
        new THREE.Vector3(J.x, RAIL_CROWN_Y, J.z - h),
        J,
        14
      ));
      const tLen = turnoutCurve.getLength();
      if (leadCurve) {
        const isLeadHead = b === 0;
        buildTrackGeometryOnCurve(activeGroup, turnoutCurve, {
          ballastBottomW: 0.42,
          ballastTopW: 0.30,
          sleeperSpacing: 0.21,
          sleeperWidth: 0.30,
          skipBallastFn: isLeadHead ? null : (_p, _u, d) => d > tLen - 0.2,
          skipSleepersFn: (_p, _u, d) => d < 0.08 || (!isLeadHead && d > tLen - 0.14),
          skipRailsFn: isLeadHead ? null : (_p, _u, d) => d > tLen - 0.03,
        });
        // Brass switch blades laid along the lead just ahead of the junction
        for (const sgn of [-1, 1]) {
          addBoxMesh(
            activeGroup, 0.016, 0.012, 0.2, MATS.brassGusset,
            J.x + sgn * RAIL_HALF_GAUGE * 0.84 - dirSign * 0.012, RAIL_CROWN_Y + 0.004, J.z - 0.11,
            0, dirSign * 0.06, 0, false
          );
        }
        addBoxMesh(activeGroup, 0.24, 0.01, 0.028, MATS.iron, J.x, RAIL_CROWN_Y - RAIL_HEIGHT + 0.004, J.z - 0.2, 0, 0, 0, false);
      }
      addSwitchStand(activeGroup, endX - dirSign * 0.16, z - 0.31, dirSign);

      // Unbuilt Loop bay: shallow sleeper impressions between raised gravel shoulders.
      const bedTop = YARD_APRON_TOP_Y + 0.008;
      const bedCurve = new PolylineCurve3([
        new THREE.Vector3(startX + dirSign * 0.05, RAIL_CROWN_Y, z),
        new THREE.Vector3(endX, RAIL_CROWN_Y, z),
      ]);
      const bedOpts = (bottomWidth, topWidth, yTop, offsetX = 0) => ({
        segments: 6,
        bottomWidth,
        topWidth,
        yBottomOffset: -RAIL_CROWN_Y - 0.004,
        yTopOffset: yTop - RAIL_CROWN_Y,
        clampBottomToBoard: true,
        offsetX,
      });
      for (const curve of [bedCurve, turnoutCurve]) {
        const bedGeometry = buildRibbonGeometry(curve, bedOpts(0.4, 0.3, bedTop));
        const bed = new THREE.Mesh(trackGeo(mapYardSurface(bedGeometry)), YARD_MATS.gravelBed);
        bed.receiveShadow = true;
        bedGroup.add(bed);
        for (const sgn of [-1, 1]) {
          const bermGeometry = buildRibbonGeometry(curve, bedOpts(0.075, 0.035, bedTop + 0.019, sgn * 0.173));
          const berm = new THREE.Mesh(trackGeo(mapYardSurface(bermGeometry)), YARD_MATS.gravelBerm);
          berm.receiveShadow = true;
          bedGroup.add(berm);
        }
      }
      for (let d = 0.16; d < bedCurve.getLength(); d += 0.23) {
        const p = bedCurve.getPointAtDist(d);
        const trace = new THREE.Mesh(yardGeo.sleeperTrace, YARD_MATS.sleeperTrace);
        trace.position.set(p.x, bedTop - 0.003, p.z);
        trace.receiveShadow = true;
        bedGroup.add(trace);
      }
      for (const fx of [0.18, 0.5, 0.9]) {
        const sx = startX + dirSign * SIDING_LEN * fx;
        addYardStake(bedGroup, sx, z - 0.17, dirSign);
        addYardStake(bedGroup, sx, z + 0.17, dirSign);
      }
      const tm = turnoutCurve.getPointAt(0.5);
      addYardStake(bedGroup, tm.x - dirSign * 0.13, tm.z + 0.12, dirSign);

      activeGroup.visible = true;
      bedGroup.visible = false;
      yardBays[side].push({ activeGroup, bedGroup });

      capitalBays[side].push({
        side,
        index: b,
        box,
        centerX,
        x: centerX,
        endX,
        startX,
        z,
        dirSign,
        heading,
      });
    }
  }

  // Show iron + switch blades only for live departure slots; unbuilt Loop bays stay as earthwork.
  function setYardActiveBays(side, count) {
    const bays = yardBays[side];
    if (!bays || bays.length === 0) return;
    const raw = Number(count);
    const n = Math.max(1, Math.min(bays.length, Number.isFinite(raw) ? Math.round(raw) : 2));
    if (yardActive[side] === n) return;
    yardActive[side] = n;
    for (let b = 0; b < bays.length; b++) {
      bays[b].activeGroup.visible = b < n;
      bays[b].bedGroup.visible = b >= n;
    }
  }
  setYardActiveBays('west', 2);
  setYardActiveBays('east', 2);

  // Dynamic visual state trackers
  let lastFrame = null;
  const prevSupplyPaths = { west: {}, east: {} };
  const activeCutMarkers = [];
  let previewGeos = [];
  let previewMats = [];
  let previewAnim = null;
  let threatGeos = [];
  let threatMats = [];
  let threatAnim = null;
  let supplyGeos = [];
  let cutGeos = [];
  let stagingGeos = [];
  let activeCutFlashes = [];
  let activeAnim = null;
  let lastStaging = { west: [], east: [] };

  function clearGroupOwned(target, geoList, matList = null) {
    while (target.children.length > 0) {
      target.remove(target.children[0]);
    }
    for (const g of geoList) g.dispose();
    geoList.length = 0;
    if (matList) {
      for (const m of matList) m.dispose();
      matList.length = 0;
    }
  }

  function applyFordVisuals({ westSpur, eastSpur, fordFrozen }) {
    if (!fordCrossing) return;
    const anySpur = Boolean(westSpur || eastSpur);

    if (fordFrozen) {
      fordCrossing.shoreMarkers.visible = false;
      fordCrossing.closedWorks.visible = false;
      fordCrossing.iceRoad.visible = true;
      fordCrossing.spurTrestle.visible = anySpur;
      fordCrossing.westTag.visible = Boolean(westSpur);
      fordCrossing.eastTag.visible = Boolean(eastSpur);
      fordCrossing.westMast.userData.setMode('ice', 'west');
      fordCrossing.eastMast.userData.setMode('ice', 'east');
    } else if (anySpur) {
      fordCrossing.shoreMarkers.visible = false;
      fordCrossing.closedWorks.visible = false;
      fordCrossing.iceRoad.visible = false;
      fordCrossing.spurTrestle.visible = true;
      fordCrossing.westTag.visible = Boolean(westSpur);
      fordCrossing.eastTag.visible = Boolean(eastSpur);
      fordCrossing.westMast.userData.setMode(westSpur ? 'spur' : 'closed', 'west');
      fordCrossing.eastMast.userData.setMode(eastSpur ? 'spur' : 'closed', 'east');
    } else {
      fordCrossing.shoreMarkers.visible = true;
      fordCrossing.closedWorks.visible = true;
      fordCrossing.iceRoad.visible = false;
      fordCrossing.spurTrestle.visible = false;
      fordCrossing.westTag.visible = false;
      fordCrossing.eastTag.visible = false;
      fordCrossing.westMast.userData.setMode('closed', null);
      fordCrossing.eastMast.userData.setMode('closed', null);
    }
  }

  // Initialize Northern Ford in crisp Closed state right at creation
  applyFordVisuals({ westSpur: false, eastSpur: false, fordFrozen: false });

  function buildBrokenAmberMarker(x, y, z, scale = 1) {
    const marker = new THREE.Group();
    marker.position.set(x, y, z);
    marker.scale.setScalar(scale);

    const postGeo = new THREE.BoxGeometry(0.055, 0.34, 0.055);
    cutGeos.push(postGeo);
    for (const px of [-0.22, 0.22]) {
      const post = new THREE.Mesh(postGeo, MATS.ink);
      post.position.set(px, 0.14, 0);
      marker.add(post);
    }

    const barGeo = new THREE.BoxGeometry(0.26, 0.095, 0.07);
    const inkStripeGeo = new THREE.BoxGeometry(0.11, 0.1, 0.076);
    const wheatCapGeo = new THREE.BoxGeometry(0.26, 0.025, 0.078);
    cutGeos.push(barGeo, inkStripeGeo, wheatCapGeo);

    for (const sgn of [-1, 1]) {
      const half = new THREE.Group();
      half.position.set(sgn * 0.16, 0.27, 0);
      half.rotation.z = sgn * -0.24;
      const bar = new THREE.Mesh(barGeo, MATS.amberCut);
      const stripe = new THREE.Mesh(inkStripeGeo, MATS.ink);
      stripe.position.x = sgn * 0.03;
      const cap = new THREE.Mesh(wheatCapGeo, MATS.amberBright);
      cap.position.y = 0.052;
      half.add(bar, stripe, cap);
      marker.add(half);
    }

    const ringGeo = new THREE.RingGeometry(0.32, 0.42, 4);
    ringGeo.rotateX(-Math.PI / 2);
    cutGeos.push(ringGeo);
    const ring = new THREE.Mesh(ringGeo, MATS.amberCut);
    ring.position.y = -y + 0.095;
    marker.add(ring);

    marker.userData.baseY = y;
    marker.userData.phase = x * 0.9 + z * 0.7;
    activeCutMarkers.push(marker);
    return marker;
  }

  function rebuildSupplyAndCutOverlays(frame) {
    clearGroupOwned(supplyLayer, supplyGeos);
    clearGroupOwned(cutLayer, cutGeos);
    activeCutMarkers.length = 0;

    if (!frame?.supply) return;

    const placedSeveredEdges = new Set();

    for (const side of ['west', 'east']) {
      const sideSupply = frame.supply[side];
      if (!sideSupply) continue;
      const supplyMat = side === 'west' ? MATS.westSupply : MATS.eastSupply;
      const seenEdges = new Set();

      const paths = sideSupply.paths || {};
      for (const path of Object.values(paths)) {
        if (!Array.isArray(path) || path.length < 2) continue;
        for (let i = 0; i < path.length - 1; i++) {
          const k = pairKey(path[i], path[i + 1]);
          if (seenEdges.has(k)) continue;
          seenEdges.add(k);
          const rec = edgeByPair.get(k);
          if (!rec) continue;
          const segs = Math.max(10, Math.ceil(rec.length * 5));
          for (const sgn of [-1, 1]) {
            const g = buildRibbonGeometry(rec.curve, {
              segments: segs,
              bottomWidth: 0.055,
              topWidth: 0.042,
              yBottomOffset: -RAIL_HEIGHT - 0.018,
              yTopOffset: -RAIL_HEIGHT + 0.004,
              offsetX: sgn * 0.175,
            });
            supplyGeos.push(g);
            supplyLayer.add(new THREE.Mesh(g, supplyMat));
          }
        }
      }

      const cutList = sideSupply.cut || [];
      for (const provId of cutList) {
        const prov = provMap.get(provId);
        if (!prov) continue;
        cutLayer.add(buildBrokenAmberMarker(prov.at[0], RAIL_CROWN_Y + 0.02, prov.at[1] + 0.55, 1.0));

        const priorPath = prevSupplyPaths[side][provId];
        let severedEdge = null;
        if (Array.isArray(priorPath) && priorPath.length >= 2) {
          for (let i = priorPath.length - 1; i >= 1; i--) {
            const k = pairKey(priorPath[i - 1], priorPath[i]);
            const candidate = edgeByPair.get(k);
            if (!candidate) continue;
            const otherId = candidate.from === provId ? candidate.to : candidate.from;
            if (!paths[otherId]) {
              severedEdge = candidate;
              break;
            }
          }
          if (!severedEdge) {
            severedEdge = edgeByPair.get(pairKey(priorPath[priorPath.length - 2], priorPath[priorPath.length - 1])) || null;
          }
        }
        if (!severedEdge) {
          for (const rec of edgeRecords) {
            if (rec.from === provId || rec.to === provId) {
              const other = rec.from === provId ? rec.to : rec.from;
              if (paths[other] || (frame.state?.provinces?.[other]?.owner && frame.state.provinces[other].owner !== side)) {
                severedEdge = rec;
                break;
              }
            }
          }
        }

        if (severedEdge) {
          const sk = `${side}:${severedEdge.pairKey}`;
          if (!placedSeveredEdges.has(sk)) {
            placedSeveredEdges.add(sk);
            const mid = severedEdge.curve.getPointAt(0.5);
            const tan = severedEdge.curve.getTangentAt(0.5);
            const bar = buildBrokenAmberMarker(mid.x, mid.y + 0.04, mid.z, 1.15);
            bar.rotation.y = headingFromTangent(tan) + Math.PI * 0.5;
            cutLayer.add(bar);
          }
        }
      }

      for (const [provId, path] of Object.entries(paths)) {
        if (Array.isArray(path) && path.length >= 1) {
          prevSupplyPaths[side][provId] = [...path];
        }
      }
      if (frame.state?.provinces) {
        for (const provId of Object.keys(prevSupplyPaths[side])) {
          if (frame.state.provinces[provId]?.owner !== side) {
            delete prevSupplyPaths[side][provId];
          }
        }
      }
    }
  }

  function sync(frame) {
    if (disposed || !frame) return;
    lastFrame = frame;

    // W12: Loop bays switch from earthwork to iron the moment the departure count grows
    for (const side of ['west', 'east']) {
      const slots = Number(frame.state?.[side]?.slots);
      if (!Number.isFinite(slots)) continue;
      let staged = 0;
      for (const e of stagedEntries) if (e.side === side) staged++;
      setYardActiveBays(side, Math.max(staged, Math.min(4, slots)));
    }

    const fordFrozen = Boolean(frame.season?.fordFrozen);
    const westSpur = Boolean(
      frame.state?.west?.spur ||
      frame.routes?.west?.some((r) => r.mode === 'spur')
    );
    const eastSpur = Boolean(
      frame.state?.east?.spur ||
      frame.routes?.east?.some((r) => r.mode === 'spur')
    );

    applyFordVisuals({ westSpur, eastSpur, fordFrozen });
    rebuildSupplyAndCutOverlays(frame);
  }

  /**
   * Build exact 3D track polyline for a sequence of province IDs (preserving exact reversed segments).
   */
  function buildPathSample(pathIds, fallbackId) {
    if (!Array.isArray(pathIds) || pathIds.length === 0) {
      const p = getProvPos(fallbackId, RAIL_CROWN_Y);
      return { pts: [p], dists: [0], totalLen: 0, edgeSpans: [] };
    }
    if (pathIds.length === 1) {
      const p = getProvPos(pathIds[0], RAIL_CROWN_Y);
      const side = provMap.get(pathIds[0])?.owner === 'east' ? -1 : 1;
      const p0 = new THREE.Vector3(p.x - side * 0.72, RAIL_CROWN_Y, p.z + 0.45);
      const p1 = new THREE.Vector3(p.x + side * 0.68, RAIL_CROWN_Y, p.z + 0.45);
      const len = p0.distanceTo(p1);
      return { pts: [p0, p1], dists: [0, len], totalLen: len, edgeSpans: [] };
    }

    const pts = [];
    const dists = [0];
    const edgeSpans = [];
    const signalSpans = [];
    let total = 0;

    for (let i = 0; i < pathIds.length - 1; i++) {
      const a = pathIds[i];
      const b = pathIds[i + 1];
      const rec = edgeByPair.get(pairKey(a, b));
      const edgeStartDist = total;

      if (!rec) {
        const pa = getProvPos(a, RAIL_CROWN_Y);
        const pb = getProvPos(b, RAIL_CROWN_Y);
        if (pts.length === 0) pts.push(pa);
        total += pts[pts.length - 1].distanceTo(pb);
        pts.push(pb);
        dists.push(total);
        continue;
      }

      const forward = rec.from === a;
      const cPts = rec.curve.points;
      const count = cPts.length;
      for (let s = 0; s < count; s++) {
        if (i > 0 && s === 0) continue;
        const p = (forward ? cPts[s] : cPts[count - 1 - s]).clone();
        if (pts.length > 0) {
          total += pts[pts.length - 1].distanceTo(p);
          dists.push(total);
        }
        pts.push(p);
      }

      const edgeLen = total - edgeStartDist;
      signalSpans.push({ rec, start: edgeStartDist, end: total });
      if (rec.isRiver && !rec.isFord) {
        const bs = forward ? rec.dBridgeStart : rec.length - rec.dBridgeEnd;
        const be = forward ? rec.dBridgeEnd : rec.length - rec.dBridgeStart;
        edgeSpans.push({
          pairKey: rec.pairKey,
          dStart: edgeStartDist + Math.max(0, bs),
          dEnd: edgeStartDist + Math.min(edgeLen, be),
        });
      }
    }

    return { pts, dists, totalLen: total, edgeSpans, signalSpans };
  }

  function samplePolyline(sample, dist, extrapolate = false) {
    const { pts, dists, totalLen } = sample;
    if (pts.length === 0) return { pos: new THREE.Vector3(), tan: new THREE.Vector3(1, 0, 0) };
    if (pts.length === 1 || totalLen < 1e-6) {
      return { pos: pts[0].clone(), tan: new THREE.Vector3(1, 0, 0) };
    }
    if (extrapolate && dist < 0) {
      const tan = new THREE.Vector3().subVectors(pts[1], pts[0]);
      if (tan.lengthSq() > 1e-10) tan.normalize();
      else tan.set(1, 0, 0);
      return { pos: pts[0].clone().addScaledVector(tan, dist), tan };
    }
    if (extrapolate && dist > totalLen) {
      const n = pts.length;
      const tan = new THREE.Vector3().subVectors(pts[n - 1], pts[n - 2]);
      if (tan.lengthSq() > 1e-10) tan.normalize();
      else tan.set(1, 0, 0);
      return { pos: pts[n - 1].clone().addScaledVector(tan, dist - totalLen), tan };
    }
    const clamped = Math.max(0, Math.min(totalLen, dist));
    let idx = 0;
    while (idx < dists.length - 2 && dists[idx + 1] < clamped) idx++;
    const d0 = dists[idx];
    const d1 = dists[idx + 1];
    const f = d1 > d0 ? (clamped - d0) / (d1 - d0) : 0;
    const pos = new THREE.Vector3().lerpVectors(pts[idx], pts[idx + 1], f);
    const tan = new THREE.Vector3().subVectors(pts[idx + 1], pts[idx]);
    if (tan.lengthSq() > 1e-8) tan.normalize();
    else tan.set(1, 0, 0);
    return { pos, tan };
  }

  /**
   * Create a crisp chevron mesh pointing along +X in XZ plane.
   */
  function buildChevronMesh(mat, scale = 1, geoList = previewGeos) {
    const shape = new THREE.Shape();
    shape.moveTo(0.24 * scale, 0);
    shape.lineTo(-0.14 * scale, 0.19 * scale);
    shape.lineTo(-0.04 * scale, 0);
    shape.lineTo(-0.14 * scale, -0.19 * scale);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    geoList.push(geo);
    return new THREE.Mesh(geo, mat);
  }

  function buildArrowheadMesh(mat, scale = 1, geoList = previewGeos) {
    const shape = new THREE.Shape();
    shape.moveTo(0.46 * scale, 0);
    shape.lineTo(-0.24 * scale, 0.30 * scale);
    shape.lineTo(-0.10 * scale, 0);
    shape.lineTo(-0.24 * scale, -0.30 * scale);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    geoList.push(geo);
    return new THREE.Mesh(geo, mat);
  }

  function clearThreatArc() {
    clearGroupOwned(threatLayer, threatGeos, threatMats);
    threatAnim = null;
  }

  function clearPreview() {
    clearGroupOwned(previewLayer, previewGeos, previewMats);
    previewAnim = null;
  }

  // W5.1-A: while combat resolves, resting threat arcs / preview arrows are suppressed so the
  // Battle Slip and retreating columns never fight stale inward-pointing arrows.
  function setResolving(flag) {
    const next = Boolean(flag);
    if (next === resolvingLock) return resolvingLock;
    resolvingLock = next;
    if (next) {
      clearThreatArc();
      clearPreview();
    }
    threatLayer.visible = !next;
    previewLayer.visible = !next;
    return resolvingLock;
  }
  function isArrowSuppressed() {
    return resolvingLock;
  }

  /**
   * Render an elevated 3D threat arc soaring cleanly above bridges and river from fromId -> toId.
   * - opts.isAssault !== false (Assault threat): bold vermilion-amber Krupp arc (y = 0.55 -> 1.95)
   * - opts.isAssault === false (March threat): lower crisp crimson arc (y = 0.42 -> 1.35)
   * Pass null / omit toId to clear cleanly. Also cleared on skip() and dispose().
   */
  function setThreatArc(fromId, toId, opts = {}) {
    clearThreatArc();
    if (resolvingLock) return false;
    if (disposed || !fromId || !toId || fromId === toId) return false;
    if (!provMap.has(fromId) || !provMap.has(toId)) return false;

    const isAssault = opts?.isAssault !== false;
    // W5-A: spring from the garrison stand (y = 0.18, aligned with the badge projection), land on the target rim
    const baseY = ARC_STAND_Y;
    const apexY = isAssault ? 1.95 : 1.35;
    const ctrlY = 2 * apexY - baseY;

    const originPos = getStandPos(fromId, baseY);
    const targetCentre = getStandPos(toId, baseY);
    // East's public threat: tip stops cleanly outside the ring at 3 o'clock
    const threatSide = opts?.side || 'east';
    const targetPos = clockLanding(originPos, targetCentre, THREAT_RING.outerOut(isAssault) + ARROW_RING_GAP, threatSide);
    const midPos = new THREE.Vector3().addVectors(originPos, targetPos).multiplyScalar(0.5);
    midPos.y = ctrlY;
    const arcCurve = new THREE.QuadraticBezierCurve3(originPos, midPos, targetPos);

    const outerColor = isAssault ? PALETTE.threatVermilion : PALETTE.kruppCrimson;
    const coreColor = isAssault ? PALETTE.amberLantern : 0xff6b4a;
    const chevColor = isAssault ? PALETTE.amberWhite : PALETTE.cream;

    // W7-B: opaque non-tone-mapped outer shaft (zero salmon-peach core bleed) so shaft + arrowhead read as ONE unified woodblock stroke;
    // bright core accents stay strictly on sweeping chevrons & target rings.
    const outerMat = new THREE.MeshBasicMaterial({
      color: outerColor,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
      toneMapped: false,
    });
    const chevMat = new THREE.MeshBasicMaterial({
      color: chevColor,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });
    const chevCasingMat = new THREE.MeshBasicMaterial({
      color: PALETTE.arrowCasing,
      side: THREE.DoubleSide,
      transparent: false,
      opacity: 1.0,
      depthWrite: false,
      toneMapped: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: isAssault ? PALETTE.threatVermilion : PALETTE.kruppCrimson,
      transparent: true,
      opacity: isAssault ? 0.88 : 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: isAssault ? 0.92 : 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    threatMats.push(outerMat, chevMat, chevCasingMat, ringMat, innerRingMat);

    const outerRadius = isAssault ? 0.135 : 0.095;
    const casingGeo = new THREE.TubeGeometry(arcCurve, 44, outerRadius * 1.46, 8, false);
    const casingMat = new THREE.MeshBasicMaterial({
      color: PALETTE.arrowCasing,
      side: THREE.BackSide,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
      toneMapped: false,
    });
    threatGeos.push(casingGeo);
    threatMats.push(casingMat);
    const casingMesh = new THREE.Mesh(casingGeo, casingMat);
    casingMesh.name = 'threatArcCasing';
    casingMesh.renderOrder = OVERLAY_RENDER_ORDER - 1;
    threatLayer.add(casingMesh);

    const outerGeo = new THREE.TubeGeometry(arcCurve, 44, outerRadius, 8, false);
    threatGeos.push(outerGeo);

    const outerArc = new THREE.Mesh(outerGeo, outerMat);
    outerArc.name = isAssault ? 'threatArcAssaultOuter' : 'threatArcMarchOuter';
    outerArc.userData.isThreatArc = true;
    outerArc.userData.baseY = baseY;
    outerArc.userData.apexY = apexY;
    threatLayer.add(outerArc);

    // W7.1-A: crisp pale ivory/amber dashed spine riding the upper arc ridge for grayscale urgency
    const spineMat = new THREE.MeshBasicMaterial({
      color: isAssault ? PALETTE.amberWhite : PALETTE.cream,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
      toneMapped: false,
    });
    threatMats.push(spineMat);
    const dashCount = 10;
    const dashSpan = 0.044;
    const dashStart = 0.06;
    const dashEnd = 0.88;
    const dashStep = (dashEnd - dashStart - dashSpan) / Math.max(1, dashCount - 1);
    const dashLiftY = outerRadius * 0.72;
    for (let d = 0; d < dashCount; d++) {
      const u0 = dashStart + d * dashStep;
      const pts = [];
      for (let s = 0; s < 5; s++) {
        const pt = arcCurve.getPointAt(u0 + (s / 4) * dashSpan);
        pt.y += dashLiftY;
        pts.push(pt);
      }
      const dashCurve = new THREE.CatmullRomCurve3(pts);
      const dashGeo = new THREE.TubeGeometry(dashCurve, 4, outerRadius * 0.34, 6, false);
      threatGeos.push(dashGeo);
      const dashMesh = new THREE.Mesh(dashGeo, spineMat);
      dashMesh.name = 'threatArcSpineDash';
      dashMesh.renderOrder = OVERLAY_RENDER_ORDER + 1;
      threatLayer.add(dashMesh);
    }

    // Terminal directional arrowhead angled along arc tangent right into toId
    const coneDims = isAssault ? ARROW_CONE.assault : ARROW_CONE.march;
    const coneGeo = new THREE.ConeGeometry(coneDims[0], coneDims[1], 10);
    coneGeo.rotateZ(-Math.PI / 2);
    threatGeos.push(coneGeo);
    const endTan = arcCurve.getTangentAt(0.98);
    // W7-B: arrowhead matches outerMat (opaque, toneMapped: false) so head + shaft form one unified woodblock stroke
    const headMat = new THREE.MeshBasicMaterial({
      color: outerColor,
      transparent: false,
      opacity: 1.0,
      side: THREE.DoubleSide,
      depthWrite: true,
      toneMapped: false,
    });
    threatMats.push(headMat);
    const headMesh = new THREE.Mesh(coneGeo, headMat);
    headMesh.name = 'threatArcArrowhead';
    headMesh.userData.landing = threatSide === 'west' ? 'nine' : 'three';
    // Seat the cone base back onto the arc shaft so head + shaft read as one unified vector
    headMesh.position.copy(targetPos).addScaledVector(endTan, -coneDims[1] * 0.28);
    headMesh.rotation.set(0, headingFromTangent(endTan), pitchFromTangent(endTan));
    headMesh.renderOrder = OVERLAY_RENDER_ORDER + 2;
    // W6-A: inverted-hull dark charcoal casing so the tip never fades into cream sand
    const headCasingMat = new THREE.MeshBasicMaterial({
      color: PALETTE.arrowCasing,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    threatMats.push(headCasingMat);
    const headCasing = new THREE.Mesh(coneGeo, headCasingMat);
    headCasing.name = 'threatArcArrowheadCasing';
    headCasing.scale.setScalar(ARROW_CASING_SCALE);
    headCasing.renderOrder = OVERLAY_RENDER_ORDER + 1;
    headMesh.add(headCasing);
    threatLayer.add(headMesh);

    // Animated sweeping directional chevrons lifted above the opaque shaft with dark-ink backing
    const chevrons = [];
    const chevCount = isAssault ? 5 : 4;
    const chevScale = isAssault ? 1.35 : 1.05;
    const chevLiftY = outerRadius * 0.92;
    for (let c = 0; c < chevCount; c++) {
      const cm = buildChevronMesh(chevMat, chevScale, threatGeos);
      cm.userData.isThreatChevron = true;
      cm.renderOrder = OVERLAY_RENDER_ORDER + 2;
      const cmCasing = buildChevronMesh(chevCasingMat, chevScale * 1.24, threatGeos);
      cmCasing.name = 'threatChevronCasing';
      cmCasing.position.set(0, -0.012, 0);
      cmCasing.renderOrder = OVERLAY_RENDER_ORDER + 1;
      cm.add(cmCasing);
      threatLayer.add(cm);
      chevrons.push({ mesh: cm, offset: c / chevCount });
    }

    // Pulsing target ring(s) around toId
    // Slim crisp target ring: frames the province (e.g. Free Port) without swallowing the port
    // crane or hiding sculpted blast craters around the island
    const retGeo = makeDashedRingGeometry(THREAT_RING.outerIn(isAssault), THREAT_RING.outerOut(isAssault), 16, 0.74);
    retGeo.rotateX(-Math.PI / 2);
    threatGeos.push(retGeo);
    const reticle = new THREE.Mesh(retGeo, ringMat);
    reticle.name = 'threatArcTargetRing';
    reticle.position.set(targetCentre.x, 0.22, targetCentre.z);
    reticle.renderOrder = OVERLAY_RENDER_ORDER;
    threatLayer.add(reticle);

    let innerReticle = null;
    if (isAssault) {
      // Broken inner ring: battle scars stay legible beneath the reticle
      const innerRetGeo = makeDashedRingGeometry(THREAT_RING.innerIn, THREAT_RING.innerOut, 12, 0.62);
      innerRetGeo.rotateX(-Math.PI / 2);
      threatGeos.push(innerRetGeo);
      innerReticle = new THREE.Mesh(innerRetGeo, innerRingMat);
      innerReticle.name = 'threatArcTargetRingInner';
      innerReticle.position.set(targetCentre.x, 0.24, targetCentre.z);
      innerReticle.renderOrder = OVERLAY_RENDER_ORDER;
      threatLayer.add(innerReticle);
    }
    // Overlays render above land.js scarGroup and never get swallowed by crater lips
    for (const m of [ringMat, innerRingMat]) m.depthTest = false;
    outerArc.renderOrder = OVERLAY_RENDER_ORDER;
    headMesh.renderOrder = OVERLAY_RENDER_ORDER + 2;
    const washer = buildBreechWasher(originPos, outerColor, threatGeos, threatMats, threatLayer);
    washer.userData.threatFrom = fromId;

    threatAnim = {
      isAssault,
      fromId,
      toId,
      baseY,
      apexY,
      arcCurve,
      outerMat,
      chevMat,
      ringMat,
      innerRingMat,
      chevrons,
      chevLiftY,
      reticle,
      innerReticle,
      washer,
      originPos: originPos.clone(),
      targetCentre: targetCentre.clone(),
    };

    for (const ch of chevrons) {
      const u = ch.offset;
      const p = arcCurve.getPointAt(u);
      const tan = arcCurve.getTangentAt(u);
      ch.mesh.position.set(p.x, p.y + chevLiftY, p.z);
      ch.mesh.rotation.set(0, headingFromTangent(tan), pitchFromTangent(tan));
    }

    return true;
  }

  /**
   * Build the pulsing crimson Krupp targeting arc (Assault) or crisp directional pulsing spline
   * (March / Reinforce). Respects strict sealed-load boundary!
   */
  function previewRoute(load) {
    clearPreview();
    if (disposed || resolvingLock || isSealedLoad(load)) return;

    const orderType = load.order?.type;
    const isSpur = orderType === 'spur';
    const isCut = Boolean(load.cut);
    const isAssault = !isCut && orderType === 'assault';
    const isMarchOrReinforce = !isCut && (orderType === 'march' || orderType === 'reinforce');
    const isRoundtrip = Boolean(load.returnCargo) || orderType === 'tradeGrain' || orderType === 'tradeSteel';
    const path = Array.isArray(load.path) ? load.path : [];
    const rawFrom = load.from ?? load.order?.from ?? (path.length >= 2 ? path[path.length - 2] : null);
    const rawTo = load.to ?? load.order?.to ?? (path.length >= 1 ? path[path.length - 1] : null);
    const isContestedSingleEdge =
      !isCut && (orderType === 'march' || orderType === 'assault') && rawFrom && rawTo && rawFrom !== rawTo;
    const renderPath = isContestedSingleEdge ? [rawFrom, rawTo] : path;

    // Ghost ties across the Northern Ford for a projected Spur order
    let ghostMat = null;
    if (isSpur && fordCrossing) {
      ghostMat = new THREE.MeshBasicMaterial({
        color: PALETTE.brassBright,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      });
      previewMats.push(ghostMat);

      const tCurve = fordCrossing.trestleCurve;
      const count = 11;
      const tieGeo = new THREE.BoxGeometry(0.06, 0.025, 0.44);
      previewGeos.push(tieGeo);
      const ties = new THREE.InstancedMesh(tieGeo, ghostMat, count);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const p = tCurve.getPointAt(u);
        const t = tCurve.getTangentAt(u);
        dummy.position.set(p.x, RAIL_CROWN_Y + 0.02, p.z);
        dummy.rotation.set(0, headingFromTangent(t), 0);
        dummy.updateMatrix();
        ties.setMatrixAt(i, dummy.matrix);
      }
      ties.instanceMatrix.needsUpdate = true;
      previewLayer.add(ties);

      for (const sgn of [-1, 1]) {
        const rGeo = buildRibbonGeometry(tCurve, {
          segments: 20,
          bottomWidth: 0.032,
          topWidth: 0.024,
          yBottomOffset: 0.015,
          yTopOffset: 0.038,
          offsetX: sgn * RAIL_HALF_GAUGE,
        });
        previewGeos.push(rGeo);
        previewLayer.add(new THREE.Mesh(rGeo, ghostMat));
      }
    }

    if (renderPath.length === 1) {
      const pos = getProvPos(renderPath[0], RAIL_CROWN_Y + 0.04);
      const ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringColor = orderType === 'bread' ? PALETTE.amberLantern : PALETTE.brassBright;
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      previewGeos.push(ringGeo);
      previewMats.push(ringMat);
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.position.copy(pos);
      previewLayer.add(mesh);
      previewAnim = {
        mode: 'ring',
        ringMesh: mesh,
        ringMat,
        ghostMat,
        baseColor: new THREE.Color(ringColor),
        sheenColor: new THREE.Color(PALETTE.amberWhite),
      };
      return;
    }

    if (renderPath.length < 2) {
      if (ghostMat) {
        previewAnim = {
          mode: 'ring',
          ringMesh: null,
          ringMat: null,
          ghostMat,
          baseColor: new THREE.Color(PALETTE.brassBright),
          sheenColor: new THREE.Color(PALETTE.amberWhite),
        };
      }
      return;
    }

    const isWestPreview = load.side !== 'east';
    const sideColor = load.side === 'east' ? PALETTE.eastBright : PALETTE.westPreviewTeal;
    const primaryColor = isCut
      ? PALETTE.amber
      : isAssault
        ? (isWestPreview ? PALETTE.westPreviewTeal : PALETTE.kruppCrimson)
        : isMarchOrReinforce
          ? sideColor
          : load.side === 'east'
            ? PALETTE.eastBright
            : PALETTE.brassBright;
    const primaryMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: isCut ? 0.65 : isAssault ? 0.84 : 0.76,
      depthWrite: false,
    });
    previewMats.push(primaryMat);
    const basePrimaryColor = new THREE.Color(primaryColor);
    const sheenPrimaryColor = new THREE.Color(
      isCut
        ? PALETTE.amberCore
        : isWestPreview
          ? (isAssault || isMarchOrReinforce ? PALETTE.westPreviewTealCore : PALETTE.amberWhite)
          : PALETTE.amberCore
    );

    const returnMat = isRoundtrip
      ? new THREE.MeshBasicMaterial({
          color: PALETTE.wheat,
          transparent: true,
          opacity: 0.66,
          depthWrite: false,
        })
      : null;
    if (returnMat) previewMats.push(returnMat);

    // Track ribbons along every edge of the preview path (STRICTLY single contested edge for march/assault!)
    for (let i = 0; i < renderPath.length - 1; i++) {
      const rec = edgeByPair.get(pairKey(renderPath[i], renderPath[i + 1]));
      if (!rec) continue;
      const segs = Math.max(10, Math.ceil(rec.length * 6));

      if (isCut) {
        const dashes = Math.max(4, Math.floor(rec.length / 0.42));
        const dGeo = new THREE.BoxGeometry(0.22, 0.028, 0.14);
        previewGeos.push(dGeo);
        for (let d = 1; d < dashes; d++) {
          const u = d / dashes;
          const p = rec.curve.getPointAt(u);
          const t = rec.curve.getTangentAt(u);
          const m = new THREE.Mesh(dGeo, primaryMat);
          m.position.set(p.x, p.y + 0.04, p.z);
          m.rotation.y = headingFromTangent(t);
          previewLayer.add(m);
        }
      } else {
        const g = buildRibbonGeometry(rec.curve, {
          segments: segs,
          bottomWidth: isAssault ? 0.30 : isContestedSingleEdge ? 0.28 : 0.24,
          topWidth: isAssault ? 0.23 : isContestedSingleEdge ? 0.21 : 0.18,
          yBottomOffset: 0.008,
          yTopOffset: isAssault ? 0.050 : 0.042,
          offsetX: isRoundtrip ? -0.13 : 0,
        });
        previewGeos.push(g);
        const ribbonMesh = new THREE.Mesh(g, primaryMat);
        ribbonMesh.userData.previewEdge = `${renderPath[i]}>${renderPath[i + 1]}`;
        previewLayer.add(ribbonMesh);

        if (isRoundtrip && returnMat) {
          const rg = buildRibbonGeometry(rec.curve, {
            segments: segs,
            bottomWidth: 0.14,
            topWidth: 0.1,
            yBottomOffset: 0.012,
            yTopOffset: 0.042,
            offsetX: 0.16,
          });
          previewGeos.push(rg);
          previewLayer.add(new THREE.Mesh(rg, returnMat));
        }
      }
    }

    // Bold directional arrowhead pointing right into rawTo for single-edge march/assault previews
    let marchArrow = null;
    let arrowMat = null;
    let baseArrowColor = null;
    if (isContestedSingleEdge) {
      const edgeSample = buildPathSample(renderPath, rawTo);
      const arrowDist = Math.max(edgeSample.totalLen * 0.5, edgeSample.totalLen - PREVIEW_ARROW_TRIM);
      const tip = samplePolyline(edgeSample, arrowDist);
      const arrowColor = isWestPreview ? PALETTE.westPreviewGold : isAssault ? PALETTE.amberCore : PALETTE.cream;
      baseArrowColor = new THREE.Color(arrowColor);
      arrowMat = new THREE.MeshBasicMaterial({
        color: arrowColor,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      previewMats.push(arrowMat);
      marchArrow = buildArrowheadMesh(arrowMat, isAssault ? PREVIEW_ARROW_SCALE.assault : PREVIEW_ARROW_SCALE.march, previewGeos);
      marchArrow.name = 'previewArrowhead';
      marchArrow.userData.previewFrom = rawFrom;
      marchArrow.userData.previewTo = rawTo;
      marchArrow.position.set(tip.pos.x, tip.pos.y + 0.095, tip.pos.z);
      marchArrow.rotation.set(0, headingFromTangent(tip.tan), pitchFromTangent(tip.tan));
      marchArrow.renderOrder = OVERLAY_RENDER_ORDER + 2;
      // W6-A: crisp dark charcoal casing/rim beneath the arrowhead (color AND grayscale legibility)
      const casingMat = new THREE.MeshBasicMaterial({
        color: PALETTE.arrowCasing,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      previewMats.push(casingMat);
      const casing = new THREE.Mesh(marchArrow.geometry, casingMat);
      casing.name = 'previewArrowheadCasing';
      casing.scale.setScalar(ARROW_CASING_SCALE);
      casing.position.set(-0.03, -0.006, 0);
      casing.renderOrder = OVERLAY_RENDER_ORDER + 1;
      marchArrow.add(casing);
      previewLayer.add(marchArrow);
    }

    // Throbbing crimson Krupp targeting arc with animated sweeping range chevrons!
    if (isAssault) {
      // W5-A: West preview springs from the garrison stand and lands on the target rim
      const originPos = getStandPos(renderPath[0], ARC_STAND_Y);
      const targetCentre = getStandPos(renderPath[renderPath.length - 1], ARC_STAND_Y);
      // West lands at 9 o'clock just outside the 0.64 reticle; East at 3 o'clock
      const targetPos = clockLanding(originPos, targetCentre, 0.64 + 0.12, isWestPreview ? 'west' : 'east');
      const chordLen = originPos.distanceTo(targetPos);
      const apexY = Math.max(1.85, Math.min(2.65, chordLen * 0.28 + 0.65));
      const midPos = new THREE.Vector3().addVectors(originPos, targetPos).multiplyScalar(0.5);
      midPos.y = 2 * apexY - ARC_STAND_Y;
      const arcCurve = new THREE.QuadraticBezierCurve3(originPos, midPos, targetPos);

      const outerColorHex = isWestPreview ? PALETTE.westPreviewTeal : PALETTE.kruppCrimson;
      const outerMat = new THREE.MeshBasicMaterial({
        color: outerColorHex,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        toneMapped: false,
      });
      const reticleMat = new THREE.MeshBasicMaterial({
        color: outerColorHex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const chevColorHex = isWestPreview ? PALETTE.westPreviewGold : PALETTE.amberCore;
      const chevMat = new THREE.MeshBasicMaterial({
        color: chevColorHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      previewMats.push(outerMat, reticleMat, chevMat);

      const outerGeo = new THREE.TubeGeometry(arcCurve, 44, 0.105, 8, false);
      previewGeos.push(outerGeo);

      const outerArc = new THREE.Mesh(outerGeo, outerMat);
      outerArc.name = isWestPreview ? 'westTealTargetingArc' : 'kruppTargetingArc';
      outerArc.userData.apexY = apexY;
      outerArc.renderOrder = OVERLAY_RENDER_ORDER;
      previewLayer.add(outerArc);
      buildBreechWasher(
        originPos,
        outerColorHex,
        previewGeos,
        previewMats,
        previewLayer,
      );

      // Sweeping range chevrons traveling along the Krupp arc
      const chevrons = [];
      const chevCount = 6;
      for (let c = 0; c < chevCount; c++) {
        const cm = buildChevronMesh(chevMat, 1.15);
        previewLayer.add(cm);
        chevrons.push({ mesh: cm, offset: c / chevCount });
      }

      // Pulsing target reticle ring
      const retGeo = new THREE.RingGeometry(0.46, 0.64, 24);
      retGeo.rotateX(-Math.PI / 2);
      previewGeos.push(retGeo);
      const reticle = new THREE.Mesh(retGeo, reticleMat);
      reticle.name = 'previewTargetReticle';
      reticle.position.set(targetCentre.x, RAIL_CROWN_Y + 0.06, targetCentre.z);
      reticle.renderOrder = OVERLAY_RENDER_ORDER;
      previewLayer.add(reticle);

      previewAnim = {
        mode: 'assault',
        arcCurve,
        outerMat,
        reticleMat,
        chevMat,
        primaryMat,
        arrowMat,
        marchArrow,
        ghostMat,
        basePrimaryColor,
        sheenPrimaryColor,
        baseArrowColor,
        sheenArrowColor: new THREE.Color(PALETTE.amberWhite),
        baseChevColor: new THREE.Color(chevColorHex),
        sheenChevColor: new THREE.Color(PALETTE.amberWhite),
        chevrons,
        reticle,
      };
      // Position chevrons immediately at t=0
      for (const ch of chevrons) {
        const u = ch.offset;
        const p = arcCurve.getPointAt(u);
        const t = arcCurve.getTangentAt(u);
        ch.mesh.position.copy(p);
        ch.mesh.rotation.set(0, headingFromTangent(t), pitchFromTangent(t));
      }
    } else if (isMarchOrReinforce) {
      // Crisp faction-colored directional pulsing spline with marching chevrons
      const sample = buildPathSample(renderPath, renderPath[0]);
      const chevColorHex = isWestPreview ? PALETTE.westPreviewGold : PALETTE.cream;
      const chevMat = new THREE.MeshBasicMaterial({
        color: chevColorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      previewMats.push(chevMat);

      const chevrons = [];
      const chevCount = Math.max(3, Math.min(8, Math.floor(sample.totalLen / 1.8)));
      for (let c = 0; c < chevCount; c++) {
        const cm = buildChevronMesh(chevMat, 0.92);
        previewLayer.add(cm);
        chevrons.push({ mesh: cm, offset: c / chevCount });
      }

      previewAnim = {
        mode: 'spline',
        sample,
        primaryMat,
        chevMat,
        arrowMat,
        marchArrow,
        ghostMat,
        basePrimaryColor,
        sheenPrimaryColor,
        baseArrowColor,
        sheenArrowColor: new THREE.Color(PALETTE.amberWhite),
        baseChevColor: new THREE.Color(chevColorHex),
        sheenChevColor: new THREE.Color(PALETTE.amberWhite),
        chevrons,
      };
      for (const ch of chevrons) {
        const s = samplePolyline(sample, sample.totalLen * ch.offset);
        ch.mesh.position.set(s.pos.x, s.pos.y + 0.075, s.pos.z);
        ch.mesh.rotation.set(0, headingFromTangent(s.tan), 0);
      }
    } else {
      // W8-D: trade, roundtrip, spur, and cut preview routes also get a subtle living brass/verdigris sheen pulse
      const sample = !isCut ? buildPathSample(renderPath, renderPath[0]) : null;
      const chevrons = [];
      let chevMat = null;
      const chevColorHex = isWestPreview ? PALETTE.westPreviewGold : PALETTE.cream;
      if (sample && sample.totalLen > 0.2) {
        chevMat = new THREE.MeshBasicMaterial({
          color: chevColorHex,
          transparent: true,
          opacity: 0.80,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        previewMats.push(chevMat);
        const chevCount = Math.max(2, Math.min(7, Math.floor(sample.totalLen / 2.1)));
        for (let c = 0; c < chevCount; c++) {
          const cm = buildChevronMesh(chevMat, 0.78);
          previewLayer.add(cm);
          chevrons.push({ mesh: cm, offset: c / chevCount });
        }
        for (const ch of chevrons) {
          const s = samplePolyline(sample, sample.totalLen * ch.offset);
          ch.mesh.position.set(s.pos.x, s.pos.y + 0.068, s.pos.z);
          ch.mesh.rotation.set(0, headingFromTangent(s.tan), 0);
        }
      }
      previewAnim = {
        mode: 'ribbon',
        isCut,
        sample,
        primaryMat,
        returnMat,
        ghostMat,
        chevMat,
        chevrons,
        basePrimaryColor,
        sheenPrimaryColor,
        baseReturnColor: returnMat ? new THREE.Color(PALETTE.wheat) : null,
        sheenReturnColor: returnMat ? new THREE.Color(PALETTE.amberWhite) : null,
        baseChevColor: chevMat ? new THREE.Color(chevColorHex) : null,
        sheenChevColor: chevMat ? new THREE.Color(PALETTE.amberWhite) : null,
      };
    }
  }

  /**
   * Violent amber-white severed-rail flash + brief sleeper jolt on an edge.
   * Auto-decays in update(dt) and resets cleanly on skip().
   */
  function clearCutFlashes() {
    for (const f of activeCutFlashes) {
      if (f.rec?.edgeGroup) f.rec.edgeGroup.position.set(0, 0, 0);
      if (f.flashGroup.parent) f.flashGroup.parent.remove(f.flashGroup);
      for (const g of f.geos) g.dispose();
      for (const m of f.mats) m.dispose();
    }
    activeCutFlashes = [];
  }

  function pulseCutEdge(from, to) {
    if (disposed) return false;
    const rec = edgeByPair.get(pairKey(from, to));
    if (!rec) return false;

    // Replace existing flash on the same edge cleanly
    const existingIdx = activeCutFlashes.findIndex((f) => f.rec.pairKey === rec.pairKey);
    if (existingIdx >= 0) {
      const old = activeCutFlashes.splice(existingIdx, 1)[0];
      if (old.rec?.edgeGroup) old.rec.edgeGroup.position.set(0, 0, 0);
      if (old.flashGroup.parent) old.flashGroup.parent.remove(old.flashGroup);
      for (const g of old.geos) g.dispose();
      for (const m of old.mats) m.dispose();
    }

    const geos = [];
    const mats = [];
    const flashGroup = new THREE.Group();
    flashGroup.name = `cutFlash:${rec.pairKey}`;

    const flashMat = new THREE.MeshBasicMaterial({
      color: PALETTE.amberWhite,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
    });
    const amberMat = new THREE.MeshBasicMaterial({
      color: PALETTE.amberLantern,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    mats.push(flashMat, amberMat);

    const ribbonGeo = buildRibbonGeometry(rec.curve, {
      segments: Math.max(12, Math.ceil(rec.length * 6)),
      bottomWidth: 0.42,
      topWidth: 0.30,
      yBottomOffset: -0.02,
      yTopOffset: 0.08,
    });
    geos.push(ribbonGeo);
    flashGroup.add(new THREE.Mesh(ribbonGeo, amberMat));

    const coreGeo = buildRibbonGeometry(rec.curve, {
      segments: Math.max(12, Math.ceil(rec.length * 6)),
      bottomWidth: 0.16,
      topWidth: 0.12,
      yBottomOffset: 0.02,
      yTopOffset: 0.11,
    });
    geos.push(coreGeo);
    flashGroup.add(new THREE.Mesh(coreGeo, flashMat));

    // Midpoint severed V-flash spark bars
    const mid = rec.curve.getPointAt(0.5);
    const tan = rec.curve.getTangentAt(0.5);
    const burstGeo = new THREE.BoxGeometry(0.46, 0.11, 0.11);
    geos.push(burstGeo);
    const burstPivot = new THREE.Group();
    burstPivot.position.set(mid.x, mid.y + 0.18, mid.z);
    burstPivot.rotation.y = headingFromTangent(tan) + Math.PI * 0.5;
    for (const sgn of [-1, 1]) {
      const m = new THREE.Mesh(burstGeo, flashMat);
      m.position.set(sgn * 0.2, 0.08, 0);
      m.rotation.z = sgn * -0.45;
      burstPivot.add(m);
    }
    flashGroup.add(burstPivot);

    flashLayer.add(flashGroup);
    activeCutFlashes.push({
      rec,
      flashGroup,
      burstPivot,
      flashMat,
      amberMat,
      geos,
      mats,
      age: 0,
      duration: 0.72,
    });
    return true;
  }

  // Safely instantiate minis
  function safeModel(kind, side, opts = {}) {
    if (typeof modelFn !== 'function') return new THREE.Group();
    try {
      return modelFn(kind, side, opts);
    } catch {
      if (kind === 'wagon' && opts.cargo === 'troops') {
        try {
          return modelFn('wagon', side, { ...opts, cargo: null });
        } catch {
          return new THREE.Group();
        }
      }
      return new THREE.Group();
    }
  }

  function configureEngine(obj, side, running, headlampIntensity = null, assaultRim = 0, blastFlare = 0) {
    if (!obj?.userData) return;
    obj.userData.setOwner?.(side);
    obj.userData.setRunning?.(running);
    obj.userData.setFurnaceGlow?.(running ? 1.0 : 0.0);
    obj.userData.setAssaultRim?.(assaultRim, blastFlare, side);
    if (headlampIntensity !== null) {
      if (typeof obj.userData.setHeadlampGlow === 'function') {
        obj.userData.setHeadlampGlow(headlampIntensity);
      } else {
        // Optional safe headlamp flare when minis expose material emissiveIntensity
        obj.traverse?.((child) => {
          if (child?.isMesh && child.material?.emissive && child.position?.x > 0.35 && child.position?.y > 0.42) {
            child.material.emissiveIntensity = headlampIntensity;
          }
        });
      }
    }
  }

  function resolveWagonCargosForLoad(load) {
    if (!load || load.cut) return [];
    if (isSealedLoad(load) || load.cargo === 'sealed') return ['sealed'];
    const type = load.order?.type;
    if (type === 'requisition') return [];
    if (type === 'assault') return ['troops', 'shells'];
    if (type === 'march' || type === 'reinforce') return ['troops'];
    if (type === 'tradeGrain' || type === 'bread') return ['grain'];
    if (type === 'tradeSteel' || type === 'fortify' || type === 'works' || type === 'loop' || type === 'spur') {
      return ['steel'];
    }
    if (load.cargo === 'shells') return ['troops', 'shells'];
    return load.cargo ? [load.cargo] : [];
  }

  function releaseExternalMini(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    if (typeof obj.userData?.dispose === 'function') {
      obj.userData.dispose();
    }
  }

  const stagedEntries = [];

  function clearStaging() {
    while (stagedEntries.length > 0) {
      const entry = stagedEntries.pop();
      for (const obj of entry.minis) releaseExternalMini(obj);
    }
    clearGroupOwned(stagingLayer, stagingGeos);
  }

  function resetStagedOffsets() {
    for (const entry of stagedEntries) {
      for (const item of entry.positions) {
        item.obj.position.set(item.baseX, item.baseY, item.baseZ);
      }
      if (entry.engine && entry.running) {
        configureEngine(entry.engine, entry.side, true, 2.5);
      }
    }
  }

  // Only the public telegraph determines the number of identical covers, even for unused slots.
  // main clears the sidings with a null plan just before dispatching the revealed receipt.
  let firstSealedOrder = Infinity;
  function stage(westLoads, publicPlan, eastPublicLoads) {
    const covers = publicPlan?.holds ? 0 : publicPlan?.sealedSlots ?? 0;
    if (publicPlan) firstSealedOrder = covers ? publicPlan.publicOrders?.length ?? 0 : Infinity;
    setStaging(westLoads, eastPublicLoads, covers);
  }

  function setStaging(westLoads = [], eastLoads = [], covers = 0) {
    if (disposed) return;
    const sanitizeList = (list) =>
      Array.isArray(list) ? list.map((l) => (isSealedLoad(l) ? null : l)) : [];
    lastStaging = {
      west: sanitizeList(westLoads),
      east: sanitizeList(eastLoads),
    };
    clearStaging();

    for (const side of ['west', 'east']) {
      const bays = capitalBays[side];
      if (!bays || bays.length === 0) continue;

      const loads = lastStaging[side].filter((l) => l === null || l.order?.type !== 'requisition');
      const slotCount = Math.max(
        loads.length,
        Math.min(4, Number(lastFrame?.state?.[side]?.slots ?? 2))
      );
      const totalBays = Math.min(4, slotCount);
      setYardActiveBays(side, totalBays);

      for (let b = 0; b < totalBays; b++) {
        const bay = bays[b];
        const rawLoad = b < loads.length ? loads[b] : null;
        const load = isSealedLoad(rawLoad) ? null : rawLoad;
        const entryMinis = [];
        const positions = [];
        let engineObj = null;
        let running = false;

        if (!load) {
          // Dark-chocked engines never prime their lamps or request a route.
          const eng = safeModel('engine', side, { compact: true });
          const ex = bay.centerX + bay.dirSign * 0.25;
          eng.position.set(ex, RAIL_CROWN_Y, bay.z);
          eng.rotation.y = bay.heading;
          configureEngine(eng, side, false, 0);
          stagingLayer.add(eng);
          entryMinis.push(eng);
          positions.push({ obj: eng, baseX: ex, baseY: RAIL_CROWN_Y, baseZ: bay.z });
          engineObj = eng;

          if (side === 'east' && b >= loads.length && b < loads.length + covers) {
            const wagon = safeModel('wagon', side, { cargo: 'sealed' });
            wagon.position.set(ex - bay.dirSign * CAR_SPACING, RAIL_CROWN_Y, bay.z);
            wagon.rotation.y = bay.heading;
            stagingLayer.add(wagon);
            entryMinis.push(wagon);
          }

          const chockGeo = new THREE.BoxGeometry(0.11, 0.085, 0.09);
          stagingGeos.push(chockGeo);
          for (const cz of [-0.15, 0.15]) {
            const chock = new THREE.Mesh(chockGeo, MATS.chock);
            chock.position.set(ex + bay.dirSign * 0.43, RAIL_CROWN_Y + 0.04, bay.z + cz);
            stagingLayer.add(chock);
          }

          const padGeo = new THREE.PlaneGeometry(1.18, 0.56);
          padGeo.rotateX(-Math.PI / 2);
          stagingGeos.push(padGeo);
          const pad = new THREE.Mesh(padGeo, MATS.idlePad);
          pad.position.set(ex, RAIL_CROWN_Y + 0.008, bay.z);
          stagingLayer.add(pad);
        } else if (load.cut) {
          const eng = safeModel('engine', side, { compact: true });
          const ex = bay.centerX + bay.dirSign * 0.25;
          eng.position.set(ex, RAIL_CROWN_Y, bay.z);
          eng.rotation.y = bay.heading;
          configureEngine(eng, side, false, 0);
          stagingLayer.add(eng);
          entryMinis.push(eng);
          positions.push({ obj: eng, baseX: ex, baseY: RAIL_CROWN_Y, baseZ: bay.z });
          engineObj = eng;

          const beaconGeo = new THREE.OctahedronGeometry(0.12, 0);
          stagingGeos.push(beaconGeo);
          const beacon = new THREE.Mesh(beaconGeo, MATS.amberCut);
          beacon.position.set(ex, RAIL_CROWN_Y + 1.05, bay.z);
          stagingLayer.add(beacon);
        } else {
          // Public active consist strictly inside siding track length 3.15
          const cargos = resolveWagonCargosForLoad(load);
          const leadOffset = cargos.length >= 2 ? 0.88 : cargos.length === 1 ? 0.52 : 0.25;
          const engX = bay.centerX + bay.dirSign * leadOffset;

          const eng = safeModel('engine', side, { compact: true });
          eng.position.set(engX, RAIL_CROWN_Y, bay.z);
          eng.rotation.y = bay.heading;
          configureEngine(eng, side, true, 2.5);
          stagingLayer.add(eng);
          entryMinis.push(eng);
          positions.push({ obj: eng, baseX: engX, baseY: RAIL_CROWN_Y, baseZ: bay.z });
          engineObj = eng;
          running = true;

          for (let c = 0; c < cargos.length; c++) {
            const wx = engX - bay.dirSign * (CAR_SPACING * (c + 1));
            const w = safeModel('wagon', side, { cargo: cargos[c] });
            w.position.set(wx, RAIL_CROWN_Y, bay.z);
            w.rotation.y = bay.heading;
            w.userData?.setCargo?.(cargos[c]);
            w.userData?.setOwner?.(side);
            stagingLayer.add(w);
            entryMinis.push(w);
            positions.push({ obj: w, baseX: wx, baseY: RAIL_CROWN_Y, baseZ: bay.z });
          }

          const padLen = Math.min(SIDING_LEN - 0.12, 1.02 + cargos.length * CAR_SPACING);
          const padGeo = new THREE.PlaneGeometry(padLen, 0.58);
          padGeo.rotateX(-Math.PI / 2);
          stagingGeos.push(padGeo);
          const pad = new THREE.Mesh(padGeo, MATS.activePad);
          pad.position.set(engX - bay.dirSign * (cargos.length * CAR_SPACING * 0.5), RAIL_CROWN_Y + 0.008, bay.z);
          stagingLayer.add(pad);
        }

        stagedEntries.push({
          side,
          bay,
          load,
          sealed: load === null,
          engine: engineObj,
          running,
          minis: entryMinis,
          positions,
        });
      }
    }
  }

  function clearTransient() {
    if (!activeAnim) return;
    for (const obj of activeAnim.minis) releaseExternalMini(obj);
    activeAnim.minis.length = 0;
    while (transientLayer.children.length > 0) {
      transientLayer.remove(transientLayer.children[0]);
    }
  }

  function resetBridgeLanterns() {
    for (const br of bridgeLanternRecords) {
      br.flare = 0;
      br.lampMat.emissiveIntensity = 1.05;
      br.haloMat.opacity = 0.2;
      for (const h of br.halos) h.scale.setScalar(1.0);
    }
  }

  function finishAnimation(fromSkip = false) {
    if (!activeAnim) return;
    const anim = activeAnim;
    activeAnim = null;

    for (const obj of anim.minis) releaseExternalMini(obj);
    anim.minis.length = 0;
    while (transientLayer.children.length > 0) {
      transientLayer.remove(transientLayer.children[0]);
    }
    resetStagedOffsets();
    resetBridgeLanterns();
    resetSignals();
    if (fromSkip) clearCutFlashes();

    if (fromSkip && lastFrame) {
      sync(lastFrame);
    }

    if (!disposed && !anim.completed) {
      anim.completed = true;
      if (typeof anim.onComplete === 'function') {
        anim.onComplete();
      }
    }
  }

  /**
   * Dispatch animated trains & war columns for a resolved Turn receipt.
   * Supports puffCb({ pos, heading, type, isAssault }) for 60-ton cylinder steam bursts
   * and rhythmic piston puffs (isAssault: true emits orange cinders in vfx.js!).
   */
  function dispatchTrains(turn, { onBeat, onComplete, puffCb } = {}) {
    if (disposed) return;

    if (activeAnim) {
      clearTransient();
      resetSignals();
      resetStagedOffsets();
      activeAnim.completed = true;
      activeAnim = null;
    }

    const loads = Array.isArray(turn?.loads) ? turn.loads : [];
    const battles = Array.isArray(turn?.battles) ? turn.battles : [];

    const battleByOrder = new Map();
    for (const b of battles) {
      battleByOrder.set(`${b.side}:${b.index}`, b);
    }

    const spurArriveBySide = { west: null, east: null };
    const tradeArriveBySide = { west: null, east: null };
    const orderAnims = [];
    const beats = [];
    const minis = [];

    function makeDispatchWagons(cargos, side, covered) {
      return cargos.map((type, index) => {
        const cargo = covered && index === 0 ? 'sealed' : type;
        const wagon = safeModel('wagon', side, { cargo });
        wagon.visible = false;
        wagon.userData?.setCargo?.(cargo);
        wagon.userData?.setOwner?.(side);
        transientLayer.add(wagon);
        minis.push(wagon);
        return wagon;
      });
    }

    let maxOrderEnd = 0;
    const fordRec = fordCrossing ? edgeRecords.find((r) => r.isFord) : null;
    const fordCrossingEdgeKey = fordRec ? fordRec.pairKey : null;

    const loadsBySide = { west: [], east: [] };
    for (const l of loads) {
      if (l?.side === 'west' || l?.side === 'east') {
        loadsBySide[l.side].push(l);
      }
    }
    loadsBySide.west.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    loadsBySide.east.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

    for (const side of ['west', 'east']) {
      const capId = capIds[side];
      const sideLoads = loadsBySide[side];
      const sideStaged = stagedEntries.filter((e) => e.side === side && !e.sealed);
      let cursor = 0.08;

      for (let i = 0; i < sideLoads.length; i++) {
        const load = sideLoads[i];
        const idx = load.index ?? i;
        const covered = side === 'east' && idx >= firstSealedOrder && !isSealedLoad(load);
        const order = load.order || {};
        const type = order.type || 'march';
        const path = Array.isArray(load.path) ? load.path : [];
        const isCut = Boolean(load.cut);
        const isRequisition = type === 'requisition' || (path.length === 0 && !order.to && !order.from);
        const isTrade = Boolean(load.returnCargo) || type === 'tradeGrain' || type === 'tradeSteel';
        const isAssault = type === 'assault';
        const isAttack = type === 'march' || isAssault;
        const targetId = isRequisition
          ? capId
          : order.to || path[path.length - 1] || capId;
        const targetPos = getProvPos(targetId, RAIL_CROWN_Y + 0.08);
        const capPos = getProvPos(capId, RAIL_CROWN_Y + 0.08);
        const battle = battleByOrder.get(`${side}:${idx}`) || null;
        const isIntercept = battle?.kind === 'intercept';
        const stagedEntry = sideStaged[i] || null;

        if (isRequisition) {
          const arriveTime = cursor + 0.14;
          beats.push({
            time: arriveTime,
            fired: false,
            payload: { phase: 'arrive', side, index: idx, id: capId, pos: capPos },
          });
          cursor += 0.22;
          maxOrderEnd = Math.max(maxOrderEnd, arriveTime);
          continue;
        }

        let usesFord = false;
        if (fordCrossingEdgeKey && path.length >= 2) {
          for (let p = 0; p < path.length - 1; p++) {
            if (pairKey(path[p], path[p + 1]) === fordCrossingEdgeKey) {
              usesFord = true;
              break;
            }
          }
        }
        const isBuildOrder = type === 'fortify' || type === 'works' || type === 'loop' || type === 'spur';
        let startTime = cursor;
        if (usesFord && spurArriveBySide[side] !== null) {
          startTime = Math.max(startTime, spurArriveBySide[side] + 0.05);
        }
        if (isBuildOrder && tradeArriveBySide[side] !== null) {
          startTime = Math.max(startTime, tradeArriveBySide[side] + 0.05);
        }

        const duration = isTrade
          ? 1.32
          : type === 'bread' || type === 'loop'
            ? 0.72
            : type === 'spur'
              ? 0.74
              : isAttack && !isCut && path.length >= 3
                ? 1.40
                : 1.08;
        const endTime = startTime + duration;
        if (type === 'spur') spurArriveBySide[side] = endTime;
        if (isTrade) tradeArriveBySide[side] = endTime;

        const heaveDur = Math.min(0.22, duration * 0.22);

        beats.push({
          time: startTime,
          fired: false,
          payload: {
            phase: 'depart',
            side,
            index: idx,
            id: order.from || path[0] || capId,
            pos: getProvPos(order.from || path[0] || capId, RAIL_CROWN_Y + 0.08),
          },
        });
        beats.push({
          time: endTime,
          fired: false,
          payload: {
            phase: 'arrive',
            side,
            index: idx,
            id: targetId,
            pos: isIntercept && path.length >= 2
              ? samplePolyline(buildPathSample(path.slice(-2), targetId), buildPathSample(path.slice(-2), targetId).totalLen * 0.5).pos
              : targetPos,
          },
        });

        if (isCut && isAttack) {
          const fromId = order.from || path[0];
          const toId = order.to || path[path.length - 1];
          const colSample = buildPathSample([fromId, toId], targetId);
          const colMini = safeModel('soldiers', side, { regiments: order.n || 1 });
          colMini.visible = false;
          colMini.userData?.setOwner?.(side);
          colMini.userData?.setCount?.(order.n || 1);
          transientLayer.add(colMini);
          minis.push(colMini);

          orderAnims.push({
            kind: 'cutMarch',
            side,
            isAssault,
            startTime,
            endTime,
            heaveDur: 0,
            sample: colSample,
            soldiers: colMini,
            isIntercept,
            brokeThrough: battle?.result === 'capture',
          });
        } else if (isAttack) {
          const fullSample = buildPathSample(path, targetId);
          const railPath = path.length >= 3 ? path.slice(0, -1) : null;
          // 2-node Assault still launches a locomotive push up to the origin/quay jump-off!
          const railSample = railPath
            ? buildPathSample(railPath, capId)
            : isAssault && path.length >= 2
              ? fullSample
              : null;
          const railFracCap = railPath ? 1.0 : 0.44;
          const finalSample = buildPathSample(path.slice(-2), targetId);
          // W6-A: Assault (and contested March) locos drive along the FULL path right onto the
          // attack bridge edge from → to and hold ~48% across it (just outside the target ring).
          const holdOnBridge = Boolean(railSample) && path.length >= 2 && (isAssault || Boolean(battle));
          const bridgeHoldDist = holdOnBridge
            ? computeBridgeHoldDist(fullSample, railPath ? railSample.totalLen : 0)
            : null;
          const cargos = resolveWagonCargosForLoad(load);

          let eng = null;
          if (railSample) {
            eng = safeModel('engine', side, { compact: true });
            eng.visible = false;
            configureEngine(eng, side, true, 2.8);
            transientLayer.add(eng);
            minis.push(eng);
          }
          const wagons = eng ? makeDispatchWagons(cargos, side, covered) : [];

          const colMini = safeModel('soldiers', side, { regiments: order.n || 1 });
          colMini.visible = false;
          colMini.userData?.setOwner?.(side);
          colMini.userData?.setCount?.(order.n || 1);
          transientLayer.add(colMini);
          minis.push(colMini);

          orderAnims.push({
            kind: 'suppliedAttack',
            revealCargo: covered ? cargos[0] : null,
            side,
            index: idx,
            fullSample,
            fireTime: null,
            isAssault,
            startTime,
            endTime,
            heaveDur: eng ? heaveDur : 0,
            splitRatio: railSample ? (railPath ? 0.58 : 0.48) : 0,
            railSample,
            railFracCap,
            holdOnBridge,
            bridgeHoldDist,
            finalSample,
            engine: eng,
            wagons,
            soldiers: colMini,
            stagedEntry,
            cylinderFired: false,
            lastPuffTime: -Infinity,
            isIntercept,
            brokeThrough: battle?.result === 'capture',
          });
        } else {
          const sample = buildPathSample(path, capId);
          const cargos = resolveWagonCargosForLoad(load);
          const eng = safeModel('engine', side, { compact: true });
          eng.visible = false;
          configureEngine(eng, side, true, 2.6);
          transientLayer.add(eng);
          minis.push(eng);

          const wagons = makeDispatchWagons(cargos, side, covered);

          orderAnims.push({
            kind: isTrade ? 'trade' : 'rail',
            revealCargo: covered ? cargos[0] : null,
            cut: isCut,
            side,
            type,
            isAssault: false,
            startTime,
            endTime,
            heaveDur,
            sample,
            engine: eng,
            wagons,
            stagedEntry,
            cylinderFired: false,
            lastPuffTime: -Infinity,
            returnCargo: isSealedLoad(load) ? null : load.returnCargo || null,
            swapped: false,
            revealSpur: type === 'spur',
            spurRevealed: false,
          });
        }

        cursor = startTime + 0.28;
        maxOrderEnd = Math.max(maxOrderEnd, endTime);
      }
    }

    firstSealedOrder = Infinity;

    // Phase 2: Fire (once per Assault / barrage > 0)
    const fireBattles = battles.filter((b) => Number(b.barrage) > 0);
    let fireCursor = maxOrderEnd + (loads.length > 0 ? 0.14 : 0.08);
    for (const b of fireBattles) {
      const pos = b.kind === 'intercept'
        ? samplePolyline(buildPathSample([b.from, b.to], b.to), buildPathSample([b.from, b.to], b.to).totalLen * 0.5).pos
        : getProvPos(b.to, RAIL_CROWN_Y + 0.14);
      beats.push({
        time: fireCursor,
        fired: false,
        payload: { phase: 'fire', side: b.side, index: b.index ?? null, id: b.to, pos },
      });
      fireCursor += 0.18;
    }

    // Phase 3: Flag (once per capture)
    const captureBattles = battles.filter((b) => b.result === 'capture');
    let flagCursor = (fireBattles.length > 0 ? fireCursor : maxOrderEnd + (loads.length > 0 ? 0.14 : 0.08)) + 0.1;
    for (const b of captureBattles) {
      beats.push({
        time: flagCursor,
        fired: false,
        payload: {
          phase: 'flag',
          side: b.side,
          index: b.index ?? null,
          id: b.to,
          pos: getProvPos(b.to, RAIL_CROWN_Y + 0.18),
        },
      });
      flagCursor += 0.18;
    }

    // Phase 4: Home (once per power)
    const homeBase =
      (captureBattles.length > 0 ? flagCursor : fireBattles.length > 0 ? fireCursor : maxOrderEnd) + 0.22;
    const westHomeTime = loads.length === 0 ? 0.22 : homeBase;
    const eastHomeTime = westHomeTime + 0.26;
    beats.push({
      time: westHomeTime,
      fired: false,
      payload: {
        phase: 'home',
        side: 'west',
        index: null,
        id: capIds.west,
        pos: getProvPos(capIds.west, RAIL_CROWN_Y + 0.12),
      },
    });
    beats.push({
      time: eastHomeTime,
      fired: false,
      payload: {
        phase: 'home',
        side: 'east',
        index: null,
        id: capIds.east,
        pos: getProvPos(capIds.east, RAIL_CROWN_Y + 0.12),
      },
    });

    const rawTotal = eastHomeTime + 0.32;
    let totalDuration = loads.length === 0 ? Math.max(0.85, rawTotal) : Math.max(2.15, Math.min(3.95, rawTotal));

    if (rawTotal > 3.95) {
      const s = 3.63 / Math.max(0.01, eastHomeTime);
      for (const b of beats) b.time *= s;
      for (const a of orderAnims) {
        a.startTime *= s;
        a.endTime *= s;
        a.heaveDur = Math.min(a.heaveDur, (a.endTime - a.startTime) * 0.22);
      }
    }

    beats.sort((a, b) => a.time - b.time);

    // W5.1-A: each assaulting loco knows when its own barrage fires (post-scaling)
    for (const oa of orderAnims) {
      if (oa.kind !== 'suppliedAttack' || !oa.isAssault) continue;
      const fb = beats.find((b) => b.payload.phase === 'fire' && b.payload.side === oa.side && b.payload.index === oa.index);
      oa.fireTime = fb ? fb.time : oa.endTime;
      // Keep the dispatch alive long enough for the loco to visibly roll back / advance in
      const resolvedAt = Math.max(oa.endTime, oa.fireTime) + ASSAULT_HOLD_AFTER + ASSAULT_RESOLVE_DUR;
      totalDuration = Math.max(totalDuration, Math.min(4.4, resolvedAt + 0.05));
    }

    let firstFireTime = null;
    for (const b of beats) {
      if (b.payload.phase === 'fire' && (firstFireTime === null || b.time < firstFireTime)) {
        firstFireTime = b.time;
      }
    }

    activeAnim = {
      time: 0,
      totalDuration,
      firstFireTime,
      beats,
      orderAnims,
      minis,
      onBeat,
      onComplete,
      puffCb: typeof puffCb === 'function' ? puffCb : null,
      completed: false,
      wheelAngle: 0,
    };
  }

  function skip() {
    if (disposed) return;
    clearThreatArc();
    clearPreview();
    if (activeAnim) {
      finishAnimation(true);
    } else {
      clearCutFlashes();
      resetStagedOffsets();
      resetBridgeLanterns();
    }
  }

  function resetSignals() {
    for (const signal of signals) {
      signal.requested = false;
      signal.lift = signal.blade.rotation.z = 0;
      signal.lens.material = stopLens;
    }
  }

  function requestSignals(oa, sample, dist, reverse) {
    if (oa.cut || !sample.signalSpans) return;
    const cut = lastFrame?.supply?.[oa.side]?.cut;
    const tail = CAR_SPACING * oa.wagons.length;
    for (const { rec, start, end } of sample.signalSpans) {
      // Give the next block a short lead and keep it clear through the last axle.
      if (dist < start - (reverse ? tail : 1.1) || dist > end + (reverse ? 1.1 : tail)) continue;
      if (activeCutFlashes.some(f => f.rec === rec)) continue;
      if (rec.isFord) {
        // A newly built private spur can open during this very dispatch.
        const bank = rec.masts[oa.side === 'west' ? 0 : 1];
        if (bank.userData.state === 'closed') continue;
      } else {
        const route = lastFrame?.routes?.[oa.side]?.find(r =>
          (r.from === rec.from && r.to === rec.to) || (r.to === rec.from && r.from === rec.to));
        if (route?.open === false || route?.mode === 'closed' || rec.edge.railBuilt === false) continue;
      }
      if (cut?.includes(rec.from) || cut?.includes(rec.to)) continue;
      for (const mast of rec.masts) {
        if (mast.userData.state !== 'closed') mast.userData.signal.requested = true;
      }
    }
  }

  function placeConsist(oa, sample, dist, reverseFacing = false, extrapolate = false) {
    const { engine: eng, wagons } = oa;
    requestSignals(oa, sample, dist, reverseFacing);
    const lead = samplePolyline(sample, dist, extrapolate);
    const yaw = headingFromTangent(lead.tan) + (reverseFacing ? Math.PI : 0);
    if (eng) {
      eng.visible = true;
      eng.position.copy(lead.pos);
      eng.rotation.set(0, yaw, 0);
    }
    const dirSign = reverseFacing ? -1 : 1;
    for (let c = 0; c < wagons.length; c++) {
      const w = wagons[c];
      w.visible = true;
      const wDist = dist - dirSign * (CAR_SPACING * (c + 1));
      // Keep the coupling gap as the last wagon eases out of the siding after recoil.
      const ws = samplePolyline(sample, wDist, true);
      w.position.copy(ws.pos);
      w.rotation.set(0, headingFromTangent(ws.tan) + (reverseFacing ? Math.PI : 0), 0);
    }
    return { pos: lead.pos, heading: yaw };
  }

  function applyStagedRecoil(entry, recoilOffset, flareIntensity) {
    if (!entry) return;
    for (const item of entry.positions) {
      item.obj.position.set(
        item.baseX - entry.bay.dirSign * recoilOffset,
        item.baseY,
        item.baseZ
      );
    }
    if (entry.engine && entry.running) {
      configureEngine(entry.engine, entry.side, true, flareIntensity);
    }
  }

  /**
   * W6-A: distance along fullSample ~45–52% across the final (attack) edge from → to.
   * If the attack edge carries a bridge span, the hold point is kept physically on the bridge deck.
   */
  function computeBridgeHoldDist(fullSample, lastEdgeStart) {
    const total = fullSample?.totalLen || 0;
    const start = Math.max(0, Math.min(total, Number(lastEdgeStart) || 0));
    const edgeLen = Math.max(0, total - start);
    let hold = start + edgeLen * BRIDGE_HOLD_FRAC;
    const span = (fullSample?.edgeSpans || []).find((sp) => sp.dStart >= start - 1e-3);
    if (span && span.dEnd > span.dStart) {
      const lo = Math.max(start + edgeLen * BRIDGE_HOLD_MIN, span.dStart + 0.08);
      const hi = Math.min(start + edgeLen * BRIDGE_HOLD_MAX, span.dEnd - 0.08);
      if (hi >= lo) hold = Math.max(lo, Math.min(hi, hold));
    }
    return hold;
  }

  function markBridgeFlares(sample, dist, targetFlareMap) {
    if (!sample?.edgeSpans) return;
    for (const sp of sample.edgeSpans) {
      if (dist >= sp.dStart - 0.35 && dist <= sp.dEnd + 0.35) {
        targetFlareMap.set(sp.pairKey, 1.0);
      }
    }
  }

  /**
   * W5.1-A: keep the assaulting locomotive physically on the bridgehead/approach through impact
   * and the Battle Slip window, then visibly roll back (hold/tie) or advance in (capture).
   * Returns true while the engine is being shown.
   */
  function updateAssaultEngine(oa, anim, targetFlareMap) {
    if (!(oa.isAssault || oa.holdOnBridge) || !oa.engine || !oa.railSample) return false;
    const onBridge = oa.holdOnBridge && oa.fullSample && Number.isFinite(oa.bridgeHoldDist);
    const holdDist = onBridge ? oa.bridgeHoldDist : oa.railSample.totalLen * oa.railFracCap;
    const holdEnd = Math.max(oa.endTime, oa.fireTime ?? oa.endTime) + ASSAULT_HOLD_AFTER;
    let dist = holdDist;
    let sample = onBridge ? oa.fullSample : oa.railSample;
    if (anim.time > holdEnd) {
      const post = easeInOutCubic(clamp01((anim.time - holdEnd) / ASSAULT_RESOLVE_DUR));
      if (oa.brokeThrough && oa.fullSample) {
        sample = oa.fullSample;
        // Capture: charge off the bridge onto the target province
        const advanceTo = Math.max(holdDist, Math.min(sample.totalLen * 0.94, holdDist + 1.4));
        dist = holdDist + (advanceTo - holdDist) * post;
      } else {
        dist = holdDist - Math.min(1.2, holdDist * 0.42) * post; // visible roll-back toward from, capped
      }
      oa.engineResolved = oa.brokeThrough ? 'advance' : 'rollback';
    } else {
      oa.engineResolved = 'hold';
    }
    placeConsist(oa, sample, dist, false, false);
    // W7-B: faction-tinted rim & warm boiler top catch-edge + glowing firebox during assault resolution
    let assaultRim = oa.isAssault ? 0.38 : 0.26;
    let blastFlare = oa.isAssault ? 0.40 : 0.28;
    if (oa.isAssault) {
      const refFire = Math.min(oa.fireTime ?? oa.endTime, anim.firstFireTime ?? oa.endTime);
      const dtPeak = anim.time - refFire;
      if (dtPeak < 0) {
        const ramp = clamp01(1 + dtPeak / 0.35);
        assaultRim = 0.34 + 0.24 * ramp;
        blastFlare = 0.35 + 0.45 * ramp;
      } else if (dtPeak <= 0.18) {
        assaultRim = 0.62;
        blastFlare = 1.0;
      } else if (dtPeak <= 0.90) {
        const u = clamp01((dtPeak - 0.18) / 0.72);
        assaultRim = 0.62 + (0.24 - 0.62) * u;
        blastFlare = 1.0 + (0.26 - 1.0) * u;
      } else {
        assaultRim = 0.24;
        blastFlare = 0.22;
      }
      if (oa.side === 'east') {
        assaultRim = Math.max(assaultRim, oa.isAssault ? 0.56 : 0.34);
        if (dtPeak >= 0 && dtPeak <= 0.90) blastFlare = Math.max(blastFlare, 0.58);
      }
    } else if (oa.side === 'east') {
      assaultRim = Math.max(assaultRim, 0.34);
    }
    configureEngine(oa.engine, oa.side, true, anim.time <= holdEnd ? 3.2 : 2.6, assaultRim, blastFlare);
    oa.engine?.userData?.spinWheels?.(anim.wheelAngle * (anim.time > holdEnd ? 0.6 : 0));
    markBridgeFlares(sample, Math.max(0, dist), targetFlareMap);
    oa.parkedPos = oa.engine.position.clone();
    return true;
  }

  /** W5.1-A: world position of a side's assaulting locomotive while it is on the board (or null). */
  function getAssaultEnginePos(side, index) {
    if (!activeAnim) return null;
    const oa = activeAnim.orderAnims.find(
      (a) => a.kind === 'suppliedAttack' && a.isAssault && a.side === side && a.index === index
    );
    if (!oa?.engine?.visible) return null;
    return oa.engine.position.clone();
  }

  // W12-HeroRails: per-locomotive motion tracking drives pooled VFX and the chase-camera lead pose.
  const LOCO_TRAIL_HZ = 14;
  const ATTACK_TRAIL_HZ = 16;
  const LOCO_HOLD_TRAIL_HZ = 3.2;
  const LOCO_JET_HZ = 2.6;
  const LOCO_SPARK_HZ = 3.2;
  const SIDING_SIMMER_HZ = 1.8;
  // Dispatch consists cover a whole route in about a second (~40–55 world units/s at peak).
  const LOCO_SPEED_REF = 40; // world units/s that reads as full chase speed (normalized 1)
  const LOCO_TELEPORT_SPEED = 150; // > 2.5 units in one 60 Hz frame = sample swap, not motion
  const LOCO_MOVING_SPEED = 0.3;
  const LOCO_JET_MIN_ACCEL = 1.0;
  const LOCO_BRAKE_ON_ACCEL = -3.0;
  const LOCO_BRAKE_OFF_ACCEL = -1.0;
  const LOCO_BRAKE_MIN_SPEED = 1.0;
  const LOCO_BRAKE_MIN_HOLD = 0.22;

  const finiteVec = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
  const plainPos = (p) => ({ x: p.x, y: p.y, z: p.z });

  function locoPriority(oa) {
    if (oa.kind === 'suppliedAttack') {
      if (oa.side === 'west') return oa.isAssault ? 0 : 1;
      return oa.isAssault ? 2 : 3;
    }
    return oa.side === 'west' ? 4 : 5;
  }

  function locoKind(oa) {
    if (oa.kind === 'suppliedAttack') return oa.isAssault ? 'assault' : 'attack';
    return oa.kind || 'rail';
  }

  function trackDispatchMotion(anim, dt, vfx) {
    for (const oa of anim.orderAnims) {
      const eng = oa.engine;
      if (!eng) continue;
      let m = oa.motion;
      if (!m) {
        m = oa.motion = {
          has: false, x: 0, y: 0, z: 0, rawSpeed: 0, speed: 0, accel: 0, braking: false, brakeAge: 0,
          trailAcc: 0, jetAcc: 0, sparkAcc: 0, departed: false, arrivalSparkFired: false, visible: false, progress: 0,
        };
      }
      const p = eng.position;
      const localT = anim.time - oa.startTime;
      const visible = eng.visible === true && localT >= 0 && finiteVec(p);
      const heading = Number.isFinite(eng.rotation.y) ? eng.rotation.y : 0;
      const attack = oa.kind === 'suppliedAttack';
      const railEnd = attack ? (oa.endTime - oa.startTime) * oa.splitRatio : 0;
      const attackRunning = attack && localT > oa.heaveDur && localT < railEnd;
      const brakeAt = oa.heaveDur + 0.86 * (railEnd - oa.heaveDur);
      const crossedRailEnd = m.visible && localT >= railEnd && localT - dt < railEnd;
      const arrivalSpark = vfx && attack && !m.arrivalSparkFired && localT >= brakeAt && (attackRunning || crossedRailEnd);
      if (arrivalSpark) {
        m.arrivalSparkFired = true;
        m.sparkAcc = 0;
        if (visible) {
          vfx.spawnBrakeSparks?.(plainPos(p), heading);
        } else {
          // A coarse frame can skip the last visible approach pose before the infantry takes over.
          const stop = samplePolyline(oa.railSample, oa.railSample.totalLen * oa.railFracCap);
          vfx.spawnBrakeSparks?.(plainPos(stop.pos), headingFromTangent(stop.tan));
        }
      }
      if (!visible) {
        m.visible = m.has = m.braking = false;
        m.rawSpeed = m.speed = m.accel = 0;
        continue;
      }
      m.visible = true;
      m.progress = clamp01(localT / Math.max(0.01, oa.endTime - oa.startTime));
      const inHeave = (oa.heaveDur || 0) > 0 && localT < oa.heaveDur;
      const assault = Boolean(oa.isAssault);

      if (dt > 1e-5) {
        if (m.has) {
          const step = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z);
          // Ignore teleports (sample swaps / first placement) instead of spiking the speedometer
          const raw = step / dt > LOCO_TELEPORT_SPEED ? m.rawSpeed : step / dt;
          const prev = m.rawSpeed;
          m.rawSpeed += (raw - m.rawSpeed) * Math.min(1, dt * 10);
          const acc = (m.rawSpeed - prev) / dt;
          m.accel += ((Number.isFinite(acc) ? acc : 0) - m.accel) * Math.min(1, dt * 8);
        }
        m.has = true;
        m.x = p.x;
        m.y = p.y;
        m.z = p.z;
      }
      m.speed = clamp01(m.rawSpeed / LOCO_SPEED_REF);

      const moving = m.rawSpeed > LOCO_MOVING_SPEED;
      const wasBraking = m.braking;
      if (!m.braking) {
        m.braking = !inHeave && m.rawSpeed > LOCO_BRAKE_MIN_SPEED && m.accel < LOCO_BRAKE_ON_ACCEL;
        m.brakeAge = 0;
      } else {
        m.brakeAge += dt;
        if (m.brakeAge >= LOCO_BRAKE_MIN_HOLD && (m.accel > LOCO_BRAKE_OFF_ACCEL || m.rawSpeed < LOCO_MOVING_SPEED)) {
          m.braking = false;
        }
      }
      if (!vfx) continue;
      const pos = plainPos(p);

      // Attack consists start their steam and coal smoke on the first forward frame after the heave.
      if (!m.departed && (attack ? attackRunning : !inHeave && moving)) {
        m.departed = true;
        m.jetAcc = 0;
        if (attack) m.trailAcc = 1;
        vfx.spawnCylinderJet?.(pos, heading, { intensity: 1.25 });
      } else if (m.departed && moving && !m.braking && m.accel > LOCO_JET_MIN_ACCEL) {
        m.jetAcc += dt * LOCO_JET_HZ;
        if (m.jetAcc >= 1) {
          m.jetAcc = Math.min(m.jetAcc - 1, 1);
          vfx?.spawnCylinderJet?.(pos, heading, { intensity: 0.6 + 0.5 * m.speed + (assault ? 0.2 : 0) });
        }
      }

      // Stack trail: dense while running, a slow simmer while parked on a bridgehead hold
      const rolling = moving && (!attack || oa.engineResolved === 'advance' || oa.engineResolved === 'rollback');
      const trailHz = attackRunning ? ATTACK_TRAIL_HZ : rolling ? LOCO_TRAIL_HZ : LOCO_HOLD_TRAIL_HZ;
      m.trailAcc += dt * trailHz;
      if (m.trailAcc >= 1) {
        m.trailAcc = Math.min(m.trailAcc - 1, 1);
        const intensity = attackRunning ? 1.15 : rolling ? (0.55 + 0.9 * m.speed) * (assault ? 1.15 : 1) : 0.45;
        vfx?.spawnLocoTrail?.(pos, heading, { intensity, assault });
      }

      // Speed-based sparks cover other braking events, including an attack's post-battle movement.
      if (!attackRunning && !arrivalSpark && m.braking && m.rawSpeed > LOCO_BRAKE_MIN_SPEED) {
        if (!wasBraking) {
          m.sparkAcc = 0;
          vfx?.spawnBrakeSparks?.(pos, heading);
        } else {
          m.sparkAcc += dt * LOCO_SPARK_HZ;
          if (m.sparkAcc >= 1) {
            m.sparkAcc = Math.min(m.sparkAcc - 1, 1);
            vfx?.spawnBrakeSparks?.(pos, heading);
          }
        }
      }
    }
  }

  // Booked (primed, public) siding engines simmer with a faint coal-smoke wisp; chocked & sealed never do.
  function simmerStagedEngines(dt, vfx) {
    if (!vfx) return;
    for (const entry of stagedEntries) {
      if (entry.running !== true || entry.sealed || !entry.load) continue;
      const eng = entry.engine;
      if (!eng || eng.visible === false || !finiteVec(eng.position)) continue;
      if (!Number.isFinite(entry.simmerAcc)) {
        entry.simmerAcc = ((entry.bay?.index ?? 0) * 0.29 + (entry.side === 'east' ? 0.13 : 0)) % 1;
      }
      entry.simmerAcc += dt * SIDING_SIMMER_HZ;
      if (entry.simmerAcc >= 1) {
        entry.simmerAcc = Math.min(entry.simmerAcc - 1, 1);
        const heading = Number.isFinite(eng.rotation.y) ? eng.rotation.y : 0;
        vfx?.spawnLocoTrail?.(plainPos(eng.position), heading, { intensity: 0.35, assault: false });
      }
    }
  }

  /** W12: pose of the highest-priority visible dispatched locomotive, or null at rest. */
  function getLeadTrainPose() {
    if (disposed || !activeAnim) return null;
    let best = null;
    let bestPri = Infinity;
    let bestSpeed = -1;
    for (const oa of activeAnim.orderAnims) {
      const eng = oa.engine;
      if (!eng || eng.visible !== true || activeAnim.time < oa.startTime) continue;
      if (!finiteVec(eng.position)) continue;
      const pri = locoPriority(oa);
      const spd = oa.motion?.speed ?? 0;
      if (pri < bestPri || (pri === bestPri && spd > bestSpeed)) {
        best = oa;
        bestPri = pri;
        bestSpeed = spd;
      }
    }
    if (!best) return null;
    const p = best.engine.position;
    const m = best.motion;
    const heading = Number.isFinite(best.engine.rotation.y) ? best.engine.rotation.y : 0;
    const t = clamp01((activeAnim.time - best.startTime) / Math.max(0.01, best.endTime - best.startTime));
    return {
      pos: { x: p.x, y: p.y, z: p.z },
      heading,
      side: best.side,
      kind: locoKind(best),
      t: Number.isFinite(t) ? t : 0,
      speed: Number.isFinite(m?.speed) ? m.speed : 0,
      braking: Boolean(m?.braking),
    };
  }

  function update(dt, elapsed = 0, vfx = null) {
    if (disposed) return;
    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    const t = Number(elapsed) || 0;

    // Gentle signal pennant breeze
    for (const mast of fordMasts) {
      if (mast.userData.state !== 'closed') {
        mast.userData.pennantPivot.rotation.y = Math.sin(t * 2.8 + mast.userData.basePhase) * 0.16;
      }
    }

    // Subtle amber pulse on cut markers
    for (const m of activeCutMarkers) {
      m.position.y = m.userData.baseY + Math.sin(t * 3.1 + m.userData.phase) * 0.025;
    }

    // Animate preview overlays (calm living brass/verdigris pulse & traveling sheen; zero strobe!)
    if (previewAnim) {
      if (previewAnim.mode === 'assault') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
        if (previewAnim.reticleMat) previewAnim.reticleMat.opacity = 0.68 + pulse * 0.24;
        previewAnim.primaryMat.opacity = 0.68 + pulse * 0.20;
        if (previewAnim.basePrimaryColor && previewAnim.sheenPrimaryColor) {
          previewAnim.primaryMat.color.copy(previewAnim.basePrimaryColor).lerp(previewAnim.sheenPrimaryColor, pulse * 0.28);
        }
        if (previewAnim.chevMat) {
          previewAnim.chevMat.opacity = 0.84 + pulse * 0.14;
          if (previewAnim.baseChevColor && previewAnim.sheenChevColor) {
            previewAnim.chevMat.color.copy(previewAnim.baseChevColor).lerp(previewAnim.sheenChevColor, pulse * 0.24);
          }
        }
        if (previewAnim.arrowMat && previewAnim.marchArrow) {
          previewAnim.arrowMat.opacity = 0.84 + pulse * 0.14;
          if (previewAnim.baseArrowColor && previewAnim.sheenArrowColor) {
            previewAnim.arrowMat.color.copy(previewAnim.baseArrowColor).lerp(previewAnim.sheenArrowColor, pulse * 0.26);
          }
          previewAnim.marchArrow.scale.setScalar(1 + pulse * 0.04);
        }
        const retScale = 0.95 + pulse * 0.12;
        previewAnim.reticle.scale.set(retScale, retScale, retScale);

        const speed = 0.58;
        for (const ch of previewAnim.chevrons) {
          const u = (ch.offset + t * speed) % 1;
          const p = previewAnim.arcCurve.getPointAt(u);
          const tan = previewAnim.arcCurve.getTangentAt(u);
          ch.mesh.position.copy(p);
          ch.mesh.rotation.set(0, headingFromTangent(tan), pitchFromTangent(tan));
        }
      } else if (previewAnim.mode === 'spline') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.0);
        previewAnim.primaryMat.opacity = 0.64 + pulse * 0.22;
        if (previewAnim.basePrimaryColor && previewAnim.sheenPrimaryColor) {
          previewAnim.primaryMat.color.copy(previewAnim.basePrimaryColor).lerp(previewAnim.sheenPrimaryColor, pulse * 0.30);
        }
        if (previewAnim.chevMat) {
          previewAnim.chevMat.opacity = 0.82 + pulse * 0.16;
          if (previewAnim.baseChevColor && previewAnim.sheenChevColor) {
            previewAnim.chevMat.color.copy(previewAnim.baseChevColor).lerp(previewAnim.sheenChevColor, pulse * 0.24);
          }
        }
        if (previewAnim.arrowMat && previewAnim.marchArrow) {
          previewAnim.arrowMat.opacity = 0.84 + pulse * 0.14;
          if (previewAnim.baseArrowColor && previewAnim.sheenArrowColor) {
            previewAnim.arrowMat.color.copy(previewAnim.baseArrowColor).lerp(previewAnim.sheenArrowColor, pulse * 0.25);
          }
          previewAnim.marchArrow.scale.setScalar(1 + pulse * 0.04);
        }
        const speed = 0.44;
        for (const ch of previewAnim.chevrons) {
          const u = (ch.offset + t * speed) % 1;
          const s = samplePolyline(previewAnim.sample, previewAnim.sample.totalLen * u);
          ch.mesh.position.set(s.pos.x, s.pos.y + 0.075, s.pos.z);
          ch.mesh.rotation.set(0, headingFromTangent(s.tan), 0);
        }
      } else if (previewAnim.mode === 'ribbon') {
        const pulse = 0.5 + 0.5 * Math.sin(t * (previewAnim.isCut ? 3.2 : 2.6));
        previewAnim.primaryMat.opacity = (previewAnim.isCut ? 0.56 : 0.64) + pulse * 0.20;
        if (previewAnim.basePrimaryColor && previewAnim.sheenPrimaryColor) {
          previewAnim.primaryMat.color.copy(previewAnim.basePrimaryColor).lerp(previewAnim.sheenPrimaryColor, pulse * 0.28);
        }
        if (previewAnim.returnMat) {
          previewAnim.returnMat.opacity = 0.56 + pulse * 0.18;
          if (previewAnim.baseReturnColor && previewAnim.sheenReturnColor) {
            previewAnim.returnMat.color.copy(previewAnim.baseReturnColor).lerp(previewAnim.sheenReturnColor, pulse * 0.22);
          }
        }
        if (previewAnim.ghostMat) {
          previewAnim.ghostMat.opacity = 0.36 + pulse * 0.18;
        }
        if (previewAnim.chevMat && previewAnim.sample && previewAnim.chevrons?.length) {
          previewAnim.chevMat.opacity = 0.72 + pulse * 0.18;
          if (previewAnim.baseChevColor && previewAnim.sheenChevColor) {
            previewAnim.chevMat.color.copy(previewAnim.baseChevColor).lerp(previewAnim.sheenChevColor, pulse * 0.22);
          }
          const speed = 0.36;
          for (const ch of previewAnim.chevrons) {
            const u = (ch.offset + t * speed) % 1;
            const s = samplePolyline(previewAnim.sample, previewAnim.sample.totalLen * u);
            ch.mesh.position.set(s.pos.x, s.pos.y + 0.068, s.pos.z);
            ch.mesh.rotation.set(0, headingFromTangent(s.tan), 0);
          }
        }
      } else if (previewAnim.mode === 'ring') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
        if (previewAnim.ringMat && previewAnim.ringMesh) {
          previewAnim.ringMat.opacity = 0.60 + pulse * 0.22;
          if (previewAnim.baseColor && previewAnim.sheenColor) {
            previewAnim.ringMat.color.copy(previewAnim.baseColor).lerp(previewAnim.sheenColor, pulse * 0.22);
          }
          const sc = 0.96 + pulse * 0.09;
          previewAnim.ringMesh.scale.set(sc, sc, sc);
        }
        if (previewAnim.ghostMat) {
          previewAnim.ghostMat.opacity = 0.36 + pulse * 0.18;
        }
      }
    }

    // Animate elevated 3D threat arc chevrons and pulsing target ring(s)
    if (threatAnim) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (threatAnim.isAssault ? 6.2 : 4.6));
      threatAnim.ringMat.opacity = 0.58 + pulse * 0.30;
      const retScale = 0.97 + pulse * 0.08;
      threatAnim.reticle.scale.set(retScale, retScale, retScale);
      if (threatAnim.innerReticle) {
        const innerScale = 1.03 - pulse * 0.06;
        threatAnim.innerReticle.scale.set(innerScale, innerScale, innerScale);
      }
      const speed = threatAnim.isAssault ? 0.72 : 0.52;
      for (const ch of threatAnim.chevrons) {
        const u = (ch.offset + t * speed) % 1;
        const p = threatAnim.arcCurve.getPointAt(u);
        const tan = threatAnim.arcCurve.getTangentAt(u);
        ch.mesh.position.set(p.x, p.y + (threatAnim.chevLiftY || 0), p.z);
        ch.mesh.rotation.set(0, headingFromTangent(tan), pitchFromTangent(tan));
      }
    }

    // Animate violent amber-white cut-edge flashes & sleeper jolts
    for (let i = activeCutFlashes.length - 1; i >= 0; i--) {
      const f = activeCutFlashes[i];
      f.age += safeDt;
      const u = clamp01(f.age / f.duration);
      const decay = 1 - u;
      const strobe = 0.55 + 0.45 * Math.abs(Math.sin(f.age * 38));
      f.flashMat.opacity = decay * strobe;
      f.amberMat.opacity = decay * 0.92;
      const joltAmp = decay * decay * 0.05;
      const jx = Math.sin(f.age * 70) * joltAmp;
      const jz = Math.cos(f.age * 62) * joltAmp;
      f.rec.edgeGroup.position.set(jx, Math.abs(Math.sin(f.age * 52)) * joltAmp * 0.5, jz);
      f.burstPivot.scale.setScalar(0.9 + (1 - decay) * 0.65);

      if (f.age >= f.duration) {
        f.rec.edgeGroup.position.set(0, 0, 0);
        if (f.flashGroup.parent) f.flashGroup.parent.remove(f.flashGroup);
        for (const g of f.geos) g.dispose();
        for (const m of f.mats) m.dispose();
        activeCutFlashes.splice(i, 1);
      }
    }

    // Advance staged engine animations + subtle brass warmth on active public sidings (idle/sealed stays untouched)
    let hasActiveStaged = false;
    for (const entry of stagedEntries) {
      if (entry.running) hasActiveStaged = true;
      for (const obj of entry.minis) {
        obj.userData?.update?.(safeDt, t);
      }
    }
    MATS.activePad.opacity = hasActiveStaged ? 0.40 + (0.5 + 0.5 * Math.sin(t * 2.6)) * 0.14 : 0.45;
    const fx = vfx && typeof vfx === 'object' ? vfx : null;
    simmerStagedEngines(safeDt, fx);

    const targetFlareMap = new Map();

    if (activeAnim) {
      const anim = activeAnim;
      anim.time += safeDt;
      anim.wheelAngle += safeDt * 12;

      // Fire due beats strictly in chronological order
      for (const b of anim.beats) {
        if (!b.fired && anim.time >= b.time) {
          b.fired = true;
          if (typeof anim.onBeat === 'function' && !disposed) {
            anim.onBeat({
              phase: b.payload.phase,
              side: b.payload.side,
              index: b.payload.index,
              id: b.payload.id,
              pos: b.payload.pos.clone(),
            });
          }
        }
      }

      const emitPuff = (pos, heading, type, isAssault) => {
        if (typeof anim.puffCb === 'function' && !disposed) {
          anim.puffCb({
            pos: pos.clone(),
            heading,
            type,
            isAssault: Boolean(isAssault),
          });
        }
      };

      for (const oa of anim.orderAnims) {
        if (anim.time < oa.startTime) continue;

        if (oa.revealSpur && !oa.spurRevealed && anim.time >= oa.endTime) {
          oa.spurRevealed = true;
          applyFordVisuals({
            westSpur: oa.side === 'west' || Boolean(lastFrame?.state?.west?.spur),
            eastSpur: oa.side === 'east' || Boolean(lastFrame?.state?.east?.spur),
            fordFrozen: Boolean(lastFrame?.season?.fordFrozen),
          });
        }

        const localT = anim.time - oa.startTime;
        const dur = Math.max(0.01, oa.endTime - oa.startTime);
        const rawU = clamp01(localT / dur);
        if (oa.revealCargo && rawU >= (oa.kind === 'rail' ? 0.62 : 0.4)) {
          oa.wagons[0]?.userData?.setCargo?.(oa.revealCargo);
          oa.revealCargo = null;
        }

        if (oa.kind === 'cutMarch') {
          if (anim.time <= oa.endTime) {
            const maxFrac = oa.isIntercept ? (oa.brokeThrough ? 0.92 : 0.48) : 0.92;
            const dNow = oa.sample.totalLen * easeInOutCubic(rawU) * maxFrac;
            const s = samplePolyline(oa.sample, dNow);
            oa.soldiers.visible = true;
            oa.soldiers.position.set(s.pos.x, s.pos.y + Math.abs(Math.sin(t * 11)) * 0.045, s.pos.z);
            oa.soldiers.rotation.y = headingFromTangent(s.tan);
            markBridgeFlares(oa.sample, dNow, targetFlareMap);
          } else {
            oa.soldiers.visible = false;
          }
        } else if (oa.kind === 'suppliedAttack') {
          if (anim.time <= oa.endTime) {
            const railEndT = dur * oa.splitRatio;
            if (oa.railSample && localT < railEndT) {
              const inHeave = oa.heaveDur > 0 && localT < oa.heaveDur;
              let dist;
              if (inHeave) {
                const h = clamp01(localT / oa.heaveDur);
                const recoil = RECOIL_DIST * Math.sin(Math.PI * h);
                dist = -recoil;
                applyStagedRecoil(oa.stagedEntry, recoil, 3.3);
                configureEngine(oa.engine, oa.side, true, 3.3, oa.isAssault ? 0.30 : 0.20, oa.isAssault ? 0.32 : 0.22);
              } else {
                if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
                const moveSpan = Math.max(0.01, railEndT - oa.heaveDur);
                const lu = easeHeavySteam((localT - oa.heaveDur) / moveSpan);
                dist = (oa.holdOnBridge && Number.isFinite(oa.bridgeHoldDist)
                  ? oa.bridgeHoldDist
                  : oa.railSample.totalLen * oa.railFracCap) * lu;
                const approachRim = oa.isAssault ? 0.32 + 0.14 * lu : (oa.holdOnBridge ? 0.24 : 0.16);
                const approachFlare = oa.isAssault ? 0.32 + 0.20 * lu : (oa.holdOnBridge ? 0.26 : 0.16);
                configureEngine(oa.engine, oa.side, true, oa.holdOnBridge && lu > 0.7 ? 3.2 : 2.7, approachRim, approachFlare);
              }
              const driveSample = oa.holdOnBridge && oa.fullSample ? oa.fullSample : oa.railSample;
              const placed = placeConsist(oa, driveSample, dist, false, inHeave);
              if (!oa.cylinderFired) {
                oa.cylinderFired = true;
                emitPuff(placed.pos, placed.heading, 'cylinderSteam', oa.isAssault);
                oa.lastPuffTime = anim.time;
              } else if (!inHeave && anim.time - oa.lastPuffTime >= 0.14) {
                oa.lastPuffTime = anim.time;
                emitPuff(placed.pos, placed.heading, 'pistonPuff', oa.isAssault);
              }
              oa.engine?.userData?.spinWheels?.(anim.wheelAngle);
              for (const w of oa.wagons) w?.userData?.spinWheels?.(anim.wheelAngle);
              markBridgeFlares(driveSample, Math.max(0, dist), targetFlareMap);
              oa.soldiers.visible = false;
            } else {
              if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
              if (!updateAssaultEngine(oa, anim, targetFlareMap)) {
                if (oa.engine) oa.engine.visible = false;
                for (const w of oa.wagons) w.visible = false;
              }
              const lu = easeInOutCubic((rawU - oa.splitRatio) / Math.max(0.01, 1 - oa.splitRatio));
              const maxFrac = oa.isIntercept ? (oa.brokeThrough ? 0.92 : 0.48) : 0.92;
              const dNow = oa.finalSample.totalLen * lu * maxFrac;
              const s = samplePolyline(oa.finalSample, dNow);
              oa.soldiers.visible = true;
              oa.soldiers.position.set(s.pos.x, s.pos.y + Math.abs(Math.sin(t * 12)) * 0.05, s.pos.z);
              oa.soldiers.rotation.y = headingFromTangent(s.tan);
              markBridgeFlares(oa.finalSample, dNow, targetFlareMap);
            }
          } else {
            if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
            if (!updateAssaultEngine(oa, anim, targetFlareMap)) {
              if (oa.engine) oa.engine.visible = false;
              for (const w of oa.wagons) w.visible = false;
            }
            oa.soldiers.visible = false;
          }
        } else if (oa.kind === 'trade') {
          if (anim.time <= oa.endTime) {
            const inHeave = oa.heaveDur > 0 && localT < oa.heaveDur;
            let dist = 0;
            let rev = false;
            if (inHeave) {
              const h = clamp01(localT / oa.heaveDur);
              const recoil = RECOIL_DIST * Math.sin(Math.PI * h);
              dist = -recoil;
              applyStagedRecoil(oa.stagedEntry, recoil, 3.2);
              configureEngine(oa.engine, oa.side, true, 3.2);
            } else if (rawU < 0.48) {
              if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
              const moveDur = Math.max(0.01, dur * 0.48 - oa.heaveDur);
              const outU = easeHeavySteam((localT - oa.heaveDur) / moveDur);
              dist = oa.sample.totalLen * outU;
              configureEngine(oa.engine, oa.side, true, 2.6);
            } else if (rawU < 0.56) {
              if (!oa.swapped && oa.returnCargo) {
                oa.swapped = true;
                for (const w of oa.wagons) w.userData?.setCargo?.(oa.returnCargo);
              }
              dist = oa.sample.totalLen;
              rev = true;
            } else {
              if (!oa.swapped && oa.returnCargo) {
                oa.swapped = true;
                for (const w of oa.wagons) w.userData?.setCargo?.(oa.returnCargo);
              }
              const retU = easeHeavySteam((rawU - 0.56) / 0.44);
              dist = oa.sample.totalLen * (1 - retU);
              rev = true;
            }
            const placed = placeConsist(oa, oa.sample, dist, rev, inHeave);
            if (!oa.cylinderFired) {
              oa.cylinderFired = true;
              emitPuff(placed.pos, placed.heading, 'cylinderSteam', false);
              oa.lastPuffTime = anim.time;
            } else if (!inHeave && anim.time - oa.lastPuffTime >= 0.16) {
              oa.lastPuffTime = anim.time;
              emitPuff(placed.pos, placed.heading, 'pistonPuff', false);
            }
            oa.engine?.userData?.spinWheels?.(anim.wheelAngle);
            for (const w of oa.wagons) w?.userData?.spinWheels?.(anim.wheelAngle);
            markBridgeFlares(oa.sample, Math.max(0, dist), targetFlareMap);
          } else {
            if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
            oa.engine.visible = false;
            for (const w of oa.wagons) w.visible = false;
          }
        } else {
          if (anim.time <= oa.endTime) {
            const inHeave = oa.heaveDur > 0 && localT < oa.heaveDur;
            let dist;
            if (inHeave) {
              const h = clamp01(localT / oa.heaveDur);
              const recoil = RECOIL_DIST * Math.sin(Math.PI * h);
              dist = -recoil;
              applyStagedRecoil(oa.stagedEntry, recoil, 3.2);
              configureEngine(oa.engine, oa.side, true, 3.2);
            } else {
              if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
              const moveSpan = Math.max(0.01, dur - oa.heaveDur);
              const u = easeHeavySteam((localT - oa.heaveDur) / moveSpan);
              dist = oa.sample.totalLen * u;
              configureEngine(oa.engine, oa.side, true, 2.6);
            }
            const placed = placeConsist(oa, oa.sample, dist, false, inHeave);
            if (!oa.cylinderFired) {
              oa.cylinderFired = true;
              emitPuff(placed.pos, placed.heading, 'cylinderSteam', false);
              oa.lastPuffTime = anim.time;
            } else if (!inHeave && anim.time - oa.lastPuffTime >= 0.16) {
              oa.lastPuffTime = anim.time;
              emitPuff(placed.pos, placed.heading, 'pistonPuff', false);
            }
            oa.engine?.userData?.spinWheels?.(anim.wheelAngle);
            for (const w of oa.wagons) w?.userData?.spinWheels?.(anim.wheelAngle);
            markBridgeFlares(oa.sample, Math.max(0, dist), targetFlareMap);
          } else {
            if (oa.stagedEntry) applyStagedRecoil(oa.stagedEntry, 0, 2.5);
            oa.engine.visible = false;
            for (const w of oa.wagons) w.visible = false;
          }
        }
      }

      trackDispatchMotion(anim, safeDt, fx);

      if (anim.time >= anim.totalDuration) {
        for (const b of anim.beats) {
          if (!b.fired) {
            b.fired = true;
            if (typeof anim.onBeat === 'function' && !disposed) {
              anim.onBeat({
                phase: b.payload.phase,
                side: b.payload.side,
                index: b.payload.index,
                id: b.payload.id,
                pos: b.payload.pos.clone(),
              });
            }
          }
        }
        finishAnimation(false);
      }
    }

    // Combine simultaneous consists before moving the blades, including trade returns.
    if (activeAnim) for (const signal of signals) {
      if (!signal.requested && !signal.lift) continue;
      signal.lift = clamp01(signal.lift + (signal.requested ? 1 : -1) * safeDt * 7);
      signal.blade.rotation.z = -signal.facingSign * smoothstep(signal.lift) * 0.94;
      signal.lens.material = signal.requested && signal.lift >= 0.5 ? clearLens : stopLens;
      signal.requested = false;
    }

    // Update bridge portal lantern amber flare smoothly
    for (const br of bridgeLanternRecords) {
      const target = targetFlareMap.get(br.pairKey) || 0;
      const rate = target > br.flare ? 14 : 4.5;
      br.flare += (target - br.flare) * Math.min(1, safeDt * rate);
      br.lampMat.emissiveIntensity = 1.05 + br.flare * 2.4;
      br.haloMat.opacity = 0.2 + br.flare * 0.48;
      const s = 1.0 + br.flare * 0.65;
      for (const h of br.halos) h.scale.setScalar(s);
    }
  }

  // Exported query helpers
  function getEdgeMidpoint(from, to) {
    const rec = edgeByPair.get(pairKey(from, to));
    if (!rec) return null;
    const p = rec.curve.getPointAt(0.5);
    return { x: p.x, y: p.y, z: p.z };
  }

  function getTrackPoint(from, to, t) {
    const rec = edgeByPair.get(pairKey(from, to));
    if (!rec) return null;
    const u = clamp01(Number(t) || 0);
    const p = rec.from === from ? rec.curve.getPointAt(u) : rec.curve.getPointAt(1 - u);
    return { x: p.x, y: p.y, z: p.z };
  }

  // W7-B: project every iron truss bridge's 8 world bounding-box corners to CSS pixel rects { x0, y0, x1, y1 }
  // so main.js / ui.js never place the Battle Slip across a bridge truss.
  const _bridgeBox = new THREE.Box3();
  const _bridgeCorner = new THREE.Vector3();
  function getBridgeScreenRects(camera, width, height) {
    if (disposed || !camera || !(width > 0) || !(height > 0)) return [];
    camera.updateMatrixWorld?.(true);
    group.updateWorldMatrix?.(true, true);
    const rects = [];
    for (const tb of trussBridges) {
      if (!tb?.mesh || !tb.mesh.visible) continue;
      _bridgeBox.setFromObject(tb.mesh);
      if (_bridgeBox.isEmpty()) continue;
      const { min, max } = _bridgeBox;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      let anyInFront = false;
      for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let iz = 0; iz < 2; iz++) {
            _bridgeCorner.set(ix ? max.x : min.x, iy ? max.y : min.y, iz ? max.z : min.z);
            _bridgeCorner.project(camera);
            if (_bridgeCorner.z <= 1) anyInFront = true;
            const sx = (_bridgeCorner.x * 0.5 + 0.5) * width;
            const sy = (-_bridgeCorner.y * 0.5 + 0.5) * height;
            if (sx < x0) x0 = sx;
            if (sy < y0) y0 = sy;
            if (sx > x1) x1 = sx;
            if (sy > y1) y1 = sy;
          }
        }
      }
      if (!anyInFront || !Number.isFinite(x0) || !Number.isFinite(y0)) continue;
      rects.push({ x0, y0, x1, y1, pairKey: tb.pairKey });
    }
    return rects;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    resetSignals();
    signals.length = fordMasts.length = 0;
    if (activeAnim) {
      clearTransient();
      activeAnim.completed = true;
      activeAnim = null;
    }
    clearCutFlashes();
    clearStaging();
    clearPreview();
    clearThreatArc();
    clearGroupOwned(supplyLayer, supplyGeos);
    clearGroupOwned(cutLayer, cutGeos);
    for (const g of ownedGeos) g.dispose();
    ownedGeos.length = 0;
    for (const m of ownedMats) m.dispose();
    ownedMats.length = 0;
    for (const texture of ownedTextures) texture.dispose();
    ownedTextures.length = 0;
    if (group.parent && typeof group.parent.remove === 'function') {
      group.parent.remove(group);
    }
  }

  return {
    group,
    sync,
    previewRoute,
    clearPreview,
    setThreatArc,
    stage,
    setStaging,
    dispatchTrains,
    skip,
    update,
    dispose,
    getEdgeMidpoint,
    getTrackPoint,
    pulseCutEdge,
    setResolving,
    isArrowSuppressed,
    getAssaultEnginePos,
    getBridgeScreenRects,
    getLeadTrainPose,
    // Read-only diagnostics for tests and tooling (W6-A)
    debug: {
      getActiveAnim: () => activeAnim,
      computeBridgeHoldDist,
      bridgeHold: { frac: BRIDGE_HOLD_FRAC, min: BRIDGE_HOLD_MIN, max: BRIDGE_HOLD_MAX },
      arrowCasingColor: PALETTE.arrowCasing,
      arrowCasingScale: ARROW_CASING_SCALE,
      ballastEdgeColor: PALETTE.ballastEdge,
      ballastColor: PALETTE.ballast,
      railTopColor: PALETTE.railTop,
    },
  };
}
