// EDHREC cluster 136 — transforming double-faced cards, the paths to the back
// face: the audit's access rule, the activation conditions (Bloodline Keeper,
// Matzalantli, the Temples, Urabrask, Sheoldred), "transform, then untap it"
// (Westvale Abbey), "transform this Equipment" (Dowsing Dagger), exile then
// return transformed (Urabrask, Sheoldred, Fable of the Mirror-Breaker's
// chapter III), and Kefka's edict followed by its transform. Every oracle
// string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-transform-136.json';
import { fourSeatState, twoSeatState, human } from './deckd.fixture';
import { compileAbilities, keepSacrificeRiderShape, decisionServedActivated, soleMayGateShape, isTransformRider } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { transformFace } from '../transform';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { legendGroupsOn } from '../sba';
import { pushSpellToStack } from '../events';
import { effectiveStats } from '../statics';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side = 'player', extra = {}) => Array.from({ length: n }, () => card(name, side, extra));
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const names = cards => (cards || []).map(c => c.name);
const find = (s, id) => ['player', 'ai', 'ai2', 'ai3'].flatMap(p => s[p + 'Battlefield'] || []).find(c => c.instanceId === id);
const activated = (c, test) => compileAbilities(c).find(a => ['activated', 'loyalty'].includes(a.kind) && test(a));
const transformAbility = c => activated(c, a => a.effects.some(e => ['transformSelf', 'exileReturnSelf'].includes(e.kind) || e.kind === 'keepSacrifice'));
const itemFor = (source, ability, side = 'player', extra = {}) => ({ instanceId: `st_${source.instanceId}`, controller: side,
  card: { ...source, name: `${source.name} Ability`, isAbility: true, ability, originalCard: source }, ...extra });
const resolve = (s, item) => resolveScriptedItem(s, item, ctx).state;
const KEEPER = 'Bloodline Keeper // Lord of Lineage', URABRASK = 'Urabrask // The Great Work', SHEOLDRED = 'Sheoldred // The True Scriptures';
const KEFKA = 'Kefka, Court Mage // Kefka, Ruler of Ruin', FABLE = 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki';
const WESTVALE = 'Westvale Abbey // Ormendahl, Profane Prince', DAGGER = 'Dowsing Dagger // Lost Vale';
const KASLEM = 'Ojer Kaslem, Deepest Growth // Temple of Cultivation', ACLAZOTZ = 'Aclazotz, Deepest Betrayal // Temple of the Dead';

