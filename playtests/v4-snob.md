# Champion v4 (`ef38503`): Roast Guild C, Art Snob & War-Cinema Critique

> Judged against *Brass: Birmingham*, *Pax Pamir*, *Scythe*, and Secession woodcut prints, plus a war-film VFX bar.
> Every claim cites a measured pixel, a hex code, or a line of source at `ef38503`. Screens 3–8 were captured before
> the `.strip` fix, so the top-bar collisions on those screens are ignored below.

## 1. Verdict: **HOLD**

v4 is the best board yet. It has an organic Danube Bend, a back-lit sun at last (`main.js:234` `(-24, 10.5, -14)`),
real pack ice, and a Gazette that is near museum grade. Three things still keep it under 9 on most screens:

1. **The orange sun undoes the grayscale palette.** The palette was tuned for white light. Under the sun at
   `main.js:233` (`#ffae4c`), teal West renders as olive, and the West/East split falls from a designed 2.78× to a
   measured WCAG **1.50**. Neutral sits only **1.25** above West, so neutral passes for West.
2. **The explosions are still popcorn.** The smoke is cream and butter-coloured spheres, coloured by particle index
   instead of age, with almost no wind. Gemini, unprompted: *"buoyant, faceted octagons puff upward like buttered
   popcorn."*
3. **The craters are peanut butter.** The tan crater lip sits on the tan neutral face, which gives no figure–ground
   separation and erases the neutral reading in grayscale.

### Per-screen scores

| # | Screen | Visual | Grayscale | One-line read |
|---|---|---|---|---|
| 1 | Turn 1 Resting 1440 (post-fix) | **6.5** | **5** | Handsome frame, but the ground is muddy olive and the faction split lives only on the badges |
| 2 | Turn 1 Compact 1280 (post-fix) | **6.0** | **5** | Bottom-row nameplates sit on the rim; Bánya, Nagymaros, and Iron Island overlap rails |
| 3 | Border Combat Inspector | **7.0** | **6** | Inspector is solid; the assault arrow tail floats NW of Soroksár |
| 4 | Mid-Dispatch #3A | **5.5** | **4** | Mirrored twin cream puffs; in grayscale they are "pale semi-transparent blobs" |
| 5 | Turn 2 Post-Battle | **6.0** | **4** | The Free Port crater reads as spilled mud and drags neutral down to West/East grey |
| 6 | Deep Freeze 1440 | **7.0** | **6.5** | Pack ice works; snowless charcoal hills; the open ford is a "notch" |
| 7 | Deep Freeze Compact 1280 | **6.5** | **6** | Ice is legible; the bottom-row nameplates still graze the rim |
| 8 | Danube Gazette | **9.0** | **7** | Masthead and engravings are excellent; the W/E tally bar merges in grey; column 3 has a void |

**Gate to SHIP:** every screen at 9 or above in colour and grayscale. We are about 2.5 points short on the board
screens. §2 and §3 are the structural fixes and must land before the **5:30 AM ET** lock. §4 is polish for the
10:30 freeze.

---

## 2. Grayscale Polarity & Deep Freeze Rescue (Turn 1 gray 5 → 9, Deep Freeze 6.5 → 9)

### 2a. Measured: the warm sun collapses the luminance ladder

Each value is the median of an 80×80 px patch on the 2880×1800 captures, converted to relative luminance Y (sRGB → linear).

| Sample | Rendered hex | Y | Source albedo (`land.js`) | Source Y |
|---|---|---|---|---|
| T1 West face | `#605626` (olive!) | 0.093 | `westFace #84b0a2` (`:151`) | 0.386 |
| T1 East face | `#741a11` | 0.045 | `eastFace #a3503d` (`:158`) | 0.139 |
| T1 Neutral face | `#895a30` | 0.128 | `neutralFace #dfd0b3` (`:166`) | 0.641 |
| DF West face | `#859796` | 0.293 | `westFaceCoat #c0d8d2` (`:155`) | 0.650 |
| DF East face | `#785a51` | 0.119 | `eastFaceCoat #c08c80` (`:162`) | 0.315 |
| DF Neutral face | `#94a1af`–`#a5b6bb` | 0.35–0.45 | `neutralFaceCoat #e6e8e2` (`:169`) | 0.800 |
| DF pack ice / open water | `#a4b6c0` / `#466d83` | 0.452 / 0.139 | — | — |

