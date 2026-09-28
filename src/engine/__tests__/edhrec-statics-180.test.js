// EDHREC cluster 180 — statics the scan left unread: "Green spells you
// control can't be countered" (Allosaurus Shepherd), "Each spell costs {3}
// more to cast except during its controller's turn" (Defense Grid), Conqueror's
// Flail's turn lock while attached, "1 plus the number of card types among
// cards in your opponents' graveyards" (Nighthawk Scavenger) and Tarmogoyf's
// count, "Creatures of the chosen type have fear" (Cover of Darkness), "Each
// nonland permanent you control is all colors" (Leyline of the Guildpact) and
// Death Baron's two-subject lord. Every oracle string is real Scryfall text
// (fixtures/edhrec-statics-180.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-statics-180.json';
import { fourSeatState } from './deckd.fixture';
import { applyMutations } from '../mutations';
import { effectiveStats, computeStatics, costAdjustmentFor, castForbiddenBySource } from '../statics';
import { cardColors } from '../colors';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const item = (spell, side) => ({ instanceId: `stack_${spell.instanceId}`, card: spell, controller: side, countered: false });

describe('casting', () => {
  it('Allosaurus Shepherd: its controller\'s green spells can\'t be countered, the rest can', () => {
    const shepherd = card('Allosaurus Shepherd', 'player');
    const elves = item(card('Llanowar Elves', 'player'), 'player'), ring = item(card('Sol Ring', 'player'), 'player');
    const s = fourSeatState({ playerBattlefield: [shepherd], stack: [ring, elves] });
    const tried = applyMutations(s, [{ type: 'COUNTER_STACK_ITEM', stackItemId: elves.instanceId, filter: { any: true } }], 'ai', ctx);
    expect(tried.stack.some(i => i.instanceId === elves.instanceId)).toBe(true);
    const hit = applyMutations(s, [{ type: 'COUNTER_STACK_ITEM', stackItemId: ring.instanceId, filter: { any: true } }], 'ai', ctx);
    expect(hit.stack.some(i => i.instanceId === ring.instanceId)).toBe(false);
    const theirs = item(card('Llanowar Elves', 'ai'), 'ai');
    const other = applyMutations(fourSeatState({ playerBattlefield: [shepherd], stack: [theirs] }), [{ type: 'COUNTER_STACK_ITEM', stackItemId: theirs.instanceId, filter: { any: true } }], 'player', ctx);
    expect(other.stack.some(i => i.instanceId === theirs.instanceId)).toBe(false);
  });
  it('Defense Grid taxes a spell by {3} only off its controller\'s turn', () => {
    const grid = card('Defense Grid', 'ai');
    const s = fourSeatState({ aiBattlefield: [grid], activePlayer: 'ai2' });
    expect(costAdjustmentFor(card('Lightning Bolt', 'player'), s, 'player')).toBe(3);
    expect(costAdjustmentFor(card('Lightning Bolt', 'ai2'), s, 'ai2')).toBe(0);
    expect(costAdjustmentFor(card('Lightning Bolt', 'ai'), s, 'ai')).toBe(3);
  });
  it('Conqueror\'s Flail stops the opponents\' spells on its controller\'s turn, only while attached', () => {
    const bears = card('Grizzly Bears', 'ai2');
    const loose = card('Conqueror\'s Flail', 'ai2');
    const on = { ...loose, attachedTo: bears.instanceId };
    const bolt = card('Lightning Bolt', 'player');
    expect(castForbiddenBySource(fourSeatState({ ai2Battlefield: [bears, loose] }), 'player', bolt)).toBeFalsy();
    expect(castForbiddenBySource(fourSeatState({ ai2Battlefield: [bears, on] }), 'player', bolt)).toBeTruthy();
    expect(castForbiddenBySource(fourSeatState({ ai2Battlefield: [bears, on], activePlayer: 'ai' }), 'player', bolt)).toBeFalsy();
  });
});

describe('counts and grants', () => {
  it('Nighthawk Scavenger counts the card types in its opponents\' graveyards, plus one', () => {
    const hawk = card('Nighthawk Scavenger', 'player');
    const s = fourSeatState({ playerBattlefield: [hawk], aiGraveyard: [card('Lightning Bolt', 'ai'), card('Forest', 'ai')], ai2Graveyard: [card('Sol Ring', 'ai2'), card('Lightning Bolt', 'ai2')], playerGraveyard: [card('Grizzly Bears', 'player')] });
    expect(effectiveStats(s, hawk).power).toBe(4);
    expect(effectiveStats(fourSeatState({ playerBattlefield: [hawk] }), hawk).power).toBe(1);
  });
  it('Tarmogoyf counts card types in all graveyards', () => {
    const goyf = card('Tarmogoyf', 'player');
    const s = fourSeatState({ playerBattlefield: [goyf], aiGraveyard: [card('Lightning Bolt', 'ai')], playerGraveyard: [card('Grizzly Bears', 'player'), card('Forest', 'player')] });
    expect(effectiveStats(s, goyf)).toEqual(expect.objectContaining({ power: 3, toughness: 4 }));
  });
  it('Cover of Darkness gives the chosen type fear, on every side', () => {
    const cover = card('Cover of Darkness', 'player', { chosenType: 'Zombie' });
    const ghoul = card('Diregraf Ghoul', 'ai'), bears = card('Grizzly Bears', 'player');
    const st = computeStatics(fourSeatState({ playerBattlefield: [cover, bears], aiBattlefield: [ghoul] }));
    expect([hasKeywordWithStatics(ghoul, 'fear', st), hasKeywordWithStatics(bears, 'fear', st)]).toEqual([true, false]);
    const unchosen = computeStatics(fourSeatState({ playerBattlefield: [card('Cover of Darkness', 'player')], aiBattlefield: [ghoul] }));
    expect(hasKeywordWithStatics(ghoul, 'fear', unchosen)).toBe(false);
  });
  it('Leyline of the Guildpact makes its controller\'s nonland permanents every colour', () => {
    const leyline = card('Leyline of the Guildpact', 'player'), bears = card('Grizzly Bears', 'player'), forest = card('Forest', 'player'), theirs = card('Grizzly Bears', 'ai');
    const st = computeStatics(fourSeatState({ playerBattlefield: [leyline, bears, forest], aiBattlefield: [theirs] }));
    expect([...cardColors(bears, st)].sort()).toEqual(['black', 'blue', 'green', 'red', 'white']);
    expect(cardColors(forest, st).size).toBe(0);
    expect([...cardColors(theirs, st)]).toEqual(['green']);
  });
  it('Death Baron: Skeletons and other Zombies get +1/+1 and deathtouch, once each', () => {
    const baron = card('Death Baron', 'player'), skeleton = card('Drudge Skeletons', 'player'), ghoul = card('Diregraf Ghoul', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [baron, skeleton, ghoul, bears] });
    const st = computeStatics(s);
    expect([effectiveStats(s, skeleton).power, effectiveStats(s, ghoul).power, effectiveStats(s, bears).power, effectiveStats(s, baron).power]).toEqual([2, 3, 2, 2]);
    expect([hasKeywordWithStatics(skeleton, 'deathtouch', st), hasKeywordWithStatics(ghoul, 'deathtouch', st), hasKeywordWithStatics(baron, 'deathtouch', st)]).toEqual([true, true, false]);
  });
});
