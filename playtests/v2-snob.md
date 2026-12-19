# Champion v2 — Playtester C (Board-Game & Art Snob)

> Brutal Reddit Roast Guild. I judge this the way I judge *Brass: Birmingham*, *Pax Pamir* and *Twilight Struggle*:
> museum-grade craft, iconography you can read across a table, and a box that tells the truth about the board.

## 1. Verdict: **HOLD**

The game loop and the Gazette are real. The art direction is not finished. On the cover we were promised a
woodblock-print Secession poster; on the board we get a low-poly Unity diorama in a walnut frame. Worse, in Deep
Freeze the UI breaks its own rules: the ford **ticket is locked behind "BUILD SPUR"** while the map says
**ICE OPEN** and Marshal Kolar orders *"Drive the guns across the ford."* A collector loses trust in a game
that contradicts itself on the one turn that matters most. Visual Craft today: **6.8/10, and I agree with that score.**

## 2. Three-Second Tabletop Readability Audit

| Question (3-sec glance) | Autumn colour | Autumn grey | Deep Freeze colour | Deep Freeze grey |
|---|---|---|---|---|
| West vs East pieces | Weak (HUD only) | **Fail** | Weak | **Fail** |
| Cargo type on a wagon | Grain ≈ "beige buns"; steel/shells invisible | **Fail** (dark blobs) | **Fail** | **Fail** |
| Idle vs moving engine | Only if steam is puffing | **Fail** | **Fail** | **Fail** |
| Bridge reads as a crossing | Yes | **Fail** (black truss on black water) | Yes | Partial |
| Ford reads at all | Barely (pebbles + dashes) | **Fail** | Via label only | Via label only |
| Frozen Port vs frozen Ford | n/a | n/a | **Identical ice** | **Identical ice** |

**Root causes I measured, not guessed:**
- **Faction colours share the same luminance.** West teal `#1a6e70` has relative luminance **Y = 0.125**; East
  vermilion `#b64126` has **Y = 0.139** (`src/minis.js:4`). In grayscale, or for a deuteranope, they are the
  same colour. Gemini on the grey Turn 1 and Turn 7 captures: *"only left/right position and text labels distinguish them."*
- **Both sides use the same buildings.** `wCity` and `eCity` share the same cream walls, red roofs and gold
  domes. Faction identity sits on a 0.28×0.17 banner and a 0.33×0.04 roof-trim strip (`minis.js:50,165,230`).
  At 1440 px with the default camera, that strip is about two pixels tall.
- **Cargo colours blend into the season.** Steel cargo `#aab7bb` (Y = 0.46) sits on frost sage `#c5cfc9`
  (Y = 0.61) and snow `#dce6ea` (Y = 0.78), so steel disappears in winter. Grain cargo is round wheat-coloured
  spheres (`minis.js:352`), which read as bread rolls rather than sacks. Shells have **vermilion caps**
  (`minis.js:363`), which is East's faction colour, so a West shell train looks like it carries an East marker.
- **Idle engines barely differ from moving ones.** The furnace glow is 0.68 idle vs 0.94 active
  (`rails.js:1932`), a 28 % change on a tiny emissive. No ring, no lowered flag, no chock.
- **Frozen Port and frozen Ford use the same ice but mean opposite things.** Both are built with
  `buildCrackedIceSlab` using the same material (`land.js:1277–1394`). A frozen ford **opens** a crossing; a
  frozen port **closes** trade. Same look, opposite meaning: that is an iconography failure, not just a style note.
- **First Frost (Turn 4) doesn't look like winter.** Season `t = 3/7 ≈ 0.43`, but the turf, pines and open blue
  river read as late spring in colour. The only winter cue is the HUD.

## 3. Cover → Portraits → 3D Board → Gazette: Cohesion and AI-Slop Tells

**The promise.** The cover and title are a five-ink block print: cream stock, petrol ink, vermilion sun and
wheat ochre. Bold and flat. The portraits (`cmd-*.jpg`) keep that promise well, since they were style-referenced
to the cover. **The board breaks it.** It is smooth PBR plastic with faceted low-poly peaks. Two languages, one
box: it looks like a print-and-play poster wrapped around a mobile tech demo.

