# Bread & Iron · The Danube War Theater
**Wave 3 design and pod contract · The Danube Crisis, 1887 · 19 December 2026**

Creative direction · Proposed for the Studio Director's build · BreadAndIron, local candidate only

> The guns are already across the Danube. One train left. Send the reserve to hold the bridge or send flour to Buda. The fourth bakery lamp brings two volunteers tomorrow. Lose the junction tonight and neither can reach the guns.

## 1 · Goal · The first decision is a border

Start looking down the barrel of a **real invasion**. Five teal provinces face five oxblood provinces across two ivory prizes. Chevrons on the rival's orders point at actual soil. A brass numeral over each colour guard tells you how many men can hold it. Touch the five at Vác, then Iron Island. The comparison sits over the truss. Switch a shell wagon in and watch the predicted flag change. Spend the other departure at home or risk a second front at the port.

**Three seconds** to find my army, their threat and an open crossing. **Thirty seconds** to book a train and say what I gave up. **Sixty seconds** to see a new border or a held line, the men who survived, and a street that changed because of me. **Ten turns at most** to make me want the opposite opening.

### Scope and boundaries

Stew's 19 December direction makes conquest the verb, trains the limit and people the consequence. The v2 baseline at `5643164` scores two crossing flags for eight rounds and clears the forces. Its UI independently judges the ford. This contract supersedes the v2 module contract, tests, calendar, score model and earlier sealed-wagon proposal **for the candidate only**. Preserve the cover, five-ink portraits, local audio, short dispatch and broadsheet. Keep the champion available until the candidate proves itself.

The interfaces and deterministic cases below are **MUST** requirements. Balance bands and playtest goals are **TARGET** measures for promotion. They remain unmeasured until the candidate runs.

### Non-goals and subtraction

**Cut the second commitment screen.** Reveal the rival's fixed timetable before the player books. A known attack on the capital makes the final train frightening enough. On T10 spotlight the last free engine, show the exact ending for the current draft and let me switch until Dispatch. No sealed reply, extra train, multiplier on old points or free final income. Drop the market dial, separate hunger bowl and permanent shop strip. The port changes hands, five lamps tell the city's story, and touching a place opens its orders. No classes, parties, research trees or extra goods.

## 2 · One physical map · W3-1 owns `src/layout.js`

Named ESM exports below are normative data. World units, +X east, +Z south, +Y up. Anchor `at` is inside the province. Polygon vertices run clockwise on the overhead map, closed implicitly. The 28 × 18 playable rectangle fills the inner lip of a 30 × 20 slab. Neighbours share identical vertices. No geometric inference of passability. Edge labels and array order are stable. `null` is neutral. A terrain is permanent scenery and native production. `structures` are persistent improvements, including the initial bastion.

```js
export const BOARD_WIDTH = 30, BOARD_HEIGHT = 20
const A=[-14,-9], B=[-8,-9], C=[0,-9], D=[8,-9], E=[14,-9]
const F=[-14,-3], G=[-7,-3], H=[-2.5,-3], I=[0,-3], J=[2.5,-3], K=[7,-3], L=[14,-3]
const M=[-14,3], N=[-8,3], O=[-2,3], P=[2,3], Q=[8,3], R=[14,3]
const S=[-14,9], T=[-7,9], U=[-3,9], V=[3,9], W=[7,9], X=[14,9]
const p=(id,name,at,polygon,terrain,owner,regiments,structures=[]) =>
  ({id,name,at,polygon,terrain,owner,regiments,structures})
export const provinces = [
  p('wFarm','Győr',[-11,-6],[A,B,G,F],'farmland','west',1),
  p('wCap','Buda',[-11,1],[F,G,N,T,S,M],'capital','west',3),
  p('wNorth','Komárom',[-4,-6],[B,C,I,H,G],'fort','west',3,['fort']),
  p('wHub','Vác',[-5,0],[G,H,O,N],'hub','west',5),
  p('wWorks','Csepel',[-5,6],[N,O,U,T],'works','west',4),
  p('island','Iron Island',[0,0],[H,I,J,P,O],'bridgehead',null,1),
  p('port','Free Port',[0,6],[O,P,V,U],'port',null,1),
  p('eNorth','Bánya',[4,-6],[C,D,K,J,I],'mine','east',4),
  p('eHub','Pest',[5,0],[J,K,Q,P],'hub','east',5),
  p('eWorks','Soroksár',[5,6],[P,Q,W,V],'works','east',4),
  p('eFarm','Gödöllő',[11,-6],[D,E,L,K],'farmland','east',1),
  p('eCap','Szolnok',[11,1],[K,L,R,X,W,Q],'capital','east',3)
]
export const edges = [
  {from:'wFarm',to:'wCap',river:false,railBuilt:true,label:'Western granary'},
  {from:'wFarm',to:'wNorth',river:false,railBuilt:true,label:'Citadel road'},
  {from:'wCap',to:'wHub',river:false,railBuilt:true,label:'Buda main'},
  {from:'wCap',to:'wWorks',river:false,railBuilt:true,label:'Csepel branch'},
  {from:'wNorth',to:'wHub',river:false,railBuilt:true,label:'Western ridge'},
  {from:'wHub',to:'wWorks',river:false,railBuilt:true,label:'Western belt'},
  {from:'eFarm',to:'eCap',river:false,railBuilt:true,label:'Eastern granary'},
  {from:'eFarm',to:'eNorth',river:false,railBuilt:true,label:'Colliery road'},
  {from:'eCap',to:'eHub',river:false,railBuilt:true,label:'Pest main'},
  {from:'eCap',to:'eWorks',river:false,railBuilt:true,label:'Soroksár branch'},
  {from:'eNorth',to:'eHub',river:false,railBuilt:true,label:'Eastern ridge'},
  {from:'eHub',to:'eWorks',river:false,railBuilt:true,label:'Eastern belt'},
  {from:'wNorth',to:'eNorth',river:true,frozenOpen:true,railBuilt:false,label:'Northern Ford'},
  {from:'wHub',to:'island',river:true,railBuilt:true,label:'Iron Bridge West'},
  {from:'island',to:'eHub',river:true,railBuilt:true,label:'Iron Bridge East'},
  {from:'wWorks',to:'port',river:true,railBuilt:true,label:'Quay West'},
  {from:'port',to:'eWorks',river:true,railBuilt:true,label:'Quay East'}
]
```

