// Play report 2026-10-27 — CR 509.1: nothing goes on the stack while a block
// declaration is owed (engine/declarationWindow.js). Reported live: a pod
// opponent attacked the human with Chatterfang, the human cast Swords to
// Plowshares in declare blockers BEFORE declaring blocks, and the table
// hung — the priority loop waits on exactly that window, so the spell could
// never resolve, and the stack panel hid Confirm Blocks.
//
// Oracle text is real Scryfall text.

import { describe, it, expect } from 'vitest';
import facedown from './fixtures/edhrec-facedown-209.json';
import foretold from './fixtures/edhrec-foretell-212.json';
import { fourSeatState, twoSeatState, human, perm, basic, SEATS } from './deckd.fixture';
import { canCastNow } from '../../services/rules';
import { printedCastTimingProblem } from '../castingTiming';
import { validateCosts } from '../abilityCosts';
import { compileAbilities } from '../abilities';
import { canRespond } from '../priority';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { faceDownObject, isFaceDownObject } from '../faceDown';
import { turnFaceUp, turnFaceUpError } from '../faceDownAction';
import { foretellActionError } from '../foretell';
import { shouldStop, DEFAULT_STOPS } from '../stops';
import { cardMenuModel } from '../../components/cardMenuModel';
import { combatDeclarationProblem, blocksOwedBy, DECLARE_BLOCKS_FIRST_RULE } from '../declarationWindow';

const swords = (seat) => perm(seat, 'stp', 'Swords to Plowshares', 'Instant',
  { manaCost: '{W}', cmc: 1, rulesText: 'Exile target creature. Its controller gains life equal to its power.' });
const chatterfang = (over = {}) => perm('ai3', 'cf', 'Chatterfang, Squirrel General', 'Legendary Creature — Squirrel Warrior', {
  manaCost: '{2}{G}', cmc: 3, power: '3', toughness: '3', keywords: ['Landwalk', 'Forestwalk'],
  rulesText: "Forestwalk (This creature can't be blocked as long as defending player controls a Forest.)\nIf one or more tokens would be created under your control, those tokens plus that many 1/1 green Squirrel creature tokens are created instead.\n{B}, Sacrifice X Squirrels: Target creature gets +X/-X until end of turn.",
  attacking: true, attackingPlayer: 'player', tapped: true, ...over
});
const pyromancer = (seat) => perm(seat, 'pyro', 'Prodigal Pyromancer', 'Creature — Human Wizard',
  { manaCost: '{2}{R}', cmc: 3, power: '1', toughness: '1', rulesText: '{T}: This creature deals 1 damage to any target.' });
const elves = (seat) => perm(seat, 'elves', 'Llanowar Elves', 'Creature — Elf Druid',
  { manaCost: '{G}', cmc: 1, power: '1', toughness: '1', rulesText: '{T}: Add {G}.' });
const plains = (seat, id = 'plains') => basic(seat, id, 'Plains', 'W');
let seq = 0;
const real = (name, owner) => ({ ...facedown.cards.find(c => c.name === name), instanceId: `${owner}_dw_${++seq}`, owner, summoningSickness: false });

// The capture: ai3 attacks the human with Chatterfang; the human's blocks are
// owed, so the loop holds priority on ai3 and waits.
const pending = (over = {}) => human(fourSeatState({
  activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'declareBlockers', attackersDeclared: true,
  ai3Battlefield: [chatterfang()],
  playerHand: [swords('player')], playerBattlefield: [plains('player'), pyromancer('player'), elves('player')],
  ai2Hand: [swords('ai2')], ai2Battlefield: [plains('ai2')],
  ...over
}), 'player');
const blocked = (s) => ({ ...s, blocksDeclared: true, blocksDeclaredBy: { player: true } });

