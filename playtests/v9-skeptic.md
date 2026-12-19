# Bread & Iron — The Danube Crisis, 1887 (`champion-v9` / `40f3f5b`)
## Blind r/pcgaming First-5-Minutes Cold-Start Skeptic Playtest

> **VERDICT: `CONDITIONAL_GREENLIGHT`**
> **Would I refund this in 5 minutes or keep playing past midnight?**
> **I'd keep playing past midnight.** Zero chance I hit Refund. Within 60 seconds I was genuinely sweating a two-train choice between feeding Buda's freezing ovens and stopping Kolar's armored assault on Free Port—and when our two `Assault 3` trains slammed together at `4–4` with matching `-1 MAN` badges while East secretly slipped a `Bread` train into Szolnok, I was hooked. I'm holding back a pure launch-day `GREENLIGHT` only for a short list of unmistakable first-impression seams (asymmetric opening pan crop, a couple missing Help descriptions, a clipped `Fortify` card in the Buda inspector, and truncated multi-event Turn Recap text).

- **Tester role:** Fresh zero-context r/pcgaming Cold-Start Skeptic (no source code read, no `?skipOverture=1`).
- **Build & URL:** `champion-v9` (`40f3f5b`) at `http://127.0.0.1:5191/` (HTTP `200`; Tailscale HTTPS `https://entropicsky.github.io/bread-and-iron/` also HTTP `200`).
- **Browser:** Chromium `1223` (Metal ANGLE), `1440×900` full cold-start walkthrough + `1280×720` Title & How to Play spot check.
- **Played:** Cold Overture → Title → Watch Trailer → How to Play → Skip tests → Opening Sweep → Turn 1 (Inspectors, `Csepel → Assault 3 Free Port`, left Buda unfed) → Dispatch/Battle → Turn 1 Recap & Dusk Consequence Plate → Turn 2 → Turn 3.
- **Date:** 2026-12-19 (ET, pre-10:30 AM feature freeze).

---

## First-5-Minutes Friction & Delight Log

