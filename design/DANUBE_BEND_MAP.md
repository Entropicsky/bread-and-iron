# Bread & Iron · The Danube Bend, 1887

**Design candidate · 19 December 2026 · 02:44 ET map revision**  
A gorge, two ivory islands and a river that changes direction twice. Set the black iron span against pale water so the eye finds it first. Follow the ochre line back from the western quay and it ends at the baker's lit window.

This replaces the 12-province layout and its scoring baseline in the [Wave 4 mandate](WAVE4_MANDATE.md). The existing combat, train, seasons, lamps and telegraph rules still resolve the opening. Only the data and staging below are proposed. The running game has not been changed by this document.

## Field sketch

```text
                            N   -z
  +-------------------------\~~\--------------------------------------------+
  |                          \~~\ ^^^ BORZSONY                              |
  |  Gyor ----- Komarom ......\~~\........ Banya -----^ MATRA ^---- Godollo |
  |    \          \            `~~`----.     \                         /    |
  |     \      ^ PILIS          `--.~~~\     Nagymaros*              /      |
  |      \       ^    Visegrad* ======~~~====== /                   /       |
  |       \              \         .~~/   \~~. /                   /        |
  | [yard] BUDA           \       /~~/     \~~\             SZOLNOK [yard]  |
  |           \           Vac ====~~= IRON* =~~==== Pest           /        |
  |           /         /    \    \~~\     /~~/      \           /          |
  |  ^ BAKONY          /      \    `-.~~~~~.-'        \         /           |
  |    ^    /         /        \    /M~`--.~~\        \       /             |
  |    ^  Papa --------------- Csepel =~= PORT* =~~= Soroksar --- Kecskemet |
  |                                  \~~\     /~~/        .. ALFOLD ..      |
  |                                   `--.~~~~.-'                           |
  +---------------------------------------\~~\------------------------------+
                          S   +z     Csepel outflow

  ~ Danube    ... Northern Ford    = bridge or quay    ^ relief
  * neutral   IRON Iron Island     PORT Free Port      M SMS Maros patrol
```

The sketch locates features. The 24 edge records below govern movement. Keep the accents on the actual plates. Visegrád and Nagymaros face one another across the bend. Pápa anchors the Transdanubian rear and Kecskemét the plain. This is a compressed campaign board. Buda and Pest are district names after the 1873 union. Vác retains its western command role from the game despite the town's actual east-bank location. The iron crossing, Free Port, military front and timetable are scenario fiction.

## How the valley plays

**Six holdings each, four prizes.** Seven per side leaves two unclaimed sites, already spoken for by the island and port. Six gives the gorge two independent approaches. A force can occupy a height, then push over the viaduct or threaten the other approach from the hub. Each bank has six owned nodes and seven built domestic links on turn one. The connected graph has two independent cycles per bank (7 − 6 + 1). Cut Győr before West holds Visegrád and Komárom loses supply. Cut Pápa alone and Csepel can still draw through Vác. The capital's two exits are real targets.

**Eleven to win.** Six plus all four prizes yields ten. Eleven demands at least one enemy holding even after a sweep, or three enemy holdings with a two-prize split. Twelve raises each requirement by one within ten turns. Start both scores at zero and deduct six from supplied land at dusk, floored at zero. A pass against a pass gives neither side a star. Capital capture still ends the war immediately, with the existing tiebreak if both fall.

| Approach | From the nearest enemy start to a capital | Minimum |
| --- | --- | ---: |
| Northern Ford | Komárom → Bánya → Gödöllő → Szolnok, or the reverse-bank equivalent | 3 |
| Gorge Viaduct | Vác → Visegrád → Nagymaros → Pest → Gödöllő → Szolnok | 5 |
| Iron bridges | Vác → Iron Island → Pest → Kecskemét → Szolnok | 4 |
| Southern quays | Csepel → Free Port → Soroksár → Kecskemét → Szolnok | 4 |

