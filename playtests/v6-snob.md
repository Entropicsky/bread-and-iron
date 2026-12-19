# v6 Snob Audit — Playtester C (Board-Game Art Snob & War-Cinema Collector)

**Build:** `champion-v6` @ `ea78b2a` · **Scope:** Wave 7 art direction only. Structural Lock respected: no map geometry, rules or economy changes are proposed below.
**Method:** I measured all 9 saved frames (2× DPR PNGs) with PIL: Rec.709 luma `L = 0.2126R + 0.7152G + 0.0722B`, region means and p5/p95, the share of clipped pixels, and WCAG contrast. 1440-px colour and Rec.709 grayscale JPEG copies went through `gemini-api analyze -m gemini-helium` (6 calls). Then I cross-read every finding against `src/`. All coordinates below are CSS px in a 1440×900 frame unless marked otherwise.

---

## Verdict: **HOLD** (for the ≥8.5 visual bar). The fixes are small and fit before the freeze.

champion-v6 is a good, playable board. It is not yet a collector-grade war film. The hero frame, Mid-Dispatch, still clips to flat white: **61.6% of the 100×96 blast box is pure `≥250/250/250`** (23,770 device pixels). That is the single shot people will screenshot. Two code-level root causes explain almost all of it, and each is a short change: **R1** (additive cores with no texture) and **R2** (the water-glow disc is buried under the island slab). Ship once R1, R2, R3 and R6 land and a fresh Mid-Dispatch capture shows `clip255 < 8%` in the blast box.

---

## Scoreboard (colour / Rec.709 grayscale)

| Frame | v6 colour | v6 gray | Wave 7 target | Biggest single drag |
|---|---|---|---|---|
| Title 1440 | 6.5 | 5.5 | 8.5 | `& IRON` terracotta drops to ~40% luma against ~16% for `BREAD`, so the title loses its weight in grayscale |
| T1 Resting 1440 | 7.5 | 6.5 | 9.0 | Threat-arrow peach sheen; neutral parchment out-shouts both factions |
| Border Combat Inspector 1440 | 6.5 | 6.0 | 8.5 | Arrow sheen on both factions; `QUEUE ASSAULT` uses East oxblood on West's commit button |
| **Mid-Dispatch peak-bloom (0.22×)** | **5.0** | **4.0** | **9.0** | Blast cores clip to flat `#FFFFFF` discs; dead water; locos lost (E loco L=27) |
| T2 Post-Battle 1440 | 6.5 | 5.5 | 8.5 | Crater reads as a washer/tyre at the shoreline |
| T1 Compact 1280 | 7.5 | 6.5 | 9.0 | Fine; utility glyphs a touch spidery |
| **T8 Deep Freeze 1440** | **6.5** | **5.0** | **8.8** | Iron Island L=43 is darker than the river (L=47); Free Port L=105 vs Buda 76 |
| T8 Deep Freeze 1280 | 6.5 | 5.0 | 8.8 | Same as above. Utility buttons are fine (see §3.1) |
| Danube Gazette 1440 | 7.5 | 6.5 | 9.0 | 113 px dead cream in Col 1; `T10 +3` flips below its ring; 0/17/34 ticks |

---

## 1. Mid-Dispatch Cinema (`5.0 → 9.0+`): the #1 P0

### Measured evidence (`mxubdqh3`)
| Region | mean | L | p95 | clipped |
|---|---|---|---|---|
| Blast core `715–814 × 582–678` | `#e4ddcf` | 222 | 255 | **61.6%** |
| Water SW `650–710 × 655–700` | `#2c372b` | 53 | 168 | 0% (T1 same box: L 38, so **only +15 L of lift**) |
| East loco on bridge `875–928 × 629–646` | `#1d1a14` | **27** | 58 | 0% |
| West loco `612–670 × 628–646` | `#3f3526` | 54 | 150 | 0% |
| Battle Slip `484–956 × 104–221` | `#cec9b8` | 202 | 244 | — |

