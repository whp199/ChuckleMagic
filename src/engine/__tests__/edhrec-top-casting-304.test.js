import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-top-casting-304.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { canCastFromTop } from '../libraryCasting';
import { libraryCastingOf } from '../libraryCastingShape';
import { canPlayLandsFromTop } from '../../services/triggers';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
// Can `who` cast `top` off the top of their library with `sources` out?
const castable = (who, sources, top, over = {}) => {
  const s = board(who, { [who + 'Battlefield']: sources, ...over });
  return canCastFromTop({ ...s, [who + 'Library']: [top, ...s[who + 'Library']] }, top, who);
};

describe('the reads (EDHREC cluster 304)', () => {
  it('reads each permission', () => {
    const line = name => card(name, 'ai').rulesText.split('\n').find(l => /top of your library/i.test(l) && /you may (?:cast|play)/i.test(l));
    expect(libraryCastingOf(line('Sigarda, Font of Blessings'))).toEqual({ subtypes: ['angel', 'human'] });
    expect(libraryCastingOf(line("Mm'menon, the Right Hand"))).toEqual({ cardType: 'artifact' });
    expect(libraryCastingOf(line('Thundermane Dragon'))).toEqual({ creature: true, minPower: 4, haste: true });
    expect(libraryCastingOf(line("Glarb, Calamity's Augur"))).toEqual({ any: true, minMv: 4 });
    expect(libraryCastingOf(line('Assemble the Players'))).toEqual({ creature: true, maxPower: 2, oncePerTurn: true });
    expect(libraryCastingOf(line("Fortune Teller's Talent"))).toEqual({ any: true, ifCastThisTurn: true });
  });
});

describe('casting from the top (EDHREC cluster 304)', () => {
  it.each(ENGINE)('%s: the typed permissions admit their own spells only', who => {
    expect(castable(who, [card('Conspicuous Snoop', who)], card('Goblin Guide', who))).toBe(true);
    expect(castable(who, [card('Conspicuous Snoop', who)], card('Grizzly Bears', who))).toBe(false);
    expect(castable(who, [card('Sigarda, Font of Blessings', who)], card('Serra Angel', who))).toBe(true);
    expect(castable(who, [card('Korlessa, Scale Singer', who)], card('Shivan Dragon', who))).toBe(true);
    expect(castable(who, [card('Korlessa, Scale Singer', who)], card('Hill Giant', who))).toBe(false);
    expect(castable(who, [card("Mm'menon, the Right Hand", who)], card('Sol Ring', who))).toBe(true);
    expect(castable(who, [card("Mm'menon, the Right Hand", who)], card('Lightning Bolt', who))).toBe(false);
    expect(castable(who, [card('Thundermane Dragon', who)], card('Shivan Dragon', who))).toBe(true);
    expect(castable(who, [card('Thundermane Dragon', who)], card('Grizzly Bears', who))).toBe(false);
    expect(castable(who, [card("Glarb, Calamity's Augur", who)], card('Hill Giant', who))).toBe(true);
    expect(castable(who, [card("Glarb, Calamity's Augur", who)], card('Grizzly Bears', who))).toBe(false);
    expect(canPlayLandsFromTop([card("Glarb, Calamity's Augur", who)], card('Forest', who))).toBe(true);
    const chip = card('The Reality Chip', who);
    expect(castable(who, [chip], card('Lightning Bolt', who))).toBe(false);
    expect(castable(who, [chip, card('Grizzly Bears', who)].map(c => c.name === 'The Reality Chip' ? { ...c, attachedTo: 'x' } : c), card('Lightning Bolt', who))).toBe(true);
  });

  it.each(ENGINE)("%s: Fortune Teller's Talent at level 2 plays cards from the top once a spell was cast this turn", who => {
    const talent = level => card("Fortune Teller's Talent", who, { classLevel: level });
    const cast = { spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } };
    expect(castable(who, [talent(2)], card('Hill Giant', who))).toBe(false);
    expect(castable(who, [talent(2)], card('Hill Giant', who), cast)).toBe(true);
    expect(castable(who, [talent(1)], card('Hill Giant', who), cast)).toBe(false);
    const s = board(who, cast);
    expect(canPlayLandsFromTop([talent(2)], card('Forest', who), { state: s, controller: who })).toBe(true);
    expect(canPlayLandsFromTop([talent(2)], card('Forest', who), { state: board(who), controller: who })).toBe(false);
    expect(canPlayLandsFromTop([talent(2)], card('Forest', who))).toBe(false);
  });

  it.each(ENGINE)("%s: Thundermane Dragon's creature cast from the top has haste; Assemble the Players allows one a turn", who => {
    const shivan = card('Shivan Dragon', who);
    const s0 = board(who, { [who + 'Battlefield']: [card('Thundermane Dragon', who)], [who + 'ManaPool']: pool({ R: 2, C: 4 }) });
    const s = drain(act({ ...s0, [who + 'Library']: [shivan, ...s0[who + 'Library']] }, who, { type: 'CAST_SPELL', cardId: shivan.instanceId }));
    const entered = s[who + 'Battlefield'].find(c => c.instanceId === shivan.instanceId);
    expect(entered).toBeTruthy();
    expect(entered.haste || /haste/i.test(JSON.stringify(entered.tempGrants || []))).toBeTruthy();
    const elves = card('Llanowar Elves', who), bears = card('Grizzly Bears', who), assemble = card('Assemble the Players', who);
    const a0 = board(who, { [who + 'Battlefield']: [assemble], [who + 'ManaPool']: pool({ G: 3, C: 2 }) });
    const a1 = drain(act({ ...a0, [who + 'Library']: [elves, bears, ...a0[who + 'Library']] }, who, { type: 'CAST_SPELL', cardId: elves.instanceId }));
    expect(a1[who + 'Battlefield'].some(c => c.instanceId === elves.instanceId)).toBe(true);
    expect(a1[who + 'Library'][0].instanceId).toBe(bears.instanceId);
    expect(canCastFromTop(a1, bears, who)).toBe(false);
  });
});