| Time | Beat | Hook (0–10) | Honest Cold-Start Reaction |
|---|---|---|---|
| **0.0–7.8s** | **Pre-Landing 1887 Danube Overture** | **6.5 / 10** | Crisp serif typography, **zero ghosting** on any card (`0.8s` *"TWO EMPIRES. ONE RIVER."* → `4.6s` *"WAR VS. WINTER / EVERY SHELL STEALS BREAD"* → `6.2s` *"BREAD & IRON / THE DANUBE CRISIS, 1887"* → Title settled by `7.8s`). Skips instantly on a second fresh visit: click **`273 ms`**, `Escape` **`313 ms`**, `Enter` **`329 ms`**, `Space` **`329 ms`**. **Friction:** The camera pan crops the right wooden board border off-screen while showing wide dark margin on the left, shadows muddy dark structures, square emissive glow spots sit awkwardly at building corners, and the northern rail track visibly dead-ends at open water/buffers with no bridge. |
| **7.8–20s** | **Title Screen** (`1440×900` & `1280×720`) | **8.5 / 10** | Lands the premise in **under 3 seconds**. Vintage-poster split layout gives smart breathing room to the locomotive/river diorama and clearly explains *"Every train of shells steals bread from Buda's ovens."* Three distinct rival doctrines (`Kolar`, `Eisenberg`, `Novak`) read crisply. At `1280×720`, everything fits with zero clipping (just slightly tight top/bottom margin). **Minor friction:** Up close the locomotive's red drive wheels/rods look slightly messy, wheat stalks barely compete visually with "Bread," and unselected rival cards share flat beige fills with slightly muddy micro-portraits. |
| **20–30s** | **Watch Trailer Modal** | **7.5 / 10** | Crisp `1920×1080` (`60s`, `readyState: 4`) inside a clean, on-theme modal with a clear close button and zero scrollbars. Plays smoothly once started (`currentTime: 0 → 2.21s`), closes cleanly on `Escape` (unmounts `<video>`). **Minor friction:** Opened in `paused: true` state at `0:00` (requires a manual click on the plain native browser play bar rather than auto-playing on open), plus a faintly thicker black band below the video frame. |
| **30–40s** | **How to Play Modal** (`1440×900` & `1280×720`) | **7.5 / 10** | The 3-bullet **War-Room Operations Summary** (*Supply line*, *Bread vs. iron*, *Sealed dispatch*) is genuinely punchy, clear, and sits prominently at the top—not boring at all. Newspaper-grid layout fits one screen with zero scrollbars and closes cleanly on `Escape`. **Friction:** High-contrast black cost pills pull the eye down past the summary into the dense `ORDERS` table, where **`Fortify` and `Works` omit descriptions** while every neighboring order has one. At `1280×720`, vertical headroom against viewport edges is very tight. |
| **40–48s** | **Opening Valley Sweep** (`START THE CRISIS`) | **7.0 / 10** | Clean transition straight onto the tabletop with crisp white territory badges and an immediate `AUTUMN 1887 • DANUBE VALLEY` beat card. **Friction:** Mid-pan framing repeats the left-margin / cropped-right-border asymmetry, and the northern river-bank buffer dead-end stands out again during the sweep. |
| **48–90s** | **Turn 1 Arrival & Dilemma Readability** | **8.5 / 10** | Core tension hits **instantly**: `0/2 TRAINS`, bottom prompt *"Two trains at dawn — hold Free Port, feed Buda's ovens, or leave the city dark for war"*, `If unfed → 2/5` lamp warning, Buda's cream `FEED · 2 Grain` on-map tag, and East's bold `KOLAR · ASSAULT 3 → FREE PORT ?` banner. Free Port's dashed brass halo pops cleanly against cream; Buda's softer gold glow blends slightly into olive ground. **Inspector & Escape:** Clicking `Buda` opens a sharp vintage-styled inspector (`Escape` closes cleanly: `34 → 24` buttons). Clicking `Free Port` directly opens the **East's lead train** popover clearly explaining the sealed `?` order without covering key map targets. **Minor friction:** Until you click the top banner, the `?` sealed order behind East's lead train looks visually muted compared to the big assault arrow. Also, clicking `Fortify` inside Buda's inspector is **clipped at the bottom edge with no visible scrollbar**, and `Reinforce` rows say `up to 2` without showing the 1-train cost. |
| **90–130s** | **Queueing Train 1 & Train-2 Beckon** | **8.0 / 10** | Clicking `Csepel → Assault 3 (2 Shells)` gives an awesome pre-battle forecast (`TIED · NEUTRAL` `W 4 · G 1 · E 4` vs. `March` `EAST TAKES` `W 2 · G 1 · E 4`) and a crisp yellow delta (`Shells 2/6 → 0`). **Train-2 beckon works well:** bottom slot explicitly changes to *"Last train · Bread gives Buda 4 lamps and 2 volunteers. Without it, 2 lamps and 1 volunteer."* **Minor friction:** Clicking another friendly province (`Buda`) while `Csepel` is selected opens `Reinforce: Csepel → Buda` rather than switching origin (smart shortcut once learned, surprising until you spot `Select as origin Buda`). Also, the muted brown Train-2 beckon is visually drowned out by the bright coral-orange `DISPATCH TRAINS` button, and queued Csepel→Free Port lacked a bold track arrow like East's red Soroksár arrow. |
| **130–160s** | **Dispatch, Battle Resolution & Recap** | **9.0 / 10** | **Highlight of the session.** Both trains roll in cleanly, East's sealed order flashes (`SEALED → BREAD · SZOLNOK`), and the Free Port collision erupts in crisp flames, billowing smoke, and shockwave rings. **Singular casualty text verified:** flanking dark-red badges read exact **`-1 MAN`** on both sides (zero `"1 MEN"` bug!), paired with `"TIED RACE · FREE PORT · GUARD HOLDS — West 4 · Guard 1 · East 4 · Tied at 4–4. Each side lost one. Two returned to each bank."` Followed by the killer dusk plate: **`COLD OVENS ALONG THE RIVER — Unfed families draw curtains — fewer recruits answer dawn.`** |
| **160–220s** | **Turn 2 → Turn 3 Follow-Through** | **8.5 / 10** | Immediately pulls you back in: East leads `1–0` Prestige off the sneaky sealed `Bread` at Szolnok, `Kolar · March 2 → Free Port` threatens again, Grain hits `8/8 MAX` with an actionable overflow tooltip (*"STORES FULL: +3 Grain wasted at dawn — burn in Buda's ovens or trade at Free Port"*), and skipping bread a second turn drops Buda to `1/5 lamps` (*"families queue in the dark (0 recruits)"*) while East takes Free Port and Nagymaros (`Land 6–8`). **Friction:** Single-line `TURN 2 RECAP` truncates multi-event turns (`East took Free Port (2–1) (+1 more) ...`), hiding details unless dismissed/expanded, and teal-green `MAX` on Grain reads positive rather than amber overflow warning. |

