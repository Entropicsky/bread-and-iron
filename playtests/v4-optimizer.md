# Bread & Iron — The Danube Crisis, 1887 · v4 optimizer review

**HOLD** · Champion `ef38503` · December 19, 2026 · Structural lock 5:30 AM ET

- **East’s fixed Island–Port split beat Kolar 39/50 and 85/120.** The narrowed early reserve model brings the fresh test to 0/100 while preserving the seed-1887 opening.
- **Raise Eisenberg’s Port weight from 0.61 to 1.20.** With the reserve fix, West Eisenberg scored 47.67% in the release window and 45.60% on fresh seeds. Overall West was 47.60% and 51.07%.
- **Default to hidden orders.** Legacy lead fell 37.00 points. Accounting for sealed continuations reversed the pooled loss, but individual matchups still swung by more than 15 points. The strongest full-open responder won 299/300.
- **Keep ten turns and eleven provinces.** Leave naval fire, winter attrition and five-lamp trains off. Cut the zero-lamp slot penalty, combined preset and eight-turn blitz from the lock candidates.
- **Seed 1887 still opens naturally with Assault 3 Soroksár → Free Port and sealed Bread in the lead-reveal showcase.**

## 1. Rote strategies and first strike

Each cell is wins–draws–losses from the recipe’s side. The first sample used 50 seeds per bank and rival from `2900000`. The two rows with a second result used 120 fresh seeds per bank and rival from `3762000`. Both sides drafted in the dark. The first six recipes have deterministic decision priorities and use legal-state checks. The final recipe hands turn two onward to the full Kolar planner.

| Recipe | West vs Kolar | West vs Eisenberg | West vs Novak | East vs Kolar | East vs Eisenberg | East vs Novak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All-in Free Port | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 |
| North buildup and winter ambush | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 |
| Port trade, Loop and Works | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 |
| Bread and static defense | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 |
| Island–Port split | 1–0–49 / 1–0–119 | 0–0–50 / 0–0–120 | 0–0–50 / 0–0–120 | 39–0–11 / 85–0–35 | 0–0–50 / 0–0–120 | 27–0–23 / 49–0–71 |
| Supply-cut priority | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 | 0–0–50 |
| All-in Free Port, then stock Kolar | 16–0–34 / 24–0–96 | 0–0–50 / 0–0–120 | 23–1–26 / 69–1–50 | 31–0–19 / 73–0–47 | 29–0–21 / 88–0–32 | 41–0–9 / 108–0–12 |

- **First strike has no turn-one capital or Ford capture.** Enumerated all ordered legal opening queues against a pass, including zero-slot Requisition. West had **14,714**, East **15,991**. Each could take up to two neutrals. The shortest capital path is four built edges or three with the Ford, which neither bank can cross with a capture at opening strength. Bánya can send one against Komárom. Assault power `1 + 2 − 1 = 2` ties the two-point fortified defense. A Spur, a reinforcement, and an assault require three slots. Captured tiles become attack origins next turn. [Danube Bend map](design/DANUBE_BEND_MAP.md)
- **The five-regiment Port rush buys a flag at a price.** Reinforce 2 from the capital to Works and Assault 5 into Free Port. It beats a normal Assault 3 by **6–4**, holds the Port with four men and ends on two lamps versus four for the side that fed. Mirrored rushes tie **6–6**, leave the Port neutral and drop both banks to two lamps. The rush with a fixed southern follow-through won **0/300**. With Kolar managing the follow-through, East won **108/120 vs Novak** and **88/120 vs Eisenberg** on the holdout. West won **0/120 vs Eisenberg** using the same gambit. On those same seeds stock East Kolar won 74/120 outright against Novak and 42/120 against Eisenberg. The forced opening therefore added **28.33 pp** and **38.33 pp** respectively. This is a strong seat- and matchup-dependent opening.
- **The real rote breach is East’s Island–Port split against Kolar.** Open March 4 Pest → Iron Island and Assault 3 Soroksár → Free Port. From turn two, feed the city, take the first favorable strike by fixed target priority, otherwise send a reserve toward the front. It won **39/50 (78.00%)** and **85/120 (70.83%)** on fresh seeds, above the lab’s **65%** rote ceiling. It failed against Eisenberg and fell to **49/120 (40.83%)** against Novak on the holdout. No recipe won a majority against all three rivals.
- **The split exploits an avoidable read of the Island garrison.** On `2900000`, West Kolar also shelled the Port and fed Buda. Both quay assaults tied while East took Iron Island. On turn two, West tried March 4 against the Island. East fed and reinforced the Island by two. East then hit Vác from the Island while West sent its own reserves south. East won the armistice **34–13** even though final supplied land was **8–8**.
- **Both simple counters work in the tested fixture.** A forced turn-one March 4 **or** Assault 4 into Iron Island plus Bread, with stock Kolar from turn two, beat the rote splitter **60/60** for each counter on each bank (**240/240** total). The player can solve the opening without a map or combat-rule patch. Simply adding the double attack to Kolar’s first-turn reply list still gave East **38/50** and changed the `1887` showcase to an Island assault.

The other recipes tested a planned winter buildup and Ford advance, spending the Port trade window on a Loop or Works, holding threatened ground with Bread and reserves, and prioritizing the rail vertex whose capture would cut the most supplied land. The fixed oven, trade and Ford scripts repeatedly gave up tempo to a rival attacking more than one front.

### Minimal planner repair for the split

In [rival.js](src/rival.js:560), add one modeled response when the enemy owns a threatened Iron Island and its capital can legally send reinforcements. The opponent queues Bread and Reinforce from its capital to Iron Island with `min(maxReinforceMen, capitalRegiments − 1)`. Blend its `valueAfter` into the existing candidate value before seeded jitter. The opening board has a neutral Island, so the new scenario does not run on turn one.

| Weight on this scenario | East Island–Port recipe vs West Kolar | Seed 1887 |
| ---: | ---: | --- |
| 0.00 | 39/50 · 78.00% | Port Assault 3 + Bread |
| 0.10 | 38/50 · 76.00% | Same |
| 0.18 | 4/50 · 8.00% | Same |
| 0.25 | 0/50 · 0.00% | Same |
| 0.35 | 0/50 · 0.00% | Same |
| 0.45 | 0/50 · 0.00% | Same |

**Use 0.25 and narrow the trigger.** The broad Kolar version moved its mirror to **68/100 West**. A turn-two-only version still stopped the East split **0/100** on fresh seeds, but its joint grid with Eisenberg risk 0.32 put West at **58.33% overall** and **62.50%** in the Kolar mirror. A narrower test adds two public conditions on turn two: Free Port remains neutral and the Island holder has lower morale than Kolar. This reproduced the **0/100** result against Kolar on the same fresh seeds. Across the six split cells on that joint build, the maximum was East **38/100** against Novak. Keep the two simple counters as player acceptance cases.

## 2. Eisenberg mirror

The engine has no ordinary first-strike seat priority. Both sides reserve troops before simultaneous battles. Armistice compares accumulated prestige, owned land, then lamps. With 16 provinces and an 11-province threshold both sides cannot trigger territory victory in one turn. The screen’s stock Eisenberg mirror had **69 wins and 31 losses on 100 seeds**, with **zero armistices at equal prestige**. The release set’s **189/300** comes from a wider seed window. Late tie-breaks cannot explain this result. [Resolution and rank](src/rules.js:575)

All **24 routes** have a semantic mirror after exchanging bank identifiers. The banks still differ in their starting stock and local pieces. West’s extra starting Grain, daily Grain, fortified immobile north and movable farm regiment trade off against East’s mine Steel and movable Bánya regiment. Those values change modeled attacks, reinforcement candidates and economic forecasts on the same graph. Stock Eisenberg opened **Assault Island + Bread** on both banks in **55/150** games in the paired diagnostic. West won **42/55 (76.36%)** of that subset. West won **31/31** with that opening against East’s March Island + Bread and lost **30/30** when West’s Bread + March faced East’s Assault + Bread. West’s average turn-four prestige gap across the 150 was **−1.47**, despite winning **99/150**. West’s edge expresses itself through campaign trajectories and conquest.

| Paired 150-seed diagnostic | West Eisenberg score | Δ from stock | Draws | Turn-four West prestige gap | Seed 1887 |
| --- | ---: | ---: | ---: | ---: | --- |
| Stock | 99/150 · 66.00% | — | 0 | −1.47 | Preserved |
| Swap banks’ armies, terrain, economy | 82/150 · 54.67% | −11.33 pp | 0 | +0.75 | Preserved |
| Swap native income only | 75/150 · 50.00% | −16.00 pp | 0 | −1.26 | Preserved |
| Swap armies and terrain only | 91/150 · 60.67% | −5.33 pp | 0 | +0.54 | Preserved |
| Mirror East’s army, terrain and income on both banks | 78.5/150 · 52.33% | −13.67 pp | 15 | +0.16 | Preserved |
| Mirror West’s army, terrain and income on both banks | 61/150 · 40.67% | −25.33 pp | 34 | −0.35 | Preserved |
| Remove all planner jitter | 150/150 · 100.00% | +34.00 pp | 0 | −2.00 | Preserved |
| Use the same bank-relative tie key | 86/150 · 57.33% | −8.67 pp | 0 | −2.23 | **Changed** |

A clean economy swap moved the result more than an army and terrain swap. Swapping both did not invert the winner. Even matched physical banks can generate skewed deterministic trajectories because the planner’s candidate ordering and jitter are sensitive to bank identifiers and plan permutations. Jitter removal collapsed every seed into the same West territory win. Starting East Grain **4 → 5**, East farm income **1 → 2 Grain**, and West farm income **2 → 1 Grain** each left West at **69/100** on the 100-seed screen. Changing `prestigeBaseOffset` **6 → 5** moved West to **71/100** and **6 → 7** moved West to **38/100**. The threshold matters to Eisenberg's forward valuation and later play. It moves the whole game and overshoots this repair.

