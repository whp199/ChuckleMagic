// EDHREC cluster 522 — Lavinia, Azorius Renegade: "Each opponent can't cast
// noncreature spells with mana value greater than the number of lands that
// player controls." Asked as each spell is cast, of the caster's own lands
// then; an X spell's mana value counts its X (CR 202.3e). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-lavinia-522.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { castRestrictionsFor } from '../statics';
import { faceForCast } from '../castFaces';
import { respondableOptions } from '../priority';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { canCastNow } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} //`)), instanceId: `${owner}_lv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const lands = (name, n, owner) => Array.from({ length: n }, () => card(name, owner));
const LOCK = /Lavinia, Azorius Renegade: you can't cast noncreature spells with mana value greater than the number of lands you control/;
const refusal = (by, mv, n) => `${by.toUpperCase()}'s Lavinia, Azorius Renegade: you can't cast noncreature spells with mana value greater than the number of lands you control (this one is ${mv}; you control ${n}).`;
// `who` in its main phase with `n` tapped Forests and mana floating; Lavinia on `by`.
const table = (who, n, hand, mana, by = SEATS.find(s => s !== who)) => {
  const cards = hand.map(name => card(name, who));
  return { by, cards, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: lands('Forest', n, who).map(c => ({ ...c, tapped: true })), [who + 'Hand']: cards, [who + 'ManaPool']: pool(mana),
    [who + 'Library']: lands('Island', 10, who), [by + 'Battlefield']: [card('Lavinia, Azorius Renegade', by)] } };
};
const casts = (s, who) => (generateDummyActions(viewFor(s, who)).actions || []).filter(a => a.type === 'CAST_SPELL').map(a => swapAction(a, who, 'ai'));
const ask = (s, who, action) => validateAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', ...action }, who, 'ai'));