describe('136: what compiles', () => {
  it('each condition, route and rider reads from the printed text', () => {
    expect(transformAbility(card(KEEPER)).activationCondition).toEqual({ kind: 'controlsCount', subtype: 'Vampire', min: 5 });
    expect(transformAbility(card('Matzalantli, the Great Door // The Core')).activationCondition).toEqual({ kind: 'graveyardCardTypes', min: 4, permanentTypes: true });
    const cultivation = transformAbility(transformFace(card(KASLEM), 1));
    expect(cultivation).toMatchObject({ activationCondition: { kind: 'controlsCount', type: 'permanent', min: 10 }, timing: 'sorcery' });
    expect(transformAbility(transformFace(card(ACLAZOTZ), 1))).toMatchObject({ activationCondition: { kind: 'anyPlayerHandAtMost', max: 1 }, timing: 'sorcery' });
    const urabrask = transformAbility(card(URABRASK));
    expect(urabrask).toMatchObject({ activationCondition: { kind: 'instantSorceryCastAtLeast', min: 3 }, timing: 'sorcery' });
    expect(urabrask.effects).toEqual([expect.objectContaining({ kind: 'exileReturnSelf', control: 'owner', transformed: true })]);
    expect(transformAbility(card(SHEOLDRED)).activationCondition).toEqual({ kind: 'opponentGraveyardAtLeast', min: 8 });
    const chapter3 = compileAbilities(card(FABLE)).find(a => /^III/.test(a.raw || ''));
    expect(chapter3.effects).toEqual([expect.objectContaining({ kind: 'exileReturnSelf', control: 'you' })]);
    expect(transformAbility(card(WESTVALE)).effects).toEqual([expect.objectContaining({ kind: 'transformSelf', untap: true })]);
    const dagger = compileAbilities(card(DAGGER)).find(a => a.kind === 'triggered' && /combat damage/.test(a.trigger || ''));
    expect(dagger.effects).toEqual([expect.objectContaining({ kind: 'transformSelf', optional: true })]);
    expect(soleMayGateShape(dagger)).not.toBeNull();
    const kefka = transformAbility(card(KEFKA));
    expect(keepSacrificeRiderShape(kefka)).not.toBeNull();
    expect(decisionServedActivated(kefka)).toBe(true);
  });
  // EDHREC cluster 482 serves Primal Amulet's optional transform.
  // EDHREC cluster 541 serves Temple of Power's condition (the turn's noncombat damage by red sources).
  it('Temple of Power reads; what stays unread: a targeted blink-and-transform', () => {
    const power = compileAbilities(transformFace(card('Ojer Axonil, Deepest Might // Temple of Power'), 1)).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'transformSelf'));
    expect([power.confidence, power.activationCondition]).toEqual(['parsed', { kind: 'colorNoncombatDamageAtLeast', color: 'red', min: 4 }]);
    const blink = compileAbilities({ ...card('Ephemerate'), rulesText: "Exile target creature you control, then return it to the battlefield transformed under its owner's control." });
    expect(blink.flatMap(a => a.effects).some(e => e.kind === 'exileReturnSelf')).toBe(false);
  });
});