This is a compressed fictional theater. Put the Danube down C–I then split it around both islands along H–O–U and J–P–V. Connect the channels along H–I–J and O–P with impassable rapids. Carve water **within** those seams over a continuous bed. No north-to-island or island-to-port shortcut. Both quays are raised rail viaducts. Only shipping freezes. The north ford gets side-specific approach signals and a temporary trestle or winter sleepers. A continuous walnut underside closes every corner.

| Axis | Payoff | What can go wrong |
| --- | --- | --- |
| North · fort versus mine | Spend steel to cross early, or wait for free ice. Take the farm behind the ridge and turn toward the capital. | Giving up Bánya gives the enemy steel. The western bastion offsets one extra eastern soldier. |
| Centre · junctions | Island → opposing hub → capital. Taking both junctions adds a departure. | An army on the island with one friendly approach is one junction loss from isolation. |
| South · arsenals | Port → enemy works → capital. Trade while the river runs. Take their shell income and turn north behind their hub. | Lose the home works and the port's garrison can be marooned even while the crane still moves. |

**Geometry acceptance.** Twelve simple interior-disjoint faces, combined area 504, union boundary exactly the inner lip. All 17 routes are undirected, connect faces with a positive-length common seam and cross it once. The three cross-bank corridors take 1, 2 and 2 edges respectively. Each domestic network is connected before building. Draw the shoulder of a mountain across forbidden passages, never an unexplained invisible wall.

## 3 · Canonical simulation · W3-1 owns `src/rules.js`

Pure, synchronous, serializable data. No imports beyond layout. Side keys are `west|east`. Province IDs always mean places, even under occupation. `Goods` means exactly `{grain,steel,shells}` with nonnegative integer values. Clone arrays, orders and nested dynamic data on write. No wall clock, random combat, DOM, Three or mutable module cache.

```js
export const CAPS = {grain:8,steel:6,shells:6,morale:5,slots:4}
export const SEASON_DEFS = [
  {id:'autumn',label:'Autumn Campaign',first:1,last:3,t:0,miss:1,breadPoints:1,fordFrozen:false,portFrozen:false},
  {id:'frost',label:'First Frost',first:4,last:7,t:0.55,miss:2,breadPoints:1,fordFrozen:false,portFrozen:false},
  {id:'freeze',label:'Deep Freeze',first:8,last:10,t:1,miss:2,breadPoints:2,fordFrozen:true,portFrozen:true}
]
export const COST_TABLE = {
  march:{}, assault:{shells:2}, reinforce:{}, bread:{grain:2},
  requisition:{}, fortify:{steel:2}, works:{steel:3}, loop:{steel:3},
  spur:{steel:2}, tradeGrain:{grain:2}, tradeSteel:{steel:1}
}
```

`createGame(seed=1887)` returns the following shape. Use unsigned 32-bit seed (`seed >>> 0`), retained for AI variety and replay only. First turn starts stocked, with no opening tick.

```js
{
  seed:1887, turn:1, maxTurns:10,
  west:{grain:5,steel:2,shells:2,morale:3,score:0,slots:2,spur:false},
  east:{grain:4,steel:3,shells:2,morale:3,score:0,slots:2,spur:false},
  provinces:Object.fromEntries(provinces.map(p=>[p.id,{
    owner:p.owner,regiments:p.regiments,structures:[...p.structures]
  }])),
  events:[], history:[], winner:null, victory:null
}
```

`winner` is `null|'west'|'east'|'draw'`. `victory` is `null|'capital'|'territory'|'armistice'`. Regiments live only in provinces, unlimited integer stacks. Every province retains at least one soldier, including neutral guards. No separate army currency. `slots` is the opening allotment, never a running counter. `score` is cumulative Imperial Prestige. Neither history nor layout is a second mutable board.

### Supply, production and winter

- `getSeason(turn)` returns the matching definition. `getRoutes(state,side)` returns `edges` in order with extra `{open,mode,riverPenalty}`. Mode is `'rail'|'closed'|'spur'|'ice'`. A built rail always opens. The ford opens to that power alone with its own `spur`, and to both on ice, which takes precedence. River penalty is 1 on all river edges except ice, otherwise 0. No attack, train or supply across closed edges. A private military crossing stays private even under a new flag.
- `getSupplyStatus(state)` returns `{west,east}`, each `{supplied:Id[],cut:Id[],paths:Record<Id,Id[]>}`. BFS starts at that side's original capital only while friendly. Follow open edges in array order through friendly nodes only, mark on enqueue, include both endpoints in each shortest path. List IDs in layout order. Omit unsupplied paths. No root means all owned provinces cut. Neutrals are in neither list. Use this same traversal between friendly endpoints for reinforcement.
- Cut units retain territory, take **−1** on either side of combat and can march out on foot. No income, prestige for connected holdings, construction, shell delivery, trade or reinforcement there. Breaking a line changes supply at settlement, never retroactively cancels a departure. An amber split rail marks each cut stack and the severed friendly approach from the prior supplied path when available.
- `getProvinceIncome(state,provId)` returns **effective gross Goods**, zeros for neutral/cut. Native per tick by ID, carried with the tile: both capitals +1 Grain and +1 Steel each, Győr +2 Grain, Gödöllő +1 Grain, Bánya +1 Steel, each native works +1 Shell. Other tiles zero. Each built `works` adds **one Shell**, with no steel consumption. Opening gross West (3,1,1), East (2,2,1). Add once after settlement, cap each good independently. Record waste. No conversion, hidden pool or income after victory.
- Next slots = `min(4, 2 + Number(own capital has loop) + Number(both hub tiles supplied by me))`. Losing either hub removes that bonus next turn. No free opening slot and no mid-draft capacity gain.

### Orders and the single source of copy

Only the following exact plain objects are accepted. `n` is an integer. Every order costs **one departure** except the zero-train requisition. Missing goods in COST_TABLE cost zero. Prefix cost and gain are immediate. Check caps before granting, reject overflow. March and Assault share origin and target limits. Fortify and Works are each allowed once per site. Every other type is allowed once per side per turn. The two trades share one use. One side may pass with `[]`.

