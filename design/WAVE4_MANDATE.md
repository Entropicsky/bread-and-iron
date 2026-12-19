# Bread & Iron · The Danube Crisis, 1887
## Wave 4 holistic mandate · 19 December 2026

**HOLD for release. Keep champion-v3 at `9b88a3f` playable. Build this challenger.**

Lock the map. Telegraph East’s first order. Cap each reinforcement train at **two regiments**.
Keep sudden death at the capital, nine provinces to win, and ten turns.
Put the last train between a baker and a gun crew. Make the player see who went without.

This supersedes the full-reveal, exact-draft and three-regiment defaults in [Wave 3](WAR_THEATER_V3.md).
It is a design ruling backed by in-memory experiments. No game change or promotion has occurred.

## The verdict

The cover sells a locomotive bearing down on you. The first turn sells twelve nameplates.
The best object on the table is the iron truss. The best decision is hiding behind it.

**The single bounce risk is that East appears to have played before I arrived.**
The opening shows East’s projected gains of two stars and one province, freight in its yard,
and a red three sitting on the Free Port guard. My strongest available button says PASS.
The game shows the consequences of doing nothing before I know I can do something.
A player who thinks the opening is rigged will never discover the excellent border comparison.

### Keep these intact

- The headlamp against the red disc, the viaduct and one-click **Play the Danube**. No new intro.
- The walnut rim, inked flags, asymmetric fort and mine, ivory prizes and three distinct approaches.
- The March / Assault switch, leave-behind count and plain arithmetic at the crossing.
- The visible change of season, continuous northern road and broken ice below the port.
- The Gazette’s bridge, baker and child, turning-point chart, replay and rematch. That family belongs in the first minute too.

### Put the pictures in perspective

The studio scored title hook 8.8, border clarity 8.5, winter clarity 8.5 and Gazette craft 9.2.
Resting Turn 1 scored 6.0 for craft and **5.2 for wanting another click**. The gap is the assignment.

I reviewed all seven saved frames through Gemini Helium. The opening and title disagree about scale.
The large board’s red bank pulls the eye past a nearly unmarked Vác. The earlier compact board fits,
but plaques still obscure the models. The inspector clips the last “s” in “2 Shells”.
Both winter frames rely on text to distinguish the ford from shipping. Bánya and the ship disappear into their backgrounds.
The older Gazette tells a stronger human story in one illustration than the opening does in twelve districts.

Frame keys in [STUDIO.md](../STUDIO.md) · title `mxu3hvf2`, opening `mxu3i25l`, border `mxu3ihww`,
freeze `mxu3iwbu` and `mxu3jedw`, earlier Gazette `mxu2xer3` and compact opening `mxu2xyzz`.
Re-capture the last two on the candidate. Stills cannot establish motion, sound, hit areas or human desire.

## Telegraph ruling · Lead train

**Ship `lead_train` in the challenger. Keep `full_open` and `hidden` as lab controls only.**
One credible warning creates a decision. The whole timetable lets me shop for a perfect counter.
A fully hidden rival wastes the opening warning.

[The paired study](SIM_EXPERIMENTS.md) used 30 seeds × three opponents × two responder seats per mode.
Full reveal won 71.1% against 31.7% blind, a **+39.4 percentage point** lift, with 43 one-regiment meetings.
Lead won 22.8% (−8.9 points), with 17 meetings. Hidden had 39. Destination-only lost 28.3 points.
The +55 to +100 point extremes are worst 20-game seat/opponent cells in the separate variant sweep.
The greedy reply treats silence as an empty order book. It cannot prove fairness.
Even lead raised conquest 15.6 points in that experiment. Measure the actual information rule separately.

### Exactly what East reveals

1. Commit one immutable rival plan from the opening state, seed and commander before West edits anything.
   No replan on hover, clear, undo, Help, resize, pass confirmation or last-train changes.
2. Publish exactly `orders.slice(0, 1)`, the tested prefix. Never sort to find an attack.
   If the opening order is Requisition, print **EAST · REQUISITION · no train**. All trains remain sealed.
   Skipping ahead would expose two decisions and could make an unfunded Assault appear illegal.
