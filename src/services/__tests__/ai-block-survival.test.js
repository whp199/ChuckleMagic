// 0.101 — the built-in block choice every AI seat uses. A seat used to look at
// one attacker and one blocker at a time, so it died with useful creatures
// standing by: eight 2/2s into 16 life with four untapped 1/1s, no blocks.
//
// Three kinds of proof. Boards built by hand, one per rule that decides whether
// a block helps. Random boards small enough to try every set of blocks on. And
// the old choice (fixtures/oldBlockChoice.js), playing the same boards.
import { describe, it, expect } from 'vitest';
import { assignAiBlocks, blockPairError, maxBlockersFor, minBlockersFor, resolveCombatSide } from '../combat';
import { planBlocks } from '../../engine/blockPlanner';
import { blockPlanProblem, blockingContext } from '../../engine/blockRequirements';
import { beginChosenBlocks } from '../../engine/blockChoices';
import { creatureWorth } from '../../engine/blockValue';
import { resolveCombatDamage } from '../combatResolve';
import { oldAssignAiBlocks } from './fixtures/oldBlockChoice';
import { attackOn, creature, declared, playOut, randomBoard, randomFrom, survivorByForce, token } from './fixtures/combatBoards';

const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const pairsOf = (assignments) => Object.entries(assignments).flatMap(([attackerId, ids]) => ids.map(blockerId => ({ blockerId, attackerId })));
/** { attacker: [blockers] } of the declaration, by instance id. */
const blocks = (state, seat) => {
  const out = {};
  for (const { blockerId, attackerId } of declared(state, seat)) (out[attackerId] ||= []).push(blockerId);
  Object.values(out).forEach(ids => ids.sort());
  return out;
};
/** Without blocks the seat is dead; with its own it is legal and alive. */
const saved = (state) => {
  expect(playOut(state, []).dead).toBe(true);
  const plan = declared(state);
  expect(blockPlanProblem(state, 'ai', plan)).toBeNull();
  expect(playOut(state, plan).dead).toBe(false);
  return blocks(state);
};

