# Roast Guild A (v4): r/pcgaming Cold-Start & Visceral Skeptic

- **Build Reviewed:** Champion **v4** (`ef38503` — Turn 1 `1440×900` & `1280×720` post-`.strip`-fix; remaining 6 captures ~5 min prior, so stale top-bar `.strip` collisions on those 6 are noted once and excluded from scoring/fixes).
- **Reviewer:** Roast Guild A (`gemini-helium` out-of-process inspection of all 8 PNGs + source audit of `RULES.md`, `src/config.js`, `src/rules.js`, `src/ui.js`, `src/main.js`, `src/rails.js`, `src/land.js`, `src/vfx.js`, `src/styles.css`).
- **Scope Check:** Only `playtests/v4-skeptic.md` written. Zero code/doc edits.

---

## 1. Verdict

**`HOLD`**

> **r/pcgaming Top Comment:**
> *"Love the walnut tabletop Danube vibe, but the game literally told me `March` `HOLDS` on a fight where East captures the port, dropped my Turn 1 battle results into a memory hole by Turn 2, slapped `☾ 2` next to `LAMPS` with zero legend, and called a `+3` jump the 'Decisive Surge' right next to a `+5` cliff on Turn 4. Cool pitch—finish the UX and burn the popcorn explosions before Steam Next Fest."*

---

## 2. First-30-Seconds Cold-Start Audit

### What clicks immediately
- **The tabletop premise works in 3 seconds.** Walnut diorama frame, curving river splitting West (sage/teal) vs. East (crimson/terracotta), 4 contested tan neutral crossings, iron trestle bridges, `W 6 — E 6` (`11 to win`), and `Grain` / `Steel` / `Shells` storage+income (`5/8 +3`, `2/6 +1`, `2/6 +1`).
- **The Turn 1 dilemma reads cleanly on paper:** *`Kolar is racing for Free Port. Feed Buda or send reserves from Buda to Csepel?`* Paired with `KOLAR · ASSAULT 3 → FREE PORT | ?` and the glowing `FEED · 2 Grain` nudge at Buda, you immediately grasp *something* urgent is happening at both ends of your rail network.
- **Border Inspector `3-way` math pills** (`3 regiments`, `River −1`, `Assault +2` = `A 4`) and live `Shells 2/6 → 0` preview are genuinely smart when you reach them.

