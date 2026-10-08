import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-statics-372.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { wardCost } from '../targeting';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_st_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const has = (s, c, kw) => hasKeywordWithStatics(c, kw, computeStatics(s));
const stats = (s, who, c) => effectiveStats(s, s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId));

describe('conditional statics and defined power (EDHREC cluster 372)', () => {
  it.each(ENGINE)('%s: Svyelun is indestructible with two other Merfolk, a changeling among them', who => {
    const svyelun = card('Svyelun of Sea and Sky', who);
    const one = board(who, { [who + 'Battlefield']: [svyelun, card('Merfolk Looter', who), card('Grizzly Bears', who)] });
    expect(has(one, svyelun, 'indestructible')).toBe(false);
    const two = board(who, { [who + 'Battlefield']: [svyelun, card('Merfolk Looter', who), card('Changeling Outcast', who)] });
    expect(has(two, svyelun, 'indestructible')).toBe(true);
  });

  it.each(ENGINE)('%s: Agent Frank Horrigan is indestructible once it attacked this turn', who => {
    const agent = card('Agent Frank Horrigan', who);
    expect(has(board(who, { [who + 'Battlefield']: [agent] }), agent, 'indestructible')).toBe(false);
    const attacked = { ...agent, attacksThisTurn: 1 };
    expect(has(board(who, { [who + 'Battlefield']: [attacked] }), attacked, 'indestructible')).toBe(true);
  });

  it.each(ENGINE)('%s: Armored Scrapgorger gets +3/+0 with three oil counters', who => {
    const two = card('Armored Scrapgorger', who, { counters: { oil: 2 } }), three = card('Armored Scrapgorger', who, { counters: { oil: 3 } });
    const s = board(who, { [who + 'Battlefield']: [two, three] });
    expect(stats(s, who, two)).toMatchObject({ power: 0, toughness: 3 });
    expect(stats(s, who, three)).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)('%s: Lyse Hext has double strike after its controller\'s second noncreature spell this turn', who => {
    const lyse = card('Lyse Hext', who);
    const cast = n => board(who, { [who + 'Battlefield']: [lyse], spellsCastThisTurn: { [who]: { all: n, noncreature: n } } });
    expect(has(cast(1), lyse, 'double strike')).toBe(false);
    expect(has(cast(2), lyse, 'double strike')).toBe(true);
  });

  it.each(ENGINE)("%s: K-9 untapped gives its controller's other legendary creatures ward {1}", who => {
    const thalia = card('Thalia, Guardian of Thraben', who), bears = card('Grizzly Bears', who), k9 = card('K-9, Mark I', who);
    const s = board(who, { [who + 'Battlefield']: [k9, thalia, bears] }), map = computeStatics(s);
    expect(wardCost(thalia, map)).toBe(1);
    expect(wardCost(bears, map)).toBe(0);
    expect(wardCost(k9, map)).toBe(0);
    const tapped = board(who, { [who + 'Battlefield']: [{ ...k9, tapped: true }, thalia] });
    expect(wardCost(thalia, computeStatics(tapped))).toBe(0);
  });

  it.each(ENGINE)("%s: Lumbering Worldwagon's power is its controller's lands", who => {
    const wagon = card('Lumbering Worldwagon', who);
    const s = board(who, { [who + 'Battlefield']: [wagon, card('Forest', who), card('Island', who), card('Forest', who)] });
    expect(stats(s, who, wagon)).toMatchObject({ power: 3, toughness: 4 });
  });

  it.each(ENGINE)("%s: Toph's power is the +1/+1 counters on its controller's lands, not on creatures", who => {
    const toph = card('Toph, the Blind Bandit', who);
    const s = board(who, { [who + 'Battlefield']: [toph, card('Forest', who, { counters: { '+1/+1': 2 } }), card('Island', who, { counters: { '+1/+1': 1 } }), card('Grizzly Bears', who, { counters: { '+1/+1': 4 } })] });
    expect(stats(s, who, toph).power).toBe(3);
  });

  it.each(ENGINE)("%s: Abomination of Llanowar counts its controller's Elves and the Elf cards in their graveyard", who => {
    const abomination = card('Abomination of Llanowar', who);
    const s = board(who, { [who + 'Battlefield']: [abomination, card('Llanowar Elves', who), card('Grizzly Bears', who)], [who + 'Graveyard']: [card('Elvish Mystic', who), card('Grizzly Bears', who)] });
    expect(stats(s, who, abomination)).toMatchObject({ power: 3, toughness: 3 });
  });
});
