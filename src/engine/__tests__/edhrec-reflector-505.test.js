// EDHREC cluster 505 — Reflector Mage: "When this creature enters, return
// target creature an opponent controls to its owner's hand. That creature's
// owner can't cast spells with the same name as that creature until your
// next turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-reflector-505.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { canCastNow } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const entry = c => compileAbilities(c).find(a => a.kind === 'triggered');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

describe('Reflector Mage (EDHREC cluster 505)', () => {
  it('reads the bounce, then the lock by name', () => {
    expect(entry(card('Reflector Mage', 'ai')).effects.map(e => e.kind)).toEqual(['bounce', 'nameCastLockTarget']);
  });

  it.each(SEATS)("%s: an opponent's Grizzly Bears goes home, and its owner can't cast a Grizzly Bears until the Mage's controller's next turn", who => {
    const foe = SEATS.find(s => s !== who), mage = card('Reflector Mage', who), bears = card('Grizzly Bears', foe), spare = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [mage], [foe + 'Battlefield']: [bears], [foe + 'Hand']: [spare, giant] };
    const muts = toMutations(entry(mage), { controller: who, sourceCard: mage, state: s, targetId: bears.instanceId });
    const done = applyMutations(s, muts, who, {});
    expect(done[foe + 'Hand'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Hill Giant']);
    const onTheirTurn = { ...done, activePlayer: foe, priorityPlayer: foe, [foe + 'ManaPool']: pool({ G: 2, R: 1, C: 3 }) };
    const refused = canCastNow(spare, onTheirTurn, foe);
    expect([refused.ok, refused.reason]).toEqual([false, `${who.toUpperCase()}'s Reflector Mage: you can't cast spells named "Grizzly Bears" until ${who.toUpperCase()}'s next turn.`]);
    expect(canCastNow(giant, onTheirTurn, foe).ok).toBe(true);
    // The lock ends as the Mage's controller's next turn begins.
    let n = { ...done, currentPhase: 'end' };
    for (let i = 0; i < 200 && !(n.activePlayer === who && n.turnNumber > done.turnNumber); i++) n = progressPhase(n);
    expect([n.activePlayer, (n.nameCastLocks || []).length]).toEqual([who, 0]);
  });
});