### What breaks immersion, confuses, or reads like homework in 30 seconds
1. **Cryptic `☾ 2` / `☾ 3` badge (West only!) — `src/ui.js:407, 576, 607`:** Right beside West's `3/5 LAMPS` sits a dark maroon pill with a crescent moon and `2` (`☾ 1` on Turn 2, `☾ 3` on Turn 6). **East never gets one** because `stripHtml` passes `projW` for West and `null` for East (`src/ui.js:607`). Cold players have no way to tell it is *dusk projected morale*—it reads like a blackout countdown, night turns left, or a West-only debuff.
2. **Unexplained `LAMPS` & `(+1 vol)` jargon — `src/ui.js:407, 651`:** Even with the literal word `LAMPS` added in v4, nothing visible on Turn 1 explains *what a lamp does* (`4–5 = +1 combat & 2 volunteers`; `0–1 = −1 combat & 0 volunteers`). In Turn 2's ticker, `Buda missed Bread · 3→2 (+1 vol)` confuses players twice: why does *missing* Bread still give `+1 vol`, and what is `vol`?
3. **Wireframe dashed `DISPATCH TRAINS` vs. bold `PASS` — `src/styles.css:1554-1622`:** On Turn 1 resting, `PASS` has a crisp solid border and bright cream text, visually out-shouting the primary CTA `DISPATCH TRAINS`, which uses a faint `1px dashed` outline (`src/styles.css:1621`) with dim grey copy and zero inline hint explaining *why* it's locked. Same dashed wireframe look on `+ Click a frontier province` and `+ Open train slot` (`src/styles.css:1495`).
4. **Disconnected East assault arrow (`Soroksár` → `Free Port`) — `src/rails.js:2154-2158`, `src/main.js:317, 1679`:** `setThreatArc()` anchors both ends at `getProvPos(id, baseY)` (the province center `p.at`), while soldier stands sit at `p.at[1] + 1.15` and badges hang below `p.at[1] + 1.49`. Visually, **East's orange arrow tail floats north of `Soroksár` on top of a depot roof/track** instead of springing from the `Soroksár 4` garrison, and the **arrowhead lands on the northern bridge deck above `Free Port`'s `◊ 1` badge**. Worse, `◄ EAST 3` floats detached in the river channel below the bridge (`src/ui.js:1200-1222`).
5. **Hanging telegraph pill straddles the seam (live in `ef38503`!) — `src/styles.css:903`:** `.rv { top: calc(100% + 7px); }` drops `KOLAR · ASSAULT 3 → FREE PORT | ?` right across the gap between `.strip`'s gold border and the dark walnut map bevel—looks like a floating web toast pasted over a picture frame instead of docked brassware.
6. **`W` vs. `Y` vs. `YOU` + `KOLAR` naming soup — `src/ui.js:568, 851, 1017, 2076`:** Top bar uses `W` / `E` and `WEST · YOU`; Border Inspector cards and map pill abruptly switch to **`Y`** (`Y 4 · G 1 · E 4`), while the 3-column breakdown says **`YOU`**. And `Quay West` sits right next to `≈ River` in identical pill chrome (`src/ui.js:766-767`) with zero icon or explanation that it's flavor name vs. mechanical penalty.
7. **P0 UI Lie in Border Combat Inspector — `March` says `HOLDS` when East CAPTURES! — `src/ui.js:65, 1149-1151`, `src/rules.js:556, 565`:** When West previews `March 3` (`A 2`) vs. East's `Assault 3` (`A 4`) on neutral `Free Port` (`D 1`), `rules.js` sets `result: 'repelled'` and `ownerAfter: 'east'`. `ui.js` blindly maps `repelled` → `STAMP.repelled` = **`HOLDS`** on both the `March` card and the floating map pill! A cold player reads: *March (`No shells` | `HOLDS` | `Y 2 · G 1 · E 4`) vs. Assault (`2 Shells` | `HOLDS` | `Y 4 · G 1 · E 4`) + "same projected losses"*—and thinks Assault wastes 100% of their shells for the exact same result, when in reality **March hands Free Port straight to East and Assault blocks them!**
8. **`1280×720` Compact Crowding & Grazing — `src/main.js:1675-1676`:**
   - **Turn 1 `1280×720` (post-`.strip`-fix `ef38503`):** `.strip` itself no longer collides internally, *but* `Free Port` stacks depot → bridge track → orange target ring → turret → `◊ 1` → `Free Port` label pinned to the frame bottom. `Buda` + `FEED · 2 Grain` nearly kiss and clip left across the curved rail. `Nagymaros`, `Visegrád`, `Bánya`, `Iron Island`, and `Komárom` all straddle thick border lines or curving rail loops.
   - **Deep Freeze `1280×720`:** **All five bottom-row nameplates** (`Pápa`, `Csepel`, `Free Port`, `Soroksár`, `Kecskemét`) straddle/clip straight across the bottom border rail because `bottomClear = Math.max(44, Math.round(60 * pbScale))` yields only `~50px` for the full chit + `.pb-name` pill height. `Visegrád`, `Bánya`, `Nagymaros`, `Gödöllő`, and `Szolnok` (`7 ↻`) also graze tracks/bridges/borders. At 7" Steam Deck scale, diacritics (`ő`, `ó`, `á`, `é`) crush into mud and the tiny top-right utility buttons (`~23×23px`) + ticker `×` (`18×18px`) are misclick traps.
