# Bread & Iron v2 · optimizer roast

**HOLD.** Two cue cards beat every doctrine from both banks. The leanest West card issues the exact same two orders on six of eight rounds. East can skip the entire Port economy and beat the beefier West card **24–10**. There is a countergame in these rules. The AI makes it optional.

## What ran

- Node ran the actual `inspect`, `resolve` and `plan` functions. Rules blob `6ad68de`, rival blob `8fc0ee8`, based on commit `5643164`. The rival was being edited during the playtest. The primary tables use those pinned bytes. I rechecked the opening audit against lab blob `e874e09`.
- Main sample `1887000–1887255`, 256 seeds per directed matchup. Fixed cards also ran on holdout `2900000–2900255`. Seeds perturb AI queue ranking. Rules, income and terrain are deterministic, so these are AI trials across planner variations.
- All policy decisions use the public state or a fixed round list. The separately labeled best-response search knows the opponent's entire script. A win requires strictly greater prestige.

## The opening book has fewer pages than the lab says

The older lab output's 423 `Bread + Bridge` and 400 `Bridge + Bread` are **823/900 = 91.4%** of West doctrine starts. The tested revision reports **600/900 = 66.7%** after merging those permutations, plus 300 `Trade → Loop`. East has 600 `Bridge + Works` and 300 `Trade + Bridge`. The lab counts the order of independent wagons as distinct, so both sides show a diversity PASS with **two** materially different openings each. Preserve the legality of Trade before a funded build, then compare the resulting orders and effects.

To isolate Round 1, I forced each opening and used the same continuation within each side. Continuation greedily fills legal slots left to right with Bread, then unbuilt Works/Loop/Spur, then Bridge/Ford/Bridge/Ford. East inserts an import after the Bread attempt when opening grain is ≤2, or ≤4 on Round 6, through Round 6. A rejected order is skipped. Each cell is wins/draws/losses and mean prestige margin for the named side.

| Forced West opening | Adaptive | Iron Chancellor | Industrialist | Wins |
|---|---:|---:|---:|---:|
| Trade → Loop | 256/0/0 (+12.80) | 256/0/0 (+12.71) | 256/0/0 (+11.27) | **100%** |
| Bread + Bridge | 256/0/0 (+6.07) | 229/0/27 (+4.17) | 256/0/0 (+6.07) | 96.5% |
| Trade → Spur | 256/0/0 (+14.36) | 256/0/0 (+11.91) | 256/0/0 (+8.80) | **100%** |

Trade → Loop beats Bread + Bridge by **3.5 percentage points and 6.82 prestige** on this continuation. Trade → Spur ties the win rate and loses just **0.57 prestige** on average, with the larger margin into Adaptive. Two West openers can sleepwalk through this opposition. The strongest evidence is how little follow-through either opener needs.

| Forced East opening | Adaptive | Iron Chancellor | Industrialist |
|---|---:|---:|---:|
| Trade → Loop | 256/0/0 (+18.86) | 256/0/0 (+19.07) | 256/0/0 (+14.53) |
| Trade + Spur | 256/0/0 (+14.01) | 256/0/0 (+14.04) | 256/0/0 (+9.66) |
| Spur + Ford | 256/0/0 (+11.45) | 256/0/0 (+11.48) | 256/0/0 (+9.54) |
| Loop + Bridge | 256/0/0 (+9.24) | 256/0/0 (+7.02) | 256/0/0 (+9.56) |
| Works + Bridge | 256/0/0 (+6.58) | 87/6/163 (−1.70) | 155/101/0 (+3.17) |
| Trade + Bridge | 256/0/0 (+5.08) | 185/15/56 (+2.75) | 256/0/0 (+5.81) |
| Bread + Bridge | 256/0/0 (+5.08) | 149/19/88 (+1.41) | 256/0/0 (+5.35) |

East Trade → Loop gains **6.66 prestige** over Spur + Ford on average, with both sweeping. East doctrine opening telemetry heavily favors the two weaker candidates. This is why tweaking opener weights until the histogram looks fair is a dead end.

## Cheapest wins and failed cheese

The **West cue card** goes Trade → Loop, then Bread + Bridge + Bridge, then Bread + Bridge six times. **1,536/1,536** wins over both seed ranges. The second-round double shot spends the opening shell plus the free one. Every later round spends exactly one free shell. In winter you get two points for Bread and two for holding the Bridge.