| Object | Legality and effect |
| --- | --- |
| `{type:'march',from,to,n}` | Adjacent open edge, friendly to hostile or neutral. Send 1 through all but one. One outgoing column per origin and one incoming column per target **per side**. |
| `{type:'assault',from,to,n}` | Same, supplied origin only. Carry two Shells on this train for **+2** barrage. Spend even if repelled. |
| `{type:'reinforce',from,to,n}` | Distinct supplied friendly endpoints, 1–3 men, leave one. Any distance by shortest friendly rail. Transfer before combat. Reinforce then march is legal. |
| `{type:'bread'}` | Two Grain to the home capital. Add one lamp and seasonal bread points at dusk. |
| `{type:'requisition'}` | Seize two Shells now, lose two lamps at dusk. Requires opening morale ≥2 and two spaces in the rack. Can combine with Bread. The street pays even if the guns stay home. |
| `{type:'fortify',to}` | Any supplied friendly place without `fort`. Add `fort` for +1 defence this turn and thereafter. |
| `{type:'works',to}` | Supplied friendly farmland or mine without a workshop. Add `works` and keep native yield. First production at the following dawn if supplied. |
| `{type:'loop'}` | At own capital without `loop`. Add `loop`. First extra train next turn. |
| `{type:'spur'}` | Before freeze, no existing private spur, at least one supplied ford endpoint. Set side.spur. Opens the ford for later orders in this draft. Reject on ice even if rich. |
| `{type:'tradeGrain'}`, `{type:'tradeSteel'}` | Own supplied port before freeze. Export two Grain for one Steel, or one Steel for two Grain. Either side may choose either direction. A capture grants access next turn if still open. |

Process orders left to right on a private projected board. Reserve marching men immediately by subtracting them there. Reinforcement can use only men still present and cannot enlarge an already booked column. No movement into a future capture. Recompute domestic reach after Spur. Later reconnection never upgrades a previously booked cut march. Capture retains all physical structures. Spur belongs to the power. Spent goods and departures stay spent on a lost province.

**Binding exports.** `ORDER_DEFS` is a record keyed exactly like COST_TABLE. Each entry is `{type,label,slots,cargo,effect}`, where `effect(state,side,order)` returns a short contextual string, slots is 0 or 1, cargo is `'troops'|'shells'|'grain'|'steel'|null` (march/reinforce troops, assault shells with troops, exports their input, builds steel, bread grain, requisition null). W3-1 uses the same constants for calculation and text. Also export the following.

- `legal(state,side)` returns every valid first **order object**. `legal(state,side,draft)` returns valid next objects, including every strength. Stable order by COST_TABLE keys then layout from, to, ascending n. Invalid prefix, terminal or bad side → `[]`. Generate candidates then filter with the same validation primitive. Never recursively call legal from inspect.
- `inspect(state,side,orders)` → `{ok,reason,failedAt,grain,steel,shells,slots,morale,board,routes,loads}`. Stocks and slots remaining, `morale` projected at dusk excluding enemy bombardment, `board` projected province record with reservations removed, `routes` projected getRoutes array. `loads` one per accepted order in input order, including zero-cost actions, as defined below. Success `reason:''`, `failedAt:null`. Reject unknown fields, bad shapes, non-arrays, invalid side, terminal state, unavailable trains, invalid locations/routes/counts, duplicates, shortages and overflow. Report the first error, zero-based index (−1 for whole request), human reason, exactly the accepted prefix, no partial charge. For invalid side use zero counters and empty collections. No-opponent forecasts are provisional. Main shows the exact preview ledger for city and economic consequences, including any bombardment.
- `describeOrder(state,side,order,draft=[])` → `{label,cost,slots,cargo,effect,ok,reason}` using definitions, sparse cost and inspection of the append. Supply effects even when unaffordable. `describeTurn(state,side)` → `{season,nextSeason,capacity,gross,resolveBonus,draftCount,help,objective}` from actual rules. `nextSeason` is the next turn's definition or null, `gross` sums effective yields, `help` is an array of strings including caps, tiebreaks, season ranges and every modifier. `resolveBonus` and `draftCount` reflect current morale. `describeProvince(state,side,id,draft=[])` → `{name,owner,regiments,structures,income,supplied,actions}` from projection, `actions` is the contextual array of `{order,...describeOrder(...) }` including blocked local choices. For moves list maximum sendable by default (1 if blocked), both march and assault to each hostile or neutral neighbour, plus reinforcement to each other friendly site. Show Bread, Loop and Requisition at the home capital, Spur at either owned ford endpoint, trades at the port and construction at eligible terrain. Include the ford action while closed. Built items become stamps.
- `forecastCombat(state,side,order,draftOrders=[],enemyOrders=[])` appends **one** attack to the prefix and evaluates both plans with the resolution kernel. Returns `{ok,reason,battle,exact}`, battle null on error. Four arguments mean “against standing garrison” (`exact:false`). Passing a fifth argument, even `[]`, binds the rival plan (`exact:true`). Main **always** passes it. For already queued moves, use the full preview's battles by ID. Recompute every preview after every edit.
- `preview(state,westOrders,eastOrders)` → `{ok,reason,next}`, where next is the exact resolved state, original on rejection. `resolve(state,westOrders=[],eastOrders=[])` returns only that next state. Both use one pure kernel. Reject either invalid queue atomically, return original object also for terminal repeats. Main commits the cached preview once. Never apply orders from animation callbacks.

## 4 · What the guns do

### One simultaneous dispatch

1. **Book.** Validate both plans privately. Apply each bank's own construction, trades, rail transfers, requisition, reservations and spur to its own holdings. Merge those disjoint changes. Snap supply modifiers at each column's booking and each garrison's final pre-battle position. Use opening morale for all combat. No one fights twice with the same men.
2. **Compare.** All columns are in the field. All defenders are the men **left behind** after both sets of reservations. Use one comparison per target except direct counter-marches, handled first. No capture supplies another attack this turn.
3. **Plant flags together.** Replace defeated garrisons with surviving occupiers. All other tiles keep their resting garrisons. Then return surviving repelled troops to their origin only if still friendly. Otherwise they surrender. Returns never affect another battle this turn. Resolve ties and casualties below. Record colour flips, then recompute supply for the **current** weather.
4. **Ring the bakery bell.** Update both cities, apply morale and book prestige. Check victory. On a terminal turn stop here, with the resolved board and ledger, no draft, income or calendar advance.
5. **Dawn.** Otherwise advance turn, change season, recompute supply including newly open ice, pay production to the current connected owners, clamp stocks, add volunteers at home and set capacity. A T7 pocket can lose its dusk point but regain income at T8 dawn. Record both changes. Never send production to the old flag. Keep history in ascending turn order.

