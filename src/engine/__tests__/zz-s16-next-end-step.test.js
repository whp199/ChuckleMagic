// 0.8.4 S16 — token copies of a target with riders, and the delayed
// "at the beginning of the next end step" trigger (The Fire Crystal); the
// until-end-of-turn copy Cursed Mirror makes of a creature as it enters.
//
// Every oracle string below is the printing in .scryfall-cache — note that
// The Fire Crystal's copy line carries NO "except" rider on Scryfall; the
// rider form is pinned on a fixture so the vocabulary is measured too.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, cloneShapeOf, triggerTargetSpec, parseEffectAtoms } from '../abilities';
import { applyMutations, enterBattlefield, fireUpkeepEndTriggers, sweepAtNextEndStep } from '../mutations';
import { legalTargetsForSpec, resolveScriptedItem } from '../resolution';
import { validateAiAction } from '../../services/aiValidation';
import { stripUntilEndOfTurn } from '../temporary';
import { endStepKeyOf } from '../phases';
import { mirrorState } from '../mirror';
import { tokenCopySpec } from '../tokens';
import { ownsStaticGrant, staticClauseServed } from '../statics';
import { hasKeyword, getManaProduction } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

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

const FIRE_CRYSTAL = "Red spells you cast cost {1} less to cast.\nCreatures you control have haste.\n{4}{R}{R}, {T}: Create a token that's a copy of target creature you control. Sacrifice it at the beginning of the next end step.";
const CURSED_MIRROR = '{T}: Add {R}.\nAs this artifact enters, you may have it become a copy of any creature on the battlefield until end of turn, except it has haste.';

const crystal = (id = 'p_crystal') => card(id, 'The Fire Crystal', 'Legendary Artifact', FIRE_CRYSTAL, { manaCost: '{3}{R}', cmc: 4 });
const bear = (id = 'p_bear') => card(id, 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 });
const ogre = (id = 'ai_ogre') => card(id, 'Ogre', 'Creature — Ogre', '', { power: '3', toughness: '3', cmc: 3 });
const activated = (c) => compileAbilities(c).find(a => a.kind === 'activated');