describe('a seat facing a loss blocks to stay alive', () => {
  it('adds the whole attack up: eight 2/2s into 16 life with four 1/1s', () => {
    const state = attackOn({ attackers: many(8, i => creature(`Bear ${i}`, '2/2')), blockers: many(4, i => token(`Rat ${i}`)), life: 16 });
    saved(state);
    expect(assignAiBlocks({ attackers: state.playerBattlefield, blockers: state.aiBattlefield, defenderLife: 16 }).assignments).not.toEqual({});
  });
  it.each([[25, 21, 1, 1], [2, 6, 3, 3], [2, 10, 5, 3], [16, 16, 1, 1]])('attackers of power %i into %i life, %i of them, with %i 1/1(s)', (power, life, attackers, blockers) => {
    saved(attackOn({ attackers: many(attackers, i => creature(`Beast ${i}`, `${power}/${power}`)), blockers: many(blockers, i => token(`Rat ${i}`)), life }));
  });
  it('gives up the least: nothing if it can, then an even trade, then the creature it misses least', () => {
    const giant = creature('Giant', '5/4', { cmc: 5 });
    const wall = creature('Wall', '0/6'), rival = creature('Rival', '5/4', { cmc: 5 }), bear = creature('Bear', '2/2'), rat = token('Rat'), hero = creature('Hero', '2/2', { isCommander: true });
    expect(saved(attackOn({ attackers: [giant], blockers: [rat, wall, bear], life: 5 }))).toEqual({ giant: ['wall'] });
    expect(saved(attackOn({ attackers: [giant], blockers: [bear, rival, hero], life: 5 }))).toEqual({ giant: ['rival'] });
    expect(saved(attackOn({ attackers: [giant], blockers: [hero, bear, rat], life: 5 }))).toEqual({ giant: ['rat'] });
  });
  it('blocks no more than it must', () => {
    const state = attackOn({ attackers: many(3, i => creature(`Ogre ${i}`, '6/6', { cmc: 6 })), blockers: many(3, i => creature(`Sage ${i}`, '2/2', { cmc: 5, text: 'When this creature dies, draw a card.' })), life: 40 });
    expect(blocks(state)).toEqual({});
    expect(Object.keys(saved({ ...state, aiLife: 18 }))).toHaveLength(1);
  });

  it('commander damage: 21 from one commander is a loss at any life', () => {
    const captain = creature('Captain', '5/5', { isCommander: true, cmc: 5 }), rat = token('Rat');
    expect(saved(attackOn({ attackers: [captain], blockers: [rat], commanderDamage: { ai: { captain: 16 } } }))).toEqual({ captain: ['rat'] });
    expect(blocks(attackOn({ attackers: [captain], blockers: [rat], commanderDamage: { ai: { other: 20 } } }))).toEqual({});
    // Two commanders are two counts, not one: only the one at 16 must be stopped.
    const second = creature('Marshal', '5/5', { isCommander: true, cmc: 5 });
    expect(saved(attackOn({ attackers: [second, captain], blockers: [rat], commanderDamage: { ai: { captain: 16, marshal: 15 } } }))).toEqual({ captain: ['rat'] });
  });
  it('infect and toxic: ten poison is a loss at any life', () => {
    const blight = creature('Blight', '4/4', { text: 'Infect', cmc: 5 }), rat = token('Rat');
    expect(saved(attackOn({ attackers: [blight, creature('Ogre', '6/6')], blockers: [rat], playerCounters: { ai: { poison: 6 } } }))).toEqual({ blight: ['rat'] });
    const viper = creature('Viper', '1/1', { text: 'Toxic 2' });
    expect(Object.keys(saved(attackOn({ attackers: [creature('Ogre', '6/6'), viper], blockers: [rat], playerCounters: { ai: { poison: 8 } } })))).toEqual(['viper']);
    // Infect takes no life: a seat at 4 with no poison is in no danger from it.
    expect(blocks(attackOn({ attackers: [blight], blockers: [creature('Elf', '1/1', { cmc: 4 })], life: 4 }))).toEqual({});
  });
  it('double strike counts twice', () => {
    expect(saved(attackOn({ attackers: [creature('Duelist', '5/5', { text: 'Double strike' }), creature('Ogre', '6/6')], blockers: [token('Rat')], life: 16 }))).toEqual({ duelist: ['rat'] });
  });
  it('trample: a chump soaks up its toughness and no more', () => {
    const wurm = creature('Wurm', '10/10', { text: 'Trample', cmc: 7 });
    expect(saved(attackOn({ attackers: [wurm], blockers: [token('Rat'), creature('Elk', '1/4')], life: 7 }))).toEqual({ wurm: ['elk'] });
    expect(saved(attackOn({ attackers: [wurm], blockers: [token('Rat'), creature('Elk', '1/4')], life: 6 }))).toEqual({ wurm: ['elk', 'rat'] });
    // The rat saves nothing here, so it goes in front of the attacker it stops.
    expect(saved(attackOn({ attackers: [wurm, creature('Bear', '9/9')], blockers: [token('Rat')], life: 11 }))).toEqual({ bear: ['rat'] });
  });
  it('menace takes two', () => {
    const brute = creature('Brute', '8/8', { text: 'Menace', cmc: 6 });
    expect(saved(attackOn({ attackers: [brute], blockers: [token('Rat'), token('Bat')], life: 8 }))).toEqual({ brute: ['bat', 'rat'] });
    expect(blocks(attackOn({ attackers: [brute], blockers: [token('Rat')], life: 8 }))).toEqual({});
    // Two creatures, two attackers, and one of them needs both.
    expect(saved(attackOn({ attackers: [creature('Ogre', '6/6'), brute], blockers: [token('Rat'), token('Bat')], life: 8 }))).toEqual({ brute: ['bat', 'rat'] });
  });
  it.each([
    ['Flying', { text: 'Flying' }], ['Flying', { text: 'Reach' }], ['Shadow', { text: 'Shadow' }],
    ['Fear', { colors: 'B' }], ['Fear', { typeLine: 'Artifact Creature — Golem' }], ['Intimidate', { colors: 'R' }], ['Protection from white', { colors: 'G' }]
  ])('%s: the one creature that can block it (%o) does, and the other takes the rest', (text, able) => {
    const evader = creature('Evader', '6/6', { text, colors: 'R', cmc: 5 }), ogre = creature('Ogre', '6/6', { cmc: 5 });
    // The Guard could hold off the Ogre too: only one way round saves the seat.
    const state = attackOn({ attackers: [ogre, evader], blockers: [token('Guard', '1/1', able), token('Rat', '1/1', { colors: 'W' })], life: 6 });
    if (text === 'Shadow') { // a shadow creature can block nothing but shadow
      expect(saved(state)).toEqual({ evader: ['guard'], ogre: ['rat'] });
    } else expect(saved({ ...state, aiLife: 1 })).toEqual({ evader: ['guard'], ogre: ['rat'] });
  });
  it('landwalk, "can\'t be blocked" and "can\'t block" leave the others to stop', () => {
    const swamp = { instanceId: 'swamp', name: 'Swamp', typeLine: 'Basic Land — Swamp', rulesText: '{T}: Add {B}.', keywords: [], counters: {}, tapped: true };
    const walker = creature('Walker', '3/3', { text: 'Swampwalk' }), ogre = creature('Ogre', '3/3'), rat = token('Rat');
    expect(saved(attackOn({ attackers: [walker, ogre], blockers: [rat, swamp], life: 4 }))).toEqual({ ogre: ['rat'] });
    const ghost = creature('Ghost', '3/3', { text: "This creature can't be blocked." });
    expect(saved(attackOn({ attackers: [ghost, ogre], blockers: [rat], life: 4 }))).toEqual({ ogre: ['rat'] });
    const coward = token('Coward', '1/1', { text: "This creature can't block." });
    expect(saved(attackOn({ attackers: [ogre], blockers: [coward, rat], life: 3 }))).toEqual({ ogre: ['rat'] });
  });
  it('"can\'t block alone" finds company', () => {
    const shy = creature('Flunky', '3/3', { text: "This creature can't attack or block alone." }), rat = token('Rat');
    expect(blocks(attackOn({ attackers: [creature('Ogre', '6/6')], blockers: [shy], life: 6 }))).toEqual({});
    expect(saved(attackOn({ attackers: [creature('Ogre', '6/6'), creature('Troll', '6/6')], blockers: [shy, rat], life: 6 }))).toMatchObject({ ogre: [expect.any(String)], troll: [expect.any(String)] });
  });
  it('"must be blocked" and a lure are obeyed, and the creatures they leave free still save the seat', () => {
    const bait = creature('Bait', '1/1', { text: 'This creature must be blocked if able.' }), ogre = creature('Ogre', '6/6');
    expect(saved(attackOn({ attackers: [bait, ogre], blockers: [token('Rat'), token('Bat')], life: 6 }))).toMatchObject({ bait: [expect.any(String)], ogre: [expect.any(String)] });
    // Only the flier can block the lure. The old choice was thrown away whole
    // here for the plan that obeys the lure and lets the Ogre through.
    const siren = creature('Siren', '1/1', { text: 'Flying\nAll creatures able to block this creature do so.' });
    expect(saved(attackOn({ attackers: [siren, ogre], blockers: [token('Bat', '1/1', { text: 'Flying' }), token('Rat')], life: 6 }))).toEqual({ siren: ['bat'], ogre: ['rat'] });
  });
  it('a creature told to block does, where it does the most good', () => {
    const state = attackOn({ attackers: [creature('Bear', '2/2'), creature('Ogre', '6/6')], blockers: [creature('Conscript', '1/1', { mustBlockThisTurn: 1 })], life: 7 });
    expect(saved(state)).toEqual({ ogre: ['conscript'] });
  });
  it('damage that is doubled, and size gained by blocking', () => {
    const furnace = { instanceId: 'furnace', name: 'Furnace of Rath', typeLine: 'Enchantment', cmc: 4, keywords: [], counters: {}, tapped: false,
      rulesText: 'If a source would deal damage to a permanent or player, it deals double that damage to that permanent or player instead.' };
    const state = attackOn({ attackers: [creature('Ogre', '6/6', { cmc: 5 })], blockers: [creature('Elf', '1/1', { cmc: 4 }), furnace], life: 12 });
    expect(saved(state)).toEqual({ ogre: ['elf'] });
    expect(blocks({ ...state, aiBattlefield: state.aiBattlefield.slice(0, 1), aiLife: 25 })).toEqual({});
    const samurai = creature('Samurai', '2/2', { text: 'Bushido 1 (Whenever this creature blocks or becomes blocked, it gets +1/+1 until end of turn.)', keywords: ['Bushido'] });
    expect(blocks(attackOn({ attackers: [samurai], blockers: [creature('Bear', '2/2')] }))).toEqual({});
    expect(blocks(attackOn({ attackers: [creature('Bear', '2/2')], blockers: [samurai] }))).toEqual({ bear: ['samurai'] });
  });
  it('a tax on blocking: as many blockers as it can pay for, on the attackers that matter', () => {
    const cadence = { instanceId: 'cadence', name: 'War Cadence', typeLine: 'Enchantment', keywords: [], counters: {}, rulesText: '' };
    const forest = i => ({ instanceId: `forest_${i}`, name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '{T}: Add {G}.', keywords: [], counters: {}, tapped: false });
    const state = attackOn({ attackers: [creature('Bear', '2/2'), creature('Ogre', '6/6')], blockers: [token('Rat'), token('Bat'), forest(0), cadence], life: 8, blockTaxThisTurn: 1 });
    expect(Object.keys(blocks(state)).length).toBeLessThanOrEqual(2);
    expect(playOut(state, declared(state)).dead).toBe(false);
  });
});

