import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-wipes-374.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_wp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const names = zone => (zone || []).map(c => c.name).sort();
const creatures = (s, who) => (s[who + 'Battlefield'] || []).filter(c => /\bcreature\b/i.test(c.typeLine || ''));

describe('board wipes with riders (EDHREC cluster 374)', () => {
  it.each(ENGINE)("%s: Kaya's Wrath gains its caster life for their own creatures destroyed", who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who), card('Hill Giant', who)], [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Hill Giant', foe), card('Llanowar Elves', foe)], [who + 'ManaPool']: pool({ W: 2, B: 2 }) });
    const done = cast(s, who, card("Kaya's Wrath", who));
    expect(creatures(done, who)).toHaveLength(0);
    expect(creatures(done, foe)).toHaveLength(0);
    expect(done[who + 'Life']).toBe(42);
  });

  it.each(ENGINE)('%s: Phyrexian Rebirth makes a Horror as big as the creatures it destroyed, an indestructible one not among them', who => {
    const [foe] = foesOf(who), myr = card('Darksteel Myr', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who)], [foe + 'Battlefield']: [card('Hill Giant', foe), card('Llanowar Elves', foe), myr], [who + 'ManaPool']: pool({ W: 2, C: 4 }) });
    const done = cast(s, who, card('Phyrexian Rebirth', who));
    const horror = done[who + 'Battlefield'].find(c => c.isToken && /Horror/.test(c.typeLine || c.name));
    expect(horror).toBeTruthy();
    expect(effectiveStats(done, horror)).toMatchObject({ power: 3, toughness: 3 });
    expect(done[foe + 'Battlefield'].some(c => c.instanceId === myr.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Villainous Wrath drains its target opponent by their creatures, then destroys all creatures', who => {
    const [foe, other] = foesOf(who), counts = { [foe]: 3, [other]: 1 };
    const s = board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who)], [foe + 'Battlefield']: [card('Hill Giant', foe), card('Llanowar Elves', foe), card('Grizzly Bears', foe)], [other + 'Battlefield']: [card('Hill Giant', other)], [who + 'ManaPool']: pool({ B: 2, C: 3 }) });
    // The target opponent is chosen as the spell resolves; the engine seat
    // picks the one with the most creatures.
    const done = cast(s, who, card('Villainous Wrath', who));
    expect(foesOf(who).filter(f => done[f + 'Life'] < 40)).toEqual([foe]);
    expect(done[foe + 'Life']).toBe(40 - counts[foe]);
    for (const seat of SEATS) expect(creatures(done, seat)).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Terminus puts every creature on the bottom of its owner's library, indestructible or not", who => {
    const [foe] = foesOf(who), myr = card('Darksteel Myr', foe), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [bears, card('Forest', who)], [foe + 'Battlefield']: [myr], [foe + 'Library']: [card('Swamp', foe)], [who + 'Library']: [card('Forest', who)], [who + 'ManaPool']: pool({ W: 2, C: 4 }) });
    const done = cast(s, who, card('Terminus', who));
    expect(creatures(done, who)).toHaveLength(0);
    expect(creatures(done, foe)).toHaveLength(0);
    expect(done[foe + 'Library'].at(-1).instanceId).toBe(myr.instanceId);
    expect(done[who + 'Library'].at(-1).instanceId).toBe(bears.instanceId);
    expect(done[who + 'Battlefield'].some(c => c.name === 'Forest')).toBe(true);
  });

  it.each(ENGINE)('%s: Ravnica at War exiles the multicolored permanents only', who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Kitchen Finks', who), card('Llanowar Elves', who), card('Sol Ring', who)], [foe + 'Battlefield']: [card('Kitchen Finks', foe)], [who + 'ManaPool']: pool({ W: 1, C: 3 }) });
    const done = cast(s, who, card('Ravnica at War', who));
    expect(names(done[who + 'Battlefield'])).toEqual(['Llanowar Elves', 'Sol Ring']);
    expect(done[foe + 'Battlefield']).toHaveLength(0);
    expect(done[foe + 'Exile'].some(c => c.name === 'Kitchen Finks')).toBe(true);
  });

  it.each(ENGINE)("%s: Elspeth Tirel's −5 destroys every other permanent but lands and tokens", who => {
    const [foe] = foesOf(who), elspeth = card('Elspeth Tirel', who, { counters: { loyalty: 6 } });
    const soldier = { ...card('Grizzly Bears', who), isToken: true, name: 'Soldier Token', typeLine: 'Token Creature — Soldier' };
    const s = board(who, { [who + 'Battlefield']: [elspeth, soldier, card('Forest', who), card('Grizzly Bears', who), card('Sol Ring', who)], [foe + 'Battlefield']: [card('Hill Giant', foe), card('Forest', foe)] });
    const minus = activatableAbilities(elspeth, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'wipe');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: elspeth.instanceId, abilityId: minus.id });
    expect(names(done[who + 'Battlefield'])).toEqual(['Elspeth Tirel', 'Forest', 'Soldier Token']);
    expect(names(done[foe + 'Battlefield'])).toEqual(['Forest']);
  });

  it.each(ENGINE)("%s: Condemn tucks an attacker and its controller gains its toughness in life", who => {
    const [foe] = foesOf(who), giant = card('Hill Giant', foe, { attacking: true, attackingPlayer: who });
    const s = board(who, { activePlayer: foe, currentPhase: 'declareBlockers', blocksDeclared: true, [foe + 'Battlefield']: [giant], [foe + 'Library']: [card('Swamp', foe)], [who + 'ManaPool']: pool({ W: 1 }) });
    const done = cast(s, who, card('Condemn', who), { targetCardId: giant.instanceId });
    expect(done[foe + 'Library'].at(-1).instanceId).toBe(giant.instanceId);
    expect(done[foe + 'Life']).toBe(43);
  });
});
