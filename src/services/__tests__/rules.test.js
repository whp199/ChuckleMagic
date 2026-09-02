import { describe, it, expect } from 'vitest';
import {
  toNumber, getStats, hasKeyword, canDeclareAttacker,
  parseManaCost, formatManaCost, totalManaCost, getManaProduction,
  solveManaPayment, getCommanderCost, getKickerCost, addCosts,
  canCastNow, canActivateSorcerySpeed, checkGameEnd, isUsableManaSource, MANA_COLORS
} from '../rules';

const pool = (over = {}) => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

const forest = (id = 'f1') => ({
  instanceId: id, name: 'Forest', typeLine: 'Basic Land — Forest',
  rulesText: '({T}: Add {G}.)', tapped: false
});
const solRing = (id = 's1') => ({
  instanceId: id, name: 'Sol Ring', typeLine: 'Artifact',
  rulesText: '{T}: Add {C}{C}.', tapped: false
});
const commandTower = (id = 'ct1') => ({
  instanceId: id, name: 'Command Tower', typeLine: 'Land',
  rulesText: '{T}: Add one mana of any color in your commander\'s color identity.', tapped: false
});
const growthChamber = (id = 'gc1') => ({
  instanceId: id, name: 'Simic Growth Chamber', typeLine: 'Land',
  rulesText: 'Simic Growth Chamber enters the battlefield tapped.\n{T}: Add {G}{U}.', tapped: false
});

describe('toNumber / getStats', () => {
  it('parses string stats from Scryfall', () => {
    expect(toNumber('5')).toBe(5);
    expect(toNumber('*')).toBe(0);
    expect(toNumber(undefined)).toBe(0);
  });

  it('adds counters and temp buffs numerically', () => {
    const card = { power: '3', toughness: '4', counters: 2, tempPower: 5, tempToughness: 5 };
    expect(getStats(card)).toEqual({ power: 10, toughness: 11 });
  });

  it('never string-concatenates', () => {
    const card = { power: '5', toughness: '5', tempPower: 5 };
    expect(getStats(card).power).toBe(10); // the old bug produced "55"
  });
});

describe('hasKeyword / canDeclareAttacker', () => {
  it('prefers the structured keywords array', () => {
    expect(hasKeyword({ keywords: ['Flying'], rulesText: '' }, 'flying')).toBe(true);
    expect(hasKeyword({ keywords: [], rulesText: 'This has no evasion.' }, 'flying')).toBe(false);
  });

  it('honors granted flags (Heroic Intervention)', () => {
    expect(hasKeyword({ indestructible: true, rulesText: '' }, 'indestructible')).toBe(true);
  });

  it('refuses tapped and summoning-sick attackers', () => {
    const base = { name: 'Bear', typeLine: 'Creature — Bear', rulesText: '' };
    expect(canDeclareAttacker({ ...base, tapped: true }).ok).toBe(false);
    expect(canDeclareAttacker({ ...base, summoningSickness: true }).ok).toBe(false);
    expect(canDeclareAttacker({ ...base, summoningSickness: true, rulesText: 'Haste' }).ok).toBe(true);
    expect(canDeclareAttacker({ ...base }).ok).toBe(true);
  });
});

describe('parseManaCost', () => {
  it('parses generic + colored pips', () => {
    const cost = parseManaCost('{2}{G}{G}');
    expect(cost.generic).toBe(2);
    expect(cost.pips.G).toBe(2);
    expect(totalManaCost(cost)).toBe(4);
  });

  it('parses X, hybrid and phyrexian', () => {
    const cost = parseManaCost('{X}{G/U}{B/P}');
    expect(cost.x).toBe(1);
    expect(cost.hybrid).toEqual([['G', 'U']]);
    // 0.8.2 S14 — a Phyrexian pip is its own choice (the colour or 2 life),
    // no longer folded into the coloured pips.
    expect(cost.pips.B).toBe(0);
    expect(cost.phyrexian).toEqual(['B']);
  });

  it('round-trips through formatManaCost', () => {
    expect(formatManaCost(parseManaCost('{2}{G}{G}'))).toBe('{2}{G}{G}');
    expect(formatManaCost(parseManaCost(''))).toBe('{0}');
  });
});

