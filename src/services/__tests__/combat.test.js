import { describe, it, expect } from 'vitest';
import { resolveCombatSide, combatLifeLine, withCombatLifeLost, withCombatDamageDealt, assignAiBlocks } from '../combat';
import { fireTriggers, getExtraLandAllowance, hasRegisteredTrigger } from '../triggers';

let nextId = 0;
const creature = (name, power, toughness, opts = {}) => ({
  instanceId: `c${nextId++}`,
  name,
  typeLine: 'Creature — Test',
  power: String(power),
  toughness: String(toughness),
  rulesText: opts.rulesText || '',
  keywords: opts.keywords || [],
  counters: opts.counters || 0,
  attacking: opts.attacking || false,
  blockedBy: opts.blockedBy || [],
  isCommander: opts.isCommander || false,
  ...opts
});

describe('resolveCombatSide', () => {
  it('unblocked attacker damages the defending player', () => {
    const attacker = creature('Bear', 2, 2, { attacking: true });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [] });
    expect(result.damageToDefender).toBe(2);
    expect(result.deadAttackers).toHaveLength(0);
  });

  it('a double striker reports its two damage steps SEPARATELY (0.6.0 E12b review)', () => {
    // Two combat damage steps are two "deals combat damage to a player"
    // triggers (CR 702.4b), not one for the total. The collapse was
    // invisible while X only fed a COUNT (Lathril: 5+5 tokens and 10
    // tokens are the same board); Kotis is the first consumer where X is
    // a THRESHOLD, and one merged X=10 made mana-value-10 spells free.
    const attacker = creature('Kotis', 5, 5, { attacking: true, keywords: ['double strike'] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [] });
    expect(result.damageToDefender).toBe(10);
    expect(result.playerDamageByAttacker.map(h => h.amount)).toEqual([5, 5]);
    expect(result.playerDamageByAttacker.every(h => h.instanceId === attacker.instanceId)).toBe(true);
  });

  it('a single striker still reports exactly one damage step', () => {
    const attacker = creature('Bear', 2, 2, { attacking: true });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [] });
    expect(result.playerDamageByAttacker.map(h => h.amount)).toEqual([2]);
  });

  it('mutual lethal trade kills both', () => {
    const blocker = creature('Blocker', 3, 3);
    const attacker = creature('Attacker', 3, 3, { attacking: true, blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.deadAttackers).toContain(attacker.instanceId);
    expect(result.deadDefenders).toContain(blocker.instanceId);
    expect(result.damageToDefender).toBe(0);
  });

  it('blocked attacker without trample deals nothing to the player', () => {
    const blocker = creature('Wall', 0, 8);
    const attacker = creature('Giant', 5, 5, { attacking: true, blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.damageToDefender).toBe(0);
    expect(result.deadDefenders).toHaveLength(0);
  });

  it('trample carries excess damage through', () => {
    const blocker = creature('Chump', 1, 1);
    const attacker = creature('Trampler', 6, 6, { attacking: true, keywords: ['Trample'], blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.deadDefenders).toContain(blocker.instanceId);
    expect(result.damageToDefender).toBe(5);
  });

  it('deathtouch + trample only needs 1 per blocker', () => {
    const blocker = creature('Fatty', 4, 8);
    const attacker = creature('Assassin', 4, 4, { attacking: true, keywords: ['Deathtouch', 'Trample'], blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.deadDefenders).toContain(blocker.instanceId);
    expect(result.damageToDefender).toBe(3);
  });

  it('first strike kills before damage is returned', () => {
    const blocker = creature('Slow Bear', 2, 2);
    const attacker = creature('Fencer', 2, 2, { attacking: true, keywords: ['First strike'], blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.deadDefenders).toContain(blocker.instanceId);
    expect(result.deadAttackers).toHaveLength(0);
  });

  it('double strike hits twice', () => {
    const attacker = creature('Duelist', 3, 3, { attacking: true, keywords: ['Double strike'] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [] });
    expect(result.damageToDefender).toBe(6);
  });

  it('indestructible survives lethal damage but still blocks trample math', () => {
    const blocker = creature('Immortal Wall', 0, 2, { keywords: ['Indestructible'] });
    const attacker = creature('Crusher', 5, 5, { attacking: true, keywords: ['Trample'], blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.deadDefenders).toHaveLength(0);
    expect(result.damageToDefender).toBe(3); // 2 assigned as lethal, 3 through
  });

  it('lifelink credits both sides', () => {
    const blocker = creature('Cleric', 2, 4, { keywords: ['Lifelink'] });
    const attacker = creature('Vampire', 3, 3, { attacking: true, keywords: ['Lifelink'], blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.attackerLifeGain).toBe(3);
    expect(result.defenderLifeGain).toBe(2);
  });

  // 0.7.17 — the totals above have been right and tested for releases; what was
  // missing was any way to EXPLAIN them. Reported after a game where the AI went
  // 34 -> 40 in one combat with no log line at all, and a sweep of every saved
  // debug log found five more across four other games — four of the six going to
  // the PLAYER. `lifelinkBySource` is what lets the log name the creature.
  describe('lifelinkBySource — who gained it', () => {
    it('names each source, on both sides, with its amount', () => {
      const blocker = creature('Cleric', 2, 4, { keywords: ['Lifelink'] });
      const attacker = creature('Vampire', 3, 3, { attacking: true, keywords: ['Lifelink'], blockedBy: [blocker.instanceId] });
      const { lifelinkBySource } = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
      expect(lifelinkBySource).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'Vampire', amount: 3, isAttacker: true }),
        expect.objectContaining({ name: 'Cleric', amount: 2, isAttacker: false })
      ]));
      expect(lifelinkBySource).toHaveLength(2);
    });

    it('the reported shape: an unblocked lifelinker hitting the player', () => {
      const kroxa = creature('Kroxa and Kunoros', 6, 6, { attacking: true, keywords: ['Lifelink'] });
      const result = resolveCombatSide({ attackers: [kroxa], defenders: [] });
      expect(result.attackerLifeGain).toBe(6);
      expect(result.lifelinkBySource).toEqual([
        expect.objectContaining({ name: 'Kroxa and Kunoros', amount: 6, isAttacker: true })
      ]);
    });

    it('a DOUBLE STRIKER is ONE entry with the combined total, not two', () => {
      // It deals damage in two steps and gains in both. Two log lines for one
      // creature would read as two triggers.
      const ds = creature('Twinblade', 4, 4, { attacking: true, keywords: ['double strike', 'Lifelink'] });
      const result = resolveCombatSide({ attackers: [ds], defenders: [] });
      expect(result.attackerLifeGain).toBe(8);
      expect(result.lifelinkBySource).toHaveLength(1);
      expect(result.lifelinkBySource[0]).toMatchObject({ name: 'Twinblade', amount: 8 });
    });

    it('a TRAMPLER that hits a blocker AND the player is also ONE entry', () => {
      const blocker = creature('Wall', 0, 2);
      const trampler = creature('Crusher', 5, 5, { attacking: true, keywords: ['Trample', 'Lifelink'], blockedBy: [blocker.instanceId] });
      const result = resolveCombatSide({ attackers: [trampler], defenders: [blocker] });
      expect(result.attackerLifeGain).toBe(5);        // 2 to the wall, 3 through
      expect(result.lifelinkBySource).toHaveLength(1);
      expect(result.lifelinkBySource[0]).toMatchObject({ name: 'Crusher', amount: 5 });
    });

    it('damage to a PLANESWALKER still gains, and is still attributed', () => {
      const pw = { instanceId: 'pw1', name: 'Test Walker', typeLine: 'Legendary Planeswalker — Test' };
      const attacker = creature('Vampire', 3, 3, { attacking: true, keywords: ['Lifelink'], attackingWalkerId: pw.instanceId });
      const result = resolveCombatSide({ attackers: [attacker], defenders: [] });
      expect(result.damageToDefender).toBe(0);        // no player was damaged
      expect(result.attackerLifeGain).toBe(3);
      expect(result.lifelinkBySource[0]).toMatchObject({ name: 'Vampire', amount: 3 });
    });

    it('is EMPTY when nothing has lifelink — no line, no noise', () => {
      const attacker = creature('Bear', 2, 2, { attacking: true });
      const result = resolveCombatSide({ attackers: [attacker], defenders: [] });
      expect(result.lifelinkBySource).toEqual([]);
      expect(result.attackerLifeGain).toBe(0);
    });

    it('THE INVARIANT: the per-source amounts sum to the totals', () => {
      // The log prints the total and the breakdown from two different fields.
      // If they ever disagree the line contradicts itself, so pin them together.
      const blocker = creature('Cleric', 2, 4, { keywords: ['Lifelink'] });
      const a1 = creature('Vampire', 3, 3, { attacking: true, keywords: ['Lifelink'], blockedBy: [blocker.instanceId] });
      const a2 = creature('Bat', 1, 1, { attacking: true, keywords: ['Lifelink'] });
      const r = resolveCombatSide({ attackers: [a1, a2], defenders: [blocker] });
      const sum = (which) => r.lifelinkBySource.filter(x => x.isAttacker === which)
        .reduce((n, x) => n + x.amount, 0);
      expect(sum(true)).toBe(r.attackerLifeGain);
      expect(sum(false)).toBe(r.defenderLifeGain);
    });
  });

  // 0.7.17 — combat damage counts toward `lifeLostThisTurn`. It never did.
  //
  // `mutations.js`'s CHANGE_LIFE applier maintains that tracker and its comment
  // claimed to be "the one applier every life change goes through (combat
  // damage included — the damage step emits CHANGE_LIFE)". False: the combat
  // block writes life directly, so the tracker sat at ZERO through any amount
  // of combat.
  //
  // REPRODUCED IN A DRIVEN GAME before the fix: a 3/3 connected, the AI went
  // 40 -> 37, the tracker read `{player: 0, ai: 0}`, and Davros, Dalek Creator
  // made no token and offered no villainous choice. After: `{player: 0, ai: 3}`,
  // a Dalek Token, and the AI facing the choice.
  describe('withCombatLifeLost', () => {
    it('credits each side the damage it TOOK', () => {
      expect(withCombatLifeLost({ player: 0, ai: 0 }, { playerDamage: 11, aiDamage: 3 }))
        .toEqual({ player: 11, ai: 3 });
    });

    it('ACCUMULATES — two combats in one turn both count', () => {
      const after1 = withCombatLifeLost({ player: 0, ai: 0 }, { aiDamage: 2 });
      expect(withCombatLifeLost(after1, { aiDamage: 3 })).toEqual({ player: 0, ai: 5 });
    });

    it('takes the DAMAGE, never the net — lifelink gain does not cancel it', () => {
      // The same rule CHANGE_LIFE states: "the life they lost this turn" is a
      // running total of losses, not a net change. A side that takes 3 and
      // gains 5 has still lost 3, and Davros should still see it. Reading the
      // life delta instead would report a GAIN of 2 and count nothing.
      expect(withCombatLifeLost({ player: 0, ai: 0 }, { aiDamage: 3 }).ai).toBe(3);
    });

    it('survives a missing tracker rather than throwing mid-combat', () => {
      expect(withCombatLifeLost(undefined, { playerDamage: 4 })).toEqual({ player: 4, ai: 0 });
      expect(withCombatLifeLost(null, {})).toEqual({ player: 0, ai: 0 });
      expect(withCombatLifeLost({ player: 1, ai: 2 })).toEqual({ player: 1, ai: 2 });
    });

    it('never counts negative damage', () => {
      expect(withCombatLifeLost({ player: 5, ai: 0 }, { playerDamage: -3 })).toEqual({ player: 5, ai: 0 });
    });

    it('damage soaked by a PLANESWALKER is not life lost', () => {
      // `damageToDefender` excludes it, so the value fed here is already 0 —
      // pinned end to end because a walker absorbing an attack must not satisfy
      // "an opponent lost 3 or more life this turn".
      const pw = { instanceId: 'pw1', name: 'Test Walker', typeLine: 'Legendary Planeswalker — Test' };
      const attacker = creature('Bear', 3, 3, { attacking: true, attackingWalkerId: pw.instanceId });
      const r = resolveCombatSide({ attackers: [attacker], defenders: [] });
      expect(r.damageToDefender).toBe(0);
      expect(withCombatLifeLost({ player: 0, ai: 0 }, { aiDamage: r.damageToDefender }))
        .toEqual({ player: 0, ai: 0 });
    });
  });

  // 0.7.17 — the ledger line. It lives in combat.js precisely so it can be
  // asserted here: the suite never loads Tabletop.jsx and there is no DOM
  // runner, so a string built in the component can only be checked by driving a
  // browser — which is how the contradiction below survived a driven check.
  describe('combatLifeLine', () => {
    it('THE BUG: a side that takes damage AND gains life gets ONE line that closes', () => {
      // The first cut pushed two lines that each printed the final total while
      // naming one component: "AI takes 3 total damage (AI life: 33)" and
      // "AI gains 2 life ... (AI life: 33)". 34-3 is 31; 34+2 is 36. Neither
      // closed, and it was invisible in the reported capture because there only
      // one of the two lines ever fired.
      const line = combatLifeLine({
        label: 'AI', damage: 3, gain: 2, newLife: 33,
        sources: [{ name: 'Angel of Vitality', amount: 2 }]
      });
      expect(line).toBe('Combat: AI takes 3 total damage and gains 2 life from lifelink — "Angel of Vitality" (AI life: 33).');
      // 34 - 3 + 2 = 33. The reader can close it without algebra.
    });

    it('damage alone is worded exactly as it always was', () => {
      expect(combatLifeLine({ label: 'Player', damage: 11, newLife: 26 }))
        .toBe('Combat: Player takes 11 total damage (Player life: 26).');
    });

    it('gain alone fires with NO damage — the blocked-lifelinker case', () => {
      // `damageToDefender` is 0 when the attacker is blocked, so before this
      // there was no line about that side's life at all.
      expect(combatLifeLine({ label: 'AI', gain: 5, newLife: 35, sources: [{ name: 'Triumph of Saint Katherine', amount: 5 }] }))
        .toBe('Combat: AI gains 5 life from lifelink — "Triumph of Saint Katherine" (AI life: 35).');
    });

    it('itemizes amounts only when there is more than one source', () => {
      expect(combatLifeLine({ label: 'AI', gain: 9, newLife: 43, sources: [
        { name: 'Kroxa and Kunoros', amount: 6 }, { name: 'Celestine, the Living Saint', amount: 3 }
      ] })).toBe('Combat: AI gains 9 life from lifelink — "Kroxa and Kunoros" 6, "Celestine, the Living Saint" 3 (AI life: 43).');
    });

    it('keeps CREDIT order, so the itemization matches the damage lines above it', () => {
      const line = combatLifeLine({ label: 'AI', gain: 9, newLife: 43, sources: [
        { name: 'Small', amount: 3 }, { name: 'Big', amount: 6 }
      ] });
      expect(line.indexOf('"Small"')).toBeLessThan(line.indexOf('"Big"'));
    });

    it('a gain with NO named sources still prints — silence is what we are fixing', () => {
      // The count and the breakdown come from two different fields. A future
      // credit site that updates one and not the other must produce a visibly
      // incomplete line, never nothing.
      expect(combatLifeLine({ label: 'AI', gain: 4, newLife: 38, sources: [] }))
        .toBe('Combat: AI gains 4 life from lifelink (AI life: 38).');
    });

    it('says nothing when the side\'s life did not move', () => {
      expect(combatLifeLine({ label: 'AI', damage: 0, gain: 0, newLife: 40 })).toBeNull();
      expect(combatLifeLine({ label: 'Player', newLife: 40 })).toBeNull();
    });
  });

  it('multi-block assigns lethal in order, excess to last without trample', () => {
    const b1 = creature('B1', 1, 2);
    const b2 = creature('B2', 1, 2);
    const attacker = creature('Big', 6, 6, { attacking: true, blockedBy: [b1.instanceId, b2.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [b1, b2] });
    expect(result.deadDefenders).toEqual(expect.arrayContaining([b1.instanceId, b2.instanceId]));
    expect(result.damageToDefender).toBe(0);
    expect(result.deadAttackers).toHaveLength(0); // 2 total power vs 6 toughness
  });

  it('records commander damage from unblocked commanders', () => {
    const commander = creature('Lathril', 5, 5, { attacking: true, isCommander: true });
    const result = resolveCombatSide({ attackers: [commander], defenders: [] });
    expect(result.commanderDamage).toEqual([
      expect.objectContaining({ instanceId: commander.instanceId, amount: 5 })
    ]);
  });

  it('reports per-attacker damage dealt to the defending player', () => {
    const blocker = creature('Chump', 1, 1);
    const trampler = creature('Trampler', 5, 5, { attacking: true, keywords: ['Trample'], blockedBy: [blocker.instanceId] });
    const runner = creature('Runner', 2, 2, { attacking: true });
    const result = resolveCombatSide({ attackers: [trampler, runner], defenders: [blocker] });
    expect(result.playerDamageByAttacker).toEqual(expect.arrayContaining([
      expect.objectContaining({ instanceId: trampler.instanceId, amount: 4 }),
      expect.objectContaining({ instanceId: runner.instanceId, amount: 2 })
    ]));
    // Fully blocked attackers don't appear
    const walled = creature('Walled', 3, 3, { attacking: true, blockedBy: [blocker.instanceId] });
    const blocked = resolveCombatSide({ attackers: [walled], defenders: [creature('Chump', 1, 1, { instanceId: blocker.instanceId })] });
    expect(blocked.playerDamageByAttacker).toHaveLength(0);
  });

  it('counters buff combat stats', () => {
    const blocker = creature('Elite', 2, 2, { counters: 2 }); // effectively 4/4
    const attacker = creature('Bear', 3, 3, { attacking: true, blockedBy: [blocker.instanceId] });
    const result = resolveCombatSide({ attackers: [attacker], defenders: [blocker] });
    expect(result.deadDefenders).toHaveLength(0); // 3 damage vs 4 toughness
    expect(result.deadAttackers).toContain(attacker.instanceId); // 4 power vs 3 toughness
  });
});

describe('trigger registry', () => {
  const land = (n) => Array.from({ length: n }, (_, i) => ({
    instanceId: `land${i}`, name: 'Forest', typeLine: 'Basic Land — Forest'
  }));

  it('Avenger ETB creates one plant per land', () => {
    const avenger = { instanceId: 'av1', name: 'Avenger of Zendikar' };
    const battlefield = [...land(4), avenger];
    expect(hasRegisteredTrigger('etb', avenger)).toBe(true);
    const mutations = fireTriggers('etb', { battlefield, controller: 'ai', card: avenger });
    const token = mutations.find(m => m.type === 'CREATE_TOKEN');
    expect(token.amount).toBe(4);
  });

  it('Scute Swarm makes insects under 6 lands and copies at 6+', () => {
    const scute = { instanceId: 's1', name: 'Scute Swarm', typeLine: 'Creature — Insect' };
    const small = fireTriggers('landfall', { battlefield: [...land(3), scute], controller: 'ai' });
    expect(small.find(m => m.type === 'CREATE_TOKEN').name).toBe('Insect Token');
    const big = fireTriggers('landfall', { battlefield: [...land(6), scute], controller: 'ai' });
    expect(big.find(m => m.type === 'CREATE_TOKEN').name).toBe('Scute Swarm');
  });

  it('Tatyova landfall gains life and draws', () => {
    const tatyova = { instanceId: 't1', name: 'Tatyova, Benthic Druid', typeLine: 'Legendary Creature' };
    const mutations = fireTriggers('landfall', { battlefield: [...land(2), tatyova], controller: 'player' });
    // Four-seat series, step 1D: the registry writes the LOWERCASE seat id
    // (the controller itself) — the capitalised token un-swaps onto the wrong
    // seat in a third seat's view. The applier reads both spellings alike.
    expect(mutations.some(m => m.type === 'CHANGE_LIFE' && m.target === 'player')).toBe(true);
    expect(mutations.some(m => m.type === 'DRAW_CARDS')).toBe(true);
  });

  it('Aesi grants an extra land drop', () => {
    const aesi = { instanceId: 'a1', name: 'Aesi, Tyrant of Gyre Strait', typeLine: 'Legendary Creature' };
    expect(getExtraLandAllowance([aesi])).toBe(1);
    expect(getExtraLandAllowance(land(5))).toBe(0);
  });

  it('unknown cards fire nothing', () => {
    const vanilla = { instanceId: 'v1', name: 'Grizzly Bears' };
    expect(hasRegisteredTrigger('etb', vanilla)).toBe(false);
    expect(fireTriggers('landfall', { battlefield: [vanilla, ...land(3)], controller: 'ai' })).toHaveLength(0);
  });

  it('Lathril creates Elf Warriors equal to combat damage dealt', () => {
    const lathril = { instanceId: 'l1', name: 'Lathril, Blade of the Elves', typeLine: 'Legendary Creature — Elf Noble' };
    expect(hasRegisteredTrigger('combatDamageToPlayer', lathril)).toBe(true);
    const mutations = fireTriggers('combatDamageToPlayer', {
      battlefield: [lathril], controller: 'player', card: lathril, damage: 4
    });
    const token = mutations.find(m => m.type === 'CREATE_TOKEN');
    expect(token).toMatchObject({ name: 'Elf Warrior', amount: 4, controller: 'player' });
    // No damage, no tokens
    expect(fireTriggers('combatDamageToPlayer', { battlefield: [lathril], controller: 'player', card: lathril, damage: 0 })).toHaveLength(0);
  });
});

// 2C — the two trackers take a `bySeat` map beside the two named arguments,
// the AI's block assignment reads the DEFENDING seat's life under either name,
// and `resolveCombatSide` can run one CR 510 step at a time with the first
// step's marks carried into the second — with nothing passed, exactly the
// two-step run it always made.
describe('2C — the N-seat forms', () => {
  const c = (id, side, power, toughness, over = {}) => ({
    instanceId: id, owner: side, name: id, typeLine: 'Creature — Bear', keywords: [],
    power: String(power), toughness: String(toughness), counters: 0, tapped: false, ...over
  });

  it('withCombatLifeLost / withCombatDamageDealt merge bySeat after the named arguments', () => {
    expect(withCombatLifeLost({ player: 0, ai: 0 }, { bySeat: { ai2: 4, ai3: 0 } })).toEqual({ player: 0, ai: 0, ai2: 4, ai3: 0 });
    expect(withCombatLifeLost({ player: 1, ai: 2, ai2: 3 }, { aiDamage: 1, bySeat: { ai: 2, ai2: 5, player: -3 } }))
      .toEqual({ player: 1, ai: 5, ai2: 8 });
    expect(withCombatDamageDealt(undefined, { bySeat: { ai3: 7 } })).toEqual({ player: 0, ai: 0, ai3: 7 });
    // The two-seat call is untouched by the new argument.
    expect(withCombatLifeLost({ player: 0, ai: 0 }, { playerDamage: 11, aiDamage: 3 })).toEqual({ player: 11, ai: 3 });
    expect(withCombatLifeLost({ player: 0, ai: 0 }, { bySeat: { player: 11, ai: 3 } })).toEqual({ player: 11, ai: 3 });
  });

  it('assignAiBlocks reads defenderLife, with aiLife as the alias the two-seat caller passes', () => {
    // A 3/3 attacker and a 1/1 blocker: a chump only when the defender is at 15 or below.
    const attacker = c('a', 'player', 3, 3, { attacking: true });
    const chump = c('b', 'ai', 1, 1);
    expect(assignAiBlocks({ attackers: [attacker], blockers: [chump], aiLife: 20 }).assignments).toEqual({});
    expect(assignAiBlocks({ attackers: [attacker], blockers: [chump], aiLife: 12 }).assignments).toEqual({ a: ['b'] });
    expect(assignAiBlocks({ attackers: [attacker], blockers: [chump], defenderLife: 12 }).assignments).toEqual({ a: ['b'] });
    expect(assignAiBlocks({ attackers: [attacker], blockers: [chump], defenderLife: 20, aiLife: 12 }).assignments).toEqual({});
  });

  it('resolveCombatSide: the first step, then the normal step with the marks carried, equals the two-step run', () => {
    // A double striker into a 2/2 (one mark per step kills it), a first
    // striker into a 3/3 it cannot kill, and an unblocked regular attacker.
    const ds = c('ds', 'player', 1, 1, { attacking: true, keywords: ['Double strike'], blockedBy: ['bear'] });
    const fs = c('fs', 'player', 2, 2, { attacking: true, keywords: ['First strike'], blockedBy: ['brute'] });
    const plain = c('plain', 'player', 2, 2, { attacking: true, blockedBy: [] });
    const bear = c('bear', 'ai', 2, 2, { blocking: 'ds' });
    const brute = c('brute', 'ai', 3, 3, { blocking: 'fs' });
    const args = { attackers: [ds, fs, plain], defenders: [bear, brute], statics: null, attackerSide: 'player', defenderSide: 'ai' };

    const whole = resolveCombatSide(args);
    const first = resolveCombatSide({ ...args, stepFilter: 'first' });
    expect(first.damageToDefender).toBe(0);
    expect(first.deadDefenders).toEqual([]);
    expect(first.marked).toEqual([{ instanceId: 'bear', total: 1, deathtouch: false }, { instanceId: 'brute', total: 2, deathtouch: false }]);
    const normal = resolveCombatSide({ ...args, stepFilter: 'normal', priorMarked: first.marked });
    expect(normal.damageToDefender).toBe(2);
    expect([...first.deadDefenders, ...normal.deadDefenders]).toEqual(whole.deadDefenders);
    expect([...first.deadAttackers, ...normal.deadAttackers]).toEqual(whole.deadAttackers);
    expect(first.damageToDefender + normal.damageToDefender).toBe(whole.damageToDefender);
    expect([...first.events, ...normal.events]).toEqual(whole.events);
    // Without the carried marks the Bear would survive its second point.
    const forgetful = resolveCombatSide({ ...args, stepFilter: 'normal' });
    expect(forgetful.deadDefenders).toEqual([]);
    // A 'first' filter on a combat with no first strikers does nothing at all.
    const none = resolveCombatSide({ ...args, attackers: [plain], defenders: [], stepFilter: 'first' });
    expect(none.events).toEqual([]);
    expect(none.damageToDefender).toBe(0);
  });
});
