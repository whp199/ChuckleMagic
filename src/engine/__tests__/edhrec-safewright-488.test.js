// EDHREC cluster 488 — Selfless Safewright: "When this creature enters,
// choose a creature type. Other permanents you control of that type gain
// hexproof and indestructible until end of turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-safewright-488.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const grants = (s, who) => s[who + 'Battlefield'].map(c => [c.name, (c.tempKeywordGrants || []).map(g => g.keyword).sort()]);
const table = who => {
  const safewright = card('Selfless Safewright', who);
  return { safewright, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [card('Llanowar Elves', who), card('Llanowar Elves', who), card('Grizzly Bears', who)],
    [who + 'Hand']: [safewright], [who + 'ManaPool']: pool({ G: 5 }) } };
};

describe('Selfless Safewright (EDHREC cluster 488)', () => {
  it('reads the type choice for the other permanents of the type', () => {
    const entry = compileAbilities(card('Selfless Safewright', 'ai')).find(a => a.kind === 'triggered');
    expect(entry.effects).toEqual([expect.objectContaining({ kind: 'chooseTypePump', scope: 'ownTypeOthers', flags: ['hexproof', 'indestructible'] })]);
  });

  it.each(ENGINE)('%s: chooses the Elves\' type, and the other two Elves gain hexproof and indestructible', who => {
    const { s, safewright } = table(who);
    const done = drain(cast(s, who, safewright));
    expect(grants(done, who)).toEqual([['Llanowar Elves', ['hexproof', 'indestructible']], ['Llanowar Elves', ['hexproof', 'indestructible']],
      ['Grizzly Bears', []], ['Selfless Safewright', []]]);
  });

  it('the human is asked the type, the Elves\' types first, Safewright itself left out', () => {
    const { s, safewright } = table('player');
    let n = cast(human(s, 'player'), 'player', safewright);
    for (let i = 0; i < 5 && !n.stack.at(-1)?.card?.isTrigger; i++) n = resolveScriptedItem(n, n.stack.at(-1)).state;
    const r = resolveScriptedItem(n, n.stack.at(-1));
    const ask = r.requests?.[0];
    expect([ask?.type, ask?.choiceKind, ask?.labels?.slice(0, 2), ask?.sourceCardName]).toEqual(['chooseOne', 'creatureType', ['Druid', 'Elf'], 'Selfless Safewright']);
    const elves = n.playerBattlefield.filter(c => c.name === 'Llanowar Elves').map(c => c.instanceId);
    expect(ask.optionMutations[ask.labels.indexOf('Elf')]).toEqual([{ type: 'GRANT_TEMP', cardIds: elves, tempPower: 0, tempToughness: 0, flags: ['hexproof', 'indestructible'] }]);
    expect(ask.optionMutations[ask.labels.indexOf('Bear')]).toEqual([{ type: 'GRANT_TEMP', cardIds: [n.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId], tempPower: 0, tempToughness: 0, flags: ['hexproof', 'indestructible'] }]);
    expect(ask.optionMutations[ask.labels.indexOf('Warrior')]).toEqual([]);
  });
});
