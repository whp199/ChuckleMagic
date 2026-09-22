// EDHREC cluster 127 — instead of the graveyard.
//
// "If Blightsteel Colossus would be put into a graveyard from anywhere, reveal
// Blightsteel Colossus and shuffle it into its owner's library instead."
// (Darksteel Colossus, Nexus of Fate); "If a card or token would be put into a
// graveyard from anywhere, exile it instead." (Rest in Peace); "If a card
// would be put into an opponent's graveyard from anywhere, exile it instead."
// (Leyline of the Void) and "… instead exile it with a void counter on it."
// with its "{T}, Sacrifice this creature: Choose an exiled card an opponent
// owns with a void counter on it. You may play it this turn without paying its
// mana cost." (Dauthi Voidwalker); "If a card you didn't control would be put
// into an opponent's graveyard from anywhere, exile it instead." (Valgavoth);
// "If a creature an opponent controls would die, exile it instead." (Liesa,
// Gisa) and "If a nontoken creature an opponent controls would die, instead
// exile it and you gain 2 life." (The Darkness Crystal); and the self-arrival
// triggers "When Kozilek is put into a graveyard from anywhere, its owner
// shuffles their graveyard into their library." (Ulamog, the Infinite Gyre)
// and "When Vigor is put into a graveyard from anywhere, shuffle it into its
// owner's library." (Worldspine Wurm). Every oracle string in the fixture is
// real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-instead-of-graveyard.json';
import { fourSeatState, human, perm } from './deckd.fixture';
import { applyMutations } from '../mutations';
import { compileAbilities, decisionServedActivated, soleVoidPlay } from '../abilities';
import { hasReplacementEffect } from '../replacements';
import { selfShuffleLine, exileInsteadLine, diesExileLine, selfArrivalLine } from '../graveyardReplacementShape';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { triggerReachable } from '../events';
import { castableFromExile } from '../abilities';

let seq = 0;
const card = (name, owner = 'player', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const lib = (owner, n = 3) => Array.from({ length: n }, () => card('Island', owner));
const names = (zone) => (zone || []).map(c => c.name);
const destroy = (s, c, controller) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }], controller);
const sacrifice = (s, c, controller) => applyMutations(s, [{ type: 'SACRIFICE_ALL', filter: { cardIds: [c.instanceId] } }], controller);
const top = (s) => s.stack.at(-1);

describe('the lines', () => {
  it('reads each replacement, claims it, and compiles the triggers and the void play', () => {
    const blight = card('Blightsteel Colossus');
    expect(selfShuffleLine(blight.rulesText.split('\n')[1], blight)).toBe(true);
    expect(selfShuffleLine(blight.rulesText.split('\n')[1], card('Nexus of Fate'))).toBe(false);
    expect(exileInsteadLine("If a card or token would be put into a graveyard from anywhere, exile it instead.")).toMatchObject({ scope: 'any', tokens: true });
    expect(exileInsteadLine("If a card would be put into an opponent's graveyard from anywhere, instead exile it with a void counter on it.")).toMatchObject({ scope: 'opponents', counter: 'void' });
    expect(exileInsteadLine("If a card you didn't control would be put into an opponent's graveyard from anywhere, exile it instead.")).toMatchObject({ scope: 'opponents', notControlled: true });
    expect(diesExileLine('If a nontoken creature an opponent controls would die, instead exile it and you gain 2 life.')).toEqual({ nontoken: true, gain: 2 });
    for (const name of ['Blightsteel Colossus', 'Darksteel Colossus', 'Nexus of Fate', 'Rest in Peace', 'Leyline of the Void', 'Dauthi Voidwalker', 'Valgavoth, Terror Eater', 'The Darkness Crystal', 'Liesa, Forgotten Archangel', 'Gisa, Glorious Resurrector']) {
      const c = card(name);
      const line = c.rulesText.split('\n').find(l => /graveyard from anywhere|would die/.test(l) && !/^When /.test(l));
      expect(hasReplacementEffect({ ...c, rulesText: line }), name).toBe(true);
    }
    const kozilek = card('Kozilek, Butcher of Truth');
    expect(selfArrivalLine(kozilek.rulesText.split('\n')[2], kozilek)).toEqual({ effect: 'graveyard' });
    const koz = compileAbilities(kozilek).find(a => a.selfGraveyardArrival);
    expect(koz).toMatchObject({ kind: 'triggered', selfGraveyardArrival: 'graveyard' });
    expect(triggerReachable(kozilek, koz)).toBe(true);
    expect(compileAbilities(card('Vigor')).find(a => a.selfGraveyardArrival)?.selfGraveyardArrival).toBe('self');
    const voidPlay = compileAbilities(card('Dauthi Voidwalker')).find(a => a.kind === 'activated');
    expect(soleVoidPlay(voidPlay)).toMatchObject({ kind: 'voidPlay', counter: 'void' });
    expect(decisionServedActivated(voidPlay)).toBe(true);
  });
});

