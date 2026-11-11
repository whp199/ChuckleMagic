import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ultimates-543.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleSearchSpec, matchesSearchFilter, graveyardCastOptions, ghostHandEntries, triggerTargetSpec, decisionServedActivated, solePutFromHandShape } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { effectiveTypeLine } from '../replacements';
import { permissionLapsed } from '../phases';
import { graveyardEmblemClause, graveyardLandPermission } from '../graveyardPermissions';
import { isEliminated } from '../seats';
import { emblemTapType } from '../tappedTriggerShape';
import { collectTappedTriggers, queueTappedTriggers } from '../tappedTriggers';
import { stackPendingTappedTriggers } from '../events';
import { putTypeMatches } from '../handPuts';
import { commandersInZone } from '../commandZone';
import { permanentPilesShape, pilesSplitPolicy } from '../permanentPiles';
import { returnShuffleShape } from '../permanentPilesShape';
import { returnShufflePolicy } from '../returnShuffle';
import { answerResolutionChoice } from '../resolutionChoices';
import { emitDamageEvents } from '../damageEvents';
import { aiSingleTargetFor } from '../sequencedTargets';
import { canActivateLoyalty, loyaltyLimitOf, loyaltyUsesOf } from '../planeswalkers';
import { twiceLoyaltyClause } from '../loyaltyTiming';
import { progressPhase } from '../../services/gameEngine';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { cardMenuModel } from '../../components/cardMenuModel';
import { buildSelectableCheck } from '../../components/librarySearchFilter';
import { completeLibraryEntry } from '../libraryEntry';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ul_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra }));
const step = (s, phase, active) => beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true });
const emblemsOf = (s, seat) => (s.emblems || []).filter(e => e.controller === seat && e.kind === 'quoted');
const names = cards => (cards || []).map(c => c.card?.name ?? c.name);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

const stats = (s, c) => { const st = effectiveStats(s, c); return [Number(st.power), Number(st.toughness)]; };
const typeOf = (s, c) => effectiveTypeLine(c, computeStatics(s));
const onField = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const withTarget = (s, id) => ({ ...s, stack: s.stack.map((i, n) => n === s.stack.length - 1 ? { ...i, targetCardId: id } : i) });

describe('Tezzeret, Cruel Captain (EDHREC cluster 543)', () => {
  const ROBOT = "At the beginning of combat on your turn, put three +1/+1 counters on target artifact you control. If it's not a creature, it becomes a 0/0 Robot artifact creature.";
  const captain = (who, field, over = {}) => {
    const tez = card('Tezzeret, Cruel Captain', who, { counters: { loyalty: 7 } }), perms = field.map(n => card(n, who));
    return { tez, perms, s: activate(board(who, { [who + 'Battlefield']: [tez, ...perms], ...over }), who, tez, loyalty(tez)[2]) };
  };

  it('reads the −7 as an emblem whose two sentences are one quote: the combat trigger, its counters and the Robot', () => {
    const minus = loyalty(card('Tezzeret, Cruel Captain', 'ai'))[2];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -7 }], effects: [{ kind: 'quotedEmblem', text: ROBOT }] });
    const [trigger] = compileAbilities({ instanceId: 'e', name: 'Emblem', typeLine: 'Emblem', rulesText: ROBOT, keywords: [] });
    expect(trigger).toMatchObject({ kind: 'triggered', trigger: 'At the beginning of combat on your turn',
      effects: [{ kind: 'counter', amount: 3, counterType: '+1/+1', target: 'target artifact you control' }, { kind: 'animateArtifact', unlessCreature: true, stats: [0, 0], subtypes: ['Robot'] }] });
  });

  it.each(ENGINE)('%s: the emblem outlives Tezzeret, and at its combat a noncreature artifact gets three counters and becomes a 3/3 Robot that keeps its abilities', who => {
    const { s, perms: [ring] } = captain(who, ['Sol Ring', 'Grizzly Bears']);
    expect([emblemsOf(s, who).map(e => e.text), names(s[who + 'Battlefield']), names(s[who + 'Graveyard'])]).toEqual([[ROBOT], ['Sol Ring', 'Grizzly Bears'], ['Tezzeret, Cruel Captain']]);
    const combat = step(s, 'beginCombat', who);
    expect(combat.stack.map(i => i.card.name)).toEqual(['Tezzeret, Cruel Captain Emblem']);
    const done = drain(combat), robot = onField(done, who, ring);
    expect([typeOf(done, robot), stats(done, robot), robot.counters, robot.rulesText]).toEqual(['Artifact Creature — Robot', [3, 3], { '+1/+1': 3 }, ring.rulesText]);
    expect(compileAbilities(robot).some(a => a.kind === 'mana' || (a.effects || []).some(e => e.kind === 'mana'))).toBe(true);
    // It stays the Robot through the turn's end, and is the printed card again once it leaves.
    const later = drain(step({ ...done, turnNumber: done.turnNumber + 4 }, 'beginCombat', who));
    expect([typeOf(later, onField(later, who, ring)), stats(later, onField(later, who, ring))]).toEqual(['Artifact Creature — Robot', [6, 6]]);
    const gone = applyMutations(later, [{ type: 'MOVE_CARD', cardId: ring.instanceId, to: 'graveyard' }], who, {});
    expect(gone[who + 'Graveyard'].filter(c => c.name === 'Sol Ring').map(c => [c.typeLine, c.power ?? null, !!c.earthbentOf])).toEqual([['Artifact', null, false]]);
  });

  it.each(ENGINE)('%s: an artifact creature takes the counters before anything becomes a Robot, and stays what it was; no trigger in another player\'s combat', who => {
    const { s, perms: [ring, thopter] } = captain(who, ['Sol Ring', 'Ornithopter']);
    const foe = SEATS.find(x => x !== who);
    expect(step(s, 'beginCombat', foe).stack).toEqual([]);
    const done = drain(step(s, 'beginCombat', who));
    expect([typeOf(done, onField(done, who, thopter)), stats(done, onField(done, who, thopter)), typeOf(done, onField(done, who, ring)), onField(done, who, ring).counters])
      .toEqual(['Artifact Creature — Thopter', [3, 5], 'Artifact', {}]);
  });

  it.each(ENGINE)('%s: an Equipment that becomes the Robot keeps its subtype and falls off its creature; with no artifact the trigger has no target', who => {
    const { s, perms: [split, bears] } = captain(who, ['Bonesplitter', 'Grizzly Bears']);
    const worn = { ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === split.instanceId ? { ...c, attachedTo: bears.instanceId } : c) };
    const done = drain(step(worn, 'beginCombat', who)), robot = onField(done, who, split);
    expect([typeOf(done, robot), stats(done, robot), robot.attachedTo ?? null, stats(done, onField(done, who, bears))]).toEqual(['Artifact Creature — Equipment Robot', [3, 3], null, [2, 2]]);
    const bare = drain(step({ ...s, [who + 'Battlefield']: [bears] }, 'beginCombat', who));
    expect([bare.stack.length, bare.logHistory.some(l => /Tezzeret, Cruel Captain Emblem": no legal target remains/.test(l))]).toEqual([0, true]);
  });

  it('the human is asked for the artifact, may not name an opponent\'s, and the one named gets the counters', () => {
    const tez = card('Tezzeret, Cruel Captain', 'player', { counters: { loyalty: 7 } }), ring = card('Sol Ring', 'player'), thopter = card('Ornithopter', 'player'), theirs = card('Mind Stone', 'ai');
    const s = activate(human(board('player', { playerBattlefield: [tez, ring, thopter], aiBattlefield: [theirs] }), 'player'), 'player', tez, loyalty(tez)[2]);
    const combat = step(s, 'beginCombat', 'player');
    expect(resolveScriptedItem(combat, combat.stack.at(-1))).toEqual({ handled: false });
    const wrong = drain(withTarget(combat, theirs.instanceId));
    expect([onField(wrong, 'ai', theirs).counters, typeOf(wrong, onField(wrong, 'ai', theirs))]).toEqual([{}, 'Artifact']);
    const done = drain(withTarget(combat, ring.instanceId));
    expect([typeOf(done, onField(done, 'player', ring)), stats(done, onField(done, 'player', ring)), onField(done, 'player', thopter).counters, done.stack.length])
      .toEqual(['Artifact Creature — Robot', [3, 3], {}, 0]);
  });
});

