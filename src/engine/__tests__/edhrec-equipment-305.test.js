import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-equipment-305.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { computeStatics, effectiveStats, hasKeywordWithStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_eq_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
// The bear wearing `gear` (and the rest of `field`): its stats on that board.
const worn = (who, gearName, gearExtra = {}, field = [], bearExtra = {}, over = {}) => {
  const bear = card('Grizzly Bears', who, bearExtra), gear = card(gearName, who, { attachedTo: bear.instanceId, ...gearExtra });
  const s = board(who, { [who + 'Battlefield']: [bear, gear, ...field], ...over });
  return { s, bear, gear, stats: effectiveStats(s, bear), statics: computeStatics(s) };
};

describe('Equipment bonuses (EDHREC cluster 305)', () => {
  it.each(ENGINE)("%s: counted pumps: Excalibur II's charge counters, Chainsaw's rev counters, Luxior's counters on the creature", who => {
    expect(worn(who, 'Excalibur II', { counters: { charge: 3 } }).stats).toMatchObject({ power: 5, toughness: 5 });
    expect(worn(who, 'Excalibur II').stats).toMatchObject({ power: 2, toughness: 2 });
    expect(worn(who, 'Chainsaw', { counters: { rev: 2 } }).stats).toMatchObject({ power: 4, toughness: 2 });
    expect(worn(who, "Luxior, Giada's Gift", {}, [], { counters: { '+1/+1': 1, shield: 1 } }).stats).toMatchObject({ power: 5, toughness: 5 });
  });

  it.each(ENGINE)("%s: board counts: Staff of Titania's Forests, Machinist's Arsenal's artifacts and Artificer type, Stoneforge Masterwork's kin, Sword of the Squeak's 1/1s", who => {
    const foe = foeOf(who);
    const forests = [card('Forest', who), card('Forest', who), card('Forest', foe)];
    expect(worn(who, 'Staff of Titania', {}, forests.slice(0, 2), {}, { [foe + 'Battlefield']: forests.slice(2) }).stats).toMatchObject({ power: 4, toughness: 4 });
    const arsenal = worn(who, "Machinist's Arsenal", {}, [card('Sol Ring', who)]);
    expect(arsenal.stats).toMatchObject({ power: 6, toughness: 6 });
    expect(effectiveTypeLine(arsenal.bear, arsenal.statics)).toMatch(/Artificer/);
    expect(worn(who, 'Stoneforge Masterwork', {}, [card('Grizzly Bears', who), card('Hill Giant', who), card('Llanowar Elves', who)]).stats).toMatchObject({ power: 3, toughness: 3 });
    expect(worn(who, 'Sword of the Squeak', {}, [card('Llanowar Elves', who), card('Elvish Mystic', who), card('Hill Giant', who)]).stats).toMatchObject({ power: 4, toughness: 4 });
  });

  it.each(ENGINE)("%s: conditions: Bilbo's Ring on its controller's turn, Merry while equipped; Prowler's Helm admits only Walls", who => {
    const foe = foeOf(who);
    const own = worn(who, "Bilbo's Ring");
    expect(hasKeywordWithStatics(own.bear, 'hexproof', own.statics)).toBe(true);
    const off = worn(who, "Bilbo's Ring", {}, [], {}, { activePlayer: foe });
    expect(hasKeywordWithStatics(off.bear, 'hexproof', off.statics)).toBe(false);
    const merry = card('Merry, Esquire of Rohan', who), helm = card("Prowler's Helm", who, { attachedTo: merry.instanceId });
    const m = board(who, { [who + 'Battlefield']: [merry, helm] });
    expect(hasKeywordWithStatics(merry, 'first strike', computeStatics(m))).toBe(true);
    expect(hasKeywordWithStatics(merry, 'first strike', computeStatics(board(who, { [who + 'Battlefield']: [merry] })))).toBe(false);
    const wall = card('Wall of Omens', foe), bears = card('Grizzly Bears', foe);
    const b = board(who, { [who + 'Battlefield']: [merry, helm], [foe + 'Battlefield']: [wall, bears] }), statics = computeStatics(b);
    expect(blockPairError(merry, bears, statics)).toMatch(/Walls/);
    expect(blockPairError(merry, wall, statics)).toBeNull();
  });
});
