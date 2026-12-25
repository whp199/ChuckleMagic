// "If X is 10 or more, …" asks for the X the spell was cast for (CR 107.3),
// and a mode aimed at any number of opponents does its work for each of them
// (CR 601.2c, 700.2, 101.4).
import { describe, it, expect } from 'vitest';
import { act, card, table, cast, allowed, human, names, resolveSpell } from './play-table.fixture';
import { answerResolutionChoice } from '../resolutionChoices';
import { compileAbilities } from '../abilities';
import { isUnreadSpell } from '../unreadEffects';

const lib = n => Array.from({ length: n }, () => 'Forest');

describe('what a large X adds or replaces', () => {
  const finale = xValue => cast(table({ ai: { hand: ['Finale of Revelation'], gy: ['Grizzly Bears'], lib: lib(12), bf: [card('Forest', 'ai', { tapped: true }), card('Forest', 'ai', { tapped: true })] } }), 'Finale of Revelation', { xValue });
  it('Finale of Revelation only draws below ten', () => {
    const s = finale(3);
    expect([s.aiHand.length, names(s, 'ai', 'Graveyard'), names(s, 'ai', 'Exile'), s.aiLibrary.length]).toEqual([3, ['Grizzly Bears'], ['Finale of Revelation'], 9]);
    expect([s.aiBattlefield.filter(c => c.tapped).length, !!s.noMaxHandSize?.ai]).toEqual([2, false]);
  });
  it('and with ten it shuffles the graveyard in first, draws ten, untaps and lifts the hand size', () => {
    const s = finale(10);
    expect([s.aiHand.length, names(s, 'ai', 'Graveyard'), names(s, 'ai', 'Exile'), s.aiLibrary.length]).toEqual([10, [], ['Finale of Revelation'], 3]);
    expect(s.aiBattlefield.filter(c => c.tapped)).toEqual([]);
    expect(JSON.stringify(s.logHistory)).toMatch(/no maximum hand size/i);
  });
  it('Subterranean Tremors adds a part at four and another at eight', () => {
    const at = xValue => { const s = cast(table({ ai: { hand: ['Subterranean Tremors'] }, ai2: { bf: ['Sol Ring', 'Serra Angel', 'Hill Giant'] } }), 'Subterranean Tremors', { xValue }); return [names(s, 'ai2', 'Battlefield'), names(s, 'ai', 'Battlefield').length]; };
    expect([at(2), at(4), at(8)]).toEqual([[['Sol Ring', 'Serra Angel', 'Hill Giant'], 0], [['Serra Angel'], 0], [['Serra Angel'], 1]]);
  });
  it('a rider that speaks of what was done before it is left unread', () => {
    const spell = text => ({ name: 'Test', typeLine: 'Sorcery', manaCost: '{X}{R}', rulesText: text });
    expect(isUnreadSpell(spell('Test deals X damage to target creature. If X is 4 or more, destroy target artifact.'))).toBe(true);
    // No X in the cost: nobody chose one.
    expect(compileAbilities({ ...spell('Draw two cards. If X is 4 or more, scry 2.'), manaCost: '{R}' })[0].effects.at(-1).kind).toBe('unparsed');
  });
});

describe('Will of the Abzan', () => {
  const board = (over = {}) => table({ ai: { hand: ['Will of the Abzan'], gy: ['Serra Angel'], bf: over.bf || [] }, player: { bf: ['Grizzly Bears', 'Hill Giant'], life: 40 }, ai2: { bf: ['Sol Ring'], life: 40 }, ai3: { bf: ['Grizzly Bears'], life: 40 } });
  it('each opponent it names loses their largest creature and 3 life, the others nothing', () => {
    const s = cast(board(), 'Will of the Abzan', { chosenModes: [0], targets: ['player', 'ai2'] });
    expect([names(s, 'player', 'Battlefield'), names(s, 'ai2', 'Battlefield'), names(s, 'ai3', 'Battlefield')]).toEqual([['Grizzly Bears'], ['Sol Ring'], ['Grizzly Bears']]);
    expect([s.playerLife, s.ai2Life, s.ai3Life, s.aiLife]).toEqual([37, 37, 40, 40]);
    const at = targets => ({ type: 'CAST_SPELL', cardId: board().aiHand[0].instanceId, chosenModes: [0], targetCardIds: targets });
    const state = board(), named = targets => allowed(state, { ...at(targets), cardId: state.aiHand[0].instanceId });
    expect([named(['ai2']), named(['ai'])]).toEqual([true, false]);
  });
  it('both modes only with a commander', () => {
    const s = board();
    const both = { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, chosenModes: [0, 1], targetCardIds: ['ai3', s.aiGraveyard[0].instanceId], modeTargets: [{ mode: 0, targetId: 'ai3' }, { mode: 1, targetId: s.aiGraveyard[0].instanceId }] };
    expect(allowed(s, both)).toBe(false);
    const led = board({ bf: [card('Grizzly Bears', 'ai', { isCommander: true })] });
    const done = cast(led, 'Will of the Abzan', { chosenModes: [0, 1], targetCardIds: ['ai3', led.aiGraveyard[0].instanceId], modeTargets: [{ mode: 0, targetId: 'ai3' }, { mode: 1, targetId: led.aiGraveyard[0].instanceId }] });
    expect([names(done, 'ai3', 'Battlefield'), done.ai3Life, names(done, 'ai', 'Battlefield')]).toEqual([[], 37, ['Grizzly Bears', 'Serra Angel']]);
  });
  it('a person chooses among creatures tied for the greatest power, and the life goes afterwards', () => {
    const tied = human(table({ ai: { hand: ['Will of the Abzan'] }, player: { bf: ['Grizzly Bears', 'Grizzly Bears'], life: 40 } }), 'player');
    const parked = resolveSpell(tied, 'Will of the Abzan', { chosenModes: [0], targetCardIds: ['player'], modeTargets: [{ mode: 0, targetId: 'player' }] });
    expect(parked.pendingResolutionChoice).toMatchObject({ who: 'player', kind: 'cards', min: 1, max: 1 });
    expect([parked.playerLife, parked.pendingResolutionChoice.cards.length]).toEqual([40, 2]);
    const pick = parked.pendingResolutionChoice.cards[1].instanceId;
    const done = answerResolutionChoice(parked, [pick], { tokensData: {} });
    expect([done.playerBattlefield.length, done.playerGraveyard.map(c => c.instanceId), done.playerLife]).toEqual([1, [pick], 37]);
  });
});

describe('a cost of five hybrid symbols (CR 107.4e)', () => {
  const lands = (n, name) => Array.from({ length: n }, () => name);
  const castable = (name, bf) => { const s = { ...table({ ai: { hand: [name], bf } }), aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } }; return act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId }).stack.length === 1; };
  it('Deus of Calamity is paid with red, green or both, and with nothing else', () => {
    expect([castable('Deus of Calamity', [...lands(3, 'Forest'), ...lands(2, 'Mountain')]), castable('Deus of Calamity', lands(5, 'Mountain'))]).toEqual([true, true]);
    expect([castable('Deus of Calamity', [...lands(4, 'Mountain'), 'Island']), castable('Deus of Calamity', lands(4, 'Forest'))]).toEqual([false, false]);
  });
});