The **East cue card** goes Spur + Ford, Loop, Bread + Bridge + Bridge, Bridge + Works, Bread + Bridge + Bridge, Bridge + Bridge, then Bread + Bridge + Ford twice. **1,536/1,536** wins over both ranges while skipping the Port entirely. East can pay the shell bill by parking at the Ford early and spending at the Bridge. That card leads the stronger West card **18–8 before Round 8**, with both crossings held. East can guarantee the last-round win by holding or playing any other legal queue.

| Surgical policy test | Adaptive wins / 256 | Iron wins / 256 | Industrialist wins / 256 |
|---|---:|---:|---:|
| West, no Port, Bread + Bridge opener, Works then Loop available | 256 | 255 | 256 |
| West, only Bread + Bridge, no infrastructure or Port | 27 | 96 | 25 |
| West, Trade → Loop, Works on 4, Bread + Bridge + Ford on 7–8 | 256 | 256 | 256 |
| West, no Bread ever, Trade → Loop | 0 | 0 | 0 |
| East, no Bread ever, Trade → Loop | 0 | 3 | 0 |
| West, no Bread through Round 3, Trade → Loop | 256 | 254 | 256 |
| West, bank rounds 2–5 with Bread only after Trade → Loop | 62 | 0 | 0 |
| West, build and feed, withhold fire below six shells before Round 7 | 237 | 95 | 0 |
| West, Trade → Spur, later build-funding imports only at +1 | 256 | 85 | 256 |
| West, Trade → Spur, later build-funding imports at any price | 40 | 100 | 0 |

Early starvation is nearly free against these rivals. The fixed starvation card skips Bread on rounds 1–3, takes two draws and zero losses. It sheds roughly three prestige versus the ordinary Trade → Loop line, with the first hunger charge arriving on Round 3 and floored at zero. Permanent hunger is usually lethal. Banking shells until the cap can forfeit recurring income and scores already paid. The cap policy eked out 332 wins and 332 draws in 768 games, and Industrialist never lost to it.

At −1, East can buy six grain for two steel in one queue from the initial stocks. At +1 West can buy two steel for two grain. Every wagon uses the opening price and only then moves the shared market. Tested market-restricted East Trade → Loop follow-ups still sweep at −1, with mean margins +15.81/+17.22/+14.53. At +1 only, the same policy drops 12 games to Industrialist. Buying at the wrong time can wreck a West Spur build order. Neither rate is needed for the two cue cards beyond West's opening trade at 0.

**Why the bots roll over.** The planner predicts at most **1.25** rival shots from shell stock, with an even smaller Ford estimate. It awards no incremental control value to a defensive shot while already holding a crossing and discounts extra volleys. It can neither price a three-shell attack correctly nor value putting two shots into a defense that actually needs two. The client also exposes East's actual first queued order and recomputes the same seeded plan at Dispatch.

**A real counter exists.** A 256-state-per-round beam search with foreknowledge found East can beat West's Works card 26–10 with `Spur+Ford / Bread+Loop / Bridge+Bridge+Works / Bread+Bridge+Trade / Bread+Bridge+Bridge / Bread+Bridge+Bridge / Bread+Bridge+Ford / Bread+Bridge+Ford`. The zero-trade cue card already wins 24–10. The tested scripts prove a breakdown in single-player opposition. A globally forced Round 2 win and a multiplayer solution would require a different proof.

## Rules and queue receipts