The ford costs one departure for the private Spur before turn eight. West's sole regiment must hold Komárom. East can send one, at most power 1 + 2 − 1 = 2 against the fort's 1 + 1 = 2. Ties hold. Reinforcement would need a third departure. Thus even the short route first crosses on turn two at the earliest. A captured origin only becomes usable next turn. Built paths need four or more separate advances. The turn-three capital rush is closed in both directions.

West has two men in the grain belt, a fortified north and five Grain in hand. East has two at the mine, twice the daily Steel and the Pest industrial route. Both field 16 regiments and start with two Steel, two Shells, three of five lamps and two departures. East's opening Steel drops from three to two because the three-Steel trial bought a Loop behind the lead. Two restores the bakery decision while keeping the mine valuable. The coal seam pays Steel. Pápa, Nagymaros and Kecskemét are sites for future Works with zero native output. Visegrád's old castle is scenery. Only Komárom has the initial `fort` structure.

### The baker and the gun crew

Seed 1887, unmodified adaptive Kolar. Publish **Soroksár → Free Port · Assault 3 · ?**. The second order is Bread in the verified replay. Keep it sealed until dispatch. The table reports actual outcomes after both orders resolve.

| West's two departures | Iron Island | Free Port | Buda at dusk → dawn |
| --- | --- | --- | --- |
| A · March 4 from Vác, feed Buda | West 3 | East 2 | 4 lamps → 2 volunteers |
| B · March 4 from Vác, Assault 3 from Csepel | West 3 | 4–4, guard holds, each loses 1 and returns 2 | 2 lamps → 1 volunteer |
| C · Reinforce 2 from Buda to Csepel, Assault 5 from Csepel | Guard holds | 6–4, West 4 | 2 lamps → 1 volunteer |

Keep all three answers visible through ordinary actions. The two-man transfer can pass through Pápa in a single train. No direct capital-to-works shortcut is needed. Give the baker the last light when the player hovers Bread, and the quay gun crew that light when the player hovers reserves.

## Cutting the board

- **Stock.** World coordinates are [x,z], north at negative z. Cut a 36 × 22 slab around the 34 × 20 playable rectangle. Reserve the outer unit for walnut. Polygon winding is positive in numeric x,z. Flip winding once if the mesh projection reverses it. Keep station coordinates independent of polygon centroids.
- **Water.** Use `WATER.outer` with the two named province rings as holes, reversing hole winding for tessellation. These are the exact cut banks. Lay one continuous petrol-blue bed below them. This replaces the old shared river seams and avoids carving the channel twice. `RIVER_SPINE`, branch `points` and ford `points` use [x,z,halfWidth] in world units for the inset current, with linear interpolation and round joins clipped at the rim. The main flow takes the east arm around Iron Island, then swings west of Free Port. The other arms reconnect at identical control points. The shallow sill sits 0.08 below the surface. Show gravel at low water, sleepers on a private spur, continuous ice in deep freeze.
- **Track.** For each edge concatenate the origin anchor, `RAIL_VIA[from + '>' + to] ?? []`, then the destination anchor. Reverse the whole sequence on the return journey. Intersect the centerline with the cut banks for abutments. Shared-seam midpoint fallback misses the gorge. Retain these polylines for picking and movement. Clip or recheck any cosmetic rounding and ballast. Each siding box holds four parallel east–west bays. Use x midpoint, track length 3.15, z offsets ±0.365 and ±1.095 from its z midpoint. Noses face the capital anchor, east in Buda and west in Szolnok.
- **Relief.** Sweep each range at its stated horizontal radius and peak height above land. Cut stepped limestone faces at 35%, 65% and 100% height. Face the dark scree toward the gorge and leave bright caps above it. Give Bakony rounder saddles, Mátra charcoal bands and the Great Alföld a shallow straw wash. Fade the wash across the open plain. Preserve province ink across all layers. Draw five curving furrows inside each 0.45-radius terrace at its angle in radians from +x toward +z. Plant three uneven firs within 0.23 of each pine point. Keep the rails visible.
- **Patrol.** Evaluate `MAROS_PATH` as one cubic Bézier, four [x,z] controls in order, travelling back and forth with eased reversals. The black hull rides the western arm short of the quay. Keep the hull inside a 0.64-radius disc. Freeze the monitor and remove its wake with shipping. No naval attack bonus.
- **Plates.** Keep a hairline of exposed ivory around each neutral guard. Use soot-black trusses at the central crossing, shorter green copper cranes at the quays and sparse hatching on the uplands. Let the long stem of the river carry the eye. Omit a decorative square grid and secondary district frames.