| Pair | WCAG contrast | Y ratio | Target |
|---|---|---|---|
| T1 West vs East | **1.50** | 2.07 | ≥ 2.2 |
| T1 Neutral vs West | **1.25** ← neutral passes for West | 1.38 | ≥ 2.0 |
| DF West vs East | 2.03 | 2.46 | ≥ 2.2 |
| DF Neutral vs West | **1.16–1.46** ← same problem | 1.19–1.54 | ≥ 2.0 |
| DF pack ice vs water | **2.66** ✅ | 3.25 | keep |
| Source `neutralFaceCoat` vs `westFaceCoat` | **1.22** (already broken in the albedo) | 1.23 | ≥ 2.0 |

**Why.** The sun at `main.js:233` is `DirectionalLight('#ffae4c', 2.15)`, so its linear blue channel is only 0.072.
Multiplying teal `#84b0a2` by it strips the blue and green, which leaves olive. The red East survives almost
untouched. Hemisphere fill (`main.js:230`, `#5a7288` at 0.48) is too weak to restore it. As a result, the W/E split
is 1.78× in a pure-tint model and 1.50 WCAG on screen. The neutral crosshatch texture (`land.js:1069`, shade clamp
0.90–1.0 plus 12 % ink strokes) darkens neutral further. In Deep Freeze, the West coat (`#c0d8d2`) was lifted almost
to the neutral coat (`#e6e8e2`), so **neutral passes for West in winter by design.**

### 2b. Fix spec: a three-step ladder (East dark, West mid, Neutral light) that survives any sun

1. **Cool the key light a little.** `main.js:233` `'#ffae4c'` → **`'#ffc98a'`** (keep 2.15). `main.js:230` hemi
   `('#5a7288', '#2e1f18', 0.48)` → **`('#7f97a8', '#2e1f18', 0.60)`**. Also update the seasonal lerp at
   `main.js:1803` (`0.48 → 0.56` becomes `0.60 → 0.66`). The sunset mood stays, and teal stays teal.
2. **Re-ink the albedo for the tinted light** (`land.js:151–169`):
   - `eastFace #a3503d` → **`#7f2e22`** (Y 0.066). Frost `#8a3d33`, Freeze `#934a40`, Coat `#9a5a4e` (Y 0.147).
   - `westFace #84b0a2` stays. **`westFaceCoat #c0d8d2` → `#8fb0a6`** (Y 0.396). The West coat must stay mid-value
     in winter; snow belongs on the props, not the faction field.
   - `neutralFace #dfd0b3` → **`#f2e8d2`** (Y 0.812). `neutralFaceCoat` → **`#eef0ea`** (Y 0.864).
   - Pure-tint model under `#ffae4c` with these values: **W/E 3.41×, N/W 2.39×** (before: 1.78× and 1.92×).
3. **Make neutral immune to the sun.** In `applyOwnerAndSeason` (`land.js:2986–2991`), after
   `vis.faceMat.color.copy(tmpColor)`, add
   `vis.faceMat.emissive.copy(tmpColor).multiplyScalar(vis.owner === 'neutral' ? 0.20 : 0.0);`. Neutral then
   holds a floor of roughly Y 0.30 in raking light, and West and East keep their shading.
4. **Calm the neutral crosshatch** (`land.js:1069+`). Raise the shade clamp from `0.90–1.0` to `0.95–1.0`, change
   the stroke from `rgba(47,52,55,0.12)` to `rgba(47,52,55,0.09)`, and widen `step` from 16 to 22. The hatch should
   be texture, not tone.