describe('a card that shuffles itself away', () => {
  it('Blightsteel Colossus sacrificed, and Nexus of Fate discarded, go to their owner\'s library', () => {
    const blight = card('Blightsteel Colossus', 'ai');
    let s = fourSeatState({ aiBattlefield: [blight], aiLibrary: lib('ai') });
    s = sacrifice(s, blight, 'ai');
    expect(names(s.aiGraveyard)).not.toContain('Blightsteel Colossus');
    expect(names(s.aiLibrary)).toContain('Blightsteel Colossus');
    expect(s.aiLibrary).toHaveLength(4);
    expect(s.logHistory.some(l => /reveals "Blightsteel Colossus" and shuffles it into their library instead/.test(l))).toBe(true);
    const nexus = card('Nexus of Fate', 'ai2');
    s = applyMutations(fourSeatState({ ai2Hand: [nexus], ai2Library: lib('ai2') }), [{ type: 'DISCARD_SELECTED', subjects: [{ controller: 'ai2', cardIds: [nexus.instanceId] }] }], 'ai2');
    expect(names(s.ai2Graveyard)).toEqual([]);
    expect(names(s.ai2Library)).toContain('Nexus of Fate');
  });
});

describe('exile instead', () => {
  it('Rest in Peace: a milled card and a destroyed creature are exiled, and nothing dies', () => {
    const rip = card('Rest in Peace', 'player');
    const bear = card('Grizzly Bears', 'ai');
    let s = fourSeatState({ playerBattlefield: [rip], aiBattlefield: [bear], aiLibrary: lib('ai', 2) });
    s = applyMutations(s, [{ type: 'MILL', controller: 'ai', amount: 2 }], 'ai');
    expect(s.aiGraveyard).toEqual([]);
    expect(names(s.aiExile)).toEqual(['Island', 'Island']);
    s = destroy(s, bear, 'ai');
    expect(s.aiGraveyard).toEqual([]);
    expect(names(s.aiExile)).toContain('Grizzly Bears');
    expect(s.logHistory.some(l => /"Grizzly Bears" is exiled instead of dying/.test(l))).toBe(true);
  });
  it('Leyline of the Void exiles an opponent\'s discard and leaves its controller\'s own', () => {
    const leyline = card('Leyline of the Void', 'player');
    const theirs = card('Lightning Bolt', 'ai3'), mine = card('Lightning Bolt', 'player');
    const s = applyMutations(fourSeatState({ playerBattlefield: [leyline], ai3Hand: [theirs], playerHand: [mine] }),
      [{ type: 'DISCARD_SELECTED', subjects: [{ controller: 'ai3', cardIds: [theirs.instanceId] }, { controller: 'player', cardIds: [mine.instanceId] }] }], 'player');
    expect(names(s.ai3Exile)).toEqual(['Lightning Bolt']);
    expect(names(s.playerGraveyard)).toEqual(['Lightning Bolt']);
  });
  it('Dauthi Voidwalker exiles an opponent\'s dying creature with a void counter; its own card still reaches the graveyard', () => {
    const dauthi = card('Dauthi Voidwalker', 'player');
    const dragon = card('Shivan Dragon', 'ai'), elves = card('Llanowar Elves', 'player');
    let s = fourSeatState({ playerBattlefield: [dauthi, elves], aiBattlefield: [dragon] });
    s = destroy(s, dragon, 'ai');
    expect(s.aiExile.find(c => c.name === 'Shivan Dragon')?.counters).toEqual({ void: 1 });
    s = destroy(s, elves, 'player');
    expect(names(s.playerGraveyard)).toEqual(['Llanowar Elves']);
  });
  it('Valgavoth does not exile a card its own controller controlled', () => {
    const valgavoth = card('Valgavoth, Terror Eater', 'player');
    const stolen = card('Grizzly Bears', 'ai2'), theirs = card('Shivan Dragon', 'ai2');
    let s = fourSeatState({ playerBattlefield: [valgavoth, stolen], ai2Battlefield: [theirs] });
    s = destroy(s, stolen, 'player');
    expect(names(s.ai2Graveyard)).toEqual(['Grizzly Bears']);
    s = destroy(s, theirs, 'ai2');
    expect(s.ai2Exile.find(c => c.name === 'Shivan Dragon')).toMatchObject({ exiledWith: valgavoth.instanceId });
  });
});