### Deterministic comparison

```text
resolveBonus(m) = −1 if m ≤ 1, +1 if m ≥ 4, else 0
A = max(0, n + resolveBonus(attacker) − cutOrigin − riverPenalty + barrage)
D = max(0, restingMen + resolveBonus(defender) − cutTarget + fort)
cutOrigin, cutTarget, fort ∈ {0,1}      barrage = 2 for Assault, otherwise 0
```

Neutral guards have D=1, no morale, cut or fort adjustment. Native fort terrain pays through its initial structure exactly once. Capital walls have no secret modifier. The strength number is the forecast. Never show a probability.

| Encounter | Result |
| --- | --- |
| One column | **A > D** captures. Remove the resting defenders. Install `max(1,n−1)` attackers. Otherwise the flag holds, defenders stay and `n−1` attackers attempt to return. |
| Two sides enter the same neutral | Highest A must strictly beat **both** D and the other A. Winner occupies as above. Each loser loses one and attempts to return. On a tie for first or neither beating D, both lose one and withdraw, neutral guard intact. |
| A→B and B→A | **Meeting on the line.** Each must beat **D + opposing A** to break through. At most one can. A breakthrough captures as for one column. The other column is repelled and surrenders any survivors because its home fell. If neither breaks through, both lose one and return, both flags hold. A lone picket cannot automatically stop a whole army. |
| A→B while B→C | Independent comparisons against resting men. B's column fights at C even if B falls. On a failed attack survivors with no home surrender. |

Each target has at most one attacker of each colour. A province may also launch its own column. For an interception, A₁ > D₂ + A₂ implies A₁ > A₂ because D₂ ≥ 0, so simultaneous breakthroughs on one edge are impossible. On capture paint the whole bevel, lower the losing standard, seat the new count and show the **net connected income change**, including any new pockets. Count surrendered men in casualties. For every settlement, opening men + drafts − recorded casualties = closing men, counting neutral guards too.

### Home front and victory

One pulse, **five lamps per power**. Dusk morale = `clamp(opening + (bread ? 1 : −season.miss) − 2×requisition − bombarded, 0, 5)`. Bombarded is 1 iff an enemy Assault reached the capital comparison, even if held, including a counter-march. Apply one clamp after the sum. Tomorrow's draft is **0** at 0–1, **1** at 2–3, **2** at 4–5. No random desertions. Bread can relight a dark city even with no volunteers. The extra volunteer and the change in resolve both start next turn. Keep the train floor at two so a damaged city can fight its way back.

Light exactly that many blocks, bakery first, then market, tram stop, foundry street, cathedral square. At four, unshutter the shops and send volunteers to the depot. At five, hang lanterns. At one, one lit oven, idle cart, queue at the door. At zero, extinguish window spill, retain cold readable silhouettes. Small towns echo their **current** owner's light. Preview ghosts never relight the real city. One short dispatch per power chosen in order of requisition, bombardment, entering ≥4, entering ≤1, bread, missed bread. Bind the actual city and consequence, e.g. “Buda's bakers worked past midnight. Two volunteers joined at dawn.” Only print that when two actually joined. On a final turn describe lit streets instead.

**Prestige this turn** = `max(0, suppliedProvinceCountAtDusk − 5) + (bread ? season.breadPoints : 0)`. Pay connected territory and feeding only. Show both terms. No drifting negative totals, bonus for the killing blow or unused goods. **Conquest** counts all owned provinces, including pockets.

1. At dusk a single rival capital taken wins immediately. If both fall, compare prestige including this turn, then total owned, then morale, then draw. Record `capital` even on a mutual fall. Capital priority beats nine provinces.
2. Otherwise ≥9 of 12 owned wins `territory`. Both cannot qualify.
3. Otherwise at T10 apply the same prestige → total owned → morale → draw comparison for `armistice`. Keep turn at 10. Earlier conquest keeps the actual finishing turn. Gazette always leads with victory reason, even if the victor trails on stars.

### Shared receipts and routes

These are exact data keys. `SideMap<T>` means `{west:T,east:T}`, `Id` a layout ID. All indices are zero-based. No Three vectors, functions or circular references in state.

```text
Load   = {side,index,order,cargo,path:Id[],returnCargo,cut:boolean}
Battle = {side,index,from,to,kind,n,resting,attackMorale,defenceMorale,
          cutOrigin,cutTarget,riverPenalty,barrage,fort,A,D,opposingA,
          result,ownerAfter,occupiers,returned,surrendered,attackerLoss,defenderLoss}
Event  = {kind,side,id,index,text,points}
Ledger = {before:Goods,spent:Goods,gained:Goods,gross:Goods,waste:Goods,after:Goods,
          moraleBefore,moraleAfter,bombarded:boolean,drafted,slotsBefore,slotsAfter,
          owned,supplied,landPoints,breadPoints,scoreBefore,scoreAfter,dispatch}
Turn   = {turn,west:Order[],east:Order[],loads:Load[],battles:Battle[],
          dusk:SupplyStatus,dawn:SupplyStatus|null,ledger:SideMap<Ledger>,events:Event[]}
```

