// EDHREC cluster 468 — Satsuki, the Living Lore: "{T}: Put a lore counter on
// each Saga you control. Activate only as a sorcery." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-satsuki-468.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const lore = (s, who, c) => normalizeCounters(s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId) || {}).lore || 0;

describe('Satsuki, the Living Lore (EDHREC cluster 468)', () => {
  it.each(ENGINE)("%s: puts a lore counter on each of its controller's Sagas, and History of Benalia's chapter II makes a Knight", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', satsuki = card('Satsuki, the Living Lore', who), benalia = card('History of Benalia', who, { counters: { lore: 1 } });
    const reborn = card('The Eldest Reborn', foe, { counters: { lore: 1 } });
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [satsuki, benalia], [foe + 'Battlefield']: [reborn] };
    const ability = compileAbilities(satsuki).find(a => a.effects?.[0]?.counterType === 'lore');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: satsuki.instanceId, abilityId: ability.id });
    expect(lore(done, who, benalia)).toBe(2);
    expect(lore(done, foe, reborn)).toBe(1);
    expect(done[who + 'Battlefield'].filter(c => /Knight/.test(c.name || '')).length).toBe(1);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === satsuki.instanceId).tapped).toBe(true);
  });

  it.each(ENGINE)('%s: only as a sorcery', who => {
    const satsuki = card('Satsuki, the Living Lore', who), benalia = card('History of Benalia', who, { counters: { lore: 1 } });
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'combat' }), [who + 'Battlefield']: [satsuki, benalia] };
    const ability = compileAbilities(satsuki).find(a => a.effects?.[0]?.counterType === 'lore');
    expect(validateAiAction(...view(s, who, { type: 'ACTIVATE_ABILITY', cardId: satsuki.instanceId, abilityId: ability.id })).ok).toBe(false);
  });
});
