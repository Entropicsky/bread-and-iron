# Bread & Iron · The Danube Crisis, 1887

## Wave 5 creative mandate · Saturday, December 19, 2026 · All times ET

**HOLD for ship. Keep champion-v4 (`ef38503`) playable. Lock the board and the rules at 05:30.**

I want the player to hear the guns at Free Port, look back at Buda and wish the last train were still in the yard.

The new bend earns its place. The river pulls the eye to a real fight. Kolar names a target, the two columns converge and the inspector explains exactly why three men with guns still fail. The Gazette finally looks worth keeping. Throwing away this map would throw away the best decision in the game.

**The dilemma works in the rules. It only half lands in the first minute.** The glowing attack gets the stage. Buda gets a price tag. The opening question disappears on selection, just when the player needs it. The early battle still reads as two matching balls above factories. Next morning the new target ring wins the eye again. I want evidence of the previous night's fight before the next order asks for attention.

Evidence boundary · I inspected all eight supplied v4 stills through Gemini Helium, read the live source and replayed the three openings directly in the engine. Only the two resting Turn 1 frames include the strip repair. Preserve the repaired layout and retest the other six. The 0.22× still shows launch, not proof of peak impact. Grayscale scores and the 3,900-game run come from [STUDIO](../STUDIO.md) and [the lab report](SIM_EXPERIMENTS.md). No new motion, listening, human-play or full-sweep result is claimed here. This ruling stands independently of the concurrent reviews.

## 1 · The 05:30 decision

**Lock the [Danube Bend](DANUBE_BEND_MAP.md) as built.** Keep the 36 × 22 slab, 34 × 20 play area, 16 polygons, all 24 edges, anchors, two islands, six holdings apiece, four neutral prizes and four approaches. Preserve the private Spur, winter Ford, open southern bridges, supply paths and capital distances. Move projected labels, never towns or track. No fourth good, new order, naval turn or siege phase.

Replace the Vienna–Budapest title eyebrow with **“Danube Bend · An alternate campaign”**. Put this once in Help, including at compact width where the eyebrow disappears.

> This railway board compresses the valley. Buda and Pest had united with Óbuda as Budapest in 1873. Here Buda commands the West and Pest is an eastern junction. Vác serves the West despite its real east-bank location. Szolnok, on the Tisza, stands for the eastern rear. The front, Iron Island and Free Port are imagined.

| Production control | Binding value | Why it stays |
| --- | --- | --- |
| `combat.portNavalSupport` | **0** · reject `naval_danube` | The quays already see combat in 99.93% of games. Winning trade should leave a reason to fight elsewhere. A bonus on every open river attack compounds the opening prize. Keep Maros as a weather cue. |
| `combat.winterCutAttrition` | **0** · reject `brutal_winter` | Pockets already occur in 71.87%. Lost output, lost prestige and weaker fighting matter. Let a stranded column escape on foot or reconnect over ice. |
| `homeFront.moraleFiveExtraSlot` and `moraleZeroMinusSlot` | **false / false** · reject `total_war_lamps` and the bundled `danube_spicy` | Both switches travel together in the preset. Bread already buys strength, volunteers and prestige. Refunding a departure risks making feeding automatic. Cutting a dark city to one train makes recovery harder. |
| `rails.maxReinforceMen` | **2** | One train through Pápa sets up the five-man assault. Three makes one booking too efficient. Keep two starting departures and the four-slot cap. |
| `clock.territoryWin` | **11 of 16** | Six plus every prize is still only ten. Force a breach. Keep ten turns, immediate capital victory, six-province prestige offset, current income, stock, costs and seasons. Conquest is already 48.07% against a 50% ceiling. |
| `telegraph.mode` | **`lead_train`** | Keep the exact first order, even a free Requisition, and show unused capacity as seals. Announce a true pass. Hide queue length and all later orders until Dispatch or confirmed Pass. Hidden removes the opening dare. Full disclosure and partial hints about the second order both spoil the surprise. Change forecast wording only. |