describe('Ugin, Eye of the Storms (EDHREC cluster 543)', () => {
  const LIBRARY = ['Sol Ring', 'Island', 'Wurmcoil Engine', 'Grizzly Bears', 'Darksteel Citadel', 'Mind Stone', 'Forest', 'Opt'];
  const storm = who => {
    const ugin = card('Ugin, Eye of the Storms', who, { counters: { loyalty: 11 } }), lib = LIBRARY.map(n => card(n, who));
    return { ugin, lib, s: board(who, { [who + 'Battlefield']: [ugin], [who + 'Library']: lib }) };
  };
  const exiled = (s, who) => s[who + 'Exile'].map(c => [c.name, c.castPermission?.by, c.castPermission?.free, !!c.faceDown]);

  it('reads the −11 as one search: any number of colorless nonland cards, exiled face up, each free to cast this turn', () => {
    const minus = loyalty(card('Ugin, Eye of the Storms', 'ai'))[2];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -11 }] });
    expect(minus.effects).toMatchObject([{ kind: 'search', amount: 'any', destination: 'exile', faceDown: false, freeThisTurn: true, filter: { color: 'colorless', excludedTypes: ['land'] } }]);
    expect(soleSearchSpec([minus])).toMatchObject({ destination: 'exile', amount: 'any' });
  });

  it.each(ENGINE)('%s: exiles every colorless nonland card, leaves the lands and the colored cards, and casts one for no mana; the permission ends with the turn', who => {
    const { s, ugin } = storm(who);
    const done = activate(s, who, ugin, loyalty(ugin)[2]);
    expect(exiled(done, who)).toEqual([['Wurmcoil Engine', who, true, false], ['Mind Stone', who, true, false], ['Sol Ring', who, true, false]]);
    expect([names(done[who + 'Library']).sort(), names(done[who + 'Graveyard'])]).toEqual([['Darksteel Citadel', 'Forest', 'Grizzly Bears', 'Island', 'Opt'], ['Ugin, Eye of the Storms']]);
    const wurm = done[who + 'Exile'][0];
    expect(permissionLapsed(wurm.castPermission, done)).toBe(false);
    const cast = drain(act(done, who, { type: 'CAST_SPELL', cardId: wurm.instanceId }));
    expect([names(cast[who + 'Battlefield']), names(cast[who + 'Exile']), Object.values(cast[who + 'ManaPool']).reduce((n, v) => n + v, 0)]).toEqual([['Wurmcoil Engine'], ['Mind Stone', 'Sol Ring'], 0]);
    // The next turn: what was not cast stays exiled, and may no longer be cast.
    const next = { ...done, turnNumber: done.turnNumber + 1, activePlayer: SEATS[(SEATS.indexOf(who) + 1) % 4], priorityPlayer: who };
    expect(permissionLapsed(wurm.castPermission, next)).toBe(true);
    expect(names(act({ ...next, activePlayer: who, turnNumber: done.turnNumber + 4 }, who, { type: 'CAST_SPELL', cardId: wurm.instanceId }).stack)).toEqual([]);
  });

  it.each(ENGINE)('%s: a library with no colorless nonland card is searched and shuffled, and nothing is exiled', who => {
    const { s, ugin } = storm(who);
    const done = activate({ ...s, [who + 'Library']: ['Island', 'Grizzly Bears', 'Darksteel Citadel'].map(n => card(n, who)) }, who, ugin, loyalty(ugin)[2]);
    expect([done[who + 'Exile'], done[who + 'Library'].length, done.stack.length]).toEqual([[], 3, 0]);
  });

  it('the human is offered every colorless nonland card, may take any number of them, and those taken are exiled with the free cast', () => {
    const { s, ugin, lib } = storm('player');
    const onStack = act(human(s, 'player'), 'player', { type: 'ACTIVATE_ABILITY', cardId: ugin.instanceId, abilityId: loyalty(ugin)[2].id });
    const item = onStack.stack.at(-1), request = resolveScriptedItem(onStack, item).requests?.[0];
    expect(request).toMatchObject({ type: 'search', who: 'player', cardFilter: { color: 'colorless', excludedTypes: ['land'] }, faceDownExile: false,
      grantPermission: { by: 'player', free: true, includeLands: false, sourceName: 'Ugin, Eye of the Storms' }, slotConfig: [{ id: 'exile', count: 3 }] });
    expect(lib.filter(c => matchesSearchFilter(c, request.cardFilter)).map(c => c.name)).toEqual(['Sol Ring', 'Wurmcoil Engine', 'Mind Stone']);
    // The search window's own check takes the same cards: no land, and no card of a colour.
    const takeable = buildSelectableCheck({ cardFilter: request.cardFilter });
    expect(lib.filter(takeable).map(c => c.name)).toEqual(['Sol Ring', 'Wurmcoil Engine', 'Mind Stone']);
    expect([card('Grizzly Bears', 'player'), card('Craw Wurm', 'player'), card('Opt', 'player')].map(buildSelectableCheck({ cardFilter: { types: ['creature'], color: 'green' } }))).toEqual([true, true, false]);
    const [ring, , wurm] = lib;
    const done = completeLibraryEntry(onStack, { controller: 'player', assignments: { exile: [ring, wurm] }, newLibrary: lib.filter(c => c !== ring && c !== wurm),
      request: { card: item.card, newStack: onStack.stack.filter(i => i.instanceId !== item.instanceId), faceDownExile: request.faceDownExile, hideawayOf: request.hideawayOf,
        grantPermission: request.grantPermission, slotConfig: request.slotConfig, spellController: 'player', sourceCardName: 'Ugin, Eye of the Storms' } });
    expect([exiled(done, 'player'), done.playerLibrary.length, done.stack.length]).toEqual([[['Sol Ring', 'player', true, false], ['Wurmcoil Engine', 'player', true, false]], 6, 0]);
    expect(permissionLapsed(done.playerExile[0].castPermission, done)).toBe(false);
  });
});

describe('Wrenn and Realmbreaker (EDHREC cluster 543)', () => {
  const GRAVEYARD = 'You may play lands and cast permanent spells from your graveyard.';
  const realm = (who, over = {}) => {
    const wrenn = card('Wrenn and Realmbreaker', who, { counters: { loyalty: 7 } }), yard = ['Grizzly Bears', 'Sol Ring', 'Opt', 'Forest', 'Island'].map(n => card(n, who));
    const s = activate(board(who, { [who + 'Battlefield']: [wrenn], [who + 'Graveyard']: yard, [who + 'ManaPool']: pool({ G: 1, U: 1, C: 2 }), ...over }), who, wrenn, loyalty(wrenn)[2]);
    return { s, yard, emblem: emblemsOf(s, who)[0] };
  };
  const permissionIds = (s, c, who) => graveyardCastOptions(c, s, who).filter(o => o.permission).map(o => o.id);

  it('reads the −7 as an emblem the graveyard permissions serve', () => {
    expect(loyalty(card('Wrenn and Realmbreaker', 'ai'))[2]).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -7 }], effects: [{ kind: 'quotedEmblem', text: GRAVEYARD }] });
    expect([graveyardEmblemClause(GRAVEYARD), graveyardEmblemClause('You may play lands from your graveyard.')]).toEqual([true, false]);
  });

  it.each(ENGINE)('%s: casts every permanent spell in its graveyard for its mana cost, turn after turn, and never the instant', who => {
    const { s, yard: [bears, ring, opt], emblem } = realm(who);
    expect([emblem.text, names(s[who + 'Graveyard'])]).toEqual([GRAVEYARD, ['Grizzly Bears', 'Sol Ring', 'Opt', 'Forest', 'Island', 'Wrenn and Realmbreaker']]);
    expect([permissionIds(s, bears, who), permissionIds(s, ring, who), permissionIds(s, opt, who)]).toEqual([[emblem.id], [emblem.id], []]);
    const first = drain(act(s, who, { type: 'CAST_SPELL', cardId: bears.instanceId, graveyardMode: emblem.id }));
    // No count: a second permanent spell the same turn, and the walker that made the emblem too.
    const second = drain(act(first, who, { type: 'CAST_SPELL', cardId: ring.instanceId, graveyardMode: permissionIds(first, ring, who)[0] }));
    expect([names(second[who + 'Battlefield']), names(second[who + 'Graveyard']), Object.values(second[who + 'ManaPool']).reduce((n, v) => n + v, 0)])
      .toEqual([['Grizzly Bears', 'Sol Ring'], ['Opt', 'Forest', 'Island', 'Wrenn and Realmbreaker'], 1]);
    const wrenn = second[who + 'Graveyard'].at(-1);
    expect(permissionIds({ ...second, turnNumber: second.turnNumber + 4 }, wrenn, who)).toEqual([emblem.id]);
    const refused = act(second, who, { type: 'CAST_SPELL', cardId: opt.instanceId, graveyardMode: emblem.id });
    expect([names(refused.stack), names(refused[who + 'Graveyard']).includes('Opt')]).toEqual([[], true]);
  });

  it.each(ENGINE)('%s: plays a land from its graveyard as its land for the turn, a second only with a second land play, and none on another turn', who => {
    const { s, yard: [, , , forest, island], emblem } = realm(who);
    expect(graveyardLandPermission(s, who)).toMatchObject({ useKey: emblem.id, sourceName: 'Wrenn and Realmbreaker Emblem' });
    const played = act(s, who, { type: 'PLAY_LAND', cardId: forest.instanceId });
    expect([names(played[who + 'Battlefield']), names(played[who + 'Graveyard']).includes('Forest')]).toEqual([['Forest'], false]);
    const spent = act(played, who, { type: 'PLAY_LAND', cardId: island.instanceId });
    expect(names(spent[who + 'Battlefield'])).toEqual(['Forest']);
    const more = act({ ...played, landsPlayedThisTurn: 0, hasPlayedLandThisTurn: false }, who, { type: 'PLAY_LAND', cardId: island.instanceId });
    expect(names(more[who + 'Battlefield'])).toEqual(['Forest', 'Island']);
    expect(graveyardLandPermission({ ...s, activePlayer: SEATS.find(x => x !== who) }, who)).toBe(null);
  });

  it('the emblem is its controller\'s alone, and is gone with a player who leaves the game', () => {
    const { s, yard: [bears], emblem } = realm('ai');
    const theirs = card('Grizzly Bears', 'ai2');
    expect(permissionIds({ ...s, ai2Graveyard: [theirs], activePlayer: 'ai2' }, theirs, 'ai2')).toEqual([]);
    const out = { ...s, seats: { ...s.seats, ai: { ...s.seats.ai, eliminated: true } } };
    expect([permissionIds(s, bears, 'ai'), isEliminated(out, 'ai'), permissionIds(out, bears, 'ai'), graveyardLandPermission(out, 'ai')]).toEqual([[emblem.id], true, [], null]);
  });

  it('the human\'s graveyard offers each permanent card under the emblem\'s name, and the land', () => {
    const wrenn = card('Wrenn and Realmbreaker', 'player', { counters: { loyalty: 7 } }), bears = card('Grizzly Bears', 'player'), opt = card('Opt', 'player'), forest = card('Forest', 'player');
    const s = activate(human(board('player', { playerBattlefield: [wrenn], playerGraveyard: [bears, opt, forest] }), 'player'), 'player', wrenn, loyalty(wrenn)[2]);
    expect(graveyardCastOptions(bears, s, 'player').filter(o => o.permission).map(o => o.keyword)).toEqual(["Wrenn and Realmbreaker Emblem's permission"]);
    expect(graveyardCastOptions(opt, s, 'player').filter(o => o.permission)).toEqual([]);
    expect(ghostHandEntries(s, 'player').filter(e => e.zone === 'graveyard').map(e => [e.card.name, !!e.landPlay])).toEqual(expect.arrayContaining([['Grizzly Bears', false], ['Forest', true]]));
  });
});