describe('136: the conditions', () => {
  it('Bloodline Keeper counts Vampires, a Changeling among them, and says how many you have', () => {
    const keeper = card(KEEPER), ability = transformAbility(keeper);
    const four = board({ playerBattlefield: [keeper, ...many('Vampire Nighthawk', 3)], playerManaPool: { B: 1 } });
    const refused = validateCosts(ability, keeper, four, 'player');
    expect(refused.ok).toBe(false);
    expect(refused.reason).toContain('(you control 4)');
    expect(validateCosts(ability, keeper, { ...four, playerBattlefield: [...four.playerBattlefield, card('Changeling Outcast')] }, 'player').ok).toBe(true);
    const phased = { ...four, playerBattlefield: [...four.playerBattlefield, card('Vampire Nighthawk', 'player', { phasedOut: true })] };
    expect(validateCosts(ability, keeper, phased, 'player').ok).toBe(false);
  });
  it('Temple of Cultivation counts ten permanents, lands and tokens among them', () => {
    const temple = transformFace(card(KASLEM), 1), ability = transformAbility(temple);
    const lands = many('Forest', 8);
    const nine = board({ playerBattlefield: [temple, ...lands], playerManaPool: { G: 1, C: 2 } });
    expect(validateCosts(ability, temple, nine, 'player').ok).toBe(false);
    expect(validateCosts(ability, temple, { ...nine, playerBattlefield: [...nine.playerBattlefield, card('Grizzly Bears', 'player', { isToken: true })] }, 'player').ok).toBe(true);
  });
  it('Matzalantli counts permanent types, not instants, sorceries or kindred', () => {
    const matz = card('Matzalantli, the Great Door // The Core'), ability = transformAbility(matz);
    const base = { playerBattlefield: [matz], playerManaPool: { C: 4 } };
    expect(validateCosts(ability, matz, board({ ...base, playerGraveyard: [card('Opt'), card('Wrath of God'), card('Grizzly Bears'), card('Forest'), card('Kindred Dominance')] }), 'player').ok).toBe(false);
    expect(validateCosts(ability, matz, board({ ...base, playerGraveyard: [card('Sol Ring'), card('Grizzly Bears'), card('Rhystic Study'), card('Forest')] }), 'player').ok).toBe(true);
  });
  it("Temple of the Dead: any player's hand of one or fewer, an eliminated seat aside", () => {
    const temple = transformFace(card(ACLAZOTZ), 1), ability = transformAbility(temple);
    const hands = n => ({ playerHand: many('Opt', 3), aiHand: many('Opt', 3, 'ai'), ai2Hand: many('Opt', n, 'ai2'), ai3Hand: many('Opt', 3, 'ai3') });
    const s = over => board({ playerBattlefield: [temple], playerManaPool: { B: 1, C: 2 }, ...over });
    expect(validateCosts(ability, temple, s(hands(1)), 'player').ok).toBe(true);
    expect(validateCosts(ability, temple, s(hands(2)), 'player').ok).toBe(false);
    const gone = s(hands(0));
    const eliminated = { ...gone, seats: { ...gone.seats, ai2: { ...gone.seats.ai2, eliminated: { reason: 'life', turn: 1 } } } };
    expect(validateCosts(ability, temple, eliminated, 'player').ok).toBe(false);
  });
  it("Sheoldred counts an opponent's graveyard, not its own", () => {
    const sheoldred = card(SHEOLDRED), ability = transformAbility(sheoldred);
    const s = over => board({ playerBattlefield: [sheoldred], playerManaPool: { B: 1, C: 4 }, ...over });
    expect(validateCosts(ability, sheoldred, s({ playerGraveyard: many('Opt', 8) }), 'player').ok).toBe(false);
    expect(validateCosts(ability, sheoldred, s({ ai2Graveyard: many('Opt', 8, 'ai2') }), 'player').ok).toBe(true);
  });
  it('Urabrask counts instants and sorceries cast this turn: three casts, not a creature', () => {
    const urabrask = card(URABRASK), ability = transformAbility(urabrask);
    let s = board({ playerBattlefield: [urabrask], playerManaPool: { R: 1 } });
    for (const name of ['Opt', 'Consider']) s = pushSpellToStack(s, { instanceId: `st_${name}`, controller: 'player', card: card(name) }).state;
    s = pushSpellToStack(s, { instanceId: 'st_bears', controller: 'player', card: card('Grizzly Bears') }).state;
    expect(s.spellsCastThisTurn.player.instantSorcery).toBe(2);
    expect(validateCosts(ability, urabrask, { ...s, stack: [] }, 'player').ok).toBe(false);
    s = pushSpellToStack(s, { instanceId: 'st_brainstorm', controller: 'player', card: card('Brainstorm') }).state;
    expect(validateCosts(ability, urabrask, { ...s, stack: [] }, 'player').ok).toBe(true);
  });
});

