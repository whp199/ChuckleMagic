// 0.8.4 S16 — copying a spell on the stack: Dualcaster Mage ("copy target
// instant or sorcery spell"), Reflections of Littjara ("choose a card type …
// whenever you cast a spell of the chosen type, copy that spell"), and the
// plain instants of the shape (Twincast, Narset's Reversal with its return
// rider). A copy is a fresh stack object under the copier's control that
// resolves exactly like the original and then ceases to exist: it reaches no
// graveyard from any disposal site. "You may choose new targets for the copy"
// is the copier's decision — asked of the player through the click flow,
// answered for the AI by a stated policy.
//
// Every oracle string below is the printing in .scryfall-cache.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, parseEffectAtoms, compiledSpellEffects, compiledSpellTargetSpec,
  triggerTargetSpec, toMutations, decisionServedTrigger, hasTargetedEffect,
  soleCopySpell, soleCopyThatSpell
} from '../abilities';
import { asEntersChoice, defaultAsEntersAnswer, withAsEntersChoice, CARD_TYPES } from '../asEnters';
import { applyMutations, enterBattlefield } from '../mutations';
import { resolveScriptedItem, resolveWithFallback } from '../resolution';
import { pushSpellToStack } from '../events';
import { matchTriggeredAbilities, compiledTriggerMutations } from '../abilityTriggers';

const card = (id, name, typeLine, rulesText, over = {}) => ({
  instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false,
  owner: id.startsWith('ai') ? 'ai' : 'player', summoningSickness: false, ...over
});
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, ...over
});
const ctx = { tokensData: [] };

const DUALCASTER = 'Flash\nWhen this creature enters, copy target instant or sorcery spell. You may choose new targets for the copy.';
const REFLECTIONS = 'As Reflections of Littjara enters, choose a card type.\nWhenever you cast a spell of the chosen type, copy that spell. You may choose new targets for the copy.';
const TWINCAST = 'Copy target instant or sorcery spell. You may choose new targets for the copy.';
const NARSET = "Copy target instant or sorcery spell, then return it to its owner's hand. You may choose new targets for the copy.";
const EMISSARY = 'Flying\nAs Serra’s Emissary enters, choose a card type.\nYou and creatures you control have protection from the chosen card type.';

const dualcaster = (id = 'p_dual') => card(id, 'Dualcaster Mage', 'Creature — Human Wizard', DUALCASTER,
  { power: '2', toughness: '2', cmc: 3, manaCost: '{1}{R}{R}', keywords: ['Flash'] });
const reflections = (id = 'p_refl', over = {}) => card(id, 'Reflections of Littjara', 'Enchantment', REFLECTIONS,
  { cmc: 5, manaCost: '{4}{U}', ...over });
const twincast = (id = 'p_twin') => card(id, 'Twincast', 'Instant', TWINCAST, { cmc: 2, manaCost: '{U}{U}' });
const narset = (id = 'ai_narset') => card(id, "Narset's Reversal", 'Instant', NARSET, { cmc: 2, manaCost: '{U}{U}' });
// A targeted removal spell with no registry entry, so every step is compiled.
const doom = (id = 'ai_doom') => card(id, 'Test Doom', 'Instant', 'Destroy target creature.', { cmc: 2, manaCost: '{1}{B}' });
const divination = (id = 'p_div') => card(id, 'Test Insight', 'Sorcery', 'Draw two cards.', { cmc: 3, manaCost: '{2}{U}' });
const bear = (id, cmc = 2) => card(id, `Bear ${id}`, 'Creature — Bear', '', { power: '2', toughness: '2', cmc, manaCost: `{${cmc}}` });
const lib = (side, n) => Array.from({ length: n }, (_, i) => card(`${side}_lib${i}`, `Card ${i}`, 'Instant', '', { cmc: 1 }));