describe('The Chain Veil (EDHREC cluster 543)', () => {
  const veiled = (who, over = {}) => {
    const veil = card('The Chain Veil', who), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    return { veil, jace, s: board(who, { [who + 'Battlefield']: [veil, jace], [who + 'ManaPool']: pool({ C: 8 }), ...over }) };
  };
  const tick = (s, who, walker, n = 0) => { const live = onField(s, who, walker); return drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: live.instanceId, abilityId: loyalty(live)[n].id, targetCardId: who })); };
  const veilOf = c => compileAbilities(c).find(a => a.kind === 'activated');
  const useVeil = (s, who, veil) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: veil.instanceId, abilityId: veilOf(veil).id }));
  const loyaltyOn = (s, who, walker) => onField(s, who, walker).counters.loyalty;

  it('reads the ability: {4}, {T} for one more activation of each planeswalker', () => {
    expect(veilOf(card('The Chain Veil', 'ai'))).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'mana' }, { kind: 'tap' }], effects: [{ kind: 'loyaltyVeil' }] });
  });

  it.each(ENGINE)('%s: a walker that has activated activates once more after the Veil, and not a third time; a walker that arrives later gets nothing from it', who => {
    const { s, veil, jace } = veiled(who);
    const once = tick(s, who, jace, 1);
    expect([loyaltyOn(once, who, jace), canActivateLoyalty(onField(once, who, jace), once).ok, loyaltyOn(tick(once, who, jace, 1), who, jace)]).toEqual([2, false, 2]);
    const granted = useVeil(once, who, veil);
    expect([onField(granted, who, veil).tapped, granted[who + 'ManaPool'].C, canActivateLoyalty(onField(granted, who, jace), granted).ok]).toEqual([true, 4, true]);
    expect(granted.logHistory.some(l => /may activate a loyalty ability of "Jace Beleren" once more this turn/.test(l))).toBe(true);
    const twice = tick(granted, who, jace, 1);
    expect([loyaltyOn(twice, who, jace), loyaltyUsesOf(onField(twice, who, jace)), canActivateLoyalty(onField(twice, who, jace), twice)])
      .toEqual([1, 2, { ok: false, reason: '"Jace Beleren" has already used its 2 loyalty activations this turn.' }]);
    expect(loyaltyOn(tick(twice, who, jace, 1), who, jace)).toBe(1);
    // A walker that was not there as it resolved has its own one activation, no more.
    const late = card('Tamiyo, Field Researcher', who, { counters: { loyalty: 4 } });
    const arrived = { ...granted, [who + 'Battlefield']: [...granted[who + 'Battlefield'], late] };
    expect([loyaltyLimitOf(late, arrived), loyaltyLimitOf(onField(arrived, who, jace), arrived)]).toEqual([1, 2]);
  });

  it.each(ENGINE)('%s: a walker that has not activated yet gets two activations, each resolution adds one, and the grant ends with the turn and with the object', who => {
    const { s, veil, jace } = veiled(who);
    const first = useVeil(s, who, veil);
    const again = useVeil({ ...first, [who + 'Battlefield']: first[who + 'Battlefield'].map(c => c.instanceId === veil.instanceId ? { ...c, tapped: false } : c) }, who, veil);
    expect([loyaltyLimitOf(onField(first, who, jace), first), loyaltyLimitOf(onField(again, who, jace), again), again[who + 'ManaPool'].C]).toEqual([2, 3, 0]);
    const two = tick(tick(first, who, jace, 0), who, jace, 0);
    expect([loyaltyOn(two, who, jace), canActivateLoyalty(onField(two, who, jace), two).ok]).toEqual([7, false]);
    // The same card back as a new object (CR 400.7) is not the walker the Veil named.
    expect(loyaltyLimitOf({ ...onField(first, who, jace), enteredAt: 999 }, first)).toBe(1);
    const nextTurn = progressPhase({ ...first, currentPhase: 'end', stack: [] });
    expect([first.loyaltyVeilGrants[jace.instanceId].count, nextTurn.loyaltyVeilGrants ?? null]).toEqual([1, null]);
  });

  it.each(ENGINE)('%s: with no planeswalker it grants nothing, and the validator refuses a second activation until the Veil resolves', who => {
    const { s, veil, jace } = veiled(who);
    const none = useVeil({ ...s, [who + 'Battlefield']: [veil] }, who, veil);
    expect([none.loyaltyVeilGrants, none.logHistory.some(l => /controls no planeswalker/.test(l))]).toEqual([{}, true]);
    const once = tick(s, who, jace, 0), view = viewFor(once, who);
    const action = swapAction({ type: 'ACTIVATE_ABILITY', cardId: jace.instanceId, abilityId: loyalty(jace)[0].id }, who, 'ai');
    expect([validateAiAction(viewFor(s, who), action).ok, validateAiAction(view, action).reason, validateAiAction(viewFor(useVeil(once, who, veil), who), action).ok])
      .toEqual([true, 'ACTIVATE_ABILITY: "Jace Beleren" has already used a loyalty ability this turn.', true]);
  });

  it('the practice seat pays for the Veil only once its walker has spent its activation, in its own main phase', () => {
    const { s, veil, jace } = veiled('ai');
    const wants = st => (generateDummyActions(st).actions || []).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === veil.instanceId);
    const once = tick(s, 'ai', jace, 0);
    expect([wants(s), wants(once), wants({ ...once, activePlayer: 'ai2' }), wants({ ...once, aiManaPool: pool({ C: 3 }) })]).toEqual([false, true, false, false]);
  });

  it('the human\'s card menu refuses the walker a second activation, and offers it again after the Veil', () => {
    const { s, veil, jace } = veiled('player');
    const once = tick(human(s, 'player'), 'player', jace, 0);
    const reasons = st => cardMenuModel(st, { card: onField(st, 'player', jace) }).sections.flatMap(x => x.items).filter(i => i.action.type === 'activate').map(i => i.reason);
    expect(reasons(once).slice(0, 2)).toEqual(Array(2).fill('"Jace Beleren" has already used a loyalty ability this turn.'));
    const after = reasons(useVeil(once, 'player', veil));
    expect(after.slice(0, 2)).toEqual([null, null]);
  });
});

describe('Oath of Teferi (EDHREC cluster 543)', () => {
  const sworn = (who, over = {}) => {
    const oath = card('Oath of Teferi', who), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    return { oath, jace, s: board(who, { [who + 'Battlefield']: [oath, jace], ...over }) };
  };
  const tick = (s, who, walker, n = 0) => { const live = onField(s, who, walker); return drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: live.instanceId, abilityId: loyalty(live)[n].id, targetCardId: who })); };

  it('its line is claimed as a static the loyalty limit reads', () => {
    const line = card('Oath of Teferi', 'ai').rulesText.split('\n')[1];
    expect([twiceLoyaltyClause(line), twiceLoyaltyClause('You may activate loyalty abilities of planeswalkers you control three times each turn.')]).toEqual([true, false]);
  });

  it.each(ENGINE)('%s: each of its planeswalkers activates twice a turn and not a third time; an opponent\'s Oath gives nothing, and two Oaths are still two', who => {
    const { s, oath, jace } = sworn(who);
    const two = tick(tick(s, who, jace, 0), who, jace, 1);
    expect([onField(two, who, jace).counters.loyalty, loyaltyUsesOf(onField(two, who, jace)), canActivateLoyalty(onField(two, who, jace), two).ok]).toEqual([4, 2, false]);
    expect(onField(tick(two, who, jace, 0), who, jace).counters.loyalty).toBe(4);
    const foe = SEATS.find(x => x !== who);
    const theirs = { ...s, [who + 'Battlefield']: [jace], [foe + 'Battlefield']: [{ ...oath, owner: foe }] };
    expect([loyaltyLimitOf(jace, theirs), loyaltyLimitOf(jace, { ...s, [who + 'Battlefield']: [oath, card('Oath of Teferi', who), jace] }), loyaltyLimitOf(jace, { ...s, [who + 'Battlefield']: [{ ...oath, phasedOut: true }, jace] })]).toEqual([1, 2, 1]);
  });

  it.each(ENGINE)('%s: The Chain Veil adds one more to the two: three activations, never four', who => {
    const { s, jace } = sworn(who), veil = card('The Chain Veil', who);
    const start = { ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], veil], [who + 'ManaPool']: pool({ C: 4 }) };
    const granted = drain(act(tick(tick(start, who, jace, 0), who, jace, 0), who, { type: 'ACTIVATE_ABILITY', cardId: veil.instanceId, abilityId: compileAbilities(veil).find(a => a.kind === 'activated').id }));
    const three = tick(granted, who, jace, 0);
    expect([onField(three, who, jace).counters.loyalty, loyaltyUsesOf(onField(three, who, jace)), canActivateLoyalty(onField(three, who, jace), three).ok]).toEqual([9, 3, false]);
  });

  it('the human\'s card menu offers the walker its second activation and then refuses the third, naming the two', () => {
    const { s, jace } = sworn('player');
    const reasons = st => cardMenuModel(st, { card: onField(st, 'player', jace) }).sections.flatMap(x => x.items).filter(i => i.action.type === 'activate').map(i => i.reason);
    const once = tick(human(s, 'player'), 'player', jace, 0);
    expect(reasons(once).slice(0, 2)).toEqual([null, null]);
    expect(reasons(tick(once, 'player', jace, 0))[0]).toBe('"Jace Beleren" has already used its 2 loyalty activations this turn.');
  });
});