**How to use Guild B's sweep.** At 05:20 take the last complete, reproducible result. Discard structural variants from the production shortlist. Keep their measurements for later. Accept only same-rules, seat-symmetric AI candidates that preserve the three opening receipts, pass every simulation gate below and introduce no new exploit. Rank by smallest worst absolute reveal-cell lift, then smallest worst mirror distance from 50%, then fewest changed weights, then candidate name in ascending order. Repeat the winner on the same seeds. If missing, late, tied with the incumbent on quality, incomplete or unreproduced, retain incumbent weights and mark any miss **HOLD**. At 05:30 record the actual settings and evidence in the existing lab report. Freeze geometry, rules, economy and information policy even on HOLD. Later balance work is confined to rival decisions.

### Close the two misses without hiding either

1. **Eisenberg.** West scored 189/300 in his mirror. At most 180 score points pass, counting a draw as half. The prior swing from 38.67% to 63% makes another blanket adjustment reckless. Pair the same seeds in both seats. Trace the first lost junction, exposed capital and missed defence. With the same ten plans and six replies, vary only `iron_chancellor` pressure 1.45 → 1.35 and risk 0.42 → 0.47 separately, then together. Keep the aggressive identity. Check Kolar 52.33%, Novak 41.83%, Ford 21.40% and conquest on every finalist. No seat gifts, scripted seed or hidden-plan access.
2. **Telegraph.** The greedy responder won 45/300 against 156/300 blind, a **−37 pp** lift. West against Eisenberg went 44 → 1 wins in 50. This measures a policy that can discard a complete draft for one order and ranks immediate supplied land ahead of morale. It does not establish a human penalty. Replay seed 2,900,001 turn nine, then split changed decisions into whole-plan drops and last-order swaps. Compare the blind and changed outcomes against the committed tail only after the choice. Record where the false gain came from.
3. **Keep the original stress test intact.** Separately try a responder that retains its prefix, changes a threatened order only and compares plausible legal continuations from public information. Report changed replies and wins alongside the original. Never substitute this diagnostic, count a no-op policy as recovery or relabel a failed control. In play, put **“Against East’s first order · more may follow”** beside the projected result. After dispatch name the revealed order that actually changed it, when a comparison proves one did.

## 2 · Make the last train hurt

Keep the locomotive, wheat, vermilion sun, commander portraits, Kolar selected and one-click **Play the Danube**. The [v3 title reference](../STUDIO.md) and unchanged cover/title markup support continuity. A fresh v4 title capture was unavailable. Recheck the wheat against the dossier bottoms. Try **“Two trains. Feed Buda or take the port? Ten turns.”** for the default opening. For other starts use **“Two trains. A city to feed. A river to hold. Ten turns.”** Carry the cover headlamp into Buda's existing whistle and steam.

**0–15 seconds.** Show the lead from the Soroksár stand beside its count to the Free Port guard. Make the origin legible even after pan. Let Buda's bakery window answer once. Keep both open train spaces visible.

**15–40 seconds.** When a booking leaves one train, replace the empty-slot hint with the legal Bread comparison already available in `breadOutlook`. For the opening March, show **“Last train · Bread gives Buda 4 lamps and 2 volunteers. Without it, 2 lamps and 1 volunteer.”** Hover or focus either order to preview the same siding, cargo and dusk windows. Undo restores them. Recompute from the public preview. If Bread is illegal, show the actual constraint. Never print a dawn draft on a terminal turn.

**40–60 seconds.** Dispatch, see the result, hear the yard fall quiet. Show actual net lamps from the ledger. The current `home` beat stamps `+1 LAMP` whenever fed, even at the cap or with bombardment or Requisition. Replace that stamp with the real change. Ring the bakery bell once per delivery, then let the lamp sound carry dusk.