- `state.history` is Turn[], `state.events` the latest Turn's events. Load and battle order is West then East, queue index within each. `kind` for battle is `single|race|intercept`, `result` is `capture|repelled|intercept`. `opposingA` null except race/intercept. For intercept keep ordinary D, show opposing A separately, use result `intercept` on both rows only if neither broke through. `ownerAfter` may be null. `occupiers` counts only this column's installed men. `attackerLoss` includes surrendered. `defenderLoss` is resting men removed, charged only on the winner's row. All modifiers are nonnegative magnitudes except signed morale. In a race the losing row reports the actual new owner.
- Event kind is `order|battle|capture|cut|restore|home|prestige|draft|income|season|victory`. Side is actor or affected power, null for global events. Nullable id is the affected place, nullable index refers to the actor's order. Only one prestige event per power carries its turn points, other points zero. `dispatch` is the home sentence. Use snapshots for the Gazette. Ledger `owned,supplied` are counts at dusk. Terminal gross, waste and drafted are zero, slotsAfter unchanged. `spent` includes exports, `gained` includes imports and seizures, never income. Verify `before − spent + gained + gross − waste = after` per good.
- Load path uses projected friendly shortest rail **at booking**. Reinforcement is source to destination. Construction is capital to site. Spur ends at nearest supplied bank by pre-build capital path length (layout order breaks ties). Trade is capital to port and back along the reverse, path stores outbound only, `returnCargo` is the import or null for other orders. Bread and Loop use `[capital]` with a short local depot-to-square or siding animation. Requisition has `[]` and no engine. A supplied attack runs capital to origin then appends target. Unload troops at origin and show the final advance over the border. A cut march uses `[from,to]`, `cut:true`, boots only, still consumes a command departure. No engine through enemy territory.

## 5 · Proof positions to build first

These are hand-checkable acceptance fixtures. W3-1 must turn them into independent assertions. Use the actual orders and the live preview for every cut scene. Names below abbreviate object payloads only.

**Opening, seed 1887, scripted queues independent of the AI.** East marches 4 from Pest to Iron Island and feeds. West marches 4 from Vác to the island and feeds. Both A=4−1=3 versus guard 1. Ivory holds. Each hub ends with 1+3=4. Both reach four lamps, draft two, start T2 with five in each capital and one star each. Switch **only** West to Assault. A=5 beats 3 and 1. Three teal men occupy the island, Vác has one, Pest four. West earns two stars to East's one. West Grain 5→3→6, Steel 2→2→3, Shells 2→0→1. An extra train south instead of Bread leaves West at two lamps, one draft and no resolve bonus. Make the change legible before dispatch.

**Cut and relief, fresh game.** Empty enemy plans unless stated. Follow these turns literally.

| Turn | West | East | Required consequence |
| --- | --- | --- | --- |
| 1 | March 4 wHub→island, Bread | Pass | 3 beat 1. Island holds 3, Buda has 5 at dawn. West morale 4, East 2. |
| 2 | Reinforce 3 wCap→island, Assault 5 island→eHub | Pass | 5+1−1+2=7 beats 5. Four in Pest, one on island. Both hubs connected, three slots next turn. Morale 3 and 1. |
| 3 | Assault 3 eHub→eWorks, Bread | March 3 eCap→eHub | 5 beats 4−1=3. Two West men take the arsenal. East's 3−1=2 beats the one left in Pest. East regains Pest. The arsenal is cut, pays neither side, cannot receive reserves. West drops to two slots. |
| 4 | March 3 wWorks→port, Bread | Pass | 3+1−1=3 beats 1. Quay East reconnects the pocket. West now owns two supplied shell producers. East has none. |

**Three ending checks.** From the same first two turns, let East pass on T3. West can Assault 3 eHub→eCap for a 5–3 capital capture, 8 provinces and 7–0 prestige. Instead Assault 3 eHub→eWorks and March 3 wWorks→port. The comparisons are 5–3 and 2–1, yielding nine provinces and 8–0 by territory. Neither ending pays another production tick. Ten double passes from a fresh start give a 0–0 armistice draw, five provinces and zero lamps each.

**Design verification, not balance evidence.** An independent in-memory geometry check on the data above found 12 faces, area 504, perimeter 92, 20 shared seams and 17 distinct rail links. Every anchor is inside, every link crosses one seam. A separate arithmetic replay of these scripted cases reproduced the two openings, both conquests and the draw. In the cut sequence West's cumulative stars are 2, 4, 6, 10 and its dawn shell racks are 3, 2, 1, 3. A second BFS fixture gives West its five starting places except wHub plus island, eHub and eNorth, with wHub held by East and no spurs. The three forward positions are isolated on T7. Ice restores them via wCap→wFarm→wNorth→eNorth→eHub→island on T8. These are reference results for the implementation tests.

**Winter and failure probes.** Test T3→4 missed bread (−1 then −2), T7→8 with neither, either and both spurs, and T10. On ice both sides can march even with no steel, no spur and no shell. Both spur builds and both trades fail. South viaducts stay legal. A fortified cut defender at morale 1 with 4 men has D=4−1−1+1=3. Three men at morale 4 crossing the iron bridge have A=3+1−1=3 and fail. Assault yields 5 and leaves two. At a supplied port with 2 Grain, 2 Steel and room, Trade Grain → Loop is legal. Removing the trade must invalidate the Loop. Check overflow, withdrawal without a home, mutual capitals, early nine, conquest while behind on stars, equal T10 scores, exact draw, both passes and replay after Skip.

## 6 · Seven pods, one set of seams

Named exports only. Preserve existing ESM, Three, Vite, Node tests, local JPGs and audio. No new dependencies, network assets, parallel v2 compatibility layer or unassigned file edits. W3-7 controls the assembled scene, camera, pointer, audio, application state and commit. Everyone consumes layout IDs. Keep simulation and AI importable in Node. Render pods receive facts, never infer legal actions from colours, weather blends or animation state. Each pod tests its exports against these signatures. W3-7 checks named imports and one full turn before tuning visuals.

| Pod | Exclusive files | Delivers |
| --- | --- | --- |
| W3-1 | `src/layout.js`, `src/rules.js`, `RULES.md`, `tests/rules.test.js` | §§2–5, including exports, validation, examples, conservation and integration fixtures. Replace stale eight-turn assertions. |
| W3-2 | `src/rival.js`, `tests/rival.test.js`, `lab/sim.js` | Locked plans, three recognisable opponents and the lab below. No AI-only price, move or bonus. |
| W3-3 | `src/land.js` | Continuous slab, province picking and tint, sculpted terrain, moving water, shore ice. |
| W3-4 | `src/minis.js` | Buildings, living streets, fortifications, troop ranks, flags, engine, wagons, port crane and **one** trapped barge. |
| W3-5 | `src/rails.js`, `src/vfx.js` | All track, crossings, train and column motion, severed lines, weather particles, arrivals and fire. |
| W3-6 | `src/ui.js`, `src/styles.css` | Title, HUD, projected badges, orders, receipts, help, Gazette, keyboard-accessible controls. |
| W3-7 | `src/main.js` | Studio Director integrates and qualifies. Retire the old site/order switch, season interpolation and guessed card locks. |