| One-factor Eisenberg screen, 100 seeds per value | Stock setting | Tested value → West score |
| --- | ---: | --- |
| Risk | 0.42 | 0.22 → 42%, 0.32 → 54%, 0.52 → 76%, 0.62 → 72%, 0.72 → 67% |
| Pressure | 1.45 | 1.18 → 45%, 1.32 → 72%, 1.55 → 69%, 1.62 → 64% |
| Port | 0.61 | 0.90 → 64%, 1.20 → 50%, 1.50 → 65%, 1.77 → 71.50% |
| Centre | 0.84 | 0.29 → 42%, 0.55 → 40%, 1.15 → 73%, 1.45 → 21% |
| Garrison | 1.20 | 0.90 → 42%, 1.05 → 65%, 1.36 → 71% |
| City | 1.08 | 1.25 → 26%, 1.40 → 27% |
| Loop | 0.82 | 1.06 → 32%, 1.22 → 21.50% |
| North | 1.24 | 0.88 → 73%, 1.55 → 33% |
| Cut | 0.80 | 1.15 → 70%, 1.45 → 72% |
| Komárom Fort | present | Removed → 75% |
| Move one East regiment from Bánya to Gödöllő | 2 and 1 | 1 and 2 → 56.50% with 19 draws |

### Ship candidate to qualify

**Change Eisenberg `port: 0.61 → 1.20` in `DOCTRINE_WEIGHTS.iron_chancellor`.** This is one symmetric doctrine weight. The existing Port weight affects candidate target attraction, port ownership and crossing pressure. At **1.20**, Eisenberg still values Port less than Kolar’s **1.77** and Novak’s **1.55**. In the original release window the weight alone cut his West mirror from **189/300 (63.00%) to 143/300 (47.67%)**, exactly preserving the two untouched doctrine mirrors. On fresh seeds the same weight yielded **114/250 (45.60%)**. Stock was **204/300 (68.00%)** on the first 300 seeds of that holdout. By comparison, the risk change **0.42 → 0.32** looked good at **74/150 (49.33%)** in the release-window screen and landed at **179/300 (59.67%)** on fresh seeds. Pressure **1.45 → 1.18** scored **66/150 (44.00%)** in the larger release-window screen.

| Build and panel | Games | West core | Pooled mirrors | West mirrors %, Kolar / Eisenberg / Novak | Conquest | Pockets | Morale flips |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Champion, release | 1,500 | 53.73% | 52.39% | 52.33 / 63.00 / 41.83 | 48.07% | 71.87% | 90.53% |
| Eisenberg Port 1.20, release | 1,500 | 47.67% | 47.28% | 52.33 / 47.67 / 41.83 | 38.53% | 64.07% | 87.87% |
| Port 1.20 + narrow Island guard, release | 1,500 | 47.60% | 47.28% | 52.33 / 47.67 / 41.83 | 38.53% | 64.07% | 87.87% |
| Champion, fresh | 1,500 | 57.30% | 54.67% | 52.83 / 68.00 / 43.17 | 49.60% | 76.60% | 92.80% |
| Eisenberg Risk 0.32, fresh | 1,500 | 55.00% | 51.89% | 52.83 / 59.67 / 43.17 | 46.73% | 73.40% | 92.60% |
| Eisenberg Port 1.20, fresh | 1,350 | 51.07% | 48.20% | 53.80 / 45.60 / 45.20 | 40.37% | 68.30% | 89.56% |
| Port 1.20 + narrow Island guard, fresh | 1,350 | 51.07% | 48.20% | 53.80 / 45.60 / 45.20 | 40.37% | 68.30% | 89.56% |

The release panel has 300 seeds per mirror and 100 per ordered mixed matchup from `1887000`. Fresh starts at `3762000`, with 250 per mirror for the Port builds, 300 per mirror for stock and Risk, and 100 per ordered mixed cell. The successful build passed **45–55%** West overall, pooled mirrors and Eisenberg, plus **40–60%** in every individual mirror. Its release and fresh draw rates were **1.20%** and **0.96%**. Ford appeared in **374/1,500 (24.93%)** and **312/1,350 (23.11%)**, and Gorge in **439/1,500 (29.27%)** and **398/1,350 (29.48%)**. Conquest fell into a healthier middle of the **25–50%** band. Cross-doctrine extremes remain, including West Novak **85/100** and **90/100** vs Eisenberg.

| West | East | Champion release | Port only release | Port + guard release | Port + guard fresh |
| --- | --- | ---: | ---: | ---: | ---: |
| Kolar | Kolar | 157–0–143 · 52.33% | 157–0–143 · 52.33% | 157–0–143 · 52.33% | 134–1–115 · 53.80% |
| Kolar | Eisenberg | 90–0–10 · 90.00% | 81–0–19 · 81.00% | 81–0–19 · 81.00% | 89–0–11 · 89.00% |
| Kolar | Novak | 27–0–73 · 27.00% | 27–0–73 · 27.00% | 26–0–74 · 26.00% | 46–0–54 · 46.00% |
| Eisenberg | Kolar | 73–0–27 · 73.00% | 42–0–58 · 42.00% | 42–0–58 · 42.00% | 35–0–65 · 35.00% |
| Eisenberg | Eisenberg | 189–0–111 · 63.00% | 143–0–157 · 47.67% | 143–0–157 · 47.67% | 114–0–136 · 45.60% |
| Eisenberg | Novak | 20–0–80 · 20.00% | 19–0–81 · 19.00% | 19–0–81 · 19.00% | 30–0–70 · 30.00% |
| Novak | Kolar | 34–3–63 · 35.50% | 34–3–63 · 35.50% | 34–3–63 · 35.50% | 38–0–62 · 38.00% |
| Novak | Eisenberg | 89–0–11 · 89.00% | 85–0–15 · 85.00% | 85–0–15 · 85.00% | 90–0–10 · 90.00% |
| Novak | Novak | 118–15–167 · 41.83% | 118–15–167 · 41.83% | 118–15–167 · 41.83% | 107–12–131 · 45.20% |

**Use the narrow guard with the Port weight.** In `createRival().plan`, before the final per-candidate score and seeded jitter, add the one Bread + full capital-to-Island Reinforce scenario when planning as Kolar on turn two, the enemy owns the threatened Island, Free Port is neutral, and the enemy’s opening morale is lower than Kolar’s. Use `0.75 × oldRiskValue + 0.25 × scenarioValue` if preview validates the queue. Otherwise use the old risk value. The joint build brought the target East rote split from **85/120 (70.83%)** on the fresh stock panel to **0/100** on the first 100 of those seeds. Across all six fresh split cells, the maximum was **38/100**. Seed `1887` still naturally chooses **Assault 3 Soroksár → Free Port, then Bread**, and the lead projection still exposes one order and one sealed departure. There is no seed override in the patch. [Planner and weights](src/rival.js:9)

## 3. Telegraph stress test

The same six responder-bank × doctrine matchups used paired seeds `2900000–2900049`, 50 games per cell and 300 per row. Kolar responds and the other doctrine commits blind. Paired games share an opening seed. Their states can diverge after the first change. A responder receives only the queue projection allowed by its treatment. Every recorded turn passed engine validation.

- **Legacy** uses the shipped lab’s `liveReply`. After avoiding terminal losses, it values next supplied-land margin ahead of prestige and lamps. It chooses among the stock draft, a single order or a replacement for the final train. Lead mode runs the preview against only the revealed order.
- **Prefix-only and continuation-aware** use the same candidate generator, with the original draft and up to 15 alternatives. They rank `0.65 × mean + 0.35 × worst` using Kolar’s ordinary board evaluation, which includes morale, stock, pressure and post-dispatch position. Prefix-only treats the public queue as complete. The continuation policy inspects legal tails consistent with the public prefix and considers up to eight representative scenarios, including food, an attack, a defense, infrastructure and the possibility of no further departure. It receives no doctrine, hidden queue length or actual sealed order. Full open substitutes the exact rival draft for the scenario set.
- **Guarded** models a human who keeps a plausible queue unless a revision has a clear margin. It requires an improvement above **1.75 evaluation units** and permits a loss of at most **2.00** versus the blind draft in any modeled scenario. Both policies use identical decision rules across their three visibility modes. The actual private plan is used after selection to measure whether a change helped.

| Responder policy | Visibility | Outright wins | Draws | Lift vs matched hidden | Drafts changed | Better/worse changes vs actual queue |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Blind stock | Hidden | 156/300 · 52.00% | 0 | 0.00 pp | 0 | — |
| Legacy | Lead | 45/300 · 15.00% | 0 | -37.00 pp | 1032 | — |
| Legacy | Full | 213/300 · 71.00% | 0 | +19.00 pp | 1187 | — |
| Shared candidate/value, prefix only | Lead | 156/300 · 52.00% | 0 | 0.00 pp | 1627 | 910/666 |
| Continuation-aware | Hidden | 175/300 · 58.33% | 0 | 0.00 pp | 1336 | 652/614 |
| Continuation-aware | Lead | 201/300 · 67.00% | 0 | +8.67 pp | 1482 | 925/489 |
| Continuation-aware | Full | 299/300 · 99.67% | 0 | +41.33 pp | 1507 | 1507/0 |
| Guarded continuation-aware | Hidden | 197/300 · 65.67% | 9 | 0.00 pp | 267 | 150/116 |
| Guarded continuation-aware | Lead | 241/300 · 80.33% | 2 | +14.67 pp | 580 | 446/103 |
| Guarded continuation-aware | Full | 287/300 · 95.67% | 0 | +30.00 pp | 958 | 958/0 |

| Bank | Rival | Blind stock | Legacy lead | Legacy full | Prefix only | Aware hidden | Aware lead | Aware full | Guard hidden | Guard lead | Guard full |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| West | Kolar | 21 | 24 | 46 | 25 | 42 | 38 | 50 | 34 | 49 | 50 |
| West | Eisenberg | 44 | 1 | 17 | 47 | 39 | 50 | 50 | 44 | 50 | 50 |
| West | Novak | 15 | 10 | 35 | 21 | 30 | 30 | 49 | 32 | 41 | 50 |
| East | Kolar | 29 | 2 | 44 | 9 | 14 | 36 | 50 | 28 | 23 | 48 |
| East | Eisenberg | 19 | 4 | 41 | 30 | 45 | 29 | 50 | 29 | 37 | 42 |
| East | Novak | 28 | 4 | 30 | 24 | 5 | 18 | 50 | 30 (9D) | 41 (2D) | 47 |

Cell entries are outright wins out of 50, with draws identified where present. Better/worse counts compare the revised and original queues against the same actual opponent queue in each reached state, using the long-horizon board evaluation. Equal values account for the remaining changed drafts. Win lifts compare full campaigns. For prefix-only the table uses stock hidden so it can be compared directly with the legacy experiment. Its lift against the exact same active selector on hidden is **−6.33 pp**.