5. **Acceptance test.** Rendered medians at Turn 1 must meet E ≤ 0.06, W 0.15–0.20, N ≥ 0.36 (WCAG W/E ≥ 2.2 and
   N/W ≥ 2.0). Deep Freeze must keep the same ordering, with N ≥ 1.8 × W.

### 2c. Top-bar `W`/`E` chip polarity

The source is **correct**. `styles.css:840` `.rc-w .rc-s` uses `#84b0a3` (light, Y 0.386) with petrol text, and
`:846` `.rc-e .rc-s` uses `#8c2a1c` (dark) with paper text. That is the same polarity as the map badges
(`styles.css:2262–2263`). The liar is the **map ground**: the rendered West face (Y 0.093) is four times darker than
its own badge. Gemini read the 15 px chips as "both dark" on two of four grayscale passes, because a 15 px light
square inside a near-black bar loses its edge. After §2b, also make two small chip changes: grow `.race .rc-s`
(`styles.css:827`) from `15px` to **`17px`**, and give `.rc-w .rc-s` a `box-shadow: inset 0 0 0 1.5px #f6eedc`
(instead of `0.45` alpha) so its light value reads.

### 2d. Winter dressing that reads in grey

- **Hills are charcoal in Deep Freeze.** `land.js:3028` lerps relief toward `reliefFrost` by at most
  `0.16 + 0.18 = 0.34`, and the "no putty blobs" comment explains the restraint. Keep the matte body, but add
  **slope-and-height snow**: vertex colours on `reliefBodies` where `normal.y > 0.78 && h > 0.5 * MASSIF_MAX_PEAK`
  lerp to `snowBright #f1f4f4` by `tFreeze * 0.85`, with a ragged noise threshold (fbm > 0.45). Snow should collect
  on crowns and north faces only. That gives woodcut "white gouge" crests, not putty.
- **Pines.** `land.js:3033–3035` greys the canopy toward `pineFreeze` (×0.42), which makes the trees mid-grey mush.
  Halve it (×0.20) so the trunks stay dark, then raise the cap scale at `:3039` from `lerp(0.68, 1.06)` to
  **`lerp(0.75, 1.35)`**. Dark tree with a white cap gives a high-contrast silhouette.
- **Pack ice vs water** measures WCAG 2.66. ✅ Keep it.
- **`FORD OPEN` vs `PORT FROZEN` need opposite polarity silhouettes.** Today both are "light stuff near water".
  - FORD OPEN = **a light band across a dark river.** The apron (`land.js:1957`, `#a9e6f0`, MeshBasic) should go
    full-width bank to bank at opacity 0.95, with two **dark** ruts (`fordRut #4a6b76` → `#2a3a40`). Raise the
    beacon poles (`land.js:1978`, height `0.44` → **`0.78`**) and add an amber pennant, so the crossing has a
    vertical silhouette.
  - PORT FROZEN = **a dark bar across light ice.** Put a thick `boomIron #2a3236` chain across the harbour mouth
    (radius ≥ 0.07) with a brass padlock plate (`boomBrass #f0c24a`) at mid-span. Put the frozen barge in the boom's
    shadow, not in the channel.
  - In grayscale the two states are then **mirror images**: bright-over-dark versus dark-over-bright. That is
    unmistakable in under a second.

---

## 3. Woodcut War Cinema (Mid-Dispatch #3A 5.5 → 9, Turn 2 craters 6 → 9)

### 3a. Why it still reads as popcorn (`vfx.js`)