// --- v2 fixtures with real oracle text (the audit table) ---
const golgariSignet = (id = 'sig1') => ({
  instanceId: id, name: 'Golgari Signet', typeLine: 'Artifact',
  rulesText: '{1}, {T}: Add {B}{G}.', tapped: false
});
const rotFarm = (id = 'rf1') => ({
  instanceId: id, name: 'Golgari Rot Farm', typeLine: 'Land',
  rulesText: 'Golgari Rot Farm enters the battlefield tapped.\nWhen Golgari Rot Farm enters the battlefield, return a land you control to its owner\'s hand.\n{T}: Add {B}{G}.', tapped: false
});
const yavimayaCoast = (id = 'yc1') => ({
  instanceId: id, name: 'Yavimaya Coast', typeLine: 'Land',
  rulesText: '{T}: Add {C}.\n{T}: Add {G} or {U}. Yavimaya Coast deals 1 damage to you.', tapped: false
});
const giltLeafPalace = (id = 'glp1') => ({
  instanceId: id, name: 'Gilt-Leaf Palace', typeLine: 'Land',
  rulesText: 'Gilt-Leaf Palace enters the battlefield tapped unless you reveal an Elf card from your hand.\n{T}: Add {B} or {G}.', tapped: false
});
const overgrownTomb = (id = 'ot1') => ({
  instanceId: id, name: 'Overgrown Tomb', typeLine: 'Land — Swamp Forest',
  rulesText: '({T}: Add {B} or {G}.)\nAs Overgrown Tomb enters the battlefield, you may pay 2 life...', tapped: false
});
const llanowarElves = (id = 'le1', over = {}) => ({
  instanceId: id, name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid',
  rulesText: '{T}: Add {G}.', power: '1', toughness: '1', tapped: false, summoningSickness: false, ...over
});
const priestOfTitania = (id = 'pt1') => ({
  instanceId: id, name: 'Priest of Titania', typeLine: 'Creature — Elf Druid',
  rulesText: '{T}: Add {G} for each Elf on the battlefield.', power: '1', toughness: '1',
  tapped: false, summoningSickness: false
});
const marwyn = (id = 'mw1') => ({
  instanceId: id, name: 'Marwyn, the Nurturer', typeLine: 'Legendary Creature — Elf Druid',
  rulesText: 'Whenever another Elf you control enters, put a +1/+1 counter on Marwyn, the Nurturer.\n{T}: Add an amount of {G} equal to Marwyn\'s power.',
  power: '1', toughness: '1', counters: 2, tapped: false, summoningSickness: false
});
const lotusCobra = (id = 'lc1') => ({
  instanceId: id, name: 'Lotus Cobra', typeLine: 'Creature — Snake',
  rulesText: 'Landfall — Whenever a land you control enters, add one mana of any color.',
  tapped: false, summoningSickness: false
});
const deathrite = (id = 'dr1') => ({
  instanceId: id, name: 'Deathrite Shaman', typeLine: 'Creature — Elf Shaman',
  rulesText: '{T}: Exile target land card from a graveyard. Add one mana of any color.',
  tapped: false, summoningSickness: false
});
const elvishHarbinger = (id = 'eh1') => ({
  instanceId: id, name: 'Elvish Harbinger', typeLine: 'Creature — Elf Druid',
  rulesText: 'When Elvish Harbinger enters, you may search your library...\n{T}: Add one mana of any color.',
  tapped: false, summoningSickness: false
});

const optionKeys = (production) =>
  production.options.map(o =>
    `${['W','U','B','R','G','C'].map(c => (o.bundle[c] ? `${c}${o.bundle[c]}` : '')).join('')}${o.cost ? `@${o.cost}` : ''}`
  ).sort();