const spellItem = (c, controller, over = {}) => ({
  instanceId: `${c.instanceId}_item`, card: c, controller, countered: false,
  targetCardId: null, castFrom: 'hand', ...over
});
// The ETB trigger as events.js builds it (buildStackItem), stamped with its one ability.
const etbTrigger = (source, controller, over = {}) => {
  const ability = compileAbilities(source).find(a => a.kind === 'triggered');
  return {
    instanceId: `${source.instanceId}_trig`, controller, isTrigger: true, countered: false, targetCardId: null,
    card: { name: `${source.name} ETB`, typeLine: 'Triggered Ability', manaCost: '', cmc: 0,
      rulesText: ability.raw, instanceId: `${source.instanceId}_etb`, isTrigger: true, originalCard: source, ability },
    triggerContext: { eventType: 'etb', subjectName: source.name, subjectController: controller, payload: null,
      subject: { name: source.name, typeLine: source.typeLine, rulesText: source.rulesText } },
    ...over
  };
};
const graveyardNames = (s) => [...s.playerGraveyard, ...s.aiGraveyard].map(c => c.name);
const top = (s) => s.stack[s.stack.length - 1];

describe('S16 — the sentence and its closed vocabulary', () => {
  it('Dualcaster Mage: one aimed atom on the stack, carrying the new-targets rider', () => {
    const trig = compileAbilities(dualcaster()).find(a => a.kind === 'triggered');
    expect(trig.confidence).toBe('parsed');
    expect(trig.effects).toEqual([expect.objectContaining({ kind: 'copySpell', target: 'instant or sorcery spell', mayRetarget: true })]);
    expect(hasTargetedEffect(trig)).toBe(true);
    const spec = triggerTargetSpec(trig);
    expect(spec).toMatchObject({ zone: 'stack', hint: 'instant or sorcery spell', optional: false });
    expect(spec.legal({ typeLine: 'Instant' })).toBe(true);
    expect(spec.legal({ typeLine: 'Sorcery — Arcane' })).toBe(true);
    expect(spec.legal({ typeLine: 'Creature — Bear' })).toBe(false);
    expect(soleCopySpell(trig)).toBeTruthy();
    expect(soleCopyThatSpell(trig)).toBeNull();
    // the trigger cannot resolve inline: it goes to the stack
    expect(compiledTriggerMutations(dualcaster(), 'etb', { controller: 'player', subjectController: 'player', subject: dualcaster() })).toEqual([]);
    // the coverage probe: aimed, it emits the copy
    expect(toMutations(trig, { controller: 'player', sourceCard: dualcaster(), targetId: '__probe_target__' }))
      .toEqual([expect.objectContaining({ type: 'COPY_SPELL', stackItemId: '__probe_target__', controller: 'player' })]);
    // unaimed, nothing
    expect(toMutations(trig, { controller: 'player', sourceCard: dualcaster(), targetId: null })).toEqual([]);
  });
  it('Reflections of Littjara: the subject form is a decision the rung serves, never inline', () => {
    const [entry, trig] = compileAbilities(reflections());
    expect(entry.kind).toBe('spell');
    expect(trig.effects).toEqual([expect.objectContaining({ kind: 'copySpell', subject: 'that spell', mayRetarget: true })]);
    expect(trig.effects[0].target).toBeUndefined();
    expect(hasTargetedEffect(trig)).toBe(false);
    expect(triggerTargetSpec(trig)).toBeNull();
    expect(soleCopyThatSpell(trig)).toBeTruthy();
    expect(decisionServedTrigger(trig)).toBe(true);
    expect(compiledTriggerMutations(reflections('p_refl', { chosenType: 'Instant' }), 'cast',
      { controller: 'player', subjectController: 'player', subject: twincast() })).toEqual([]);
    // the emitter needs the cast event's stack id
    expect(toMutations(trig, { controller: 'player', sourceCard: reflections() })).toEqual([]);
    expect(toMutations(trig, { controller: 'player', sourceCard: reflections(), copyStackItemId: 's1' }))
      .toEqual([expect.objectContaining({ type: 'COPY_SPELL', stackItemId: 's1' })]);
  });
  it('Twincast and Narset\'s Reversal read whole; the return rider rides the atom', () => {
    expect(compiledSpellEffects(twincast()).map(a => a.effects)).toEqual([[expect.objectContaining({ kind: 'copySpell', mayRetarget: true })]]);
    expect(compiledSpellTargetSpec(twincast())).toMatchObject({ zone: 'stack' });
    const n = compiledSpellEffects(narset());
    expect(n.map(a => a.effects)).toEqual([[expect.objectContaining({ kind: 'copySpell', returnToHand: true, mayRetarget: true })]]);
    expect(toMutations(n[0], { controller: 'ai', sourceCard: narset(), targetId: 's9' }))
      .toEqual([expect.objectContaining({ type: 'COPY_SPELL', stackItemId: 's9', returnToHand: true })]);
  });
  it('refuses the rider without a partner, and a target outside instant or sorcery', () => {
    const kinds = (t) => parseEffectAtoms(t).map(a => a.kind);
    expect(kinds('Draw a card. You may choose new targets for the copy.')).toEqual(['draw', 'unparsed']);
    expect(kinds('You may choose new targets for the copy.')).toEqual(['unparsed']);
    expect(kinds('Copy target creature spell.')).toEqual(['unparsed']);
    expect(kinds('Copy target spell.')).toEqual(['unparsed']);
    expect(kinds('Copy target instant or sorcery spell twice.')).toEqual(['unparsed']);
  });
});