| Seed 1887 · Kolar · actual result after orders open | Iron Island | Free Port | Buda lamps → volunteers | Prestige W–E |
| --- | --- | --- | --- | --- |
| March 4 from Vác, Bread | West | East | 4 → 2 | 2–2 |
| March 4, Assault 3 from Csepel | West | Guard holds 4–4 | 2 → 1 | 1–1 |
| Reinforce 2 Buda → Csepel, Assault 5 | Guard | West takes it 6–4 with four left | 2 → 1 | 1–1 |

These are acceptance fixtures. Never show the answers as a menu. The third line is the discovery worth a rematch.

## 3 · Artillery with weight · launch and aftermath 5 → 9

**One fight owns the camera.** Retain encounter grouping by target or intercepted edge. Use the selected encounter's actual contact as time zero. Today a 780 ms timer or another arrival can spend the zoom early, and any contact can print the decisive slip. Tie both to the selected fight. Keep simultaneous resolution and the train choreography. Aim for roughly four seconds on the opening battle at 1×.

| Time around first decisive impact | Direction |
| --- | --- |
| −440 to 0 ms | Snap the gun backward. One short wedge of cream fire per battery, then a horizontal dirty muzzle jet. Keep the 360–440 ms flight and staggered black arcs. Remove repeated round launch halos. Start the existing 18% push on launch so it crests at the hit. |
| 0–90 ms | One white incision and vermilion base at the actual destination or intercept. Freeze the readable impact pose for 75 ms once. One directional recoil, about 6–9 screen pixels at 1440, decaying within 240 ms. Keep type still. Secondary shells throw earth without restarting the flash, freeze or camera. |
| +90–500 ms | A black foot spreads along the ground. Two uneven, overlapping charcoal cuts rise and lean downriver. Keep a thin lit edge, torn gaps, flying sleepers and falling earth. Reach the existing 3.2-unit crown while opaque. Today the crown arrives as it fades. Replace the four expanding rings with one low dust skirt. March keeps rifle smoke and bayonets, never heavy shellfire. |
| +350–1,900 ms | Show one ink slip after contact, hold legibly for ≥1.4 s, ease home as soot thins. Stamp losses beside the correct stands. Plant a flag only on capture. Suppress duplicate HELD and BARRAGE stamps under the slip. Leave a dark pit when smoke clears. |

**Slip example** · **FREE PORT · GUARD HOLDS** / **West 4 · Guard 1 · East 4** / **Each side lost one. Two returned to each bank.** Use actual rows. Distinguish a tie from two unequal attacks failing the guard. Include surrenders. For an intercept show defence plus opposing attack. If the current placement search returns false, use the existing ribbon in place of the floating card. Mark it shown only on success. No extra click, concealed garrison or stale card after Skip.

**Make one crater count.** The three requested radii 0.62–0.72 all clamp to 0.95 in `land.addCrater`. At roughly 0.45 offset they pile up, twice in a two-sided barrage. Replace the cluster with one ragged charcoal bowl per encounter, off the garrison base on dry ground, with a chipped cream crescent, two splinter strokes and a long soot fan. Show spray on water and scorch the nearest abutment. Break the next threat ring around the scar. Keep it in the 32-place pool across dawn and ownership changes, snow only on the lip. Derive missing scars on Skip from the same receipt, once. Clear on new game. Scars never imply a closed railway.

## 4 · Make winter playable without hue

**Turn 1 gray 5 → 9 · Deep Freeze 6 visual / 5 clarity / 4 gray → 9 each.** West stays light with rounded plates, East dark with square plates, neutrals mid-value with broad opposing cuts and clipped corners. The repaired score chips already largely follow that polarity. Carry it through the power flags, inspector and Gazette. The winter coats put neutral near pale West. Deepen neutral, preserve dark East under snow and make the existing fine hatch survive at 1280. Judge rendered grayscale samples away from texture edges, aiming for ≥25/255 between adjacent land medians. Give troops pale plinth edges, bridges light sleepers, water sparse horizontal cuts and Bánya a wheel with visible daylight through it.