Props I'd circle in red marker:
1. **Faceted low-poly alpine peaks** (`land.js:1555 buildAlpinePeaks`, ridged fbm). They are the loudest
   "asset pack" tell on screen and fit neither a carved-wood diorama nor a block print.
2. **The flat compass rose** (`land.js:2393 buildCompassRose`): metalness 0.82 brass, sitting flush on the
   terrain like a sticker. In winter it reads as a decal on slush.
3. **Wheat "thumbprints"** (`land.js:1855 buildWheatFields`). In autumn they're stretched beige ovals; in winter
   the frost hues (`#e0ddd2` etc.) turn them into "ribbed grey blobs" that read as rubble, not fallow fields.
4. **Floating white pill labels** (`ui.js` `pinHtml`/`layoutPins`). They are modern SaaS chips over a 19th-century
   board, and in grayscale they merge with factory smoke puffs.
5. **The engine pile-up at `DEPOT • LOOP`** (`rails.js` staging around `:2049`). Two West engines clip diagonally
   into each other and the soldier pegs.
6. **Engines running on bare snow in Deep Freeze.** See §4: this is a causal bug, not just slop.
7. **The cover's own AI tells**, which carry onto the title screen: mechanically impossible valve gear and a
   phantom third driving wheel, wheat stalks growing out of the viaduct arches, a headlight beam crossing a
   back-lit sun, and doubled background bridges.
8. **The Gazette plate (`press.jpg`).** The caption promises a *signal box*; the art shows a woman outdoors
   with a lantern, power lines tangled into bridge trusses, and a marching crowd melting into mush.
9. **Title chrome.** Sterile HTML radio circles, a dashed CSS button, and a `Seed 1887 · change` hyperlink
   underline. Letterpress doesn't have hover states.

What works: the Gazette layout (masthead, box score, chart), the HUD iconography on the tickets, and the
triptych of commander portraits. These are the house style. **Make the board match them, not the other way round.**

## 4. Causal Honesty Audit

| Thread | Rule | What the screen shows | Verdict |
|---|---|---|---|
| **Ford in Deep Freeze** | `rules.js:63` allows `ford` when `fordFrozen`; `:108` *rejects* `spur` ("no spur needed") | Ticket `3 FORD` shows **BUILD SPUR** and is aria-disabled; ticket `4 SPUR` shows **NEED 2 STEEL**; map pin heads **"SPUR • 2 STEEL / ICE OPEN"** | **LIE.** `ui.js:610` checks only for a spur and never `sn.fordFrozen`; `ui.js:900` keeps the SPUR face when the ice is open. The commander's advice is impossible to follow from the tickets. |
| **Unrailed winter trains** | Ford route legal on ice without a spur | The spur `builtGroup` stays hidden and only survey stakes show (`rails.js:1562,1755`); `rails.js` has **no season input at all** | **LIE.** An engine drives across bare snow. Draw an ice road with timber sleepers on the ice when `fordFrozen`. |
| **Furnace glow** | Works smelt shells | `main.js:236–237`: **unbuilt** mill glow = **0.45**, built-but-cold = **0.25**, smelting = 1.0 | **Backwards.** A mill that doesn't exist yet glows hotter than a cold, built Works. |
| **Bakery lights** | Lit = 0.95 − 0.16×hunger | Driven correctly (`main.js:745–749`, `minis.js:107`), but 0.105-wide window boxes don't show at board scale; Gemini saw "zero bakery lights" at Turn 7 | **Honest but invisible.** The best emotional signal in the game never reaches the eye. |
| **Grain / steel / shells** | Ticket costs match the HUD | Consistent across Turn 1 → 7. HUD icons are crisp; wagon cargo is not (§2) | OK in the HUD, mute on the board |
| **Gazette reconciliation** | Box score adds up | Bread 9 + Bridge 9 = **18**; 8 + 1 = **9**; biggest margin +8; turning point R3 matches Turn 4's "WEST +2" | **Reconciles.** But **Ford held 0/0** after two open-ice rounds is very likely a *symptom* of the locked ford ticket above. |
| **Gazette copy** | — | *"The Danube signal box stays lit after the final vote."* (`ui.js:1017`) | **Absurd.** There is no vote in this game. Tie the caption to the decisive event ("…after the bridge held"). |

