import * as THREE from 'three';

const KINDS = ['capital', 'farmland', 'mine', 'works', 'hub', 'bridgehead', 'port', 'fort', 'soldiers', 'engine', 'wagon', 'loop'];
const COLORS = {
  ink: '#162e32', west: '#7fb3a8', east: '#8e2c1e', neutral: '#d7c19c', lozenge: '#2f3437',
  westRoof: '#3d6358', eastRoof: '#c94528', neutralRoof: '#8f7d62',
  westStand: '#1d4b4f', westStandRim: '#8fc4b8',
  eastStand: '#8e2c1e', eastStandRim: '#f2e8d4',
  neutralStand: '#e8dec8', neutralStandRim: '#c59b43',
  coldIron: '#20282c', lanternDark: '#435058', lanternDarkEmissive: '#1e282e', lanternLit: '#ffd466',
  brassCage: '#f2dc9f', brassCageEmissive: '#786238', brassCageLit: '#f8e6ab',
  ivory: '#f2ead9', plinthKeyline: '#f6eedc', cream: '#eadfc7', wood: '#866044', maple: '#b58a5a', stone: '#77756d', stoneLight: '#aaa396',
  brass: '#c59b43', wheat: '#d3ad61', iron: '#3f4e59', coal: '#30383d', slate: '#59656a', brick: '#a44b34',
  amber: '#ffc35a', windowGlow: '#ffc35a', windowLit: '#ffc35a', flame: '#ff702c', snow: '#f4f3ec', glass: '#39484a',
  sackLight: '#d8c08a', shellBrass: '#a8742c', ingotHighlight: '#e8e4d8',
  westLocoRim: '#4fa3a0', eastLocoRim: '#e84c36', eastLocoRimHi: '#ffdfa8', locoBoilerHi: '#ffd08a', fireboxGlow: '#ff9a3c',
  fireboxHot: '#ffbc58', brassBandGlow: '#e5ab3c', headlampWarm: '#ffe49a', headlampEmissive: '#ffd468', headlampCone: '#ffe69e',
  coldHearth: '#324858', shutterCool: '#626c72', shutterDark: '#54626b', creamCool: '#d5dad9', creamDark: '#c9d0d3', brickCool: '#8a5046', brickDark: '#784942', glassCool: '#2d3d44',
  portIceCool: '#98b4c2',
  // W10 1887 Habsburg architectural palette
  verdigrisDome: '#548e80', verdigrisDark: '#39675d', terracotta: '#9d4c35', mansardSlate: '#47545b',
  quayStone: '#8c8678', quayStoneDark: '#5e5b52', fortSnowMuted: '#b7c2c6', fortWallWinter: '#7e868a',
  shedGlass: '#4c5e68', sackOchre: '#c6a468',
};
const _sharedGeos = new Set();
const _sharedMats = new Set();
const _sharedGeoCache = new Map();
function sharedGeo(key, factory) {
  if (!_sharedGeoCache.has(key)) {
    const g = factory();
    _sharedGeos.add(g);
    _sharedGeoCache.set(key, g);
  }
  return _sharedGeoCache.get(key);
}
let _inkOutlineMat = null;
function getInkOutlineMat() {
  if (!_inkOutlineMat) {
    _inkOutlineMat = new THREE.MeshBasicMaterial({ color: COLORS.ink, side: THREE.BackSide });
    _sharedMats.add(_inkOutlineMat);
  }
  return _inkOutlineMat;
}
let _parchmentKeylineMat = null;
function getParchmentKeylineMat() {
  if (!_parchmentKeylineMat) {
    _parchmentKeylineMat = new THREE.MeshBasicMaterial({
      color: '#efe6d2',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    _sharedMats.add(_parchmentKeylineMat);
  }
  return _parchmentKeylineMat;
}
let _windowGridTex = null;
function getWindowGridTexture() {
  if (_windowGridTex) return _windowGridTex;
  // Pure-Node 32x48 multi-pane arched Habsburg mullioned window grid (white glass centers, dark wrought-iron mullions)
  const w = 32;
  const h = 48;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const border = x < 3 || x >= w - 3 || y < 3 || y >= h - 3;
      const vMullion = Math.abs(x - 15.5) < 1.6;
      const hMullion = Math.abs(y - 16) < 1.5 || Math.abs(y - 31) < 1.5;
      // Subtle arched top corners in upper band
      const dx = (u - 0.5) * 2;
      const archCut = v > 0.78 && (dx * dx + Math.pow((v - 0.78) / 0.22, 2)) > 1.08;
      const isFrame = border || vMullion || hMullion || archCut;
      const idx = (y * w + x) * 4;
      if (isFrame) {
        data[idx] = 44;
        data[idx + 1] = 48;
        data[idx + 2] = 52;
        data[idx + 3] = 255;
      } else {
        // Warm subtle inner pane gradient so glowing hearth windows read with depth
        const cx = Math.abs(((x % 14) - 7) / 7);
        const cy = Math.abs(((y % 15) - 7.5) / 7.5);
        const shade = Math.round(255 - (cx * 18 + cy * 16));
        data[idx] = shade;
        data[idx + 1] = Math.max(0, shade - 4);
        data[idx + 2] = Math.max(0, shade - 14);
        data[idx + 3] = 255;
      }
    }
  }
  _windowGridTex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  _windowGridTex.minFilter = THREE.LinearFilter;
  _windowGridTex.magFilter = THREE.LinearFilter;
  _windowGridTex.generateMipmaps = false;
  _windowGridTex.needsUpdate = true;
  return _windowGridTex;
}
function addInkOutline(parent, target, scale = 1.09) {
  const hull = new THREE.Mesh(target.geometry, getInkOutlineMat());
  hull.position.copy(target.position);
  hull.rotation.copy(target.rotation);
  if (typeof scale === 'number') {
    hull.scale.set(target.scale.x * scale, target.scale.y * scale, target.scale.z * scale);
  } else {
    hull.scale.set(target.scale.x * scale[0], target.scale.y * scale[1], target.scale.z * scale[2]);
  }
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.userData.inkOutline = true;
  parent.add(hull);
  return hull;
}
function addParchmentKeyline(parent, target, scale = 1.16) {
  const hull = new THREE.Mesh(target.geometry, getParchmentKeylineMat());
  hull.position.copy(target.position);
  hull.rotation.copy(target.rotation);
  if (typeof scale === 'number') {
    hull.scale.set(target.scale.x * scale, target.scale.y * scale, target.scale.z * scale);
  } else {
    hull.scale.set(target.scale.x * scale[0], target.scale.y * scale[1], target.scale.z * scale[2]);
  }
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.userData.rimStrip = true;
  hull.userData.parchmentKeyline = true;
  parent.add(hull);
  return hull;
}
// W11 weathered miniature grit: one shared pure-JS 256² stone / brick-course / soot-pit bump map
// (module singleton like the window grid; never disposed per-model, so disposeMeshes stays safe)
const _sharedTexs = new Set();
const MASONRY_GRIT_KINDS = new Set(['capital', 'farmland', 'mine', 'works', 'hub', 'bridgehead', 'port', 'fort']);
let _masonryGritTex = null;
function gritHash(x, y, salt) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function getMasonryGritTexture() {
  if (_masonryGritTex) return _masonryGritTex;
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  const COURSE = 16;
  const BRICK = 32;
  for (let y = 0; y < n; y++) {
    const row = Math.floor(y / COURSE);
    const fy = y - row * COURSE;
    const shift = (row % 2) * (BRICK / 2);
    for (let x = 0; x < n; x++) {
      const bx = Math.floor(((x + shift) % n) / BRICK);
      const fx = (x + shift) % BRICK;
      const mortarY = Math.min(fy, COURSE - 1 - fy);
      const mortarX = Math.min(fx, BRICK - 1 - fx);
      const mortar = Math.max(0, 1 - Math.min(mortarY, mortarX) / 1.6);
      // per-stone face tilt + chipped tooth, soot pits & fine grain
      const stone = gritHash(bx, row, 3) * 0.16 + (fx / BRICK - 0.5) * (gritHash(bx, row, 5) - 0.5) * 0.16;
      const grain = (gritHash(x, y, 7) - 0.5) * 0.18 + (gritHash(x >> 1, y >> 1, 9) - 0.5) * 0.14;
      const pit = gritHash(x, y, 11) < 0.012 ? 0.35 : 0;
      const chip = mortar > 0 ? 0 : (gritHash(x >> 2, y >> 2, 13) < 0.05 ? 0.12 : 0);
      const h = Math.max(0, Math.min(1, 0.62 + stone + grain - mortar * 0.42 - pit - chip));
      const o = (y * n + x) * 4;
      const v = Math.round(h * 255);
      data[o] = v; data[o + 1] = v; data[o + 2] = v; data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  _masonryGritTex = tex;
  _sharedTexs.add(tex);
  return tex;
}
// Matte masonry walls, roofs, forts, docks & plinths only: skips ink hulls, glows/windows (emissive),
// textured window grids, transparent/spill/rim layers and anything metallic or glossy.
function applyMasonryGrit(root) {
  const tex = getMasonryGritTexture();
  root.traverse((o) => {
    if (!o.isMesh || o.userData.inkOutline || o.userData.spillDisc || o.userData.rimStrip) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || !m.isMeshStandardMaterial || _sharedMats.has(m) || m.userData.masonryGrit) continue;
      if (m.transparent || m.map || m.emissiveMap || m.metalness > 0.16 || m.roughness < 0.7) continue;
      if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.001) continue;
      const h = gritHash(Math.round(m.color.r * 255), Math.round(m.color.g * 255), Math.round(m.color.b * 255));
      m.bumpMap = tex;
      m.bumpScale = 0.03 + h * 0.015;
      m.roughness = Math.min(0.94, Math.max(0.84, m.roughness + 0.06));
      m.userData.masonryGrit = true;
      m.needsUpdate = true;
    }
  });
}
let _spillTex = null;
function getSpillTexture() {
  if (_spillTex) return _spillTex;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const r = Math.min(1, Math.hypot(dx, dy));
      const falloff = Math.pow(1 - r, 1.45);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = Math.round(192 + 52 * (1 - r));
      data[idx + 2] = Math.round(78 + 104 * (1 - r) * (1 - r));
      data[idx + 3] = Math.round(255 * falloff);
    }
  }
  _spillTex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  _spillTex.minFilter = THREE.LinearFilter;
  _spillTex.magFilter = THREE.LinearFilter;
  _spillTex.needsUpdate = true;
  return _spillTex;
}
const factionColor = (side) => side === 'west' ? COLORS.west : side === 'east' ? COLORS.east : COLORS.neutral;
const roofColor = (side) => side === 'west' ? COLORS.westRoof : side === 'east' ? COLORS.eastRoof : COLORS.neutralRoof;
const standColor = (side) => side === 'west' ? COLORS.westStand : side === 'east' ? COLORS.eastStand : COLORS.neutralStand;
const standRimColor = (side) => side === 'west' ? COLORS.westStandRim : side === 'east' ? COLORS.eastStandRim : COLORS.neutralStandRim;
const material = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.08, ...opts });
const glowingMaterial = (color, intensity = 0) => material(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.7 });

function mesh(parent, geometry, mat, at = [0, 0, 0], rotation = [0, 0, 0], scale) {
  const object = new THREE.Mesh(geometry, mat);
  object.position.set(...at);
  object.rotation.set(...rotation);
  if (scale) object.scale.set(...scale);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}
function box(parent, size, mat, at, rotation) {
  return mesh(parent, new THREE.BoxGeometry(...size), mat, at, rotation);
}
function cylinder(parent, rTop, rBottom, height, mat, at, segments = 10, rotation = [0, 0, 0]) {
  return mesh(parent, new THREE.CylinderGeometry(rTop, rBottom, height, segments), mat, at, rotation);
}
function industrialChimney(parent, { x, z, baseY, height, radius = 0.14, brick = true }) {
  const brickwork = material(brick ? '#6f3b2e' : COLORS.iron);
  const crown = material(brick ? '#4e322b' : COLORS.stoneLight);
  const band = material('#162e32', { metalness: 0.28, roughness: 0.58 });
  const top = baseY + height;
  cylinder(parent, radius * 0.72, radius, height, brickwork, [x, baseY + height / 2, z], 10);
  for (const f of [0.3, 0.66]) {
    const y = baseY + height * f;
    mesh(parent, new THREE.TorusGeometry(radius * (1 - f * 0.12), 0.018, 5, 12), band, [x, y, z], [Math.PI / 2, 0, 0]);
  }
  cylinder(parent, radius * 0.93, radius * 0.84, 0.055, crown, [x, top - 0.01, z], 10);
  cylinder(parent, radius * 1.13, radius * 0.96, 0.07, crown, [x, top + 0.035, z], 10);
  const vent = mesh(parent, new THREE.CylinderGeometry(radius * 0.57, radius * 0.66, 0.055, 10, 1, true), material('#101a1c'), [x, top + 0.05, z]);
  vent.userData.chimneyVent = true;
  const hearth = cylinder(parent, radius * 0.31, radius * 0.38, 0.018, glowingMaterial('#ff8a32', 0), [x, top + 0.016, z], 8);
  hearth.userData.hearthVent = true;
  return { vent, hearth };
}
function sphere(parent, radius, mat, at, scale = [1, 1, 1]) {
  return mesh(parent, new THREE.SphereGeometry(radius, 8, 6), mat, at, [0, 0, 0], scale);
}
function group(parent, at = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  return g;
}
function flagShape(side) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(0.31, 0); shape.lineTo(0.31, 0.17);
  if (side === 'west') { shape.lineTo(0.20, 0.13); shape.lineTo(0.10, 0.17); }
  else shape.lineTo(0, 0.17);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