### W3-2 · Put a mind behind the red arrows

Keep `DOCTRINES` array of `{id,name,tagline}`. `plan(state,side='east',doctrine='adaptive')` → `{orders,doctrine,intent,focus,threatTarget}`. Orders are complete objects. Focus is the first order type or null. Threat target is its destination, own capital for local orders, port for trade, supplied bank for Spur, null on pass. Intent is a factual phrase about that order. Same inputs must give byte-identical legal output. Seeded tie breaks may vary near-equal plans. No hidden player draft argument or mutation.

- **Marshal Kolar · adaptive.** Value cuts, reopening his lines and punishing a recently emptied garrison. Show “Cuts the railway behind you.”
- **Baron Eisenberg · iron_chancellor.** Mass a reserve behind a crossing, pay for guns and exploit the breach. Show “Concentrates troops for a breakthrough.”
- **Director Novak · industrialist.** Hold the port and shell towns, time the Loop, then convert production into an offensive. Show “Takes your factories to arm his advance.”

All three defend imminent defeat and take a winning capital over style. Search legal prefixes including spare capacity. Simulate a bounded shortlist against likely replies using preview, including counter-march, an undefended flank and protecting the bakery. Avoid evaluating every permutation of every strength at depth four. Verify legal plans for either seat, fixed seed replay, no reaction to draft edits, valid opening telegraphs and distinct choices in a common midgame. Report decision latency on the actual machine.

### W3-3 through W3-5 · The scene contract

All factory returns are fresh. Local +Y up. Time in seconds. W3-7 passes this read-only object to land and rails on every real board change. Draft highlights are separate.

```text
Frame = {state,season:getSeason(state.turn),supply:getSupplyStatus(state),
         routes:{west:getRoutes(state,'west'),east:getRoutes(state,'east')}}
```

**Land.** `makeLand()` → `{group,pickMeshes,sync(frame),update(dt,elapsed),dispose()}`. Each of 12 pick meshes carries `userData.provinceId` and covers its exact polygon. Raycast only these meshes. Top y=0, bevel down, water y=−0.16, rail crown y=0.08, bridge deck y=0.22. Give shared seam hits to the earliest layout entry. Badge clicks use the same ID. On sync recolour the entire painted face and edge stripe. Do not move the picking surface.

Use broad carved planes with rubbed pigment over visible grain. Pale verdigris West with one ivory stripe and swallowtail. Dark oxblood East with two pale stripes and square flag. Neutral unpainted maple with charcoal lozenge. Keep dark ink outlines through snow. Granite should have rounded shoulders, ledges, nested gullies, weathered faces and snow on shelves, with tallest ridges along the back. No folded triangle screens, oval fields, decal compass or black gaps. Trace furrows along Győr's contours. First Frost must put rime on roofs, pines, rock and bank. Deep Freeze locks the barge into jagged pack ice. Leave the ford's straight white road and ties to rails. Test with particles disabled.

**Minis.** `model(kind,side='neutral',opts={})` → grounded `THREE.Group`. Kinds are the eight terrain strings plus `'soldiers'|'engine'|'wagon'|'loop'` and `'fort'` works as native bastion or add-on. `opts={regiments?,morale?,cargo?,structures?,season?,compact?}`. Use the same cargo values as Load. Each returned group's `userData` exposes applicable hooks `setOwner(side), setCount(n), setMorale(m), setSeason(season), setStructures(strings), setCargo(cargo), setRunning(bool), spinWheels(radians), update(dt,elapsed)`. `season` is the definition, not a scalar. Translate null to `'neutral'` only for art. Reflect added structures through setStructures, never draw the initial fort twice. No DOM dependency.

W3-7 places one terrain group per site, one soldiers group per stack. Reserve a central track axis at `at`. Place buildings at `[x,z−1.25]`, troops at `[x,z+1.15]`, badges anchored above troops. Terrain footprint ≤2.6×1.7, height ≤1.9, capital ≤3.4×2.0 and height ≤2.35. Troops ≤1.7×0.8. Fit the barge and crane to the eastern water seam inside the port, with the crane on land. W3-4 owns that offset. Keep standing models clear of all departure lines, offset props within their face where tracks bend. Use one, two or three visible ranks for 1, 2–3 or ≥4, plus an **exact** count pennant from W3-6. Keep pennant pole clear. Slide casualty figures off before installing replacements.

Buda's stepped bakery gables and cathedral differ in silhouette from Szolnok's clock tower and mansards. Five individually lit blocks with warm pools on snow, pedestrians, working cart and chimney steam respond to actual morale. Mine headframe, Bessemer pour, silo and bastion read without captions. A cold unbuilt workshop emits nothing. A connected producer throws sparks on a recorded production beat. Engine faces +X, length 0.95, width 0.42. Blackened boiler, brass rim, working rods, full faction tender. Wagon length 0.75. Stitched sacks, blue-black ingots, upright brass shells with black tips and open troop benches must read in grayscale.

**Rails.** `createRailNetwork(provinces,edges,model)` → `{group,sync(frame),previewRoute(load|null),setStaging(westLoads,eastLoads),dispatchTrains(turn,{onBeat,onComplete}),skip(),update(dt,elapsed),dispose()}`. Loads are from inspect. Main sends both planned arrays. Empty slots show unlit engines chocked on parallel capital sidings, never pointed halfway to a destination. Stage wagons separately from ranks. Multi-car Assault shows troops and ammunition on one departure. Light only a hovered path. Projected spur uses ghost ties until construction. Supply overlay follows actual friendly paths, broken amber marks always visible on cut stacks.

Build track from the 17 edges. Raised iron trusses need bright top flanges and daylight between girders. A private spur lights its bank's signal only, with track physically present for the whole crossing. On ice lay both approaches and sleepers before the first train. No train rolls across bare ground. Move attack figures from origin along the final edge, clash at the midpoint for intercepts. Use transient minis and hide the corresponding reserved standing men through W3-7. Never animate a cut column as rail cargo.

