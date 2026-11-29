// Play report 2026-11-29 (a Brew Night deck against precons, 0.98.0):
//
//   1. Theater of Horrors — "{3}{R}: This enchantment deals 1 damage to target
//      opponent or planeswalker" — fizzled every time a model seat aimed it at
//      a player ("resolves with no legal targets"); only a planeswalker took
//      the damage. The ability had no target spec, so the face id read as a
//      departed permanent. Chaos Wand's "Target opponent exiles …" fizzled the
//      same way whenever the seat named the opponent.
//   2. Floating mana paid generic costs with coloured mana before {C}: a
//      second Theater of Horrors activation from R:2 C:6 found no red left.
//   3. Perplexing Chimera — "you may exchange control of this creature and
//      that spell" compiled to nothing; a model improvised and always declined.
//
// Every oracle string below is real Scryfall text.
import { describe, it, expect } from 'vitest';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { zoneTargetCandidates } from '../zoneTargets';
import { pushSpellToStack } from '../events';
import { resumeRequest } from '../requests';
import { expectedSpellExchangeRequest } from '../spellExchange';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { twoSeatState, fourSeatState, perm, spellItem, bear, murder } from './deckd.fixture';
import { solveManaPayment, parseManaCost } from '../../services/rules';
import { payManaPool } from '../manaPool';

const THEATER = 'At the beginning of your upkeep, exile the top card of your library.\nDuring your turn, if an opponent lost life this turn, you may play lands and cast spells from among cards exiled with this enchantment.\n{3}{R}: This enchantment deals 1 damage to target opponent or planeswalker.';
const WAND = "{4}, {T}: Target opponent exiles cards from the top of their library until they exile an instant or sorcery card. You may cast that card without paying its mana cost. Then put the exiled cards that weren't cast this way on the bottom of that library in a random order.";
const CHANDRA = '+1: Chandra Nalaar deals 1 damage to target player or planeswalker.\n−X: Chandra Nalaar deals X damage to target creature.\n−8: Chandra Nalaar deals 10 damage to target player or planeswalker and each creature that player or that planeswalker controls.';
const CHIMERA = 'Whenever an opponent casts a spell, you may exchange control of this creature and that spell. If you do, you may choose new targets for the spell. (If the spell becomes a permanent, you control that permanent.)';

const mountain = (owner, i) => perm(owner, `mtn${i}`, 'Mountain', 'Basic Land — Mountain', { rulesText: '({T}: Add {R}.)' });
const tasha = (owner) => perm(owner, 'tasha', 'Tasha, Unholy Archmage', 'Legendary Planeswalker — Tasha', { rulesText: '+1: Draw a card.', counters: { loyalty: 4 }, loyalty: 4, manaCost: '{2}{U}{B}', cmc: 4 });
const opt = (owner, i) => perm(owner, `opt${i}`, 'Opt', 'Instant', { rulesText: 'Scry 1.\nDraw a card.', manaCost: '{U}', cmc: 1 });
const chimera = (owner) => perm(owner, 'chimera', 'Perplexing Chimera', 'Enchantment Creature — Chimera', { rulesText: CHIMERA, manaCost: '{4}', cmc: 4, power: '3', toughness: '3', enteredAt: 1 });
const titan = (owner) => perm(owner, 'titan', 'Grave Titan', 'Creature — Giant', {
  rulesText: 'Deathtouch\nWhenever this creature enters or attacks, create two 2/2 black Zombie creature tokens.', keywords: ['Deathtouch'], manaCost: '{4}{B}{B}', cmc: 6, power: '6', toughness: '6' });

/** The AI activates `source`'s first activated ability at `targetCardId`; then it resolves. */
const activateAndResolve = (state, source, targetCardId) => {
  const ability = compileAbilities(source).find(a => ['activated', 'loyalty'].includes(a.kind));
  const verdict = validateAiAction(state, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, targetCardId });
  if (!verdict.ok) return { refused: verdict.reason };
  const activated = applyAiAction(state, verdict.action, {}).state;
  const item = activated.stack.at(-1);
  return { item, ...resolveScriptedItem(activated, item, {}) };
};