describe('136: resolution', () => {
  it.each(['player', 'ai'])('Bloodline Keeper (%s) becomes Lord of Lineage, the same object; other Vampires get +2/+2', side => {
    const keeper = card(KEEPER, side, { counters: { '+1/+1': 1 } }), bats = many('Vampire Nighthawk', 4, side);
    const s = board({ activePlayer: side, [`${side}Battlefield`]: [keeper, ...bats] });
    const done = resolve(s, itemFor(keeper, transformAbility(keeper), side));
    const lord = find(done, keeper.instanceId);
    expect(lord).toMatchObject({ name: 'Lord of Lineage', enteredAt: keeper.enteredAt, transformFaceIndex: 1 });
    expect(lord.counters['+1/+1']).toBe(1);
    expect(effectiveStats(done, find(done, bats[0].instanceId)).power).toBe(4);
  });
  it('the practice seat transforms Bloodline Keeper with five Vampires and not with four (the Keeper is one)', () => {
    const keeper = card(KEEPER, 'ai'), swamp = card('Swamp', 'ai'), id = transformAbility(keeper).id;
    const s = n => board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [keeper, swamp, ...many('Vampire Nighthawk', n, 'ai')] });
    const transforms = st => (generateDummyActions(st).actions || []).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === keeper.instanceId && a.abilityId === id);
    expect(transforms(s(3))).toBe(false);
    expect(transforms(s(4))).toBe(true);
  });
  it('a Temple turned back into its god has the name a fresh copy has, so the legend rule groups them', () => {
    const god = card(KASLEM), back = transformFace(transformFace(god, 1), 0);
    expect(back.name).toBe(KASLEM);
    expect(legendGroupsOn([back, card(KASLEM)])).toHaveLength(1);
  });
  it('Westvale Abbey becomes Ormendahl, untapped; a blinked Abbey neither transforms nor untaps', () => {
    const abbey = card(WESTVALE, 'player', { tapped: true }), ability = transformAbility(abbey);
    const s = board({ playerBattlefield: [abbey] });
    const done = resolve(s, itemFor(abbey, ability));
    expect(find(done, abbey.instanceId)).toMatchObject({ name: 'Ormendahl, Profane Prince', tapped: false });
    const blinked = board({ playerBattlefield: [{ ...abbey, enteredAt: 999 }] });
    const after = resolve(blinked, itemFor(abbey, ability));
    expect(find(after, abbey.instanceId)).toMatchObject({ name: WESTVALE, tapped: true });
  });
  it('the practice seat gives five 1/1s for Ormendahl in its first main phase, not five 2/2s and not later', () => {
    const abbey = card(WESTVALE, 'ai'), id = transformAbility(abbey).id;
    const s = (fodder, phase = 'main1') => board({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: phase,
      aiBattlefield: [abbey, ...many('Plains', 5, 'ai'), ...many(fodder, 5, 'ai')] });
    const transforms = st => (generateDummyActions(st).actions || []).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === abbey.instanceId && a.abilityId === id);
    expect(transforms(s('Llanowar Elves'))).toBe(true);
    expect(transforms(s('Grizzly Bears'))).toBe(false);
    expect(transforms(s('Llanowar Elves', 'main2'))).toBe(false);
  });
  it("the practice seat still makes Arlinn Kord's Wolf, a transform beside another effect", () => {
    const arlinn = card('Arlinn Kord // Arlinn, Embraced by the Moon', 'ai', { counters: { loyalty: 3 } });
    const zero = activated(arlinn, a => a.effects.some(e => e.kind === 'transformSelf'));
    expect(zero.effects.map(e => e.kind)).toEqual(['token', 'transformSelf']);
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [arlinn] });
    expect((generateDummyActions(s).actions || []).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === arlinn.instanceId && a.abilityId === zero.id)).toBe(true);
  });
  it('Venat: the practice seat exiles the best opposing permanent and transforms', () => {
    const venat = card('Venat, Heart of Hydaelyn // Hydaelyn, the Mothercrystal', 'ai'), ring = card('Sol Ring');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [ring],
      aiBattlefield: [venat, ...many('Plains', 7, 'ai')] });
    const act = (generateDummyActions(s).actions || []).find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === venat.instanceId);
    expect(act).toBeTruthy();
    expect(act.targetCardId).toBe(ring.instanceId);
  });
});

