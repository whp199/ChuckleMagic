// EDHREC top-1000 — the casting permissions and locks. Borne Upon a Wind's
// and Emergence Zone's "You may cast spells this turn as though they had
// flash" is a per-seat flag for the turn the cast-timing check reads and the
// turn change clears; Sigarda's Aid's "Aura and Equipment spells" is a
// subtype list on the standing permission; Silence's and Ranger-Captain of
// Eos's "Your opponents can't cast [noncreature] spells this turn" is a lock
// record for the turn read at every cast site; Grand Abolisher's ability half
// is asked by validateCosts, the one activation check; Drannith Magistrate's
// "from anywhere other than their hands" reads the zone a cast path stamps
// or, for a caller that only holds the card, the card's own zone.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { flashPermissionClause, hasInstantTimingPermission, printedCastTimingProblem } from '../castingTiming';
import { castForbiddenBySource, castZoneOf, activationForbiddenBySource, cantCastOutsideHandOf, staticClauseServed } from '../statics';
import { validateCosts } from '../abilityCosts';
import { canCastNow } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { validateAiAction } from '../../services/aiValidation';
import { resolveScriptedItem } from '../resolution';
import { mirrorState } from '../mirror';
import { fourSeatState, twoSeatState, human, perm, bear, spellItem, abilityItem } from './deckd.fixture';

const BORNE_TEXT = 'You may cast spells this turn as though they had flash.\nDraw a card.';
const ZONE_TEXT = '{T}: Add {C}.\n{1}, {T}, Sacrifice this land: You may cast spells this turn as though they had flash.';
const AID_TEXT = "You may cast Aura and Equipment spells as though they had flash.\nWhenever an Equipment you control enters, you may attach it to target creature you control.";
const SILENCE_TEXT = "Your opponents can't cast spells this turn.";
const RANGER_TEXT = "When this creature enters, you may search your library for a creature card with mana value 1 or less, reveal it, put it into your hand, then shuffle.\nSacrifice this creature: Your opponents can't cast noncreature spells this turn.";
const ABOLISHER_TEXT = "During your turn, your opponents can't cast spells or activate abilities of artifacts, creatures, or enchantments.";
const DRANNITH_TEXT = "Your opponents can't cast spells from anywhere other than their hands.";
const SORCERER_TEXT = '{T}: This creature deals 1 damage to any target.';