describe('CR 509.1 — nothing goes on the stack while blocks are owed', () => {
  it('refuses the defender\'s Swords with what to do instead, and allows it once blocks are confirmed', () => {
    const s = pending();
    expect(blocksOwedBy(s)).toBe('player');
    expect(canCastNow(swords('player'), s, 'player')).toEqual({ ok: false, reason: DECLARE_BLOCKS_FIRST_RULE });
    expect(DECLARE_BLOCKS_FIRST_RULE).toMatch(/Confirm Blocks/);
    expect(canCastNow(swords('player'), blocked(s), 'player').ok).toBe(true);
  });

  it.each(['ai', 'ai2', 'ai3'])('refuses %s too, naming the seat still declaring', seat => {
    expect(printedCastTimingProblem(swords(seat), pending(), seat)).toMatch(/PLAYER has not declared blockers/);
  });

  it('refuses a nonmana activation, never a mana ability', () => {
    const s = pending();
    const [, pyro, elf] = s.playerBattlefield;
    const ping = compileAbilities(pyro).find(a => a.kind === 'activated');
    expect(ping).toBeTruthy();
    expect(validateCosts(ping, pyro, s, 'player')).toEqual({ ok: false, reason: DECLARE_BLOCKS_FIRST_RULE });
    expect(validateCosts(ping, pyro, blocked(s), 'player').ok).toBe(true);
    // CR 509.1d–f — a block's costs are paid with mana abilities.
    const mana = compileAbilities(elf).find(a => a.kind === 'mana');
    expect(mana).toBeTruthy();
    expect(combatDeclarationProblem(s, 'player', mana)).toBeNull();
    expect(validateCosts(mana, elf, s, 'player').ok).toBe(true);
  });

  it('is not a response window for anybody, the active seat included', () => {
    expect(canRespond({ ...pending(), priorityPlayer: 'player' }, 'player')).toBe(false);
    expect(canRespond({ ...blocked(pending()), priorityPlayer: 'player' }, 'player')).toBe(true);
    // ai3 holds priority on paper while the loop waits; it has none.
    const armed = pending({ ai3Hand: [swords('ai3')], ai3Battlefield: [chatterfang(), plains('ai3')] });
    expect(canRespond(viewFor(armed, 'ai3'), 'ai')).toBe(false);
    expect(canRespond(viewFor(blocked(armed), 'ai3'), 'ai')).toBe(true);
  });

  it('an AI seat\'s late CAST_SPELL lands nowhere', () => {
    const s = pending({ ai2ManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 } });
    const next = fromView(applyAiAction(viewFor(s, 'ai2'), swapAction({ type: 'CAST_SPELL', cardId: 'ai2_stp', targetCardId: 'ai3_cf' }, 'ai2', 'ai')).state, 'ai2');
    expect(next.stack).toEqual([]);
    expect(next.ai2Hand.map(c => c.name)).toEqual(['Swords to Plowshares']);
  });

  // Found in review: the special actions asked "does it hold priority?", and
  // the active seat does, on paper, while the loop waits.
  it('the active seat cannot turn a face-down permanent face up and stack its trigger', () => {
    const angel = faceDownObject(real('Exalted Angel', 'ai3'), 'morph');
    const s = pending({ ai3Battlefield: [chatterfang(), angel, real('Secret Plans', 'ai3')],
      ai3ManaPool: { W: 2, U: 0, B: 0, R: 0, G: 0, C: 2 }, ai3Library: [real('Island', 'ai3')] });
    expect(turnFaceUpError(s, angel, 'ai3')).toMatch(/PLAYER has not declared blockers/);
    expect(turnFaceUp(s, angel.instanceId, 'ai3').ok).toBe(false);
    const next = fromView(applyAiAction(viewFor(s, 'ai3'), swapAction({ type: 'TURN_FACE_UP', cardId: angel.instanceId }, 'ai3', 'ai')).state, 'ai3');
    expect(next.stack).toEqual([]);
    expect(isFaceDownObject(next.ai3Battlefield.find(c => c.instanceId === angel.instanceId))).toBe(true);
    // After the blocks the special action is the active seat's again.
    expect(turnFaceUpError(blocked(s), angel, 'ai3')).toBeNull();
    // sandbox keeps the special action, as it keeps casts and activations: nothing closes the window there
    expect(turnFaceUpError(s, angel, 'ai3', { sandbox: true })).toBeNull();
  });

  it('nor foretell a card', () => {
    const doom = { ...foretold.cards.find(c => c.name === 'Doomskar'), instanceId: 'ai3_doom', owner: 'ai3' };
    const s = pending({ ai3Hand: [doom], ai3ManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } });
    expect(foretellActionError(s, doom, 'ai3')).toMatch(/PLAYER has not declared blockers/);
    expect(foretellActionError(blocked(s), doom, 'ai3')).toBeNull();
    expect(foretellActionError(s, doom, 'ai3', { sandbox: true })).toBeNull();
  });

  it('the card menu shows the refusal on the Cast item', () => {
    const model = cardMenuModel({ ...pending(), priorityPlayer: 'player' }, { card: swords('player'), zone: 'hand' });
    expect(model.sections.flatMap(x => x.items).find(i => i.key === 'cast').reason).toBe(DECLARE_BLOCKS_FIRST_RULE);
  });

  it('two seats: the same window', () => {
    const s = twoSeatState({ currentPhase: 'declareBlockers', attackersDeclared: true,
      aiBattlefield: [perm('ai', 'bear', 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2', attacking: true, tapped: true })],
      playerHand: [swords('player')], playerBattlefield: [plains('player')] });
    expect(canCastNow(swords('player'), s, 'player').reason).toBe(DECLARE_BLOCKS_FIRST_RULE);
    expect(canCastNow(swords('player'), { ...s, blocksDeclared: true, blocksDeclaredBy: { player: true } }, 'player').ok).toBe(true);
  });

  it('no attacker left, or another step, no window', () => {
    expect(combatDeclarationProblem(pending({ ai3Battlefield: [] }), 'player')).toBeNull();
    for (const step of ['beginCombat', 'combatDamage', 'endCombat', 'main2'])
      expect(combatDeclarationProblem(pending({ currentPhase: step }), 'player')).toBeNull();
  });
});

describe('the declare attackers step is not this gate\'s', () => {
  it('an AI attacker that declares nothing never stamps attackersDeclared, so the step is left alone', () => {
    const s = pending({ currentPhase: 'declareAttackers', attackersDeclared: false, ai3Battlefield: [chatterfang({ attacking: false, attackingPlayer: undefined, tapped: false })] });
    for (const seat of SEATS) expect(combatDeclarationProblem(s, seat)).toBeNull();
  });
});

describe('…and the window the refusal promises exists at the default stops', () => {
  it('the attacked human holding Swords stops after Confirm Blocks; an un-attacked one does not', () => {
    const after = { ...blocked(pending()), priorityPlayer: 'player' };
    expect(DEFAULT_STOPS.opponentSteps.declareBlockers).toBe(false);
    expect(shouldStop(after, 'player', DEFAULT_STOPS))
      .toEqual({ stop: true, reason: 'AI3 attacks you with "Chatterfang, Squirrel General" — the last window before combat damage' });
    const elsewhere = { ...after, ai3Battlefield: [chatterfang({ attackingPlayer: 'ai' })], blocksDeclaredBy: { ai: true } };
    expect(shouldStop(elsewhere, 'player', DEFAULT_STOPS).stop).toBe(false);
    // Nothing to respond with: no stop, whatever is attacking.
    expect(shouldStop({ ...after, playerHand: [], playerBattlefield: [plains('player')] }, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'nothing to respond with' });
  });
});
