// Faults that were left when the round's repairs came together.
import { describe, it, expect } from 'vitest';
import { table, card, names, human, settle, activate, cast, resolveSpell, life, size, named, idIn, said } from './r2-all.fixture';
import { resolveCombatDamage } from '../../services/combatResolve';
import { resolveCombatDamageStep } from '../combatDamage';
import { compileAbilities, kickRead, toMutations } from '../abilities';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { viewFor } from '../mirror';
import { zoneKey } from '../seats';
import { cleaveCard } from '../cleave';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { effectiveTypeLine } from '../replacements';
import { matchesSearchFilter, searchSelectionLegal } from '../abilities';

const abilityItem = (state, seat, name, over = {}) => {
  const source = state[zoneKey(seat, 'Battlefield')].find(c => c.name === name), ability = compileAbilities(source).find(a => a.kind === 'activated');
  return { instanceId: 'it', controller: seat, card: { instanceId: 'it', name: `${name} Ability`, isAbility: true, ability, originalCard: source, controller: seat }, ...over };
};
const resolveItem = (state, item) => resolveScriptedItem({ ...state, stack: [item] }, item, { tokensData: {} });

describe('a creature as large as a life total, in combat', () => {
  const fight = (elendaLife, ...blockers) => {
    const elenda = card('Elenda, Saint of Dusk', 'ai', { attacking: true, attackingPlayer: 'player', tapped: true });
    const blocking = blockers.map(name => card(name, 'player', { blocking: elenda.instanceId }));
    elenda.blockedBy = blocking.map(c => c.instanceId);
    const s = table({ ai: { bf: [elenda], life: elendaLife }, player: { bf: blocking } }, { currentPhase: 'combatDamage' });
    return resolveCombatDamage(s).steps[0].state;
  };
  it('lives on the life its own lifelink gains in that damage (CR 510.2, 704.3)', () => {
    const s = fight(47, 'Hill Giant', 'Hill Giant');
    expect([names(s, 'ai', 'Battlefield'), life(s, 'ai')]).toEqual([['Elenda, Saint of Dusk'], 52]);
    expect(size(s, 'Elenda, Saint of Dusk')).toBe('10/10');
  });
  it('dies when the life falls short, and to deathtouch however large it gets', () => {
    expect(names(fight(30, 'Hill Giant', 'Hill Giant'), 'ai', 'Battlefield')).toEqual([]);
    expect(names(fight(47, 'Typhoid Rats'), 'ai', 'Battlefield')).toEqual([]);
  });
  it('and another one still dies of the counters it was given, whatever life was gained (CR 120.3d)', () => {
    const wurm = card('Craw Wurm', 'ai', { attacking: true, attackingPlayer: 'player', tapped: true }), elenda = card('Elenda, Saint of Dusk', 'ai', { attacking: true, attackingPlayer: 'player', tapped: true });
    const gang = ['Boggart Ram-Gang', 'Boggart Ram-Gang'].map(name => card(name, 'player', { blocking: wurm.instanceId }));
    wurm.blockedBy = gang.map(c => c.instanceId);
    const s = resolveCombatDamage(table({ ai: { bf: [wurm, elenda], life: 30 }, player: { bf: gang } }, { currentPhase: 'combatDamage' })).steps[0].state;
    expect([names(s, 'ai', 'Battlefield'), life(s, 'ai')]).toEqual([['Elenda, Saint of Dusk'], 34]);
  });
});

describe('"unless they tap it" (Charismatic Conqueror)', () => {
  const entered = () => {
    const bear = card('Grizzly Bears', 'player');
    const s = human(table({ ai: { bf: ['Charismatic Conqueror'] }, player: { bf: [bear] } }), 'player');
    return settle(emitEvent(s, { type: 'etb', subject: bear, controller: 'player' }, { tokensData: {} }).state);
  };
  const answer = (s, wanted) => {
    const req = s.pendingResolutionChoice, at = req.labels.findIndex(l => wanted.test(l));
    return answerResolutionChoice(s, at, { tokensData: {} });
  };
  it('a person who taps the creature keeps it, and no Vampire comes', () => {
    const s = answer(entered(), /^tap/i);
    expect([names(s, 'player', 'Battlefield'), s.playerBattlefield[0]?.tapped, names(s, 'ai', 'Battlefield')]).toEqual([['Grizzly Bears'], true, ['Charismatic Conqueror']]);
  });
  it('one who does not has it untapped, and the Vampire comes', () => {
    const s = answer(entered(), /^(?!tap)/i);
    expect([names(s, 'player', 'Battlefield'), s.playerBattlefield[0].tapped, s.aiBattlefield.length]).toEqual([['Grizzly Bears'], false, 2]);
  });
});