const borne = (owner) => perm(owner, 'borne', 'Borne Upon a Wind', 'Instant', { rulesText: BORNE_TEXT, manaCost: '{1}{U}', cmc: 2 });
const zone = (owner, over = {}) => perm(owner, 'ezone', 'Emergence Zone', 'Land', { rulesText: ZONE_TEXT, ...over });
const aid = (owner, over = {}) => perm(owner, 'aid', "Sigarda's Aid", 'Enchantment', { rulesText: AID_TEXT, manaCost: '{W}', cmc: 1, ...over });
const silence = (owner) => perm(owner, 'silence', 'Silence', 'Instant', { rulesText: SILENCE_TEXT, manaCost: '{W}', cmc: 1 });
const ranger = (owner) => perm(owner, 'ranger', 'Ranger-Captain of Eos', 'Creature — Human Soldier Ranger', { rulesText: RANGER_TEXT, manaCost: '{1}{W}{W}', cmc: 3, power: '3', toughness: '3' });
const abolisher = (owner, over = {}) => perm(owner, 'abolisher', 'Grand Abolisher', 'Creature — Human Cleric', { rulesText: ABOLISHER_TEXT, manaCost: '{W}{W}', cmc: 2, power: '2', toughness: '2', ...over });
const drannith = (owner, over = {}) => perm(owner, 'drannith', 'Drannith Magistrate', 'Creature — Human Wizard', { rulesText: DRANNITH_TEXT, manaCost: '{1}{W}', cmc: 2, power: '1', toughness: '3', ...over });
const sorcerer = (owner, id = 'sorcerer') => perm(owner, id, 'Prodigal Sorcerer', 'Creature — Human Wizard Sorcerer', { rulesText: SORCERER_TEXT, manaCost: '{2}{U}', cmc: 3, power: '1', toughness: '1' });
const greaves = (owner) => perm(owner, 'greaves', 'Lightning Greaves', 'Artifact — Equipment', { rulesText: 'Equipped creature has haste and shroud.\nEquip {0}', manaCost: '{2}', cmc: 2 });
const rancor = (owner) => perm(owner, 'rancor', 'Rancor', 'Enchantment — Aura', { rulesText: 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.', manaCost: '{G}', cmc: 1 });
const solRing = (owner) => perm(owner, 'solring', 'Sol Ring', 'Artifact', { rulesText: '{T}: Add {C}{C}.', manaCost: '{1}', cmc: 1 });
const bolt = (owner) => perm(owner, 'bolt', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.', manaCost: '{R}', cmc: 1 });
const drawLand = (owner) => perm(owner, 'drawland', 'Castle Locthwain', 'Land', { rulesText: '{T}: Add {B}.\n{1}{B}{B}, {T}: Draw a card, then you lose life equal to the number of cards in your hand.' });
const commander = (owner) => perm(owner, 'cmd', `Commander ${owner}`, 'Legendary Creature — Human Knight', { manaCost: '{2}{W}', cmc: 3, power: '3', toughness: '3', isCommander: true });

const spellOf = (card) => compileAbilities(card).find(a => a.kind === 'spell');
const activatedOf = (card) => compileAbilities(card).find(a => a.kind === 'activated');
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, {}); expect(r.handled).toBe(true); return r.state; };
const nextTurn = (s) => { let n = s; for (let i = 0; i < 6 && n.activePlayer === s.activePlayer; i++) n = progressPhase(n); expect(n.activePlayer).not.toBe(s.activePlayer); return n; };

describe('the compiler', () => {
  it('Borne Upon a Wind: the permission is one atom, mandatory (a permission, not a decision), beside the draw', () => {
    const a = compileAbilities(borne('player'));
    expect(a.map(x => x.effects.map(e => e.kind))).toEqual([['flashThisTurn'], ['draw']]);
    expect(a[0].effects[0].optional).toBeUndefined();
    expect(toMutations(a[0], { controller: 'player', sourceCard: borne('player'), state: twoSeatState() }))
      .toEqual([{ type: 'GRANT_FLASH_THIS_TURN', controller: 'player', sourceName: 'Borne Upon a Wind' }]);
  });
  it('Emergence Zone: the activated ability pays {1}, taps and sacrifices itself for the same atom', () => {
    const a = activatedOf(zone('player'));
    expect(a.costs.map(c => c.kind)).toEqual(['mana', 'tap', 'sacrifice']);
    expect(a.costs[2]).toMatchObject({ self: true });
    expect(a.effects).toEqual([expect.objectContaining({ kind: 'flashThisTurn' })]);
  });
  it('Silence and Ranger-Captain of Eos: the lock atom carries its scope', () => {
    expect(spellOf(silence('player')).effects).toEqual([expect.objectContaining({ kind: 'opponentsCantCastThisTurn', scope: 'spells' })]);
    expect(activatedOf(ranger('player')).effects).toEqual([expect.objectContaining({ kind: 'opponentsCantCastThisTurn', scope: 'noncreature' })]);
    expect(toMutations(spellOf(silence('ai2')), { controller: 'ai2', sourceCard: silence('ai2'), state: fourSeatState() }))
      .toEqual([{ type: 'FORBID_OPPONENT_CASTS_THIS_TURN', controller: 'ai2', scope: 'spells', sourceName: 'Silence' }]);
  });
  it('flashPermissionClause: a subtype list, the four single scopes, and no claim on a triggered grant', () => {
    expect(flashPermissionClause({ rulesText: AID_TEXT.split('\n')[0] })).toBe('aura and equipment');
    expect(flashPermissionClause({ rulesText: 'You may cast spells as though they had flash.' })).toBe('spells');
    expect(flashPermissionClause({ rulesText: 'You may cast creature spells as though they had flash.' })).toBe('creature');
    expect(flashPermissionClause({ rulesText: 'You may cast noncreature spells as though they had flash.' })).toBe('noncreature');
    expect(flashPermissionClause({ rulesText: 'You may cast artifact spells any time you could cast an instant.' })).toBe('artifact');
    expect(flashPermissionClause({ rulesText: 'When this creature enters, you may cast spells as though they had flash.' })).toBeNull();
    expect(flashPermissionClause({ rulesText: BORNE_TEXT.split('\n')[0] })).toBeNull();
  });
  it('the statics claims: Grand Abolisher whole, Drannith Magistrate, and the hand-only reader', () => {
    expect(cantCastOutsideHandOf(DRANNITH_TEXT)).toBe(true);
    expect(cantCastOutsideHandOf("Your opponents can't cast spells during your turn.")).toBe(false);
    expect(staticClauseServed(drannith('ai'), DRANNITH_TEXT)).toBe(true);
    expect(staticClauseServed(abolisher('ai'), ABOLISHER_TEXT)).toBe(true);
  });
});

describe("the turn's flash permission", () => {
  it('the applier flags the seat, the timing check reads it for that seat alone, and lands stay lands', () => {
    const s = applyMutations(twoSeatState(), [{ type: 'GRANT_FLASH_THIS_TURN', controller: 'player', sourceName: 'Borne Upon a Wind' }], 'player');
    expect(s.flashThisTurn).toEqual({ player: 'Borne Upon a Wind' });
    expect(s.logHistory.at(-1)).toBe('PLAYER may cast spells this turn as though they had flash ("Borne Upon a Wind").');
    const off = { ...s, activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'beginCombat' };
    expect(hasInstantTimingPermission(bear('player', 'x'), off, 'player')).toBe(true);
    expect(hasInstantTimingPermission(bear('ai', 'y'), off, 'ai')).toBe(false);
    expect(hasInstantTimingPermission(perm('player', 'f', 'Forest', 'Basic Land — Forest'), off, 'player')).toBe(false);
    expect(canCastNow(bear('player', 'x'), off, 'player')).toEqual({ ok: true, reason: null });
    expect(canCastNow(bear('ai', 'y'), { ...off, priorityPlayer: 'ai', activePlayer: 'player' }, 'ai')).toMatchObject({ ok: false });
  });
  it('Borne Upon a Wind resolves through the spell rung: the flag and the draw; the turn change clears the flag', () => {
    const s0 = human(twoSeatState({ playerLibrary: [bear('player', 'lib0')], playerHand: [], activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const s = resolve({ ...s0, stack: [spellItem(borne('player'), 'player')] }, spellItem(borne('player'), 'player'));
    expect(s.flashThisTurn).toEqual({ player: 'Borne Upon a Wind' });
    expect(s.playerHand.map(c => c.name)).toEqual(['Bear lib0']);
    const combat = { ...s, currentPhase: 'declareAttackers', stack: [] };
    expect(canCastNow(bear('player', 'x'), combat, 'player').ok).toBe(true);
    expect(canCastNow(bear('player', 'x'), { ...combat, flashThisTurn: {} }, 'player')).toMatchObject({ ok: false, reason: /main phase/ });
    const next = nextTurn({ ...s, currentPhase: 'end', stack: [], playerHand: [] });
    expect(next.flashThisTurn).toEqual({});
    expect(next.castLockThisTurn).toEqual([]);
  });
  it('Emergence Zone resolves through the ability rung with the land already sacrificed', () => {
    const land = zone('player');
    const s0 = twoSeatState({ playerGraveyard: [land], activePlayer: 'player', priorityPlayer: 'player' });
    const item = abilityItem(land, activatedOf(land), 'player');
    const s = resolve({ ...s0, stack: [item] }, item);
    expect(s.flashThisTurn).toEqual({ player: 'Emergence Zone' });
  });
  it("at four seats the grant is the granted seat's alone", () => {
    const s = applyMutations(fourSeatState(), [{ type: 'GRANT_FLASH_THIS_TURN', controller: 'ai2', sourceName: 'Borne Upon a Wind' }], 'ai2');
    const offTurn = { ...s, activePlayer: 'ai3', currentPhase: 'beginCombat' };
    expect(['player', 'ai', 'ai2', 'ai3'].map(seat => hasInstantTimingPermission(bear(seat, 'x'), offTurn, seat))).toEqual([false, false, true, false]);
  });
});

describe("Sigarda's Aid: Aura and Equipment spells", () => {
  it('admits an Equipment and an Aura, refuses a creature and a plain artifact, and a phased-out Aid grants nothing', () => {
    const s = twoSeatState({ playerBattlefield: [aid('player')], activePlayer: 'ai', currentPhase: 'main1' });
    expect(hasInstantTimingPermission(greaves('player'), s, 'player')).toBe(true);
    expect(hasInstantTimingPermission(rancor('player'), s, 'player')).toBe(true);
    expect(hasInstantTimingPermission(bear('player', 'x'), s, 'player')).toBe(false);
    expect(hasInstantTimingPermission(solRing('player'), s, 'player')).toBe(false);
    expect(hasInstantTimingPermission(greaves('ai'), s, 'ai')).toBe(false);
    const gone = { ...s, playerBattlefield: [aid('player', { phasedOut: true })] };
    expect(hasInstantTimingPermission(greaves('player'), gone, 'player')).toBe(false);
  });
});

describe('Silence and Ranger-Captain of Eos: the cast lock', () => {
  it("the applier records the lock; every other seat is refused with the reason, the locking seat is not; the turn change clears it", () => {
    const s = applyMutations(fourSeatState({ activePlayer: 'ai2', currentPhase: 'upkeep' }), [{ type: 'FORBID_OPPONENT_CASTS_THIS_TURN', controller: 'player', scope: 'spells', sourceName: 'Silence' }], 'player');
    expect(s.castLockThisTurn).toEqual([{ seat: 'player', scope: 'spells', source: 'Silence' }]);
    expect(s.logHistory.at(-1)).toBe("PLAYER's opponents can't cast spells this turn (\"Silence\").");
    expect(printedCastTimingProblem(bear('ai2', 'x'), s, 'ai2')).toBe("PLAYER's Silence: you can't cast spells this turn.");
    expect(printedCastTimingProblem(bolt('ai'), s, 'ai')).toMatch(/Silence: you can't cast spells this turn/);
    expect(printedCastTimingProblem(bolt('ai3'), s, 'ai3')).toMatch(/Silence/);
    expect(printedCastTimingProblem(bolt('player'), s, 'player')).toBeNull();
    expect(canCastNow(bear('ai2', 'x'), { ...s, currentPhase: 'main1', priorityPlayer: 'ai2' }, 'ai2')).toMatchObject({ ok: false, reason: /Silence/ });
    expect(castForbiddenBySource(s, 'ai2', bear('ai2', 'x'))).toEqual({ name: 'Silence', controller: 'player', why: 'lock', scope: 'spells' });
    const next = nextTurn({ ...s, currentPhase: 'end' });
    expect(next.castLockThisTurn).toEqual([]);
    expect(printedCastTimingProblem(bolt('ai3'), next, 'ai3')).toBeNull();
  });
  it("Ranger-Captain's noncreature lock lets a creature spell through and stops an instant", () => {
    const s = applyMutations(twoSeatState({ activePlayer: 'ai', currentPhase: 'main1' }), [{ type: 'FORBID_OPPONENT_CASTS_THIS_TURN', controller: 'player', scope: 'noncreature', sourceName: 'Ranger-Captain of Eos' }], 'player');
    expect(s.castLockThisTurn).toEqual([{ seat: 'player', scope: 'noncreature', source: 'Ranger-Captain of Eos' }]);
    expect(printedCastTimingProblem(bear('ai', 'x'), s, 'ai')).toBeNull();
    expect(printedCastTimingProblem(bolt('ai'), s, 'ai')).toBe("PLAYER's Ranger-Captain of Eos: you can't cast noncreature spells this turn.");
    expect(printedCastTimingProblem(solRing('ai'), s, 'ai')).toMatch(/noncreature spells this turn/);
  });
  it("Silence resolves through the spell rung in the opponent's upkeep and the AI validator refuses the AI's cast", () => {
    const s0 = human(twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'upkeep', aiHand: [bear('ai', 'x')], aiBattlefield: [] }), 'player');
    const s = resolve({ ...s0, stack: [spellItem(silence('player'), 'player')] }, spellItem(silence('player'), 'player'));
    expect(s.castLockThisTurn).toEqual([{ seat: 'player', scope: 'spells', source: 'Silence' }]);
    const main = { ...s, currentPhase: 'main1', priorityPlayer: 'ai', stack: [] };
    expect(validateAiAction(main, { type: 'CAST_SPELL', cardId: 'ai_x' })).toMatchObject({ ok: false, reason: /Silence: you can't cast spells this turn/ });
    expect(validateAiAction({ ...main, castLockThisTurn: [] }, { type: 'CAST_SPELL', cardId: 'ai_x' }).ok).toBe(true);
  });
  it("Ranger-Captain's sacrifice ability resolves through the ability rung", () => {
    const captain = ranger('player');
    const s0 = twoSeatState({ playerGraveyard: [captain], activePlayer: 'ai', priorityPlayer: 'player' });
    const item = abilityItem(captain, activatedOf(captain), 'player');
    const s = resolve({ ...s0, stack: [item] }, item);
    expect(s.castLockThisTurn).toEqual([{ seat: 'player', scope: 'noncreature', source: 'Ranger-Captain of Eos' }]);
  });
  it('the mirror swaps the flag, the shield and the lock records with the seats', () => {
    const s = twoSeatState({ flashThisTurn: { player: 'Borne Upon a Wind' }, nextSpellUncounterable: { ai: 'Mistrise Village' }, castLockThisTurn: [{ seat: 'player', scope: 'spells', source: 'Silence' }] });
    const m = mirrorState(s);
    expect(m.flashThisTurn).toEqual({ ai: 'Borne Upon a Wind' });
    expect(m.nextSpellUncounterable).toEqual({ player: 'Mistrise Village' });
    expect(m.castLockThisTurn).toEqual([{ seat: 'ai', scope: 'spells', source: 'Silence' }]);
  });
});

describe("Grand Abolisher: the ability half", () => {
  const board = (over = {}) => fourSeatState({ ai2Battlefield: [abolisher('ai2')], playerBattlefield: [sorcerer('player'), drawLand('player')], activePlayer: 'ai2', priorityPlayer: 'player', currentPhase: 'main1', ...over });

  it("refuses an opponent's creature ability on its controller's turn, with the reason, and allows a land's", () => {
    const s = board();
    const tap = activatedOf(sorcerer('player'));
    expect(validateCosts(tap, sorcerer('player'), s, 'player')).toEqual({ ok: false, reason: "AI2's Grand Abolisher: you can't activate abilities of artifacts, creatures, or enchantments during AI2's turn." });
    expect(activationForbiddenBySource(s, 'player', sorcerer('player'))).toEqual({ name: 'Grand Abolisher', controller: 'ai2' });
    const draw = activatedOf(drawLand('player'));
    expect(validateCosts(draw, drawLand('player'), { ...s, playerManaPool: { W: 0, U: 0, B: 3, R: 0, G: 0, C: 0 } }, 'player').ok).toBe(true);
    expect(activationForbiddenBySource(s, 'player', drawLand('player'))).toBeNull();
  });
  it("allows the controller's own abilities, everyone's on any other turn, and forbids nothing when the Abolisher is phased out", () => {
    const own = board({ ai2Battlefield: [abolisher('ai2'), sorcerer('ai2', 'own')] });
    expect(validateCosts(activatedOf(sorcerer('ai2', 'own')), sorcerer('ai2', 'own'), own, 'ai2').ok).toBe(true);
    const otherTurn = board({ activePlayer: 'ai3' });
    expect(validateCosts(activatedOf(sorcerer('player')), sorcerer('player'), otherTurn, 'player').ok).toBe(true);
    const phased = board({ ai2Battlefield: [abolisher('ai2', { phasedOut: true })] });
    expect(validateCosts(activatedOf(sorcerer('player')), sorcerer('player'), phased, 'player').ok).toBe(true);
    expect(printedCastTimingProblem(bear('player', 'x'), board(), 'player')).toBe("AI2's Grand Abolisher: you can't cast spells during AI2's turn.");
  });
});

describe('Drannith Magistrate: casts from anywhere but the hand', () => {
  const board = (over = {}) => fourSeatState({
    aiBattlefield: [drannith('ai')],
    playerCommandZone: { commander: commander('player'), taxCount: 0, inZone: true },
    ai2CommandZone: { commander: commander('ai2'), taxCount: 0, inZone: true },
    aiCommandZone: { commander: commander('ai'), taxCount: 0, inZone: true },
    playerHand: [bear('player', 'inhand')], playerGraveyard: [bear('player', 'ingrave')], ai3Exile: [bear('player', 'inexile')],
    activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over
  });

  it('castZoneOf reads the hand, the command zone, any graveyard, any exile, and nowhere', () => {
    const s = board();
    expect(castZoneOf(s, 'player', bear('player', 'inhand'))).toBe('hand');
    expect(castZoneOf(s, 'player', commander('player'))).toBe('command');
    expect(castZoneOf(s, 'player', bear('player', 'ingrave'))).toBe('graveyard');
    expect(castZoneOf(s, 'player', bear('player', 'inexile'))).toBe('exile');
    expect(castZoneOf(s, 'player', bear('player', 'nowhere'))).toBeNull();
    expect(castZoneOf(s, 'ai2', commander('player'))).toBeNull();
  });
  it("refuses an opponent's commander from the command zone (any turn, every opponent) and a graveyard cast; a hand cast, the controller's own commander and an unknown zone pass", () => {
    const s = board();
    const reason = "AI's Drannith Magistrate: you can't cast spells from anywhere other than your hand.";
    expect(printedCastTimingProblem(commander('player'), s, 'player')).toBe(reason);
    expect(printedCastTimingProblem(commander('player'), s, 'player', 'command')).toBe(reason);
    expect(canCastNow(commander('player'), s, 'player')).toEqual({ ok: false, reason });
    expect(printedCastTimingProblem(commander('ai2'), { ...s, activePlayer: 'ai3' }, 'ai2')).toBe(reason);
    expect(printedCastTimingProblem(bear('player', 'ingrave'), s, 'player')).toBe(reason);
    expect(printedCastTimingProblem(bear('player', 'inhand'), s, 'player')).toBeNull();
    expect(printedCastTimingProblem(bear('player', 'inhand'), s, 'player', 'hand')).toBeNull();
    expect(printedCastTimingProblem(commander('ai'), s, 'ai')).toBeNull();
    expect(printedCastTimingProblem(bear('player', 'nowhere'), s, 'player')).toBeNull();
    expect(castForbiddenBySource(s, 'player', commander('player'))).toEqual({ name: 'Drannith Magistrate', controller: 'ai', why: 'zone' });
    expect(castForbiddenBySource(s, 'player')).toBeNull();
    const phased = board({ aiBattlefield: [drannith('ai', { phasedOut: true })] });
    expect(printedCastTimingProblem(commander('player'), phased, 'player')).toBeNull();
  });
  it("the AI validator refuses the AI's commander under the human's Drannith and allows its hand cast", () => {
    const s = human(twoSeatState({ playerBattlefield: [drannith('player')], aiCommandZone: { commander: commander('ai'), taxCount: 0, inZone: true },
      aiHand: [bear('ai', 'inhand')], activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), 'player');
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_cmd' })).toMatchObject({ ok: false, reason: /Drannith Magistrate: you can't cast spells from anywhere other than your hand/ });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_inhand' }).ok).toBe(true);
  });
});
