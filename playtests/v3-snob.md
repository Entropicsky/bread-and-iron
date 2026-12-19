# Champion v3 (`9b88a3f`): Playtester C, Board-Game & Art Snob

> Reddit Roast Guild. Judged against *Brass: Birmingham*, *Pax Pamir* and *Into the Breach*: museum-grade craft on
> every pixel, iconography you can read across a table, and a board that keeps the cover's promise.
> This is not a glazing pass. Every claim below cites a pixel measurement, a hex code or a line of source.

## 1. Verdict: **HOLD**

v3 fixed a lot of real things. The ford ticket no longer contradicts the map. Factions now separate in grayscale.
The Gazette is the best screen in the box. **But the screen every new player sees first, Turn 1, is still the
worst screen in the box**, and the reason is structural, not cosmetic: almost every piece of v3's craft is
switched on by winter or by high morale, and **Turn 1 is autumn with morale 3/5.** The opening board is two flat
fields of felt with HTML stickers parked on top of the miniatures. Nobody buys this box from the Turn 1 screenshot.

Two smaller things also block a ship:
- **A visible text-overflow bug in Border Combat.** "Assault · 2 Shells" spills past its plate border. Cause:
  `styles.css:1765` `.seg b { white-space: nowrap }` inside a `1fr 1fr` grid whose cells set `min-width: 0`.
- **The Free Port lock is hidden by a badge in Deep Freeze.** `minis.js applySeason` shows `portChains` when
  `portFrozen`, but the `10` badge sits on the dock apron, so the state is not visible on the board (see §3).