| Cause | Where | Effect |
|---|---|---|
| Smoke puffs are `SphereGeometry(1, 8, 6)` + `MeshBasicMaterial` | `vfx.js:64, 79, 135` | Low-poly round "kernels" scaled uniformly; ACES tone mapping flattens them to cream |
| Colour chosen **by particle index**, not age | `vfx.js:534–536` (`i % 2`, `i % 4`) | Even stripes of vermilion, charcoal, and grey; no hot-to-cold story |
| Brightest elements are cream and butter | `flashCore #fff8dc`, `flash #ffc84a`, `goldBright #ffe696` (`vfx.js:6, 7, 18`) | Two flash puffs and two flash rings dominate frame 1 |
| **Four** concentric rings per impact | `vfx.js:438–481` | The "polite octagon ping": a UI ripple, not a pressure wave |
| Wind bias is a constant `+0.08` vx | `vfx.js:524` | Columns rise straight, so twin blasts look mirrored |
| Fade `fadePow: 0.95` | `vfx.js:533` | Smoke thins linearly from birth and never looks dense |
| Zoom punch `1 + 0.18` with a 1.85 s float | `main.js:1750`, `:782` | A gentle dolly, not a hit |
| Shake decay `rawDt * 1.15` | `main.js:1773` | A 0.55 shake wobbles for about 0.5 s; it reads as seasick, not concussive |

### 3b. Fix spec: carve it like a print

1. **Colour by age, a four-ink ramp.** Add `rampByAge: true` to plume puffs and, in the particle update, set
   `mat.color` from life fraction `u`:
   `u < 0.06` → `#fff3c4` (bone flash) · `0.06–0.18` → `#e0521c` (vermilion) · `0.18–0.40` → `#5a2a18`
   (burnt umber) · `0.40–1.0` → **`#1c1a19`** (lampblack soot). Delete the index rule at `vfx.js:534–536`.
2. **Dense, then gone.** Plume `fadePow: 0.95` → **`2.4`**, and add `holdFrac: 0.55` (opacity stays at `o0` until
   55 % of life). `o0` goes to 1.0 for every puff, with no translucency on the core. That is woodcut flat ink.
3. **Shape.** Swap the plume pool geometry to `IcosahedronGeometry(1, 1)` and give each puff a non-uniform scale
   (`x 1.0, y 0.72–0.85, z 1.05–1.2`, random per puff). For the top 20 % of the column (`frac > 0.8`), multiply `s1`
   by 1.6 for a mushroom crown. Set `toneMapped: false` on flash and spark materials only, so the bone flash really
   hits Y ≈ 0.9 while the soot keeps tone mapping and stays near Y 0.02. That is a full-range value punch in grayscale.
4. **Asymmetry.** Use one wind vector per battle, `(windX, windZ)`, with magnitude 0.9 and a random heading in the
   downstream half-plane. Each blast gets ±35° jitter. Apply `vx += windX * frac * 0.9` (and likewise for z) so the
   column **leans 18–25°** and shears at the crown. For a twin blast, fire the second **110–160 ms late at
   `mag × 0.78`**, so the pair is never mirrored.
5. **Rings: four down to one.** Delete the `flashCore` ring (`vfx.js:438–448`) and the `goldBright` ring (`:449–459`).
   Recolour the vermilion ring (`:460–470`) to `COLORS.mud #47382c` at `o0 0.85` as a low dust skirt. Keep the
   charcoal ring (`:471–481`) as the pressure wave, with `s1 3.6 → 4.2` and `life 1.6 → 0.55` (fast, not lingering).
6. **Muzzle and impact framing.** Add a 3-frame directional spike: `ConeGeometry(0.18, 0.9, 5)`, oriented along
   the shell's incoming tangent, `#fff3c4`, `life 0.08`, `toneMapped: false`. Throw 6 of the 18 debris chunks as
   dark earth clods (`#2a2018`) on a high arc (`vy 4.5–6`) so dirt is in the air above the soot.
7. **Camera.** Raise the zoom punch from `0.18` to **`0.26`** with the ease-in snap window `u < 0.22` → **`u < 0.10`**
   (`main.js:1747`). Add a **60 ms hit-stop** (`dispatchScale = 0.05`) on the first impact frame. Raise the impact
   shake (`main.js:1197`) from `0.55` to **`0.70`** and its decay (`main.js:1773`) from `rawDt * 1.15` to
   **`rawDt * 2.6`**. That makes one hard jolt, not a wobble.