describe('triggers that did nothing', () => {
  it("Flameblade Angel hurts the source's controller, for its controller's own damage never", () => {
    const attack = owner => {
      const bear = card('Grizzly Bears', owner, { attacking: true, attackingPlayer: owner === 'ai2' ? 'ai' : 'player', tapped: true });
      const s = table({ ai: { bf: ['Flameblade Angel', ...(owner === 'ai' ? [bear] : [])] }, ...(owner === 'ai2' ? { ai2: { bf: [bear] } } : {}) }, { activePlayer: owner, currentPhase: 'combatDamage' });
      const e = settle(resolveCombatDamageStep(s, {}, {}));
      return ['ai', 'ai2', 'player'].map(seat => life(e, seat));
    };
    expect(attack('ai2')).toEqual([38, 39, 40]);
    expect(attack('ai')).toEqual([40, 40, 38]);
  });
  it('Legolas is untapped by a scry; untapped already, nothing is asked', () => {
    const scry = tapped => {
      const s = table({ ai: { bf: [card('Legolas, Counter of Kills', 'ai', { tapped })] } });
      const e = settle(emitEvent(s, { type: 'lookedTop', controller: 'ai', payload: { mode: 'scry', amount: 1 } }, { tokensData: {} }).state);
      return [named(e, 'ai', 'Legolas, Counter of Kills')[0].tapped, /trigger/i.test(said(e))];
    };
    expect(scry(true)).toEqual([false, true]);
    expect(scry(false)).toEqual([false, false]);
  });
});

describe('a search for one card of each kind', () => {
  const kinds = name => compileAbilities(card(name)).flatMap(a => a.effects || []).find(e => e.kind === 'search');
  it('Krosan Verge finds a Forest and a Plains, one of each', () => {
    const verge = lib => names(activate(table({ ai: { bf: ['Krosan Verge'], lib } }), 'Krosan Verge', /search/i), 'ai', 'Battlefield');
    expect(verge(['Forest', 'Forest', 'Shock', 'Plains'])).toEqual(['Forest', 'Plains']);
    expect(verge(['Forest', 'Forest', 'Swamp'])).toEqual(['Forest']);
  });
  it('a person may not take two of one kind; one card stands for one kind only', () => {
    const { filter, amount } = kinds('Axgard Armory'), sword = card('Short Sword'), second = card('Short Sword'), forest = card('Forest');
    expect([amount, matchesSearchFilter(sword, filter), matchesSearchFilter(forest, filter)]).toEqual([2, true, false]);
    expect([searchSelectionLegal([sword], filter), searchSelectionLegal([sword, second], filter)]).toEqual([true, false]);
  });
  it('"or" is one card of any of them (Search for Glory)', () => {
    const { filter, amount } = kinds('Search for Glory');
    expect([amount, !!filter.oneOfEach]).toEqual([1, false]);
    expect(['Isamaru, Hound of Konda', 'Grizzly Bears'].map(name => matchesSearchFilter(card(name), filter))).toEqual([true, false]);
  });
});

describe('what stands around a sacrifice a person chooses', () => {
  const resolved = (seat, zones, name) => {
    const s = human(table(zones), 'player'), item = abilityItem(s, seat, name, { targetCardIds: ['player'] });
    return resolveItem(s, item).state;
  };
  it('Priest of Forgotten Gods: the life is lost before, the mana and the card come after', () => {
    const s = resolved('ai', { ai: { bf: ['Priest of Forgotten Gods'], lib: ['Forest'] }, player: { bf: ['Craw Wurm', 'Hill Giant'] } }, 'Priest of Forgotten Gods');
    expect([life(s, 'player'), s.pendingKeepSacrifice.sacrifice]).toEqual([38, 1]);
    const e = completeTwoSeatKeepSacrifice(s, s.pendingKeepSacrifice, [idIn(s, 'player', 'Battlefield', 'Hill Giant')], { tokensData: {} });
    expect([names(e, 'player', 'Battlefield'), names(e, 'ai', 'Hand'), e.aiManaPool.B, life(e, 'player')]).toEqual([['Craw Wurm'], ['Forest'], 22, 38]);
  });
  it('names whom it asks, so the question finds its player from every seat', () => {
    const s = human(table({ ai: { bf: ['Priest of Forgotten Gods', 'Hill Giant'], lib: ['Forest'] }, player: { bf: ['Craw Wurm'] } }), 'ai');
    const parked = resolveItem(s, abilityItem(s, 'ai', 'Priest of Forgotten Gods', { targetCardIds: ['ai'] })).state;
    expect([parked.pendingKeepSacrifice.who, viewFor(parked, 'player').pendingKeepSacrifice.who]).toEqual(['ai', 'player']);
  });
  it('a player with no creature is asked nothing and loses the life', () => {
    const s = resolved('ai', { ai: { bf: ['Priest of Forgotten Gods'], lib: ['Forest'] } }, 'Priest of Forgotten Gods');
    expect([s.pendingKeepSacrifice ?? null, life(s, 'player'), names(s, 'ai', 'Hand')]).toEqual([null, 38, ['Forest']]);
  });
});