## Implementation data

One JSON object. Export the layout fields by their existing names. The engine consumes the following composition. Apply the same overrides to the existing defaults while retaining the other economic, home-front, combat and preset settings. Keep the two central hubs as the only pair that earns a train.

```js
const { configDefaults, provinces, edges } = data
const engine = createEngine({
  ...configDefaults,
  map: { ...configDefaults.map, provinces, edges }
})
const state = engine.createGame(1887)
```

```json
{
  "BOARD_WIDTH": 36,
  "BOARD_HEIGHT": 22,
  "provinces": [
    {"id":"wFarm","name":"Győr","at":[-14.13,-6.92],"polygon":[[-17,-10],[-11.25,-10],[-10.68,-7.23],[-11.48,-5.67],[-9.32,-3.91],[-9.26,-2.81],[-12.42,-3.84],[-14.08,-3.1],[-17,-3.66]],"terrain":"farmland","owner":"west","regiments":2,"structures":[]},
    {"id":"wCap","name":"Buda","at":[-11.58,0.43],"polygon":[[-17,-3.66],[-14.08,-3.1],[-12.42,-3.84],[-9.26,-2.81],[-9.96,3.26],[-13.46,4.38],[-17,3.56]],"terrain":"capital","owner":"west","regiments":3,"structures":[]},
    {"id":"wNorth","name":"Komárom","at":[-9.03,-7.58],"polygon":[[-11.25,-10],[-6.44,-10],[-5.81,-8.41],[-4.72,-6.83],[-6.93,-6.14],[-9.32,-3.91],[-11.48,-5.67],[-10.68,-7.23]],"terrain":"fort","owner":"west","regiments":1,"structures":["fort"]},
    {"id":"wHub","name":"Vác","at":[-6.65,1.29],"polygon":[[-9.26,-2.81],[-9.32,-3.91],[-6.37,-1.28],[-4.03,-1.65],[-3.79,0.76],[-3.28,2.4],[-2.13,3.47],[-8.03,5.05],[-9.96,3.26]],"terrain":"hub","owner":"west","regiments":5,"structures":[]},
    {"id":"wWorks","name":"Csepel","at":[-5.08,7.18],"polygon":[[-8.03,5.05],[-2.13,3.47],[-2.85,5.06],[-2.41,7.21],[-1.85,8.91],[1.58,10],[-7.11,10],[-8.28,7.68]],"terrain":"works","owner":"west","regiments":4,"structures":[]},
    {"id":"papa","name":"Pápa","at":[-12.45,7.06],"polygon":[[-17,3.56],[-13.46,4.38],[-9.96,3.26],[-8.03,5.05],[-8.28,7.68],[-7.11,10],[-17,10]],"terrain":"farmland","owner":"west","regiments":1,"structures":[]},
    {"id":"visegrad","name":"Visegrád","at":[-5.27,-3.79],"polygon":[[-9.32,-3.91],[-6.93,-6.14],[-4.72,-6.83],[-2.39,-5.3],[-2.06,-4.32],[-3.47,-3.28],[-4.03,-1.65],[-6.37,-1.28]],"terrain":"fort","owner":null,"regiments":1,"structures":[]},
    {"id":"island","name":"Iron Island","at":[0,0],"polygon":[[-0.45,-2.95],[1.95,-2.55],[2.4,-1],[2,1.4],[0.8,2.9],[-1.68,2.3],[-2.3,0.25],[-1.95,-2.45]],"terrain":"bridgehead","owner":null,"regiments":1,"structures":[]},
    {"id":"port","name":"Free Port","at":[1.32,6.52],"polygon":[[0,4.05],[2.25,3.75],[3.45,4.6],[3.84,7.1],[3.05,8.97],[1.5,9.32],[-0.58,8.32],[-1.18,5.26]],"terrain":"port","owner":null,"regiments":1,"structures":[]},
    {"id":"nagymaros","name":"Nagymaros","at":[5.96,-6.13],"polygon":[[3.72,-8.45],[7.8,-8.95],[8.38,-7.44],[8.92,-4.46],[5.62,-3.25],[3.22,-3.85],[2.78,-5.11]],"terrain":"farmland","owner":null,"regiments":1,"structures":[]},
    {"id":"eNorth","name":"Bánya","at":[1.29,-7.62],"polygon":[[-4.56,-10],[4.5,-10],[3.72,-8.45],[2.78,-5.11],[-0.8,-5.64],[-3.57,-7.48],[-4.37,-8.82]],"terrain":"mine","owner":"east","regiments":2,"structures":[]},
    {"id":"eHub","name":"Pest","at":[6.48,0.42],"polygon":[[3.22,-3.85],[5.62,-3.25],[8.92,-4.46],[9.23,-2.86],[10.01,3.65],[9.49,4.39],[4.07,3.26],[3.13,2.38],[4.23,-1.72]],"terrain":"hub","owner":"east","regiments":5,"structures":[]},
    {"id":"eWorks","name":"Soroksár","at":[7.76,6.99],"polygon":[[4.07,3.26],[9.49,4.39],[10.33,8.15],[9.65,10],[4.11,10],[5.32,8.78],[5.76,6.76],[5.14,4.4]],"terrain":"works","owner":"east","regiments":4,"structures":[]},
    {"id":"eFarm","name":"Gödöllő","at":[12.84,-6.68],"polygon":[[4.5,-10],[17,-10],[17,-2.89],[13.62,-3.76],[9.23,-2.86],[8.92,-4.46],[8.38,-7.44],[7.8,-8.95],[3.72,-8.45]],"terrain":"farmland","owner":"east","regiments":1,"structures":[]},
    {"id":"eCap","name":"Szolnok","at":[11.58,0.23],"polygon":[[9.23,-2.86],[13.62,-3.76],[17,-2.89],[17,3.79],[14.82,4.26],[11.45,3.26],[10.01,3.65]],"terrain":"capital","owner":"east","regiments":3,"structures":[]},
    {"id":"kecskemet","name":"Kecskemét","at":[13.59,6.82],"polygon":[[9.49,4.39],[10.01,3.65],[11.45,3.26],[14.82,4.26],[17,3.79],[17,10],[9.65,10],[10.33,8.15]],"terrain":"farmland","owner":"east","regiments":1,"structures":[]}
  ],
  "edges": [
    {"from":"wCap","to":"wFarm","river":false,"railBuilt":true,"label":"Buda grain line"},
    {"from":"wCap","to":"papa","river":false,"railBuilt":true,"label":"Bakony incline"},
    {"from":"wFarm","to":"wNorth","river":false,"railBuilt":true,"label":"Komárom batteries"},
    {"from":"wFarm","to":"wHub","river":false,"railBuilt":true,"label":"Vác orchard line"},
    {"from":"wNorth","to":"visegrad","river":false,"railBuilt":true,"label":"Pilis road"},
    {"from":"visegrad","to":"wHub","river":false,"railBuilt":true,"label":"Castle spur"},
    {"from":"wHub","to":"wWorks","river":false,"railBuilt":true,"label":"Western belt"},
    {"from":"papa","to":"wWorks","river":false,"railBuilt":true,"label":"Csepel foundry line"},
    {"from":"papa","to":"wHub","river":false,"railBuilt":true,"label":"Pápa junction"},
    {"from":"eCap","to":"eFarm","river":false,"railBuilt":true,"label":"Szolnok grain line"},
    {"from":"eCap","to":"kecskemet","river":false,"railBuilt":true,"label":"Alföld mail"},
    {"from":"eFarm","to":"eNorth","river":false,"railBuilt":true,"label":"Colliery incline"},
    {"from":"eFarm","to":"eHub","river":false,"railBuilt":true,"label":"Pest orchard line"},
    {"from":"eNorth","to":"nagymaros","river":false,"railBuilt":true,"label":"Börzsöny road"},
    {"from":"nagymaros","to":"eHub","river":false,"railBuilt":true,"label":"Market spur"},
    {"from":"eHub","to":"eWorks","river":false,"railBuilt":true,"label":"Eastern belt"},
    {"from":"kecskemet","to":"eWorks","river":false,"railBuilt":true,"label":"Soroksár foundry line"},
    {"from":"kecskemet","to":"eHub","river":false,"railBuilt":true,"label":"Kecskemét junction"},
    {"from":"wNorth","to":"eNorth","river":true,"railBuilt":false,"frozenOpen":true,"label":"Northern Ford"},
    {"from":"visegrad","to":"nagymaros","river":true,"railBuilt":true,"label":"Gorge Viaduct"},
    {"from":"wHub","to":"island","river":true,"railBuilt":true,"label":"Iron Bridge West"},
    {"from":"island","to":"eHub","river":true,"railBuilt":true,"label":"Iron Bridge East"},
    {"from":"wWorks","to":"port","river":true,"railBuilt":true,"label":"Quay West"},
    {"from":"port","to":"eWorks","river":true,"railBuilt":true,"label":"Quay East"}
  ],
  "configDefaults": {
    "map": {"capitals":{"west":"wCap","east":"eCap"},"hubs":["wHub","eHub"],"portId":"port"},
    "clock": {"maxTurns":10,"territoryWin":11,"capitalWinsImmediately":true,"prestigeBaseOffset":6},
    "rails": {"maxReinforceMen":2},
    "telegraph": {"mode":"lead_train"},
    "economy": {
      "starting": {
        "west": {"grain":5,"steel":2,"shells":2,"morale":3,"score":0,"slots":2,"spur":false},
        "east": {"grain":4,"steel":2,"shells":2,"morale":3,"score":0,"slots":2,"spur":false}
      },
      "nativeIncome": {
        "wFarm": {"grain":2,"steel":0,"shells":0},
        "wCap": {"grain":1,"steel":1,"shells":0},
        "wNorth": {"grain":0,"steel":0,"shells":0},
        "wHub": {"grain":0,"steel":0,"shells":0},
        "wWorks": {"grain":0,"steel":0,"shells":1},
        "papa": {"grain":0,"steel":0,"shells":0},
        "visegrad": {"grain":0,"steel":0,"shells":0},
        "island": {"grain":0,"steel":0,"shells":0},
        "port": {"grain":0,"steel":0,"shells":0},
        "nagymaros": {"grain":0,"steel":0,"shells":0},
        "eNorth": {"grain":0,"steel":1,"shells":0},
        "eHub": {"grain":0,"steel":0,"shells":0},
        "eWorks": {"grain":0,"steel":0,"shells":1},
        "eFarm": {"grain":1,"steel":0,"shells":0},
        "eCap": {"grain":1,"steel":1,"shells":0},
        "kecskemet": {"grain":0,"steel":0,"shells":0}
      }
    }
  },
  "CAPITAL_SIDINGS": {
    "west": {"xMin":-16.84,"xMax":-13.55,"zMin":-1.65,"zMax":1.86},
    "east": {"xMin":13.55,"xMax":16.84,"zMin":-1.65,"zMax":1.86}
  },
  "WATER": {
    "outer": [
      [-4.56,-10],
      [-4.37,-8.82],
      [-3.57,-7.48],
      [-0.8,-5.64],
      [2.78,-5.11],
      [3.22,-3.85],
      [4.23,-1.72],
      [3.13,2.38],
      [4.07,3.26],
      [5.14,4.4],
      [5.76,6.76],
      [5.32,8.78],
      [4.11,10],
      [1.58,10],
      [-1.85,8.91],
      [-2.41,7.21],
      [-2.85,5.06],
      [-2.13,3.47],
      [-3.28,2.4],
      [-3.79,0.76],
      [-4.03,-1.65],
      [-3.47,-3.28],
      [-2.06,-4.32],
      [-2.39,-5.3],
      [-4.72,-6.83],
      [-5.81,-8.41],
      [-6.44,-10]
    ],
    "holes": ["island","port"]
  },
  "RIVER_SPINE": [
    [-5.5,-10,0.77],
    [-5.14,-8.85,0.66],
    [-4.71,-8,0.5],
    [-4.2,-7.24,0.45],
    [-3.03,-6.45,0.43],
    [-1.52,-5.42,0.39],
    [0,-4.78,0.48],
    [1.55,-4.03,0.7],
    [2.57,-2.87,0.54],
    [3.21,-1.49,0.6],
    [3.03,-0.1,0.61],
    [2.57,1.55,0.47],
    [1.74,2.81,0.31],
    [0.64,3.37,0.27],
    [-0.21,3.43,0.42],
    [-1.11,3.8,0.51],
    [-1.92,5.17,0.64],
    [-1.82,6.69,0.58],
    [-1.38,8.05,0.45],
    [-1.06,8.54,0.38],
    [-0.22,9,0.31],
    [1.52,9.63,0.18],
    [3,10,0.43]
  ],
  "RIVER_BRANCHES": [
    {
      "id": "pilisArm",
      "points": [[0,-4.78,0.48],[-1.41,-4.06,0.6],[-2.56,-2.68,0.54],[-3.13,-1.11,0.71],[-3.12,0.36,0.66],[-2.55,1.98,0.53],[-1.72,3.08,0.41],[-0.21,3.43,0.42]]
    },
    {
      "id": "soroksarArm",
      "points": [[1.74,2.81,0.31],[2.52,3.09,0.44],[3.72,3.98,0.5],[4.55,5.14,0.55],[4.79,6.77,0.69],[4.42,8.26,0.66],[3.66,9.41,0.5],[3,10,0.54]]
    }
  ],
  "FORD_REACH": {"from":"wNorth","to":"eNorth","points":[[-4.99,-8.41,0.48],[-4.71,-8,0.5],[-4.37,-7.48,0.46]],"depth":0.08},
  "MAROS_PATH": [[-1.03,3.56],[-1.48,4.26],[-2.22,4.99],[-1.89,5.95]],
  "RAIL_VIA": {
    "wFarm>wHub": [[-12.38,-6.57],[-11.39,-4.59],[-9.89,-3.42],[-9.02,-3.17],[-8.47,-2.3],[-8.38,1.05]],
    "eFarm>eNorth": [[11.14,-6.76],[10.85,-8.59],[9.06,-9.42],[5.3,-9.38],[3.45,-8.91],[3.01,-7.8]],
    "eFarm>eHub": [[11.46,-6.24],[11.13,-4.75],[9.22,-3.73],[8.42,-3.28],[8.2,0.17]],
    "kecskemet>eHub": [[11.95,6.51],[11.69,4.78],[9.69,4.01],[8.21,2.41],[7.92,0.83]],
    "visegrad>nagymaros": [[-3.12,-3.97],[-1.37,-4.36],[1.4,-4.42],[3.57,-4.67],[4.36,-5.72],[4.69,-5.94]],
    "wNorth>eNorth": [[-6.48,-7.85],[-4.71,-8],[-3.17,-7.99],[-0.49,-7.64]],
    "wCap>wFarm": [[-9.89,0.34],[-9.57,-0.24],[-9.58,-2.34],[-10.32,-3.37],[-12.35,-4.67],[-12.68,-6.45]],
    "wCap>papa": [[-13.02,0.74],[-13.11,2.54],[-13.48,4.04],[-14.09,5.1],[-14.13,6.9]],
    "wNorth>visegrad": [[-7.51,-7.07],[-7.05,-6.31],[-7.06,-4.13],[-6.78,-3.77]],
    "visegrad>wHub": [[-6.67,-3.38],[-6.68,-2.05],[-5.83,-1.21],[-5.12,-1.09],[-4.77,-0.61],[-4.77,1.05],[-5.21,1.14]],
    "wHub>wWorks": [[-5.23,1.68],[-4.31,3.56],[-3.35,4.93],[-3.11,7.01]],
    "papa>wHub": [[-10.71,6.75],[-10.16,4.66],[-8.67,3.49],[-8.01,1.78]],
    "eCap>eFarm": [[9.86,0.12],[9.58,-0.34],[9.62,-2.43],[10.79,-3.26],[13.08,-4.12],[14.4,-4.65],[14.45,-6.43]],
    "eCap>kecskemet": [[12.94,0.47],[13.08,2.38],[15.27,4.41],[15.31,6.49]],
    "eNorth>nagymaros": [[2.92,-7.38],[3.84,-6.43],[4.4,-6.18]],
    "nagymaros>eHub": [[7.47,-5.85],[7.55,-4.32],[6.31,-3.04],[4.75,-2.21],[4.69,0.22]],
    "eHub>eWorks": [[5.08,0.86],[5.06,2.22],[6.07,4.41],[6.14,6.65]],
    "wHub>island": [[-5.27,1.35],[-4.09,0.97],[-2.43,0.39]],
    "wWorks>port": [[-3.03,7.31],[-1.72,6.93]]
  },
  "MOUNTAIN_RANGES": [
    {"name":"Bakony Hills","radius":0.61,"height":0.72,"points":[[-16.1,7.29],[-15.68,5.99],[-15.02,5.2],[-14.7,4.13],[-14.32,3.46]]},
    {"name":"Pilis","radius":0.39,"height":0.94,"points":[[-7.68,-1.86],[-7.81,-3.28],[-7.88,-4],[-7.75,-4.93]]},
    {"name":"Börzsöny","radius":0.38,"height":1.08,"points":[[-3.37,-9.39],[-2.67,-8.89],[-1.99,-8.76],[-1.19,-8.75],[-0.72,-9.14]]},
    {"name":"Mátra Coal Foothills","radius":0.55,"height":0.85,"points":[[9.26,-8.55],[9.92,-7.66],[10.08,-6.46],[9.8,-5.92],[9.32,-5.4]]},
    {"name":"Great Alföld Plains","radius":0.48,"height":0.07,"points":[[16.04,4.42],[16.16,5.58],[16.15,7.51],[15.6,9.22],[14.81,9.45],[12.43,9.42],[11.79,9.27],[10.18,9.14]]}
  ],
  "WHEAT_TERRACES": [
    {"at":[-15.81,-4.92],"angle":-0.48},
    {"at":[-9.8,8.08],"angle":0.58},
    {"at":[15.54,-6.92],"angle":-0.61},
    {"at":[11.59,8.51],"angle":0.33}
  ],
  "PINE_CLUSTERS": [[-15.1,7.86],[-14.68,6.51],[-7.61,-1.9],[-1.59,-7.22],[4.32,-3.14],[10.16,-5.12]]
}
```

