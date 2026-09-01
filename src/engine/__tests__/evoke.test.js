// 0.7.19 — Evoke, Rout's flash-for-more line, and the refusal fences for every
// alternative-cost keyword this release deliberately did NOT implement.
//
// Evoke is the one keyword in this cluster with a rider the ENTRY path owns:
// "If you do, it's sacrificed when it enters." The ordering is load-bearing in
// both directions — the ETB has to fire first (a Mulldrifter that draws nothing
// is strictly worse than printed) and the sacrifice has to run through
// applyMutations (an evoked creature is a real death that `dies` must see).
//
// The `evoked` flag is the dangerous half. It rides the STACK ITEM, never the
// card: a COUNTERED evoke never enters, so a flag on the card would follow it
// to the graveyard and make the Mulldrifter someone later reanimated sacrifice
// itself on arrival, forever. That is the castableFromExile lesson, and the
// second describe block is the proof it was learned.
//
// The last describe block is the honest half of this release: Miracle, Escape,
// Suspend, Rebound, Retrace and Cascade are DEFERRED, and each must still
// refuse WHOLE rather than compile something that looks served.

import { describe, it, expect } from 'vitest';
import { compileAbilities, evokeCostOf, compiledSpellEffects, graveyardCastOption } from '../abilities';
import { enterBattlefield, applyMutations } from '../mutations';
import { realCard } from './real-cards';

const mk = (key, id, owner = 'player') => realCard(key, { instanceId: id, owner });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 5, ...over
});

describe('evoke reads its alternative cost', () => {
  it('Mulldrifter evokes for {2}{U}', () => {
    const c = evokeCostOf(mk('mulldrifter', 'md'));
    expect(c).toBeTruthy();
    expect(c.generic).toBe(2);
    expect(c.pips.U).toBe(1);
  });

  it('is filed as an altCast, like overload — not as something the spell does', () => {
    const line = compileAbilities(mk('mulldrifter', 'md')).find(a => a.kind === 'altCast');
    expect(line.evokeCost).toBeTruthy();
    expect(line.effects).toEqual([]);
    expect(line.confidence).toBe('exact');
  });

  it('the printed body still compiles — the line no longer refuses the card', () => {
    const etb = compileAbilities(mk('mulldrifter', 'md')).find(a => a.kind === 'triggered');
    expect(etb.effects[0]).toMatchObject({ kind: 'draw', amount: 2 });
  });

  it('a card without evoke returns null', () => {
    expect(evokeCostOf(mk('sol ring', 'sr'))).toBeNull();
  });
});

describe('an evoked permanent draws, THEN dies', () => {
  it('the ETB fires before the sacrifice', () => {
    const s = state({ playerLibrary: [1, 2, 3].map(n => mk('sol ring', `l${n}`)) });
    const next = enterBattlefield(s, { ...mk('mulldrifter', 'md'), evoked: true }, 'player', {});
    // Two cards drawn — the whole reason to evoke.
    expect(next.playerHand).toHaveLength(2);
    // …and the body is gone.
    expect(next.playerBattlefield.map(c => c.instanceId)).not.toContain('md');
    expect(next.playerGraveyard.map(c => c.instanceId)).toContain('md');
  });

  it('the sacrifice goes through applyMutations, so it is a real death', () => {
    const s = state({ playerLibrary: [mk('sol ring', 'l1'), mk('sol ring', 'l2')] });
    const next = enterBattlefield(s, { ...mk('mulldrifter', 'md'), evoked: true }, 'player', {});
    expect(next.logHistory.some(l => /\[Evoke\].*sacrificed/i.test(l))).toBe(true);
  });

  it('a HARD-cast Mulldrifter stays on the battlefield', () => {
    const s = state({ playerLibrary: [mk('sol ring', 'l1'), mk('sol ring', 'l2')] });
    const next = enterBattlefield(s, mk('mulldrifter', 'md'), 'player', {});
    expect(next.playerBattlefield.map(c => c.instanceId)).toContain('md');
    expect(next.playerHand).toHaveLength(2);
  });

  it('the flag is CONSUMED by the entry — a reanimated corpse keeps its body', () => {
    // The infinite-sacrifice trap. freshOnEntry scrubs `evoked`, so the card
    // sitting in the graveyard after an evoke carries no stamp at all.
    const s = state({ playerLibrary: [mk('sol ring', 'l1'), mk('sol ring', 'l2')] });
    const afterEvoke = enterBattlefield(s, { ...mk('mulldrifter', 'md'), evoked: true }, 'player', {});
    const corpse = afterEvoke.playerGraveyard.find(c => c.instanceId === 'md');
    expect(corpse.evoked).toBeUndefined();

    // Reanimate it: it must live.
    const reanimated = enterBattlefield(
      { ...afterEvoke, playerGraveyard: [], playerLibrary: [mk('sol ring', 'l3'), mk('sol ring', 'l4')] },
      corpse, 'player', {});
    expect(reanimated.playerBattlefield.map(c => c.instanceId)).toContain('md');
  });

  it('MOVE_CARD onto the battlefield from a graveyard does not re-sacrifice', () => {
    // The same question asked through the one applier rather than directly.
    const corpse = mk('mulldrifter', 'md');
    const s = state({
      playerGraveyard: [corpse],
      playerLibrary: [mk('sol ring', 'l1'), mk('sol ring', 'l2')]
    });
    const next = applyMutations(s,
      [{ type: 'MOVE_CARD', cardId: 'md', to: 'battlefield', controller: 'player' }], 'player', {});
    expect(next.playerBattlefield.map(c => c.instanceId)).toContain('md');
  });
});