describe("the last of Fangkeeper's Familiar's modes", () => {
  const modes = stack => {
    const s = human(table({ ai: { bf: ["Fangkeeper's Familiar"] } }), 'ai'), source = s.aiBattlefield[0], ability = compileAbilities(source).find(a => a.kind === 'triggered');
    const item = { instanceId: 'it', controller: 'ai', card: { instanceId: 'it', name: `${source.name} Trigger`, isTrigger: true, ability, originalCard: source, controller: 'ai' }, triggerContext: { eventType: 'etb', subject: source, subjectController: 'ai', payload: {} } };
    return resolveScriptedItem({ ...s, stack: [...stack, item] }, item, { tokensData: {} }).requests[0].unavailable;
  };
  const spell = name => ({ instanceId: `sp_${name}`, controller: 'ai2', card: card(name, 'ai2') });
  it('is not offered without a creature spell to counter (CR 700.2a)', () => {
    expect(modes([])).toEqual([1, 2]);
    expect(modes([spell('Shock')])).toEqual([1, 2]);
    expect(modes([spell('Hill Giant')])).toEqual([1]);
  });
});

describe('Necromancy attached', () => {
  it('is an Aura from then on; an enchantment that says nothing of the kind is not', () => {
    const s = table({ player: { bf: ['Necromancy', 'Hill Giant'] } });
    const e = applyMutations(s, [{ type: 'ATTACH_AURA', auraId: idIn(s, 'player', 'Battlefield', 'Necromancy'), hostId: idIn(s, 'player', 'Battlefield', 'Hill Giant'), sourceName: 'Necromancy' }], 'player');
    const [necromancy, giant] = e.playerBattlefield;
    expect([necromancy.attachedTo, /\bAura\b/.test(effectiveTypeLine(necromancy)), /\bAura\b/.test(effectiveTypeLine(s.playerBattlefield[0]))]).toEqual([giant.instanceId, true, false]);
  });
});

describe('Crackling Doom', () => {
  it('keeps the damage it dealt while the one opponent left, a person, chooses what to sacrifice', () => {
    const s = human(table({ ai: { hand: ['Crackling Doom'] }, player: { bf: ['Craw Wurm', 'Hill Giant'] } }), 'player');
    const e = cast({ ...s, seats: Object.fromEntries(Object.entries(s.seats).map(([seat, v]) => [seat, ['ai2', 'ai3'].includes(seat) ? { ...v, eliminated: true } : v])) }, 'Crackling Doom');
    expect([life(e, 'player'), e.pendingKeepSacrifice?.sacrifice, e.requests]).toEqual([38, 1, undefined]);
  });
});

describe('looking for what a kick buys', () => {
  it('reads through a die roll, whose one result is no list (Wand of Wonder)', () => {
    expect(kickRead(card('Wand of Wonder'))).toBe(false);
  });
});

describe('Nether Traitor in the graveyard', () => {
  const sweep = (bf, gy) => settle(applyMutations(table({ ai: { bf, gy } }), [{ type: 'DESTROY_ALL', filter: { types: ['creature'] } }], 'ai', { tokensData: {} }));
  it('comes back for a creature that dies later, not for one that dies with it (CR 603.6e)', () => {
    expect(names(sweep(['Hill Giant'], ['Nether Traitor']), 'ai', 'Battlefield')).toEqual(['Nether Traitor']);
    expect(names(sweep(['Hill Giant', 'Nether Traitor'], []), 'ai', 'Battlefield')).toEqual([]);
  });
});