describe('S16 — the as-enters card type', () => {
  it('Reflections asks a card type; Serra\'s Emissary, whose payoff has no server, still does not', () => {
    expect(asEntersChoice(reflections())).toEqual({ kind: 'cardType' });
    expect(asEntersChoice(card('p_em', "Serra's Emissary", 'Creature — Angel', EMISSARY))).toBeNull();
    expect(CARD_TYPES).toContain('Creature');
    expect(withAsEntersChoice(reflections(), 'cardType', 'Instant').chosenType).toBe('Instant');
  });
  it('the default is the type the deck casts most, never Land', () => {
    const s = base({ playerLibrary: [bear('p_b1'), bear('p_b2'), twincast('p_t1'), card('p_l1', 'Forest', 'Basic Land — Forest', ''),
      card('p_l2', 'Forest', 'Basic Land — Forest', ''), card('p_l3', 'Forest', 'Basic Land — Forest', '')] });
    expect(defaultAsEntersAnswer(s, 'player', { kind: 'cardType' })).toBe('Creature');
    expect(defaultAsEntersAnswer(base(), 'player', { kind: 'cardType' })).toBe('Creature');
  });
  it('the entry funnel stamps the default and offers the card types to the player', () => {
    const s = enterBattlefield(base({ playerLibrary: [twincast('p_t1'), twincast('p_t2')] }), reflections(), 'player', ctx);
    expect(s.playerBattlefield[0].chosenType).toBe('Instant');
    expect(s.pendingAsEntersChoice).toMatchObject({ kind: 'cardType', chosen: 'Instant', options: CARD_TYPES });
  });
});

