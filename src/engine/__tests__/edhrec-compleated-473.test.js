// EDHREC cluster 473 — compleated, and Nissa, Ascended Animist. Compleated
// ({G/P} paid with life: two fewer loyalty counters for each); Nissa's "+1:
// Create an X/X green Phyrexian Horror creature token, where X is Nissa's
// loyalty." and "−7: Until end of turn, creatures you control get +1/+1 for
// each Forest you control and gain trample." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-compleated-473.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cq_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const board = (who, over) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const walker = (s, who, name) => s[who + 'Battlefield'].find(c => c.name === name);
const loyaltyAbility = (c, cost) => compileAbilities(c).find(a => a.costs?.[0]?.kind === 'loyalty' && a.costs[0].amount === cost);

describe('Compleated, and Nissa, Ascended Animist (EDHREC cluster 473)', () => {
  it.each(ENGINE)('%s: Nissa enters with 7 loyalty paid in mana, 3 with both {G/P} paid with life', who => {
    for (const [mana, loyalty, life] of [[{ G: 4, C: 3 }, 7, 40], [{ G: 2, C: 3 }, 3, 36]]) {
      const nissa = card('Nissa, Ascended Animist', who);
      const done = act(board(who, { [who + 'Hand']: [nissa], [who + 'ManaPool']: pool(mana) }), who, { type: 'CAST_SPELL', cardId: nissa.instanceId });
      expect([walker(done, who, 'Nissa, Ascended Animist')?.counters.loyalty, done[who + 'Life']]).toEqual([loyalty, life]);
      expect(walker(done, who, 'Nissa, Ascended Animist')?.phyrexianLifePaid).toBeUndefined();
    }
  });

  it.each(ENGINE)('%s: Vraska, Betrayal\'s Sting enters with 4 loyalty with its {B/P} paid with life', who => {
    const vraska = card("Vraska, Betrayal's Sting", who);
    const done = act(board(who, { [who + 'Hand']: [vraska], [who + 'ManaPool']: pool({ B: 1, C: 4 }) }), who, { type: 'CAST_SPELL', cardId: vraska.instanceId });
    expect([walker(done, who, "Vraska, Betrayal's Sting")?.counters.loyalty, done[who + 'Life']]).toEqual([4, 38]);
  });

  it.each(ENGINE)("%s: Nissa's +1 makes a Phyrexian Horror the size of her loyalty", who => {
    const nissa = card('Nissa, Ascended Animist', who, { counters: { loyalty: 3 } });
    const done = act(board(who, { [who + 'Battlefield']: [nissa] }), who, { type: 'ACTIVATE_ABILITY', cardId: nissa.instanceId, abilityId: loyaltyAbility(nissa, 1).id });
    const horror = done[who + 'Battlefield'].find(c => c.isToken && /Horror/.test(c.typeLine || c.name || ''));
    expect([Number(horror?.power), Number(horror?.toughness)]).toEqual([4, 4]);
  });

  it.each(ENGINE)("%s: Nissa's −7 gives its controller's creatures +1/+1 for each Forest they control, and trample", who => {
    const nissa = card('Nissa, Ascended Animist', who, { counters: { loyalty: 7 } }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [nissa, bears, card('Forest', who), card('Forest', who), card('Forest', who)] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: nissa.instanceId, abilityId: loyaltyAbility(nissa, -7).id });
    const live = done[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId);
    expect([effectiveStats(done, live).power, effectiveStats(done, live).toughness]).toEqual([5, 5]);
    expect(hasKeywordWithStatics(live, 'trample', computeStatics(done))).toBe(true);
  });
});