`onBeat({phase,side,index,id,pos})` uses phase `depart|arrive|fire|flag|home`, `pos` a world THREE.Vector3. Use load index or null for home, id of site or crossing destination. Depart/arrive per order in prefix order per bank, requisition only an arrive at home. Show the imported wagon before dependent building. Parallel banks, stagger distinct arrivals, then fire once per Assault, then flag per capture, then home per power. A construction arrival can instantiate its visible spur before crossing. Passes still have home beats. Target 2–4 seconds with Skip always available. Skip cancels transient effects and invokes completion exactly once. No delayed callbacks after completion or dispose.

`createVfx(scene)` → `{spawnSteam(pos,count,scale),spawnArtillery(pos),spawnBuild(pos),spawnBreadGlow(pos),setSeason(t),update(dt,elapsed),clear(),dispose()}`. VFX and existing audio receive season.t. Keep snow off labels, show warmth as reflected light. W3-7 calls VFX and audio on actual beats. For connected producing sites at dawn, W3-7 calls the applicable mini hook `userData.pulseProduction()` using next-state getProvinceIncome. Mute music separately, preserve preferences, let failed audio decode fall silent. No firing noise on a plain march or bell on an unpaid ration.

### W3-6 and W3-7 · Exactly one way to give an order

```text
createUI(rootEl,handlers) → {setScreen(mode),render(vm),setProjectedLabels(items),
                            showToast(text,kind),showHelp(bool),dispose()}
mode = title | playing | gazette
handlers = {onStart({doctrine,seed}),onSelect(id),onHoverOrder(order|null),onQueue(order),
            onRemoveDraftAt(index),onClearDraft(),onDispatch(),onPass(),onSkipAnim(),
            onRestart({sameSeed,doctrine}),onDoctrineChange(id),onToggleMute(),
            onToggleMusic(),onToggleHelp(),onResetCamera(),onDismissDispatch()}
vm = {state,draftOrders,inspection,legalOrders,rivalPlan,doctrine,doctrines,
      resolving,selectedId,targetId,hoverOrder,forecast,preview,seasonInfo,
      lastTurnEvents,audioMuted,musicMuted,showHelp}
items = [{id,x,y,borderX,borderY,visible}]
```

`state` is committed, draftOrders West only, inspection and legalOrders include that full prefix. RivalPlan comes from plan, doctrine is its ID. `preview` is the result for the actual draft, `forecast` the hovered attack result or null. `seasonInfo` is getSeason. Selection fields are ID or null. Project in CSS pixels relative to the root on resize or camera change. Border coordinates are the midpoint of the shared polygon seam with selectedId or null for non-neighbours. Labels carry no rule prose from main. UI imports **only** layout and rule selectors for facts, including descriptions, original stocks and possible destination actions. Use the forecast at the seam with a leader to a clear patch if crowded.

1. Title opens directly with Kolar selected, one primary Start, two optional portraits, seed visible, goal and short How to Play. West is the human seat. Name the red rival and show **all** locked departures, destinations and counts. East arrows belong on the map. Clearing West never rolls East again.
2. First friendly click selects, a second click on self opens development, a friendly destination previews reinforcement, an adjacent rival or neutral opens the border comparison. First hostile click inspects without ordering. Include an explicit “Select as origin” action to change friendly selection, Esc to clear. Show `−/+` men, leave-behind count, March / Assault, actual cost, A versus D, rival column if any, modifiers, survivors and next flag. A counter-march compares A versus D + opposing A. Use “Holds”, “Capture”, “Intercept”, never “75%”. Confirm with one labelled Queue control. No auto-spend on hover. Capital and port directly offer their local choices.
3. Each edit re-inspects. Render **stock → after orders**, separate forecast of next income and caps. Empty Dispatch is disabled visually and semantically. A separate Pass is available only on empty draft. A requisition-only draft is nonempty. Show the count of occupied departures separately. On removal replay remaining orders in order, drop invalid dependents with names and reasons, retain independently valid loads. Queued rows always read “Queued”. Locked actions retain effect **and** reason. Never duplicate rules in a tooltip, Help, keyboard handler, seasonal pin or Gazette. Use full good names or labelled icons. No ambiguous S.
4. Camera fits the entire frame in the actual free play rectangle. At 1440×900 reserve ≤76 px top and ≤105 px bottom. At 1280×720 use ≤60 and ≤84. Keep the central 75% of the viewport unobstructed at rest. A compact contextual inspector may temporarily occupy the quiet outer flank. Move it away from the selected border. No permanent seven-card shop. One season label, five lamps per power, both prestige and territory races, spare engines and a dismissible one-line home dispatch. Text contrast ≥4.5:1, boundaries ≥3:1, body ≥12 CSS px. Tab through badges, Enter selects, Space dispatches only from an unfocused board, ignore key repeats, never bypass disabled controls.
5. Main owns `title → planning → resolving → planning|gazette`. Freeze input before starting animation, cache preview and turn receipt. Use a resolution token and single completion function. Skip, repeated Space, restart and missing media cannot double settle. Discard stale callbacks. Restore actual models from the cached next state, refresh supply, calendar and labels, plan East once on a nonterminal dawn. Reuse the scene across rematches or dispose all old resources. Do not reset audio preferences.
6. Gazette prints seed, both powers, rival name, finishing turn, reason, actual score and territory, one decisive battle or human moment and ledger-backed totals. Chart through the last played turn only. Align score, use the portrait, remove duplicate margin rows and unfounded captions. A losing side may have higher prestige. “Replay seed” preserves opponent and seed. Rematch changes seed. On T10, if a legal replacement for the last booked train changes the outcome against the same locked plan, print **one** verified alternative from preview. Keep the earlier prefix fixed. Omit the sentence if none. No claim of inevitability.

## 7 · Acceptance and validation

### Five ways this candidate loses the room

