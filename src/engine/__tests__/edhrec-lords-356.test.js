import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-lords-356.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { computeStatics, effectiveStats, wideLordOf, staticClauseServed } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_lord_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const board = (who, fields) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(Object.entries(fields).map(([seat, cards]) => [seat + 'Battlefield', cards])) });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const pt = (s, c) => { const { power, toughness } = effectiveStats(s, c); return [power, toughness]; };

describe('the reads (EDHREC cluster 356)', () => {
  it('reads each wide lord and serves its line', () => {
    expect(wideLordOf('Other Ninja and Rogue creatures you control get +1/+1.')).toMatchObject({ other: true, scope: 'own', types: ['Ninja', 'Rogue'], p: 1, t: 1 });
    expect(wideLordOf('Other creatures you control with flying get +1/+1.')).toMatchObject({ other: true, scope: 'own', keyword: 'flying' });
    expect(wideLordOf('Creatures you control with flying get +1/+1.')).toMatchObject({ other: false, keyword: 'flying' });
    expect(wideLordOf('Creatures you control that are Zombies and/or tokens get +1/+1 and have flying.')).toMatchObject({ types: ['Zombie'], tokens: true, tail: 'flying' });
    expect(wideLordOf('Other Elf creatures get +1/+1 and have forestwalk.')).toMatchObject({ other: true, scope: 'all', types: ['Elf'], tail: 'forestwalk' });
    expect(wideLordOf('Other Goblins get +1/+1 and have mountainwalk.')).toMatchObject({ scope: 'all', types: ['Goblin'] });
    expect(wideLordOf('Other Merfolk get +1/+1 and have islandwalk.')).toMatchObject({ scope: 'all', types: ['Merfolk'] });
    expect(wideLordOf('Other Zombie creatures get +1/+1.')).toMatchObject({ scope: 'all', types: ['Zombie'] });
    expect(wideLordOf('Other Elves you control get +1/+1.')).toBeNull();
    for (const [name, line] of [['Silver-Fur Master', 2], ['Empyrean Eagle', 1], ['Favorable Winds', 0], ['Elvish Champion', 0], ['Goblin King', 0],
      ['Lord of Atlantis', 0], ['Lord of the Undead', 0], ['On Wings of Gold', 0]]) {
      const c = card(name, 'ai');
      expect(staticClauseServed(c, c.rulesText.split('\n')[line]), name).toBe(true);
    }
  });
});

describe('the lords (EDHREC cluster 356)', () => {
  it.each(ENGINE)("%s: Silver-Fur Master pumps its other Ninjas and Rogues, and nobody else's", who => {
    const foe = foeOf(who), master = card('Silver-Fur Master', who), ninja = card('Ninja of the Deep Hours', who), outcast = card('Changeling Outcast', who), bears = card('Grizzly Bears', who), theirs = card('Ninja of the Deep Hours', foe);
    const s = board(who, { [who]: [master, ninja, outcast, bears], [foe]: [theirs] });
    expect(pt(s, ninja)).toEqual([3, 3]);
    expect(pt(s, outcast)).toEqual([2, 2]);
    expect(pt(s, master)).toEqual([2, 2]);
    expect(pt(s, bears)).toEqual([2, 2]);
    expect(pt(s, theirs)).toEqual([2, 2]);
  });

  it.each(ENGINE)("%s: Empyrean Eagle and Favorable Winds pump their controller's flyers", who => {
    const foe = foeOf(who), eagle = card('Empyrean Eagle', who), angel = card('Serra Angel', who), bears = card('Grizzly Bears', who), theirs = card('Serra Angel', foe);
    const s = board(who, { [who]: [eagle, angel, bears, card('Favorable Winds', who)], [foe]: [theirs] });
    expect(pt(s, angel)).toEqual([6, 6]);
    expect(pt(s, eagle)).toEqual([3, 4]);
    expect(pt(s, bears)).toEqual([2, 2]);
    expect(pt(s, theirs)).toEqual([4, 4]);
  });

  it.each(ENGINE)("%s: Elvish Champion, Goblin King, Lord of Atlantis and Lord of the Undead pump every player's creatures of their type, with landwalk", who => {
    const foe = foeOf(who), elf = card('Llanowar Elves', who), theirElf = card('Llanowar Elves', foe), goblin = card('Goblin Guide', foe), merfolk = card('Merfolk Looter', foe), zombie = card('Walking Corpse', foe);
    const champion = card('Elvish Champion', who);
    const s = board(who, { [who]: [champion, card('Goblin King', who), card('Lord of Atlantis', who), card('Lord of the Undead', who), elf], [foe]: [theirElf, goblin, merfolk, zombie] });
    const map = computeStatics(s);
    expect(pt(s, elf)).toEqual([2, 2]);
    expect(pt(s, theirElf)).toEqual([2, 2]);
    expect(pt(s, champion)).toEqual([2, 2]);
    expect(pt(s, goblin)).toEqual([3, 3]);
    expect(pt(s, merfolk)).toEqual([2, 2]);
    expect(pt(s, zombie)).toEqual([3, 3]);
    expect(hasKeywordWithStatics(theirElf, 'forestwalk', map)).toBe(true);
    expect(hasKeywordWithStatics(goblin, 'mountainwalk', map)).toBe(true);
    expect(hasKeywordWithStatics(merfolk, 'islandwalk', map)).toBe(true);
    expect(blockPairError(theirElf, card('Grizzly Bears', who), map, { defendingField: [card('Forest', who)] })).toMatch(/Forest|forest/);
  });

  it.each(ENGINE)("%s: a changeling is every creature type to a lord — Elvish Archdruid's and Silver-Fur Master's", who => {
    const outcast = card('Changeling Outcast', who);
    const s = board(who, { [who]: [card('Elvish Archdruid', who), card('Silver-Fur Master', who), outcast] });
    expect(pt(s, outcast)).toEqual([3, 3]);
    const t = board(who, { [who]: [card('Elvish Archdruid', who), card('Grizzly Bears', who)] });
    expect(pt(t, t[who + 'Battlefield'][1])).toEqual([2, 2]);
  });

  it.each(ENGINE)("%s: On Wings of Gold gives its controller's Zombies and tokens +1/+1 and flying", who => {
    const foe = foeOf(who), zombie = card('Walking Corpse', who), token = card('Grizzly Bears', who, { isToken: true }), bears = card('Grizzly Bears', who), theirs = card('Walking Corpse', foe);
    const s = board(who, { [who]: [card('On Wings of Gold', who), zombie, token, bears], [foe]: [theirs] });
    const map = computeStatics(s);
    expect(pt(s, zombie)).toEqual([3, 3]);
    expect(pt(s, token)).toEqual([3, 3]);
    expect(hasKeywordWithStatics(token, 'flying', map)).toBe(true);
    expect(pt(s, bears)).toEqual([2, 2]);
    expect(pt(s, theirs)).toEqual([2, 2]);
  });
});