### 3c. Post-battle craters: scars that read across turns without stealing ownership

- **The peanut-butter cause.** `craterLip #9a8466` (Y 0.243) and `craterLipHi #bca382` (`land.js:275–276`) are tan
  on a tan neutral face (`#dfd0b3`, Y 0.641). The soot rays are only `opacity 0.5` (`land.js:2917`).
- **Recolour.** `craterLip` → **`#4a3a2c`** (Y 0.047), `craterLipHi` → **`#6d5a45`**, `craterSoot #2a2420` →
  **`#1d1916`**, ray opacity `0.5` → **`0.72`**. Masonry splinters stay light (`#b5a68a`) so a few bright chips sit on
  dark scorch, as in a woodcut.
- **Ownership protection.** Cap crater footprint at **≤ 18 % of the province face** (scale the root to
  `min(1, 0.42 * inradius)`), and offset its centre **≥ 0.9 units away from the badge stand** along the axis of the
  incoming attack. A dark crater on a light neutral field then reads as "scarred neutral", not "now East-grey".
- **Rings above scars.** Put selection, target, and threat rings at a `renderOrder` above `scarGroup`, with
  `depthTest: false`, and give the selection ring a 1.5 px light `#f6eedc` outer keyline. A dark scar under a light
  ring keeps both readable.
- **Across turns.** Turn N: ember glow `#b8632d` plus soot. Turn N+1: ember rest plus soot at 0.72. Turn N+2 and
  later: soot fades to `0.45`, and the lip stays. A two-turn-old scar is still visible but quieter.

---

## 4. Typography, Breathing Room & Anchoring

### 4a. Nameplate grazing (`Iron Island`, `Visegrád`, `Nagymaros`, `Bánya`, bottom row)

- **Bottom row at 1280×720.** Pápa, Csepel, Free Port, Soroksár, and Kecskemét all sit on the inner rim.
  `computeCameraFit` (`main.js:159–160`) reserves `botPad 82` at `h ≤ 740`, but the badge plus nameplate stack is
  about 40 px tall and hangs below the anchor (`ui.js:1984`, `translate(-50%, 4px)`). Raise **`botPad` to `104`**
  (at `h ≤ 740`) and to **`116`** above that. Then add a hard clamp in `layoutBadges`:
  `y = Math.min(it.y, boardRimPx - badgeH - 8)`, where `boardRimPx` is the projected inner-rim y.
- **Mid-map collisions.** Add a `LABEL_NUDGE` table in `ui.js`, applied in the `tf` string at `ui.js:1984`, as
  screen-px offsets scaled by `--pb-scale`:
  `iron_island: {dy: +8}` (off the south shore), `visegrad: {dx: -10, dy: -2}` (off the roof),
  `nagymaros: {dx: +8}` (off the rail loop), `banya: {dy: +6}` (off the bridge rail). Verify with a bounding-box
  overlap test against the projected rail polylines. The `pb-name` box must keep ≥ 4 px clearance.

### 4b. Locked `DISPATCH TRAINS`: a solid dim outline, not a drop slot

Source `styles.css:1618–1622` **is dashed**: `border: 1px dashed rgba(244, 235, 217, 0.24)`. Gemini saw "solid"
only because the border is nearly invisible. Replace it with:

```css
.go-dispatch[disabled] {
  color: rgba(244, 235, 217, 0.42);
  background: rgba(10, 8, 6, 0.30);
  border: 1.5px solid rgba(244, 235, 217, 0.20);
  box-shadow: inset 0 1px 0 rgba(0, 0, 0, 0.35);
}
```

Prefix the label with a 12 px lock glyph. A dashed outline means "drop something here"; a solid dim outline means
"not yet".

### 4c. East's assault arrow tail → Soroksár's badge

