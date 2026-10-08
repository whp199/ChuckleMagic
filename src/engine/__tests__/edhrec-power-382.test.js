// EDHREC cluster 382 — sized by a creature: a pump by the target's own power
// and the end step that follows it (Berserk), a pump by a graveyard count
// (Ancestral Anger), counters equal to the target's power (Thickest in the
// Thicket), cards equal to a sacrificed creature's power (Shadowheart, Dark
// Justiciar), one creature type's keyword grant (Otepec Huntmaster, Brallin,
// Skyshark Rider) and an and/or counter sweep (Iron Spider, Stark Upgrade).
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-power-382.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { normalizeCounters, hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const count = (c, kind = '+1/+1') => Number(normalizeCounters(c || {})[kind] || 0);
const library = (who, n = 8) => Array.from({ length: n }, () => card('Island', who));

describe('sized by a creature (EDHREC cluster 382)', () => {
  it.each(ENGINE)('%s: Berserk doubles power with trample, and at the end step destroys the creature only if it attacked', who => {
    const giant = card('Hill Giant', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [giant, bears], [who + 'ManaPool']: pool({ G: 2 }) });
    const pumped = cast(s, who, card('Berserk', who), { targetCardId: giant.instanceId });
    expect(effectiveStats(pumped, live(pumped, giant))).toMatchObject({ power: 6, toughness: 3 });
    expect(hasKeywordWithStatics(live(pumped, giant), 'trample', computeStatics(pumped))).toBe(true);
    expect(pumped.delayedDepartures).toEqual([expect.objectContaining({ action: 'destroyIfAttacked', cardId: giant.instanceId })]);
    const end = (st) => drain(emitEvent({ ...st, currentPhase: 'end' }, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
    expect(live(end(pumped), giant)).toBeTruthy();
    const attacked = { ...pumped, [who + 'Battlefield']: pumped[who + 'Battlefield'].map(c => c.instanceId === giant.instanceId ? { ...c, attacksThisTurn: 1 } : c) };
    expect(live(end(attacked), giant)).toBeUndefined();
    // Never after the combat damage step.
    const late = { ...s, currentPhase: 'main2', [who + 'Hand']: [card('Berserk', who)] };
    expect(valid(late, who, { type: 'CAST_SPELL', cardId: late[who + 'Hand'][0].instanceId, targetCardId: bears.instanceId })).toBe(false);
  });

  it.each(ENGINE)('%s: Ancestral Anger counts the Ancestral Angers already in its graveyard', who => {
    const bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [bears], [who + 'Graveyard']: [card('Ancestral Anger', who), card('Ancestral Anger', who)],
      [who + 'ManaPool']: pool({ R: 1 }), [who + 'Library']: library(who) });
    const done = cast(s, who, card('Ancestral Anger', who), { targetCardId: bears.instanceId });
    expect(effectiveStats(done, live(done, bears)).power).toBe(5);
    expect(done[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Thickest in the Thicket puts counters equal to its target's power", who => {
    const giant = card('Hill Giant', who), thicket = card('Thickest in the Thicket', who);
    const s = board(who, { [who + 'Battlefield']: [giant, thicket] });
    const done = drain(emitEvent(s, { type: 'etb', controller: who, subject: thicket }, { forceStackTriggers: true }).state);
    expect(count(live(done, giant))).toBe(3);
  });

  it.each(ENGINE)("%s: Shadowheart draws cards equal to the sacrificed creature's power", who => {
    const shadowheart = card('Shadowheart, Dark Justiciar', who), giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [shadowheart, giant], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Library']: library(who) });
    const ability = activatableAbilities(shadowheart, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'draw');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: shadowheart.instanceId, abilityId: ability.id });
    expect(done[who + 'Graveyard'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(done[who + 'Hand']).toHaveLength(3);
  });

  it.each(ENGINE)('%s: Otepec Huntmaster gives a Dinosaur haste and refuses a Bear; Brallin gives a Shark trample', who => {
    const otepec = card('Otepec Huntmaster', who), dino = card('Regisaur Alpha', who, { summoningSickness: true }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [otepec, dino, bears] });
    const haste = activatableAbilities(otepec, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'targetGrant');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: otepec.instanceId, abilityId: haste.id, targetCardId: dino.instanceId });
    expect(hasKeywordWithStatics(live(done, dino), 'haste', computeStatics(done))).toBe(true);
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: otepec.instanceId, abilityId: haste.id, targetCardId: bears.instanceId })).toBe(false);
    const brallin = card('Brallin, Skyshark Rider', who), shark = card('Shabraz, the Skyshark', who);
    const t = board(who, { [who + 'Battlefield']: [brallin, shark], [who + 'ManaPool']: pool({ R: 1 }) });
    const trample = activatableAbilities(brallin, computeStatics(t)).find(a => a.effects?.[0]?.kind === 'targetGrant');
    const sharked = act(t, who, { type: 'ACTIVATE_ABILITY', cardId: brallin.instanceId, abilityId: trample.id, targetCardId: shark.instanceId });
    expect(hasKeywordWithStatics(live(sharked, shark), 'trample', computeStatics(sharked))).toBe(true);
  });

  it.each(ENGINE)('%s: Iron Spider counts each artifact creature and each Vehicle, not a Sol Ring or a Bear', who => {
    const spider = card('Iron Spider, Stark Upgrade', who), copter = card("Smuggler's Copter", who), thopter = card('Ornithopter', who),
      ring = card('Sol Ring', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [spider, copter, thopter, ring, bears] });
    const ability = activatableAbilities(spider, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'counter');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: spider.instanceId, abilityId: ability.id });
    expect([spider, copter, thopter].map(c => count(live(done, c)))).toEqual([1, 1, 1]);
    expect([ring, bears].map(c => count(live(done, c)))).toEqual([0, 0]);
  });
});
