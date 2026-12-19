# Playtest A — r/pcgaming Cold-Start & Visceral Skeptic (`champion-v6` / `ea78b2a`)

- **Reviewer:** Playtester A (Brutal Reddit Roast Guild — Cold-Start & Visceral Skeptic)
- **Build:** `champion-v6` (`ea78b2a`) — *Bread & Iron — The Danube Crisis, 1887*
- **Scope:** Post-`05:30 AM ET` Structural Lock (ZERO map geometry, rules, or economy changes). Wave 7 visual polish, cold-start clarity, visceral feel, and HUD friction ahead of `10:30 AM ET` hard freeze.
- **Evidence inspected:** All 9 `champion-v6` PNGs converted out-of-process to `<=1440px` JPEGs in `/tmp/roast_v6_a/` (cleaned up on completion), zoomed forensic crops, raw pixel luminance counts, and cross-checked against `src/vfx.js`, `src/ui.js`, `src/styles.css`, and `src/main.js`.

---

## Verdict: **`HOLD`** (for Wave 7 Polish)

If you drop `champion-v6` on Steam Next Fest tomorrow morning, the top upvoted comment won't talk about your 8,220-game balance pass or your sealed-order bluffing mechanic. It will say:

> *"Cool board-game premise and the newspaper ending almost rules, but why did my big artillery barrage turn into two flat MS-Paint white ovals, why is my Battle Slip sitting on top of Bánya, why does `EAST 3` magically become `EAST A4` when I click the port, and why is the Y-axis counting by 17s?"*

The strategic bones are sharp. The **Mid-Dispatch explosion climax (`4.8/10`)**, **Battle Slip occlusion**, **`EAST 3` → `A4` unit flip**, **alarm-orange `MAX` pills**, **`1280×720` ~8.8px Hungarian diacritic soup**, and **Gazette Col 1 void + `0/17/34` chart** drag down first impressions right at the exact moments a skeptic decides whether to wishlist or bounce.

*Good news:* Every single one of those is a clean, surgical, zero-geometry, zero-rules Wave 7 fix.

---

## Brutal Per-Screen Table (All 9 `champion-v6` Captures)

