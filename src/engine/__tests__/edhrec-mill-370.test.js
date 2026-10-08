import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mill-370.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { canRestorePendingRequests } from '../../services/captureEligibility';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ml_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const names = zone => zone.map(c => c.name);
const tokens = (s, who, subtype) => s[who + 'Battlefield'].filter(c => c.isToken && new RegExp(`\\b${subtype}\\b`).test(c.typeLine || c.name || ''));
const mill = (s, who, n) => drain(applyMutations(s, [{ type: 'MILL', controller: who, amount: n }], who, { forceStackTriggers: true }));
const deck = (who, list) => list.map(n => card(n, who));

describe('mill payoffs (EDHREC cluster 370)', () => {
  it.each(ENGINE)('%s: Hedge Shredder puts the lands milled from its controller\'s library onto the battlefield tapped', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Hedge Shredder', who)], [who + 'Library']: deck(who, ['Forest', 'Grizzly Bears', 'Island', 'Hill Giant']) });
    const milled = mill(s, who, 3);
    const lands = milled[who + 'Battlefield'].filter(c => ['Forest', 'Island'].includes(c.name));
    expect(lands.map(c => c.name).sort()).toEqual(['Forest', 'Island']);
    expect(lands.every(c => c.tapped)).toBe(true);
    expect(names(milled[who + 'Graveyard'])).toEqual(['Grizzly Bears']);
    // An opponent's milled land is not its controller's, and a discarded land is not from a library.
    const [foe] = foesOf(who);
    const theirs = mill({ ...s, [foe + 'Library']: deck(foe, ['Forest']) }, foe, 1);
    expect(names(theirs[foe + 'Graveyard'])).toEqual(['Forest']);
    const forest = card('Forest', who), discarded = drain(applyMutations({ ...s, [who + 'Hand']: [forest] }, [{ type: 'MOVE_CARD', cardId: forest.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(names(discarded[who + 'Graveyard'])).toEqual(['Forest']);
  });

  it.each(ENGINE)('%s: Colossal Grave-Reaver puts one of the milled creature cards onto the battlefield, the biggest', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Colossal Grave-Reaver', who)], [who + 'Library']: deck(who, ['Grizzly Bears', 'Hill Giant', 'Forest', 'Island']) });
    const milled = mill(s, who, 3);
    expect(milled[who + 'Battlefield'].some(c => c.name === 'Hill Giant')).toBe(true);
    expect(names(milled[who + 'Graveyard']).sort()).toEqual(['Forest', 'Grizzly Bears']);
  });

  it("the human's Colossal Grave-Reaver asks which milled creature card, and the answer puts that one onto the battlefield", () => {
    const s = human(board('player', { playerBattlefield: [card('Colossal Grave-Reaver', 'player')], playerLibrary: deck('player', ['Grizzly Bears', 'Hill Giant', 'Forest']) }), 'player');
    const asked = mill(s, 'player', 3), req = asked.pendingResolutionChoice;
    expect(req?.resumeKey).toBe('graveyardArrivalPick');
    expect(req.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(canRestorePendingRequests(asked)).toBe(true);
    const bears = req.cards.find(c => c.name === 'Grizzly Bears');
    const answered = drain(answerResolutionChoice(asked, [bears.instanceId]));
    expect(answered.playerBattlefield.some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(names(answered.playerGraveyard).sort()).toEqual(['Forest', 'Hill Giant']);
  });

  it.each(ENGINE)('%s: Sidisi makes one Zombie for a mill with creature cards in it, and none without', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Sidisi, Brood Tyrant', who)], [who + 'Library']: deck(who, ['Grizzly Bears', 'Hill Giant', 'Forest', 'Island', 'Island']) });
    const once = mill(s, who, 3);
    expect(tokens(once, who, 'Zombie')).toHaveLength(1);
    expect(tokens(mill(once, who, 2), who, 'Zombie')).toHaveLength(1);
    // A surveilled creature card is put there from the library too.
    const surveilled = drain(applyMutations(s, [{ type: 'LOOK_TOP', controller: who, mode: 'surveil', amount: 1 }], who, { forceStackTriggers: true }));
    expect(names(surveilled[who + 'Graveyard'])).toEqual(['Grizzly Bears']);
    expect(tokens(surveilled, who, 'Zombie')).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Glowing One gains 1 life for each nonland card any player mills', who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Glowing One', who)], [foe + 'Library']: deck(foe, ['Grizzly Bears', 'Forest', 'Hill Giant']) });
    expect(mill(s, foe, 3)[who + 'Life']).toBe(42);
  });

  it.each(ENGINE)('%s: Crawling Infestation makes an Insect once each turn for creature cards reaching its controller\'s graveyard on their turn', who => {
    const bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [card('Crawling Infestation', who), bears], [who + 'Library']: deck(who, ['Hill Giant', 'Grizzly Bears', 'Forest']) });
    // A creature that dies is put there from anywhere too.
    const died = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(tokens(died, who, 'Insect')).toHaveLength(1);
    expect(tokens(mill(died, who, 2), who, 'Insect')).toHaveLength(1);
    const [foe] = foesOf(who);
    expect(tokens(mill({ ...s, activePlayer: foe, priorityPlayer: foe }, who, 1), who, 'Insect')).toHaveLength(0);
  });
});
