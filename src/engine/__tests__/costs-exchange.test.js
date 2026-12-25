// The rest of a line: "… and untap it", and a sacrifice that is a part of the
// effect (CR 608.2c: the instructions are followed in the order written).
import { describe, it, expect } from 'vitest';
import { card, table, act, drain, names, RICH } from './costs.fixture';
import { human } from './deckd.fixture';

describe('a counter and an untap', () => {
  it('Gwenna untaps when its controller casts a creature with power 5 or greater, and not for a smaller one', () => {
    for (const [name, big] of [['Craw Wurm', true], ['Llanowar Elves', false]]) {
      const gwenna = card('Gwenna, Eyes of Gaea', 'ai', { tapped: true }), creature = card(name);
      const s = table('ai', { aiBattlefield: [gwenna], aiHand: [creature], aiManaPool: { ...RICH } });
      const n = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: creature.instanceId }));
      const after = n.aiBattlefield.find(c => c.instanceId === gwenna.instanceId);
      expect([after.tapped, after.counters?.['+1/+1'] || 0]).toEqual(big ? [false, 1] : [true, 0]);
    }
  });
});

describe("Lich-Knights' Conquest", () => {
  const table2 = (who, over = {}) => {
    const spell = card("Lich-Knights' Conquest", who);
    const s = table(who, { [who + 'Hand']: [spell], [who + 'ManaPool']: { ...RICH },
      [who + 'Battlefield']: [card('Ornithopter', who), card('Sol Ring', who), card('Llanowar Elves', who)],
      [who + 'Graveyard']: [card('Craw Wurm', who), card('Vampire Nighthawk', who), card('Forest', who)], ...over });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId });
    return who === 'player' ? human(cast, who) : cast;
  };
  it('asks a person what to sacrifice, then which creature cards come back', () => {
    const asked = [], n = drain(table2('player'), r => { asked.push([r.choiceLabel, names(r.cards).sort(), r.min, r.max]);
      return (asked.length === 1 ? r.cards.filter(c => c.name === 'Ornithopter') : r.cards.filter(c => c.name === 'Craw Wurm')).map(c => c.instanceId); });
    // The Elves are no artifact, enchantment or token; the Forest is no creature card. The Ornithopter given up is one.
    expect(asked[0]).toEqual(['sacrifice any number of artifacts, enchantments, and/or tokens', ['Ornithopter', 'Sol Ring'], 0, 2]);
    expect(asked[1]).toEqual(['return 1 creature card', ['Craw Wurm', 'Ornithopter', 'Vampire Nighthawk'], 1, 1]);
    expect(names(n.playerBattlefield).sort()).toEqual(['Craw Wurm', 'Llanowar Elves', 'Sol Ring']);
    expect(names(n.playerGraveyard).sort()).toEqual(['Forest', "Lich-Knights' Conquest", 'Ornithopter', 'Vampire Nighthawk']);
  });
  it('returns nothing to a person who sacrifices nothing', () => {
    const n = drain(table2('player'), () => []);
    expect(names(n.playerBattlefield)).toHaveLength(3);
    expect(names(n.playerGraveyard)).toContain('Craw Wurm');
  });
  it('a computer seat gives up its cheapest permanents for its best creature cards', () => {
    const n = drain(table2('ai2'));
    expect(names(n.ai2Battlefield).sort()).toEqual(['Craw Wurm', 'Llanowar Elves', 'Vampire Nighthawk']);
    // With no creature card to return it keeps everything.
    expect(names(drain(table2('ai2', { ai2Graveyard: [card('Forest', 'ai2')] })).ai2Battlefield)).toHaveLength(3);
  });
});