describe('Tamiyo, Field Researcher (EDHREC cluster 543)', () => {
  const plusOne = c => loyalty(c)[0];
  const field = (who, over = {}) => {
    const foe = SEATS.find(x => x !== who), tamiyo = card('Tamiyo, Field Researcher', who, { counters: { loyalty: 4 } });
    const bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who, { tapped: true }), giant = card('Hill Giant', foe), angel = card('Serra Angel', foe);
    return { foe, tamiyo, bears, wurm, giant, angel, s: board(who, { [who + 'Battlefield']: [tamiyo, bears, wurm], [foe + 'Battlefield']: [giant, angel], ...over }) };
  };
  const watchOn = (s, who, tamiyo, ids) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tamiyo.instanceId, abilityId: plusOne(tamiyo).id, targetCardIds: ids }));
  // One combat damage step: each hit is { source, sourceSide, to: a seat or a creature }.
  const strike = (s, hits) => drain(emitDamageEvents(s, hits.map(h => ({ source: h.source, sourceSide: h.sourceSide, amount: h.amount ?? 2, step: 'combatDamage',
    targetSide: typeof h.to === 'string' ? h.to : h.toSide, targetKind: typeof h.to === 'string' ? 'player' : 'creature', target: typeof h.to === 'string' ? null : h.to })), { forceStackTriggers: true }));
  const hand = (s, who) => s[who + 'Hand'].length;

  it('reads the +1 as a watch on up to two target creatures, any player\'s', () => {
    const plus = plusOne(card('Tamiyo, Field Researcher', 'ai'));
    expect(plus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: 1 }], effects: [{ kind: 'fixedTargets', action: 'combatDrawWatch', min: 0, max: 2, types: ['creature'] }] });
    expect(triggerTargetSpec(plus)).toMatchObject({ zone: 'battlefield', min: 0, max: 2, watching: true, beneficialTarget: true });
  });

  it.each(ENGINE)('%s: either watched creature\'s combat damage draws a card — to a player or a creature, once for each time it deals it — and no other creature\'s does', who => {
    const { s, foe, tamiyo, bears, wurm, giant, angel } = field(who);
    const watched = watchOn(s, who, tamiyo, [bears.instanceId, giant.instanceId]);
    expect([onField(watched, who, tamiyo).counters.loyalty, watched.emblems]).toMatchObject([5, [{ controller: who, kind: 'quoted', until: who, name: 'Tamiyo, Field Researcher (until your next turn)',
      watch: [{ cardId: bears.instanceId }, { cardId: giant.instanceId }] }]]);
    const mine = strike(watched, [{ source: bears, sourceSide: who, to: foe }]);
    expect(hand(mine, who)).toBe(1);
    // An opponent's watched creature, hitting anyone — Tamiyo's controller too; and a creature as well as a player.
    const theirs = strike(strike(mine, [{ source: giant, sourceSide: foe, to: who }]), [{ source: giant, sourceSide: foe, to: wurm, toSide: who }]);
    expect(hand(theirs, who)).toBe(3);
    // One creature dealing combat damage to a blocker and a player at once is one trigger; an unwatched creature is none; noncombat damage is none.
    const split = strike(theirs, [{ source: bears, sourceSide: who, to: angel, toSide: foe }, { source: bears, sourceSide: who, to: foe }]);
    const other = strike(split, [{ source: wurm, sourceSide: who, to: foe }, { source: angel, sourceSide: foe, to: who }]);
    const burn = drain(emitDamageEvents(other, [{ source: bears, sourceSide: who, amount: 2, targetSide: foe, targetKind: 'player', target: null }], { forceStackTriggers: true }));
    expect([hand(split, who), hand(other, who), hand(burn, who), hand(burn, foe)]).toEqual([4, 4, 4, 0]);
  });

  it.each(ENGINE)('%s: the watch follows the object and lasts until its controller\'s next turn begins — through the other players\' turns, not into its own', who => {
    const { s, foe, tamiyo, bears } = field(who);
    const watched = watchOn(s, who, tamiyo, [bears.instanceId]);
    // The same card back as a new object is not the creature chosen (CR 400.7).
    expect(hand(strike(watched, [{ source: { ...bears, enteredAt: 999 }, sourceSide: who, to: foe }]), who)).toBe(0);
    const theirTurn = progressPhase({ ...watched, currentPhase: 'end', stack: [] });
    expect([theirTurn.activePlayer !== who, theirTurn.emblems.length, hand(strike(theirTurn, [{ source: bears, sourceSide: who, to: foe }]), who) - hand(theirTurn, who)]).toEqual([true, 1, 1]);
    const before = SEATS[(SEATS.indexOf(who) + 3) % 4];
    const ownTurn = progressPhase({ ...watched, activePlayer: before, priorityPlayer: before, currentPhase: 'end', stack: [] });
    expect([ownTurn.activePlayer, ownTurn.emblems]).toEqual([who, []]);
  });

  it.each(ENGINE)('%s: an engine seat watches its own creatures, one that can attack first, then an opponent\'s strongest; with no creature it has nothing to choose', who => {
    const { s, tamiyo, bears, wurm, angel } = field(who);
    expect(aiSingleTargetFor(s, who, plusOne(tamiyo), tamiyo).targetCardIds).toEqual([bears.instanceId, wurm.instanceId]);
    expect(aiSingleTargetFor({ ...s, [who + 'Battlefield']: [tamiyo, bears] }, who, plusOne(tamiyo), tamiyo).targetCardIds).toEqual([bears.instanceId, angel.instanceId]);
    expect(aiSingleTargetFor(board(who, { [who + 'Battlefield']: [tamiyo] }), who, plusOne(tamiyo), tamiyo)).toBe(null);
  });

  it('the practice seat ticks Tamiyo up at its own creatures', () => {
    const { s, tamiyo, bears, wurm } = field('ai');
    expect((generateDummyActions(s).actions || []).find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === tamiyo.instanceId))
      .toMatchObject({ abilityId: plusOne(tamiyo).id, targetCardIds: [bears.instanceId, wurm.instanceId] });
  });

  it('the human names up to two creatures — none is allowed, three and a noncreature are not — and draws when one named connects', () => {
    const { s, foe, tamiyo, bears, wurm, giant } = field('player'), ring = card('Sol Ring', foe);
    const table = human({ ...s, [foe + 'Battlefield']: [...s[foe + 'Battlefield'], ring] }, 'player'), spec = triggerTargetSpec(plusOne(tamiyo), tamiyo), statics = computeStatics(table);
    expect([bears, giant, ring, tamiyo].map(c => spec.legal(c, statics))).toEqual([true, true, false, false]);
    const view = viewFor(table, 'player'), ask = ids => validateAiAction(view, swapAction({ type: 'ACTIVATE_ABILITY', cardId: tamiyo.instanceId, abilityId: plusOne(tamiyo).id, targetCardIds: ids }, 'player', 'ai')).ok;
    expect([ask([]), ask([giant.instanceId]), ask([bears.instanceId, giant.instanceId]), ask([bears.instanceId, wurm.instanceId, giant.instanceId]), ask([ring.instanceId])]).toEqual([true, true, true, false, false]);
    const none = watchOn(table, 'player', tamiyo, []);
    expect([onField(none, 'player', tamiyo).counters.loyalty, none.emblems ?? []]).toEqual([5, []]);
    const watched = watchOn(table, 'player', tamiyo, [giant.instanceId]);
    expect(watched.logHistory.some(l => /PLAYER gets an emblem \(Tamiyo, Field Researcher \(until your next turn\)\), for "Hill Giant"/.test(l))).toBe(true);
    expect(hand(strike(watched, [{ source: giant, sourceSide: foe, to: 'ai3' }]), 'player')).toBe(1);
  });
});

