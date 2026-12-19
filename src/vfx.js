import * as THREE from 'three';

const COLORS = {
  steam: 0xfaf5e8,
  steamShade: 0xe6dcc6,
  flashCore: 0xfff8dc,
  flash: 0xffc84a,
  orange: 0xff8a2b,
  vermilion: 0xc94528,
  crimson: 0xa82516,
  charcoal: 0x262b2f,
  smokeMid: 0x5c605e,
  mud: 0x47382c,
  brick: 0x9b3e28,
  brass: 0xd4a84f,
  steelSpark: 0xf4f8ff,
  wheat: 0xedc77e,
  goldBright: 0xffe696,
  amberGlow: 0xffba42,
  dust: 0xd9cbb1,
  ash: 0x3b4248,
  coldGlass: 0x6f8491,
  snow: 0xf4f2ec,
};

// Visceral combat spectacle tuning (Wave 4.2)
const SHELL_SCALE = 1.6; // artillery warheads + halos scaled 1.6×
const IMPACT_PLUME_HEIGHT = 3.2; // towering vermilion-and-soot column crown (world units)
const IMPACT_PLUME_LIFE = 2.2; // column billows and lingers ~2.2 s
const IMPACT_DEBRIS_COUNT = 18; // tumbling high-contrast debris / spark chunks
const VOLLEY_STREAK_COUNT = 10; // amber-white kinetic rifle tracers per volley

// W7.1-A inverted chiaroscuro smoke: warm orange-ash lower belly -> dark charcoal soot crown
const SMOKE_RAMP = [
  { until: 0.05, color: 0xffb85c },
  { until: 0.14, color: 0xd48554 },
  { until: 0.28, color: 0x8c6854 },
  { until: 1.0, color: 0x3c3734 },
];
// Lower puffs catch warm lit orange-ash; upper crown reads as dramatic dark charcoal soot
const SMOKE_TIERS = { inner: 0xd48554, mid: 0x8c6854, outer: 0x3c3734 };
// Self-lit floor (fraction of tier colour) so the camera-facing side keeps woodcut value in grayscale
const SMOKE_SELF_LIT = 0.26;
// Warm under-fire glow on lower puffs, fading smoothly over 1.1 s
const SMOKE_UNDERFIRE = 0xff7624;
const SMOKE_UNDERFIRE_INTENSITY = 0.55;
const SMOKE_UNDERFIRE_FADE = 1.1;
// W6-A unburied furnace core: lifted, enlarged, toward the camera face, burns through the Battle Slip
const FURNACE_HOT = 0xfff4c4;
const FURNACE_DEEP = 0xd93e14;
const FURNACE_S0 = 0.82;
const FURNACE_S1 = 1.28;
const FURNACE_Y0 = 0.35;
const FURNACE_Y1 = 1.45;
const EMBER_WINDOW = 1.5;
// W6-A outward embers flung WELL outside the smoke dome
const OUTWARD_EMBER_COUNT = 28;
const OUTWARD_EMBER_COLOR = 0xffd052;
const OUTWARD_EMBER_S0 = 0.16;
const OUTWARD_EMBER_R = [0.7, 2.2];
const OUTWARD_EMBER_VY = [2.2, 4.0];
// W6.1-A multi-puff fiery woodcut blast
const PUFF_SEGMENTS = [14, 10]; // smooth SphereGeometry(1, 14, 10) billows — zero faceted octagons
// W7.4 root-cause cure: steam / gunsmoke `puffs` and `flashes` are feathered camera billboards
// (PlaneGeometry(2,2) + smokeTex / glowTex), never untextured unlit spheres ("soap bubbles").
// smokeTex alpha is 0 by r = 0.90, so 0.90 scale → visible radius ≈ 0.81 × the old sphere radius.
const PUFF_BILLBOARD_SCALE = 0.9;
// glowTex falls off as (1 - r)^2.6, so flashes get a slightly larger quad for a soft radial bloom.
const FLASH_BILLBOARD_SCALE = 1.2;
const BILLBOARD_ROLL_SPEED = 0.35;
// W7.4 airy cool-ivory steam & gunsmoke opacity caps
// W8.1-A: delicate crisp drifting steam (no cottony ovals crowding the bridge collision)
const STEAM_O0_MAX = 0.44;
const CYL_STEAM_O0_MAX = 0.44;
const VOLLEY_SMOKE_O0_MAX = 0.44;
const STEAM_S1_MUL = 0.8; // W8.1-A: steam / cylinder / gunsmoke puff growth trimmed ~20%
// W8.1-A gritty charred earth/ash woodcut dust (smokeTex `smokes`, never pale beige `puffs`)
const ASH_DUST_COLOR = 0x4e463f;
const ASH_DUST_COLOR_TO = 0x3a3430;
const ASH_DUST_O0 = [0.55, 0.68];
const ASH_DUST_S1_MAX = 0.62;
// W8.1-A land ground rings tucked (no pale curved wash across the NW/NE bank edge)
const LAND_DUST_RING_COLOR = 0x6e655c;
const LAND_DUST_RING_O0 = 0.34;
const GROUND_WAVE_O0 = 0.3;
const GROUND_WAVE_S1 = 3.4;
const PLUME_MIN_PUFFS = 12;
const PLUME_PUFF_SIZE = [0.65, 0.92]; // W8-B compact cohesive billowing tower (no huge single discs)
// W7.3 cohesive charcoal-ash plume (all upper/northern smokes) + tiny warm under-belly at the +Z base
const PLUME_S0 = [0.32, 0.48];
// W8-B opaque-hearted torn charcoal-soot billows (directional NW-lit texture carries the volume)
const PLUME_O0 = [0.78, 0.88];
const PLUME_COLOR = 0x3e3936;
const PLUME_COLOR_MID = 0x322d2b;
const PLUME_COLOR_TO = 0x262220;
// W8-B: the 3 tan/mustard under-belly puffs are GONE — fire cores hand straight to the soot crown
const BELLY_PUFF_COUNT = 0;
// Billboard roll is held near 0 so the baked NW-sun shading stays upper-left on screen
const SMOKE_ROLL_JITTER = 0.32;
const SMOKE_ROLL_SPEED = 0.12;
const SMOKE_TEX_SIZE = 128;
// W7-A layered radial fireball: ONE dominant normally-blended combustion lobe + two asymmetric
// satellite licks (camera-billboarded noisy fireball sprites), at most one small additive hot
// spark, and a broken charcoal soot cap. Keyed once per encounter (secondaries spend on earth).
const CORE_COUNT = 3;
const CORE_HOT = 0xffe4b0; // cream-amber centre tint (multiplies the #FFF5CC texture core)
const CORE_MID = 0xffa638;
const CORE_TO = 0xdc4416;
const CORE_O0 = 0.96;
const CORE_SAT_O0 = 0.86;
const CORE_SAT_SCALE = 0.72;
const CORE_SPREAD = 0.34; // satellite lick offset (× mag)
const CORE_LIFE = 1.55;
const CORE_HOLD_FRAC = 0.35;
const CORE_RENDER_ORDER = 38;
const CORE_FRONT_Z = 0.55; // +Z camera-facing front/base of the blast
const HOT_SPARK_O0 = 0.44;
const HOT_SPARK_SCALE = 0.38; // × dominant s0
const HOT_SPARK_COLOR = 0xffd070;
const HOT_SPARK_LIFE = 0.36;
const SOOT_CAP_COLOR = 0x3e3936;
const SOOT_CAP_COLOR_MID = 0x322d2b;
const SOOT_CAP_COLOR_TO = 0x262220;
const SOOT_CAP_O0 = 0.84;
const SOOT_CAP_S1_MULT = 1.38;
const SOOT_CAP_LIFE = 2.0;
const REDUCED_MOTION_CORE_O0 = 0.72; // reduced motion: steady fire, no spark/flash spikes
const FIREBALL_TEX_SIZE = 128;
// W7-A velocity-aligned hot ember streaks (tracer boxes stretched along their parabola)
const GOLD_EMBER_COUNT = 56;
const GOLD_EMBER_COLOR = 0xffb848; // W7.3 warm gold (no blown-out white X-bars)
const GOLD_EMBER_COLOR_ALT = 0xff7a24;
const GOLD_EMBER_ASPECT = [0.12, 0.36, 0.12];
const GOLD_EMBER_LIFE = 1.8;
const GOLD_EMBER_DELAY = [0.0, 0.75];
const GOLD_EMBER_R = [1.8, 4.4];
const GOLD_EMBER_Y = [0.15, 0.7];
const STREAK_WIDTH = 0.022; // W7.3/W7.4 fine glowing ember sparks
const STREAK_LEN = [0.12, 0.34]; // W7.4 shorter, looser sparks (no rigid symmetrical star)
const STREAK_LEN_PER_SPEED = 0.28;
// W7.2 shell flight trail: sparse feathered charcoal-ash wisps on the billboard smoke pool
// (no lit-sphere bead chains, no cream amber balls along the arc)
// W8.3: crisp, tiny, narrow fading gunsmoke streaks — short-lived (≤ 0.28 s) and emission stops at
// the salvo's first impact, so ZERO trail wisps hang as translucent discs in the NE/N/NW sky
// by t = 0.28 s post-impact
const SHELL_TRAIL_INTERVAL = [0.052, 0.068]; // jittered spawn spacing (s) so wisps never align
const SHELL_TRAIL_S0 = [0.04, 0.06];
const SHELL_TRAIL_S1 = [0.1, 0.13];
const SHELL_TRAIL_O0 = [0.26, 0.36];
const SHELL_TRAIL_LIFE = [0.2, 0.28];
const SHELL_TRAIL_ASPECT = [[0.55, 0.75], [1.05, 1.3]]; // narrow vertical streak, not a round disc
const SHELL_TRAIL_IMPACT_FADE = 0.18; // any salvo's first impact fast-fades every live trail wisp (s)
const SHELL_TRAIL_HUSH = 0.6; // …and hushes ALL trail emission for this long (twin batteries)
// W8.3: battery muzzle jets are short crisp gunsmoke bursts that clear before the blast settles
// (no ring of faint overlapping translucent cream discs at t = 0.25–0.55 s post-impact)
const MUZZLE_JET_LIFE = [0.45, 0.6];
const MUZZLE_JET_FADE_POW = 1.6;
const SHELL_TRAIL_COLORS = [0x46413e, 0x6a5c52];
const GROUND_WAVE_COLOR = 0xd4c8ba; // pale sunlit ash pressure wave (replaces stray charcoal donut)
// W7-A Danube fire reflection: glow + dual shock ring are centred over the ADJACENT open channel
// (found with land's isInWater predicate), never on the island slab. Depth testing stays ON on
// purpose: the planes sit just under LAND_TOP_Y (0.0) but above water (−0.16), pack-ice sheets
// (−0.14) and floes (≤ −0.075), so every land slab, bridge deck and train in front occludes them.
// That is what confines the light and the broken ripple to open water (depthTest:false would paint
// the 4.8-radius disc over Free Port, trusses and locos). Dry rails / inland intercepts spawn none.
const WATER_SURFACE_Y = -0.16;
// W7.2: feathered broken ripple sprites (normal blend, tone-mapped) — no razor-edged neon donuts
const WATER_RING_COLOR = 0x11242d; // dark petrol-ink trough ripple
const WATER_RING_WARM = 0xe88630; // soft diffused amber water reflection ripple
const WATER_RING_WARM_INNER = 0xd2702a; // second, tighter muted amber ripple
const WATER_RING_Y = -0.035;
const WATER_RING_S1 = 3.8;
const WATER_RING_LIFE = 2.0;
const WATER_RING_O0 = 0.36; // W8.1-A tucked (<= 0.38)
const WATER_RING_WARM_O0 = 0.4; // W8.1-A tucked (<= 0.42)
const WATER_RING_WARM_INNER_O0 = 0.34;
const RIPPLE_TEX_SIZE = 128;
const WATER_RING_RENDER_ORDER = 35;
const WATER_GLOW_COLOR = 0xd95e18; // W7.3 deep ember firelight kiss (no white-yellow flashlight)
const WATER_GLOW_Y = -0.04;
const WATER_DEPTH_TEST = true;
const WATER_GLOW_LIFE = 1.5;
const WATER_GLOW_RADIUS = 4.8;
const WATER_GLOW_O0 = 0.34;
const WATER_GLOW_HOLD = 0.62;
const WATER_GLOW_MIRROR_O0 = 0.24;
const WATER_GLOW_RENDER_ORDER = 14;
const WATER_PILLAR_ASPECT = [0.46, 1, 2.25];
const WATER_PILLAR_COLOR = 0xe88630;
const WATER_PILLAR_O0 = 0.28;
const WATER_PILLAR_LIFE = 1.45;
const WATER_SEARCH_RADII = [0.4, 2.6, 0.2]; // min, max, step (world units)
const WATER_SEARCH_ANGLES = 32;
const WATER_CHANNEL_PROBE = 1.6; // walk this far along the ray to centre over the channel
const PLUME_HOLD_FRAC = 0.55;
const PLUME_FADE_POW = 2.4;
const WIND_MAG = 0.9;
const WIND_BATTLE_SPREAD = 0.87; // ±50° battle heading inside the downstream half-plane
const WIND_BLAST_JITTER = 0.61; // ±35° per blast
const DEFAULT_DOWNSTREAM = [0.8, 0.6]; // Danube Bend flows east, then south
const SECONDARY_DELAY_MIN = 0.11;
const SECONDARY_DELAY_MAX = 0.16;
const SECONDARY_SCALE = 0.78;
const IMPACT_RING_COUNT = 2; // W6.1-A land: pale dust skirt + pale ash wave (water: bright + warm shock rings)
const IMPACT_CLOD_COUNT = 8; // W8-B crisp tumbling irregular dark-earth clods
const CLOD_COLORS = [0x2a2018, 0x3a2c1e, 0x231a14, 0x4a3826];
// W8-B Buda goes hungry: cold chimney-smoke curl + falling dark ash flakes
const HUNGRY_SMOKE_COLOR = 0x8d9195;
const HUNGRY_SMOKE_TO = 0x5c6064;
const HUNGRY_SMOKE_PUFFS = 9;
const HUNGRY_ASH_FLAKES = 12;
const HUNGRY_ASH_COLOR = 0x2b2826;

// W6-A: procedural radial falloff (pure-Node safe DataTexture, no canvas) for additive glow discs
function makeRadialGlowTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.min(1, Math.hypot(x - half, y - half) / half);
      const a = Math.pow(Math.max(0, 1 - r), 2.6); // W7.3 invisible fade, no circular flashlight edge
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// W7-A: deterministic integer hash → [0, 1) (pure math, no DOM)
function hash2i(x, y, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise2(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2i(xi, yi, seed);
  const b = hash2i(xi + 1, yi, seed);
  const c = hash2i(xi, yi + 1, seed);
  const d = hash2i(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function smoothstepRange(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// W8-B fbm helpers (pure math): 3-octave value-noise fbm in [0, 1] and its ridged variant
function fbm3(x, y, seed) {
  return (
    0.55 * valueNoise2(x, y, seed)
    + 0.30 * valueNoise2(x * 2.07, y * 2.07, seed + 31)
    + 0.15 * valueNoise2(x * 4.31, y * 4.31, seed + 67)
  );
}

function ridgedFbm3(x, y, seed) {
  let sum = 0;
  let amp = 0.55;
  let f = 1;
  for (let o = 0; o < 3; o++) {
    const v = 1 - Math.abs(2 * valueNoise2(x * f, y * f, seed + o * 41) - 1);
    sum += amp * v * v;
    f *= 2.13;
    amp *= o === 0 ? 0.545 : 0.5;
  }
  return sum;
}

// W8-B 1887 woodcut fire: tiny incandescent heart → sculpted orange tongues → charred serrated rim
const FIREBALL_RAMP = [
  { at: 0.0, rgb: [0xff, 0xf3, 0xc4] },
  { at: 0.14, rgb: [0xff, 0xf3, 0xc4] },
  { at: 0.34, rgb: [0xff, 0xb0, 0x3c] },
  { at: 0.58, rgb: [0xff, 0x7a, 0x18] },
  { at: 0.86, rgb: [0xb8, 0x26, 0x0c] },
  { at: 1.0, rgb: [0x7a, 0x18, 0x08] },
];
// Offset furnace heart (tile space, +v = up) and 6 asymmetric licking flame tongues
const FIRE_HEART = [0.03, -0.22];
const FIRE_BODY_R = 0.34;
const FIRE_TONGUES = [
  { ang: Math.PI / 2 + 0.08, len: 0.5, w: 0.33 },
  { ang: Math.PI / 2 - 0.72, len: 0.4, w: 0.27 },
  { ang: Math.PI / 2 + 0.8, len: 0.44, w: 0.29 },
  { ang: Math.PI / 2 - 1.42, len: 0.24, w: 0.26 },
  { ang: Math.PI / 2 + 1.55, len: 0.27, w: 0.25 },
  { ang: -Math.PI / 2 + 0.48, len: 0.1, w: 0.42 },
];
const FIRE_TILE_MAX_R = 0.9; // nothing reaches the quad edge (zero clipping)

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * W8-B jagged multi-tongue woodcut fireball (pure-Node DataTexture, zero DOM). A polar flame
 * envelope around an OFFSET furnace heart: a compact body plus 6 asymmetric licking tongues
 * (angular gaussians), curled by distance-dependent noise and serrated by high-frequency jag
 * noise, then cut with a crisp alpha band — zero circular halo. Ramp: tiny #fff3c4 heart →
 * #ff7a18 tongues → #b8260c charred rims → 0 alpha. Straight alpha. `mono: true` writes white
 * RGB with the same flame silhouette.
 */
export function makeFireballTexture(size = FIREBALL_TEX_SIZE, opts = {}) {
  const n = Math.max(8, Math.floor(Number(size) || FIREBALL_TEX_SIZE));
  const seed = Number.isFinite(opts.seed) ? opts.seed : 1887;
  const jag = Number.isFinite(opts.rim) ? opts.rim : 0.18;
  const mono = Boolean(opts.mono);
  const data = new Uint8Array(n * n * 4);
  const half = (n - 1) / 2;
  const fq = 9 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x - half) / half;
      const v = (y - half) / half;
      const hx = u - FIRE_HEART[0];
      const hy = v - FIRE_HEART[1];
      const dist = Math.hypot(hx, hy);
      // licking curl: tongues bend more the further they reach from the heart
      const curl = (valueNoise2(x * fq * 0.55, y * fq * 0.55, seed + 5) - 0.5) * 1.35 * dist;
      const theta = Math.atan2(hy, hx) + curl;
      let env = FIRE_BODY_R;
      for (const t of FIRE_TONGUES) {
        const d = angleDelta(theta, t.ang) / t.w;
        env += t.len * Math.exp(-d * d);
      }
      // high-frequency jagged flame serration + mid-frequency licking wobble
      const hf = valueNoise2(x * fq * 2.6, y * fq * 2.6, seed + 11);
      const mf = valueNoise2(x * fq, y * fq, seed + 23);
      const e = (dist / env) * (1 + jag * 1.2 * (hf - 0.5) + 0.22 * (mf - 0.5));
      const r = Math.hypot(u, v);
      let alpha = smoothstepRange(1.0, 0.9, e) * smoothstepRange(FIRE_TILE_MAX_R, FIRE_TILE_MAX_R - 0.06, r);
      // ragged charred holes nibbling the outer rim (never a smooth oval band)
      if (e > 0.7) alpha *= smoothstepRange(0.18, 0.42, hf + (1 - e) * 0.9);
      const i = (y * n + x) * 4;
      if (mono) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      } else {
        // isotropic tiny heart (no radial ray spokes), tongue-following ramp further out
        const ec = dist / 0.62 + (e - dist / 0.62) * smoothstepRange(0.08, 0.55, e) + 0.07 * (mf - 0.5);
        const ee = Math.max(0, Math.min(1, ec));
        let k = 1;
        while (k < FIREBALL_RAMP.length - 1 && ee > FIREBALL_RAMP[k].at) k++;
        const s0 = FIREBALL_RAMP[k - 1];
        const s1 = FIREBALL_RAMP[k];
        const t = Math.max(0, Math.min(1, (ee - s0.at) / Math.max(1e-6, s1.at - s0.at)));
        data[i] = Math.round(s0.rgb[0] + (s1.rgb[0] - s0.rgb[0]) * t);
        data[i + 1] = Math.round(s0.rgb[1] + (s1.rgb[1] - s0.rgb[1]) * t);
        data[i + 2] = Math.round(s0.rgb[2] + (s1.rgb[2] - s0.rgb[2]) * t);
      }
      data[i + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  if (!mono) tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData = { kind: 'fireball', heart: FIRE_HEART.slice(), tongues: FIRE_TONGUES.length };
  return tex;
}

// W8-B billowing cloud lobes ({cx, cy, rad} in tile space, +v = up), all clear of the quad edge
const SMOKE_LOBES = [
  { cx: -0.02, cy: 0.02, rad: 0.4 },
  { cx: -0.35, cy: -0.13, rad: 0.29 },
  { cx: 0.32, cy: -0.18, rad: 0.3 },
  { cx: -0.2, cy: 0.35, rad: 0.29 },
  { cx: 0.21, cy: 0.31, rad: 0.32 },
  { cx: 0.03, cy: -0.4, rad: 0.25 },
  { cx: 0.47, cy: 0.1, rad: 0.2 },
];
// Key sun from the NW: on a camera billboard that is the upper-left, slightly toward the viewer
const SMOKE_LIGHT = (() => {
  const l = [-0.58, 0.6, 0.55];
  const m = Math.hypot(l[0], l[1], l[2]);
  return [l[0] / m, l[1] / m, l[2] / m];
})();
const SMOKE_TILE_MAX_R = 0.92;

/**
 * W8-B true multi-lobe billowing woodcut smoke (pure-Node DataTexture, zero DOM).
 * A union of 6–7 asymmetric overlapping cloud lobes (smooth-max density field) eroded by 3-octave
 * ridged fbm turbulence and cut with a crisp torn-billow alpha band — zero circular silhouette.
 * `soft: true` (steam / gunsmoke / chimney puffs) keeps the airy lifted-shadow linear shading but
 * now uses the SAME crisp smoothstep(0, 0.09) alpha band as the dark smoke (W8.3: zero wide blurry
 * low-alpha halo → no translucent "Venn-diagram" discs over the river).
 * W8.3 woodcut rim (default for dark smoke / soot): a razor-crisp 225..255 ash-silver crest
 * strictly along the NW (upper-left) silhouette rim, dropping fast into rich dark soot (60..105)
 * across the belly / SE folds. Values are authored sRGB and decoded on the GPU (SRGBColorSpace),
 * so the rim keeps a ~20:1 linear ratio over the belly; `userData.tintGain` is the alpha-weighted
 * mean-preserving tint multiplier the pool applies so the column body stays as dark as before
 * while the rim lifts into a bright ash-silver edge against the dark Danube (colour AND grayscale).
 * The pool material colour tints it (charcoal soot, cool-ivory steam, cold chimney grey).
 */
const SMOKE_RIM = { lo: 225, hi: 255, band: [0.07, 0.2], face: [0.12, 0.62] };
const SMOKE_BODY = { lo: 60, mid: 105, crest: 150 };
const SMOKE_ALPHA_BAND = [0.0, 0.09];
const srgbToLinear01 = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

export function makeSmokePuffTexture(size = 128, opts = {}) {
  const n = Math.max(8, Math.floor(Number(size) || 128));
  const seed = Number.isFinite(opts.seed) ? opts.seed : 2887;
  const erode = Number.isFinite(opts.rim) ? opts.rim : 0.42;
  const soft = Boolean(opts.soft);
  const woodcut = opts.woodcut !== undefined ? Boolean(opts.woodcut) : !soft;
  const shadeLo = soft ? 138 : 75;
  const data = new Uint8Array(n * n * 4);
  const half = (n - 1) / 2;
  const fq = 7 / n;
  // per-seed organic lobe jitter (deterministic)
  const lobes = SMOKE_LOBES.map((l, k) => ({
    cx: l.cx + (hash2i(k, 1, seed) - 0.5) * 0.06,
    cy: l.cy + (hash2i(k, 2, seed) - 0.5) * 0.06,
    rad: l.rad * (0.94 + 0.1 * hash2i(k, 3, seed)),
  }));
  const K = 9;
  const density = (u, v) => {
    let s = 0;
    for (const l of lobes) s += Math.exp(K * (1 - Math.hypot(u - l.cx, v - l.cy) / l.rad));
    return Math.log(s) / K;
  };
  const height = (u, v) => {
    // smooth union of per-lobe spherical domes → billow crests with creased folds between lobes
    let s = 0;
    for (const l of lobes) {
      const q = Math.hypot(u - l.cx, v - l.cy) / l.rad;
      const h = q < 1 ? l.rad * Math.sqrt(1 - q * q) : 0;
      s += Math.exp(28 * h);
    }
    return Math.log(s) / 28;
  };
  const eps = 1 / half;
  const F = new Float32Array(n * n); // eroded density (torn-edge field)
  const A = new Float32Array(n * n); // alpha
  const L = new Float32Array(n * n); // baked NW-sun lambert × AO (0..1)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x - half) / half;
      const v = (y - half) / half;
      const r = Math.hypot(u, v);
      const turb = ridgedFbm3(x * fq, y * fq, seed + 3);
      const nz = fbm3(x * fq * 1.6, y * fq * 1.6, seed + 13);
      // torn billow edge: strong ridged-fbm erosion of the union density field
      const f = density(u, v) - erode * (turb - 0.3) * 0.8 - 0.1 * (nz - 0.5);
      let alpha = smoothstepRange(SMOKE_ALPHA_BAND[0], SMOKE_ALPHA_BAND[1], f);
      alpha *= smoothstepRange(SMOKE_TILE_MAX_R, SMOKE_TILE_MAX_R - 0.05, r);
      // opaque heart with faint internal billow breathing (no flat translucent halo)
      alpha *= soft ? 0.9 + 0.1 * nz : 0.93 + 0.07 * nz;
      // baked NW-sun volume shading from the billow height field (+ fbm surface detail)
      const det = 0.035;
      const hC = height(u, v) + det * nz;
      const hX = height(u + eps, v) + det * fbm3((x + 1) * fq * 1.6, y * fq * 1.6, seed + 13);
      const hY = height(u, v + eps) + det * fbm3(x * fq * 1.6, (y + 1) * fq * 1.6, seed + 13);
      let nx = -(hX - hC) / eps;
      let ny = -(hY - hC) / eps;
      let nzv = 1;
      const nm = Math.hypot(nx, ny, nzv);
      nx /= nm; ny /= nm; nzv /= nm;
      const lam = Math.max(0, nx * SMOKE_LIGHT[0] + ny * SMOKE_LIGHT[1] + nzv * SMOKE_LIGHT[2]);
      // creases between lobes and the thin torn rim sit in soot shadow
      const ao = 0.55 + 0.45 * smoothstepRange(0.0, 0.16, hC);
      const k = y * n + x;
      F[k] = f;
      A[k] = Math.max(0, Math.min(1, alpha));
      L[k] = Math.max(0, Math.min(1, (lam * 1.25 - 0.28) * ao));
    }
  }
  const at = (arr, x, y) => arr[Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))];
  // NW (upper-left on the billboard; +v = up) outward rim direction
  const NWX = -Math.SQRT1_2;
  const NWY = Math.SQRT1_2;
  let meanOld = 0;
  let meanNew = 0;
  let wSum = 0;
  let rimPx = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const k = y * n + x;
      const lit = L[k];
      const oldShade = Math.round(shadeLo + (255 - shadeLo) * Math.pow(lit, 0.85));
      let shade = oldShade;
      if (woodcut) {
        // rich dark soot body: SE folds 60, mid body ≤ 105, interior sunlit crests ≤ 150
        const body = lit < 0.5
          ? SMOKE_BODY.lo + (SMOKE_BODY.mid - SMOKE_BODY.lo) * (lit / 0.5)
          : SMOKE_BODY.mid + (SMOKE_BODY.crest - SMOKE_BODY.mid) * Math.pow((lit - 0.5) / 0.5, 1.4);
        // outward silhouette normal = −∇f (central differences on the torn-edge field)
        const gx = at(F, x + 1, y) - at(F, x - 1, y);
        const gy = at(F, x, y + 1) - at(F, x, y - 1);
        const gm = Math.hypot(gx, gy);
        const facing = gm > 1e-6 ? (-gx * NWX - gy * NWY) / gm : 0;
        const nearEdge = 1 - smoothstepRange(SMOKE_RIM.band[0], SMOKE_RIM.band[1], F[k]);
        const rimW = nearEdge * smoothstepRange(SMOKE_RIM.face[0], SMOKE_RIM.face[1], facing);
        const crest = SMOKE_RIM.lo + (SMOKE_RIM.hi - SMOKE_RIM.lo) * Math.max(lit, smoothstepRange(0.3, 0.9, facing));
        shade = Math.round(body + (crest - body) * Math.min(1, rimW * 1.35));
        if (rimW > 0.5 && A[k] > 0.5) rimPx++;
        meanOld += A[k] * (oldShade / 255);
        meanNew += A[k] * srgbToLinear01(shade / 255);
        wSum += A[k];
      }
      const i = k * 4;
      data[i] = shade;
      data[i + 1] = shade;
      data[i + 2] = shade;
      data[i + 3] = Math.round(A[k] * 255);
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  // woodcut values are authored in sRGB and hardware-decoded (alpha stays linear)
  if (woodcut && 'SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const tintGain = woodcut && meanNew > 1e-6 ? meanOld / meanNew : 1;
  tex.userData = {
    kind: 'smoke', lobes: lobes.length, light: SMOKE_LIGHT.slice(), soft, woodcut,
    alphaBand: SMOKE_ALPHA_BAND.slice(), tintGain: +tintGain.toFixed(4), rimPx,
    rim: woodcut ? { lo: SMOKE_RIM.lo, hi: SMOKE_RIM.hi } : null,
    body: woodcut ? { ...SMOKE_BODY } : null,
  };
  void wSum;
  return tex;
}

