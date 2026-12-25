// "Exile target card from a graveyard" with something behind it: the card is
// chosen as the ability is put on the stack (CR 603.3d), never a permanent, and
// what follows is asked of that card.
import { describe, it, expect } from 'vitest';
import { card, table, raise, move, cast, settle } from './hearing-cards';
import { announceZoneTargets, chooseZoneTriggerTarget } from '../zoneTargets';
import { applyMutations } from '../mutations';

const names = zone => zone.map(c => c.name).sort();
const done = state => settle(announceZoneTargets(state) || state);
/** The practice seat's trigger with one card in a person's graveyard and a creature beside it. */
const against = (source, dead, event) => done(event(table({ aiBattlefield: source ? [source] : [], playerBattlefield: [card('Hill Giant', 'player')], playerGraveyard: dead ? [card(dead, 'player')] : [] })));
const enters = it => s => move({ ...s, aiBattlefield: [], aiHand: [it] }, it.instanceId, 'battlefield');

describe('exile target card from a graveyard, and …', () => {
  it('Armored Scrapgorger: the card and an oil counter; with no card anywhere nothing leaves the battlefield', () => {
    const tapped = dead => { const it = card('Armored Scrapgorger'); return against(it, dead, s => applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: it.instanceId, tapped: true }], 'ai', { forceStackTriggers: true })); };
    const hit = tapped('Shock');
    expect([names(hit.playerExile), names(hit.playerBattlefield), hit.aiBattlefield[0].counters.oil]).toEqual([['Shock'], ['Hill Giant'], 1]);
    const none = tapped(null);
    expect([names(none.playerExile), names(none.playerBattlefield)]).toEqual([[], ['Hill Giant']]);
  });
  it('Klothys, God of Destiny: red or green mana for a land, else 2 life and 2 damage', () => {
    const main = dead => against(card('Klothys, God of Destiny'), dead, s => raise(s, 'firstMain', null));
    const land = main('Forest'), spell = main('Shock');
    expect([land.aiManaPool.R + land.aiManaPool.G, land.aiLife, land.playerLife]).toEqual([1, 40, 40]);
    expect([spell.aiManaPool.R + spell.aiManaPool.G, spell.aiLife, spell.playerLife]).toEqual([0, 42, 38]);
    expect(names(spell.playerBattlefield)).toEqual(['Hill Giant']);
  });
  it('Klothys, God of Destiny: a person chooses between the two colours', () => {
    const it = card('Klothys, God of Destiny', 'player'), forest = card('Forest', 'ai');
    const s = raise(table({ activePlayer: 'player', playerBattlefield: [it], aiGraveyard: [forest] }), 'firstMain', null, 'player');
    const asked = settle({ ...s, stack: s.stack.map(i => ({ ...i, targetCardId: forest.instanceId, awaitingZoneTarget: false })), pendingZoneTarget: null });
    expect(asked.requests[0].labels).toEqual(['Add 1×{R} (Red)', 'Add 1×{G} (Green)']);
  });
  it('Misfortune Teller: one answer for each kind of card', () => {
    const end = dead => { const s = against(null, dead, enters(card('Misfortune Teller'))); return [names(s.aiBattlefield).filter(n => n !== 'Misfortune Teller').length, s.aiLife]; };
    expect(['Memnite', 'Forest', 'Shock'].map(end)).toEqual([[1, 40], [1, 40], [0, 43]]);
  });
  it('Mastermind Plum: a Treasure for an artifact card, nothing for another', () => {
    const attack = dead => { const it = card('Mastermind Plum'); return names(against(it, dead, s => raise(s, 'attack', it, 'ai', { defender: 'player' })).aiBattlefield).length; };
    expect([attack('Darksteel Relic'), attack('Shock')]).toEqual([2, 1]);
  });
  it('Carrion Locust: the opponent whose creature card it was loses the life', () => {
    const s = dead => against(null, dead, enters(card('Carrion Locust')));
    expect([s('Hill Giant').playerLife, s('Shock').playerLife, s('Shock').playerExile.length]).toEqual([39, 40, 1]);
  });
  it('Graven Abomination: only a card of the player it attacks', () => {
    const it = card('Graven Abomination'), seats = { turnOrder: ['player', 'ai', 'ai2'], ai2Life: 40, ai2Battlefield: [], ai2Hand: [], ai2Library: [], ai2Exile: [] };
    const attack = (theirs, others) => done(raise(table({ ...seats, aiBattlefield: [it], playerGraveyard: theirs, ai2Graveyard: others }), 'attack', it, 'ai', { defender: 'player' }));
    const hit = attack([card('Shock', 'player')], [card('Hill Giant', 'ai2')]), none = attack([], [card('Hill Giant', 'ai2')]);
    expect([names(hit.playerExile), names(hit.ai2Graveyard), names(none.ai2Graveyard)]).toEqual([['Shock'], ['Hill Giant'], ['Hill Giant']]);
  });
  it('"you may exile target card": a person may leave the card where it is', () => {
    const it = card('Zombie Cannibal', 'player'), dead = card('Shock', 'ai');
    const s = announceZoneTargets(raise(table({ activePlayer: 'player', playerBattlefield: [it], aiGraveyard: [dead] }), 'combatDamageToPlayer', it, 'player', { defender: 'ai', amount: 2 }));
    const after = picked => names(settle(chooseZoneTriggerTarget(s, picked)).aiGraveyard);
    expect([after([]), after([dead.instanceId])]).toEqual([['Shock'], []]);
  });
  it('Cling to Dust and Shamble Back: a spell takes the card it was aimed at', () => {
    const spell = (name, dead) => { const it = card(dead, 'player'), s = settle(cast(table({ aiLibrary: [card('Memnite')], playerGraveyard: [it] }), card(name), 'ai', { targetCardId: it.instanceId }));
      return [names(s.playerExile), s.aiLife, s.aiHand.length, s.aiBattlefield.length]; };
    expect(spell('Cling to Dust', 'Hill Giant')).toEqual([['Hill Giant'], 43, 0, 0]);
    expect(spell('Cling to Dust', 'Forest')).toEqual([['Forest'], 40, 1, 0]);
    expect(spell('Shamble Back', 'Hill Giant')).toEqual([['Hill Giant'], 42, 0, 1]);
  });
});