### R1. Why the 3 cores turn into flat white overlapping discs
- `src/vfx.js:268` builds the `cores` pool on `billowGeo` (a **solid sphere**) with `MeshBasicMaterial`, `additive: true`, `toneMapped: false`, and **no `map`**. An unlit, untextured sphere has the same colour over its whole silhouette, so it reads as a flat disc.
- `src/vfx.js:782–797` spawns each core with `color: CORE_HOT = 0xfff8dc` (L 247.5) at `o0: 1.0`. They are additive over lit smoke (`SMOKE_TIERS.inner #d4c8ba`) and over each other, so every channel sums past 1.0 and clips to `#FFFFFF`. `CORE_TO 0xffae30` (`:69`) is lerped in only after `u·1.15`, and the hold is 65% of life (`CORE_HOLD_FRAC :71`). At the 0.22× peak capture the cores are still in their white phase.
- Three cores at `±0.2·mag` offsets with s0 = `0.72·(1−0.12i)·mag` overlap by more than half their radius, which produces the "snowman / figure-eight" silhouette Gemini traced (`x 715–786` + `x 732–814`).

**Drop-in recipe: layered combustion sprites (replace the sphere cores)**
1. Add a second texture next to `makeRadialGlowTexture` (`vfx.js:107`): `makeFireballTexture(size = 128)`. It is a pure-Node `DataTexture`, so it stays safe for the headless tests. Per texel, use `r = hypot/half` and a cheap value-noise `n(x,y)` (hash-based, deterministic seed):
   - `edge = r + 0.18 * (n - 0.5)` (turbulent rim, no perfect circle)
   - Colour ramp on `edge`: `0.00–0.18 → #FFF3C8`, `0.18–0.42 → #FFB347`, `0.42–0.70 → #F2641E`, `0.70–0.92 → #8A2A12`, then alpha 0.
   - `alpha = smoothstep(0.98, 0.55, edge) * (0.85 + 0.15*n)`. Write RGB pre-multiplied (`rgb *= alpha`).
2. `vfx.js:268` should be `const cores = makePool(glowGeo /* or a camera-facing PlaneGeometry(2,2) */, 24, { additive: true, toneMapped: false, map: fireTex, doubleSide: true, name: 'cores' });`. Billboard it in `updatePool` (`vfx.js:1715`) when `pool.name === 'cores'`: `p.mesh.quaternion.copy(camera.quaternion)` (pass the camera in through `createVfx`, or copy it each frame from `main.js`).
3. **Stop the additive pile-up from clipping.** In the core spawn at `vfx.js:782–797`:
   - `color: 0xffd9a0` (not `0xfff8dc`), `colorTo: 0xd2461a`, `colorMid: 0xff9a3c` (the `cMid` path already exists at `:1781`).
   - `o0: 0.62` for i=0, `0.45` for i=1 and 2. Additive sum at the core centre is then `0.62 + 2×0.45×overlap(~0.4) ≈ 0.98`, under the clip.
   - `CORE_HOLD_FRAC 0.65 → 0.35` (`:71`), so the orange tiers show by the 0.22× capture.
   - Spread the offsets: replace `Math.cos(ang) * 0.2 * mag` with `0.34 * mag`, and `sin * 0.12` with `0.22`. Scale the secondary cores to `s0 * (0.62 + 0.1 i)`. That gives one dominant ball and two satellite licks instead of three equal coins.
4. **Normal-blend soot cap** (this sells the chiaroscuro). Spawn one extra non-additive `smokes` puff per core at `y + yOff + 0.35·mag`, `color: 0x2a2624`, `o0: 0.55`, `renderOrder: CORE_RENDER_ORDER + 1`, `s1 = 1.3 × core s1`. A dark crown over the fire is what turns a decal into a film frame. Target in grayscale: core p95 ≤ 245, rim 120–170, soot 35–60.
5. Acceptance: blast box `clip255 < 8%`, and `L` inside the core must range ≥ 90 (min→max) on the Rec.709 copy.