| Attack | Result |
|---|---|
| Cancel the Trade funding Loop | R1 West `[trade,loop]` is legal, `[loop]` fails, and illegal resolution returns the same state. I executed the client chip-removal handler with stubbed UI. It drops Loop and warns `Removed loop — trade funded it.` |
| Same-round Spur and Ford | On R1 East `[spur,ford]` and `[ford,spur]` both score the Ford, `[ford]` fails. `inspect` looks across the full queue, so the reverse order passes even though prefix enumeration cannot generate it. |
| Toggle the queued Spur | **UI bug.** In R2 West queue Spur → Ford, then click the existing Spur order again. The handler leaves `[ford]` and gives no warning. Dispatch rejects it. Removing the Spur chip instead drops the dependent Ford and warns. Verified by executing both handlers from `src/main.js`. |
| Zero steel Works and `lastSmelt` | R1 East `[works]` closes at zero steel. R2 opens at steel 1, shells 3, `lastSmelt=1` after +2 steel/+1 shell income and conversion. Opening R2 with 5 shells and holding reaches 6 by passive income, so `lastSmelt=0`. Fire once and the next tick reaches 6 via Works, `lastSmelt=1`. Final-resolution `lastSmelt=0` is accurate with no next tick. |
| Smelt receipt | The current state emits `works_smelt`, while `history.at(-1).events` omits it because history is captured before income. The client uses current `state.events`. A replay or Gazette driven only by history would miss the conversion. |
| Deep Freeze Ford tie | A held East Ford pays +2 on both 0–0 and 1–1. Freeze opens access, leaving the incumbent rule in force. A legal 2–1 is needed to flip one East shot. Repeating one volley into one defender spends a shell for zero change in prestige. |
| Double-trade accounting | Actual R1 West double trade is −4G/+2S and East is +4G/−2S at market 0. I called the planner's `forecastTrade` with two trades. It returns one wagon's deltas, polluting resource and queue valuations. Rules settlement applies both trades correctly. |

## Astra's Last Train under live queues

I replayed Astra's scripted fixture. With West posting Bridge + Ford and East posting Ford, East Bread requires a West Ford to win, while East Ford requires West Bread. The two winning scores are 16–15. Both alternatives are board-legal and the same engine reproduces the whole matrix.

For each start-of-Round-8 state I posted the first `slots−1` orders of the actual plans, padding absent departures with idle. I exhaustively resolved every legal final load including idle. A **fork** needs two East loads with nonempty, disjoint sets of West winning replies. A **strict fork** also requires a winning West reply to every East load under that posting. I then repeated the scan across all legal postings to measure how much deliberate posting could change the result. Draws fail the victory test.

| Rounds 1–7 population | Actual-post fork | Actual-post strict fork | Some-post strict fork | Course already decided by a guaranteed Round 8 win |
|---|---:|---:|---:|---:|
| Nine directed doctrine pairs, 2,304 games | **65 (2.8%)** | **50 (2.2%)** | **1,732 (75.2%)** | 1,496 (64.9%) |
| West Works card vs all East doctrines, 768 | 0 | 0 | 0 | 768 West |
| West doctrines vs East no-Port card, 768 | 0 | 0 | 0 | 768 East |
| West Works card vs East Trade → Loop priority, 256 | 0 | 0 | 256 | 0 |
| West Works card vs East no-Port card, 256 | 0 | 0 | 0 | 256 East |

The last column asks if a side has a winning full queue against **every** opposing full queue before any posting. Deliberate postings can still create a fork in these states by voluntarily committing away the winning queue. The some-post figure measures how many boards admit a fork if both banks post the right queues.

Actual-planner witness, seed `1887015`, Adaptive mirror: 10–10, West posts Bread + Bridge and East posts Bread. East Bridge requires another West Bridge. East Ford requires a West Ford. The current actual-prefix rule finds it, but making the entire finale a two-step click for the other 97.8% of doctrine matches is a bad default. Test the reveal against a stronger posting planner before paying for it. Astra's Gazette counterfactual can still explain a real choice when one occurs.

## Two experiments worth the knife

1. **Take out Loop for a two-slot build.** I disabled it in-memory and ran legal queues against all three doctrines with the altered rules. East's simple no-Port Spur → Ford priority dropped from **768 to 595 wins** with 97 draws. West Bread → Bridge plus Works fell from **767 to 253 wins**. The fixed free third slot is doing a lot of the solving. A +1 steel toll on each third order did make West Trade → Loop drop to 546 wins and 220 draws, but East Spur → Ford still swept with a bigger lead into Industrialist. Cut the slot compounding before tuning another tariff. Rerun the cue cards and adversarial counters on the two-slot build. Check whether a real choice survives among Bread, a second volley, and an investment on rounds 2–6.
2. **An armed tie neutralizes the crossing.** Keep 0–0 passive holding. Equal positive strength denies this round's payout and clears control. In-memory, this cut the West Works card's mean margin from **12.41 to 6.45** and the East Spur → Ford priority's margin from **10.47 to 6.27**, though both still swept. Charging one shot merely to collect the incumbent score left the West card's margin unchanged. The armed tie is the meaningful shot: contesting with a single shell can stop a two-point freeze annuity and reopen the map next round. Test it against rational defenders after the slot experiment so any gain has a cause.