---

## Technical Hygiene Table

| Check | Result | Notes |
|---|---|---|
| Console errors | **0** | Clean across all 6 contexts (`main1440`, `skipTest`, `keySkipTest`, `spot1280x720`, Phase 2, Phase 2b). |
| Console warnings | **0** | Zero runtime warnings. |
| `PCFSoftShadowMap` warnings | **0** | None emitted. |
| Page errors (uncaught) | **0** | None emitted. |
| HTTP `>= 400` responses | **0** | All assets/video/API loads returned `< 400`. |
| Scroll / overflow `[X, Y]` | **`[0, 0]`** | Verified on every screen/state at `1440×900` and Title + Help at `1280×720`. |
| Watch Trailer `<video>` | **PASS (minor note)** | `http://127.0.0.1:5191/video/trailer.mp4`, `readyState: 4`, `1920×1080`, `60s`, `error: null`. Opens `paused: true` at `0:00`, plays cleanly once started (`0 → 2.21s`), removes element cleanly on `Escape`. |
| `Escape` key behavior | **PASS** | Closes Watch Trailer, How to Play, and Province Inspector (`Buda` verified: `34 → 24` buttons). Also skips Overture (`313 ms`). |
| Overture skip (click / keys) | **PASS** | Click `273 ms`, `Escape` `313 ms`, `Enter` `329 ms`, `Space` `329 ms`. |
| Singular casualty wording | **PASS** | Confirmed exact **`-1 MAN`** on both flanking badges during the `4–4` Free Port tie. |

---

## Top 3 Honest Frustrations / Missed Opportunities for V1.0

1. **Opening Pan Framing & Northern Bridge Seam (`01_overture_beat1`, `12_sweep_1s`):** During both the Pre-Landing Overture and the Opening Valley Sweep, the camera shows empty dark space past the left wooden border while cropping the right edge of the board and eastern depot off-screen. Under harsh directional shadows, a couple building corners show square emissive glow spots, and the northern rail line visibly terminates at open water/buffers with no bridge on either bank. Centering the pan, softening those square corner glows, and capping/bridging that northern seam would lift the very first screenshot buyers see on Steam/Reddit from *7/10 indie* to *9/10 handcrafted*.
2. **Small UI Clipping, Missing Help Copy & Recap Truncation:**
   - **Buda Inspector (`1440×900`):** `Fortify` at the bottom of `AT BUDA` is clipped with no visible scrollbar.
   - **How to Play (`1440×900` & `1280×720`):** **`Fortify`** and **`Works`** omit descriptions in the `ORDERS` column, and vertical margins at `1280×720` are razor-thin.
   - **Turn 2+ Recap Strip:** Cramming 4+ simultaneous events onto one line truncates key turns (`(+1 more)`) right when the player most wants to digest what East's sealed order just stole.
3. **Readability Hierarchy on Key First-Turn Signals:**
   - Give the **sealed `?` order** behind East's lead train a bolder visual cue on the board/banner before clicking, and give **queued West moves** (like `Csepel → Free Port`) a directional rail arrow matching East's crisp red Soroksár arrow.
   - Tone down the `DISPATCH TRAINS` orange slightly (or brighten the cream/amber `Train 2 · Bread...` beckon) while slots are still open, switch `Grain 8/8 MAX` from teal-green to amber warning when `+3` will be wasted, and decide whether **Watch Trailer** should autoplay (muted/unmuted) on modal open instead of stopping paused on frame `0:00`.
   - Polish note for Steam capsule quality: tighten the Title locomotive's drive-wheel/rod geometry and boost the wheat stalks so **"Bread"** visually fights **"Iron"** on the key art itself.

---

*Blind playtest completed strictly read-only on repo/code/servers; all `/tmp/v9_skeptic_*` scratch screenshots and scripts cleaned up after analysis.*
