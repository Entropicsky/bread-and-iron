# Bread & Iron — Playtester A (`r/pcgaming` Impatient Skeptic) Roast (Champion v2)

## 1. Verdict: **HOLD**

Cute diorama for a 3-second Steam Next Fest GIF. As a game you actually ask a stranger to play cold, it locks 4 of 7 cards on Turn 1, lies to you about basic rules in three different places, locks the frozen ford on Turn 7 while screaming `ICE OPEN` right above it, and slaps a Python f-string newspaper over a lopsided win. Refunded at 3:42.

---

## 2. First 10 Seconds & 30 Seconds (cold laptop, 1280×720)

**Title (10s):** Clean layout, zero pop-ups, decent woodcut vibe — immediately triggers my "AI propaganda poster masking a thin browser wrapper" reflex. No Settings, no How to Play, no difficulty badges, and zero gameplay screenshot so I have no idea if this is a deckbuilder, hex tactics, or cookie clicker. Vague commander copy ("counters your pivot" / "builds works and loops") means I just hit `PLAY THE DANUBE` with the default guy selected.

**Turn 1 Empty / Rematch (10–30s):** Everything technically fits in 1280×720 without scrolling, which clears the floor of PC UI design by two millimeters. Then my eyes hit the board and bounce off five walls:
- **What do I own?** Top bar says `WEST` is teal/blue (`5` Grain, `1` Steel, `1` Shell, `0 /6` bowl, `0` ★) and `EAST` is red (`2` Grain, `3` Steel, `1` Shell). Cool — *then* the map gives **both** sides red roofs, red smokestacks, and gold-domed cities. My side gets `CITY · BREAD`, `DEPOT · LOOP`, and `MILL · WORKS`; the rival gets `RIVAL CITY` and three mute unlabeled buildings; my own top-left farm/silo is also unlabeled. I only know the West buildings are mine because they got labels.
- **What does the rival want?** `MARSHAL KOLAR` floats right over the river gorge with zero `ENEMY` ring or faction tag saying *"Concentrate shells on the bridge."* (or on Rematch: *"Feed the foundry for the long campaign."* — on an 8-turn skirmish, with no building labeled "foundry"). Is he the enemy boss telegraphing Turn 1, or my coach? Also why does the red guy start with **triple** my Steel (`3` vs `1`) while 4 of my 7 cards are dead?
- **What do I give up?** I can't even tell what I'm giving up on cards `3`–`6` because red lock pills (`BUILD SPUR`, `NEED 2 STEEL`, `NEED 3 STEEL`, `NEED 2 STEEL`) **erase their effect lines completely**. No idea what a `LOOP` or `WORKS` even does until I guess or open `?`. On Turn 1 Loaded, queuing `TRADE` + `LOOP` flips my top bar to `3 [-2]` Grain and `0 [-1]` Steel — reading like I went into `-1` Steel debt with `0` in the bank.
- **What looks clickable and breaks/confuses?**
  - `AUTUMN HARVEST` glows like a primary button; the giant ornate brass compass rose screams "click me to recenter/rotate"; `BUILD SPUR` on card `3 FORD` uses the **exact same solid red pill** as `NEED 2 STEEL` shortage locks.
  - `DISPATCH TRAINS` stays bright warm terracotta even at `0/2` or `0/3` loaded on Turn 4, with no visual disabled cue besides tiny `0/2 LOADED` text.
  - Steam locomotives are already parked on the track heading to `PORT · TRADE` when `0/2 LOADED`, and the East bridgehead / West junction pile engines, flags, and oversized soldiers into a muddy dogpile.

---

## 3. Shortest Honest Reason to Uninstall

> **"It's a gorgeous little toy train board that actively lies to you about its own rules — hiding what 4 of your 7 Turn 1 cards do behind identical red lock pills, showing `0 [-1]` Steel when you queue a trade, and hard-locking the frozen ford with `BUILD SPUR` on Turn 7 while the map literally screams `ICE OPEN` directly above Marshal Kolar telling you to cross it."**

---

## 4. Top 5 Concrete UX / Hook Kills