describe('Liliana of the Veil (EDHREC cluster 543)', () => {
  const PERMANENTS = ['Craw Wurm', 'Grizzly Bears', 'Sol Ring', 'Island', 'Forest', 'Serra Angel'];
  const veil = (who, foe, over = {}) => {
    const lili = card('Liliana of the Veil', who, { counters: { loyalty: 6 } }), theirs = PERMANENTS.map(n => card(n, foe));
    return { lili, theirs, minus: loyalty(lili)[2], s: board(who, { [who + 'Battlefield']: [lili], [foe + 'Battlefield']: theirs, ...over }) };
  };
  const aim = (s, who, lili, foe) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: lili.instanceId, abilityId: loyalty(lili)[2].id, targetCardId: foe });
  const asked = s => s.pendingResolutionChoice;
  const picks = (s, ...wanted) => wanted.map(n => asked(s).cards.find(c => c.name === n).instanceId);

  it('reads the −6 as one rung-only atom aimed at a player', () => {
    const minus = loyalty(card('Liliana of the Veil', 'ai'))[2];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -6 }], effects: [{ kind: 'permanentPiles', target: 'target player' }] });
    expect([permanentPilesShape(minus)?.kind, decisionServedActivated(minus), triggerTargetSpec(minus)]).toMatchObject(['permanentPiles', true, { zone: 'players' }]);
  });

  it.each(ENGINE)('%s: separates an engine opponent\'s permanents as evenly as they go, and that player gives up the pile worth less — all of it at once, nothing of the other', who => {
    const foe = SEATS.find(x => x !== who && x !== 'player'), { s, lili, theirs } = veil(who, foe);
    const done = drain(aim(s, who, lili, foe));
    expect(done.logHistory.filter(l => /^\[Pile [12]\]/.test(l))).toEqual(['[Pile 1] Craw Wurm, Sol Ring, Island', '[Pile 2] Grizzly Bears, Forest, Serra Angel']);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']).sort(), done.stack.length, asked(done) ?? null])
      .toEqual([['Grizzly Bears', 'Forest', 'Serra Angel'], ['Craw Wurm', 'Island', 'Sol Ring'], 0, null]);
    expect([...pilesSplitPolicy(theirs)].sort()).toEqual([theirs[0], theirs[2], theirs[3]].map(c => c.instanceId).sort());
  });

  it.each(ENGINE)('%s: aims at the opponent whose permanents are worth the most, never itself, and holds it when no opponent has a permanent', who => {
    const [poor, rich] = SEATS.filter(x => x !== who), { s, lili, minus } = veil(who, rich, { [poor + 'Battlefield']: [card('Grizzly Bears', poor)] });
    expect(aiSingleTargetFor(s, who, minus, lili)).toEqual({ targetCardId: rich });
    expect(aiSingleTargetFor({ ...s, [rich + 'Battlefield']: [], [poor + 'Battlefield']: [] }, who, minus, lili)).toBe(null);
  });

  it.each(ENGINE)('%s: a human target is shown the two piles and sacrifices the one they choose; a phased-out permanent is in neither', who => {
    const { s, lili, theirs } = veil(who, 'player');
    const table = human({ ...s, playerBattlefield: s.playerBattlefield.map((c, i) => i === 5 ? { ...c, phasedOut: true } : c) }, 'player');
    const parked = drain(aim(table, who, lili, 'player'));
    expect(asked(parked)).toMatchObject({ kind: 'options', who: 'player', audience: 'player', controller: who, resumeKey: 'permanentPiles', sourceCardName: 'Liliana of the Veil',
      labels: ['Sacrifice pile 1 (2): Craw Wurm, Sol Ring', 'Sacrifice pile 2 (3): Grizzly Bears, Island, Forest'] });
    const second = answerResolutionChoice(parked, 1, {});
    expect([names(second.playerBattlefield), names(second.playerGraveyard).sort(), second.stack.length, asked(second) ?? null])
      .toEqual([['Craw Wurm', 'Sol Ring', 'Serra Angel'], ['Forest', 'Grizzly Bears', 'Island'], 0, null]);
    const first = answerResolutionChoice(parked, 0, {});
    expect([names(first.playerBattlefield), first.playerBattlefield.find(c => c.instanceId === theirs[5].instanceId).phasedOut]).toEqual([['Grizzly Bears', 'Island', 'Forest', 'Serra Angel'], true]);
  });

  it('the human separates: any permanents for pile 1, the rest pile 2 — an empty pile is allowed — and the engine target keeps the pile worth more', () => {
    const { s, lili } = veil('player', 'ai');
    const parked = drain(aim(human(s, 'player'), 'player', lili, 'ai'));
    expect(asked(parked)).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 6, resumeKey: 'permanentPiles', prompt: "Choose AI's permanents for pile 1; the rest form pile 2" });
    expect(names(asked(parked).cards)).toEqual(PERMANENTS);
    // The Wurm alone against everything else: the opponent gives up the Wurm.
    const lopsided = answerResolutionChoice(parked, picks(parked, 'Craw Wurm'), {});
    expect([names(lopsided.aiBattlefield), names(lopsided.aiGraveyard), lopsided.stack.length]).toEqual([['Grizzly Bears', 'Sol Ring', 'Island', 'Forest', 'Serra Angel'], ['Craw Wurm'], 0]);
    // Everything in one pile: the opponent chooses the empty one and sacrifices nothing.
    const all = answerResolutionChoice(parked, picks(parked, ...PERMANENTS), {});
    expect([names(all.aiBattlefield), all.logHistory.some(l => /AI chooses the empty pile and sacrifices nothing/.test(l))]).toEqual([PERMANENTS, true]);
    const even = answerResolutionChoice(parked, picks(parked, 'Craw Wurm', 'Island', 'Forest'), {});
    expect(names(even.aiBattlefield)).toEqual(['Craw Wurm', 'Island', 'Forest']);
  });

  it('a target player who has left the game leaves nothing to separate', () => {
    const { s, lili } = veil('ai', 'ai2');
    const onStack = aim(s, 'ai', lili, 'ai2');
    const gone = drain({ ...onStack, seats: { ...onStack.seats, ai2: { ...onStack.seats.ai2, eliminated: true } } });
    expect([gone.stack.length, asked(gone) ?? null, gone.logHistory.some(l => /its target player is gone/.test(l))]).toEqual([0, null, true]);
  });
});

describe('Tezzeret, Master of the Bridge (EDHREC cluster 543)', () => {
  const TOP = ['Sol Ring', 'Island', 'Wurmcoil Engine', 'Grizzly Bears', 'Opt', 'Mind Stone', 'Forest', 'Ornithopter', 'Craw Wurm', 'Swamp'];
  const bridge = (who, top = TOP) => {
    const tez = card('Tezzeret, Master of the Bridge', who, { counters: { loyalty: 8 } });
    return { tez, s: board(who, { [who + 'Battlefield']: [tez], [who + 'Library']: [...top.map(n => card(n, who)), card('Hill Giant', who), card('Bonesplitter', who)] }) };
  };

  it('reads the −8 as a dig that exiles ten cards and puts every artifact card among them onto the battlefield', () => {
    const minus = loyalty(card('Tezzeret, Master of the Bridge', 'ai'))[2];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -8 }] });
    expect(minus.effects).toMatchObject([{ kind: 'libraryDig', amount: 10, reveal: 'all', slots: [{ filter: { types: ['artifact'] }, min: 0, max: 'all', to: 'battlefield' }], rest: { to: 'exile' } }]);
    // An exiling dig with any other pick is not read as one.
    const other = compileAbilities({ instanceId: 'p', name: 'Probe', typeLine: 'Sorcery', rulesText: 'Exile the top ten cards of your library. Put any number of artifact cards from among them onto the battlefield.', keywords: [] });
    expect(other.flatMap(a => a.effects).some(e => e.kind === 'libraryDig')).toBe(false);
  });

  it.each(ENGINE)('%s: the top ten are exiled, the four artifact cards among them enter together, and the eleventh card is untouched', who => {
    const { s, tez } = bridge(who);
    const done = activate(s, who, tez, loyalty(tez)[2]);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Exile']), names(done[who + 'Library']), names(done[who + 'Graveyard']), done.stack.length, done.pendingResolutionChoice ?? null])
      .toEqual([['Sol Ring', 'Wurmcoil Engine', 'Mind Stone', 'Ornithopter'], ['Island', 'Grizzly Bears', 'Opt', 'Forest', 'Craw Wurm', 'Swamp'], ['Hill Giant', 'Bonesplitter'], ['Tezzeret, Master of the Bridge'], 0, null]);
    expect(done[who + 'Battlefield'].every(c => c.summoningSickness)).toBe(true);
    expect(done.logHistory.some(l => /exiles "Sol Ring", "Island", .* from the top of their library \("Tezzeret, Master of the Bridge"\)/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: with no artifact among them the ten cards stay exiled; a short library exiles what it has', who => {
    const { s, tez } = bridge(who, ['Island', 'Grizzly Bears']);
    const done = activate({ ...s, [who + 'Library']: s[who + 'Library'].slice(0, 3) }, who, tez, loyalty(tez)[2]);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Exile']), done[who + 'Library']]).toEqual([[], ['Island', 'Grizzly Bears', 'Hill Giant'], []]);
  });

  it('the human is asked nothing: every artifact card is put, none may be left', () => {
    const { s, tez } = bridge('player');
    const done = activate(human(s, 'player'), 'player', tez, loyalty(tez)[2]);
    expect([names(done.playerBattlefield), done.playerExile.length, done.pendingResolutionChoice ?? null, done.stack.length]).toEqual([['Sol Ring', 'Wurmcoil Engine', 'Mind Stone', 'Ornithopter'], 6, null, 0]);
  });
});