describe('a seat in no danger blocks when it is worth it', () => {
  const vs = (attackers, blockers, life = 40) => blocks(attackOn({ attackers: [attackers].flat(), blockers: [blockers].flat(), life }));
  const ogre = (over = {}) => creature('Ogre', '3/3', { cmc: 3, ...over }), knight = (over = {}) => creature('Knight', '3/3', { cmc: 3, ...over });

  it('a losing block is not a trade: first strike', () => {
    expect(vs(ogre({ text: 'First strike' }), knight())).toEqual({});
    expect(vs(ogre(), knight())).toEqual({ ogre: ['knight'] });
    expect(vs(ogre(), knight({ text: 'First strike' }))).toEqual({ ogre: ['knight'] });
    expect(vs(ogre({ text: 'Double strike' }), knight())).toEqual({});
    expect(vs(ogre({ text: 'First strike' }), knight({ text: 'First strike' }))).toEqual({ ogre: ['knight'] });
  });
  it('deathtouch trades up, and is not walked into', () => {
    const snake = creature('Snake', '1/1', { text: 'Deathtouch', cmc: 1 });
    expect(vs(creature('Colossus', '9/9', { cmc: 8 }), snake)).toEqual({ colossus: ['snake'] });
    expect(vs(token('Rat'), snake)).toEqual({});
    expect(vs(snake, creature('Dragon', '6/6', { cmc: 6 }))).toEqual({});
    // Of two attackers it takes the one worth more.
    expect(vs([creature('Bear', '2/2'), creature('Colossus', '9/9', { cmc: 8 })], snake)).toEqual({ colossus: ['snake'] });
  });
  it('gangs up when that kills the attacker with something to spare, and not when it only just does', () => {
    const giant = creature('Giant', '6/6', { cmc: 6 });
    expect(vs(giant, many(3, i => creature(`Guard ${i}`, '3/3', { cmc: 3 })))).toEqual({ giant: ['guard_0', 'guard_1', 'guard_2'] });
    expect(vs(giant, many(2, i => creature(`Guard ${i}`, '3/3', { cmc: 3 })))).toEqual({});
    expect(vs(giant, many(5, i => creature(`Bear ${i}`, '1/1')))).toEqual({});
  });
  it('does not chump while life is healthy', () => {
    const giant = creature('Giant', '9/9', { cmc: 8 }), rat = token('Rat');
    for (const life of [40, 30, 25]) expect(vs(giant, rat, life)).toEqual({});
    expect(vs(giant, rat, 12)).toEqual({ giant: ['rat'] });
  });
  it('counts the next attack once, as a tie-breaker', () => {
    // Behind on board and at 13, the attack that comes again would finish it.
    const brutes = many(2, i => creature(`Brute ${i}`, '6/6', { cmc: 6, text: 'Indestructible' }));
    expect(vs(brutes, many(2, i => token(`Rat ${i}`)), 13)).not.toEqual({});
    expect(vs(brutes, many(2, i => token(`Rat ${i}`)), 40)).toEqual({});
  });

  it('defends a planeswalker and a battle, but never with the block that keeps it alive', () => {
    const jace = { instanceId: 'jace', name: 'Jace', typeLine: 'Legendary Planeswalker — Jace', cmc: 4, rulesText: '', keywords: [], counters: { loyalty: 3 }, tapped: false };
    const raider = creature('Raider', '3/3', { cmc: 3, attackingWalkerId: 'jace' }), giant = creature('Giant', '9/9', { cmc: 8 }), rat = token('Rat');
    expect(vs(raider, [rat, jace])).toEqual({ raider: ['rat'] });
    expect(vs([raider, giant], [rat, jace])).toEqual({ raider: ['rat'] });
    expect(vs([raider, giant], [rat, jace], 9)).toEqual({ giant: ['rat'] });
    // A hit on a planeswalker takes no life from the seat behind it.
    expect(playOut(attackOn({ attackers: [raider], blockers: [jace], life: 3 }), []).dead).toBe(false);
  });
});

