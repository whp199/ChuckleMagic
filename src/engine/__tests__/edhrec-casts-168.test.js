// EDHREC cluster 168 — graveyard-leave and cast triggers: "Whenever one or
// more [creature] cards leave your graveyard" (Teval, Insidious Roots — a
// return, and a spell cast from the graveyard), "create a … token, then put a
// +1/+1 counter on each Plant you control" (the sweep sees the new token),
// "No. 3" in a name (Black Waltz No. 3), "Untap those creatures" (Jeskai
// Ascendancy), "a spell they don't own" and "that player creates" (Gonti,
// Night Minister), "their first multicolored spell each turn" and "each other
// player draws" (Zenith Chronicler), and Liberator's mana-spent condition.
// Every oracle string is real Scryfall text (fixtures/edhrec-casts-168.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-casts-168.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { pushSpellToStack } from '../events';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, ctx); expect(r.handled).toBe(true); return r.state; };
const cast = (s, spell, side, extra = {}) => pushSpellToStack(s, { instanceId: `stack_${spell.instanceId}`, controller: side, card: spell, castFrom: 'hand', ...extra }, ctx).state;

describe('cards leaving a graveyard', () => {
  it('Teval: a card returned from the graveyard makes one Zombie Druid; a move within no graveyard does nothing', () => {
    const teval = card('Teval, the Balanced Scale', 'player'), bolt = card('Lightning Bolt', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [teval], playerGraveyard: [bolt, bears] });
    const returned = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bolt.instanceId, to: 'hand' }, { type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' }], 'player', ctx);
    expect(stackedBy(returned, 'Teval, the Balanced Scale')).toHaveLength(1);
    const done = resolve(returned, stackedBy(returned, 'Teval, the Balanced Scale')[0]);
    expect(done.playerBattlefield.filter(c => /Zombie Druid/.test(c.name))).toHaveLength(1);
    // An opponent's graveyard is not yours.
    const theirs = fourSeatState({ playerBattlefield: [teval], aiGraveyard: [card('Lightning Bolt', 'ai')] });
    expect(stackedBy(applyMutations(theirs, [{ type: 'MOVE_CARD', cardId: theirs.aiGraveyard[0].instanceId, to: 'hand' }], 'ai', ctx), 'Teval, the Balanced Scale')).toHaveLength(0);
  });
  it('Teval: a spell cast from the graveyard left it', () => {
    const teval = card('Teval, the Balanced Scale', 'player'), think = card('Think Twice', 'player');
    const s = fourSeatState({ playerBattlefield: [teval] });
    const cast = pushSpellToStack(s, { instanceId: 'stack_tt', controller: 'player', card: think, castFrom: 'graveyard' }, ctx).state;
    expect(stackedBy(cast, 'Teval, the Balanced Scale')).toHaveLength(1);
  });
  it('Insidious Roots: a creature card leaving makes a Plant, and every Plant — the new one too — gets a counter; a noncreature card does not trigger it', () => {
    const roots = card('Insidious Roots', 'player'), bears = card('Grizzly Bears', 'player'), bolt = card('Lightning Bolt', 'player');
    const s = fourSeatState({ playerBattlefield: [roots], playerGraveyard: [bears, bolt] });
    expect(stackedBy(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bolt.instanceId, to: 'hand' }], 'player', ctx), 'Insidious Roots')).toHaveLength(0);
    const left = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], 'player', ctx);
    const done = resolve(left, stackedBy(left, 'Insidious Roots')[0]);
    const plants = done.playerBattlefield.filter(c => /Plant/.test(c.name));
    expect(plants).toHaveLength(1);
    expect(plants[0].counters['+1/+1']).toBe(1);
  });
});

