// EDHREC cluster 421 — upkeep payoffs behind a condition: Twilight Prophet's
// reveal and drain while its controller has the city's blessing, and Defense
// of the Heart's sacrifice and two-creature search once an opponent controls
// three or more creatures. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-upkeeps-421.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_up_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }), ...over });
const upkeep = (s, who) => drain(emitEvent(s, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const foesOf = who => SEATS.filter(s => s !== who);

describe('upkeep payoffs (EDHREC cluster 421)', () => {
  it.each(ENGINE)('%s: Twilight Prophet reveals Hill Giant into the hand, each opponent loses 4 and its controller gains 4, with the city\'s blessing only', who => {
    const prophet = card('Twilight Prophet', who);
    const s = table(who, { [who + 'Battlefield']: [prophet], [who + 'Library']: [card('Hill Giant', who), ...of('Island', who, 3)] });
    const blessed = upkeep({ ...s, cityBlessing: { [who]: true } }, who);
    expect([blessed[who + 'Hand'].map(c => c.name), blessed[who + 'Life'], ...foesOf(who).map(f => blessed[f + 'Life'])]).toEqual([['Hill Giant'], 44, 36, 36, 36]);
    const plain = upkeep(s, who);
    expect([plain[who + 'Hand'].length, plain[who + 'Life'], ...foesOf(who).map(f => plain[f + 'Life'])]).toEqual([0, 40, 40, 40, 40]);
    // Ten permanents with Ascend give the blessing as the upkeep begins.
    const ten = upkeep(table(who, { [who + 'Battlefield']: [prophet, ...of('Island', who, 9)], [who + 'Library']: [card('Grizzly Bears', who)] }), who);
    expect([ten[who + 'Hand'].map(c => c.name), ten[who + 'Life']]).toEqual([['Grizzly Bears'], 42]);
  });

  it.each(ENGINE)('%s: Defense of the Heart sacrifices itself and puts two creatures onto the battlefield when an opponent controls three creatures', who => {
    const foe = engineFoe(who), defense = card('Defense of the Heart', who);
    const library = () => [card('Serra Angel', who), card('Island', who), card('Hill Giant', who), card('Llanowar Elves', who)];
    const s = table(who, { [who + 'Battlefield']: [defense], [who + 'Library']: library(), [foe + 'Battlefield']: of('Grizzly Bears', foe, 3) });
    const done = upkeep(s, who);
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Defense of the Heart']);
    expect(done[who + 'Battlefield'].map(c => c.name).sort()).toEqual(['Hill Giant', 'Serra Angel']);
    expect(done[who + 'Library']).toHaveLength(2);
    // Two creatures are not enough: nothing happens.
    const quiet = upkeep(table(who, { [who + 'Battlefield']: [defense], [who + 'Library']: library(), [foe + 'Battlefield']: of('Grizzly Bears', foe, 2) }), who);
    expect([quiet[who + 'Battlefield'].map(c => c.name), quiet[who + 'Library'].length]).toEqual([['Defense of the Heart'], 4]);
  });
});
