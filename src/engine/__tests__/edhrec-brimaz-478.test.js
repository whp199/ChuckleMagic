// EDHREC cluster 478 — Brimaz, King of Oreskos: "Whenever Brimaz blocks a
// creature, create a 1/1 white Cat Soldier creature token with vigilance
// that's blocking that creature." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-brimaz-478.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bz_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const combat = (who, attacker, foe, blockers) => ({
  ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareBlockers' }), blocksDeclared: true,
  [who + 'Battlefield']: [{ ...attacker, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: blockers.map(b => b.instanceId) }],
  [foe + 'Battlefield']: blockers.map(b => ({ ...b, blocking: attacker.instanceId }))
});

describe('Brimaz, King of Oreskos (EDHREC cluster 478)', () => {
  it.each(ENGINE)("%s's attacking Craw Wurm, blocked by Brimaz, is blocked by a new Cat Soldier too, and the pair kills it", who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', who), brimaz = card('Brimaz, King of Oreskos', foe);
    const done = drain(finishBlockDeclarations(combat(who, wurm, foe, [brimaz])));
    const cat = done[foe + 'Battlefield'].find(c => c.isToken && /Cat Soldier/.test(c.typeLine || c.name || ''));
    expect(cat?.blocking).toBe(wurm.instanceId);
    expect(live(done, wurm.instanceId).blockedBy).toEqual([brimaz.instanceId, cat.instanceId]);
    const fought = drain(resolveCombatDamageStep({ ...done, currentPhase: 'combatDamage', blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) }));
    expect(live(fought, wurm.instanceId)).toBeUndefined();
  });
});
