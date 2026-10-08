// EDHREC cluster 412 — offers made to an opponent: Charismatic Conqueror's
// "they may tap that permanent. If they don't, you create a 1/1 white Vampire
// creature token with lifelink." (an engine seat taps; the human may decline),
// and Kazuul, Tyrant of the Cliffs' Ogre unless the attacking creature's
// controller pays {3} — only when Kazuul's controller is the one attacked.
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-offers-412.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_of_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const tokens = (s, seat, name) => (s[seat + 'Battlefield'] || []).filter(c => c.isToken && c.name === name);
const live = (s, seat, c) => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);

describe('offers to opponents (EDHREC cluster 412)', () => {
  it.each(ENGINE)("%s: an engine seat taps its creature for Charismatic Conqueror rather than give a Vampire", who => {
    const foe = engineFoe(who), conqueror = card('Charismatic Conqueror', who), bears = card('Grizzly Bears', foe);
    const s = table(who, { [who + 'Battlefield']: [conqueror], [foe + 'Hand']: [bears] });
    const done = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }], foe, { forceStackTriggers: true }));
    expect(live(done, foe, bears)?.tapped).toBe(true);
    expect(tokens(done, who, 'Vampire Token')).toHaveLength(0);
    // Its own permanents and a tapped entry are not offered.
    const giant = card('Hill Giant', who);
    const mine = drain(applyMutations({ ...s, [who + 'Hand']: [giant] }, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'battlefield' }], who, { forceStackTriggers: true }));
    expect(tokens(mine, who, 'Vampire Token')).toHaveLength(0);
    const ring = card('Sol Ring', foe);
    const tapped = drain(applyMutations({ ...s, [foe + 'Hand']: [ring] }, [{ type: 'MOVE_CARD', cardId: ring.instanceId, to: 'battlefield', tapped: true }], foe, { forceStackTriggers: true }));
    expect(tapped.stack).toHaveLength(0);
  });

  it.each(ENGINE)('%s: the human may decline, and Charismatic Conqueror makes its controller a 1/1 lifelink Vampire', who => {
    const conqueror = card('Charismatic Conqueror', who), bears = card('Grizzly Bears', 'player');
    const s = table(who, { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, [who + 'Battlefield']: [conqueror], playerHand: [bears] });
    const asked = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }], 'player', { forceStackTriggers: true }));
    const req = asked.pendingResolutionChoice;
    expect(req?.labels).toEqual(['Tap "Grizzly Bears"', expect.stringMatching(/^Decline/)]);
    const done = drain(answerResolutionChoice(asked, 1));
    expect(live(done, 'player', bears)?.tapped).toBe(false);
    const [vampire] = tokens(done, who, 'Vampire Token');
    expect([Number(vampire?.power), Number(vampire?.toughness)]).toEqual([1, 1]);
  });

  it.each(ENGINE)('%s: Kazuul makes an Ogre unless the attacking creature\'s controller pays {3}', who => {
    const foe = engineFoe(who), kazuul = card('Kazuul, Tyrant of the Cliffs', who), giant = card('Hill Giant', foe, { attacking: true, tapped: true });
    const s = table(foe, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [kazuul], [foe + 'Battlefield']: [giant] });
    const attack = state => emitEvent(state, { type: 'attack', controller: foe, subject: giant, defender: who, payload: { defender: who } }, {}).state;
    const declined = drain(attack(s));
    const [ogre] = tokens(declined, who, 'Ogre Token');
    expect([Number(ogre?.power), Number(ogre?.toughness)]).toEqual([3, 3]);
    const paid = drain(attack({ ...s, [foe + 'ManaPool']: pool({ C: 3 }) }));
    expect(tokens(paid, who, 'Ogre Token')).toHaveLength(0);
    expect(paid[foe + 'ManaPool'].C).toBe(0);
    // Another player attacked: Kazuul's controller is not the defending player.
    const elsewhere = drain(emitEvent(s, { type: 'attack', controller: foe, subject: giant, defender: 'player', payload: { defender: 'player' } }, {}).state);
    expect(tokens(elsewhere, who, 'Ogre Token')).toHaveLength(0);
  });
});