describe('S16 — The Fire Crystal: a copy of your own creature, sacrificed at the next end step', () => {
  it('compiles as one activated ability whose target is narrowed to the caster\'s board', () => {
    const act = activated(crystal());
    expect(act.effects.map(e => e.kind)).toEqual(['tokenCopyOfTarget', 'lastTokenAtNextEndStep']);
    expect(act.effects[0]).toMatchObject({ target: 'creature you control', amount: 1 });
    expect(act.effects[1]).toMatchObject({ action: 'sacrifice', plural: false });
    expect(act.confidence).toBe('parsed');
    const spec = triggerTargetSpec(act);
    expect(spec).toMatchObject({ ownSideOnly: true, opponentOnly: false, zone: 'battlefield' });
    const s = base({ playerBattlefield: [crystal(), bear()], aiBattlefield: [ogre()] });
    expect(legalTargetsForSpec(s, spec, crystal(), 'player').map(c => c.instanceId)).toEqual(['p_bear']);
  });

  it('mints the copy stamped for the next end step, and the beginning of the end step takes it', () => {
    const s = base({ playerBattlefield: [crystal(), bear()], aiBattlefield: [ogre()] });
    const muts = toMutations(activated(crystal()), { controller: 'player', sourceCard: crystal(), targetId: 'p_bear', state: s });
    expect(muts).toEqual([expect.objectContaining({ type: 'CREATE_TOKEN', name: 'Bear', typeLine: 'Token Creature — Bear', atNextEndStep: 'sacrifice' })]);
    const after = applyMutations(s, muts, 'player', ctx);
    const token = after.playerBattlefield.find(c => c.isToken);
    // main phase: no end step is in progress, so the stamp names none
    expect(token).toMatchObject({ name: 'Bear', atNextEndStep: { action: 'sacrifice', after: null } });
    expect(after.logHistory.some(l => /Sacrificed at the beginning of the next end step/.test(l))).toBe(true);
    const end = fireUpkeepEndTriggers({ ...after, currentPhase: 'end' }, 'endStep', 'player', ctx);
    expect(end.fired).toContain('Bear');
    expect(end.state.playerBattlefield.some(c => c.isToken)).toBe(false);
    expect(end.state.playerBattlefield.find(c => c.instanceId === 'p_bear')).toBeTruthy();
    expect(end.state.logHistory.some(l => /\[Delayed\] "Bear" is sacrificed at the beginning of the end step/.test(l))).toBe(true);
    // a token: it dissolves rather than reaching a graveyard
    expect(end.state.playerGraveyard).toEqual([]);
    // S16 fix — served ONCE: the rider is not a triggered ability of the
    // crystal, so no phantom "End Step Trigger" is pushed for the enactor
    expect(end.state.stack).toEqual([]);
    expect(end.stacked).toEqual([]);
  });

  it('minted during an end step, the token lives until the FOLLOWING end step, on either side\'s turn', () => {
    // Four-seat series, step 2A — the key changed format ON PURPOSE, from
    // `${turnNumber}:${ordinal}:own|opp` to `${turnOrdinal}:${ordinal}`
    // (phases.js endStepKeyOf): the old key COLLIDED in a pod — two
    // opponents' end steps of the same round both read `4:1:opp` from a third
    // chair, so a token minted during the first would have survived the
    // second — and the positional ordinal is seat-invariant under the
    // transposition when the state carries its seating (`turnOrder` and
    // `activePlayer` are swapped together), which is what the mirrored check
    // below relies on. `{turnNumber: 4, activePlayer: 'player'}` is ordinal 8.
    const during = base({ currentPhase: 'end', turnOrder: ['player', 'ai'], playerBattlefield: [crystal(), bear()], aiBattlefield: [ogre()] });
    expect(endStepKeyOf(during, 'player')).toBe('8:1');
    const muts = toMutations(activated(crystal()), { controller: 'player', sourceCard: crystal(), targetId: 'p_bear', state: during });
    const after = applyMutations(during, muts, 'player', ctx);
    const token = after.playerBattlefield.find(c => c.isToken);
    expect(token.atNextEndStep).toEqual({ action: 'sacrifice', after: '8:1' });
    // the beginning of THIS end step has passed: nothing happens to it here
    const same = fireUpkeepEndTriggers(after, 'endStep', 'player', ctx);
    expect(same.state.playerBattlefield.some(c => c.isToken)).toBe(true);
    // ... and the same answer from the other chair (the seat mirror swaps
    // activePlayer and turnOrder together, so the positional key reads the
    // same: in the view the active seat `ai` sits at index 0 of `turnOrder`)
    const mirrored = sweepAtNextEndStep(mirrorState(after), ctx);
    expect(mirrored.names).toEqual([]);
    // cleanup keeps the stamp — it is a delayed trigger, not an until-end-of-turn effect
    expect(stripUntilEndOfTurn(token).atNextEndStep).toEqual({ action: 'sacrifice', after: '8:1' });
    // the opponent's end step of the same round is the next one
    const next = fireUpkeepEndTriggers({ ...after, activePlayer: 'ai', priorityPlayer: 'ai' }, 'endStep', 'ai', ctx);
    expect(next.fired).toContain('Bear');
    expect(next.state.playerBattlefield.some(c => c.isToken)).toBe(false);
  });

  it('the riders are all-or-nothing: a keyword rider is written into the token, anything else refuses the sentence', () => {
    const hasted = card('p_h', 'Hasty Crystal', 'Artifact', "{T}: Create a token that's a copy of target creature you control, except it has haste. Sacrifice it at the beginning of the next end step.");
    const act = activated(hasted);
    expect(act.effects.map(e => e.kind)).toEqual(['tokenCopyOfTarget', 'lastTokenAtNextEndStep']);
    expect(act.effects[0].exceptKeywords).toEqual(['haste']);
    const s = base({ playerBattlefield: [hasted, bear()] });
    const muts = toMutations(act, { controller: 'player', sourceCard: hasted, targetId: 'p_bear', state: s });
    expect(muts[0].rulesText).toMatch(/Haste/);
    expect(muts[0].atNextEndStep).toBe('sacrifice');
    const minted = applyMutations(s, muts, 'player', ctx).playerBattlefield.find(c => c.isToken);
    expect(hasKeyword(minted, 'haste')).toBe(true);
    // a rider outside the vocabulary refuses the whole sentence
    const prot = activated(card('p_x', 'X', 'Artifact', "{T}: Create a token that's a copy of target creature, except it has protection from red."));
    expect(prot.effects.map(e => e.kind)).toEqual(['unparsed']);
    // the delayed rider with no token-minting partner is unparsed, not silently dropped
    const alone = activated(card('p_y', 'Y', 'Artifact', '{T}: Sacrifice it at the beginning of the next end step.'));
    expect(alone.effects.map(e => e.kind)).toEqual(['unparsed']);
    expect(parseEffectAtoms('Draw a card. Exile it at the beginning of the next end step.').map(e => e.kind)).toEqual(['draw', 'unparsed']);
  });

  it('the exile form, on a plain token mint, exiles the token — which dissolves', () => {
    const atoms = parseEffectAtoms('Create a 1/1 red Warrior creature token. Exile that token at the beginning of the next end step.');
    expect(atoms.map(e => e.kind)).toEqual(['token', 'lastTokenAtNextEndStep']);
    expect(atoms[1]).toMatchObject({ action: 'exile', plural: false });
    const muts = toMutations({ effects: atoms }, { controller: 'ai', state: base() });
    expect(muts).toEqual([expect.objectContaining({ type: 'CREATE_TOKEN', atNextEndStep: 'exile' })]);
    const after = applyMutations(base(), muts, 'ai', ctx);
    expect(after.aiBattlefield.find(c => c.isToken).atNextEndStep).toEqual({ action: 'exile', after: null });
    const end = fireUpkeepEndTriggers({ ...after, currentPhase: 'end' }, 'endStep', 'player', ctx);
    expect(end.state.aiBattlefield).toEqual([]);
    expect(end.state.aiExile).toEqual([]);
    expect(end.state.logHistory.some(l => /is exiled at the beginning of the end step/.test(l))).toBe(true);
  });
});