**My scores:** Turn 1 Resting **5.8 Visual / 5.0 Desire** (I agree with the panel's 6.0/5.2). Deep Freeze I would
mark **down** from 8.5 to about **7.5**: the ice road reads as a ladder bridge, and SMS Maros is camouflaged (§3).

---

## 2. The Central Aesthetic Diagnosis: why Turn 1 is stuck at 6.0 / 5.2

### 2a. Every high-scoring screen has a light event. Turn 1's are all switched off.

Title (red sun), Gazette (plate and masthead), Deep Freeze (amber windows on snow) and the Border Inspector (one
lit decision plate) each give the eye a single focal point: a warm, bright event against a quieter field. v3 built
the same machinery for the board, then gated nearly all of it behind `season.t` or `morale === 5`.
**At Turn 1, `season.t = 0` and morale = 3, so every gate is closed:**

| Layer | Code gate | Turn 1 value | Deep Freeze value |
|---|---|---|---|
| Capital hearth PointLight | `main.js:941` `wLit * (0.45 + seasonBlend * 1.05)` | 0.6 × 0.45 = **0.27** | up to **1.5** (5.6×) |
| Capital window emissive | `minis.js:279` `isWinter ? 3.2 : 2.3` | 2.3, renders **pale cream**, not amber | 3.2, renders amber |
| Lantern row + light pools | `minis.js:302` `lanterns.visible = m === 5` | **never** (morale 3) | on at 5/5 |
| Window spill opacity | `minis.js setCapitalMorale` | 0.46 | 0.64–0.86 |
| Rime rim, skim ice, ford ice, pack ice | `land.js applySeason` (`tFrost`, `tFreeze`, `t ≥ 0.78`) | **0** | on |
| Rapid caps, farm snow, pine snow | `land.js` `t ≥ 0.42 / 0.38` | off | on |
| Roof/plinth frost caps | `minis.js applySeason` `t ≥ 0.45` | off | on |

Gemini's crop of Buda at Turn 1 found **3 pale cream windows, 0 lamp glows, 0 light pools**, and "reads like
sunlit wall panels." The same crop at Deep Freeze found **9 lit panes, 2 globe lamps and a courtyard pool**, and
"readable at a glance: yes." Same model, same camera, opposite verdict, because of the gates above.

### 2b. The light comes from behind the camera, so it flattens everything.

`main.js:198` puts the sun at `(-14, 22, 16)`. The camera offset is `(0, 26.5, 16.5)` (`main.js:111`), so the
sun sits on the **camera's own side**. Every cast shadow falls north, behind the miniature that casts it. Every
camera-facing facade is fully lit, so lit windows have nothing darker to glow against. On top of that:
- Sun intensity 2.02 + hemisphere light 0.94 + ACES exposure 1.03 (`main.js:104,194,197`) push autumn into
  daylight wash. Winter drops the sun to 1.56, and that is exactly why the lamps win there.
- The toon ramp `152/194/230/255` (`land.js:490`) only spans 40% of the value range. Even sloped geometry like
  roofs, ridges and plinth steps gets two adjacent steps of nearly the same grey.

The cover does the opposite: a **back-lit** red sun with dark silhouettes against it. The board is lit like a
product photo, and the poster is lit like a poster.

### 2c. The fields are measured flat fills, not prints.

I sampled 24×24 px patches of the Turn 1 grayscale capture at projected province centres. My camera math
reproduces `computeCameraFit`, and the background mat measures exactly 210, matching `#ddd1b8`.

| Patch | Mean grey | Std dev |
|---|---|---|
| West face (Komárom / Vác / Csepel) | 154 / 160 / 157 | **1 / 1 / 1** |
| East face (Bánya / Pest / Soroksár) | 49 / 49 / 48 | **1 / 1 / 1** |
| Side mat outside frame | 210 | 0 |

**A standard deviation of 1 means the paper grain does not survive rendering.** `buildWoodPaperTexture`
(`land.js:524`) clamps `shade` to 0.89–1.0 with ±0.075 mottle, and the toon step plus ACES flatten it to nothing.
The poster's power is carved line: hatching, gouge marks, contour lining. The board has none inside its fields.
*Brass* has printed texture in every hex, and *Pax Pamir* has the cloth map's ink lining. Here we have 1,128 × 616
px of uniform felt.

### 2d. The pieces are painted the colour of the ground they stand on.

This is the single most damaging fact in `minis.js`:

| Piece | Piece hex → grey | Ground hex → grey | Δ |
|---|---|---|---|
| West soldier, roof, tender (`COLORS.west #7fb3a8`) | 169 | West face `#84b0a3` 167 | **2** |
| East soldier, roof, tender (`COLORS.east #8e2c1e`) | 78 | East face `#7d2d22` 71 | **7** |
| West harvest plot (`wheatAutumn #c9a554` at 72%) | 170 | West face 167 | **3** |
| East harvest plot (same) | 170 | East face 71 | **99** |
| Bánya colliery earth `#615040` | 83 | East face 71 | **12** |

`ownerPaint`/`markFaction` paint each faction's figures, roofs and tenders in the ground hex they stand on. From a
58° camera, roofs and figure tops are what you see, so **the pieces are camouflaged by design.** Measured soldier
stands at Turn 1 grey out at **54–62 on both sides**, so value tells you nothing about who owns them. The farm
inversion is perverse: **West** has `Grain +3` and invisible farms, while **East**'s farms shout.

### 2e. The badges sit on the landmarks, by construction.

`main.js:877` anchors each badge at `(at.x, 1.12, at.z + 1.15)`, which is the soldier stand. `ui.js:1500` then
applies `translate(-50%, -100%)`, so the badge grows **upward on screen, into the province's landmark**, which
`main.js:244` places at `z - 1.25` (capitals `z - 1.45`). Projected at 1440×900:

- **Buda:** the badge anchor is at y=498 px. The pill (28 px + 4 px border) plus name tag (18 px) plus the Turn 1
  `bp-feed` pill (21 px) runs up to **y≈423**. The capital's front plinth edge is at y=457 and its roofs at y=411.
  **The badge covers the front row: the baroque dome and the foundry, which are West's skyline signature.**
- The front-row lantern line (`minis.js:250`, local z = 0.73) projects to about y≈447, **inside the badge**. So
  even when morale reaches 5, the 5th-lamp payoff is drawn under a sticker.
- At 1280×720 the CSS badge stays the same pixel size while the board shrinks to about 35 px per world unit, so
  occlusion gets worse. Gemini at the compact size: "badges obliterate their smokestack complexes."

### 2f. Net: the poster promise vs. the Turn 1 board

| The poster promises | Turn 1 delivers |
|---|---|
| Five inks, few big value masses, one focal sun | Two felt slabs (W ≈157 vs E ≈49) and no focal point |
| Back-lit drama, dark silhouettes | Front-lit product shot, shadows hidden behind props |
| Carved line in every field | Std dev 1, uniform fill |
| A people and their bread | 3 cream rectangles that read as sunlit wall |
| Tactile miniatures | Pieces camouflaged in their own ground and covered by HTML |
| Board fills the poster | Board inner area = **53.6%** of the screen; 2 × 109 px of dead `#ddd1b8` side mat |

---

## 3. Three-Second Tabletop Colour + Grayscale Audit

Grey values are measured from my grayscale conversions where marked **(m)**. Otherwise they are sRGB-luma
greys computed from the source hex, or Gemini Helium estimates marked **(g)**.

| Question (3 s glance) | T1 colour | T1 grey | Deep Freeze colour | DF grey | Code cause |
|---|---|---|---|---|---|
| **West vs East territory** | Pass (blunt) | **Pass**: 157 vs 49 (m) | Pass | Pass: 159–176 vs 68 (m) | `PALETTE.westFace/eastFace` `land.js:140,145`. The ratio overshoots: East is crushed to 49 and swallows every East prop. |
| **West vs East miniatures** | Weak (hue only) | **Fail**: stands 54–62 both sides (m) | Weak | **Fail**: 39–55 both sides (m) | Piece hex = ground hex (§2d). Soldier disc `minis.js:690` is `COLORS.wood` for both factions. |
| **Cargo on a wagon** | **Fail** at 1440: "beige specks" (g) | **Fail**: one highlight value | Partial: sacks read pale, ingots/shells "murky lumps" (g) | **Fail** | Sack `#b49b70` (158) and brass shells `#d4a84f` (174) are within 16 grey of each other. Iron ingots `#3f4e59` (76) vanish on the East yard. And at T1 **West's own yard is empty engines**: the player's side is the dullest corner of the board. |
| **Buda 5-lamp story** | **Fail**: 3 cream panes, 0 lamps, 0 pools (g crop) | **Fail**: panes ≈ cream walls | **Pass**: 9 panes, 2 lamps, pool (g crop) | Blown out: lamp bloom 235–252 on 215–240 snow roofs (g) | §2a gates. Lanterns only at `m === 5` (`minis.js:302`). Front row (dome, foundry) lights only at morale 4–5, and the badge covers it (§2e). |
| **Szolnok lamp story** | Fail: 3 cream panes "like sunlit wall panels" (g) | Fail | **Fail**: 0 clear panes at 2/5 (g) | Partial | Same as Buda. At 2/5 morale the scene still needs a readable "dark city" state, e.g. visibly black panes and a cold chimney. |
| **SMS Maros** | Partial: "a white bathtub toy" (g) | Partial: 236 deckhouse on 90 river | **Fail**: "another tilted shard of pack ice" (g) | **Fail**: hull ≈110–145 in 200–235 floes (g) | Hull `marosHull #6e848d` = **128 grey, mid-value**, so it is neither dark against ice nor light against water. Frozen pose `land.js:2369` wedges it into the brightest pack ice on the board. |
| **Northern Ford: closed (T1)** | Fail: "crosswalk dashes", "unfinished art" (g) | Fail: survey dashes ≈ river-lane dashes (g) | — | — | `rails.js buildNorthernFordElements` survey dashes are 0.24 × 0.078 boxes at `y = -0.09`, the same width and value class as the river current dashes. |
| **Northern Ford: ice road (DF)** | — | — | **Fail**: reads as "a long rail bridge" over "calm liquid water" (g) | Fail: `iceSnow #eef3f6` bed on `fordIce #dcebf0`, Δ≈8 grey | The white road bed vanishes into the white sheet, leaving ink sleepers every 0.17 (`rails.js` iceRoad), which read as a trestle. The ford sheet `land.js:1449` is a flat 1.18 × 5.95 plane with no cracks or ruts, which reads as open water. |
| **Free Port frozen shut** | — | — | **Fail**: "no chain, no padlock" (g crop) | Fail: dock apron 165–185 ≈ slush (g) | `portChains` exist (`minis.js applySeason`), but the `10` badge covers the dock. The pack ice around the port is the *loudest* surface on the board, so "closed" reads as "solid enough to walk on" (g). |
| **Free Port vs Iron Island (T1)** | Fail: "same bathroom linoleum" (g) | Fail: both ≈205 + 20–35 lozenges (g) | Partial | Partial | Both neutral tiles use `neutralCrossTex` + `lozengeGroup` (`land.js:1609–1624`). The port has no quay or barge silhouette that clears its badge stack. |
| **Bánya colliery** | Fail: "buried alive" (g) | **Fail**: landmark mean **35** on face 49 (m) | Fail: "melts" (g) | Fail | `collieryEarth #615040` (83), `collieryCut #2b2d30` (45) on East 71 → rendered ≈49. Dark on dark, and the badge amputates the headframe. |
| **Farmsteads** | Fail: West "sticky notes", East "cork boards" (g) | **Fail West** (Δ3) / East over-loud (Δ99) | Fail: "unpainted corkboards" (g) | Fail | `addHarvestPlot` opacity 0.72 `depthWrite:false` (`land.js:1803`). Wheat luma equals the West face (§2d). |
| **North ridges** | Fail: "stacked poker chips / tin bleachers" (g) | Fail: 40–180 zebra bands (g) | Fail: "origami fans" (g) | Fail: 55–85 risers / 215–245 caps (g) | `addRidgeTerrace` is hard-clamped to `z ∈ [-8.96, -8.56]` (`land.js:2029`): a **0.4-unit-deep** strip against the frame lip. With no depth for a silhouette, it reads as trim, not terrain. |
| **Badges occluding miniatures** | **Fail**: all 12 landmarks partly covered; Free Port worst (double stack) (g) | — | **Fail**: Buda, Free Port, Szolnok, Csepel (g) | — | §2e anchor and translate. |
| **Province borders** | Loudest line on the board (g) | West stripe `#efe6d2` = **231** grey, unlit | Louder (`westStripeIvoryFreeze #f5f1e7`) | 230–245 (g) | `MeshBasicMaterial` stripes (`land.js:1589,1599`) ignore lighting, so they hold peak white that lamps should own. See §5. |
| **River vs land** | Pass | Inverted: river 68–90 is **lighter** than East land 49, so it reads as a causeway (g) | Pass | Pass | `riverAutumn #2e6170` (90) sits between the two faces. Only one bank gets contrast. |

---

## 4. Top 5 Surgical Upgrades (Turn 1 Visual 6.0 → 8.5+)

Each item lists the exact change. The lift estimates are mine, and they assume the other four upgrades also land.

### U1. Light autumn like the poster: back-lit golden hour and un-gated warmth (≈ +0.9)
- `main.js:198`: `sunLight.position.set(-14, 22, 16)` → **`(-17, 12, -11)`**. That is a low, raking light from
  the north-west, behind the miniatures. Shadows now fall *toward* the viewer and stay visible, and every facade
  that faces the camera sits in shade, so lit windows finally have darkness to glow against.
  Shift `sunLight.shadow.camera` bounds accordingly.
- `main.js:197`, autumn: sun colour `#ffebcb` → **`#ffb766`**, intensity 2.02 → **1.45**. `main.js:194`:
  hemisphere 0.94 → **0.62**, ground colour `#33423c` → **`#3a2c22`** (warm bounce). `main.js:104`: exposure
  1.03 → **0.94**.
- `land.js:490`: toon ramp `152/194/230/255` → **`96/150/212/255`** so sloped geometry gets real carved planes.
- `main.js:941–942`: `wLit * (0.45 + seasonBlend * 1.05)` → **`wLit * (1.1 + seasonBlend * 0.5)`**.
  Autumn dusk earns the glow too.
- `minis.js:279`: autumn window emissive 2.3 → **3.0**. Lit pane colour `COLORS.windowLit #ffdf96` →
  **`#ffc35a`**, so it renders amber rather than cream after ACES.

### U2. Stop camouflaging the pieces: value-inverted stands, ink outlines, roof value shift (≈ +0.6)
- `minis.js:690`, soldier stand disc `COLORS.wood` → **per faction: West `#162e32` (42), East `#efe6d2` (231)**.
  Each figure then sits on a disc of the *opposite* value to its ground (W 169-on-42, E 78-on-231). That passes
  grayscale ownership at 100%, and the brass ring (`:689`) frames both.
- Add the inverted-hull ink outline v3 already uses on Maros and pack ice (`MeshBasicMaterial({ color: ink,
  side: BackSide })`, scale ×1.10) to soldiers, engines, wagons and capital blocks. This is the *Into the Breach*
  silhouette rule.
- `minis.js:191`, city roofs `factionColor(side)` → **West `#3d6358` (92 on 157), East `#c94528`
  (114 on 49)**. This reuses `rails.js` `eastBright`, so the house palette stays coherent. Keep the West dome
  verdigris: on its cream drum it already reads.
- `minis.js:511`, engine tender roof: same West/East mapping as the roofs.
- Cargo: sacks `#b49b70` → **`#d8c08a`** (light), shells' brass → **`#a8742c`** with the ink caps kept (mid),
  ingots `#3f4e59` with a **`#e8e4d8` top edge strip** (dark + light). That gives three value classes.

### U3. Get the HTML off the miniatures (≈ +0.6)
- `main.js:877`: anchor at **`(p.at[0], 0.02, p.at[1] + 1.15 + 0.48)`**, the south rim of the soldier stand.
- `ui.js:1500`: `translate(-50%,-100%)` → **`translate(-50%, 4px)`**. The badge now *hangs below* the stand
  into empty field and never rises into the landmark.
- `styles.css:2002` `.pb-name`: **hide at rest** (`display:none`), and show on `:hover`, `.is-sel`, `.is-tgt` and
  `.is-invite`. Province names belong to the engraved frame or the inspector. A Brass hex never carries a name
  sticker over its building.
- `styles.css:1952` `.pb-main`: drive the size from a CSS variable,
  `--pb-scale: clamp(0.72, pxPerUnit / 40, 1)`, set from `computeCameraFit`, so 1280×720 doesn't occlude more.
- Free Port: fold the `bp-threat` pill *into* the main chit (a right-hand oxblood notch), not a second stacked
  row (`ui.js badgeModel`).

### U4. Five lamps you can count on the board, every turn (≈ +0.4)
- `minis.js:250`, replace the three front lanterns (`x ∈ {-0.82, 0.02, 0.9}`, `m === 5` only) with **a crown of
  five roof lanterns, one per block** in `blocks.forEach`: a 0.085-radius `glowingMaterial(COLORS.windowGlow)`
  sphere on a 0.12 ink post at `y + b.h + 0.22 + 0.10`. Light lantern `i` when `i < m`. Roof tops are the surface
  a 58° camera sees best, and after U3 no badge reaches them.
- `minis.js:302`: delete the `m === 5` gate. Unlit lanterns get **`#20282c`** (cold iron) so "dark" is a visible
  state, not an absence. This is the board's version of the HUD's 5 pips, 1:1.
- `minis.js setCapitalMorale` spills: offset each disc **0.28 toward +z** (in front of its block). Right now the
  spill sits at `(b.x, b.z)`, *under* the building it belongs to, so most of the pool is hidden.

### U5. Print the fields: woodcut gouge, bank shading and an honest value split (≈ +0.5)
- `land.js:504` `buildWoodPaperTexture`: add a **woodcut gouge layer**. Use ~1.2 px strokes at
  `rgba(22,46,50,0.20)`, 6–7 px spacing, ±8° jitter, run parallel to the nearest river seam, and widen the clamp
  to `0.80–1.0`. Set `faceMat` UV scale 0.20 → **0.55** (`land.js:1554`). Target: a field-patch std dev of
  **8–12** instead of 1.
- `makeFlatPolyGeometry`: add vertex colours that **darken 20% within 1.2 units of river seams** (bank shading),
  the woodblock relief cue. Each province gets a light interior and a darker shore.
- `land.js:145` `eastFace #7d2d22` → **`#9a4a38`** (hex grey 97, about 75 rendered), and
  `land.js:140` `westFace #84b0a3` → **`#7aa597`** (156). W/E luminance stays **3.2×** (still a clean grayscale
  split), but East props stop drowning. Move `eastFaceFrost/Freeze` by the same delta.
- Farms: `wheatAutumn` → **`#e3bf63`** at opacity **1.0** with a `#6b5533` furrow every 0.12 (`buildWheatTexture`
  contrast ×2). This clears the West face by about 35 grey. Colliery: `collieryEarth #615040` → **`#3a2e26`**, plus a
  `collieryLip` **`#d9c29a`** spoil rim. Dark pit, bright lip: it reads as a *hole* in East's ground.
- Ridges: lift the `zBack/zFrontMax` clamp (`land.js:2029`) to **`[-9.0, -7.9]`** and stagger three
  cut-paper layers in depth, so they read as a silhouetted horizon rather than a frame bevel.

**Projected:** 6.0 + 0.9 + 0.6 + 0.6 + 0.4 + 0.5 ≈ **9.0 ceiling, 8.5 floor.** If only U1 and U3 ship, expect
≈7.4: the board will look lit and unobstructed, but still felt.

---

## 5. The ONE Thing to Cut

**Cut the West ivory and East gold inset stripes** (`land.js:1589–1606`, and their branches in
`applyOwnerAndSeason`). Keep only the single 0.11 petrol ink ribbon (`land.js:1573`).

Why this one:
- They are `MeshBasicMaterial`, so they are **unlit**. The West stripe `#efe6d2` is 231 grey in every light, which
  makes it **the brightest geometry on the Turn 1 board** and brighter than any capital window. In Deep Freeze
  it goes to `#f5f1e7`. Both Gemini grayscale audits independently named the borders the loudest element
  (235–250).
- They duplicate what the face colour already says (faction), so they add information you already have while
  taking the peak-white budget from the lamps, the one story the game is about.
- They turn 12 provinces into a coloring book ("Oreo-cookie shards") and break the woodblock read. A woodblock
  print has one key-block line, not an ink line plus a white keyline plus a fill.

Deleting about 20 lines makes every other upgrade read louder. (Runner-up cut: the `.pb-name` name tags, which
U3 already hides at rest.)

---

## 6. Evidence Boundary

- **Seen (all `champion-v3` live captures):** Title, Turn 1 Resting, Border Combat, Turn 8 Deep Freeze (1440
  and 1280), Armistice R10 Gazette, Compact Turn 1. Each was inspected out of process with
  `gemini-api analyze -m gemini-helium` (v0.8.0). Turn 1 and Turn 8 were converted to PIL grayscale in `/tmp/` and
  audited twice: by Gemini, and by **my own pixel sampling** at projected world coordinates. That sampling
  re-implements `computeCameraFit`, and the side mat measures exactly 210 grey, matching `#ddd1b8`. I also made
  zoomed colour crops of Buda and Szolnok (T1 and T8), the Northern Ford (T1 and T8), the Free Port (T8) and the
  Combat inspector, and checked each with Gemini. All `/tmp/` temps were deleted. No PNG was opened in-process.
- **Code read:** `land.js` (palette, toon ramp, paper texture, province plaques, farms, ridges, Maros, ford ice,
  season gates), `minis.js` (capital lamps and morale, soldiers, engines, cargo), `rails.js` (palette, ford
  survey and ice road, staging), `ui.js` (badge anchoring, combat segs), `styles.css` (`.pbadge`, `.pb-name`,
  `.seg`), and `main.js` (camera, lights, hearth glow, badge projection). Luminance values were computed from
  the hex codes as sRGB relative luminance re-encoded to 0–255.
- **Model calibration:** Helium's *absolute* scores were harsh across the board (Title 5.5, Gazette 6.0,
  Combat 4.5, Deep Freeze 4.0, Turn 1 3.5). I don't adopt those numbers. I keep its *ranking* (Turn 1 last) and
  its concrete observations, and I checked each observation against source before using it. One Helium claim was
  wrong and I dropped it: it called Vác and Pest capitals. The capitals are Buda and Szolnok
  (`layout.js:15,25`). The "no chains" Free Port finding is visual only: the chains exist in code but are covered.
- **Not observed:** **audio** (music, SFX) and **motion** (Maros patrol, steam, river scroll, the season blend,
  `invite-ring` and `stage-pulse` animations, train dispatch). The upgrades above are static-frame judgments;
  some motion, such as Maros's wake or the brass invite ring, may partly offset §3 in live play.
- Not built, run or committed. The only file created is this one.