describe('S16 — Dualcaster Mage, the player: two asks, then a copy on top', () => {
  const setup = () => {
    const pBear = bear('p_bear', 2);
    const aBig = bear('ai_big', 5);
    const aSmall = bear('ai_small', 1);
    const doomItem = spellItem(doom(), 'ai', { targetCardId: 'p_bear' });
    const trig = etbTrigger(dualcaster(), 'player');
    const s = base({ playerBattlefield: [pBear, dualcaster()], aiBattlefield: [aBig, aSmall], stack: [doomItem, trig] });
    return { s, doomItem, trig };
  };
  it('first ask: which spell — nothing on the item hands the question to the click flow', () => {
    const { s, trig } = setup();
    expect(resolveScriptedItem(s, trig, ctx)).toEqual({ handled: false });
  });
  it('second ask: new targets — the rung names the legal set and the original', () => {
    const { s, trig } = setup();
    const r = resolveScriptedItem(s, { ...trig, targetCardId: 'ai_doom' }, ctx);
    expect(r.handled).toBe(false);
    expect(r.copyRetarget).toMatchObject({ spellItemId: 'ai_doom_item', spellName: 'Test Doom', hint: 'creature', originalTargetId: 'p_bear', originalTargetName: 'Bear p_bear' });
    expect(r.copyRetarget.candidateIds.sort()).toEqual(['ai_big', 'ai_small', 'p_bear', 'p_dual']);
  });
  it('a new target: the copy is the copier\'s, on top, aimed at the new target, with fresh ids', () => {
    const { s, trig, doomItem } = setup();
    const r = resolveScriptedItem(s, { ...trig, targetCardId: 'ai_doom', copyNewTargetId: 'ai_big' }, ctx);
    expect(r.handled).toBe(true);
    const next = r.state;
    expect(next.stack).toHaveLength(2);
    expect(next.stack[0]).toBe(doomItem);
    const copy = top(next);
    expect(copy).toMatchObject({ isCopy: true, controller: 'player', countered: false, targetCardId: 'ai_big' });
    expect(copy.card).toMatchObject({ name: 'Test Doom', isCopy: true, owner: 'player' });
    expect(copy.instanceId).not.toBe(doomItem.instanceId);
    expect(copy.card.instanceId).not.toBe(doomItem.card.instanceId);
    expect(copy.castFrom).toBeUndefined();
    expect(next.logHistory.join('\n')).toMatch(/PLAYER copies "Test Doom" with "Dualcaster Mage" — the copy targets "Bear ai_big"/);
    // the trigger itself left the stack and no card reached a pile
    expect(graveyardNames(next)).toEqual([]);

    // the copy resolves exactly like the original, then ceases to exist
    const afterCopy = resolveScriptedItem(next, copy, ctx);
    expect(afterCopy.handled).toBe(true);
    expect(afterCopy.state.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_small']);
    expect(graveyardNames(afterCopy.state)).toEqual(['Bear ai_big']);
    expect(afterCopy.state.stack).toEqual([doomItem]);
    expect(afterCopy.state.logHistory.join('\n')).toMatch(/copy of "Test Doom" resolves and ceases to exist/);

    // and the original still resolves as printed, into its owner's graveyard
    const afterOriginal = resolveScriptedItem(afterCopy.state, doomItem, ctx);
    expect(afterOriginal.state.playerBattlefield.map(c => c.instanceId)).toEqual(['p_dual']);
    // the AI's dead creature and its own spell in its pile; the player's creature in theirs — and no copy anywhere
    expect(afterOriginal.state.aiGraveyard.map(c => c.name)).toEqual(['Bear ai_big', 'Test Doom']);
    expect(afterOriginal.state.playerGraveyard.map(c => c.name)).toEqual(['Bear p_bear']);
    expect([...afterOriginal.state.aiGraveyard, ...afterOriginal.state.playerGraveyard].some(c => c.isCopy)).toBe(false);
  });
  it('Esc keeps the original targets', () => {
    const { s, trig } = setup();
    const r = resolveScriptedItem(s, { ...trig, targetCardId: 'ai_doom' }, { ...ctx, skipTargeting: true });
    expect(r.handled).toBe(true);
    expect(top(r.state)).toMatchObject({ isCopy: true, controller: 'player', targetCardId: 'p_bear' });
  });
  it('a click outside the legal set is ignored and the targets are kept', () => {
    const { s, trig } = setup();
    const r = resolveScriptedItem(s, { ...trig, targetCardId: 'ai_doom', copyNewTargetId: 'nope' }, ctx);
    expect(top(r.state)).toMatchObject({ isCopy: true, targetCardId: 'p_bear' });
  });
  it('nothing to copy is an honest nothing, popped and logged', () => {
    const trig = etbTrigger(dualcaster(), 'player');
    const s = base({ playerBattlefield: [dualcaster()], stack: [spellItem(bear('ai_spell'), 'ai'), trig] });
    const r = resolveScriptedItem(s, trig, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.stack).toHaveLength(1);
    expect(r.state.logHistory.join('\n')).toMatch(/no instant or sorcery spell on the stack — it does nothing/);
  });
  it('a countered copy and a fizzled copy reach no graveyard', () => {
    const { s, trig } = setup();
    const withCopy = resolveScriptedItem(s, { ...trig, targetCardId: 'ai_doom', copyNewTargetId: 'ai_big' }, ctx).state;
    const copy = top(withCopy);
    const countered = resolveScriptedItem(withCopy, { ...copy, countered: true }, ctx);
    expect(countered.state.stack).toHaveLength(1);
    expect(graveyardNames(countered.state)).toEqual([]);
    expect(countered.state.logHistory.join('\n')).toMatch(/is countered and does not resolve. The copy ceases to exist/);
    const gone = { ...withCopy, aiBattlefield: withCopy.aiBattlefield.filter(c => c.instanceId !== 'ai_big') };
    const fizzled = resolveScriptedItem(gone, copy, ctx);
    expect(fizzled.state.stack).toHaveLength(1);
    expect(graveyardNames(fizzled.state)).toEqual([]);
    // the enactor's standard cleanup drops it too
    const fallback = resolveWithFallback(withCopy, copy, ctx);
    expect(fallback.stack).toHaveLength(1);
    expect(graveyardNames(fallback)).toEqual([]);
    // and an enactor MOVE_CARD naming the copy
    const moved = applyMutations(withCopy, [{ type: 'MOVE_CARD', cardId: copy.instanceId, to: 'hand' }], 'player', ctx);
    expect(moved.stack).toHaveLength(1);
    expect(moved.playerHand).toEqual([]);
    expect(moved.aiHand).toEqual([]);
  });
});

describe('S16 — Dualcaster Mage, the AI: the topmost spell, and the stated policy', () => {
  it('removal aimed at its own creature is copied back at the opponent\'s most expensive legal creature', () => {
    const doomItem = spellItem(doom('p_doom'), 'player', { targetCardId: 'ai_bear' });
    const trig = etbTrigger(dualcaster('ai_dual'), 'ai');
    const s = base({ playerBattlefield: [bear('p_small', 1), bear('p_big', 6)], aiBattlefield: [bear('ai_bear'), dualcaster('ai_dual')],
      stack: [doomItem, trig] });
    const r = resolveScriptedItem(s, trig, ctx);
    expect(r.handled).toBe(true);
    expect(top(r.state)).toMatchObject({ isCopy: true, controller: 'ai', targetCardId: 'p_big' });
    expect(r.state.logHistory.join('\n')).toMatch(/AI copies "Test Doom" with "Dualcaster Mage" — the copy targets "Bear p_big"/);
  });
  it('anything else keeps its targets; a spell with none is copied as it is, and the AI reaps it', () => {
    const drawItem = spellItem(divination(), 'player');
    const trig = etbTrigger(dualcaster('ai_dual'), 'ai');
    const s = base({ aiBattlefield: [dualcaster('ai_dual')], aiLibrary: lib('ai', 4), playerLibrary: lib('p', 4), stack: [drawItem, trig] });
    const r = resolveScriptedItem(s, trig, ctx);
    const copy = top(r.state);
    expect(copy).toMatchObject({ isCopy: true, controller: 'ai', targetCardId: null });
    const resolved = resolveScriptedItem(r.state, copy, ctx).state;
    expect(resolved.aiHand).toHaveLength(2);
    expect(resolved.playerHand).toHaveLength(0);
    expect(graveyardNames(resolved)).toEqual([]);
    expect(resolved.stack).toEqual([drawItem]);
  });
  it('removal aimed at the opponent\'s creature keeps that target', () => {
    const doomItem = spellItem(doom('p_doom'), 'player', { targetCardId: 'p_own' });
    const trig = etbTrigger(dualcaster('ai_dual'), 'ai');
    const s = base({ playerBattlefield: [bear('p_own')], aiBattlefield: [dualcaster('ai_dual')], stack: [doomItem, trig] });
    expect(top(resolveScriptedItem(s, trig, ctx).state)).toMatchObject({ isCopy: true, targetCardId: 'p_own' });
  });
});

describe('S16 — Reflections of Littjara, from the cast event to the token', () => {
  const castAs = (state, c, controller) => pushSpellToStack(state, spellItem(c, controller), ctx);
  it('triggers only for the chosen type, and only for its controller\'s casts', () => {
    const s = base({ playerBattlefield: [reflections('p_refl', { chosenType: 'Instant' })] });
    const instant = castAs(s, twincast('p_t1'), 'player');
    expect(instant.stacked).toEqual(['Reflections of Littjara']);
    expect(top(instant.state)).toMatchObject({ isTrigger: true, controller: 'player' });
    expect(top(instant.state).triggerContext.payload).toEqual({ stackInstanceId: 'p_t1_item' });
    expect(castAs(s, divination('p_d1'), 'player').stacked).toEqual([]);
    expect(castAs(s, twincast('ai_t1'), 'ai').stacked).toEqual([]);
    // a Reflections that never chose observes nothing
    expect(castAs(base({ playerBattlefield: [reflections()] }), twincast('p_t2'), 'player').stacked).toEqual([]);
    // the trigger predicate agrees with the bus
    const [, trig] = compileAbilities(reflections());
    expect(matchTriggeredAbilities(reflections('p_refl', { chosenType: 'Instant' }), 'cast',
      { controller: 'player', subjectController: 'player', subject: { typeLine: 'Instant' } })).toEqual([trig]);
    expect(matchTriggeredAbilities(reflections('p_refl', { chosenType: 'Instant' }), 'cast',
      { controller: 'player', subjectController: 'player', subject: { typeLine: 'Sorcery' } })).toEqual([]);
  });
  it('the trigger copies the cast spell; the copy is not itself a cast', () => {
    const s = base({ playerBattlefield: [reflections('p_refl', { chosenType: 'Sorcery' })], playerLibrary: lib('p', 6) });
    const cast = castAs(s, divination('p_d1'), 'player');
    const trig = top(cast.state);
    const r = resolveScriptedItem(cast.state, trig, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.stack).toHaveLength(2);
    expect(top(r.state)).toMatchObject({ isCopy: true, controller: 'player' });
    expect(top(r.state).card.name).toBe('Test Insight');
    expect(r.state.spellsCastThisTurn.player.all).toBe(1);
    // the copy resolves (two cards), ceases; the original resolves (two more) and is binned
    const afterCopy = resolveScriptedItem(r.state, top(r.state), ctx).state;
    expect(afterCopy.playerHand).toHaveLength(2);
    expect(graveyardNames(afterCopy)).toEqual([]);
    const afterAll = resolveScriptedItem(afterCopy, top(afterCopy), ctx).state;
    expect(afterAll.playerHand).toHaveLength(4);
    expect(afterAll.playerGraveyard.map(c => c.name)).toEqual(['Test Insight']);
    expect(afterAll.stack).toEqual([]);
  });
  it('a copy of a creature spell becomes a token as it resolves; the original enters as itself', () => {
    const s = base({ playerBattlefield: [reflections('p_refl', { chosenType: 'Creature' })] });
    const cast = castAs(s, bear('p_bear', 2), 'player');
    expect(cast.stacked).toEqual(['Reflections of Littjara']);
    const r = resolveScriptedItem(cast.state, top(cast.state), ctx);
    expect(top(r.state)).toMatchObject({ isCopy: true });
    const afterCopy = resolveScriptedItem(r.state, top(r.state), ctx).state;
    const tokens = afterCopy.playerBattlefield.filter(c => c.isToken);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ name: 'Bear p_bear', power: '2', toughness: '2' });
    expect(tokens[0].typeLine).toMatch(/^Token Creature — Bear$/);
    expect(afterCopy.playerBattlefield.filter(c => !c.isToken).map(c => c.name)).toEqual(['Reflections of Littjara']);
    expect(graveyardNames(afterCopy)).toEqual([]);
    const afterAll = resolveScriptedItem(afterCopy, top(afterCopy), ctx).state;
    expect(afterAll.playerBattlefield.filter(c => c.name === 'Bear p_bear').map(c => !!c.isToken).sort()).toEqual([false, true]);
    expect(afterAll.stack).toEqual([]);
  });
  it('the spell gone from the stack is an honest nothing', () => {
    const s = base({ playerBattlefield: [reflections('p_refl', { chosenType: 'Instant' })] });
    const cast = castAs(s, twincast('p_t1'), 'player');
    const trig = top(cast.state);
    const r = resolveScriptedItem({ ...cast.state, stack: [trig] }, trig, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.stack).toEqual([]);
    expect(r.state.logHistory.join('\n')).toMatch(/no longer on the stack — it does nothing/);
  });
});

