// EDHREC cluster 528 — Kozilek, the Great Distortion: "Discard a card with
// mana value X: Counter target spell with mana value X." The target is
// chosen as the ability is activated, before its cost is paid (CR 602.2b),
// so X is that spell's mana value and the discard must match it; a spell's
// {X} counts on the stack (CR 202.3e). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-kozilek-528.json';
import { fourSeatState, SEATS, human, spellItem, abilityItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, triggerTargetSpec, toMutations } from '../abilities';
import { bindDiscardX, candidatesFor, costNeeds, payNonManaCosts, validateCosts, validExileCostChoices } from '../abilityCosts';
import { spellManaValue } from '../delayedMana';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { zoneTargetCandidates } from '../zoneTargets';
import { canRespond } from '../priority';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyResponse } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_kz_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const counter = c => compileAbilities(c).find(a => a.kind === 'activated');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
// `who` controls Kozilek with {U}{U} floating; `foe` is the active player.
const table = (who, hand, extra = {}) => {
  const foe = SEATS.find(s => s !== who), kozilek = card('Kozilek, the Great Distortion', who);
  return { foe, kozilek, s: { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [kozilek], [who + 'Hand']: hand.map(n => card(n, who)), [who + 'ManaPool']: { W: 0, U: 2, B: 0, R: 0, G: 0, C: 0 }, ...extra } };
};
const respond = (s, who) => generateDummyResponse(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai'))[0];
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const activation = (kozilek, targetCardId) => ({ type: 'ACTIVATE_ABILITY', cardId: kozilek.instanceId, abilityId: counter(kozilek).id, targetCardId });
// The table's activation for the human (Tabletop's beginAbilityActivation):
// the spell first, then the discard bound to its mana value, then the item
// on the stack with X stamped, as finalizeAbilityActivation pushes it.
const humanActivate = (s, kozilek, item, discardId) => {
  const bound = bindDiscardX(counter(kozilek), spellManaValue(item.card));
  const paid = payNonManaCosts(s, bound, kozilek, 'player', { 0: [discardId] });
  const pushed = { ...paid.state, stack: [...paid.state.stack, abilityItem(kozilek, bound, 'player', { targetCardId: item.instanceId, costPaid: paid.paid, xValue: spellManaValue(item.card) })] };
  return applyMutations(pushed, paid.mutations, 'player', {});
};

describe('Kozilek, the Great Distortion (EDHREC cluster 528)', () => {
  it('reads the discard whose X is its mana value and the counter of a spell with that mana value, aimed at the stack', () => {
    const kozilek = card('Kozilek, the Great Distortion', 'ai'), ab = counter(kozilek);
    expect([ab.costs, ab.effects, ab.timing, ab.confidence]).toEqual([[{ kind: 'discard', amount: 1, manaValueX: true }],
      [expect.objectContaining({ kind: 'counterSpell', filter: { any: true, mvExact: 'X', mvFromDiscard: true }, xFrom: { kind: 'activationX' } })], 'instant', 'parsed']);
    expect(triggerTargetSpec(ab, kozilek)).toMatchObject({ zone: 'stack', hint: 'spell with mana value X' });
    // Spell Burst's X is its own {X}, which nothing binds: still refused.
    expect(compiledSpellEffects(card('Spell Burst', 'ai'))).toEqual([]);
  });

  it.each(ENGINE)("%s counters an opponent's Hill Giant by discarding its own, keeping its Counterspell and its mana", who => {
    const { s: base, foe, kozilek } = table(who, ['Counterspell', 'Hill Giant', 'Llanowar Elves']);
    const giant = spellItem(card('Hill Giant', foe), foe);
    const s = { ...base, stack: [giant] };
    expect(canRespond(viewFor(s, who), 'ai')).toBe(true);
    const action = respond(s, who);
    expect(action).toEqual(activation(kozilek, giant.instanceId));
    expect(validate(s, who, action).ok).toBe(true);
    const paid = act(s, who, action);
    expect([paid.stack.map(i => [i.card.name, i.xValue ?? null]), names(paid[who + 'Graveyard']), names(paid[who + 'Hand']), paid[who + 'ManaPool'].U])
      .toEqual([[['Hill Giant', null], ['Kozilek, the Great Distortion Ability', 4]], ['Hill Giant'], ['Counterspell', 'Llanowar Elves'], 2]);
    const done = drain(paid);
    expect([done.stack, names(done[foe + 'Graveyard']), names(done[foe + 'Battlefield']), names(done[who + 'Battlefield'])])
      .toEqual([[], ['Hill Giant'], [], ['Kozilek, the Great Distortion']]);
    expect(done.logHistory.some(l => /"Hill Giant" is countered and leaves the stack for its owner.s graveyard/.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
    // Its own spell of that mana value it lets resolve.
    expect(generateDummyResponse(viewFor({ ...base, stack: [spellItem(card('Hill Giant', who), who)] }, who)).actions).toEqual([]);
  });

  it.each(ENGINE)('%s holding no card of that mana value is offered no target, and answers a Craw Wurm with its Counterspell instead', who => {
    const { s: base, foe, kozilek } = table(who, ['Counterspell', 'Hill Giant']);
    const wurm = spellItem(card('Craw Wurm', foe), foe);
    const s = { ...base, stack: [wurm] };
    expect(validate(s, who, activation(kozilek, wurm.instanceId))).toMatchObject({ ok: false });
    const action = respond(s, who);
    expect(action).toMatchObject({ type: 'CAST_SPELL', targetCardId: wurm.instanceId });
    const done = drain(act(s, who, action));
    expect([names(done[foe + 'Graveyard']), names(done[who + 'Graveyard']), names(done[who + 'Hand'])]).toEqual([['Craw Wurm'], ['Counterspell'], ['Hill Giant']]);
  });

  it("an opponent's Blaze with X=3 has mana value 4: the seat discards its Hill Giant, not its Llanowar Elves (CR 202.3e)", () => {
    const { s: base, kozilek } = table('ai2', ['Llanowar Elves', 'Hill Giant']);
    const blaze = spellItem(card('Blaze', 'ai', { xValue: 3 }), 'ai', { targetCardId: kozilek.instanceId });
    const s = { ...base, stack: [blaze] };
    const action = respond(s, 'ai2');
    expect(action).toEqual(activation(kozilek, blaze.instanceId));
    const done = drain(act(s, 'ai2', action));
    expect([names(done.ai2Graveyard), names(done.ai2Hand), names(done.aiGraveyard), names(done.ai2Battlefield)])
      .toEqual([['Hill Giant'], ['Llanowar Elves'], ['Blaze'], ['Kozilek, the Great Distortion']]);
  });

  it('of the cards of exactly that mana value, the seat discards the one it values least: a surplus land, else the spell before a land it needs', () => {
    for (const [lands, gone, kept] of [[1, 'Ornithopter', 'Island'], [5, 'Island', 'Ornithopter']]) {
      const { s: base, kozilek } = table('ai', ['Island', 'Ornithopter', 'Grizzly Bears']);
      const thopter = spellItem(card('Ornithopter', 'ai3'), 'ai3');
      const s = { ...base, aiBattlefield: [kozilek, ...Array.from({ length: lands }, () => card('Forest', 'ai'))], stack: [thopter] };
      const action = respond(s, 'ai');
      expect(action).toEqual(activation(kozilek, thopter.instanceId));
      const done = drain(act(s, 'ai', action));
      expect([lands, names(done.aiGraveyard), names(done.aiHand), names(done.ai3Graveyard)]).toEqual([lands, [gone], [kept, 'Grizzly Bears'], ['Ornithopter']]);
    }
  });

  it('the human is offered only the spells whose mana value a card in their hand matches, then only those cards; their discard counters the Bears', () => {
    const { s: base, kozilek } = table('player', ['Grizzly Bears', 'Hill Giant', 'Counterspell', 'Forest']);
    const bears = spellItem(card('Grizzly Bears', 'ai'), 'ai'), wurm = spellItem(card('Craw Wurm', 'ai2'), 'ai2');
    const sorcerer = card('Prodigal Sorcerer', 'ai3');
    const ping = abilityItem(sorcerer, compileAbilities(sorcerer).find(a => a.kind === 'activated'), 'ai3', { targetCardId: 'player' });
    const s = human({ ...base, stack: [bears, wurm, ping], ai3Battlefield: [sorcerer] }, 'player');
    const ab = counter(kozilek);
    expect(zoneTargetCandidates(s, { ...triggerTargetSpec(ab, kozilek), sourceCard: kozilek }, 'player').map(c => c.name)).toEqual(['Grizzly Bears']);
    const bound = bindDiscardX(ab, spellManaValue(bears.card));
    const [need] = costNeeds(bound, kozilek);
    expect(candidatesFor(s, 'player', need.atom, kozilek).map(c => c.name)).toEqual(['Grizzly Bears', 'Counterspell']);
    // A card of another mana value cannot pay it.
    const giantInHand = s.playerHand.find(c => c.name === 'Hill Giant');
    expect([validExileCostChoices(s, bound, kozilek, 'player', { 0: [giantInHand.instanceId] }), payNonManaCosts(s, bound, kozilek, 'player', { 0: [giantInHand.instanceId] }).ok])
      .toEqual([false, false]);
    const done = drain(humanActivate({ ...s, stack: [bears] }, kozilek, bears, s.playerHand.find(c => c.name === 'Counterspell').instanceId));
    expect([done.stack, names(done.aiGraveyard), names(done.playerGraveyard), names(done.playerHand)])
      .toEqual([[], ['Grizzly Bears'], ['Counterspell'], ['Grizzly Bears', 'Hill Giant', 'Forest']]);
    expect(fallback(done)).toBe(false);
  });

  it("Carnage Tyrant is a legal target that can't be countered: the engine seat keeps its card, and the human's discard is paid for nothing", () => {
    const { s: base, kozilek } = table('ai', ['Craw Wurm']);
    const tyrant = spellItem(card('Carnage Tyrant', 'ai2'), 'ai2');
    const s = { ...base, stack: [tyrant] };
    expect(validate(s, 'ai', activation(kozilek, tyrant.instanceId)).ok).toBe(true);
    expect(respond(s, 'ai')).toBe(undefined);
    const h = human({ ...s, playerBattlefield: [{ ...kozilek, owner: 'player' }], playerHand: [card('Craw Wurm', 'player')], aiBattlefield: [], aiHand: [] }, 'player');
    const done = drain(humanActivate(h, h.playerBattlefield[0], tyrant, h.playerHand[0].instanceId));
    expect([names(done.playerGraveyard), names(done.ai2Battlefield), names(done.ai2Graveyard)]).toEqual([['Craw Wurm'], ['Carnage Tyrant'], []]);
    expect(done.logHistory.some(l => /"Carnage Tyrant" can't be countered/.test(l))).toBe(true);
  });

  it('the spell gone from the stack before it resolves, the ability fizzles (the card stays discarded); with no X recorded the ability emits nothing; an unbound discard cannot be paid', () => {
    const { s: base, kozilek } = table('ai', ['Grizzly Bears', 'Hill Giant']);
    const bears = spellItem(card('Grizzly Bears', 'ai3'), 'ai3');
    const paid = act({ ...base, stack: [bears] }, 'ai', activation(kozilek, bears.instanceId));
    const gone = drain({ ...paid, stack: paid.stack.filter(i => i.instanceId !== bears.instanceId) });
    expect([names(gone.aiGraveyard), names(gone.aiHand), gone.ai3Graveyard.length]).toEqual([['Grizzly Bears'], ['Hill Giant'], 0]);
    expect(gone.logHistory.some(l => /\[Fizzle\] "Kozilek, the Great Distortion Ability" resolves with no legal targets/.test(l))).toBe(true);
    const ab = counter(kozilek);
    expect(toMutations(ab, { controller: 'ai', sourceCard: kozilek, state: base, targetId: bears.instanceId })).toEqual([]);
    expect(toMutations(ab, { controller: 'ai', sourceCard: kozilek, state: base, targetId: bears.instanceId, xValue: 2 }))
      .toMatchObject([{ type: 'COUNTER_STACK_ITEM', stackItemId: bears.instanceId, filter: { mvExact: 2 } }]);
    expect(payNonManaCosts(base, ab, kozilek, 'ai', { 0: [base.aiHand[0].instanceId] }).ok).toBe(false);
    expect(validateCosts(bindDiscardX(ab, 5), kozilek, base, 'ai', { manaSolvable: true })).toMatchObject({ ok: false, reason: 'You need a card with mana value 5 in hand to discard.' });
  });
});