describe('getManaProduction (v2 bundle model)', () => {
  it('reads basic land subtypes as a free single bundle', () => {
    const production = getManaProduction(forest());
    expect(optionKeys(production)).toEqual(['G1']);
    expect(production.usableWhileSick).toBe(true);
  });

  it('shock duals (typed) are a choice of one color', () => {
    expect(optionKeys(getManaProduction(overgrownTomb()))).toEqual(['B1', 'G1']);
  });

  it('Sol Ring produces a single {C}{C} bundle', () => {
    expect(optionKeys(getManaProduction(solRing()))).toEqual(['C2']);
  });

  it('THE SIGNET FIX: "Add {B}{G}" is BOTH colors, one bundle, with its {1} cost', () => {
    expect(optionKeys(getManaProduction(golgariSignet()))).toEqual(['B1G1@1']);
  });

  it('karoo lands produce both colors with no cost', () => {
    expect(optionKeys(getManaProduction(rotFarm()))).toEqual(['B1G1']);
    expect(optionKeys(getManaProduction(growthChamber()))).toEqual(['U1G1']); // WUBRGC key order
  });

  it('painlands offer all their clauses (C, G, U)', () => {
    expect(optionKeys(getManaProduction(yavimayaCoast()))).toEqual(['C1', 'G1', 'U1']);
  });

  it('"or" duals are a choice', () => {
    expect(optionKeys(getManaProduction(giltLeafPalace()))).toEqual(['B1', 'G1']);
  });

  it('any-color producers offer five options', () => {
    expect(getManaProduction(elvishHarbinger()).options).toHaveLength(5);
  });

  it('identity-restricted any-color respects the commander', () => {
    const production = getManaProduction(commandTower(), { commanderIdentity: ['B', 'G'] });
    expect(optionKeys(production)).toEqual(['B1', 'G1']);
    // Without ctx it stays permissive (better than blocking casts)
    expect(getManaProduction(commandTower()).options).toHaveLength(5);
  });

  it('"for each Elf on the battlefield" counts both sides dynamically', () => {
    const elves = [priestOfTitania('p'), llanowarElves('a'), llanowarElves('b')];
    const production = getManaProduction(priestOfTitania('p'), {
      battlefield: elves, opponentBattlefield: [llanowarElves('c')]
    });
    expect(optionKeys(production)).toEqual(['G4']);
  });

  it('"equal to power" uses live stats (counters included)', () => {
    expect(optionKeys(getManaProduction(marwyn()))).toEqual(['G3']); // 1 power + 2 counters
  });

  it('triggered producers (Lotus Cobra) are not tappable sources', () => {
    expect(getManaProduction(lotusCobra())).toBeNull();
  });

  it('cost-gated producers (Deathrite) are not auto-tappable', () => {
    expect(getManaProduction(deathrite())).toBeNull();
  });

  it('creatures are flagged unusable while sick', () => {
    expect(getManaProduction(llanowarElves()).usableWhileSick).toBe(false);
  });

  it('returns null for non-producers', () => {
    expect(getManaProduction({ typeLine: 'Creature — Elf', rulesText: 'Vigilance' })).toBeNull();
  });
});

describe('solveManaPayment (v2 exact solver)', () => {
  it('THE BUG: Golgari Signet + Forest pays a {B}{G} spell', () => {
    const result = solveManaPayment(parseManaCost('{B}{G}'), pool(), [golgariSignet(), forest()]);
    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(2);
    const signetTap = result.tapPlan.find(t => t.name === 'Golgari Signet');
    expect(signetTap.produces).toMatchObject({ B: 1, G: 1 });
    expect(signetTap.activationCost).toBe(1);
  });

  it('a lone Signet cannot self-fund its activation', () => {
    const result = solveManaPayment(parseManaCost('{B}'), pool(), [golgariSignet()]);
    expect(result.ok).toBe(false);
  });

  it('floating mana can front a Signet activation', () => {
    const result = solveManaPayment(parseManaCost('{B}{G}'), pool({ C: 1 }), [golgariSignet()]);
    expect(result.ok).toBe(true);
    expect(result.poolSpend.C).toBe(1);
  });

  it('a karoo alone pays {G}{U}', () => {
    const result = solveManaPayment(parseManaCost('{G}{U}'), pool(), [growthChamber()]);
    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(1);
  });

  it('painlands can pay their colored halves', () => {
    const result = solveManaPayment(parseManaCost('{U}'), pool(), [yavimayaCoast()]);
    expect(result.ok).toBe(true);
  });

  it('identity-restricted rocks cannot pay off-identity pips', () => {
    const ctx = { commanderIdentity: ['B', 'G'] };
    expect(solveManaPayment(parseManaCost('{W}'), pool(), [commandTower()], 0, ctx).ok).toBe(false);
    expect(solveManaPayment(parseManaCost('{B}'), pool(), [commandTower()], 0, ctx).ok).toBe(true);
  });

  it('summoning-sick dorks cannot tap for mana (haste overrides)', () => {
    const sick = llanowarElves('s', { summoningSickness: true });
    expect(solveManaPayment(parseManaCost('{G}'), pool(), [sick]).ok).toBe(false);
    const hasty = llanowarElves('h', { summoningSickness: true, rulesText: 'Haste\n{T}: Add {G}.' });
    expect(solveManaPayment(parseManaCost('{G}'), pool(), [hasty]).ok).toBe(true);
    expect(solveManaPayment(parseManaCost('{G}'), pool(), [llanowarElves()]).ok).toBe(true);
  });

  it('Priest of Titania pays {G}{G}{G} by herself with elves around', () => {
    const board = [priestOfTitania('p'), llanowarElves('a', { tapped: true }), llanowarElves('b', { tapped: true })];
    const result = solveManaPayment(parseManaCost('{G}{G}{G}'), pool(), [board[0]], 0, { battlefield: board });
    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(1);
  });

  it('pays a simple cost from basics', () => {
    const result = solveManaPayment(parseManaCost('{1}{G}'), pool(), [forest('f1'), forest('f2')]);
    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(2);
  });

  it('spends floating mana before tapping', () => {
    const result = solveManaPayment(parseManaCost('{G}'), pool({ G: 1 }), [forest()]);
    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(0);
    expect(result.poolSpend.G).toBe(1);
  });

  it('reserves flexible sources for colors mono sources cannot cover', () => {
    const result = solveManaPayment(parseManaCost('{G}{U}'), pool(), [forest(), giltLeafPalace('u-only', )]);
    // Gilt-Leaf is B/G — cannot make U, so this must fail...
    expect(result.ok).toBe(false);
    const ok = solveManaPayment(parseManaCost('{B}{G}'), pool(), [forest(), giltLeafPalace()]);
    expect(ok.ok).toBe(true);
    const palaceTap = ok.tapPlan.find(t => t.name === 'Gilt-Leaf Palace');
    expect(palaceTap.produces.B).toBe(1); // forced onto B because Forest covers G
  });

  it('uses Sol Ring surplus for generic and overpays into leftover', () => {
    const twoGeneric = solveManaPayment(parseManaCost('{2}{G}'), pool(), [forest(), solRing()]);
    expect(twoGeneric.ok).toBe(true);
    expect(twoGeneric.tapPlan).toHaveLength(2);
    const overpay = solveManaPayment(parseManaCost('{1}'), pool(), [solRing()]);
    expect(overpay.ok).toBe(true);
    expect(overpay.leftover.C).toBe(1);
  });

  it('fails cleanly when colors are missing', () => {
    const result = solveManaPayment(parseManaCost('{U}'), pool(), [forest(), forest('f2')]);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/\{U\}/);
  });

  it('counts X in the total', () => {
    const cost = parseManaCost('{X}{G}');
    const ok = solveManaPayment(cost, pool(), [forest('f1'), forest('f2'), forest('f3')], 2);
    expect(ok.ok).toBe(true);
    expect(ok.tapPlan).toHaveLength(3);
    const short = solveManaPayment(cost, pool(), [forest('f1'), forest('f2')], 2);
    expect(short.ok).toBe(false);
  });

  it('solves hybrid pips against split sources', () => {
    const result = solveManaPayment(parseManaCost('{G/U}{G/U}'), pool(), [forest(), yavimayaCoast()]);
    expect(result.ok).toBe(true);
  });
});