3. Show one **?** per remaining public departure slot, even if unused. Never reveal hidden queue length.
   For a true empty queue print **EAST · HOLDS**. No arrow. A home order touches only its actual site.
   A hidden zero-train action gets no extra slot. Explain “? may run or stand idle.”
4. Opening example in the rival strip and its accessible name — **KOLAR · ASSAULT 3 → FREE PORT · ?**
   The expanded line gives **Soroksár → Free Port · 3 regiments · 2 Shells**.
   On the map place a broken oxblood arrow along Quay East, with **EAST 3** at its tail.
   Keep the ivory guard’s **1** on the port. No destination halo that looks like ownership.
5. Stage only public loads. Sealed departures look like identical chocked engines. No cargo silhouettes,
   ghost routes, lights, resource deltas, offscreen text, tooltips or debug snapshot revealing the rest.
6. On Dispatch or confirmed Pass, close editing first, unseal the original orders and play their receipt.
   Show **SEALED → BREAD · SZOLNOK** in the existing rival strip for that reveal.
   If a sealed order changes a forecast, explain it in the existing turn report. No second confirmation.

### A comparison is conditional until the whistle

Use **Forecast vs lead train + garrison** and **Sealed orders can change this result.**
For a home lead use **Forecast vs first order + garrison**. For a pass use **East holds · garrison only**.
Rules copy — “East locks its orders first. You see the first order. The rest open when you dispatch.
Both sides fight together. A forecast assumes no further East orders.”

- Use the same public prefix for hover, both mode buttons, queue, seam label, survivor counts and lamps.
  “Would take · 3 occupy · 1 lost” is honest. Remove “Uncontested — exact result.”
- `forecastCombat` currently treats any fifth argument as exact. Keep the kernel’s full-plan tests.
  Pass an explicit public forecast status through the view model. Never infer certainty from array presence.
- Show today’s committed prestige and land only. Remove the automatic ending banner.
  T10 reads **FINAL DISPATCH · Sealed orders open at the whistle** when applicable.
  Preserve the verified alternative in the Gazette after resolution, when both plans are known.
- Own goods spent and reservations remain exact. Label gross as **current production**.
  For dusk lamps use the public preview ledger. `inspect().morale` omits missed Bread and bombardment.
  Never promise dawn volunteers on the final turn. Keep physical lamps at committed values during planning.
- For a race beat both guard and rival. For a meeting beat resting defence plus opposing attack.
  If Assault changes neither flag nor losses, say **+2 power · same forecast losses** where applicable.
  Use **1 train · no goods** for March. Make every number follow the active engine.

**Leak test.** Hold the board, first order and West draft fixed. Substitute two legal sealed tails.
East sends Bread first, then either Assault 4 from Pest to Iron Island or Assault 3 from Soroksár to Free Port.
West marches 4 from Vác to Iron Island. Both planning views must be identical, including staged trains.
At Dispatch the first tail wins the island 5 to 3. The second leaves West there with three men.
The report must name the revealed attack. Repeat with keyboard, Skip and a zero-train lead.

### One man on the line

Keep single-regiment March and Assault legal. Preserve the strict breakthrough comparison.
One man who leaves a garrison removes one defender. A plain counter-march often just replaces that point.
Shells, morale and terrain can make a costly sortie worthwhile. Tell the player what it bought.

I replayed the baseline lead sample, deleting just the responder’s one-man order on each matching turn.
All 17 alternate queues were legal. Fifteen meetings ended in a standoff. Only **four** prevented a home
province from falling. All four paid for Assault. Counting every meeting as an exploit misdiagnoses the game.

Keep this paired deletion test. Report meetings, captures, saves, shell cost and rejected alternatives separately.
Require **zero** cases where an attack greater than the combined defence is stopped.
At 2–3 lamps on both sides on flat supplied ground without barrage, require **zero** extra holds from a lone March.
If a repeated sortie wins by rote, save the first divergence and fix the comparison or planner that caused it.
Reject a two-man minimum. It would strand two-man pockets whose only legal escape leaves one behind.

