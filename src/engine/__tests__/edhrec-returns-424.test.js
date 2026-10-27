// EDHREC cluster 424 — graveyard returns: Meren of Clan Nel Toth's end-step
// return, to the battlefield while the card's mana value is at most its
// controller's experience counters and to the hand otherwise; and Faith &
// Grief's (Ishgard, the Holy See's adventure) up to two artifact and/or
// enchantment cards. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-returns-424.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { announceZoneTargets } from '../zoneTargets';
import { groupedTargetSpecs, groupedTargetSelection, chooseGroupedTargets } from '../groupedTargets';
import { adventureFaceCard } from '../castFaces';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_rt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'end' }), ...over });
const endStep = (s, who) => drain(announceZoneTargets(emitEvent(s, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state));
const counters = (who, n) => ({ playerCounters: { [who]: { experience: n } } });

describe('graveyard returns (EDHREC cluster 424)', () => {
  it.each(ENGINE)('%s: Meren returns Grizzly Bears to the battlefield with two experience counters, and Hill Giant to the hand with none', who => {
    const meren = card('Meren of Clan Nel Toth', who);
    const two = endStep(table(who, { [who + 'Battlefield']: [meren], [who + 'Graveyard']: [card('Hill Giant', who), card('Grizzly Bears', who)], ...counters(who, 2) }), who);
    expect(two[who + 'Battlefield'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Meren of Clan Nel Toth']);
    expect(two[who + 'Graveyard'].map(c => c.name)).toEqual(['Hill Giant']);
    const none = endStep(table(who, { [who + 'Battlefield']: [meren], [who + 'Graveyard']: [card('Hill Giant', who)] }), who);
    expect([none[who + 'Hand'].map(c => c.name), none[who + 'Graveyard'].length, none[who + 'Battlefield'].length]).toEqual([['Hill Giant'], 0, 1]);
    // Four counters: Hill Giant itself comes back to the battlefield.
    const four = endStep(table(who, { [who + 'Battlefield']: [meren], [who + 'Graveyard']: [card('Hill Giant', who)], ...counters(who, 4) }), who);
    expect(four[who + 'Battlefield'].map(c => c.name).sort()).toEqual(['Hill Giant', 'Meren of Clan Nel Toth']);
  });

  // Play report 2026-10-27 — with nothing in the graveyard the trigger has no
  // legal target and CR 603.3d takes it off the stack; the log said it was
  // "pushed onto the Stack", and then the stack was empty and nothing more
  // was said. The human's seat too: the removal comes before its picker.
  it.each(SEATS)('%s: Meren with an empty graveyard — the trigger is removed, and the log says so once', who => {
    const base = table(who, { [who + 'Battlefield']: [card('Meren of Clan Nel Toth', who)] });
    const s = who === 'player' ? human(base, 'player') : base;
    // The event announces its own triggers' targets as it stacks them.
    const after = emitEvent(s, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state;
    expect(after.stack).toEqual([]);
    expect(after.pendingZoneTarget).toBeFalsy();
    expect(after.logHistory.slice(-2)).toEqual([
      '[Trigger] "Meren of Clan Nel Toth" end-step trigger(s) pushed onto the Stack.',
      '[Trigger] "Meren of Clan Nel Toth" has no legal target and is removed from the Stack.'
    ]);
    expect(announceZoneTargets(after).logHistory).toEqual(after.logHistory);
  });

  it.each(ENGINE)('%s: Faith & Grief returns Sol Ring and Pacifism to the hand, never a creature or the same card twice', who => {
    const ishgard = card('Ishgard, the Holy See // Faith & Grief', who), face = adventureFaceCard(ishgard);
    const ring = card('Sol Ring', who), pacifism = card('Pacifism', who), bears = card('Grizzly Bears', who);
    const s = fourSeatState({ [who + 'Graveyard']: [ring, pacifism, bears] });
    expect(groupedTargetSpecs(face)).toHaveLength(2);
    expect(groupedTargetSelection(s, face, who, [{ group: 0, targetId: ring.instanceId }, { group: 1, targetId: pacifism.instanceId }])).toBe(true);
    expect(groupedTargetSelection(s, face, who, [{ group: 0, targetId: bears.instanceId }])).toBe(false);
    expect(groupedTargetSelection(s, face, who, [{ group: 0, targetId: ring.instanceId }, { group: 1, targetId: ring.instanceId }])).toBe(false);
    const groups = chooseGroupedTargets(s, face, who);
    expect(groups.map(g => g.targetId).sort()).toEqual([ring.instanceId, pacifism.instanceId].sort());
    const item = { instanceId: 'stack_faith', card: face, controller: who, targetGroups: groups, targetCardIds: groups.map(g => g.targetId), targetCardId: groups[0].targetId, countered: false };
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, { forceStackTriggers: true });
    expect(r.handled).toBe(true);
    expect(r.state[who + 'Hand'].map(c => c.name).sort()).toEqual(['Pacifism', 'Sol Ring']);
    expect(r.state[who + 'Graveyard'].map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});
