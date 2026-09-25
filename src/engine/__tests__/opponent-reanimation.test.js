// The Beamtown Bullies — "Target opponent whose turn it is puts target
// nonlegendary creature card from your graveyard onto the battlefield under
// their control. It gains haste. Goad it. At the beginning of the next end
// step, exile it." One rung-only atom (engine/opponentReanimationShape.js),
// resolved by engine/opponentReanimation.js. The generic reanimation entry
// used to claim the sentence and return the card under its OWNER's control
// with every rider dropped.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/opponent-reanimation.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, decisionServedActivated } from '../abilities';
import { matchEffect } from '../effects';
import { graveyardTargetSpec, zoneTargetCandidates } from '../zoneTargets';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { hasKeyword } from '../../services/rules';
import { goadersOf } from '../goad';
import { stampPlayerProtection } from '../playerProtection';

const ctx = { forceStackTriggers: true };
const BULLIES = 'The Beamtown Bullies', REAPER = 'Ebonblade Reaper', NEGATOR = 'Phyrexian Negator', TEYSA = 'Teysa Karlov', REANIMATE = 'Reanimate';
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}`,
  owner: side, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...extra });
const abilityOf = c => compileAbilities(c).find(a => a.kind === 'activated');
const setup = (side, active, over = {}) => fourSeatState({ activePlayer: active, priorityPlayer: side, currentPhase: 'main1',
  [`${side}Battlefield`]: [card(BULLIES, side)],
  [`${side}Graveyard`]: [card(REAPER, side), card(NEGATOR, side), card(TEYSA, side), card(REANIMATE, side)],
  ...over });
const act = (state, side, action) => fromView(applyAiAction(viewFor(state, side), swapAction(action, side, 'ai'), ctx).state, side);
const activate = (state, side, targetName = REAPER) => {
  const source = state[`${side}Battlefield`].find(c => c.name === BULLIES);
  const target = state[`${side}Graveyard`].find(c => c.name === targetName);
  return act(state, side, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: abilityOf(source).id, targetCardId: target?.instanceId || null });
};
const resolveTop = state => { const r = resolveScriptedItem(state, state.stack.at(-1), ctx); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };
const endStep = (s, side) => emitEvent({ ...s, currentPhase: 'end', activePlayer: side }, { type: 'endStep', controller: side }, ctx).state;
const opponentOf = side => SEATS[(SEATS.indexOf(side) + 1) % SEATS.length];

describe('the ability compiles as one atom, and the reanimation entry leaves it alone', () => {
  it('reads the whole sentence group, with the player target as the activation window', () => {
    const ability = abilityOf(card(BULLIES, 'player'));
    expect(ability.effects).toEqual([expect.objectContaining({ kind: 'opponentReanimate', nonlegendary: true, haste: true, goad: true, departure: 'exile' })]);
    expect(ability.activationCondition).toEqual({ kind: 'activeOpponentTarget' });
    expect(ability.confidence).toBe('parsed');
    expect(decisionServedActivated(ability)).toBe(true);
    const wrapper = { instanceId: 'w', name: `${BULLIES} Ability`, isAbility: true, originalCard: card(BULLIES, 'player'), ability, rulesText: ability.raw };
    expect(matchEffect(wrapper)?.id).toBeUndefined();
    // Reanimate itself still resolves through the entry.
    expect(matchEffect(card(REANIMATE, 'player'))?.id).toBe('reanimate');
  });
  it('targets a nonlegendary creature card in the activator\'s own graveyard, followed as that object', () => {
    const s = setup('player', 'ai2', { ai2Graveyard: [card(REAPER, 'ai2')] });
    const spec = graveyardTargetSpec(abilityOf(card(BULLIES, 'player')));
    expect(spec).toMatchObject({ zone: 'graveyard', ownSideOnly: true, graveyardIdentity: true, hint: 'nonlegendary creature card in your graveyard' });
    expect(zoneTargetCandidates(s, spec, 'player').map(c => c.name)).toEqual([REAPER, NEGATOR]);
  });
});

describe('the activation window is an opponent\'s turn', () => {
  it.each(SEATS)('%s: refused on its own turn, allowed on an opponent\'s, refused when that opponent cannot be targeted', side => {
    const other = opponentOf(side);
    const source = card(BULLIES, side), ability = abilityOf(source);
    const own = validateCosts(ability, source, setup(side, side), side);
    expect(own.ok).toBe(false);
    expect(own.reason).toMatch(/opponent whose turn it is/);
    expect(validateCosts(ability, source, setup(side, other), side).ok).toBe(true);
    const shielded = stampPlayerProtection(setup(side, other), other, { hexproof: true });
    expect(validateCosts(ability, source, shielded, side).ok).toBe(false);
    // The engine seats' validator refuses the same activation: nothing is paid.
    const refused = activate(setup(side, side), side);
    expect(refused.stack).toEqual([]);
    expect(refused[`${side}Battlefield`][0].tapped).toBe(false);
  });
});

describe('the opponent whose turn it is takes the card', () => {
  it.each(SEATS)('%s activates on the next seat\'s turn: hasty, goaded by the activator, exiled at the end step', side => {
    const other = opponentOf(side);
    const pending = activate(setup(side, other), side);
    expect(pending.stack).toHaveLength(1);
    expect(pending[`${side}Battlefield`][0].tapped).toBe(true);
    expect(pending.stack[0].targetCardId).toBe(`${side}_Ebonblade_Reaper`);
    expect(typeof pending.stack[0].targetGraveyardObjectId).toBe('string');
    const done = resolveTop(pending);
    const reaper = done[`${other}Battlefield`].find(c => c.name === REAPER);
    expect(reaper).toBeTruthy();
    expect(reaper.owner).toBe(side);
    expect(done[`${side}Battlefield`].map(c => c.name)).toEqual([BULLIES]);
    expect(done[`${side}Graveyard`].map(c => c.name)).toEqual([NEGATOR, TEYSA, REANIMATE]);
    expect(reaper.putHaste).toBe(true);
    expect(hasKeyword(reaper, 'haste')).toBe(true);
    expect(goadersOf(done, reaper)).toEqual([side]);
    expect(done.delayedDepartures).toEqual([expect.objectContaining({ controller: other, cardId: reaper.instanceId, putId: reaper.putId, action: 'exile', sourceName: BULLIES, after: null })]);
    expect(done.logHistory.some(l => l.includes(`puts "${REAPER}" from`) && l.includes('onto the battlefield under their control'))).toBe(true);
    // The next end step is this turn's: the exile is its controller's delayed trigger.
    const stacked = endStep(done, other);
    expect(stacked.stack).toHaveLength(1);
    const gone = resolveTop(stacked);
    expect(gone[`${other}Battlefield`].some(c => c.name === REAPER)).toBe(false);
    expect(gone[`${side}Exile`].map(c => c.name)).toEqual([REAPER]);
    expect(gone.delayedDepartures).toEqual([]);
  });
  it('a legendary creature card is not a legal target, and the validator refuses it', () => {
    const refused = activate(setup('player', 'ai'), 'player', TEYSA);
    expect(refused.stack).toEqual([]);
    expect(refused.playerGraveyard.some(c => c.name === TEYSA)).toBe(true);
  });
});

describe('both targets are re-checked as it resolves', () => {
  it('the card left the graveyard: nothing happens', () => {
    let s = activate(setup('player', 'ai'), 'player');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'player_Ebonblade_Reaper', to: 'exile' }], 'player', ctx);
    const done = resolveTop(s);
    expect(done.aiBattlefield).toEqual([]);
    expect(done.stack).toEqual([]);
    expect(done.logHistory.some(l => /\[Fizzle\] "The Beamtown Bullies" no longer has its targeted creature card/.test(l))).toBe(true);
  });
  it('the card left and came back: a new object, nothing happens', () => {
    let s = activate(setup('player', 'ai'), 'player');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'player_Ebonblade_Reaper', to: 'hand' }], 'player', ctx);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'player_Ebonblade_Reaper', to: 'graveyard' }], 'player', ctx);
    const done = resolveTop(s);
    expect(done.aiBattlefield).toEqual([]);
    expect(done.playerGraveyard.some(c => c.name === REAPER)).toBe(true);
  });
  it('the opponent can no longer be targeted: the card stays', () => {
    let s = activate(setup('player', 'ai'), 'player');
    s = stampPlayerProtection(s, 'ai', { hexproof: true });
    const done = resolveTop(s);
    expect(done.aiBattlefield).toEqual([]);
    expect(done.playerGraveyard.some(c => c.name === REAPER)).toBe(true);
    expect(done.logHistory.some(l => /the opponent whose turn it is can no longer be targeted/.test(l))).toBe(true);
  });
});

// Illusionist's Bracers — "Whenever an ability of equipped creature is
// activated, if it isn't a mana ability, copy that ability. You may choose new
// targets for the copy." Battlemage's Bracers' paid copy, for free and not
// optional: only the copy's targets are asked.
describe('Illusionist\'s Bracers copies the ability', () => {
  const BRACERS = "Illusionist's Bracers", BATTLEMAGE = "Battlemage's Bracers";
  const equipped = (side, active, bracers = BRACERS) => {
    const s = setup(side, active);
    s[`${side}Battlefield`] = [...s[`${side}Battlefield`], card(bracers, side, { attachedTo: `${side}_The_Beamtown_Bullies` })];
    return s;
  };
  it('compiles as the free, mandatory form of Battlemage\'s Bracers\' copy', () => {
    const free = compileAbilities(card(BRACERS, 'player')).find(a => a.kind === 'triggered');
    expect(free.effects).toEqual([{ kind: 'equippedAbilityCopy', cost: null, mandatory: true }]);
    const paid = compileAbilities(card(BATTLEMAGE, 'player')).find(a => a.kind === 'triggered');
    expect(paid.effects).toEqual([{ kind: 'equippedAbilityCopy', cost: '{1}' }]);
  });
  it.each(SEATS)('%s: the copy takes another card, so the opponent gets two creatures', side => {
    const other = opponentOf(side);
    const pending = activate(equipped(side, other), side);
    expect(pending.stack.map(i => i.card.name)).toEqual([`${BULLIES} Ability`, `${BRACERS} Trigger`]);
    expect(pending.logHistory.some(l => l === `[Trigger] "${BRACERS}" copies "${BULLIES} Ability".`)).toBe(true);
    const copied = resolveTop(pending);
    expect(copied.stack).toHaveLength(2);
    const copy = copied.stack.at(-1);
    expect(copy.isCopy).toBe(true);
    expect(copy.targetCardId).toBe(`${side}_Phyrexian_Negator`);
    expect(typeof copy.targetGraveyardObjectId).toBe('string');
    const both = resolveTop(resolveTop(copied));
    expect(both[`${other}Battlefield`].map(c => c.name).sort()).toEqual([REAPER, NEGATOR].sort());
    expect(both[`${other}Battlefield`].every(c => c.putHaste && goadersOf(both, c)[0] === side)).toBe(true);
    expect(both.delayedDepartures).toHaveLength(2);
  });
  it('a human is asked only for the copy\'s target, never whether to copy', () => {
    const s = equipped('player', 'ai');
    s.seats.player.kind = 'human';
    const pending = activate(s, 'player');
    const r = resolveScriptedItem(pending, pending.stack.at(-1), ctx);
    expect(r.handled).toBe(true);
    const ask = r.state.pendingResolutionChoice;
    expect(ask.labels).toEqual(['Keep all original targets', 'Keep target 1: Ebonblade Reaper', 'Target Phyrexian Negator (PLAYER)']);
  });
});