describe('Dihada, Binder of Wills (EDHREC cluster 543)', () => {
  const TOP = ['Jace Beleren', 'Island', 'The Chain Veil', 'Grizzly Bears'];
  const binder = (who, top = TOP) => {
    const dihada = card('Dihada, Binder of Wills', who, { counters: { loyalty: 5 } });
    return { dihada, s: board(who, { [who + 'Battlefield']: [dihada], [who + 'Library']: [...top.map(n => card(n, who)), card('Hill Giant', who)] }) };
  };
  const treasures = (s, who) => s[who + 'Battlefield'].filter(c => c.name === 'Treasure Token').length;

  it('reads the −3 as one dig: any number of legendary cards to hand, the rest to the graveyard, a Treasure for each of those', () => {
    const minus = loyalty(card('Dihada, Binder of Wills', 'ai'))[1];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -3 }] });
    expect(minus.effects).toMatchObject([{ kind: 'libraryDig', amount: 4, reveal: 'all', slots: [{ filter: { legendary: true }, min: 0, max: 'any', to: 'hand' }], rest: { to: 'graveyard', perGraveyardToken: 'Treasure' } }]);
  });

  it.each(ENGINE)('%s: takes both legendary cards and makes a Treasure for each of the two cards put into its graveyard', who => {
    const { s, dihada } = binder(who);
    const done = activate(s, who, dihada, loyalty(dihada)[1]);
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']).sort(), treasures(done, who), names(done[who + 'Library']), onField(done, who, dihada).counters.loyalty])
      .toEqual([['Jace Beleren', 'The Chain Veil'], ['Grizzly Bears', 'Island'], 2, ['Hill Giant'], 2]);
  });

  it.each(ENGINE)('%s: four legendary cards make no Treasure, and none legendary makes four', who => {
    const all = binder(who, ['Jace Beleren', 'The Chain Veil', 'Oath of Teferi', 'Liliana of the Veil']);
    const full = activate(all.s, who, all.dihada, loyalty(all.dihada)[1]);
    expect([full[who + 'Hand'].length, full[who + 'Graveyard'].length, treasures(full, who)]).toEqual([4, 0, 0]);
    const none = binder(who, ['Island', 'Grizzly Bears', 'Forest', 'Opt']);
    const bare = activate(none.s, who, none.dihada, loyalty(none.dihada)[1]);
    expect([bare[who + 'Hand'].length, bare[who + 'Graveyard'].length, treasures(bare, who)]).toEqual([0, 4, 4]);
  });

  it('reads the −11 as the taking of every nonland permanent: control until end of turn, untapped, with haste', () => {
    expect(loyalty(card('Dihada, Binder of Wills', 'ai'))[2]).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -11 }], effects: [{ kind: 'threatenAll', filter: 'nonland permanent' }] });
  });

  it.each(ENGINE)('%s: takes every opponent\'s creature, artifact and planeswalker — untapped and hasty — leaves their lands, untaps its own, and gives them all back as the turn ends', who => {
    const [foe, other] = SEATS.filter(x => x !== who), dihada = card('Dihada, Binder of Wills', who, { counters: { loyalty: 12 } });
    const mine = card('Grizzly Bears', who, { tapped: true }), myLand = card('Forest', who, { tapped: true });
    const wurm = card('Craw Wurm', foe, { tapped: true, summoningSickness: true }), ring = card('Sol Ring', foe, { tapped: true }), island = card('Island', foe, { tapped: true });
    const jace = card('Jace Beleren', other, { counters: { loyalty: 3 } }), giant = card('Hill Giant', other);
    const s = board(who, { [who + 'Battlefield']: [dihada, mine, myLand], [foe + 'Battlefield']: [wurm, ring, island], [other + 'Battlefield']: [jace, giant] });
    const done = activate(s, who, dihada, loyalty(dihada)[2]);
    expect(done[who + 'Battlefield'].map(c => [c.name, !!c.tapped])).toEqual([['Dihada, Binder of Wills', false], ['Grizzly Bears', false], ['Forest', true], ['Craw Wurm', false], ['Sol Ring', false], ['Jace Beleren', false], ['Hill Giant', false]]);
    expect([names(done[foe + 'Battlefield']), names(done[other + 'Battlefield'])]).toEqual([['Island'], []]);
    const statics = computeStatics(done);
    expect([wurm, mine, giant].map(c => hasKeywordWithStatics(onField(done, who, c), 'haste', statics))).toEqual([true, true, true]);
    const next = progressPhase(progressPhase({ ...done, currentPhase: 'end', stack: [] }));
    expect([names(next[foe + 'Battlefield']).sort(), names(next[other + 'Battlefield']).sort(), names(next[who + 'Battlefield'])])
      .toEqual([['Craw Wurm', 'Island', 'Sol Ring'], ['Hill Giant', 'Jace Beleren'], ['Dihada, Binder of Wills', 'Grizzly Bears', 'Forest']]);
  });

  it('the human chooses which legendary cards to take — one, leaving the other for a Treasure — and a card that is not legendary is not offered', () => {
    const { s, dihada } = binder('player');
    const parked = activate(human(s, 'player'), 'player', dihada, loyalty(dihada)[1]);
    const ask = parked.pendingResolutionChoice;
    expect(ask).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2, resumeKey: 'libraryDig', sourceCardName: 'Dihada, Binder of Wills' });
    expect([names(ask.cards), ask.cards.filter(c => ask.selectableIds.includes(c.instanceId)).map(c => c.name)]).toEqual([TOP, ['Jace Beleren', 'The Chain Veil']]);
    expect(answerResolutionChoice(parked, [ask.cards[1].instanceId], {})).toBe(parked);
    const done = drain(answerResolutionChoice(parked, [ask.cards[2].instanceId], {}));
    expect([names(done.playerHand), names(done.playerGraveyard).sort(), treasures(done, 'player'), done.pendingResolutionChoice ?? null, done.stack.length])
      .toEqual([['The Chain Veil'], ['Grizzly Bears', 'Island', 'Jace Beleren'], 3, null, 0]);
  });
});

describe('Teferi, Temporal Pilgrim (EDHREC cluster 543)', () => {
  const PERMANENTS = ['Island', 'Grizzly Bears', 'Wurmcoil Engine', 'Sol Ring', 'Forest', 'Serra Angel'];
  const pilgrim = (who, foe, over = {}) => {
    const teferi = card('Teferi, Temporal Pilgrim', who, { counters: { loyalty: 12 } }), theirs = PERMANENTS.map(n => card(n, foe));
    return { teferi, theirs, minus: loyalty(teferi)[2], s: board(who, { [who + 'Battlefield']: [teferi], [foe + 'Battlefield']: theirs, ...over }) };
  };
  const aim = (s, who, teferi, foe) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: teferi.instanceId, abilityId: loyalty(teferi)[2].id, targetCardId: foe });

  it('reads the −12 as one rung-only atom aimed at an opponent', () => {
    const minus = loyalty(card('Teferi, Temporal Pilgrim', 'ai'))[2];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -12 }], effects: [{ kind: 'returnShuffle', target: 'target opponent' }] });
    expect([returnShuffleShape(minus)?.kind, decisionServedActivated(minus), triggerTargetSpec(minus)]).toMatchObject(['returnShuffle', true, { zone: 'players', opponentOnly: true }]);
  });

  it.each(ENGINE)('%s: an engine opponent keeps its dearest nonland permanent in hand, shuffles every other nonland permanent into its library, and keeps its lands', who => {
    const foe = SEATS.find(x => x !== who && x !== 'player'), { s, teferi } = pilgrim(who, foe);
    const done = drain(aim(s, who, teferi, foe));
    expect([names(done[foe + 'Hand']), names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), done.stack.length]).toEqual([['Wurmcoil Engine'], ['Island', 'Forest'], [], 0]);
    expect([done[foe + 'Library'].length, names(done[foe + 'Library']).filter(n => n !== 'Island').sort()]).toEqual([11, ['Grizzly Bears', 'Serra Angel', 'Sol Ring']]);
    expect(done.logHistory.some(l => new RegExp(`${foe.toUpperCase()} chooses "Wurmcoil Engine" and returns it to its owner's hand`).test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: a token is gone, a commander goes to the command zone instead of the library, a borrowed permanent to its owner\'s library, and a phased-out one stays', who => {
    const [foe, lender] = SEATS.filter(x => x !== who && x !== 'player'), { s, teferi } = pilgrim(who, foe);
    const token = { ...card('Grizzly Bears', foe), name: 'Bear Token', isToken: true }, general = card('Serra Angel', foe, { isCommander: true }), lent = card('Craw Wurm', lender), away = card('Hill Giant', foe, { phasedOut: true });
    const done = drain(aim({ ...s, [foe + 'Battlefield']: [card('Sol Ring', foe), token, general, lent, away, card('Island', foe)],
      [foe + 'CommandZone']: { commander: general, taxCount: 0, inZone: false } }, who, teferi, foe));
    // The card it owns comes back to its own hand; the borrowed Wurm goes into its owner's library.
    expect([names(done[foe + 'Hand']), names(done[foe + 'Battlefield']), names(done[lender + 'Library']).includes('Craw Wurm'), names(done[lender + 'Hand']), names(done[foe + 'Library']).includes('Bear Token'), done[foe + 'CommandZone'].inZone])
      .toEqual([['Sol Ring'], ['Hill Giant', 'Island'], true, [], false, true]);
  });

  it.each(ENGINE)('%s: aims at the opponent whose nonland permanents are worth the most; with only lands the opponent returns a land and shuffles nothing', who => {
    const [poor, rich] = SEATS.filter(x => x !== who), { s, teferi, minus } = pilgrim(who, rich, { [poor + 'Battlefield']: ['Island', 'Forest', 'Swamp'].map(n => card(n, poor)) });
    expect(aiSingleTargetFor(s, who, minus, teferi)).toEqual({ targetCardId: rich });
    const lands = drain(aim({ ...s, seats: { ...s.seats, [poor]: { kind: 'ai', personaId: 'jace' } } }, who, teferi, poor));
    expect([lands[poor + 'Hand'].length, lands[poor + 'Battlefield'].length, lands[poor + 'Library'].length, lands.logHistory.some(l => /controls no nonland permanent to shuffle away/.test(l))]).toEqual([1, 2, 8, true]);
  });

  it('the human opponent is shown their permanents, must choose exactly one, and everything else that is not a land is shuffled away', () => {
    const { s, teferi } = pilgrim('ai', 'player');
    const parked = drain(aim(human(s, 'player'), 'ai', teferi, 'player')), ask = parked.pendingResolutionChoice;
    expect(ask).toMatchObject({ kind: 'cards', who: 'player', audience: 'player', controller: 'ai', min: 1, max: 1, resumeKey: 'returnShuffle', sourceCardName: 'Teferi, Temporal Pilgrim' });
    expect(names(ask.cards)).toEqual(PERMANENTS);
    const id = n => ask.cards.find(c => c.name === n).instanceId;
    expect([answerResolutionChoice(parked, [], {}), answerResolutionChoice(parked, [id('Sol Ring'), id('Forest')], {})]).toEqual([parked, parked]);
    const done = answerResolutionChoice(parked, [id('Serra Angel')], {});
    expect([names(done.playerHand), names(done.playerBattlefield), done.playerLibrary.length, done.stack.length, done.pendingResolutionChoice ?? null]).toEqual([['Serra Angel'], ['Island', 'Forest'], 11, 0, null]);
    // Keeping a land in hand is allowed: every nonland permanent still goes.
    const land = answerResolutionChoice(parked, [id('Forest')], {});
    expect([names(land.playerHand), names(land.playerBattlefield), land.playerLibrary.length]).toEqual([['Forest'], ['Island'], 12]);
  });

  it('the engine pick: a nonland before a land, a card before a token, its own before a borrowed one, and not the commander the command zone would keep', () => {
    const c = (name, extra) => card(name, 'ai', extra);
    const ring = c('Sol Ring'), general = c('Wurmcoil Engine', { isCommander: true }), token = { ...c('Craw Wurm'), isToken: true }, land = c('Island');
    const lent = card('Craw Wurm', 'ai2');
    expect([returnShufflePolicy([land, token, general, lent, ring], 'ai'), returnShufflePolicy([land, token, general, lent], 'ai'), returnShufflePolicy([land, token, lent], 'ai'), returnShufflePolicy([land, token], 'ai'), returnShufflePolicy([land], 'ai'), returnShufflePolicy([], 'ai')])
      .toEqual([ring.instanceId, general.instanceId, lent.instanceId, token.instanceId, land.instanceId, null]);
  });
});

