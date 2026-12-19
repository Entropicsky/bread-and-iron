# v9 Snob Audit — Collector-Grade Tabletop Art & UX Craft

**Build:** `champion-v9` @ `40f3f5b` · **Live:** `http://127.0.0.1:5191/` · **Date:** 2026-12-19
**Reviewer posture:** blind, zero-context, read-only. Would this sit on a shelf as a $90 numbered boxed edition next to *Brass: Birmingham*, *Pax Pamir* and *Twilight Struggle*?

---

## Verdict: **CONDITIONAL_GREENLIGHT**

Ship `champion-v9` through the 10:30 AM ET freeze. Nothing is broken. No text is garbled, clipped or overflowing. Escape works on every surface I tested. The trailer plays from `video/trailer.mp4` with no fallback. The title rail aligns to the pixel at both widths.

The condition is honesty about the bar. As a *$90 collector object*, v9 is not there yet. Every reviewer pass lands at **~4.5–6.5 / 10 on the collector scale**. The 1887 woodblock fantasy is strongest in the printed plates (Gazette, showcase Plate I, header capsule). It weakens once the live 3D board and the web UI chrome appear. None of that blocks launch. All of it goes on the V1.0 polish list below, ranked by visual leverage.

> **Calibration note.** Gemini Helium was given a deliberately hostile "$90 collector art snob" prompt. It scores ~2–3 points below the v8 storefront manifest's neutral Steam art-director rubric (header 8.8 there vs 5.5 here). Read the scores as a *collector gap*, not a launch regression. The tells it repeats across 5+ frames are the ones that matter. Those are the only ones I promote below.

---

## Per-surface scorecard (collector scale, /10)

| Surface | Colour | Gray | Live check | Biggest single drag |
|---|:-:|:-:|---|---|
| **Title** 1440 / 1280 | 5.5 / 4.5 | — | ✅ `.t-reel` pair flush with CTA (1440: x 56→462, 198+10+198 = 406 = CTA width; 1280: 184+10+184, x 51→429). Brass inset ring (`inset 4.5px rgba(197,155,67,.75)`) + 2px ink foot renders cleanly. No horizontal overflow. | Offset drop-shadow on `BREAD & IRON` reads digital. Modern sans UI copy. Tiny `SELECTED` pill. Generic vector glyphs (shuffle / ? / film / replay). |
| **Overture Crest** | 4.0 | — | — | **Two bridge trusses poke above the plaque's top rule**, and rail lines run behind its sides (Z-order tell, confirmed). The subtitle is microscopic over-tracked sans. The wood rim is asymmetric (missing left, cropped top). Rows 0–90 px are pure letterbox (L = 8). |
| **Turn 1** 1440 | 4.5 | — | — | Board gutter is **left-biased: 58 px left vs 109 px right** (measured, Rec.709 scan). The `E KOLAR` faction ribbon straddles the top frame seam. |
| **Province Inspector** 1440 | 4.5 | — | ⚠️ Opens on canvas click. Escape hides it. **Focus drops to `<body>`** instead of returning to the map or the last focused control. | SaaS `− 3 +` stepper and square `×`. Neon cyan/salmon threat arrows. `KOLAR` pill collides with the top rim. Measured gutters 22 / 7 px: the panel crowds `KECSKEMÉT`. |
| **Mid-Dispatch** 1440 | 5.0 | — | — | Soft CGI explosion sprite and lamp halos. Tilted `-1 MAN` stickers. `E SEALED → BREAD · SZOLNOK` ribbon clips the top bezel. `SKIP ANIMATION` button reads mobile-game. |
| **Turn 2** 1440 | 4.5 | — | — | `COLD OVENS` modal buries Bánya's depot (label barely peeks). Red/white dashed tactical arrow and ring. Five stacked UI bars squeeze the map. |
| **Deep Freeze** 1440 / 1280 | 3.5 / 3.5 | 3.5 / 3.5 | Not reached live (turn 7 state). Judged from captures. | **Gray convergence confirmed.** Centre-board 6×4 luma grid: West columns 70–89 L, **East columns collapse to 36–55 L** with no internal separation. 32% of centre pixels sit in the 60–120 L mid-band, so the "8.4 felt convergence" is real. Komárom / Visegrád star-fort slabs flash white and steal hierarchy. `EAST · BREAD · SZOLNOK` ribbon overlaps the top bezel. Floating padlock on the Free Port river edge. `FEED · 2 Grain` chip covers track at Buda. |
| **Gazette** 1440 | 6.0 | — | — | Best in-game surface. Remaining tells: T10 `+3` sits *below* its dot while T4–T9 sit above. Widow line "*We won 7–6.*" Rounded CSS frame corners. Neo-brutalist hard shadows on `REMATCH / REPLAY / TITLE`. Microscopic `(over 6-prov baseline)`. |
| **Steam Storefront Pack** | 5.5–6.5 | — | — | **Header 920×430: 5.5.** Sans subtitle vs slab title; spindly `&`; airbrushed sun-bloom; mushy loco running gear. **Portrait 600×900: 5.5.** Orphaned frail `&` beside heavy `IRON`; stock-vector `1887` ticket badge; three unrelated divider grammars. **Hero 1920×620: 5.5.** **Smoke blows left from the loco but right from the factories** (instant AI tell); stone arches morph into truss; clipped right-edge smoke. **Showcase 1920×1080: 6.5.** Plate I masthead and engraving are genuinely printroom-grade; ant-size HUD micro-type in Plates II–III. |
| **Trailer CTA Card** (`card_5_cta.png`) | 4.0 | — | — | Weakest plate in the kit. Flat yellow `PLAY NOW` wireframe button and `STEAM COMING SOON` footer read browser splash. Hard offset shadow on the title. Uneven kerning (`E-A` tight, `B-R` loose, gap after `CRISIS,`). Emblem linework jagged vs crisp vector type. Clean mirrored corner filigree vs distressed wheat. Flat hex teal with no paper tooth. |
| **Watch Trailer theater** (live) | 4.0 | — | ✅ Opens as full-viewport `.trl` with `aria-modal` and focus on `.trl-x`. `readyState 4`, no error, no fallback. Escape closes and returns focus to `.t-reel`. | **Raw native browser `<video controls>`** (scrubber, kebab, `0:00 / 1:00`) breaks the brass-and-paper frame. Flat double gold hairlines with no corner ornament. Header has a small tracked sans beside a Didone `Official Trailer`, with dead right expanse. Modal edge cuts backdrop words mid-glyph (`BREAD & IR`). |
| **How to Play** (live) | 5.5 | — | ✅ `.help-card` 1020×731 at 1440, no overflow (`scrollHeight == clientHeight`). Escape closes. Fits at 1280. | *Fortify* and *Works* have no description line, which breaks the ledger rhythm. `cost · trains` floats inline. *Deep Freeze* wraps unevenly. Rounded gilt border with soft drop shadow reads CSS modal. Yellow web keycaps (`Tab / Enter / Space`). Utility glyphs (download = Requisition, refresh = Loop). |