describe('Lavinia, Azorius Renegade (EDHREC cluster 522)', () => {
  it('reads the lock as a static the cast check enforces, beside its counter trigger', () => {
    const lavinia = card('Lavinia, Azorius Renegade', 'ai');
    expect(compileAbilities(lavinia).map(a => [a.kind, a.confidence])).toEqual([['static', 'exact'], ['triggered', 'parsed']]);
  });

  it.each(ENGINE)("%s: with three lands Divination (3) and Craw Wurm (6) may be cast; Harmonize (4) can't, and the seat never plans it", who => {
    const { s, by, cards: [harmonize, divination, wurm] } = table(who, 3, ['Harmonize', 'Divination', 'Craw Wurm'], { G: 6, U: 3 });
    expect(canCastNow(harmonize, s, who)).toEqual({ ok: false, reason: refusal(by, 4, 3) });
    expect([canCastNow(divination, s, who).ok, canCastNow(wurm, s, who).ok]).toEqual([true, true]);
    const alone = { ...s, [who + 'Hand']: [harmonize] };
    expect(casts(alone, who)).toEqual([]);
    expect(ask(alone, who, { cardId: harmonize.instanceId })).toMatchObject({ ok: false, reason: expect.stringMatching(LOCK) });
    // A fourth land, and the same Harmonize is planned and allowed.
    const four = { ...alone, [who + 'Battlefield']: [...alone[who + 'Battlefield'], card('Forest', who, { tapped: true })] };
    expect(casts(four, who).map(a => a.cardId)).toEqual([harmonize.instanceId]);
    expect(ask(four, who, { cardId: harmonize.instanceId }).ok).toBe(true);
  });

  it.each(ENGINE)('%s: an X counts toward it — Pest Infestation is planned at X=1 (mana value 3), never at the X the mana pays', who => {
    const { s, cards: [pests] } = table(who, 3, ['Pest Infestation'], { G: 1, C: 8 });
    expect(casts(s, who).map(a => [a.cardId, a.xValue])).toEqual([[pests.instanceId, 1]]);
  });

  it.each(ENGINE)("%s: the validator judges a declared X; the executor's X clamp steps a too-great X down instead of dropping the spell", who => {
    const { s, cards: [spring] } = table(who, 3, ['Mind Spring'], { U: 8 });
    expect(ask(s, who, { cardId: spring.instanceId, xValue: 2 })).toMatchObject({ ok: false, reason: expect.stringContaining('(this one is 4; you control 3)') });
    expect(ask(s, who, { cardId: spring.instanceId, xValue: 1 }).ok).toBe(true);
    const out = fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: spring.instanceId, xValue: 5 }, who, 'ai')).state, who);
    const item = out.stack.find(i => i.card?.name === 'Mind Spring');
    expect([item.card.xValue ?? item.xValue, out[who + 'ManaPool'].U]).toEqual([1, 5]);
    expect(out.logHistory.some(l => /with X reduced to 1 \(a mana value it may cast\)/.test(l))).toBe(true);
  });

  it("the human: Harmonize is refused naming Lavinia; Mind Spring is offered at X=0 and judged again with the X chosen; Counterspell isn't offered on one land", () => {
    const { s: base, cards: [harmonize, spring, counter] } = table('player', 3, ['Harmonize', 'Mind Spring', 'Counterspell'], { G: 4, U: 6 }, 'ai');
    const s = human(base, 'player');
    expect(canCastNow(harmonize, s, 'player').reason).toBe(refusal('ai', 4, 3));
    expect(canCastNow(spring, s, 'player').ok).toBe(true);
    expect(canCastNow({ ...spring, xValue: 2, xChosen: true }, s, 'player').reason).toBe(refusal('ai', 4, 3));
    expect(canCastNow({ ...spring, xValue: 1, xChosen: true }, s, 'player').ok).toBe(true);
    // AI's turn, a spell on the stack: two lands offer Counterspell, one does not.
    const theirs = n => ({ ...s, activePlayer: 'ai', priorityPlayer: 'player', playerBattlefield: lands('Island', n, 'player'), playerHand: [counter], playerManaPool: pool(),
      stack: [{ instanceId: 'stack_bears', controller: 'ai', countered: false, card: card('Grizzly Bears', 'ai') }] });
    expect([1, 2].map(n => respondableOptions(theirs(n), 'player').spells.map(o => o.card.name))).toEqual([[], ['Counterspell']]);
    expect(castRestrictionsFor(s, 'player')).toEqual([{ kind: 'landMv', name: 'Lavinia, Azorius Renegade', controller: 'ai', lands: 3 }]);
  });

  it("binds each opponent by that player's own lands, and never Lavinia's controller", () => {
    const { s: base, cards: [harmonize] } = table('ai', 3, ['Harmonize'], { G: 4 }, 'player');
    const other = card('Harmonize', 'ai2'), own = card('Harmonize', 'player');
    const s = { ...base, ai2Battlefield: lands('Forest', 4, 'ai2'), ai2ManaPool: pool({ G: 4 }), playerHand: [own], playerManaPool: pool({ G: 4 }) };
    expect([canCastNow(harmonize, s, 'ai').ok, canCastNow(other, { ...s, activePlayer: 'ai2', priorityPlayer: 'ai2' }, 'ai2').ok,
      canCastNow(own, { ...s, activePlayer: 'player', priorityPlayer: 'player' }, 'player').ok]).toEqual([false, true, true]);
  });

  it('counts lands by their types, tapped or not (Dryad Arbor is one, Sol Ring is not); a mana value of 0 passes with no lands', () => {
    const { s: base, by, cards: [divination, harmonize, bauble, ring] } = table('ai', 0, ['Divination', 'Harmonize', "Mishra's Bauble", 'Sol Ring'], { U: 3, G: 4, C: 1 });
    expect([canCastNow(bauble, base, 'ai').ok, canCastNow(ring, base, 'ai').reason]).toEqual([true, refusal(by, 1, 0)]);
    const s = { ...base, aiBattlefield: [card('Island', 'ai', { tapped: true }), card('Island', 'ai'), card('Dryad Arbor', 'ai'), card('Sol Ring', 'ai')] };
    expect([canCastNow(divination, s, 'ai').ok, canCastNow(harmonize, s, 'ai').reason]).toEqual([true, refusal(by, 4, 3)]);
  });

  it("judges the face cast: Stomp (an instant, 2) is refused on one land, Bonecrusher Giant (a creature, 3) is not; Walking Ballista's X never matters", () => {
    const { s, by, cards: [giant, ballista] } = table('ai', 1, ['Bonecrusher Giant', 'Walking Ballista'], { R: 3, C: 10 });
    expect(canCastNow(faceForCast(giant, 1), s, 'ai').reason).toBe(refusal(by, 2, 1));
    expect(canCastNow(faceForCast(giant, 0), s, 'ai').ok).toBe(true);
    expect(canCastNow({ ...ballista, xValue: 5, xChosen: true }, s, 'ai').ok).toBe(true);
  });

  it('Pest Infestation counts both its Xs; a Lavinia that has lost all abilities (turned into a Frog) has no lock to give', () => {
    const { s, by, cards: [pests, harmonize] } = table('ai', 3, ['Pest Infestation', 'Harmonize'], { G: 5, C: 5 });
    expect([canCastNow({ ...pests, xValue: 1, xChosen: true }, s, 'ai').ok, canCastNow({ ...pests, xValue: 2, xChosen: true }, s, 'ai').reason]).toEqual([true, refusal(by, 5, 3)]);
    const frog = { ...s, [by + 'Battlefield']: s[by + 'Battlefield'].map(c => ({ ...c, tempCharacteristics: [{ timestamp: 1, loseAbilities: true }] })) };
    expect([canCastNow(harmonize, frog, 'ai').ok, castRestrictionsFor(frog, 'ai')]).toEqual([true, []]);
  });
});