**The −37.00 pp came from the lab policy.** Holding the old public prefix fixed and changing candidate/evaluation logic alone restored **156/300** wins from **45/300**. Giving the same selector plausible unseen continuations added **45** wins, from **156/300 to 201/300**, and reduced worse edits from **666 to 489**. A modeled lead tail matched the actual queue up to permutation in **1,700/2,764 turns (61.51%)**. The guard reduced worse changes to **103/580**, from **489/1,482** for the unguarded lead. The continuation-aware full-open policy won **299/300** and improved its evaluation on all **1,507** edits. Legacy full-open’s **213/300** and West-vs-Eisenberg **17/50** were mainly a ceiling of that shallow objective.

The prefix can still be misleading on the actual board. On `2900001`, turn nine, West saw Novak reinforce Vác. Swapping a Vác attack for a Ford strike raised the forecast supplied-land margin **−2 → 0**. East’s invisible follow-up reinforced Bánya and assaulted Csepel. Resolving the same two drafts against East’s full queue made the margin **−2 → −5**, and East won. Covering a seen departure can also cost Bread or expose the second corridor. A player can ignore that clue and keep the blind draft. This audit models one-player decision policies and does not establish how often human players will follow a misleading forecast.

**Switch normal play to `hidden` at structural lock.** Both stronger lead policies still fail the **±15 pp per-cell** gate. The unguarded lead raised East’s win rate against Kolar by **44 pp**. The guarded lead raised West’s Kolar matchup by **30 pp** and West’s Novak matchup by **18 pp**. Complete disclosure raised the guarded aggregate by **30.00 pp** and the unguarded aggregate by **41.33 pp**. Keep `full_open` as a lab control. Keep the original lead reveal as an explicit showcase option for the seed-1887 lesson.

Set `configDefaults.telegraph.mode: 'hidden'` in [layout.js](src/layout.js), and use the existing telegraph override for the showcase. In [rules.js](src/rules.js:792), conceal whether the rival passed in hidden mode so the live projection matches the tested hidden information. In [ui.js](src/ui.js:281), give hidden and full-open forecasts their own labels and change the telegraph popover and draft ribbon. Hidden comparisons can say “Estimate vs current garrison” and “Rival orders are sealed.” Keep the already committed complete queue private until dispatch. Update the dispatch sequence in [RULES.md](RULES.md:67). Recheck West forecasts, East staged trains and dispatch receipts against all three modes.

On the fresh block `3762000–3762049`, the qualitative result held. Prefix-only won **147/300 (49.00%)** versus **173/300 (57.67%)** stock blind. Aware lead won **196/300 (65.33%)** versus **179/300 (59.67%)** aware hidden (**+5.67 pp**). Guard lead won **233/300 (77.67%)** versus **195/300 (65.00%)** guard hidden (**+12.67 pp**). Draws count separately here. Aware lead changed **1,483** drafts and worsened **468**. Guard lead changed **554** and worsened **91**. The aggregate hid swings in both directions.

| Bank | Rival | Blind stock | Prefix only | Aware hidden | Aware lead | Guard hidden | Guard lead | Aware lift | Guard lift |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| West | Kolar | 31 | 19 | 36 | 28 | 36 | 40 | -16 pp | +8 pp |
| West | Eisenberg | 46 (1D) | 49 | 44 | 50 | 46 (1D) | 50 | +12 pp | +8 pp |
| West | Novak | 24 | 27 | 33 | 35 | 36 | 43 | +4 pp | +14 pp |
| East | Kolar | 19 | 6 | 14 | 31 | 19 | 19 | +34 pp | 0 pp |
| East | Eisenberg | 21 | 26 | 46 | 29 | 29 | 41 | -34 pp | +24 pp |
| East | Novak | 32 | 20 (1D) | 6 | 23 | 29 (4D) | 40 (1D) | +34 pp | +22 pp |

## 4. Structural-lock knobs

A fixed **900 games per row**, 100 per ordered doctrine pairing on seeds `1887000–1887099`. Stocks and rival weights are those of Champion v4. The first stock row uses uniform matchup weighting. The full 1,500-match release reproduction used 300 per mirror and 100 per mixed matchup, yielding **53.73% West, 52.39% pooled mirrors, 48.07% conquest, 1.20% draws, 71.87% pockets and 90.53% morale flips**. All rows in the knob grid keep the seed-1887 Kolar opening.

| Configuration | West core | West pooled mirrors | Individual West mirrors %, Kolar / Eisenberg / Novak | Conquest | Capital / territory endings | Draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock 10 turns / 11 provinces | 492% | 54.17% | 54.00 / 69.00 / 39.50 | 442/900 · 49.11% | 120 / 322 | 10 · 1.11% |
| Monitor +1 river fire | 523% | 58.17% | 79.00 / 36.00 / 59.50 | 356/900 · 39.56% | 57 / 299 | 2 · 0.22% |
| Winter −1 per cut dawn | 493% | 57.00% | 60.50 / 71.00 / 39.50 | 431/900 · 47.89% | 83 / 348 | 8 · 0.89% |
| 5 lamps +1 / 0 lamps −1 | 483% | 48.17% | 64.50 / 39.00 / 41.00 | 338/900 · 37.56% | 111 / 227 | 2 · 0.22% |
| +1 at five only | 484% | 48.50% | 64.50 / 39.00 / 42.00 | 347/900 · 38.56% | 105 / 242 | 2 · 0.22% |
| −1 at zero only | 504% | 54.83% | 53.00 / 71.00 / 40.50 | 403/900 · 44.78% | 122 / 281 | 10 · 1.11% |
| Monitor + winter + lamps | 501% | 51.50% | 51.50 / 48.00 / 55.00 | 379/900 · 42.11% | 73 / 306 | 2 · 0.22% |
| 8 turns / 10 provinces / earlier frost | 540% | 60.00% | 87.00 / 52.50 / 40.50 | 333/900 · 37.00% | 4 / 329 | 46 · 5.11% |
| 10 turns / 12 provinces | 491% | 54.83% | 56.00 / 69.00 / 39.50 | 359/900 · 39.89% | 173 / 186 | 7 · 0.78% |

| Configuration | Pocket | Morale flip | Iron bridge | Ford | Quays | Gorge | Supply restored | Trade games | Mean turns |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock 10 turns / 11 provinces | 75.22% | 90.44% | 99.00% | 20.00% | 100.00% | 34.33% | 35.11% | 45/900 | 9.09 |
| Monitor +1 river fire | 74.67% | 91.67% | 99.78% | 22.78% | 100.00% | 18.22% | 45.89% | 2/900 | 8.93 |
| Winter −1 per cut dawn | 75.22% | 87.00% | 99.00% | 21.56% | 100.00% | 34.67% | 38.00% | 45/900 | 9.21 |
| 5 lamps +1 / 0 lamps −1 | 60.44% | 98.33% | 100.00% | 34.56% | 100.00% | 24.22% | 22.78% | 459/900 | 9.41 |
| +1 at five only | 61.33% | 98.22% | 100.00% | 35.44% | 100.00% | 23.67% | 22.67% | 460/900 | 9.37 |
| −1 at zero only | 77.33% | 90.33% | 99.00% | 22.44% | 100.00% | 37.67% | 37.67% | 41/900 | 9.24 |
| Monitor + winter + lamps | 80.33% | 96.67% | 100.00% | 33.56% | 100.00% | 29.56% | 35.33% | 257/900 | 9.38 |
| 8 turns / 10 provinces / earlier frost | 54.11% | 90.11% | 99.67% | 33.22% | 100.00% | 10.33% | 23.44% | 12/900 | 7.46 |
| 10 turns / 12 provinces | 80.78% | 91.44% | 99.33% | 18.56% | 100.00% | 32.33% | 35.33% | 40/900 | 9.38 |

Rates above use all 900 games. The optional diagnostic uses a second set of 180 games per row with 20 per matchup from `3762000`. The first Port holder is evaluated only in games where someone took the Port on turn one. The lamp figures track the first departure advantage specifically caused by the lamp rule after removing the effects of the Loop, double hub and slot cap.

| Configuration | Turn-one Port holder wins | Any naval strength added / affected battles | Winter loss occurred / attrition events | First lamp departure advantage wins |
| --- | ---: | ---: | ---: | ---: |
| Stock | 69/96 | — | — | — |
| Naval | 68/96 | 177/180 games / 577 | — | — |
| Winter | 71/96 | — | 78/180 games / 126 | — |
| Lamps | 48/96 | — | — | 57/144 |
| Combined | 58/96 | 177/180 games / 561 | 77/180 games / 113 | 108/164 |

### Lock decisions

- **ON — Stock ten turns and eleven provinces.** This keeps the late return routes open and preserves the three-phase calendar. Keep `prestigeBaseOffset: 6`, two-regiment reinforcement, and the existing Bread/morale rules. Hold **12 provinces OFF**. It changed **322 → 186** territory endings and **120 → 173** capital endings without a clear payoff for moving the threshold.
- **OFF — `naval_danube` and `combat.portNavalSupport: 1`.** The Port flags combat across the river network, including lanes away from Free Port. That raised West to **58.22%**, put Kolar and Eisenberg mirrors at **79.00%** and **36.00%**, and dropped Gorge use from **34.33% to 18.22%**. Early Port ownership was about as predictive as stock on the second panel. The bonus changes hundreds of blows without buying the board a broader fight. Keep the Maros as visual theater.
- **OFF — `brutal_winter` and `combat.winterCutAttrition: 1`.** The frost rule fired in **78/180** diagnostic games. It created localized loss with no change in main-panel pocket frequency. The Ford gained **1.56 pp**, while Iron, Quays and Gorge were roughly flat. West Eisenberg moved from **69.00% to 71.00%** and Kolar crossed **60%**. Stock winter already cuts trade, opens the Ford and changes Bread rewards. Keep the counterplay window.
- **OFF — `total_war_lamps` and `moraleFiveExtraSlot`. CUT — the zero-lamp departure penalty from this lock.** The five-lamp reward alone accounts for nearly the entire preset shift. Lamps gained **14.56 pp** at the Ford but lost **14.78 pp** of pockets and **11.56 pp** of conquest. Trade appeared in **459/900** games versus **45/900** at stock. The first extra-departure edge converted **57/144** times with Lamps alone. The evidence fits a different economy with longer contests. The zero-only penalty worsened overall West balance to **56.56%** and left Eisenberg at **71.00%**, while charging a parallel train penalty where low morale already cuts strength and volunteers.
- **CUT — `danube_spicy` from the lock candidate list.** It produced the strongest corridor mix of the preset bundles, **33.56% Ford**, **29.56% Gorge**, and **80.33% pockets**. All three mirror means landed in **48.00–55.00%**, with overall West still **55.78%**. The first lamp departure edge converted **108/164**, compared with **57/144** under lamps alone. That is an association. Stacking the three changes makes the stronger position harder to diagnose from an ordinary battle card and obscures which rule created the extra drama.
- **CUT — `blitz_8turn` for this campaign.** It raised West to **62.56%**, the Kolar mirror to **87.00%** and draws from **10 to 46**, while dropping capital endings from **120 to 4** and Gorge use to **10.33%**. The **7.46**-turn mean came with a substantially different win condition and early freeze. The current board earns its ten turns.

