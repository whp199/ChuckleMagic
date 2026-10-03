import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-discard-batches-295.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { eventSized } from '../eventAmount';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { findPermanent } from '../seats';
import { permissionLapsed, windowExpiry } from '../phases';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_db_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const cast = (s, who, c, extra = {}) => drain(act({ ...s, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const looting = (who, battlefield, hand = []) => {
  const spell = card('Faithless Looting', who);
  return { spell, state: board(who, { [who + 'Battlefield']: battlefield, [who + 'Hand']: [spell, card('Hill Giant', who), card('Grizzly Bears', who), ...hand], [who + 'ManaPool']: pool({ R: 1 }) }) };
};

describe('the reads (EDHREC cluster 295)', () => {
  it('reads the discard batches and the next-end-step windows', () => {
    for (const name of ['Inti, Seneschal of the Sun', 'Magmakin Artillerist', 'Cryptcaller Chariot']) {
      const trigger = compileAbilities(card(name, 'ai')).find(a => /one or more cards/.test(a.trigger || ''));
      expect(triggerEventsOf(trigger.trigger), name).toEqual(['cardsDiscarded']);
      // "that much" / "that many" is the discard's number.
      if (name !== 'Inti, Seneschal of the Sun') expect(eventSized(trigger), name).toBe(true);
    }
    const inti = compileAbilities(card('Inti, Seneschal of the Sun', 'ai')).find(a => /one or more cards/.test(a.trigger || ''));
    expect(inti.effects).toMatchObject([{ kind: 'exileTopSelf' }, { kind: 'playExiledWindow', duration: 'untilNextEndStep', verb: 'play' }]);
    const haste = compileAbilities(card('Haste Magic', 'ai')).find(a => a.kind === 'spell');
    expect(haste.effects.at(-1)).toMatchObject({ kind: 'playExiledWindow', duration: 'untilNextEndStep' });
  });
});

describe('discard batches (EDHREC cluster 295)', () => {
  it.each(ENGINE)('%s: two cards discarded at once trigger Magmakin Artillerist once, for 2 to each opponent', who => {
    const { spell, state } = looting(who, [card('Magmakin Artillerist', who)]);
    const s = cast(state, who, spell);
    for (const seat of SEATS.filter(x => x !== who)) expect(s[seat + 'Life']).toBe(state[seat + 'Life'] - 2);
    expect(s.logHistory.filter(l => /Magmakin Artillerist/.test(l) && /\bgo(?:es)? on the stack|pushed onto the stack/i.test(l))).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Cryptcaller Chariot makes a tapped Zombie for each card discarded', who => {
    const { spell, state } = looting(who, [card('Cryptcaller Chariot', who)]);
    const zombies = cast(state, who, spell)[who + 'Battlefield'].filter(c => c.isToken && /Zombie/.test(c.name));
    expect(zombies).toHaveLength(2);
    expect(zombies.every(z => z.tapped)).toBe(true);
  });

  it.each(ENGINE)("%s: Inti's batch exiles one card, playable until its controller's next end step", who => {
    const { spell, state } = looting(who, [card('Inti, Seneschal of the Sun', who)]);
    const s = cast(state, who, spell);
    const exiled = s[who + 'Exile'].filter(c => c.castPermission);
    expect(exiled).toHaveLength(1);
    expect(permissionLapsed(exiled[0].castPermission, s)).toBe(false);
    expect(permissionLapsed(exiled[0].castPermission, { ...s, currentPhase: 'end' })).toBe(true);
  });
});

describe('until your next end step (EDHREC cluster 295)', () => {
  it.each(ENGINE)("%s: Haste Magic's card stays playable through an opponent's turn, until its caster's next end step", who => {
    const haste = card('Haste Magic', who), bears = card('Grizzly Bears', who);
    const s0 = board(foeOf(who), { [who + 'Battlefield']: [bears], [who + 'Hand']: [haste], [who + 'ManaPool']: pool({ R: 1, C: 1 }), priorityPlayer: who });
    const s = cast(s0, who, haste, { targetCardId: bears.instanceId });
    const exiled = s[who + 'Exile'].find(c => c.castPermission);
    expect(exiled.castPermission).toMatchObject({ by: who, includeLands: true, closesAtEndStep: true, expiresAfterTurn: windowExpiry(s0, who, 'endOfNextTurn') });
    expect(effectiveStats(s, on(s, bears.instanceId))).toMatchObject({ power: 5, toughness: 3 });
    expect(hasKeywordWithStatics(on(s, bears.instanceId), 'haste', computeStatics(s))).toBe(true);
    // Cast on another seat's turn: still open at that turn's end step.
    expect(permissionLapsed(exiled.castPermission, { ...s, currentPhase: 'end' })).toBe(false);
  });

  it.each(ENGINE)("%s: on its caster's own turn, Haste Magic's window closes as that turn's end step begins", who => {
    const haste = card('Haste Magic', who), bears = card('Grizzly Bears', who);
    const s = cast(board(who, { [who + 'Battlefield']: [bears], [who + 'Hand']: [haste], [who + 'ManaPool']: pool({ R: 1, C: 1 }) }), who, haste, { targetCardId: bears.instanceId });
    const permission = s[who + 'Exile'].find(c => c.castPermission).castPermission;
    expect(permissionLapsed(permission, { ...s, currentPhase: 'main2' })).toBe(false);
    expect(permissionLapsed(permission, { ...s, currentPhase: 'end' })).toBe(true);
  });
});