| Failure mode | Falsification test |
| --- | --- |
| 1 · Two versions of winter | Test both banks with private, absent and queued spurs across T7→8. Map, keyboard, inspect, help, rails and rival must all admit ice, block Spur construction and trade, and show continuous sleepers. Cancel Spur by every available gesture. No orphan march. |
| 2 · The treasury appears to lie | Compare initial → booked → dawn values with receipts for imports funding a build, cancellation, captured and cut production, waste and the terminal turn. Check the same events in history. No post-spend balance beside an unexplained negative delta. |
| 3 · A beautiful lock hides the choice | At both viewports, read effect, obstruction and cost together. Queue the last train, select a full rack and an already built site. Verify empty Dispatch, intentional Pass and clear keyboard focus. Cross-check the Help text against rules. |
| 4 · An unreadable or impossible war | Three-second grayscale test for flags, garrisons, the rival's attack, open route and idle train. Watch a double assault, missed bread, cold industry, a flip and a cut. No false ownership, clipping, ghost engine or lingering dispatch. |
| 5 · The headline invents a war | Win by capital while behind, win on nine, lose the armistice and draw. Check seed, opponent, exact last turn, title, human sentence, stars, chart, caption and any alternative against history. Repeat with Skip and fast Space. No duplicate score story, invented vote or missing income event. |

### Source baseline

The skeptic and art reviewer independently reported the v2 ice contradiction. The optimizer's pinned rival failed against each bank's fixed card in 1,536/1,536 trials per card. It also found reversed Spur ordering, inconsistent removal and history ending before income. Read `playtests/v2-skeptic.md`, `v2-snob.md`, `v2-optimizer.md`, `STUDIO.md` and `design/CREATIVE_DIRECTOR.md` as evidence of problems. The old nine last-wagon scores do not transfer to this economy.

### W3-2 · Balance lab and rejection criteria

Run `node lab/sim.js`. Core sample **1,500 games**, seeds 1887000–1887299 inclusive for each of three same-doctrine pairs (900), plus seeds 1887000–1887099 for each of six ordered mixed pairs (600, paired seat swaps). Both plan independently from the same committed state. No advance view of the other's choice in this sample. Report all W/D/L, denominators, doctrine splits, distinct full game traces and mean turns. A seed changes planner choices only. Repeated identical traces are evidence of repetition.

| Measure | Target and exact denominator |
| --- | --- |
| Bank parity | West `(wins + 0.5×draws)/games` **45–55%** in mirrors and overall, East complement. Show each mirror separately, flag outside 40–60%. Draws <8% overall. |
| Ending | `capital + territory` **25–50%** of 1,500, `armistice` **50–75%** including draws. Report each reason, finishing turns and mutual falls separately. No unresolved T10. |
| Pockets | ≥20% of games have an occupied noncapital cut at nonterminal dusk. ≥10% have a previously supplied, still-owned province newly cut. Report restorations and combats with a cut modifier separately. Exclude capital collapse. |
| Living city | ≥15% of games have a combat whose capture or holding changes when **only both morale bonuses** are zeroed on that same comparison. Report games with a four-lamp draft, ≤1 lamp, and requisition separately. Do not count cosmetic lamp changes as combat effects. |
| Routes and choices | Each corridor sees an attack in ≥20% of games. Count ice use among games reaching T8 and port exchange among games with a supplied owner before T8. Report both with numerators. At least three distinct strategic openings per bank, none >55% pooled. |
| Integrity | Zero illegal plans, mismatched exact forecasts, unreachable train segments, phantom troops, double ticks, impossible stocks or mutated inputs. Replay a losing, winning, draw if observed, and cut seed. |

**Try to break it outside the 1,500.** Run 50 fresh seeds 2900000–2900049 per bank, rival and script. Apply the first legal action in the indicated priority, advancing along a corridor one edge at a time with the largest legal column, preferring Assault. Skip unavailable actions. Compare (a) Bread + centre every turn, (b) earliest Loop then Bread + centre + reinforcement, (c) Spur then north rush ignoring port, (d) no Bread, southern rush with requisition, (e) Bread plus static defence. Use the same priority every turn, at most once per listed item, no enemy peeking. Reinforce from capital toward the furthest connected front. Static defence fortifies the most exposed hub then reinforces it. Hold for any rote policy scoring ≥65% against **each** rival on either bank. Report opening wins and deficits after T4 by size. Count comebacks among actual trailers.

Separately give a responding policy the **live** advantage of seeing the sealed East plan. For each of those 50 seeds per rival compare its normal West queue with the best immediate preview among that queue, Pass, legal single orders and legal replacements for its last order. Rank by immediate victory, avoiding immediate loss, connected territory differential, prestige differential, then morale differential. Keep the original on equal rank. Repeat with seats reversed. Report score gain versus blind, one-man intercept frequency and T10 outcomes changed by one train. Investigate >15 percentage points advantage or a trivial repeatable win. Never pool this with bank parity. If a policy fails, save seed, plans and first divergence before tuning. Tune positions, costs or AI reply evaluation first. Never give AI extra stock or fudge an announced result.

For opening diversity collapse independent permutations, quantity-only variants and identical effects into the same family by type and route. Preserve funding and reallocation dependencies that make reverse order invalid or change the outcome. Also print exact queues. A histogram of shuffled wagons cannot pass the fun test.

### Finish line and stop conditions

1. **First joint run.** W3-1 and W3-7 reproduce §5 through pure preview, then through the same displayed clicks. W3-2 runs the lab. Run `npm test` and `npm run build`. Test full and partial queues on both side planners. Any illegal plan, stale lock, projection mismatch, missing module or double settlement blocks promotion.
2. **Play the candidate.** Director checks title, first order, both fronts, frost, ice with no spur, four departures, occupied capital and Gazette at 1440×900 and 1280×720. Inspect colour and grayscale, silent and sound, normal and skipped. Record build, seed, commander, actual clicks and receipt for failures. Three fresh players must locate the threat without Help and see a consequence by 60 seconds. At least two must explain a real sacrifice, describe why a town went dark and voluntarily start a different opening. Ask what they would cut before proposing any addition.
3. **Decision.** Preserve v2 on failure. Fix deterministic contradictions first. For a balance miss, isolate the simplest winning script and rerun the same matched seeds after one change. If permanent Loop buys away scarcity, compare against removing its extra slot in the lab before adding a new expense. Record the decision with the Director. A statistically tidy game nobody replays stays a candidate. No publication, launch, commit, server change or additional feature is part of this design handoff.

**The screenshot worth keeping** shows a teal pocket deep in red country, the one broken rail, a lamp coming on back in Buda and one brass engine still waiting. If a stranger can point to the army in danger and argue for using that engine somewhere else, the three games have become one.
