// EDHREC cluster 166 — attack-declaration triggers: the qualified
// declarations ("attack with two or more creatures", "one or more Dragons you
// control attack", "creatures you control with power 4 or greater", "this
// creature and/or your commander", "another player attacks", "an opponent
// attacks"), Mangara's and Firemane Commando's count of attackers at you,
// Akiri's equipped attacker, and the effects that read the declaration: The
// Ur-Dragon's "draw that many", The Earth King's "up to that many basic land
// cards", Ainok Strike Leader's Goblins attacking each opponent and Duelist's
// Heritage's "you may have target attacking creature gain double strike".
// Every oracle string is real Scryfall text (fixtures/edhrec-attacks-166.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attacks-166.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...extra });
const atDeclare = (side, over = {}) => fourSeatState({ activePlayer: side, priorityPlayer: side, currentPhase: 'declareAttackers', ...over });
const attack = (s, side, entries) => { const r = declareAttackers(s, side, entries); expect(r.refused).toEqual([]); return r.state; };
const triggersOf = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, { tokensData: {} }); expect(r.handled).toBe(true); return r; };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));

describe('the readers', () => {
  it('read the conditions and the effects', () => {
    expect(trig(card('Mangara, the Diplomat', 'player'), /attacks/).interveningIf).toEqual({ kind: 'attackersAtYou', min: 2 });
    expect(trig(card('Firemane Commando', 'player'), /another player/)).toMatchObject({ interveningIf: { kind: 'attackersAtYou', max: 0 },
      effects: [expect.objectContaining({ kind: 'draw', who: 'subjectController' })] });
    expect(trig(card('The Earth King', 'player'), /attack/).effects).toEqual([expect.objectContaining({ kind: 'search', amount: 'thatMany', tapped: true })]);
    expect(trig(card('The Ur-Dragon', 'player')).effects.map(e => e.kind)).toEqual(['draw', 'putFromHand']);
    expect(trig(card('Duelist\'s Heritage', 'player')).effects).toEqual([expect.objectContaining({ kind: 'targetGrant', keywords: ['double strike'], optional: true })]);
    expect(trig(card('Ainok Strike Leader', 'player')).effects).toEqual([expect.objectContaining({ kind: 'token', perOpponent: true, attacking: true })]);
  });
});