function makeFlag(parent, at, side, size = [0.31, 0.17]) {
  const root = group(parent);
  root.position.set(...at);
  const poleHeight = size[1] + 0.16;
  cylinder(root, 0.012, 0.012, poleHeight, material(COLORS.ink), [0.01, poleHeight / 2, 0], 6);
  const cloth = mesh(root, flagShape(side), material(factionColor(side), { side: THREE.DoubleSide }), [0, size[1] + 0.04, 0]);
  cloth.userData.ownerBanner = true;
  const stripeA = box(root, [0.19, 0.025, 0.008], material(COLORS.ivory), [0.16, size[1] + 0.145, 0.008]);
  const stripeB = box(root, [0.19, 0.025, 0.008], material(COLORS.ivory), [0.16, size[1] + 0.085, 0.008]);
  stripeA.userData.flagStripe = true; stripeB.userData.flagStripe = true;
  const flag = { root, cloth, stripes: [stripeA, stripeB], side };
  setFlagOwner(flag, side);
  return flag;
}
function setFlagOwner(flag, side) {
  if (!flag) return;
  flag.side = side;
  flag.cloth.geometry.dispose();
  flag.cloth.geometry = flagShape(side);
  flag.cloth.material.color.set(factionColor(side));
  flag.stripes[0].visible = side === 'west' || side === 'east';
  flag.stripes[1].visible = side === 'east';
  if (side === 'neutral') {
    if (!flag.neutralMark) {
      const lozenge = box(flag.root, [0.075, 0.075, 0.012], material(COLORS.lozenge), [0.16, 0.125, 0.012], [0, 0, Math.PI / 4]);
      lozenge.userData.neutralMark = true;
      flag.neutralMark = lozenge;
    }
  } else if (flag.neutralMark) {
    flag.root.remove(flag.neutralMark);
    flag.neutralMark.geometry.dispose();
    flag.neutralMark = null;
  }
}
function plinth(parent, width, depth, height = 0.12) {
  box(parent, [width, height * 0.7, depth], material(COLORS.stone), [0, height * 0.35, 0]);
  box(parent, [width * 0.96, height * 0.3, depth * 0.96], material(COLORS.stoneLight), [0, height * 0.85, 0]);
  const top = box(parent, [width * 0.9, 0.02, depth * 0.9], material(COLORS.stone), [0, height - 0.01, 0]);
  top.userData.snowSurface = true;
  const snow = box(parent, [width * 0.86, 0.025, depth * 0.86], material(COLORS.snow), [0, height + 0.0125, 0]);
  snow.userData.frostCap = true;
  return height;
}
function roof(parent, width, depth, height, mat, at, westStepped = false) {
  const roofGroup = group(parent, at);
  if (westStepped) {
    box(roofGroup, [width, height * 0.55, depth], mat, [0, height * 0.25, 0]);
    box(roofGroup, [width * 0.78, height * 0.4, depth], mat, [0, height * 0.72, 0]);
  } else {
    mesh(roofGroup, new THREE.ConeGeometry(1, 1, 4), mat, [0, height / 2, 0], [0, Math.PI / 4, 0], [width * 0.72, height, depth * 0.72]);
  }
  const cap = box(roofGroup, [width * 0.78, 0.025, depth * 0.28], material(COLORS.snow), [0, height + 0.012, -depth * 0.2]);
  cap.userData.frostCap = true;
  return roofGroup;
}
function markFaction(object) { object.userData.ownerPaint = true; return object; }
function markRoof(object) { object.userData.ownerRoof = true; return object; }
function markStand(object) { object.userData.ownerStand = true; return object; }
function markStandRim(object) { object.userData.ownerStandRim = true; return object; }
function ownerPaint(root, side) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.inkOutline) return;
    if (o.userData.ownerStandRim) o.material.color.set(standRimColor(side));
    else if (o.userData.ownerStand) o.material.color.set(standColor(side));
    else if (o.userData.ownerRoof) o.material.color.set(roofColor(side));
    else if (o.userData.ownerPaint) o.material.color.set(factionColor(side));
  });
  if (root.userData.circleStand) root.userData.circleStand.visible = side !== 'neutral';
  if (root.userData.octagonStand) root.userData.octagonStand.visible = side === 'neutral';
  if (root.userData.soldierHeadgearSets) {
    for (const set of root.userData.soldierHeadgearSets) {
      if (set.west) set.west.visible = side === 'west';
      if (set.east) set.east.visible = side === 'east';
      if (set.neutral) set.neutral.visible = side === 'neutral';
    }
  }
  if (root.userData.mainFlag) setFlagOwner(root.userData.mainFlag, side);
}
function addWindow(root, at, scale = 1, dims = null) {
  const w = dims ? dims[0] : 0.17 * scale;
  const h = dims ? dims[1] : 0.22 * scale;
  const winTex = getWindowGridTexture();
  const mat = material(COLORS.glass, {
    map: winTex,
    emissive: COLORS.windowGlow,
    emissiveMap: winTex,
    emissiveIntensity: 0,
    roughness: 0.42,
  });
  const win = mesh(root, sharedGeo('unit-window-box', () => new THREE.BoxGeometry(1, 1, 1)), mat, at, [0, 0, 0], [w, h, 0.028]);
  win.userData.windowPane = true;
  return win;
}
function addMansardRoof(parent, width, depth, height, upperMat, at, markOwnerRoof = false) {
  const g = group(parent, at);
  const slateMat = material(COLORS.mansardSlate, { roughness: 0.78, metalness: 0.12 });
  // Lower steep Habsburg slate mansard skirt
  const skirt = mesh(
    g,
    sharedGeo('mansard-skirt', () => new THREE.CylinderGeometry(0.58, 0.74, 1, 4)),
    slateMat,
    [0, height * 0.34, 0],
    [0, Math.PI / 4, 0],
    [width * 1.02, height * 0.68, depth * 1.02],
  );
  // Crisp limestone cornice ledge below the mansard eaves
  mesh(
    g,
    sharedGeo('unit-box', () => new THREE.BoxGeometry(1, 1, 1)),
    material(COLORS.stoneLight),
    [0, 0.012, 0],
    [0, 0, 0],
    [width * 1.05, 0.028, depth * 1.05],
  );
  // Upper pitched terracotta/faction hip crown
  const crown = mesh(
    g,
    sharedGeo('mansard-crown', () => new THREE.ConeGeometry(0.76, 1, 4)),
    upperMat,
    [0, height * 0.88, 0],
    [0, Math.PI / 4, 0],
    [width * 0.76, height * 0.56, depth * 0.76],
  );
  if (markOwnerRoof) markRoof(crown);
  // Subtle brass ridge crest
  mesh(
    g,
    sharedGeo('unit-box', () => new THREE.BoxGeometry(1, 1, 1)),
    material(COLORS.brass, { metalness: 0.42, roughness: 0.42 }),
    [0, height * 1.15, 0],
    [0, 0, 0],
    [width * 0.24, 0.022, 0.024],
  );
  const cap = mesh(
    g,
    sharedGeo('unit-box', () => new THREE.BoxGeometry(1, 1, 1)),
    material(COLORS.snow),
    [0, height * 1.12, -depth * 0.14],
    [0, 0, 0],
    [width * 0.62, 0.024, depth * 0.24],
  );
  cap.userData.frostCap = true;
  void skirt;
  return g;
}
function addVerdigrisSpire(parent, at, radius = 0.095, shaftH = 0.26, spireH = 0.36) {
  const g = group(parent, at);
  const shaft = mesh(
    g,
    sharedGeo('spire-shaft', () => new THREE.CylinderGeometry(0.88, 1.0, 1, 8)),
    material(COLORS.cream),
    [0, shaftH * 0.5, 0],
    [0, 0, 0],
    [radius, shaftH, radius],
  );
  addInkOutline(g, shaft, 1.08);
  const collar = mesh(
    g,
    sharedGeo('spire-collar', () => new THREE.CylinderGeometry(1.12, 1.02, 1, 8)),
    material(COLORS.verdigrisDark, { roughness: 0.62, metalness: 0.22 }),
    [0, shaftH + 0.025, 0],
    [0, 0, 0],
    [radius, 0.05, radius],
  );
  const needle = mesh(
    g,
    sharedGeo('spire-needle', () => new THREE.ConeGeometry(1, 1, 8)),
    material(COLORS.verdigrisDome, { roughness: 0.56, metalness: 0.24 }),
    [0, shaftH + 0.04 + spireH * 0.5, 0],
    [0, 0, 0],
    [radius * 0.96, spireH, radius * 0.96],
  );
  addInkOutline(g, needle, 1.08);
  mesh(
    g,
    sharedGeo('spire-finial', () => new THREE.CylinderGeometry(0.008, 0.014, 0.11, 6)),
    material(COLORS.brass, { metalness: 0.5, roughness: 0.34 }),
    [0, shaftH + 0.04 + spireH + 0.045, 0],
  );
  void collar;
  return g;
}
function addVerdigrisDome(parent, at, radius = 0.17, drumH = 0.12) {
  const g = group(parent, at);
  const drum = mesh(
    g,
    sharedGeo('dome-drum', () => new THREE.CylinderGeometry(0.92, 1.05, 1, 10)),
    material(COLORS.cream),
    [0, drumH * 0.5, 0],
    [0, 0, 0],
    [radius, drumH, radius],
  );
  addInkOutline(g, drum, 1.07);
  const domeMat = material(COLORS.verdigrisDome, { roughness: 0.54, metalness: 0.25 });
  const dome = mesh(
    g,
    sharedGeo('dome-shell', () => new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    domeMat,
    [0, drumH, 0],
    [0, 0, 0],
    [radius * 1.04, radius * 0.88, radius * 1.04],
  );
  addInkOutline(g, dome, 1.07);
  // Subtle copper cupola lantern + brass finial
  mesh(
    g,
    sharedGeo('dome-cupola', () => new THREE.CylinderGeometry(0.28, 0.34, 1, 8)),
    material(COLORS.verdigrisDark, { roughness: 0.58, metalness: 0.26 }),
    [0, drumH + radius * 0.88, 0],
    [0, 0, 0],
    [radius, radius * 0.42, radius],
  );
  mesh(
    g,
    sharedGeo('dome-finial', () => new THREE.CylinderGeometry(0.01, 0.018, 0.14, 6)),
    material(COLORS.brass, { metalness: 0.5, roughness: 0.32 }),
    [0, drumH + radius * 1.15, 0],
  );
  return { group: g, dome };
}
function addTrainShedVault(parent, at, { width = 0.84, depth = 0.28, wallH = 0.22, archR = 0.15, ribs = 4, glowWindows = null } = {}) {
  const g = group(parent, at);
  const ironMat = material(COLORS.ink, { roughness: 0.62, metalness: 0.34 });
  const glassMat = material(COLORS.shedGlass, { roughness: 0.36, metalness: 0.18 });
  const unitBox = sharedGeo('unit-box', () => new THREE.BoxGeometry(1, 1, 1));
  // Low stone/iron perimeter side walls along the shed length
  for (const sz of [-1, 1]) {
    mesh(g, unitBox, material(COLORS.stone), [0, wallH * 0.5, sz * (depth * 0.5 - 0.018)], [0, 0, 0], [width, wallH, 0.036]);
  }
  // Vaulted barrel roof shell (half cylinder along X)
  const vault = mesh(
    g,
    sharedGeo('shed-vault', () => new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, Math.PI)),
    glassMat,
    [0, wallH, 0],
    [0, 0, Math.PI / 2],
    [archR, width * 0.96, depth * 0.5],
  );
  addInkOutline(g, vault, 1.05);
  // Wrought-iron structural rib arches
  const ribGeo = sharedGeo('shed-rib', () => new THREE.TorusGeometry(1, 0.095, 5, 12, Math.PI));
  for (let i = 0; i < ribs; i++) {
    const rx = ribs > 1 ? -width * 0.46 + (i / (ribs - 1)) * (width * 0.92) : 0;
    mesh(g, ribGeo, ironMat, [rx, wallH, 0], [0, Math.PI / 2, 0], [depth * 0.52, archR * 1.06, 1]);
  }
  // Raised iron-and-glass clerestory ridge monitor
  mesh(g, unitBox, ironMat, [0, wallH + archR + 0.025, 0], [0, 0, 0], [width * 0.86, 0.042, depth * 0.24]);
  // Glazed arched train-shed gable windows on both ends
  for (const sx of [-1, 1]) {
    const gable = addWindow(g, [sx * (width * 0.49), wallH + archR * 0.22, 0], 1, [0.03, archR * 1.18]);
    gable.rotation.y = Math.PI / 2;
    gable.scale.set(depth * 0.72, archR * 1.18, 0.028);
    if (glowWindows) glowWindows.push(gable);
  }
  return g;
}
function addSpill(root, x, z, radius = 0.16, yPos = 0.152) {
  const spillMat = new THREE.MeshBasicMaterial({
    color: COLORS.windowGlow,
    map: getSpillTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const spill = mesh(root, new THREE.CircleGeometry(radius, 20), spillMat, [x, yPos, z], [-Math.PI / 2, 0, 0]);
  spill.castShadow = false;
  spill.receiveShadow = false;
  spill.renderOrder = 2;
  spill.visible = false;
  spill.userData.spillDisc = true;
  return spill;
}
function makeCapital(root, side, state) {
  const y = plinth(root, 2.5, 1.6, 0.14);
  const blocks = [
    { id: 'bakery', x: -0.87, z: -0.45, w: 0.54, h: 0.48, d: 0.42 },
    { id: 'market', x: -0.31, z: -0.45, w: 0.48, h: 0.43, d: 0.4 },
    { id: 'tram', x: 0.34, z: -0.43, w: 0.5, h: 0.51, d: 0.43 },
    { id: 'foundry', x: -0.67, z: 0.43, w: 0.59, h: 0.54, d: 0.48 },
    { id: 'cathedral', x: 0.53, z: 0.43, w: 0.7, h: 0.62, d: 0.55 },
  ];
  const windows = [];
  const shopShutters = [];
  const blockBodies = [];
  const ovens = [];
  const lanterns = group(root);
  lanterns.name = 'capital-roof-lanterns';
  const roofLanterns = [];
  const lanternSpills = [];
  // Grounded front esplanade curb framing the 5 countable brass-framed beacon lanterns
  box(lanterns, [2.76, 0.14, 0.36], material(COLORS.stone), [0, 0.07, 0.93]);
  box(lanterns, [2.72, 0.028, 0.32], material(COLORS.stoneLight), [0, 0.148, 0.93]);
  blocks.forEach((b, i) => {
    const bg = group(root, [b.x, 0, b.z]);
    const blockBody = box(bg, [b.w, b.h, b.d], i === 3 ? material(COLORS.brick) : material(COLORS.cream), [0, y + b.h / 2, 0]);
    blockBodies.push({ block: i, mesh: blockBody, isBrick: i === 3 });
    addInkOutline(bg, blockBody, 1.07);
    const roofMat = i === 3 ? material(COLORS.iron) : material(i === 1 ? COLORS.terracotta : roofColor(side));
    const cityRoof = i === 3
      ? roof(bg, b.w * 1.08, b.d * 1.1, 0.22, roofMat, [0, y + b.h, 0], false)
      : addMansardRoof(bg, b.w * 1.06, b.d * 1.08, 0.24, roofMat, [0, y + b.h, 0], i !== 1);
    if (i === 3) {
      cityRoof.traverse((o) => { if (o.isMesh && !o.userData.frostCap && i !== 3) markRoof(o); });
    }
    const winW = Math.min(0.24, b.w * 0.34);
    const winH = Math.min(0.26, b.h * 0.40);
    for (const faceZ of [-b.d / 2 - 0.018, b.d / 2 + 0.018]) {
      for (const dx of [-b.w * 0.24, b.w * 0.24]) {
        windows.push({ block: i, pane: addWindow(bg, [dx, y + b.h * 0.50, faceZ], 1, [winW, winH]) });
      }
      // Second-story Habsburg mansard/attic dormer window pane on taller civic facades
      if (i === 1 || i === 2 || i === 4) {
        windows.push({ block: i, pane: addWindow(bg, [0, y + b.h * 0.84, faceZ], 1, [winW * 0.82, winH * 0.62]) });
      }
    }
    if (i < 3) {
      for (const faceZ of [-b.d / 2 - 0.04, b.d / 2 + 0.04]) {
        shopShutters.push(box(bg, [0.068, 0.19, 0.025], material(COLORS.wood), [b.w * 0.36, y + b.h * 0.55, faceZ]));
      }
    }
    if (i === 0) {
      for (const sgn of [-1, 1]) {
        box(bg, [0.16, 0.19, 0.042], material(COLORS.ink), [0, y + 0.105, sgn * (b.d / 2 + 0.025)]);
        const oven = box(bg, [0.13, 0.10, 0.020], glowingMaterial(COLORS.windowGlow, 0), [0, y + 0.28, sgn * (b.d / 2 + 0.042)]);
        oven.userData.oven = true;
        ovens.push(oven);
        if (sgn === 1) state.oven = oven;
      }
      // Striped bakery awning + miniature baker figure outside block 1 (+Z street face)
      const awning = group(bg, [0, y + 0.255, b.d / 2 + 0.105]);
      awning.name = 'bakery-awning';
      const stripeCount = 5;
      const stripeW = (b.w * 0.90) / stripeCount;
      for (let sIdx = 0; sIdx < stripeCount; sIdx++) {
        const sx = (sIdx - (stripeCount - 1) * 0.5) * stripeW;
        const stripeCol = sIdx % 2 === 0 ? COLORS.ivory : (side === 'east' ? COLORS.eastRoof : COLORS.brick);
        box(awning, [stripeW * 0.98, 0.026, 0.19], material(stripeCol), [sx, 0, 0], [0.28, 0, 0]);
      }
      box(awning, [b.w * 0.92, 0.028, 0.018], material(COLORS.ink), [0, -0.024, 0.095]);
      const baker = group(bg, [0.15, y, b.d / 2 + 0.23]);
      baker.name = 'bakery-baker';
      const coat = cylinder(baker, 0.042, 0.052, 0.15, material(COLORS.ivory), [0, 0.075, 0], 7);
      addInkOutline(baker, coat, 1.10);
      const apron = box(baker, [0.068, 0.10, 0.022], material(COLORS.ink), [0, 0.065, 0.040]);
      apron.userData.bakerApron = true;
      const head = sphere(baker, 0.042, material(COLORS.cream), [0, 0.185, 0]);
      addInkOutline(baker, head, 1.10);
      cylinder(baker, 0.038, 0.034, 0.068, material(COLORS.snow), [0, 0.242, 0], 7); // iconic baker's toque
      box(baker, [0.088, 0.018, 0.058], material(COLORS.wood), [-0.02, 0.105, 0.072]); // loaf tray
      box(baker, [0.068, 0.028, 0.036], material(COLORS.amber), [-0.02, 0.125, 0.072]); // warm golden loaf
      state.baker = baker;
    }
    if (i === 3) state.production.push(industrialChimney(bg, { x: b.w * 0.31, z: 0.04, baseY: y + b.h, height: 0.48, radius: 0.105 }).hearth);
    // Offset capital window spill discs +0.28 toward +Z so warm light visibly spills onto street/snow!
    state.spills.push(addSpill(root, b.x, b.z + 0.28, i === 4 ? 0.34 : 0.30, 0.172));

    // 5 Countable Slender 1887 Habsburg Embankment Gas Streetlamps along the front esplanade
    // Clear of foundry chimney, dome speculars, and clock tower; crisp lit/unlit contrast at 1440x900 & 1280x720.
    const lx = (i - 2) * 0.54;
    const lz = 0.93;
    const ironLampMat = material(COLORS.ink, { roughness: 0.54, metalness: 0.34 });
    // Small cast-iron stepped plinth base seated on the esplanade curb (y = 0.162)
    cylinder(lanterns, 0.050, 0.064, 0.044, ironLampMat, [lx, 0.184, lz], 8);
    cylinder(lanterns, 0.036, 0.048, 0.034, ironLampMat, [lx, 0.222, lz], 8);
    // Tapered fluted wrought-iron post (height 0.44) + period 1887 lamplighter ladder bar
    const post = cylinder(lanterns, 0.017, 0.028, 0.44, ironLampMat, [lx, 0.452, lz], 8);
    box(lanterns, [0.092, 0.011, 0.011], ironLampMat, [lx, 0.616, lz]);
    cylinder(lanterns, 0.040, 0.020, 0.030, ironLampMat, [lx, 0.674, lz], 6);

    // Delicate hexagonal tapered brass-and-iron lantern head (outer radius ~0.082, glass core <= 0.094 bounding radius)
    const globeY = 0.752;
    const cageMat = material(COLORS.brassCage, {
      roughness: 0.34,
      metalness: 0.40,
      emissive: COLORS.brassCageEmissive,
      emissiveIntensity: 0.38,
    });
    const collar = cylinder(lanterns, 0.056, 0.044, 0.020, cageMat, [lx, globeY - 0.064, lz], 6);
    collar.userData.lanternCollar = true;
    const globe = mesh(
      lanterns,
      new THREE.CylinderGeometry(0.076, 0.052, 0.110, 6),
      glowingMaterial(COLORS.lanternLit, 0),
      [lx, globeY, lz],
    );
    globe.userData.roofLantern = true;
    globe.userData.lanternIndex = i;
    addInkOutline(lanterns, globe, 1.07);

    // Delicate hexagonal brass eaves rim + 6 slim tapered corner mullions
    const eavesRing = cylinder(lanterns, 0.084, 0.078, 0.017, cageMat, [lx, globeY + 0.060, lz], 6);
    eavesRing.userData.lanternCage = true;
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const rMid = 0.069;
      const mullion = mesh(
        lanterns,
        sharedGeo('gaslamp-mullion', () => new THREE.CylinderGeometry(0.0055, 0.0055, 0.118, 4)),
        cageMat,
        [lx + Math.cos(ang) * rMid, globeY, lz + Math.sin(ang) * rMid],
        [Math.sin(ang) * 0.21, 0, -Math.cos(ang) * 0.21],
      );
      mullion.userData.lanternCage = true;
    }
    // Subtle dark pitched hexagonal hood cap + brass vent collar + slender finial spike
    const hood = mesh(
      lanterns,
      sharedGeo('gaslamp-hood', () => new THREE.ConeGeometry(0.086, 0.054, 6)),
      ironLampMat,
      [lx, globeY + 0.094, lz],
    );
    hood.userData.lanternCage = true;
    const vent = cylinder(lanterns, 0.022, 0.028, 0.016, cageMat, [lx, globeY + 0.124, lz], 6);
    vent.userData.lanternCage = true;
    const finial = cylinder(lanterns, 0.004, 0.010, 0.042, ironLampMat, [lx, globeY + 0.148, lz], 6);
    finial.userData.lanternCage = true;

    const lSpill = addSpill(lanterns, lx, lz + 0.02, 0.21, 0.166);
    lSpill.userData.lanternSpill = true;
    lanternSpills.push(lSpill);

    roofLanterns.push({ block: i, post, globe, cageMat, spill: lSpill });
  });
  state.ovens = ovens;
  // W10: Perimeter courtyard wings & arched wrought-iron railway train shed strictly inside the 2.5 x 1.6 plinth
  const courtyardGroup = group(root);
  courtyardGroup.name = 'capital-habsburg-courtyard';
  const unitBox = sharedGeo('unit-box', () => new THREE.BoxGeometry(1, 1, 1));
  const wingCreamMat = material(COLORS.cream);
  const wingSlateMat = material(COLORS.mansardSlate);
  const wingTerracottaMat = material(COLORS.terracotta);
  // West & east low perimeter courtyard arcade wings linking north and south blocks
  for (const [wx, wz, ww, wd, roofM] of [
    [-1.11, -0.02, 0.20, 0.56, wingTerracottaMat],
    [1.06, -0.02, 0.22, 0.62, wingSlateMat],
    [-0.02, 0.56, 0.36, 0.20, wingTerracottaMat],
  ]) {
    const wing = mesh(courtyardGroup, unitBox, wingCreamMat, [wx, y + 0.14, wz], [0, 0, 0], [ww, 0.28, wd]);
    addInkOutline(courtyardGroup, wing, 1.06);
    mesh(courtyardGroup, unitBox, roofM, [wx, y + 0.30, wz], [0, 0, 0], [ww * 1.06, 0.048, wd * 1.06]);
    // Recessed dark archway opening on the courtyard-facing wall
    mesh(courtyardGroup, unitBox, material(COLORS.ink), [wx, y + 0.09, wz + wd * 0.5 + 0.008], [0, 0, 0], [ww * 0.42, 0.14, 0.016]);
  }
  // Arched wrought-iron railway train shed tucked along the northern depot edge (clear of rails & front beacons)
  const shedWinList = [];
  const trainShed = addTrainShedVault(root, [0.02, y, -0.66], {
    width: 0.78,
    depth: 0.24,
    wallH: 0.18,
    archR: 0.13,
    ribs: 4,
    glowWindows: shedWinList,
  });
  trainShed.name = 'capital-railway-train-shed';
  for (const pane of shedWinList) windows.push({ block: 2, pane });

  if (side === 'west') {
    // Baroque verdigris dome + slender Danube church spire are the West capital's 1887 Buda skyline signature
    const dx = 0.53, z = 0.43;
    const drum = cylinder(root, 0.2, 0.24, 0.17, material(COLORS.cream), [dx, 1.15, z], 10);
    addInkOutline(root, drum, 1.07);
    const dome = markFaction(sphere(root, 0.21, material(COLORS.verdigrisDome, { roughness: 0.52, metalness: 0.24 }), [dx, 1.31, z], [1, 0.78, 1]));
    addInkOutline(root, dome, 1.07);
    // Oxidized copper lantern cupola + brass finial atop the Baroque dome
    cylinder(root, 0.068, 0.082, 0.11, material(COLORS.verdigrisDark, { roughness: 0.56, metalness: 0.26 }), [dx, 1.48, z], 8);
    cylinder(root, 0.022, 0.036, 0.22, material(COLORS.brass, { metalness: 0.48, roughness: 0.34 }), [dx, 1.60, z], 8);
    // Slender Gothic/Baroque church spire flanking Buda's civic quarter (evoking Matthias Church)
    const spire = addVerdigrisSpire(root, [-0.31, y + 0.56, -0.45], 0.088, 0.24, 0.42);
    spire.name = 'buda-church-spire';
  } else {
    // East clock tower with mansard roof, verdigris cupola needle & civic bell spire (Szolnok 1887 skyline)
    const tower = box(root, [0.3, 0.88, 0.3], material(COLORS.cream), [0.55, 0.61, 0.43]);
    addInkOutline(root, tower, 1.07);
    const towerRoof = roof(root, 0.38, 0.38, 0.24, material(roofColor(side)), [0.55, 1.05, 0.43]);
    towerRoof.traverse((o) => { if (o.isMesh && !o.userData.frostCap) markRoof(o); });
    // Oxidized verdigris copper imperial cupola & finial crowning the clock tower
    const cupola = addVerdigrisDome(root, [0.55, 1.24, 0.43], 0.11, 0.06);
    cupola.group.name = 'szolnok-verdigris-cupola';
    const spire = addVerdigrisSpire(root, [0.34, y + 0.64, -0.43], 0.082, 0.20, 0.38);
    spire.name = 'szolnok-church-spire';
    for (const sgn of [-1, 1]) {
      cylinder(root, 0.105, 0.105, 0.025, material(COLORS.ivory), [0.55, 0.73, 0.43 + sgn * 0.158], 12, [Math.PI / 2, 0, 0]);
      box(root, [0.012, 0.07, 0.014], material(COLORS.ink), [0.55, 0.74, 0.43 + sgn * 0.178]);
    }
  }
  const mainFlag = makeFlag(root, [-0.75, 1.02, -0.56], side, [0.28, 0.16]);
  state.mainFlag = mainFlag;
  const people = group(root);
  people.name = 'depot-volunteers';
  for (const [x, z] of [[-1.08, 0.10], [-0.88, 0.14], [0.04, 0.34], [0.92, -0.02]]) {
    const body = cylinder(people, 0.042, 0.052, 0.17, material(COLORS.ink), [x, 0.245, z], 6);
    addInkOutline(people, body, 1.10);
    const pHead = sphere(people, 0.046, material(COLORS.cream), [x, 0.365, z]);
    addInkOutline(people, pHead, 1.10);
  }
  const cart = group(root, [-0.83, 0, -0.03]);
  box(cart, [0.25, 0.11, 0.14], material(COLORS.wood), [0, 0.25, 0]);
  for (const x of [-0.08, 0.08]) cylinder(cart, 0.055, 0.055, 0.035, material(COLORS.ink), [x, 0.13, 0], 8, [Math.PI / 2, 0, 0]);
  const queue = group(root, [-1.06, 0, -0.04]);
  for (let i = 0; i < 3; i++) { cylinder(queue, 0.023, 0.03, 0.11, material(COLORS.ink), [i * 0.09, 0.2, 0], 6); sphere(queue, 0.027, material(COLORS.cream), [i * 0.09, 0.275, 0]); }
  state.people = people; state.cart = cart; state.queue = queue; state.lanterns = lanterns;
  state.roofLanterns = roofLanterns;
  state.lanternSpills = lanternSpills;
  state.moraleParts = { windows, shopShutters, blockBodies, people, cart, queue, lanterns, roofLanterns };
}
function setCapitalMorale(root, morale) {
  const s = root.userData.cityState;
  if (!s) return;
  const m = THREE.MathUtils.clamp(Math.floor(Number(morale) || 0), 0, 5);
  const isWinter = (Number(s.season?.t) || 0) >= 0.55;
  const isHungry = m <= 2;
  const isWellFed = m >= 4;
  root.userData.morale = m;

  // W8-D / W10: dramatic unfed vs. fed visual gulf — visibly cooled & dimmed hearth windows at m <= 2,
  // blazing warm mullioned amber glow at m >= 4, haunting dark windows at m === 0, all 5 beacons countable always.
  const winBaseIntensity = m === 0
    ? 0
    : isHungry
      ? (isWinter ? 1.38 : 1.24)
      : isWellFed
        ? (m >= 5 ? (isWinter ? 3.05 : 2.82) : (isWinter ? 2.82 : 2.62))
        : (isWinter ? 2.45 : 2.25);
  const unlitGlassColor = isHungry ? COLORS.glassCool : COLORS.glass;
  const litWinColor = isHungry ? '#d8a45e' : COLORS.windowLit;
  const litWinEmissive = isHungry ? '#cf8d3c' : COLORS.windowGlow;
  for (const { block, pane } of s.moraleParts.windows) {
    const lit = block < m;
    pane.material.color.set(lit ? litWinColor : unlitGlassColor);
    pane.material.emissive.set(lit ? litWinEmissive : COLORS.windowGlow);
    pane.material.emissiveIntensity = lit ? winBaseIntensity : 0;
  }

  // Strictly monotonic street spill scaling across m = 0..5 (~35% dimmer when m <= 2, +20% wider/warmer when m >= 4)
  const spillScale = isWinter
    ? (m >= 5 ? 1.68 : m >= 4 ? 1.56 : m >= 3 ? 1.28 : m >= 2 ? 1.08 : 1.00)
    : (m >= 5 ? 1.54 : m >= 4 ? 1.40 : m >= 3 ? 1.14 : m >= 2 ? 1.00 : 0.94);
  const spillOpacity = isWinter
    ? (m >= 5 ? 0.65 : m >= 4 ? 0.58 : m >= 3 ? 0.42 : m >= 2 ? 0.24 : 0.20)
    : (m >= 5 ? 0.56 : m >= 4 ? 0.48 : m >= 3 ? 0.36 : m >= 2 ? 0.21 : 0.18);
  const spillTint = isWellFed
    ? (isWinter ? '#ffa020' : '#ffad30')
    : isWinter
      ? '#ffaa28'
      : COLORS.windowGlow;
  s.spills.forEach((spill, i) => {
    const lit = i < m;
    spill.visible = lit;
    spill.material.color.set(spillTint);
    spill.material.opacity = lit ? spillOpacity : 0;
    spill.scale.setScalar(lit ? spillScale : 1);
  });

  const ovenIntensity = m === 0
    ? 0
    : isHungry
      ? (isWinter ? 1.75 : 1.60)
      : isWellFed
        ? (isWinter ? 2.85 : 2.65)
        : (isWinter ? 2.6 : 2.4);
  if (s.ovens) s.ovens.forEach((o) => { o.material.emissiveIntensity = ovenIntensity; });
  else s.oven.material.emissiveIntensity = ovenIntensity;

  // Cool & desaturate closed shutters and unlit facades when hungry (m <= 2) so ration stress reads immediately
  const shutterCol = m === 0 ? COLORS.shutterDark : isHungry ? COLORS.shutterCool : COLORS.wood;
  s.moraleParts.shopShutters.forEach((shutter) => {
    shutter.visible = m < 4;
    shutter.material.color.set(shutterCol);
  });
  if (s.moraleParts.blockBodies) {
    for (const { block, mesh: bodyMesh, isBrick } of s.moraleParts.blockBodies) {
      const cooled = m === 0 || (isHungry && block >= m);
      if (isBrick) {
        bodyMesh.material.color.set(m === 0 ? COLORS.brickDark : cooled ? COLORS.brickCool : COLORS.brick);
      } else {
        bodyMesh.material.color.set(m === 0 ? COLORS.creamDark : cooled ? COLORS.creamCool : COLORS.cream);
      }
    }
  }

  s.moraleParts.people.visible = m >= 4;
  s.moraleParts.cart.visible = m === 1 || m >= 4;
  s.moraleParts.queue.visible = m === 1;
  // Always visible across ALL 3 seasons (no m === 5 gate!):
  // Lit = bright warm amber #ffd466 + courtyard glow; Unlit = dark cool slate #435058 in muted brass cage
  s.moraleParts.lanterns.visible = true;
  const litLanternEmissive = isWellFed
    ? (isWinter ? 3.55 : 3.15)
    : isHungry
      ? (isWinter ? 3.20 : 2.75)
      : (isWinter ? 3.40 : 2.95);
  const litLanternSpillOp = isWellFed
    ? (isWinter ? 0.68 : 0.56)
    : isHungry
      ? (isWinter ? 0.38 : 0.30)
      : (isWinter ? 0.58 : 0.46);
  const litLanternSpillScale = isWellFed
    ? (isWinter ? 1.34 : 1.22)
    : isHungry
      ? (isWinter ? 1.08 : 1.00)
      : (isWinter ? 1.24 : 1.12);
  s.moraleBase = {
    winBaseIntensity,
    spillOpacity,
    spillScale,
    ovenIntensity,
    litLanternEmissive,
    litLanternSpillOp,
  };
  if (s.roofLanterns) {
    for (const rl of s.roofLanterns) {
      const lit = rl.block < m;
      rl.globe.userData.lit = lit;
      rl.globe.scale.setScalar(1);
      if (lit) {
        rl.globe.material.color.set(COLORS.lanternLit);
        rl.globe.material.emissive.set(COLORS.lanternLit);
        // W5-A / W12.1: vivid #ffd466 warm amber against snow, autumn ground & Rec.709 grayscale
        rl.globe.material.emissiveIntensity = litLanternEmissive;
        rl.globe.material.roughness = 0.44;
        if (rl.cageMat) {
          rl.cageMat.color.set(COLORS.brassCageLit);
          rl.cageMat.emissive.set('#a87a24');
          rl.cageMat.emissiveIntensity = 0.48;
        }
        if (rl.spill) {
          rl.spill.visible = true;
          rl.spill.material.color.set(COLORS.lanternLit);
          rl.spill.material.opacity = litLanternSpillOp;
          rl.spill.scale.setScalar(litLanternSpillScale);
        }
      } else {
        rl.globe.material.color.set(COLORS.lanternDark);
        rl.globe.material.emissive.set(COLORS.lanternDarkEmissive);
        rl.globe.material.emissiveIntensity = 0.14;
        rl.globe.material.roughness = 0.26;
        if (rl.cageMat) {
          rl.cageMat.color.set(COLORS.brassCage);
          rl.cageMat.emissive.set(COLORS.brassCageEmissive);
          rl.cageMat.emissiveIntensity = 0.24;
        }
        if (rl.spill) {
          rl.spill.visible = false;
          rl.spill.material.opacity = 0;
          rl.spill.scale.setScalar(1);
        }
      }
    }
  }
}
function applyCapitalPreviewMorale(root, s, time) {
  const delta = s.previewMoraleDelta || 0;
  if (!delta || !s.roofLanterns) return;
  const m = root.userData.morale ?? 0;
  if (delta > 0) {
    // Hovering Bread: pulse the next unlit beacon lantern warm amber!
    if (m < s.roofLanterns.length) {
      const rl = s.roofLanterns[m];
      const wave = 0.5 + 0.5 * Math.sin(time * 6.5);
      rl.globe.material.color.set(COLORS.lanternLit);
      rl.globe.material.emissive.set(COLORS.lanternLit);
      rl.globe.material.emissiveIntensity = 0.9 + wave * 1.7;
      rl.globe.scale.setScalar(1 + wave * 0.18);
      if (rl.spill) {
        rl.spill.visible = true;
        rl.spill.material.color.set(COLORS.lanternLit);
        rl.spill.material.opacity = 0.16 + wave * 0.34;
        rl.spill.scale.setScalar(1 + wave * 0.16);
      }
      for (const w of s.moraleParts.windows) {
        if (w.block === m) {
          w.pane.material.color.set(COLORS.windowLit);
          w.pane.material.emissive.set(COLORS.windowGlow);
          w.pane.material.emissiveIntensity = 0.8 + wave * 1.6;
        }
      }
    }
  } else if (delta < 0) {
    // Hovering Requisition: violently flicker up to 2 lit lanterns crimson-to-black!
    const count = Math.min(2, Math.abs(Math.round(delta)) || 2);
    const flickerA = Math.sin(time * 34) * Math.sin(time * 19.3) > -0.15;
    const flickerB = Math.cos(time * 29) * Math.sin(time * 23.7) > -0.1;
    for (let k = 0; k < count; k++) {
      const idx = m - 1 - k;
      if (idx < 0 || idx >= s.roofLanterns.length) continue;
      const rl = s.roofLanterns[idx];
      const hot = k === 0 ? flickerA : flickerB;
      if (hot) {
        rl.globe.material.color.set('#d92b18');
        rl.globe.material.emissive.set('#e03018');
        rl.globe.material.emissiveIntensity = 2.6;
        rl.globe.scale.setScalar(1.12);
        if (rl.spill) {
          rl.spill.visible = true;
          rl.spill.material.color.set('#e03018');
          rl.spill.material.opacity = 0.42;
        }
      } else {
        rl.globe.material.color.set(COLORS.lanternDark);
        rl.globe.material.emissive.set(COLORS.lanternDarkEmissive);
        rl.globe.material.emissiveIntensity = 0.14;
        rl.globe.scale.setScalar(0.92);
        if (rl.spill) {
          rl.spill.visible = false;
          rl.spill.material.opacity = 0;
        }
      }
      for (const w of s.moraleParts.windows) {
        if (w.block === idx) {
          w.pane.material.color.set(hot ? '#d9381e' : COLORS.glass);
          w.pane.material.emissive.set(hot ? '#c92a14' : '#000000');
          w.pane.material.emissiveIntensity = hot ? 2.0 : 0;
        }
      }
    }
  }
}
function setTownMorale(root, morale, s) {
  const m = THREE.MathUtils.clamp(Math.floor(Number(morale) || 0), 0, 5);
  root.userData.morale = m;
  const cut = s.supplied === false;
  const windows = root.userData.townWindows ?? [];
  const isWellFed = m >= 4;
  const isHungry = m <= 2;
  const litIntensity = isWellFed ? 1.45 : isHungry ? 0.58 : 0.95;
  const litTint = isHungry ? '#d8a45e' : COLORS.windowLit;
  windows.forEach((pane, i) => {
    const lit = i < 4 ? m > Math.floor(i / 2) : (m > 0 && ((i - 4) % 5) < m);
    if (cut) {
      pane.material.color.set(lit ? COLORS.coldHearth : COLORS.glassCool);
      pane.material.emissive.set(COLORS.coldHearth);
      pane.material.emissiveIntensity = lit ? 0.18 : 0;
    } else {
      pane.material.color.set(lit ? litTint : COLORS.glass);
      pane.material.emissive.set(lit ? (isHungry ? '#cf8d3c' : COLORS.windowGlow) : COLORS.windowGlow);
      pane.material.emissiveIntensity = lit ? litIntensity : 0;
    }
  });
  for (const spill of s.spills) {
    spill.visible = m > 0 && !cut;
    spill.material.opacity = m > 0 && !cut ? (isWellFed ? 0.22 : 0.15) * m / 5 : 0;
  }
}
function addTownLights(root, s) {
  const existing = Array.isArray(root.userData.townWindows) ? root.userData.townWindows : [];
  root.userData.townWindows = existing;
  for (let i = 0; i < 4; i++) {
    const x = -0.33 + (i % 2) * 0.66;
    const z = i < 2 ? -0.66 : 0.66;
    const pane = addWindow(root, [x, 0.34 + (i % 2) * 0.04, z], 1.2);
    pane.userData.townPane = true;
    root.userData.townWindows.push(pane);
    s.spills.push(addSpill(root, x, z * 0.86, 0.11));
  }
}
function makeFarm(root, side, s) {
  const y = plinth(root, 1.8, 1.25);
  const inkMat = material(COLORS.ink);
  const woodMat = material(COLORS.wood);
  const wheatBrightMat = material('#e3bf63');
  const wheatMidMat = material(COLORS.wheat);
  const sackMat = material(COLORS.sackLight);

  // Crooked golden wheat furrow rows in front-left quarter
  for (let i = 0; i < 4; i++) {
    box(root, [0.20, 0.025, 0.56], material(i % 2 ? '#c5a263' : COLORS.wheat), [-0.62 + i * 0.21, y + 0.045, 0.28], [0, 0, -0.04]);
  }
  // Bundled golden wheat sheaves tied with dark twine bands (readable in both color & monochrome)
  for (const [sx, sz, sc] of [[-0.68, 0.08, 1.0], [-0.50, 0.02, 0.88], [-0.04, 0.34, 0.94]]) {
    const sheaf = group(root, [sx, y, sz]);
    sheaf.name = 'farm-wheat-sheaf';
    const base = cylinder(sheaf, 0.042 * sc, 0.068 * sc, 0.11 * sc, wheatMidMat, [0, 0.055 * sc, 0], 7);
    addInkOutline(sheaf, base, 1.09);
    const crown = cylinder(sheaf, 0.062 * sc, 0.036 * sc, 0.11 * sc, wheatBrightMat, [0, 0.155 * sc, 0], 7);
    addInkOutline(sheaf, crown, 1.09);
    cylinder(sheaf, 0.048 * sc, 0.048 * sc, 0.018 * sc, inkMat, [0, 0.105 * sc, 0], 7);
    const sheafSnow = cylinder(sheaf, 0.022 * sc, 0.052 * sc, 0.032 * sc, material(COLORS.snow), [0, 0.215 * sc, 0], 7);
    sheafSnow.userData.frostCap = true;
  }

  // Timber barn with gable/stepped faction roof, dark double doors & hayloft shutter
  const barnBody = box(root, [0.58, 0.4, 0.43], woodMat, [0.38, 0.34, -0.19]);
  addInkOutline(root, barnBody, 1.07);
  const r = roof(root, 0.68, 0.52, 0.32, material(roofColor(side)), [0.38, 0.64, -0.19], side === 'west');
  r.traverse((o) => { if (o.isMesh && !o.userData.frostCap) markRoof(o); });
  box(root, [0.16, 0.22, 0.024], inkMat, [0.38, 0.24, 0.03]); // front barn door
  box(root, [0.09, 0.08, 0.024], inkMat, [0.38, 0.43, 0.03]); // upper hayloft shutter
  box(root, [0.04, 0.4, 0.025], inkMat, [0.19, 0.34, -0.42]);

  // Miniature wooden grain wagon beside the barn (laden with burlap grain sacks)
  const wagon = group(root, [0.26, y, 0.29]);
  wagon.name = 'farm-grain-wagon';
  wagon.rotation.y = 0.26;
  const wBed = box(wagon, [0.29, 0.068, 0.155], woodMat, [0, 0.088, 0]);
  addInkOutline(wagon, wBed, 1.08);
  for (const sz of [-0.072, 0.072]) box(wagon, [0.29, 0.028, 0.014], inkMat, [0, 0.132, sz]);
  // Forward timber hitch shafts
  for (const sz of [-0.045, 0.045]) box(wagon, [0.11, 0.014, 0.014], woodMat, [0.19, 0.072, sz]);
  // 4 dark-iron spoked-feel wheels seated on plinth top
  for (const wx of [-0.092, 0.092]) {
    for (const wz of [-0.088, 0.088]) {
      cylinder(wagon, 0.052, 0.052, 0.018, inkMat, [wx, 0.052, wz], 10, [Math.PI / 2, 0, 0]);
    }
  }
  // Two plump golden burlap grain sacks in the wagon bed
  for (const sx of [-0.058, 0.058]) {
    const sack = sphere(wagon, 0.052, sackMat, [sx, 0.152, 0], [1.15, 0.72, 0.92]);
    addInkOutline(wagon, sack, 1.09);
  }

  // Tapered stone windmill tower with dark conical cap + taller legible linen-and-timber sails
  const millX = -0.60;
  const millZ = -0.28;
  const tower = cylinder(root, 0.122, 0.172, 0.54, material(COLORS.stoneLight), [millX, y + 0.27, millZ], 10);
  addInkOutline(root, tower, 1.08);
  box(root, [0.064, 0.12, 0.024], inkMat, [millX, y + 0.06, millZ + 0.155]); // arched mill base door
  const millCap = mesh(root, new THREE.ConeGeometry(0.152, 0.175, 10), inkMat, [millX, y + 0.625, millZ]);
  addInkOutline(root, millCap, 1.07);
  const capSnow = mesh(root, new THREE.ConeGeometry(0.105, 0.075, 10), material(COLORS.snow), [millX, y + 0.688, millZ]);
  capSnow.userData.frostCap = true;

  const sails = group(root, [millX, y + 0.565, millZ - 0.155]);
  sails.name = 'mill-sails';
  const linen = material(COLORS.ivory);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const arm = group(sails);
    arm.rotation.z = a;
    // Timber spar extending cleanly to radius 0.36 (lowest tip clears plinth by 0.20+)
    box(arm, [0.022, 0.35, 0.020], woodMat, [0, 0.185, 0]);
    // Offset cream-linen lattice sail cloth + timber cross-battens
    box(arm, [0.084, 0.28, 0.014], linen, [0.042, 0.215, 0.006]);
    for (const by of [0.12, 0.22, 0.32]) {
      box(arm, [0.092, 0.012, 0.020], woodMat, [0.036, by, 0.008]);
    }
  }
  cylinder(sails, 0.052, 0.052, 0.072, inkMat, [0, 0, 0], 8, [Math.PI / 2, 0, 0]);
  sails.rotation.z = Math.PI / 4;
  s.sails = sails;

  // Dark split-rail timber fencing framing the wheat rows & west yard edge
  const fence = group(root, [0, y, 0]);
  fence.name = 'farm-fence-rails';
  // South border fence (x = -0.80 to +0.02, z = 0.54)
  for (let i = 0; i <= 4; i++) {
    box(fence, [0.022, 0.095, 0.022], inkMat, [-0.80 + i * 0.205, 0.048, 0.54]);
  }
  box(fence, [0.84, 0.016, 0.016], inkMat, [-0.39, 0.072, 0.54]);
  box(fence, [0.84, 0.016, 0.016], inkMat, [-0.39, 0.038, 0.54]);
  // West border fence (x = -0.80, z = 0.06 to 0.54)
  for (let i = 0; i <= 2; i++) {
    box(fence, [0.022, 0.095, 0.022], inkMat, [-0.80, 0.048, 0.06 + i * 0.24]);
  }
  box(fence, [0.016, 0.016, 0.50], inkMat, [-0.80, 0.072, 0.30]);
  box(fence, [0.016, 0.016, 0.50], inkMat, [-0.80, 0.038, 0.30]);

  root.userData.mainFlag = makeFlag(root, [0.67, 0.28, 0.49], side, [0.2, 0.12]);
}
function makeMine(root, side, s) {
  plinth(root, 1.8, 1.25);
  for (let i = 0; i < 3; i++) box(root, [0.72 - i * 0.12, 0.12, 0.6], material(COLORS.coal), [0.4, 0.2 + i * 0.12, 0.16]);
  const shaftHouse = box(root, [0.43, 0.58, 0.38], material(COLORS.wood), [-0.36, 0.43, -0.1]);
  addInkOutline(root, shaftHouse, 1.07);
  for (const x of [-0.56, -0.16]) box(root, [0.065, 0.78, 0.07], material(COLORS.wood), [x, 0.52, -0.1]);
  box(root, [0.55, 0.07, 0.08], material(COLORS.ink), [-0.36, 0.91, -0.1]);
  const frostHeadgear = box(root, [0.48, 0.025, 0.12], material(COLORS.snow), [-0.36, 0.96, -0.1]);
  frostHeadgear.userData.frostCap = true;
  const pulley = group(root, [-0.36, 0.9, 0.02]);
  pulley.name = 'mine-winding-wheel';
  // W5-A: open winding wheel — thin rim + three bars so daylight shows through the spokes
  const pulleyRim = mesh(pulley, new THREE.TorusGeometry(0.16, 0.02, 6, 18), material(COLORS.brass), [0, 0, 0], [0, 0, 0]);
  pulleyRim.userData.windingWheelRim = true;
  for (let i = 0; i < 3; i++) {
    const spoke = box(pulley, [0.022, 0.3, 0.024], pulleyRim.material, [0, 0, 0], [0, 0, i * Math.PI / 3]);
    spoke.userData.windingWheelSpoke = true;
  }
  s.windingWheel = pulley;
  box(root, [0.4, 0.06, 0.12], material(COLORS.iron), [0.05, 0.37, 0.02], [0, 0, -0.32]);
  const furnace = box(root, [0.2, 0.24, 0.025], glowingMaterial(COLORS.amber, 0), [-0.36, 0.32, -0.3]);
  const kiln = industrialChimney(root, { x: 0.48, z: -0.24, baseY: 0.18, height: 0.56, radius: 0.085 });
  const smoke = group(root, [-0.35, 0.94, -0.12]);
  for (let i = 0; i < 3; i++) sphere(smoke, 0.075, material('#747b78', { transparent: true, opacity: 0 }), [0, i * 0.12, 0], [1, 1.2, 1]);
  s.production = [furnace, kiln.hearth]; s.smokes.push(smoke);
  root.userData.mainFlag = makeFlag(root, [0.65, 0.24, 0.48], side, [0.2, 0.12]);
}
function makeWorks(root, side, s, visible = true) {
  const workshop = group(root);
  workshop.visible = visible;
  if (visible) plinth(workshop, 1.8, 1.25);
  const hall = box(workshop, [0.67, 0.58, 0.58], material(COLORS.brick), [-0.35, 0.42, -0.1]);
  addInkOutline(workshop, hall, 1.07);
  const bay = box(workshop, [0.3, 0.31, 0.035], glowingMaterial(COLORS.flame, 0), [-0.35, 0.33, -0.4]);
  // One strip of molten light through the forward lip of the sawtooth roof.
  const skylight = box(workshop, [0.56, 0.055, 0.09], glowingMaterial('#ff822c'), [0.31, 0.696, 0.43]);
  skylight.name = 'bessemer-skylight';
  box(workshop, [0.16, 0.25, 0.025], material(COLORS.ink), [-0.35, 0.28, -0.425]);
  const chimney = industrialChimney(workshop, { x: -0.35, z: -0.08, baseY: 0.57, height: 0.77, radius: 0.17 });
  for (let i = 0; i < 3; i++) {
    const x = 0.12 + i * 0.19;
    box(workshop, [0.22, 0.47, 0.46], material(i % 2 ? COLORS.slate : COLORS.cream), [x, 0.37, 0.16]);
    box(workshop, [0.24, 0.15, 0.5], material(COLORS.iron), [x, 0.68, 0.16], [0, 0, -0.18]);
    const roofSnow = box(workshop, [0.2, 0.025, 0.44], material(COLORS.snow), [x, 0.77, 0.16], [0, 0, -0.18]);
    roofSnow.userData.frostCap = true;
  }
  box(workshop, [0.56, 0.045, 0.065], material(COLORS.iron), [0.42, 0.19, 0.5]);
  const glow = sphere(workshop, 0.09, glowingMaterial(COLORS.amber, 0), [-0.35, 0.34, -0.45], [1.4, 0.8, 0.25]);
  const smoke = group(workshop, [-0.35, 1.38, -0.08]);
  for (let i = 0; i < 3; i++) sphere(smoke, 0.07, material('#747b78', { transparent: true, opacity: 0 }), [0, i * 0.13, 0], [1, 1.15, 1]);
  for (const emitter of [bay, glow, chimney.hearth, skylight]) {
    emitter.userData.foundry = true;
    s.production.push(emitter);
  }
  s.smokes.push(smoke);
  if (side !== 'neutral') root.userData.factionTrim = markRoof(box(workshop, [0.6, 0.04, 0.025], material(roofColor(side)), [0.12, 0.61, -0.18]));
  return workshop;
}
function makeDepot(root, side, s) {
  const y = plinth(root, 1.8, 1.25);
  const hubWindows = [];
  // W10: 1887 Habsburg Railway Terminus & Civic Quarter (Pest eHub / Vác wHub), strictly inside 1.8 x 1.25 plinth
  const trainShed = addTrainShedVault(root, [-0.12, y, 0.12], {
    width: 0.88,
    depth: 0.48,
    wallH: 0.24,
    archR: 0.21,
    ribs: 5,
    glowWindows: hubWindows,
  });
  trainShed.name = 'hub-railway-train-shed';
  // Brass interior vault ribs & arched train platforms
  for (let x = -0.38; x <= 0.18; x += 0.26) {
    mesh(root, sharedGeo('depot-brass-arch', () => new THREE.TorusGeometry(0.22, 0.022, 5, 12, Math.PI)), material(COLORS.brass), [x, y + 0.24, 0.12], [0, Math.PI / 2, 0]);
  }
  // Habsburg Station Headhouse & Civic Pavilion with mansard roof + oxidized verdigris copper dome
  const headhouse = box(root, [0.48, 0.44, 0.56], material(COLORS.cream), [0.58, y + 0.22, -0.14]);
  addInkOutline(root, headhouse, 1.07);
  addMansardRoof(root, 0.52, 0.60, 0.20, material(roofColor(side)), [0.58, y + 0.44, -0.14], true);
  const civicDome = addVerdigrisDome(root, [0.58, y + 0.64, -0.14], 0.145, 0.09);
  civicDome.group.name = 'hub-verdigris-dome';
  // Warm multi-pane amber windows on headhouse street (+Z) and north (-Z) facades
  for (const fz of [-0.435, 0.155]) {
    for (const dx of [-0.11, 0.11]) {
      hubWindows.push(addWindow(root, [0.58 + dx, y + 0.24, fz], 1, [0.13, 0.18]));
    }
  }
  // Low perimeter courtyard wing & terracotta cargo hall along the southern depot edge
  const depotCargo = box(root, [0.58, 0.22, 0.24], material(COLORS.cream), [0.46, y + 0.11, 0.44]);
  addInkOutline(root, depotCargo, 1.07);
  markRoof(box(root, [0.62, 0.055, 0.27], material(COLORS.terracotta), [0.46, y + 0.24, 0.44]));
  hubWindows.push(addWindow(root, [0.46, y + 0.12, 0.57], 1, [0.18, 0.12]));
  // Slender clocktower / church spire on the western civic corner (clear of water tower & chimney at [-0.61, -0.31])
  const hubSpire = addVerdigrisSpire(root, [-0.66, y, 0.34], 0.095, 0.56, 0.44);
  hubSpire.name = 'hub-clock-spire';
  // Crisp miniature clock faces on the spire shaft
  for (const sgn of [-1, 1]) {
    cylinder(hubSpire, 0.058, 0.058, 0.018, material(COLORS.ivory), [0, 0.42, sgn * 0.095], 10, [Math.PI / 2, 0, 0]);
  }
  // Preserved railway water tower & industrial boiler stack
  cylinder(root, 0.15, 0.17, 0.32, material(COLORS.brass), [-0.61, 0.49, -0.31], 10);
  cylinder(root, 0.19, 0.17, 0.065, material(COLORS.ink), [-0.61, 0.69, -0.31], 10);
  box(root, [0.035, 0.25, 0.035], material(COLORS.ink), [-0.72, 0.22, -0.31]);
  box(root, [0.035, 0.25, 0.035], material(COLORS.ink), [-0.5, 0.22, -0.31]);
  s.production.push(industrialChimney(root, { x: -0.61, z: -0.31, baseY: 0.71, height: 0.32, radius: 0.11, brick: false }).hearth);
  root.userData.townWindows = hubWindows;
  root.userData.mainFlag = makeFlag(root, [0.68, 0.76, -0.38], side, [0.22, 0.13]);
}
function makeStarFort(root, s) {
  plinth(root, 2.45, 1.6, 0.14);
  // W10: Tone down star-fort plinth frost cap so it never glares stark white over Deep Freeze ownership/padlock
  root.traverse((o) => {
    if (o.isMesh && o.userData.frostCap && o.material) {
      o.material.color.set(COLORS.fortSnowMuted);
      o.material.transparent = true;
      o.material.opacity = 0.58;
      o.material.depthWrite = false;
    }
  });
  const points = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? 0.9 : 0.56;
    points.push([Math.cos(a) * r, Math.sin(a) * r * 0.66]);
  }
  const shape = new THREE.Shape(); shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]); shape.closePath();
  mesh(root, new THREE.ShapeGeometry(shape), material('#776c59'), [0, 0.151, 0], [-Math.PI / 2, 0, 0]);
  const wallMat = material(COLORS.stoneLight);
  if (s) s.fortWallMat = wallMat;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const wall = box(root, [len + 0.04, 0.22, 0.12], wallMat, [(a[0] + b[0]) / 2, 0.27, (a[1] + b[1]) / 2], [0, -Math.atan2(dz, dx), 0]);
    wall.userData.fortWall = true;
    box(root, [0.09, 0.14, 0.025], material(COLORS.ink), [(a[0] + b[0]) / 2, 0.27, (a[1] + b[1]) / 2 - 0.075], [0, -Math.atan2(dz, dx), 0]);
  }
  for (const [x, z] of [[-0.37, -0.15], [0.34, -0.2], [0, 0.3]]) {
    cylinder(root, 0.14, 0.16, 0.28, material('#806a4b'), [x, 0.35, z], 5);
    cylinder(root, 0.15, 0.15, 0.032, material(COLORS.mansardSlate), [x, 0.495, z], 5);
  }
  root.userData.mainFlag = makeFlag(root, [0, 0.54, 0], 'west', [0.24, 0.14]);
}
function makeBridgehead(root, side) {
  plinth(root, 1.8, 1.25);
  const deck = box(root, [1.04, 0.18, 0.48], material(COLORS.wood), [0, 0.22, 0]);
  addInkOutline(root, deck, 1.06);
  for (const x of [-0.4, 0.4]) {
    box(root, [0.09, 0.48, 0.1], material(COLORS.ink), [x, 0.48, 0]);
    box(root, [0.1, 0.055, 0.8], material(COLORS.wood), [x, 0.62, 0]);
  }
  for (let i = 0; i < 5; i++) box(root, [0.04, 0.04, 0.72], material(COLORS.brass), [-0.38 + i * 0.19, 0.33, 0]);
  root.userData.mainFlag = makeFlag(root, [-0.61, 0.68, -0.4], side, [0.22, 0.13]);
}
function makeLoop(root) {
  plinth(root, 1.8, 1.25);
  // Parallel rail and a visible turnout tongue.
  for (const z of [-0.22, -0.08, 0.08, 0.22]) box(root, [1.38, 0.035, 0.035], material(COLORS.iron), [0, 0.19, z]);
  for (let i = 0; i < 7; i++) box(root, [0.035, 0.035, 0.54], material(COLORS.wood), [-0.59 + i * 0.19, 0.16, 0]);
  box(root, [0.83, 0.025, 0.025], material(COLORS.brass), [0.2, 0.22, 0.13], [0, 0, -0.08]);
}
function addStructures(root, structures, nativeKind) {
  const requested = new Set(Array.isArray(structures) ? structures : []);
  const fort = requested.has('fort') && nativeKind !== 'fort';
  const works = requested.has('works') && nativeKind !== 'works';
  const loop = requested.has('loop') && nativeKind !== 'loop';
  root.userData.structureFort.visible = fort;
  root.userData.structureWorks.visible = works;
  root.userData.structureLoop.visible = loop;
  root.userData.builtWorks = nativeKind === 'works' || works;
  root.userData.structures = [...requested];
}
function makePort(root, s) {
  const y = plinth(root, 1.8, 1.25);
  const portWindows = [];
  // Land quay apron + W10 stone riverside customs arcade warehouse strictly inside 1.8 x 1.25 plinth
  box(root, [1.14, 0.14, 0.82], material(COLORS.quayStone), [-0.22, 0.19, 0.04]);
  const customs = box(root, [0.84, 0.34, 0.36], material(COLORS.cream), [-0.36, y + 0.25, -0.26]);
  addInkOutline(root, customs, 1.06);
  addMansardRoof(root, 0.88, 0.40, 0.18, material(COLORS.terracotta), [-0.36, y + 0.42, -0.26], false);
  // Stone riverside quay arcade arches along the customs waterfront face (+Z)
  const archInkMat = material(COLORS.ink);
  const archPierMat = material(COLORS.stoneLight);
  for (let aIdx = 0; aIdx < 4; aIdx++) {
    const ax = -0.66 + aIdx * 0.20;
    box(root, [0.11, 0.16, 0.032], archInkMat, [ax, y + 0.16, -0.075]);
    box(root, [0.042, 0.18, 0.042], archPierMat, [ax - 0.085, y + 0.17, -0.07]);
    if (aIdx % 2 === 0) {
      portWindows.push(addWindow(root, [ax + 0.04, y + 0.33, -0.07], 1, [0.12, 0.11]));
    }
  }
  // Heavy stone-footed cast-iron & brass mooring bollards along the quay coping edge
  const bollardBaseGeo = sharedGeo('port-bollard-base', () => new THREE.CylinderGeometry(0.052, 0.062, 0.045, 8));
  const bollardCapGeo = sharedGeo('port-bollard-cap', () => new THREE.CylinderGeometry(0.046, 0.036, 0.032, 8));
  const bollardIronMat = material(COLORS.ink, { roughness: 0.56, metalness: 0.38 });
  const bollardBrassMat = material(COLORS.brass, { roughness: 0.4, metalness: 0.45 });
  for (const [bx, bz] of [[-0.57, 0.46], [-0.15, 0.46], [0.26, 0.46], [-0.74, 0.14], [-0.74, 0.36]]) {
    mesh(root, bollardBaseGeo, material(COLORS.quayStoneDark), [bx, 0.25, bz]);
    cylinder(root, 0.034, 0.04, 0.13, bollardBrassMat, [bx, 0.30, bz], 8);
    mesh(root, bollardCapGeo, bollardIronMat, [bx, 0.375, bz]);
  }
  // Stacked wooden grain sacks & timber pallets on the riverside quay apron
  const palletMat = material(COLORS.wood);
  const sackGeo = sharedGeo('port-grain-sack', () => new THREE.CapsuleGeometry(0.056, 0.068, 3, 7));
  const sackLightMat = material(COLORS.sackLight);
  const sackOchreMat = material(COLORS.sackOchre);
  const sackGroups = [
    { px: -0.50, pz: 0.22, rot: 0.12 },
    { px: -0.08, pz: 0.26, rot: -0.18 },
  ];
  for (const sg of sackGroups) {
    const stack = group(root, [sg.px, 0.26, sg.pz]);
    stack.rotation.y = sg.rot;
    box(stack, [0.30, 0.024, 0.22], palletMat, [0, 0.012, 0]);
    for (const [sx, sy, sz, isTop] of [
      [-0.075, 0.062, -0.045, false],
      [0.075, 0.062, -0.045, false],
      [-0.075, 0.062, 0.048, false],
      [0.075, 0.062, 0.048, false],
      [-0.025, 0.122, 0.0, true],
      [0.065, 0.122, 0.01, true],
    ]) {
      const sack = mesh(stack, sackGeo, isTop ? sackLightMat : sackOchreMat, [sx, sy, sz], [0, isTop ? 0.35 : 0, Math.PI / 2], [1, 1, 0.78]);
      addInkOutline(stack, sack, 1.07);
    }
  }
  // Riveted steel dockside jib crane (preserves s.crane / s.craneArm / s.craneChain exact Deep Freeze lock!)
  const craneIronMat = material(COLORS.ink, { roughness: 0.52, metalness: 0.44 });
  const craneSteelMat = material(COLORS.iron, { roughness: 0.48, metalness: 0.42 });
  // Flared octagonal riveted iron pedestal base
  cylinder(root, 0.11, 0.16, 0.14, craneSteelMat, [0.44, 0.19, -0.24], 8);
  box(root, [0.09, 0.68, 0.09], craneIronMat, [0.44, 0.47, -0.24]);
  const crane = group(root, [0.44, 0, -0.24]);
  crane.name = 'port-jib';
  // Riveted counterweight machinery cab riding the rotating crane head
  const cab = box(crane, [0.22, 0.18, 0.19], craneSteelMat, [-0.11, 0.76, 0]);
  addInkOutline(crane, cab, 1.07);
  box(crane, [0.08, 0.12, 0.16], material(COLORS.brass, { metalness: 0.45, roughness: 0.38 }), [-0.23, 0.74, 0]);
  sphere(crane, 0.09, material(COLORS.brass), [0, 0.82, 0]);
  const arm = box(crane, [0.74, 0.072, 0.075], craneIronMat, [0.2, 0.88, 0], [0, 0, -0.26]);
  // Lattice steel truss struts attached directly to craneArm so they tilt & freeze seamlessly with arm!
  box(arm, [0.68, 0.022, 0.092], craneSteelMat, [0, 0.048, 0]);
  for (const bx of [-0.22, 0.0, 0.22]) {
    box(arm, [0.024, 0.078, 0.088], craneIronMat, [bx, 0.015, 0], [0, 0, 0.45]);
  }
  cylinder(arm, 0.042, 0.042, 0.05, material(COLORS.brass), [0.35, -0.01, 0], 8, [Math.PI / 2, 0, 0]);
  const chain = group(crane);
  cylinder(chain, 0.012, 0.012, 0.38, material(COLORS.brass), [0.48, 0.61, 0], 5);
  box(chain, [0.05, 0.07, 0.03], material(COLORS.brass), [0.48, 0.41, 0]);
  s.cranePhase = 0;
  root.userData.townWindows = portWindows;
  const barge = group(root, [0.53, 0.045, 0.65]);
  barge.userData.portBarge = true;
  const bargeHull = box(barge, [0.62, 0.11, 0.25], material(COLORS.wood), [0, 0.08, 0]);
  addInkOutline(barge, bargeHull, 1.08);
  const bargeCargo = box(barge, [0.45, 0.13, 0.19], material(COLORS.maple), [0, 0.19, 0]);
  addInkOutline(barge, bargeCargo, 1.07);
  box(barge, [0.19, 0.17, 0.16], material(COLORS.sackLight), [-0.03, 0.34, 0]);
  const ice = box(root, [0.72, 0.05, 0.33], material(COLORS.portIceCool, { transparent: true, opacity: 0.72 }), [0.53, 0.22, 0.65]);
  ice.userData.portIce = true;
  ice.visible = false;
  // Soften Free Port's plinth frost cap so it reads as translucent frost sheen, never white neutral turf
  root.traverse((o) => {
    if (o.isMesh && o.userData.frostCap && o.material) {
      o.material.transparent = true;
      o.material.opacity = 0.55;
      o.material.depthWrite = false;
    }
  });
  // Raised crossed chains + brass padlock across the upper crane arm/pier (clearly above the lower badge line!)
  const chains = group(root);
  chains.name = 'port-frozen-chains';
  chains.userData.portChains = true;
  cylinder(chains, 0.020, 0.020, 0.68, material(COLORS.ink), [0.52, 0.88, -0.24], 6, [0, 0, 0.72]);
  cylinder(chains, 0.020, 0.020, 0.68, material(COLORS.ink), [0.52, 0.88, -0.24], 6, [0, 0, -0.72]);
  const padlock = box(chains, [0.14, 0.14, 0.06], material(COLORS.brass), [0.52, 0.84, -0.22]);
  addInkOutline(chains, padlock, 1.12);
  mesh(chains, new THREE.TorusGeometry(0.045, 0.015, 5, 10, Math.PI), material(COLORS.ink), [0.52, 0.91, -0.22]);
  chains.visible = false;
  s.crane = crane; s.craneArm = arm; s.craneChain = chain; s.barge = barge; s.portIce = ice; s.portChains = chains;
}
function wheel(parent, radius, at, mat, width = 0.045) {
  const w = group(parent, at);
  mesh(w, new THREE.TorusGeometry(radius, width * 0.42, 5, 12), mat, [0, 0, 0]);
  cylinder(w, width * 0.6, width * 0.6, width, material(COLORS.brass), [0, 0, 0], 8, [Math.PI / 2, 0, 0]);
  const spokes = group(w);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    box(spokes, [radius * 0.8, width * 0.28, width * 0.45], mat, [Math.cos(a) * radius * 0.38, Math.sin(a) * radius * 0.38, 0], [0, 0, a]);
  }
  w.userData.spokes = spokes;
  return w;
}
function makeEngine(root, side, s) {
  const rimCol = side === 'west' ? COLORS.westLocoRim : side === 'east' ? COLORS.eastLocoRim : COLORS.brass;
  // W12.1 anti-crush brushed-steel & warm brass readability so parked engines never vanish into dark railyards
  const body = material('#3e4952', { roughness: 0.56, metalness: 0.26, emissive: rimCol, emissiveIntensity: 0 });
  const iron = material('#586a78', { roughness: 0.36, metalness: 0.46, emissive: rimCol, emissiveIntensity: 0 });
  const roofMat = material(roofColor(side), { roughness: 0.52, metalness: 0.16, emissive: rimCol, emissiveIntensity: 0 });
  const steelMat = material('#eae6dc', { metalness: 0.62, roughness: 0.24, emissive: '#6e7274', emissiveIntensity: 0.18 });
  const boilerEdgeMat = material('#dce3e8', { metalness: 0.56, roughness: 0.30, emissive: '#768088', emissiveIntensity: 0.24 });
  const inkIronMat = material('#26363e', { metalness: 0.36, roughness: 0.48 });
  const chassis = box(root, [0.54, 0.22, 0.27], body, [0.03, 0.245, 0]);
  addInkOutline(root, chassis, 1.08);
  const boiler = cylinder(root, 0.135, 0.135, 0.49, iron, [0.12, 0.42, 0], 12, [0, 0, Math.PI / 2]);
  addInkOutline(root, boiler, 1.08);
  // Subtle always-on brushed-steel boiler spine & smokebox front edge catchlight
  const boilerCrownEdge = box(root, [0.48, 0.016, 0.036], boilerEdgeMat, [0.12, 0.556, 0]);
  boilerCrownEdge.name = 'engine-boiler-steel-edge';
  cylinder(root, 0.138, 0.138, 0.016, boilerEdgeMat, [0.362, 0.42, 0], 12, [0, 0, Math.PI / 2]);
  const brassBandMat = material('#e0b452', { metalness: 0.50, roughness: 0.36, emissive: '#b88228', emissiveIntensity: 0.16 });
  for (const x of [-0.07, 0.19, 0.32]) cylinder(root, 0.141, 0.141, 0.038, brassBandMat, [x, 0.42, 0], 12, [0, 0, Math.PI / 2]);
  // Raised brass steam dome (rear) & iron sand dome (forward) along the boiler spine
  cylinder(root, 0.058, 0.062, 0.088, brassBandMat, [-0.01, 0.578, 0], 10);
  sphere(root, 0.058, brassBandMat, [-0.01, 0.622, 0], [1, 0.72, 1]);
  // Twin tiny brass safety-valve whistles behind the steam dome
  for (const dz of [-0.022, 0.022]) cylinder(root, 0.010, 0.011, 0.048, brassBandMat, [-0.10, 0.568, dz], 6);
  // Forward cast-iron sand dome with brass collar
  cylinder(root, 0.050, 0.054, 0.068, iron, [0.145, 0.568, 0], 10);
  sphere(root, 0.050, iron, [0.145, 0.602, 0], [1, 0.68, 1]);
  cylinder(root, 0.055, 0.055, 0.016, brassBandMat, [0.145, 0.542, 0], 10);

  // Refined running-board footplates, brushed-steel edge trim & bilateral brass boiler handrails
  for (const sz of [-1, 1]) {
    box(root, [0.54, 0.022, 0.038], iron, [0.06, 0.285, sz * 0.148]);
    box(root, [0.545, 0.012, 0.012], boilerEdgeMat, [0.06, 0.296, sz * 0.165]);
    cylinder(root, 0.008, 0.008, 0.44, brassBandMat, [0.10, 0.455, sz * 0.146], 6, [0, 0, Math.PI / 2]);
    for (const hx of [-0.08, 0.10, 0.28]) {
      box(root, [0.012, 0.012, 0.024], brassBandMat, [hx, 0.455, sz * 0.136]);
    }
  }

  // Angled slatted wrought-iron cowcatcher / pilot plow & buffer beam at the nose (+X), grounded >= 0.028
  const pilotBeam = box(root, [0.048, 0.064, 0.305], iron, [0.355, 0.172, 0]);
  addInkOutline(root, pilotBeam, 1.07);
  for (const sz of [-1, 1]) {
    cylinder(root, 0.020, 0.024, 0.040, brassBandMat, [0.392, 0.172, sz * 0.105], 8, [0, 0, Math.PI / 2]);
  }
  const cowcatcher = group(root, [0.365, 0, 0]);
  cowcatcher.name = 'engine-cowcatcher';
  // Bottom V-frame rails sweeping forward to prow at x = +0.115 (world +0.48)
  for (const sz of [-1, 1]) {
    box(cowcatcher, [0.155, 0.018, 0.018], inkIronMat, [0.058, 0.040, sz * 0.072], [0, -sz * 0.72, 0]);
    // 4 angled slatted iron bars per side of the V-plow
    for (let k = 0; k < 4; k++) {
      const f = k / 3;
      const sx = 0.022 + (1 - f) * 0.062;
      const szPos = sz * (0.018 + f * 0.108);
      box(cowcatcher, [0.014, 0.125, 0.012], inkIronMat, [sx, 0.095, szPos], [sz * 0.12, -sz * 0.55, 0.46]);
    }
  }
  // Central prow spine bar
  box(cowcatcher, [0.020, 0.132, 0.020], inkIronMat, [0.088, 0.096, 0], [0, 0, 0.50]);

  // W7.1-A: warm boiler, cab & tender top catch-edge highlight strips (active during resolution so locos pop on dark bridges)
  const rimStripMat = new THREE.MeshBasicMaterial({
    color: COLORS.locoBoilerHi,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const boilerRimStrip = mesh(root, new THREE.BoxGeometry(0.50, 0.032, 0.056), rimStripMat, [0.12, 0.562, 0]);
  boilerRimStrip.name = 'engine-boiler-rim-strip';
  boilerRimStrip.userData.rimStrip = true;
  boilerRimStrip.visible = false;
  const cab = markRoof(box(root, [0.19, 0.28, 0.24], roofMat, [-0.31, 0.36, 0]));
  addInkOutline(root, cab, 1.08);
  // Detailed overhanging Habsburg cab roof canopy + crown eaves
  const cabRoofOverhang = markRoof(box(root, [0.255, 0.032, 0.285], roofMat, [-0.31, 0.508, 0]));
  addInkOutline(root, cabRoofOverhang, 1.07);
  box(root, [0.21, 0.020, 0.18], roofMat, [-0.31, 0.530, 0]);
  const cabRimStrip = mesh(root, new THREE.BoxGeometry(0.24, 0.028, 0.27), rimStripMat, [-0.31, 0.542, 0]);
  cabRimStrip.name = 'engine-cab-rim-strip';
  cabRimStrip.userData.rimStrip = true;
  cabRimStrip.visible = false;
  const headlamp = sphere(root, 0.068, glowingMaterial(COLORS.amber, 0), [0.405, 0.48, 0], [0.8, 0.8, 0.8]);
  const headlampHaloMat = new THREE.MeshBasicMaterial({
    color: '#fff2cc',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const headlampHalo = mesh(root, new THREE.SphereGeometry(0.115, 8, 6), headlampHaloMat, [0.43, 0.48, 0]);
  headlampHalo.name = 'engine-headlamp-halo';
  headlampHalo.userData.rimStrip = true;
  headlampHalo.visible = false;
  // W8-D: subtle golden brass headlamp beam cone for staged & departing pressurized ironclads (seated min.y >= 0.35)
  const headlampConeMat = new THREE.MeshBasicMaterial({
    color: COLORS.headlampCone,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const headlampCone = mesh(root, new THREE.ConeGeometry(0.115, 0.28, 10, 1, true), headlampConeMat, [0.56, 0.47, 0], [0, 0, Math.PI / 2]);
  headlampCone.name = 'engine-headlamp-cone';
  headlampCone.userData.rimStrip = true;
  headlampCone.visible = false;
  cylinder(root, 0.066, 0.066, 0.025, brassBandMat, [0.39, 0.48, 0], 10, [0, 0, Math.PI / 2]);
  const stack = cylinder(root, 0.065, 0.045, 0.21, material('#546674', { roughness: 0.38, metalness: 0.42 }), [0.31, 0.65, 0], 8);
  cylinder(root, 0.09, 0.055, 0.055, brassBandMat, [0.31, 0.78, 0], 8);
  const stackSnow = box(root, [0.18, 0.025, 0.18], material(COLORS.snow), [0.31, 0.82, 0]);
  stackSnow.userData.frostCap = true;
  // W7-B: glowing firebox windows on both sides (-Z, +Z) and cab-front (+X) framed in dark iron & brass sills
  const furnace = box(root, [0.13, 0.11, 0.02], glowingMaterial(COLORS.fireboxGlow, 0), [-0.31, 0.4, -0.13]);
  const furnaceRight = box(root, [0.13, 0.11, 0.02], glowingMaterial(COLORS.fireboxGlow, 0), [-0.31, 0.4, 0.13]);
  for (const sz of [-1, 1]) {
    const fz = sz * 0.137;
    box(root, [0.148, 0.014, 0.014], inkIronMat, [-0.31, 0.460, fz]); // top lintel
    box(root, [0.148, 0.014, 0.016], brassBandMat, [-0.31, 0.340, fz]); // brass sill
    box(root, [0.014, 0.120, 0.014], inkIronMat, [-0.376, 0.400, fz]); // rear stile
    box(root, [0.014, 0.120, 0.014], inkIronMat, [-0.244, 0.400, fz]); // front stile
    box(root, [0.010, 0.112, 0.014], inkIronMat, [-0.31, 0.400, fz]); // central mullion
  }
  const cabFrontWin = box(root, [0.022, 0.095, 0.14], glowingMaterial(COLORS.fireboxGlow, 0), [-0.21, 0.435, 0]);
  cabFrontWin.name = 'engine-cab-front-window';
  // Full value-shifted tender bunker collar (West #3d6358, East #c94528) with heaped coal pile inside
  const tender = box(root, [0.2, 0.17, 0.29], body, [-0.44, 0.22, 0]);
  addInkOutline(root, tender, 1.08);
  const tenderRoof = markRoof(box(root, [0.21, 0.048, 0.30], roofMat, [-0.44, 0.328, 0]));
  addInkOutline(root, tenderRoof, 1.08);
  // Heaped dark anthracite coal pile cresting out of the tender bunker
  const coalHeapMat = material('#1c2226', { roughness: 0.92, metalness: 0.10 });
  const coalHeap = group(root, [-0.435, 0.352, 0]);
  coalHeap.name = 'engine-tender-coal';
  mesh(coalHeap, new THREE.DodecahedronGeometry(0.088, 0), coalHeapMat, [0, 0.016, 0], [0.2, 0.5, 0.1], [0.95, 0.58, 1.25]);
  mesh(coalHeap, new THREE.DodecahedronGeometry(0.056, 0), coalHeapMat, [-0.02, 0.032, -0.055], [0.4, 0.2, 0.3], [0.9, 0.65, 0.9]);
  mesh(coalHeap, new THREE.DodecahedronGeometry(0.052, 0), coalHeapMat, [0.02, 0.028, 0.055], [0.1, 0.8, 0.2], [0.9, 0.62, 0.9]);
  const tenderRimStrip = mesh(root, new THREE.BoxGeometry(0.22, 0.026, 0.305), rimStripMat, [-0.44, 0.362, 0]);
  tenderRimStrip.name = 'engine-tender-rim-strip';
  tenderRimStrip.userData.rimStrip = true;
  tenderRimStrip.visible = false;

  const wheels = [];
  for (const x of [-0.28, 0.19]) for (const z of [-0.15, 0.15]) wheels.push(wheel(root, 0.135, [x, 0.152, z], material(COLORS.ink), 0.04));
  const rods = [];
  const pistons = [];
  const connectingRods = [];
  for (const z of [-0.184, 0.184]) {
    const sz = Math.sign(z);
    // Coupling side rod linking both driving wheels
    const sideRod = box(root, [0.48, 0.024, 0.022], steelMat, [-0.045, 0.152, z]);
    sideRod.userData.baseX = -0.045;
    rods.push(sideRod);
    // Front cast-iron steam cylinder barrel + brass end caps
    cylinder(root, 0.045, 0.045, 0.125, iron, [0.320, 0.162, sz * 0.176], 10, [0, 0, Math.PI / 2]);
    cylinder(root, 0.048, 0.048, 0.014, brassBandMat, [0.384, 0.162, sz * 0.176], 10, [0, 0, Math.PI / 2]);
    cylinder(root, 0.048, 0.048, 0.014, brassBandMat, [0.256, 0.162, sz * 0.176], 10, [0, 0, Math.PI / 2]);
    // Slide-bar guide yoke behind cylinder
    box(root, [0.115, 0.010, 0.012], inkIronMat, [0.200, 0.186, sz * 0.184]);
    box(root, [0.115, 0.010, 0.012], inkIronMat, [0.200, 0.138, sz * 0.184]);
    // Reciprocating silver-steel piston rod + crosshead block
    const pistonGroup = group(root, [0.205, 0.162, sz * 0.184]);
    pistonGroup.name = 'engine-piston';
    pistonGroup.userData.baseX = 0.205;
    cylinder(pistonGroup, 0.011, 0.011, 0.115, steelMat, [0.025, 0, 0], 8, [0, 0, Math.PI / 2]);
    box(pistonGroup, [0.038, 0.036, 0.026], steelMat, [-0.020, 0, 0]);
    pistons.push(pistonGroup);
    // Main connecting rod linking crosshead to driving wheel crankpin
    const mainRod = box(root, [0.47, 0.018, 0.016], steelMat, [-0.045, 0.157, sz * 0.198]);
    mainRod.userData.baseX = -0.045;
    connectingRods.push(mainRod);
  }
  const chocks = group(root);
  for (const x of [-0.23, 0.15]) for (const z of [-0.19, 0.19]) box(chocks, [0.12, 0.075, 0.055], material(COLORS.wood), [x, 0.055, z], [0, 0, -0.22]);
  const pennant = makeFlag(root, [-0.46, 0.46, 0], side, [0.23, 0.13]);
  root.userData.mainFlag = pennant;
  s.engine = {
    headlamp,
    headlampHalo,
    headlampHaloMat,
    headlampCone,
    headlampConeMat,
    brassBandMat,
    furnace,
    furnaceWindows: [furnace, furnaceRight, cabFrontWin],
    stack,
    chocks,
    pennant,
    wheels,
    rods,
    pistons,
    connectingRods,
    boilerMat: iron,
    bodyMat: body,
    roofMat,
    rimStrips: [boilerRimStrip, cabRimStrip, tenderRimStrip],
    rimStripMat,
    assaultRimActive: false,
    assaultHeadlampMin: 0,
    baseHeadlampIntensity: 0,
    baseHaloOpacity: 0,
    baseConeOpacity: 0,
    baseBrassEmissive: 0.16,
    baseFireIntensity: 0,
  };
}
function disposeMeshes(root) {
  const seenGeo = new Set();
  const seenMat = new Set();
  root.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry && !_sharedGeos.has(o.geometry) && !seenGeo.has(o.geometry)) {
        seenGeo.add(o.geometry);
        o.geometry.dispose();
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && m !== _inkOutlineMat && !_sharedMats.has(m) && !seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
}
function cargoGroup(type, side) {
  const cargo = new THREE.Group();
  cargo.name = `cargo-${type}`;
  const brass = ['steel', 'shells', 'sealed'].includes(type) && material('#f2bf57', { metalness: 0.38, roughness: 0.42 });
  const ink = type !== 'grain' && type !== 'steel' && material(COLORS.ink);
  if (type === 'grain') {
    const timber = material('#593923');
    for (const z of [-0.14, 0.14]) box(cargo, [0.55, 0.14, 0.024], timber, [0, 0.39, z]);
    for (const x of [-0.27, 0.27]) box(cargo, [0.025, 0.14, 0.25], timber, [x, 0.39, 0]);
    const burlap = material('#dca54b');
    const sack = new THREE.CapsuleGeometry(0.094, 0.092, 3, 8);
    const seam = new THREE.TorusGeometry(0.094, 0.009, 4, 10);
    for (const z of [-0.078, 0.078, 0]) {
      const top = z === 0;
      const cloth = top ? material('#f3c86f') : burlap;
      for (const x of [-0.132, 0.132]) {
        const at = [x, top ? 0.595 : 0.45, z];
        const body = mesh(cargo, sack, cloth, at, [0, top ? x * 0.65 : 0, Math.PI / 2], [1, 1, 0.82]);
        body.userData.sack = true;
        addInkOutline(cargo, body, 1.052);
        mesh(cargo, seam, timber, at, [0, Math.PI / 2, 0], [0.82, 1, 1]);
      }
    }
  } else if (type === 'steel') {
    // Exposed webs and bright rolled edges leave true I profiles at both ends.
    const iron = material('#344959', { metalness: 0.32, roughness: 0.5 });
    const edge = material('#91a8b4', { metalness: 0.32, roughness: 0.45 });
    for (const z of [-0.074, 0.074]) {
      const web = box(cargo, [0.58, 0.2, 0.041], iron, [0, 0.45, z]);
      web.userData.ironIngot = true;
      for (const y of [0.337, 0.558]) box(cargo, [0.58, 0.043, 0.125], iron, [0, y, z]);
      box(cargo, [0.58, 0.012, 0.032], edge, [0, 0.582, z + Math.sign(z) * 0.044]).userData.ingotHighlight = true;
    }
    for (const x of [-0.155, 0.155]) box(cargo, [0.047, 0.29, 0.29], brass, [x, 0.457, 0]);
  } else if (type === 'shells') {
    const red = glowingMaterial('#ed391d', 0.26);
    const steel = material(COLORS.iron);
    box(cargo, [0.32, 0.12, 0.285], ink, [-0.112, 0.372, 0]);
    for (const x of [-0.184, -0.04]) for (const z of [-0.07, 0.07]) {
      const casing = cylinder(cargo, 0.058, 0.062, 0.166, steel, [x, 0.49, z], 8);
      casing.userData.shellCasing = true;
      cylinder(cargo, 0.015, 0.059, 0.103, brass, [x, 0.625, z], 8);
    }
    box(cargo, [0.21, 0.237, 0.285], material(COLORS.wood), [0.167, 0.43, 0]);
    box(cargo, [0.22, 0.035, 0.3], ink, [0.167, 0.55, 0]);
    box(cargo, [0.082, 0.27, 0.31], red, [0.167, 0.45, 0]);
    box(cargo, [0.32, 0.045, 0.3], red, [-0.112, 0.409, 0]);
  } else if (type === 'troops') {
    const livery = material(standColor(side));
    const ivory = material(COLORS.ivory);
    const light = glowingMaterial('#ffb348', 1.2);
    box(cargo, [0.57, 0.286, 0.287], ink, [0, 0.456, 0]);
    box(cargo, [0.59, 0.078, 0.32], livery, [0, 0.39, 0]);
    box(cargo, [0.59, 0.032, 0.322], ivory, [0, 0.445, 0]);
    for (const x of [-0.21, -0.07, 0.07, 0.21]) {
      box(cargo, [0.094, 0.093, 0.302], light, [x, 0.525, 0]);
    }
    box(cargo, [0.62, 0.045, 0.34], livery, [0, 0.612, 0]);
    box(cargo, [0.46, 0.04, 0.114], ivory, [0, 0.651, 0]);
  } else if (type === 'sealed') {
    const canvas = material('#30343a', { roughness: 1 });
    box(cargo, [0.58, 0.23, 0.303], canvas, [0, 0.427, 0]);
    const across = [0, 0, Math.PI / 2];
    cylinder(cargo, 0.158, 0.158, 0.59, canvas, [0, 0.526, 0], 12, across);
    for (const x of [-0.207, 0.207]) {
      cylinder(cargo, 0.164, 0.164, 0.039, ink, [x, 0.526, 0], 12, across);
      box(cargo, [0.039, 0.21, 0.319], ink, [x, 0.423, 0]);
    }
    cylinder(cargo, 0.138, 0.147, 0.061, brass, [0, 0.677, 0], 12);
    cylinder(cargo, 0.115, 0.12, 0.033, glowingMaterial('#bd1224', 0.28), [0, 0.721, 0], 12);
    box(cargo, [0.097, 0.022, 0.097], brass, [0, 0.746, 0], [0, Math.PI / 4, 0]);
  }
  return cargo;
}
function makeWagon(root, s, side, initialCargo) {
  const bed = box(root, [0.63, 0.075, 0.31], material(COLORS.wood), [0, 0.27, 0]);
  addInkOutline(root, bed, 1.08);
  const ironMat = material(COLORS.ink, { metalness: 0.32, roughness: 0.56 });
  const brassMat = material(COLORS.brass, { metalness: 0.46, roughness: 0.36 });
  for (const x of [-0.28, 0.28]) for (const z of [-0.13, 0.13]) box(root, [0.035, 0.2, 0.035], ironMat, [x, 0.38, z]);
  for (const z of [-0.15, 0.15]) box(root, [0.63, 0.035, 0.022], ironMat, [0, 0.32, z]);
  // 1887 Habsburg end buffers & axlebox journal springs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cylinder(root, 0.018, 0.020, 0.034, ironMat, [sx * 0.332, 0.245, sz * 0.105], 8, [0, 0, Math.PI / 2]);
    }
    box(root, [0.026, 0.018, 0.036], brassMat, [sx * 0.326, 0.245, 0]);
  }
  const wheels = [];
  for (const x of [-0.23, 0.23]) for (const z of [-0.18, 0.18]) {
    wheels.push(wheel(root, 0.105, [x, 0.12, z], material(COLORS.ink), 0.035));
    box(root, [0.048, 0.042, 0.028], ironMat, [x, 0.205, z * 0.92]);
  }
  const cargoRoot = group(root);
  let cargo = null;
  let cargoType = null;
  const setCargo = (value) => {
    if (value === 'men') value = 'troops';
    if (value != null && !['troops', 'shells', 'grain', 'steel', 'sealed'].includes(value)) throw new RangeError(`Unknown wagon cargo: ${value}`);
    if (cargoType === value && (value !== 'troops' || cargo.userData.owner === s.owner)) return;
    if (cargo) { cargoRoot.remove(cargo); disposeMeshes(cargo); }
    cargoType = value ?? null;
    cargo = value == null ? null : cargoGroup(value, s.owner ?? side);
    if (cargo) {
      cargo.userData.owner = s.owner;
      cargoRoot.add(cargo);
    }
  };
  setCargo(initialCargo ?? null);
  s.wagon = { wheels, setCargo, get cargoType() { return cargoType; } };
}
function setEngineRunning(s, running) {
  if (!s.engine) return;
  const e = s.engine;
  e.running = !!running;
  // W8-D: staged/running locomotives gleam like pressurized 1887 steam ironclads (brass bands, #ffbc58 firebox, golden headlamp cone/halo)
  if (e.running) {
    e.headlamp.material.color.set(COLORS.headlampWarm);
    e.headlamp.material.emissive.set(COLORS.headlampEmissive);
    e.headlamp.material.emissiveIntensity = 2.45;
    e.baseHeadlampIntensity = 2.45;
    if (e.brassBandMat) {
      e.brassBandMat.emissive.set(COLORS.brassBandGlow);
      e.brassBandMat.emissiveIntensity = 0.48;
      e.baseBrassEmissive = 0.48;
    }
    if (e.headlampHaloMat && e.headlampHalo && !e.assaultRimActive) {
      e.headlampHaloMat.opacity = 0.34;
      e.headlampHalo.visible = true;
      e.baseHaloOpacity = 0.34;
    }
    if (e.headlampConeMat && e.headlampCone && !e.assaultRimActive) {
      e.headlampConeMat.opacity = 0.22;
      e.headlampCone.visible = true;
      e.baseConeOpacity = 0.22;
    }
    e.baseFireIntensity = 2.65;
    for (const fw of e.furnaceWindows || [e.furnace]) {
      fw.material.emissive.set(COLORS.fireboxHot);
      fw.material.emissiveIntensity = 2.65;
    }
  } else {
    e.headlamp.material.color.set(COLORS.amber);
    e.headlamp.material.emissive.set(COLORS.amber);
    e.headlamp.material.emissiveIntensity = 0;
    e.baseHeadlampIntensity = 0;
    if (e.brassBandMat) {
      e.brassBandMat.emissive.set('#b88228');
      e.brassBandMat.emissiveIntensity = 0.16;
      e.baseBrassEmissive = 0.16;
    }
    if (e.headlampHaloMat && e.headlampHalo && !e.assaultRimActive) {
      e.headlampHaloMat.opacity = 0;
      e.headlampHalo.visible = false;
      e.baseHaloOpacity = 0;
    }
    if (e.headlampConeMat && e.headlampCone && !e.assaultRimActive) {
      e.headlampConeMat.opacity = 0;
      e.headlampCone.visible = false;
      e.baseConeOpacity = 0;
    }
    e.baseFireIntensity = 0;
    for (const fw of e.furnaceWindows || [e.furnace]) {
      fw.material.emissive.set(COLORS.fireboxGlow);
      fw.material.emissiveIntensity = 0;
    }
  }
  e.stack.material.color.set(running ? '#586a78' : '#3d4a54');
  e.chocks.visible = !running;
  e.pennant.root.visible = true;
  e.pennant.root.position.y = running ? 0.46 : 0.18;
  if (!running && !e.assaultRimActive) {
    setEngineAssaultRim(s, 0, 0, s.owner);
  }
}
function setEngineAssaultRim(s, intensity = 0, blastFlare = 0, ownerSide = s.owner) {
  if (!s.engine) return;
  const e = s.engine;
  const side = ownerSide === 'west' || ownerSide === 'east' ? ownerSide : s.owner;
  const isEast = side === 'east';
  const rimCol = side === 'west' ? COLORS.westLocoRim : isEast ? COLORS.eastLocoRim : COLORS.brass;
  const k = THREE.MathUtils.clamp(Number(intensity) || 0, 0, 1.5);
  const f = THREE.MathUtils.clamp(Number(blastFlare) || 0, 0, 1);
  e.assaultRimActive = k > 0.01 || f > 0.01;
  if (e.boilerMat) {
    e.boilerMat.emissive.set(rimCol);
    e.boilerMat.emissiveIntensity = Math.min(1.65, k * (isEast ? 1.50 : 1.0));
  }
  if (e.roofMat) {
    e.roofMat.emissive.set(isEast ? '#f25c40' : rimCol);
    e.roofMat.emissiveIntensity = Math.min(1.65, k * (isEast ? 1.40 : 0.85));
  }
  if (e.bodyMat) {
    e.bodyMat.emissive.set(rimCol);
    e.bodyMat.emissiveIntensity = Math.min(1.25, k * (isEast ? 0.95 : 0.55));
  }
  if (e.rimStripMat) {
    e.rimStripMat.color.set(isEast ? COLORS.eastLocoRimHi : COLORS.locoBoilerHi);
    const stripOp = e.assaultRimActive
      ? THREE.MathUtils.clamp(f > 0 ? Math.max(isEast ? 0.82 : 0.65, f) : k * (isEast ? 1.15 : 0.82), 0, 1)
      : 0;
    e.rimStripMat.opacity = stripOp;
    for (const rs of e.rimStrips || []) rs.visible = stripOp > 0.02;
  }
  if (e.brassBandMat) {
    e.brassBandMat.emissive.set(e.assaultRimActive || e.running ? COLORS.brassBandGlow : '#b88228');
    const bandInt = e.assaultRimActive ? (isEast ? 1.05 : 0.65) : (e.running ? 0.48 : 0.16);
    e.brassBandMat.emissiveIntensity = bandInt;
    e.baseBrassEmissive = bandInt;
  }
  if (e.headlamp?.material) {
    if (e.assaultRimActive) {
      e.headlamp.material.color.set('#fff2c8');
      e.headlamp.material.emissive.set('#ffe498');
      e.assaultHeadlampMin = isEast ? 3.6 : 3.0;
      e.headlamp.material.emissiveIntensity = Math.max(e.headlamp.material.emissiveIntensity, e.assaultHeadlampMin);
    } else if (e.running) {
      e.assaultHeadlampMin = 0;
      e.headlamp.material.color.set(COLORS.headlampWarm);
      e.headlamp.material.emissive.set(COLORS.headlampEmissive);
      e.headlamp.material.emissiveIntensity = Math.max(2.45, e.baseHeadlampIntensity || 2.45);
    } else {
      e.assaultHeadlampMin = 0;
      e.headlamp.material.color.set(COLORS.amber);
      e.headlamp.material.emissive.set(COLORS.amber);
      e.headlamp.material.emissiveIntensity = 0;
    }
  }
  if (e.headlampHaloMat && e.headlampHalo) {
    const haloOp = e.assaultRimActive
      ? THREE.MathUtils.clamp((isEast ? 0.62 : 0.44) + f * 0.34, 0, 0.94)
      : (e.running ? 0.34 : 0);
    e.headlampHaloMat.opacity = haloOp;
    e.headlampHalo.visible = haloOp > 0.02;
    e.baseHaloOpacity = haloOp;
  }
  if (e.headlampConeMat && e.headlampCone) {
    const coneOp = e.assaultRimActive
      ? THREE.MathUtils.clamp((isEast ? 0.34 : 0.26) + f * 0.18, 0, 0.52)
      : (e.running ? 0.22 : 0);
    e.headlampConeMat.opacity = coneOp;
    e.headlampCone.visible = coneOp > 0.02;
    e.baseConeOpacity = coneOp;
  }
  if (e.furnaceWindows) {
    const fireCol = (e.assaultRimActive || e.running) ? COLORS.fireboxHot : COLORS.fireboxGlow;
    const fireInt = e.assaultRimActive
      ? (isEast ? 3.4 + f * 0.9 : 2.75 + f * 0.6)
      : (e.running ? 2.65 : 0);
    e.baseFireIntensity = fireInt;
    for (const fw of e.furnaceWindows) {
      fw.material.emissive.set(fireCol);
      fw.material.emissiveIntensity = fireInt;
    }
  }
}
function applySeason(s, season) {
  const definition = season && typeof season === 'object' ? season : { t: Number(season) || 0 };
  const frost = definition.t >= 0.45;
  const deepFreeze = definition.t >= 0.65;
  s.weatherSpeed = definition.t >= 0.85 ? 0 : frost ? 0.38 : 1;
  for (const cap of s.frostCaps) cap.visible = frost;
  if (s.fortWallMat) {
    s.fortWallMat.color.set(deepFreeze ? COLORS.fortWallWinter : COLORS.stoneLight);
  }
  if (s.portIce) {
    s.portFrozen = !!definition.portFrozen || s.weatherSpeed === 0;
    s.portIce.visible = s.portChains.visible = s.portFrozen;
    s.craneChain.visible = !s.portFrozen;
    s.craneArm.rotation.z = s.portFrozen ? -0.52 : -0.26;
    s.barge.userData.frozen = s.portFrozen;
  }
  s.fordFrozen = !!definition.fordFrozen;
  s.season = definition;
}
function hearthAmbientBase(root) {
  const kind = root.userData.kind;
  if (kind === 'works' || kind === 'mine' || !!root.userData.builtWorks) return 0.58;
  if (kind === 'hub') return 0.54;
  if (kind === 'capital') return 0.52;
  return 0;
}
function applySupplyState(root, s, supplied) {
  s.supplied = supplied !== false;
  s.cut = !s.supplied;
  root.userData.supplied = s.supplied;
  root.userData.cut = s.cut;
  const ambientBase = hearthAmbientBase(root);
  if (!s.supplied) {
    s.pulse = 0;
    for (const emitter of s.production) {
      if (emitter.userData.warmColor === undefined) emitter.userData.warmColor = emitter.material.color.getHex();
      if (emitter.userData.warmEmissive === undefined) emitter.userData.warmEmissive = emitter.material.emissive.getHex();
      emitter.material.color.set(COLORS.coldHearth);
      emitter.material.emissive.set(COLORS.coldHearth);
      emitter.material.emissiveIntensity = 0.18;
    }
    for (const smoke of s.smokes) smoke.visible = false;
    if (s.pulseSmoke) s.pulseSmoke.visible = false;
    for (const sp of s.sparks) { sp.visible = false; sp.material.emissiveIntensity = 0; }
  } else {
    for (const emitter of s.production) {
      if (emitter.userData.warmColor !== undefined) emitter.material.color.setHex(emitter.userData.warmColor);
      if (emitter.userData.warmEmissive !== undefined) emitter.material.emissive.setHex(emitter.userData.warmEmissive);
      emitter.material.emissiveIntensity = Math.max(ambientBase, (s.pulse || 0) * 2.8);
    }
  }
  if (['hub', 'bridgehead', 'fort', 'port', 'works', 'mine', 'farmland'].includes(root.userData.kind)) {
    setTownMorale(root, root.userData.morale ?? 0, s);
  }
}
function pulseProduction(root, s) {
  if (s.supplied === false) return;
  const hasProduction = ['capital', 'farmland', 'mine'].includes(root.userData.kind) || root.userData.builtWorks;
  if (!hasProduction) return;
  s.pulse = 1;
  for (const emitter of s.production) {
    if (emitter.userData.warmColor !== undefined) emitter.material.color.setHex(emitter.userData.warmColor);
    if (emitter.userData.warmEmissive !== undefined) emitter.material.emissive.setHex(emitter.userData.warmEmissive);
    emitter.material.emissiveIntensity = 2.8;
  }
  for (const smoke of s.smokes) {
    smoke.visible = true;
    smoke.traverse((o) => { if (o.isMesh) o.material.opacity = 0.45; });
  }
  s.pulseSmoke.visible = true;
  s.pulseSmoke.traverse((o) => { if (o.isMesh) o.material.opacity = 0.42; });
  s.sparks.forEach((spark) => { spark.visible = true; spark.material.emissiveIntensity = 2.2; });
}
function updateModel(root, s, dt, elapsed) {
  const time = Number(elapsed) || 0, delta = Math.max(0, Number(dt) || 0);
  if (s.flagCloths.length) s.flagCloths.forEach((f, i) => { f.rotation.z = Math.sin(time * 3 + i) * 0.055; });
  if (s.sails) s.sails.rotation.z += delta * 0.46 * s.weatherSpeed;
  if (s.windingWheel && s.supplied) s.windingWheel.rotation.z -= delta * 0.68;
  if (s.engine?.running) {
    const a = time * 7;
    s.engine.wheels.forEach((w) => { w.userData.spokes.rotation.z = a; });
    s.engine.rods.forEach((r, i) => {
      const th = a + i * Math.PI;
      r.position.x = (r.userData.baseX ?? -0.045) + Math.cos(th) * 0.034;
      r.position.y = 0.152 + Math.sin(th) * 0.034;
    });
    if (s.engine.pistons) {
      s.engine.pistons.forEach((p, i) => {
        const th = a + i * Math.PI;
        p.position.x = (p.userData.baseX ?? 0.205) + Math.cos(th) * 0.032;
      });
    }
    if (s.engine.connectingRods) {
      s.engine.connectingRods.forEach((cr, i) => {
        const th = a + i * Math.PI;
        const dx = Math.cos(th) * 0.033;
        const dy = Math.sin(th) * 0.034;
        cr.position.x = (cr.userData.baseX ?? -0.045) + dx;
        cr.position.y = 0.157 + dy * 0.5;
        cr.rotation.z = Math.atan2(0.010 - dy, 0.47);
      });
    }
    if (!s.engine.assaultRimActive) {
      // Gentle pressurized steam breathing on staged/running locomotives (zero strobe!)
      const steamBreath = 1 + 0.065 * Math.sin(time * 2.8 + (s.flickerPhase || 0));
      if (s.engine.brassBandMat) {
        s.engine.brassBandMat.emissiveIntensity = (s.engine.baseBrassEmissive || 0.42) * steamBreath;
      }
      if (s.engine.headlampHaloMat) {
        s.engine.headlampHaloMat.opacity = (s.engine.baseHaloOpacity || 0.34) * steamBreath;
      }
      if (s.engine.headlampConeMat) {
        s.engine.headlampConeMat.opacity = (s.engine.baseConeOpacity || 0.22) * steamBreath;
      }
      const fireBase = s.engine.baseFireIntensity || 2.65;
      for (const fw of s.engine.furnaceWindows || [s.engine.furnace]) {
        fw.material.emissiveIntensity = fireBase * steamBreath;
      }
    }
  }
  if (s.wagon) s.wagon.wheels.forEach((w) => { if (s.wagon.running) w.userData.spokes.rotation.z = time * 7; });
  if (s.portFrozen !== true && s.barge) s.barge.position.y = 0.045 + Math.sin(time * 1.4) * 0.018;
  if (s.crane && !s.portFrozen) {
    s.cranePhase += delta * 0.48 * s.weatherSpeed;
    s.crane.rotation.y = Math.sin(s.cranePhase) * 0.36;
  }
  if (s.people?.visible) s.people.position.x = Math.sin(time * 0.45) * 0.025;
  if (s.cart?.visible && root.userData.morale >= 4) s.cart.position.x = -0.83 + Math.sin(time * 0.38) * 0.12;
  if (root.userData.kind === 'capital') {
    if (s.previewMoraleDelta) {
      applyCapitalPreviewMorale(root, s, time);
    } else if ((root.userData.morale ?? 0) >= 4 && s.moraleBase) {
      // W8-D: cozy organic ±8% hearth shimmer when well-fed (m >= 4), zero strobe
      const m = root.userData.morale;
      const ph = s.flickerPhase || 0;
      const base = s.moraleBase;
      const blockBreath = (i) =>
        1 + 0.055 * Math.sin(time * 1.45 + ph + i * 1.15) + 0.025 * Math.sin(time * 2.75 + ph * 1.7 + i * 2.1);
      for (const { block, pane } of s.moraleParts.windows) {
        if (block < m) {
          pane.material.emissiveIntensity = base.winBaseIntensity * blockBreath(block);
        }
      }
      s.spills.forEach((spill, i) => {
        if (i < m && spill.visible) {
          spill.material.opacity = base.spillOpacity * blockBreath(i);
        }
      });
      if (s.roofLanterns) {
        for (const rl of s.roofLanterns) {
          if (rl.block < m) {
            const b = blockBreath(rl.block + 0.5);
            rl.globe.material.emissiveIntensity = base.litLanternEmissive * b;
            if (rl.spill && rl.spill.visible) {
              rl.spill.material.opacity = base.litLanternSpillOp * b;
            }
          }
        }
      }
      if (s.ovens && base.ovenIntensity > 0) {
        const ob = blockBreath(0);
        for (const o of s.ovens) o.material.emissiveIntensity = base.ovenIntensity * ob;
      }
    }
  }
  // Soldier bayonet lunge + damped recoil & spinning tin casualty tokens
  const lungeActive = Boolean(s.lungeState?.active);
  if (s.lungeState && s.lungeGroup) {
    const ls = s.lungeState;
    if (ls.active) {
      ls.age += delta;
      if (ls.age >= ls.duration) {
        ls.active = false;
        s.lungeGroup.position.set(0, 0, 0);
        s.lungeGroup.rotation.set(0, 0, 0);
      } else {
        const u = ls.age / ls.duration;
        // Fast 0..0.24 aggressive 0.42-unit bayonet punch-out, then damped elastic recoil back to rest
        let factor;
        if (u < 0.24) {
          const p = u / 0.24;
          factor = Math.sin(p * Math.PI * 0.5);
        } else {
          const r = (u - 0.24) / 0.76;
          factor = Math.exp(-4.6 * r) * Math.cos(r * Math.PI * 1.35);
        }
        const dist = ls.dist * factor;
        s.lungeGroup.position.set(ls.lx * dist, Math.max(0, factor * 0.055), ls.lz * dist);
        s.lungeGroup.rotation.set(ls.lz * 0.22 * factor, 0, -ls.lx * 0.22 * factor);
      }
    }
  }
  // Calm, staggered stationary sentry breathing, subtle weight-shift & rare head/rifle check
  if (s.soldierIdles && s.soldierIdles.length) {
    if (lungeActive || s.lungeState?.active) {
      for (const idl of s.soldierIdles) {
        idl.fig.scale.setScalar(idl.baseScale);
        idl.fig.rotation.z = 0;
        idl.headGroup.rotation.y = 0;
        idl.rifle.rotation.z = idl.baseRifleZ;
      }
    } else if (delta > 0) {
      for (const idl of s.soldierIdles) {
        const breath = 1 + 0.014 * Math.sin(time * 1.35 + idl.phase);
        idl.fig.scale.set(idl.baseScale, idl.baseScale * breath, idl.baseScale);
        idl.fig.rotation.z = Math.sin(time * 0.68 + idl.phase * 1.37) * 0.022;
        const cycle = ((time * 0.13 + idl.phase * 0.41) % 1 + 1) % 1;
        const glance = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) : 0;
        idl.headGroup.rotation.y = idl.turnDir * 0.25 * glance;
        idl.rifle.rotation.z = idl.baseRifleZ + glance * 0.042;
      }
    }
  }
  if (s.casualties && s.casualties.length) {
    let anyActive = false;
    for (const c of s.casualties) {
      if (!c.active) continue;
      c.age += delta;
      if (c.age >= c.life) {
        c.active = false;
        c.group.visible = false;
        c.group.position.set(0, 0.22, 0);
        c.group.rotation.set(0, 0, 0);
        c.group.scale.setScalar(1);
        continue;
      }
      anyActive = true;
      c.vy -= c.gravity * delta;
      c.group.position.x += c.vx * delta;
      c.group.position.y += c.vy * delta;
      c.group.position.z += c.vz * delta;
      if (c.group.position.y < 0.06) {
        c.group.position.y = 0.06;
        if (c.vy < 0) {
          c.vy = -c.vy * 0.38;
          c.vx *= 0.6;
          c.vz *= 0.6;
        }
      }
      c.group.rotation.x += c.rx * delta;
      c.group.rotation.y += c.ry * delta;
      c.group.rotation.z += c.rz * delta;
      const fade = Math.max(0.05, 1 - Math.pow(c.age / c.life, 2.2));
      c.group.scale.setScalar(fade);
    }
    if (s.casualtyGroup) s.casualtyGroup.visible = anyActive;
  }

  s.pulse = Math.max(0, (s.pulse || 0) - delta * 1.7);
  const level = s.pulse;
  // applySupplyState owns cold slate and restoration. Only animate live hearths.
  if (s.supplied && s.production.length) {
    const ambientBase = hearthAmbientBase(root);
    const foundry = root.userData.builtWorks ? 0.96 + 0.19 * Math.sin(time * 1.6 + s.flickerPhase) : 0;
    const ambientFurnace = ambientBase > 0
      ? ambientBase + Math.sin(time * 5.2 + (s.flickerPhase || 0)) * (ambientBase * 0.20) + Math.sin(time * 11.7 + (s.flickerPhase || 0)) * (ambientBase * 0.08)
      : 0;
    for (const emitter of s.production) {
      emitter.material.emissiveIntensity = Math.max(emitter.userData.foundry ? foundry : ambientFurnace, level * 2.8);
    }
  }
  const hasProduction = ['capital', 'farmland', 'mine'].includes(root.userData.kind) || !!root.userData.builtWorks;
  const smokeActive = hasProduction && level > 0 && s.supplied !== false;
  for (const smoke of s.smokes) {
    smoke.visible = smokeActive;
    let puffIndex = 0;
    smoke.traverse((o) => { if (o.isMesh) { o.material.opacity = smokeActive ? level * 0.45 : 0; o.position.y = (puffIndex++ - 1) * 0.12 + (1 - level) * 0.1; } });
  }
  s.pulseSmoke.visible = smokeActive;
  let puffIndex = 0;
  s.pulseSmoke.traverse((o) => { if (o.isMesh) { o.material.opacity = smokeActive ? level * 0.42 : 0; o.position.y = (puffIndex++ - 1) * 0.11 + (1 - level) * 0.1; } });
  s.sparks.forEach((spark, i) => { spark.visible = smokeActive; spark.material.emissiveIntensity = smokeActive ? level * 2.2 : 0; spark.rotation.y = time * (i + 1); });
}
function createModel(kind, owner, opts, root, s) {
  switch (kind) {
    case 'capital':
      s.spills = []; makeCapital(root, owner, s); root.userData.cityState = s; break;
    case 'farmland': makeFarm(root, owner, s); break;
    case 'mine': makeMine(root, owner, s); break;
    case 'works': makeWorks(root, owner, s, true); break;
    case 'hub': makeDepot(root, owner, s); break;
    case 'bridgehead': makeBridgehead(root, owner); break;
    case 'port': makePort(root, s); break;
    case 'fort': makeStarFort(root, s); break;
    case 'soldiers': makeSoldiers(root, owner, s, opts.regiments ?? 1); break;
    case 'engine': makeEngine(root, owner, s); break;
    case 'wagon': makeWagon(root, s, owner, opts.cargo ?? null); break;
    case 'loop': makeLoop(root); break;
  }
  const hasStructures = ['capital', 'farmland', 'mine', 'works', 'hub', 'bridgehead', 'port', 'fort'].includes(kind);
  s.structureFort = hasStructures ? group(root) : new THREE.Group();
  s.structureWorks = hasStructures ? group(root) : new THREE.Group();
  s.structureLoop = hasStructures ? group(root) : new THREE.Group();
  makeLowBastion(s.structureFort);
  if (hasStructures && kind !== 'works') makeWorks(s.structureWorks, owner, s, true);
  makeLoop(s.structureLoop);
  root.userData.structureFort = s.structureFort;
  root.userData.structureWorks = s.structureWorks;
  root.userData.structureLoop = s.structureLoop;
  addProductionEffects(root, s);
  root.userData.frostCaps = s.frostCaps;
  root.userData.flagCloths = s.flagCloths;
  if (['capital', 'farmland', 'mine', 'works', 'hub', 'bridgehead', 'port', 'fort'].includes(kind)) addStructures(root, opts.structures ?? [], kind);
  else addStructures(root, [], kind);
  if (['farmland', 'mine', 'works', 'hub', 'bridgehead', 'port', 'fort'].includes(kind)) addTownLights(root, s);
  ownerPaint(root, owner);
}
function makeLowBastion(parent) {
  const wallMat = material(COLORS.stoneLight);
  for (const [x, z, w, d] of [[0, -0.56, 1.35, 0.1], [0, 0.56, 1.35, 0.1], [-0.66, 0, 0.1, 1.05], [0.66, 0, 0.1, 1.05]]) {
    box(parent, [w, 0.19, d], wallMat, [x, 0.23, z]).userData.fortWall = true;
    const count = w > d ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const xx = w > d ? x - w / 2 + 0.16 + i * (w - 0.28) / (count - 1) : x;
      const zz = w > d ? z : z - d / 2 + 0.13 + i * (d - 0.22) / (count - 1);
      box(parent, [0.07, 0.1, 0.026], material(COLORS.ink), [xx, 0.23, zz - 0.06]);
    }
  }
}
function makeSoldiers(root, side, s, count) {
  const SOLDIER_SCALE = 1.32;
  const STAND_TOP_Y = 0.175;
  const lungeGroup = group(root);
  lungeGroup.name = 'soldier-lunge-group';

  // Circular wide-bevel ringed plinth for West (verdigris rim #8fc4b8, #1d4b4f core)
  // and East (bright ivory rim #f2e8d4, #8e2c1e core)
  const circleStand = group(lungeGroup);
  circleStand.name = 'stand-circle';
  cylinder(circleStand, 0.50, 0.52, 0.030, material(COLORS.ink), [0, 0.015, 0], 28);
  const circleRim = markStandRim(cylinder(circleStand, 0.46, 0.495, 0.125, material(standRimColor(side)), [0, 0.092, 0], 28));
  circleRim.userData.standRim = true;
  const circleCore = markStand(cylinder(circleStand, 0.31, 0.33, 0.068, material(standColor(side)), [0, 0.148, 0], 28));
  circleCore.userData.standDisc = true;
  // W5-A / W12.1: crisp pale edge rim so stands separate from dark ground in grayscale
  const keylineMat = material(COLORS.plinthKeyline, { emissive: COLORS.plinthKeyline, emissiveIntensity: 0.26, roughness: 0.56 });
  const circleKeyline = mesh(circleStand, new THREE.TorusGeometry(0.478, 0.016, 4, 36), keylineMat, [0, 0.156, 0], [Math.PI / 2, 0, 0]);
  circleKeyline.userData.plinthKeyline = true;

  // Distinct chamfered brass-gold octagon plinth for Neutral (#e8dec8 top + #c59b43 rim)
  const octagonStand = group(lungeGroup);
  octagonStand.name = 'stand-octagon';
  octagonStand.rotation.y = Math.PI / 8;
  cylinder(octagonStand, 0.51, 0.53, 0.028, material(COLORS.lozenge), [0, 0.014, 0], 8);
  const octRim = cylinder(octagonStand, 0.45, 0.505, 0.125, material(COLORS.neutralStandRim), [0, 0.090, 0], 8);
  octRim.userData.standRim = true;
  octRim.userData.neutralStandRim = true;
  const octCore = cylinder(octagonStand, 0.33, 0.36, 0.068, material(COLORS.neutralStand), [0, 0.148, 0], 8);
  octCore.userData.standDisc = true;
  octCore.userData.neutralStandCore = true;
  const octKeyline = mesh(octagonStand, new THREE.TorusGeometry(0.478, 0.016, 4, 8), keylineMat, [0, 0.154, 0], [Math.PI / 2, 0, 0]);
  octKeyline.userData.plinthKeyline = true;

  root.userData.circleStand = circleStand;
  root.userData.octagonStand = octagonStand;
  circleStand.visible = side !== 'neutral';
  octagonStand.visible = side === 'neutral';

  const ranks = [];
  const uniform = material(factionColor(side));
  // W12.1 anti-crush brass shoulder catchlight & ivory/pewter helmet rim readability
  const brassGlintMat = material('#f3d274', { metalness: 0.50, roughness: 0.28, emissive: '#946d1e', emissiveIntensity: 0.34 });
  const pewterRimMat = material('#ebe4d4', { metalness: 0.36, roughness: 0.34, emissive: '#7f7868', emissiveIntensity: 0.30 });
  const helmetDarkMat = material('#2a3b42', { metalness: 0.32, roughness: 0.44 });
  const ivoryPlumeMat = material('#f8f2e4', { roughness: 0.56, emissive: '#827866', emissiveIntensity: 0.24 });
  const bayonetMat = material('#f0ece0', { metalness: 0.58, roughness: 0.24, emissive: '#646054', emissiveIntensity: 0.24 });
  const soldierHeadgearSets = [];
  const soldierIdles = [];

  // W5-A: a fourth reserve rank appears on large stacks (>= 6) so 2 vs 13 never read alike
  for (let rank = 0; rank < 4; rank++) {
    const row = group(lungeGroup);
    const positions = rank === 0
      ? [[-0.04, 0.02]]
      : rank === 1
        ? [[-0.19, 0.08], [0.19, 0.08]]
        : rank === 2
          ? [[-0.25, 0.15], [0, 0.12], [0.25, 0.15]]
          : [[-0.27, -0.2], [-0.09, -0.25], [0.09, -0.25], [0.27, -0.2]];
    positions.forEach(([x, z], posIdx) => {
      const fig = group(row, [x, STAND_TOP_Y, z]);
      fig.scale.setScalar(SOLDIER_SCALE);
      fig.userData.soldierFigure = true;

      // Grounded dark boots base
      box(fig, [0.092, 0.036, 0.084], material(COLORS.ink), [0, 0.018, 0]);
      // Uniform coat torso + ink outline + subtle pale-parchment outer keyline for dark-roof separation
      const torso = cylinder(fig, 0.054, 0.066, 0.18, uniform, [0, 0.124, 0], 8);
      addInkOutline(fig, torso, 1.10);
      addParchmentKeyline(fig, torso, 1.17);
      // Bright brass shoulder epaulet & collar catchlight
      const epaulets = box(fig, [0.156, 0.030, 0.062], brassGlintMat, [0, 0.205, 0]);
      epaulets.userData.brassEpaulet = true;
      // Articulated head + headgear group for calm sentry idle glances
      const headGroup = group(fig);
      headGroup.name = 'soldier-head-group';
      const head = sphere(headGroup, 0.056, material(COLORS.cream), [0, 0.256, 0]);
      addInkOutline(headGroup, head, 1.10);
      addParchmentKeyline(headGroup, head, 1.17);

      // Faction-distinct headgear silhouettes (West shako, East pickelhaube, Neutral kepi) with ivory/pewter rim
      const westHelm = group(headGroup);
      westHelm.name = 'helm-west-shako';
      cylinder(westHelm, 0.066, 0.054, 0.086, helmetDarkMat, [0, 0.326, 0], 8);
      cylinder(westHelm, 0.070, 0.068, 0.015, pewterRimMat, [0, 0.366, 0], 8); // ivory/pewter crown rim
      box(westHelm, [0.070, 0.014, 0.042], helmetDarkMat, [0, 0.288, 0.042]); // visor
      box(westHelm, [0.072, 0.008, 0.012], pewterRimMat, [0, 0.292, 0.062]); // visor edge catchlight
      box(westHelm, [0.036, 0.038, 0.014], brassGlintMat, [0, 0.328, 0.056]); // front brass cockade
      cylinder(westHelm, 0.015, 0.023, 0.056, ivoryPlumeMat, [0, 0.388, 0.012], 6); // bright ivory shako plume

      const eastHelm = group(headGroup);
      eastHelm.name = 'helm-east-pickelhaube';
      sphere(eastHelm, 0.060, helmetDarkMat, [0, 0.298, 0], [1, 0.74, 1]);
      cylinder(eastHelm, 0.066, 0.067, 0.014, pewterRimMat, [0, 0.294, 0], 10); // ivory/pewter helmet rim
      cylinder(eastHelm, 0.063, 0.065, 0.016, brassGlintMat, [0, 0.282, 0], 10); // brass brow band
      mesh(eastHelm, new THREE.ConeGeometry(0.023, 0.110, 6), brassGlintMat, [0, 0.378, 0]); // iconic spike

      const neutralHelm = group(headGroup);
      neutralHelm.name = 'helm-neutral-kepi';
      cylinder(neutralHelm, 0.056, 0.058, 0.050, material(COLORS.lozenge), [0, 0.310, 0], 8);
      cylinder(neutralHelm, 0.060, 0.060, 0.013, pewterRimMat, [0, 0.334, 0], 8); // ivory/pewter crown rim
      cylinder(neutralHelm, 0.061, 0.061, 0.015, brassGlintMat, [0, 0.290, 0], 8);

      westHelm.visible = side === 'west';
      eastHelm.visible = side === 'east';
      neutralHelm.visible = side === 'neutral';
      soldierHeadgearSets.push({ west: westHelm, east: eastHelm, neutral: neutralHelm });

      // Crisp rifle + bright brass furniture & steel bayonet glint
      const rifle = group(fig, [0.088, 0.19, -0.02]);
      rifle.rotation.z = -0.14;
      box(rifle, [0.024, 0.25, 0.024], material(COLORS.wood), [0, 0, 0]); // stock
      const barrel = box(rifle, [0.018, 0.16, 0.018], brassGlintMat, [0, 0.13, 0]); // bright brass barrel glint
      barrel.userData.brassRifle = true;
      const bayonet = box(rifle, [0.012, 0.12, 0.015], bayonetMat, [0, 0.25, 0]); // steel bayonet blade
      bayonet.userData.bayonetGlint = true;

      const idx = soldierIdles.length;
      soldierIdles.push({
        fig,
        headGroup,
        rifle,
        baseScale: SOLDIER_SCALE,
        baseRifleZ: -0.14,
        phase: (rank * 1.73 + posIdx * 2.41 + idx * 0.89) % (Math.PI * 2),
        turnDir: idx % 2 === 0 ? 1 : -1,
      });
    });
    ranks.push(row);
  }
  root.userData.soldierHeadgearSets = soldierHeadgearSets;
  s.soldierIdles = soldierIdles;

  // Keep the projected W3-6 badge lane above the pole clear.
  const pennant = makeFlag(lungeGroup, [0.60, 0.44, -0.10], side, [0.24, 0.13]);
  root.userData.mainFlag = pennant;

  // Pooled spinning tin casualty tokens (hidden at rest, seated >= 0.14 above board so grounding stays >= 0)
  const casualtyGroup = group(root);
  casualtyGroup.name = 'soldier-casualties';
  casualtyGroup.visible = false;
  const casualties = [];
  for (let i = 0; i < 3; i++) {
    const cg = group(casualtyGroup, [0, 0.22, 0]);
    cg.visible = false;
    cg.scale.setScalar(1.22);
    const cTorso = cylinder(cg, 0.048, 0.056, 0.16, uniform, [0, 0, 0], 6);
    addInkOutline(cg, cTorso, 1.10);
    const cHead = sphere(cg, 0.048, material(COLORS.cream), [0, 0.105, 0]);
    addInkOutline(cg, cHead, 1.10);
    cylinder(cg, 0.052, 0.054, 0.028, material(COLORS.ink), [0, 0.145, 0], 6);
    casualties.push({
      group: cg,
      active: false,
      age: 0,
      life: 0.32,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 9.5,
      rx: 0,
      ry: 0,
      rz: 0,
    });
  }

  s.lungeGroup = lungeGroup;
  s.lungeState = { active: false, age: 0, duration: 0.38, lx: 0, lz: 0, dist: 0.42 };
  s.casualtyGroup = casualtyGroup;
  s.casualties = casualties;
  s.ranks = ranks; s.pennant = pennant; s.uniform = uniform;
  s.standDisc = side === 'neutral' ? octCore : circleCore;
  s.standRim = side === 'neutral' ? octRim : circleRim;
  root.userData.setCount = (n) => {
    const amount = Math.max(1, Math.floor(Number(n) || 1));
    const rankCount = amount === 1 ? 1 : amount <= 3 ? 2 : amount <= 5 ? 3 : 4;
    ranks.forEach((r, i) => { r.visible = i < rankCount; });
    root.userData.regiments = amount;
    root.userData.rankCount = rankCount;
  };
  root.userData.rankRows = ranks;
  root.userData.setCount(count);
  root.userData.ownerPaint = true;
}
function addProductionEffects(root, s) {
  s.frostCaps = [];
  s.flagCloths = [];
  s.sparks = [];
  s.production ??= [];
  s.pulse = 0;
  const sparks = group(root, [0, 0.7, 0]);
  for (let i = 0; i < 3; i++) {
    const sp = sphere(sparks, 0.045, glowingMaterial(COLORS.amber, 0), [(i - 1) * 0.13, 0, 0], [0.7, 1.5, 0.7]);
    sp.visible = false; s.sparks.push(sp);
  }
  s.pulseSmoke = group(root, [0.72, 0.45, 0.1]);
  s.pulseSmoke.visible = false;
  for (let i = 0; i < 3; i++) {
    const puff = sphere(s.pulseSmoke, 0.07 + i * 0.012, material('#747b78', { transparent: true, opacity: 0 }), [0, (i - 1) * 0.11, 0]);
    puff.userData.transientSmoke = true;
  }
  root.traverse((o) => {
    if (o.isMesh && o.userData.frostCap) s.frostCaps.push(o);
    if (o.isMesh && o.userData.ownerBanner) s.flagCloths.push(o);
  });
}

export function model(kind, side = 'neutral', opts = {}) {
  if (kind === 'farm') kind = 'farmland';
  if (kind === 'depot') kind = 'hub';
  if (kind === 'starFort') kind = 'fort';
  if (!KINDS.includes(kind)) throw new RangeError(`Unknown miniature kind: ${kind}`);
  const owner = side === null ? 'neutral' : side;
  if (!['west', 'east', 'neutral'].includes(owner)) throw new RangeError(`Unknown faction: ${side}`);
  const root = new THREE.Group();
  root.name = `mini-${kind}-${owner}`;
  root.userData.kind = kind;
  root.userData.owner = owner;
  const s = {
    frostCaps: [], flagCloths: [], production: [], smokes: [], sparks: [], spills: [],
    pulse: 0, morale: 0, season: null, supplied: true, previewMoraleDelta: 0,
    flickerPhase: (kind.length * 1.37 + owner.length * 2.11) % (Math.PI * 2),
  };
  s.owner = owner;
  createModel(kind, owner, opts ?? {}, root, s);
  if (kind === 'capital') root.scale.z = 0.94;
  root.userData.setOwner = (next) => {
    const normalized = next === null ? 'neutral' : next;
    if (!['west', 'east', 'neutral'].includes(normalized)) throw new RangeError(`Unknown faction: ${next}`);
    root.userData.owner = normalized;
    s.owner = normalized;
    ownerPaint(root, normalized);
    if (kind === 'wagon' && s.wagon.cargoType === 'troops') s.wagon.setCargo('troops');
    if (kind === 'soldiers') {
      s.uniform?.color.set(factionColor(normalized));
    }
  };
  root.userData.owner = owner;
  root.userData.setCount ??= () => {};
  root.userData.setMorale = (m) => {
    const morale = THREE.MathUtils.clamp(Math.floor(Number(m) || 0), 0, 5);
    root.userData.morale = morale; s.morale = morale;
    s.previewMoraleDelta = 0;
    if (kind === 'capital') setCapitalMorale(root, morale);
    else if (['hub', 'bridgehead', 'fort', 'port', 'works', 'mine', 'farmland'].includes(kind)) setTownMorale(root, morale, s);
  };
  root.userData.setPreviewMorale = (delta) => {
    if (kind !== 'capital') return;
    const d = Number(delta) || 0;
    s.previewMoraleDelta = d;
    setCapitalMorale(root, root.userData.morale ?? 0);
    if (d !== 0) applyCapitalPreviewMorale(root, s, 0.25);
  };
  root.userData.setSupplied = (supplied) => {
    applySupplyState(root, s, supplied);
  };
  root.userData.setCut = (cut) => {
    applySupplyState(root, s, !cut);
  };
  root.userData.lungeToward = (dx, dz) => {
    if (kind !== 'soldiers' || !s.lungeState || !s.lungeGroup) return;
    const wx = Number(dx) || 0;
    const wz = Number(dz) || 0;
    const len = Math.hypot(wx, wz);
    const nx = len > 1e-5 ? wx / len : 1;
    const nz = len > 1e-5 ? wz / len : 0;
    // Transform world lunge vector into local space compensating for root.rotation.y
    const yaw = root.rotation.y || 0;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    s.lungeState.lx = nx * c - nz * sn;
    s.lungeState.lz = nx * sn + nz * c;
    s.lungeState.dist = 0.42;
    s.lungeState.age = 0;
    s.lungeState.duration = 0.38;
    s.lungeState.active = true;
  };
  root.userData.kickCasualties = (count = 1) => {
    if (kind !== 'soldiers' || !s.casualties || !s.casualtyGroup) return;
    const n = THREE.MathUtils.clamp(Math.round(Number(count) || 1), 1, 3);
    s.casualtyGroup.visible = true;
    // Kick backward relative to facing direction (local -X / +Z scatter) over 320 ms
    const backX = s.lungeState?.lx ? -s.lungeState.lx : -1;
    const backZ = s.lungeState?.lz ? -s.lungeState.lz : 0.25;
    const bLen = Math.hypot(backX, backZ) || 1;
    const bx = backX / bLen;
    const bz = backZ / bLen;
    const px = -bz;
    const pz = bx;
    for (let i = 0; i < s.casualties.length; i++) {
      const c = s.casualties[i];
      if (i < n) {
        const spread = (i - (n - 1) * 0.5) * 0.55;
        const targetDist = 0.7 + ((i * 0.34) % 0.7); // 0.7 - 1.4 units over 0.32s
        const speed = targetDist / 0.32;
        c.active = true;
        c.age = 0;
        c.life = 0.32;
        c.vx = (bx + px * spread) * speed;
        c.vz = (bz + pz * spread) * speed;
        c.vy = 2.1 + i * 0.45;
        c.gravity = 12.5;
        c.rx = (i % 2 === 0 ? 1 : -1) * (12 + i * 3);
        c.ry = (i % 2 === 0 ? -1 : 1) * (10 + i * 2.5);
        c.rz = (i % 2 === 0 ? 1 : -1) * (14 + i * 2);
        c.group.position.set(px * spread * 0.14, 0.24, pz * spread * 0.14);
        c.group.rotation.set(0, 0, 0);
        c.group.scale.setScalar(1);
        c.group.visible = true;
      } else {
        c.active = false;
        c.group.visible = false;
      }
    }
  };
  root.userData.resetCombatMotion = () => {
    if (s.lungeState) s.lungeState.active = false;
    if (s.lungeGroup) {
      s.lungeGroup.position.set(0, 0, 0);
      s.lungeGroup.rotation.set(0, 0, 0);
    }
    if (s.soldierIdles) {
      for (const idl of s.soldierIdles) {
        idl.fig.scale.setScalar(idl.baseScale);
        idl.fig.rotation.z = 0;
        idl.headGroup.rotation.y = 0;
        idl.rifle.rotation.z = idl.baseRifleZ;
      }
    }
    if (s.casualties) {
      for (const c of s.casualties) {
        c.active = false;
        c.group.visible = false;
        c.group.position.set(0, 0.22, 0);
        c.group.rotation.set(0, 0, 0);
        c.group.scale.setScalar(1);
      }
    }
    if (s.casualtyGroup) s.casualtyGroup.visible = false;
    if (kind === 'capital' && s.previewMoraleDelta) {
      s.previewMoraleDelta = 0;
      setCapitalMorale(root, root.userData.morale ?? 0);
    }
  };
  root.userData.dispose = () => {
    root.userData.resetCombatMotion?.();
    disposeMeshes(root);
    s.frostCaps.length = 0;
    s.flagCloths.length = 0;
    s.production.length = 0;
    s.smokes.length = 0;
    s.sparks.length = 0;
    s.spills.length = 0;
  };
  root.userData.setSeason = (season) => {
    applySeason(s, season);
    if (kind === 'capital') setCapitalMorale(root, root.userData.morale ?? 0);
  };
  root.userData.setStructures = (structures) => {
    if (['capital', 'farmland', 'mine', 'works', 'hub', 'bridgehead', 'port', 'fort'].includes(kind)) {
      addStructures(root, structures, kind);
      applyMasonryGrit(root);
      applySupplyState(root, s, s.supplied);
    }
  };
  root.userData.setCargo = (cargo) => { if (kind === 'wagon') s.wagon.setCargo(cargo); };
  root.userData.setRunning = (running) => { if (kind === 'engine') setEngineRunning(s, running); if (kind === 'wagon') s.wagon.running = !!running; };
  root.userData.setAssaultRim = (intensity = 0, blastFlare = 0, ownerSide = s.owner) => {
    if (kind === 'engine') setEngineAssaultRim(s, intensity, blastFlare, ownerSide);
  };
  root.userData.setHeadlampGlow = (intensity = 0) => {
    if (kind === 'engine' && s.engine?.headlamp?.material) {
      const val = Math.max(0, Number(intensity) || 0);
      s.engine.baseHeadlampIntensity = val;
      s.engine.headlamp.material.emissiveIntensity = s.engine.assaultRimActive
        ? Math.max(val, s.engine.assaultHeadlampMin || 0)
        : val;
    }
  };
  root.userData.spinWheels = (radians) => {
    const angle = Number(radians) || 0;
    s.engine?.wheels.forEach((w) => { w.userData.spokes.rotation.z = angle; });
    s.engine?.rods.forEach((r, i) => {
      const th = angle + i * Math.PI;
      r.position.x = (r.userData.baseX ?? -0.045) + Math.cos(th) * 0.034;
      r.position.y = 0.152 + Math.sin(th) * 0.034;
    });
    s.engine?.pistons?.forEach((p, i) => {
      const th = angle + i * Math.PI;
      p.position.x = (p.userData.baseX ?? 0.205) + Math.cos(th) * 0.032;
    });
    s.engine?.connectingRods?.forEach((cr, i) => {
      const th = angle + i * Math.PI;
      const dx = Math.cos(th) * 0.033;
      const dy = Math.sin(th) * 0.034;
      cr.position.x = (cr.userData.baseX ?? -0.045) + dx;
      cr.position.y = 0.157 + dy * 0.5;
      cr.rotation.z = Math.atan2(0.010 - dy, 0.47);
    });
    s.wagon?.wheels.forEach((w) => { w.userData.spokes.rotation.z = angle; });
  };
  root.userData.pulseProduction = () => pulseProduction(root, s);
  root.userData.update = (dt = 0, elapsed = 0) => updateModel(root, s, dt, elapsed);
  root.userData.setMorale(opts.morale ?? 0);
  root.userData.setSeason(opts.season);
  applySupplyState(root, s, opts.supplied !== false);
  if (MASONRY_GRIT_KINDS.has(kind)) applyMasonryGrit(root);
  root.traverse((o) => {
    if (o.isMesh) {
      const noShadow = o.userData.spillDisc || o.userData.inkOutline || o.userData.rimStrip;
      o.castShadow = !noShadow;
      o.receiveShadow = !noShadow;
    }
  });
  return root;
}

export function createMarchColumn(side = 'west', n = 3, opts = {}) {
  const raw = side === null ? 'neutral' : side;
  const owner = ['west', 'east', 'neutral'].includes(raw) ? raw : 'west';
  const count = Math.max(2, Math.min(4, Math.round(Number(n ?? opts?.regiments) || 3)));
  const root = new THREE.Group();
  root.name = `march-column-${owner}-${count}`;
  root.userData.kind = 'marchColumn';
  root.userData.owner = owner;
  root.userData.count = count;

  const uniformMat = material(factionColor(owner));
  const inkMat = material(COLORS.ink);
  const helmetDarkMat = material('#2a3b42', { metalness: 0.32, roughness: 0.44 });
  const creamMat = material(COLORS.cream);
  const ivoryMat = material('#f8f2e4', { roughness: 0.56, emissive: '#827866', emissiveIntensity: 0.24 });
  const pewterRimMat = material('#ebe4d4', { metalness: 0.36, roughness: 0.34, emissive: '#7f7868', emissiveIntensity: 0.30 });
  const woodMat = material(COLORS.wood);
  const lozengeMat = material(COLORS.lozenge);
  const brassGlintMat = material('#f3d274', { metalness: 0.50, roughness: 0.28, emissive: '#946d1e', emissiveIntensity: 0.34 });
  const bayonetMat = material('#f0ece0', { metalness: 0.58, roughness: 0.24, emissive: '#646054', emissiveIntensity: 0.24 });
  const shadowFootMat = new THREE.MeshBasicMaterial({
    color: '#0e181c',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Compact staggered formation facing +X (matching carrier.rotation.y = atan2(-dz, dx))
  const slots = count === 2
    ? [[0.14, -0.11], [-0.11, 0.11]]
    : count === 3
      ? [[0.22, 0.0], [-0.09, -0.14], [-0.09, 0.14]]
      : [[0.20, -0.12], [0.20, 0.12], [-0.11, -0.13], [-0.11, 0.13]];

  const MARCH_SCALE = 1.26;
  const marchers = [];
  const shadowGeo = sharedGeo('march-shadow-foot', () => new THREE.CircleGeometry(0.115, 14));

  slots.forEach(([sx, sz], idx) => {
    // Light translucent ground shadow footplate only — zero bulky circular stand underneath
    const footShadow = mesh(root, shadowGeo, shadowFootMat, [sx, 0.008, sz], [-Math.PI / 2, 0, 0]);
    footShadow.userData.spillDisc = true;

    const fig = group(root, [sx, 0.012, sz]);
    fig.rotation.y = Math.PI / 2; // local +Z visor/face points along carrier forward +X
    fig.scale.setScalar(MARCH_SCALE);
    fig.userData.marchSoldier = true;

    // Articulated left/right boots for alternating marching stride
    const leftBoot = box(fig, [0.036, 0.046, 0.056], inkMat, [-0.028, 0.023, 0]);
    const rightBoot = box(fig, [0.036, 0.046, 0.056], inkMat, [0.028, 0.023, 0]);

    const torso = cylinder(fig, 0.052, 0.064, 0.175, uniformMat, [0, 0.128, 0], 8);
    addInkOutline(fig, torso, 1.10);
    addParchmentKeyline(fig, torso, 1.17);
    const epaulets = box(fig, [0.152, 0.029, 0.060], brassGlintMat, [0, 0.208, 0]);
    epaulets.userData.brassEpaulet = true;
    const head = sphere(fig, 0.054, creamMat, [0, 0.258, 0]);
    addInkOutline(fig, head, 1.10);
    addParchmentKeyline(fig, head, 1.17);

    // Period-authentic 1887 faction headgear silhouette (West shako, East pickelhaube, Neutral kepi) + ivory/pewter rim
    if (owner === 'west') {
      cylinder(fig, 0.064, 0.052, 0.084, helmetDarkMat, [0, 0.326, 0], 8);
      cylinder(fig, 0.068, 0.066, 0.014, pewterRimMat, [0, 0.365, 0], 8);
      box(fig, [0.068, 0.014, 0.041], helmetDarkMat, [0, 0.289, 0.042]);
      box(fig, [0.070, 0.008, 0.012], pewterRimMat, [0, 0.293, 0.061]);
      box(fig, [0.034, 0.036, 0.014], brassGlintMat, [0, 0.328, 0.055]);
      cylinder(fig, 0.014, 0.022, 0.054, ivoryMat, [0, 0.386, 0.012], 6);
    } else if (owner === 'east') {
      sphere(fig, 0.058, helmetDarkMat, [0, 0.298, 0], [1, 0.74, 1]);
      cylinder(fig, 0.064, 0.065, 0.014, pewterRimMat, [0, 0.294, 0], 10);
      cylinder(fig, 0.061, 0.063, 0.016, brassGlintMat, [0, 0.282, 0], 10);
      mesh(fig, new THREE.ConeGeometry(0.022, 0.106, 6), brassGlintMat, [0, 0.376, 0]);
    } else {
      cylinder(fig, 0.054, 0.056, 0.048, lozengeMat, [0, 0.310, 0], 8);
      cylinder(fig, 0.058, 0.058, 0.013, pewterRimMat, [0, 0.333, 0], 8);
      cylinder(fig, 0.059, 0.059, 0.014, brassGlintMat, [0, 0.290, 0], 8);
    }

    // Shouldered rifle + brass barrel + steel bayonet tilted slightly forward in march
    const rifle = group(fig, [0.086, 0.192, -0.01]);
    rifle.rotation.set(0.18, 0, -0.14);
    box(rifle, [0.022, 0.245, 0.022], woodMat, [0, 0, 0]);
    box(rifle, [0.017, 0.155, 0.017], brassGlintMat, [0, 0.128, 0]);
    box(rifle, [0.011, 0.118, 0.014], bayonetMat, [0, 0.246, 0]);

    marchers.push({
      fig,
      leftBoot,
      rightBoot,
      rifle,
      baseY: 0.012,
      phase: idx * 1.55,
    });
  });

  // Tall regimental marching pennant trailing backward (-X) above the column
  const staffX = -0.22;
  const staffZ = -0.08;
  cylinder(root, 0.012, 0.014, 0.56, inkMat, [staffX, 0.29, staffZ], 6);
  sphere(root, 0.024, brassGlintMat, [staffX, 0.89, staffZ]);
  const pennant = makeFlag(root, [staffX, 0.56, staffZ], owner, [0.26, 0.14]);
  pennant.root.rotation.y = Math.PI; // cloth streams cleanly aft (-X)
  root.userData.mainFlag = pennant;

  root.traverse((o) => {
    if (o.isMesh) {
      const noShadow = o.userData.spillDisc || o.userData.inkOutline || o.userData.rimStrip;
      o.castShadow = !noShadow;
      o.receiveShadow = !noShadow;
    }
  });

  let localAge = 0;
  root.userData.update = (dt = 0, elapsed = 0) => {
    const safeDt = Math.max(0, Number(dt) || 0);
    localAge += safeDt;
    const t = Number(elapsed) > 0 ? Number(elapsed) : localAge;
    const cadence = t * 11.5;
    for (const m of marchers) {
      const ph = cadence + m.phase;
      const step = Math.sin(ph);
      m.fig.position.y = m.baseY + Math.abs(step) * 0.048;
      // Forward march tilt (local +X is forward, local +Z is forward on fig -> tilt pitch X slightly)
      m.fig.rotation.x = 0.075 + Math.abs(step) * 0.045;
      m.fig.rotation.z = step * 0.085;
      m.leftBoot.position.z = step * 0.040;
      m.leftBoot.position.y = 0.023 + Math.max(0, step) * 0.022;
      m.rightBoot.position.z = -step * 0.040;
      m.rightBoot.position.y = 0.023 + Math.max(0, -step) * 0.022;
      m.rifle.rotation.x = 0.18 + step * 0.11;
      m.rifle.rotation.z = -0.14 + Math.cos(ph) * 0.05;
    }
    if (pennant?.cloth) {
      pennant.cloth.rotation.y = Math.sin(t * 9.6) * 0.18;
      pennant.cloth.rotation.z = Math.sin(t * 6.2) * 0.065;
    }
  };
  root.userData.dispose = () => disposeMeshes(root);
  return root;
}

export function createScaffoldBlueprint(kind = 'fortify', side = 'west', opts = {}) {
  const k = ['fortify', 'works', 'loop', 'spur'].includes(kind) ? kind : 'fortify';
  const raw = side === null ? 'neutral' : side;
  const owner = ['west', 'east', 'neutral'].includes(raw) ? raw : 'west';
  const isCapital = Boolean(opts && typeof opts === 'object' && opts.isCapital);
  // Outside-plinth footprint: clears 2.5×1.6 capital plinth (rx 1.44, rz 1.02, h 1.08)
  // and 1.8×1.25 standard province plinth (rx 1.08, rz 0.80, h 0.95)
  const rx = isCapital ? 1.44 : 1.08;
  const rz = isCapital ? 1.02 : 0.80;
  const height = isCapital ? 1.08 : 0.95;

  const root = new THREE.Group();
  root.name = `scaffold-blueprint-${k}-${owner}${isCapital ? '-capital' : ''}`;
  root.userData.kind = k;
  root.userData.owner = owner;
  root.userData.isCapital = isCapital;
  root.userData.scaffoldBounds = { rx, rz, height, isCapital };

  // Bright golden-oak timber scaffolding & glowing warm-amber drafting blueprint materials
  const timberMat = material('#ebb85e', {
    transparent: true,
    opacity: 0.90,
    emissive: '#c48624',
    emissiveIntensity: 0.34,
    depthWrite: false,
    roughness: 0.66,
    metalness: 0.06,
  });
  const timberDarkMat = material('#a87234', {
    transparent: true,
    opacity: 0.86,
    emissive: '#7f5018',
    emissiveIntensity: 0.24,
    depthWrite: false,
    roughness: 0.74,
    metalness: 0.08,
  });
  const brassMat = material('#ffe282', {
    transparent: true,
    opacity: 0.96,
    metalness: 0.48,
    roughness: 0.26,
    emissive: '#f5b738',
    emissiveIntensity: 0.62,
    depthWrite: false,
  });
  const blueprintGlowMat = new THREE.MeshBasicMaterial({
    color: '#ffc44d',
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const bracketGlowMat = new THREE.MeshBasicMaterial({
    color: '#ffd66b',
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const accentMat = material(factionColor(owner), {
    transparent: true,
    opacity: 0.88,
    emissive: factionColor(owner),
    emissiveIntensity: 0.30,
    depthWrite: false,
    roughness: 0.68,
  });

  const animatedParts = { plumbBobs: [], jib: null, jibBaseYaw: 0, beacons: [] };
  const addFootprintStrip = (w, d, x, z, y = 0.022, mat = blueprintGlowMat, order = 2) => {
    const strip = mesh(root, new THREE.PlaneGeometry(w, d), mat, [x, y, z], [-Math.PI / 2, 0, 0]);
    strip.userData.spillDisc = true;
    strip.renderOrder = order;
    return strip;
  };
  const addPerimeterDrafting = (px, pz) => {
    const ribW = 0.14;
    addFootprintStrip(px * 2 + ribW, ribW, 0, -pz, 0.022, blueprintGlowMat, 2);
    addFootprintStrip(px * 2 + ribW, ribW, 0, pz, 0.022, blueprintGlowMat, 2);
    addFootprintStrip(ribW, pz * 2 - ribW, -px, 0, 0.022, blueprintGlowMat, 2);
    addFootprintStrip(ribW, pz * 2 - ribW, px, 0, 0.022, blueprintGlowMat, 2);
    // Crisp bright #ffd66b ground corner L-brackets
    const arm = isCapital ? 0.44 : 0.36;
    const thick = 0.095;
    const ox = px + 0.055;
    const oz = pz + 0.055;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addFootprintStrip(arm, thick, sx * (ox - arm * 0.5), sz * oz, 0.028, bracketGlowMat, 3);
        addFootprintStrip(thick, arm, sx * ox, sz * (oz - arm * 0.5), 0.028, bracketGlowMat, 3);
      }
    }
  };
  // Sturdy bright golden-oak corner scaffolding tower with diagonal X-bracing + elevated brass plumb-line beacon
  const addCornerTower = (sx, sz, px, pz, h) => {
    const bay = isCapital ? 0.24 : 0.20;
    const cx = sx * px;
    const cz = sz * pz;
    const ix = sx * (px - bay);
    const iz = sz * (pz - bay);
    // Primary corner post + two inner companion scaffold posts
    box(root, [0.084, h, 0.084], timberMat, [cx, h * 0.5, cz]);
    box(root, [0.056, h * 0.94, 0.056], timberMat, [ix, h * 0.47, cz]);
    box(root, [0.056, h * 0.94, 0.056], timberMat, [cx, h * 0.47, iz]);
    // Horizontal scaffold ledgers along both tower faces
    for (const frac of [0.30, 0.62, 0.92]) {
      const ly = h * frac;
      box(root, [bay + 0.06, 0.044, 0.046], timberMat, [sx * (px - bay * 0.5), ly, cz]);
      box(root, [0.046, 0.044, bay + 0.06], timberMat, [cx, ly, sz * (pz - bay * 0.5)]);
    }
    // Diagonal X-bracing across both corner tower faces (lower & upper bays)
    const diagLen = Math.hypot(bay, h * 0.34);
    const diagTilt = Math.atan2(h * 0.34, bay);
    for (const midFrac of [0.46, 0.77]) {
      const my = h * midFrac;
      box(root, [diagLen, 0.032, 0.028], timberDarkMat, [sx * (px - bay * 0.5), my, cz], [0, 0, diagTilt]);
      box(root, [diagLen, 0.032, 0.028], timberDarkMat, [sx * (px - bay * 0.5), my, cz], [0, 0, -diagTilt]);
      box(root, [0.028, 0.032, diagLen], timberDarkMat, [cx, my, sz * (pz - bay * 0.5)], [diagTilt, 0, 0]);
      box(root, [0.028, 0.032, diagLen], timberDarkMat, [cx, my, sz * (pz - bay * 0.5)], [-diagTilt, 0, 0]);
    }
    // Elevated brass corner beacon cap + glowing sight orb
    cylinder(root, 0.056, 0.064, 0.054, brassMat, [cx, h + 0.028, cz], 8);
    const beacon = sphere(root, 0.072, brassMat, [cx, h + 0.115, cz]);
    beacon.userData.rimStrip = true;
    animatedParts.beacons.push(beacon);
    // Suspended brass plumb-line & plumb-bob cone hanging cleanly inside corner bay
    const plumb = group(root, [sx * (px - bay * 0.55), h * 0.88, sz * (pz - bay * 0.55)]);
    cylinder(plumb, 0.006, 0.006, h * 0.48, brassMat, [0, -h * 0.24, 0], 4);
    mesh(plumb, new THREE.ConeGeometry(0.036, 0.082, 6), brassMat, [0, -h * 0.49, 0], [Math.PI, 0, 0]);
    animatedParts.plumbBobs.push(plumb);
  };
  // Raised swinging timber derrick arm mounted above building roofs on the SE (+X, +Z) tower (clear of NW flag badge)
  const addOverheadDerrick = (ax, az, baseY, boomLen, baseYaw = 2.45) => {
    const mastTop = baseY + 0.26;
    box(root, [0.074, 0.30, 0.074], timberMat, [ax, baseY + 0.11, az]);
    cylinder(root, 0.064, 0.064, 0.048, brassMat, [ax, mastTop, az], 8);
    const jib = group(root, [ax, mastTop - 0.03, az]);
    jib.rotation.y = baseYaw;
    // Angled golden-oak boom + upper brass guy tie clearly above roofs
    box(jib, [boomLen, 0.066, 0.066], timberMat, [boomLen * 0.44, 0.11, 0], [0, 0, 0.22]);
    box(jib, [boomLen * 0.88, 0.024, 0.024], brassMat, [boomLen * 0.42, 0.20, 0], [0, 0, 0.06]);
    // Brass pulley sheave + hoist cable + slung faction-accented parapet girder
    const tipX = boomLen * 0.86;
    cylinder(jib, 0.056, 0.056, 0.042, brassMat, [tipX, 0.21, 0], 10, [Math.PI / 2, 0, 0]);
    cylinder(jib, 0.010, 0.010, 0.40, brassMat, [tipX, 0.01, 0], 5);
    box(jib, [0.44, 0.062, 0.078], accentMat, [tipX, -0.20, 0]);
    animatedParts.jib = jib;
    animatedParts.jibBaseYaw = baseYaw;
    return jib;
  };

  if (k === 'fortify') {
    addPerimeterDrafting(rx, rz);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) addCornerTower(sx, sz, rx, rz, height);
      // Outside longitudinal stringers & diagonal braces along east/west flanks
      box(root, [0.054, 0.062, rz * 2], timberMat, [sx * rx, height * 0.42, 0]);
      box(root, [0.058, 0.068, rz * 2], timberMat, [sx * rx, height * 0.88, 0]);
      box(root, [0.036, 0.040, rz * 1.5], timberDarkMat, [sx * rx, height * 0.65, 0], [0.24, 0, 0]);
      box(root, [0.036, 0.040, rz * 1.5], timberDarkMat, [sx * rx, height * 0.65, 0], [-0.24, 0, 0]);
    }
    for (const sz of [-1, 1]) {
      // Outside front/rear parapet tie-beams + diagonal X-braces
      box(root, [rx * 2, 0.062, 0.054], timberMat, [0, height * 0.42, sz * rz]);
      box(root, [rx * 2, 0.068, 0.058], timberMat, [0, height * 0.88, sz * rz]);
      box(root, [rx * 1.48, 0.040, 0.036], timberDarkMat, [0, height * 0.65, sz * rz], [0, 0, 0.19]);
      box(root, [rx * 1.48, 0.040, 0.036], timberDarkMat, [0, height * 0.65, sz * rz], [0, 0, -0.19]);
      // Faction timber pennant stakes on east/west bastions
      box(root, [0.18, 0.082, 0.020], accentMat, [rx - 0.14, height * 0.96, sz * rz]);
    }
    // Raised swinging parapet hoist derrick clearly above roofs (SE corner, clear of NW flag badge)
    addOverheadDerrick(rx, rz, height, isCapital ? 0.96 : 0.82, 2.48);
  } else if (k === 'works') {
    addPerimeterDrafting(rx, rz);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) addCornerTower(sx, sz, rx, rz, height);
    }
    // Heavy overhead parapet catwalk beams tying the outside scaffolding frame
    for (const sx of [-1, 1]) {
      box(root, [0.064, 0.070, rz * 2], timberMat, [sx * rx, height * 0.86, 0]);
      box(root, [0.044, 0.048, rz * 2], timberDarkMat, [sx * rx, height * 0.46, 0]);
    }
    for (const sz of [-1, 1]) {
      box(root, [rx * 2, 0.064, 0.058], timberMat, [0, height * 0.86, sz * rz]);
    }
    // Tall timber A-frame crane derrick mast anchored on SE corner rising well above every roofline
    const mastX = rx;
    const mastZ = rz;
    box(root, [0.064, height * 0.92, 0.064], timberDarkMat, [mastX - 0.24, height * 0.46, mastZ - 0.14], [0.18, 0, -0.26]);
    box(root, [0.064, height * 0.92, 0.064], timberDarkMat, [mastX - 0.14, height * 0.46, mastZ - 0.28], [-0.22, 0, -0.18]);
    addOverheadDerrick(mastX, mastZ, height + 0.10, isCapital ? 1.12 : 0.96, 2.52);
    // Stacked foundry cribbing outside the east bay edge
    for (let i = 0; i < 3; i++) {
      box(root, [0.28 - i * 0.04, 0.09, 0.46 - i * 0.05], timberDarkMat, [rx - 0.08, 0.055 + i * 0.095, 0]);
    }
  } else if (k === 'loop') {
    addPerimeterDrafting(rx, rz);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) addCornerTower(sx, sz, rx, rz, height);
    }
    // Laid outside-plinth timber sleepers + twin glowing brass rail alignment rings
    const sleeperCount = 16;
    for (let i = 0; i < sleeperCount; i++) {
      const a = (i / sleeperCount) * Math.PI * 2;
      const sx = Math.cos(a) * rx;
      const sz = Math.sin(a) * rz;
      const tangent = Math.atan2(Math.cos(a) * rz, -Math.sin(a) * rx);
      box(root, [0.060, 0.036, 0.26], timberDarkMat, [sx, 0.026, sz], [0, -tangent, 0]);
    }
    for (const scale of [0.93, 1.07]) {
      const ring = mesh(
        root,
        new THREE.TorusGeometry(1, 0.028, 5, 32),
        brassMat,
        [0, 0.060, 0],
        [Math.PI / 2, 0, 0],
        [rx * scale, rz * scale, 1],
      );
      ring.userData.rimStrip = true;
    }
    // Overhead rail signal-gantry parapet beam across the south/east flanks + swinging crane arm
    box(root, [rx * 2, 0.066, 0.058], timberMat, [0, height * 0.92, rz]);
    box(root, [0.058, 0.066, rz * 2], timberMat, [rx, height * 0.92, 0]);
    addOverheadDerrick(rx, rz, height, isCapital ? 0.94 : 0.80, 2.46);
    // Flanking brass turnout survey beacons outside east & west shoulders
    for (const tx of [-(rx + 0.14), rx + 0.14]) {
      cylinder(root, 0.024, 0.030, height * 0.72, timberMat, [tx, height * 0.36, 0], 6);
      const bead = sphere(root, 0.058, brassMat, [tx, height * 0.76, 0]);
      animatedParts.beacons.push(bead);
      box(root, [0.15, 0.064, 0.018], accentMat, [tx, height * 0.62, 0]);
    }
  } else {
    // 'spur': timber trestle bents + outside corner scaffold towers + swinging bridge-builder derrick across the ford
    const spanX = Math.max(1.14, rx);
    const spanZ = isCapital ? Math.max(0.68, rz * 0.72) : 0.50;
    addPerimeterDrafting(spanX, spanZ);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) addCornerTower(sx, sz, spanX, spanZ, height);
    }
    const bents = [-0.84, -0.28, 0.28, 0.84];
    for (const bx of bents) {
      box(root, [0.064, 0.56, 0.064], timberMat, [bx, 0.29, -0.19], [0.16, 0, 0]);
      box(root, [0.064, 0.56, 0.064], timberMat, [bx, 0.29, 0.19], [-0.16, 0, 0]);
      box(root, [0.078, 0.064, 0.48], timberDarkMat, [bx, 0.55, 0]);
      box(root, [0.040, 0.040, 0.46], timberDarkMat, [bx, 0.29, 0], [0.68, 0, 0]);
      box(root, [0.040, 0.040, 0.46], timberDarkMat, [bx, 0.29, 0], [-0.68, 0, 0]);
    }
    for (const sz of [-0.12, 0.12]) {
      box(root, [spanX * 1.92, 0.062, 0.058], timberMat, [0, 0.60, sz]);
    }
    for (let i = -4; i <= 4; i++) {
      box(root, [0.046, 0.028, 0.36], timberDarkMat, [i * 0.22, 0.64, 0]);
    }
    // Overhead span parapet tie-beam + swinging bridge derrick arm
    box(root, [spanX * 2, 0.064, 0.056], timberMat, [0, height * 0.90, -spanZ]);
    addOverheadDerrick(spanX, spanZ, height, 0.90, 2.55);
  }

  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  let localAge = 0;
  root.userData.update = (dt = 0, elapsed = 0) => {
    const safeDt = Math.max(0, Number(dt) || 0);
    localAge += safeDt;
    const t = Number(elapsed) > 0 ? Number(elapsed) : localAge;
    const wave = 0.5 + 0.5 * Math.sin(t * 2.6);
    blueprintGlowMat.opacity = 0.48 + wave * 0.16;
    bracketGlowMat.opacity = 0.78 + wave * 0.16;
    brassMat.emissiveIntensity = 0.50 + wave * 0.34;
    timberMat.emissiveIntensity = 0.28 + wave * 0.14;
    for (let i = 0; i < animatedParts.plumbBobs.length; i++) {
      animatedParts.plumbBobs[i].rotation.z = Math.sin(t * 2.1 + i * 1.4) * 0.085;
    }
    if (animatedParts.jib) {
      animatedParts.jib.rotation.y = animatedParts.jibBaseYaw + Math.sin(t * 0.85) * 0.26;
    }
    for (let i = 0; i < animatedParts.beacons.length; i++) {
      const s = 0.94 + 0.16 * Math.sin(t * 3.2 + i * 0.9);
      animatedParts.beacons[i].scale.setScalar(s);
    }
  };
  root.userData.dispose = () => disposeMeshes(root);
  return root;
}