describe('S16 — the spells: Twincast and Narset\'s Reversal', () => {
  it('Twincast with no named target copies the topmost legal spell and goes to the graveyard', () => {
    const doomItem = spellItem(doom(), 'ai', { targetCardId: 'p_bear' });
    const twin = spellItem(twincast(), 'player');
    const s = base({ playerBattlefield: [bear('p_bear')], aiBattlefield: [bear('ai_bear', 4)],
      stack: [doomItem, spellItem(bear('ai_creature'), 'ai'), twin] });
    // the player is asked about new targets first
    const ask = resolveScriptedItem(s, twin, ctx);
    expect(ask).toMatchObject({ handled: false, copyRetarget: { spellName: 'Test Doom', originalTargetId: 'p_bear' } });
    const r = resolveScriptedItem(s, { ...twin, copyNewTargetId: 'ai_bear' }, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.stack).toHaveLength(3);
    expect(top(r.state)).toMatchObject({ isCopy: true, controller: 'player', targetCardId: 'ai_bear' });
    expect(top(r.state).card.name).toBe('Test Doom');
    expect(r.state.playerGraveyard.map(c => c.name)).toEqual(['Twincast']);
  });
  it('Twincast with nothing legal on the stack does nothing and is binned', () => {
    const twin = spellItem(twincast(), 'player');
    const s = base({ stack: [spellItem(bear('ai_creature'), 'ai'), twin] });
    const r = resolveScriptedItem(s, twin, ctx);
    expect(r.state.stack).toHaveLength(1);
    expect(r.state.playerGraveyard.map(c => c.name)).toEqual(['Twincast']);
    expect(r.state.logHistory.join('\n')).toMatch(/no instant or sorcery spell on the stack to copy/);
  });
  it("Narset's Reversal: the AI copies the player's spell and hands the original back", () => {
    const doomItem = spellItem(doom('p_doom'), 'player', { targetCardId: 'ai_bear', card: { ...doom('p_doom'), isKicked: true, xValue: 0 } });
    const nar = spellItem(narset(), 'ai', { targetCardId: 'p_doom_item' });
    const s = base({ playerBattlefield: [bear('p_big', 5)], aiBattlefield: [bear('ai_bear')], stack: [doomItem, nar] });
    const r = resolveScriptedItem(s, nar, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.stack).toHaveLength(1);
    expect(top(r.state)).toMatchObject({ isCopy: true, controller: 'ai', targetCardId: 'p_big' });
    expect(r.state.playerHand.map(c => c.name)).toEqual(['Test Doom']);
    expect(r.state.playerHand[0].isKicked).toBeUndefined();
    expect(r.state.aiGraveyard.map(c => c.name)).toEqual(["Narset's Reversal"]);
    expect(r.state.logHistory.join('\n')).toMatch(/"Test Doom" is returned to PLAYER's hand/);
  });
});
