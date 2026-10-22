// EDHREC cluster 524 — Wear Down: "Gift a card … Destroy target artifact or
// enchantment. If the gift was promised, instead destroy two target
// artifacts and/or enchantments." Promised, the spell has two targets
// instead of one (CR 601.2c); the promised opponent draws first, then both
// are destroyed, and one gone by then leaves the other destroyed (CR
// 608.2b). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-weardown-524.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compiledSpellEffects, compiledSpellTargetSpec, fixedSpellTargetSpec } from '../abilities';
import { fixedTargetCandidates, fixedTargetSelection } from '../fixedTargets';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_wd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name).sort();
// The engine seat's own plan on its view, applied as it would be, read back in real seats.
const planned = (s, who) => swapAction(generateDummyActions(viewFor(s, who)).actions.find(a => a.type === 'CAST_SPELL'), who, 'ai');
const apply = (s, who, action) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
// Three opponents: `foe` with Propaganda, a Sol Ring and Grizzly Bears;
// `other` (at 30 life) and `third` (at 25) with Craw Wurm each; the caster
// its own Sol Ring. Every library holds Islands to draw.
const table = (who, { foeCards = ['Propaganda', 'Sol Ring', 'Grizzly Bears'] } = {}) => {
  const [foe, other, third] = SEATS.filter(s => s !== who);
  const wear = card('Wear Down', who), mine = card('Sol Ring', who);
  const foes = foeCards.map(n => card(n, foe));
  return { foe, other, third, wear, mine, foes, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', [card('Island', seat), card('Island', seat)]])),
    [who + 'Battlefield']: [mine, card('Forest', who)], [who + 'Hand']: [wear], [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 },
    [foe + 'Battlefield']: foes, [other + 'Battlefield']: [card('Craw Wurm', other)], [third + 'Battlefield']: [card('Craw Wurm', third)],
    [other + 'Life']: 30, [third + 'Life']: 25 } };
};
// The human's Wear Down on the stack (out of their hand), aimed and promised as the cast session left it.
const cast = (s, c, targetCardIds, giftPromised) => ({ ...s, playerHand: [], stack: [{ instanceId: 'stack_wear', controller: 'player', countered: false, targetCardIds, targetCardId: targetCardIds[0], card: { ...c, giftPromised } }] });