`rails.js:2154` starts the Bézier at `getProvPos(fromId, baseY)`, which is the **province centre** at
`y = 0.55` (assault). The HTML badge hangs below the **stand anchor** (`ui.js:1984`), so on screen the tail starts
in empty air NW of the badge. The fix:

- `originPos = getProvPos(fromId, 0.18)` at the same anchor the badge projects from, and keep `apexY` at 1.95 (the
  control point lifts the arc anyway).
- Add a **breech washer** at the origin: `RingGeometry(0.12, 0.20, 20)`, flat, `threatVermilion`, `opacity 0.9`,
  `renderOrder` just under the badge. The arc then visibly comes out of Soroksár.
- Do the same for West's march-preview arc (`rails.js:2472`, `getProvPos(renderPath[0], 0.55)`) so both sides anchor the same way.

### 4d. Gazette, 9 / 7 → 9.5 / 9.5

1. **Grayscale tally bar.** `.gz-tbar .tb-w { var(--teal-dk) #135456 }` and `.tb-e { var(--verm-dk) #8f2f1a }`
   (`styles.css:2902–2904`) are both dark, so they merge. Use **`.tb-w { background: #84b0a3 }`** (badge West) and
   **`.tb-e { background: #7d2d22 }`** (badge East), with a **2 px `#f4ebd9` gap** between segments
   (`gap: 2px` on `.gz-tbar`). Give the West chart line a hollow-circle marker so it never depends on hue.
2. **Column 3 void** above `PRESTIGE BASIS`: put a 40 px engraved printer's ornament (a fleuron or a crossed-rails
   cut, same line weight as the bridge woodcut) there, or tighten `align-content: start` so the ledger closes up.
3. **Micro-type.** `W 2–E 8` → `W 2 · E 8` (U+2009 thin spaces around the middle dot). Step the centre KPI
   numerals (`2 — 13`, `5 — 11`) up one weight (700 → 800) with `font-variant-numeric: lining-nums tabular-nums`.
   Give the `DEFEAT` pill 6 px more top margin under the masthead rule.

---

## 5. ONE Element to Cut: the navy box behind every `.pb-name` nameplate

`styles.css:2298–2315`. All 16 provinces carry a `rgba(16, 36, 40, 0.9)` box with a brass hairline and a drop shadow.
Together that is **16 dark rectangles** on the board. They cause most of the collisions in §4a. They also read as
"HTML stickers" (Gemini's single weakest element on Turn 1: *"sterile, flat … tags dropped onto a tabletop"*), and
they add a fourth dark value to the grayscale map, which competes with East.

**Cut the box and keep the words.** Set `background: none; box-shadow: none; padding: 0 2px;`, and set the font to
`800 10.5px/13px` with `letter-spacing: 0.06em; font-variant: small-caps`. Use colour `#f6eedc` with a two-layer ink
halo, `text-shadow: 0 0 2px #10242a, 0 1px 0 #10242a`. That is the Pax Pamir cloth-map look: names inked on the
land, not stickers on top of it. The footprint shrinks by about 40 %, and keep the hover and selection rule
(`styles.css:2316`) that brings back a plate for the focused province only.

---

### Method & hygiene

- Gemini (`gemini-api analyze -m gemini-helium`) was run on all 8 captures plus 4 PIL grayscale copies (Turn 1 1440,
  Deep Freeze 1440, Mid-Dispatch #3A, Turn 2), in 3 parallel batches of 4 with 300 s timeouts. No PNG was read in
  process.
- Luminance: median RGB of 80×80 px patches on a 12×8 grid over each 2880×1800 capture, sRGB → linear Y, and
  WCAG `(L1 + 0.05) / (L2 + 0.05)`. The pure-tint projections multiply linear albedo by linear sun colour.
- All file:line and hex references were checked against `ef38503`. The temporary grayscale PNGs were deleted.
  No source, test, or rules files were touched.
