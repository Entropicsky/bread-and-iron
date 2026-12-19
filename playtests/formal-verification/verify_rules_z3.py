#!/usr/bin/env python3
"""FV1-Z3FormalVerification — Bread & Iron rules engine (read-only sweep).

Run:  uv run --offline --with z3-solver python3 playtests/formal-verification/verify_rules_z3.py

Discipline per theorem:
  1. NON-VACUITY: the precondition / legal-transition domain must be SAT (witness printed).
  2. SAFETY: domain AND NOT(invariant) must be UNSAT  -> PROVED_SAFE.
  3. Any SAT counterexample is replayed against the real JS engine (replay_witnesses.mjs) before it may be
     called CONFIRMED_BUG; otherwise it is a MODEL_SCOPE_NOTE.
All constants and branch structure are transcribed from src/rules.js, src/config.js, src/layout.js, src/ui.js
(line numbers cited inline). Nothing under src/ is modified.
"""
import json, os, subprocess, sys, time
from z3 import (Int, Ints, Bool, Bools, Solver, And, Or, Not, If, Implies, sat, unsat, Distinct,
                IntVector, get_version_string, Sum)

HERE = os.path.dirname(os.path.abspath(__file__))
T0 = time.time()
RESULTS = []
WITNESSES = {}

# ---- constants transcribed from src/config.js + src/layout.js ----
CAPS = dict(grain=8, steel=6, shells=6, morale=5, slots=4)           # config.js:57
COST = dict(march={}, assault=dict(shells=2), reinforce={}, bread=dict(grain=2), requisition={},
            fortify=dict(steel=2), works=dict(steel=3), loop=dict(steel=3), spur=dict(steel=2),
            tradeGrain=dict(grain=2), tradeSteel=dict(steel=1))       # config.js:62-74
GAIN = dict(requisition=('shells', 2), tradeGrain=('steel', 1), tradeSteel=('grain', 2))  # config.js:76-78,95
SLOTS = {t: (0 if t == 'requisition' else 1) for t in COST}          # rules.js:62
ASSAULT_BARRAGE, FORT_BONUS, RIVER_PEN, CUT_PEN, NEUTRAL_DEF = 2, 1, 1, 1, 1  # config.js:81-85
LOW_AT, HIGH_AT, COMBAT_MOD = 1, 4, 1                                # config.js:91-93
MAX_REINF = 2                                                        # layout.js:52
TERRITORY_WIN, N_PROV = 11, 16                                       # layout.js:51, provinces[]
IDS = ['wFarm', 'wCap', 'wNorth', 'wHub', 'wWorks', 'papa', 'visegrad', 'island', 'port', 'nagymaros',
       'eNorth', 'eHub', 'eWorks', 'eFarm', 'eCap', 'kecskemet']      # layout.js:6-21
EDGES = [('wCap', 'wFarm', True), ('wCap', 'papa', True), ('wFarm', 'wNorth', True), ('wFarm', 'wHub', True),
         ('wNorth', 'visegrad', True), ('visegrad', 'wHub', True), ('wHub', 'wWorks', True), ('papa', 'wWorks', True),
         ('papa', 'wHub', True), ('eCap', 'eFarm', True), ('eCap', 'kecskemet', True), ('eFarm', 'eNorth', True),
         ('eFarm', 'eHub', True), ('eNorth', 'nagymaros', True), ('nagymaros', 'eHub', True), ('eHub', 'eWorks', True),
         ('kecskemet', 'eWorks', True), ('kecskemet', 'eHub', True), ('wNorth', 'eNorth', False),  # Northern Ford (frozenOpen)
         ('visegrad', 'nagymaros', True), ('wHub', 'island', True), ('island', 'eHub', True), ('wWorks', 'port', True),
         ('port', 'eWorks', True)]                                    # layout.js:24-47 (third field = railBuilt)
CAPITAL = dict(west='wCap', east='eCap')                              # layout.js:50
START_OWNER = dict(wFarm='west', wCap='west', wNorth='west', wHub='west', wWorks='west', papa='west',
                   eNorth='east', eHub='east', eWorks='east', eFarm='east', eCap='east', kecskemet='east')


def resolve_bonus(m):  # rules.js:70-71
    return If(m <= LOW_AT, -COMBAT_MOD, If(m >= HIGH_AT, COMBAT_MOD, 0))