describe('a creature an opponent controls would die', () => {
  it('Liesa exiles it, and a death by lethal damage is replaced the same way', () => {
    const liesa = card('Liesa, Forgotten Archangel', 'player');
    const bear = card('Grizzly Bears', 'ai'), mine = card('Llanowar Elves', 'player');
    let s = fourSeatState({ playerBattlefield: [liesa, mine], aiBattlefield: [bear] });
    s = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: bear.instanceId, amount: 3 }], 'player');
    expect(names(s.aiExile)).toEqual(['Grizzly Bears']);
    expect(s.aiGraveyard).toEqual([]);
    s = destroy(s, mine, 'player');
    expect(names(s.playerGraveyard)).toEqual(['Llanowar Elves']);
  });
  it('The Darkness Crystal gains its controller 2 life for each, and a token dies as usual', () => {
    const crystal = card('The Darkness Crystal', 'player');
    const bear = card('Grizzly Bears', 'ai');
    const token = perm('ai', 'tok', 'Soldier', 'Token Creature — Soldier', { isToken: true, power: '1', toughness: '1' });
    let s = fourSeatState({ playerBattlefield: [crystal], aiBattlefield: [bear, token] });
    s = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'ai' } }], 'player');
    expect(names(s.aiExile)).toEqual(['Grizzly Bears']);
    expect(s.aiExile[0].exiledWith).toBe(crystal.instanceId);
    expect(s.playerLife).toBe(42);
    expect(s.logHistory.some(l => /"The Darkness Crystal": PLAYER gains 2 life/.test(l))).toBe(true);
  });
});