describe('S16 — Cursed Mirror: a copy of a creature until end of turn', () => {
  const mirror = (id = 'ai_mirror') => card(id, 'Cursed Mirror', 'Artifact', CURSED_MIRROR,
    { manaCost: '{3}', cmc: 3, color: '', colors: [], keywords: [], imageUrl: 'mirror.jpg' });
  const titan = () => card('p_titan', 'Grave Titan', 'Creature — Giant', 'Deathtouch\nWhenever Grave Titan enters or attacks, create two 2/2 black Zombie creature tokens.',
    { power: '6', toughness: '6', cmc: 6, manaCost: '{4}{B}{B}', color: 'B', colors: ['B'], keywords: ['Deathtouch'], imageUrl: 'titan.jpg' });

  it('reads the shape the 0.8.3 vocabulary refused, and the statics rung owns the sentence', () => {
    expect(cloneShapeOf(mirror())).toMatchObject({ untilEndOfTurn: true, keywords: ['haste'], filter: 'creature', scope: 'any', tapped: false });
    expect(cloneShapeOf({ name: 'X', rulesText: 'As this artifact enters, you may have it become a copy of any creature on the battlefield until end of turn, except it has protection from blue.' })).toBeNull();
    expect(compileAbilities(mirror()).find(a => a.kind === 'static')).toMatchObject({ confidence: 'exact' });
    expect(ownsStaticGrant(mirror())).toBe(true);
    expect(staticClauseServed(mirror(), CURSED_MIRROR.split('\n')[1])).toBe(true);
  });

  it('the AI enters as the best creature with haste, stamped to come back as the mirror at cleanup', () => {
    const s = base({ playerBattlefield: [titan()], aiBattlefield: [card('ai_bear', 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 })] });
    const after = enterBattlefield(s, mirror(), 'ai', ctx);
    const entered = after.aiBattlefield.find(c => c.instanceId === 'ai_mirror');
    expect(entered).toMatchObject({
      name: 'Grave Titan', typeLine: 'Creature — Giant', power: '6', toughness: '6', manaCost: '{4}{B}{B}', cmc: 6,
      color: 'B', imageUrl: 'titan.jpg', cloneOf: 'Grave Titan', temporaryCopy: true,
      originalName: 'Cursed Mirror', originalTypeLine: 'Artifact', originalPower: null, originalToughness: null,
      originalManaCost: '{3}', originalCmc: 3, originalImageUrl: 'mirror.jpg', originalKeywords: []
    });
    expect(entered.rulesText).toMatch(/Haste$/);
    expect(entered.keywords).toEqual(['Deathtouch', 'Haste']);
    expect(hasKeyword(entered, 'haste')).toBe(true);
    expect(entered.originalRulesText).toBe(CURSED_MIRROR);
    expect(after.logHistory.some(l => /"Cursed Mirror" enters as a copy of "Grave Titan" until end of turn/.test(l))).toBe(true);
    // the copied creature's ETB is the copy's own (CR 707.4): two Zombies
    expect(after.aiBattlefield.filter(c => c.isToken && /Zombie/.test(c.name)).length).toBe(2);
    // while it is a copy, it has no mana ability and a token copy of it is a Titan
    expect(getManaProduction(entered)).toBeFalsy();
    expect(tokenCopySpec(entered, { controller: 'ai' })).toMatchObject({ name: 'Grave Titan', typeLine: 'Token Creature — Giant', power: '6' });
    // cleanup: the mirror again, with its mana ability and no residue
    const restored = stripUntilEndOfTurn(entered);
    expect(restored).toMatchObject({ name: 'Cursed Mirror', typeLine: 'Artifact', rulesText: CURSED_MIRROR, manaCost: '{3}', cmc: 3, color: '', imageUrl: 'mirror.jpg', keywords: [] });
    expect(restored.power).toBeUndefined();
    expect(restored.toughness).toBeUndefined();
    expect(Object.keys(restored).filter(k => /^original|^temporaryCopy$|^cloneOf$/.test(k))).toEqual([]);
    expect(getManaProduction(restored)).toBeTruthy();
    // and the real turn boundary is that cleanup
    const ended = progressPhase({ ...after, currentPhase: 'end', activePlayer: 'ai', priorityPlayer: 'ai' });
    expect(ended.aiBattlefield.find(c => c.instanceId === 'ai_mirror')).toMatchObject({ name: 'Cursed Mirror', typeLine: 'Artifact' });
  });

  it('the player is asked, with the duration in the label; the pick copies until end of turn, Cancel enters the mirror', () => {
    const s = base({ aiBattlefield: [card('ai_ogre', 'Ogre', 'Creature — Ogre', 'Trample', { power: '3', toughness: '3', cmc: 3, keywords: ['Trample'] })] });
    const parked = enterBattlefield(s, mirror('p_mirror'), 'player', ctx);
    expect(parked.playerBattlefield).toEqual([]);
    expect(parked.pendingCardPick).toMatchObject({ action: 'enterAsCopy', candidateIds: ['ai_ogre'], min: 0 });
    expect(parked.pendingCardPick.label).toMatch(/until end of turn/);
    const copied = applyMutations({ ...parked, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...parked.pendingCardPick.rider, copyOfId: 'ai_ogre' }], 'player', ctx);
    const asOgre = copied.playerBattlefield.find(c => c.instanceId === 'p_mirror');
    expect(asOgre).toMatchObject({ name: 'Ogre', typeLine: 'Creature — Ogre', power: '3', temporaryCopy: true, originalName: 'Cursed Mirror' });
    expect(asOgre.keywords).toEqual(['Trample', 'Haste']);
    expect(stripUntilEndOfTurn(asOgre)).toMatchObject({ name: 'Cursed Mirror', typeLine: 'Artifact', rulesText: CURSED_MIRROR });
    const itself = applyMutations({ ...parked, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...parked.pendingCardPick.rider, copyOfId: null }], 'player', ctx);
    expect(itself.playerBattlefield.find(c => c.instanceId === 'p_mirror')).toMatchObject({ name: 'Cursed Mirror', typeLine: 'Artifact', rulesText: CURSED_MIRROR });
    expect(itself.logHistory.some(l => /enters as itself/.test(l))).toBe(true);
  });
});