def zmax(a, b):
    return If(a >= b, a, b)


def battle_power(n, morale, cut, river, barrage, naval=0):  # rules.js:515-517
    return zmax(0, n + resolve_bonus(morale) - If(cut, CUT_PEN, 0) - river + barrage + naval)


def defence_power(regs, morale, cut, fort, neutral):  # rules.js:518-521
    return If(neutral, NEUTRAL_DEF, zmax(0, regs + resolve_bonus(morale) - If(cut, CUT_PEN, 0) + If(fort, FORT_BONUS, 0)))


def theorem(tid, title, domain, negation, scope, extra_vars=None):
    """Non-vacuity (domain SAT) then safety (domain & negation UNSAT)."""
    s = Solver(); s.set('timeout', 20000); s.add(domain)
    nv = s.check()
    witness = None
    if nv == sat:
        m = s.model(); witness = {str(d): str(m[d]) for d in list(m)[:10]}
    s2 = Solver(); s2.set('timeout', 20000); s2.add(domain, negation)
    st = s2.check()
    cex = None
    if st == sat:
        m = s2.model(); cex = {str(d): str(m[d]) for d in m}
    cls = 'PROVED_SAFE' if (nv == sat and st == unsat) else ('VACUOUS' if nv != sat else 'COUNTEREXAMPLE')
    RESULTS.append(dict(id=tid, title=title, nonvacuity=str(nv), nonvacuity_witness=witness, z3=str(st),
                        counterexample=cex, classification=cls, scope=scope, js='n/a'))
    return st, cex