## Conquest ruling · Put the limit on the train

The [studio’s 1,500 games](../STUDIO.md) ended 746 times by capital and 213 by territory.
That is 63.9% conquest. The smaller sweep gave 58.3%. The board has two fast roads into a capital.
An unlimited-distance transfer of three can join an Assault in the same draft. A captured hub pair
then pays another train. One breakthrough buys the means to sustain the next.

**Change only `rails.maxReinforceMen` from 3 to 2 for the first candidate.**
“Reinforce moves 1–2 regiments between supplied friendly provinces. Leave one behind.”
March and Assault retain full strength. A second transfer costs the bakery’s train.

### Evidence behind the call

I ran `createEngine` and `createRival` with in-memory overrides. The 180-game control reproduced
86 capital and 19 territory endings and the two West Kolar sweeps in [the lab](SIM_EXPERIMENTS.md).
Each row below uses the same 30 seeds per mirror and 15 per ordered mixed pair starting at 1887000.

| Reinforce limit / territory goal | Capital | Territory | Conquest | West score | Reached T8 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 / 9 · control | 86 | 19 | 58.3% | 46.9% | 123 |
| 3 / 10 | 99 | 2 | 56.1% | 45.3% | 128 |
| 3 / 10 with a starting fort in each capital | 110 | 5 | 63.9% | 56.9% | 113 |
| **2 / 9** | **47** | **38** | **47.2%** | **49.7%** | **146** |
| 2 / 10 | 63 | 4 | 37.2% | 49.2% | 150 |
| 1 / 10 | 6 | 0 | 3.3% | 42.2% | 180 |

The original `fortified_capitals` bundled a fourth mobile regiment with a fort at each capital.
Capital endings fell 47.8% → 38.9%, territory wins rose 10.6% → 30.0%, total **68.9%**.
That is substitution between victory routes. The combined experiment cannot isolate the fort’s effect.
At two per train, raising the goal to ten nearly erases territorial victories. Keep nine meaningful.

**Full pacing check, 2 / 9.** On the Wave 3 core seed ranges, 900 mirrors and 600 mixed games,
377 capitals + 265 territory = **642/1,500 conquest (42.8%)**, 858 armistices, six draws.
West scored 751/1,500 (50.1%) and 492/900 in mirrors (54.7%), with half credit per draw.
1,258 games reached ice, 779 saw a northern attack and only one ended before T5. Mean duration 9.19 turns.
These are independent planner games. They do not qualify the live reveal, rote resistance or player experience.

**Reject `capitalWinsImmediately: false`.** Losing the original capital breaks all supply.
I reproduced a T3 Szolnok capture with two West occupiers. With instant victory disabled,
East’s dawn volunteer made that West stack **three**. East could still send Bread into occupied Szolnok.
Reproduce with the [Wave 3 §5](WAR_THEATER_V3.md) West cut opening through T2 under the old limit, East Bread then Pass.
On T3 assault Szolnok with three while East transfers three to Soroksár and feeds.
Keep capital priority, simultaneous-fall tiebreaks and zero terminal dawn. No occupation or siege state.

### Kolar and the remaining risk

The old 0–15 was **West** Kolar against each of Eisenberg and Novak. Reversed, East Kolar won 6 and 4.
At 2 / 9, unchanged West Kolar went **69–31** against Eisenberg and **30–70** against Novak in 100 each.
East Kolar went 86–14 against Eisenberg and 40–2–58 against Novak. A blanket Kolar buff would be reckless.
West mirror scores are Kolar 51.7%, Eisenberg **78.3%**, Novak **34.0%**. Aggregate parity conceals both misses.

Hold weights for the first run. Inspect the first lost junction in both seats before tuning a commander.
All planners currently model a rival with adaptive weights. A change to Kolar also changes the others’ replies.
Test one reply slot covering the strongest legal reinforced attack on an exposed hub or works.
Use existing previews, retain the capital defence candidate and keep the six-reply budget. Compare on paired seeds.
Preserve Kolar’s preference for cutting supply. No seat bonuses, extra steel, scripted openings or peeking.