// --- Pre-floated (manually tapped) sources: the Arcane Signet regression ---
// Tapping a multi-option land manually floats a chosen color and tags the
// source with floatingFrom; the solver must still count that source (tapped)
// and may re-assign its pending mana to any bundle the source can produce.
const llanowarWastes = (id = 'lw1', over = {}) => ({
  instanceId: id, name: 'Llanowar Wastes', typeLine: 'Land',
  rulesText: '{T}: Add {C}.\n{T}: Add {B} or {G}. Llanowar Wastes deals 1 damage to you.',
  tapped: false, ...over
});

describe('solveManaPayment — pre-floated sources (floatingFrom)', () => {
  const ctx = { battlefield: [], commanderIdentity: ['B', 'G'] };

  it('the reported bug: tapped Forest + tapped Wastes pays {2}', () => {
    const f = forest('f1');
    f.tapped = true; f.floatingFrom = pool({ G: 1 });
    const w = llanowarWastes('lw1');
    w.tapped = true; w.floatingFrom = pool({ C: 1 });
    const result = solveManaPayment(parseManaCost('{2}'), pool({ G: 1, C: 1 }), [f, w], 0, ctx);
    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name).sort()).toEqual(['Forest', 'Llanowar Wastes']);
  });

  it('pre-floated {C} converts to {B} when the source can produce it', () => {
    const w = llanowarWastes('lw1');
    w.tapped = true; w.floatingFrom = pool({ C: 1 });
    const f = forest('f1');
    f.tapped = true; f.floatingFrom = pool({ G: 1 });
    const result = solveManaPayment(parseManaCost('{1}{B}'), pool({ G: 1, C: 1 }), [f, w], 0, ctx);
    expect(result.ok).toBe(true);
  });

  it('a tapped source with NO pre-float is not double-counted', () => {
    // Pool {G}{C} came from elsewhere; the tapped Wastes must stay out.
    const w = llanowarWastes('lw1');
    w.tapped = true;
    const result = solveManaPayment(parseManaCost('{2}'), pool({ G: 1, C: 1 }), [w], 0, ctx);
    expect(result.ok).toBe(true);          // pool alone covers it
    expect(result.tapPlan).toHaveLength(0); // but the tapped land was NOT tapped again
    expect(result.poolSpend.G + result.poolSpend.C).toBe(2);
  });

  it('isUsableManaSource: tapped+prefloat only counts with allowTapped', () => {
    const w = llanowarWastes('lw1');
    w.tapped = true; w.floatingFrom = pool({ C: 1 });
    expect(isUsableManaSource(w, {})).toBe(false);
    expect(isUsableManaSource(w, { allowTapped: true })).toBe(true);
    const bare = llanowarWastes('lw2'); bare.tapped = true;
    expect(isUsableManaSource(bare, { allowTapped: true })).toBe(false);
  });

  it('pool larger than the pre-float: no double count, no false failure', () => {
    const f = forest('f1');
    f.tapped = true; f.floatingFrom = pool({ G: 1 });
    const result = solveManaPayment(parseManaCost('{2}'), pool({ G: 2 }), [f], 0, ctx);
    expect(result.ok).toBe(true);
  });
});