describe('Ob Nixilis, the Fallen', () => {
  const landed = person => {
    const s = table({ ai: { bf: ['Ob Nixilis, the Fallen'], hand: ['Forest'] } });
    return settle(applyMutations(person ? human(s, 'ai') : s, [{ type: 'MOVE_CARD', cardId: s.aiHand[0].instanceId, to: 'battlefield', controller: 'ai' }], 'ai', { tokensData: {} }));
  };
  const counters = s => named(s, 'ai', 'Ob Nixilis, the Fallen')[0].counters['+1/+1'] || 0;
  it('asks a person once for the loss and the counters; nothing happens unasked', () => {
    const s = landed(true);
    expect([s.requests?.[0]?.type, s.requests?.[0]?.mayEffects.map(e => e.kind)]).toEqual(['mayGate', ['life', 'counter']]);
    expect(counters(s)).toBe(0);
  });
  it('a computer seat takes both', () => {
    const s = landed(false);
    expect([counters(s), ['player', 'ai2', 'ai3'].map(seat => life(s, seat)).sort()]).toEqual([3, [37, 40, 40]]);
  });
});

describe('Spectacular Showdown', () => {
  const cards = { ai: { hand: ['Spectacular Showdown'], bf: ['Hill Giant', 'Forest'] }, player: { bf: ['Craw Wurm'] } };
  const struck = s => ['ai', 'player'].flatMap(seat => s[zoneKey(seat, 'Battlefield')]).filter(c => c.counters['double strike'] && c.goads?.length).map(c => c.name);
  it('overloaded it counts for every creature (CR 702.96a), else for the one aimed at', () => {
    expect(struck(resolveSpell(table(cards), 'Spectacular Showdown', { isOverloaded: true, card: { isOverloaded: true } }))).toEqual(['Hill Giant', 'Craw Wurm']);
    expect(struck(cast(table(cards), 'Spectacular Showdown', { targets: ['Craw Wurm'] }))).toEqual(['Craw Wurm']);
  });
});

describe('Plague Boiler', () => {
  const asked = counters => {
    const s = human(table({ ai: { bf: ['Plague Boiler'] } }), 'ai');
    named(s, 'ai', 'Plague Boiler')[0].counters = counters;
    return activate(s, 'Plague Boiler', /Put a plague counter/);
  };
  it('offers to take a counter off only when it has one (CR 608.2d)', () => {
    expect(asked({ plague: 1 }).requests[0].labels).toEqual(['Put a plague counter on it', 'Remove a plague counter from it']);
    expect(asked({}).requests[0].labels).toEqual(['Put a plague counter on it']);
  });
});

describe('Eye of Jace', () => {
  const upkeep = (cards, buried) => {
    const start = human(table({ ai: { bf: ['Eye of Jace'], gy: Array(cards).fill('Hill Giant'), lib: ['Forest', 'Forest'] } }), 'ai');
    const asked = settle(emitEvent(start, { type: 'upkeep', controller: 'ai', payload: { activePlayer: 'ai' } }, { tokensData: {} }).state);
    return answerResolutionChoice(asked, buried ? [asked.pendingResolutionChoice.cards[0].instanceId] : [], { tokensData: {} });
  };
  const field = s => names(s, 'ai', 'Battlefield').length;
  it('counts the graveyard after the surveil (CR 608.2c)', () => {
    expect([field(upkeep(6, true)), field(upkeep(6, false)), field(upkeep(5, true))]).toEqual([0, 1, 1]);
    expect(life(upkeep(6, true), 'ai')).toBe(42);
  });
});

describe('"has defender and loses flying" (Sky Tether)', () => {
  it('takes flying away and gives defender (CR 613.1f)', () => {
    const drake = card('Wind Drake', 'player'), tether = card('Sky Tether', 'ai', { attachedTo: drake.instanceId });
    const map = computeStatics(table({ ai: { bf: [tether] }, player: { bf: [drake] } })), has = kw => hasKeywordWithStatics(drake, kw, map);
    expect([has('flying'), has('defender')]).toEqual([false, true]);
    const bear = card('Grizzly Bears', 'player'), other = computeStatics(table({ ai: { bf: [{ ...tether, attachedTo: bear.instanceId }] }, player: { bf: [bear] } }));
    expect(hasKeywordWithStatics(bear, 'flying', other)).toBe(false);
  });
});

describe('"each other Bird you control deals damage equal to its power" (Bartz and Boko)', () => {
  it('is not read as damage by the card itself (CR 120.1)', () => {
    const entry = compileAbilities(card('Bartz and Boko')).find(a => a.kind === 'triggered');
    expect((entry?.effects || []).filter(e => e.kind !== 'unparsed')).toEqual([]);
  });
});