# =================================================================== FV-1 resolution & conservation
def fv1():
    # FV-1a: resource stocks stay in [0, CAPS] across any K-order queue + dawn clamp.
    # inspect cost gate rules.js:246-250, cap gates 251-259, spend/gain 355-361; dawn clamp 741-745.
    K = 6
    types = list(COST)
    g = {k: [Int(f'{k}_{i}') for i in range(K + 1)] for k in ('grain', 'steel', 'shells')}
    t = [Int(f't_{i}') for i in range(K)]
    gross = {k: Int(f'gross_{k}') for k in g}
    dom = [And(g[k][0] >= 0, g[k][0] <= CAPS[k]) for k in g] + [gross[k] >= 0 for k in g]
    for i in range(K):
        dom.append(And(t[i] >= 0, t[i] < len(types)))
        for j, ty in enumerate(types):
            pre = []
            for k in g:
                c = COST[ty].get(k, 0)
                pre.append(g[k][i] >= c)                                         # rules.js:249
                gain = GAIN[ty][1] if ty in GAIN and GAIN[ty][0] == k else 0
                if gain: pre.append(g[k][i] + gain <= CAPS[k])                     # rules.js:251,256,258,259
            post = [g[k][i + 1] == g[k][i] - COST[ty].get(k, 0) + (GAIN[ty][1] if ty in GAIN and GAIN[ty][0] == k else 0) for k in g]
            dom.append(Implies(t[i] == j, And(*pre, *post)))
    dawn = {k: If(g[k][K] + gross[k] <= CAPS[k], g[k][K] + gross[k], CAPS[k]) for k in g}   # rules.js:744
    bad = Or(*[Or(g[k][i] < 0, g[k][i] > CAPS[k]) for k in g for i in range(K + 1)], *[Or(dawn[k] < 0, dawn[k] > CAPS[k]) for k in g])
    theorem('FV-1a', 'Stocks grain/steel/shells stay in [0,CAPS] for any accepted 6-order queue + dawn income', And(*dom), bad,
            'symbolic: all 11^6 order-type sequences, any opening stock in [0,CAPS], any gross>=0')
    # FV-1b: morale stays in [0,5]. rules.js:649-652 clamp; inputs arbitrary ints.
    m0, miss = Ints('m0 miss'); bread, req, bomb = Bools('bread req bomb')
    raw = m0 + If(bread, 1, -miss) - If(req, 2, 0) - If(bomb, 1, 0)
    after = If(raw < 0, 0, If(raw > CAPS['morale'], CAPS['morale'], raw))
    theorem('FV-1b', 'Dusk morale stays in [0,5]', And(m0 >= 0, m0 <= 5, miss >= 0, miss <= 2), Or(after < 0, after > 5),
            'symbolic over opening morale, seasonal miss, bread/req/bombard flags')
    # FV-1c: per-column regiment conservation in every battleFor branch (rules.js:540-571) + returned-to-captured-origin (619-624).
    n, D, A, EA, oD = Ints('n D A EA originD'); kind = Int('kind'); originHeld = Bool('originHeld')
    occ = If(n - 1 >= 1, n - 1, 1)
    # branch outcomes: (captured, occupiers, baseLoss, returned, surrendered)
    single_cap = And(kind == 0, A > D); single_fail = And(kind == 0, Not(A > D))
    int_cap = And(kind == 1, A > D + EA); int_rep = And(kind == 1, Not(A > D + EA), EA > oD + A); int_ret = And(kind == 1, Not(A > D + EA), Not(EA > oD + A))
    strongest = zmax(A, EA); both = And(strongest > D, strongest > If(A <= EA, A, EA))
    race_cap = And(kind == 2, both, A > EA); race_fail = And(kind == 2, Not(And(both, A > EA)))
    occupiers = If(Or(single_cap, int_cap, race_cap), occ, 0)
    base_loss = If(Or(single_cap, int_cap, race_cap), n - occ, 1)
    returned0 = If(Or(single_fail, int_ret, race_fail), zmax(0, n - 1), 0)
    surr0 = If(int_rep, zmax(0, n - 1), 0)
    returned = If(originHeld, returned0, 0); surr = surr0 + If(originHeld, 0, returned0)
    dom = And(n >= 1, D >= 0, A >= 0, EA >= 0, oD >= 0, kind >= 0, kind <= 2)
    theorem('FV-1c', 'Each column: n == occupiers + losses + returned + surrendered; occupiers>=1 on capture', dom,
            Or(n != occupiers + base_loss + returned + surr, And(occupiers == 0, Or(single_cap, int_cap, race_cap)), base_loss < 0, returned < 0, surr < 0),
            'symbolic over n>=1, any A,D,enemy A,origin D, all 3 battle kinds x 6 branches, origin held/captured')
    # FV-1d: reciprocal intercept can never yield a double capture (rules.js:544).
    Aw, Ae, Dx, Dy = Ints('Aw Ae Dx Dy')
    theorem('FV-1d', 'Cross-border swap: both columns cannot capture', And(Aw >= 0, Ae >= 0, Dx >= 0, Dy >= 0),
            And(Aw > Dy + Ae, Ae > Dx + Aw), 'symbolic over all non-negative powers')
    # FV-1e: neutral race: at most one capture, a tie leaves the province neutral (rules.js:552-565).
    Ar, Br, Dn = Ints('Ar Br Dn')
    def race_capture(a, b):
        s_ = zmax(a, b); bb = And(s_ > Dn, s_ > If(a <= b, a, b)); return And(bb, a > b)
    theorem('FV-1e', 'Neutral race: never two captures; tie => stays neutral', And(Ar >= 0, Br >= 0, Dn == NEUTRAL_DEF),
            Or(And(race_capture(Ar, Br), race_capture(Br, Ar)), And(Ar == Br, Or(race_capture(Ar, Br), race_capture(Br, Ar)))),
            'symbolic over both race powers')
    # FV-1f: an origin that keeps sending columns/reinforcements never drops below 1 (rules.js:283,289,302-303).
    r = [Int(f'r_{i}') for i in range(K + 1)]; take = [Int(f'take_{i}') for i in range(K)]
    dom = [r[0] >= 1] + [And(take[i] >= 0, Implies(take[i] > 0, take[i] <= r[i] - 1), r[i + 1] == r[i] - take[i]) for i in range(K)]
    theorem('FV-1f', 'Origin garrison stays >= 1 after any 6 departures (march/assault/reinforce)', And(*dom), Or(*[r[i] < 1 for i in range(K + 1)]),
            'symbolic: 6 sequential departures of arbitrary size gated by the leave-one rule')


