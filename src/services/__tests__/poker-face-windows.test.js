// 0.51.0 — fix pass 2 (the AI poker face): the two pure decisions behind
// two leaks the final review found.
//
//   publicResponseWindow — the window the pass line and the "considering"
//     pause key on (Tabletop's `passLineDue`), read from PUBLIC facts. On the
//     seat's own declare blockers step `aiHasResponseWindow` opens only when
//     its hidden hand holds a ninjutsu it could activate, so the line and
//     the pause appeared exactly when it had one and declined it. The public
//     window opens on an unblocked attacker of its own, whatever the hand.
//   queueResumeWaits — the parked queue's wake-up waits while a decision
//     holds the table (a response being asked, the thinking flag up, a
//     poker-face pause in flight): a resume fired into a pause cleared the
//     pausing seat's thinking flag, and the loop auto-passed it — and every
//     AI window after it — while the pause still held the responding flag.
//
// The wiring is pinned in components/__tests__/ai-poker-face-source.test.js;
// the live overlap by scripts/drive-poker-face.mjs (leg Q). Every oracle
// string is real Scryfall text (fixtures/edhrec-ninjutsu.json).

import { describe, it, expect } from 'vitest';
import fixture from '../../engine/__tests__/fixtures/edhrec-ninjutsu.json';
import { fourSeatState, basic } from '../../engine/__tests__/deckd.fixture';
import { aiHasResponseWindow, publicResponseWindow, queueResumeWaits } from '../tableSeats';
import { canRespond } from '../../engine/priority';
import { publiclyCouldAct } from '../aiTurnSkip';
import { viewFor } from '../../engine/mirror';

let seq = 0;
const card = (name, owner = 'ai', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const islands = (owner, n) => Array.from({ length: n }, () => basic(owner, `isl${++seq}`, 'Island', 'U'));
const attacker = (name, owner, defender, over = {}) => card(name, owner, { attacking: true, attackingPlayer: defender, tapped: true, blockedBy: [], ...over });
// ai's declare blockers step, blocks made, its Grizzly Bears attacking ai2.
const blocksDone = (over = {}) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareBlockers',
  attackersDeclared: true, blocksDeclared: true, blockTriggersFired: true, blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });

describe('publicResponseWindow — the window as the table sees it', () => {
  it('its own declare blockers step with an unblocked attacker: open WHATEVER its hand holds', () => {
    const withNinja = blocksDone({ aiHand: [card('Ninja of the Deep Hours')], aiBattlefield: [attacker('Grizzly Bears', 'ai', 'ai2'), ...islands('ai', 2)] });
    const withBears = blocksDone({ aiHand: [card('Grizzly Bears')], aiBattlefield: [attacker('Grizzly Bears', 'ai', 'ai2'), ...islands('ai', 2)] });
    // the hidden half still decides whether the model is ASKED…
    expect(aiHasResponseWindow(withNinja) && canRespond(withNinja, 'ai')).toBe(true);
    expect(aiHasResponseWindow(withBears)).toBe(false);
    // …and the public half — what the line and the pause key on — is the same for both
    expect(publicResponseWindow(withNinja)).toBe(true);
    expect(publicResponseWindow(withBears)).toBe(true);
    expect(publiclyCouldAct(withBears, 'ai')).toBe(publiclyCouldAct(withNinja, 'ai'));
  });
  it('closed with every attacker blocked, before blocks are made, or in another step', () => {
    const blocked = blocksDone({ aiHand: [card('Ninja of the Deep Hours')], aiBattlefield: [attacker('Grizzly Bears', 'ai', 'ai2', { blockedBy: ['ai2_x'] }), ...islands('ai', 2)] });
    expect(publicResponseWindow(blocked)).toBe(false);
    const open = blocksDone({ aiHand: [card('Grizzly Bears')], aiBattlefield: [attacker('Grizzly Bears', 'ai', 'ai2')] });
    expect(publicResponseWindow({ ...open, blocksDeclared: false })).toBe(false);
    expect(publicResponseWindow({ ...open, currentPhase: 'combatDamage' })).toBe(false);
    expect(publicResponseWindow({ ...open, currentPhase: 'main2' })).toBe(false);
    expect(publicResponseWindow(blocksDone({ aiBattlefield: [attacker('Grizzly Bears', 'ai', 'ai2', { phasedOut: true })] }))).toBe(false);
  });
  it('anywhere else it IS aiHasResponseWindow: another seat\'s turn, or anything on the stack', () => {
    // attacked by ai2's Bears, from ai's view
    const attacked = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true,
      ai2Battlefield: [attacker('Grizzly Bears', 'ai2', 'ai')] });
    expect(publicResponseWindow(attacked)).toBe(aiHasResponseWindow(attacked));
    expect(publicResponseWindow(attacked)).toBe(true);
    const notAttacked = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true,
      ai2Battlefield: [attacker('Grizzly Bears', 'ai2', 'ai3')] });
    expect(publicResponseWindow(notAttacked)).toBe(false);
    const endStep = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai', currentPhase: 'end' });
    expect(publicResponseWindow(endStep)).toBe(true);
    const ownStack = blocksDone({ aiBattlefield: [attacker('Grizzly Bears', 'ai', 'ai2')], stack: [{ instanceId: 's1', controller: 'ai', card: card('Grizzly Bears') }] });
    expect(publicResponseWindow(ownStack)).toBe(false);
    const theirStack = { ...ownStack, stack: [{ instanceId: 's1', controller: 'ai2', card: card('Grizzly Bears', 'ai2') }] };
    expect(publicResponseWindow(theirStack)).toBe(true);
  });
  it('read on a pod seat\'s VIEW, as the table reads it', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'declareBlockers', blocksDeclared: true,
      ai3Hand: [card('Grizzly Bears', 'ai3')], ai3Battlefield: [attacker('Grizzly Bears', 'ai3', 'ai')] });
    expect(publicResponseWindow(viewFor(s, 'ai3'))).toBe(true);
    expect(aiHasResponseWindow(viewFor(s, 'ai3'))).toBe(false);
  });
});

describe('queueResumeWaits — the wake-up never fires into a decision', () => {
  it('waits while a response is asked, the thinking flag is up, or a pause is in flight', () => {
    expect(queueResumeWaits({})).toBe(false);
    expect(queueResumeWaits()).toBe(false);
    expect(queueResumeWaits({ responding: { seat: 'ai2' } })).toBe(true);
    expect(queueResumeWaits({ thinking: true })).toBe(true);
    expect(queueResumeWaits({ pauses: 1 })).toBe(true);
    expect(queueResumeWaits({ responding: false, thinking: false, pauses: 0 })).toBe(false);
  });
});