describe('Wear Down (EDHREC cluster 524)', () => {
  it('reads one destroy whose promised form takes two artifacts and/or enchantments instead', () => {
    const c = card('Wear Down', 'ai');
    expect(compiledSpellEffects(c)).toMatchObject([{ kind: 'spell', effects: [{ kind: 'destroy', target: 'artifact or enchantment' }] }]);
    expect([compiledSpellTargetSpec(c)?.hint, fixedSpellTargetSpec(c), fixedSpellTargetSpec({ ...c, giftPromised: false })]).toEqual(['artifact or enchantment', null, null]);
    expect(compiledSpellEffects({ ...c, giftPromised: 'ai2' })).toMatchObject([{ kind: 'spell', effects: [{ kind: 'fixedTargets', action: 'destroy', types: ['artifact', 'enchantment'], min: 2, max: 2 }] }]);
    expect(fixedSpellTargetSpec({ ...c, giftPromised: 'ai2' })).toMatchObject({ action: 'destroy', min: 2, max: 2 });
  });

  it.each(ENGINE)('%s: with two opposing artifacts/enchantments it promises the gift — the poorest bystander draws first, then Propaganda and Sol Ring are destroyed', who => {
    const { s, foe, other, third, wear, foes } = table(who);
    const action = planned(s, who);
    expect(action).toMatchObject({ cardId: wear.instanceId, giftPromised: third });
    expect([...action.targetCardIds].sort()).toEqual([foes[0].instanceId, foes[1].instanceId].sort());
    expect(validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok).toBe(true);
    const done = apply(s, who, action);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard'])]).toEqual([['Grizzly Bears'], ['Propaganda', 'Sol Ring']]);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), done[who + 'ManaPool'].G]).toEqual([['Forest', 'Sol Ring'], ['Wear Down'], 0]);
    expect([done[third + 'Hand'].length, done[other + 'Hand'].length, done[foe + 'Hand'].length]).toEqual([1, 0, 0]);
    const lines = done.logHistory, gift = lines.findIndex(l => /\[Gift\] "Wear Down"/.test(l));
    expect(gift).toBeGreaterThan(-1);
    expect(lines.findIndex(l => /Propaganda/.test(l) && /destroy|graveyard/i.test(l))).toBeGreaterThan(gift);
  });

  it.each(ENGINE)('%s: the gift goes to the opponent controlling neither pick (Propaganda and Glorious Anthem, mana value 3 over Sol Ring\'s 1)', who => {
    const { s: base, foe, other, third, foes } = table(who);
    const anthem = card('Glorious Anthem', other);
    const s = { ...base, [other + 'Battlefield']: [...base[other + 'Battlefield'], anthem], [third + 'Life']: 40 };
    const action = planned(s, who);
    expect([action.giftPromised, [...action.targetCardIds].sort()]).toEqual([third, [foes[0].instanceId, anthem.instanceId].sort()]);
    const done = apply(s, who, action);
    expect([names(done[foe + 'Battlefield']), names(done[other + 'Battlefield']), done[third + 'Hand'].length]).toEqual([['Grizzly Bears', 'Sol Ring'], ['Craw Wurm'], 1]);
  });

  it.each(ENGINE)('%s: with one opposing artifact or enchantment it promises nothing and destroys that one', who => {
    const { s, foe, wear } = table(who, { foeCards: ['Propaganda', 'Grizzly Bears'] });
    const action = planned(s, who);
    expect(action).toMatchObject({ cardId: wear.instanceId, giftPromised: false, targetCardId: s[foe + 'Battlefield'][0].instanceId });
    const done = apply(s, who, action);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), names(done[who + 'Battlefield'])]).toEqual([['Grizzly Bears'], ['Propaganda'], ['Forest', 'Sol Ring']]);
    expect(SEATS.map(seat => done[seat + 'Hand'].length)).toEqual(SEATS.map(() => 0));
    expect(done.logHistory.some(l => /\[Gift\]/.test(l))).toBe(false);
  });

  it.each(ENGINE)('%s: held while no opponent controls an artifact or enchantment', who => {
    const { s } = table(who, { foeCards: ['Grizzly Bears'] });
    expect(planned(s, who)).toBeUndefined();
  });

  it('the human, promised, picks any two artifacts and/or enchantments — exactly two — and the promised opponent draws first', () => {
    const { s: base, wear, mine, foes } = table('player');
    const s = human(base, 'player'), promised = { ...wear, giftPromised: 'ai3' };
    expect(names(fixedTargetCandidates(s, promised, 'player'))).toEqual(['Propaganda', 'Sol Ring', 'Sol Ring']);
    const [study, ring] = foes;
    expect([[study.instanceId], [study.instanceId, ring.instanceId, mine.instanceId], [study.instanceId, study.instanceId], [study.instanceId, foes[2].instanceId], [study.instanceId, mine.instanceId]]
      .map(ids => fixedTargetSelection(s, promised, 'player', ids))).toEqual([false, false, false, false, true]);
    const done = drain(cast(s, wear, [study.instanceId, mine.instanceId], 'ai3'));
    expect([names(done.aiBattlefield), names(done.aiGraveyard), names(done.playerBattlefield), names(done.playerGraveyard), done.ai3Hand.length])
      .toEqual([['Grizzly Bears', 'Sol Ring'], ['Propaganda'], ['Forest'], ['Sol Ring', 'Wear Down'], 1]);
  });

  it('the human, unpromised, destroys the one target; nobody draws', () => {
    const { s: base, wear, foes } = table('player');
    const done = drain(cast(human(base, 'player'), wear, [foes[1].instanceId], false));
    expect([names(done.aiBattlefield), names(done.aiGraveyard), SEATS.map(seat => done[seat + 'Hand'].length)]).toEqual([['Grizzly Bears', 'Propaganda'], ['Sol Ring'], [0, 0, 0, 0]]);
  });

  it('one target gone before it resolves: the gift and the other destroy still happen (CR 608.2b); both gone, it does not resolve and gives nothing', () => {
    const { s: base, wear, mine, foes } = table('player');
    const s = human(base, 'player'), [study, ring] = foes;
    const one = drain(cast({ ...s, aiBattlefield: s.aiBattlefield.filter(c => c !== study) }, wear, [study.instanceId, ring.instanceId], 'ai2'));
    expect([names(one.aiBattlefield), names(one.aiGraveyard), one.ai2Hand.length]).toEqual([['Grizzly Bears'], ['Sol Ring'], 1]);
    const none = drain(cast({ ...s, aiBattlefield: s.aiBattlefield.filter(c => c !== study), playerBattlefield: s.playerBattlefield.filter(c => c !== mine) },
      wear, [study.instanceId, mine.instanceId], 'ai2'));
    expect([none.ai2Hand.length, names(none.playerGraveyard), none.logHistory.some(l => /\[Fizzle\] "Wear Down"/.test(l)), none.logHistory.some(l => /\[Gift\]/.test(l))])
      .toEqual([0, ['Wear Down'], true, false]);
  });

  it('an indestructible target survives; the other is destroyed', () => {
    const { s: base, wear, foes } = table('player');
    const ingot = card('Darksteel Ingot', 'ai2');
    const s = human({ ...base, ai2Battlefield: [...base.ai2Battlefield, ingot] }, 'player');
    const done = drain(cast(s, wear, [foes[0].instanceId, ingot.instanceId], 'ai3'));
    expect([names(done.ai2Battlefield), names(done.aiGraveyard), done.ai3Hand.length]).toEqual([['Craw Wurm', 'Darksteel Ingot'], ['Propaganda'], 1]);
  });

  it.each(ENGINE)('%s: the validator holds the promised cast to two targets and the printed one to one', who => {
    const { s, foe, foes, wear, mine } = table(who);
    const ask = action => validateAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: wear.instanceId, ...action }, who, 'ai'));
    expect(ask({ giftPromised: foe, targetCardIds: [foes[0].instanceId] }).ok).toBe(false);
    expect(ask({ giftPromised: foe, targetCardIds: [foes[0].instanceId, foes[2].instanceId] }).ok).toBe(false);
    expect(ask({ giftPromised: foe, targetCardIds: [foes[0].instanceId, mine.instanceId] }).ok).toBe(true);
    expect(ask({ giftPromised: false, targetCardId: foes[0].instanceId }).ok).toBe(true);
    expect(ask({ giftPromised: false, targetCardId: foes[2].instanceId }).ok).toBe(false);
  });
});
