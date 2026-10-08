// EDHREC cluster 402 — offers: each opponent may discard a card or lose 3
// life, seven times (Professor Onyx's −8); a target opponent may sacrifice two
// nonland, nontoken permanents or its controller draws two cards (Rakdos,
// Patron of Chaos); a card drawn unless the target opponent sacrifices a
// creature or pays 3 life (Indulgent Tormentor); and each opponent may
// sacrifice a nontoken creature or lose 2 life for each instant and sorcery
// card in its controller's graveyard (Fandaniel, Telophoroi Ascian). Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-offers-402.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_of_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const token = owner => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', isToken: true, instanceId: `${owner}_tok_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const human = () => ({ seats: { ...fourSeatState().seats, player: { kind: 'human' } } });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const fire = (s, type, who) => drain(emitEvent({ ...s, currentPhase: type === 'endStep' ? 'end' : 'upkeep' }, { type, controller: who }, { forceStackTriggers: true }).state);
const library = (owner, n = 6) => Array.from({ length: n }, () => card('Island', owner));
const lifeOf = (s, seats) => seats.reduce((n, seat) => n + s[seat + 'Life'], 0);
const on = (s, c) => SEATS.some(seat => (s[seat + 'Battlefield'] || []).some(x => x.instanceId === c.instanceId));

describe('offers (EDHREC cluster 402)', () => {
  it.each(ENGINE)("%s: Professor Onyx's −8 — seven rounds of a discard or 3 life", who => {
    const [a, b] = foesOf(who).filter(s => s !== 'player');
    const onyx = card('Professor Onyx', who, { counters: { loyalty: 8 } });
    const s = table(who, { [who + 'Battlefield']: [onyx], [a + 'Hand']: [card('Hill Giant', a), card('Lightning Bolt', a), card('Island', a)], [b + 'Hand']: [] });
    const minus8 = activatableAbilities(onyx, computeStatics(s)).find(x => /Repeat this process/.test(x.raw || ''));
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: onyx.instanceId, abilityId: minus8.id });
    // A seat with cards to spare discards one, then keeps the rest and pays the life.
    expect(done[a + 'Hand']).toHaveLength(2);
    expect(done[a + 'Life']).toBe(40 - 3 * 6);
    // Nothing to discard: 3 life, seven times.
    expect(done[b + 'Life']).toBe(40 - 21);
    expect(done.playerLife).toBe(40 - 21);
  });

  it.each(ENGINE)('%s: Rakdos, Patron of Chaos — a target opponent keeps its permanents and its controller draws two', who => {
    const rakdos = card('Rakdos, Patron of Chaos', who);
    const boards = Object.fromEntries(foesOf(who).map(f => [f + 'Battlefield', [card('Grizzly Bears', f), card('Hill Giant', f), token(f)]]));
    const done = fire(table(who, { [who + 'Battlefield']: [rakdos], [who + 'Library']: library(who), ...boards }), 'endStep', who);
    expect(done[who + 'Hand']).toHaveLength(2);
    expect(foesOf(who).every(f => done[f + 'Battlefield'].length === 3)).toBe(true);
  });

  it.each(ENGINE)("%s: Rakdos, Patron of Chaos asks a targeted human for two nonland, nontoken permanents", who => {
    const rakdos = card('Rakdos, Patron of Chaos', who);
    const boards = Object.fromEntries(foesOf(who).map(f => [f + 'Battlefield', f === 'player' ? [card('Grizzly Bears', f), card('Hill Giant', f), card('Island', f), token(f)] : []]));
    const asked = fire(table(who, { ...human(), [who + 'Battlefield']: [rakdos], [who + 'Library']: library(who), ...boards }), 'endStep', who);
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', labels: ['Sacrifice two nonland, nontoken permanents', 'Decline (they draw two cards)'] });
  });

  it.each(ENGINE)('%s: Indulgent Tormentor — the target opponent pays 3 life with life to spare, else its controller draws', who => {
    const tormentor = card('Indulgent Tormentor', who);
    const paid = fire(table(who, { [who + 'Battlefield']: [tormentor], [who + 'Library']: library(who) }), 'upkeep', who);
    expect(paid[who + 'Hand']).toHaveLength(0);
    expect(lifeOf(paid, foesOf(who))).toBe(117);
    const low = Object.fromEntries(foesOf(who).map(f => [f + 'Life', 12]));
    const drew = fire(table(who, { [who + 'Battlefield']: [tormentor], [who + 'Library']: library(who), ...low }), 'upkeep', who);
    expect(drew[who + 'Hand']).toHaveLength(1);
    expect(lifeOf(drew, foesOf(who))).toBe(36);
    // A token to give: it goes instead.
    const tokens = Object.fromEntries(foesOf(who).map(f => [f + 'Battlefield', [token(f)]]));
    const gave = fire(table(who, { [who + 'Battlefield']: [tormentor], [who + 'Library']: library(who), ...low, ...tokens }), 'upkeep', who);
    expect(gave[who + 'Hand']).toHaveLength(0);
    expect(foesOf(who).filter(f => gave[f + 'Battlefield'].length === 0)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Fandaniel — each opponent loses 2 life for each instant and sorcery in its graveyard, or sacrifices a nontoken creature', who => {
    const [a, b] = foesOf(who).filter(s => s !== 'player');
    const fandaniel = card('Fandaniel, Telophoroi Ascian', who), bears = card('Grizzly Bears', a), giant = card('Hill Giant', b);
    const done = fire(table(who, { [who + 'Battlefield']: [fandaniel], [who + 'Graveyard']: [card('Lightning Bolt', who), card('Divination', who), card('Island', who)],
      [a + 'Battlefield']: [bears, token(a)], [b + 'Battlefield']: [giant], [b + 'Life']: 12 }), 'endStep', who);
    // Two instants and sorceries: 4 life, or the creature at 12 life.
    expect(done[a + 'Life']).toBe(36);
    expect(on(done, bears)).toBe(true);
    expect(on(done, giant)).toBe(false);
    expect(done[b + 'Life']).toBe(12);
    expect(done.playerLife).toBe(36);
  });
});