describe('every AI seat, every table', () => {
  it('two seats attacked in one combat each answer their own attackers', () => {
    const at = (seat, name, pt) => creature(name, pt, { attackingPlayer: seat, cmc: 5 });
    const state = attackOn({ turnOrder: ['player', 'ai', 'ai2', 'ai3'], seat: 'ai2', life: 6,
      attackers: [at('ai', 'Ogre', '6/6'), at('ai2', 'Troll', '6/6'), at('ai2', 'Bear', '2/2')], blockers: [token('Bat')],
      aiBattlefield: [token('Rat', '1/1', { owner: 'ai' })], aiLife: 5, ai3Battlefield: [token('Cat', '1/1', { owner: 'ai3' })] });
    expect([playOut(state, [], 'ai').dead, playOut(state, [], 'ai2').dead]).toEqual([true, true]);
    // In turn order, as the table plays it: the first seat's blocks stay when the second answers.
    const first = beginChosenBlocks(state, 'ai'), both = beginChosenBlocks(first, 'ai2');
    const made = (seat) => both[`${seat}Battlefield`].filter(c => c.blocking).map(c => [c.instanceId, c.blocking]);
    expect([made('ai'), made('ai2'), made('ai3')]).toEqual([[['rat', 'ogre']], [['bat', 'troll']], []]);
    const after = resolveCombatDamage(both, { separateSteps: true }).steps[0].state;
    expect([after.aiLife, after.ai2Life, after.ai3Life]).toEqual([5, 4, 40]);
  });

  it('the log names the blocks and nothing else', () => {
    const state = attackOn({ attackers: [creature('Ogre', '6/6'), creature('Brute', '8/8', { text: 'Menace' })], blockers: [token('Rat'), token('Bat'), token('Cat')], life: 6 });
    const { logs } = assignAiBlocks({ attackers: state.playerBattlefield, blockers: state.aiBattlefield, defenderLife: 6 });
    expect(logs).toHaveLength(2);
    for (const line of logs) expect(line).toMatch(/^AI: "\w+"(?: and "\w+" team up to block| blocks) "\w+"\.$/);
    expect(assignAiBlocks({ attackers: state.playerBattlefield, blockers: [], defenderLife: 6 }).logs)
      .toEqual(['AI: Decided not to block any attackers (no legal or favorable blocks available).']);
  });
  it('a card in hand or on top of the library changes nothing: not the blocks, not the log', () => {
    const fog = { instanceId: 'fog', name: 'Fog', typeLine: 'Instant', manaCost: '{G}', cmc: 1, rulesText: 'Prevent all combat damage that would be dealt this turn.', keywords: [] };
    for (let seed = 1; seed <= 40; seed++) {
      const state = randomBoard(seed);
      expect(declared({ ...state, aiHand: [fog, fog], aiLibrary: [fog] })).toEqual(declared(state));
    }
  });
  it('the same table gives the same blocks', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const state = randomBoard(seed, { attackers: 9, blockers: 9, least: 5 });
      expect(declared(JSON.parse(JSON.stringify(state)))).toEqual(declared(state));
    }
  });
});