### R2. Why the river glow and water shockwave disappeared
- `isWatersideBlast` (`main.js:313`) is true for Free Port (`terrain: 'port'`, `layout.js:14`), so the water branch **does** run. But:
  - The glow disc sits at `WATER_GLOW_Y = -0.11` (`vfx.js:89`), which is above `WATER_Y = -0.16` and **below `LAND_TOP_Y = 0.0`** (`land.js:137–138`). The blast centre is on the Free Port slab, and `glows` keeps the default `depthTest: true` (`vfx.js:750–758` passes no `depthTest`). So the bright centre of the radial texture is **z-buried under the island**. Only the falloff tail (`alpha = (1−r)^1.8`, about 0.19 at r=0.6) reaches the water. That matches the measured +15 L lift.
  - Rings at `vfx.js:720–745` are `WATER_RING_COLOR #f0fbff`, normal-blended, and centred on the blast. On the pale port slab (`L≈220–230`) a near-white ring has about 1.05:1 contrast, so it is invisible. The only visible arc is where it crosses water, and that is under the smoke skirt.
- **Recipe**
  - In the glow spawn (`vfx.js:750`), add `depthTest: false` and set `y: WATER_Y + 0.012` (about `-0.148`). Change `WATER_GLOW_Y` at `:89` to `-0.148`. Then offset the centre toward the nearest water: `x: base.x + (-inDirX/fdl) * 1.1 * mag`, `z: base.z + (-inDirZ/fdl) * 1.1 * mag`. The fdl variables already exist at `:770`; hoist them above 2b.
  - Spawn a **second** glow mirrored on the other bank (`+inDir * 1.1 * mag`) with `o0: 0.55`, so both channels flanking the island catch fire.
  - Glow `color 0xff8c24 → 0xff7a1a`, `o0 0.88 → 1.0`, `WATER_GLOW_RADIUS 3.4 → 4.2`, `holdFrac 0.4 → 0.55`.
  - Add a **reflection streak**: one more `glows` particle with `aspect: [0.35, 1, 1.9]` (a vertical "pillar" in screen space, because the camera tilts), `color 0xffb347`, `o0 0.7`, `life 1.2`, placed at `z + 0.9·mag` toward the camera. This is the classic fire-on-water column the frame lacks.
  - Make the outer ring readable on both land and water. Use `WATER_RING_COLOR 0xf0fbff → 0x1b2a30` (dark pressure ring, normal blend) at `o0 0.75`, and keep the warm inner ring (`0xffa23c`) but switch it to additive: spawn it from `embers` or a ring pool built with `{additive:true}`. Dark-outside plus warm-inside reads on cream slab and on navy water. `WATER_RING_LIFE 1.45 → 2.0` (`:86`) keeps it alive at 0.22× capture.
  - Acceptance: SW/SE water boxes `L ≥ 80` with a warm hue (`R−B ≥ 60`) at the peak-bloom capture.

### R3. Why the sparks read as sparse flat diamonds
- `GOLD_EMBER_*` (`vfx.js:74–79`): 28 embers on `octaGeo` with `aspect [0.12, 0.36, 0.12]`. They are axis-aligned **vertical lozenges**, not velocity-aligned, so they read as diamonds. `GOLD_EMBER_COLOR #ffe87a` is additive over pale smoke, so they clip to cream and vanish against the plume. Only the 4–5 flung onto dark ground survive (Gemini count, consistent with `sparks` box p95 = 251 but mean L 100).
- **Recipe** (`vfx.js:846–865` and `updatePool :1715`)
  - Add per-particle `p.streak = true`. In `updatePool`, for streak particles: `p.mesh.lookAt(pos + vel)` and scale `(0.035, 0.035, clamp(|v| * 0.22, 0.25, 0.9))`. Use `tracerGeo` (`:166`, the unit +Z box) instead of `octaGeo`. That gives real ember streaks along their parabolas.
  - `GOLD_EMBER_COUNT 28 → 44`. `GOLD_EMBER_R [0.9, 2.6] → [1.4, 3.4]` puts them outside the dome over dark water and bridges. `GOLD_EMBER_COLOR → 0xff9a3c` for half of them (`i % 2`) and keep `0xffe87a` for the rest. Orange keeps hue on cream, and yellow pops on navy.
  - Spawn y `y + randRange(0.5, 1.3)` → `y + randRange(0.15, 0.7)`, launched outward with `spd randRange(1.4, 2.4)`, so they leave the smoke instead of starting inside it.