**Live caveat.** Repeating the 180 paired responder games at 2 / 9 gave 111 hidden wins and 48 lead wins
(−35.0 points). Conquest rose from 77 to 114 games (42.8% → 63.3%). Of 30 lone meetings, 20 saved a
province and every save spent shells. The greedy policy can discard its whole plan to chase an apparent gain.
Keep the original stress test visible. Separately test a responder that retains its draft unless the lead
threatens a planned route, and evaluates alternatives against several legal unseen continuations.
Never train against the real suffix. Test with people before interpreting a bot’s self-inflicted losses as difficulty.

## Two signature changes · Desire 5.2 → 8.5+

### 1 · The baker and the gun crew

Carry the poster’s headlamp into Buda’s first waiting engine. One low whistle after Start if unmuted.
The engine breathes twice, then settles. A baker waits under a striped awning beside five countable windows.
Across the river only the known departure has a lit lamp. Its line ends at the threatened crossing.
Within three seconds my eye should travel from that crossing to my siding to the bakery.

Replace the generic first-click hint with **Kolar is racing for Free Port. Feed Buda or send reserves from Buda to Csepel?**
Use this line only for the matching threat and legal response. Otherwise name the actual lead and one legal choice.
Use a cut loaf and **FEED · 2 Grain** at Buda, priced from config. At zero orders keep Pass quiet and Dispatch visibly inactive.
When one slot remains, let the waiting engine’s light and the hovered destination answer one another.
No forced walkthrough, autoplay, phantom order or new panel.

**Playable proof, seed 1887, Kolar, verified at both transfer limits.** The visible Assault sends three from Soroksár.
The second order is Bread, disclosed only after Dispatch. Give the player three real ways to answer.

- March four Vác → Iron Island and feed Buda. Three occupy the island, East takes Free Port.
  Buda lights lamp four, two volunteers arrive, both sides earn two stars.
- Keep that March. Send three from Csepel by Assault instead of Bread. The port race ties 4–4.
  Both lose one and return two, the guard keeps the port. Buda drops to two lamps and drafts one.
- Send two Buda → Csepel, then Assault five into Free Port. Six beats four. Four occupy, the island stays neutral.
  The bakery goes short. You bought the port with Buda’s supper.

Make the difference visible on hover as an outlined window and a short line about tomorrow’s draft.
On commit, open the fourth shutter and move two volunteers to the depot, or close the third and send one.
Drive the actual result from the ledger. Never replay these fixed numbers on a different opening.

Give those windows breathing room by moving plaques off façades. Break the flat fields with slanted furrows,
a pitched barn and one tall stook. Give Bánya a pale stone lip and a readable winding wheel.
SMS Maros already moves. Darken its waterline, soften the abrupt reversal and stop its wake on ice.
When shipping closes, idle the crane and pin the hull in broken floes. Keep northern sleepers continuous.
Name **FORD OPEN · PORT TRADE CLOSED** and **BREAD +2 ★**. No naval modifier or extra vessel.

### 2 · Let the pieces tell the result

Keep both banks running together. Reuse the existing 2.15–3.95 second active dispatch and its Skip control.
Show one decisive crossing, then home. Skip the combat slip on peaceful turns.

- **Whistle.** Break the seal in the rival strip. Keep the player’s last route visible until the wheels turn.
- **Contact.** Brass clack for a meeting, cannon only for a paid barrage. Use the edge midpoint for an intercept.
  Resolve the two rows of a race or meeting as one encounter. Include holds and ties where no flag beat fires.
- **Loss.** Slide a representative tin rank aside over 180 ms. Show one ink slip for 900–1,200 ms.
  **FREE PORT · 4–4 · NEUTRAL HOLDS** above **1 lost each · 2 return each** is the second opening.
  For the third, **FREE PORT · WEST TAKES IT · 4 occupy**. Use final owner, survivors and actual losses.
  Never add surrender twice. Prioritize capital, then a changed forecast, then the player’s contested route.
