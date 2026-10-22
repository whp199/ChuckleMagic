// EDHREC cluster 497 — Garruk, Cursed Huntsman's 0: "Create two 2/2 black and
// green Wolf creature tokens with "When this token dies, put a loyalty
// counter on each Garruk you control."" Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-garruk-497.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const loyalty = (s, who) => normalizeCounters(s[who + 'Battlefield'].find(c => /^Garruk/.test(c.name))).loyalty;

describe('Garruk, Cursed Huntsman (EDHREC cluster 497)', () => {
  it('reads the Wolves with their death trigger, a loyalty counter on each Garruk', () => {
    const zero = compileAbilities(card('Garruk, Cursed Huntsman', 'ai')).find(a => a.kind === 'loyalty');
    expect(zero.effects[0]).toMatchObject({ kind: 'token', amount: 2, subtype: 'Wolf', rulesText: 'When this token dies, put a loyalty counter on each Garruk you control.' });
  });

  it.each(ENGINE)('%s: the 0 makes two Wolves; one dies, and Garruk gains a loyalty counter, a Bears beside it nothing', who => {
    const garruk = card('Garruk, Cursed Huntsman', who, { counters: { loyalty: 5 } });
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [garruk, card('Grizzly Bears', who)] };
    const zero = compileAbilities(garruk).find(a => a.kind === 'loyalty');
    const made = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: garruk.instanceId, abilityId: zero.id }));
    const wolves = made[who + 'Battlefield'].filter(c => /Wolf/.test(c.name));
    expect([wolves.length, loyalty(made, who)]).toEqual([2, 5]);
    const died = drain(applyMutations(made, [{ type: 'MOVE_CARD', cardId: wolves[0].instanceId, to: 'graveyard', controller: who, destroy: true }], who, { forceStackTriggers: true }));
    expect([loyalty(died, who), normalizeCounters(died[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears')).loyalty || 0]).toEqual([6, 0]);
  });
});