// --- and what those payments do to the POOL -------------------------------
//
// Every test above asks "can this be paid?" and not one asked "what is left
// afterwards", which is exactly where the bug lived: the reservation took the
// pre-float out of the anonymous pool during the SEARCH, and nothing took it
// out of the pool on PAYMENT. A tapped land paid for a spell and its floating
// mana survived to pay for the next one.
//
// From the reported game: the AI floated {U}{G} off its only two lands, cast
// Explore for {1}{G} "tapping" those same two lands, and still had {U}{G} in
// pool to cast Growth Spiral. Two lands, four mana.
//
// `applyPayment` is what every caller in the app does with the result, spelled
// out once here so these assertions are about the real consequence.
const applyPayment = (before, payment) => {
  const after = pool();
  MANA_COLORS.forEach(color => {
    after[color] = Math.max(0, (before[color] || 0) - (payment.poolSpend[color] || 0)) +
      (payment.leftover[color] || 0);
  });
  return after;
};

describe('solveManaPayment — a pre-floated source is charged to the pool', () => {
  const ctx = { battlefield: [], commanderIdentity: ['B', 'G'] };
  const preFloated = (card, bundle) => ({ ...card, tapped: true, floatingFrom: pool(bundle) });

  it('THE REPORTED BUG: two pre-floated lands paying {1}{G} leave nothing behind', () => {
    const island = preFloated({
      instanceId: 'ai_i1', name: 'Island', typeLine: 'Basic Land — Island',
      rulesText: '({T}: Add {U}.)'
    }, { U: 1 });
    const f = preFloated(forest('f1'), { G: 1 });

    const before = pool({ U: 1, G: 1 });
    const result = solveManaPayment(parseManaCost('{1}{G}'), before, [f, island], 0, ctx);

    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name).sort()).toEqual(['Forest', 'Island']);
    // Both lands were already tapped, so the mana they "produce" here is the
    // mana already in the pool. It must be spent, not minted.
    expect(applyPayment(before, result)).toEqual(pool());
  });

  it('and so a second spell is NOT castable off the leftovers', () => {
    const island = preFloated({
      instanceId: 'ai_i1', name: 'Island', typeLine: 'Basic Land — Island',
      rulesText: '({T}: Add {U}.)'
    }, { U: 1 });
    const f = preFloated(forest('f1'), { G: 1 });

    const before = pool({ U: 1, G: 1 });
    const explore = solveManaPayment(parseManaCost('{1}{G}'), before, [f, island], 0, ctx);
    const afterExplore = applyPayment(before, explore);

    // Growth Spiral, off the same two (still tapped, now un-floated) lands
    const spent = [f, island].map(c => ({ ...c, floatingFrom: undefined }));
    const spiral = solveManaPayment(parseManaCost('{G}{U}'), afterExplore, spent, 0, ctx);
    expect(spiral.ok).toBe(false);
  });

  it('charges what the source FLOATED, not what the solver re-assigned it to', () => {
    // Llanowar Wastes floated {C}; the solver re-reads it as {B} to pay {B}.
    // The stale {C} is what has to leave the pool.
    const w = preFloated(llanowarWastes('lw1'), { C: 1 });
    const before = pool({ C: 1 });
    const result = solveManaPayment(parseManaCost('{B}'), before, [w], 0, ctx);

    expect(result.ok).toBe(true);
    expect(result.poolSpend.C).toBe(1);
    expect(applyPayment(before, result)).toEqual(pool());
  });

  it('spends the pre-float first and leaves genuinely spare pool mana alone', () => {
    const f = preFloated(forest('f1'), { G: 1 });
    const before = pool({ G: 3 });          // one from the Forest, two from elsewhere
    const result = solveManaPayment(parseManaCost('{2}'), before, [f], 0, ctx);

    expect(result.ok).toBe(true);
    expect(applyPayment(before, result)).toEqual(pool({ G: 1 }));
  });

  it('leaves an UNUSED pre-floated source\'s mana in the pool', () => {
    // The pool alone covers this, so the tapped land is never picked and its
    // floating mana is still there afterwards.
    const f = preFloated(forest('f1'), { G: 1 });
    const before = pool({ G: 1, C: 2 });
    const result = solveManaPayment(parseManaCost('{2}'), before, [f], 0, ctx);

    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(0);
    expect(applyPayment(before, result)).toEqual(pool({ G: 1 }));
  });

  it('an UNTAPPED source is unaffected — it produces new mana, pool untouched', () => {
    const before = pool({ U: 1 });
    const result = solveManaPayment(parseManaCost('{G}'), before, [forest('f1')], 0, ctx);

    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name)).toEqual(['Forest']);
    expect(applyPayment(before, result)).toEqual(pool({ U: 1 }));
  });
});

