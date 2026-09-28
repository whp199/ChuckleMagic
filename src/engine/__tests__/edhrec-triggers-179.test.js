// EDHREC cluster 179 — triggers whose sentences or events were unread:
// Creeping Bloodsucker's "You gain life equal to the damage dealt this way",
// Knuckles the Echidna's "thirty or more artifacts", Korvold's
// "sacrifice another permanent", Contagion Engine's "each creature target
// player controls", Murderous Rider's tuck, Uro's "unless it escaped", Dark
// Depths' state trigger and its named Marit Lage token, Twenty-Toed Toad's
// win check and Soulherder's "a creature is exiled from the battlefield".
// Every oracle string is real Scryfall text (fixtures/edhrec-triggers-179.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-triggers-179.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats, computeStatics } from '../statics';
import { runStateBasedActions } from '../sba';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, ctx); expect(r.handled).toBe(true); return r.state; };
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const sba = s => { const r = runStateBasedActions(s, ctx); return r.state ?? r; };
const enter = (s, c) => applyMutations({ ...s, [`${c.owner}Hand`]: [...(s[`${c.owner}Hand`] || []), c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' }], c.owner, ctx);

describe('upkeep and attack triggers', () => {
  it('Creeping Bloodsucker drains each opponent for 1 and gains what it dealt', () => {
    const sucker = card('Creeping Bloodsucker', 'player');
    const s = fourSeatState({ playerBattlefield: [sucker] });
    const done = applyMutations(s, toMutations(trig(sucker, /upkeep/), { state: s, controller: 'player', sourceCard: sucker }), 'player', ctx);
    expect([done.aiLife, done.ai2Life, done.ai3Life, done.playerLife]).toEqual([39, 39, 39, 43]);
  });
  it('Knuckles wins at thirty artifacts and not at twenty-nine', () => {
    const knuckles = card('Knuckles the Echidna', 'player');
    const upkeep = trig(knuckles, /upkeep/);
    const rings = n => Array.from({ length: n }, () => card('Sol Ring', 'player'));
    const wins = n => { const s = fourSeatState({ playerBattlefield: [knuckles, ...rings(n)] });
      return toMutations(upkeep, { state: s, controller: 'player', sourceCard: knuckles }).some(m => m.type === 'WIN_GAME'); };
    expect([wins(29), wins(30)]).toEqual([false, true]);
  });
  it('Twenty-Toed Toad wins with twenty counters or twenty cards in hand', () => {
    const toad = card('Twenty-Toed Toad', 'player');
    const attack = trig(toad, /this creature attacks/);
    const wins = (extra, hand = 0) => {
      const t = { ...toad, ...extra };
      const s = fourSeatState({ playerBattlefield: [t], playerHand: Array.from({ length: hand }, () => card('Forest', 'player')) });
      return toMutations(attack, { state: s, controller: 'player', sourceCard: t }).some(m => m.type === 'WIN_GAME');
    };
    expect([wins({}), wins({ counters: { '+1/+1': 19 } }), wins({ counters: { '+1/+1': 20 } }), wins({}, 20)]).toEqual([false, false, true, true]);
  });
});

describe('entering', () => {
  it('Korvold sacrifices another permanent, never itself', () => {
    const korvold = card('Korvold, Fae-Cursed King', 'player'), bears = card('Grizzly Bears', 'player');
    const s = enter(fourSeatState({ playerBattlefield: [bears], playerLibrary: [card('Forest', 'player')] }), korvold);
    const item = stackedBy(s, 'Korvold, Fae-Cursed King').find(i => /sacrifice another/i.test(i.card.ability?.raw || i.card.rulesText || ''));
    const done = resolve(s, item);
    expect(live(done, korvold)).toBeTruthy();
    expect(live(done, bears)).toBeUndefined();
    const alone = enter(fourSeatState(), card('Korvold, Fae-Cursed King', 'player'));
    const lone = resolve(alone, stackedBy(alone, 'Korvold, Fae-Cursed King').find(i => /sacrifice another/i.test(i.card.ability?.raw || i.card.rulesText || '')));
    expect(lone.playerBattlefield.map(c => c.name)).toEqual(['Korvold, Fae-Cursed King']);
  });
  it('Contagion Engine puts a -1/-1 counter on each creature the target player controls', () => {
    const engine = card('Contagion Engine', 'player'), theirs = card('Grizzly Bears', 'ai'), mine = card('Grizzly Bears', 'player');
    const s = enter(fourSeatState({ aiBattlefield: [theirs], playerBattlefield: [mine] }), engine);
    const item = { ...stackedBy(s, 'Contagion Engine')[0], targetCardId: 'ai' };
    const done = resolve({ ...s, stack: s.stack.map(i => i.instanceId === item.instanceId ? item : i) }, item);
    expect(live(done, theirs).counters['-1/-1']).toBe(1);
    expect(live(done, mine).counters['-1/-1'] || 0).toBe(0);
  });
  it('Uro is sacrificed unless it escaped', () => {
    const uro = card('Uro, Titan of Nature\'s Wrath', 'player');
    const s = enter(fourSeatState({ playerLibrary: [card('Forest', 'player')] }), uro);
    const item = stackedBy(s, 'Uro, Titan of Nature\'s Wrath').find(i => /unless it escaped/i.test(i.card.ability?.raw || i.card.rulesText || ''));
    expect(resolve(s, item).playerGraveyard.map(c => c.name)).toContain('Uro, Titan of Nature\'s Wrath');
    // Cast by escape: the stack's entry stamps it (castEntry), a plain put does not.
    const cast = card('Uro, Titan of Nature\'s Wrath', 'player', { escaped: true });
    const escaped = applyMutations({ ...fourSeatState({ playerLibrary: [card('Forest', 'player')] }), playerHand: [cast] }, [{ type: 'MOVE_CARD', cardId: cast.instanceId, to: 'battlefield' }], 'player', { ...ctx, castEntry: true, entryCastFrom: 'graveyard' });
    expect(live(escaped, cast).escaped).toBe(true);
    const kept = resolve(escaped, stackedBy(escaped, 'Uro, Titan of Nature\'s Wrath').find(i => /unless it escaped/i.test(i.card.ability?.raw || i.card.rulesText || '')));
    expect(kept.playerBattlefield.map(c => c.name)).toContain('Uro, Titan of Nature\'s Wrath');
  });
});

describe('leaving and running out', () => {
  it('Murderous Rider goes to the bottom of its owner\'s library when it dies', () => {
    const rider = card('Murderous Rider // Swift End', 'player');
    const s = fourSeatState({ playerBattlefield: [rider], playerLibrary: [card('Forest', 'player'), card('Forest', 'player')] });
    const dead = applyMutations(s, [{ type: 'MOVE_CARD', cardId: rider.instanceId, to: 'graveyard', destroy: true }], 'player', ctx);
    const done = resolve(dead, stackedBy(dead, 'Murderous Rider // Swift End')[0]);
    expect(done.playerGraveyard.some(c => c.instanceId === rider.instanceId)).toBe(false);
    expect(done.playerLibrary.at(-1).instanceId).toBe(rider.instanceId);
  });
  it('Soulherder grows when a creature is exiled from the battlefield, not when one dies', () => {
    const herder = card('Soulherder', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [herder], aiBattlefield: [bears] });
    expect(stackedBy(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai', ctx), 'Soulherder')).toHaveLength(0);
    const exiled = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], 'ai', ctx);
    const done = resolve(exiled, stackedBy(exiled, 'Soulherder')[0]);
    expect(live(done, herder).counters['+1/+1']).toBe(1);
  });
  it('Dark Depths with no ice counters is sacrificed for Marit Lage — once, and not under Blood Moon', () => {
    const depths = card('Dark Depths', 'player', { counters: { ice: 1 } });
    const s = fourSeatState({ playerBattlefield: [depths] });
    const melted = sba(applyMutations(s, [{ type: 'REMOVE_COUNTER', cardId: depths.instanceId, counterType: 'ice', amount: 1 }], 'player', ctx));
    const items = stackedBy(melted, 'Dark Depths');
    expect(items).toHaveLength(1);
    expect(stackedBy(sba(melted), 'Dark Depths')).toHaveLength(1);
    const done = resolve(melted, items[0]);
    expect(live(done, depths)).toBeUndefined();
    const lage = done.playerBattlefield.find(c => c.name === 'Marit Lage');
    expect(lage).toBeTruthy();
    expect(lage.typeLine).toMatch(/Legendary/);
    expect(effectiveStats(done, lage)).toEqual(expect.objectContaining({ power: 20, toughness: 20 }));
    expect(['flying', 'indestructible'].map(k => hasKeywordWithStatics(lage, k, computeStatics(done)))).toEqual([true, true]);
    const moon = sba({ ...s, playerBattlefield: [{ ...depths, counters: {} }, card('Blood Moon', 'player')] });
    expect(stackedBy(moon, 'Dark Depths')).toHaveLength(0);
    expect(stackedBy(sba(s), 'Dark Depths')).toHaveLength(0);
  });
});