describe('the qualified declarations', () => {
  it('Firemane Commando: two or more of yours draws; one does not', () => {
    const commando = card('Firemane Commando', 'player'), a = card('Grizzly Bears', 'player'), b = card('Grizzly Bears', 'player');
    const s = atDeclare('player', { playerBattlefield: [commando, a, b] });
    expect(triggersOf(attack(s, 'player', [{ cardId: a.instanceId, defender: 'ai' }]), 'Firemane Commando')).toHaveLength(0);
    const two = attack(s, 'player', [{ cardId: a.instanceId, defender: 'ai' }, { cardId: b.instanceId, defender: 'ai2' }]);
    expect(triggersOf(two, 'Firemane Commando')).toHaveLength(1);
  });
  it('Firemane Commando: another player\'s two attackers draw them a card only if none attacked you', () => {
    const commando = card('Firemane Commando', 'player'), a = card('Grizzly Bears', 'ai'), b = card('Grizzly Bears', 'ai');
    const s = atDeclare('ai', { playerBattlefield: [commando], aiBattlefield: [a, b], aiLibrary: [card('Forest', 'ai')] });
    const elsewhere = attack(s, 'ai', [{ cardId: a.instanceId, defender: 'ai2' }, { cardId: b.instanceId, defender: 'ai3' }]);
    const item = triggersOf(elsewhere, 'Firemane Commando')[0];
    expect(item).toBeTruthy();
    const hand = elsewhere.aiHand.length;
    expect(resolve(elsewhere, item).state.aiHand.length).toBe(hand + 1);
    const atMe = attack(s, 'ai', [{ cardId: a.instanceId, defender: 'player' }, { cardId: b.instanceId, defender: 'ai3' }]);
    expect(triggersOf(atMe, 'Firemane Commando')).toHaveLength(0);
  });
  it('Mangara: two or more attacking you draws; one at you and one elsewhere does not', () => {
    const mangara = card('Mangara, the Diplomat', 'player'), a = card('Grizzly Bears', 'ai'), b = card('Grizzly Bears', 'ai');
    const s = atDeclare('ai', { playerBattlefield: [mangara], aiBattlefield: [a, b], playerLibrary: [card('Forest', 'player')] });
    expect(triggersOf(attack(s, 'ai', [{ cardId: a.instanceId, defender: 'player' }, { cardId: b.instanceId, defender: 'ai2' }]), 'Mangara, the Diplomat')).toHaveLength(0);
    const both = attack(s, 'ai', [{ cardId: a.instanceId, defender: 'player' }, { cardId: b.instanceId, defender: 'player' }]);
    const item = triggersOf(both, 'Mangara, the Diplomat')[0];
    expect(item).toBeTruthy();
    expect(resolve(both, item).state.playerHand.length).toBe(both.playerHand.length + 1);
  });
  it('Akiri draws when an equipped creature attacks a player, not an unequipped one', () => {
    const akiri = card('Akiri, Fearless Voyager', 'player'), bears = card('Grizzly Bears', 'player');
    const splitter = card('Bonesplitter', 'player', { attachedTo: bears.instanceId });
    const bare = atDeclare('player', { playerBattlefield: [akiri, bears] });
    expect(triggersOf(attack(bare, 'player', [{ cardId: bears.instanceId, defender: 'ai' }]), 'Akiri, Fearless Voyager')).toHaveLength(0);
    const equipped = atDeclare('player', { playerBattlefield: [akiri, bears, splitter] });
    expect(triggersOf(attack(equipped, 'player', [{ cardId: bears.instanceId, defender: 'ai' }]), 'Akiri, Fearless Voyager')).toHaveLength(1);
  });
});

describe('the declaration\'s count', () => {
  it('The Ur-Dragon draws one card per attacking Dragon, and an engine seat may put a permanent from hand', () => {
    const ur = card('The Ur-Dragon', 'ai'), shivan = card('Shivan Dragon', 'ai'), bears = card('Grizzly Bears', 'ai');
    const lib = [card('Forest', 'ai'), card('Sol Ring', 'ai'), card('Forest', 'ai')];
    const s = atDeclare('ai', { aiBattlefield: [ur, shivan, bears], aiLibrary: lib, aiHand: [] });
    const declared = attack(s, 'ai', [{ cardId: ur.instanceId, defender: 'player' }, { cardId: shivan.instanceId, defender: 'player' }, { cardId: bears.instanceId, defender: 'player' }]);
    const item = triggersOf(declared, 'The Ur-Dragon')[0];
    expect(item).toBeTruthy();
    const done = resolve(declared, item).state;
    // Two Dragons attacked: two cards drawn, one permanent put onto the battlefield.
    expect(done.aiLibrary).toHaveLength(1);
    expect(done.aiHand.length + done.aiBattlefield.length - 3).toBe(2);
    expect(done.aiBattlefield.length).toBe(4);
  });
  it('The Earth King searches for up to one basic land per power-4 attacker', () => {
    const king = card('The Earth King', 'ai'), wurm = card('Craw Wurm', 'ai'), angel = card('Serra Angel', 'ai'), bears = card('Grizzly Bears', 'ai');
    const lib = () => [card('Forest', 'ai'), card('Forest', 'ai'), card('Forest', 'ai')];
    const s = atDeclare('ai', { aiBattlefield: [king, wurm, angel, bears], aiLibrary: lib() });
    // Craw Wurm (6) and Serra Angel (4) qualify; Grizzly Bears (2) does not.
    const declared = attack(s, 'ai', [{ cardId: wurm.instanceId, defender: 'player' }, { cardId: angel.instanceId, defender: 'player' }, { cardId: bears.instanceId, defender: 'player' }]);
    const item = triggersOf(declared, 'The Earth King')[0];
    expect(item).toBeTruthy();
    const forests = resolve(declared, item).state.aiBattlefield.filter(c => c.name === 'Forest');
    expect(forests).toHaveLength(2);
    expect(forests.every(f => f.tapped)).toBe(true);
    const one = attack(s, 'ai', [{ cardId: wurm.instanceId, defender: 'player' }, { cardId: bears.instanceId, defender: 'player' }]);
    expect(resolve(one, triggersOf(one, 'The Earth King')[0]).state.aiBattlefield.filter(c => c.name === 'Forest')).toHaveLength(1);
    expect(triggersOf(attack(s, 'ai', [{ cardId: bears.instanceId, defender: 'player' }]), 'The Earth King')).toHaveLength(0);
  });
});