### R4. Why the assaulting locomotives disappear on the bridges
- East loco mean L 27 (p95 58) on a dark deck. West loco is half under the smoke skirt. No faction trim and no rim light is applied during the blast window.
- **Recipe** (`src/minis.js` train builder plus a hook from `main.js:1385`, where `flashBlastLight(fromPos, ASSAULT_LOCO_FLARE_PEAK…)` already fires):
  - Give the boiler/cab material an `emissive` faction rim during resolution only: West `#4fa3a0` (L 145), East `#c8402a` (L 91), `emissiveIntensity` tweened `0 → 0.55 → 0.18` over 0.9 s. Reuse the `glowingMaterial` helper (`minis.js:68`).
  - Add a 2-px-equivalent **rim strip**: a `BoxGeometry(len, 0.02, 0.02)` along the boiler top, `MeshBasicMaterial({ color: 0xffd08a, toneMapped:false })`, `opacity = blastLight.intensity / IMPACT_LIGHT_PEAK`. This fakes the blast catching the top edge.
  - Lift the headlamp/firebox: `emissive #ff9a3c`, intensity 2.4, on the cab-front window during assault.
  - Acceptance: loco box p95 ≥ 150 and mean ≥ 55 at peak bloom (now 58/27 for East).

### R5. Why the Battle Slip swallows the north truss bridge
- `ui.js:2838–2905`: `showBattleSlip` collects blockers from **province badges, `.pb-name` labels and the inspector only**. Bridges are 3D, so they are never blockers. The first free band from `floor = topH + 8` (`:2866`) wins, which is the north truss crown (`y≈221–228`), about 360 px away from the fight at Free Port. The toast pill (`E SEALED → BREAD…`, `x 405–640, y 75–103`) also clips the slip's upper-left frame.
- **Recipe**
  - Expose `rails.getBridgeScreenRects(camera, w, h)` (project each truss's bounding-box corners, then take min/max). Push them into `blockers` with a 10-px pad.
  - Bias to the fight. Pass the blast screen point from `main.js` (`projectToScreen(impactPos)` is already used at `main.js:1408`) into `showBattleSlip({…, anchorY})`. Try candidate tops in this order: `anchorY + 120`, `anchorY − sh − 120`, then the existing top-down scan. Clamp to `[floor, h − botH − sh − 12]`.
  - Add the toast stack (`.toasts` / ticker rect) to `blockers`, so the pill never kisses the slip.

### R6. Bonus (same frame): East oxblood collapses into the river in grayscale
Gemini measured East territory at L 40–55, the same band as the water (38–55). That is also the root of the Deep Freeze Iron Island bug, so it is fixed once in §2 (R7).

---

## 2. Deep Freeze Cohesion (`6.5 → 8.8+`): the #2 P0

### Measured evidence (`mxubey6p`, T8 1440)
| Region | mean | L |
|---|---|---|
| Free Port land (West) `700–820 × 640–720` | `#566d6d` | **105** |
| Csepel `450–600 × 580–700` | `#445c59` | 87 |
| Vác `430–560 × 470–540` | `#445955` | 84 |
| Buda `250–400 × 420–520` | `#3b504e` | **76** |
| Free Port ice collar `640–700 × 540–620` | `#7b868e` | 133 (p95 220) |
| **Iron Island (East)** `690–780 × 430–500` | **`#392725`** | **43** |
| River `620–660 × 300–420` | `#1f3142` | **47** |
| East Pest `900–1000 × 440–520` | `#3f2e2b` | 50 |

### Why West-owned Free Port renders brighter than the West mainland
- **It is not `NEUTRAL_EMISSIVE_FLOOR`.** `land.js:3297` multiplies the floor by `0.0` for any owned province, so West-owned Free Port gets zero emissive. All West faces share the same `westFaceCoat #7ba699` (`land.js:157`, L 155.9 on paper).
- The +18 to +29 L gap comes from three sources that stack:
  1. **Placement under the key light and vignette.** Free Port sits at screen centre-bottom, while Buda (L 76) sits at the left edge, where the screen-edge vignette (`styles.css:3833`) and key-light falloff are strongest.
  2. **The ice collar bleeds into the slab.** The 133-mean / 220-p95 apron wraps the slab, so the eye reads the whole harbour as one pale neutral mass. Gemini read it the same way: land wedge ~95–115, apron 200–225.
  3. **Port props.** Pale quay, crane and snowed roofs inside the slab polygon raise the mean.
- **Recipe**
  - Reduce the Free Port winter apron's albedo by about 22% and give it a cool tint, so it belongs to the river family rather than the neutral family. In the port-ice material (same pattern as the `fordApronMat` palette near `land.js:230`; the harbour apron uses the `boomIceRim`/port ice colours), set the apron to `#b9c9d1` (L ≈ 198) and the rim to `#d6e2e8`, and the inner pack-ice to `#8fa3ae` (L ≈ 158). That pulls the apron p95 from 220 to about 185, below the Visegrád neutral (210–225), so neutral stays the brightest rung.
  - Add a **per-owner luminance lock** to `applyOwnerAndSeason` (`land.js:3275`). After `faceMat.color` is set, if `vis.id === 'port' && owner === 'west'`, multiply by `0.86`. This flattens the centre-vs-edge lighting delta to within ±8 L of Csepel. The cleaner alternative: apply `0.92` to the centre provinces `port` and `island` for both owners.

### Why East-owned Iron Island reads muddy plum-charcoal instead of frost-dusted oxblood
- `eastFaceCoat #76332b` (`land.js:167`) has a paper L of 64.7. Then, at `tCoat ≥ 0.5`, `land.js:3285` swaps the face map to `eastFrostTex`, a dark-veined texture that multiplies the colour down. Add the bridge shadows on the island, and the rendered mean lands at `#392725`, **L 43, darker than the river at 47**. The R:G:B ratio of 57:39:37 loses saturation toward brown-plum. That is the "muddy plum-charcoal" read: hue survives on the bright side (Gemini sees oxblood on the southern lip), but luminance and chroma collapse.
- **Recipe**
  - `land.js:167` `eastFaceCoat '#76332b' → '#9a4434'` (L 85.1). `eastFaceFreeze` at `:164` goes to `#943f30`. The rendered result should land near L 58–62, which clears the river by ≥ 12 L and keeps the oxblood hue (chroma up, since R 154 vs G 68).
  - Frost dusting should **lighten** the surface, not darken it. Where `eastFrostTex` is generated, invert the vein logic so the texture's base is `#ffffff` and the frost veins are `#ffeef0` mixed at 18%, applied through `faceMat.emissiveMap` with `emissive #2a1412` and intensity 0.35 rather than through `map`. That yields frost-rimed crimson instead of dirty crimson.
  - Lift the island's **skirt** rim (`vis.skirtMat`, `land.js:3287`) to `eastRime` at `tCoat * 0.7` (from `0.45`). A bright 1–2 px frost lip separates the island from the navy channel in grayscale, the way a printed counter has a die-cut edge.
  - Acceptance: Iron Island mean L ≥ 58 and ≥ 12 above the adjacent channel, with `R − G ≥ 70`.

### The harbor boom chain in grayscale: partly a false alarm, partly real
- Gemini places the visible boom at `x 640–770, y 538–550` **over the ice apron** (L ~200–225), where it reads crisply. The real risk is the open-water spans. `boomIron #181e22` (`land.js:221`) against water `#1f3142` is **1.26:1**, so it is invisible there. `boomBrass #f0c24a` against ice `#e6edf0` is 1.42:1, which is also weak.
- **Recipe**
  - Keep the pale `boomIceRim #eef6f8` (`land.js:231`) under the **whole** chain length, not just the frozen section: a 0.05-wide ribbon at `WATER_Y + 0.006`. Ice-rim against water is **12.2:1**.
  - Give the links a top-face highlight: `boomBrass` with `emissive #8a6416` (`boomBrassGlow :222`) at intensity 0.6, so the brass reads as metal-catching-sun rather than flat yellow on white.
  - Float buoys every 0.6 units, using `CylinderGeometry(0.05, 0.05, 0.06)` in vermilion `#c8402a`, so the boom line has rhythm even at 1280.

### Northern ice-ford beacon halos spill past the causeway shoulders
- `land.js:2155` `beaconHaloGeo = CircleGeometry(0.46, 24)` is a **round** disc at `opacity 0.5` (`:2158`) placed at each of 4 beacons (`:2163–2203`). The causeway bed is only about 15–20 px tall, so the 0.46-radius circle spills about 25 px onto the turf and water. Measured W halo box: L 107, while the shore band should sit around 85.
- **Recipe**
  - Use an elongated, feathered halo: `CircleGeometry(0.46, 24)` → `PlaneGeometry(0.62, 0.26)` rotated to the causeway tangent, with `map: glowTex` (move `makeRadialGlowTexture` to a shared util, or duplicate it in `land.js`), `blending: AdditiveBlending`, and `opacity 0.5 → 0.32`.
  - Clip to the causeway: set `renderOrder` above the apron, and add `polygonOffset` plus a stencil (or just halve the lateral scale) so `lat`-side halos (`beaconSpots` with `lat = ±1`) aim inward. In practice: `halo.scale.set(1, 1, 0.55)` and offset `halo.position` by `-lat * 0.12` toward the road centre.
  - Colour `fordBeaconHalo` → `#ffcf7a` at the lower opacity, so it reads as lamplight on ice, not a sticker.

### Craters read like smooth concentric washers or rubber rings
- `land.js:3207–3211`: the crater snow is a **single annulus**, outer `raggedRing(…, 19, 0.80, 0.90)` and hole `raggedRing(…, 15, 0.60, 0.66)`. The radius jitter is only ±6%, and the bowl is the same concentric family. Three variants (`for v < 3`) are all near-circular, so the result is a stamped grommet. The T2 crater also lands at the NW shoreline (`x 702–742, y 545–585`), off the Free Port target.
- **Recipe** (pure visual, no rules impact)
  - Break the snow lip into **5–7 arc fragments**: for each, pick `a0 = k·2π/n + jitter(0.35)` and a span of `0.55–0.95 rad`. Build `raggedRing` arcs with radius `0.70–1.05` (±25% jitter) and widths `0.06–0.16`. Leave gaps.
  - Add **directional ejecta**. Bias 60% of `makeSootRays` (`:3171`) rays into a ±50° fan opposite the incoming `dir`, with lengths `1.4–2.3`, plus 8–12 `splinterStoneGeo` / `splinterTimberGeo` chips (`:3213–3214`) thrown 1.1–2.0 r along the same fan, each with random `rotation.y` and a 0.6–1.2 scale.
  - Make the bowl non-uniform: scale the crater root `(1.0, 1, 0.78 + 0.2·rng)` and rotate it to `dir`. An elliptical, asymmetric crater reads as shell impact. A perfect circle reads as hardware.
  - Anchor: verify the T2 scar uses the defender's anchor (`land.js:1692–1698` per-province offsets) rather than `crossingWorldPos`. The scar for a Free Port assault belongs on Free Port's dry ground, not the canal lip. (`addEncounterScar(turnNo, b)` at `main.js:1406` passes the battle; check which point it resolves to.)

---

## 3. Final Polish Micro-Audit (`8.8 → 9.5+`)

### 3.1 1280×720 Deep Freeze utility buttons: **fine, rendered, not clipped**
- PIL, device-px box `x 1110–1278 × y 6–54` CSS (2× DPR): **974 px with L > 150, 415 px with L > 200**. The bright-column span covers the full cluster. Icon foreground L 236 against button background L 33 gives **≈ 13.6:1 WCAG**. Gemini confirms all 5 buttons are present, unclipped, with about an 8-px right margin.
- The only real issue is **style and density**. Borders around `#525a60` on `#171e25` (≈ 2.4:1) make the frames vanish, and 1-px speaker/gear strokes soften. Recipe: in the utility-button rule (`styles.css` 1280 block near `:3734`), set `border-color: #8a7550` (brass, matching the frame) and `stroke-width: 1.6` on the icon SVGs.
- **Collision watch:** at T8 the East `Grain MAX` row leaves only **5–8 px** to the music box at `x≈1255`. If East shows a second `MAX` pill, it touches the box. The `:3734` comment claims "≥ +20px clearance even at T8 all-MAX". This frame shows less than that, so re-assert the clearance with a fixed `min-width` on `.pe` wings, or `gap: 12px`.

### 3.2 Gazette
- **Col 1 balance:** `CAMPAIGN NOTES` ends at `y≈675`, leaving **~113 px of dead cream** down to the colophon at `y≈796`. Cols 2 and 3 share a baseline at `y≈786`. Recipe: either `display:flex; flex-direction:column` on Col 1 with the colophon `margin-top:auto` plus a filler "Telegraph" box (a 2-line dispatch stamp: `font: italic 12px var(--serif); border-top: 1px solid #2b2620; padding-top: 8px`), or move the `PRESTIGE BASIS` strip into Col 1 to fill the gap.
- **`T10 +3` flip:** `ui.js:1709` `ymax = Math.max(4, Math.ceil(top/2)*2)` gives `ymax = 34 = top`. The T10 ring sits on the top grid, so `nearTopGrid` (`:1756`) flips the label **below-left** into the T9→T10 pocket under `East 34`. Recipe: `const ymax = niceCeil(top * 1.12)` with `niceCeil = v => v <= 10 ? Math.ceil(v/2)*2 : v <= 40 ? Math.ceil(v/5)*5 : Math.ceil(v/10)*10`, giving **40**. Then `T10 +3` stays upper-left like T4/T5/T6/T9, and the `DECISIVE SURGE` pill (`y=4`, h 18) clears it.
- **Y ticks:** `ui.js:1722–1723` renders `[0, ymax/2, ymax]` = **0 / 17 / 34**. Replace with `const step = ymax <= 10 ? 2 : ymax <= 40 ? 10 : 20; for (let v = 0; v <= ymax; v += step)` to get 0/10/20/30/40, and draw grid lines at each step. Lift `.ch-grid` stroke to `#9a8f7a` with `stroke-dasharray: 2 3`. The current gridlines nearly vanish in grayscale.
- **Faction semantics:** the `DECISIVE SURGE … (East)` pill uses butter-gold `#efe2a8` and melts into the chart (84% vs 86% luma). Tint it with `background: #f1d9d3; border-color: #8f3124` when `side==='east'`, and `#d7e9e6 / #2a5c63` for West. `REMATCH` in West teal on a West-defeat page should move to neutral ink `#2b2620`.

### 3.3 `MAX` pill semantic colour
- `styles.css:781–792`: `.g-bot em.g-max { background: #e86f3a; color: #102024; box-shadow: inset 0 0 0 1px #ffbe96 }` is used for **both** wings (`ui.js:476`, `:493`). Coral `#e86f3a` (L 133) sits in East's hue family, so West's positive "capped" state reads as an East or warning cue. Contrast is acceptable (5.4:1) but the semantics are wrong.
- **Recipe:** make it faction-neutral brass for "full" (`background: #d9b25a; color: #1d1608; box-shadow: inset 0 0 0 1px #f3dc9a`, about 9:1), and keep coral only for East via `.pe .g-bot em.g-max { background:#e86f3a }` and `.pw .g-bot em.g-max { background:#8fd0c4; color:#102024; box-shadow: inset 0 0 0 1px #c9ece6 }` (9.56:1). Brass everywhere is the more period-correct choice, and "capped" is a state, not an allegiance.

### 3.4 Peach-cream sheen on the threat-arrow shaft
- `rails.js:2307–2318` + `:2343–2344`: an **outer** tube (`r 0.135`, `threatVermilion #ff4a20`, `opacity 0.88`, transparent) wraps an **inner core** tube (`r 0.062`, `amberLantern #ffbc4a`, `opacity 0.96`). Both are tone-mapped `MeshBasicMaterial`s. The bright core shows through the 12%-translucent outer shell along the camera-facing crest, and ACES rolls the amber+vermilion mix toward **`#F5D8C2`–`#F7D9C4`**: the peach "glossy tube" stripe. West's arrow shows the same artefact in cyan-white.
- **Recipe:** set `outerMat.opacity: 1.0` and `transparent: false` (keep `depthWrite: false` off, so `depthWrite: true` is fine here). Then either delete `coreGeo` for the shaft and keep the core colour **only on the chevrons and rings**, or shrink `coreRadius 0.062 → 0.028` and shift it `+0.11` toward the outer tube's **underside** (offset the curve by `-up * 0.06`), so it reads as a hot inner seam, not a specular crest. Add `toneMapped: false` to `outerMat`, so the vermilion stays `#ff4a20` (L 109) and does not wash toward salmon. Target: shaft crest p95 ≤ 200 L and hue within ±10° of `#ff4a20`.

---

## Wave 7 priority order (all under the Structural Lock)

1. **R1 fireball sprites + core alpha/hold** (`vfx.js:67–73, 107, 268, 767–799, 1715`): the biggest single score jump (Dispatch 5.0 → ~7.5).
2. **R2 water glow `depthTest:false` + offset + reflection pillar + dark/warm ring pair** (`vfx.js:81–94, 717–765`): Dispatch → ~8.5.
3. **R7 East face lift `#9a4434` + frost-as-emissive + rime skirt** (`land.js:161–167, 3284–3287`): fixes Iron Island and East-vs-river on *every* frame (grayscale +1 across the board).
4. **R3 ember streaks**, **R4 loco rim**, **R5 slip anchored to the fight**: Dispatch → 9.0.
5. Arrow sheen (`rails.js:2307–2344`), MAX pill (`styles.css:781`), Gazette ymax/ticks (`ui.js:1709, 1722`).
6. Crater fragments + ejecta fan (`land.js:3171, 3207–3214`), beacon halos (`land.js:2155–2158`), Free Port apron albedo.

**Re-verify gate before SHIP:** recapture Mid-Dispatch at 0.22×, T8 at 1440 and 1280, and Gazette. Pass criteria: blast `clip255 < 8%`; SW/SE water `L ≥ 80` and warm; East loco p95 ≥ 150; Iron Island `L ≥ channel + 12`; West province spread ≤ 16 L; Gazette `T10 +3` upper-left.

<details><summary>Receipts</summary>

- Frames: 9 PNGs at 2× DPR (2880×1800 and 2560×1440), downscaled to 1440-wide JPEG plus Rec.709 `L` copies in `/tmp/roast_v6_c/` (deleted after the audit).
- Gemini: `gemini-api analyze -m gemini-helium`, 6 calls (dispatch pair, T8 pair, compact pair, gazette pair, T1/inspector/T2 trio, title pair), all < 1 MB each.
- Where Gemini and the brief disagreed: (a) Gemini says the boom chain *is* visible, because it lies over ice. Measured: true on ice, but iron-on-water is 1.26:1, so the fix still stands. (b) Gemini found "no MAX pill" on the Gazette. The pill lives in the HUD (`styles.css:781`, visible in T2 and T8), not the Gazette. (c) Gemini says Iron Island's hue is oxblood. Measured mean `#392725`, L 43 < river 47: the hue survives on the lit lip, but the body is muddy.
- No source files were edited, no commits were made, and no servers were started.
</details>
