// Six small rules that were repaired before and that no test held on to.
import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { card, table, names, cast, play, settle, idIn, count, announce } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';
import { declareAttackers } from '../attackers';
import { viewFor } from '../mirror';
import { hasUnpayableManaCost } from '../spliceShape';

it('a creature that enters with toughness 0 is gone before its own trigger resolves (CR 704.3)', () => {
  const lib = ['Forest', 'Hill Giant', 'Forest', 'Craw Wurm', 'Plains'];
  const none = cast(table({ ai: { hand: ['Lumra, Bellow of the Woods'], lib } }), 'Lumra, Bellow of the Woods');
  expect(names(none, 'ai', 'Battlefield')).toEqual(['Forest', 'Forest']);
  expect(names(none, 'ai', 'Graveyard')).toContain('Lumra, Bellow of the Woods');
  const one = cast(table({ ai: { hand: ['Lumra, Bellow of the Woods'], bf: ['Forest'], lib } }), 'Lumra, Bellow of the Woods');
  expect(names(one, 'ai', 'Battlefield')).toContain('Lumra, Bellow of the Woods');
});

it('"power X or less" is the X that is paid (CR 601.2b, 602.2b)', () => {
  const strike = knights => {
    const s = table({ ai: { bf: ['Aryel, Knight of Windgrace', ...Array(knights).fill('Benalish Knight')] }, ai2: { bf: ['Hill Giant'] } }), [aryel] = s.aiBattlefield;
    return play(s, { type: 'ACTIVATE_ABILITY', cardId: aryel.instanceId, xValue: knights, targetCardId: idIn(s, 'ai2', 'Battlefield', 'Hill Giant'),
      abilityId: compileAbilities(aryel).find(a => /power X or less/.test(a.raw)).id });
  };
  expect(names(strike(3), 'ai2', 'Battlefield')).toEqual([]);
  expect(() => names(strike(1), 'ai2', 'Battlefield')).toThrow(/refused/);
});

it('"power less than this creature\'s power" is not "power equal to it" (CR 608.2b)', () => {
  const enter = foe => cast(table({ ai: { hand: ['Vodalian Mindsinger'] }, ai2: { bf: [foe] } }), 'Vodalian Mindsinger');
  expect(names(enter('Grizzly Bears'), 'ai2', 'Battlefield')).toEqual(['Grizzly Bears']);
  expect(names(enter('Memnite'), 'ai', 'Battlefield')).toEqual(['Vodalian Mindsinger', 'Memnite']);
  const strike = foe => {
    const s = table({ ai: { bf: [card('Unliving Psychopath', 'ai', { counters: { '+1/+1': 2 } })] }, ai2: { bf: [foe] } }), [psycho] = s.aiBattlefield;
    return names(play(s, { type: 'ACTIVATE_ABILITY', cardId: psycho.instanceId, targetCardId: idIn(s, 'ai2', 'Battlefield', foe),
      abilityId: compileAbilities(psycho).find(a => /^\{B\}, \{T\}/.test(a.raw)).id }), 'ai2', 'Battlefield');
  };
  expect(strike('Memnite')).toEqual([]);
  expect(() => strike('Grizzly Bears')).toThrow(/refused/);
  // Auron, Venerated Guardian has power 3 by the time it aims.
  const attack = foe => {
    const s = table({ ai: { bf: ['Auron, Venerated Guardian'] }, ai2: { bf: [foe] } }, { currentPhase: 'declareAttackers', activePlayer: 'ai', priorityPlayer: 'ai' });
    return names(settle(declareAttackers(s, 'ai', [{ cardId: s.aiBattlefield[0].instanceId, defender: 'ai2' }], {}).state), 'ai2', 'Exile');
  };
  expect([attack('Grizzly Bears'), attack('Hill Giant')]).toEqual([['Grizzly Bears'], []]);
});

it.each(['Stormchaser Drake', 'Illuminator Virtuoso'])('%s: "a spell you control" is no spell of an opponent (CR 109.5)', name => {
  const zones = { bf: [name], hand: ['Giant Growth'], lib: ['Forest', 'Island'] }, 
    aimed = (s, seat) => announce(s, seat, 'Giant Growth', { targetCardId: Object.values(viewFor(s, seat)).flat().find(c => c?.name === name).instanceId });
  const triggers = s => s.stack.filter(i => i.card.isTrigger).length;
  expect(triggers(aimed(table({ ai: zones }), 'ai'))).toBe(1);
  expect(triggers(aimed(table({ ai: { bf: [name] }, ai2: { hand: ['Giant Growth'] } }), 'ai2'))).toBe(0);
});

it.each(['ai', 'ai2', 'ai3'])('an attack on %s sets off its Cunning Rhetoric, whichever chair it has (CR 508.3b)', who => {
  const foe = who === 'ai' ? 'ai2' : 'ai';
  const s = table({ [who]: { bf: ['Cunning Rhetoric'] }, [foe]: { bf: ['Hill Giant'], lib: ['Craw Wurm', 'Island'] } }, { currentPhase: 'declareAttackers', activePlayer: foe, priorityPlayer: foe });
  const { state } = declareAttackers(s, foe, [{ cardId: idIn(s, foe, 'Battlefield', 'Hill Giant'), defender: who }], {});
  expect(count(settle(state), foe, 'Exile')).toBe(1);
});

it('a person cannot cast a card without a mana cost from the hand (CR 118.6, 202.1b)', () => {
  expect([hasUnpayableManaCost(card('Ancestral Vision')), hasUnpayableManaCost(card('Memnite')), hasUnpayableManaCost(card('Forest'))]).toEqual([true, false, false]);
  const source = readFileSync(new URL('../../components/Tabletop.jsx', import.meta.url), 'utf8');
  const guard = source.match(/\n {4}if \(([^\n]*hasUnpayableManaCost\(card\)[^\n]*)\n[^{]*\{\n\s*notifyRule\([^\n]*has no mana cost[^\n]*\n\s*return;/);
  expect(guard?.[1]).toBe('!sandboxMode && hasUnpayableManaCost(card) && !freeOption && !resolutionCastCost(castState, card, \'player\') &&');
  // It stands before the mana is asked for.
  expect(source.indexOf(guard[0])).toBeLessThan(source.indexOf('solveManaPayment(', source.indexOf(guard[0])));
});