describe('the self-arrival triggers', () => {
  it('Kozilek put into a graveyard: its owner shuffles their graveyard into their library', () => {
    const kozilek = card('Kozilek, Butcher of Truth', 'ai');
    const bolt = card('Lightning Bolt', 'ai');
    let s = fourSeatState({ aiBattlefield: [kozilek], aiGraveyard: [bolt], aiLibrary: lib('ai', 2) });
    s = destroy(s, kozilek, 'ai');
    const trigger = s.stack.find(i => i.card?.ability?.selfGraveyardArrival);
    expect(trigger).toMatchObject({ controller: 'ai' });
    s = resolveScriptedItem(s, trigger).state;
    expect(s.aiGraveyard).toEqual([]);
    expect(names(s.aiLibrary).sort()).toEqual(['Island', 'Island', 'Kozilek, Butcher of Truth', 'Lightning Bolt']);
  });
  it('Vigor discarded shuffles itself in; gone from the graveyard first, nothing is shuffled', () => {
    const vigor = card('Vigor', 'ai2');
    let s = applyMutations(fourSeatState({ ai2Hand: [vigor], ai2Library: lib('ai2', 1) }), [{ type: 'DISCARD_SELECTED', subjects: [{ controller: 'ai2', cardIds: [vigor.instanceId] }] }], 'ai2');
    const trigger = top(s);
    expect(trigger.card.ability.selfGraveyardArrival).toBe('self');
    const moved = resolveScriptedItem(s, trigger).state;
    expect(names(moved.ai2Library).sort()).toEqual(['Island', 'Vigor']);
    const gone = { ...s, ai2Graveyard: [], ai2Exile: [vigor] };
    const after = resolveScriptedItem(gone, trigger).state;
    expect(names(after.ai2Exile)).toEqual(['Vigor']);
    expect(after.logHistory.some(l => /no longer in AI2's graveyard/.test(l))).toBe(true);
  });
  it('under Rest in Peace Kozilek is exiled and its trigger never happens', () => {
    const rip = card('Rest in Peace', 'player');
    const kozilek = card('Kozilek, Butcher of Truth', 'ai');
    const s = destroy(fourSeatState({ playerBattlefield: [rip], aiBattlefield: [kozilek] }), kozilek, 'ai');
    expect(names(s.aiExile)).toEqual(['Kozilek, Butcher of Truth']);
    expect(s.stack.some(i => i.card?.ability?.selfGraveyardArrival)).toBe(false);
  });
});

describe('Dauthi Voidwalker\'s void play', () => {
  const setup = (seat = 'player') => {
    const dauthi = card('Dauthi Voidwalker', seat);
    const dragon = card('Shivan Dragon', 'ai', { counters: { void: 1 } });
    const bolt = card('Lightning Bolt', 'ai3', { counters: { void: 1 } });
    const plain = card('Divination', 'ai3');
    const ability = compileAbilities(dauthi).find(a => a.kind === 'activated');
    const item = { instanceId: 'stack_void', controller: seat, card: { instanceId: 'ab_void', name: 'Dauthi Voidwalker Ability', isAbility: true, originalCard: dauthi, ability } };
    return { dragon, bolt, plain, item };
  };
  it('an engine seat takes the most expensive card, free to play this turn', () => {
    const { dragon, bolt, plain, item } = setup('ai2');
    const s0 = fourSeatState({ activePlayer: 'ai2', aiExile: [dragon], ai3Exile: [bolt, plain], stack: [item] });
    const s = resolveScriptedItem(s0, item).state;
    const granted = s.aiExile.find(c => c.name === 'Shivan Dragon');
    expect(granted.castPermission).toMatchObject({ by: 'ai2', free: true, includeLands: true });
    expect(castableFromExile(granted, s, 'ai2')).toBe(true);
    expect(s.ai3Exile.every(c => !c.castPermission)).toBe(true);
  });
  it('the human chooses among the cards with a void counter only', () => {
    const { dragon, bolt, plain, item } = setup('player');
    const s0 = human(fourSeatState({ activePlayer: 'player', aiExile: [dragon], ai3Exile: [bolt, plain], stack: [item] }), 'player');
    const s = resolveScriptedItem(s0, item).state;
    const req = s.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', min: 1, max: 1, resumeKey: 'voidPlay' });
    expect(req.cards.map(c => c.name).sort()).toEqual(['Lightning Bolt', 'Shivan Dragon']);
    const answered = answerResolutionChoice(s, [bolt.instanceId]);
    expect(answered.ai3Exile.find(c => c.name === 'Lightning Bolt').castPermission).toMatchObject({ by: 'player', free: true });
  });
});