describe('play report 2026-11-29 — abilities aimed at a player or planeswalker', () => {
  const theaterState = (over = {}) => twoSeatState({
    aiBattlefield: [perm('ai', 'theater', 'Theater of Horrors', 'Enchantment', { rulesText: THEATER, manaCost: '{1}{B}{R}', cmc: 3 }),
      ...[1, 2, 3, 4, 5, 6].map(i => mountain('ai', i))],
    playerBattlefield: [tasha('player')], ...over });

  it('Theater of Horrors has a face-or-planeswalker target spec', () => {
    const theater = theaterState().aiBattlefield[0];
    const spec = triggerTargetSpec(compileAbilities(theater).find(a => a.kind === 'activated'), theater);
    expect(spec).toMatchObject({ zone: 'damageTargets', hint: 'opponent or planeswalker', opponentFaces: true, planeswalkersOnly: true });
    // The human picker offers the opponent's face and the planeswalker — never the AI's own face or a creature.
    const ids = zoneTargetCandidates(theaterState({ playerBattlefield: [tasha('player'), bear('player')] }), { ...spec, sourceCard: theater }, 'ai').map(c => c.instanceId);
    expect(ids.sort()).toEqual(['player', 'player_tasha']);
  });

  it.each(['player', 'Player'])('a model seat aiming Theater of Horrors at %s hits the face', (tid) => {
    const s = theaterState();
    const r = activateAndResolve(s, s.aiBattlefield[0], tid);
    expect(r.item.targetCardId).toBe('player');
    expect(r.item.announcedDamageTarget).toBe(true);
    expect(r.state.playerLife).toBe(39);
    expect(r.state.logHistory.join('\n')).not.toMatch(/Fizzle/);
  });

  it('…and a planeswalker loses loyalty, as before', () => {
    const s = theaterState();
    const r = activateAndResolve(s, s.aiBattlefield[0], 'player_tasha');
    expect(r.state.playerLife).toBe(40);
    expect(r.state.playerBattlefield.find(c => c.name === 'Tasha, Unholy Archmage').counters.loyalty).toBe(3);
  });

  it('a creature is refused at activation with the legal ids named', () => {
    const s = theaterState({ playerBattlefield: [tasha('player'), bear('player')] });
    expect(activateAndResolve(s, s.aiBattlefield[0], 'player_bear').refused).toMatch(/opponent or planeswalker.*player/);
  });

  it("a face that can't be targeted any more at resolution is no target (CR 608.2b)", () => {
    const s = theaterState();
    const ability = compileAbilities(s.aiBattlefield[0]).find(a => a.kind === 'activated');
    const v = validateAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: s.aiBattlefield[0].instanceId, abilityId: ability.id, targetCardId: 'player' });
    const activated = applyAiAction(s, v.action, {}).state;
    const shielded = { ...activated, playerProtection: { player: { everything: true } } };
    const r = resolveScriptedItem(shielded, shielded.stack.at(-1), {});
    expect(r.state.playerLife).toBe(40);
  });

  it("Chandra Nalaar's +1 reaches a face too", () => {
    const s = twoSeatState({ aiBattlefield: [perm('ai', 'chandra', 'Chandra Nalaar', 'Legendary Planeswalker — Chandra', { rulesText: CHANDRA, counters: { loyalty: 6 }, loyalty: 6, manaCost: '{3}{R}{R}', cmc: 5 })] });
    const r = activateAndResolve(s, s.aiBattlefield[0], 'player');
    expect(r.state.playerLife).toBe(39);
  });

  it.each(['player', 'Player', undefined])('Chaos Wand aimed at %s digs the opponent\'s library instead of fizzling', (tid) => {
    const s = twoSeatState({ aiBattlefield: [perm('ai', 'wand', 'Chaos Wand', 'Artifact', { rulesText: WAND, manaCost: '{3}', cmc: 3 }), ...[1, 2, 3, 4].map(i => mountain('ai', i))],
      playerLibrary: [perm('player', 'isl', 'Island', 'Basic Land — Island'), opt('player', 1)] });
    const r = activateAndResolve(s, s.aiBattlefield[0], tid);
    const log = r.state.logHistory.join('\n');
    expect(log).not.toMatch(/Fizzle/);
    expect(log).toMatch(/PLAYER digs for an instant or sorcery/);
  });

  it('Chaos Wand at a pod digs the opponent the seat named', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [perm('ai', 'wand', 'Chaos Wand', 'Artifact', { rulesText: WAND, manaCost: '{3}', cmc: 3 }), ...[1, 2, 3, 4].map(i => mountain('ai', i))],
      ai3Library: [opt('ai3', 1)], ai2Library: [opt('ai2', 1)], playerLibrary: [opt('player', 1)] });
    const r = activateAndResolve(s, s.aiBattlefield[0], 'ai3');
    expect(r.state.logHistory.join('\n')).toMatch(/AI3 digs for an instant or sorcery/);
  });
});