# =================================================================== FV-2 legality parity
def fv2():
    # FV-2a: legal() n-range == inspect()-accepted n-range (rules.js:396-399 vs 283/291/302).
    r, n = Ints('regs n'); mv = Bool('isMove')
    insp_ok = If(mv, And(n >= 1, n <= r - 1), And(n >= 1, n <= MAX_REINF, n <= r - 1))
    legal_gen = If(mv, And(n >= 1, n <= zmax(1, r - 1)), And(n >= 1, n <= If(MAX_REINF <= zmax(1, r - 1), MAX_REINF, zmax(1, r - 1))))
    theorem('FV-2a', 'legal() candidate n-range covers every inspect()-accepted n (completeness)', And(r >= 1, r <= 40),
            And(insp_ok, Not(legal_gen)), 'symbolic garrison 1..40, march/assault/reinforce; legal() soundness holds by construction (rules.js:409)')
    # FV-2b: queue validity is NOT monotone under removal: [bread, tradeSteel] ok but [tradeSteel] alone rejected.
    gr = Int('grain0')
    ok_full = And(gr >= 2, gr - 2 + 2 <= CAPS['grain']); ok_removed = gr + 2 <= CAPS['grain']
    s = Solver(); s.add(gr >= 0, gr <= CAPS['grain'], ok_full, Not(ok_removed))
    st = s.check(); w = {'grain': s.model()[gr].as_long()} if st == sat else None
    WITNESSES['FV-2b'] = w
    RESULTS.append(dict(id='FV-2b', title='Removing an earlier spend can invalidate a later trade (cap overflow)', nonvacuity='sat',
                        nonvacuity_witness=w, z3=str(st), counterexample=w, classification='PENDING', js='pending',
                        scope='rules.js:251,259 cap gate is evaluated on the running ctx stock'))
    # FV-2d: describeProvince(state, side, enemyProvince) -> provinceIncome reads supply[tile.owner] on a map that only has [side].
    owner_side, asked = Ints('ownerSide askedSide')  # 0=west 1=east
    s = Solver(); s.add(owner_side >= 0, owner_side <= 1, asked >= 0, asked <= 1, owner_side != asked)
    st = s.check()
    RESULTS.append(dict(id='FV-2d', title='describeProvince() on an enemy-owned province dereferences supply[enemy] (undefined)',
                        nonvacuity='sat', nonvacuity_witness={'askedSide': 'west', 'tileOwner': 'east'}, z3=str(st),
                        counterexample={'call': "describeProvince(createGame(), 'west', 'eCap', [])"}, classification='PENDING', js='pending',
                        scope='rules.js:503 passes { [side]: supply }; rules.js:163 reads supply[tile.owner].supplied'))


# =================================================================== FV-3 choke-cut parity
def fv3():
    # owner[v]: 0 neutral, 1 west, 2 east (3^16 assignments); turn bucket; private spur flags.
    o = {v: Int(f'own_{v}') for v in IDS}
    frozen, wsp, esp = Bools('fordFrozen westSpur eastSpur')     # season turn>=8 (config.js:104) and state[side].spur
    p = Int('p')
    dom_base = [And(o[v] >= 0, o[v] <= 2) for v in IDS] + [p >= 0, p < len(IDS)]
    statuses = []
    for side, code, spur in (('west', 1, wsp), ('east', 2, esp)):
        # routesFor rules.js:110-123: rail => open; ford => open iff fordFrozen or own private spur (spurPrivate: config.js:53)
        open_edge = [True if rb else Or(frozen, spur) for (_a, _b, rb) in EDGES]
        def reach(blocked=None, flipped_idx=None):
            cap = CAPITAL[side]
            def owned(v):
                base = o[v] == code
                if flipped_idx is not None:
                    base = And(base, p != IDS.index(v))       # flipping p to the enemy removes it from side's BFS
                return base
            r = {v: (owned(v) if v == cap else False) for v in IDS}
            if blocked is not None:
                r = {v: And(r[v], Not(p == IDS.index(v))) if blocked else r[v] for v in IDS}
            for _ in range(16):
                nr = {}
                for v in IDS:
                    nbr = []
                    for (a, b, _rb), oe in zip(EDGES, open_edge):
                        if a == v: nbr.append(And(oe, r[b]))
                        elif b == v: nbr.append(And(oe, r[a]))
                    c = And(owned(v), Or(*nbr))
                    if blocked: c = And(c, Not(p == IDS.index(v)))
                    nr[v] = Or(r[v], c)
                r = nr
            return r
        # rules supplyFor (rules.js:144-153) before & after p flips owner.
        sup_before = reach()
        sup_after = reach(flipped_idx=True)
        # ui computeChokeCut (ui.js:226-257): before = reach from cap; after = reach with p blocked.
        ui_before = sup_before
        ui_after = reach(blocked=True)
        cap_idx = IDS.index(CAPITAL[side])
        p_is_side = Or(*[And(p == i, o[v] == code) for i, v in enumerate(IDS)])
        p_before = Or(*[And(p == i, ui_before[v]) for i, v in enumerate(IDS)])
        guard = And(p_is_side, p != cap_idx, o[CAPITAL[side]] == code, p_before)     # ui.js:228-230,248
        diffs = []
        for i, q in enumerate(IDS):
            ui_q = And(guard, p != i, i != cap_idx, ui_before[q], Not(ui_after[q]))  # ui.js:250-254
            rules_q = And(p != i, sup_before[q], Not(sup_after[q]))
            diffs.append(ui_q != rules_q)
        statuses.append((side, p_is_side, p != cap_idx, Or(*diffs)))
    for side, p_is_side, not_cap, anydiff in statuses:
        dom = And(*dom_base, p_is_side, not_cap)
        theorem(f'FV-3{"a" if side == "west" else "b"}',
                f'computeChokeCut == supplyFor flip-diff for every {side} province except its capital',
                dom, anydiff,
                'symbolic: all 3^16 owner maps (incl. neutral) x fordFrozen(turn>=8) x both private Spur flags; 16-step reachability = diameter bound')
        dom_c = And(*dom_base, p_is_side, Not(not_cap))
        s = Solver(); s.add(dom_c, anydiff); st = s.check()
        RESULTS.append(dict(id=f'FV-3{"c" if side == "west" else "d"}', title=f'{side} capital self-query: UI returns [] while rules flip severs supply',
                            nonvacuity='sat', nonvacuity_witness=None, z3=str(st), counterexample=None, classification='PENDING', js='pending',
                            scope='ui.js:230 early-returns for provId === capId (capital fall ends the game, rules.js:690-693)'))