describe("136: Kefka's edict, then its transform", () => {
  const kefkaBoard = (over = {}) => {
    const kefka = card(KEFKA, 'ai');
    return { kefka, s: board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [kefka], ...over }) };
  };
  it('engine opponents each sacrifice a permanent, and only then Kefka transforms', () => {
    const { kefka, s } = kefkaBoard({ playerBattlefield: [card('Sol Ring')], ai2Battlefield: [card('Mind Stone', 'ai2')], ai3Battlefield: [card('Arcane Signet', 'ai3')] });
    const done = resolve(s, itemFor(kefka, transformAbility(kefka), 'ai'));
    expect(done.playerBattlefield).toHaveLength(0);
    expect(done.ai2Battlefield).toHaveLength(0);
    expect(find(done, kefka.instanceId).name).toBe('Kefka, Ruler of Ruin');
    const log = done.logHistory.join('\n');
    expect(log.indexOf('sacrifices')).toBeLessThan(log.search(/Transform|transforms/));
  });
  it('with nothing to sacrifice, Kefka still transforms; exiled in response, it does not', () => {
    const { kefka, s } = kefkaBoard();
    expect(find(resolve(s, itemFor(kefka, transformAbility(kefka), 'ai')), kefka.instanceId).name).toBe('Kefka, Ruler of Ruin');
    const { kefka: k2, s: s2 } = kefkaBoard({ playerBattlefield: [card('Sol Ring')] });
    const gone = { ...s2, aiBattlefield: [], aiExile: [k2] };
    const done = resolve(gone, itemFor(k2, transformAbility(k2), 'ai'));
    expect(done.playerBattlefield).toHaveLength(0);
    expect(done.aiExile[0].name).toBe(KEFKA);
  });
  it('a two-seat human opponent: the request carries the transform; the answer sacrifices, then transforms', () => {
    const kefka = card(KEFKA, 'ai'), ring = card('Sol Ring');
    const s = human(twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiBattlefield: [kefka], playerBattlefield: [ring, card('Mind Stone')] }), 'player');
    const item = itemFor(kefka, transformAbility(kefka), 'ai');
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    const req = r.requests?.[0];
    expect(req?.type).toBe('keepSacrifice');
    expect(req.payload.after).toHaveLength(1);
    const parked = { ...s, stack: [], pendingKeepSacrifice: { sourceCardName: req.sourceCardName, filter: req.filter, keep: null, sacrifice: 1, payload: { after: req.payload.after } } };
    expect(canRestorePendingRequests(parked)).toBe(true);
    expect(canRestorePendingRequests({ ...parked, pendingKeepSacrifice: { ...parked.pendingKeepSacrifice, payload: { after: [{ type: 'DRAW_CARDS', controller: 'ai', amount: 5 }] } } })).toBe(false);
    const done = completeTwoSeatKeepSacrifice(parked, parked.pendingKeepSacrifice, [ring.instanceId], ctx);
    expect(names(done.playerBattlefield)).toEqual(['Mind Stone']);
    expect(find(done, kefka.instanceId).name).toBe('Kefka, Ruler of Ruin');
  });
  it('only a transform rides the edict', () => {
    expect(isTransformRider({ type: 'TRANSFORM', cardId: 'x', enteredAt: 3, count: 0 })).toBe(true);
    expect(isTransformRider({ type: 'TRANSFORM', cardId: 'x', enteredAt: 3, count: 0, extra: 1 })).toBe(false);
    expect(isTransformRider({ type: 'MOVE_CARD', cardId: 'x', to: 'hand' })).toBe(false);
  });
});