describe('The Mind Stone', () => {
  it('has its end step ability only once it is harnessed', () => {
    const stacked = over => emitEvent(table({ ai: { bf: [card('The Mind Stone', 'ai', over), 'Hill Giant'] } }, { currentPhase: 'end' }), { type: 'endStep', controller: 'ai' }, {}).state.stack.length;
    expect([stacked({}), stacked({ harnessed: true })]).toEqual([0, 1]);
  });
});

describe('Lantern Flare', () => {
  it('for its cleave cost deals the X that was paid, and as printed one for each creature (CR 702.148a, 107.3)', () => {
    const s = table({ ai: { hand: ['Lantern Flare'], bf: ['Hill Giant'] }, player: { bf: ['Craw Wurm'] } }), wurm = s.playerBattlefield[0].instanceId;
    const dealt = done => [named(done, 'player', 'Craw Wurm')[0].damageMarked, life(done, 'ai')];
    expect(dealt(resolveSpell(s, 'Lantern Flare', { targetCardId: wurm, xValue: 3, card: { ...cleaveCard(s.aiHand[0]), xValue: 3 } }))).toEqual([3, 43]);
    expect(dealt(resolveSpell(s, 'Lantern Flare', { targetCardId: wurm }))).toEqual([1, 41]);
  });
});

describe('Radiant Destiny', () => {
  it('gives its creatures vigilance only with the city\'s blessing, and only those of the chosen type (CR 702.131)', () => {
    const vigilant = blessed => {
      const s = table({ ai: { bf: [card('Radiant Destiny', 'ai', { chosenType: 'Bear' }), 'Grizzly Bears', 'Hill Giant'] }, player: { bf: ['Grizzly Bears'] } }, { cityBlessing: { ai: blessed } }), map = computeStatics(s);
      return [...s.aiBattlefield.slice(1), ...s.playerBattlefield].map(c => hasKeywordWithStatics(c, 'vigilance', map));
    };
    expect(vigilant(true)).toEqual([true, false, false]);
    expect(vigilant(false)).toEqual([false, false, false]);
  });
});

describe('Xenograft', () => {
  it('makes the creatures of its controller the chosen type, itself and other players\' creatures not (CR 205.1b, 613.1d)', () => {
    const s = table({ ai: { bf: [card('Xenograft', 'ai', { chosenType: 'Elf' }), 'Hill Giant', 'Forest', 'Elvish Archdruid'] }, player: { bf: ['Hill Giant'] } }), map = computeStatics(s);
    const elves = [...s.aiBattlefield, ...s.playerBattlefield].filter(c => /\bElf\b/.test(effectiveTypeLine(c, map)));
    expect(elves.map(c => [c.name, c.owner])).toEqual([['Hill Giant', 'ai'], ['Elvish Archdruid', 'ai']]);
    expect(['ai', 'player'].map(seat => size(s, named(s, seat, 'Hill Giant')[0].instanceId))).toEqual(['4/4', '3/3']);
  });
});

describe('Bramble Sovereign', () => {
  const entered = (entering, person) => {
    const start = table({ ai: { bf: ['Bramble Sovereign', 'Forest', 'Forest'], ...(entering === 'ai' ? { hand: ['Grizzly Bears'] } : {}) }, player: entering === 'player' ? { hand: ['Grizzly Bears'] } : {} });
    return settle(applyMutations(person ? human(start, 'ai') : start, [{ type: 'MOVE_CARD', cardId: start[zoneKey(entering, 'Hand')][0].instanceId, to: 'battlefield', controller: entering }], { tokensData: {} }));
  };
  const bears = s => ['ai', 'player'].map(seat => named(s, seat, 'Grizzly Bears').map(c => !!c.isToken));
  it('has the entering creature\'s controller create the copy (CR 608.2c)', () => {
    for (const [seat, copies] of [['player', [[], [false, true]]], ['ai', [[false, true], []]]]) {
      const s = entered(seat, true), [gate] = s.requests;
      expect(gate).toMatchObject({ type: 'payGate', manaCost: '{1}{G}' });
      expect(bears(applyMutations(s, toMutations({ effects: gate.thenEffects }, { controller: 'ai', sourceCard: gate.sourceCard, state: s, subject: gate.subject }), 'ai', { tokensData: {} }))).toEqual(copies);
    }
  });
  it('is paid for by a computer seat only for a creature of its own', () => {
    expect(bears(entered('ai'))).toEqual([[false, true], []]);
    const other = entered('player');
    expect(bears(other)).toEqual([[], [false]]);
    expect(other.aiBattlefield.some(c => c.tapped)).toBe(false);
  });
});