describe('cast triggers', () => {
  it('Black Waltz No. 3 deals 2 damage to each opponent on a noncreature spell', () => {
    const waltz = card('Black Waltz No. 3', 'player');
    const s = cast(fourSeatState({ playerBattlefield: [waltz] }), card('Sol Ring', 'player'), 'player');
    const done = resolve(s, stackedBy(s, 'Black Waltz No. 3')[0]);
    expect([done.aiLife, done.ai2Life, done.ai3Life]).toEqual([s.aiLife - 2, s.ai2Life - 2, s.ai3Life - 2]);
  });
  it('Jeskai Ascendancy pumps and untaps the creatures', () => {
    const asc = card('Jeskai Ascendancy', 'player'), bears = card('Grizzly Bears', 'player', { tapped: true });
    const s = cast(fourSeatState({ playerBattlefield: [asc, bears] }), card('Lightning Bolt', 'player'), 'player');
    const item = stackedBy(s, 'Jeskai Ascendancy').find(i => /\+1\/\+1/.test(i.card.ability?.effectText || i.card.ability?.raw || ''));
    const done = resolve(s, item);
    const live = done.playerBattlefield.find(c => c.instanceId === bears.instanceId);
    expect(live.tapped).toBe(false);
    expect(effectiveStats(done, live).power).toBe(3);
  });
  it('Gonti: a spell cast by a player who does not own it gives that player a Treasure', () => {
    const gonti = card('Gonti, Night Minister', 'player');
    const stolen = card('Sol Ring', 'ai2');
    const s = cast(fourSeatState({ playerBattlefield: [gonti] }), stolen, 'ai');
    const item = stackedBy(s, 'Gonti, Night Minister')[0];
    expect(item).toBeTruthy();
    expect(resolve(s, item).aiBattlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(1);
    expect(stackedBy(cast(fourSeatState({ playerBattlefield: [gonti] }), card('Sol Ring', 'ai'), 'ai'), 'Gonti, Night Minister')).toHaveLength(0);
  });
  it('Zenith Chronicler: the first multicolored spell each turn — every other player draws', () => {
    const zenith = card('Zenith Chronicler', 'player');
    const base = fourSeatState({ playerBattlefield: [zenith], playerLibrary: [card('Forest', 'player')], ai2Library: [card('Forest', 'ai2')], ai3Library: [card('Forest', 'ai3')], aiLibrary: [card('Forest', 'ai')] });
    const mono = cast(base, card('Lightning Bolt', 'ai'), 'ai');
    expect(stackedBy(mono, 'Zenith Chronicler')).toHaveLength(0);
    const first = cast(mono, card('Electrolyze', 'ai'), 'ai');
    const item = stackedBy(first, 'Zenith Chronicler')[0];
    expect(item).toBeTruthy();
    const done = resolve(first, item);
    expect([done.playerHand.length, done.ai2Hand.length, done.ai3Hand.length, done.aiHand.length]).toEqual([1, 1, 1, 0]);
    expect(stackedBy(cast(first, card('Electrolyze', 'ai'), 'ai'), 'Zenith Chronicler')).toHaveLength(1);
  });
  it('Liberator grows only when the mana spent beats its power', () => {
    const lib = card('Liberator, Urza\'s Battlethopter', 'player');
    // Power 1: a spell paid with one mana does not grow it, two do.
    const cheap = cast(fourSeatState({ playerBattlefield: [lib] }), { ...card('Lightning Bolt', 'player'), castManaSpent: 1 }, 'player');
    expect(stackedBy(cheap, 'Liberator, Urza\'s Battlethopter')).toHaveLength(0);
    const big = cast(fourSeatState({ playerBattlefield: [lib] }), { ...card('Grizzly Bears', 'player'), castManaSpent: 2 }, 'player');
    const done = resolve(big, stackedBy(big, 'Liberator, Urza\'s Battlethopter')[0]);
    expect(done.playerBattlefield.find(c => c.instanceId === lib.instanceId).counters['+1/+1']).toBe(1);
    expect(compileAbilities(lib).find(a => a.kind === 'triggered').interveningIf).toEqual({ kind: 'manaSpentAbovePower' });
  });
});