describe('136: exile, then return transformed', () => {
  it('Urabrask becomes The Great Work, a new object with its first lore counter and chapter I', () => {
    const urabrask = card(URABRASK, 'player', { counters: { '+1/+1': 2 } });
    const s = board({ playerBattlefield: [urabrask] });
    const done = resolve(s, itemFor(urabrask, transformAbility(urabrask)));
    const work = done.playerBattlefield.find(c => c.instanceId === urabrask.instanceId);
    expect(work).toMatchObject({ name: 'The Great Work', transformFaceIndex: 1 });
    expect(work.enteredAt).not.toBe(urabrask.enteredAt);
    expect(work.counters.lore).toBe(1);
    expect(work.counters['+1/+1'] || 0).toBe(0);
    expect(done.stack.some(i => /Great Work/.test(i.card.name))).toBe(true);
  });
  it('killed in response, it stays in the graveyard; stolen, it returns under its owner', () => {
    const urabrask = card(URABRASK);
    const dead = board({ playerGraveyard: [urabrask] });
    const after = resolve(dead, itemFor(urabrask, transformAbility(urabrask)));
    expect(names(after.playerGraveyard)).toContain(URABRASK);
    expect(after.playerBattlefield).toHaveLength(0);
    const stolen = card(URABRASK, 'ai3');
    const s = board({ activePlayer: 'ai', aiBattlefield: [stolen] });
    const done = resolve(s, itemFor(stolen, transformAbility(stolen), 'ai'));
    expect(names(done.ai3Battlefield)).toContain('The Great Work');
    expect(done.aiBattlefield).toHaveLength(0);
  });
  it('the practice seat never turns Urabrask into its Saga', () => {
    const urabrask = card(URABRASK, 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [urabrask, card('Mountain', 'ai')],
      spellsCastThisTurn: { ai: { all: 3, noncreature: 3, instantSorcery: 3 } } });
    const acts = (generateDummyActions(s).actions || []).filter(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === urabrask.instanceId);
    expect(acts).toHaveLength(0);
  });
  it("Fable's chapter III returns it as Reflection under the chapter's controller; a token copy returns nothing", () => {
    const fable = card(FABLE, 'ai3', { counters: { lore: 3 } });
    const chapter = compileAbilities(fable).find(a => /^III/.test(a.raw || ''));
    const trigger = { instanceId: 'st_fable', controller: 'ai', card: { ...fable, name: 'Fable Chapter III', isTrigger: true, ability: chapter, originalCard: fable },
      triggerContext: { eventType: 'chapter' } };
    const s = board({ activePlayer: 'ai', aiBattlefield: [fable] });
    const done = resolve(s, trigger);
    expect(done.aiBattlefield.find(c => c.instanceId === fable.instanceId)).toMatchObject({ name: 'Reflection of Kiki-Jiki', summoningSickness: true });
    const token = { ...card(FABLE, 'ai'), isToken: true };
    const t = board({ activePlayer: 'ai', aiBattlefield: [token] });
    const after = resolve(t, { ...trigger, card: { ...trigger.card, originalCard: token } });
    expect(after.aiBattlefield.some(c => c.name === 'Reflection of Kiki-Jiki')).toBe(false);
  });
});

describe('136: the triggers an exile-and-return makes', () => {
  // The exile and the return hold their triggers back; afterwards the human
  // orders the simultaneous ones (CR 603.3b) and their targets are announced.
  it("Reflection's entry: the human orders Impact Tremors and Warstorm Surge", () => {
    const fable = card(FABLE, 'player', { counters: { lore: 3 } });
    const trigger = { instanceId: `st_${fable.instanceId}`, controller: 'player',
      card: { ...fable, name: 'Fable Chapter III', isTrigger: true, ability: compileAbilities(fable).find(a => /^III/.test(a.raw || '')), originalCard: fable },
      triggerContext: { eventType: 'chapter' } };
    const s = human(board({ playerBattlefield: [fable, card('Impact Tremors'), card('Warstorm Surge')] }), 'player');
    const done = resolve(s, trigger);
    expect(names(done.playerBattlefield)).toContain('Reflection of Kiki-Jiki');
    expect(done.stack.map(i => i.card.name)).toEqual(['Impact Tremors ETB Trigger', 'Warstorm Surge ETB Trigger']);
    expect(done.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  });
  it("Phthisis: the human orders two Blood Artists' death triggers", () => {
    const bears = card('Grizzly Bears', 'ai'), spell = card('Phthisis');
    const ability = compileAbilities(spell).find(a => a.effects?.length);
    const item = { instanceId: 'st_phthisis', controller: 'player', card: { ...spell, ability }, targetCardId: bears.instanceId, targetCardIds: [bears.instanceId] };
    const s = human(board({ playerBattlefield: [card('Blood Artist'), card('Blood Artist')], aiBattlefield: [bears] }), 'player');
    const done = resolve(s, item);
    expect(done.aiLife).toBe(s.aiLife - 4);
    expect(done.stack.filter(i => /Blood Artist/.test(i.card.name))).toHaveLength(2);
    expect(done.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  });
});

describe('136: the model seat', () => {
  it('names the other face of a transforming permanent, and says when it is transformed', () => {
    const keeper = card(KEEPER, 'ai'), temple = { ...transformFace(card(KASLEM, 'ai'), 1) };
    const text = compileGameStatePrompt(twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiBattlefield: [keeper, temple] }), 'jace');
    expect(text).toContain('Other face (transforms into): "Lord of Lineage"');
    expect(text).toContain('it is TRANSFORMED; this is the front');
  });
});