At Turn 8, a continuous pale road with two ruts and paired lamps must connect Komárom to Bánya. At the port, broken floes trap Maros behind a heavy black chain and readable clasp. **“Ford open · Trade closed · Bread +2 ★”** keeps the southern rails honest. Show missed Bread −2 in the preview. Catch snow on pines, ridges and roofs before whitening fields. Preserve the five windows and the attack route in snow.

At 1280 × 720 give Iron Island, the southern row, the Feed tag and “11 to win” space. Keep disabled Dispatch a quiet solid outline, Pass legible and armed Dispatch unmistakable. Protect the full inspector action and both river deductions. Do not reopen the repaired strip to chase old stills.

**Gazette 9 / 7 → 9.5 / 9.5.** Keep the masthead, woodcut, result stamp, three columns and immediate rematch. Lead with the actual victory rule. For the pictured result, **“East held eleven provinces. The war ended before the armistice.”** only if the receipt confirms territory and an early end. Put 13–2 prestige second. Name the captured place and one verified civilian consequence from that turn. On armistice lead with prestige or the actual tiebreak. Use “Decisive surge” for a sustained lead and “Turning point” only for a genuine reversal. Widen the cramped score annotation, give East a dashed trace and West a solid one, darken small captions, and label Bread points separately from meals. Keep the verified last-train alternative only where replay proves it.

## 5 · Forge four ElevenLabs cues

**Yes.** The six existing files stay. The following four currently have synthesized methods only. Forge dry one-shots with the installed CLI, no voice, music or modern weapons. Match the [media manifest](MEDIA_MANIFEST.md). Keep each synthesis path as fallback. Audition at matched loudness on laptop speakers and headphones.

| File under `public/sfx/` | Edited length | Cue and feeling |
| --- | --- | --- |
| `shell_whistle.mp3` | 0.38 s | Falling iron shriek ending at contact. Dread in the gap before the existing artillery hit. |
| `rifle_volley.mp3` | 0.65 s | Five uneven black-powder cracks, short valley reflection. Close and brittle on March. |
| `capture_horn.mp3` | 0.95 s | One weathered field bugle after the slab falls. Earned relief on West capture. Retain the darker East cue. No horn on a hold. |
| `rail_snap.mp3` | 0.48 s | Tension, sheared iron, loose coupling striking timber. One sickening break per new pocket. |

Use the existing `playShellWhistle`, `playVolley`, `playCapture` and `playRailSnap` hooks. Replace competing synthesized leads when decoded. Keep the artillery sample and low thump. Duck music about 5 dB through the hit, recover before the home beat. Coalesce simultaneous calls. Preserve separate music and master mute, gesture unlock, instant Skip and silent cleanup. Drop any take that loses the blind comparison or cannot be licensed, generated or decoded in time. Remove its asset request and report the fallback. Never delay dispatch for audio.

## 6 · Four pods, one writer per file

| Pod | Exclusive write set | Acceptance handoff |
| --- | --- | --- |
| W5-A · War table | `src/main.js`, `src/rails.js`, `src/vfx.js`, `src/land.js`, `src/minis.js` | Own all clock, camera, trigger and cleanup decisions, slip payload, net lamps, 3D arc, winter, scars and miniatures. Supply normal-speed and slow contact evidence. |
| W5-B · Print room | `src/ui.js`, `src/styles.css` | Title, Help, last slot, public forecast, plate placement, slip rendering and ribbon fallback, Gazette. Return placement success through existing `showBattleSlip`. |
| W5-C · Rival and qualification | `src/rival.js`, `lab/sim.js`, `lab/experiments.js`, `tests/rival.test.js`, `tests/rules.test.js`, `design/SIM_EXPERIMENTS.md` | Certify the unchanged config, paired trials, unchanged stress series, opening and secrecy regressions. Only C writes the report. |
| W5-D · Sound | `src/audio.js`, `public/sfx/shell_whistle.mp3`, `public/sfx/rifle_volley.mp3`, `public/sfx/capture_horn.mp3`, `public/sfx/rail_snap.mp3`, `design/MEDIA_MANIFEST.md` | Generate, trim, mix, wire, document and verify fallback. A calls the audio API and owns event timing. |