describe('Rout — the flash-for-more line stops refusing the wipe', () => {
  it('classifies as an altCast that is never offered', () => {
    const line = compileAbilities(mk('rout', 'rt')).find(a => a.kind === 'altCast');
    expect(line).toBeTruthy();
    expect(line.effects).toEqual([]);
    // It claims no evoke/overload cost — nothing reads it, which is the point.
    expect(line.evokeCost).toBeUndefined();
    expect(line.overloadCost).toBeUndefined();
  });

  it('the board wipe now reaches the spell rung', () => {
    // Before: rule 9 zeroed compiledSpellEffects for the unread flash line, and
    // a fully-parsed "Destroy all creatures" went to the enactor.
    const compiled = compiledSpellEffects(mk('rout', 'rt'));
    expect(compiled.length).toBeGreaterThan(0);
    expect(compiled[0].effects.some(e => e.kind === 'wipe')).toBe(true);
  });

  it('narrowing only — no flash timing is ever granted', () => {
    // The engine never offers the alternative, so the sorcery-speed cast that
    // was always legal is the only one available. Declining a legal play can
    // never make an illegal one.
    const abilities = compileAbilities(mk('rout', 'rt'));
    expect(abilities.some(a => a.timing === 'instant')).toBe(false);
  });

  it('a card that grants flash to something ELSE is not swallowed', () => {
    // The regex is anchored to the whole printed sentence for this reason.
    const fake = { ...mk('rout', 'rt'), rulesText: 'You may cast creature spells as though they had flash.' };
    expect(compileAbilities(fake).some(a => a.kind === 'altCast')).toBe(false);
  });
});

describe('save/resume: the new cast-time facts round-trip through JSON', () => {
  const roundTrip = (s) => JSON.parse(JSON.stringify(s));

  it('an evoked spell waiting on the stack survives a save', () => {
    // `evoked` rides the STACK ITEM, so a match saved with an evoke on the
    // stack must resume with the sacrifice rider intact.
    const item = {
      instanceId: 'st1', controller: 'player', countered: false, evoked: true,
      card: mk('mulldrifter', 'md')
    };
    const s = roundTrip(state({ stack: [item], playerLibrary: [mk('sol ring', 'l1'), mk('sol ring', 'l2')] }));
    expect(s.stack[0].evoked).toBe(true);
    const entered = enterBattlefield(s, { ...s.stack[0].card, evoked: s.stack[0].evoked }, 'player', {});
    expect(entered.playerGraveyard.map(c => c.instanceId)).toContain('md');
  });

  it('a multikicked spell waiting on the stack survives a save', () => {
    const item = {
      instanceId: 'st1', controller: 'player', countered: false,
      card: { ...mk('everflowing chalice', 'ec'), timesKicked: 2 }
    };
    const s = roundTrip(state({ stack: [item] }));
    expect(s.stack[0].card.timesKicked).toBe(2);
    expect(enterBattlefield(s, s.stack[0].card, 'player', {}).playerBattlefield[0].counters)
      .toEqual({ charge: 2 });
  });

  it('neither fact leaks onto a permanent already in play', () => {
    // A saved battlefield must not carry a cast-time fact that a later entry
    // would spend a second time.
    const s = roundTrip(enterBattlefield(state(),
      { ...mk('everflowing chalice', 'ec'), timesKicked: 2 }, 'player', {}));
    expect(s.playerBattlefield[0].timesKicked).toBeUndefined();
    expect(s.playerBattlefield[0].evoked).toBeUndefined();
  });
});

