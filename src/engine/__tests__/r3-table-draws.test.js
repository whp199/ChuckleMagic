// The computer seat's answer to a draw it may replace is given in the middle of
// the spell that draws: the spell goes on, and is put into the graveyard once
// (CR 608.2n), and every draw is one card or one dredge (CR 121.2, 702.52a).
import { describe, it, expect } from 'vitest';
import { card, cast, deck, human, names, resolveSpell, table } from './r3-table.fixture';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations } from '../mutations';
import { drawCards } from '../../services/gameEngine';
import { canRestorePendingRequests } from '../../services/captureEligibility';

const sorted = (s, seat, zone) => names(s, seat, zone).sort();
const size = (s, seat, zone) => names(s, seat, zone).length;

describe('a draw spell while a computer seat may dredge', () => {
  it('Divination with Golgari Grave-Troll in the graveyard: two cards, one Divination', () => {
    // A land in hand: the seat draws and does not dredge.
    const s = cast(table({ ai: { hand: ['Divination', 'Forest'], gy: ['Golgari Grave-Troll'], lib: deck(40) } }), 'Divination');
    expect(sorted(s, 'ai', 'gy')).toEqual(['Divination', 'Golgari Grave-Troll']);
    expect([size(s, 'ai', 'hand'), size(s, 'ai', 'lib')]).toEqual([3, 38]);
    expect(s.logHistory.filter(l => /"Divination" resolves and moves to/.test(l))).toHaveLength(1);
  });
  it('a dredge takes the place of one draw, the other draw is still made', () => {
    const s = cast(table({ ai: { hand: ['Divination'], gy: ['Stinkweed Imp'], lib: deck(40) } }), 'Divination');
    // Five cards milled for the first draw, then one card drawn (702.52a, 121.2).
    expect(size(s, 'ai', 'lib')).toBe(34);
    expect(size(s, 'ai', 'hand')).toBe(2);
    expect(names(s, 'ai', 'hand')).toContain('Stinkweed Imp');
    expect(names(s, 'ai', 'gy').filter(n => n === 'Divination')).toHaveLength(1);
    expect(size(s, 'ai', 'gy')).toBe(6);
  });
  it('Wheel of Fortune: every seat draws seven, whoever may dredge', () => {
    const s = cast(table({
      ai: { hand: ['Wheel of Fortune', 'Forest'], gy: ['Golgari Grave-Troll'], lib: deck(40) },
      ai2: { hand: ['Hill Giant'], gy: ['Stinkweed Imp'], lib: deck(40) },
      ai3: { lib: deck(40) }, player: { hand: ['Shock', 'Shock'], lib: deck(40) }
    }), 'Wheel of Fortune');
    ['ai', 'ai2', 'ai3', 'player'].forEach(seat => expect([seat, size(s, seat, 'hand')]).toEqual([seat, 7]));
    expect(names(s, 'ai', 'gy').filter(n => n === 'Wheel of Fortune')).toHaveLength(1);
    // What left a library is in the hand, or was milled by the dredge.
    ['ai', 'ai2'].forEach(seat => expect(size(s, seat, 'lib') + size(s, seat, 'hand') + size(s, seat, 'gy')).toBe({ ai: 43, ai2: 42 }[seat]));
  });
  it('another seat that draws from the same spell may dredge too: Words of Wisdom', () => {
    const s = cast(table({ ai: { hand: ['Words of Wisdom'], lib: deck(40) }, ai2: { gy: ['Stinkweed Imp'], lib: deck(40) }, ai3: { lib: deck(40) }, player: { lib: deck(40) } }), 'Words of Wisdom');
    expect(names(s, 'ai', 'gy')).toEqual(['Words of Wisdom']);
    expect([size(s, 'ai', 'hand'), size(s, 'ai2', 'hand'), size(s, 'ai3', 'hand'), size(s, 'player', 'hand')]).toEqual([2, 1, 1, 1]);
    expect(names(s, 'ai2', 'hand')).toEqual(['Stinkweed Imp']);
    expect(size(s, 'ai2', 'lib')).toBe(35);
  });
  it('an empty library replaced by Out of the Tombs files the spell once too', () => {
    const s = cast(table({ ai: { hand: ['Divination'], bf: ['Out of the Tombs'], gy: ['Hill Giant', 'Grizzly Bears'], lib: [] } }), 'Divination');
    expect(names(s, 'ai', 'gy')).toEqual(['Divination']);
    expect(names(s, 'ai', 'bf').sort()).toEqual(['Grizzly Bears', 'Hill Giant', 'Out of the Tombs']);
  });
  it('a person is still asked in the middle of the spell, and the spell is filed once after the answers', () => {
    let s = human(table({ player: { hand: ['Divination'], gy: ['Stinkweed Imp'], lib: deck(20) } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    s = resolveSpell(s, 'Divination', {}, 'player');
    expect(s.pendingResolutionChoice.resumeKey).toBe('dredgeDraw');
    expect(names(s, 'player', 'gy')).toEqual(['Stinkweed Imp']);
    s = answerResolutionChoice(s, 1, {}); // draws; asked again for the second draw
    expect(s.pendingResolutionChoice.resumeKey).toBe('dredgeDraw');
    s = answerResolutionChoice(s, 0, {});
    expect(s.pendingResolutionChoice).toBeFalsy();
    expect([size(s, 'player', 'hand'), size(s, 'player', 'lib')]).toEqual([2, 14]);
    expect(names(s, 'player', 'gy').filter(n => n === 'Divination')).toHaveLength(1);
  });
});

describe('draws that Notion Thief takes', () => {
  it('its controller dredges one of them: the other draws are still owed (CR 121.2)', () => {
    const s = cast(table({ ai: { hand: ['Divination'], lib: deck(40) }, ai2: { bf: ['Notion Thief'], gy: ['Stinkweed Imp'], lib: deck(40) } }), 'Divination');
    expect([size(s, 'ai', 'hand'), size(s, 'ai', 'lib')]).toEqual([0, 40]);
    // One draw dredged (five cards milled), one card drawn.
    expect([size(s, 'ai2', 'hand'), size(s, 'ai2', 'lib')]).toEqual([2, 34]);
    expect(names(s, 'ai', 'gy')).toEqual(['Divination']);
  });
  it('a person with the Thief is asked for each, in a state that can be saved', () => {
    const s = human(table({ ai: { hand: ['Divination'], lib: deck(20) }, player: { bf: ['Notion Thief'], gy: ['Stinkweed Imp'], lib: deck(20) } }), 'player');
    const first = cast(s, 'Divination');
    expect(first.pendingResolutionChoice).toMatchObject({ resumeKey: 'dredgeDraw', controller: 'player' });
    expect(canRestorePendingRequests(first)).toBe(true);
    const second = answerResolutionChoice(first, 1, {});
    expect(second.pendingResolutionChoice).toMatchObject({ resumeKey: 'dredgeDraw', controller: 'player' });
    const end = answerResolutionChoice(second, 1, {});
    expect(end.pendingResolutionChoice).toBeFalsy();
    expect([size(end, 'player', 'hand'), size(end, 'player', 'lib'), size(end, 'ai', 'hand')]).toEqual([2, 18, 0]);
    expect(names(end, 'ai', 'gy')).toEqual(['Divination']);
  });
  it('the draw a Thief makes is not taken by a second one, dredge offered or not', () => {
    const s = table({ ai: { lib: deck(20) }, ai2: { bf: ['Notion Thief'], hand: ['Forest'], gy: ['Stinkweed Imp'], lib: deck(20) }, ai3: { bf: ['Notion Thief'], lib: deck(20) } });
    const next = applyMutations(s, [{ type: 'DRAW_CARDS', controller: 'ai', amount: 1 }], 'ai', {});
    expect([size(next, 'ai', 'hand'), size(next, 'ai2', 'hand'), size(next, 'ai3', 'hand')]).toEqual([0, 2, 0]);
  });
  it('a draw nobody takes asks the drawer alone', () => {
    const parked = drawCards(table({ ai2: { gy: ['Stinkweed Imp'], lib: deck(20) } }), 'ai2', 3);
    expect(parked.pendingResolutionChoice.payload).toMatchObject({ remainingDraws: 2, continuations: [] });
  });
});

describe('a spell that has no target left', () => {
  it.each(['Orcish Medicine', 'Shelter'])('%s goes to the graveyard and not out of the game (CR 608.2b)', (name) => {
    const s = resolveSpell(table({ ai: { hand: [name], bf: ['Grizzly Bears'] } }), name, { targetCardId: null });
    expect(names(s, 'ai', 'gy')).toEqual([name]);
    expect(s.stack).toEqual([]);
  });
  it('and does its work while the target is there', () => {
    const bear = card('Grizzly Bears'), s = resolveSpell(table({ ai: { hand: ['Shelter'], bf: [bear], lib: deck(5) } }), 'Shelter', { targetCardId: bear.instanceId });
    expect(names(s, 'ai', 'gy')).toEqual(['Shelter']);
    expect(size(s, 'ai', 'hand')).toBe(1);
  });
});