## 5. Top 5 Upgrades for Champion v3 (6.8 → 9.0, Steam-capsule quality)

1. **Pick one art language: "inked diorama".** Swap PBR plastic for a toon/posterised ramp of three or four
   flat tones per material, plus an ink outline pass (inverted-hull or a Sobel post-pass in petrol `#162e32`)
   and a paper-grain overlay. Replace the faceted peaks with layered cut-paper ridge silhouettes. This single
   change makes the cover, portraits, board and Gazette read as one product. *(Biggest lift: ~+1.0.)*
2. **Make factions readable in grayscale, by shape and by value.** Lift West to a pale tone (e.g. verdigris
   `#7fb3a8`, Y ≈ 0.40) against a dark East (vermilion or oxblood, Y ≈ 0.10–0.14). Give the sides different
   silhouettes: an onion dome vs a clock tower, a West stepped gable vs an East mansard. Paint the tender and
   cab roof fully in faction colour, not a 4 cm strip. Pass test: grey screenshot, 3 seconds, 100 % correct.
3. **Cargo you can name from across the table.** Grain as stitched burlap sacks with a wheat stencil. Steel as
   dark-blued ingots (`#4a5a66`), never snow-grey. Shells as brass casings with **ink-black** caps, freeing
   vermilion for East only. Add a small floating cargo glyph token above each loaded wagon, matching the ticket icons.
4. **Make frost mean something visible.** The frozen ford is an **ice road**: rutted, with sleepers laid on the
   ice and the spur rails drawn whenever `fordFrozen`. The frozen port is **locked**: an iced-in barge, a
   chained crane and a red padlock pin. Give `rails.js` a `setSeason`/`setFordIce` hook. First Frost needs real
   rime on the turf and roofs, and a skim-ice river edge.
5. **Living lights as the emotional readout.** Scale the window panes ×2 with a bloom threshold and a pool of
   warm light on the snow per fed city. Hungry cities go dark window by window. Fix the furnace mapping
   (`unbuilt 0 / cold 0.2 / smelting 1.0`) and add an ember spill. Idle engines get a cold, grey stack and a
   lowered faction pennant; active engines get a steam plume and a lit headlamp.

Also do now, though not ranked because it's a bug rather than an upgrade: **fix `ui.js:610` and `:900` for
`fordFrozen`**, and rewrite the SPUR ticket's frozen-season reason to "Ice open — no spur needed".

## 6. The ONE Thing to Cut

**The faceted low-poly alpine peaks.** They're the loudest asset-pack signature on every frame, they wash into
"white mush" in Deep Freeze grayscale, and they add no gameplay. Replace them with two or three flat, inked,
cut-paper ridge layers on the back edge of the frame, or cut them outright. (Runner-up: the bright-metal compass rose.)

## Evidence Boundary

- **Seen:** the cover JPG plus seven real v2 captures (Title, T1 empty and loaded, T4, T7, Gazette at 1440 and 1280).
  Each was inspected with `gemini-api analyze -m gemini-helium`; Turn 1 and Turn 7 were also checked as PIL
  grayscale conversions (temp files cleaned up). Code read: `land.js`, `minis.js`, `rails.js`, `ui.js`,
  `main.js`, `rules.js` and `MEDIA_MANIFEST.md`. Luminance values were computed from the hex codes in source.
- **Not seen:** I did **not** listen to the music beds or SFX, and I did **not** watch motion live (steam,
  river scroll, train animation, the season blend over time). Audio and motion verdicts are out of scope here.
- **Model caveat:** Helium reads small details imperfectly. Every claim above that it raised was checked against
  source before I kept it. The "zero bakery lights" claim is visual only; code shows the lights *are* driven.
- 1280×720 Gazette: no clipping or overflow; empty space below the final-score block.
