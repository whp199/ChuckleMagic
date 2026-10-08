import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-entries-375.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { canRestorePendingRequests } from '../../services/captureEligibility';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_en_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const names = zone => (zone || []).map(c => c.name).sort();
const tokens = (s, who, subtype) => s[who + 'Battlefield'].filter(c => c.isToken && new RegExp(`\\b${subtype}\\b`).test(c.typeLine || c.name || ''));
// The card enters from its owner's hand, and its entry trigger resolves.
const enter = (s, who, c) => drain(applyMutations({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), c] },
  [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
const lifeLost = (s, who) => foesOf(who).reduce((n, f) => n + (40 - s[f + 'Life']), 0);

describe('enter and leave triggers (EDHREC cluster 375)', () => {
  it.each(ENGINE)("%s: Whitemane Lion returns another creature its controller controls, or itself alone", who => {
    const bears = card('Grizzly Bears', who), lion = card('Whitemane Lion', who);
    const s = board(who, { [who + 'Battlefield']: [bears] });
    const done = enter(s, who, lion);
    expect(names(done[who + 'Hand'])).toEqual(['Grizzly Bears']);
    expect(done[who + 'Battlefield'].some(c => c.instanceId === lion.instanceId)).toBe(true);
    const alone = enter(board(who), who, card('Whitemane Lion', who));
    expect(names(alone[who + 'Hand'])).toEqual(['Whitemane Lion']);
  });

  it.each(ENGINE)('%s: Shrieking Drake returns a creature, never a land', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Forest', who, { tapped: true })] });
    const done = enter(s, who, card('Shrieking Drake', who));
    expect(names(done[who + 'Hand'])).toEqual(['Shrieking Drake']);
    expect(done[who + 'Battlefield'].some(c => c.name === 'Forest')).toBe(true);
  });

  it.each(ENGINE)('%s: Kor Skyfisher returns a permanent its controller controls, a tapped land first', who => {
    const forest = card('Forest', who, { tapped: true });
    const s = board(who, { [who + 'Battlefield']: [card('Sol Ring', who), forest] });
    const done = enter(s, who, card('Kor Skyfisher', who));
    expect(names(done[who + 'Hand'])).toEqual(['Forest']);
    expect(names(done[who + 'Battlefield'])).toEqual(['Kor Skyfisher', 'Sol Ring']);
  });

  it.each(ENGINE)('%s: Ethereal Investigator investigates once for each opponent', who => {
    expect(tokens(enter(board(who), who, card('Ethereal Investigator', who)), who, 'Clue')).toHaveLength(3);
  });

  it.each(ENGINE)('%s: Fanatic of Mogis deals each opponent its controller\'s devotion to red', who => {
    const done = enter(board(who, { [who + 'Battlefield']: [card('Hill Giant', who), card('Grizzly Bears', who)] }), who, card('Fanatic of Mogis', who));
    for (const f of foesOf(who)) expect(done[f + 'Life']).toBe(38);
  });

  it.each(ENGINE)('%s: Hare Apparent makes a Rabbit for each other Hare Apparent its controller controls', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Hare Apparent', who), card('Hare Apparent', who), card('Grizzly Bears', who)] });
    expect(tokens(enter(s, who, card('Hare Apparent', who)), who, 'Rabbit')).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Rapacious Guest leaving drains an opponent by its power as it last existed', who => {
    const guest = card('Rapacious Guest', who, { counters: { '+1/+1': 1 } });
    const s = board(who, { [who + 'Battlefield']: [guest] });
    const gone = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: guest.instanceId, to: 'hand' }], who, { forceStackTriggers: true }));
    expect(lifeLost(gone, who)).toBe(3);
    expect(foesOf(who).filter(f => gone[f + 'Life'] < 40)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Omnath, Locus of the Roil deals damage equal to the Elementals its controller controls', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Air Elemental', who), card('Fire Elemental', who), card('Grizzly Bears', who)] });
    expect(lifeLost(enter(s, who, card('Omnath, Locus of the Roil', who)), who)).toBe(3);
  });

  it("the human's Kor Skyfisher asks which permanent, the question survives a capture, and the answer returns it", () => {
    const ring = card('Sol Ring', 'player'), skyfisher = card('Kor Skyfisher', 'player');
    const s = human(board('player', { playerBattlefield: [ring, card('Forest', 'player')], playerHand: [skyfisher] }), 'player');
    const asked = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: skyfisher.instanceId, to: 'battlefield', controller: 'player' }], 'player', { forceStackTriggers: true }));
    expect(asked.pendingResolutionChoice?.resumeKey).toBe('returnControlledLand');
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Forest', 'Kor Skyfisher', 'Sol Ring']);
    expect(canRestorePendingRequests(asked)).toBe(true);
    const done = drain(answerResolutionChoice(asked, [ring.instanceId]));
    expect(names(done.playerHand)).toEqual(['Sol Ring']);
  });
});