1. **Deep Freeze contradicts itself and locks a legal move (`Turn 7 Deep Freeze`, 1440×900)**
   - *Exact defect:* Map pin reads `SPUR · 2 STEEL` + `ICE OPEN`, and Marshal Kolar says *"Drive the guns across the ford."* Meanwhile card `3 FORD` is locked by a red `BUILD SPUR` pill and card `4 SPUR` says `NEED 2 STEEL`. In code, `src/ui.js:613` checks `!(st.west.spur || st.east.spur || draft.includes('spur'))` — it **omits `sn.fordFrozen`** (contradicting `src/rules.js:107` and `src/main.js:21`) *and* wrongly checks `st.east.spur` even though each side needs its own spur. Worse, `src/ui.js:764` only shows `ICE OPEN` on card `3` when `s.ok` is true, and card `4 SPUR` isn't blocked when `sn.fordFrozen` is true (per `src/rules.js:64`).
   - *Exact minimal fix:* In `src/ui.js:613`, replace with `else if (o.id === 'ford' && !sn.fordFrozen && !(st.west.spur || draft.includes('spur')))`. Add `else if (o.id === 'spur' && sn.fordFrozen) { reason = 'Ford is frozen open — no spur needed.'; badge = 'ICE OPEN'; }`.

2. **Resource math looks broken when trains are queued (`Turn 1 Loaded`, 1440×900)**
   - *Exact defect:* Queuing `TRADE` (`-2G, +1S`) + `LOOP` (`-2S`) renders the West top bar as Grain `3` `[-2]` and Steel `0` `[-1]` because `src/ui.js:638-643` renders the **post-spend** `val` beside the delta `d`. It looks like negative debt or mismatched pre/post math. Also, card `6 LOOP` hides `SLOTS FULL` when queued while `7 TRADE` (also queued `×1`) displays `SLOTS FULL` (`src/ui.js:607`, `763`).
   - *Exact minimal fix:* Render `base` (`5`, `1`) with the delta pill (`-2`, `-1`) and optional `→ 3` / `→ 0` on hover, OR replace the delta pill with `→ 3` / `→ 0` directly (`5→3`, `1→0`). Unify queued-card badges so both `LOOP` and `TRADE` show `QUEUED` (or keep their effect text) instead of mixing `SLOTS FULL` with `3rd train slot`.

3. **UI tooltips, cards, and Help Card literally lie about `rules.js` (`Turn 1`, `Turn 4 First Frost`, `Turn 7 Deep Freeze`)**
   - *Exact defect:* Four separate rule lies between `src/ui.js` and `src/rules.js`:
     - `WORKS`: `src/ui.js:27` and `helpHtml` (`:1097`) promise `+1 Steel / round`, whereas `src/rules.js:226-229` **smelts 1 Steel into 1 Shell** (`-1S, +1Sh`). (`src/main.js:673` got it right, then `pinModel` at `src/ui.js:890` threw it away!)
     - Income & Caps: `src/ui.js:18` & `:1098` say Shells cap at `5` (`src/rules.js:3` is `6`); `src/ui.js:640` says Grain income is `+2` (`src/rules.js:220` is West `+3`, East `+1`).
     - Hunger & Winter stakes: `src/ui.js:650` computes penalty as `Math.floor(n / th)` (claims `-3 ★` at 6 Hunger in Frost/Freeze, `src/rules.js:200` caps at `-2 ★`); card `1 BREAD` (`src/ui.js:23`) stays stuck on `+1 ★ · −2 Hunger` even under `×2 WINTER STAKES` (`src/rules.js:18`).
     - `SPUR` tooltip (`src/ui.js:26`) says it opens the ford "for both sides" (false per `src/rules.js:63`).
   - *Exact minimal fix:* Export `INCOME` and `hungerPenalty()` from `src/rules.js` and derive card `fx`, `CAPS`, `helpHtml()`, and `pinModel` directly from `rules.js` + `seasonInfo` — zero hardcoded strings.

4. **Unreadable shorthand, erased effects, and ambiguous rival identity (`Turn 1 Empty`, `Turn 1 Rematch` 1280×720, `Turn 4`)**
   - *Exact defect:* Cards `3`–`6` replace their effect line (`fx`) with red pills (`BUILD SPUR`, `NEED 2 STEEL`, etc.) so new players literally cannot see what they're saving for. `2G→1S` (`PORT • TRADE` + card `7`) uses `S` when **both Steel and Shell** start with `S`, while `+1 Sh` / `+1 SH` drifts in casing across the top bar, map pin, and card `5`. Marshal Kolar's banner lacks any `RIVAL INTENT` label or East-red border, and his Turn 1/7 advice doesn't tie to a visible move indicator on East's side of the map. On 1280×720, card italic footer lines shrink to squint-tier text.
   - *Exact minimal fix:* Keep a compact effect line visible even when locked (put the lock chip *below* or as a corner tag), replace `G`/`S`/`Sh` text codes with crisp inline icons (`2[grain]→1[steel]`) or `St`, label the Kolar bar `EAST RIVAL · LEAD ORDER` with a red left border, and drop the `italic` serif from card sub-copy in favor of crisp 11–12px sans.

