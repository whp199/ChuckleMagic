// EDHREC cluster 397 — one-line effects: a regeneration shield on an artifact
// (Welding Jar), two other legendary creatures untapped (Ioreth of the
// Healing House), the next instant or sorcery spell uncounterable
// (Overmaster), life gained by a sum of counts and an exile behind a life
// threshold (Ajani, Strength of the Pride), a wipe only when cast from the
// hand (Wakening Sun's Avatar), a life total set to half the starting one
// (The Endstone), and a creature destroyed by combat damage (Stinkweed Imp).
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-one-liners-397.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ol_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const actOnly = (s, who, a) => fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who);
const act = (s, who, a) => drain(actOnly(s, who, a));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const activate = (s, who, source, pick, extra = {}) =>
  act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: activatableAbilities(source, computeStatics(s)).find(pick).id, ...extra });

describe('one-line effects (EDHREC cluster 397)', () => {
  it.each(ENGINE)('%s: Welding Jar regenerates an artifact', who => {
    const jar = card('Welding Jar', who), thopter = card('Ornithopter', who);
    const shielded = activate(board(who, { [who + 'Battlefield']: [jar, thopter] }), who, jar, a => /Regenerate/.test(a.raw || ''), { targetCardId: thopter.instanceId });
    expect(live(shielded, jar)).toBeUndefined();
    expect(live(shielded, thopter).regenerationShields).toBe(1);
    const destroyed = applyMutations(shielded, [{ type: 'MOVE_CARD', cardId: thopter.instanceId, to: 'graveyard', destroy: true }], who);
    expect(live(destroyed, thopter)).toMatchObject({ tapped: true });
  });

  it.each(ENGINE)('%s: Ioreth untaps two other legendary creatures', who => {
    const ioreth = card('Ioreth of the Healing House', who), isamaru = card('Isamaru, Hound of Konda', who, { tapped: true }),
      teeg = card('Gaddock Teeg', who, { tapped: true }), bears = card('Grizzly Bears', who, { tapped: true });
    const done = activate(board(who, { [who + 'Battlefield']: [ioreth, isamaru, teeg, bears] }), who, ioreth, a => /legendary/.test(a.raw || ''),
      { targetCardIds: [isamaru.instanceId, teeg.instanceId] });
    expect([isamaru, teeg, bears].map(c => live(done, c).tapped)).toEqual([false, false, true]);
    expect(live(done, ioreth).tapped).toBe(true);
  });

  it.each(ENGINE)('%s: Overmaster keeps the next instant or sorcery spell from being countered, past a creature spell', who => {
    const [foe] = foesOf(who);
    const over = card('Overmaster', who);
    const shielded = act(board(who, { [who + 'Hand']: [over], [who + 'Library']: [card('Island', who), card('Island', who)], [who + 'ManaPool']: pool({ R: 1 }) }), who, { type: 'CAST_SPELL', cardId: over.instanceId });
    expect(shielded[who + 'Hand']).toHaveLength(1);
    expect(shielded.nextSpellUncounterable?.[who]).toMatchObject({ instantSorcery: true });
    const bears = card('Grizzly Bears', who);
    const afterBears = actOnly({ ...shielded, [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ G: 2 }) }, who, { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect(afterBears.stack.find(i => i.card?.instanceId === bears.instanceId)?.cantBeCountered).toBeFalsy();
    const bolt = card('Lightning Bolt', who);
    const afterBolt = actOnly({ ...afterBears, stack: [], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect(afterBolt.stack.find(i => i.card?.instanceId === bolt.instanceId)?.cantBeCountered).toBe(true);
  });

  it.each(ENGINE)("%s: Ajani, Strength of the Pride gains life by creatures plus planeswalkers, and exiles at fifteen over its starting life", who => {
    const [foe] = foesOf(who);
    const ajani = card('Ajani, Strength of the Pride', who, { counters: { loyalty: 5 } });
    const s = board(who, { [who + 'Battlefield']: [ajani, card('Grizzly Bears', who), card('Hill Giant', who)] });
    const gained = activate(s, who, ajani, a => /gain life equal/.test(a.raw || ''));
    expect(gained[who + 'Life']).toBe(43);
    const bears = card('Grizzly Bears', foe), thopter = card('Ornithopter', foe);
    const rich = { ...s, [who + 'Life']: 55, [foe + 'Battlefield']: [bears, thopter] };
    const exiled = activate(rich, who, ajani, a => /15 life more/.test(a.raw || ''));
    expect(live(exiled, ajani)).toBeUndefined();
    expect([bears, thopter].every(c => exiled[foe + 'Exile'].some(x => x.instanceId === c.instanceId))).toBe(true);
    const poor = activate({ ...rich, [who + 'Life']: 50 }, who, ajani, a => /15 life more/.test(a.raw || ''));
    expect(live(poor, ajani)).toBeTruthy();
    expect(live(poor, bears)).toBeTruthy();
  });

  it.each(ENGINE)("%s: Wakening Sun's Avatar destroys every non-Dinosaur creature only when cast from its controller's hand", who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', foe), raptor = card('Ripjaw Raptor', foe), mine = card('Hill Giant', who);
    const avatar = card("Wakening Sun's Avatar", who);
    const s = board(who, { [who + 'Battlefield']: [mine], [foe + 'Battlefield']: [bears, raptor], [who + 'Hand']: [avatar], [who + 'ManaPool']: pool({ W: 3, C: 5 }) });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: avatar.instanceId });
    expect([live(cast, bears), live(cast, mine)]).toEqual([undefined, undefined]);
    expect(live(cast, raptor)).toBeTruthy();
    expect(live(cast, avatar)).toBeTruthy();
    const put = drain(applyMutations({ ...s, [who + 'Hand']: [] , [who + 'Graveyard']: [avatar] }, [{ type: 'MOVE_CARD', cardId: avatar.instanceId, to: 'battlefield', controller: who }], who));
    expect(live(put, bears)).toBeTruthy();
  });

  it.each(ENGINE)('%s: The Endstone sets its controller\'s life total to half the starting life total at the end step', who => {
    const end = life => drain(emitEvent(board(who, { currentPhase: 'end', [who + 'Battlefield']: [card('The Endstone', who)], [who + 'Life']: life }),
      { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
    expect(end(33)[who + 'Life']).toBe(20);
    expect(end(12)[who + 'Life']).toBe(20);
  });

  it.each(ENGINE)('%s: Stinkweed Imp destroys a creature it deals combat damage to', who => {
    const [foe] = foesOf(who);
    const imp = card('Stinkweed Imp', who, { blocking: null }), giant = card('Hill Giant', foe);
    const s = board(foe, { currentPhase: 'combatDamage', priorityPlayer: foe, attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
      [who + 'Battlefield']: [{ ...imp, blocking: giant.instanceId }],
      [foe + 'Battlefield']: [{ ...giant, attacking: true, attackingPlayer: who, tapped: true, blockedBy: [imp.instanceId] }] });
    const after = drain(resolveCombatDamageStep(s));
    expect(live(after, giant)).toBeUndefined();
    expect(after[foe + 'Graveyard'].some(c => c.instanceId === giant.instanceId)).toBe(true);
  });
});