**Composite collector score: ~5.0 / 10** (printed plates ~6, live board ~4.5). **Launch-readiness: green.**

---

## Top 3 collector-grade moments (these nail 1887 Vienna)

1. **The Danube Gazette.** The oxblood / Danube-teal / cream editorial grid, the sharp flavour copy and Baron Eisenberg's woodcut portrait are the closest the product gets to a *Pax Pamir* card. It is the screenshot people will share.
2. **Showcase Plate I masthead + locomotive engraving** (`showcase_board_1920x1080`). Independently called "true 1887 Viennese printroom grade". This is the house style to push everything else toward.
3. **The Danube S-curve faction split on the board.** Olive West, cream neutral islands, crimson East, with truss bridges and star forts as chokepoints. Every pass credits it for instant geographic read and real tabletop topology. The bones are collector-grade; the surface finish is not yet.

---

## V1.0 art polish list (non-blocking, ranked by visual leverage)

1. **Faction-ribbon / bezel collision (5 frames).** `E KOLAR`, `EAST · BREAD · SZOLNOK` and `E SEALED → …` all straddle the board's top frame rail on Turn 1, Inspector, Mid-Dispatch, and Deep Freeze 1440 / 1280. Drop the ribbon fully inside the frame, or seat it *on* the rail as an engraved cartouche. It is the most repeated tell in the audit.
2. **Deep Freeze East-half tonal collapse (gray 3.5).** East columns sit at 36–55 L with no internal steps. Lift East terrain ~+15 L in Deep Freeze only, or add a hatch / frost texture so the tiles separate in grayscale. Pull the Komárom / Visegrád fort slabs down ~30 L so they stop out-shouting tokens.
3. **Storefront AI tells.** Hero banner: match smoke direction (one wind) and repaint the arch → truss morph. Header and portrait: rebalance the `&` weight against the slab title, and swap the sans subtitle for a period serif or engraved small-caps. These are the first pixels a Steam buyer sees.
4. **Trailer CTA card rebuild.** Replace the `PLAY NOW` wireframe button with an engraved cartouche or wax-seal plate. Add paper tooth to the flat teal field. Re-kern the title and kill the hard offset shadow. Unify emblem distress with the filigree.
5. **Overture crest Z-order.** Mask or matte the bridge trusses and rails behind the plaque (or move the crest down ~20 px) so nothing pokes above its top rule. Fix the asymmetric wood rim.
6. **Trailer theater chrome.** Swap native `<video controls>` for a minimal custom bar (brass scrubber, ink play glyph), or hide controls until hover. Add corner ornaments to the gold double rule. Stop the modal edge from cutting backdrop words.
7. **Global UI type & chrome pass.** Introduce one period display face for headers, pills and buttons (keep the sans for dense numerics only). Retire the hard 2–3 px offset button shadows and rounded "SaaS pills" in favour of square, engraved-label chips. Swap generic utility glyphs for engraved icon plates.
8. **Inspector ergonomics.** On Escape, return focus to the map canvas or the last focused province control instead of `<body>`. Give the panel ≥ 24 px right gutter (currently 7 px) so it stops crowding `KECSKEMÉT`.
9. **Turn 1 board centring.** Gutters are 58 / 109 px while Turn 2 (72 / 72) and Deep Freeze (82 / 81) are centred. Match the T1 camera to them.
10. **Gazette micro-fixes.** Put the T10 `+3` label above its dot like T4–T9. Fix the "*We won 7–6.*" widow. Square the outer frame corners. Raise `(over 6-prov baseline)` and the chart ticks to ≥ 11 px.
11. **How to Play ledger.** Give *Fortify* and *Works* a one-line description each. Re-break *Deep Freeze*. Restyle the yellow keycaps as inked plate labels.
12. **Board surface (largest lift, longest lead).** Faceted low-poly hill blobs and untextured buildings are the root "Unity diorama" tell on every in-game frame. A woodcut normal / hatch shader on terrain plus a paper-grain overlay would move the live board from ~4.5 toward ~7. Plan it for V1.x, not this freeze.