// Oracle text below is copied from the live save the bug was reported from,
// not paraphrased — §6's standing rule.
describe('solveManaPayment — source preference and over-tap (the 7-for-6 bug)', () => {
  const ctx = { battlefield: [], commanderIdentity: ['B', 'G'] };
  const swamp = (id) => ({
    instanceId: id, name: 'Swamp', typeLine: 'Basic Land — Swamp',
    rulesText: '({T}: Add {B}.)', tapped: false
  });
  const mystic = (id) => ({
    instanceId: id, name: 'Elvish Mystic', typeLine: 'Creature — Elf Druid',
    rulesText: '{T}: Add {G}.', tapped: false
  });
  const fyndhorn = (id) => ({
    instanceId: id, name: 'Fyndhorn Elves', typeLine: 'Creature — Elf Druid',
    rulesText: '{T}: Add {G}.', tapped: false
  });
  const overgrownTomb = (id) => ({
    instanceId: id, name: 'Overgrown Tomb', typeLine: 'Land — Swamp Forest',
    rulesText: "({T}: Add {B} or {G}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
    tapped: false
  });
  const jungleHollow = (id) => ({
    instanceId: id, name: 'Jungle Hollow', typeLine: 'Land',
    rulesText: 'This land enters tapped.\nWhen this land enters, you gain 1 life.\n{T}: Add {B} or {G}.',
    tapped: false
  });

  it('THE REPORTED BOARD: {2}{B}{B}{G}{G} takes 6 taps, not 7, and floats nothing', () => {
    // Battlefield order from the debug log — the order that produced the
    // 7-sources-for-6-mana payment line with a stray {G} left floating.
    const board = [
      forest('f1'), mystic('m1'), overgrownTomb('ot1'), jungleHollow('jh1'),
      forest('f2'), fyndhorn('fy1'), swamp('s1')
    ];
    const before = pool();
    const result = solveManaPayment(parseManaCost('{2}{B}{B}{G}{G}'), before, board, 0, ctx);

    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(6);
    expect(result.leftover).toEqual(pool());
    expect(applyPayment(before, result)).toEqual(pool());
  });

  it('prefers a land over a mana creature, in either battlefield order', () => {
    for (const board of [[mystic('m1'), forest('f1')], [forest('f1'), mystic('m1')]]) {
      const result = solveManaPayment(parseManaCost('{G}'), pool(), board, 0, ctx);
      expect(result.ok).toBe(true);
      expect(result.tapPlan.map(t => t.name)).toEqual(['Forest']);
    }
  });

  it('taps at most one dork when lands can cover the rest', () => {
    const board = [
      mystic('m1'), fyndhorn('fy1'),
      forest('f1'), forest('f2'), swamp('s1'), swamp('s2'), swamp('s3')
    ];
    const result = solveManaPayment(parseManaCost('{2}{B}{B}{G}{G}'), pool(), board, 0, ctx);
    expect(result.ok).toBe(true);
    const creatures = result.tapPlan.filter(t => t.name.includes('Elv') || t.name.includes('Fyndhorn'));
    expect(creatures.length).toBeLessThanOrEqual(1);
  });

  it('does not tap a second source when one already pays the pip ([Forest, Swamp] paying {B})', () => {
    const result = solveManaPayment(parseManaCost('{B}'), pool(), [forest('f1'), swamp('s1')], 0, ctx);
    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name)).toEqual(['Swamp']);
    expect(result.leftover).toEqual(pool());
  });

  it('consumes a manually pre-floated dual FIRST instead of tapping a fresh land', () => {
    // Overgrown Tomb was tapped by hand for {B}; a Swamp is also untapped.
    // The float must pay, the Swamp must stay untapped.
    const tomb = { ...overgrownTomb('ot1'), tapped: true, floatingFrom: pool({ B: 1 }) };
    const before = pool({ B: 1 });
    const result = solveManaPayment(parseManaCost('{B}'), before, [swamp('s1'), tomb], 0, ctx);

    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name)).toEqual(['Overgrown Tomb']);
    expect(result.poolSpend).toEqual(pool({ B: 1 }));
    expect(applyPayment(before, result)).toEqual(pool());
  });

  it('sequencing is COLOR-aware: a Signet is not chosen when paying its {1} burns a needed pip', () => {
    // {G}{G} on [Gruul Signet, Elvish Mystic, Llanowar Elves]: the only mana
    // that can front the Signet's {1} is a dork's {G} — the exact mana the
    // pips need. The plan must route through the two dorks, not the Signet.
    const signet = {
      instanceId: 'gs1', name: 'Gruul Signet', typeLine: 'Artifact',
      rulesText: '{1}, {T}: Add {R}{G}.', tapped: false
    };
    const llanowar = {
      instanceId: 'll1', name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid',
      rulesText: '{T}: Add {G}.', tapped: false
    };
    const result = solveManaPayment(parseManaCost('{G}{G}'), pool(), [signet, mystic('m1'), llanowar], 0, ctx);
    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name).sort()).toEqual(['Elvish Mystic', 'Llanowar Elves']);
  });

  it('an unsequenceable first plan backtracks instead of failing the payment', () => {
    // {R} on [Gruul Signet, Elvish Mystic]: the Signet alone cannot front its
    // own {1}; the solver must find Mystic-then-Signet, not fail.
    const signet = {
      instanceId: 'gs1', name: 'Gruul Signet', typeLine: 'Artifact',
      rulesText: '{1}, {T}: Add {R}{G}.', tapped: false
    };
    const result = solveManaPayment(parseManaCost('{R}'), pool(), [signet, mystic('m1')], 0, ctx);
    expect(result.ok).toBe(true);
    expect(result.tapPlan.map(t => t.name).sort()).toEqual(['Elvish Mystic', 'Gruul Signet']);
  });

  it('a dual with only one useful pip covers the pip, not generic (Tomb {G}-option trap)', () => {
    // Cost {1}{B} on [Forest, Overgrown Tomb]: the Tomb must produce {B} for
    // the pip while the Forest covers generic — not spend its {G} on generic
    // and leave the {B} pip unpayable.
    const result = solveManaPayment(parseManaCost('{1}{B}'), pool(), [forest('f1'), overgrownTomb('ot1')], 0, ctx);
    expect(result.ok).toBe(true);
    expect(result.tapPlan).toHaveLength(2);
    expect(result.leftover).toEqual(pool());
  });
});