describe('Tevesh Szat, Doom of Fools (EDHREC cluster 543)', () => {
  const zone = (commander, inZone, additional) => ({ commander, taxCount: 0, inZone, ...(additional ? { additional } : {}) });
  const doom = who => {
    const [foe, other, third] = SEATS.filter(x => x !== who), szat = card('Tevesh Szat, Doom of Fools', who, { counters: { loyalty: 11 }, isCommander: true });
    const fielded = card('Serra Angel', foe, { isCommander: true }), plain = card('Hill Giant', foe);
    const waiting = card('Craw Wurm', other, { isCommander: true }), partner = card('Vampire Nighthawk', who, { isCommander: true }), second = card('Llanowar Elves', third, { isCommander: true });
    const s = board(who, { [who + 'Battlefield']: [szat], [foe + 'Battlefield']: [fielded, plain],
      [who + 'CommandZone']: zone(szat, false, [zone(partner, true)]), [foe + 'CommandZone']: zone(fielded, false),
      [other + 'CommandZone']: zone(waiting, true), [third + 'CommandZone']: zone(card('Grizzly Bears', third, { isCommander: true }), true, [zone(second, true)]) });
    return { s, szat, foe, other, third, fielded, plain, waiting, partner, second };
  };

  it('reads the −10 as the taking of every commander, on a battlefield and in a command zone', () => {
    expect(loyalty(card('Tevesh Szat, Doom of Fools', 'ai'))[2]).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -10 }], effects: [{ kind: 'takeAllCommanders' }] });
  });

  it.each(ENGINE)('%s: gains control of the commander on an opponent\'s battlefield — not their other creature — and puts every commander in a command zone onto its battlefield, its own partner and both of a pair', who => {
    const { s, szat, foe, other, third, fielded, waiting, partner, second } = doom(who);
    const done = activate(s, who, szat, loyalty(szat)[2]);
    expect(names(done[who + 'Battlefield']).sort()).toEqual(['Craw Wurm', 'Grizzly Bears', 'Llanowar Elves', 'Serra Angel', 'Tevesh Szat, Doom of Fools', 'Vampire Nighthawk']);
    expect([names(done[foe + 'Battlefield']), names(done[other + 'Battlefield']), names(done[third + 'Battlefield'])]).toEqual([['Hill Giant'], [], []]);
    // Each is still its owner's card and commander; no zone holds one any more.
    expect([fielded, waiting, partner, second].map(c => { const mine = onField(done, who, c); return [mine.owner, !!mine.isCommander]; })).toEqual([[foe, true], [other, true], [who, true], [third, true]]);
    expect([who, other, third].map(seat => commandersInZone(done[seat + 'CommandZone']).length)).toEqual([0, 0, 0]);
    // No duration: they stay through the turn's end.
    const next = progressPhase(progressPhase({ ...done, currentPhase: 'end', stack: [] }));
    expect(names(next[who + 'Battlefield']).sort()).toEqual(['Craw Wurm', 'Grizzly Bears', 'Llanowar Elves', 'Serra Angel', 'Tevesh Szat, Doom of Fools', 'Vampire Nighthawk']);
  });

  it.each(ENGINE)('%s: a taken commander that dies is its owner\'s again, and a player who left the game has no commander to take', who => {
    const { s, szat, other, third, waiting } = doom(who);
    const out = { ...s, seats: { ...s.seats, [third]: { ...s.seats[third], eliminated: true } } };
    const done = activate(out, who, szat, loyalty(szat)[2]);
    expect(names(done[who + 'Battlefield']).sort()).toEqual(['Craw Wurm', 'Serra Angel', 'Tevesh Szat, Doom of Fools', 'Vampire Nighthawk']);
    const dead = applyMutations(done, [{ type: 'MOVE_CARD', cardId: waiting.instanceId, to: 'graveyard' }], who, {});
    expect([names(dead[other + 'Graveyard']).includes('Craw Wurm') || commandersInZone(dead[other + 'CommandZone']).length === 1, names(dead[who + 'Graveyard']).includes('Craw Wurm')]).toEqual([true, false]);
  });

  it('the human is asked nothing: every commander comes, their own from the command zone too', () => {
    const { s, szat } = doom('player');
    const done = activate(human(s, 'player'), 'player', szat, loyalty(szat)[2]);
    expect([done.playerBattlefield.length, done.pendingResolutionChoice ?? null, done.stack.length]).toEqual([6, null, 0]);
    expect(done.logHistory.some(l => /PLAYER puts "Vampire Nighthawk" onto the battlefield from their command zone/.test(l))).toBe(true);
  });
});

describe('Sorin, Imperious Bloodlord (EDHREC cluster 543)', () => {
  const HAND = ['Craw Wurm', 'Bloodghast', 'Vampire Nighthawk', 'Opt'];
  const lord = (who, hand = HAND) => {
    const sorin = card('Sorin, Imperious Bloodlord', who, { counters: { loyalty: 4 } });
    return { sorin, minus: loyalty(sorin)[2], s: board(who, { [who + 'Battlefield']: [sorin], [who + 'Hand']: hand.map(n => card(n, who)) }) };
  };

  it('reads the −3 as an optional put of a card that is both a Vampire and a creature', () => {
    const minus = loyalty(card('Sorin, Imperious Bloodlord', 'ai'))[2];
    expect(minus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -3 }], effects: [{ kind: 'putFromHand', types: ['vampire creature'], optional: true }] });
    expect([solePutFromHandShape(minus)?.kind, decisionServedActivated(minus)]).toEqual(['putFromHand', true]);
    const is = (name, types) => putTypeMatches(card(name, 'ai'), types);
    expect([is('Vampire Nighthawk', ['vampire creature']), is('Craw Wurm', ['vampire creature']), is('Craw Wurm', ['green creature']), is('Vampire Nighthawk', ['green creature']),
      is('Sol Ring', ['artifact', 'creature']), is('Opt', ['permanent']), is('Krenko, Mob Boss', ['goblin permanent']), is('Sol Ring', ['goblin permanent'])])
      .toEqual([true, false, true, false, true, false, true, false]);
    expect(putTypeMatches({ ...card('Grizzly Bears', 'ai'), keywords: ['Changeling'] }, ['vampire creature'])).toBe(true);
  });

  it.each(ENGINE)('%s: puts a Vampire from its hand onto the battlefield — never the bigger creature that is not one — and with no Vampire in hand puts nothing', who => {
    const { s, sorin, minus } = lord(who);
    const done = activate(s, who, sorin, minus);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Hand']), onField(done, who, sorin).counters.loyalty]).toEqual([['Sorin, Imperious Bloodlord', 'Vampire Nighthawk'], ['Craw Wurm', 'Bloodghast', 'Opt'], 1]);
    const none = lord(who, ['Craw Wurm', 'Opt']), bare = activate(none.s, who, none.sorin, none.minus);
    expect([names(bare[who + 'Battlefield']), bare[who + 'Hand'].length, bare.logHistory.some(l => /no vampire creature card in hand/.test(l))]).toEqual([['Sorin, Imperious Bloodlord'], 2, true]);
  });

  it('the human is offered only the Vampires in hand, and may put none', () => {
    const { s, sorin, minus } = lord('player');
    const onStack = act(human(s, 'player'), 'player', { type: 'ACTIVATE_ABILITY', cardId: sorin.instanceId, abilityId: minus.id });
    const request = resolveScriptedItem(onStack, onStack.stack.at(-1)).requests?.[0];
    expect(request).toMatchObject({ type: 'cardPick', zone: 'playerHand', count: 1, min: 0, action: 'putToBattlefield', sourceCardName: 'Sorin, Imperious Bloodlord' });
    expect([request.candidateIds.map(id => onStack.playerHand.find(c => c.instanceId === id).name), request.filterTypes ?? null]).toEqual([['Bloodghast', 'Vampire Nighthawk'], null]);
    expect(request.label).toMatch(/^put a vampire creature card from your hand onto the battlefield/);
  });
});

