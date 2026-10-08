// EDHREC cluster 420 — repeated processes: Ad Nauseam's reveal into the hand
// for life, repeated by choice; Grist, the Hunger Tide's +1, again for each
// Insect card milled; and Sphinx's Tutelage's mill, again while the two cards
// milled are nonland and share a colour. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-repeats-420.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_rp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const live = (s, seat, c) => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);

describe('repeated processes (EDHREC cluster 420)', () => {
  it.each(ENGINE)('%s: an engine seat\'s Ad Nauseam takes ten cards at 40 life, and stops at 14 life from 18', who => {
    const cast = life => { const ad = card('Ad Nauseam', who);
      return act(table(who, { [who + 'Life']: life, [who + 'Hand']: [ad], [who + 'Library']: of('Grizzly Bears', who, 12), [who + 'ManaPool']: pool({ B: 2, C: 3 }) }), who,
        { type: 'CAST_SPELL', cardId: ad.instanceId }); };
    const deep = cast(40);
    expect([deep[who + 'Hand'].length, deep[who + 'Life'], deep[who + 'Library'].length, deep.stack.length]).toEqual([10, 20, 2, 0]);
    expect(deep[who + 'Graveyard'].map(c => c.name)).toEqual(['Ad Nauseam']);
    const shallow = cast(18);
    expect([shallow[who + 'Hand'].length, shallow[who + 'Life']]).toEqual([2, 14]);
    // A land costs no life; an empty library ends the process.
    const ad = card('Ad Nauseam', who);
    const lands = act(table(who, { [who + 'Hand']: [ad], [who + 'Library']: [card('Island', who), card('Sol Ring', who)], [who + 'ManaPool']: pool({ B: 2, C: 3 }) }), who,
      { type: 'CAST_SPELL', cardId: ad.instanceId });
    expect([lands[who + 'Hand'].map(c => c.name).sort(), lands[who + 'Life']]).toEqual([['Island', 'Sol Ring'], 39]);
  });

  it('the human repeats Ad Nauseam once, then stops: two cards, the life for both', () => {
    const ad = card('Ad Nauseam', 'player');
    const s = table('player', { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, playerLibrary: [card('Grizzly Bears', 'player'), card('Sol Ring', 'player'), card('Island', 'player')],
      stack: [{ instanceId: 'stack_ad', controller: 'player', card: ad }] });
    const asked = drain(s);
    expect([asked.pendingResolutionChoice?.labels, asked.playerHand.map(c => c.name), asked.playerLife]).toEqual([['Repeat', 'Stop'], ['Grizzly Bears'], 38]);
    const again = drain(answerResolutionChoice(asked, 0));
    expect([again.pendingResolutionChoice?.labels, again.playerHand.length, again.playerLife]).toEqual([['Repeat', 'Stop'], 2, 37]);
    const done = drain(answerResolutionChoice(again, 1));
    expect([done.pendingResolutionChoice ?? null, done.playerHand.length, done.playerLife, done.stack.length]).toEqual([null, 2, 37, 0]);
    expect(done.playerGraveyard.map(c => c.name)).toEqual(['Ad Nauseam']);
  });

  it.each(ENGINE)('%s: Grist\'s +1 makes an Insect for each Insect card milled and one more, with a loyalty counter for each Insect', who => {
    const plus = (top) => { const grist = card('Grist, the Hunger Tide', who, { counters: { loyalty: 3 } });
      const ability = compileAbilities(grist).filter(a => a.kind === 'loyalty')[0];
      const done = act(table(who, { [who + 'Battlefield']: [grist], [who + 'Library']: [...top, ...of('Island', who, 3)] }), who,
        { type: 'ACTIVATE_ABILITY', cardId: grist.instanceId, abilityId: ability.id });
      return [done[who + 'Battlefield'].filter(c => c.isToken && /Insect/.test(c.typeLine)).length, done[who + 'Graveyard'].length, live(done, who, grist)?.counters?.loyalty]; };
    expect(plus([card('Nantuko Husk', who), card('Ant Queen', who)])).toEqual([3, 3, 6]);
    expect(plus([card('Grizzly Bears', who)])).toEqual([1, 1, 4]);
  });

  it.each(ENGINE)('%s: Sphinx\'s Tutelage mills two more while the two milled share a colour', who => {
    const foes = SEATS.filter(seat => seat !== who), tutelage = card("Sphinx's Tutelage", who);
    const draw = names => drain(applyMutations(table(who, { [who + 'Battlefield']: [tutelage], [who + 'Library']: of('Island', who, 3),
      ...Object.fromEntries(foes.map(foe => [foe + 'Library', names.map(n => card(n, foe))])) }), [{ type: 'DRAW_CARDS', controller: who, amount: 1 }], who));
    const milled = s => foes.flatMap(foe => s[foe + 'Graveyard'].map(c => c.name));
    expect(milled(draw(['Lightning Bolt', 'Shock', 'Counterspell', 'Grizzly Bears', 'Island', 'Island']))).toEqual(['Lightning Bolt', 'Shock', 'Counterspell', 'Grizzly Bears']);
    expect(milled(draw(['Lightning Bolt', 'Island', 'Shock', 'Shock']))).toEqual(['Lightning Bolt', 'Island']);
  });
});
