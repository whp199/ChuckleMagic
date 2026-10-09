// EDHREC cluster 441 — damage dealt to you. Darien, King of Kjeldor:
// "Whenever you're dealt damage, you may create that many 1/1 white Soldier
// creature tokens." Dissipation Field: "Whenever a permanent deals damage to
// you, return it to its owner's hand." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-damaged-441.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_dm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const soldiers = (s, seat) => (s[seat + 'Battlefield'] || []).filter(c => /Soldier/.test(c.name)).length;
const names = (s, seat, zone) => (s[seat + zone] || []).map(c => c.name).sort();

describe('Damage dealt to you (EDHREC cluster 441)', () => {
  it.each(ENGINE)('%s: Darien makes a Soldier for each damage its controller is dealt, and none for damage to another player', who => {
    const foe = foeOf(who), bolt = card('Lightning Bolt', foe), bolt2 = card('Lightning Bolt', foe);
    const s = table(foe, { [who + 'Battlefield']: [card('Darien, King of Kjeldor', who)], [foe + 'Hand']: [bolt, bolt2], [foe + 'ManaPool']: pool({ R: 2 }) });
    const hit = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who });
    expect([hit[who + 'Life'], soldiers(hit, who)]).toEqual([37, 3]);
    const other = SEATS.find(x => x !== who && x !== foe);
    const missed = act(hit, foe, { type: 'CAST_SPELL', cardId: bolt2.instanceId, targetCardId: other });
    expect([missed[other + 'Life'], soldiers(missed, who)]).toEqual([37, 3]);
  });

  it.each(ENGINE)('%s: Dissipation Field returns the creature that dealt its controller damage, never a spell', who => {
    const foe = foeOf(who), giant = card('Hill Giant', foe), bolt = card('Lightning Bolt', foe);
    const s = table(foe, { [who + 'Battlefield']: [card('Dissipation Field', who)], [foe + 'Battlefield']: [giant], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) });
    // The Giant attacks Dissipation Field's controller, unblocked.
    const combat = { ...s, currentPhase: 'declareBlockers', blocksDeclared: true, [foe + 'Battlefield']: [{ ...giant, attacking: true, tapped: true, attackingPlayer: who, blockedBy: [] }] };
    const struck = drain(resolveCombatDamageStep(drain(finishBlockDeclarations(combat))));
    expect([struck[who + 'Life'], names(struck, foe, 'Hand')]).toEqual([37, ['Hill Giant', 'Lightning Bolt']]);
    const bolted = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who });
    expect([bolted[who + 'Life'], names(bolted, foe, 'Battlefield'), bolted.stack.length]).toEqual([37, ['Hill Giant'], 0]);
  });
});