## Verdict and exact reproduction

**Verdict — HOLD.** v2 credibly has opening counters and endgame tactics. As played against the supplied doctrines, it rewards memorizing a cue card and leaves the hard decisions on the cutting-room floor.

**Sharpest exploit/objection.** West can ignore the entire north bank and industry. East can ignore the entire Port. Both win every sampled game in their own role. An opener-frequency PASS hand-waves that away, and a mandatory finale reveal leaves seven rounds of AI weakness intact.

**Exact repro command/queues.** Run from the project root. `lean` is the six-repeat West exploit, `works` is the stronger West card and `east` is the zero-Port counter. The command prints scores, both seed sweeps, the card matchup and the four doctrine-pair fork totals `[actual, actual strict, any posting, any posting strict]`.

```bash
node --input-type=module -e '
import { createGame, inspect, resolve } from "./src/rules.js";
import { plan, DOCTRINES } from "./src/rival.js";
const k={t:"trade",l:"loop",b:"bread",g:"bridge",f:"ford",s:"spur",w:"works"};
const run=(seed,w,e,rounds=8)=>{ let s=createGame(seed); for(let i=0;i<rounds;i++){
  const next=resolve(s,w(s,i),e(s,i)); if(next===s)throw Error("illegal R"+(i+1)); s=next;
} return s; };
const card=x=>(_s,i)=>Array.from(x.split("/")[i],c=>k[c]);
const lean=card("tl/bgg/bg/bg/bg/bg/bg/bg");
const works=card("tl/bgg/bg/bwg/bgg/bgg/bgf/bgf");
const east=card("sf/l/bgg/gw/bgg/gg/bgf/bgf");
const fmt=s=>`${s.west.score}:${s.east.score}`;
for(const {id} of DOCTRINES){const w=s=>plan(s,"west",id).orders,e=s=>plan(s,"east",id).orders;
  console.log(id,fmt(run(1887000,lean,e)),fmt(run(1887000,w,east)));
  for(const start of [1887000,2900000]) console.log(start,Array.from({length:256},(_,i)=>i).reduce(([a,b],i)=>[a+(run(start+i,lean,e).winner==="west"),b+(run(start+i,w,east).winner==="east")],[0,0]));
} console.log("works vs east",fmt(run(1887000,works,east)));
const extend=(s,side,q)=>[q,...Object.values(k).map(x=>[...q,x]).filter(a=>inspect(s,side,a).ok)];
const prefixes=(s,side)=>{let qs=[[]]; for(let i=1;i<s[side].slots;i++)qs=qs.flatMap(q=>extend(s,side,q));
  return [...new Map(qs.map(q=>[[...q].sort().join(","),q])).values()];};
const fork=(s,w,e)=>{const wm=extend(s,"west",w),em=extend(s,"east",e);
  const masks=em.map(eq=>wm.reduce((m,wq,i)=>m|(resolve(s,wq,eq).winner==="west"?1<<i:0),0));
  const hit=masks.some(a=>a&&masks.some(b=>b&&!(a&b))); return [hit,hit&&masks.every(Boolean)];};
const tally=[0,0,0,0];
for(const {id:wd} of DOCTRINES)for(const {id:ed} of DOCTRINES)for(let seed=1887000;seed<1887256;seed++){
  const w=s=>plan(s,"west",wd).orders,e=s=>plan(s,"east",ed).orders,s=run(seed,w,e,7);
  const actual=fork(s,w(s).slice(0,s.west.slots-1),e(s).slice(0,s.east.slots-1));
  let [any,strict]=actual;
  outer:for(const wp of prefixes(s,"west"))for(const ep of prefixes(s,"east")){
    const [a,b]=fork(s,wp,ep); any||=a; strict||=b; if(strict)break outer;
  } [...actual,any,strict].forEach((hit,i)=>tally[i]+=Number(hit));
} console.log("R8 forks",tally);
'
```

**The one system I would change or cut.** Cut Loop's permanent third train first. Keep two engines and actually make me decide which wagon stays in the yard.
