# Bread & Iron: The Danube War Theater

## The board and the goal

The Danube Bend has 16 provinces and 24 routes. The 36 × 22 slab frames a 34 × 20 playable area. West and East each start with six supplied provinces and 16 regiments. Four neutral provinces each start with one guard.

The baseline campaign lasts up to ten turns. Capture the opposing capital or hold 11 of the 16 provinces to win immediately. If neither side does so by the end of turn ten, the armistice decides the winner.

### Provinces and native income

The table gives the starting garrison and the native goods each province yields at a supplied dawn.

| Province | Starting owner | Regiments | Grain | Steel | Shells | Starting structure |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Győr | West | 2 | 2 | 0 | 0 |  |
| Buda | West | 3 | 1 | 1 | 0 |  |
| Komárom | West | 1 | 0 | 0 | 0 | Fort |
| Vác | West | 5 | 0 | 0 | 0 |  |
| Csepel | West | 4 | 0 | 0 | 1 |  |
| Pápa | West | 1 | 0 | 0 | 0 |  |
| Visegrád | Neutral | 1 | 0 | 0 | 0 |  |
| Iron Island | Neutral | 1 | 0 | 0 | 0 |  |
| Free Port | Neutral | 1 | 0 | 0 | 0 |  |
| Nagymaros | Neutral | 1 | 0 | 0 | 0 |  |
| Bánya | East | 2 | 0 | 1 | 0 |  |
| Pest | East | 5 | 0 | 0 | 0 |  |
| Soroksár | East | 4 | 0 | 0 | 1 |  |
| Gödöllő | East | 1 | 1 | 0 | 0 |  |
| Szolnok | East | 3 | 1 | 1 | 0 |  |
| Kecskemét | East | 1 | 0 | 0 | 0 |  |

### Routes

From the nearest opposing start, each capital is four hops away on built routes and three when the Northern Ford is open. The ford needs a departure for a private Spur before Deep Freeze. Neither side can capture across it on turn one.

| Route | Provinces | Opening connection |
| --- | --- | --- |
| Buda grain line | Buda ↔ Győr | Built rail |
| Bakony incline | Buda ↔ Pápa | Built rail |
| Komárom batteries | Győr ↔ Komárom | Built rail |
| Vác orchard line | Győr ↔ Vác | Built rail |
| Pilis road | Komárom ↔ Visegrád | Built rail |
| Castle spur | Visegrád ↔ Vác | Built rail |
| Western belt | Vác ↔ Csepel | Built rail |
| Csepel foundry line | Pápa ↔ Csepel | Built rail |
| Pápa junction | Pápa ↔ Vác | Built rail |
| Szolnok grain line | Szolnok ↔ Gödöllő | Built rail |
| Alföld mail | Szolnok ↔ Kecskemét | Built rail |
| Colliery incline | Gödöllő ↔ Bánya | Built rail |
| Pest orchard line | Gödöllő ↔ Pest | Built rail |
| Börzsöny road | Bánya ↔ Nagymaros | Built rail |
| Market spur | Nagymaros ↔ Pest | Built rail |
| Eastern belt | Pest ↔ Soroksár | Built rail |
| Soroksár foundry line | Kecskemét ↔ Soroksár | Built rail |
| Kecskemét junction | Kecskemét ↔ Pest | Built rail |
| Northern Ford | Komárom ↔ Bánya | Private Spur or winter ice |
| Gorge Viaduct | Visegrád ↔ Nagymaros | Built river crossing |
| Iron Bridge West | Vác ↔ Iron Island | Built river crossing |
| Iron Bridge East | Iron Island ↔ Pest | Built river crossing |
| Quay West | Csepel ↔ Free Port | Built river crossing |
| Quay East | Free Port ↔ Soroksár | Built river crossing |

West starts with 5 Grain, 2 Steel and 2 Shells. East starts with 4 Grain, 2 Steel and 2 Shells. Both cities have three morale lamps, two departures, and zero prestige. Stocks cap at 8 Grain, 6 Steel and 6 Shells. Morale ranges from zero to five. Regiments stay on the map; every province keeps at least one.

Turns 1–3 are Autumn Campaign, turns 4–7 First Frost, and turns 8–10 Deep Freeze. Both sides choose their orders before either plan resolves. A side may pass with an empty order list.

East locks its orders first. You see the first order. The rest open when you dispatch. Both sides fight together. A forecast assumes no further East orders. If East passes, the public plan says East holds. A first Requisition is shown as Requisition with no train, and all departure slots remain sealed. Otherwise, each remaining departure is shown as sealed; hidden queue length is never revealed.

## Supply, income, and departures

Supply starts at your original capital if you still own it. It follows open routes through your own provinces. A separated province remains yours, but it is cut: it earns no income or connected-territory prestige, and it cannot be reinforced or used for construction, trade, or Assault. A cut force can still March on foot and fights at one strength less.

Built railway stays open. The Northern Ford is closed before freeze unless you build your private Spur; the Spur opens it only for you. Deep Freeze opens the Ford to both sides without a Spur and removes its river penalty. The south quay bridges remain open through winter. Free Port freezes and both trades close. River crossings normally reduce attack strength by one.

At each nonterminal dawn, supplied provinces produce the native income in the table. With the opening holdings, West earns 3 Grain, 1 Steel and 1 Shell per dawn. East earns 2 Grain, 2 Steel and 1 Shell. Each built Works adds one Shell while its province is supplied. Production is added after combat and capped by good, with overflow recorded as waste.

The next turn's departures are two, plus one if your capital has a Loop, plus one if both hub provinces (Vác and Pest) are supplied by you, up to four. A Loop or captured hub changes capacity at dawn. You cannot gain a departure during the current draft.