describe('commander cost and kicker', () => {
  it('adds 2 generic per prior cast', () => {
    const lathril = { manaCost: '{2}{B}{G}' };
    expect(getCommanderCost(lathril, 0).generic).toBe(2);
    expect(getCommanderCost(lathril, 2).generic).toBe(6);
  });

  it('parses kicker costs from oracle text', () => {
    const grow = { rulesText: 'Kicker {2}{G} (You may pay an additional {2}{G} as you cast this spell.)' };
    const kicker = getKickerCost(grow);
    expect(kicker.generic).toBe(2);
    expect(kicker.pips.G).toBe(1);
    const combined = addCosts(parseManaCost('{2}{G}'), kicker);
    expect(combined.generic).toBe(4);
    expect(combined.pips.G).toBe(2);
  });
});

describe('canCastNow', () => {
  const mainPhaseState = { activePlayer: 'player', currentPhase: 'main1', stack: [] };
  const sorcery = { name: 'Cultivate', typeLine: 'Sorcery' };
  const instant = { name: 'Counterspell', typeLine: 'Instant' };

  it('allows sorceries only in own main phase with empty stack', () => {
    expect(canCastNow(sorcery, mainPhaseState, 'player').ok).toBe(true);
    expect(canCastNow(sorcery, { ...mainPhaseState, activePlayer: 'ai' }, 'player').ok).toBe(false);
    expect(canCastNow(sorcery, { ...mainPhaseState, currentPhase: 'combat' }, 'player').ok).toBe(false);
    expect(canCastNow(sorcery, { ...mainPhaseState, stack: [{}] }, 'player').ok).toBe(false);
  });

  it('allows instants any time', () => {
    expect(canCastNow(instant, { activePlayer: 'ai', currentPhase: 'combat', stack: [{}] }, 'player').ok).toBe(true);
  });

  it('rejects lands', () => {
    expect(canCastNow({ name: 'Forest', typeLine: 'Basic Land — Forest' }, mainPhaseState, 'player').ok).toBe(false);
  });
});

