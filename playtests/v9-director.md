# Bread & Iron — The Danube Crisis, 1887

> **CONDITIONAL_GREENLIGHT** · Publisher review · 19 December 2026  
> Fund one focused V1.0 pass and show the prototype privately with working play access. Withhold public launch, standalone advertising and any claim of balance certification.

I would buy the ten-turn railway duel. I would be disappointed if I bought a factory builder. The game earns its identity when I know exactly what the enemy’s first train carries and still cannot decide what to put on my second. Sell that hesitation. The strongest image in the package is a defeated baker who thinks he won.

## Panel scorecard

| Dimension | /10 | Judgment |
|---|---:|---|
| Strategic Hook & Depth | 9 | Two departures support denial, conquest and civilian survival. How long the opening resists experienced humans remains open. |
| First-5-Minutes Conversion | 7 | One clear Start button and a visible threat. The two skippable introductions take 11 seconds together, then the first decision asks a newcomer to parse a three-way combat forecast. No measured human conversion. |
| Tabletop Craft & Readability | 8 | The locomotive cover, opposing arrows and casualty stamps read immediately. Winter ownership and the harbor lock take work without color. |
| Launch Trailer & Storefront Readiness | 7 | Distinctive capsule art. The trailer sells atmosphere better than the act of playing, and “Play Now” has no public destination. |
| Engineering/Formal/Balance Rigor | 8 | Unusually strong tests of the rules players rely on. The current responder experiment still fails its own standard. |
| Honesty & Risk Disclosure | 7 | Genuine disclosures about fiction, older footage, known defects and failed tests. The pitch still overstates the trade-off and quotes obsolete balance results. |

## Three strengths worth funding

1. **The same opening produces four defensible stories.** Against Kolar on seed 1887, I replayed these legal West orders in the v9 engine. East shows Assault 3 at Free Port and seals Bread. A tie can be a successful denial.

   | West’s two departures | Iron Island | Free Port | Buda lamps / new recruits |
   |---|---|---|---|
   | March 4 to island + Bread | West | East | 4 / 2 |
   | Assault 3 at port + Bread | Neutral | Neutral | 4 / 2 |
   | March 4 to island + Assault 3 at port | West | Neutral | 2 / 1 |
   | Reinforce Csepel by 2 + Assault 5 at port | Neutral | West | 2 / 1 |

2. **Winter converts geography into a deadline.** A trading privilege expires in the south just as a private shortcut becomes everyone's crossing in the north. The board stays familiar while the value of a junction changes. The supply preview lets the player anticipate that damage.
3. **The defeat screen gives the player grounds to argue.** In the Eisenberg Gazette, East wins 34–14. Connected land accounts for 25–4, bread prestige for 9–10. West served seven suppers to East’s six. The baker’s dissent is earned by the ledger. Keep it. Call the turn-five West port capture a “Front-page moment” unless it explains the result. East widened its lead that turn, and the current headline selector prioritizes port flips over score swings.

## What keeps the decision conditional

### The balance HOLD is real on this tag

[SIM_EXPERIMENTS](../design/SIM_EXPERIMENTS.md) records **8,220 games** with zero illegal plans, free lone blocks or integrity failures. West scored 47.60% / 50.13% on release / holdout, conquest reached 38.53% / 39.60%, and the strongest scripted opener won 40.83% on holdout. Those figures belong to the **v5** report at `82bed89`. Rival logic changed in v7. [STUDIO](../STUDIO.md) records later West scores of 47.27% / 49.93%.