## Verification record

Ran Node from the game root against the JSON below the implementation heading, importing the working copies of `src/rules.js` and `src/rival.js`. Base commit `9b88a3f`, rules SHA-256 prefix `d89e5c55f205`, rival `338dec77c1f0`, config `99292be25157`. The JSON digest uses UTF-8 `JSON.stringify(JSON.parse(block))` in source order.

1. Checked signed shoelace area, vertex bounds, all nonadjacent self-segments, every pair of boundary segments and strict point-in-polygon in both directions. Triangulated each concave polygon and the holed water face with Three.js ShapeUtils. Clipped every triangle pair across distinct faces using Sutherland–Hodgman and summed absolute intersection areas, with tolerance 1e−8. Required exact reversed endpoints on every internal segment and single coverage on the perimeter.
2. Measured point-to-segment distances and all anchor pairs. Tested rectangle corners and continuous boundaries for the building, stand and badge on every site. Half-extents were (1.80,1.10) at z−1.45 for capitals or (1.42,0.94) at z−1.25 elsewhere, (1,0.60) at z+1.15, and (1.12,0.20) at z+1.77. Both yards fit within dry land and miss their capital boxes. Split each track at all polygon intersections and checked the province of every open interval. Tested tracks against each other and the reserved boxes.
3. For each water segment with length L and half-width change Δ, sampled N = ceil(200 × (L + |Δ|)) equal intervals and subtracted (L + |Δ|)/(2N) from the smallest measured bank margin after width. Distance can decrease at most that much between samples. The inlet and outlet terminate flush at the frame. For Maros, sampled 1,024 intervals and subtracted three times the longest control segment divided by 2,048, a derivative bound. Tested the five relief sweeps continuously against water, frame, yards, anchors and the reserved boxes.
4. Checked own-rail reachability and engine supply separately. Measured shortest paths from all enemy starts. Enumerated minimal first-turn ford attack queues with optional Requisition. Checked each proposed order in the legal list after its prefix, compared preview and resolution, and asserted the actual Kolar plan, public prefix, guards, occupiers, lamps, draft and scores.