[Preset definitions](src/config.js:101) · [Supply, combat and season application](src/rules.js:508)

## Reproduction

Node **v25.8.1**, at `ef38503880f9450e9f18ce192b48d95afc2f8ffd`. The scratch runner uses child processes and a deadline that kills its own children. It imports the committed engine at its normal entry point, uses config overrides, and loads planner variants from in-memory source. Every simulated queue is checked by the engine. The larger tables run without the lab’s expensive cross-audits of every line of accounting. The engine and rival’s targeted test files passed **40/40** separately. The simulations do not measure human fun or validate the live UI.

Extract the embedded runner to a scratch file. The reported tables use outright wins for rote/reveal and half credit for draws in all core and mirror scores. Pockets exclude terminal turns and capital tiles. Corridor shares mean at least one battle on the named crossing. Morale flips compare battle capture with the same committed orders under neutral morale. Seed windows are start-inclusive. Mixed counts in a core grid are per ordered matchup.

```bash
report=playtests/v4-optimizer.md
awk '/^\/\/ BI_OPT_V4_SOURCE_BEGIN$/{copy=1;next} /^\/\/ BI_OPT_V4_SOURCE_END$/{exit} copy' "$report" > /tmp/bi_opt_v4_main.mjs
node --check /tmp/bi_opt_v4_main.mjs

BI_SECONDS=40 node /tmp/bi_opt_v4_main.mjs mech
BI_SECONDS=25 node /tmp/bi_opt_v4_main.mjs trace 1 2900000 baseline adaptive,split-front
BI_CHILDREN=4 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs rote 50 2900000 quay-rush,ford-ambush,works-trade,bread-bunker,split-front,quay-cut,forced-quay
BI_CHILDREN=4 BI_SECONDS=1050 node /tmp/bi_opt_v4_main.mjs rote 120 3762000 split-front,forced-quay
BI_CHILDREN=4 BI_SECONDS=1050 node /tmp/bi_opt_v4_main.mjs hybridControl 120 3762000 baseline
BI_CHILDREN=3 BI_SECONDS=900 node /tmp/bi_opt_v4_main.mjs counters 60 3762000
BI_CHILDREN=3 BI_SECONDS=850 node /tmp/bi_opt_v4_main.mjs rote 50 2900000 split-front splitReply
BI_CHILDREN=4 BI_SECONDS=850 node /tmp/bi_opt_v4_main.mjs splitScreen 50 2900000 islandReply0.1,islandReply0.18,islandReply0.25,islandReply0.35,islandReply0.45
BI_CHILDREN=4 BI_SECONDS=950 node /tmp/bi_opt_v4_main.mjs splitScreen 60 3762000 kIsland,earlyIsland2w0.18,earlyIsland2w0.25,earlyIsland2w0.35,earlyIsland3w0.25
BI_CHILDREN=3 BI_SECONDS=900 node /tmp/bi_opt_v4_main.mjs rote 100 3762000 split-front earlyRisk
BI_CHILDREN=3 BI_SECONDS=850 node /tmp/bi_opt_v4_main.mjs rote 100 3762000 split-front splitGuard

BI_CHILDREN=3 BI_SECONDS=950 node /tmp/bi_opt_v4_main.mjs core 300 1887000 baseline 100
BI_CHILDREN=4 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs diag 150 1887000 baseline,bankSwap,swapIncome,swapArmy,symmetricEast,symmetricWest,noJitter,canonicalJitter
BI_CHILDREN=5 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs screen 100 1887000 baseline,risk0.22,risk0.32,risk0.52,risk0.62,risk0.72,pressure1.18,pressure1.32,pressure1.55,pressure1.62,port0.9,port1.2,port1.5,port1.77,centre0.29,centre0.55,centre1.15,centre1.45,garrison0.9,garrison1.05,garrison1.36,city1.25,city1.4,loop1.06,loop1.22,north0.88,north1.55,cut1.15,cut1.45,startGrain,eastGrain,westGrain,offset5,offset7,westFortOff,eastFarmMan
BI_CHILDREN=6 BI_SECONDS=1450 node /tmp/bi_opt_v4_main.mjs core 150 1887000 risk0.32,pressure1.18,port1.2 80
BI_CHILDREN=5 BI_SECONDS=1200 node /tmp/bi_opt_v4_main.mjs core 300 3762000 baseline,risk0.32 100
BI_CHILDREN=4 BI_SECONDS=1300 node /tmp/bi_opt_v4_main.mjs core 300 1887000 port1.2 100
BI_CHILDREN=4 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs core 250 3762000 port1.2 100
BI_CHILDREN=6 BI_SECONDS=1650 node /tmp/bi_opt_v4_main.mjs core 100 3762000 kjointport,kjointrisk,kjointpressure,islandReply0.25,kIsland 60
BI_CHILDREN=4 BI_SECONDS=1450 node /tmp/bi_opt_v4_main.mjs core 120 3762000 earlyRisk 90
BI_CHILDREN=4 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs core 120 3762000 splitGuard 90
BI_CHILDREN=4 BI_SECONDS=1050 node /tmp/bi_opt_v4_main.mjs core 120 3762000 splitGuardPort 90
BI_CHILDREN=4 BI_SECONDS=1300 node /tmp/bi_opt_v4_main.mjs core 300 1887000 splitGuardPort 100
BI_CHILDREN=5 BI_SECONDS=1300 node /tmp/bi_opt_v4_main.mjs core 250 3762000 splitGuardPort 100
BI_CHILDREN=3 BI_SECONDS=900 node /tmp/bi_opt_v4_main.mjs rote 100 3762000 split-front splitGuardPort

BI_CHILDREN=5 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs reveal 50 2900000 hidden,oldLead,oldFull,awareHidden,awareLead,awareFull,guardHidden,guardLead,guardFull
BI_CHILDREN=3 BI_SECONDS=900 node /tmp/bi_opt_v4_main.mjs reveal 50 2900000 prefixLead
BI_CHILDREN=4 BI_SECONDS=1150 node /tmp/bi_opt_v4_main.mjs reveal 50 3762000 hidden,prefixLead,awareHidden,awareLead,guardHidden,guardLead

BI_CHILDREN=5 BI_SECONDS=1250 node /tmp/bi_opt_v4_main.mjs core 100 1887000 baseline,naval_danube,brutal_winter,total_war_lamps,danube_spicy,blitz_8turn,lampPos,lampNeg,threshold12 100
BI_CHILDREN=4 BI_SECONDS=1050 node /tmp/bi_opt_v4_main.mjs knobDiag 20 3762000 baseline,naval_danube,brutal_winter,total_war_lamps,danube_spicy 20
node --test --test-timeout=30000 tests/rival.test.js tests/rules.test.js
rm /tmp/bi_opt_v4_main.mjs
```

<details>
<summary>Deterministic Node runner</summary>