---

## Method & receipts

- **Captures:** `/tmp/bi_v9_qa/q/{title_1440,title_1280,overture_crest,deepfreeze_1440,deepfreeze_1440_gray,deepfreeze_1280,deepfreeze_1280_gray}.jpg`, plus `/tmp/bi_v9_qa/{dispatch,gazette,turn1,turn2,inspector}_1440.png` converted to JPEG in `/tmp/v9_snob_q/`. All are 1440×900 or 1280×720 RGB.
- **Storefront:** `marketing/storefront/{header_capsule_920x430,portrait_capsule_600x900,hero_banner_1920x620,showcase_board_1920x1080}.jpg` and `marketing/cards/card_5_cta.png` (1920×1080 RGB). Dimensions verified with PIL.
- **Visual review:** 17 out-of-process `gemini-api analyze -m gemini-helium` calls (12 captures, 5 storefront / card plates, 4 live screenshots). No images were read in-process.
- **PIL measurements:** Rec.709 luma `0.2126R + 0.7152G + 0.0722B`; Deep Freeze 6×4 grid means; board gutter scans on the 35–65% row band; overture centre-column row means.
- **Live Playwright** (Chrome for Testing 1223, `--use-angle=metal`, `?skipOverture=1`):
  - Title `.t-reel` rects: 1440 `[56,804,198,28]` and `[264,804,198,28]`, CTA `[56,682,406,51]`; 1280 `[51,672,184,26]` and `[245,672,184,26]`. No horizontal overflow.
  - Trailer: `.trl` full-viewport, focus `.trl-x`, `video/trailer.mp4` `readyState 4`, `error null`. Escape closes and focus returns to `.t-reel`.
  - How to Play: `.help-card` `[210,84,1020,731]`, no overflow. Escape closes.
  - Inspector: opened via canvas click on T1. Escape gives `hidden: true`, but focus lands on `BODY`.
  - `pageerror`: none at 1440.
- **Not covered live:** the Deep Freeze state (turn 7). It was judged from the fresh v9 captures only.
- **Read-only:** no code, docs or assets touched. No commits or pushes. Scratch `/tmp/v9_snob_q/` removed on handback.