**Exact console output**

```text
Node v25.8.1 | JSON SHA-256 0cd6310990262aaa4b000fc99adc6da7a1b2e43c3b6ecd5570606b97d6eeff1a
16 simple CCW | vertices 7..9 | outside 0 | 120 pairs | proper crossings 0 | strict vertex intrusions 0
Clipped overlap land/land 0.00000 | land/water 0.00000 | land 606.01220 + water 73.98780 = 680.00000
Reversed pairs land 36 / shoreline 41 | axis-aligned internal land seams 0 | unmatched internal 0 | perimeter 108.00
Minimum anchor clearance 1.68668 (wNorth) | spacing 4.90194 across 120 pairs
48 footprint boxes inside | minimum margin 0.12390 | yard margins W/E 0.16000/0.16000
Water ribbons slack >= 0.0352 | Maros cubic clearance >= 0.7473 | relief sweeps clear 5/5
24 track centerlines | unintended provinces 0 | proper track crossings 0 | box intersections 0
west supplied 6/6 | cut 0 | men 16 | minimum enemy hops built/all 4/3 | gross G/St/Sh 3/1/1 | pass/pass prestige 0
east supplied 6/6 | cut 0 | men 16 | minimum enemy hops built/all 4/3 | gross G/St/Sh 2/2/1 | pass/pass prestige 0
T1 ford minimal legal attack prefixes 6 (including optional Requisition) | captures 0
1887 adaptive east | lead_train Assault 3 Soroksár -> Free Port | sealed slots 1 | revealed Bread
A | island west 3 | port east 2 | port power W/E -/4 | W lamps/draft 4/2 | stars W/E 2/2
B | island west 3 | port neutral 1 | port power W/E 4/4 | W lamps/draft 2/1 | stars W/E 1/1
C | island neutral 1 | port west 4 | port power W/E 6/4 | W lamps/draft 2/1 | stars W/E 1/1
```

The receipt covers two-dimensional design geometry, centerlines and the stated seed. Full mesh widths, camera projection, screen-space labels, motion, campaign balance and play appeal still require the integrated build. The old map's simulation results do not qualify this one.