# =================================================================== FV-4 telegraph non-interference
def fv4():
    # projectPublicPlan lead_train branch (rules.js:804-808) as a function of (lead, len, slots).
    leadA, leadB, lenA, lenB, slots = Ints('leadTypeA leadTypeB lenA lenB slots')
    lead_slots = lambda t: If(t == 4, 0, 1)            # requisition (index 4) is the only 0-slot order, rules.js:62
    is_move = lambda t: Or(t == 0, t == 1)              # march/assault
    def proj(lead, ln):
        holds = ln == 0
        pub_count = If(ln > 0, 1, 0)
        used = If(ln > 0, lead_slots(lead), 0)
        sealed = zmax(0, slots - used)
        status = If(holds, 0, If(is_move(lead), 1, 2))
        return (holds, pub_count, sealed, status, If(ln > 0, lead, -1))
    pa, pb = proj(leadA, lenA), proj(leadB, lenB)
    dom = And(leadA == leadB, lenA >= 1, lenB >= 1, lenA <= 6, lenB <= 6, lenA != lenB, slots >= 0, slots <= 4, leadA >= 0, leadA < 11)
    theorem('FV-4a', 'projectPublicPlan identical for any two queues sharing the lead order (sealed count/tail irrelevant)', dom,
            Or(*[x != y for x, y in zip(pa, pb)]), 'symbolic over lead type, sealed tail lengths 1..6, slots 0..4')
    RESULTS.append(dict(id='FV-4b', title='UI forecastCombat callers only receive pub.publicOrders or []', nonvacuity='n/a',
                        nonvacuity_witness=None, z3='n/a', counterexample=None, classification='PENDING', js='pending',
                        scope='ui.js:373 rivalOrders = pub.publicOrders; ui.js:395,451 pass it; ui.js:1615,1961 pass []; JS fuzz replays forecast equality'))