```js
// BI_OPT_V4_SOURCE_BEGIN
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createEngine, DEFAULT_CONFIG, PRESETS } from 'src/rules.js'
import { createRival, DOCTRINES } from 'src/rival.js'
import { createLab, liveReply } from 'lab/sim.js'

const ids = DOCTRINES.map(d => d.id)
const [K, I, N] = ids
const sides = ['west','east']
const other = s => s === 'west' ? 'east' : 'west'
const pair = (s, a, b) => s === 'west' ? [a,b] : [b,a]
const atk = o => ['march', 'assault'].includes(o.type)
const json = JSON.stringify
const same = (a,b) => json(a) === json(b)
const sum = xs => xs.reduce((a,b) => a+b, 0)
const root = 'src/'
const rivalSource = readFileSync(root + 'rival.js','utf8').replace("'./rules.js'", json(pathToFileURL(root + 'rules.js').href))
const editedRival = async src => (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).createRival
const mirror = { wFarm:'eFarm', wCap:'eCap', wNorth:'eNorth', wHub:'eHub', wWorks:'eWorks', papa:'kecskemet', visegrad:'nagymaros', island:'island', port:'port' }
for (const [a,b] of Object.entries(mirror)) mirror[b] = a
const mapOrder = o => ({...o, ...(o.from && {from:mirror[o.from]}), ...(o.to && {to:mirror[o.to]})})
const absKey = q => q.map(({type,from='',to='',n=''})=>[type,from,to,n].join(':')).join('|')
const relKey = (q,s) => absKey(s==='west' ? q : q.map(mapOrder))
const orderWanted = [{type:'assault',from:'eWorks',to:'port',n:3},{type:'bread'}]

const bankSwap = {
  map:{
    provinces:DEFAULT_CONFIG.map.provinces.map(p=>{
      const q=DEFAULT_CONFIG.map.provinces.find(q=>q.id===mirror[p.id])
      return {...p,terrain:q.terrain,regiments:q.regiments,structures:q.structures}
    })
  },
  economy:{
    starting:{west:DEFAULT_CONFIG.economy.starting.east,east:DEFAULT_CONFIG.economy.starting.west},
    nativeIncome:Object.fromEntries(Object.keys(DEFAULT_CONFIG.economy.nativeIncome).map(id=>[id,DEFAULT_CONFIG.economy.nativeIncome[mirror[id]]]))
  }
}
function addSplitReply(source) {
  const old='const replies = shortlist(enemy, planPool(enemy), 6, reinforcedThreat(enemy))'
  assert.ok(source.includes(old))
  return source.replace(old,`const replies = shortlist(enemy, planPool(enemy), 6, reinforcedThreat(enemy))
    if (state.turn === 1 && chosen === 'adaptive') {
      const orders = [
        { type: 'march', from: mine.foe === 'west' ? 'wHub' : 'eHub', to: centre, n: 4 },
        { type: 'assault', from: mine.foe === 'west' ? 'wWorks' : 'eWorks', to: portId, n: 3 }
      ]
      if (engine.inspect(state, mine.foe, orders).ok && !replies.some(reply => queueKey(reply.orders) === queueKey(orders))) {
        replies.push({ orders })
      }
    }`)
}
function splitPrior(source,fraction) {
  const old='const value = risk * worst + (1 - risk) * sum / replies.length + jitter * seededTie(seed + queueKey(orders))'
  assert.ok(source.includes(old))
  return source.replace(old,`const base = risk * worst + (1 - risk) * sum / replies.length
      const split = state.turn === 1 && chosen === 'adaptive' ? [
        { type: 'march', from: mine.foe === 'west' ? 'wHub' : 'eHub', to: centre, n: 4 },
        { type: 'assault', from: mine.foe === 'west' ? 'wWorks' : 'eWorks', to: portId, n: 3 }
      ] : null
      const scenario = split ? preview(state, player, orders, split) : null
      const value = (scenario?.ok ? base * (1 - ${fraction}) + ${fraction} * valueAfter(mine, scenario.next) : base)
        + jitter * seededTie(seed + queueKey(orders))`)
}
function islandBreadReply(source,fraction) {
  const old='const value = risk * worst + (1 - risk) * sum / replies.length + jitter * seededTie(seed + queueKey(orders))'
  assert.ok(source.includes(old))
  return source.replace(old,`const base = risk * worst + (1 - risk) * sum / replies.length
      const capital = capitals[mine.foe]
      const guards = state.provinces[centre]?.owner === mine.foe && enemy.threatened[centre] > 0 ? [
        { type: 'bread' },
        { type: 'reinforce', from: capital, to: centre, n: Math.min(rails.maxReinforceMen, state.provinces[capital].regiments - 1) }
      ] : null
      const scenario = guards ? preview(state, player, orders, guards) : null
      const value = (scenario?.ok ? base * (1 - ${fraction}) + ${fraction} * valueAfter(mine, scenario.next) : base)
        + jitter * seededTie(seed + queueKey(orders))`)
}
const playoff = {
  splitReply:{edit:addSplitReply},
  bankSwap:{config:bankSwap},
  swapIncome:{config:{economy:{nativeIncome:bankSwap.economy.nativeIncome}}},
  swapArmy:{config:{map:bankSwap.map}},
  symmetricEast:{config:{
    map:{provinces:DEFAULT_CONFIG.map.provinces.map(p=>p.owner==='west'||p.id==='visegrad'?bankSwap.map.provinces.find(q=>q.id===p.id):p)},
    economy:{
      starting:{west:DEFAULT_CONFIG.economy.starting.east},
      nativeIncome:{wFarm:{grain:1,steel:0,shells:0},wNorth:{grain:0,steel:1,shells:0}}
    }
  }},
  symmetricWest:{config:{
    map:{provinces:DEFAULT_CONFIG.map.provinces.map(p=>p.owner==='east'||p.id==='nagymaros'?bankSwap.map.provinces.find(q=>q.id===p.id):p)},
    economy:{
      starting:{east:DEFAULT_CONFIG.economy.starting.west},
      nativeIncome:{eFarm:{grain:2,steel:0,shells:0},eNorth:{grain:0,steel:0,shells:0}}
    }
  }},
  offset5:{config:{clock:{prestigeBaseOffset:5}}},
  offset7:{config:{clock:{prestigeBaseOffset:7}}},
  startGrain:{config:{economy:{starting:{east:{grain:5}}}}},
  eastGrain:{config:{economy:{nativeIncome:{eFarm:{grain:2}}}}},
  westGrain:{config:{economy:{nativeIncome:{wFarm:{grain:1}}}}},
  westFortOff:{config:{map:{provinces:DEFAULT_CONFIG.map.provinces.map(p=>p.id==='wNorth'?{...p,structures:[]}:p)}}},
  eastFarmMan:{config:{map:{provinces:DEFAULT_CONFIG.map.provinces.map(p=>p.id==='eFarm'?{...p,regiments:2}:p.id==='eNorth'?{...p,regiments:1}:p)}}},
  swapNorth:{config:{map:{edges:DEFAULT_CONFIG.map.edges.map(e=>e.from==='wFarm'&&e.to==='wNorth'?{...e,from:'wCap'}:e)}}},
  delayedQuay:{config:{combat:{riverPenalty:2}}},
  threshold12:{config:{clock:{territoryWin:12}}},
  lampPos:{config:{homeFront:{moraleFiveExtraSlot:true}}},
  lampNeg:{config:{homeFront:{moraleZeroMinusSlot:true}}},
  noTrade:{config:{economy:{tradeSteelGain:0, tradeGrainGain:0}}},
  noJitter:{edit:s=>s.replace('state.turn === 1 ? 2.65 : 0.48','0')},
  canonicalJitter:{edit:s=>s.replace('const seed = `${state.seed}|${state.turn}|${player}|${chosen}|`','const seed = `${state.seed}|${state.turn}|${chosen}|`')
    .replace('seededTie(seed + queueKey(orders))','seededTie(seed + ('+relKey.toString()+')(orders,player))').replace('const SIDES', 'const mirror = '+json(mirror)+'; const absKey = '+absKey.toString()+'; const mapOrder = '+mapOrder.toString()+'; const SIDES')}
}
for(const fraction of [0.025,0.05,0.075,0.10,0.15,0.20,0.30]) playoff['splitPrior'+fraction]={edit:s=>splitPrior(s,fraction)}
for(const fraction of [0.05,0.15]) for(const port of [1.8,1.9,2.0,2.1,2.3])
  playoff['prior'+fraction+'port'+port]={edit:s=>splitPrior(s,fraction),weights:{[K]:{port}}}
for(const fraction of [0.10,0.18,0.25,0.35,0.45]) playoff['islandReply'+fraction]={edit:s=>islandBreadReply(s,fraction)}
for (const [field, values] of Object.entries({
  risk:[0.22,0.32,0.52,0.62,0.72], pressure:[1.18,1.32,1.55,1.62], port:[0.9,1.2,1.5,1.77],
  centre:[0.29,0.55,1.15,1.45], garrison:[0.9,1.05,1.36], city:[1.25,1.40], loop:[1.06,1.22], north:[0.88,1.55], cut:[1.15,1.45]
})) for (const v of values) playoff[field+v] = {weights:{[I]:{[field]:v}}}

const expose = s => {
  function change(from,to){ assert.ok(s.includes(from),from); s=s.replace(from,to) }
  change('function planPool(view) {','function planPool(view, prefix = []) {')
  change('const root = { orders: [], value: 0, projected: null }','const root = { orders: prefix, value: 0, projected: prefix.length ? engine.inspect(state, side, prefix) : null }')
  change('Math.min(state[side].slots, CAPS.slots, rails.maxSlots) + 1','Math.min(root.projected?.slots ?? state[side].slots, CAPS.slots, rails.maxSlots) + 1')
  change('if (depth === 0 || depth === 1) {','if (depth === 0 || depth === 1) {')
  change('if (bread && state[side].slots >= 2','if (!prefix.length && bread && state[side].slots >= 2')
  change('if (danger) {','if (!prefix.length && danger) {')
  change('if (strongestCapitalStrike) {','if (!prefix.length && strongestCapitalStrike) {')
  change('return { DOCTRINES, weights, plan }', `function model(state, side, prefix) {
    const view = context(state, side, OPPONENT_STYLE, engine.getSupplyStatus(state))
    const pool = planPool(view, prefix)
    return shortlist(view, pool, 10).map(entry => entry.orders)
  }
  function evaluate(state, side, next) {
    return valueAfter(context(state, side, weights.adaptive, engine.getSupplyStatus(state)), next)
  }
  function evaluator(state, side) {
    const view = context(state, side, weights.adaptive, engine.getSupplyStatus(state))
    return next => valueAfter(view, next)
  }
  return { DOCTRINES, weights, plan, model, evaluate, evaluator }`)
  return s
}

for(const [field,v] of [['risk',0.32],['pressure',1.18],['port',1.2]]) {
  playoff['joint'+field]={edit:s=>islandBreadReply(s,0.25),weights:{[I]:{[field]:v}}}
  playoff['kjoint'+field]={edit:s=>islandBreadReply(s,0.25).replace("state.provinces[centre]?.owner === mine.foe &&", "chosen === 'adaptive' && state.provinces[centre]?.owner === mine.foe &&"),weights:{[I]:{[field]:v}}}
}
playoff.kIsland = {edit:s=>islandBreadReply(s,0.25).replace("state.provinces[centre]?.owner === mine.foe &&", "chosen === 'adaptive' && state.provinces[centre]?.owner === mine.foe &&")}
for(const fraction of [0.18,0.25,0.35]) for(const cutoff of [2,3]) {
  playoff['earlyIsland'+cutoff+'w'+fraction]={edit:s=>islandBreadReply(s,fraction).replace("state.provinces[centre]?.owner === mine.foe &&", "chosen === 'adaptive' && state.turn <= "+cutoff+" && state.provinces[centre]?.owner === mine.foe &&")}
}
playoff.earlyRisk={weights:{[I]:{risk:0.32}},edit:playoff['earlyIsland2w0.25'].edit}
playoff.splitGuard = {weights:{[I]:{risk:0.32}}, edit:s=>islandBreadReply(s,0.25).replace("state.provinces[centre]?.owner === mine.foe &&", "chosen === 'adaptive' && state.turn === 2 && state[mine.foe].morale < state[player].morale && state.provinces[portId]?.owner === null && state.provinces[centre]?.owner === mine.foe &&")}
playoff.splitGuardPort = {edit:playoff.splitGuard.edit, weights:{[I]:{port:1.2}}}
const cache = new Map()
async function setup(variant) {
  if (cache.has(variant)) return cache.get(variant)
  const spec = playoff[variant] ?? {config:PRESETS[variant]}
  const engine = createEngine(spec.config)
  const factory = spec.edit ? await editedRival(spec.edit(rivalSource)) : createRival
  const sources = {engine, plan:factory(engine,spec.weights).plan, lab:createLab(engine,spec.weights)}
  cache.set(variant,sources)
  return sources
}
function tally(game, side='west') { return game.winner===side?1:game.winner==='draw'?.5:0 }
function empty() { return {n:0,w:0,d:0,capital:0,territory:0,armistice:0,pocket:0,morale:0,centre:0,north:0,south:0,gorge:0,restored:0,cutCombat:0,ice:0,iceGame:0,port:0,turns:0,turn4:0,turn4n:0,openingLead:0,sameScoreEnding:0,firstTurnWins:0,changes:0,better:0,worse:0,predictFinite:0,tailPresent:0,scenarios:0,decisions:0,idealGate:0} }
function add(t,g,s='west') {
  t.n++; t.w+=Number(g.winner===s); t.d+=Number(g.winner==='draw'); t[g.victory]++
  t.turns+=g.turn
  t.turn4+=g.turn4??0; t.turn4n+=Number(g.turn4!==null && g.turn4!==undefined)
  t.openingLead+=g.openingLead??0
  t.sameScoreEnding+=Number(g.victory==='armistice' && g.score===0)
  for(const f of ['pocket','centre','north','south','gorge','restored','cutCombat','ice','iceGame','port']) t[f]+=Number(Boolean(g.stats?.[f]))
  t.morale+=Number(Boolean(g.stats?.living))
  for(const f of ['changes','better','worse','predictFinite','tailPresent','scenarios','decisions','idealGate']) t[f]+=g.extra?.[f]??0
}
function mix(a,b) { for(const f of Object.keys(a)) a[f]+=b[f] }
const label = a => ({[K]:'K',[I]:'E',[N]:'N'})[a]??a
const pct = (a,b) => (100*a/b).toFixed(2)
const score = t => pct(t.w+t.d/2,t.n)
const stats = t => ['n','w','d','capital','territory','armistice','pocket','morale','centre','north','south','gorge','restored','cutCombat','ice','iceGame','port','turns','turn4','turn4n','openingLead','sameScoreEnding','firstTurnWins','changes','better','worse','predictFinite','tailPresent','scenarios','decisions','idealGate'].map(f=>t[f])
const cols = Object.keys(empty())
assert.equal(cols.length,stats(empty()).length)
const op = (e,p) => {const state=e.createGame(1887);const q=p(state,'east',K).orders;return [same(q,orderWanted),q,e.projectPublicPlan(state,'east',q).sealedSlots]}

const option = process.argv[2]
if (option==='child') {
  let chain = Promise.resolve()
  process.on('message',job=>{
    chain=chain.then(()=>part(job)).then(process.send.bind(process)).catch(e=>{console.error(e.stack); process.exit(1)})
  })
  process.on('disconnect',()=>{chain.then(()=>process.exit(0))})
} else {
  const duration = +(process.env.BI_SECONDS ?? 1400)
  const children = []
  const timer = setTimeout(()=>{for(const c of children)c.kill();console.error('watchdog deadline');process.exit(124)}, duration*1000).unref()
  try { await main(children) }
  catch(e){ console.error(e.stack); process.exitCode=1 }
  finally { clearTimeout(timer); for(const c of children) if(c.connected)c.disconnect() }
}

async function main(children) {
  const numeric = (i,d) => Number(process.argv[i]??d)
  const jobs = []
  const addRow = (variant,a,b,count,first,more={}) => {
    const center = {variant,a,b,...more}
    const id=[variant,label(a),label(b),more.side??'',more.policy??''].join('/')
    for(let i=0;i<count;i+=10) jobs.push({...center,id,count:Math.min(count-i,10),first:first+i})
  }
  const variants=(process.argv[5]??'baseline').split(',')
  const roteVariant=process.argv[6]??'baseline'
  const n=numeric(3,60), first=numeric(4,1887000)
  if (['core','mirror','screen','diag','knobDiag'].includes(option)) {
    for(const variant of variants) {
      const {engine,plan}=await setup(variant)
      console.log('OPEN',variant,json(op(engine,plan)))
    }
    for(const variant of variants) for(const a of ids) for(const b of ids){
      if(['screen','diag'].includes(option)&&(a!==I||b!==I)||option==='mirror'&&a!==b)continue
      addRow(variant,a,b,a===b?n:numeric(6,n),first,{diagnose:option==='diag'?true:option==='knobDiag'?'knob':false})
    }
  } else if(option==='rote') {
    for(const side of sides) for(const script of variants) for(const rival of ids) {
      addRow(roteVariant,...pair(side,script,rival),n,first,{side})
    }
  } else if(option==='splitScreen') {
    for(const variant of variants){
      const {engine,plan}=await setup(variant)
      console.log('OPEN',variant,json(op(engine,plan)))
      if(n) addRow(variant,K,'split-front',n,first,{side:'east'})
    }
  } else if(option==='hybridControl') {
    for(const side of sides) for(const rival of ids){
      addRow(variants[0],...pair(side,K,rival),n,first,{side})
    }
  } else if(option==='counters') {
    for(const side of sides) for(const rival of ['counter-assault','counter-hold']) {
      addRow('baseline',...pair(side,'split-front',rival),n,first,{side})
    }
  } else if(option==='reveal') {
    for(const side of sides) for(const rival of ids) for(const policy of variants) {
      addRow(process.argv[6]??'baseline',...pair(side,K,rival),n,first,{side,policy})
    }
  } else if(option==='trace') {
    const {engine,plan}=await setup(variants[0])
    const scripts=(process.argv[6]??'adaptive,split-front').split(',')
    const game=await custom(engine,plan,first,...scripts)
    console.log('TRACE',json(game))
    return
  } else if(option==='mech') { await mechanics(); return }
  else throw new Error(option)
  const all = new Map()
  console.log('COLUMNS', cols.join(','))
  console.log('RUN', option, 'jobs', jobs.length, 'games',sum(jobs.map(j=>j.count)))
  let cursor=0, done=0
  await Promise.all(Array.from({length:Math.min(jobs.length, +(process.env.BI_CHILDREN??14))},()=>{
    const child=fork(new URL(import.meta.url),['child'],{stdio:['ignore','ignore','inherit','ipc']})
    children.push(child)
    return new Promise((resolve,reject)=>{
      let pending
      const next=()=>{
        pending=jobs[cursor++]
        if(pending)child.send(pending)
        else {child.disconnect();resolve()}
      }
      child.on('error',reject)
      child.on('exit',(code,signal)=>{if(pending)reject(new Error('child exited '+code+'/'+signal+' '+pending.id))})
      child.on('message',reply=>{
        let row=all.get(pending.id)
        if(!row){row={t:empty(),examples:[],opStats:{},seen:0};all.set(pending.id,row)}
        mix(row.t,reply.t)
        for(const [key,v] of Object.entries(reply.opStats??{})){if(!row.opStats[key])row.opStats[key]=[0,0,0,0];v.forEach((x,i)=>row.opStats[key][i]+=x)}
        for(const entry of reply.examples) if(row.examples.length<4)row.examples.push(entry)
        row.seen+=reply.t.n
        const group=option==='core'?pending.variant:pending.id
        const complete = jobs.filter(j=>option==='core'?j.variant===group:j.id===group).every(j=>j.finished||j===pending)
        pending.finished=true
        if(complete){
          const matches=[...all].filter(([key])=>option==='core'?key.startsWith(group+'/'):key===group)
          for(const [key,{t}] of matches)console.log('DONE',key,score(t),stats(t).join(','))
        }
        if(++done%100===0)console.log('PROGRESS',done,jobs.length)
        next()
      })
      next()
    })
  }))
  for(const [key,{t,examples,opStats}] of [...all].sort(([a],[b])=>a.localeCompare(b))) {
    console.log('ROW',key,score(t),stats(t).join(','))
    if(Object.keys(opStats).length)console.log('OPSTATS',key,json(opStats))
    if(examples.length)console.log('EX',key,json(examples.sort((a,b)=>a.seed-b.seed)))
  }
  const groups = new Map()
  for(const [key,{t}] of all) {
    const [v,a,b,s,p]=key.split('/')
    const gk = option==='reveal'?p:option==='rote'?'rote':v
    if(!groups.has(gk))groups.set(gk,{all:empty(),mirror:empty()})
    mix(groups.get(gk).all,t)
    if(a===b)mix(groups.get(gk).mirror,t)
  }
  for(const [key,{all,mirror}] of groups) console.log('TOTAL',key,score(all),score(mirror),stats(all).join(','))
}

async function part({variant,a,b,side,policy,first,count,diagnose}) {
  const {engine,plan,lab}=await setup(variant)
  const t=empty(), examples=[], opStats={}
  for(let seed=first;seed<first+count;seed++){
    let game
    if(['oldLead','oldFull','hidden'].includes(policy)) {
      game=lab.play(seed,a,b,{audit:false,responder:side,mode:policy==='oldLead'?'lead_train':policy==='oldFull'?'full_open':'hidden'})
      game.extra={changes:game.stats.changedOrders}
    }
    else if(policy||!ids.includes(a)||!ids.includes(b))game=await custom(engine,plan,seed,a,b,side,policy)
    else if(playoff[variant]?.edit)game=await custom(engine,plan,seed,a,b)
    else game=lab.play(seed,a,b,{audit:false,trace:diagnose==='knob'})
    add(t,game,side)
    if(diagnose==='knob'){
      const measures=knobWitness(engine,game)
      for(const [key,v] of Object.entries(measures)){
        const buckets=(opStats[key]??=[0,0,0,0]);v.forEach((x,i)=>buckets[i]+=x)
      }
    }
    if(diagnose===true && game.openings){
      const family=s=>JSON.parse(game.openings[s].exact).map(o=>o.type==='bread'?'B':o.type==='march'||o.type==='assault'?o.type[0].toUpperCase()+':'+(s==='east'?mirror[o.to]:o.to):o.type).join('+')
      const key=family('west')+' / '+family('east')
      const v=(opStats[key]??=[0,0,0,0])
      v[0]++;v[1]+=tally(game,'west');v[2]+=game.openingLead;v[3]+=Number(game.victory==='capital')
    }
    if(game.winner===side&&game.example&&examples.length<2)examples.push(game.example)
  }
  return {t,examples,opStats}
}

function knobWitness(engine,game){
  let s=engine.createGame(game.seed)
  let port=null, lamp=null, naval=0, attrition=0
  for(const turn of game.trace){
    const n=engine.resolve(s,turn.west,turn.east)
    const rec=n.history.at(-1)
    if(turn.turn===1)port=n.provinces.port.owner
    const resolve=m=>m>=4?1:m<=1?-1:0
    naval+=rec.battles.filter(b=>b.A>Math.max(0,b.n+resolve(s[b.side].morale)-Number(b.cutOrigin)-b.riverPenalty+b.barrage)).length
    attrition+=rec.events.filter(e=>e.kind==='cut'&&e.text.includes('winter isolation')).length
    if(!lamp&&rec.dawn){
      const normal=sides.map(side=>Math.min(4,2
        +Number(n.provinces[engine.config.map.capitals[side]].structures.includes('loop'))
        +Number(engine.config.map.hubs.every(id=>rec.dawn[side].supplied.includes(id)))))
      const gains=sides.map((side,i)=>n[side].slots-normal[i])
      if(gains[0]!==gains[1])lamp=gains[0]>gains[1]?'west':'east'
    }
    s=n
  }
  return {
    'Early Port holder matched winner':[Number(Boolean(port)),Number(port===game.winner),0,0],
    'First lamp slot advantage matched winner':[Number(Boolean(lamp)),Number(lamp===game.winner),0,0],
    'Naval effect games and battles':[Number(naval>0),naval,0,0],
    'Attrition effect games and events':[Number(attrition>0),attrition,0,0]
  }
}
function scriptQueue(e,s,side,script,plan) {
  const q=[], foe=other(side), own=side==='west'?'w':'e', rival=side==='west'?'e':'w'
  const cap=own+'Cap', works=own+'Works', hub=own+'Hub', north=own+'North', enemyCap=rival+'Cap'
  const localPass=side==='west'?'visegrad':'nagymaros', enemyPass=side==='west'?'nagymaros':'visegrad'
  const nextSouth=side==='west'?'kecskemet':'papa'
  const spot=s.provinces
  const season=e.getSeason(s.turn)
  const supply=e.getSupplyStatus(s)
  const add = o => o && e.inspect(s,side,[...q,o]).ok && Boolean(q.push(o))
  const donor = target => {
    const board=e.inspect(s,side,q).board
    const donors=[cap,works,hub,own+'Farm',north,side==='west'?'papa':'kecskemet',localPass,'island','port']
      .filter(from=>from!==target && board[from].owner===side)
      .map(from=>({type:'reinforce',from,to:target,n:Math.min(2,board[from].regiments-1)}))
      .filter(o=>o.n>0).sort((a,b)=>b.n-a.n)
    return donors.find(o=>e.inspect(s,side,[...q,o]).ok)
  }
  const advance=(origins,targets,{greedy=false,pay=true,cut=false}={})=>{
    const draft=e.inspect(s,side,q)
    const {board}=draft
    const mm=m=>m>=4?1:m<=1?-1:0
    const options=[]
    for(const [j,to] of targets.entries()) {
      if(board[to].owner===side)continue
      for(const from of origins) {
        const route=draft.routes.find(r=>r.open && (r.from===from&&r.to===to||r.to===from&&r.from===to))
        if(!route||board[from].owner!==side||board[from].regiments<2)continue
        const target=board[to]
        const g=target.owner ? target.regiments+mm(s[foe].morale)+Number(target.structures.includes('fort'))-Number(!supply[foe].supplied.includes(to)):1
        for(const type of pay?['march','assault']:['march']){
          const base=mm(s[side].morale)-route.riverPenalty-Number(!supply[side].supplied.includes(from))+(type==='assault'?2:0)
          for(const n of new Set([board[from].regiments-1,Math.max(1,g-base+1)])){
            if(n>=board[from].regiments)continue
            const margin=n+base-g
            if(!greedy&&margin<=0)continue
            const priority=(cut ? 5 : 9)*(targets.length-j) +
              (cut?3*Math.min(2,margin):Math.min(3,margin)) + (greedy ? n*.30 : -n*.08) - Number(type==='assault')*(greedy?.3:1)
            options.push({order:{type,from,to,n},priority})
          }
        }
      }
    }
    const a=options.sort((a,b)=>b.priority-a.priority).find(({order})=>e.inspect(s,side,[...q,order]).ok)
    return add(a?.order)
  }
  const southern=[enemyCap,nextSouth,rival+'Works','port',rival+'Hub',rival+'Farm','island',localPass]
  const all=Object.keys(spot)
  const openRush=()=>{add({type:'reinforce',from:cap,to:works,n:2});add({type:'assault',from:works,to:'port',n:5})}
  if(s.turn===1 && ['quay-rush','forced-quay'].includes(script)){openRush();return q}
  if(script==='forced-quay')return plan(s,side,K).orders
  if(s.turn===1&&script==='counter-assault'){add({type:'assault',from:hub,to:'island',n:4});add({type:'bread'});return q}
  if(s.turn===1&&script==='counter-hold'){add({type:'march',from:hub,to:'island',n:4});add({type:'bread'});return q}
  if(['counter-assault','counter-hold'].includes(script))return plan(s,side,K).orders
  if(script==='quay-rush'){
    if(s.turn===2&&spot.port.owner===side) {
      add({type:'bread'})
      if(!advance(['port',works],southern,{greedy:true}))add(donor('port'))
      return q
    }
    add({type:'bread'})
    if(!advance(all,southern,{greedy:true}))add(donor(spot.port.owner===side?'port':works))
    advance(all,southern,{greedy:true})
  } else if(script==='ford-ambush'){
    add({type:'bread'})
    if(s.turn<=3 && !s[side].spur) {
      if(s.turn===1)advance([hub,works],['island','port'])
      else add({type:'spur'})
    }
    if(s.turn>=4&&s.turn<=7&&spot[north].regiments<7)add(donor(north))
    if(s.turn>=8||s[side].spur)advance([north,localPass,enemyPass,rival+'North',rival+'Farm'],[enemyCap,rival+'Farm',rival+'North',enemyPass,localPass],{greedy:s.turn>=8})
    if(s.turn>=2)advance(all,[enemyCap,localPass,enemyPass,'island','port'])
  } else if(script==='works-trade'){
    if(s.turn===1){add({type:'assault',from:works,to:'port',n:3});add({type:'bread'});return q}
    if(s[side].grain<2)add({type:'tradeSteel'})
    add({type:'bread'})
    if(s.turn<=6) {
      if(s[side].steel<3 && s.turn<=5 && s[side].grain>=4)add({type:'tradeGrain'})
      add({type:'loop'})
      for(const to of [own+'Farm',side==='west'?'papa':'kecskemet',north])if(add({type:'works',to}))break
    }
    if(!advance(all,[enemyCap,rival+'Works',rival+'Hub','port','island',enemyPass,localPass,rival+'Farm']))add(donor(spot.port.owner===side?'port':hub))
  } else if(script==='bread-bunker'){
    add({type:'bread'})
    const threatened= e.getRoutes(s,foe).filter(r=>r.open).flatMap(r=>[[r.from,r.to],[r.to,r.from]])
      .filter(([from,to])=>spot[from].owner===foe&&spot[from].regiments>1&&spot[to].owner===side)
      .map(([from,to])=>({to, threat:spot[from].regiments-spot[to].regiments+(to===cap?5:0)}))
      .sort((a,b)=>b.threat-a.threat)[0]?.to ?? hub
    add({type:'fortify',to:threatened})
    add(donor(threatened))
    add({type:'loop'})
  } else if(script==='split-front') {
    if(s.turn===1){add({type:'march',from:hub,to:'island',n:4});add({type:'assault',from:works,to:'port',n:3});return q}
    add({type:'bread'})
    const t=[enemyCap,rival+'Hub',rival+'Works',enemyPass,'port','island',localPass,rival+'Farm',nextSouth]
    if(!advance(all,t))add(donor(spot.island.owner===side?'island':hub))
    advance(all,t)
  } else if(script==='quay-cut') {
    if(s.turn===1){add({type:'march',from:hub,to:'island',n:4});add({type:'bread'});return q}
    add({type:'bread'})
    const enemyOwned=supply[foe].supplied
    const cutPayoff=Object.fromEntries(enemyOwned.map(id=>{
      const masked={...s,provinces:{...spot,[id]:{...spot[id],owner:side}}}
      return [id,enemyOwned.length-e.getSupplyStatus(masked)[foe].supplied.length]
    }))
    const t=[enemyCap,rival+'Works',rival+'Hub','port',rival+'Farm',enemyPass,localPass,'island',nextSouth]
    t.sort((a,b)=>(cutPayoff[b]??0)-(cutPayoff[a]??0))
    if(!advance(all,t,{cut:true}))add(donor(spot.island.owner===side?'island':hub))
    advance(all,t,{cut:true})
  } else throw new Error(script)
  return q
}
function unique(qs){return [...new Map(qs.map(q=>[absKey(q),q])).values()]}
function orderShapes(engine,state,side,blind,helper){
  const prefix=blind.slice(0,-1)
  const important=(o)=>atk(o)||['bread','fortify','reinforce','loop'].includes(o.type)
  // Same candidates in every information treatment. No last-train replacement using an unobserved opponent plan.
  const value=helper.evaluator(state,side)
  const shortlist=(qs,limit)=>qs.map(q=>[q,value(engine.preview(state,...pair(side,q,[])).next)])
    .sort((a,b)=>b[1]-a[1]).slice(0,limit).map(([q])=>q)
  const singles=engine.legal(state,side).filter(important).map(o=>[o])
  const replacements=blind.length>1?engine.legal(state,side,prefix).filter(important).map(o=>[...prefix,o]):[]
  return unique([blind,...helper.model(state,side,[]).slice(0,6),...shortlist(singles,4),...shortlist(replacements,5)])
}
async function aware(engine,s,side,blind,publicPlan,policy,helper) {
  const foe=other(side)
  const prefix=publicPlan.publicOrders
  const guard=policy.startsWith('guard')
  const value=helper.evaluator(s,side)
  let scenarios
  if(policy==='prefixLead'||publicPlan.mode==='full_open'||publicPlan.mode==='lead_train'&&publicPlan.holds)scenarios=[prefix]
  else {
    const model=helper.model(s,foe,prefix)
    const complete=model.filter(q=>q.length>prefix.length)
    const distinct=q=>q.slice(prefix.length).map(o=>[o.type,o.from,o.to].join(':')).sort().join('|')
    const family=[...new Map(complete.reverse().map(q=>[distinct(q),q])).values()].reverse()
    const bread=family.find(q=>q.slice(prefix.length).some(o=>o.type==='bread'))
    const attack=family.find(q=>q.slice(prefix.length).some(atk))
    const defence=family.find(q=>q.slice(prefix.length).some(o=>['reinforce','fortify'].includes(o.type)))
    const build=family.find(q=>q.slice(prefix.length).some(o=>['loop','works','spur'].includes(o.type)))
    scenarios=unique([...(bread?[bread]:[]),...(attack?[attack]:[]),...(defence?[defence]:[]),...(build?[build]:[]),...family.slice(0,3),prefix])
  }
  const vals=q=>scenarios.map(guess=>value(engine.preview(s,...pair(side,q,guess)).next))
  const baseline=vals(blind)
  const rank=x=>0.65*sum(x)/x.length+0.35*Math.min(...x)
  const baseRank=rank(baseline)
  let best=blind, bestRank=baseRank
  for(const q of orderShapes(engine,s,side,blind,helper).slice(1)) {
    const x=vals(q)
    const v=rank(x)
    if(v>bestRank && (!guard || v>baseRank+1.75
       && Math.min(...x.map((r,i)=>r-baseline[i]))>=-2)) {best=q;bestRank=v}
  }
  return {best,scenarios,value}
}
async function custom(engine,plan,seed,a,b,side,policy) {
  let s=engine.createGame(seed), turn4=null, openingLead=0, example, helper
  let stats={}
  const extra={changes:0,better:0,worse:0,predictFinite:0,tailPresent:0,scenarios:0,decisions:0,idealGate:0}
  const history=[]
  if(policy){
    const f=await (globalThis.biExposedRival??=editedRival(expose(rivalSource)))
    helper=globalThis.biAware??=f(engine)
  }
  while(!s.winner){
    const turn=s.turn
    const orders={west:ids.includes(a)?plan(s,'west',a).orders:scriptQueue(engine,s,'west',a,plan),
                  east:ids.includes(b)?plan(s,'east',b).orders:scriptQueue(engine,s,'east',b,plan)}
    if(policy){
      const foe=other(side)
      const mode=policy.endsWith('Hidden')?'hidden':policy.endsWith('Lead')?'lead_train':'full_open'
      const blind=orders[side]
      const foeOrders=orders[foe]
      const publicPlan={mode,publicOrders:mode==='hidden'?[]:mode==='lead_train'?foeOrders.slice(0,1):foeOrders,holds:mode!=='hidden'&&!foeOrders.length}
      const reply=await aware(engine,s,side,blind,publicPlan,policy,helper)
      extra.decisions++;extra.scenarios+=reply.scenarios.length
      const orderedShape=q=>q.map(o=>[o.type,o.from,o.to,o.n]).sort().map(x=>x.join(':')).join('|')
      extra.tailPresent+=Number(reply.scenarios.some(q=>orderedShape(q)===orderedShape(foeOrders)))
      if(!same(blind,reply.best)){
        const blindValue=reply.value(engine.preview(s,...pair(side,blind,foeOrders)).next)
        const actualValue=reply.value(engine.preview(s,...pair(side,reply.best,foeOrders)).next)
        extra.changes++
        extra.better+=Number(actualValue>blindValue+1e-8)
        extra.worse+=Number(actualValue<blindValue-1e-8)
        orders[side]=reply.best
      }
    }
    const r=engine.preview(s,orders.west,orders.east)
    assert.ok(r.ok,r.reason)
    const rec=r.next.history.at(-1)
    assert.equal(rec.turn,turn)
    const {west,east}=rec.ledger
    if(turn===1)openingLead=west.supplied-east.supplied
    if(turn===4)turn4=r.next.west.score-r.next.east.score
    const moves=rec.battles
    const battleOn=(x,y)=>moves.some(m=>m.from===x&&m.to===y||m.from===y&&m.to===x)
    stats.pocket ||= !r.next.winner&&sides.some(x=>rec.dusk[x].cut.some(id=>id!==engine.config.map.capitals[x]))
    stats.centre ||= moves.some(m=>[m.from,m.to].includes('island'))
    stats.south ||= moves.some(m=>[m.from,m.to].includes('port'))
    stats.north ||= battleOn('wNorth','eNorth')
    stats.gorge ||= battleOn('visegrad','nagymaros')
    stats.restored ||= rec.events.some(x=>x.kind==='restore')
    stats.cutCombat ||= moves.some(x=>x.cutTarget || x.cutOrigin)
    stats.iceGame ||= engine.getSeason(turn)?.fordFrozen
    stats.ice ||= engine.getSeason(turn)?.fordFrozen&&battleOn('wNorth','eNorth')
    stats.port ||= sides.some(x=>orders[x].some(o=>o.type.startsWith('trade')))
    if(moves.length && !stats.living&&sides.some(x=>s[x].morale<=1||s[x].morale>=4)){
      const neutral={...s,west:{...s.west,morale:3},east:{...s.east,morale:3}}
      const frozen=engine.preview(neutral,orders.west,orders.east)
      stats.living ||= frozen.ok&&frozen.next.history.at(-1).battles.some((m,i)=>(m.result==='capture')!==(moves[i].result==='capture'))
    }
    history.push({turn,west:orders.west,east:orders.east,coerce:sides.map(x=>rec.ledger[x].supplied),score:[r.next.west.score,r.next.east.score]})
    s=r.next
  }
  if(!policy&&(!ids.includes(a)||!ids.includes(b)))example={seed,turn:s.turn,victory:s.victory,opening:history[0],last:history.at(-1)}
  return {seed,winner:s.winner,victory:s.victory,turn:s.turn,score:s.west.score-s.east.score,openingLead,turn4,stats,extra,example,...(option==='trace'?{history}: {})}
}

async function mechanics(){
  const e=createEngine()
  const opens=[...sides].map(side=>{
    const s=e.createGame(1887), rival=createRival(e)
    return [side,...ids.map(id=>rival.plan(s,side,id).orders)]
  })
  console.log('OPEN DOCTRINES',json(opens))
  const s=e.createGame(1887)
  const test=[...sides].map(side=>{
    const scripts=['quay-rush','split-front','quay-cut','works-trade'].map(id=>[id,scriptQueue(e,s,side,id,createRival(e).plan)])
    const cap=e.config.map.capitals[other(side)], home=e.config.map.capitals[side]
    const ownNorth=side==='west'?'wNorth':'eNorth', foeNorth=mirror[ownNorth]
    const sp=[{type:'spur'}]
    const candidates=[...e.legal(s,side,sp),...e.legal(s,side,[...sp,{type:'requisition'}])].filter(o=>atk(o)&&o.from===ownNorth&&o.to===foeNorth)
    const ford=candidates.map((o,i)=>{
      const q=[...sp,...(i<candidates.length/2?[]:[{type:'requisition'}]),o]
      const res=e.preview(s,...pair(side,q,[]))
      return [res.ok,res.next?.provinces[foeNorth].owner]
    })
    return {side,cap,home,scripts,ford}
  })
  console.log('MECHANICS',json(test))
  for(const side of sides) {
    const queues=[[]]
    let checked=0, captures=0, cap=0, most=0, lateReq=0
    for(const q of queues){
      const r=e.preview(s,...pair(side,q,[]))
      assert.ok(r.ok,r.reason)
      const acquired=Object.entries(r.next.provinces).filter(([id,p])=>p.owner===side&&s.provinces[id].owner!==side)
      checked++;most=Math.max(most,acquired.length)
      captures+=Number(acquired.some(([id])=>id===((side==='west')?'eNorth':'wNorth')))
      cap+=Number(acquired.some(([id])=>id===e.config.map.capitals[other(side)]))
      lateReq+=Number(q.at(-1)?.type==='requisition'&&e.inspect(s,side,q).slots===0)
      for(const o of e.legal(s,side,q))queues.push([...q,o])
    }
    console.log('ALL_OPENINGS',side,checked,captures,cap,most,lateReq)
  }
  const crossing = (side, r) => e.getRoutes(s,side).find(q=>[q.from,q.to].includes(r.from)&&[q.from,q.to].includes(r.to))
  const flips=e.config.map.edges.filter(r=>!crossing('west',mapOrder(r)))
  console.log('MIRROR_GRAPH',e.config.map.edges.length,'unmatched',json(flips))
  const west=scriptQueue(e,s,'west','quay-rush')
  const east=scriptQueue(e,s,'east','quay-rush')
  const justLast=(q)=>q.map(({type,from,to,n})=>[type,from,to,n].filter(x=>x!==undefined).join(':')).join('+')
  for(const q of [orderWanted,[...orderWanted].reverse()]){
    const publicOrders=e.projectPublicPlan(s,'east',q).publicOrders
    const blind=createRival(e).plan(s,'west',K).orders
    const reply=liveReply(e,s,'west',blind,publicOrders)
    const real=e.preview(s,reply.orders,q).next
    console.log('DECOY',justLast(q),justLast(reply.orders),real.provinces.port.owner,real.west.morale,real.east.morale)
  }
  for(const [name,w,q] of [['both',west,east],['west-only',west,orderWanted],['east-only',orderWanted.map(mapOrder),east]]){
    const n=e.preview(s,w,q).next
    console.log('QUAY',name,n.provinces.port,n.west.morale,n.east.morale,json(n.history.at(-1).battles.map(({A,D,result})=>[A,D,result])))
  }
  for(const [seed,responder,opponent] of [[2900001,'west',N],[2900000,'west',I],[2900000,'east',K]]){
    const p=createRival(e).plan
    let s0=e.createGame(seed)
    const drops=[]
    while(!s0.winner){
      const enemy=p(s0,other(responder),opponent).orders
      const pub=e.projectPublicPlan(s0,other(responder),enemy).publicOrders
      const blind=p(s0,responder,K).orders
      const response=liveReply(e,s0,responder,blind,pub)
      const original=e.preview(s0,...pair(responder,blind,enemy)).next
      const change=e.preview(s0,...pair(responder,response.orders,enemy)).next
      const margin=(n)=>n.history.at(-1).ledger[responder].supplied-n.history.at(-1).ledger[other(responder)].supplied
      const row={t:s0.turn,b:justLast(blind),q:justLast(enemy),r:justLast(response.orders),
        public:[margin(response.baseline),margin(response.next)],actual:[margin(original),margin(change)],
        lamps:[original[responder].morale,change[responder].morale],winner:[original.winner,change.winner]}
      if(response.changed&&row.actual[1]<row.actual[0])drops.push(row)
      s0=change
    }
    console.log('WITNESS',seed,responder,opponent,s0.winner,json(drops))
  }
}
// BI_OPT_V4_SOURCE_END
```

</details>


