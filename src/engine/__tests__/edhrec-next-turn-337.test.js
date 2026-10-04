import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-next-turn-337.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { pushSpellToStack } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { computeStatics, costAdjustmentFor } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_nt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const legal = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra }));
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const has = (s, c, kw) => hasKeywordWithStatics(c, kw, computeStatics(s));
// The transformed face of a double-faced card, as the battlefield holds it.
const backFace = c => ({ ...c, ...c.cardFaces[1], name: c.cardFaces[1].name, transformed: true, cardFaces: c.cardFaces });

describe('the reads (EDHREC cluster 337)', () => {
  it('reads each grant until its controller\'s next turn', () => {
    expect(loyalty(card('Vivien, Champion of the Wilds', 'ai'))[0].effects).toMatchObject([{ kind: 'targetGrantUntilNextTurn', target: 'creature', targetMin: 0, keywords: ['reach', 'vigilance'] }]);
    expect(loyalty(card('Dihada, Binder of Wills', 'ai'))[0].effects).toMatchObject([{ kind: 'targetGrantUntilNextTurn', target: 'legendary creature', keywords: ['vigilance', 'lifelink', 'indestructible'] }]);
    const call = compiledSpellEffects(card("Emeria's Call // Emeria, Shattered Skyclave", 'ai')).flatMap(a => a.effects);
    expect(call).toMatchObject([{ kind: 'token', amount: 2 }, { kind: 'massGrantUntilNextTurn', exceptType: 'Angel', keywords: ['indestructible'] }]);
    const hydaelyn = compileAbilities(backFace(card('Venat, Heart of Hydaelyn // Hydaelyn, the Mothercrystal', 'ai'))).find(a => /beginning of combat/i.test(a.trigger || ''));
    expect(hydaelyn.effects.map(e => e.kind)).toEqual(['counter', 'grantItUntilNextTurn', 'conditional']);
  });
});

describe('until your next turn (EDHREC cluster 337)', () => {
  it.each(ENGINE)("%s: Vivien's +1 gives a creature reach and vigilance past the end of the turn", who => {
    const vivien = card('Vivien, Champion of the Wilds', who, { counters: { loyalty: 4 } }), bears = card('Grizzly Bears', who);
    const s = activate(board(who, { [who + 'Battlefield']: [vivien, bears] }), who, vivien, loyalty(vivien)[0], { targetCardId: bears.instanceId });
    const b = on(s, who, bears);
    expect(has(s, b, 'reach') && has(s, b, 'vigilance')).toBe(true);
    expect(b.nextTurnGrants.map(g => g.keyword).sort()).toEqual(['reach', 'vigilance']);
  });

  it.each(ENGINE)("%s: Dihada's +2 picks only a legendary creature", who => {
    const dihada = card('Dihada, Binder of Wills', who, { counters: { loyalty: 5 } }), isamaru = card('Isamaru, Hound of Konda', who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [dihada, isamaru, bears] }), plus = loyalty(dihada)[0];
    expect(legal(s0, who, { type: 'ACTIVATE_ABILITY', cardId: dihada.instanceId, abilityId: plus.id, targetCardId: bears.instanceId })).toBe(false);
    const s = activate(s0, who, dihada, plus, { targetCardId: isamaru.instanceId });
    expect(['vigilance', 'lifelink', 'indestructible'].every(kw => has(s, on(s, who, isamaru), kw))).toBe(true);
  });

  it.each(ENGINE)("%s: Emeria's Call makes two Angels, and its controller's other creatures indestructible", who => {
    const call = card("Emeria's Call // Emeria, Shattered Skyclave", who), bears = card('Grizzly Bears', who), serra = card('Serra Angel', who);
    const s = drain(pushSpellToStack(board(who, { [who + 'Battlefield']: [bears, serra] }), spellItem(call, who)).state);
    const angels = s[who + 'Battlefield'].filter(c => c.isToken && /Angel/.test(c.name));
    expect(angels).toHaveLength(2);
    expect(has(s, on(s, who, bears), 'indestructible')).toBe(true);
    expect(has(s, on(s, who, serra), 'indestructible')).toBe(false);
    expect(angels.some(c => has(s, c, 'indestructible'))).toBe(false);
  });

  it.each(ENGINE)("%s: Hydaelyn's Blessing of Light counters another creature, makes it indestructible, and draws for a legend", who => {
    const hydaelyn = backFace(card('Venat, Heart of Hydaelyn // Hydaelyn, the Mothercrystal', who)), isamaru = card('Isamaru, Hound of Konda', who);
    const s = step(board(who, { [who + 'Battlefield']: [hydaelyn, isamaru] }), 'beginCombat', who);
    const i = on(s, who, isamaru);
    expect(i.counters['+1/+1']).toBe(1);
    expect(has(s, i, 'indestructible')).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(1);
    const plain = backFace(card('Venat, Heart of Hydaelyn // Hydaelyn, the Mothercrystal', who)), bears = card('Grizzly Bears', who);
    const t = step(board(who, { [who + 'Battlefield']: [plain, bears] }), 'beginCombat', who);
    expect(on(t, who, bears).counters['+1/+1']).toBe(1);
    expect(t[who + 'Hand']).toHaveLength(0);
  });
});

describe("Ral, Leyline Prodigy (EDHREC cluster 337)", () => {
  it.each(ENGINE)("%s: its +1 makes its controller's instants and sorceries cost {1} less until its next turn", who => {
    const ral = { ...backFace(card('Ral, Monsoon Mage // Ral, Leyline Prodigy', who)), counters: { loyalty: 4 } };
    const s = activate(board(who, { [who + 'Battlefield']: [ral] }), who, ral, loyalty(ral)[0]);
    const foe = SEATS.find(x => x !== who);
    expect(costAdjustmentFor(card('Lightning Bolt', who), s, who)).toBe(-1);
    expect(costAdjustmentFor(card('Grizzly Bears', who), s, who)).toBe(0);
    expect(costAdjustmentFor(card('Lightning Bolt', foe), s, foe)).toBe(0);
  });
});

describe('the human decides (EDHREC cluster 337)', () => {
  it("is offered Vivien's +1 with up to one target", () => {
    const vivien = card('Vivien, Champion of the Wilds', 'player', { counters: { loyalty: 4 } });
    const s = human(board('player', { playerBattlefield: [vivien, card('Grizzly Bears', 'player')] }), 'player');
    expect(compileAbilities(vivien, computeStatics(s)).filter(a => a.kind === 'loyalty')[0].effects[0].targetMin).toBe(0);
  });
});