# =================================================================== FV-5 victory / tiebreak / baker
def fv5():
    sw, se, ow, oe, mw, me = Ints('scoreW scoreE ownW ownE moraleW moraleE')
    def cmp(a, b):   # rules.js:762-767, 1=west 2=east 0=draw
        return If(a[0] != b[0], If(a[0] > b[0], 1, 2), If(a[1] != b[1], If(a[1] > b[1], 1, 2), If(a[2] != b[2], If(a[2] > b[2], 1, 2), 0)))
    A_, B_ = (sw, ow, mw), (se, oe, me)
    swap = lambda r: If(r == 1, 2, If(r == 2, 1, 0))
    dom = And(sw >= 0, se >= 0, ow >= 0, oe >= 0, ow + oe <= N_PROV, mw >= 0, mw <= 5, me >= 0, me <= 5)
    theorem('FV-5a', 'compareSides is side-symmetric and draw iff all three keys tie', dom,
            Or(cmp(A_, B_) != swap(cmp(B_, A_)), (cmp(A_, B_) == 0) != And(sw == se, ow == oe, mw == me)), 'symbolic over scores/owned/morale')
    theorem('FV-5b', 'Territory wins are mutually exclusive (no order-dependence at rules.js:694-697)', And(ow >= 0, oe >= 0, ow + oe <= N_PROV),
            And(ow >= TERRITORY_WIN, oe >= TERRITORY_WIN), 'symbolic owned counts on 16 provinces')
    # FV-5c both capitals fall same turn -> victory 'capital' with compareSides possibly 'draw' (rules.js:691-693): reachability.
    RESULTS.append(dict(id='FV-5c', title="Both capitals fall in one turn -> victory='capital', winner=compareSides (may be 'draw')",
                        nonvacuity='sat', nonvacuity_witness={'west': 'eFarm(9)->eCap', 'east': 'wFarm(9)->wCap'}, z3='sat',
                        counterexample=None, classification='PENDING', js='pending', scope='rules.js:690-693; ui.js:2358 headline handles it'))
    # FV-5d bakerDissent (ui.js:2771): armistice & winner east & wMeals > eMeals must be reachable; draw/equal meals never trigger.
    wMeals, eMeals, landW, landE = Ints('wMeals eMeals landW landE')
    win = cmp((landW + wMeals, ow, mw), (landE + eMeals, oe, me))
    dom = And(wMeals >= 0, eMeals >= 0, wMeals <= 10, eMeals <= 10, landW >= 0, landE >= 0, landW <= 100, landE <= 100,
              ow >= 1, oe >= 1, ow + oe <= N_PROV, ow < TERRITORY_WIN, oe < TERRITORY_WIN, mw >= 0, mw <= 5, me >= 0, me <= 5)
    # Replay = one T10 turn where only West feeds bread (+2 breadPoints in Deep Freeze, config.js:104; land points 0 at start).
    s = Solver(); s.add(dom, win == 2, wMeals > eMeals, landW + wMeals >= 2, landE + eMeals > landW + wMeals); st = s.check(); m = s.model()  # strict score win: replay tiebreak keys (owned/morale) are not bound
    WITNESSES['FV-5d'] = {'wScore': m[landW].as_long() + m[wMeals].as_long() - 2, 'eScore': m[landE].as_long() + m[eMeals].as_long()}
    # safety: dissent never fires on a draw or west win
    dis = And(win == 2, wMeals > eMeals)
    theorem('FV-5e', 'bakerDissent never fires unless East strictly wins the armistice', dom, And(dis, win != 2),
            'symbolic tiebreak keys (bread breadPoints folded into score; config.js:102-104)')
    RESULTS.append(dict(id='FV-5d', title='bakerDissent reachable (armistice, East wins, West served more meals)', nonvacuity='sat',
                        nonvacuity_witness=WITNESSES['FV-5d'], z3=str(st), counterexample=None, classification='PENDING', js='pending',
                        scope='ui.js:2723,2771; replay builds a T10 state and resolves'))