describe('checkGameEnd', () => {
  const base = {
    playerLife: 40, aiLife: 40,
    playerDeckedOut: false, aiDeckedOut: false,
    commanderDamage: { player: {}, ai: {} }
  };

  it('reports no end for a healthy game', () => {
    expect(checkGameEnd(base).over).toBe(false);
  });

  it('detects life loss', () => {
    const result = checkGameEnd({ ...base, aiLife: 0 });
    expect(result).toMatchObject({ over: true, winner: 'player', reason: 'life' });
  });

  it('detects decking', () => {
    const result = checkGameEnd({ ...base, playerDeckedOut: true });
    expect(result).toMatchObject({ over: true, winner: 'ai', reason: 'decking' });
  });

  it('detects 21 commander damage', () => {
    const result = checkGameEnd({ ...base, commanderDamage: { player: { ai_cmd_x: 21 }, ai: {} } });
    expect(result).toMatchObject({ over: true, winner: 'ai', reason: 'commander' });
    const notYet = checkGameEnd({ ...base, commanderDamage: { player: { ai_cmd_x: 20 }, ai: {} } });
    expect(notYet.over).toBe(false);
  });

  it('handles simultaneous loss as a draw', () => {
    const result = checkGameEnd({ ...base, playerLife: 0, aiLife: 0 });
    expect(result.winner).toBe('draw');
  });
});

// Reported from a real game: equipping Lightning Greaves to a summoning-sick
// creature in main phase 1 was refused with "Equip is a sorcery-speed ability".
//
// The inline check read `state.phase`. That field has never existed — it has
// always been `currentPhase` — so it read '', matched no main phase, and
// refused EVERY equip in every game since equipment shipped in 0.2.2 Q3.
// One tested copy of the rule now, rather than two hand-rolled ones.
describe('canActivateSorcerySpeed', () => {
  const state = (over = {}) => ({
    activePlayer: 'player', currentPhase: 'main1', stack: [], ...over
  });

  it('allows equip in your own main phase with an empty stack', () => {
    expect(canActivateSorcerySpeed(state(), 'player').ok).toBe(true);
    expect(canActivateSorcerySpeed(state({ currentPhase: 'main2' }), 'player').ok).toBe(true);
  });

  it('reads currentPhase, not the phantom `phase` field', () => {
    // The exact shape the old code assumed. It must not resurrect the bug:
    // a state carrying only `phase` has no main phase and is refused.
    const phantom = { activePlayer: 'player', phase: 'main1', stack: [] };
    expect(canActivateSorcerySpeed(phantom, 'player').ok).toBe(false);
    // …while the real field works.
    expect(canActivateSorcerySpeed(state(), 'player').ok).toBe(true);
  });

  it('does not care about summoning sickness — Lightning Greaves exists to fix that', () => {
    const sick = state({
      playerBattlefield: [{ instanceId: 'p1', name: 'Skemfar Avenger', summoningSickness: true }]
    });
    expect(canActivateSorcerySpeed(sick, 'player').ok).toBe(true);
  });

  it('refuses outside a main phase, on the opponent\'s turn, or over a stack', () => {
    expect(canActivateSorcerySpeed(state({ currentPhase: 'declareAttackers' }), 'player').ok).toBe(false);
    expect(canActivateSorcerySpeed(state({ currentPhase: 'upkeep' }), 'player').ok).toBe(false);
    expect(canActivateSorcerySpeed(state({ activePlayer: 'ai' }), 'player').ok).toBe(false);
    expect(canActivateSorcerySpeed(state({ stack: [{ instanceId: 's1' }] }), 'player').ok).toBe(false);
  });

  it('gives a reason that says which rule was broken', () => {
    expect(canActivateSorcerySpeed(state({ activePlayer: 'ai' }), 'player').reason).toMatch(/own turn/);
    expect(canActivateSorcerySpeed(state({ currentPhase: 'end' }), 'player').reason).toMatch(/main phase/);
    expect(canActivateSorcerySpeed(state({ stack: [{}] }), 'player').reason).toMatch(/stack/);
  });
});
