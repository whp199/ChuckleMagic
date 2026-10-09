// EDHREC cluster 435 — Nissa, Who Shakes the World's +1: "Put three +1/+1
// counters on up to one target noncreature land you control. Untap it. It
// becomes a 0/0 Elemental creature with vigilance and haste that's still a
// land." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-nissa-435.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ns_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe("Nissa, Who Shakes the World's +1 (EDHREC cluster 435)", () => {
  it.each(ENGINE)('%s: a tapped Forest is untapped and becomes a 3/3 Elemental creature land with vigilance and haste', who => {
    const nissa = card('Nissa, Who Shakes the World', who, { counters: { loyalty: 5 } }), forest = card('Forest', who, { tapped: true });
    const plus = compileAbilities(nissa).filter(a => a.kind === 'loyalty')[0];
    const done = act(table(who, { [who + 'Battlefield']: [nissa, forest] }), who, { type: 'ACTIVATE_ABILITY', cardId: nissa.instanceId, abilityId: plus.id, targetCardId: forest.instanceId });
    const land = done[who + 'Battlefield'].find(c => c.instanceId === forest.instanceId), statics = computeStatics(done);
    const stats = effectiveStats(done, land);
    expect([stats.power, stats.toughness, land.tapped]).toEqual([3, 3, false]);
    expect(/\bcreature\b/i.test(effectiveTypeLine(land, statics)) && /\bland\b/i.test(effectiveTypeLine(land, statics)) && /\bElemental\b/.test(effectiveTypeLine(land, statics))).toBe(true);
    expect(['vigilance', 'haste'].map(k => hasKeywordWithStatics(land, k, statics))).toEqual([true, true]);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === nissa.instanceId)?.counters?.loyalty).toBe(6);
  });
});