describe('S16 — the activation end to end: the stack item, the rung, the validator', () => {
  it('the ability rung resolves the stack item onto the board with the stamp', () => {
    const c = crystal();
    const act = activated(c);
    const item = {
      instanceId: 'ability_1', controller: 'player', targetCardId: 'p_bear', countered: false, isAbility: true,
      card: { name: 'The Fire Crystal Ability', typeLine: 'Activated Ability', manaCost: '', cmc: 0,
        rulesText: act.effectText, instanceId: 'p_crystal_ability_1', isAbility: true, originalCard: c, ability: act }
    };
    const s = base({ playerBattlefield: [c, bear()], aiBattlefield: [ogre()], stack: [item] });
    const res = resolveScriptedItem(s, item, ctx);
    expect(res.handled).toBe(true);
    expect(res.state.stack).toEqual([]);
    expect(res.state.playerBattlefield.find(t => t.isToken)).toMatchObject({ name: 'Bear', atNextEndStep: { action: 'sacrifice', after: null } });
    expect(res.state.logHistory.some(l => /\[Ability\] "The Fire Crystal" resolves/.test(l))).toBe(true);
  });

  it('the validator binds the AI to its own side, as the player\'s picker is bound', () => {
    const c = crystal('ai_crystal');
    const act = activated(c);
    const s = base({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [bear()], aiBattlefield: [c, ogre()] });
    const wrong = validateAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: 'ai_crystal', abilityId: act.id, targetCardId: 'p_bear' });
    expect(wrong.ok).toBe(false);
    expect(wrong.reason).toMatch(/wrong side/);
    const own = validateAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: 'ai_crystal', abilityId: act.id, targetCardId: 'ai_ogre' });
    expect(own.ok).toBe(true);
  });
});