9. **`lead_train` telegraph comprehension — `src/ui.js:490-514`:** The `KOLAR · ASSAULT 3 → FREE PORT | ?` pill communicates the lead train well visually, *but* players have no idea **why** they can see Kolar's Assault 3 + exact math (`3 regiments, River −1, Assault +2`) while the yellow box warns *"Sealed orders can change this result."* The rule only lives inside the closed click-popover (`.rv-pop`) and Help card. First-time players think the game is leaking AI plans by mistake or contradicting itself.
10. **Secondary cold-start friction:** `WEST` has a swallowtail pennant icon in `.strip` while `EAST` has a plain dark red rectangle (asymmetric quality); `11 to win` floats orphaned under `Land W 6 — E 6` (ambiguous if new players glance quickly); `East`'s thick teal-blue province outline borders clash harshly with saturated crimson fields (chromostereopsis); unit miniatures on **all 16 provinces** are dark silhouettes swallowed by shadows and partially stepped on by their own badge plates; Hungarian geography nerds will notice `Vác` sits south of `Buda` and `Pápa` SW of `Buda` (acceptable stylization, still draws comments).

*(Note on stale captures: the red/text top-bar `.strip` overlap cutting through `TURN` / `EAST` in screenshots #3–#8 is confirmed fixed in Turn 1 `1440`/`1280` `ef38503` and not penalized below.)*

---

## 3. Visceral Warfare & "Is It Actually Fun?" Roast

### Mid-Dispatch #3A (`1440×900`, `0.22×` speed)
**Verdict: Popcorn hexagons on a deserted railroad. Zero 1887 iron-and-gunpowder weight.**
- **Where are the moving trains?** Bottom-left screams `1/2 TRAINS`, the ticker/plate shouts `SEALED → BREAD • SZOLNOK`, and `Assault 3 Csepel` is firing—yet **every single bridge and curved main line on the board is empty.** Only tiny dark locomotives sit parked on flat dead-end side spurs (`Buda` left, `Szolnok` right) that don't visibly switch cleanly into the spline tracks.
- **Popcorn smoke & mirrored parentheses:** The two blasts flanking `Free Port` read as **translucent polygonal octagon/hexagon beads** (`SphereGeometry(1, 8, 6)` + `OctahedronGeometry(1, 0)` with unshaded `MeshBasicMaterial`, `src/vfx.js:64-65, 79-85`). You can count the straight polygon facets on the white halos. Worse, **the two smoke plumes curl away from each other in absurd mirrored arcs** framing `Free Port` like parentheses—zero coherent wind vector (`src/vfx.js:524` adds only `+0.08` to random radial `vx`).
- **Zero lighting interaction:** Detonations happen pixels away from iron truss bridges and a wooden barge, yet the dark Danube water reflects **nothing** in the captured mid-dispatch frame (the 220 ms `blastLight` decays too fast relative to the 2.2 s smoke plume). They look pasted on in Photoshop above a finished render.
- **UI sonar rings instead of artillery:** Over `Szolnok`'s factory sit flat concentric translucent bullseye rings hovering above four yellow bulbs—feels like a 2011 Flash clicker buff, not 1887 warfare.
- **River barge wakes:** Three razor-straight white toothpick lines pasted onto dark green felt paper.

### Turn 2 Post-Battle (`1440×900`)
**Verdict: Wait—there was a battle?**
- **Craters look like peanut butter:** Inside `Free Port`, the crater rim uses tan/sand `craterLip` (`#9a8466`) and `craterLipHi` (`#bca382`) (`src/land.js:275-276, 2824-2826`)—almost the **exact hue/value** of the neutral island (`#dfd0b3`). Its dark center (`craterCharcoal`, `r: 0.22`) is too tiny and gets buried underneath East's Turn 2 `threatArcTargetRing` (`innerIn: 0.70`, `outerOut: 0.88`, `src/rails.js:12-17`). No lingering smoke wisps, no blackened scorch halo, no splintered ties.
- **Complete combat debrief amnesia:** The instant `finishTurn()` fires, `cancelAllDispatchTransients()` calls `ui.showBattleSlip(null)` (`src/main.js:746, 1241`). `tickerHtml` (`src/ui.js:665-681`) only prints home-front bread/lamp changes:
  `HOME FRONT • TURN 1  Buda missed Bread · 3→2 (+1 vol) · Szolnok fed · 3→4 (+2 vol) · East's sealed Bread lit Szolnok.`
  Meanwhile the top bar quietly changed to `Prestige W 0 — E 1` while `Free Port` stayed neutral (`◊ 1`). **Zero mention of who fought, who lost men, why Free Port stayed neutral, or where East's `1` Prestige came from.**
- **Silent cap overflow:** West sits at `8/8 Grain +3` on Turn 2—only the `/8` shifts faintly gold (`src/styles.css:750-753`). No waste alert (`-3 wasted!`).
- **Does it feel like tense war logistics instead of a dry board puzzle?** **Close, not there yet.** The *rules* absolutely deliver tense scarce-rail logistics (`Bread` vs. `Assault` vs. `Reinforce` on 2 departures is a killer hook). The *presentation* softens every tooth: spreadsheets in the inspector, popcorn smoke during dispatch, zero aftermath debrief on Turn 2, and muddy dark soldier silhouettes that strip away any tactile sense of armies bleeding over a river.

---

## 4. Deep Freeze & Danube Gazette Verdict

### Deep Freeze (`1440×900` & `1280×720`)
*(Both Deep Freeze captures show `TURN 6/8` / `10 to win` — verified from `?preset=blitz_8turn` in `src/config.js:141-152`, not a bug in baseline `10`-turn rules.)*
- **What works:** The overall wooden diorama, steel truss bridges, top-down `SMS Maros` river monitor trapped inside cracked ice, and `W`/`E` macro territory readability stay crisp at `1440`. Bottom bar stays clean and readable.
- **What fails hard:**
  1. **Doesn't read as a hard freeze:** East's dusty salmon/terracotta coat (`#c08c80`, `src/land.js:162`) reads like Martian clay in a heatwave; plowed wheat ovals and low-poly olive hills carry **zero snow caps**; hard directional afternoon shadows clash with glowing night bridge lamps and flat "fried egg" yellow city glow discs.
  2. **Three mismatched water/ice shaders:** Flat bright cyan plastic in the north (`fordApron`, `#a9e6f0`, `src/land.js:195`), smooth cel-shaded navy/pale strokes around `Iron Island`, and stark Voronoi bathroom-tile pack ice near `Free Port`.
  3. **Zero diegetic signposting for `FORD OPEN`:** The top bar announces `FORD OPEN · PORT CLOSED`, yet nothing on the board labels the Northern Ford (`src/land.js:1956-1962` draws an unlabeled cyan apron). Meanwhile the harbor boom chain (`boomBrass` `#f0c24a` alternating with `boomIron`, `src/land.js:2091, 2112`) reads straight across the ice like **yellow-and-black caution tape / a parking-lot crossing arm**.
  4. **Ghost order name in player-facing ticker:** `HOME FRONT • TURN 5` prints `East revealed Reinforce → Iron Island, Spur.` Because `describeOrderBrief` (`src/main.js:96-103`) only appends `order.to` and `spur` has no `.to`, it leaks a bare capitalized word `Spur` with zero location (`Northern Ford`!) or explanation.
  5. **Mystery `Szolnok 7 ↻` icon** (built Capital Loop, unexplained to cold players) and **pale blue-white molar-like rock blobs** scattered near `Bánya` / `Visegrád` / `Gödöllő`.
  6. **Dark-on-dark miniature soup:** `Vác` displays badge **`13`**, yet its dark soldier cluster looks barely larger than `Győr` **`2`**.
  7. **At `1280×720`:** All 5 bottom-row province labels straddle the frame edge; West's cool grey-blue snow (`#c0d8d2`) collapses into the pale ice value family, weakening river/land separation.

### Danube Gazette (`1440×900`)
- **Visual Craft: Genuine stunner.** Cream newsprint, double ink rules, Didot/serif masthead, woodcut engraving, clean rematch bar (`RIVAL FOR REMATCH` + `REMATCH NEW SEED` / `REPLAY SEED 1887`). Best screen in the game.
- **Factual, Math & Story Glitches (Trust-Killers):**
  1. **P0 Credibility Bug — `DECISIVE SURGE · T3` hides a bigger `+5` Turn 4 swing (`src/ui.js:1341-1343, 1409, 1566`):** In the screenshot, the graph clearly plots `T3: W 2–E 8` and `T4: W 2–E 13` (**a `+5` East swing on T4!**), yet calls **T3 (`+3` to East)** the `DECISIVE SURGE` and (in the pre-`ef38503` capture) `Largest prestige swing: Turn 3 (+3 to East)`. Even though `ef38503` updated the prose label to `Largest mid-campaign swing`, `findPeakSwings(diff.length - 1)` still skips T4 while the chart pill still screams `DECISIVE SURGE · T3` right next to a steeper T4 cliff!
  2. **`DECIDED BY: 10 of 16 held` contradicts `EAST COMMANDS 11 OF 16` (`src/ui.js:1627-1632`):** Displays the victory *threshold* (`10`) right under a headline stating `11`. Rename label to `VICTORY AT` / `10+ of 16`.
  3. **Cumulative prestige confusion:** Screenshot footnote omitted `(cumulative)` (making `11 Provinces` → `11 Connected territory over 6-prov baseline` look like broken subtraction). *Verify:* `ef38503` added `(cumulative)` at `src/ui.js:1701`—also add `(cumul.)` on the table row itself (`src/ui.js:1580`) so scanners don't trip.
  4. **Zero-count template slop & duplicate `0/5`:** `Encirclements severed 0 East pockets and 1 West pocket.` (`src/ui.js:1611-1614`) prints `0 East pockets`. `Final lamps: W 0/5 · E 0/5` appears verbatim in both middle metadata (`src/ui.js:1681`) and Campaign Notes (`src/ui.js:1615`).
  5. **Front-page narrative disconnect:** Dispatch celebrates `Nagymaros` → `Visegrád`, while `KEY FRONTS AT THE ARMISTICE` (`src/ui.js:1685-1689`) hardcodes `Buda`, `Szolnok`, `Iron Island`, `Free Port`, `Vác`, `Pest`—omitting both battleground towns from the lead sentence!
  6. **Minor chart/copy nits:** X-axis mixes `0, T1, T2, T3, T4` (use `T0..T4` or `0..4`); Y-axis ticks `0, 7, 14` feel unnatural; `CAMPAIGN STATS` subhead missing between `TOTAL` and `Provinces captured`; **using a 1-order-in-4-turns AFK defeat** as a showcase Gazette makes the story read flat (`West booked only 1 order across 4 turns`). Note close-up on the woodcut shows the signal officer's hand oddly cupping the lantern base.

---

## 5. Top 5 Retention / Steam-Demo Fixes (Ranked P0 → P2)

1. **[P0] Fix the `March` = `HOLDS` Lie & Unify `W`/`Y`/`YOU` + Inspector Stakes**
   - **Why:** Players reading `March: HOLDS` vs. `Assault: HOLDS` on `Free Port` think Assault burns all their Shells for nothing—actually March *hands Free Port to East*.
   - **Targets:**
     - `src/ui.js:65, 867, 1044-1052, 1137-1156, 2075-2077` — Replace blind `STAMP[b.result]` with owner-aware labels (`EAST TAKES` when `ownerAfter === 'east'`, `TIED · NEUTRAL` when race ties and `ownerAfter === null`, `WEST TAKES`, `HOLDS` only when *your* province or neutral actually resists without rival capture).
     - `src/ui.js:851, 2076` — Replace `Y` with **`W`** (or `YOU` consistently) across inspector cards and seam tag; distinguish `Quay West` edge title from `≈ River` modifier pill (`src/ui.js:766-767`).
     - `src/ui.js:1137-1142` — Rewrite the `why` callout to state real stakes: e.g. *`Stops East from capturing Free Port (+2 power)`* instead of *`same projected losses`*.
2. **[P0] Keep a Last-Turn Combat Summary on Turn 2+ (Stop Memory-Holing Battles)**
   - **Why:** `cancelAllDispatchTransients()` wipes `showBattleSlip(null)` at turn end (`src/main.js:746, 1241`), leaving Turn 2 players staring at a home-front bread ticker with zero idea why `Prestige` is `W 0 — E 1` or why `Free Port` has a crater.
   - **Targets:**
     - `src/ui.js:665-681` — Prepend a 1-clause battle summary from `st.history.at(-1)?.battles` (or a compact clickable `Turn N Log` badge) into `tickerHtml`, e.g. `Free Port tied (4–4) · 1 lost ea.` + concise `(Bread +1 ★)` prestige note. Keep `(+1 vol)` spelled out as `(+1 troop)`.
     - `src/main.js:96-103` — Fix `describeOrderBrief` so `spur` reads `Spur (Northern Ford)` and `bread`/`loop`/`requisition` include city name—kills the ghost `Spur.` ticker bug.
3. **[P1] Fix Gazette Swing Honesty, Threshold Labeling & Duplicate Copy**
   - **Why:** Calling `T3 (+3)` the `DECISIVE SURGE` beside a plotted `+5` T4 cliff instantly shatters trust in game telemetry.
   - **Targets:**
     - `src/ui.js:1341-1343, 1409-1420` — Either evaluate `findPeakSwings(diff.length)` (honestly crown the real largest swing, even on the final turn) OR only label a non-final peak `BIGGEST MID-GAME TURN` (never `DECISIVE SURGE`) while also marking the final spike.
     - `src/ui.js:1627-1632` — Change `Decided by` label to `Threshold` / `${goal}+ of ${TOTAL_PROVINCES} held` (or show actual `11 of 16`!).
     - `src/ui.js:1611-1616, 1580, 1681` — Omit `0 East pockets` / `0 West pockets`; drop duplicate `lamps` tally from `Campaign notes`; dynamically inject the lead battle's `from`/`to` provinces into `KEY FRONTS` if absent; add `T0..Tn` consistent X-axis ticks + `Campaign stats` divider row in `gz-box` (`src/ui.js:1697-1700`).
4. **[P1] Kill Cryptic Cold-Start HUD & Deep Freeze Signposting Gaps**
   - **Why:** `☾ 2` only on West, unlabeled `FORD OPEN`, caution-tape harbor boom, dashed `DISPATCH TRAINS`, and `1280×720` bottom-row border clipping scream "unfinished browser demo."
   - **Targets:**
     - `src/ui.js:407, 576, 607` — Label dusk badge plainly (`→2 dusk` or `Dusk: 2`) and add a 3-word inline cue or mini-badge for `LAMPS` combat/draft effect; show East's projected dusk lamp icon cleanly or explain why only West displays it.
     - `src/styles.css:903` — Dock `.rv` cleanly into `.strip`'s bottom edge (shared brass seam, no `7px` floating toast gap over the frame bevel).
     - `src/styles.css:1618-1622` — Swap `border: 1px dashed` on locked `DISPATCH TRAINS` for a solid recessed brass-slate bezel + subtle lock/tooltip hint (`Queue an order`), and tone down `PASS` slightly so it stops out-yelling the primary button.
     - `src/land.js:1956-1962, 2091, 2112` — Add a crisp world-space `FORD OPEN` ice-road marker/flagpoles & cart ruts on the Northern Ford; darken/age `boomBrass` into oxidized wrought-iron chains (kill the yellow-and-black caution-tape look).
     - `src/main.js:1675-1676` — Raise `bottomClear` for `1280×720` (e.g. `Math.max(62, Math.round(74 * pbScale))`) so `Pápa`, `Csepel`, `Free Port`, `Soroksár`, and `Kecskemét` sit strictly inside the board above the bottom walnut rail.
5. **[P2] Upgrade Visceral Warfare From "Popcorn Stickers" to 1887 Artillery Theater**
   - **Why:** Unshaded 8-segment spheres, mirrored plumes, tan craters invisible under the target ring, and zero lasting water/light bounce kill the *Iron* half of *Bread & Iron*.
   - **Targets:**
     - `src/land.js:274-276, 2820-2827` — Swap tan `craterLip`/`craterLipHi` (`#9a8466`/`#bca382`) for blackened scorch soot (`#241d19` / `#3e332c`) + widen `craterCharcoal` to `r: 0.44` so craters punch through *both* Neutral tan and East terracotta instead of looking like peanut butter. Offset or soften `threatArcTargetRing` (`src/rails.js:12-17`) so active battle scars stay visible underneath.
     - `src/vfx.js:64-65, 507-539` — Replace flat low-seg white/cream `SphereGeometry(1, 8, 6)` smoke beads with dark charcoal/soot-heavy billowing cores + unified Danube downwind drift (`vx: +0.55..0.85, vz: +0.18` on all blasts — kill mirrored parentheses!). Keep `blastLight` lingering slightly longer (`0.42s` fade, `src/main.js:1201`) so blasts paint warm orange light across river water and bridge trusses.
     - `src/rails.js:2154-2158` — Anchor `setThreatArc()` tail near the origin soldier stand (`p.at[1] + 0.95`) and trim the head back onto the province edge/target rim so the arrow visibly connects `Soroksár 4` → `Free Port`, never floating off a northern roof.
     - `src/land.js:162, 195-202, 223` — Unify winter river shaders, push East winter coat cooler/frostier (less Martian clay), add snow dusting onto hills/wheat ovals, and ensure idle steam plumes stay active in Deep Freeze.

---

## 6. Per-Screen Scores (1–10)

| # | Screen | Score | One-Line Skeptic Take |
| --- | --- | :---: | --- |
| 1 | Turn 1 Resting (`1440×900`, `ef38503`) | **6.5 / 10** | Strong woodblock board hook, undercut by cryptic `☾ 2`, dashed `DISPATCH TRAINS`, floating arrow tail, and seam-straddling `.rv` pill. |
| 2 | Turn 1 Compact (`1280×720`, `ef38503`) | **5.5 / 10** | `.strip` collision fixed, but `Free Port`/`Buda`/`Nagymaros` crowd tracks/borders and dark troop silhouettes + micro-diacritics suffer badly on laptop/Deck. |
| 3 | Border Combat Inspector (`1440×900`) | **4.5 / 10** | Great `River −1` math pills, ruined by a **P0 `March: HOLDS` lie** when East captures `Free Port`, `W`/`Y`/`YOU` soup, and spreadsheet tone. |
| 4 | Live Mid-Dispatch #3A (`1440×900`, `0.22×`) | **4.0 / 10** | Polygonal popcorn clouds, absurd mirrored smoke arcs, sonar rings over `Szolnok`, zero water reflection, and deserted bridges with `1/2 TRAINS`. |
| 5 | Turn 2 Post-Battle (`1440×900`) | **4.5 / 10** | Clean Turn 2 telegraph, completely **blind on Turn 1 combat results**, peanut-butter crater buried by target ring, and silent `8/8 Grain` overflow. |
| 6 | Deep Freeze (`1440×900`) | **5.0 / 10** | `SMS Maros` ice-lock idea rocks, dragged down by Martian-clay East, 3 clashing ice shaders, caution-tape boom, unlabeled `FORD OPEN`, and ghost `Spur.` ticker. |
| 7 | Deep Freeze Compact (`1280×720`) | **4.0 / 10** | All 5 bottom-row nameplates clip/straddle the white frame border, West snow melts into ice, crushed-black hills, and brutal 7" legibility. |
| 8 | Danube Gazette (`1440×900`) | **7.0 / 10** | Best-looking screen in the game (`9/10` visual craft), knocked hard by the `T3 (+3)` vs `T4 (+5)` swing bug, `10 of 16` threshold wording, and duplicate `0/5` lamp spam. |

**Average: `5.1 / 10` — Strong bones & real board-game charm, NOT Steam-ready. Verdict stays `HOLD`.**