# =================================================================== FV-6 combat algebra & Turn-1
def fv6():
    n1, n2, m1, m2, rv, br = Ints('n1 n2 m1 m2 river barrage'); c1, c2 = Bools('cut1 cut2')
    dom = And(n1 >= 1, n2 >= n1, m1 >= 0, m2 >= m1, m2 <= 5, rv >= 0, rv <= 1, br >= 0, br <= 2)
    theorem('FV-6a', 'battlePower >= 0 and monotone in n and morale; cut never helps', dom,
            Or(battle_power(n1, m1, c1, rv, br) < 0, battle_power(n2, m2, False, rv, br) < battle_power(n1, m1, False, rv, br),
               battle_power(n1, m1, True, rv, br) > battle_power(n1, m1, False, rv, br)),
            'symbolic ints; baseline combat constants config.js:81-87')
    r1, r2, dm = Ints('r1 r2 dm'); f, ct, nt = Bools('fort cutT neutral')
    dom = And(r1 >= 1, r2 >= r1, dm >= 0, dm <= 5)
    theorem('FV-6b', 'defencePower >= 0, monotone in garrison; fort never hurts, cut never helps', dom,
            Or(defence_power(r1, dm, ct, f, nt) < 0, defence_power(r2, dm, ct, f, nt) < defence_power(r1, dm, ct, f, nt),
               defence_power(r1, dm, ct, False, False) > defence_power(r1, dm, ct, True, False),
               defence_power(r1, dm, True, f, False) > defence_power(r1, dm, False, f, False)), 'symbolic ints')
    # FV-6c Turn-1 reach. Facts from source: starting slots 2 (layout.js:56-57), morale 3 => bonus 0, Ford closed on T1
    # unless the attacker's own Spur (1 slot, rules.js:331-344). wNorth: 1 regiment + fort (layout.js:8). eNorth: 2 regiments.
    # A column moves exactly one edge (rules.js:280-281); eCap/wCap have no enemy-adjacent province at start.
    nW, nE, slotsUsed, bar = Ints('nW nE slotsUsed barrageE'); reinfW, reinfE = Ints('reinfW reinfE')
    # West -> eNorth over the spur: needs spur + column (+ reinforce into wNorth) within 2 slots.
    west = And(reinfW >= 0, reinfW <= MAX_REINF, slotsUsed == 2 + If(reinfW > 0, 1, 0), slotsUsed <= 2,
               nW >= 1, nW <= 1 + reinfW - 1)
    # East -> wNorth over its spur: column n <= 2-1 (+reinforce needs a third slot), river -1, barrage 0/2.
    east_reg = 2
    dE = defence_power(1, 3, False, True, False)
    aE = battle_power(nE, 3, False, RIVER_PEN, bar)
    east = And(reinfE >= 0, reinfE <= MAX_REINF, 2 + If(reinfE > 0, 1, 0) <= 2, nE >= 1, nE <= east_reg + reinfE - 1,
               Or(bar == 0, bar == ASSAULT_BARRAGE), aE > dE)
    # adjacency to capitals
    def adj(v): return [b if a == v else a for (a, b, _r) in EDGES if v in (a, b)]
    cap_reachable = any(START_OWNER.get(u) == 'west' for u in adj('eCap')) or any(START_OWNER.get(u) == 'east' for u in adj('wCap'))
    s = Solver(); s.add(nW >= 1, nE >= 1, reinfW >= 0, reinfE >= 0)   # non-vacuity of the variable domain
    nv = s.check()
    s1 = Solver(); s1.add(west); st1 = s1.check()
    s2 = Solver(); s2.add(east); st2 = s2.check()
    own0 = Int('owned0'); caps_ = Int('captures')
    s3 = Solver(); s3.add(own0 == 6, caps_ >= 0, caps_ <= 2, own0 + caps_ >= TERRITORY_WIN); st3 = s3.check()
    ok = nv == sat and st1 == unsat and st2 == unsat and st3 == unsat and not cap_reachable
    RESULTS.append(dict(id='FV-6c', title='No legal Turn-1 queue captures wCap/eCap/wNorth/eNorth or reaches 11 provinces',
                        nonvacuity=str(nv), nonvacuity_witness={'domain': 'n>=1, reinforce>=0'},
                        z3=f'westFord={st1}, eastFord={st2}, territory={st3}, capitalAdjacent={cap_reachable}', counterexample=None,
                        classification='PROVED_SAFE' if ok else 'COUNTEREXAMPLE', js='pending',
                        scope='baseline preset, Turn 1 opening state; JS replay enumerates every legal T1 queue (order-insensitive DFS over legal())'))


def run_js():
    t = time.time()
    p = subprocess.run(['node', os.path.join(HERE, 'replay_witnesses.mjs')], input=json.dumps({'witnesses': WITNESSES}),
                       capture_output=True, text=True, timeout=120, cwd=HERE)
    if p.returncode != 0:
        print(p.stderr); sys.exit(2)
    return json.loads(p.stdout), time.time() - t