5. **Gazette wastes a third of 1280×720, drops the seed & rival name, and reads like an f-string (`Gazette`, 1280×720)**
   - *Exact defect:* Left column goes dead blank below the off-baseline `18 — 9` scoreline. Story reads *"The West closed round 8 ahead 18–9, ahead for good from round 3. Round 3 was the turning point..."* (`src/ui.js:234`). Never names the defeated rival (`Marshal Kolar` etc.) anywhere in the headline or prose. Caption says *"The Danube signal box stays lit after the final vote."* (`src/ui.js:1017`) over an illustration with no signal box. `BIGGEST MARGIN` repeats the exact row already highlighted directly above it in the box score, while **`Replay This Seed` has no seed number printed anywhere on the broadsheet**.
   - *Exact minimal fix:* Print `Seed ${st.seed}` in the masthead (replacing `Price: one kreuzer`), inject `persona(doctrine).name` into the headline/story, remove the duplicate `ahead`, move the rival portrait + short closing quote or match-key-facts card into the empty left crater, vertically center the score `–`, and fix the caption to match the actual art.

*(Bonus visual papercuts worth mentioning before I close the tab: `FIRST FROST` on Turn 4 looks like a pale CSS border vignette with zero snow on trees/roofs; Turn 7 shows an East ghost locomotive chugging across bare trackless snow; 4–5 stray grey dashes float below the map bezel above the card tray on Turns 1/4/7; and `ROUND 3 DISPATCH` sits bolted over the bottom-right with no dismiss button.)*

---

## 5. The ONE Thing to Cut

**Cut the duplicate `MARSHAL KOLAR` / red-`?` mystery phrasing and redundant status chrome — specifically, strip the persistent `alerts` pill duplication (`FIRST FROST` / `DEEP FREEZE` repeated directly beneath the exact same top-bar pill) AND stop keeping completed `✓ BUILT` cards (`5 WORKS`, `6 LOOP`) full-width in the active ticket row once built.**

If forced to pick **one single element**: **cut the `src/ui.js` pin/card copy layer's hardcoded lock/badge override (`BUILD SPUR` replacing `FORD`'s effect, `NEED X STEEL` duplicating the cost pill above it, and `AUTUMN/FROST/FREEZE` repeating in two stacked pills).** On Turn 7, 5 of 7 huge cards in your face are unplayable bricks while two stacked banners shout `DEEP FREEZE`. Shrink/dim built upgrades into small stamped tokens next to your resource strip so the active tray only fights for attention with moves you can actually make.

---

## 6. Evidence Boundary

- **Inspected out-of-process via `gemini-api analyze -m gemini-helium` (no raw PNGs read directly):**
  - Title (1440×900): `browser-screenshot-localhost-mxu06t9n-70705896.png`
  - Turn 1 Empty (1440×900): `browser-screenshot-localhost-mxu0784z-a242b921.png`
  - Turn 1 Loaded (1440×900): `browser-screenshot-localhost-mxu07uky-7719d31d.png`
  - Turn 4 First Frost (1440×900): `browser-screenshot-localhost-mxu083c4-b8750aff.png`
  - Turn 7 Deep Freeze (1440×900): `browser-screenshot-localhost-mxu08izu-5b6b5e96.png`
  - Gazette (1280×720): `browser-screenshot-localhost-mxu09e7w-83b97339.png`
  - Turn 1 Rematch (1280×720): `browser-screenshot-localhost-mxu09kmb-2bdb0465.png`
- **Inspected in source to trace root causes:** `RULES.md`, `src/rules.js`, `src/ui.js`, `src/main.js`, and `grep` on `src/rival.js` (`seed`).
- **Not tested live:** Did not click through the live app, test audio/music, hover tooltips, camera pan/zoom, drag behavior, or animation timing. Hover tooltips (`data-tip` / `title`) exist in `src/ui.js` (some with wrong math, noted above), so the screenshot critique reflects what a cold player sees **without** hunting for hover text.