describe('Goblin Lackey — a type of two words, outside the family (EDHREC cluster 543)', () => {
  it.each(ENGINE)('%s: its damage to a player puts a Goblin permanent card from hand — not the costlier card that is no Goblin', who => {
    const foe = SEATS.find(x => x !== who), lackey = card('Goblin Lackey', who), wurm = card('Craw Wurm', who), krenko = card('Krenko, Mob Boss', who);
    const [trigger] = compileAbilities(lackey).filter(a => a.kind === 'triggered');
    expect(trigger.effects).toMatchObject([{ kind: 'putFromHand', types: ['goblin permanent'], optional: true }]);
    const s = board(who, { [who + 'Battlefield']: [lackey], [who + 'Hand']: [wurm, krenko] });
    const done = drain(emitDamageEvents(s, [{ source: lackey, sourceSide: who, amount: 1, step: 'combatDamage', targetSide: foe, targetKind: 'player', target: null }], { forceStackTriggers: true }));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Hand'])]).toEqual([['Goblin Lackey', 'Krenko, Mob Boss'], ['Craw Wurm']]);
    const none = drain(emitDamageEvents({ ...s, [who + 'Hand']: [wurm] }, [{ source: lackey, sourceSide: who, amount: 1, step: 'combatDamage', targetSide: foe, targetKind: 'player', target: null }], { forceStackTriggers: true }));
    expect([names(none[who + 'Battlefield']), names(none[who + 'Hand'])]).toEqual([['Goblin Lackey'], ['Craw Wurm']]);
  });
});

describe('Tezzeret, Betrayer of Flesh (EDHREC cluster 543)', () => {
  const flesh = (who, field, counters = 6) => {
    const tez = card('Tezzeret, Betrayer of Flesh', who, { counters: { loyalty: counters } }), perms = field.map(n => card(n, who));
    return { tez, perms, s: board(who, { [who + 'Battlefield']: [tez, ...perms] }) };
  };
  const animate = (s, who, tez, target) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tez.instanceId, abilityId: loyalty(tez)[1].id, targetCardId: target.instanceId }));
  const tap = (s, who, c) => drain(applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true }], who, { forceStackTriggers: true }));

  it('reads the −2 as a becoming with no duration, and the −6 as an emblem the tapped collector serves', () => {
    const [, minusTwo, minusSix] = loyalty(card('Tezzeret, Betrayer of Flesh', 'ai'));
    expect(minusTwo).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -2 }], effects: [{ kind: 'animateArtifact', target: 'artifact', stats: [4, 4], vehicleKeeps: true }] });
    expect(triggerTargetSpec(minusTwo)).toMatchObject({ beneficialTarget: true });
    expect(minusSix).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -6 }], effects: [{ kind: 'quotedEmblem', text: 'Whenever an artifact you control becomes tapped, draw a card.' }] });
    const [watch] = compileAbilities({ instanceId: 'e', name: 'Emblem', typeLine: 'Emblem', rulesText: minusSix.effects[0].text, keywords: [] });
    expect([emblemTapType(watch), watch.effects]).toMatchObject(['artifact', [{ kind: 'draw', amount: 1 }]]);
  });

  it.each(ENGINE)('%s: the −2 makes a noncreature artifact a 4/4 artifact creature that keeps its abilities, gives an artifact creature base 4/4, and leaves a Vehicle its own power and toughness', who => {
    const { s, tez, perms: [ring, thopter, copter] } = flesh(who, ['Sol Ring', 'Ornithopter', "Smuggler's Copter"]);
    const made = animate(s, who, tez, ring), rock = onField(made, who, ring);
    expect([typeOf(made, rock), stats(made, rock), rock.rulesText, onField(made, who, tez).counters.loyalty]).toEqual(['Artifact Creature', [4, 4], ring.rulesText, 4]);
    const flyer = animate(s, who, tez, thopter), vehicle = animate(s, who, tez, copter);
    expect([typeOf(flyer, onField(flyer, who, thopter)), stats(flyer, onField(flyer, who, thopter))]).toEqual(['Artifact Creature — Thopter', [4, 4]]);
    expect([typeOf(vehicle, onField(vehicle, who, copter)), stats(vehicle, onField(vehicle, who, copter))]).toEqual(['Artifact Creature — Vehicle', [3, 3]]);
    // No duration: still a creature next turn; the printed card again once it leaves.
    const next = progressPhase(progressPhase({ ...made, currentPhase: 'end', stack: [] }));
    expect([typeOf(next, onField(next, who, ring)), stats(next, onField(next, who, ring))]).toEqual(['Artifact Creature', [4, 4]]);
    const gone = applyMutations(next, [{ type: 'MOVE_CARD', cardId: ring.instanceId, to: 'hand' }], who, {});
    expect(gone[who + 'Hand'].filter(c => c.name === 'Sol Ring').map(c => [c.typeLine, c.power ?? null, !!c.earthbentOf])).toEqual([['Artifact', null, false]]);
  });

  it.each(ENGINE)('%s: aims the −2 at an artifact of its own; a permanent that is no artifact is no target', who => {
    const { s, tez, perms: [bears, ring] } = flesh(who, ['Grizzly Bears', 'Sol Ring']), foe = SEATS.find(x => x !== who);
    const table = { ...s, [foe + 'Battlefield']: [card('Wurmcoil Engine', foe)] };
    expect(aiSingleTargetFor(table, who, loyalty(tez)[1], tez)).toEqual({ targetCardId: ring.instanceId });
    const thopter = card('Ornithopter', who), copter = card("Smuggler's Copter", who);
    expect([aiSingleTargetFor({ ...table, [who + 'Battlefield']: [tez, thopter, copter] }, who, loyalty(tez)[1], tez), aiSingleTargetFor({ ...table, [who + 'Battlefield']: [tez, bears] }, who, loyalty(tez)[1], tez)])
      .toEqual([{ targetCardId: copter.instanceId }, null]);
    const wrong = animate(table, who, tez, bears);
    expect([typeOf(wrong, onField(wrong, who, bears)), stats(wrong, onField(wrong, who, bears))]).toEqual(['Creature — Bear', [2, 2]]);
  });

  it('the human names any artifact — an opponent\'s too, never a permanent that is none — and the one named becomes the creature', () => {
    const { s, tez, perms: [ring, bears] } = flesh('player', ['Sol Ring', 'Grizzly Bears']), theirs = card('Mind Stone', 'ai');
    const table = human({ ...s, aiBattlefield: [theirs] }, 'player'), spec = triggerTargetSpec(loyalty(tez)[1], tez), statics = computeStatics(table);
    expect([ring, theirs, bears, tez].map(c => spec.legal(c, statics))).toEqual([true, true, false, false]);
    const view = viewFor(table, 'player'), ask = id => validateAiAction(view, swapAction({ type: 'ACTIVATE_ABILITY', cardId: tez.instanceId, abilityId: loyalty(tez)[1].id, ...(id ? { targetCardId: id } : {}) }, 'player', 'ai')).ok;
    expect([ask(null), ask(bears.instanceId), ask(ring.instanceId), ask(theirs.instanceId)]).toEqual([false, false, true, true]);
    const done = animate(table, 'player', tez, theirs);
    expect([typeOf(done, onField(done, 'ai', theirs)), stats(done, onField(done, 'ai', theirs)), done.stack.length]).toEqual(['Artifact Creature', [4, 4], 0]);
  });

  it.each(ENGINE)('%s: with the −6 emblem, each artifact of its own that becomes tapped draws a card — not a creature that is no artifact, not an opponent\'s artifact, not one already tapped', who => {
    const { s, tez, perms: [ring, stone, bears] } = flesh(who, ['Sol Ring', 'Mind Stone', 'Grizzly Bears']), foe = SEATS.find(x => x !== who), theirs = card('Sol Ring', foe);
    const got = activate({ ...s, [foe + 'Battlefield']: [theirs] }, who, tez, loyalty(tez)[2]);
    expect([emblemsOf(got, who).length, names(got[who + 'Graveyard'])]).toEqual([1, ['Tezzeret, Betrayer of Flesh']]);
    const hand = st => st[who + 'Hand'].length;
    const one = tap(got, who, ring);
    expect([hand(one), one.logHistory.some(l => /"Sol Ring" became tapped — "Tezzeret, Betrayer of Flesh Emblem" ability goes on the stack/.test(l))]).toEqual([1, true]);
    const two = tap(one, who, stone), again = tap(two, who, ring), creature = tap(again, who, bears), opposing = tap(creature, foe, theirs);
    expect([hand(two), hand(again), hand(creature), hand(opposing), hand(tap(s, who, ring))]).toEqual([2, 2, 2, 2, 0]);
  });

  it('the human\'s emblem draws for them when their artifact taps for mana', () => {
    const { s, tez, perms: [ring] } = flesh('player', ['Sol Ring']);
    const got = activate(human(s, 'player'), 'player', tez, loyalty(tez)[2]);
    const tapped = { ...got, playerBattlefield: got.playerBattlefield.map(c => c.instanceId === ring.instanceId ? { ...c, tapped: true } : c) };
    const done = drain(stackPendingTappedTriggers(queueTappedTriggers(tapped, collectTappedTriggers(got, tapped, { forMana: true })), { forceStackTriggers: true }));
    expect([done.playerHand.length, done.stack.length]).toEqual([1, 0]);
  });
});