describe('random boards, played both ways', () => {
  const material = (state, before, field) => before.filter(b => !state[field].some(c => c.instanceId === b.instanceId)).reduce((n, c) => n + creatureWorth(c), 0);

  it('whenever any legal set of blocks survives, the AI survives; and it ends on less life than the old choice only for a better exchange', () => {
    const tally = { lethal: 0, saved: 0, lost: 0, oldSaved: 0, lessLife: 0, moreLife: 0 };
    for (let seed = 1; seed <= 900; seed++) {
      const state = randomBoard(seed);
      const plan = declared(state);
      expect(blockPlanProblem(state, 'ai', plan), `seed ${seed}`).toBeNull();
      if (!playOut(state, []).dead) continue;
      tally.lethal += 1;
      const now = playOut(state, plan);
      if (now.dead) { tally.lost += 1; expect(survivorByForce(state), `seed ${seed}`).toBeNull(); } else tally.saved += 1;

      const { attackers, blockers, map } = blockingContext(state, 'ai');
      const oldPlan = pairsOf(oldAssignAiBlocks({ attackers, blockers, defenderLife: state.aiLife, staticsMap: map, defendingField: state.aiBattlefield }).assignments);
      const old = blockPlanProblem(state, 'ai', oldPlan) ? { dead: true } : playOut(state, oldPlan);
      if (old.dead) continue;
      tally.oldSaved += 1;
      expect(now.dead, `seed ${seed}`).toBe(false);
      if (now.life > old.life) tally.moreLife += 1;
      if (now.life >= old.life) continue;
      // Giving up the least can cost a little life: then it must have come out
      // of the fights strictly better than the old choice did.
      tally.lessLife += 1;
      const exchange = (after) => material(after, attackers, 'playerBattlefield') - material(after, blockers, 'aiBattlefield');
      expect(exchange(now.state), `seed ${seed}`).toBeGreaterThan(exchange(old.state));
    }
    // The boards are worth something: plenty of each kind, and a real gain.
    expect(tally.lethal).toBeGreaterThan(450);
    expect(tally.lost).toBeGreaterThan(60);
    expect(tally.saved).toBeGreaterThan(tally.oldSaved + 40);
    expect(tally.moreLife).toBeGreaterThan(tally.lessLife);
  }, 60000);

  // Too big to try everything, so the survivor is planted: the best of many
  // random sets of blocks, and a life total one point above what it lets in.
  it.each([[8, 8], [12, 12], [20, 20], [20, 10], [10, 20]])('%i attackers against %i blockers: a planted way out is always found', (attackers, blockers) => {
    let planted = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const state = { ...randomBoard(seed * 7919, { attackers, blockers, least: Math.min(attackers, blockers), busy: 0.35, requirements: false }), aiLife: 1000, playerCounters: {}, commanderDamage: {} };
      const context = blockingContext(state, 'ai'), r = randomFrom(seed);
      let most = 0;
      for (let attempt = 0; attempt < 15; attempt++) {
        const free = [...context.blockers].sort(() => r() - 0.5), plan = [];
        for (const a of [...context.attackers].sort((x, y) => Number(y.power) + 3 * r() - Number(x.power) - 3 * r())) {
          const team = /except by three/.test(a.rulesText) ? 3 : /Menace/.test(a.rulesText) ? 2 : 1, able = free.filter(b => context.legal(b, a)).slice(0, team);
          if (able.length < team) continue;
          able.forEach(b => { free.splice(free.indexOf(b), 1); plan.push({ blockerId: b.instanceId, attackerId: a.instanceId }); });
        }
        if (!blockPlanProblem(state, 'ai', plan)) most = Math.max(most, playOut(state, plan).life);
      }
      const tight = { ...state, aiLife: 1000 - most + 1 };
      if (tight.aiLife < 1 || !playOut(tight, []).dead) continue;
      planted += 1;
      const plan = declared(tight);
      expect(blockPlanProblem(tight, 'ai', plan)).toBeNull();
      expect(playOut(tight, plan).dead, `seed ${seed * 7919}`).toBe(false);
    }
    expect(planted).toBeGreaterThan(2);
  }, 60000);

  // Ten to twenty milliseconds on a desktop. A busy test machine can take
  // several times that, so what is held to a number here is the work: how many
  // fights are played out, which is the same on every machine.
  it.each([1, 2, 3, 4])('twenty different attackers against twenty different blockers stay a small job (board %i)', (seed) => {
    const state = randomBoard(20260 + seed, { attackers: 20, blockers: 20, least: 20, busy: 0.35, requirements: false });
    const { attackers, blockers, map } = blockingContext(state, 'ai');
    expect([attackers.length, blockers.length]).toEqual([20, 20]);
    let fights = 0, checks = 0;
    const rules = { minBlockersFor, maxBlockersFor, blockPairError: (...a) => { checks += 1; return blockPairError(...a); }, resolveCombatSide: (a) => { fights += 1; return resolveCombatSide(a); } };
    const args = { attackers, blockers, life: 20, staticsMap: map, defendingField: state.aiBattlefield };
    planBlocks(args, rules);
    expect(checks).toBeLessThanOrEqual(400);
    expect(fights).toBeLessThan(1500);
    let best = Infinity;
    for (let i = 0; i < 6; i++) {
      const start = performance.now();
      planBlocks(args, rules);
      best = Math.min(best, performance.now() - start);
    }
    expect(best).toBeLessThan(250);
  });
});
