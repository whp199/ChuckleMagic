// EDHREC cluster 489 — Pain for All: "When this Aura enters, enchanted
// creature deals damage equal to its power to any other target." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-pain-489.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, target) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, targetCardId: target }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = who => {
  const foe = SEATS.find(s => s !== who), wurm = card('Craw Wurm', who), pain = card('Pain for All', who), bears = card('Grizzly Bears', foe);
  return { foe, wurm, pain, bears, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [wurm], [who + 'Hand']: [pain], [who + 'ManaPool']: pool({ R: 3 }), [foe + 'Battlefield']: [bears] } };
};

describe('Pain for All (EDHREC cluster 489)', () => {
  it('reads the entry as the enchanted creature dealing its power to another target', () => {
    const entry = compileAbilities(card('Pain for All', 'ai')).find(a => a.kind === 'triggered');
    expect(entry.effects).toMatchObject([{ kind: 'damageSubjectPower', sourceEnchanted: true, otherTarget: true }]);
  });

  it.each(ENGINE)('%s: Craw Wurm, enchanted, deals 6 to an opponent', who => {
    const { s, pain, wurm, foe } = table(who);
    const done = drain(cast(s, who, pain, wurm.instanceId));
    expect(done[who + 'Battlefield'].find(c => c.name === 'Pain for All')?.attachedTo).toBe(wurm.instanceId);
    const lost = SEATS.filter(x => x !== who).map(x => 40 - done[x + 'Life']);
    expect([lost.reduce((a, b) => a + b, 0), done[who + 'Life'], done[who + 'Battlefield'].find(c => c.name === 'Craw Wurm').damageMarked || 0]).toEqual([6, 40, 0]);
    expect(foe).toBeTruthy();
  });

  it('the human is offered every other target, never Craw Wurm itself', () => {
    const { s, pain, wurm } = table('player');
    let n = cast(human(s, 'player'), 'player', pain, wurm.instanceId);
    for (let i = 0; i < 5 && !n.stack.at(-1)?.card?.isTrigger; i++) n = resolveScriptedItem(n, n.stack.at(-1)).state;
    const ask = resolveScriptedItem(n, n.stack.at(-1)).requests?.[0];
    expect(ask?.type).toBe('chooseOne');
    expect(ask.labels.some(l => /Craw Wurm/.test(l))).toBe(false);
    expect(ask.labels.some(l => /Grizzly Bears/.test(l))).toBe(true);
    expect(ask.labels.every(l => /^Deal 6 /.test(l))).toBe(true);
  });
});
