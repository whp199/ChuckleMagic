// EDHREC cluster 454 — Tamiyo, Field Researcher: "−2: Tap up to two target
// nonland permanents. They don't untap during their controller's next untap
// step." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-tamiyo-454.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const minusTwo = c => compileAbilities(c).find(a => a.kind === 'loyalty' && a.costs?.[0]?.amount === -2);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);

describe('Tamiyo, Field Researcher (EDHREC cluster 454)', () => {
  it('reads up to two nonland permanents, kept tapped, as a target spec of its own', () => {
    const ab = minusTwo(card('Tamiyo, Field Researcher', 'ai'));
    expect(ab.effects).toMatchObject([{ kind: 'fixedTargets', action: 'tap', min: 0, max: 2, types: ['nonland permanent'], skipNextUntap: true }]);
    expect(triggerTargetSpec(ab)).toMatchObject({ zone: 'battlefield', min: 0, max: 2, tapping: true });
  });

  it.each(ENGINE)('%s: the −2 taps two of an opponent\'s nonland permanents, which skip their next untap', who => {
    const foe = foeOf(who), tamiyo = card('Tamiyo, Field Researcher', who, { counters: { loyalty: 4 } }), ring = card('Sol Ring', foe), giant = card('Hill Giant', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [tamiyo], [foe + 'Battlefield']: [ring, giant, card('Island', foe)] };
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tamiyo.instanceId, abilityId: minusTwo(tamiyo).id, targetCardIds: [ring.instanceId, giant.instanceId] });
    expect([ring, giant].map(c => [on(done, foe, c).tapped, on(done, foe, c).skipNextUntap])).toEqual([[true, true], [true, true]]);
    expect(on(done, who, tamiyo).counters.loyalty).toBe(2);
  });

  it.each(ENGINE)('%s: an engine seat aims at an opponent\'s two most valuable untapped nonland permanents, never a land or its own', who => {
    const foe = foeOf(who), tamiyo = card('Tamiyo, Field Researcher', who, { counters: { loyalty: 4 } }), angel = card('Serra Angel', foe), giant = card('Hill Giant', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [tamiyo, card('Sol Ring', who)],
      [foe + 'Battlefield']: [card('Island', foe), angel, giant, card('Sol Ring', foe, { tapped: true })] };
    const pick = aiSingleTargetFor(s, who, minusTwo(tamiyo), tamiyo);
    expect([...pick.targetCardIds].sort()).toEqual([angel.instanceId, giant.instanceId].sort());
  });
});
