// Spree: "choose one or more", each for its own cost (CR 702.172a), carried out in the printed order (CR 700.2, 608.2c).
import { describe, it, expect } from 'vitest';
import { table, card, cast, act, settle, announce, names, life, human, allowed, idIn } from './r2-rest.fixture';
import { modalChoiceRange, soleModalClause } from '../abilities';
import { answerResolutionChoice } from '../resolutionChoices';

const NONE = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
const giantOnStack = mana => ({ ...announce(table({ ai: { hand: ['Phantom Interference'] }, ai2: { hand: ['Hill Giant'] } }), 'ai2', 'Hill Giant'), priorityPlayer: 'ai', ai2ManaPool: { ...NONE, C: mana } });
describe('both modes of Phantom Interference', () => {
  const both = mana => { const s = giantOnStack(mana); return cast(s, 'Phantom Interference', { chosenModes: [0, 1], targetCardIds: [s.stack.at(-1).instanceId] }); };
  it('make the Spirit and counter a spell that is not paid for', () => {
    const s = both(1);
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Graveyard')]).toEqual([['Spirit Token'], ['Hill Giant']]);
  });
  it('make the Spirit and let a spell be that is paid for', () => {
    const s = both(2);
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield')]).toEqual([['Spirit Token'], ['Hill Giant']]);
  });
  it('a person who has to pay sees the Spirit first', () => {
    const s = human(giantOnStack(2), 'ai2'), r = settle(act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, chosenModes: [0, 1], targetCardIds: [s.stack.at(-1).instanceId] }));
    expect(r.requests[0]).toMatchObject({ type: 'payGate', manaCost: '{2}' });
    expect(r.requests[0].preMutations.map(m => m.type)).toContain('CREATE_TOKEN');
  });
  it('without a spell to counter only the Spirit can be chosen', () => {
    const s = table({ ai: { hand: ['Phantom Interference'] } }), cast2 = more => allowed(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, ...more });
    expect([cast2({ chosenModes: [0] }), cast2({ chosenModes: [0, 1], targetCardIds: [] })]).toEqual([true, false]);
  });
});

describe('both modes of Return the Favor', () => {
  it('turn a spell away and copy it', () => {
    let s = table({ ai: { hand: ['Return the Favor'] }, ai2: { hand: ['Lightning Bolt'], bf: ['Craw Wurm'] } });
    s = { ...announce(s, 'ai2', 'Lightning Bolt', { targetCardId: 'ai' }), priorityPlayer: 'ai' };
    const bolt = s.stack.at(-1).instanceId, r = cast(s, 'Return the Favor', { chosenModes: [0, 1], targetCardIds: [bolt, bolt] });
    expect(r.logHistory.join('\n')).toMatch(/changes target 1 of "Lightning Bolt"[\s\S]*copies "Lightning Bolt"/);
    // 'ai' of its caster's view is the caster: the bolt was aimed at ai2, and neither it nor the copy hits the caster of the Favor.
    expect(life(r, 'ai')).toBe(40);
    expect(names(r, 'ai', 'Graveyard')).toEqual(['Return the Favor']);
  });
  it('ask a person for the new target and for the targets of the copy', () => {
    let s = table({ ai2: { hand: ['Lightning Bolt'], bf: ['Craw Wurm'] } });
    s = announce(s, 'ai2', 'Lightning Bolt', { targetCardId: 'ai' });
    const bolt = s.stack.at(-1).instanceId, favor = card('Return the Favor', 'player');
    s = human({ ...s, playerHand: [], stack: [...s.stack, { instanceId: 'stack_favor', card: favor, controller: 'player', countered: false, chosenModes: [0, 1],
      modeTargets: [{ mode: 0, targetId: bolt }, { mode: 1, targetId: bolt }], targetCardIds: [bolt, bolt] }] }, 'player');
    const first = settle(s);
    expect(first.pendingResolutionChoice).toMatchObject({ resumeKey: 'changeTarget', who: 'player' });
    const wurm = first.pendingResolutionChoice.labels.findIndex(l => /→ Craw Wurm/.test(l));
    const second = answerResolutionChoice(first, wurm);
    expect(second.stack.find(i => i.instanceId === bolt).targetCardId).toBe(idIn(second, 'ai2', 'Battlefield', 'Craw Wurm'));
    expect(second.pendingResolutionChoice).toMatchObject({ resumeKey: 'stackCopyChoice', who: 'player' });
    const done = answerResolutionChoice(second, 0);
    expect(done.stack.map(i => i.card.name)).toEqual(['Lightning Bolt', 'Lightning Bolt']);
    expect(names(done, 'player', 'Graveyard')).toEqual(['Return the Favor']);
  });
});

it('a spree with a decision between its other modes is still cast with one mode', () => {
  const modal = soleModalClause(card('Phantom Interference')), turned = { ...modal, modes: [...modal.modes].reverse() };
  expect(modalChoiceRange(modal, table(), 'ai')).toEqual({ min: 1, max: 2 });
  expect(modalChoiceRange(turned, table(), 'ai')).toEqual({ min: 1, max: 1 });
});