| # | Screen & Res | Score | 30-Second Hook | What Breaks Immersion / Causes Confusion |
|---|---|---|---|---|
| 1 | **Title (`1440×900`)** | **6.4/10** | Crisp hook (`Two trains. Feed Buda or take the port? Ten turns.`) and 3 distinct commander dossiers. | Aggressive cream fog fade (`src/styles.css:196–205`) ghosts passenger cars and viaduct arches into nowhere; wheat stalks clip flat at bottom edge; daylight headlight cone cuts across a flat terracotta sun; mushy wheel/rod detail and disconnected hose read "AI cover art"; flat retro `border-bottom` buttons (`SEED 1887`, `HOW TO PLAY`) clash with painted illustration; aesthetic whiplash into low-poly diorama. Also `"Ten turns"` sounds like a mini-puzzle to 4X regulars. |
| 2 | **Turn 1 Resting (`1440×900`)** | **7.1/10** | Immediately readable board, clear faction silhouettes, smart Turn 1 hint bar, juicy orange threat arc. | Top telegraph pill (`KOLAR · ASSAULT 3 → FREE PORT`) bridges/overlaps the top wooden frame rail; West shows `Unfed: 2/5` while East shows `3/5 LAMPS` with zero parity indicator; `FEED · 2 Grain` only appears on Buda so `Unfed: 2/5` looks mysteriously split; unlabelled edge props (northwest star fort, corner mills/factories, parked train yards) add noise; East's dark crimson terrain + espresso shadows swallow rail ties into muddy low-contrast soup. *(Structural-lock note: Danube geography like Vác/Csepel is out-of-scope, not a Wave 7 ticket.)* |
| 3 | **Border Combat Inspector (`1440×900`)** | **7.0/10** | Strong 3-way math breakdown (`WEST A4` / `GUARD D1` / `EAST A4`) and plain-English `ASSAULT: Stops East taking Free Port (+2 power)`. | **Unit-whiplash trap:** resting arrow `EAST 3` jumps position and morphs into `EAST A4` (`src/ui.js:1489–1509`) while top telegraph stays `ASSAULT 3` — looks like Kolar secretly buffed to 4. Top bar previews West `Shells 2/6 → 0`, yet **does NOT preview `0/2 TRAINS`**, and leaves East `Shells` at `2/6` even while crediting East `Assault +2`. Unselected `March` card (`#fffdf6` + bright red `EAST TAKES`) steals focus over selected `Assault` (`TIED • NEUTRAL`). Drawer sits on right edge slightly short of bottom frame gutter. `1 lost` casualty math on a `4–4` tie vs `D 1` isn't explained inline. |
| 4 | **Mid-Dispatch Peak-Bloom (`1440×900`, `0.22×`)** | **4.8/10** | Freeze-frame kinetic drama + `TIED RACE` letterpress slip concept + camera zoom-punch. | **Flat white snowman circles:** raw RGB scan of the `700×450` lower blast box measures **23,905 pure-white px (7.59%)**, **29,484 cream-white px (9.36%)**, **0 fiery orange px (0.00%)**, and **0 red fire px (0.00%)**. Hard-edged mustard/charcoal smoke spheres look like comic cotton balls; zero visible river shockwave ring. **Battle Slip** fully buries `BÁNYA` (`2`) and clips the top ~25–30% of the Komárom star fort while touching the bottom border of `E SEALED → BREAD · SZOLNOK` (though the **north truss bridge deck/piers ARE fully visible** peeking cleanly underneath it). Frozen artifacts: `CSEPEL` shows `1 4` side-by-side (`<s class="pb-was">4</s>` strikethrough lost inside `4`'s crossbar), `FREE PORT` still renders `[> 3 ✳]` straddling the river/wood frame rail + `[◀ EAST 3]` during resolution, and top bar abruptly truncates `TURN 1/10` to `T1/10 · RUNNING`. *(Fact-check: zoomed crop confirms all 5 top-right utility buttons ARE present and unclipped during dispatch.)* |
| 5 | **Turn 2 Post-Battle (`1440×900`)** | **6.9/10** | `TURN 1 RECAP` bar tells the story clearly (`Free Port tied (4–4), 1 lost ea.`), Szolnok jump + lamps update cleanly. | **~30% dead brown void** in bottom bar between `Train 2 · Open slot` and `PASS` (no contextual hint unlike Turn 1). `FEED · 2 Grain` correctly persists on unfed Buda (`2/5` lamps), but bottom bar drops back to generic `Train 1 · Click any province` instead of echoing the feeding urgency. `Grain MAX` flashes bright alarm-orange (`#e86f3a`), matching East's hostile coral hue. Free Port's lone black crater dot on the sand looks like an oil puddle next to a 100% pristine crane/depot. Tiny `×` dismiss icon in recap strip is camouflaged. |
| 6 | **Turn 1 Compact (`1280×720`)** | **6.6/10** | All 5 top-right utility buttons visible and unclipped; Turn 1 bottom hint fits on one line with zero wrapping. | **Micro-readability fails:** `.pb-name` is `10.5px × 0.84` = **`~8.8px` rendered**, turning Hungarian double-acute diacritics (`GÖDÖLLŐ`, `GYŐR`, `KOMÁROM`, `VISEGRÁD`, `BÁNYA`, `SOROKSÁR`, `KECSKEMÉT`) into fuzzy smudges. `11 to win` drops to `10.5px`. `Shells +1` crowds center dividers. Heavy espresso margins + side pillarboxes (~6% each side) + wood frame leave only **~68–70% free playable height** inside the rails. `KOLAR` portrait shrinks to a muddy ~16px dot. |
| 7 | **Turn 8 Deep Freeze (`1440×900`)** | **6.7/10** | Cool ice road over Northern Ford, glowing chevrons, crisp `Bread +2 ★` badge. | **"Deep Freeze" feels half-baked on 80% of the map:** flat ice stickers on Free Port/Visegrád while the entire Iron Island loop stays deep royal-blue open water and turf reads mostly snowless (`src/land.js` drifts stay high on hill crests). `MAX` pills on `Grain MAX` and `Steel MAX` use hostile orange-red (`#e86f3a`) on West's teal wing. `Ford open · Trade closed` jams an *opportunity* and a *penalty* into one flat monochrome pill (`#cfe5ee`). `.ibtn.is-restart` looks dimmer/unboxed next to the other 4 utility buttons. |
| 8 | **Turn 8 Deep Freeze (`1280×720`)** | **6.5/10** | **All 5 utility buttons genuinely survive** (`2 \| 2 \| 1` intact, clean right brass border margin). | Very tight horizontal clearance between `Shells +2` and utility pill box; `Ford open · Trade closed` nearly kisses center divider; `MAX` pill text drops to **`8px`** (`src/styles.css:3749` — ant-text); `TURN 7 RECAP` presses tightly below the wood rim; East's rival portrait collapses into a dark smudge. |
| 9 | **Danube Gazette (`1440×900`, 10/10 Armistice)** | **6.8/10** | Warm parchment masthead + painted iced-bridge illustration nails the 1887 broadsheet fantasy for 2.5 seconds. | Then turns into a SaaS post-mortem: **~25–30% dead blank parchment void in Column 1** above `.gz-colophon` (`margin: auto 0 0;`). Y-axis ticks read **`0, 17, 34`**. `DECISIVE SURGE · T4, T5, T6, T9 & T10: +3/turn (East)` hides that `+3` is **lead-margin swing**, not raw East points (players immediately try `5×3=15` against Bread `9`/Territory `25` and think the chart is lying). `T10 +3` is kicked below-left into a tight `3–6px` wedge (no hard overlap, but inconsistent vs `T4/5/6/9`). Colophon duplicates `SEED 1887`. |

---

## Deep-Dive Forensic Answers

### 1. Mid-Dispatch Cinema (`4.8/10`) — Why It Literally Renders Flat White Circles & What Wave 7 Must Do
- **Raw pixel proof (`browser-screenshot-127-0-0-1-mxubdqh3-97900e67.png`, lower blast box `x=1100..1800, y=1100..1550`):**
  - Pure white (`R>=250, G>=250, B>=245`): **23,905 px (7.59%)**
  - Cream white (`R>=235, G>=230, B>=205`): **29,484 px (9.36%)**
  - Fiery orange (`R>=200, 70<=G<=170, B<=70`): **0 px (0.00%)**
  - Red fire (`R>=180, G<=80, B<=60`): **0 px (0.00%)**
  - White-hot blob bbox: `x=1432..1676, y=1176..1352` (retina px).
- **Exact code root cause (`src/vfx.js`):**
  - `src/vfx.js:160` — `billowGeo = new THREE.SphereGeometry(1, PUFF_SEGMENTS[0], PUFF_SEGMENTS[1])` has **zero radial/noise texture or soft alpha edge**.
  - `src/vfx.js:268` — `cores = makePool(billowGeo, 24, { additive: true, toneMapped: false, name: 'cores' })`.
  - `src/vfx.js:67–73` & `782–798` — Spawns **3 overlapping additive untonemapped `CORE_HOT = 0xfff8dc` solid spheres** at `o0: 1.0`, `holdFrac: 0.65`, `renderOrder: 38`, `CORE_FRONT_Z: 0.55` directly in front of the smoke. During the first ~1.0s of a `1.55s` life (right when Battle Slip captures!), the three additive spheres sum above linear `2.5` RGB and **hard-clip straight to flat `#FFFFFF`**, completely burying `CORE_TO = 0xffae30` and `SMOKE_UNDERFIRE = 0xff7624`.
  - `src/vfx.js:262` — `smokes` uses untextured `MeshLambertMaterial` spheres, creating crisp cel-shaded cotton-ball silhouettes instead of feathered billowing gunsmoke.
  - `src/vfx.js:719–759` — `WATER_RING_COLOR` / `WATER_GLOW_COLOR` (`WATER_GLOW_Y = -0.11`, `renderOrder = 14`) barely registers on Free Port's dark teal river at freeze-frame time; check actual Free Port world Y and ring visibility over the river surface.
- **Battle Slip vs. north truss bridge (corrected by tight crop):**
  - **North truss bridge IS fully visible** underneath the Battle Slip (deck, upper/lower chords, 3 piers, both abutments clear — razor-tight gap near center).
  - What the Battle Slip **actually buries**: **100% of `BÁNYA` (`2`)**, the **top ~25–30% / north bastions of Komárom's star fort**, the left side of the unlabelled east-bank keep, and its outer gold rim touches/underlaps **`E SEALED → BREAD · SZOLNOK`**.
  - Root cause in `src/ui.js:2803–2912`: when floating placement collides with `.pb-name` blockers, `showBattleSlip` jumps to `.slip.is-ribbon` (`src/ui.js:2893–2898`) at `ribbonTop = floor + 4` **without checking whether the ribbon itself covers `eNorth` (`Bánya`), `visegrad`, or the Komárom fort**, and `padRect` (`py = 6`, `src/ui.js:2837, 2871–2874`) doesn't account for `.slip-card`'s `7px` outer brass shadow (`src/styles.css:2808`).
- **Wave 7 fix:**
  1. Give `cores` a **soft radial/noise `CanvasTexture`/`DataTexture` (`makeRadialGlowTexture` already exists at `src/vfx.js:108`!)**, lower `CORE_HOT` to warm incandescent amber-gold (`0xffd86b` / `0xff7a18`), use `o0: 0.55–0.72` (never 3× `1.0` additive!), drop `CORE_HOLD_FRAC` so fire peaks with **orange/vermilion rim halo**, enable `toneMapped: true` on outer core lobes (keep only one small tight inner white spark). Add a crisp textured fire-lick layer + thicker staggered sparks/debris arcs so peak-bloom has **rich incandescent orange + dark soot contrast**, NOT `0.00%` orange and `7.59%` clipped white!
  2. Raise `WATER_RING_Y` / boost `WATER_GLOW` alpha & radius so Free Port visibly splashes/rings on impact.
  3. Add `.rv` shadow clearance (`+10px` vertical buffer) and place `.slip.is-ribbon` in a verified clear band **or** compact single-line ticker/bottom-center combat slip clear of `Bánya` and Komárom's fort.
  4. Suppress `mineBadge` (`[> 3 ✳]`), resting `threat` (`[◀ EAST 3]`), and `.pb-was` (`4`) while `d.resolving` is true (`src/ui.js:1495–1539`) so stale planning pills never ghost or straddle the bottom wood frame during combat!

### 2. Deep Freeze `1280×720` Top-Right Utility Buttons & `MAX` Pill Hue Semantics
- **Top-right 5 utility buttons at `1280×720` Deep Freeze:** **VERIFIED — ALL 5 ARE GENUINELY VISIBLE & UNCLIPPED** on zoomed forensic crops (`crop_t8_1280_strip.jpg`, `crop_t8_1280_topright.jpg`) and right-edge pixel scan (`y=60`: petrol strip ends cleanly at retina `x=2542` / `1271 CSS px` matching `right: 8px` in `src/styles.css:525`). Order left-to-right (`2 | 2 | 1`): Music, SFX, Reset Camera (crosshair), Help (`?`), Restart arrow.
  - *Minor real defect:* `.ibtn.is-restart` (`src/styles.css:1215–1219`) has dimmer foreground/border (`0.26` vs `0.32`), making the 5th icon read inconsistently "unboxed/disabled."
  - *False-alarm note:* Unzoomed Gemini Helium misreported the 5 buttons vanishing on Mid-Dispatch (`1440×900`) and misread the crosshair `cam` icon as a gear cog; zoomed crop `crop_dispatch_topright.jpg` confirmed all 5 buttons are present and intact during dispatch.
- **`MAX` pill hue semantics (`src/styles.css:780–792`):**
  - Exact live rule: `.g-bot em.g-full, .g-bot em.g-max { color: #102024; background: #e86f3a; box-shadow: inset 0 0 0 1px #ffbe96; }`.
  - **UX problem:** `#e86f3a` is bright alarm-orange/coral — visually indistinguishable from East's hostile terracotta/rust palette (`#d9573c` / `#8b2619`). Putting it on West's `8/8 Grain MAX` and `6/6 Steel MAX` reads as a danger/error alert rather than "store full."
  - **Wave 7 fix:** Shift `MAX` to **warm brass/ochre** (matches West's resource-economy palette; add tooltip/tiny amber dot only if dawn overflow actually wastes goods) and bump `1280px` font size from `8px` (`src/styles.css:3749`) to `>=9.5px`.

### 3. Turn 1–2 Onboarding, Affordances & `1280×720` Micro-Readability
- **`FEED · 2 Grain` Turn 2 persistence (`src/ui.js:1522`):** Persists because `st.turn === 1 || st.west.morale <= 2`. Mechanically correct when Buda went unfed on T1 (`3→2/5` lamps), **but** Turn 2's bottom bar (`src/ui.js:900`) reverts to generic `Train 1 · Click any province` and leaves a hollow ~30% dead space beside `PASS`! On T2 when `morale <= 2`, echo a terse contextual nudge (`Buda is at 2/5 lamps — feed or lose combat power.`) so the pill and deck speak the same language.
- **`EAST 3` vs `WEST A4` / `EAST A4` (`src/ui.js:1489–1509`):** Resting shows raw regiments (`EAST 3`); inspecting flips both **position** and **format** to attack power (`EAST A4` / `WEST A4`) while the top telegraph chip stays `ASSAULT 3`. Fix by showing explicit compact notation (`3→A4` or tooltip + consistent `A` power unit once comparing, and mirroring `EAST` shell reserve preview or labeling `"East has 2 Shells (before Assault)"`).
- **`TURN 1 RECAP` (`src/ui.js:810–830`, `src/styles.css:1407–1423`):** Content is solid; brighten the camouflaged `×` dismiss icon and ensure comfortable vertical clearance above the bottom frame at `1280×720`.
- **Micro-readability at `1280×720`:** `.pb-name` = `10.5px` (`src/styles.css:2547`) × `--pb-scale: 0.84` (`src/styles.css:3797`) = **`~8.8px` rendered** — Hungarian diacritics (`Ő`, `Ó`, `Á`, `É`) blur into illegible smudges! Clamp `.pb-name` floor to `>=11px` rendered (`transform: none` or `scale(max(1, var(--pb-scale)))` on text only) and trim `1280px` horizontal padding/side pillarboxes slightly via `computeCameraFit` (`src/main.js:184–186`).

### 4. Danube Gazette (`1440×900`, 10/10 Armistice)
- **Column 1 vertical hole (`src/styles.css:3136–3138, 3204–3213`):** `.gz-colophon` has `margin: auto 0 0;`, pushing one tiny line to the bottom and creating a glaring **25–30% blank beige void** beneath `CAMPAIGN NOTES` (and duplicating `SEED 1887` from the top-right masthead). Fill Col 1 naturally with a 2–3 line **Key Turning Point / Dispatch Wire** excerpt (or remove `margin: auto 0 0` and match heights cleanly).
- **`0, 17, 34` Y-axis ticks (`src/ui.js:1722–1723`):** Hardcoded `[0, ymax/2, ymax]`. Replace with a clean nice-tick step (`0, 10, 20, 30, 40` for `top=34`, i.e., `step = top <= 12 ? 2 : top <= 24 ? 5 : 10`).
- **`T10 +3` label (`src/ui.js:1756–1761`):** Verified on `crop_gazette_chart_tight.jpg` — **zero hard collision**, *but* `T10 +3` is the only label forced below-left (`cy + 20`) into a tight `~3–6px` wedge bordered by the `T9` ring, `T9–T10` dashed line, and `T10` vertical dotted line. Fixing `ymax` to `40` immediately opens headroom above `34` so `T10 +3` sits consistently above-left like `T4, T5, T6, T9`!
- **Misleading `DECISIVE SURGE` pill (`src/ui.js:1639, 1743–1748`):** `+3/turn` is **lead-margin swing** (`diff[t] - diff[t-1]`), NOT raw East prestige points! Change wording to `BIGGEST MARGIN SWING · ... (+3 net/turn to East)` or plot/explain `"vs West"` so players don't think `5×3=15` contradicts the ledger.

---

## Prioritized Wave 7 Polish List (Zero Geometry / Rules / Economy Changes)

### P0 — Ship-Blockers (Fix Before `10:30 AM ET` Freeze)
1. **Un-clip the Mid-Dispatch Explosion (kill flat white snowman circles, bring back fiery orange + river splash):**
   - `src/vfx.js:67–73, 160, 262, 268, 782–798` — Map `makeRadialGlowTexture()` (`src/vfx.js:108`) onto `cores` (soft sprite/billboard or radial-alpha mesh), lower `CORE_HOT` to warm incandescent gold-orange (`0xffb84d` → `0xd93e14`), drop `o0` from `1.0` to `0.55–0.70`, keep only 1 tight bright spark core, and verify `fiery_orange > 0%` + `pure_white < 1%` on the freeze-frame!
   - `src/vfx.js:719–759` — Verify `WATER_RING_Y` / `WATER_GLOW_Y` render visibly above Free Port's river surface (avoid `WATER_GLOW_Y = -0.11` getting clipped/swallowed).
2. **Stop Battle Slip from burying `Bánya` (`2`), Komárom's star fort, & touching `E SEALED` pill:**
   - `src/ui.js:2837, 2871–2898` & `src/styles.css:2808` — Add `+10px` top margin to account for `.slip-card`'s `7px` brass outer ring under `.rv`; include `eNorth` fort / Komárom fort bounds or dock the compact ribbon cleanly **above the bottom deck** / clear horizontal channel without burying `Bánya`.
3. **Suppress stale planning badges during `d.resolving` (`[> 3 ✳]`, `[◀ EAST 3]`, `.pb-was` `1 4`):**
   - `src/ui.js:1495–1539` — Hide `mineBadge`, resting `threat` chip, and `.pb-was` strikethrough while `d.resolving` is true so `CSEPEL` doesn't show `1 4` and `[> 3 ✳]` doesn't straddle the bottom wood frame during combat.
4. **Fix Gazette Y-axis (`0, 17, 34` → `0, 10, 20, 30, 40`) & clarify `DECISIVE SURGE +3` margin-swing math:**
   - `src/ui.js:1708–1723` — Replace `[0, ymax/2, ymax]` with nice round ticks (`step = 2/5/10`). Increasing headroom to `40` also lets `T10 +3` sit consistently above-left (`src/ui.js:1757–1761`).
   - `src/ui.js:1745–1748` — Clarify `net swing` / `lead +3/turn` (not raw points).
5. **Eliminate Gazette Column 1 dead vertical void:**
   - `src/styles.css:3136–3138, 3204–3213` & `src/ui.js:2077–2082` — Remove `margin: auto 0 0` gap (or fill Col 1 with a compact **Dispatches / Turning-Point Log** block pulling real turning-point turn numbers + decisive outcome from `an.swing`) and drop duplicate `SEED 1887` from `.gz-colophon`.

### P1 — High-Impact UX & Readability Polish
6. **Recolor `MAX` pills from hostile alarm-orange (`#e86f3a`) to calm brass/amber:**
   - `src/styles.css:780–792` & `3749` — Use warm brass/wheat (distinct from East coral `#d9573c`), raise `1280px` font size from `8px` → `9.5–10px`.
7. **Eliminate `EAST 3` → `EAST A4` unit whiplash & add Border Inspector parity:**
   - `src/ui.js:1489–1509` — Keep regiment count visible or render `3 → A4` on comparison; ensure `dep` (`0/2 TRAINS`) previews `0→1/2` while staging (`src/ui.js:940`); add a clear note/preview on East `Shells` when `Assault` is factored in; swap selected/unselected visual prominence so the **active** `Assault` card stands out more clearly than unselected `March` (`src/styles.css:2085–2205`).
8. **Fix `1280×720` Hungarian diacritic micro-readability (`~8.8px` → `>=11px`):**
   - `src/styles.css:2547, 2559, 3681, 3797` — Decouple `.pb-name` font-size from aggressive `0.84` shrink (or apply `font-size: 11px` at compact heights) so `GÖDÖLLŐ`, `GYŐR`, `KOMÁROM`, `BÁNYA`, `SOROKSÁR`, `KECSKEMÉT` stay crisp.
9. **Split `Ford open · Trade closed` into two semantic pills:**
   - `src/ui.js:589–598` — Opportunity (`Ford open`, subtle ice/teal) vs. penalty (`Trade closed`, muted slate/amber), instead of one flat monochrome strip.
10. **Fill Turn 2+ bottom bar dead space & echo urgent `Unfed` cue:**
    - `src/ui.js:899–910` — When `st.west.morale <= 2` and Bread isn't queued, show a compact 1-line contextual prompt in `deckHtml` so the bottom bar doesn't look hollow next to `PASS` and echoes Buda's `FEED · 2 Grain` pill.

### P2 — Next-Fest Sheen (If Time Remains Before Freeze)
11. **Normalize `.ibtn.is-restart` border/weight** (`src/styles.css:1215–1219`) so it doesn't look unboxed/faded next to the other 4 utility buttons (keep red hover safety).
12. **Keep `TURN 1/10 · RUNNING`** full text at `>=1440px` (`src/ui.js:663–666`) instead of jumping to `T1/10 · RUNNING`.
13. **Brighten `TURN N RECAP` dismiss `×` button** (`src/styles.css:1407–1423`) and add subtle breathing room between `.rv` plate and top wood rail (`src/styles.css:932, 3682`).
14. **Title screen feathering seam** (`src/styles.css:196–205`) — soften the transition edge so passenger cars don't abruptly ghost out behind `YOUR RIVAL`, and swap flat `border-bottom` retro styling on `.t-tog` (`src/styles.css:446`) for subtle brass-ruled letterpress depth.
15. **Deep Freeze ambient snow readability** — `src/land.js` leaves central open water/turf looking mostly autumnal during "Deep Freeze"; a light cool tint/snow dust pass across riverbanks would sell Act III instantly without touching geometry.

---

## Verification Notes (False Alarms Ruled Out)
- **Top-right 5 utility buttons at `1280×720` Deep Freeze:** Confirmed **all 5 visible and unclipped** on zoomed crops (`crop_t8_1280_strip.jpg`, `crop_t8_1280_topright.jpg`) and pixel edge scan.
- **Top-right 5 utility buttons during Mid-Dispatch (`1440×900`):** Confirmed **all 5 visible and unclipped** on zoomed crop (`crop_dispatch_topright.jpg`).
- **North truss bridge under Battle Slip:** Confirmed **fully visible** directly below the slip (zero bridge deck occlusion); the slip actually buries **`Bánya` (`2`)** and clips the **top of Komárom's star fort**.
- **`T10 +3` label on Gazette chart:** Confirmed **zero hard collision**, only tight `~3–6px` wedge padding caused by `ymax=34` forcing below-left placement.