describe('play report 2026-11-29 — Perplexing Chimera', () => {
  it('compiles to one exchange atom', () => {
    const trigger = compileAbilities(chimera('player')).find(a => a.kind === 'triggered');
    expect(trigger.effects).toMatchObject([{ kind: 'exchangeSelfWithSpell', optional: true, mayRetarget: true }]);
  });

  /** `caster` casts `card` while `holder` controls the Chimera; the Chimera's trigger is on top. */
  const castInto = (state, card, caster) => {
    const pushed = pushSpellToStack(state, spellItem(card, caster), { forceStackTriggers: true }).state;
    const trigger = pushed.stack.at(-1);
    expect(trigger.card.isTrigger).toBe(true);
    expect(trigger.card.originalCard.name).toBe('Perplexing Chimera');
    return pushed;
  };
  const resolveTop = (s) => resolveScriptedItem(s, s.stack.at(-1), {}).state;
  const spellOf = (s, card) => s.stack.find(i => i.card.instanceId === card.instanceId);

  it('an engine seat takes a big creature spell, and the creature enters under its control', () => {
    const titanCard = titan('player');
    const s = castInto(twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', aiBattlefield: [chimera('ai')] }), titanCard, 'player');
    const after = resolveTop(s);
    expect(spellOf(after, titanCard).controller).toBe('ai');
    expect(after.playerBattlefield.map(c => c.name)).toContain('Perplexing Chimera');
    expect(after.aiBattlefield.map(c => c.name)).not.toContain('Perplexing Chimera');
    expect(after.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === 'Perplexing Chimera')).toHaveLength(0);
    expect(after.logHistory.join('\n')).toMatch(/exchange control of "Perplexing Chimera" and the spell "Grave Titan"/);
    // The Titan resolves for the AI; its owner is still the player.
    const resolved = resolveScriptedItem(after, spellOf(after, titanCard), {}).state;
    const entered = resolved.aiBattlefield.find(c => c.instanceId === titanCard.instanceId);
    expect(entered).toBeDefined();
    expect(entered.owner).toBe('player');
  });

  it('an engine seat keeps the Chimera for a cheap spell', () => {
    const cheap = opt('player', 9);
    const after = resolveTop(castInto(twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', aiBattlefield: [chimera('ai')], playerLibrary: [opt('player', 1)] }), cheap, 'player'));
    expect(spellOf(after, cheap).controller).toBe('player');
    expect(after.aiBattlefield.map(c => c.name)).toContain('Perplexing Chimera');
    expect(after.logHistory.join('\n')).toMatch(/keeps "Perplexing Chimera" — no exchange/);
  });

  it('an engine seat takes removal aimed at its creature and sends it at the caster\'s', () => {
    const removal = murder('player');
    const base = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player',
      aiBattlefield: [chimera('ai'), titan('ai')], playerBattlefield: [bear('player')] });
    const pushed = pushSpellToStack(base, spellItem(removal, 'player', { targetCardId: 'ai_titan' }), { forceStackTriggers: true }).state;
    const after = resolveTop(pushed);
    const spell = spellOf(after, removal);
    expect(spell.controller).toBe('ai');
    // Off its own Titan, onto a permanent the player now controls — the
    // Chimera itself is one (the exchange comes first, CR 701.12).
    expect(after.playerBattlefield.map(c => c.instanceId)).toContain(spell.targetCardId);
    expect(after.logHistory.join('\n')).toMatch(/target 1 changes from "Grave Titan" to /);
  });

  it('a human is asked, and the answer survives as a resolution choice', () => {
    const titanCard = titan('ai');
    const s = castInto(twoSeatState({ aiBattlefield: [], playerBattlefield: [chimera('player')] }), titanCard, 'ai');
    const asked = resolveTop(s);
    const request = asked.pendingResolutionChoice;
    expect(request).toMatchObject({ resumeKey: 'spellExchange', controller: 'player', labels: [expect.stringMatching(/^Exchange — you take "Grave Titan"/), 'Keep "Perplexing Chimera"'] });
    expect(expectedSpellExchangeRequest(asked, asked.stack.at(-1))).toEqual(request);
    // A save made while the question is open restores into it.
    expect(canRestorePendingRequests(JSON.parse(JSON.stringify(asked)))).toBe(true);
    // Keep: nothing changes hands.
    const kept = resumeRequest(asked, request, 1).state;
    expect(spellOf(kept, titanCard).controller).toBe('ai');
    expect(kept.playerBattlefield.map(c => c.name)).toContain('Perplexing Chimera');
    // Exchange: a creature spell has no targets, so there is no second question.
    const taken = resumeRequest(asked, request, 0).state;
    expect(taken.pendingResolutionChoice).toBeFalsy();
    expect(spellOf(taken, titanCard).controller).toBe('player');
    expect(taken.aiBattlefield.map(c => c.name)).toContain('Perplexing Chimera');
    expect(taken.stack.some(i => i.card.isTrigger)).toBe(false);
  });

  it('a human who exchanges for a targeted spell is offered its new targets', () => {
    const removal = murder('ai');
    const base = twoSeatState({ playerBattlefield: [chimera('player'), bear('player', 'mine')], aiBattlefield: [titan('ai')] });
    const pushed = pushSpellToStack(base, spellItem(removal, 'ai', { targetCardId: 'player_mine' }), { forceStackTriggers: true }).state;
    const asked = resolveTop(pushed);
    const taken = resumeRequest(asked, asked.pendingResolutionChoice, 0).state;
    const retarget = taken.pendingResolutionChoice;
    expect(retarget).toMatchObject({ resumeKey: 'spellExchange', choiceLabel: 'new target' });
    expect(retarget.labels.at(-1)).toBe('Keep the current targets');
    expect(expectedSpellExchangeRequest(taken, taken.stack.at(-1))).toEqual(retarget);
    expect(canRestorePendingRequests(JSON.parse(JSON.stringify(taken)))).toBe(true);
    const toTitan = retarget.labels.findIndex(l => /→ Grave Titan/.test(l));
    expect(toTitan).toBeGreaterThanOrEqual(0);
    const done = resumeRequest(taken, retarget, toTitan).state;
    expect(spellOf(done, removal)).toMatchObject({ controller: 'player', targetCardId: 'ai_titan' });
    expect(done.stack.some(i => i.card.isTrigger)).toBe(false);
  });

  it('no exchange when the spell has already left the stack, or the Chimera has', () => {
    const titanCard = titan('player');
    const s = castInto(twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', aiBattlefield: [chimera('ai')] }), titanCard, 'player');
    const spellGone = { ...s, stack: s.stack.filter(i => i.card.instanceId !== titanCard.instanceId) };
    expect(resolveTop(spellGone).logHistory.join('\n')).toMatch(/the spell is no longer on the stack — no exchange/);
    const chimeraGone = { ...s, aiBattlefield: [] };
    const after = resolveTop(chimeraGone);
    expect(after.logHistory.join('\n')).toMatch(/no longer on the battlefield under AI's control — no exchange/);
    expect(spellOf(after, titanCard).controller).toBe('player');
  });

  it('once exchanged, the Chimera watches its new controller\'s opponents', () => {
    const titanCard = titan('player');
    const after = resolveTop(castInto(twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', aiBattlefield: [chimera('ai')] }), titanCard, 'player'));
    const settled = resolveScriptedItem(after, spellOf(after, titanCard), {}).state;
    // Now the AI casts: the player's (stolen) Chimera triggers.
    const next = pushSpellToStack({ ...settled, activePlayer: 'ai', priorityPlayer: 'ai' }, spellItem(titan('ai'), 'ai'), { forceStackTriggers: true }).state;
    expect(next.stack.at(-1)).toMatchObject({ controller: 'player', card: { isTrigger: true } });
  });
});

describe('play report 2026-11-29 — floating mana pays generic with {C} first', () => {
  const after = (pool, cost) => {
    const full = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...pool };
    const pay = solveManaPayment(parseManaCost(cost), full, [], 0, {});
    expect(pay.ok).toBe(true);
    return Object.fromEntries(Object.entries(payManaPool(full, pay)).filter(([, n]) => n));
  };
  it('keeps the red a second {3}{R} needs', () => expect(after({ R: 2, C: 6 }, '{3}{R}')).toEqual({ R: 1, C: 3 }));
  it('keeps the green when Sol Ring and two lands pay a {2}{R}', () => expect(after({ R: 1, G: 1, C: 2 }, '{2}{R}')).toEqual({ G: 1 }));
  it('a {C} pip still takes colourless', () => expect(after({ R: 1, G: 1, C: 2 }, '{C}{R}')).toEqual({ G: 1, C: 1 }));
  it('coloured mana still pays generic when it is all there is', () => expect(after({ R: 3 }, '{2}{R}')).toEqual({}));
});