describe('S16 fix — the rider is not a trigger of the crystal; the token\'s own trigger; the copy at rest', () => {
  it('The Fire Crystal owns no end-step trigger: nothing is pushed at its controller\'s end step, token or no token', () => {
    const s = base({ currentPhase: 'end', playerBattlefield: [crystal(), bear()], aiBattlefield: [ogre()] });
    const end = fireUpkeepEndTriggers(s, 'endStep', 'player', ctx);
    expect(end.state.stack).toEqual([]);
    expect(end.stacked).toEqual([]);
    expect(end.fired).toEqual([]);
    expect(end.state.logHistory.filter(l => /end-step trigger/.test(l))).toEqual([]);
    // the same wording inside an unreadable ability is a delayed trigger too,
    // never the permanent's own — Nezahal's return, Flickerwisp's
    const nezahal = card('p_nez', 'Nezahal, Primal Tide', 'Legendary Creature — Elder Dinosaur',
      "This spell can't be countered.\nYou have no maximum hand size.\nWhenever an opponent casts a noncreature spell, draw a card.\nDiscard three cards: Exile Nezahal. Return it to the battlefield tapped under its owner's control at the beginning of the next end step.",
      { power: '7', toughness: '7' });
    const wisp = card('p_wisp', 'Flickerwisp', 'Creature — Elemental',
      "Flying\nWhen this creature enters, exile another target permanent. Return that card to the battlefield under its owner's control at the beginning of the next end step.",
      { power: '3', toughness: '1' });
    const quiet = fireUpkeepEndTriggers(base({ currentPhase: 'end', playerBattlefield: [nezahal, wisp] }), 'endStep', 'player', ctx);
    expect(quiet.state.stack).toEqual([]);
    expect(quiet.stacked).toEqual([]);
    // "the end step" WITHOUT "next" is still a printed trigger (Ball Lightning)
    const bolt = card('p_bl', 'Ball Lightning', 'Creature — Elemental', 'Trample\nHaste\nAt the beginning of the end step, sacrifice Ball Lightning.', { power: '6', toughness: '1' });
    const loud = fireUpkeepEndTriggers(base({ currentPhase: 'end', playerBattlefield: [bolt] }), 'endStep', 'player', ctx);
    expect([...loud.fired, ...loud.stacked]).toContain('Ball Lightning');
  });

  it('a token copy of a creature with its own end-step trigger: the trigger fires, THEN the delayed sacrifice takes the token', () => {
    const sage = card('p_sage', 'Sage', 'Creature — Human Wizard', 'At the beginning of your end step, draw a card.', { power: '1', toughness: '1', cmc: 2 });
    const lib = ['l1', 'l2', 'l3'].map(id => card(id, `Card ${id}`, 'Instant', ''));
    const s = base({ playerBattlefield: [crystal(), sage], playerLibrary: lib });
    const muts = toMutations(activated(crystal()), { controller: 'player', sourceCard: crystal(), targetId: 'p_sage', state: s });
    const after = applyMutations(s, muts, 'player', ctx);
    const token = after.playerBattlefield.find(c => c.isToken);
    expect(token).toMatchObject({ name: 'Sage', atNextEndStep: { action: 'sacrifice', after: null } });
    const end = fireUpkeepEndTriggers({ ...after, currentPhase: 'end' }, 'endStep', 'player', ctx);
    // both the Sage and its copy drew — the copy was on the battlefield when
    // the step began (CR 603.3b) — and only then was it sacrificed
    expect(end.state.playerHand.length).toBe(2);
    expect(end.state.playerLibrary.length).toBe(1);
    expect(end.state.playerBattlefield.some(c => c.isToken)).toBe(false);
    expect(end.state.playerBattlefield.find(c => c.instanceId === 'p_sage')).toBeTruthy();
    expect(end.state.stack).toEqual([]);
    const drawAt = end.state.logHistory.findIndex(l => /draw/i.test(l) && !/\[Delayed\]/.test(l));
    const sweepAt = end.state.logHistory.findIndex(l => /\[Delayed\] "Sage" is sacrificed/.test(l));
    expect(drawAt).toBeGreaterThanOrEqual(0);
    expect(sweepAt).toBeGreaterThan(drawAt);
  });

  it('a Cursed Mirror that is a copy leaves the battlefield as the mirror, at once, while the death is a creature\'s', () => {
    const mirror = card('ai_mirror', 'Cursed Mirror', 'Artifact', CURSED_MIRROR,
      { manaCost: '{3}', cmc: 3, color: '', colors: [], keywords: [], imageUrl: 'mirror.jpg' });
    const titan = card('p_titan', 'Grave Titan', 'Creature — Giant', 'Deathtouch\nWhenever Grave Titan enters or attacks, create two 2/2 black Zombie creature tokens.',
      { power: '6', toughness: '6', cmc: 6, manaCost: '{4}{B}{B}', color: 'B', colors: ['B'], keywords: ['Deathtouch'], imageUrl: 'titan.jpg' });
    const artist = card('ai_artist', 'Mourner', 'Creature — Human', 'Whenever a creature you control dies, you gain 1 life.', { power: '1', toughness: '1' });
    const s = base({ playerBattlefield: [titan], aiBattlefield: [artist] });
    const entered = enterBattlefield(s, mirror, 'ai', ctx);
    expect(entered.aiBattlefield.find(c => c.instanceId === 'ai_mirror')).toMatchObject({ name: 'Grave Titan', temporaryCopy: true });
    // destroyed mid-turn: the graveyard holds Cursed Mirror, not a Grave Titan
    const died = applyMutations(entered, [{ type: 'MOVE_CARD', cardId: 'ai_mirror', to: 'graveyard' }], 'ai', ctx);
    expect(died.aiGraveyard.length).toBe(1);
    const atRest = died.aiGraveyard[0];
    expect(atRest).toMatchObject({ instanceId: 'ai_mirror', name: 'Cursed Mirror', typeLine: 'Artifact', rulesText: CURSED_MIRROR, manaCost: '{3}', cmc: 3, color: '', imageUrl: 'mirror.jpg', keywords: [] });
    expect(atRest.power).toBeUndefined();
    expect(Object.keys(atRest).filter(k => /^original|^temporaryCopy$|^cloneOf$/.test(k))).toEqual([]);
    expect(died.playerGraveyard).toEqual([]);
    expect(died.logHistory.some(l => /\[Copy\] "Grave Titan" leaves the battlefield and is "Cursed Mirror" again/.test(l))).toBe(true);
    // ... but what died was a creature (CR 603.10a): the dies listener saw a Titan
    expect(died.aiLife).toBe(41);
    // bounced instead: a Cursed Mirror in hand
    const bounced = applyMutations(entered, [{ type: 'MOVE_CARD', cardId: 'ai_mirror', to: 'hand' }], 'ai', ctx);
    expect(bounced.aiHand.map(c => [c.name, c.typeLine, c.temporaryCopy])).toEqual([['Cursed Mirror', 'Artifact', undefined]]);
    // exiled: the same
    const exiled = applyMutations(entered, [{ type: 'MOVE_CARD', cardId: 'ai_mirror', to: 'exile' }], 'ai', ctx);
    expect(exiled.aiExile.map(c => [c.name, c.typeLine])).toEqual([['Cursed Mirror', 'Artifact']]);
    // a permanent still ON the battlefield is untouched by a neighbour's death
    const other = applyMutations(entered, [{ type: 'MOVE_CARD', cardId: 'ai_artist', to: 'graveyard' }], 'ai', ctx);
    expect(other.aiBattlefield.find(c => c.instanceId === 'ai_mirror')).toMatchObject({ name: 'Grave Titan', temporaryCopy: true });
  });
});