- **Home.** Let the bakery bell answer the gun only when Bread arrived. Leave the result in the existing ticker.
  **Buda missed bread · 3 → 2 lamps · 1 volunteer** should still make sense muted or after Skip.
  On terminal turns show lamps and the actual ending. No invented recruitment or dawn.

Use one receipt, one completion and zero extra wait. If a slip would cover a garrison, use the ticker alone.
Reduced motion gets the same facts without shake, sweeps or slides. Skip clears all transients and settles once.

## Structural lock and five exclusive owners

**5:30 AM ET · Lock all 12 polygons, 30×20 slab, all 17 rail edges and three corridors.**
No map edits. The transfer limit alone moved conquest into band and put winter into 84% of games.
Before lock prove the public-plan boundary and the opening above. After lock tune, clarify and polish only.

**W4-1 · Rules** — `src/config.js`, `src/rules.js`, `tests/rules.test.js`, `RULES.md`.
Set the two-regiment default, expose the shared first-order projection and update Help. Keep one resolution kernel.
Accept two, reject three without charge, retain three under an explicit legacy override. Rebuild the cut fixture.
Pass all 17 routes, both banks, all three endings, mutual fall, T7→8 and conservation with zero mismatches.

**W4-2 · Rival and lab** — `src/rival.js`, `tests/rival.test.js`, `lab/sim.js`, `lab/experiments.js`, `design/SIM_EXPERIMENTS.md`.
Rebuild reinforced threat fixtures. Run 1,500 core, 1,500 rote and 300 paired games per reveal mode.
Report each seat and doctrine. Target 45–55% West overall and pooled mirrors, flag each mirror outside 40–60%.
Conquest 25–50%, draws <8%, pockets ≥20%, morale flips ≥15%, each corridor ≥20%, no rote cell ≥65%.
Investigate every lead lift outside ±15 points, including negative outliers. Require zero illegal plans and zero free blocks.

**W4-3 · Board** — `src/land.js`, `src/minis.js`.
Build the working bakery, visible volunteers and seasonal silhouettes. Keep the port chain above the badge line.
Show exactly 0–5 lit blocks at both capitals in all three seasons. Zero moving wakes on ice or smoke from cut works.
Three of three cold readers must distinguish mine, farm, open ford and closed shipping in grayscale.

**W4-4 · Orders and copy** — `src/ui.js`, `src/styles.css`.
Own the public forecast, one rival arrow, lamps label, aligned East production, compact costs, slips and report.
At 1440×900 and 1280×720 require 0 px overflow, zero clipped words, all 12 counts readable, zero sealed hints.
Compare both tails, 2–4 slots, Pass, Requisition and T10. Never cover the active route or either endpoint.

**W4-5 · Integration and dispatch** — `src/main.js`, `src/rails.js`, `src/vfx.js`, `src/audio.js`.
Keep the complete plan private until submission. Pass only public data to UI, staging and debug views.
Drive W4-4’s slip from one encounter beat between fire and home, including a tied race. Respect mute and Skip.
Target ≥60 FPS at both sizes, ≤4 seconds per active dispatch and exactly one history entry in 20 rapid Skip trials.

**9:30 AM ET · Fresh Roast Guild and Astra review.** Tests and build green. Replay both seats in the lab and West in the browser.
Three fresh players must locate the lead in 3 seconds, book by 30 and see a consequence by 60 without Help.
At least two must explain the sacrifice and voluntarily try a different opening. Target median desire ≥8.5/10.
Compare against v3 with the same prompts. Review unresolved balance misses explicitly. A screenshot score cannot promote.

**10:30 AM freeze · 11:00 AM ship, ET.** Cut ridge detailing, extra steam and secondary slips first.
No fourth good, politics, tech tree, naval fire, map expansion, new tutorial, title rebuild or Gazette redesign.
Protect the honest forecast, readable first choice, one visible consequence and safe replay. Keep v3 if the challenger fails.
