// EDHREC cluster 493 — Pemmin's Aura: "{1}: Enchanted creature gets +1/-1 or
// -1/+1 until end of turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-pemmin-493.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pa_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const choiceAbility = c => compileAbilities(c).find(a => a.effects?.[0]?.kind === 'chooseOne');
const table = (who, host) => {
  const creature = card(host, who), aura = card("Pemmin's Aura", who, { attachedTo: null });
  aura.attachedTo = creature.instanceId;
  return { creature, aura, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [creature, aura], [who + 'ManaPool']: pool({ C: 1 }) } };
};
const activate = (s, who, aura) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: aura.instanceId, abilityId: choiceAbility(aura).id });
const statsOf = (s, who, c) => { const e = effectiveStats(s, s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId)); return [e.power, e.toughness]; };

describe("Pemmin's Aura (EDHREC cluster 493)", () => {
  it('reads the two pumps as a choice', () => {
    expect(choiceAbility(card("Pemmin's Aura", 'ai')).effects[0]).toMatchObject({ kind: 'chooseOne', labels: ['+1/-1', '-1/+1'], pickBy: 'hostSurvives' });
  });

  it.each(ENGINE)('%s: Grizzly Bears takes +1/-1; Llanowar Elves, which it would kill, -1/+1', who => {
    const bears = table(who, 'Grizzly Bears');
    expect(statsOf(drain(activate(bears.s, who, bears.aura)), who, bears.creature)).toEqual([3, 1]);
    const elves = table(who, 'Llanowar Elves');
    const done = drain(activate(elves.s, who, elves.aura));
    expect([statsOf(done, who, elves.creature), done.logHistory.some(l => /chooses “-1\/\+1”/.test(l))]).toEqual([[0, 2], true]);
  });

  it('the human chooses either', () => {
    const { s, aura } = table('player', 'Grizzly Bears');
    const onStack = activate(human(s, 'player'), 'player', aura);
    const ask = resolveScriptedItem(onStack, onStack.stack.at(-1)).requests?.[0];
    expect([ask?.type, ask?.labels, ask?.min]).toEqual(['chooseOne', ['+1/-1', '-1/+1'], 1]);
  });
});