/**
 * W7.2: feathered broken water-ripple texture (pure-Node DataTexture, zero DOM). White RGB with a
 * soft alpha made of 2–3 concentric wave crests whose radii and strength wobble with angular value
 * noise, so the ripple reads as organic broken water rather than a crisp vector donut. Alpha is 0
 * at the centre and fades to 0 well inside the quad edge (r ≥ 0.98 → 0).
 */
export function makeRippleTexture(size = RIPPLE_TEX_SIZE, opts = {}) {
  const n = Math.max(8, Math.floor(Number(size) || RIPPLE_TEX_SIZE));
  const seed = Number.isFinite(opts.seed) ? opts.seed : 3301;
  const data = new Uint8Array(n * n * 4);
  const half = (n - 1) / 2;
  const crests = [
    { r: 0.84, w: 0.085, a: 1.0 },
    { r: 0.62, w: 0.07, a: 0.62 },
    { r: 0.42, w: 0.06, a: 0.34 },
  ];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      // angular noise sampled on a circle (seamless) + fine radial grain
      const ax = Math.cos(ang) * 2.6;
      const ay = Math.sin(ang) * 2.6;
      const nA = valueNoise2(ax + 11, ay + 11, seed);
      const nB = valueNoise2(ax * 2.4 + 5, ay * 2.4 + 5, seed + 13);
      const grain = valueNoise2(x * 0.11, y * 0.11, seed + 29);
      const wob = (nA - 0.5) * 0.07 + (nB - 0.5) * 0.035;
      let a = 0;
      for (const c of crests) {
        const d = (r - (c.r + wob)) / c.w;
        a = Math.max(a, c.a * Math.exp(-d * d));
      }
      // broken crest: gaps where angular noise dips, never a closed perfect circle
      const breakup = smoothstepRange(0.22, 0.62, 0.7 * nB + 0.3 * nA);
      a *= 0.35 + 0.65 * breakup;
      a *= 0.78 + 0.22 * grain;
      a *= smoothstepRange(0.99, 0.9, r); // soft outer falloff, fully clear at the quad edge
      const i = (y * n + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * W12-HeroVFX: soft feathered golden hearth-light wave texture (pure-Node DataTexture, zero DOM).
 * Smooth luminous radial wave peaking around r ≈ 0.70 with gentle candlelight angular shimmer and
 * a soft inner warmth veil, fading cleanly to 0 well inside the quad edge (r ≥ 0.94 → 0) — zero
 * hard flat disc or razor-edged circle.
 */
export function makeHearthWaveTexture(size = 128, opts = {}) {
  const n = Math.max(8, Math.floor(Number(size) || 128));
  const seed = Number.isFinite(opts.seed) ? opts.seed : 4887;
  const data = new Uint8Array(n * n * 4);
  const half = (n - 1) / 2;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const ax = Math.cos(ang) * 2.2;
      const ay = Math.sin(ang) * 2.2;
      const shimmer = valueNoise2(ax + 7, ay + 7, seed);
      const fine = valueNoise2(ax * 2.5 + 13, ay * 2.5 + 13, seed + 17);
      const wob = (shimmer - 0.5) * 0.045 + (fine - 0.5) * 0.02;
      // Primary soft feathered hearth ring crest + delicate inner warmth halo (zero hard disc)
      const dOuter = (r - (0.72 + wob)) / 0.135;
      const dInner = (r - (0.46 + wob * 0.7)) / 0.14;
      let a = Math.exp(-dOuter * dOuter) + 0.34 * Math.exp(-dInner * dInner);
      a *= 0.80 + 0.20 * shimmer;
      // Softly clear center and cleanly feather to 0 before the quad edge
      a *= smoothstepRange(0.10, 0.34, r);
      a *= smoothstepRange(0.95, 0.80, r);
      const i = (y * n + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData = { kind: 'hearthWave' };
  return tex;
}

/**
 * W7-A: nearest open-river point flanking a waterside blast (+ a mirrored opposite channel).
 * Rings of samples outward from (x, z); the hit ray is then walked further while still in water
 * so the glow centres over the channel rather than hugging the shoreline. Returns null when no
 * water lies within reach (dry rails / inland intercepts → zero water halo).
 */
export function findWaterFlank(x, z, isInWater, prefDirX = 0, prefDirZ = 0) {
  if (typeof isInWater !== 'function' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  const safeIn = (px, pz) => {
    try {
      return Boolean(isInWater(px, pz));
    } catch {
      return false;
    }
  };
  const [rMin, rMax, rStep] = WATER_SEARCH_RADII;
  const pl = Math.hypot(prefDirX, prefDirZ);
  const px = pl > 1e-4 ? prefDirX / pl : 0;
  const pz = pl > 1e-4 ? prefDirZ / pl : 0;
  const walk = (ang, r0) => {
    const cx = Math.cos(ang);
    const sz = Math.sin(ang);
    let far = r0;
    for (let d = r0 + 0.1; d <= r0 + WATER_CHANNEL_PROBE; d += 0.1) {
      if (!safeIn(x + cx * d, z + sz * d)) break;
      far = d;
    }
    const mid = (r0 + far) * 0.5 + 0.15;
    return { x: x + cx * mid, z: z + sz * mid, angle: ang, dist: mid, shoreDist: r0 };
  };
  const search = (angMin, angMax, steps) => {
    for (let r = rMin; r <= rMax + 1e-6; r += rStep) {
      let best = null;
      for (let k = 0; k < steps; k++) {
        const ang = angMin + ((k + 0.5) / steps) * (angMax - angMin);
        if (!safeIn(x + Math.cos(ang) * r, z + Math.sin(ang) * r)) continue;
        // tie-break toward the preferred side (camera-facing +Z / away from the incoming fire)
        const score = Math.cos(ang) * px + Math.sin(ang) * pz + Math.sin(ang) * 0.25;
        if (!best || score > best.score) best = { ang, score };
      }
      if (best) return walk(best.ang, r);
    }
    return null;
  };
  const primary = search(0, Math.PI * 2, WATER_SEARCH_ANGLES);
  if (!primary) return null;
  const opp = primary.angle + Math.PI;
  const opposite = search(opp - Math.PI / 4, opp + Math.PI / 4, 9);
  return { primary, opposite };
}

function toVec3(pos) {
  if (!pos) return new THREE.Vector3(0, 0.2, 0);
  if (pos.isVector3) return pos.clone();
  if (Array.isArray(pos)) {
    if (pos.length === 2) return new THREE.Vector3(Number(pos[0]) || 0, 0.14, Number(pos[1]) || 0);
    return new THREE.Vector3(Number(pos[0]) || 0, Number(pos[1]) || 0, Number(pos[2]) || 0);
  }
  if (typeof pos === 'object') {
    return new THREE.Vector3(
      Number(pos.x) || 0,
      pos.y !== undefined ? Number(pos.y) || 0 : 0.14,
      Number(pos.z) || 0
    );
  }
  return new THREE.Vector3(0, 0.2, 0);
}

// Zero-allocation position reader into a preallocated scratch Vector3 (NaN-safe).
function readPos(pos, out, defaultY = 0.14) {
  if (!pos) return out.set(0, defaultY, 0);
  if (Array.isArray(pos)) {
    const x = Number(pos[0]);
    const y = pos.length === 2 ? defaultY : Number(pos[1]);
    const z = pos.length === 2 ? Number(pos[1]) : Number(pos[2]);
    return out.set(Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : defaultY, Number.isFinite(z) ? z : 0);
  }
  if (typeof pos === 'object') {
    const x = Number(pos.x);
    const y = pos.y !== undefined ? Number(pos.y) : defaultY;
    const z = Number(pos.z);
    return out.set(Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : defaultY, Number.isFinite(z) ? z : 0);
  }
  return out.set(0, defaultY, 0);
}

/**
 * Lightweight, pooled, zero-DOM Three.js particle & burst effects director
 * for Bread & Iron — The Danube Crisis, 1887 (Wave 4: 36x22 Visceral War Theater).
 */
export function createVfx(scene) {
  const group = new THREE.Group();
  group.name = 'vfxDirector';
  if (scene && typeof scene.add === 'function') {
    scene.add(group);
  }

  let disposed = false;

  // Shared low-poly geometries (fast tabletop woodblock rendering)
  // W8.4: zero SphereGeometry anywhere in the battle VFX (the old shell halo/bloom spheres read as
  // giant translucent yellow polka-dots on the dispatch freeze-frame)
  // 3-frame directional impact incision / muzzle wedge
  const spikeGeo = new THREE.ConeGeometry(0.18, 0.9, 5);
  const octaGeo = new THREE.OctahedronGeometry(1, 0);
  const chunkGeo = new THREE.BoxGeometry(1, 0.72, 0.84);
  // W8.4 incandescent Krupp tracer dart, authored in WORLD units then divided by SHELL_SCALE (root scale).
  // lookAt() aims local +Z along the flight tangent: the white-gold nose spans z ∈ [-0.17, +0.17] and the
  // tapered ember wake trails strictly backward along -Z (tip at -Z, base tucked under the nose).
  const SHELL_CORE_R = 0.05; // world transverse radius (<= 0.055)
  const SHELL_CORE_LEN = 0.34; // world overall length incl. rounded caps
  const SHELL_TAIL_R = 0.08; // world base radius of the wake cone (<= 0.085)
  const SHELL_TAIL_LEN = 0.55; // world length of the wake
  const SHELL_TAIL_BASE_Z = 0.05; // world z of the wake base (just behind the nose tip)
  const shellGeo = new THREE.CapsuleGeometry(
    SHELL_CORE_R / SHELL_SCALE, (SHELL_CORE_LEN - 2 * SHELL_CORE_R) / SHELL_SCALE, 3, 8,
  );
  shellGeo.rotateX(Math.PI / 2); // capsule axis +Y → +Z
  const shellTailGeo = new THREE.ConeGeometry(SHELL_TAIL_R / SHELL_SCALE, SHELL_TAIL_LEN / SHELL_SCALE, 8, 1, true);
  shellTailGeo.rotateX(-Math.PI / 2); // cone tip +Y → -Z, base toward +Z
  shellTailGeo.translate(0, 0, (SHELL_TAIL_BASE_Z - SHELL_TAIL_LEN * 0.5) / SHELL_SCALE);
  // W7.2: flat horizontal quad carrying the feathered ripple texture (replaces hard RingGeometry)
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  ringGeo.rotateX(-Math.PI / 2);
  const rippleTex = makeRippleTexture(RIPPLE_TEX_SIZE);
  // Unit-length tracer streak along local +Z (uniformly scaled → thin bright bolt)
  const tracerGeo = new THREE.BoxGeometry(0.07, 0.07, 1.0);

  const ownedMaterials = [];

  function makePool(geo, size, opts = {}) {
    const items = [];
    for (let i = 0; i < size; i++) {
      const matOpts = {
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        toneMapped: opts.toneMapped !== false,
      };
      // W5.1-A: lit (Lambert) pools give smoke real chiaroscuro volume instead of flat cutouts
      if (opts.map) matOpts.map = opts.map;
      if (opts.additive) matOpts.blending = THREE.AdditiveBlending;
      const mat = opts.lit
        ? new THREE.MeshLambertMaterial({ ...matOpts, emissive: 0x000000 })
        : new THREE.MeshBasicMaterial(matOpts);
      ownedMaterials.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      group.add(mesh);

      items.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        drag: 0,
        s0: 0.1,
        s1: 0.2,
        o0: 0.8,
        fadePow: 1.4,
        rotSpeedX: 0,
        rotSpeedY: 0,
        rotSpeedZ: 0,
        sway: 0,
        phase: 0,
        bounce: false,
        restitution: 0.36,
        floorY: 0.02,
        ax: 1,
        ay: 1,
        az: 1,
        wx: 0,
        wz: 0,
        ramp: false,
        holdFrac: 0,
        riseTime: 0,
        delay: 0,
        endColor: null,
        colorTo: null,
        c0: null,
        cMid: null,
        hot: 0,
        selfLit: null,
        emColor: null,
        _endColor: new THREE.Color(),
        _colorTo: new THREE.Color(),
        _c0: new THREE.Color(),
        _cMid: new THREE.Color(),
        _selfLit: new THREE.Color(),
        _emColor: new THREE.Color(),
        emIntensity: 0,
        emFade: 0,
        billboard: false,
        roll: 0,
        rollSpeed: 0,
        streak: false,
        streakW: STREAK_WIDTH,
        streakLenMul: 1,
        tintGain: 1,
        tag: null,
        heroVfx: false,
      });
    }
    return {
      items,
      cursor: 0,
      name: opts.name || '',
      // W7.4: pools whose every particle is a camera-facing feathered sprite (random roll)
      defaultBillboard: Boolean(opts.defaultBillboard),
      // W8-B: lit-texture pools keep the roll small so the baked sun stays upper-left
      rollJitter: Number.isFinite(opts.rollJitter) ? opts.rollJitter : Math.PI,
      rollSpeed: Number.isFinite(opts.rollSpeed) ? opts.rollSpeed : BILLBOARD_ROLL_SPEED,
      scaleMul: Number.isFinite(opts.scaleMul) ? opts.scaleMul : 1,
      // W8.3: woodcut sRGB-decoded smoke maps carry a mean-preserving tint gain (body stays dark,
      // the NW silhouette rim lifts to bright ash-silver)
      tintGain: Number.isFinite(opts.tintGain) && opts.tintGain > 0 ? opts.tintGain : 1,
      geometry: geo.type,
      map: opts.map || null,
    };
  }

  function acquire(pool) {
    const { items } = pool;
    const len = items.length;
    for (let i = 0; i < len; i++) {
      const idx = (pool.cursor + i) % len;
      if (!items[idx].active) {
        pool.cursor = (idx + 1) % len;
        return items[idx];
      }
    }
    const recycled = items[pool.cursor];
    pool.cursor = (pool.cursor + 1) % len;
    return recycled;
  }

  // W7-A layered radial fireball: camera-billboarded noisy combustion sprites, NORMAL blending,
  // tone-mapped (no additive pile-up → no flat #FFFFFF disc). The plane faces +Z and is copied to
  // the camera quaternion every frame in updatePool.
  const fireGeo = new THREE.PlaneGeometry(2, 2);
  // W8-B multi-lobe billowing woodcut smoke with baked NW-sun volume shading (zero circular ovals)
  const smokeTex = makeSmokePuffTexture(SMOKE_TEX_SIZE, { seed: 2887 });
  // Airy variant for steam / gunsmoke / chimney puffs: lifted shadow floor, softer torn edge
  const steamTex = makeSmokePuffTexture(SMOKE_TEX_SIZE, { seed: 5303, soft: true });
  // W7.4: steam / gunsmoke / dust puffs are camera billboards (no hard-edged untextured spheres)
  const puffs = makePool(fireGeo, 520, {
    map: steamTex, doubleSide: true, defaultBillboard: true, scaleMul: PUFF_BILLBOARD_SCALE, name: 'puffs',
    rollJitter: SMOKE_ROLL_JITTER, rollSpeed: SMOKE_ROLL_SPEED,
  });
  // Feathered ragged billboard smoke puffs for billowing chiaroscuro columns (no hard vector circles)
  const smokes = makePool(fireGeo, 320, { map: smokeTex, doubleSide: true, name: 'smokes', tintGain: smokeTex.userData.tintGain });
  // Flash cores & sparks skip tone mapping so the bone-white incision actually reads as white-hot
  // W7.4: flashes are soft additive radial light blooms (glowTex billboards), never hard spheres
  const glowTex = makeRadialGlowTexture();
  const flashes = makePool(fireGeo, 48, {
    map: glowTex, additive: true, toneMapped: false, doubleSide: true,
    defaultBillboard: true, scaleMul: FLASH_BILLBOARD_SCALE, name: 'flashes',
  });
  const spikes = makePool(spikeGeo, 24, { toneMapped: false, name: 'spikes' });
  const sparks = makePool(octaGeo, 340, { toneMapped: false, name: 'sparks' });
  const fireTex = makeFireballTexture(FIREBALL_TEX_SIZE);
  // W8-B soot crown: its own multi-lobe directional-lit billow (no fireball-shaped mono blob)
  const sootTex = makeSmokePuffTexture(SMOKE_TEX_SIZE, { seed: 4111 });
  const cores = makePool(fireGeo, 24, { map: fireTex, doubleSide: true, name: 'cores' });
  // At most ONE small additive hot spark per fireball (radial glow texture)
  const hotSparks = makePool(fireGeo, 8, { additive: true, toneMapped: false, map: glowTex, doubleSide: true, name: 'hotSparks' });
  // Billowing charcoal soot crown drawn over the fire (normal blend, NW-lit multi-lobe texture)
  const soots = makePool(fireGeo, 24, { map: sootTex, doubleSide: true, name: 'soots', tintGain: sootTex.userData.tintGain });
  const embers = makePool(octaGeo, 120, { additive: true, toneMapped: false, name: 'embers' });
  // W7-A velocity-aligned hot ember streaks (unit +Z tracer boxes, lookAt along velocity)
  const streaks = makePool(tracerGeo, 220, { additive: true, toneMapped: false, name: 'streaks' });
  const debris = makePool(chunkGeo, 128);
  const rings = makePool(ringGeo, 84, { map: rippleTex, doubleSide: true, name: 'rings' });
  // W7.2 soft diffused amber water-reflection ripple (normal blend, tone-mapped — no neon halo)
  const warmRings = makePool(ringGeo, 32, { map: rippleTex, doubleSide: true, name: 'warmRings' });
  // W12-HeroVFX: feathered golden ground hearth-light ring pool (depthWrite:false, zero hard flat disc)
  const hearthWaveTex = makeHearthWaveTexture(128);
  const hearthWaves = makePool(ringGeo, 24, { map: hearthWaveTex, doubleSide: true, name: 'hearthWaves' });
  // W6-A warm water-bounce glow discs (additive radial texture laid on the river surface)
  const glowGeo = new THREE.PlaneGeometry(2, 2);
  glowGeo.rotateX(-Math.PI / 2);
  const glows = makePool(glowGeo, 40, { additive: true, toneMapped: false, map: glowTex, doubleSide: true, name: 'glows' });
  const tracers = makePool(tracerGeo, 48);

  // Dedicated pooled Krupp artillery shells: slim white-gold tracer dart + tapered ember wake (no round halos)
  const SHELL_POOL_SIZE = 20;
  const shellPool = [];
  for (let i = 0; i < SHELL_POOL_SIZE; i++) {
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff6d6,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      toneMapped: false,
    });
    const tailMat = new THREE.MeshBasicMaterial({
      color: 0xff8c28,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    ownedMaterials.push(coreMat, tailMat);
    const root = new THREE.Group();
    const tailMesh = new THREE.Mesh(shellTailGeo, tailMat);
    tailMesh.name = 'shellTracerWake';
    tailMesh.renderOrder = 1;
    tailMesh.frustumCulled = false;
    const coreMesh = new THREE.Mesh(shellGeo, coreMat);
    coreMesh.name = 'shellTracerCore';
    coreMesh.renderOrder = 2;
    coreMesh.frustumCulled = false;
    root.add(tailMesh, coreMesh);
    root.scale.setScalar(SHELL_SCALE);
    root.visible = false;
    root.frustumCulled = false;
    group.add(root);
    // haloMat kept as an alias of the wake material for any legacy diagnostics
    shellPool.push({ root, coreMat, tailMat, haloMat: tailMat, inUse: false });
  }
  let shellCursor = 0;

  function acquireShell() {
    for (let i = 0; i < SHELL_POOL_SIZE; i++) {
      const idx = (shellCursor + i) % SHELL_POOL_SIZE;
      if (!shellPool[idx].inUse) {
        shellCursor = (idx + 1) % SHELL_POOL_SIZE;
        shellPool[idx].inUse = true;
        return shellPool[idx];
      }
    }
    const recycled = shellPool[shellCursor];
    shellCursor = (shellCursor + 1) % SHELL_POOL_SIZE;
    recycled.inUse = true;
    return recycled;
  }

  // Active ballistic Krupp artillery shells (updated in update(), cancelled by clearTransients())
  const activeShells = [];
  const lastEarthThrow = { pool: null, count: 0 };
  const lastImpact = {
    rings: 0,
    secondary: false,
    wind: [0, 0],
    waterRing: false,
    waterGlow: false,
    furnaceLife: 0,
    furnaceS0: 0,
    furnaceY: 0,
    emberSpan: 0,
    outwardEmbers: 0,
    outwardEmberMinR: 0,
  };
  const lookTarget = new THREE.Vector3();
  const streakTarget = new THREE.Vector3();
  // W7-A live reduced-motion switch + camera used to billboard fire sprites
  let reducedMotion = false;
  let activeCamera = null;
  const FLASH_POOLS_SUPPRESSED_IN_RM = new Set([flashes, spikes, hotSparks]);

  // Deterministic lightweight LCG PRNG for reproducible woodblock puffs
  let rngState = 1887;
  function rand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  }

  function randRange(min, max) {
    return min + rand() * (max - min);
  }

  function spawnParticle(pool, cfg) {
    if (disposed) return null;
    // Reduced motion: no particle flashes / strobing spikes / hot sparks at all
    if (reducedMotion && FLASH_POOLS_SUPPRESSED_IN_RM.has(pool)) return null;
    const p = acquire(pool);
    p.active = true;
    p.age = 0;
    p.life = Math.max(0.02, cfg.life || 0.5);
    p.vx = cfg.vx || 0;
    p.vy = cfg.vy || 0;
    p.vz = cfg.vz || 0;
    p.gravity = cfg.gravity || 0;
    p.drag = cfg.drag || 0;
    const scaleMul = pool.scaleMul || 1;
    p.s0 = cfg.s0 * scaleMul;
    p.s1 = cfg.s1 * scaleMul;
    p.o0 = cfg.o0;
    p.fadePow = cfg.fadePow !== undefined ? cfg.fadePow : 1.4;
    p.rotSpeedX = cfg.rotSpeedX || 0;
    p.rotSpeedY = cfg.rotSpeedY || 0;
    p.rotSpeedZ = cfg.rotSpeedZ || 0;
    p.sway = cfg.sway || 0;
    p.phase = rand() * Math.PI * 2;
    p.bounce = Boolean(cfg.bounce);
    p.restitution = cfg.restitution !== undefined ? cfg.restitution : 0.36;
    p.floorY = cfg.floorY !== undefined ? cfg.floorY : 0.02;
    const aspect = Array.isArray(cfg.aspect) ? cfg.aspect : null;
    p.ax = aspect ? aspect[0] : Number.isFinite(cfg.ax) ? cfg.ax : 1;
    p.ay = aspect ? aspect[1] : Number.isFinite(cfg.ay) ? cfg.ay : 1;
    p.az = aspect ? aspect[2] : Number.isFinite(cfg.az) ? cfg.az : 1;
    p.wx = Array.isArray(cfg.wind) ? cfg.wind[0] : Number.isFinite(cfg.wx) ? cfg.wx : 0;
    p.wz = Array.isArray(cfg.wind) ? cfg.wind[1] : Number.isFinite(cfg.wz) ? cfg.wz : 0;
    p.ramp = Boolean(cfg.rampByAge);
    p.holdFrac = Number.isFinite(cfg.holdFrac) ? Math.max(0, Math.min(0.95, cfg.holdFrac)) : 0;
    p.riseTime = Number.isFinite(cfg.riseTime) ? Math.max(0, cfg.riseTime) : 0;

    p.delay = Number.isFinite(cfg.delay) ? Math.max(0, cfg.delay) : 0;
    p.endColor = Number.isFinite(cfg.endColor) ? p._endColor.setHex(cfg.endColor) : null;
    p.c0 = Number.isFinite(cfg.colorTo) ? p._c0.setHex(cfg.color) : null;
    p.colorTo = Number.isFinite(cfg.colorTo) ? p._colorTo.setHex(cfg.colorTo) : null;
    p.hot = Number.isFinite(cfg.hot) ? Math.max(0, cfg.hot) : 0;
    p.cMid = Number.isFinite(cfg.colorMid) && p.colorTo ? p._cMid.setHex(cfg.colorMid) : null;
    // W6-A: self-lit floor + warm under-fire emissive (lit smoke only)
    p.selfLit = Number.isFinite(cfg.selfLit) && cfg.selfLit > 0
      ? p._selfLit.setHex(Number.isFinite(cfg.endColor) ? cfg.endColor : cfg.color).multiplyScalar(cfg.selfLit)
      : null;
    p.emColor = Number.isFinite(cfg.emissive) ? p._emColor.setHex(cfg.emissive) : null;
    p.emIntensity = Number.isFinite(cfg.emissiveIntensity) ? Math.max(0, cfg.emissiveIntensity) : 0;
    p.emFade = Number.isFinite(cfg.emissiveFade) ? Math.max(0.01, cfg.emissiveFade) : 0;
    p.mesh.renderOrder = Number.isFinite(cfg.renderOrder) ? cfg.renderOrder : 0;
    p.mat.depthTest = cfg.depthTest !== false;
    if (p.ramp) p.mat.color.setHex(SMOKE_RAMP[0].color);
    else p.mat.color.setHex(cfg.color);
    p.tintGain = pool.tintGain || 1;
    if (p.tintGain !== 1) p.mat.color.multiplyScalar(p.tintGain);
    p.tag = typeof cfg.tag === 'string' ? cfg.tag : null;
    p.heroVfx = Boolean(cfg.heroVfx);
    if (p.mat.emissive) p.mat.emissive.setHex(p.hot > 0 ? FURNACE_DEEP : 0x000000);
    p.mat.opacity = cfg.o0;
    p.mesh.position.set(cfg.x, Math.max(p.bounce ? p.floorY : -10, cfg.y), cfg.z);
    p.mesh.scale.set(p.s0 * p.ax, p.s0 * p.ay, p.s0 * p.az);
    p.mesh.rotation.set(cfg.rx || 0, cfg.ry || 0, cfg.rz || 0);
    if (cfg.quaternion) p.mesh.quaternion.copy(cfg.quaternion);
    // W7.4: billboard pools (puffs / flashes) always face the camera with a random roll
    const poolBillboard = Boolean(pool.defaultBillboard);
    p.billboard = poolBillboard || Boolean(cfg.billboard);
    p.roll = Number.isFinite(cfg.roll) ? cfg.roll : poolBillboard ? randRange(-pool.rollJitter, pool.rollJitter) : 0;
    p.rollSpeed = Number.isFinite(cfg.rollSpeed)
      ? cfg.rollSpeed
      : poolBillboard && !reducedMotion ? randRange(-pool.rollSpeed, pool.rollSpeed) : 0;
    p.streak = Boolean(cfg.streak);
    p.streakW = Number.isFinite(cfg.streakW) ? cfg.streakW : STREAK_WIDTH;
    p.streakLenMul = Number.isFinite(cfg.streakLenMul) && cfg.streakLenMul > 0 ? cfg.streakLenMul : 1;
    if (p.billboard) orientBillboard(p);
    if (p.streak) orientStreak(p);
    p.mesh.visible = p.delay <= 0;
    return p;
  }

  function orientBillboard(p) {
    if (activeCamera && activeCamera.quaternion) p.mesh.quaternion.copy(activeCamera.quaternion);
    else p.mesh.quaternion.identity();
    const roll = p.roll + p.rollSpeed * p.age;
    if (roll !== 0) p.mesh.rotateZ(roll);
  }

  // Tracer box is unit length along local +Z: point +Z along velocity, stretch by speed
  function orientStreak(p) {
    const vx = p.vx + p.wx;
    const vy = p.vy;
    const vz = p.vz + p.wz;
    const speed = Math.hypot(vx, vy, vz);
    const pos = p.mesh.position;
    if (speed > 1e-4) {
      streakTarget.set(pos.x + vx, pos.y + vy, pos.z + vz);
      p.mesh.lookAt(streakTarget);
    }
    const len = Math.max(STREAK_LEN[0], Math.min(STREAK_LEN[1], speed * STREAK_LEN_PER_SPEED)) * (p.streakLenMul || 1);
    // tracerGeo is 0.07 wide → scale the cross-section to the requested world width
    const w = p.streakW / 0.07;
    p.mesh.scale.set(w, w, len);
  }

  // ── W5-A: ONE downwind vector per battle; every column leans downriver together ──
  const battleWind = { active: false, angle: 0, x: 0, z: 0, blasts: 0 };
  const pendingBlasts = [];
  const spikeUp = new THREE.Vector3(0, 1, 0);
  const spikeDir = new THREE.Vector3();
  const spikeQuat = new THREE.Quaternion();
  const rampColors = SMOKE_RAMP.map((b) => new THREE.Color(b.color));
  const rampTmp = new THREE.Color();

  // Age ramp: <0.06 bone flash → 0.18 vermilion → 0.40 burnt umber → lampblack soot (short blends at edges)
  function rampColorAt(u, endColor = null) {
    let prevUntil = 0;
    const last = rampColors.length - 1;
    for (let i = 0; i < SMOKE_RAMP.length; i++) {
      const band = SMOKE_RAMP[i];
      if (u < band.until || i === SMOKE_RAMP.length - 1) {
        if (i === last && endColor) return rampTmp.copy(endColor);
        const next = i + 1 === last && endColor ? endColor : rampColors[Math.min(i + 1, last)];
        const span = Math.max(1e-6, band.until - prevUntil);
        const local = (u - prevUntil) / span;
        const blend = i < SMOKE_RAMP.length - 1 ? Math.max(0, (local - 0.7) / 0.3) * 0.5 : 0;
        return rampTmp.copy(rampColors[i]).lerp(next, blend);
      }
      prevUntil = band.until;
    }
    return rampTmp.copy(rampColors[rampColors.length - 1]);
  }

  function beginBattleWind(downstream = null) {
    const ds = Array.isArray(downstream) && downstream.length >= 2 ? downstream : DEFAULT_DOWNSTREAM;
    const len = Math.hypot(ds[0], ds[1]) || 1;
    const baseAngle = Math.atan2(ds[1] / len, ds[0] / len);
    battleWind.active = true;
    battleWind.angle = baseAngle + randRange(-WIND_BATTLE_SPREAD, WIND_BATTLE_SPREAD);
    battleWind.x = Math.cos(battleWind.angle) * WIND_MAG;
    battleWind.z = Math.sin(battleWind.angle) * WIND_MAG;
    battleWind.blasts = 0;
    battleWind.downstream = [ds[0] / len, ds[1] / len];
    return { x: battleWind.x, z: battleWind.z };
  }

  function endBattleWind() {
    battleWind.active = false;
    battleWind.blasts = 0;
  }

  function blastWind() {
    if (!battleWind.active) beginBattleWind();
    battleWind.blasts += 1;
    const a = battleWind.angle + randRange(-WIND_BLAST_JITTER, WIND_BLAST_JITTER);
    return [Math.cos(a) * WIND_MAG, Math.sin(a) * WIND_MAG];
  }

  /**
   * Fluffy cream woodblock steam puffs curling gently upward from active
   * locomotives and working chimneys.
   */
  function spawnSteam(pos, count = 4, scale = 1) {
    if (disposed) return;
    const base = toVec3(pos);
    const n = Math.max(1, Math.min(24, Math.round(count)));
    const s = Math.max(0.2, Number(scale) || 1);
    for (let i = 0; i < n; i++) {
      spawnParticle(puffs, {
        x: base.x + randRange(-0.07, 0.07) * s,
        y: base.y + randRange(0.0, 0.08) * s,
        z: base.z + randRange(-0.07, 0.07) * s,
        vx: randRange(0.12, 0.28) * s,
        vy: randRange(0.54, 0.94) * s,
        vz: randRange(-0.09, 0.09) * s,
        drag: 0.58,
        life: randRange(1.18, 1.72),
        s0: randRange(0.1, 0.16) * s,
        s1: randRange(0.34, 0.54) * s * STEAM_S1_MUL,
        o0: Math.min(STEAM_O0_MAX, randRange(0.36, 0.44)),
        fadePow: 1.15,
        color: i % 4 === 3 ? COLORS.steamShade : COLORS.steam,
        sway: 0.15 * s,
      });
    }
    if (n === 1) {
      spawnParticle(puffs, {
        x: base.x + randRange(-0.08, 0.08) * s,
        y: base.y + randRange(0.05, 0.13) * s,
        z: base.z + randRange(-0.08, 0.08) * s,
        vx: randRange(0.06, 0.2) * s,
        vy: randRange(0.42, 0.72) * s,
        vz: randRange(-0.1, 0.1) * s,
        drag: 0.65,
        life: randRange(0.95, 1.38),
        s0: randRange(0.08, 0.13) * s,
        s1: randRange(0.28, 0.42) * s * STEAM_S1_MUL,
        o0: Math.min(STEAM_O0_MAX, randRange(0.34, 0.42)),
        fadePow: 1.22,
        color: COLORS.steam,
        sway: 0.12 * s,
      });
    }
  }

  /**
   * Twin lateral high-pressure white locomotive steam jets bursting left & right
   * of the cylinders on departure.
   */
  function spawnCylinderSteam(pos, heading = 0) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.14, base.y);
    const h = Number(heading) || 0;
    // Three.js heading = atan2(-dz, dx) -> forward = (cos h, -sin h), lateral = ±(sin h, cos h)
    const latX = Math.sin(h);
    const latZ = Math.cos(h);
    const fwdX = Math.cos(h);
    const fwdZ = -Math.sin(h);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const jetSpd = randRange(1.4, 3.1) * (1 - i * 0.08);
        const spread = randRange(-0.28, 0.28);
        spawnParticle(puffs, {
          x: base.x + latX * side * 0.24 + fwdX * randRange(0.05, 0.28),
          y: y + randRange(0.02, 0.12),
          z: base.z + latZ * side * 0.24 + fwdZ * randRange(0.05, 0.28),
          vx: latX * side * jetSpd + fwdX * spread,
          vy: randRange(0.16, 0.56),
          vz: latZ * side * jetSpd + fwdZ * spread,
          drag: 3.1,
          life: randRange(0.68, 1.15),
          s0: randRange(0.09, 0.14),
          s1: randRange(0.38, 0.62) * STEAM_S1_MUL,
          o0: Math.min(CYL_STEAM_O0_MAX, randRange(0.36, 0.44)),
          fadePow: 1.28,
          color: i % 3 === 2 ? COLORS.steamShade : COLORS.steam,
          sway: 0.18,
        });
      }
    }
  }

  /**
   * Muzzle flash burst on the firing bank for Krupp artillery guns.
   */
  function spawnMuzzleFlash(fromVec, dirX, dirZ, withWedge = true) {
    const y = Math.max(0.24, fromVec.y + 0.12);
    if (withWedge) {
      // One short wedge of cream fire per battery (no repeated round launch halos)
      spikeDir.set(dirX, 0.18, dirZ).normalize();
      spikeQuat.setFromUnitVectors(spikeUp, spikeDir);
      spawnParticle(spikes, {
        x: fromVec.x + dirX * 0.42,
        y,
        z: fromVec.z + dirZ * 0.42,
        life: 0.1,
        s0: 0.75,
        s1: 1.0,
        o0: 1.0,
        fadePow: 1.2,
        color: 0xfff3c4,
        quaternion: spikeQuat,
      });
      for (let i = 0; i < 3; i++) {
        const ang = Math.atan2(dirZ, dirX) + randRange(-0.4, 0.4);
        const spd = randRange(1.2, 2.4);
        spawnParticle(sparks, {
          x: fromVec.x + dirX * 0.18,
          y,
          z: fromVec.z + dirZ * 0.18,
          vx: Math.cos(ang) * spd,
          vy: randRange(0.5, 1.2),
          vz: Math.sin(ang) * spd,
          gravity: 4.5,
          life: randRange(0.22, 0.36),
          s0: randRange(0.048, 0.07),
          s1: 0.01,
          o0: 1.0,
          color: i % 2 === 0 ? COLORS.flashCore : COLORS.orange,
          rotSpeedX: randRange(-7, 7),
          rotSpeedY: randRange(-7, 7),
        });
      }
    }
    // Horizontal dirty muzzle jet
    for (let i = 0; i < 2; i++) {
      spawnParticle(puffs, {
        x: fromVec.x + dirX * (0.3 + i * 0.18),
        y: y + 0.04,
        z: fromVec.z + dirZ * (0.3 + i * 0.18),
        vx: dirX * randRange(1.1, 1.6),
        vy: 0.22,
        vz: dirZ * randRange(1.1, 1.6),
        drag: 2.6,
        life: randRange(MUZZLE_JET_LIFE[0], MUZZLE_JET_LIFE[1]),
        s0: 0.14,
        s1: randRange(0.42, 0.56),
        o0: 0.82,
        fadePow: MUZZLE_JET_FADE_POW,
        color: i === 0 ? COLORS.smokeMid : COLORS.charcoal,
        aspect: [1.25, 0.7, 1.0],
        sway: 0.08,
        tag: 'muzzleJet',
      });
    }
  }

  /**
   * High-impact detonation: blinding white-gold flash core, wide expanding ground
   * double shockwave rings, a towering 3.2-unit multi-puff vermilion-and-soot column that
   * billows and lingers ~2.2 s, and 18 tumbling high-contrast debris/spark chunks (y >= 0).
   */
  function spawnImpact(pos, isBarrage = true, opts = {}) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.16, base.y);
    const secondary = Boolean(opts.secondary);
    const mag = secondary ? SECONDARY_SCALE : isBarrage ? 1.0 : 0.76;
    const inDirX = Number.isFinite(opts.dirX) ? opts.dirX : 0;
    const inDirZ = Number.isFinite(opts.dirZ) ? opts.dirZ : 0;
    const wind = Array.isArray(opts.wind) ? opts.wind : blastWind();
    // W7-A: the bright fireball is keyed ONCE per encounter by the caller (fireball:false on the
    // second battery at the same clash); staggered secondaries never carry a fire core either.
    const fireball = !secondary && opts.fireball !== false;
    const fdl = Math.hypot(inDirX, inDirZ);

    if (fireball) {
      // 1. One bone-white incision core (untonemapped) + vermilion base
      spawnParticle(flashes, {
        x: base.x,
        y: y + 0.2,
        z: base.z,
        vy: 0.3,
        life: 0.14,
        s0: 0.36,
        s1: 1.1,
        o0: 1.0,
        fadePow: 1.6,
        color: 0xfff3c4,
      });
      spawnParticle(flashes, {
        x: base.x,
        y: y + 0.08,
        z: base.z,
        life: 0.28,
        s0: 0.42,
        s1: 1.0,
        o0: 0.95,
        fadePow: 1.5,
        color: 0xe0521c,
      });
      // 3-frame directional impact spike along the incoming tangent
      const dlen = Math.hypot(inDirX, inDirZ);
      if (dlen > 1e-4) spikeDir.set(-inDirX / dlen * 0.55, 1, -inDirZ / dlen * 0.55).normalize();
      else spikeDir.set(0, 1, 0);
      spikeQuat.setFromUnitVectors(spikeUp, spikeDir);
      spawnParticle(spikes, {
        x: base.x + spikeDir.x * 0.42,
        y: y + spikeDir.y * 0.42,
        z: base.z + spikeDir.z * 0.42,
        life: 0.08,
        s0: 1.0,
        s1: 1.15,
        o0: 1.0,
        fadePow: 0.8,
        color: 0xfff3c4,
        quaternion: spikeQuat,
      });
    }

    // W7-A: locate the adjacent open channel first (null → dry blast, land rings only)
    let flank = null;
    if (opts.water) {
      if (opts.waterFlank && opts.waterFlank.primary) flank = opts.waterFlank;
      else if (typeof opts.isInWater === 'function') {
        flank = findWaterFlank(base.x, base.z, opts.isInWater, fdl > 1e-4 ? -inDirX : 0, fdl > 1e-4 ? -inDirZ : 1);
      } else if (Array.isArray(opts.waterOffsets) && opts.waterOffsets.length) {
        const [o0, o1] = opts.waterOffsets;
        flank = {
          primary: { x: base.x + o0[0], z: base.z + o0[1] },
          opposite: o1 ? { x: base.x + o1[0], z: base.z + o1[1] } : null,
        };
      } else {
        // Legacy caller without a water predicate: lean toward the camera / away from the fire
        const ox = fdl > 1e-4 ? (-inDirX / fdl) * 1.1 * mag : 0;
        const oz = fdl > 1e-4 ? (-inDirZ / fdl) * 1.1 * mag : 1.1 * mag;
        flank = { primary: { x: base.x + ox, z: base.z + oz }, opposite: { x: base.x - ox, z: base.z - oz } };
      }
    }

    // 2. W6.1-A ground rings, centred under the blast. The old charcoal pressure wave read as a
    // stray dark floating donut beside the column: over land it is now a pale sunlit-ash wave and
    // a soft dust skirt; over water both are folded into the bright water shockwave below.
    let ringCount = 0;
    if (!flank) {
      spawnParticle(rings, {
        x: base.x,
        y: Math.max(0.06, base.y - 0.06),
        z: base.z,
        life: 0.95,
        s0: 0.32,
        s1: 2.5 * mag,
        o0: LAND_DUST_RING_O0,
        fadePow: 1.6,
        color: LAND_DUST_RING_COLOR,
      });
      ringCount++;
      if (!secondary) {
        spawnParticle(rings, {
          x: base.x,
          y: Math.max(0.07, base.y - 0.05),
          z: base.z,
          life: 0.6,
          s0: 0.3,
          s1: GROUND_WAVE_S1,
          o0: GROUND_WAVE_O0,
          fadePow: 1.6,
          color: GROUND_WAVE_COLOR,
        });
        ringCount++;
      }
    }
    lastImpact.darkRings = 0;

    // 2b. W7-A Danube fire reflection + broken water shockwave, centred over the ADJACENT open
    // channel (never buried under the island slab). Waterside impacts only; if no open water lies
    // within reach of the blast (dry rails, inland intercepts) nothing water-side spawns at all.
    if (flank) {
      const wp = flank.primary;
      // Dark ink-navy pressure trough + bright concentric amber reflection rings over open water
      spawnParticle(rings, {
        x: wp.x,
        y: WATER_RING_Y,
        z: wp.z,
        life: WATER_RING_LIFE,
        s0: 0.55,
        s1: WATER_RING_S1 * mag,
        o0: WATER_RING_O0,
        holdFrac: 0.30,
        fadePow: 1.3,
        color: WATER_RING_COLOR,
        depthTest: WATER_DEPTH_TEST,
        renderOrder: WATER_RING_RENDER_ORDER,
      });
      spawnParticle(warmRings, {
        x: wp.x,
        y: WATER_RING_Y + 0.003,
        z: wp.z,
        life: WATER_RING_LIFE * 0.85,
        s0: 0.45,
        s1: WATER_RING_S1 * 0.70 * mag,
        o0: WATER_RING_WARM_O0,
        holdFrac: 0.30,
        fadePow: 1.4,
        color: WATER_RING_WARM,
        depthTest: WATER_DEPTH_TEST,
        renderOrder: WATER_RING_RENDER_ORDER + 1,
      });
      spawnParticle(warmRings, {
        x: wp.x,
        y: WATER_RING_Y + 0.005,
        z: wp.z,
        delay: 0.08,
        life: WATER_RING_LIFE * 0.75,
        s0: 0.28,
        s1: WATER_RING_S1 * 0.46 * mag,
        o0: WATER_RING_WARM_INNER_O0,
        holdFrac: 0.25,
        fadePow: 1.4,
        color: WATER_RING_WARM_INNER,
        depthTest: WATER_DEPTH_TEST,
        renderOrder: WATER_RING_RENDER_ORDER + 1,
      });
      ringCount += 3;
      if (flank.opposite) {
        const wo = flank.opposite;
        spawnParticle(rings, {
          x: wo.x,
          y: WATER_RING_Y,
          z: wo.z,
          life: WATER_RING_LIFE * 0.92,
          s0: 0.55 * 0.78,
          s1: WATER_RING_S1 * 0.78 * mag,
          o0: WATER_RING_O0 * 0.86,
          holdFrac: 0.28,
          fadePow: 1.35,
          color: WATER_RING_COLOR,
          depthTest: WATER_DEPTH_TEST,
          renderOrder: WATER_RING_RENDER_ORDER,
        });
        spawnParticle(warmRings, {
          x: wo.x,
          y: WATER_RING_Y + 0.003,
          z: wo.z,
          life: WATER_RING_LIFE * 0.80,
          s0: 0.45 * 0.78,
          s1: WATER_RING_S1 * 0.70 * 0.78 * mag,
          o0: WATER_RING_WARM_O0 * 0.84,
          holdFrac: 0.26,
          fadePow: 1.45,
          color: WATER_RING_WARM,
          depthTest: WATER_DEPTH_TEST,
          renderOrder: WATER_RING_RENDER_ORDER + 1,
        });
        ringCount += 2;
      }
      if (fireball) {
        // W7.3: ONE subtle warm diffused ember firelight kiss on the water (no stacked inner disc)
        spawnParticle(glows, {
          x: wp.x,
          y: WATER_GLOW_Y,
          z: wp.z,
          life: WATER_GLOW_LIFE,
          s0: WATER_GLOW_RADIUS * 0.65 * mag,
          s1: WATER_GLOW_RADIUS * mag,
          o0: reducedMotion ? WATER_GLOW_O0 * 0.7 : WATER_GLOW_O0,
          holdFrac: WATER_GLOW_HOLD,
          fadePow: 1.5,
          color: WATER_GLOW_COLOR,
          depthTest: WATER_DEPTH_TEST,
          renderOrder: WATER_GLOW_RENDER_ORDER,
        });
        // Mirrored glow & pillar on the opposite channel flanking the island
        if (flank.opposite) {
          spawnParticle(glows, {
            x: flank.opposite.x,
            y: WATER_GLOW_Y,
            z: flank.opposite.z,
            life: WATER_GLOW_LIFE,
            s0: WATER_GLOW_RADIUS * 0.5 * mag,
            s1: WATER_GLOW_RADIUS * 0.8 * mag,
            o0: WATER_GLOW_MIRROR_O0,
            holdFrac: WATER_GLOW_HOLD,
            fadePow: 1.5,
            color: WATER_GLOW_COLOR,
            depthTest: WATER_DEPTH_TEST,
            renderOrder: WATER_GLOW_RENDER_ORDER,
          });
          spawnParticle(glows, {
            x: flank.opposite.x,
            y: WATER_GLOW_Y + 0.002,
            z: flank.opposite.z + 0.72 * mag,
            life: WATER_PILLAR_LIFE * 0.95,
            s0: 1.15 * 0.80 * mag,
            s1: 1.55 * 0.80 * mag,
            o0: WATER_PILLAR_O0 * 0.72,
            holdFrac: 0.42,
            fadePow: 1.4,
            color: WATER_PILLAR_COLOR,
            aspect: WATER_PILLAR_ASPECT,
            depthTest: WATER_DEPTH_TEST,
            renderOrder: WATER_GLOW_RENDER_ORDER + 1,
          });
        }
        // Fire-on-water reflection column stretched toward the camera (+Z reads vertical on screen)
        spawnParticle(glows, {
          x: wp.x,
          y: WATER_GLOW_Y + 0.002,
          z: wp.z + 0.9 * mag,
          life: WATER_PILLAR_LIFE,
          s0: 1.15 * mag,
          s1: 1.55 * mag,
          o0: WATER_PILLAR_O0,
          holdFrac: 0.45,
          fadePow: 1.4,
          color: WATER_PILLAR_COLOR,
          aspect: WATER_PILLAR_ASPECT,
          depthTest: WATER_DEPTH_TEST,
          renderOrder: WATER_GLOW_RENDER_ORDER + 1,
        });
      }
      lastImpact.waterRing = true;
      lastImpact.waterGlow = fireball;
      lastImpact.waterAt = [wp.x, wp.z];
      lastImpact.waterMirrorAt = flank.opposite ? [flank.opposite.x, flank.opposite.z] : null;
    } else {
      lastImpact.waterRing = false;
      lastImpact.waterGlow = false;
      lastImpact.waterAt = null;
      lastImpact.waterMirrorAt = null;
    }

    // 2c. W7-A layered radial fireball on the +Z front/base of the blast: one dominant
    // normally-blended combustion lobe + two wider asymmetric satellite licks (noisy fireball
    // sprites, cream→amber→orange→crimson), ONE tight additive hot spark, then a broken charcoal
    // soot cap drawn above the fire. Only the keyed first impact of an encounter gets this.
    const coreCount = fireball ? CORE_COUNT : 0;
    const frontX = fdl > 1e-4 ? (-inDirX / fdl) * 0.22 : 0;
    const frontZ = fdl > 1e-4 ? (-inDirZ / fdl) * 0.22 : 0;
    let furnaceMinS0 = Infinity;
    let furnaceMinY = Infinity;
    let domS0 = 0;
    let domS1 = 0;
    let domY = 0;
    const domX = base.x + frontX;
    const domZ = base.z + CORE_FRONT_Z * mag + frontZ;
    const rmScale = reducedMotion ? REDUCED_MOTION_CORE_O0 / CORE_O0 : 1;
    const satBase = randRange(0, Math.PI * 2);
    for (let i = 0; i < coreCount; i++) {
      const dominant = i === 0;
      const life = CORE_LIFE * randRange(1.0, 1.05);
      const yOff = FURNACE_Y0 * 0.6 + (dominant ? 0 : 0.08 + i * 0.1);
      const s0 = FURNACE_S0 * mag * (dominant ? 1 : CORE_SAT_SCALE * randRange(0.92, 1.08));
      const s1 = FURNACE_S1 * mag * (dominant ? 1 : CORE_SAT_SCALE * 1.1);
      // asymmetric satellites: ~110–150° apart, wider spread on one side
      const ang = satBase + (i === 1 ? 0 : randRange(1.9, 2.6));
      const spread = dominant ? 0 : CORE_SPREAD * mag * (i === 1 ? 1.0 : 0.8);
      const x = dominant ? domX : domX + Math.cos(ang) * spread;
      const z = dominant ? domZ : domZ + Math.sin(ang) * 0.22 * mag;
      if (dominant) {
        domS0 = s0;
        domS1 = s1;
        domY = y + yOff;
      }
      furnaceMinS0 = Math.min(furnaceMinS0, s0 / mag);
      furnaceMinY = Math.min(furnaceMinY, yOff);
      spawnParticle(cores, {
        x,
        y: y + yOff + (dominant ? 0 : Math.abs(Math.sin(ang)) * 0.12 * mag),
        z,
        vy: (dominant ? 0.55 : 0.75) / life,
        life,
        s0,
        s1,
        o0: (dominant ? CORE_O0 : CORE_SAT_O0) * rmScale,
        holdFrac: CORE_HOLD_FRAC,
        fadePow: 1.2,
        color: CORE_HOT,
        colorMid: CORE_MID,
        colorTo: CORE_TO,
        aspect: dominant ? [1.12, 0.94, 1] : [0.86, 1.18, 1],
        sway: 0.05,
        billboard: true,
        // W8-B: tongues lick upward (small roll), never spun into a radial pinwheel
        roll: randRange(-0.45, 0.45),
        rollSpeed: reducedMotion ? 0 : randRange(-0.35, 0.35),
        renderOrder: CORE_RENDER_ORDER,
      });
    }
    let hotSparkCount = 0;
    let sootCount = 0;
    if (fireball) {
      // At most ONE small tight additive hot spark at the dominant lobe's heart (never in RM)
      if (spawnParticle(hotSparks, {
        x: domX,
        y: domY - 0.04,
        z: domZ + 0.05,
        vy: 0.2,
        life: HOT_SPARK_LIFE,
        s0: HOT_SPARK_SCALE * domS0,
        s1: HOT_SPARK_SCALE * domS0 * 1.25,
        o0: HOT_SPARK_O0,
        fadePow: 1.6,
        color: HOT_SPARK_COLOR,
        billboard: true,
        renderOrder: CORE_RENDER_ORDER + 2,
      })) hotSparkCount = 1;
      // Cohesive broken charcoal soot crown rising ABOVE the fireball (normal blend, drawn over it)
      const sootS1 = SOOT_CAP_S1_MULT * domS1;
      spawnParticle(soots, {
        x: domX + randRange(-0.06, 0.06) * mag,
        y: domY + 0.62 * mag,
        z: domZ - 0.10 * mag,
        vy: 0.58,
        wind: [wind[0] * 0.35, wind[1] * 0.35],
        delay: 0.03,
        life: SOOT_CAP_LIFE,
        s0: 0.68 * domS0,
        s1: sootS1,
        o0: SOOT_CAP_O0,
        holdFrac: 0.48,
        fadePow: 1.5,
        color: SOOT_CAP_COLOR,
        colorMid: SOOT_CAP_COLOR_MID,
        colorTo: SOOT_CAP_COLOR_TO,
        aspect: [1.32, 0.84, 1],
        billboard: true,
        roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
        rollSpeed: reducedMotion ? 0 : randRange(-SMOKE_ROLL_SPEED, SMOKE_ROLL_SPEED),
        renderOrder: CORE_RENDER_ORDER + 1,
      });
      // Right torn shoulder lobe capping the outer flank
      spawnParticle(soots, {
        x: domX + Math.cos(satBase + Math.PI) * CORE_SPREAD * 1.05 * mag,
        y: domY + 0.52 * mag,
        z: domZ - 0.06 * mag,
        vy: 0.48,
        wind: [wind[0] * 0.45, wind[1] * 0.45],
        delay: 0.05,
        life: SOOT_CAP_LIFE * 0.9,
        s0: 0.46 * domS0,
        s1: 0.68 * sootS1,
        o0: SOOT_CAP_O0 * 0.92,
        holdFrac: 0.42,
        fadePow: 1.55,
        color: SOOT_CAP_COLOR,
        colorMid: SOOT_CAP_COLOR_MID,
        colorTo: SOOT_CAP_COLOR_TO,
        aspect: [1.18, 0.82, 1],
        billboard: true,
        roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
        rollSpeed: reducedMotion ? 0 : randRange(-SMOKE_ROLL_SPEED, SMOKE_ROLL_SPEED),
        renderOrder: CORE_RENDER_ORDER + 1,
      });
      // Upper left billowing soot peak breaking the crown silhouette
      spawnParticle(soots, {
        x: domX + Math.cos(satBase + 0.55) * CORE_SPREAD * 0.85 * mag,
        y: domY + 0.85 * mag,
        z: domZ - 0.14 * mag,
        vy: 0.52,
        wind: [wind[0] * 0.52, wind[1] * 0.52],
        delay: 0.08,
        life: SOOT_CAP_LIFE * 0.95,
        s0: 0.42 * domS0,
        s1: 0.62 * sootS1,
        o0: SOOT_CAP_O0 * 0.88,
        holdFrac: 0.44,
        fadePow: 1.55,
        color: SOOT_CAP_COLOR,
        colorMid: SOOT_CAP_COLOR_MID,
        colorTo: SOOT_CAP_COLOR_TO,
        aspect: [1.12, 0.90, 1],
        billboard: true,
        roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
        rollSpeed: reducedMotion ? 0 : randRange(-SMOKE_ROLL_SPEED, SMOKE_ROLL_SPEED),
        renderOrder: CORE_RENDER_ORDER + 1,
      });
      sootCount = 3;
    }
    lastImpact.fireball = fireball;
    lastImpact.coreCount = coreCount;
    lastImpact.hotSparks = hotSparkCount;
    lastImpact.sootCaps = sootCount;
    lastImpact.furnaceLife = CORE_LIFE;
    lastImpact.furnaceS0 = coreCount ? furnaceMinS0 : 0;
    lastImpact.furnaceY = coreCount ? furnaceMinY : 0;

    // 2d. W5.1-A sustained glowing embers rising cleanly across 0.0–1.5 s
    const emberCount = secondary ? 6 : 14;
    let emberSpan = 0;
    for (let i = 0; i < emberCount; i++) {
      const delay = (i / emberCount) * 0.9;
      const life = randRange(0.5, EMBER_WINDOW - delay);
      emberSpan = Math.max(emberSpan, delay + life);
      spawnParticle(sparks, {
        x: base.x + randRange(-0.18, 0.18) * mag,
        y: y + 0.1,
        z: base.z + randRange(-0.18, 0.18) * mag,
        vx: randRange(-0.25, 0.25) + wind[0] * 0.25,
        vy: randRange(1.1, 1.9),
        vz: randRange(-0.25, 0.25) + wind[1] * 0.25,
        gravity: -0.2,
        drag: 0.4,
        delay,
        life,
        s0: randRange(0.045, 0.07),
        s1: 0.015,
        o0: 1.0,
        fadePow: 0.9,
        color: i % 3 === 0 ? FURNACE_HOT : COLORS.orange,
        sway: 0.25,
      });
    }
    lastImpact.emberSpan = emberSpan;

    // 2e. W7.1-A velocity-aligned hot ember streaks: early fast fan whips cleanly past the smoke
    // crown at Battle Slip freeze time (t ~ 0.25–0.55 s) across open water and bridges.
    const outwardCount = secondary ? 0 : fireball ? GOLD_EMBER_COUNT : Math.round(GOLD_EMBER_COUNT * 0.4);
    const earlyCount = Math.ceil(outwardCount * 0.55);
    let outwardMinR = Infinity;
    let outwardMinLife = Infinity;
    for (let i = 0; i < outwardCount; i++) {
      // W8-B: golden-angle scatter + wide jitter → irregular arcing embers (never rigid starburst rays)
      const ang = i * 2.39996 + randRange(-0.7, 0.7);
      const r = randRange(GOLD_EMBER_R[0], GOLD_EMBER_R[1]) * mag;
      outwardMinR = Math.min(outwardMinR, r);
      const delay = i < earlyCount
        ? randRange(0.0, 0.14)
        : randRange(0.15, GOLD_EMBER_DELAY[1]);
      const life = GOLD_EMBER_LIFE * randRange(1.0, 1.08);
      outwardMinLife = Math.min(outwardMinLife, life);
      const r0 = 0.55 * mag;
      const spd = (r - r0) / (life * 0.42);
      spawnParticle(streaks, {
        x: base.x + Math.cos(ang) * r0,
        y: y + randRange(GOLD_EMBER_Y[0], GOLD_EMBER_Y[1]),
        z: base.z + Math.sin(ang) * r0,
        vx: Math.cos(ang) * spd + wind[0] * 0.2,
        vy: randRange(1.4, 3.9),
        vz: Math.sin(ang) * spd + wind[1] * 0.2,
        gravity: randRange(2.6, 4.0),
        drag: randRange(0.85, 1.05),
        delay,
        life,
        s0: 1,
        s1: 1,
        o0: 1.0,
        holdFrac: 0.48,
        fadePow: 1.1,
        color: i % 2 === 0 ? GOLD_EMBER_COLOR_ALT : GOLD_EMBER_COLOR,
        streak: true,
        streakW: STREAK_WIDTH,
        renderOrder: CORE_RENDER_ORDER + 2,
      });
    }
    lastImpact.outwardEmbers = outwardCount;
    lastImpact.outwardEmberMinR = outwardCount ? outwardMinR : 0;
    lastImpact.outwardEmberMinLife = outwardCount ? outwardMinLife : 0;

    // 3. W8-B: NO tan/mustard under-belly puffs — the jagged multi-tongue fire cores hand
    // directly to the dark directional-lit billowing soot crown and column below.
    lastImpact.bellyPuffs = BELLY_PUFF_COUNT;

    // 4. W8-B billowing charcoal-soot tower: opaque-hearted torn multi-lobe clouds (NW-lit texture)
    // rising straight out of the fire and leaning downriver (no pale translucent perimeter circles).
    const plumeCount = Math.max(PLUME_MIN_PUFFS, secondary ? 13 : isBarrage ? 20 : 14);
    const crownY = Math.max(y + 0.6, IMPACT_PLUME_HEIGHT * mag);
    for (let i = 0; i < plumeCount; i++) {
      const frac = i / Math.max(1, plumeCount - 1);
      const ang = i * 2.39996 + randRange(-0.25, 0.25);
      const rad = randRange(0.06, 0.3) * (1 - frac * 0.35) * mag;
      const targetY = y + 0.3 + (crownY - y - 0.3) * frac;
      const startY = y + 0.08 + (targetY - y - 0.08) * 0.3;
      const life = IMPACT_PLUME_LIFE * randRange(0.92, 1.06);
      const riseTime = life * PLUME_HOLD_FRAC * randRange(0.82, 0.96);
      const rise = Math.max(0.05, targetY - startY);
      const vy = (2 * rise) / riseTime;
      const gravity = (2 * rise) / (riseTime * riseTime);
      const crown = frac >= 0.8;
      const lean = 0.35 + 0.65 * frac; // upper puffs drift further → 18–25° downriver lean
      // W7.3: every plume puff is dark charcoal-ash soot (no pale mustard belly discs ringing the top)
      const isBelly = frac < 0.36;
      const isMid = frac >= 0.36 && frac < 0.62;
      const pColor = PLUME_COLOR;
      const pColorMid = PLUME_COLOR_MID;
      const pColorTo = PLUME_COLOR_TO;
      const pOpacity = PLUME_O0[0] + (PLUME_O0[1] - PLUME_O0[0]) * frac;
      const pOrder = isBelly ? CORE_RENDER_ORDER - 2 : isMid ? CORE_RENDER_ORDER - 1 : CORE_RENDER_ORDER + 1;
      spawnParticle(smokes, {
        x: base.x + Math.cos(ang) * rad,
        y: startY,
        z: base.z + Math.sin(ang) * rad,
        vx: Math.cos(ang) * randRange(0.06, 0.2) * mag,
        vy,
        vz: Math.sin(ang) * randRange(0.06, 0.2) * mag,
        wind: [wind[0] * lean * 0.92, wind[1] * lean * 0.92],
        gravity,
        riseTime,
        drag: 0.9,
        life,
        s0: randRange(PLUME_S0[0], PLUME_S0[1]) * mag,
        s1: Math.min(PLUME_PUFF_SIZE[1], Math.max(PLUME_PUFF_SIZE[0],
          PLUME_PUFF_SIZE[0] + (PLUME_PUFF_SIZE[1] - PLUME_PUFF_SIZE[0]) * (0.25 + 0.55 * frac + randRange(-0.2, 0.2)) * (crown ? 1.15 : 1.0)
        )) * mag,
        o0: pOpacity,
        holdFrac: PLUME_HOLD_FRAC,
        fadePow: PLUME_FADE_POW,
        color: pColor,
        colorMid: pColorMid,
        colorTo: pColorTo,
        aspect: [randRange(0.95, 1.22), randRange(0.84, 1.0), 1],
        billboard: true,
        roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
        rollSpeed: reducedMotion ? 0 : randRange(-SMOKE_ROLL_SPEED, SMOKE_ROLL_SPEED),
        sway: 0.12,
        renderOrder: pOrder,
      });
    }

    // 5. W8-B crisp tumbling irregular dark-earth clods thrown on high organic arcs past the smoke
    for (let i = 0; i < IMPACT_CLOD_COUNT; i++) {
      const ang = i * 2.39996 + randRange(-0.55, 0.55);
      const spd = randRange(0.8, 2.1) * mag;
      const big = i % 3 === 0;
      spawnParticle(debris, {
        x: base.x + Math.cos(ang) * 0.1,
        y: y + 0.14,
        z: base.z + Math.sin(ang) * 0.1,
        vx: Math.cos(ang) * spd,
        vy: randRange(4.2, 6.2) * (secondary ? 0.85 : 1),
        vz: Math.sin(ang) * spd,
        gravity: 9.8,
        drag: 0.2,
        life: randRange(1.25, 1.65),
        s0: randRange(big ? 0.14 : 0.08, big ? 0.19 : 0.13) * mag,
        s1: 0.07,
        o0: 1.0,
        fadePow: 1.6,
        color: CLOD_COLORS[i % CLOD_COLORS.length],
        // irregular lumpy clod proportions (never identical cubes)
        aspect: [randRange(0.75, 1.3), randRange(0.55, 0.95), randRange(0.7, 1.2)],
        rx: randRange(-Math.PI, Math.PI),
        ry: randRange(-Math.PI, Math.PI),
        rotSpeedX: randRange(-10, 10),
        rotSpeedY: randRange(-9, 9),
        rotSpeedZ: randRange(-8, 8),
        bounce: true,
        restitution: 0.22,
        floorY: 0.035,
      });
    }
    const chunkCount = secondary ? 4 : 8;
    for (let i = 0; i < chunkCount; i++) {
      const ang = (i / chunkCount) * Math.PI * 2 + randRange(-0.24, 0.24);
      const spd = randRange(1.35, 3.2) * mag;
      const col = i % 3 === 0 ? COLORS.dust : i % 3 === 1 ? COLORS.brick : COLORS.mud;
      spawnParticle(debris, {
        x: base.x + Math.cos(ang) * 0.12,
        y: y + 0.14,
        z: base.z + Math.sin(ang) * 0.12,
        vx: Math.cos(ang) * spd,
        vy: randRange(2.3, 4.2) * mag,
        vz: Math.sin(ang) * spd,
        gravity: randRange(8.0, 9.8),
        drag: 0.35,
        life: randRange(0.95, 1.45),
        s0: randRange(0.09, 0.15) * mag,
        s1: 0.05,
        o0: 1.0,
        fadePow: 1.2,
        color: col,
        rotSpeedX: randRange(-11, 11),
        rotSpeedY: randRange(-11, 11),
        rotSpeedZ: randRange(-9, 9),
        bounce: true,
        restitution: randRange(0.32, 0.46),
        floorY: 0.035,
      });
    }

    // Shrapnel sparks (keyed fireball only — secondaries never restart the flash)
    if (fireball) {
      const sparkCount = isBarrage ? 12 : 8;
      for (let i = 0; i < sparkCount; i++) {
        const ang = rand() * Math.PI * 2;
        const spd = randRange(1.4, 3.4) * mag;
        spawnParticle(sparks, {
          x: base.x,
          y: y + 0.16,
          z: base.z,
          vx: Math.cos(ang) * spd,
          vy: randRange(1.5, 3.1) * mag,
          vz: Math.sin(ang) * spd,
          gravity: 5.8,
          life: randRange(0.4, 0.75),
          s0: randRange(0.06, 0.1),
          s1: 0.012,
          o0: 1.0,
          color: i % 2 === 0 ? COLORS.flashCore : COLORS.orange,
          // W8-B irregular glowing ember shards (never uniform diamonds)
          aspect: [randRange(0.55, 1.2), randRange(0.4, 0.9), randRange(0.6, 1.35)],
          rotSpeedX: randRange(-8, 8),
          rotSpeedY: randRange(-8, 8),
          bounce: true,
          restitution: 0.4,
          floorY: 0.02,
        });
      }
    }
    lastImpact.rings = ringCount;
    lastImpact.plumePuffs = plumeCount;
    lastImpact.secondary = secondary;
    lastImpact.wind = wind.slice();
  }

  /** Earth-only secondary throw for trailing shells (no flash, no plume). */
  function spawnEarthThrow(pos, mag = 0.6) {
    if (disposed) return;
    const base = toVec3(pos);
    for (let i = 0; i < 3; i++) {
      const ang = rand() * Math.PI * 2;
      spawnParticle(debris, {
        x: base.x,
        y: Math.max(0.16, base.y) + 0.1,
        z: base.z,
        vx: Math.cos(ang) * randRange(0.6, 1.4) * mag,
        vy: randRange(3.2, 4.6) * mag,
        vz: Math.sin(ang) * randRange(0.6, 1.4) * mag,
        gravity: 9.8,
        life: randRange(0.9, 1.2),
        s0: randRange(0.08, 0.12),
        s1: 0.05,
        o0: 1.0,
        color: 0x2a2018,
        rotSpeedX: randRange(-9, 9),
        rotSpeedZ: randRange(-9, 9),
        bounce: true,
        restitution: 0.25,
        floorY: 0.035,
      });
    }
    // W8.1-A crisp dark-ash woodcut earth cloud (smokeTex), never a pale beige/tan puff
    spawnParticle(smokes, {
      x: base.x,
      y: Math.max(0.16, base.y) + 0.1,
      z: base.z,
      vy: 0.5,
      drag: 1.2,
      life: 0.9,
      s0: 0.18,
      s1: Math.min(ASH_DUST_S1_MAX, 0.55 * mag),
      o0: randRange(ASH_DUST_O0[0], ASH_DUST_O0[1]),
      holdFrac: 0.3,
      fadePow: 1.8,
      color: ASH_DUST_COLOR,
      colorTo: ASH_DUST_COLOR_TO,
      aspect: [1.1, 0.7, 1],
      billboard: true,
      roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
      rollSpeed: 0,
    });
    lastEarthThrow.pool = 'smokes';
    lastEarthThrow.count = (lastEarthThrow.count || 0) + 1;
  }

  /**
   * 4–5 staggered Krupp howitzer shells arcing high across the Danube (~0.36–0.44s flight)
   * with glowing incandescent warheads, thick charcoal+amber smoke trail beads, muzzle flash
   * bursts on the firing bank, invoking onFirstImpact(impactPos) once on first detonation.
   */
  function spawnArtillerySalvo(fromPos, toPos, onFirstImpact = null, opts = {}) {
    if (disposed) return;
    const from = toVec3(fromPos);
    const to = toVec3(toPos);
    const count = Math.max(4, Math.min(5, Math.round(Number(opts.count) || 5)));
    const stagger = Number.isFinite(opts.stagger) ? Math.max(0.03, opts.stagger) : 0.062;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const horizDist = Math.hypot(dx, dz) || 1;
    const dirX = dx / horizDist;
    const dirZ = dz / horizDist;
    const perpX = -dirZ;
    const perpZ = dirX;

    const salvoState = { firstFired: false };

    for (let i = 0; i < count; i++) {
      const spreadSide = (i - (count - 1) * 0.5) * 0.24;
      const spreadLen = randRange(-0.22, 0.22);
      const start = new THREE.Vector3(
        from.x + perpX * spreadSide * 0.55,
        Math.max(0.24, from.y + 0.12),
        from.z + perpZ * spreadSide * 0.55
      );
      const end = new THREE.Vector3(
        to.x + perpX * spreadSide + dirX * spreadLen,
        Math.max(0.16, to.y),
        to.z + perpZ * spreadSide + dirZ * spreadLen
      );
      const flightDur = randRange(0.36, 0.44);
      const apex = Math.max(2.9, Math.min(4.9, 2.5 + horizDist * 0.22 + randRange(-0.2, 0.45)));
      const shellObj = acquireShell();
      shellObj.root.visible = false;

      activeShells.push({
        shellObj,
        start,
        end,
        dirX,
        dirZ,
        delay: i * stagger,
        age: 0,
        duration: flightDur,
        apex,
        launched: false,
        trailAcc: 0,
        isFirstCandidate: i === 0,
        salvoState,
        onFirstImpact,
      });
    }
  }

  /**
   * Preserved Wave 3 export — delegates directly to full high-impact artillery detonation.
   */
  function spawnArtillery(pos) {
    spawnImpact(pos, true);
  }

  /**
   * 10 amber-white kinetic tracer streaks + 7 rifle-volley muzzle crackles + low drifting gunsmoke toward the target.
   */
  function spawnVolley(fromPos, toPos) {
    if (disposed) return;
    const from = toVec3(fromPos);
    const to = toVec3(toPos);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const perpX = -dirZ;
    const perpZ = dirX;
    const shots = 7;

    // 10 bright amber-white kinetic rifle tracer streaks flashing attacker -> defender
    const tracerYaw = Math.atan2(dirX, dirZ);
    for (let i = 0; i < VOLLEY_STREAK_COUNT; i++) {
      const lateral = (i / (VOLLEY_STREAK_COUNT - 1) - 0.5) * 1.1 + randRange(-0.06, 0.06);
      const sx = from.x + dirX * 0.45 + perpX * lateral;
      const sz = from.z + dirZ * 0.45 + perpZ * lateral;
      const sy = Math.max(0.24, from.y + 0.2 + randRange(-0.03, 0.05));
      const ty = Math.max(0.2, to.y + 0.16 + randRange(-0.04, 0.04));
      const lead = randRange(0.0, 0.35); // staggered along the line (no delayed callbacks)
      const travel = Math.max(0.2, dist - 0.8);
      const life = randRange(0.16, 0.24);
      const spd = travel / life;
      spawnParticle(tracers, {
        x: sx + dirX * travel * lead * 0.3,
        y: sy,
        z: sz + dirZ * travel * lead * 0.3,
        vx: dirX * spd + perpX * randRange(-0.25, 0.25),
        vy: (ty - sy) / life,
        vz: dirZ * spd + perpZ * randRange(-0.25, 0.25),
        life,
        s0: randRange(0.5, 0.7),
        s1: randRange(0.32, 0.45),
        o0: 1.0,
        fadePow: 0.7,
        ry: tracerYaw,
        color: i % 3 === 0 ? COLORS.flashCore : i % 3 === 1 ? 0xffd27a : COLORS.amberGlow,
      });
    }

    for (let i = 0; i < shots; i++) {
      const lateral = (i / (shots - 1) - 0.5) * 1.15 + randRange(-0.08, 0.08);
      const mx = from.x + dirX * 0.42 + perpX * lateral;
      const my = Math.max(0.26, from.y + 0.18 + randRange(-0.04, 0.06));
      const mz = from.z + dirZ * 0.42 + perpZ * lateral;

      // Crisp incandescent rifle muzzle crackle
      spawnParticle(puffs, {
        x: mx,
        y: my,
        z: mz,
        vx: dirX * 0.55,
        vy: 0.06,
        vz: dirZ * 0.55,
        drag: 3.0,
        life: randRange(0.11, 0.17),
        s0: randRange(0.085, 0.13),
        s1: randRange(0.22, 0.3),
        o0: 0.82,
        fadePow: 1.8,
        color: i % 2 === 0 ? COLORS.flashCore : COLORS.steam,
      });

      // Hot spark streak darting toward target
      spawnParticle(sparks, {
        x: mx + dirX * 0.08,
        y: my,
        z: mz + dirZ * 0.08,
        vx: dirX * randRange(3.2, 5.2) + perpX * randRange(-0.45, 0.45),
        vy: randRange(0.08, 0.36),
        vz: dirZ * randRange(3.2, 5.2) + perpZ * randRange(-0.45, 0.45),
        gravity: 1.2,
        life: randRange(0.16, 0.26),
        s0: randRange(0.04, 0.065),
        s1: 0.01,
        o0: 0.96,
        color: i % 3 === 0 ? COLORS.flashCore : COLORS.orange,
        rotSpeedX: randRange(-10, 10),
        rotSpeedY: randRange(-10, 10),
      });

      // Low drifting black-powder gunsmoke curling across the line
      spawnParticle(puffs, {
        x: mx + dirX * 0.15,
        y: my + 0.02,
        z: mz + dirZ * 0.15,
        vx: dirX * randRange(0.55, 1.15) + perpX * randRange(-0.18, 0.18),
        vy: randRange(0.18, 0.36),
        vz: dirZ * randRange(0.55, 1.15) + perpZ * randRange(-0.18, 0.18),
        drag: 1.35,
        life: randRange(0.95, 1.45),
        s0: randRange(0.11, 0.16),
        s1: randRange(0.38, 0.56) * STEAM_S1_MUL,
        o0: Math.min(VOLLEY_SMOKE_O0_MAX, randRange(0.34, 0.44)),
        fadePow: 1.18,
        color: i % 3 === 0 ? COLORS.smokeMid : 0x9a948b, // W8.1-A cool powder-grey, not pale cream
        sway: 0.16,
      });
    }
  }

  /**
   * Metallic bayonet clash spark fan + tight dust ring.
   */
  function spawnClash(pos) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.22, base.y);

    // Tight ground dust kick-up ring
    spawnParticle(rings, {
      x: base.x,
      y: 0.1,
      z: base.z,
      life: 0.46,
      s0: 0.18,
      s1: 1.26,
      o0: 0.46,
      fadePow: 1.35,
      color: LAND_DUST_RING_COLOR,
    });

    // Steel clash glint flash
    spawnParticle(puffs, {
      x: base.x,
      y: y + 0.18,
      z: base.z,
      life: 0.15,
      s0: 0.14,
      s1: 0.46,
      o0: 0.98,
      fadePow: 1.9,
      color: COLORS.steelSpark,
    });

    // High-angle steel & brass spark fan
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + randRange(-0.18, 0.18);
      const spd = randRange(1.4, 3.1);
      spawnParticle(sparks, {
        x: base.x,
        y: y + 0.16,
        z: base.z,
        vx: Math.cos(ang) * spd,
        vy: randRange(1.4, 2.9),
        vz: Math.sin(ang) * spd,
        gravity: 6.4,
        life: randRange(0.28, 0.56),
        s0: randRange(0.048, 0.082),
        s1: 0.01,
        o0: 1.0,
        color: i % 3 === 0 ? COLORS.steelSpark : i % 3 === 1 ? COLORS.flashCore : COLORS.brass,
        rotSpeedX: randRange(-10, 10),
        rotSpeedY: randRange(-10, 10),
        bounce: true,
        restitution: 0.35,
        floorY: 0.02,
      });
    }

    // Boot-scuffed dust clouds
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + randRange(-0.25, 0.25);
      const spd = randRange(0.45, 0.95);
      // W8.1-A gritty dark-ash scuff (smokeTex), not pale beige puffs drifting over the river
      spawnParticle(smokes, {
        x: base.x + Math.cos(ang) * 0.16,
        y: 0.12,
        z: base.z + Math.sin(ang) * 0.16,
        vx: Math.cos(ang) * spd,
        vy: randRange(0.24, 0.52),
        vz: Math.sin(ang) * spd,
        drag: 1.85,
        life: randRange(0.48, 0.8),
        s0: randRange(0.1, 0.15),
        s1: randRange(0.28, 0.44),
        o0: randRange(ASH_DUST_O0[0], ASH_DUST_O0[1]) * 0.85,
        color: ASH_DUST_COLOR,
        colorTo: ASH_DUST_COLOR_TO,
        billboard: true,
        roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
        rollSpeed: 0,
      });
    }
  }

  /**
   * Violent molten amber-white iron-wrench sparks when a supply line severs.
   */
  function spawnRailSnap(pos) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.16, base.y);

    spawnParticle(rings, {
      x: base.x,
      y: 0.12,
      z: base.z,
      life: 0.54,
      s0: 0.2,
      s1: 1.65,
      o0: 0.92,
      fadePow: 1.32,
      color: COLORS.amberGlow,
    });
    spawnParticle(rings, {
      x: base.x,
      y: 0.14,
      z: base.z,
      life: 0.68,
      s0: 0.24,
      s1: 1.95,
      o0: 0.72,
      fadePow: 1.18,
      color: COLORS.vermilion,
    });

    // Molten white-amber spark shower with ground bounce
    for (let i = 0; i < 20; i++) {
      const ang = rand() * Math.PI * 2;
      const spd = randRange(1.3, 3.5);
      spawnParticle(sparks, {
        x: base.x + randRange(-0.1, 0.1),
        y: y + 0.08,
        z: base.z + randRange(-0.1, 0.1),
        vx: Math.cos(ang) * spd,
        vy: randRange(1.7, 3.6),
        vz: Math.sin(ang) * spd,
        gravity: 7.4,
        life: randRange(0.46, 0.88),
        s0: randRange(0.055, 0.095),
        s1: 0.012,
        o0: 1.0,
        color: i % 3 === 0 ? COLORS.flashCore : i % 3 === 1 ? COLORS.amberGlow : COLORS.orange,
        rotSpeedX: randRange(-12, 12),
        rotSpeedY: randRange(-12, 12),
        bounce: true,
        restitution: 0.44,
        floorY: 0.025,
      });
    }

    // Dark iron-soot snap puffs
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      spawnParticle(puffs, {
        x: base.x + Math.cos(ang) * 0.14,
        y: y + 0.06,
        z: base.z + Math.sin(ang) * 0.14,
        vx: Math.cos(ang) * 0.35,
        vy: randRange(0.45, 0.85),
        vz: Math.sin(ang) * 0.35,
        drag: 1.3,
        life: randRange(0.7, 1.1),
        s0: 0.12,
        s1: 0.4,
        o0: 0.74,
        color: COLORS.charcoal,
      });
    }
  }

  /**
   * Radiant golden hearth rays when a capital lamp lights vs dark glass/ash
   * extinguish puff when a lamp goes dark.
   */
  function spawnLampBurst(pos, lit = true) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.32, base.y);

    if (lit) {
      // W5-A: crisp vertical warm chimney/window ember pulse — no flat concentric "sonar" rings
      spawnParticle(flashes, {
        x: base.x,
        y: y + 0.5,
        z: base.z,
        vy: 0.6,
        life: 0.5,
        s0: 0.16,
        s1: 0.42,
        o0: 0.8,
        fadePow: 1.6,
        color: COLORS.amberGlow,
        aspect: [0.55, 1.6, 0.55],
      });
      for (let i = 0; i < 10; i++) {
        spawnParticle(sparks, {
          x: base.x + randRange(-0.12, 0.12),
          y: y + 0.3 + randRange(0, 0.2),
          z: base.z + randRange(-0.12, 0.12),
          vx: randRange(-0.05, 0.05),
          vy: randRange(1.3, 2.1),
          vz: randRange(-0.05, 0.05),
          life: randRange(0.7, 1.05),
          s0: randRange(0.05, 0.08),
          s1: 0.012,
          o0: 0.98,
          fadePow: 1.2,
          color: i % 2 === 0 ? COLORS.goldBright : COLORS.amberGlow,
          rotSpeedY: randRange(-3, 3),
          sway: 0.05,
        });
      }
      return;
    }

    // W8-B Buda goes hungry: a poignant curl of cold grey chimney smoke drifting up and away from
    // the dead hearth, while dark ash flakes flutter down — the player watches the city darken.
    const curlDir = battleWind.active ? Math.atan2(battleWind.z, battleWind.x) : Math.atan2(DEFAULT_DOWNSTREAM[1], DEFAULT_DOWNSTREAM[0]);
    for (let i = 0; i < HUNGRY_SMOKE_PUFFS; i++) {
      const f = i / Math.max(1, HUNGRY_SMOKE_PUFFS - 1);
      // helical curl: each later puff starts a little higher and swings around the rising axis
      const helix = f * Math.PI * 2.2 + randRange(-0.25, 0.25);
      const curlR = 0.05 + 0.12 * f;
      spawnParticle(puffs, {
        x: base.x + Math.cos(helix) * curlR,
        y: y + 0.42 + f * 0.25,
        z: base.z + Math.sin(helix) * curlR,
        vx: Math.cos(curlDir) * (0.12 + 0.22 * f) + Math.cos(helix + Math.PI / 2) * 0.08,
        vy: randRange(0.34, 0.5),
        vz: Math.sin(curlDir) * (0.12 + 0.22 * f) + Math.sin(helix + Math.PI / 2) * 0.08,
        drag: 0.35,
        delay: f * 1.1,
        life: randRange(1.9, 2.5),
        s0: randRange(0.1, 0.14),
        s1: randRange(0.38, 0.52) * (0.8 + 0.4 * f),
        o0: 0.62 - 0.18 * f,
        holdFrac: 0.3,
        fadePow: 1.5,
        color: HUNGRY_SMOKE_COLOR,
        colorTo: HUNGRY_SMOKE_TO,
        aspect: [randRange(0.9, 1.15), randRange(0.85, 1.05), 1],
        sway: 0.22,
      });
    }
    for (let i = 0; i < HUNGRY_ASH_FLAKES; i++) {
      const ang = i * 2.39996 + randRange(-0.4, 0.4);
      const rad = randRange(0.08, 0.5);
      spawnParticle(debris, {
        x: base.x + Math.cos(ang) * rad,
        y: y + randRange(0.75, 1.25),
        z: base.z + Math.sin(ang) * rad,
        vx: Math.cos(curlDir) * randRange(0.05, 0.18),
        vy: randRange(0.05, 0.25),
        vz: Math.sin(curlDir) * randRange(0.05, 0.18),
        gravity: randRange(0.55, 0.9),
        drag: 1.1,
        delay: randRange(0.2, 1.4),
        life: randRange(1.7, 2.4),
        s0: randRange(0.035, 0.055),
        s1: randRange(0.025, 0.04),
        o0: 0.92,
        fadePow: 1.2,
        color: HUNGRY_ASH_COLOR,
        aspect: [1, 0.12, randRange(0.6, 0.9)], // thin flat fluttering flakes
        rx: randRange(-Math.PI, Math.PI),
        rotSpeedX: randRange(-4.5, 4.5),
        rotSpeedY: randRange(-2, 2),
        rotSpeedZ: randRange(-4, 4),
        sway: 0.4,
        bounce: true,
        restitution: 0.05,
        floorY: 0.03,
      });
    }
    // Dark glass / ash extinguish puff (no flat ring)
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + randRange(-0.2, 0.2);
      const rad = randRange(0.12, 0.72);
      spawnParticle(puffs, {
        x: base.x + Math.cos(ang) * rad,
        y: y + randRange(0.15, 0.55),
        z: base.z + Math.sin(ang) * rad,
        vx: Math.cos(ang) * 0.18,
        vy: randRange(0.32, 0.68),
        vz: Math.sin(ang) * 0.18,
        drag: 0.9,
        life: randRange(0.92, 1.48),
        s0: randRange(0.14, 0.22),
        s1: randRange(0.46, 0.72),
        o0: 0.78,
        fadePow: 1.15,
        color: i % 2 === 0 ? COLORS.charcoal : COLORS.ash,
        sway: 0.14,
      });
    }
    for (let i = 0; i < 8; i++) {
      const ang = rand() * Math.PI * 2;
      spawnParticle(sparks, {
        x: base.x + Math.cos(ang) * 0.4,
        y: y + randRange(0.3, 0.75),
        z: base.z + Math.sin(ang) * 0.4,
        vx: Math.cos(ang) * randRange(0.2, 0.65),
        vy: randRange(0.1, 0.5),
        vz: Math.sin(ang) * randRange(0.2, 0.65),
        gravity: 3.2,
        life: randRange(0.45, 0.78),
        s0: randRange(0.045, 0.075),
        s1: 0.01,
        o0: 0.82,
        color: i % 3 === 0 ? COLORS.crimson : COLORS.coldGlass,
        rotSpeedX: randRange(-6, 6),
        rotSpeedY: randRange(-6, 6),
        bounce: true,
        restitution: 0.25,
        floorY: 0.02,
      });
    }
  }

  /**
   * Glowing orange furnace/munitions cinders for Assault trains & active works.
   */
  function spawnEmbers(pos, count = 12) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.22, base.y);
    const n = Math.max(1, Math.min(40, Math.round(Number(count) || 12)));
    for (let i = 0; i < n; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = randRange(0.05, 0.46);
      spawnParticle(sparks, {
        x: base.x + Math.cos(ang) * rad,
        y: y + randRange(0.0, 0.26),
        z: base.z + Math.sin(ang) * rad,
        vx: randRange(-0.22, 0.32),
        vy: randRange(0.75, 1.65),
        vz: randRange(-0.22, 0.22),
        drag: 0.55,
        life: randRange(0.72, 1.38),
        s0: randRange(0.048, 0.088),
        s1: 0.01,
        o0: randRange(0.88, 1.0),
        fadePow: 1.24,
        color: i % 4 === 0 ? COLORS.flashCore : i % 3 === 0 ? COLORS.vermilion : i % 2 === 0 ? COLORS.orange : COLORS.amberGlow,
        rotSpeedX: randRange(-5, 5),
        rotSpeedY: randRange(-5, 5),
        sway: 0.36,
      });
    }
  }

  /**
   * Brass construction rings + light dust & rising rivet sparks.
   */
  function spawnBuild(pos) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.1, base.y);

    spawnParticle(rings, {
      x: base.x,
      y,
      z: base.z,
      life: 0.68,
      s0: 0.24,
      s1: 1.48,
      o0: 0.88,
      color: COLORS.brass,
    });

    spawnParticle(rings, {
      x: base.x,
      y: y + 0.025,
      z: base.z,
      life: 0.5,
      s0: 0.16,
      s1: 0.98,
      o0: 0.68,
      color: COLORS.wheat,
    });

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + randRange(-0.2, 0.2);
      const spd = randRange(0.32, 0.72);
      spawnParticle(puffs, {
        x: base.x + Math.cos(ang) * 0.18,
        y: y + 0.04,
        z: base.z + Math.sin(ang) * 0.18,
        vx: Math.cos(ang) * spd,
        vy: randRange(0.28, 0.58),
        vz: Math.sin(ang) * spd,
        drag: 1.75,
        life: randRange(0.62, 0.98),
        s0: randRange(0.08, 0.12),
        s1: randRange(0.24, 0.34),
        o0: 0.5,
        color: COLORS.dust,
      });
    }

    for (let i = 0; i < 10; i++) {
      const ang = rand() * Math.PI * 2;
      const spd = randRange(0.55, 1.4);
      spawnParticle(sparks, {
        x: base.x,
        y: y + 0.1,
        z: base.z,
        vx: Math.cos(ang) * spd,
        vy: randRange(0.9, 1.8),
        vz: Math.sin(ang) * spd,
        gravity: 3.4,
        life: randRange(0.45, 0.78),
        s0: randRange(0.042, 0.068),
        s1: 0.01,
        o0: 0.95,
        color: i % 2 === 0 ? COLORS.goldBright : COLORS.brass,
        rotSpeedX: randRange(-5, 5),
        rotSpeedY: randRange(-5, 5),
      });
    }
  }

  /**
   * Warm amber bread glow: rising golden rings, soft hearth halo, and warm drifting sparks.
   */
  function spawnBreadGlow(pos) {
    if (disposed) return;
    const base = toVec3(pos);
    const y = Math.max(0.18, base.y);

    // W5-A: warm vertical window/chimney glow column instead of concentric rings
    spawnParticle(flashes, {
      x: base.x,
      y: y + 0.42,
      z: base.z,
      vy: 0.45,
      life: 0.85,
      s0: 0.18,
      s1: 0.48,
      o0: 0.7,
      fadePow: 1.5,
      color: COLORS.amberGlow,
      aspect: [0.6, 1.5, 0.6],
    });

    spawnParticle(puffs, {
      x: base.x,
      y: y + 0.16,
      z: base.z,
      vy: 0.34,
      life: 1.18,
      s0: 0.32,
      s1: 1.05,
      o0: 0.34,
      fadePow: 1.22,
      color: COLORS.amberGlow,
    });

    for (let i = 0; i < 14; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = randRange(0.06, 0.32);
      spawnParticle(sparks, {
        x: base.x + Math.cos(ang) * rad,
        y: y + randRange(0.0, 0.48),
        z: base.z + Math.sin(ang) * rad,
        vx: randRange(-0.14, 0.14),
        vy: randRange(0.58, 1.26),
        vz: randRange(-0.14, 0.14),
        life: randRange(1.08, 1.76),
        s0: randRange(0.062, 0.105),
        s1: 0.015,
        o0: randRange(0.84, 1.0),
        fadePow: 1.14,
        color: i % 3 === 0 ? COLORS.goldBright : i % 3 === 1 ? COLORS.wheat : COLORS.amberGlow,
        rotSpeedX: randRange(-2.5, 2.5),
        rotSpeedY: randRange(-3, 3),
        sway: 0.22,
      });
    }
  }

  // W10: Ambient Danube Valley Atmosphere — zero per-frame allocations, strictly honors setReducedMotion(true).
  // Kept low beneath elevated badges (y <= 4.1) and clear of central text/bridges so readability stays razor-sharp.
  const MAX_SNOW = 160;
  const SNOW_HALF_W = 16.8;
  const SNOW_HALF_H = 10.0;
  const SNOW_CEIL_Y = 4.1;
  const MAX_MOTES = 64;
  const MAX_WISPS = 28;

  // Pure-Node soft feathered speck texture (zero hard polygon edges on winter flurries & golden dusk motes)
  const speckTex = (() => {
    const size = 32;
    const data = new Uint8Array(size * size * 4);
    const half = (size - 1) / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const r = Math.min(1, Math.hypot(x - half, y - half) / half);
        const a = Math.pow(Math.max(0, 1 - r), 1.9);
        const idx = (y * size + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(a * 255);
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  })();

  // W12-HeroVFX: feathered glowing coal-cinder & fine-spark pool (speckTex billboards, zero polygon edges)
  const cinders = makePool(fireGeo, 160, {
    map: speckTex, additive: true, toneMapped: false, doubleSide: true,
    defaultBillboard: true, scaleMul: 0.95, name: 'cinders',
  });

  // W12-HeroVFX: preallocated scratch state for zero-allocation hero VFX spawning
  const _heroPosA = new THREE.Vector3();
  const _heroPosB = new THREE.Vector3();
  const _heroCfg = {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    gravity: 0, drag: 0,
    life: 0.5, delay: 0, holdFrac: 0, riseTime: 0,
    s0: 0.1, s1: 0.2, o0: 0.8, fadePow: 1.4,
    color: 0xffffff, colorMid: null, colorTo: null, endColor: null,
    rampByAge: false, hot: 0, selfLit: null,
    emissive: null, emissiveIntensity: 0, emissiveFade: 0,
    rotSpeedX: 0, rotSpeedY: 0, rotSpeedZ: 0,
    rx: 0, ry: 0, rz: 0, quaternion: null,
    sway: 0, bounce: false, restitution: 0.36, floorY: 0.02,
    aspect: null, ax: 1, ay: 1, az: 1, wind: null, wx: 0, wz: 0,
    billboard: false, roll: undefined, rollSpeed: undefined,
    streak: false, streakW: STREAK_WIDTH, streakLenMul: 1,
    renderOrder: 0, depthTest: true, tag: null, heroVfx: true,
  };

  function resetHeroCfg() {
    _heroCfg.x = 0; _heroCfg.y = 0; _heroCfg.z = 0;
    _heroCfg.vx = 0; _heroCfg.vy = 0; _heroCfg.vz = 0;
    _heroCfg.gravity = 0; _heroCfg.drag = 0;
    _heroCfg.life = 0.5; _heroCfg.delay = 0; _heroCfg.holdFrac = 0; _heroCfg.riseTime = 0;
    _heroCfg.s0 = 0.1; _heroCfg.s1 = 0.2; _heroCfg.o0 = 0.8; _heroCfg.fadePow = 1.4;
    _heroCfg.color = 0xffffff; _heroCfg.colorMid = null; _heroCfg.colorTo = null; _heroCfg.endColor = null;
    _heroCfg.rampByAge = false; _heroCfg.hot = 0; _heroCfg.selfLit = null;
    _heroCfg.emissive = null; _heroCfg.emissiveIntensity = 0; _heroCfg.emissiveFade = 0;
    _heroCfg.rotSpeedX = 0; _heroCfg.rotSpeedY = 0; _heroCfg.rotSpeedZ = 0;
    _heroCfg.rx = 0; _heroCfg.ry = 0; _heroCfg.rz = 0; _heroCfg.quaternion = null;
    _heroCfg.sway = 0; _heroCfg.bounce = false; _heroCfg.restitution = 0.36; _heroCfg.floorY = 0.02;
    _heroCfg.aspect = null; _heroCfg.ax = 1; _heroCfg.ay = 1; _heroCfg.az = 1;
    _heroCfg.wind = null; _heroCfg.wx = 0; _heroCfg.wz = 0;
    _heroCfg.billboard = false; _heroCfg.roll = undefined; _heroCfg.rollSpeed = undefined;
    _heroCfg.streak = false; _heroCfg.streakW = STREAK_WIDTH; _heroCfg.streakLenMul = 1;
    _heroCfg.renderOrder = 0; _heroCfg.depthTest = true; _heroCfg.tag = 'heroVfx'; _heroCfg.heroVfx = true;
    return _heroCfg;
  }

  /**
   * W12-HeroVFX #1: Heavy rolling charcoal coal-smoke trail billowing backward along -heading
   * and drifting upward from the locomotive stack, paired with fine glowing amber-orange coal
   * cinders lifting out of the stack lip (subtle warm firebox under-glow when assault === true).
   */
  function spawnLocoTrail(pos, heading = 0, opts = null) {
    if (disposed || reducedMotion) return;
    readPos(pos, _heroPosA, 0.16);
    const h = Number.isFinite(heading) ? heading : 0;
    const rawInten = opts && typeof opts === 'object' && Number.isFinite(opts.intensity) ? opts.intensity : 1;
    const inten = Math.max(0.25, Math.min(2.2, rawInten));
    const assault = Boolean(opts && typeof opts === 'object' && opts.assault);

    // Heading = atan2(-dz, dx) -> forward = (cos h, -sin h), lateral = ±(sin h, cos h)
    const fwdX = Math.cos(h);
    const fwdZ = -Math.sin(h);
    const latX = Math.sin(h);
    const latZ = Math.cos(h);

    const stackX = _heroPosA.x + fwdX * 0.28;
    const stackY = _heroPosA.y < 0.55 ? _heroPosA.y + 0.66 : _heroPosA.y + 0.05;
    const stackZ = _heroPosA.z + fwdZ * 0.28;

    // 1. Thick NW-lit billowing charcoal coal-smoke puffs trailing along -heading (smokeTex, zero soap bubbles)
    // W12.1: ~30% larger scale & higher contrast so crisp silver-warm NW rim punches off dark charcoal soot
    const puffCount = Math.max(2, Math.min(7, Math.round((assault ? 3.8 : 2.6) * inten)));
    for (let i = 0; i < puffCount; i++) {
      const c = resetHeroCfg();
      const backStep = i * 0.095;
      const trailSpd = randRange(0.54, 1.08) * (0.85 + 0.18 * inten);
      const latDrift = randRange(-0.15, 0.15);
      c.x = stackX - fwdX * backStep + latX * randRange(-0.045, 0.045);
      c.y = stackY + i * 0.042 + randRange(0.0, 0.045);
      c.z = stackZ - fwdZ * backStep + latZ * randRange(-0.045, 0.045);
      c.vx = -fwdX * trailSpd + latX * latDrift;
      c.vy = randRange(0.48, 0.88) * (0.88 + 0.14 * inten);
      c.vz = -fwdZ * trailSpd + latZ * latDrift;
      c.drag = 1.12;
      c.life = randRange(1.38, 2.05);
      c.delay = i * 0.026;
      c.s0 = randRange(0.145, 0.21) * (0.86 + 0.18 * inten);
      c.s1 = randRange(0.47, 0.73) * (0.86 + 0.20 * inten);
      c.o0 = Math.min(0.94, randRange(0.74, 0.90) * (0.90 + 0.14 * inten));
      c.holdFrac = 0.30;
      c.fadePow = 1.60;
      if (assault && i === 0) {
        // Subtle warm firebox under-glow kissing the lowest soot lobe (zero flat yellow circles)
        c.color = 0x6f4d3b;
        c.colorMid = 0x564b44;
        c.colorTo = 0x3b3430;
      } else {
        // Rich charcoal-silver tint lets smokeTex's baked NW rim gleam warm-silver against dark charcoal folds
        c.color = i % 2 === 0 ? 0x645c54 : 0x524b45;
        c.colorTo = 0x423c37;
      }
      c.ax = randRange(0.96, 1.20);
      c.ay = randRange(0.86, 1.05);
      c.az = 1;
      c.billboard = true;
      c.roll = randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER);
      c.rollSpeed = randRange(-SMOKE_ROLL_SPEED, SMOKE_ROLL_SPEED);
      c.sway = 0.15;
      c.renderOrder = 24;
      c.tag = 'locoTrail';
      spawnParticle(smokes, c);
    }

    // Subtle warm firebox under-glow halo tucked into the stack throat on assault locomotives (compact, never a yellow disc)
    if (assault) {
      const g = resetHeroCfg();
      g.x = stackX - fwdX * 0.04;
      g.y = stackY + 0.03;
      g.z = stackZ - fwdZ * 0.04;
      g.vx = -fwdX * 0.32;
      g.vy = 0.34;
      g.vz = -fwdZ * 0.32;
      g.drag = 2.0;
      g.life = 0.32;
      g.s0 = 0.12 * (0.85 + 0.15 * inten);
      g.s1 = 0.22 * (0.85 + 0.15 * inten);
      g.o0 = 0.26;
      g.fadePow = 1.75;
      g.color = 0xe86c22;
      g.colorTo = 0x9c3210;
      g.renderOrder = 23;
      g.tag = 'locoTrailGlow';
      spawnParticle(flashes, g);
    }

    // 2. Fine glowing amber-orange coal cinders lifting cleanly out of the stack lip
    const cinderCount = Math.max(3, Math.min(12, Math.round((assault ? 7 : 4) * inten)));
    for (let i = 0; i < cinderCount; i++) {
      const c = resetHeroCfg();
      const backSpd = randRange(0.62, 1.42) * (0.85 + 0.2 * inten);
      const latSpd = randRange(-0.30, 0.30);
      c.x = stackX + randRange(-0.045, 0.045);
      c.y = stackY + randRange(0.0, 0.06);
      c.z = stackZ + randRange(-0.045, 0.045);
      c.vx = -fwdX * backSpd + latX * latSpd;
      c.vy = randRange(1.02, 1.88) * (assault ? 1.14 : 1.0);
      c.vz = -fwdZ * backSpd + latZ * latSpd;
      c.gravity = 0.78;
      c.drag = 1.02;
      c.life = randRange(0.52, 1.02);
      c.delay = randRange(0.0, 0.06);
      c.s0 = randRange(0.038, 0.066) * (assault ? 1.12 : 1.0);
      c.s1 = 0.010;
      c.o0 = randRange(0.84, 0.98);
      c.fadePow = 1.30;
      c.color = i % 3 === 0 ? 0xffdf82 : i % 3 === 1 ? 0xff9d36 : 0xf07224;
      c.colorTo = 0xc44014;
      c.sway = 0.34;
      c.renderOrder = 26;
      c.tag = 'locoCinder';
      spawnParticle(cinders, c);
    }
  }

  /**
   * W12-HeroVFX #2: Pressurized warm-cream steam bursts shooting briskly sideways outward
   * (±perpendicular to heading) from both front cylinders on chug / departure beats, fading
   * cleanly over 0.45–0.75 s.
   */
  function spawnCylinderJet(pos, heading = 0, opts = null) {
    if (disposed || reducedMotion) return;
    readPos(pos, _heroPosA, 0.16);
    const h = Number.isFinite(heading) ? heading : 0;
    const rawInten = opts && typeof opts === 'object' && Number.isFinite(opts.intensity) ? opts.intensity : 1;
    const inten = Math.max(0.25, Math.min(2.2, rawInten));

    const fwdX = Math.cos(h);
    const fwdZ = -Math.sin(h);
    const latX = Math.sin(h);
    const latZ = Math.cos(h);
    const cylY = Math.max(0.12, _heroPosA.y + 0.06);
    // W12.1: ~30% stronger opacity & sideways reach so pressurized twin steam jets read dramatically at tabletop zoom
    const perSide = Math.max(4, Math.min(8, Math.round(5 * inten)));

    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < perSide; i++) {
        const c = resetHeroCfg();
        const jetSpd = randRange(2.25, 4.35) * (0.88 + 0.18 * inten) * (1 - i * 0.08);
        const fwdSpread = randRange(-0.24, 0.24);
        const fwdOff = 0.22 + randRange(-0.05, 0.12);
        c.x = _heroPosA.x + fwdX * fwdOff + latX * side * 0.19;
        c.y = cylY + randRange(0.0, 0.07);
        c.z = _heroPosA.z + fwdZ * fwdOff + latZ * side * 0.19;
        c.vx = latX * side * jetSpd + fwdX * fwdSpread;
        c.vy = randRange(0.10, 0.38);
        c.vz = latZ * side * jetSpd + fwdZ * fwdSpread;
        c.drag = 3.65;
        c.life = randRange(0.52, 0.84);
        c.delay = i * 0.013;
        c.s0 = randRange(0.095, 0.145) * (0.86 + 0.18 * inten);
        c.s1 = randRange(0.36, 0.56) * STEAM_S1_MUL * (0.88 + 0.18 * inten);
        c.o0 = Math.min(0.62, randRange(0.44, 0.58) * (0.90 + 0.12 * inten));
        c.fadePow = 1.40;
        c.color = i % 3 === 2 ? 0xf4ecd8 : 0xfffaf0;
        c.colorTo = 0xe2d7c2;
        c.ax = 1.24;
        c.ay = 0.84;
        c.az = 1;
        c.sway = 0.14;
        c.renderOrder = 23;
        c.tag = 'cylinderJet';
        spawnParticle(puffs, c);
      }
    }
  }

  /**
   * W12-HeroVFX #3: Crisp directional shower of amber-white hot iron sparks (#ffe49e -> #ea6b24)
   * spitting forward/outward low along the rails under the locomotive wheels when braking hard.
   */
  function spawnBrakeSparks(pos, heading = 0) {
    if (disposed || reducedMotion) return;
    readPos(pos, _heroPosA, 0.14);
    const h = Number.isFinite(heading) ? heading : 0;

    const fwdX = Math.cos(h);
    const fwdZ = -Math.sin(h);
    const latX = Math.sin(h);
    const latZ = Math.cos(h);
    const floorY = Math.max(0.04, _heroPosA.y);
    const railY = floorY + 0.03;

    // 1. Velocity-aligned hot iron spark streaks from both left & right wheel-rail contacts
    // W12.1: ~35% brighter & longer streaks so hot iron sparks punch through in color & Rec.709 grayscale
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 9; i++) {
        const c = resetHeroCfg();
        const axleOff = (i % 2 === 0 ? 0.18 : -0.22) + randRange(-0.06, 0.06);
        const fwdSpd = randRange(2.25, 4.65);
        const latSpd = side * randRange(0.68, 1.85);
        c.x = _heroPosA.x + fwdX * axleOff + latX * side * 0.15;
        c.y = railY + randRange(0.0, 0.04);
        c.z = _heroPosA.z + fwdZ * axleOff + latZ * side * 0.15;
        c.vx = fwdX * fwdSpd + latX * latSpd;
        c.vy = randRange(0.42, 1.32);
        c.vz = fwdZ * fwdSpd + latZ * latSpd;
        c.gravity = 5.4;
        c.drag = 1.25;
        c.life = randRange(0.28, 0.58);
        c.delay = randRange(0.0, 0.05);
        c.s0 = 1;
        c.s1 = 1;
        c.o0 = 1.0;
        c.fadePow = 1.12;
        c.color = 0xfff6d4;
        c.colorTo = 0xff8224;
        c.streak = true;
        c.streakW = 0.023;
        c.streakLenMul = 1.38;
        c.bounce = true;
        c.restitution = 0.42;
        c.floorY = floorY;
        c.renderOrder = 28;
        c.tag = 'brakeSpark';
        spawnParticle(streaks, c);
      }

      // 2. Bouncing fine hot iron pin-sparks skipping low along the railhead
      for (let j = 0; j < 5; j++) {
        const c = resetHeroCfg();
        const axleOff = randRange(-0.24, 0.22);
        const fwdSpd = randRange(1.4, 3.1);
        const latSpd = side * randRange(0.48, 1.42);
        c.x = _heroPosA.x + fwdX * axleOff + latX * side * 0.15;
        c.y = railY + randRange(0.0, 0.03);
        c.z = _heroPosA.z + fwdZ * axleOff + latZ * side * 0.15;
        c.vx = fwdX * fwdSpd + latX * latSpd;
        c.vy = randRange(0.50, 1.38);
        c.vz = fwdZ * fwdSpd + latZ * latSpd;
        c.gravity = 6.2;
        c.drag = 1.1;
        c.life = randRange(0.26, 0.48);
        c.s0 = randRange(0.036, 0.060);
        c.s1 = 0.010;
        c.o0 = 0.98;
        c.fadePow = 1.25;
        c.color = 0xfff4cc;
        c.colorTo = 0xff8024;
        c.bounce = true;
        c.restitution = 0.46;
        c.floorY = floorY;
        c.renderOrder = 27;
        c.tag = 'brakeCinder';
        spawnParticle(cinders, c);
      }
    }

    // 3. Subtle low rail-friction amber glint under the leading drivers
    const fl = resetHeroCfg();
    fl.x = _heroPosA.x + fwdX * 0.16;
    fl.y = railY + 0.03;
    fl.z = _heroPosA.z + fwdZ * 0.16;
    fl.vx = fwdX * 0.55;
    fl.vy = 0.08;
    fl.vz = fwdZ * 0.55;
    fl.life = 0.16;
    fl.s0 = 0.14;
    fl.s1 = 0.28;
    fl.o0 = 0.44;
    fl.fadePow = 1.7;
    fl.color = 0xffd274;
    fl.colorTo = 0xff7824;
    fl.renderOrder = 26;
    fl.tag = 'brakeGlint';
    spawnParticle(flashes, fl);
  }

  /**
   * W12-HeroVFX #4a: Subtle sepia earth dust puffs rising behind marching infantry boots.
   */
  function spawnMarchDust(pos, opts = null) {
    if (disposed || reducedMotion) return;
    readPos(pos, _heroPosA, 0.12);
    const rawCount = opts && typeof opts === 'object' && Number.isFinite(opts.count) ? opts.count : 3;
    const n = Math.max(1, Math.min(12, Math.round(rawCount)));
    const bootY = Math.max(0.07, _heroPosA.y + 0.02);

    for (let i = 0; i < n; i++) {
      const c = resetHeroCfg();
      const ang = (i / n) * Math.PI * 2 + randRange(-0.55, 0.55);
      const rad = randRange(0.05, 0.20);
      const spd = randRange(0.08, 0.24);
      c.x = _heroPosA.x + Math.cos(ang) * rad;
      c.y = bootY + randRange(0.0, 0.03);
      c.z = _heroPosA.z + Math.sin(ang) * rad;
      c.vx = Math.cos(ang) * spd;
      c.vy = randRange(0.18, 0.42);
      c.vz = Math.sin(ang) * spd;
      c.drag = 1.9;
      c.life = randRange(0.55, 0.95);
      c.delay = randRange(0.0, 0.06);
      c.s0 = randRange(0.065, 0.105);
      c.s1 = randRange(0.20, 0.32);
      c.o0 = randRange(0.28, 0.40);
      c.fadePow = 1.5;
      c.color = i % 2 === 0 ? 0x7a6855 : 0x695948;
      c.colorTo = 0x4e4338;
      c.ax = randRange(1.05, 1.25);
      c.ay = randRange(0.75, 0.92);
      c.az = 1;
      c.billboard = true;
      c.roll = randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER);
      c.rollSpeed = randRange(-SMOKE_ROLL_SPEED * 0.6, SMOKE_ROLL_SPEED * 0.6);
      c.sway = 0.08;
      c.renderOrder = 21;
      c.tag = 'marchDust';
      spawnParticle(smokes, c);
    }
  }

  /**
   * W12-HeroVFX #4b: Crisp directional infantry rifle muzzle flashes and tiny lingering
   * black-powder gunsmoke wisps along fromPos -> toPos during skirmishes.
   */
  function spawnRifleBurst(fromPos, toPos) {
    if (disposed || reducedMotion) return;
    readPos(fromPos, _heroPosA, 0.16);
    readPos(toPos, _heroPosB, 0.16);

    const dx = _heroPosB.x - _heroPosA.x;
    const dz = _heroPosB.z - _heroPosA.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 1;
    const dirZ = dist > 1e-4 ? dz / dist : 0;
    const perpX = -dirZ;
    const perpZ = dirX;
    const muzzleY = Math.max(0.22, _heroPosA.y + 0.16);
    const targetY = Math.max(0.20, _heroPosB.y + 0.14);

    const rifles = 5;
    for (let i = 0; i < rifles; i++) {
      const lateral = (i / (rifles - 1) - 0.5) * 0.68 + randRange(-0.05, 0.05);
      const mx = _heroPosA.x + dirX * 0.24 + perpX * lateral;
      const my = muzzleY + randRange(-0.025, 0.035);
      const mz = _heroPosA.z + dirZ * 0.24 + perpZ * lateral;
      const stagger = i * 0.022 + randRange(0.0, 0.018);

      // 1. Crisp directional incandescent muzzle flash streak (~35% brighter/longer for color & Rec.709 grayscale)
      const st = resetHeroCfg();
      const flashSpd = randRange(4.4, 6.6);
      st.x = mx;
      st.y = my;
      st.z = mz;
      st.vx = dirX * flashSpd + perpX * randRange(-0.18, 0.18);
      st.vy = randRange(-0.04, 0.10);
      st.vz = dirZ * flashSpd + perpZ * randRange(-0.18, 0.18);
      st.drag = 3.0;
      st.life = randRange(0.11, 0.17);
      st.delay = stagger;
      st.s0 = 1;
      st.s1 = 1;
      st.o0 = 1.0;
      st.fadePow = 1.18;
      st.color = 0xfffbe0;
      st.colorTo = 0xffa638;
      st.streak = true;
      st.streakW = 0.026;
      st.streakLenMul = 1.38;
      st.renderOrder = 29;
      st.tag = 'rifleFlash';
      spawnParticle(streaks, st);

      // 2. Tight radial muzzle glow bloom (first 3 rifles to avoid additive pile-up)
      if (i % 2 === 0) {
        const fl = resetHeroCfg();
        fl.x = mx + dirX * 0.06;
        fl.y = my;
        fl.z = mz + dirZ * 0.06;
        fl.vx = dirX * 0.35;
        fl.vz = dirZ * 0.35;
        fl.life = randRange(0.10, 0.15);
        fl.delay = stagger;
        fl.s0 = 0.10;
        fl.s1 = 0.24;
        fl.o0 = 0.86;
        fl.fadePow = 1.75;
        fl.color = 0xffe8a0;
        fl.colorTo = 0xff8428;
        fl.renderOrder = 29;
        fl.tag = 'rifleBloom';
        spawnParticle(flashes, fl);
      }

      // 3. Tiny lingering black-powder gunsmoke wisp curling along fromPos -> toPos
      const wp = resetHeroCfg();
      const jetSpd = randRange(0.45, 0.95);
      wp.x = mx + dirX * 0.08;
      wp.y = my + 0.015;
      wp.z = mz + dirZ * 0.08;
      wp.vx = dirX * jetSpd + perpX * randRange(-0.12, 0.12);
      wp.vy = randRange(0.16, 0.32);
      wp.vz = dirZ * jetSpd + perpZ * randRange(-0.12, 0.12);
      wp.drag = 2.2;
      wp.life = randRange(0.75, 1.25);
      wp.delay = stagger + 0.02;
      wp.s0 = randRange(0.072, 0.105);
      wp.s1 = randRange(0.24, 0.36) * STEAM_S1_MUL;
      wp.o0 = Math.min(VOLLEY_SMOKE_O0_MAX, randRange(0.34, 0.44));
      wp.fadePow = 1.32;
      wp.color = i % 2 === 0 ? 0xc2bab0 : 0xa39b90;
      wp.colorTo = 0x7b746b;
      wp.sway = 0.14;
      wp.renderOrder = 25;
      wp.tag = 'rifleSmoke';
      spawnParticle(puffs, wp);
    }

    // 4. Three crisp directional kinetic bullet tracers zipping toward toPos
    const travelDist = Math.max(0.4, Math.min(6.0, dist > 1e-4 ? dist - 0.35 : 1.8));
    for (let t = 0; t < 3; t++) {
      const tr = resetHeroCfg();
      const lat = (t - 1) * 0.18 + randRange(-0.04, 0.04);
      const life = randRange(0.14, 0.20);
      const spd = travelDist / life;
      tr.x = _heroPosA.x + dirX * 0.3 + perpX * lat;
      tr.y = muzzleY;
      tr.z = _heroPosA.z + dirZ * 0.3 + perpZ * lat;
      tr.vx = dirX * spd;
      tr.vy = (targetY - muzzleY) / life;
      tr.vz = dirZ * spd;
      tr.life = life;
      tr.delay = t * 0.036;
      tr.s0 = 1;
      tr.s1 = 1;
      tr.o0 = 1.0;
      tr.fadePow = 1.0;
      tr.color = 0xfff6d2;
      tr.colorTo = 0xff942e;
      tr.streak = true;
      tr.streakW = 0.020;
      tr.streakLenMul = 1.38;
      tr.renderOrder = 29;
      tr.tag = 'rifleTracer';
      spawnParticle(streaks, tr);
    }
  }

  /**
   * W12-HeroVFX #5: Factorio-satisfying construction burst — warm shower of hot amber anvil/iron
   * sparks (heavier on 'works', 'loop', 'spur') plus warm limestone masonry dust / timber sawdust
   * clouds (heavier on 'fortify') rising smoothly over 0.7–1.2 s.
   */
  function spawnBuildBurst(pos, kind = 'fortify') {
    if (disposed || reducedMotion) return;
    readPos(pos, _heroPosA, 0.14);
    const k = typeof kind === 'string' ? kind.toLowerCase() : 'fortify';
    const isWorks = k === 'works';
    const isRail = k === 'loop' || k === 'spur';
    const isIron = isWorks || isRail;
    const isFortify = !isIron;

    const floorY = Math.max(0.05, _heroPosA.y);
    const baseY = floorY + 0.06;

    const sparkCount = isWorks ? 18 : isRail ? 16 : 8;
    const cinderCount = isWorks ? 8 : isRail ? 6 : 4;
    const dustCount = isFortify ? 12 : isRail ? 7 : 6;

    // 1. Subtle ground settle ring (feathered rippleTex, depthWrite:false)
    const rg = resetHeroCfg();
    rg.x = _heroPosA.x;
    rg.y = floorY + 0.02;
    rg.z = _heroPosA.z;
    rg.life = 0.76;
    rg.s0 = 0.22;
    rg.s1 = isWorks ? 1.48 : 1.32;
    rg.o0 = isIron ? 0.50 : 0.42;
    rg.fadePow = 1.45;
    rg.color = isIron ? COLORS.brass : 0xcbbba0;
    rg.renderOrder = 16;
    rg.tag = 'buildRing';
    spawnParticle(rings, rg);

    // 2. Warm anvil / rivet strike flash kiss
    const fl = resetHeroCfg();
    fl.x = _heroPosA.x;
    fl.y = baseY + 0.14;
    fl.z = _heroPosA.z;
    fl.vy = 0.22;
    fl.life = 0.16;
    fl.s0 = 0.15;
    fl.s1 = isIron ? 0.38 : 0.28;
    fl.o0 = isIron ? 0.52 : 0.34;
    fl.fadePow = 1.75;
    fl.color = 0xffc85a;
    fl.colorTo = 0xe87a24;
    fl.renderOrder = 28;
    fl.tag = 'buildFlash';
    spawnParticle(flashes, fl);

    // 3. Hot amber anvil / iron spark shower (velocity-aligned bouncing streaks + glowing cinders)
    for (let i = 0; i < sparkCount; i++) {
      const c = resetHeroCfg();
      const ang = i * 2.39996 + randRange(-0.35, 0.35);
      const spd = randRange(0.75, isIron ? 2.25 : 1.65);
      c.x = _heroPosA.x + Math.cos(ang) * 0.08;
      c.y = baseY + randRange(0.04, 0.16);
      c.z = _heroPosA.z + Math.sin(ang) * 0.08;
      c.vx = Math.cos(ang) * spd;
      c.vy = randRange(1.55, isIron ? 3.35 : 2.45);
      c.vz = Math.sin(ang) * spd;
      c.gravity = 6.8;
      c.drag = 0.85;
      c.life = randRange(0.55, 0.96);
      c.delay = (i % 3) * 0.045 + randRange(0.0, 0.03);
      c.s0 = 1;
      c.s1 = 1;
      c.o0 = 0.98;
      c.fadePow = 1.25;
      c.color = i % 3 === 0 ? 0xfff0b8 : 0xffaa32;
      c.colorTo = 0xd95a18;
      c.streak = true;
      c.streakW = isIron ? 0.019 : 0.016;
      c.bounce = true;
      c.restitution = 0.42;
      c.floorY = floorY;
      c.renderOrder = 29;
      c.tag = 'buildSpark';
      spawnParticle(streaks, c);
    }

    for (let i = 0; i < cinderCount; i++) {
      const c = resetHeroCfg();
      const ang = rand() * Math.PI * 2;
      const spd = randRange(0.45, 1.45);
      c.x = _heroPosA.x + Math.cos(ang) * 0.06;
      c.y = baseY + randRange(0.06, 0.18);
      c.z = _heroPosA.z + Math.sin(ang) * 0.06;
      c.vx = Math.cos(ang) * spd;
      c.vy = randRange(1.2, 2.4);
      c.vz = Math.sin(ang) * spd;
      c.gravity = 5.2;
      c.drag = 0.9;
      c.life = randRange(0.65, 1.08);
      c.delay = randRange(0.0, 0.14);
      c.s0 = randRange(0.034, 0.056);
      c.s1 = 0.009;
      c.o0 = 0.92;
      c.fadePow = 1.3;
      c.color = i % 2 === 0 ? 0xffd272 : 0xff8c28;
      c.colorTo = 0xc94a16;
      c.bounce = true;
      c.restitution = 0.38;
      c.floorY = floorY;
      c.renderOrder = 28;
      c.tag = 'buildCinder';
      spawnParticle(cinders, c);
    }

    // 4. Warm limestone masonry dust & timber sawdust clouds rising smoothly over 0.7–1.2 s
    for (let i = 0; i < dustCount; i++) {
      const c = resetHeroCfg();
      const ang = (i / dustCount) * Math.PI * 2 + randRange(-0.26, 0.26);
      const rad = randRange(0.10, isFortify ? 0.36 : 0.26);
      const spd = randRange(0.28, isFortify ? 0.85 : 0.62);
      c.x = _heroPosA.x + Math.cos(ang) * rad;
      c.y = baseY + randRange(0.0, 0.10);
      c.z = _heroPosA.z + Math.sin(ang) * rad;
      c.vx = Math.cos(ang) * spd;
      c.vy = randRange(0.32, 0.68);
      c.vz = Math.sin(ang) * spd;
      c.drag = 1.65;
      c.life = randRange(0.72, 1.20);
      c.delay = randRange(0.0, 0.12);
      c.s0 = randRange(0.11, isFortify ? 0.18 : 0.15);
      c.s1 = randRange(0.34, isFortify ? 0.56 : 0.46) * STEAM_S1_MUL;
      c.o0 = randRange(0.42, isFortify ? 0.58 : 0.48);
      c.fadePow = 1.35;
      if (isWorks && i % 3 === 0) {
        c.color = 0x6b6158;
        c.colorTo = 0x48423d;
      } else if (i % 3 === 1) {
        // Warm cedar timber sawdust
        c.color = 0xc4a272;
        c.colorTo = 0x9c7d54;
      } else {
        // Warm limestone masonry dust
        c.color = 0xd8cbb4;
        c.colorTo = 0xb5a58a;
      }
      c.ax = randRange(1.0, 1.2);
      c.ay = randRange(0.84, 1.0);
      c.az = 1;
      c.sway = 0.12;
      c.renderOrder = 22;
      c.tag = 'buildDust';
      spawnParticle(puffs, c);
    }

    // 5. On 'fortify', toss a few crisp tumbling limestone & timber masonry chips
    if (isFortify) {
      for (let i = 0; i < 6; i++) {
        const c = resetHeroCfg();
        const ang = i * 1.047 + randRange(-0.3, 0.3);
        const spd = randRange(0.55, 1.35);
        c.x = _heroPosA.x + Math.cos(ang) * 0.12;
        c.y = baseY + 0.08;
        c.z = _heroPosA.z + Math.sin(ang) * 0.12;
        c.vx = Math.cos(ang) * spd;
        c.vy = randRange(1.4, 2.5);
        c.vz = Math.sin(ang) * spd;
        c.gravity = 7.6;
        c.drag = 0.35;
        c.life = randRange(0.65, 1.02);
        c.s0 = randRange(0.044, 0.072);
        c.s1 = 0.025;
        c.o0 = 0.96;
        c.fadePow = 1.35;
        c.color = i % 2 === 0 ? 0xcab99e : 0x8c6d48;
        c.ax = randRange(0.8, 1.3);
        c.ay = randRange(0.55, 0.9);
        c.az = randRange(0.7, 1.2);
        c.rotSpeedX = randRange(-9, 9);
        c.rotSpeedY = randRange(-8, 8);
        c.rotSpeedZ = randRange(-8, 8);
        c.bounce = true;
        c.restitution = 0.3;
        c.floorY = floorY;
        c.renderOrder = 24;
        c.tag = 'buildChip';
        spawnParticle(debris, c);
      }
    }
  }

  /**
   * W12-HeroVFX #6: Warm golden expanding ground hearth-light ring (depthWrite:false, soft
   * feathered alpha, zero hard flat disc) + cozy rising ivory-gold bakery chimney curls when
   * Bread reaches Buda or Szolnok.
   */
  function spawnBreadHearthWave(pos) {
    if (disposed || reducedMotion) return;
    readPos(pos, _heroPosA, 0.16);
    const groundY = Math.max(0.08, _heroPosA.y + 0.02);
    const chimneyY = Math.max(0.32, _heroPosA.y + 0.24);

    // 1. Primary expanding golden ground hearth-light ring (feathered hearthWaveTex, depthWrite:false)
    const w1 = resetHeroCfg();
    w1.x = _heroPosA.x;
    w1.y = groundY;
    w1.z = _heroPosA.z;
    w1.life = 1.35;
    w1.s0 = 0.35;
    w1.s1 = 2.35;
    w1.o0 = 0.68;
    w1.holdFrac = 0.18;
    w1.fadePow = 1.55;
    w1.color = 0xffd572;
    w1.colorMid = 0xf0a838;
    w1.colorTo = 0xc87420;
    w1.renderOrder = 16;
    w1.tag = 'breadHearthWave';
    spawnParticle(hearthWaves, w1);

    // 2. Secondary warm echo hearth ring (staggered)
    const w2 = resetHeroCfg();
    w2.x = _heroPosA.x;
    w2.y = groundY + 0.006;
    w2.z = _heroPosA.z;
    w2.delay = 0.18;
    w2.life = 1.15;
    w2.s0 = 0.25;
    w2.s1 = 1.75;
    w2.o0 = 0.48;
    w2.holdFrac = 0.14;
    w2.fadePow = 1.6;
    w2.color = 0xffe6a3;
    w2.colorTo = 0xe69c34;
    w2.renderOrder = 16;
    w2.tag = 'breadHearthWave';
    spawnParticle(hearthWaves, w2);

    // 3. Soft feathered golden hearth ground glow kiss (glowTex radial falloff, zero flat disc)
    const gl = resetHeroCfg();
    gl.x = _heroPosA.x;
    gl.y = groundY + 0.004;
    gl.z = _heroPosA.z;
    gl.life = 1.05;
    gl.s0 = 0.45;
    gl.s1 = 1.45;
    gl.o0 = 0.26;
    gl.fadePow = 1.65;
    gl.color = 0xf2a83b;
    gl.colorTo = 0xc9761c;
    gl.renderOrder = 15;
    gl.tag = 'breadHearthGlow';
    spawnParticle(glows, gl);

    // 4. Cozy rising ivory-gold bakery chimney curls (helical feathered steamTex billboards)
    const curlCount = 8;
    for (let i = 0; i < curlCount; i++) {
      const f = i / Math.max(1, curlCount - 1);
      const helix = f * Math.PI * 2.0 + randRange(-0.2, 0.2);
      const rad = 0.06 + 0.16 * f;
      const c = resetHeroCfg();
      c.x = _heroPosA.x + Math.cos(helix) * rad;
      c.y = chimneyY + f * 0.18;
      c.z = _heroPosA.z + Math.sin(helix) * rad;
      c.vx = Math.cos(helix + Math.PI * 0.5) * 0.12 + 0.08;
      c.vy = randRange(0.45, 0.72);
      c.vz = Math.sin(helix + Math.PI * 0.5) * 0.12;
      c.drag = 0.55;
      c.delay = f * 0.42;
      c.life = randRange(1.35, 1.95);
      c.s0 = randRange(0.09, 0.14);
      c.s1 = randRange(0.32, 0.48) * STEAM_S1_MUL;
      c.o0 = 0.42 - 0.10 * f;
      c.fadePow = 1.35;
      c.color = i % 2 === 0 ? 0xfff3d4 : 0xfae0a2;
      c.colorTo = 0xedd29e;
      c.ax = randRange(0.92, 1.12);
      c.ay = randRange(0.90, 1.08);
      c.az = 1;
      c.sway = 0.20;
      c.renderOrder = 24;
      c.tag = 'breadBakeryCurl';
      spawnParticle(puffs, c);
    }

    // 5. Gentle floating golden hearth motes lifting through the bakery curls
    for (let i = 0; i < 10; i++) {
      const ang = i * 2.39996 + randRange(-0.3, 0.3);
      const rad = randRange(0.06, 0.34);
      const c = resetHeroCfg();
      c.x = _heroPosA.x + Math.cos(ang) * rad;
      c.y = chimneyY + randRange(0.0, 0.32);
      c.z = _heroPosA.z + Math.sin(ang) * rad;
      c.vx = Math.cos(ang) * randRange(0.04, 0.14);
      c.vy = randRange(0.55, 1.15);
      c.vz = Math.sin(ang) * randRange(0.04, 0.14);
      c.drag = 0.45;
      c.delay = randRange(0.0, 0.28);
      c.life = randRange(1.05, 1.65);
      c.s0 = randRange(0.036, 0.064);
      c.s1 = 0.01;
      c.o0 = 0.78;
      c.fadePow = 1.25;
      c.color = i % 2 === 0 ? 0xffe496 : 0xf7be56;
      c.colorTo = 0xe89c32;
      c.sway = 0.26;
      c.renderOrder = 26;
      c.tag = 'breadHearthMote';
      spawnParticle(cinders, c);
    }
  }

  const ALL_POOLS = [
    puffs, smokes, flashes, spikes, sparks, debris, rings, warmRings,
    hearthWaves, tracers, glows, cores, hotSparks, soots, embers, cinders, streaks,
  ];

  const snowGeo = new THREE.PlaneGeometry(0.095, 0.095);
  const snowMat = new THREE.MeshBasicMaterial({
    color: COLORS.snow,
    map: speckTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, MAX_SNOW);
  snowMesh.name = 'vfxSnow';
  snowMesh.count = 0;
  snowMesh.visible = false;
  snowMesh.frustumCulled = false;
  snowMesh.renderOrder = 22;
  group.add(snowMesh);

  const snowData = [];
  for (let i = 0; i < MAX_SNOW; i++) {
    snowData.push({
      x: randRange(-SNOW_HALF_W, SNOW_HALF_W),
      y: randRange(0.18, SNOW_CEIL_Y),
      z: randRange(-SNOW_HALF_H, SNOW_HALF_H),
      vy: randRange(0.28, 0.58),
      vx: randRange(0.18, 0.42),
      vz: randRange(-0.06, 0.10),
      phase: rand() * Math.PI * 2,
      scale: randRange(0.62, 1.24),
      rot: rand() * Math.PI * 2,
    });
  }

  // Sparse golden dusk motes along outer valley flanks (strictly outside central badge/bridge corridor)
  const moteGeo = new THREE.PlaneGeometry(0.115, 0.115);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    map: speckTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, MAX_MOTES);
  motesMesh.name = 'vfxValleyMotes';
  motesMesh.count = 0;
  motesMesh.visible = false;
  motesMesh.frustumCulled = false;
  motesMesh.renderOrder = 20;
  group.add(motesMesh);

  const moteData = [];
  for (let i = 0; i < MAX_MOTES; i++) {
    // Reject the central river/badge core (|x| < 5.6 && |z| < 4.4) so central text & bridges stay pristine
    let mx = randRange(-16.4, 16.4);
    let mz = randRange(-9.6, 9.6);
    if (Math.abs(mx) < 5.6 && Math.abs(mz) < 4.4) {
      mx = (mx >= 0 ? 1 : -1) * randRange(6.2, 16.2);
    }
    moteData.push({
      x: mx,
      y: randRange(0.32, 2.75),
      z: mz,
      vy: randRange(0.055, 0.13),
      vx: randRange(0.04, 0.12) * (i % 2 === 0 ? 1 : -1),
      phase: rand() * Math.PI * 2,
      scale: randRange(0.55, 1.15),
    });
  }

  // Restrained valley-edge hearth chimney wisps (anchored over outer towns only, well clear of central badges)
  const wispGeo = new THREE.PlaneGeometry(0.42, 0.42);
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0xe6d8be,
    map: steamTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wispsMesh = new THREE.InstancedMesh(wispGeo, wispMat, MAX_WISPS);
  wispsMesh.name = 'vfxChimneyWisps';
  wispsMesh.count = 0;
  wispsMesh.visible = false;
  wispsMesh.frustumCulled = false;
  wispsMesh.renderOrder = 19;
  group.add(wispsMesh);

  const WISP_HEARTHS = [
    [-11.8, -1.0], // Buda (wCap)
    [11.6, -1.2],  // Szolnok (eCap)
    [-14.1, -8.2], // Győr (wFarm)
    [12.8, -7.9],  // Gödöllő (eFarm)
    [-5.4, 5.9],   // Csepel (wWorks)
    [7.8, 5.7],    // Soroksár (eWorks)
    [-12.5, 5.8],  // Pápa (papa)
  ];
  const wispData = [];
  for (let i = 0; i < MAX_WISPS; i++) {
    const h = WISP_HEARTHS[i % WISP_HEARTHS.length];
    wispData.push({
      hx: h[0] + randRange(-0.55, 0.55),
      hz: h[1] + randRange(-0.45, 0.45),
      u: rand(),
      rate: randRange(0.11, 0.18),
      driftX: randRange(0.18, 0.34),
      driftZ: randRange(-0.08, 0.12),
      phase: rand() * Math.PI * 2,
      scale: randRange(0.65, 1.15),
    });
  }

  const snowDummy = new THREE.Object3D();
  const ambientFallbackQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.92, 0, 0));
  let seasonFactor = 0;
  let lastSeasonT = 0;

  function syncAmbientVisibility() {
    if (disposed) return;
    if (reducedMotion) {
      snowMesh.count = 0;
      snowMesh.visible = false;
      snowMat.opacity = 0;
      motesMesh.count = 0;
      motesMesh.visible = false;
      moteMat.opacity = 0;
      wispsMesh.count = 0;
      wispsMesh.visible = false;
      wispMat.opacity = 0;
      return;
    }
    const clamped = lastSeasonT;
    // Autumn -> early First Frost: warm golden dusk motes along valley edges
    const moteFade = clamped < 0.62 ? Math.max(0, 1 - clamped / 0.62) : 0;
    motesMesh.count = moteFade > 0.02 ? Math.max(8, Math.round(moteFade * MAX_MOTES)) : 0;
    motesMesh.visible = motesMesh.count > 0;
    moteMat.opacity = moteFade * 0.34;

    // Restrained valley-edge hearth chimney wisps (warm parchment in Autumn, faint cool hearth steam in Frost/Winter)
    const wispFade = 1 - clamped * 0.45;
    wispsMesh.count = Math.round(MAX_WISPS * (0.65 + 0.35 * wispFade));
    wispsMesh.visible = wispsMesh.count > 0;
    wispMat.opacity = 0.075 + 0.055 * wispFade;
    wispMat.color.setHex(clamped >= 0.65 ? 0xcad4dc : 0xe6d8be);

    // First Frost -> Deep Freeze: soft drifting snow flurries
    if (clamped < 0.30) {
      seasonFactor = 0;
      snowMesh.count = 0;
      snowMesh.visible = false;
      snowMat.opacity = 0;
    } else {
      seasonFactor = (clamped - 0.30) / 0.70;
      snowMesh.count = Math.round(seasonFactor * MAX_SNOW);
      snowMesh.visible = snowMesh.count > 0;
      snowMat.opacity = Math.min(0.40, 0.09 + seasonFactor * 0.31);
    }
  }

  function setSeason(t) {
    if (disposed) return;
    lastSeasonT = Math.max(0, Math.min(1, Number(t) || 0));
    syncAmbientVisibility();
  }
  syncAmbientVisibility();

  function updatePool(pool, frameDt, elapsed) {
    for (let i = 0; i < pool.items.length; i++) {
      const p = pool.items[i];
      if (!p.active) continue;
      let dt = frameDt;

      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay > 0) continue;
        p.mesh.visible = true;
        dt = -p.delay; // carry residual time past the delay
        p.delay = 0;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const u = p.age / p.life;
      if (p.drag > 0) {
        const damp = Math.max(0, 1 - p.drag * dt);
        p.vx *= damp;
        p.vz *= damp;
      }
      if (p.riseTime > 0 && p.age >= p.riseTime) {
        // Column puff has reached its crown: hold height while the age ramp darkens it
        p.vy = 0;
        p.gravity = 0;
        p.riseTime = 0;
      }
      p.vy -= p.gravity * dt;

      const swayOffset = p.sway > 0 ? Math.sin(elapsed * 3.0 + p.phase) * p.sway * dt : 0;
      p.mesh.position.x += (p.vx + p.wx) * dt + swayOffset;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += (p.vz + p.wz) * dt;

      if (p.bounce && p.mesh.position.y < p.floorY) {
        p.mesh.position.y = p.floorY;
        if (p.vy < 0) {
          p.vy = -p.vy * p.restitution;
          p.vx *= 0.62;
          p.vz *= 0.62;
          p.rotSpeedX *= 0.68;
          p.rotSpeedY *= 0.68;
          p.rotSpeedZ *= 0.68;
          if (Math.abs(p.vy) < 0.24) p.vy = 0;
        }
      }

      if (p.streak) {
        // W7-A: ember streak aligned to its instantaneous velocity, length ∝ speed
        orientStreak(p);
      } else {
        if (p.billboard) orientBillboard(p);
        else {
          if (p.rotSpeedX !== 0) p.mesh.rotation.x += p.rotSpeedX * dt;
          if (p.rotSpeedY !== 0) p.mesh.rotation.y += p.rotSpeedY * dt;
          if (p.rotSpeedZ !== 0) p.mesh.rotation.z += p.rotSpeedZ * dt;
        }
        const scaleEase = 1 - Math.pow(1 - u, 2);
        const s = Math.max(0.001, p.s0 + (p.s1 - p.s0) * scaleEase);
        p.mesh.scale.set(s * p.ax, s * p.ay, s * p.az);
      }
      if (p.holdFrac > 0) {
        const fu = u <= p.holdFrac ? 0 : (u - p.holdFrac) / (1 - p.holdFrac);
        p.mat.opacity = p.o0 * Math.pow(1 - fu, p.fadePow || 1.4);
      } else {
        p.mat.opacity = p.o0 * Math.pow(1 - u, p.fadePow || 1.4);
      }
      let recolored = true;
      if (p.ramp) p.mat.color.copy(rampColorAt(u, p.endColor));
      else if (p.colorTo && p.c0 && p.cMid) {
        const cu = Math.min(1, u * 1.15);
        if (cu < 0.5) p.mat.color.copy(p.c0).lerp(p.cMid, cu * 2);
        else p.mat.color.copy(p.cMid).lerp(p.colorTo, (cu - 0.5) * 2);
      } else if (p.colorTo && p.c0) p.mat.color.copy(p.c0).lerp(p.colorTo, Math.min(1, u * 1.15));
      else recolored = false;
      if (recolored && p.tintGain && p.tintGain !== 1) p.mat.color.multiplyScalar(p.tintGain);
      if (p.mat.emissive) {
        // Hot plume base glows from within, cooling to unlit-free lit ash by u≈hot
        const k = p.hot > 0 ? Math.max(0, 1 - u / p.hot) : 0;
        p.mat.emissive.setHex(FURNACE_DEEP).multiplyScalar(k * 0.85);
        // W6-A: warm under-fire glow fading smoothly over emFade seconds
        if (p.emColor && p.emIntensity > 0 && p.emFade > 0) {
          const f = Math.max(0, 1 - p.age / p.emFade);
          const ef = f * f * (3 - 2 * f) * p.emIntensity;
          p.mat.emissive.r += p.emColor.r * ef;
          p.mat.emissive.g += p.emColor.g * ef;
          p.mat.emissive.b += p.emColor.b * ef;
        }
        // Self-lit floor so the back-lit camera face never drops to pitch black
        if (p.selfLit) {
          p.mat.emissive.r = Math.max(p.mat.emissive.r, p.selfLit.r);
          p.mat.emissive.g = Math.max(p.mat.emissive.g, p.selfLit.g);
          p.mat.emissive.b = Math.max(p.mat.emissive.b, p.selfLit.b);
        }
      }
    }
  }

  // W8.3: at a salvo's first impact every live shell-trail wisp fades out within 0.18 s and all
  // trail emission hushes briefly, so no faint translucent discs hang over the blast's NE/N/NW sky
  let trailHush = 0;
  function hushShellTrails() {
    trailHush = SHELL_TRAIL_HUSH;
    for (const pool of [smokes, puffs]) {
      for (const p of pool.items) {
        if (!p.active || (p.tag !== 'shellTrail' && p.tag !== 'muzzleJet')) continue;
        p.life = Math.max(p.age + 0.02, Math.min(p.life, p.age + SHELL_TRAIL_IMPACT_FADE));
      }
    }
  }

  function updateShells(dt) {
    if (trailHush > 0) trailHush = Math.max(0, trailHush - dt);
    for (let i = activeShells.length - 1; i >= 0; i--) {
      const sh = activeShells[i];
      if (sh.delay > 0) {
        sh.delay -= dt;
        if (sh.delay > 0) continue;
        // Carry over residual dt so timing stays exact
        sh.age += -sh.delay;
        sh.delay = 0;
      } else {
        sh.age += dt;
      }

      if (!sh.launched) {
        sh.launched = true;
        sh.shellObj.root.visible = true;
        // One cream wedge per battery; trailing rounds get only the dirty horizontal jet
        spawnMuzzleFlash(sh.start, sh.dirX, sh.dirZ, sh.isFirstCandidate);
      }

      const u = Math.min(1, sh.age / Math.max(0.01, sh.duration));
      const x = sh.start.x + (sh.end.x - sh.start.x) * u;
      const z = sh.start.z + (sh.end.z - sh.start.z) * u;
      const baseY = sh.start.y + (sh.end.y - sh.start.y) * u;
      const arcY = 4 * sh.apex * u * (1 - u);
      const y = baseY + arcY;

      sh.shellObj.root.position.set(x, y, z);

      // Orient glowing warhead along instantaneous velocity tangent
      const uNext = Math.min(1, u + 0.04);
      const nx = sh.start.x + (sh.end.x - sh.start.x) * uNext;
      const nz = sh.start.z + (sh.end.z - sh.start.z) * uNext;
      const ny = sh.start.y + (sh.end.y - sh.start.y) * uNext + 4 * sh.apex * uNext * (1 - uNext);
      lookTarget.set(nx, ny, nz);
      sh.shellObj.root.lookAt(lookTarget);

      // W7.2: faint curling charcoal-ash gunsmoke wisps (feathered billboards, jittered spacing)
      sh.trailAcc += dt;
      if (!Number.isFinite(sh.trailNext)) sh.trailNext = randRange(SHELL_TRAIL_INTERVAL[0], SHELL_TRAIL_INTERVAL[1]);
      // trailing rounds stop smoking once the salvo has landed (their wisps would outlive the blast)
      while (sh.trailAcc >= sh.trailNext && u < 0.98 && !sh.salvoState.firstFired && trailHush <= 0) {
        sh.trailAcc -= sh.trailNext;
        sh.trailNext = randRange(SHELL_TRAIL_INTERVAL[0], SHELL_TRAIL_INTERVAL[1]);
        spawnParticle(smokes, {
          x: x + randRange(-0.08, 0.08),
          y: y + randRange(-0.05, 0.07),
          z: z + randRange(-0.08, 0.08),
          vx: randRange(-0.14, 0.14),
          vy: randRange(0.06, 0.22),
          vz: randRange(-0.14, 0.14),
          drag: 1.4,
          life: randRange(SHELL_TRAIL_LIFE[0], SHELL_TRAIL_LIFE[1]),
          s0: randRange(SHELL_TRAIL_S0[0], SHELL_TRAIL_S0[1]),
          s1: randRange(SHELL_TRAIL_S1[0], SHELL_TRAIL_S1[1]),
          o0: randRange(SHELL_TRAIL_O0[0], SHELL_TRAIL_O0[1]),
          fadePow: 1.3,
          color: SHELL_TRAIL_COLORS[rand() < 0.55 ? 0 : 1],
          aspect: [
            randRange(SHELL_TRAIL_ASPECT[0][0], SHELL_TRAIL_ASPECT[0][1]),
            randRange(SHELL_TRAIL_ASPECT[1][0], SHELL_TRAIL_ASPECT[1][1]),
            1,
          ],
          tag: 'shellTrail',
          billboard: true,
          roll: randRange(-SMOKE_ROLL_JITTER, SMOKE_ROLL_JITTER),
          rollSpeed: reducedMotion ? 0 : randRange(-SMOKE_ROLL_SPEED * 2, SMOKE_ROLL_SPEED * 2),
        });
      }

      if (u >= 1) {
        sh.shellObj.root.visible = false;
        sh.shellObj.inUse = false;
        activeShells.splice(i, 1);

        if (!sh.salvoState.firstFired) {
          sh.salvoState.firstFired = true;
          sh.salvoState.firstEnd = sh.end.clone();
          hushShellTrails();
          if (typeof sh.onFirstImpact === 'function') {
            try {
              sh.onFirstImpact(sh.end.clone(), { dirX: sh.dirX, dirZ: sh.dirZ });
            } catch {
              // Keep particle loop resilient even if caller callback throws.
            }
          } else {
            spawnImpact(sh.end, true, { dirX: sh.dirX, dirZ: sh.dirZ });
          }
        } else if (!sh.salvoState.secondaryQueued) {
          // Staggered twin blast: 110–160 ms late at 0.78×, never restarts flash / hit-stop / camera
          sh.salvoState.secondaryQueued = true;
          pendingBlasts.push({
            delay: randRange(SECONDARY_DELAY_MIN, SECONDARY_DELAY_MAX),
            pos: sh.end.clone(),
            dirX: sh.dirX,
            dirZ: sh.dirZ,
          });
        } else {
          spawnEarthThrow(sh.end, 0.6);
        }
      }
    }
  }

  /** W7-A: camera used to billboard the fireball / soot sprites (pass once, or each frame). */
  function setCamera(camera) {
    activeCamera = camera && camera.quaternion ? camera : null;
  }

  /**
   * W7-A live reduced-motion switch (prefers-reduced-motion). On: no particle flashes, incision
   * spikes or hot sparks; steady (non-spiking, non-rolling) fire; any live flash is extinguished.
   * Off: normal spectacle resumes on the next spawn.
   */
  function setReducedMotion(flag) {
    reducedMotion = Boolean(flag);
    if (reducedMotion) {
      for (const pool of FLASH_POOLS_SUPPRESSED_IN_RM) {
        for (const p of pool.items) {
          p.active = false;
          p.mesh.visible = false;
          p.mat.opacity = 0;
          p.heroVfx = false;
        }
      }
      // W12-HeroVFX: clear all active hero-VFX particles immediately when reduced motion turns on
      for (let pi = 0; pi < ALL_POOLS.length; pi++) {
        const pool = ALL_POOLS[pi];
        const clearWholePool = pool === cinders || pool === hearthWaves;
        for (let i = 0; i < pool.items.length; i++) {
          const p = pool.items[i];
          if (!clearWholePool && !p.heroVfx) continue;
          p.active = false;
          p.mesh.visible = false;
          p.mat.opacity = 0;
          p.heroVfx = false;
        }
      }
      for (const p of cores.items) {
        if (!p.active) continue;
        p.o0 = Math.min(p.o0, REDUCED_MOTION_CORE_O0);
        p.rollSpeed = 0;
      }
      for (const p of soots.items) p.rollSpeed = 0;
      for (const p of smokes.items) p.rollSpeed = 0;
      for (const p of puffs.items) p.rollSpeed = 0;
    }
    syncAmbientVisibility();
    return reducedMotion;
  }

  function update(dt, elapsed = 0, camera = null) {
    if (disposed) return;
    if (camera) setCamera(camera);
    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    const t = Number(elapsed) || 0;
    updateShells(safeDt);
    for (let i = pendingBlasts.length - 1; i >= 0; i--) {
      const pb = pendingBlasts[i];
      pb.delay -= safeDt;
      if (pb.delay > 0) continue;
      pendingBlasts.splice(i, 1);
      spawnImpact(pb.pos, false, { secondary: true, dirX: pb.dirX, dirZ: pb.dirZ });
    }
    updatePool(puffs, safeDt, t);
    updatePool(smokes, safeDt, t);
    updatePool(flashes, safeDt, t);
    updatePool(glows, safeDt, t);
    updatePool(cores, safeDt, t);
    updatePool(soots, safeDt, t);
    updatePool(hotSparks, safeDt, t);
    updatePool(embers, safeDt, t);
    updatePool(cinders, safeDt, t);
    updatePool(streaks, safeDt, t);
    updatePool(spikes, safeDt, t);
    updatePool(sparks, safeDt, t);
    updatePool(debris, safeDt, t);
    updatePool(rings, safeDt, t);
    updatePool(warmRings, safeDt, t);
    updatePool(hearthWaves, safeDt, t);
    updatePool(tracers, safeDt, t);

    if (!reducedMotion) {
      const billboardQuat = activeCamera && activeCamera.quaternion ? activeCamera.quaternion : ambientFallbackQuat;
      if (snowMesh.visible && snowMesh.count > 0) {
        const speedScale = 0.65 + seasonFactor * 0.38;
        const windGust = 0.16 + seasonFactor * 0.18 + Math.sin(t * 0.42) * 0.08;
        for (let i = 0; i < snowMesh.count; i++) {
          const f = snowData[i];
          f.y -= f.vy * speedScale * safeDt;
          f.x += (f.vx + windGust + Math.sin(t * 0.85 + f.phase) * 0.12) * safeDt;
          f.z += (f.vz + Math.cos(t * 0.65 + f.phase) * 0.09) * safeDt;

          if (f.y < 0.12) f.y = SNOW_CEIL_Y;
          if (f.x > SNOW_HALF_W) f.x = -SNOW_HALF_W;
          if (f.x < -SNOW_HALF_W) f.x = SNOW_HALF_W;
          if (f.z > SNOW_HALF_H) f.z = -SNOW_HALF_H;
          if (f.z < -SNOW_HALF_H) f.z = SNOW_HALF_H;

          snowDummy.position.set(f.x, f.y, f.z);
          snowDummy.quaternion.copy(billboardQuat);
          snowDummy.scale.setScalar(f.scale);
          snowDummy.updateMatrix();
          snowMesh.setMatrixAt(i, snowDummy.matrix);
        }
        snowMesh.instanceMatrix.needsUpdate = true;
      }

      if (motesMesh.visible && motesMesh.count > 0) {
        for (let i = 0; i < motesMesh.count; i++) {
          const m = moteData[i];
          m.y += m.vy * safeDt;
          m.x += (m.vx + Math.sin(t * 0.55 + m.phase) * 0.08) * safeDt;
          m.z += Math.cos(t * 0.48 + m.phase) * 0.06 * safeDt;
          if (m.y > 2.85) m.y = 0.32;
          if (m.x > 16.5) m.x = -16.5;
          if (m.x < -16.5) m.x = 16.5;
          if (m.z > 9.6) m.z = -9.6;
          if (m.z < -9.6) m.z = 9.6;
          // Keep central board corridor unobstructed
          if (Math.abs(m.x) < 5.4 && Math.abs(m.z) < 4.2) m.x = m.x >= 0 ? 6.0 : -6.0;

          const shimmer = 0.72 + 0.28 * Math.sin(t * 1.8 + m.phase);
          snowDummy.position.set(m.x, m.y, m.z);
          snowDummy.quaternion.copy(billboardQuat);
          snowDummy.scale.setScalar(m.scale * shimmer);
          snowDummy.updateMatrix();
          motesMesh.setMatrixAt(i, snowDummy.matrix);
        }
        motesMesh.instanceMatrix.needsUpdate = true;
      }

      if (wispsMesh.visible && wispsMesh.count > 0) {
        for (let i = 0; i < wispsMesh.count; i++) {
          const w = wispData[i];
          w.u = (w.u + w.rate * safeDt) % 1;
          const env = Math.sin(w.u * Math.PI);
          const wx = w.hx + w.driftX * w.u + Math.sin(t * 0.7 + w.phase) * 0.14 * w.u;
          const wy = 0.72 + w.u * 1.85;
          const wz = w.hz + w.driftZ * w.u + Math.cos(t * 0.6 + w.phase) * 0.09 * w.u;
          const sc = Math.max(0.001, w.scale * (0.45 + 0.85 * w.u) * env);

          snowDummy.position.set(wx, wy, wz);
          snowDummy.quaternion.copy(billboardQuat);
          snowDummy.scale.setScalar(sc);
          snowDummy.updateMatrix();
          wispsMesh.setMatrixAt(i, snowDummy.matrix);
        }
        wispsMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /**
   * Immediately cancels all active artillery arcs/callbacks and transient particles
   * without firing late onFirstImpact hooks (Skip-safe!).
   */
  function clearTransients() {
    trailHush = 0;
    for (const sh of activeShells) {
      sh.salvoState.firstFired = true;
      sh.onFirstImpact = null;
      sh.shellObj.root.visible = false;
      sh.shellObj.inUse = false;
    }
    activeShells.length = 0;
    pendingBlasts.length = 0;
    endBattleWind();
    for (const s of shellPool) {
      s.root.visible = false;
      s.inUse = false;
    }
    for (let pi = 0; pi < ALL_POOLS.length; pi++) {
      const pool = ALL_POOLS[pi];
      for (let i = 0; i < pool.items.length; i++) {
        const p = pool.items[i];
        p.active = false;
        p.mesh.visible = false;
        p.mat.opacity = 0;
        p.heroVfx = false;
      }
    }
  }

  function clear() {
    clearTransients();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTransients();
    spikeGeo.dispose();
    octaGeo.dispose();
    chunkGeo.dispose();
    shellGeo.dispose();
    shellTailGeo.dispose();
    ringGeo.dispose();
    rippleTex.dispose();
    hearthWaveTex.dispose();
    glowGeo.dispose();
    glowTex.dispose();
    fireGeo.dispose();
    fireTex.dispose();
    smokeTex.dispose();
    steamTex.dispose();
    sootTex.dispose();
    tracerGeo.dispose();
    snowGeo.dispose();
    moteGeo.dispose();
    wispGeo.dispose();
    speckTex.dispose();
    for (const mat of ownedMaterials) mat.dispose();
    ownedMaterials.length = 0;
    snowMat.dispose();
    moteMat.dispose();
    wispMat.dispose();
    if (group.parent && typeof group.parent.remove === 'function') {
      group.parent.remove(group);
    } else if (scene && typeof scene.remove === 'function') {
      scene.remove(group);
    }
  }

  return {
    group,
    spawnSteam,
    spawnCylinderSteam,
    spawnLocoTrail,
    spawnCylinderJet,
    spawnBrakeSparks,
    spawnMarchDust,
    spawnRifleBurst,
    spawnBuildBurst,
    spawnBreadHearthWave,
    spawnArtillery,
    spawnArtillerySalvo,
    spawnImpact,
    spawnVolley,
    spawnClash,
    spawnRailSnap,
    spawnLampBurst,
    spawnEmbers,
    spawnBuild,
    spawnBreadGlow,
    beginBattleWind,
    endBattleWind,
    setSeason,
    setCamera,
    setReducedMotion,
    isReducedMotion: () => reducedMotion,
    update,
    clearTransients,
    clear,
    dispose,
    // Read-only tuning/diagnostics for tests
    debug: {
      shellScale: SHELL_SCALE,
      impactPlumeHeight: IMPACT_PLUME_HEIGHT,
      impactPlumeLife: IMPACT_PLUME_LIFE,
      impactDebrisCount: IMPACT_DEBRIS_COUNT,
      volleyStreakCount: VOLLEY_STREAK_COUNT,
      pools: {
        puffs, smokes, flashes, spikes, sparks, debris, rings, warmRings,
        hearthWaves, tracers, glows, cores, hotSparks, soots, embers, cinders, streaks,
      },
      fireTex,
      smokeTex,
      steamTex,
      sootTex,
      hearthWaveTex,
      hungry: { smokePuffs: HUNGRY_SMOKE_PUFFS, ashFlakes: HUNGRY_ASH_FLAKES, color: HUNGRY_SMOKE_COLOR, ash: HUNGRY_ASH_COLOR },
      rippleTex,
      findWaterFlank,
      shellTrail: {
        pool: 'smokes', interval: SHELL_TRAIL_INTERVAL, s0: SHELL_TRAIL_S0, s1: SHELL_TRAIL_S1,
        o0: SHELL_TRAIL_O0, life: SHELL_TRAIL_LIFE, colors: SHELL_TRAIL_COLORS, aspect: SHELL_TRAIL_ASPECT,
        stopsAtFirstImpact: true, impactFade: SHELL_TRAIL_IMPACT_FADE, hush: SHELL_TRAIL_HUSH,
        muzzleJet: { life: MUZZLE_JET_LIFE, fadePow: MUZZLE_JET_FADE_POW, fadesAtFirstImpact: true },
      },
      smokeTiers: SMOKE_TIERS,
      smokeUnderfire: { color: SMOKE_UNDERFIRE, intensity: SMOKE_UNDERFIRE_INTENSITY, fade: SMOKE_UNDERFIRE_FADE },
      smokeSelfLit: SMOKE_SELF_LIT,
      furnaceLife: CORE_LIFE,
      furnace: { s0: FURNACE_S0, s1: FURNACE_S1, y0: FURNACE_Y0, y1: FURNACE_Y1, renderOrder: CORE_RENDER_ORDER },
      outwardEmbers: { count: OUTWARD_EMBER_COUNT, s0: OUTWARD_EMBER_S0, r: OUTWARD_EMBER_R, vy: OUTWARD_EMBER_VY },
      puffSegments: PUFF_SEGMENTS,
      plume: {
        minPuffs: PLUME_MIN_PUFFS, size: PLUME_PUFF_SIZE, s0: PLUME_S0, o0: PLUME_O0,
        color: PLUME_COLOR, colorTo: PLUME_COLOR_TO,
        colorMid: PLUME_COLOR_MID,
        belly: { count: BELLY_PUFF_COUNT, removed: true },
        rollJitter: SMOKE_ROLL_JITTER,
      },
      core: {
        count: CORE_COUNT, color: CORE_HOT, colorMid: CORE_MID, colorTo: CORE_TO, life: CORE_LIFE,
        o0: CORE_O0, satO0: CORE_SAT_O0, satScale: CORE_SAT_SCALE, spread: CORE_SPREAD,
        holdFrac: CORE_HOLD_FRAC, renderOrder: CORE_RENDER_ORDER, frontZ: CORE_FRONT_Z,
        blending: 'normal', toneMapped: true,
        hotSpark: { o0: HOT_SPARK_O0, scale: HOT_SPARK_SCALE, max: 1 },
        soot: {
          color: SOOT_CAP_COLOR, colorMid: SOOT_CAP_COLOR_MID, colorTo: SOOT_CAP_COLOR_TO,
          o0: SOOT_CAP_O0, s1Mult: SOOT_CAP_S1_MULT, renderOrder: CORE_RENDER_ORDER + 1,
        },
      },
      goldEmbers: {
        count: GOLD_EMBER_COUNT, color: GOLD_EMBER_COLOR, colorAlt: GOLD_EMBER_COLOR_ALT, aspect: GOLD_EMBER_ASPECT,
        life: GOLD_EMBER_LIFE, delay: GOLD_EMBER_DELAY, r: GOLD_EMBER_R, y: GOLD_EMBER_Y,
        streak: { width: STREAK_WIDTH, len: STREAK_LEN, lenPerSpeed: STREAK_LEN_PER_SPEED },
      },
      groundWaveColor: GROUND_WAVE_COLOR,
      ashDust: {
        color: ASH_DUST_COLOR, colorTo: ASH_DUST_COLOR_TO, o0: ASH_DUST_O0, s1Max: ASH_DUST_S1_MAX,
        landRing: { color: LAND_DUST_RING_COLOR, o0: LAND_DUST_RING_O0 },
        groundWave: { o0: GROUND_WAVE_O0, s1: GROUND_WAVE_S1 },
      },
      steamCaps: { steamO0: STEAM_O0_MAX, cylO0: CYL_STEAM_O0_MAX, volleyO0: VOLLEY_SMOKE_O0_MAX, s1Mul: STEAM_S1_MUL },
      lastEarthThrow,
      waterShock: {
        y: WATER_RING_Y, s1: WATER_RING_S1, life: WATER_RING_LIFE, o0: WATER_RING_O0, color: WATER_RING_COLOR,
        glowY: WATER_GLOW_Y, glowLife: WATER_GLOW_LIFE, glowRadius: WATER_GLOW_RADIUS,
        glowO0: WATER_GLOW_O0, glowColor: WATER_GLOW_COLOR, glowRenderOrder: WATER_GLOW_RENDER_ORDER,
        glowHold: WATER_GLOW_HOLD, mirrorO0: WATER_GLOW_MIRROR_O0, warmColor: WATER_RING_WARM,
        warmO0: WATER_RING_WARM_O0, depthTest: WATER_DEPTH_TEST, surfaceY: WATER_SURFACE_Y,
        ripple: { geometry: 'plane', texSize: RIPPLE_TEX_SIZE, blending: 'normal', toneMapped: true },
        pillar: { aspect: WATER_PILLAR_ASPECT, color: WATER_PILLAR_COLOR, o0: WATER_PILLAR_O0, life: WATER_PILLAR_LIFE },
      },
      emberWindow: EMBER_WINDOW,
      activeShells,
      shellPool,
      pendingBlasts,
      battleWind,
      lastImpact,
      smokeRamp: SMOKE_RAMP,
      rampColorAt: (u) => rampColorAt(u).getHex(),
      impactRingCount: IMPACT_RING_COUNT,
      impactClodCount: IMPACT_CLOD_COUNT,
      windMag: WIND_MAG,
      ambient: { snowMesh, motesMesh, wispsMesh, speckTex },
    },
  };
}