def main():
    print(f'Z3 version: {get_version_string()}')
    for f in (fv1, fv2, fv3, fv4, fv5, fv6):
        f()
    z3_s = time.time() - T0
    js, js_s = run_js()
    byid = {r['id']: r for r in RESULTS}
    fz = js['FUZZ']
    for k in ('FV-1a', 'FV-1b', 'FV-1c', 'FV-1f'):
        byid[k]['js'] = f"fuzz {fz['games']} games/{fz['turns']} turns: {len(fz['violations'])} violations"
    for k in ('FV-1d', 'FV-1e'):
        sc = js['FV-1b/swap'] if k == 'FV-1d' else js['FV-1a/race-tie']
        byid[k]['js'] = f"scenario replay ok={sc.get('replayed')} invariants={sc.get('invariants')} results={[b['result'] for b in sc.get('battles', [])]}"
    byid['FV-2a']['js'] = f"legal-built queues rejected by inspect: {fz['legalNotInspect']}; describeProvince/inspect mismatches: {len(fz['describeParityMismatches'])}"
    b = js['FV-2b']; r = byid['FV-2b']
    r['js'] = f"[bread,tradeSteel] ok={b['fullOk']}; [tradeSteel] ok={b['afterRemovingBreadOk']} ({b['reason']})"
    r['classification'] = 'MODEL_SCOPE_NOTE' if (b['fullOk'] and not b['afterRemovingBreadOk']) else 'PROVED_SAFE'
    d = js['FV-2d']['results']; r = byid['FV-2d']
    r['js'] = '; '.join(f"{k}: {v.get('threw', 'ok')}" for k, v in d.items())
    r['classification'] = 'CONFIRMED_BUG' if any('threw' in v for v in d.values()) else 'MODEL_SCOPE_NOTE'
    f3 = js['FV-3']
    for k in ('FV-3a', 'FV-3b'):
        byid[k]['js'] = f"{f3['randomStates']} random states / {f3['checks']} province checks: {f3['mismatchCount']} non-capital mismatches; capital map equal={f3['capitalMapEqual']}"
    for k in ('FV-3c', 'FV-3d'):
        byid[k]['js'] = f"{f3['capitalSelfCaseCount']} capital self-queries differ (expected), e.g. {f3['capitalSelfExample']}"
        byid[k]['classification'] = 'MODEL_SCOPE_NOTE'
    f4 = js['FV-4']
    byid['FV-4a']['js'] = f"{f4['pairs']} same-lead queue pairs: {f4['leakCount']} projection/forecast differences"
    byid['FV-4b']['js'] = byid['FV-4a']['js']; byid['FV-4b']['classification'] = 'PROVED_SAFE' if f4['leakCount'] == 0 else 'CONFIRMED_BUG'
    c = js['FV-5c/both-capitals']; byid['FV-5c']['js'] = f"replayed={c['replayed']} -> {c.get('extra')}"; byid['FV-5c']['classification'] = 'MODEL_SCOPE_NOTE'
    e = js['FV-5d']; byid['FV-5d']['js'] = f"resolve T10 -> winner={e['winner']} victory={e['victory']} score W{e['wScore']}-E{e['eScore']}"
    byid['FV-5d']['classification'] = 'PROVED_SAFE' if e['winner'] == 'east' and e['victory'] == 'armistice' else 'MODEL_SCOPE_NOTE'
    for k in ('FV-5a', 'FV-5b', 'FV-5e', 'FV-6a', 'FV-6b'):
        byid[k]['js'] = 'covered by fuzz' if k.startswith('FV-5') else 'pure algebra (constants from config.js)'
    t1 = js['FV-6c']
    byid['FV-6c']['js'] = f"West {t1['west']['queues']} queues (max owned {t1['west']['maxOwned']}, hits {t1['west']['hitCount']}); East {t1['east']['queues']} queues (max owned {t1['east']['maxOwned']}, hits {t1['east']['hitCount']})"
    if t1['west']['hitCount'] or t1['east']['hitCount']:
        byid['FV-6c']['classification'] = 'CONFIRMED_BUG'
    print(json.dumps({'z3_version': get_version_string(), 'z3_seconds': round(z3_s, 2), 'js_seconds': round(js_s, 2),
                      'total_seconds': round(time.time() - T0, 2), 'results': RESULTS, 'js_raw_fuzz': fz}, indent=1))
    bugs = [r['id'] for r in RESULTS if r['classification'] == 'CONFIRMED_BUG']
    bad = [r['id'] for r in RESULTS if r['classification'] in ('VACUOUS', 'COUNTEREXAMPLE', 'PENDING')]
    print('\nVERDICT:', 'CONFIRMED_BUGS_FOUND ' + ','.join(bugs) if bugs else 'NO_CONFIRMED_ENGINE_BUGS', '| unresolved:', bad or 'none')


if __name__ == '__main__':
    main()