describe('the attack payoffs', () => {
  it('Ainok Strike Leader: with itself or the commander, a Goblin attacking each opponent', () => {
    const ainok = card('Ainok Strike Leader', 'ai'), bears = card('Grizzly Bears', 'ai'), commander = card('Serra Angel', 'ai', { isCommander: true });
    const s = atDeclare('ai', { aiBattlefield: [ainok, bears, commander] });
    expect(triggersOf(attack(s, 'ai', [{ cardId: bears.instanceId, defender: 'player' }]), 'Ainok Strike Leader')).toHaveLength(0);
    const withCommander = attack(s, 'ai', [{ cardId: commander.instanceId, defender: 'player' }]);
    const item = triggersOf(withCommander, 'Ainok Strike Leader')[0];
    expect(item).toBeTruthy();
    const goblins = resolve(withCommander, item).state.aiBattlefield.filter(c => /Goblin/.test(c.name));
    expect(goblins).toHaveLength(3);
    expect(new Set(goblins.map(g => g.attackingPlayer))).toEqual(new Set(['player', 'ai2', 'ai3']));
  });
  it('Anim Pakal: a non-Gnome attack puts a counter, then one attacking Gnome per counter; Gnomes alone do not trigger it', () => {
    const pakal = card('Anim Pakal, Thousandth Moon', 'ai', { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', 'ai');
    const s = atDeclare('ai', { aiBattlefield: [pakal, bears] });
    const declared = attack(s, 'ai', [{ cardId: bears.instanceId, defender: 'ai2' }]);
    const item = triggersOf(declared, 'Anim Pakal, Thousandth Moon')[0];
    expect(item).toBeTruthy();
    const done = resolve(declared, item).state;
    expect(done.aiBattlefield.find(c => c.instanceId === pakal.instanceId).counters['+1/+1']).toBe(2);
    const gnomes = done.aiBattlefield.filter(c => /Gnome/.test(c.name) && c.isToken);
    expect(gnomes).toHaveLength(2);
    expect(gnomes.every(g => g.attacking && g.tapped && g.attackingPlayer === 'ai2')).toBe(true);
    const gnome = { ...gnomes[0], attacking: false, tapped: false, summoningSickness: false };
    const gnomeOnly = attack(atDeclare('ai', { aiBattlefield: [pakal, gnome] }), 'ai', [{ cardId: gnome.instanceId, defender: 'ai2' }]);
    expect(triggersOf(gnomeOnly, 'Anim Pakal, Thousandth Moon')).toHaveLength(0);
  });
  it('Duelist\'s Heritage fires on any seat\'s attack and aims at an attacking creature', () => {
    const heritage = card('Duelist\'s Heritage', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = atDeclare('ai', { playerBattlefield: [heritage], aiBattlefield: [bears] });
    const declared = attack(s, 'ai', [{ cardId: bears.instanceId, defender: 'ai2' }]);
    expect(triggersOf(declared, 'Duelist\'s Heritage')).toHaveLength(1);
  });
});
