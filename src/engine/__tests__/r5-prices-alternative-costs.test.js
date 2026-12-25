// "You may <pay something> rather than pay this spell's mana cost" and "If <condition>, you may cast this spell without
// paying its mana cost": an alternative cost (CR 118.9), chosen as the spell is cast (CR 601.2b) and paid in full or
// not at all (CR 601.2h). Its condition is read off the board and off what happened this turn.
import { describe, it, expect } from 'vitest';
import { act, allowed, card, idOf, names, settle, table, SEATS } from './r5-prices-table.fixture';
import { canCastFree, compileAbilities, pitchAvailable, pitchDescription, pitchOf } from '../abilities';
import { generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';
import { respondableOptions } from '../priority';
import { swapAction, viewFor } from '../mirror';

const NO_MANA = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
/** A table on which `ai` has only the mana named. */
const broke = (zones, mana = {}, over = {}) => ({ ...table(zones, over), aiManaPool: { ...NO_MANA, ...mana } });
const cast = (s, name, more = {}) => act(s, { type: 'CAST_SPELL', cardId: idOf(s, name), pitched: true, ...more });
const can = (s, name, more = {}) => allowed(s, { type: 'CAST_SPELL', cardId: idOf(s, name), pitched: true, ...more });
const actAs = (s, action, seat) => act(s, swapAction(action, seat, 'ai'), seat);
const says = name => pitchDescription(pitchOf(card(name)));

describe('the price is read off the card', () => {
  it('in words the player is offered', () => {
    expect(says('Daze')).toBe("return an Island you control to its owner's hand");
    expect(says('Gush')).toBe("return 2 Islands you control to their owner's hand");
    expect(says('Fieldmist Borderpost')).toBe("pay {1} and return a basic land you control to its owner's hand");
    expect(says('Fireblast')).toBe('sacrifice 2 Mountains');
    expect(says('Foil')).toBe('discard an Island card and another card');
    expect(says('Abolish')).toBe('discard a Plains card');
    expect(says("Demon of Death's Gate")).toBe('pay 6 life and sacrifice 3 black creatures');
    expect(says('Stalwart Valkyrie')).toBe('pay {1}{W} and exile a creature card from your graveyard');
    expect(says('Spinning Darkness')).toBe('exile the top 3 black cards of your graveyard');
    expect(says('Reverent Silence')).toBe('have each other player gain 6 life');
  });
  it('one that is not read is not offered, and its line is marked as unread', () => {
    for (const name of ['Nourishing Shoal', 'Cobra Trap', 'Security Rhox']) {
      expect(pitchOf(card(name))).toBeNull();
      expect(compileAbilities(card(name)).filter(a => a.unread).map(a => a.kind)).toEqual(['altCast']);
    }
    expect(compileAbilities(card('Daze')).some(a => a.unread)).toBe(false);
  });
});

describe('lands and creatures as the price', () => {
  it('Gush returns two Islands and costs no mana; one Island does not pay it', () => {
    const s = broke({ ai: { hand: ['Gush'], bf: ['Island', 'Island', 'Forest'], lib: ['Shock', 'Opt'] } }), paid = cast(s, 'Gush');
    expect(names(paid, 'ai', 'Battlefield')).toEqual(['Forest']);
    expect(names(paid, 'ai', 'Hand')).toEqual(['Island', 'Island']);
    expect(names(settle(paid), 'ai', 'Hand')).toHaveLength(4);
    expect(can(broke({ ai: { hand: ['Gush'], bf: ['Island', 'Forest'] } }), 'Gush')).toBe(false);
  });
  it('Fieldmist Borderpost: {1} and a basic land, not another land', () => {
    const s = broke({ ai: { hand: ['Fieldmist Borderpost'], bf: ['Island'] } }, { C: 1 });
    expect(names(settle(cast(s, 'Fieldmist Borderpost')), 'ai', 'Battlefield')).toEqual(['Fieldmist Borderpost']);
    // The land may be tapped for the {1} first (CR 601.2g); one that is tapped already pays nothing.
    const stack = island => names({ aiHand: cast(broke({ ai: { hand: ['Fieldmist Borderpost'], bf: [island] } }), 'Fieldmist Borderpost').stack.map(i => i.card) }, 'ai', 'Hand');
    expect(stack('Island')).toEqual(['Fieldmist Borderpost']);
    expect(stack(card('Island', 'ai', { tapped: true }))).toEqual([]);
    expect(can(broke({ ai: { hand: ['Fieldmist Borderpost'], bf: ['Command Tower'] } }, { C: 1 }), 'Fieldmist Borderpost')).toBe(false);
  });
  it('Fireblast sacrifices two Mountains, the ones chosen', () => {
    const s = broke({ ai: { hand: ['Fireblast'], bf: ['Mountain', 'Mountain', 'Mountain', 'Forest'] } });
    const ids = s.aiBattlefield.slice(1, 3).map(c => c.instanceId), paid = cast(s, 'Fireblast', { targetCardId: 'player', sacrificeIds: ids });
    expect(paid.aiBattlefield.map(c => c.name)).toEqual(['Mountain', 'Forest']);
    expect(paid.aiBattlefield[0].instanceId).toBe(s.aiBattlefield[0].instanceId);
    expect(settle(paid).playerLife).toBe(s.playerLife - 4);
    expect(can(s, 'Fireblast', { targetCardId: 'player', sacrificeIds: [s.aiBattlefield[0].instanceId, s.aiBattlefield[3].instanceId] })).toBe(false);
  });
  it("Demon of Death's Gate: 6 life and three black creatures", () => {
    const bf = ['Walking Corpse', 'Walking Corpse', 'Walking Corpse', 'Hill Giant'];
    const s = broke({ ai: { hand: ["Demon of Death's Gate"], bf } }), done = settle(cast(s, "Demon of Death's Gate"));
    expect(names(done, 'ai', 'Battlefield')).toEqual(['Hill Giant', "Demon of Death's Gate"]);
    expect(done.aiLife).toBe(s.aiLife - 6);
    expect(can(broke({ ai: { hand: ["Demon of Death's Gate"], bf: bf.slice(1) } }), "Demon of Death's Gate")).toBe(false);
    expect(can(broke({ ai: { hand: ["Demon of Death's Gate"], bf, life: 5 } }), "Demon of Death's Gate")).toBe(false);
  });
  it('Sephara taps four creatures with flying, one that came this turn too (CR 302.6)', () => {
    const fliers = n => Array.from({ length: n }, (_, i) => card('Serra Angel', 'ai', i ? {} : { summoningSickness: true }));
    const s = broke({ ai: { hand: ["Sephara, Sky's Blade"], bf: [...fliers(4), 'Hill Giant'] } }, { W: 1 }), paid = cast(s, "Sephara, Sky's Blade");
    expect(paid.aiBattlefield.map(c => c.tapped)).toEqual([true, true, true, true, false]);
    expect(can(broke({ ai: { hand: ["Sephara, Sky's Blade"], bf: [...fliers(3), 'Hill Giant'] } }, { W: 1 }), "Sephara, Sky's Blade")).toBe(false);
  });
  it('and from the command zone with the tax on top (CR 903.8)', () => {
    const zone = { commander: card("Sephara, Sky's Blade", 'ai', { isCommander: true }), taxCount: 1, inZone: true };
    const at = mana => ({ ...broke({ ai: { bf: ['Serra Angel', 'Serra Angel', 'Serra Angel', 'Serra Angel'] } }, mana), aiCommandZone: zone });
    const play = { type: 'CAST_SPELL', cardId: zone.commander.instanceId, pitched: true };
    expect(act(at({ W: 1, C: 1 }), play).stack).toEqual([]);
    const paid = act(at({ W: 1, C: 2 }), play);
    expect(paid.aiManaPool).toMatchObject({ W: 0, C: 0 });
    expect(paid.stack.map(i => i.card.name)).toEqual(["Sephara, Sky's Blade"]);
    // ... and a seat that is told its plays in words is told this one, with the tax.
    const told = s => compileGameStatePrompt(s).split('\n').filter(l => l.includes('add "pitched": true'));
    expect(told(at({}))).toEqual([expect.stringContaining('to pay {W} and tap 4 untapped creatures with flying you control instead of paying {4}{W}{W}{W} (the commander tax of {2} is still paid).')]);
    expect(told({ ...at({}), aiBattlefield: at({}).aiBattlefield.slice(1) })).toEqual([]);
  });
  it('a commander whose other price has no mana in it: The Lady of Otaria for three Dwarves', () => {
    const zone = { commander: card('The Lady of Otaria', 'ai', { isCommander: true }), taxCount: 0, inZone: true };
    const at = (tax, bf = ['Dwarven Mauler', 'Dwarven Mauler', 'Woodland Changeling']) => ({ ...broke({ ai: { bf } }), aiCommandZone: { ...zone, taxCount: tax } });
    const play = { type: 'CAST_SPELL', cardId: zone.commander.instanceId, pitched: true };
    const paid = act(at(0), play);
    expect(paid.stack.map(i => i.card.name)).toEqual(['The Lady of Otaria']);
    expect(paid.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(act(at(1), play).stack).toEqual([]); // the tax is mana all the same (CR 118.9d)
    expect(respondableOptions(at(0), 'ai', { anySpeed: true }).spells).toMatchObject([{ card: { name: 'The Lady of Otaria' }, pitched: true }]);
    expect(respondableOptions(at(1), 'ai', { anySpeed: true }).spells).toEqual([]);
    expect(generateDummyActions(viewFor(at(0), 'ai')).actions.map(a => a.type)).toContain('CAST_SPELL');
  });
  it('Hand of Emrakul for four Eldrazi Spawn tokens', () => {
    const spawn = () => card('Grizzly Bears', 'ai', { name: 'Eldrazi Spawn', isToken: true, typeLine: 'Token Creature — Eldrazi Spawn', rulesText: 'Sacrifice this token: Add {C}.' });
    const at = n => broke({ ai: { hand: ['Hand of Emrakul'], bf: [...Array.from({ length: n }, spawn), 'Eldrazi Skyspawner'] } });
    const paid = cast(at(4), 'Hand of Emrakul');
    expect(paid.stack.map(i => i.card.name)).toEqual(['Hand of Emrakul']);
    expect(names(paid, 'ai', 'Battlefield')).toEqual(['Eldrazi Skyspawner']);
    expect(can(at(3), 'Hand of Emrakul')).toBe(false);
  });
});

describe('cards of the hand and the graveyard as the price', () => {
  it('Abolish discards a Plains card, Foil an Island card and another card', () => {
    const s = broke({ ai: { hand: ['Abolish', 'Plains', 'Shock'] }, player: { bf: ['Sol Ring'] } }), paid = cast(s, 'Abolish', { targetCardId: idOf(s, 'Sol Ring') });
    expect(names(paid, 'ai', 'Graveyard')).toEqual(['Plains']);
    expect(names(settle(paid), 'player', 'Battlefield')).toEqual([]);
    expect(can(broke({ ai: { hand: ['Abolish', 'Shock'] }, player: { bf: ['Sol Ring'] } }), 'Abolish')).toBe(false);
    const foil = hand => { const t = broke({ ai: { hand: ['Foil', ...hand] } }), spell = card('Divination', 'player');
      return { ...t, activePlayer: 'player', priorityPlayer: 'ai', stack: [{ instanceId: 'st1', card: spell, controller: 'player' }] }; };
    const countered = cast(foil(['Island', 'Shock', 'Opt']), 'Foil', { targetCardId: 'st1' });
    expect(names(countered, 'ai', 'Graveyard')).toContain('Island');
    expect(countered.aiHand).toHaveLength(1);
    for (const hand of [['Shock', 'Opt'], ['Island']]) expect(can(foil(hand), 'Foil', { targetCardId: 'st1' })).toBe(false);
  });
  it('Spinning Darkness exiles the top three black cards, no others (CR 404.2)', () => {
    const gy = ['Walking Corpse', 'Murder', 'Hill Giant', 'Mind Rot', 'Shock', 'Doom Blade'];
    const s = broke({ ai: { hand: ['Spinning Darkness'], gy }, player: { bf: ['Hill Giant'] } });
    const paid = cast(s, 'Spinning Darkness', { targetCardId: s.playerBattlefield[0].instanceId });
    expect(names(paid, 'ai', 'Exile').sort()).toEqual(['Doom Blade', 'Mind Rot', 'Murder']);
    expect(names(paid, 'ai', 'Graveyard')).toEqual(['Walking Corpse', 'Hill Giant', 'Shock']);
    const few = broke({ ai: { hand: ['Spinning Darkness'], gy: gy.slice(2) }, player: { bf: ['Hill Giant'] } });
    expect(can(few, 'Spinning Darkness', { targetCardId: few.playerBattlefield[0].instanceId })).toBe(false);
  });
  it('Land Grant shows the hand, which holds no land card', () => {
    const paid = cast(broke({ ai: { hand: ['Land Grant', 'Shock'] } }), 'Land Grant');
    expect(paid.logHistory.some(l => /reveal/i.test(l) && /Shock/.test(l))).toBe(true);
    expect(can(broke({ ai: { hand: ['Land Grant', 'Shock', 'Forest'] } }), 'Land Grant')).toBe(false);
  });
});

describe('life for the other players as the price', () => {
  it('Reverent Silence: each other player gains 6 life, with a Forest only', () => {
    const s = broke({ ai: { hand: ['Reverent Silence'], bf: ['Forest'] } }), paid = cast(s, 'Reverent Silence');
    expect(SEATS.map(seat => paid[`${seat}Life`] - s[`${seat}Life`])).toEqual(SEATS.map(seat => (seat === 'ai' ? 0 : 6)));
    expect(can(broke({ ai: { hand: ['Reverent Silence'], bf: ['Island'] } }), 'Reverent Silence')).toBe(false);
  });
  it('a player who cannot gain life cannot pay it that way (CR 119.7)', () => {
    const s = broke({ ai: { hand: ['Reverent Silence'], bf: ['Forest'] }, ai2: { bf: ['Leyline of Punishment'] } });
    expect(can(s, 'Reverent Silence')).toBe(false);
  });
  it('Invigorate: one opponent, the one chosen', () => {
    const s = broke({ ai: { hand: ['Invigorate'], bf: ['Forest', 'Hill Giant'] }, player: { life: 12 } });
    const paid = cast(s, 'Invigorate', { targetCardId: idOf(s, 'Hill Giant'), additionalCostChoices: [1] });
    expect(SEATS.map(seat => paid[`${seat}Life`] - s[`${seat}Life`]).sort()).toEqual([0, 0, 0, 3]);
    expect(paid.aiLife).toBe(s.aiLife);
  });
});

describe('the condition is about the board or the turn', () => {
  const holds = (name, zones, over) => pitchAvailable(card(name), table(zones, over), 'ai');
  it('Mine Collapse only on your turn', () => {
    expect(holds('Mine Collapse', { ai: { bf: ['Mountain'] } })).toBe(true);
    expect(holds('Mine Collapse', { ai: { bf: ['Mountain'] } }, { activePlayer: 'player' })).toBe(false);
  });
  it('Massacre: an opponent controls a Plains and you control a Swamp', () => {
    const free = zones => canCastFree(card('Massacre'), table(zones), 'ai');
    expect(free({ ai: { bf: ['Swamp'] }, ai2: { bf: ['Plains'] } })).toBe(true);
    expect(free({ ai: { bf: ['Swamp', 'Plains'] } })).toBe(false);
    expect(free({ ai: { bf: ['Forest'] }, ai2: { bf: ['Plains'] } })).toBe(false);
  });
  it('the traps: attackers now, permanents that came this turn, life gained, spells cast', () => {
    const attackers = n => ({ player: { bf: Array.from({ length: n }, () => card('Hill Giant', 'player', { attacking: true, attackingPlayer: 'ai' })) } });
    expect([0, 1, 2].map(n => holds('Pitfall Trap', attackers(n)))).toEqual([false, true, false]);
    expect([2, 3, 4].map(n => holds('Lethargy Trap', attackers(n)))).toEqual([false, true, true]);
    const gained = seat => holds('Needlebite Trap', {}, { lifeGainedThisTurn: { [seat]: 3 } });
    expect([gained('player'), gained('ai')]).toEqual([true, false]);
  });
  it('Baloth Cage Trap and Whiplash Trap count what an opponent had enter', () => {
    const s = table({ player: { hand: ['Sol Ring', 'Hill Giant'] } }, { activePlayer: 'player', priorityPlayer: 'player' });
    const ring = settle(actAs(s, { type: 'CAST_SPELL', cardId: idOf(s, 'Sol Ring') }, 'player'));
    expect(pitchAvailable(card('Baloth Cage Trap'), s, 'ai')).toBe(false);
    expect(pitchAvailable(card('Baloth Cage Trap'), ring, 'ai')).toBe(true);
    expect(pitchAvailable(card('Baloth Cage Trap'), ring, 'player')).toBe(false);
    expect(pitchAvailable(card('Whiplash Trap'), ring, 'ai')).toBe(false);
  });
  it('Archive Trap: an opponent searched their library, and only this turn', () => {
    const s = table({ ai2: { hand: ['Rampant Growth'], lib: ['Shock', 'Forest', 'Opt'] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
    expect(pitchAvailable(card('Archive Trap'), s, 'ai')).toBe(false);
    const searched = settle(actAs(s, { type: 'CAST_SPELL', cardId: idOf(s, 'Rampant Growth') }, 'ai2'));
    expect(names(searched, 'ai2', 'Battlefield')).toEqual(['Forest']);
    expect(pitchAvailable(card('Archive Trap'), searched, 'ai')).toBe(true);
    expect(pitchAvailable(card('Archive Trap'), searched, 'ai2')).toBe(false);
  });
});

describe('a computer seat', () => {
  it('is offered it as a response', () => {
    const spell = card('Divination', 'player');
    const s = { ...broke({ ai: { hand: ['Daze'], bf: [card('Island', 'ai', { tapped: true })] } }), activePlayer: 'player', priorityPlayer: 'ai', stack: [{ instanceId: 'st1', card: spell, controller: 'player' }] };
    expect(respondableOptions(s, 'ai').spells.map(o => [o.card.name, !!o.pitched])).toEqual([['Daze', true]]);
  });
  const plays = s => generateDummyActions(viewFor(s, 'ai')).actions.filter(a => a.type === 'CAST_SPELL');
  it('takes it when it gives up less than it gets', () => {
    const s = broke({ ai: { hand: ['Salvage Titan'], bf: ['Ornithopter', 'Ornithopter', 'Sol Ring'].map(n => card(n, 'ai', { tapped: true })) } });
    expect(plays(s)).toMatchObject([{ cardId: idOf(s, 'Salvage Titan'), pitched: true }]);
  });
  it('and not when it would lose its lands or feed the table', () => {
    expect(plays(broke({ ai: { hand: ['Mogg Alarm'], bf: ['Mountain', 'Mountain'].map(n => card(n, 'ai', { tapped: true })) } }))).toEqual([]);
    expect(plays(broke({ ai: { hand: ['Skyshroud Cutter'], bf: [card('Forest', 'ai', { tapped: true })] } }))).toEqual([]);
  });
});