I reran **1,200 games** against v9 using [the existing simulator](../lab/sim.js#L619). For each policy, 300 hidden and 300 lead-order games matched on bank, opponent and seeds 1,887,000–1,887,049. The measure is the change in outright responder wins. The limit is ±15 percentage points pooled **and** per matchup.

| Policy | Published v5 lift | v9 hidden → lead wins | v9 lift | v9 failures by responder bank and rival |
|---|---:|---:|---:|---|
| Guarded | +14.00 | 181 → 228 | **+15.67** | West–Novak +38, East–Eisenberg +28 |
| Aware | +12.33 | 154 → 193 | +13.00 | West–Kolar −22, East–Kolar +50, East–Eisenberg +22, East–Novak +20 |

**Correct the claim that both pooled tests pass before circulating the pitch.** The guarded result confirms the v7 warning. The old report also records legacy `liveReply` at −37 points and the fully revealed controls at +23.67 to +48.67. Those rows were outside my rerun. Even excluding those controls, the shipping reveal mode misses the gate. Fifty pairs per matchup warrant replication. These are simulated responses. Human advantage and its cause remain unknown. Secrecy tests answer a different question.

### The copy oversells a simpler game

The [Steam short description](../marketing/EXEC_PITCH_AND_STEAM_KIT.md) is 279 characters. “Your front thinner” obscures why a commander would send shells. The longer pitch says Bread “literally cancels” an assault. Both fit, in either order, as the opening above and the trailer itself demonstrate. The sacrifice is what the **last** departure could accomplish. Also replace “eleven provinces change hands” with “one side holds eleven provinces” and qualify two trains as starting capacity. A Loop and supplied hubs can raise it to four.

**Suggested short description**

> Two trains at dawn. Your rival’s first order is public. The rest are sealed. Feed Buda, fight for Free Port or cut the enemy railway in a ten-turn strategy duel on the Danube. When the river freezes, trade stops and a new front opens.

### The assets work best beside the game

- **Trailer.** [Director’s Cut QA](../marketing/TRAILER_QA.md) gives [trailer.mp4](../public/video/trailer.mp4) **7.5/10** against 8.5, with small-screen readability 5 and call to action 5.5. At 400 pixels wide, the junction preview at 24.8–27.2 seconds barely registers. The sealed-order close-up at 32.4 and the baker at 53.8 read clearly. The winter flash and report genuinely coincide at 42.500 seconds, **0 ms** offset. [card_5_cta.png](../marketing/cards/card_5_cta.png) gets 2.8 seconds including the fade. “Playable prototype” is fair. Verify a destination and Steam timing before using “Play Now” or “Steam Coming Soon” publicly.
- **Art.** All four [JPEGs](../marketing/storefront/MANIFEST.md) match the manifest’s dimensions and byte counts, RGB 4:4:4. Reported color / gray scores are showcase 9.2 / 8.9, portrait 9.1 / 8.8, hero 9.0 / 8.5 and header 8.8 / 8.4. Lead with the portrait. Pair the landscape with actual play so it reads as strategy. The showcase is a press sheet. It and the film retain v8’s “−1 MEN” despite the live fix. No Steam submission or public availability was verified.
- **Play surface.** The fresh seven-frame mean is 8.90. **`deepfreeze_1280_gray` scored 8.4**, below 8.5. Light rounded and dark rectangular counters still distinguish armies. The winter felt loses contrast and the lock disappears into the river beside Free Port. The top strip communicates the rule more clearly than the board.

### Engineering evidence has boundaries

The [prelaunch audit](v9-prelaunch-audit.md) tested v8 in the browser and logged 180 stable headless matches on unchanged game logic. All four recorded P1s are addressed in v9. The copy now gets Grain ↔ Steel, isolation without automatic attrition, and the baker’s armistice-loss trigger right. The focused-button Escape fix is present and captured in the supplied browser proof.

The [Z3 5.5.0 report](formal-verification/REPORT.md) lists **18 PROVED_SAFE, 4 MODEL_SCOPE_NOTE and one P2**. Strongest evidence is modeled non-capital supply parity over 3¹⁶ ownership maps with frost and spur flags, plus 3,972 West and 4,295 East opening queues checked separately. The count mixes symbolic proofs, a reachability witness and JavaScript checks. It covers the baseline and cannot certify player judgment or every UI path. I reproduced **FV-2d** in both directions. Asking about an enemy capital throws because [the helper](../src/rules.js#L503) supplies only the asking side’s network to [an owner lookup](../src/rules.js#L163). Current UI callers avoid that combination. Fix after lock and test both banks and neutral land.

## V1.0 roadmap in funding order

1. **Prove the first five minutes.** Observe unaided newcomers at both desktop sizes. Record first dispatch against the studio’s 30–60 second goal, turn two within five minutes, and voluntary rematches. Ask what was sealed and what taking the port cost. Shorten the opening and reduce repeated combat arithmetic where people stall. Test a high-contrast lock and ownership cues in grayscale.
2. **Resolve the responder result.** Repair FV-2d after lock. Reissue the full lab on the candidate revision and replicate the failing pairs on fresh seeds. Separate the full-information control in reporting. Keep the HOLD visible until the stated gate passes or a documented design decision accepts the measured asymmetry.
3. **Make the trailer demonstrate one decision.** Replace a repeated bridge shot with a readable last-train choice and its consequence. Refresh the v8 captures, retain the baker, and test a muted phone-sized cut with a working destination. Require a viewer to explain the choice and reach the game unaided before paying for distribution.

*Review basis — champion-v9, 40f3f5b4c8ef7417bcbc1768731df43f50ff81f4. Local health passed. Private HTTPS and local HTML referenced the same bundles. Local byte-range request returned 206. Re-ran 44/44 tests. Inspected 22 supplied PNGs and seven JPEG variants, the storefront art and sampled frames across all 17 trailer shots. Checked MP4 and CTA hashes, 60 seconds at 1080p30, and decoded artillery correlation of 0.9652 at zero lag. Used supplied browser receipts and formal results. No fresh human playtest, physical-phone playback or full lab rerun.*
