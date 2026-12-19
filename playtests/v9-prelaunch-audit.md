# Bread & Iron — Pre-Launch Audit (`v9-prelaunch-audit`)

> ## **VERDICT: `ACTION_REQUIRED`**
> **Zero P0 runtime, rules, or AI stability blockers.** Across **180 full headless matches** (30 seeds × 3 doctrines, mirror + vs. Kolar) and a fresh live Playwright walkthrough of **`champion-v8` (`4db5cc0`)** at `http://127.0.0.1:5191/`, the game logged **0 crashes, 0 illegal orders, 0 `NaN`/`Infinity`, 0 unclean terminations, 0 pageerrors, and 0 console/HTTP errors during cold-start and gameplay**.
>
> **Why `ACTION_REQUIRED`:** **3 material factual inaccuracies** were found in `marketing/EXEC_PITCH_AND_STEAM_KIT.md` (wrong Free Port trade good, wrong cut-pocket attrition claim, and inverted Baker's Dissent trigger), plus **1 real keyboard-focus UX bug** on live `champion-v8` (`Escape` fails to close the Province Inspector while focus sits on any `<button>`), plus minor P2 arithmetic/staleness/MIME items.

---

## Scope & Provenance Note

| Surface | State Tested | Notes |
| --- | --- | --- |
| Live server `http://127.0.0.1:5191/` | **Committed `champion-v8` (`4db5cc0`)** | Verified live bundle `assets/index-DTPqoppl.js` / `assets/index-DeLS85C6.css` (`dist/` built `09:08`). |
| Repo working tree | `4db5cc0` + uncommitted edits | Read-only inspection saw uncommitted diffs in `serve.js`, `src/main.js`, `src/styles.css`, `src/ui.js` (`+962/−8`), plus untracked `marketing/` and `public/video/`. |
| Headless stress & `npm test` | Current `src/rules.js`, `src/rival.js`, `src/config.js`, `src/layout.js` | Unchanged from `4db5cc0` (zero diff on those files). `npm test`: **44/44 pass** (`4,334 ms`). |
| Marketing & design docs | `marketing/EXEC_PITCH_AND_STEAM_KIT.md`, `marketing/STORYBOARD.md`, `marketing/cinema/MANIFEST.md`, `design/SIM_EXPERIMENTS.md`, `STUDIO.md` | Read-only line-by-line fact-check + `ffprobe` media verification. |

---

## Prioritized Findings (P0 / P1 / P2)

### P0 — Release Blockers
None.

### P1 — Must Fix Before Storefront / Publisher Send & `v9` Lock

| ID | Area | File & Line | Finding | Evidence / Repro |
| --- | --- | --- | --- | --- |
| **P1-1** | Marketing accuracy | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:25` | **False Free Port trade description ("trade grain for shells").** Free Port only trades **Grain ↔ Steel** (`2 Grain → 1 Steel` via `tradeGrain`, `1 Steel → 2 Grain` via `tradeSteel`). You cannot trade grain for shells at Free Port. | `src/config.js:72-78`, `src/rules.js:49-50`, `src/rival.js:591-592`. |
| **P1-2** | Marketing accuracy | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:25` | **False cut-pocket attrition claim ("isolated garrison losing strength until its line is reopened").** In the locked `baseline` / `champion-v8` rules, `winterCutAttrition` is `0`. Cut pockets lose income, reinforcement, fortification, and assault capability and suffer `−1` combat penalty — they do **not** lose regiments at dawn (attrition exists only in optional presets `brutal_winter` and `danube_spicy` during Deep Freeze). | `src/config.js:87`, `src/rules.js:728-736`, `design/SIM_EXPERIMENTS.md:14`. |
| **P1-3** | Marketing accuracy | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:27`, `:59` | **Inverted Baker's Dissent trigger.** Copy says *"if you won the map while starving the city"* / *"Win the war by territory while letting Buda go hungry... 'Count suppers. We won 7–6.'"* Actual code triggers Baker's Dissent only on an **armistice defeat** where West served **more** meals than East. (`marketing/STORYBOARD.md:30,43` describes this correctly.) | `src/ui.js:2759`: `const bakerDissent = st.victory === 'armistice' && winner === 'east' && wMeals > eMeals`. |
| **P1-4** | Live UX bug (`champion-v8`) | `src/main.js:2687`, `:2695`; `src/ui.js:4612-4629` | **`Escape` does not close the Province Inspector after clicking a province badge or inspector button.** Because `.pbadge` and order buttons are `<button>` elements, focus stays on a `<BUTTON>`, causing `src/main.js:2687` (`['INPUT','TEXTAREA','SELECT','BUTTON','A'].includes(tag)`) to return early before the `Escape` handler at `:2695`. `src/ui.js:4612-4629` handles `Escape` for trailer/help/restart/rival popovers only, not `selectedId`. Close `×` button (`[data-act="sel-clear"]`) works. | Live Playwright repro on `http://127.0.0.1:5191/`: click `[data-act="sel"][data-id="wCap"]` → press `Escape` → `selectedId` remains `"wCap"` and close button stays visible. |

### P2 — Minor Polish, Staleness & Hygiene

| ID | Area | File & Line | Finding |
| --- | --- | --- | --- |
| **P2-1** | Visual score math | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:102` (inherited from `STUDIO.md:43`) | Table states average **`8.94/10`** across 16 scores (`9.4, 9.2, 9.3, 9.0, 9.2, 8.9, 9.1, 9.1, 9.0, 8.6, 8.9, 8.7, 8.5, 8.5, 8.3, 8.2`). Actual arithmetic mean is `141.9 / 16 = 8.86875` (**`8.87/10`**). `14/16 >= 8.5` is exact. |
| **P2-2** | Stale asset status | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:119` | Describes `marketing/audio`, `marketing/cards`, `marketing/cinema`, and `marketing/gameplay` as *"empty sibling directories"*. All four are now populated (6 MP3s, 5 PNGs, 3 MP4s + `MANIFEST.md`, 5 MP4s), and `public/video/trailer.mp4` (`20.7 MB`) is present. |
| **P2-3** | Latency citation | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:94` | Cites `22.3 ms` average rival AI latency inside `tests/rival.test.js`, which only asserts `< 60 ms` without printing the exact value. Fresh local checks measured `15.87 ms` (`n=18`) and `14.18 / 14.35 ms` across 3,394 decisions; `16.05 ms` / `p95 19.59 ms` across `28,174` decisions is verified verbatim in `design/SIM_EXPERIMENTS.md:234`. |
| **P2-4** | Control range wording | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:98` | Reports `full_open` as `(+23.67 to +48.67 pp)`. Those are the 3 **pooled** row lifts (exact), whereas individual `full_open` bank/rival cells span `−12.00 pp` to `+84.00 pp` (`design/SIM_EXPERIMENTS.md:149-184`). Add the word "pooled". |
| **P2-5** | Live MIME header | Running `serve.js` (`4db5cc0`) | Live server on `:5191` serves all 11 `/sfx/*.mp3` and `/music/*.mp3` with `200 OK` and `Content-Type: application/octet-stream`. Uncommitted working tree already fixes this at `serve.js:24` (`'.mp3': 'audio/mpeg'`). |
| **P2-6** | Three.js warning | Live console (`champion-v8`) | Emits 2 warnings: `THREE.WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.` |
| **P2-7** | Direct `/favicon.ico` probe | Live `http://127.0.0.1:5191/favicon.ico` | Returns `404` if fetched directly. Harmless in normal browsers (inline SVG favicon prevents any console error during cold-start or gameplay). |
| **P2-8** | Double-click toggle UX | `src/ui.js` (`act-bread`) | Rapid 20 ms double-click on `Bread` toggles it ON then immediately OFF (`QUEUED · tap to take back`), resulting in `draftOrders: []`. Safe and non-crashing (no duplicate orders). |
| **P2-9** | Historical copy clarity | `marketing/EXEC_PITCH_AND_STEAM_KIT.md:33` | 1873 Buda/Pest merger is historically accurate. Minor clarity note: in-game opposing **capitals** are `Buda` (`wCap`) and `Szolnok` (`eCap`), while `Pest` (`eHub`) is East's central river hub. |
| **P2-10** | Small-sample mirror variance | Track 1 (`n = 30` seeds) | Kolar mirror went `22W–8E` on our 30 selected seeds vs. `157–0–143` (`52.33%`) release and `158–1–141` (`52.83%`) holdout over 300 seeds each in `design/SIM_EXPERIMENTS.md:49,58`. Not a balance regression — document as small-sample variance. |

---

## Track 1 — 30-Seed × 3-Doctrine Headless Node Stress Sweep

- **API used:** `rules.createEngine()` from `src/rules.js`, `createRival(engine)` and `DOCTRINES` (`adaptive`, `iron_chancellor`, `industrialist`) from `src/rival.js`.
- **30 distinct seeds:** `1887, 5000001, 5000004, 5000008, 5000032, 1888, 1889, 1890, 1891, 1892, 1900, 1914, 2026, 42917, 100001, 100002, 100003, 100004, 100005, 5000002, 5000003, 5000005, 5000016, 5000064, 5000100, 2900000, 1887000, 777777, 888888, 999999`.
- **Total matches run:** **180 full matches** (90 mirror + 90 `west=adaptive` vs. `east=doctrine`), wall time `49s`.
- **Latency gate:** `avg <= 60 ms` — **PASS** (`14.18 ms` / `14.35 ms`).

### Suite A: Mirror Matches (`doctrine vs. same doctrine`, 90 matches)

| Doctrine | Matches | W / E / Draw | Win Conditions (Cap / Terr / Arm) | Avg Turns | Crashes | Illegal | NaN/Inf | Unclean Term | AI Avg ms | AI p95 ms | AI Max ms |
| --- | ---: | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Marshal Kolar (`adaptive`) | 30 | `22 / 8 / 0` | `4 / 15 / 11` | `9.13` | `0` | `0` | `0` | `0` | `15.76` | `22.19` | `46.59` |
| Baron Eisenberg (`iron_chancellor`) | 30 | `14 / 16 / 0` | `9 / 4 / 17` | `9.17` | `0` | `0` | `0` | `0` | `12.61` | `17.97` | `21.94` |
| Director Novak (`industrialist`) | 30 | `16 / 13 / 1` | `0 / 5 / 25` | `9.80` | `0` | `0` | `0` | `0` | `13.96` | `20.03` | `29.17` |
| **Total (all 1,686 calls)** | **90** | **`52 / 37 / 1`** | **`13 / 24 / 53`** | **`9.37`** | **`0`** | **`0`** | **`0`** | **`0`** | **`14.18`** | **`20.32`** | **`68.72`** |

### Suite B: `west=adaptive` (Kolar) vs. `east=doctrine` (90 matches)

| East Doctrine | Matches | W / E / Draw | Win Conditions (Cap / Terr / Arm) | Avg Turns | Crashes | Illegal | NaN/Inf | Unclean Term | East AI Avg ms | East AI p95 ms | East AI Max ms |
| --- | ---: | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Marshal Kolar (`adaptive`) | 30 | `22 / 8 / 0` | `4 / 15 / 11` | `9.13` | `0` | `0` | `0` | `0` | `12.07` | `16.21` | `22.74` |
| Baron Eisenberg (`iron_chancellor`) | 30 | `22 / 8 / 0` | `2 / 4 / 24` | `9.70` | `0` | `0` | `0` | `0` | `13.75` | `17.45` | `25.16` |
| Director Novak (`industrialist`) | 30 | `8 / 22 / 0` | `1 / 4 / 25` | `9.63` | `0` | `0` | `0` | `0` | `16.97` | `21.67` | `39.31` |
| **Total (all 1,708 calls)** | **90** | **`52 / 38 / 0`** | **`7 / 23 / 60`** | **`9.49`** | **`0`** | **`0`** | **`0`** | **`0`** | **`14.35`** | **`20.31`** | **`40.88`** |

- **Turn range:** Mirror `7–10`, vs. Kolar `6–10`. Zero owned provinces dropped below `1` regiment. Zero anomalies recorded.
- **Note on `npm test`:** Verified `44/44` tests passing (`0` fail, `0` skipped, `4,334 ms`).

---

## Track 2 — Live Playwright Edge-Case Walkthrough (`http://127.0.0.1:5191/`)

Environment: Fresh headless Chromium 1223 context (`playwright-core`, Metal WebGL `--use-gl=angle --use-angle=metal`) against live **`champion-v8` (`4db5cc0`)**.

| Check | Result | Observed Evidence |
| --- | :---: | --- |
| Cold-start Title `1440×900` overflow | **PASS** | `dx: 0, dy: 0` (`1440×900`). |
| Cold-start Title `1280×720` overflow | **PASS** | `dx: 0, dy: 0` (`1280×720`). |
| In-game `1440×900` & `1280×720` overflow | **PASS** | `dx: 0, dy: 0` on both viewports. |
| Title cover & 3 rival portraits | **PASS** | `cover.jpg` (`1600×900`), `cmd-kolar.jpg`, `cmd-eisenberg.jpg`, `cmd-novak.jpg` (all `512×640`, loaded & complete). |
| Commander switching (all 3 rivals) | **PASS** | Exclusive `aria-checked="true"` on `iron_chancellor`, `industrialist`, and `adaptive`. |
| Title Help modal + `Escape` | **PASS** | Opened cleanly and closed on `Escape`. |
| Rapid double-click `START THE CRISIS` | **PASS** | Entered `screenMode: "playing"`, `turn: 1`, `winner: null`, `scars: 0` once. |
| `localStorage` mute toggle persistence | **PASS** | Key `bread-and-iron.muted` switched `absent → "true"`, persisted `"true"` across `page.reload()`, UI stayed `.ibtn.is-on`. |
| Province click & Inspector open / `×` close | **PASS** | Clicking `[data-act="sel"][data-id="wCap"]` opens inspector (`selectedId: "wCap"`); `[data-act="sel-clear"]` closes cleanly. |
| Inspector close via `Escape` after button click | **FAIL (P1-4)** | `selectedId` remained `"wCap"` (`xVis: true`) because `src/main.js:2687` ignores keydowns when focus is on `<BUTTON>` and `src/ui.js:4612-4629` omits `selectedId`. |
| Rapid double-click on `Bread` queue action | **PASS (toggle)** | First click queued `[{ type: "bread" }]`; second click toggled it off (`[]`, `QUEUED · tap to take back`). Zero crash or duplicate order (see **P2-8**). |
| Rival telegraph popover + `Escape` | **PASS** | `aria-expanded` flipped `"true" → "false"`. |
| Empty-turn `PASS` rapid double-click | **PASS** | Advanced cleanly `turn: 1 → 2` (not `3`), `draftOrders: []`, `scars: 1`, `resolving: false`. |
| Restart menu + `Escape` | **PASS** | `[data-act="restart-menu"]` popover opened and closed cleanly on `Escape`. |
| Reset: Replay same seed (`restart-same` dblclick) | **PASS** | Clean reset to `turn: 1`, `seed: 1887`, `scars: 0`, `draftOrders: []`, `winner: null`. |
| Reset: New seed (`restart-new`) | **PASS** | Clean reset to `turn: 1`, new `seed: 1904`, `scars: 0`, `draftOrders: []`, `winner: null`. |
| Full match → Gazette → `Title` → New Match | **PASS** | Reached Gazette (`turn: 5`, `east` `capital` win) → `g-title` returned to `screenMode: "title"` → Start began fresh `turn: 1`, `seed: 1904`, `scars: 0`, `draftOrders: []`. |
| Runtime console errors (cold-start + full match) | **PASS** | `0` console errors, `0` pageerrors, `0` failed HTTP requests (`18` requests total). |
| Console warnings | **WARN (P2-6)** | `2×` `THREE.WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.` |
| Direct asset probes (`/sfx/*`, `/music/*`, `/favicon.ico`) | **PASS / P2-5 / P2-7** | `11/11` MP3s returned `200 OK` (`Content-Type: application/octet-stream` on live `4db5cc0`; fixed to `audio/mpeg` in uncommitted `serve.js:24`). Direct `GET /favicon.ico` returned `404` (inline SVG favicon used in page). |

---

## Track 3 — Marketing Fact-Check (`EXEC_PITCH_AND_STEAM_KIT.md` & `STORYBOARD.md`)

### A. `marketing/EXEC_PITCH_AND_STEAM_KIT.md`

| Claim / Line | Stated Value | Verified Ground Truth | Status |
| --- | --- | --- | :---: |
| Steam short description length (`:17-19`) | `279 characters` (< 300 limit) | Python `len()` = **`279`** exact | **PASS** |
| Structural lock (`:5, :29, :79`) | 16 provinces, 24 routes, 10 turns, 11 to win, 3 goods, `lead_train` | `src/layout.js` (`16` provinces, `24` edges), `src/config.js` (`maxTurns: 10`, `territoryWin: 11`, `telegraph.mode: 'lead_train'`, Grain/Steel/Shells) | **PASS** |
| Free Port trade good (`:25`) | *"trade grain for shells"* | Only **Grain ↔ Steel** (`2 Grain → 1 Steel`, `1 Steel → 2 Grain`), `src/config.js:72-78`, `src/rules.js:49-50` | **FAIL (P1-1)** |
| Cut-pocket attrition (`:25`) | *"isolated garrison losing strength until its line is reopened"* | `winterCutAttrition: 0` in baseline (`src/config.js:87`, `src/rules.js:728`) — zero dawn strength loss in locked build | **FAIL (P1-2)** |
| Baker's Dissent trigger (`:27`, `:59`) | Territory win while starving Buda | `st.victory === 'armistice' && winner === 'east' && wMeals > eMeals` (`src/ui.js:2759`) — **armistice defeat** with more meals fed | **FAIL (P1-3)** |
| Historical 1873 merger (`:33`) | Buda & Pest merged in 1873; alternate 1887 divided-bank crisis | Historically accurate (Nov 17, 1873 merger); minor clarity note: capitals are `Buda`/`Szolnok` (`Pest` is East's hub) | **PASS (P2-9)** |
| Seed `#1887` Kolar opening (`:51`) | `Assault 3 → Free Port`, sealed `Bread` | Confirmed via `rival.plan(createGame(1887),'east','adaptive')`: `[assault eWorks→port 3, bread]` | **PASS** |
| Pass/requisition telegraph behavior (`:51`) | Alters visible vs. sealed slots | Confirmed in `src/rules.js:792-809` (`holds`, `first_order`, `sealedSlots`) | **PASS** |
| Opening Valley Sweep (`:69`) | `3.8` seconds | Confirmed `dur: 3.8` (`src/main.js:1171`) | **PASS** |
| Consequence plates (`:73`) | 5 exact titles | All 5 match `src/main.js:1535,1545,1555,1565,1575` verbatim | **PASS** |
| Railway semaphores (`:59`) | `25` live semaphores | Confirmed `src/rails.js:1699,1704,1883`: `2` Ford + `23` non-Ford = **`25`** | **PASS** |
| Automated test count (`:94`) | `44/44` passing | Verified `npm test` → `tests 44, pass 44, fail 0` | **PASS** |
| Lab latency (`:94`) | `16.05 ms` avg, `p95 19.59 ms`, `28,174` decisions | Matches `design/SIM_EXPERIMENTS.md:234` verbatim (`22.3 ms` test figure not printed by `tests/rival.test.js`, see **P2-3**) | **PASS (P2-3)** |
| `8,220`-game qualification numbers (`:96`) | `47.60%/50.13%` West core, `47.28%/47.11%` mirror, `47.67%/45.33%` Eisenberg, `38.53%` (184/394/922) & `39.60%` conquest, `1.20%` draws, `64.07%` pockets, `87.87%` morale flips, corridors `100/98.93/29.27/24.93%`, rote `40.00%/40.83%`, split `0/50`, `0/120` | Every single figure matches `design/SIM_EXPERIMENTS.md` lines `19-125` verbatim (`1500+1800+2700+1500+720 = 8,220`; `184+394 = 578 = 38.53%`) | **PASS** |
| Responder-stress `HOLD` honesty (`:98`) | Overall `HOLD`; `liveReply −37.00 pp` (`168→57`); `aware +12.33 pp` (`154→191`, 4/6 cells `−22` to `+50`); `guarded +14.00 pp` (`186→228`, 2/6 cells `+30/+28`); `full_open +23.67` to `+48.67 pp` | Matches `design/SIM_EXPERIMENTS.md:135-185` verbatim (clarify "pooled" for `full_open`, see **P2-4**) | **PASS (P2-4)** |
| Visual craft scorecard average (`:102`) | `8.94/10`, `14/16 >= 8.5/10` | Table mean is `141.9 / 16` = **`8.87/10`** (`14/16 >= 8.5` exact; inherited from `STUDIO.md:43`) | **FAIL (P2-1)** |
| W8.7b padlock specs (`:115`) | `PADLOCK_DROOP_Z -0.10`, `#f4c848`, `#0c1418`, `[0.17, 0.31]` | Confirmed in `src/land.js:2650,2666,2669,2676` | **PASS** |
| Live bundle hashes (`:90`) | `index-DTPqoppl.js` / `index-DeLS85C6.css` | Verified live on `http://127.0.0.1:5191/` | **PASS** |
| Sibling marketing directories (`:119`) | *"empty sibling directories"* | Stale: `audio/`, `cards/`, `cinema/`, `gameplay/`, and `public/video/trailer.mp4` are populated | **FAIL (P2-2)** |

### B. `marketing/STORYBOARD.md`

| Claim / Line | Stated Value | Verified Ground Truth | Status |
| --- | --- | --- | :---: |
| Timeline continuity (`:15-31`) | `00.00–60.00 s` across 17 segments | Exact sum, `0` gaps, `0` overlaps; cinema trims (`3.8s`, `5.2s`, `3.2s`, `3.0s`) all fit inside `10.03s` clips | **PASS** |
| VO word count & audio durations (`:35-43`) | `109` words; `vo.mp3` `57.60s`; takes `9.04 / 8.00 / 5.84 / 8.56 / 12.80 s` | Exact `109` words (`19+23+19+21+27`); `ffprobe` matches every duration to `0.01s` (`44.1 kHz mono MP3`) | **PASS** |
| Seed `1887` Eisenberg opening (`:20, :24, :26, :42`) | `assault eWorks→port 3`, sealed `Bread`; 3 reg = `4` attack power vs `4` → tie `−1 MEN` | Verified via `rules.preview` + `rival.plan(createGame(1887),'east','iron_chancellor')`: `A=4` vs `A=4`, `result: "repelled"`, `attackerLoss: 1` each | **PASS** |
| Logistics cut example (`:22`) | `Győr` → `Komárom`, `Gödöllő` → `Bánya` | Confirmed via `tests/rival.test.js:166-167` | **PASS** |
| Baker's Dissent quote (`:30, :43`) | Armistice defeat (`East 34–14`), baker counts meals `7–6` | Matches `src/ui.js:2759-2762` (`winner === 'east' && st.victory === 'armistice' && wMeals > eMeals`) | **PASS** |
| Music & SFX file durations (`:49-61`) | 9 SFX + 2 music cues (`theme-autumn` `35.75s` used, `theme-winter` `16.15s` used) | All 9 SFX match `ffprobe` to `0.01s`; `theme-autumn.mp3` = `36.30s` (`>= 35.75s`), `theme-winter.mp3` = `35.00s` (`>= 16.15s`) | **PASS** |
| Gameplay MP4 specs (`:71-75`) | Durations, frames (`30 fps`), exact byte sizes | All 5 MP4s match `ffprobe` and `ls -la` to the exact byte (`gp1` `5,550,687`, `gp2` `3,635,462`, `gp3` `4,680,064`, `gp4` `3,930,569`, `gp5` `879,272`, all `1920×1080 h264 30fps`) | **PASS** |

*(Also checked `marketing/cinema/MANIFEST.md`: all 3 MP4s present, exact byte counts match disk, `1920×1080`, `24 fps`, `h264`, `10.03s`.)*

---

## Reproduction Commands

```bash
# Unit & rival suite (44/44 pass)
cd . && npm test

# Verify live bundle & asset headers on champion-v8 (4db5cc0)
curl -s http://127.0.0.1:5191/ | grep -oE 'assets/[^"]+'
curl -sI http://127.0.0.1:5191/sfx/whistle.mp3
curl -sI http://127.0.0.1:5191/favicon.ico

# Verify Steam short description length (279 chars)
python3 -c 'print(len("Command two scarce trains across an 1887 Danube winter. Every locomotive hauling shells leaves Buda’s ovens colder and your front thinner. Read your rival’s telegraphed lead order, sever rail spines, race the harbor freeze, and survive ten turns from Autumn trade to Deep Freeze."))'

# Verify P1-1 / P1-2 / P1-3 directly in source
grep -nE "tradeGrain|tradeSteel|winterCutAttrition" src/config.js
sed -n '2759,2763p' src/ui.js
sed -n '2682,2704p' src/main.js
```

*Temporary scratch scripts (`/tmp/q1_stress.mjs`, `/tmp/q1_playwright.mjs`, `/tmp/q1_playwright2.mjs`) were deleted prior to handback. No source, config, marketing, design, or live-server state was modified.*