describe('DEFERRED keywords must still refuse WHOLE', () => {
  it('Woe Strider: escape claims no rung', () => {
    // graveyardCastOption serves flashback only, and deliberately refuses a
    // non-mana cost — "Exile four other cards from your graveyard" has no
    // picker and no cost atom anywhere in this engine.
    expect(graveyardCastOption(mk('woe strider', 'ws'))).toBeNull();
    const escape = compileAbilities(mk('woe strider', 'ws'))
      .find(a => /^escape/i.test(a.raw || ''));
    expect(escape.effects.every(e => e.kind === 'unparsed')).toBe(true);
    expect(escape.kind).not.toBe('activated');
  });

  it('Woe Strider: "escapes with two +1/+1 counters" seeds nothing', () => {
    // A cast-method-conditional entry rider. seedEnterCounters cannot see HOW
    // the spell was cast, so it must not seed — the impending precedent.
    const s = enterBattlefield(state(), mk('woe strider', 'ws'), 'player', {});
    expect(s.playerBattlefield[0].counters['+1/+1']).toBeUndefined();
  });

  it('Nihilith: suspend claims no rung and no event', () => {
    const suspend = compileAbilities(mk('nihilith', 'nh'))
      .find(a => /^suspend/i.test(a.raw || ''));
    expect(suspend.effects.every(e => e.kind === 'unparsed')).toBe(true);
    expect(suspend.kind).not.toBe('activated');
  });

  it('Throes of Chaos: neither cascade nor retrace is claimed', () => {
    const abilities = compileAbilities(mk('throes of chaos', 'toc'));
    // Cascade is NOT classified as ignorable: skipping it at cast would be a
    // silent rules loss on a card whose entire purpose is cascade.
    expect(abilities.every(a => a.kind !== 'altCast')).toBe(true);
    expect(graveyardCastOption(mk('throes of chaos', 'toc'))).toBeNull();
  });

  it('Consuming Vapors: rebound is not classified as an alternative cost', () => {
    // Rebound's "only at the beginning of your next upkeep" window is narrower
    // than any permission window this engine has; offering the whole turn would
    // WIDEN, so nothing is offered at all.
    expect(compileAbilities(mk('consuming vapors', 'cv')).every(a => a.kind !== 'altCast')).toBe(true);
  });

  it('Triumph of Saint Katherine: miracle is not claimed', () => {
    // Miracle needs a draw-time reveal window that does not exist: a decision
    // point BEFORE the card joins the hand, plus first-card-drawn tracking.
    const miracle = compileAbilities(mk('triumph of saint katherine', 'tsk'))
      .find(a => /^miracle/i.test(a.raw || ''));
    expect(miracle).toBeTruthy();
    expect(miracle.kind).not.toBe('altCast');
    expect(miracle.kind).not.toBe('activated');
  });

  it('Excavation Technique: demonstrate is not silently declined', () => {
    // Classifying the bare Demonstrate line as a property would be an
    // always-DECLINE of a printed "may" — a standing behavioral decision that
    // needs explicit ratification, so the card stays honestly refused.
    const demo = compileAbilities(mk('excavation technique', 'et'))
      .find(a => /^demonstrate$/i.test((a.raw || '').trim()));
    expect(demo).toBeTruthy();
    expect(demo.kind).not.toBe('property');
    expect(demo.kind).not.toBe('altCast');
    expect(compiledSpellEffects(mk('excavation technique', 'et'))).toHaveLength(0);
  });
});
