// EDHREC cluster 452 — Alseid of Life's Bounty: "{1}, Sacrifice this
// creature: Target creature or enchantment you control gains protection from
// the color of your choice until end of turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-alseid-452.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_al_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const live = (s, seat, id) => (s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);

describe("Alseid of Life's Bounty (EDHREC cluster 452)", () => {
  it.each(ENGINE)('%s: an enchantment or a creature its controller controls gains protection from a color; an artifact is not a legal target', who => {
    for (const name of ['Rhystic Study', 'Grizzly Bears']) {
      const alseid = card("Alseid of Life's Bounty", who), target = card(name, who), ability = compileAbilities(alseid).find(a => a.kind === 'activated');
      const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [alseid, target], [who + 'ManaPool']: pool({ C: 1 }) };
      const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: alseid.instanceId, abilityId: ability.id, targetCardId: target.instanceId });
      expect(live(done, who, alseid.instanceId)).toBeUndefined();
      expect(live(done, who, target.instanceId).tempProtection).toHaveLength(1);
    }
    const alseid = card("Alseid of Life's Bounty", who), ring = card('Sol Ring', who), ability = compileAbilities(alseid).find(a => a.kind === 'activated');
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [alseid, ring], [who + 'ManaPool']: pool({ C: 1 }) };
    expect(validateAiAction(viewFor(s, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: alseid.instanceId, abilityId: ability.id, targetCardId: ring.instanceId }, who, 'ai')).ok).toBe(false);
  });
});