## Orders

Every order uses one departure except Requisition, which is free. Costs and gains apply in queue order. Goods cannot exceed their caps.

| Order | Cost | Effect |
| --- | --- | --- |
| March `{from,to,n}` | None | Send a positive number of regiments over one open adjacent route, leaving one behind. It may target an enemy or neutral province. One March or Assault may leave an origin and enter a target per side. |
| Assault `{from,to,n}` | 2 Shells | A supplied-origin attack with the same movement limits. Its barrage adds two attack strength. |
| Reinforce `{from,to,n}` | None | Move one or two regiments between distinct supplied friendly provinces by the shortest open friendly route, leaving one behind. |
| Bread | 2 Grain | Feed your capital, add one morale lamp at dusk, and earn the season's Bread prestige. |
| Requisition | None | Gain two Shells immediately, if there is room and opening morale is at least two. Lose two lamps at dusk. |
| Fortify `{to}` | 2 Steel | Add a permanent Fort to a supplied friendly province without one. It adds one defence strength. |
| Works `{to}` | 3 Steel | Add Works to supplied friendly farmland or a mine. It adds one Shell at each supplied dawn and keeps native production. |
| Loop | 3 Steel | Add a permanent Loop to your capital for one extra departure from next turn. |
| Spur | 2 Steel | Before Deep Freeze, open the Northern Ford for your side. At least one Ford endpoint must be supplied. |
| Trade Grain | 2 Grain | At an owned, supplied port before Deep Freeze, gain one Steel. |
| Trade Steel | 1 Steel | At an owned, supplied port before Deep Freeze, gain two Grain. |

Fortify and Works can each be ordered once per province per turn. Each other order type can be used once per side, except movement and Reinforce may be repeated subject to their limits. The two trade directions share one use. A Spur opens the Ford for later orders in the same queue; it cannot legalize an earlier movement. A trade can fund a later order. If an earlier order is removed, dependent orders are checked again.

## Combat and settlement

Attack strength is `max(0, regiments + morale bonus − cut-origin penalty − river penalty + barrage)`. The morale bonus is −1 at zero or one lamp, +1 at four or five, and zero otherwise. Defender strength is the resting garrison plus its morale bonus, minus one if cut, plus one for a Fort. Neutral guards defend at one.

Orders are booked before combat. Reinforcements and construction happen before comparisons; marching columns are reserved from their origins. Defenders are the regiments left behind. Battles are simultaneous, and a province captured this turn cannot launch a second attack.

An attack captures only when its strength is strictly greater than defence. A captured province keeps its structures, changes owner, and is occupied by the surviving column (`max(1, n−1)`). Otherwise defenders hold and one attacker is lost; the remaining attackers return if their origin remains friendly, or surrender if it fell. No returning column joins another battle.

Two sides entering the same neutral province race. The strongest must strictly beat both the guard and the other column to capture. A tie or a failure to beat the guard leaves the guard in place; each column loses one and withdraws.

Opposing columns on the same edge meet. A column breaks through only if it beats the garrison at its destination plus the opposing attack strength. A breakthrough captures; the repelled column surrenders if its origin was taken. If neither breaks through, both lose one and return, with both flags unchanged.

After flags are planted, supply is recalculated for the current weather. Each side gains `max(0, supplied provinces − 6) + Bread prestige` at dusk. The baseline uses `prestigeBaseOffset: 6`, so the opening six holdings earn zero land prestige. Bread is worth one point in Autumn and First Frost, two in Deep Freeze. Prestige never goes below zero and unused goods have no value.

At dusk, morale becomes `clamp(opening morale + Bread − seasonal missed-Bread loss − 2×Requisition − bombardment, 0, 5)`. Missed Bread costs one lamp in Autumn and two in First Frost or Deep Freeze. Bombardment costs one lamp if an enemy Assault reaches the capital comparison, whether it captures or is held. One pulse is applied after the combined changes. At the next dawn, morale 0–1 drafts no volunteers, 2–3 drafts one, and 4–5 drafts two into the capital.

## The Baker & Gun Crew opening

On seed 1887, Kolar telegraphs Assault 3 from Soroksár to Free Port. His sealed order is Bread. These are the outcomes after Dispatch.

| West’s two departures | Iron Island | Free Port | Buda lamps at dusk → volunteers at dawn | West–East prestige |
| --- | --- | --- | --- | --- |
| A · March 4 from Vác to Iron Island, then Bread | West, 3 regiments | East, 2 regiments | 4 → 2 | 2–2 |
| B · March 4 from Vác to Iron Island, then Assault 3 from Csepel to Free Port | West, 3 regiments | 4–4 tie. The neutral guard holds. Each side loses one regiment and two return. | 2 → 1 | 1–1 |
| C · Reinforce 2 from Buda to Csepel via Pápa, then Assault 5 from Csepel to Free Port | Neutral, 1 guard | West wins 6–4 and occupies with 4 regiments | 2 → 1 | 1–1 |

## Victory and the record

Taking the opposing capital wins immediately. If both capitals fall, compare cumulative prestige at dusk, then total provinces, then morale. An exact tie is a draw. Otherwise, owning at least 11 provinces wins by territory. If neither happens before the end of turn ten, compare the same three measures for an armistice. A winner can have less prestige than the loser if capital or territory decides the war.

Every resolved turn records both queues, ordered cargo loads, battles and modifiers, dusk and dawn supply, events, and a per-side ledger. For each good, the ledger balances `before − spent + gained + gross income − waste = after`. Terminal turns stop after dusk: no final income, volunteer draft, or turn advance.