No pod writes `layout.js`, `config.js`, `rules.js`, `RULES.md`, `STUDIO.md` or another pod's files. The studio director owns integration and promotion. First cut repeated rings, duplicate stamps, extra bell strikes and the crater pile. Recheck with sound off. If the destination, outcome and cost read faster, leave the clutter out.

## 7 · Promotion is earned on one integrated candidate

**All gates must pass.** Keep v4 live on any miss. No averaging, silent waivers, changed denominators or promoting on a successful process exit.

- **Screens.** At 1440 × 900 and 1280 × 720 capture title, Turn 1, three-way inspector, last booking, launch, peak impact, slip, Turn 2 scars, First Frost, genuine Turn 8 Deep Freeze and Gazette. Independent review in color and true grayscale. Require **≥8.5/10 on every screen for both clarity and craft**, including story clarity on the Gazette. Zero clipped actions, collisions, overflow or unreadable badges. Check moving frames at 1× and use 0.22× for diagnosis. Prove the hit, slip and scar separately.
- **Play.** Fresh skeptic, optimizer, visual critic and creative director on the same build. At least two of three cold players must identify the threatened crossing and the cost of skipping Bread, dispatch within 60 seconds unaided and explain the outcome. Ask what they would change on a rematch. Record human and agent evidence separately. Verify all three opening lines, a cut and reconnection, both banks' captures, a hold, winter trade refusal with passable quays, terminal turns and rematch. No unresolved critical defect.
- **Math.** Full `node lab/experiments.js` with smoke disabled. 1,500 core, 1,500 rote, 900 reveal. West overall and pooled mirrors **45–55%**, each 300-game mirror **40–60%**, conquest **25–50%**, draws **<8%**, nonterminal pockets **≥20%**, morale flips **≥15%**, each of four corridors **≥20%**, every rote cell **<65%** outright wins. Zero illegal plans, free lone blocks or integrity failures. Both `lead_train` and lab-only `full_open` must be within **±15 pp** of paired hidden outright wins overall and in every bank × rival cell, at most seven wins apart per 50. Require **PASS**, including controls. A WARN or HOLD remains visible even if the candidate feels better.
- **Trust and runtime.** `npm test` and `npm run build` clean. Zero sealed leaks across at least three different legal tails with identical lead and capacity, including differing lengths. Compare visible text, accessible names, forecasts, map overlays, audio cues and exposed debug data until commit. Check pass and free Requisition separately. Zero console errors, failed assets, stuck animation, double settlement or residual effects after Skip, restart and rematch. Reduced motion removes punch, shake, hit-stop and flashing while keeping the result. Verify mute and missing-sample fallback. Compare full versus skipped receipts and settled scars. Beat v4 in the lab and live play before tagging.

### Endgame clock

| ET | Finish line |
| --- | --- |
| 05:30–07:30 · Wave 6 | Freeze structure. Integrate the four pods. Prove the opening at both widths, then winter and Gazette. Repeat full qualification on the chosen AI. Cut effects that obscure a decision. |
| 07:30–09:30 · Wave 7 | Attack the strongest repeatable opening from both banks. Close remaining AI and readability misses. Replay full campaigns with sound, silent, skipped and reduced motion. Keep one rollback build ready. |
| 09:30–10:30 · Final review | Fresh Guild and director score the same candidate. Recheck any repairs. Record exact revision, receipts, misses and fallback. No new concepts. |
| 10:30–11:00 · Hard feature freeze | Verify the selected build and actual serving revision from cold start through rematch. At 11:00 hand off the best qualified build. If none clears v5, deliver the playable v4 baseline with explicit HOLD findings and no v5 claim. Studio director closes recovery monitoring at handoff. |

**Final test.** When the last carriage leaves, does the player look back at the city?
