// 0.7.1 Q6b — "If you do" was silently dropped, and the "you may" before it was
// taken anyway.
//
// Reported live, in the same game as the skulk bug: "it's a 'may' trigger so I
// wasn't asked to decide whether or not I wanted to draw and discard."
//
// Wharf Infiltrator reads "Whenever this creature deals combat damage to a
// player, you may draw a card. If you do, discard a card." It compiled
// correctly — `[draw{optional:true}, ifYouDo{then:[discard]}]` — and then
// `toMutations` emitted `[DRAW_CARDS]`: the `optional` flag is not read by the
// emitter, and `ifYouDo` had no case, so it fell to `default:` and vanished.
//
// The result was a FREE CARD every time it connected. Strictly better than
// printed, which is the over-claim direction nobody notices because the card
// appears to work.
//
// The cause is one omission. `RUNG_ONLY_EFFECT_KINDS` exists so a generic
// emitter refuses any list holding a kind only a decision rung may serve. Its
// own sibling `whenYouDo` is on that list; FIVE shape helpers already treat
// `ifYouDo` as undeliverable; and it was not on the list. Same class as
// 0.6.0 E9b: an atom the parser knows and the emitter does not leaks past every
// acceptor keyed on 'unparsed' unless this one list knows it.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, toMutations, solePayGateShape } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `q6b_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const board = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [card('Held', 'Instant', '', { instanceId: 'q6b_h' })], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [card('Top', 'Instant', '', { instanceId: 'q6b_l' })], aiLibrary: [],
  playerExile: [], aiExile: [],
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], ...over
});

const WHARF = card('Wharf Infiltrator', 'Creature — Human Horror',
  "Skulk (This creature can't be blocked by creatures with greater power.)\nWhenever this creature deals combat damage to a player, you may draw a card. If you do, discard a card.\nWhenever you discard a creature card, you may pay {2}. If you do, create a 3/2 colorless Eldrazi Horror creature token.",
  { power: '1', toughness: '1', keywords: ['Skulk'] });

const damageTrigger = () => compileAbilities(WHARF)
  .find(a => /deals combat damage/i.test(a.raw || ''));

describe('Q6b — the trigger that gave a free card', () => {
  it('still compiles exactly as it always did — the parse was never wrong', () => {
    const t = damageTrigger();
    expect((t.effects || []).map(e => e.kind)).toEqual(['draw', 'ifYouDo']);
    expect(t.effects[0].optional).toBe(true);
    expect(t.effects[1].then.map(e => e.kind)).toEqual(['discard']);
  });

  it('emits NOTHING now, instead of a draw with the discard dropped', () => {
    // Before: [{ type: 'DRAW_CARDS', amount: 1 }] — the draw taken without
    // asking and the downside gone. Silence sends it to the enactor, which is
    // the safe answer and the one this project's governing principle demands.
    expect(toMutations(damageTrigger(), {
      controller: 'player', sourceCard: WHARF, subject: WHARF, state: board()
    })).toEqual([]);
  });

  it('the OTHER trigger on the same card is still served by the pay rung', () => {
    // "you may pay {2}. If you do, create a token." — a payGate shape, which a
    // rung does serve. The fix must not take that with it.
    const payTrigger = compileAbilities(WHARF).find(a => /discard a creature card/i.test(a.raw || ''));
    expect(solePayGateShape(payTrigger)).toBeTruthy();
  });
});

describe('Q6b — the pay-gate escape that had been leaning on the omission', () => {
  const TD = card('Thrilling Discovery', 'Sorcery',
    'You gain 2 life. Then you may discard two cards. If you do, draw three cards.');

  it('a spell pay-gate still reaches its rung', () => {
    // `compiledSpellEffects` used to let this shape through by simply not
    // refusing it, and the later RUNG_ONLY check did not catch it because
    // `ifYouDo` was missing from the list. Putting the kind where it belongs
    // made that check refuse the card, and only this test said so. The escape
    // is explicit now.
    const compiled = compiledSpellEffects(TD);
    expect(compiled).toHaveLength(1);
    expect(solePayGateShape(compiled[0])).toBeTruthy();
  });

  it('and still resolves as a request rather than half-applying', () => {
    const item = { instanceId: 'q6b_s', card: TD, controller: 'player', targetCardId: null, countered: false };
    const res = resolveScriptedItem(board({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]).toMatchObject({ type: 'payGate', discard: 2 });
  });

  it('a gate shape NO rung will take still refuses the whole card', () => {
    // The half-resolution trap: applying the pre-atoms and dropping the gate.
    const twoGates = card('Probe Spell', 'Sorcery',
      'You gain 2 life. Then you may discard two cards. If you do, draw three cards. You may discard a card. If you do, draw a card.');
    expect(compiledSpellEffects(twoGates)).toEqual([]);
  });
});
