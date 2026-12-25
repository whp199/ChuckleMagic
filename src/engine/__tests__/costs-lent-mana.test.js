// Mana from an ability another permanent lends, and mana whose colour is chosen
// as something resolves. CR 605.1a / 605.3a: a lent "{T}, Sacrifice this
// artifact: Add …" is a mana ability of the permanent that has it.
import { describe, it, expect } from 'vitest';
import { card, table, act, activate, abilityWith, drain, manaOf, RICH } from './costs.fixture';
import { human } from './deckd.fixture';
import { manuallyActivatedAbilities } from '../abilities';
import { computeStatics } from '../statics';

const mine = (cards, over = {}) => table('ai', { aiBattlefield: cards, aiLibrary: [card('Forest'), card('Forest'), card('Forest')], ...over });
const treasure = (owner = 'ai') => card('Ornithopter', owner, { name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true, power: undefined, toughness: undefined,
  rulesText: '{T}, Sacrifice this token: Add one mana of any color.' });
const pool = n => Object.entries(n.aiManaPool).filter(([, v]) => v).map(([k, v]) => k.repeat(v)).join('');

describe('a lent mana ability', () => {
  it('Goldspan Dragon lets its controller sacrifice a Treasure for two mana of one colour', () => {
    const token = treasure(), dragon = card('Goldspan Dragon'), s = mine([dragon, token]);
    expect(abilityWith(token, 'Add two mana of any one color', 'battlefield', s)).toMatchObject({ kind: 'mana' });
    const n = activate(s, 'ai', token, 'Add two mana of any one color', { manaColor: 'R' });
    expect(n.stack).toHaveLength(0);
    expect(pool(n)).toMatch(/^([WUBRG])\1$/);
    expect(n.aiBattlefield.map(c => c.name)).toEqual(['Goldspan Dragon']);
  });

  it('… but lends nothing to an artifact that is no Treasure, nor to a Treasure across the table', () => {
    const relic = card('Sol Ring'), theirs = treasure('ai2'), s = mine([card('Goldspan Dragon'), relic], { ai2Battlefield: [theirs] });
    const statics = computeStatics(s);
    for (const c of [relic, theirs]) expect(manuallyActivatedAbilities(c, 'battlefield', statics).some(a => /two mana of any one color/.test(a.raw))).toBe(false);
  });

  it("Alchemist's Talent lends it from level 2 on", () => {
    const at = level => { const token = treasure(), s = mine([card("Alchemist's Talent", 'ai', { classLevel: level, level }), token]); return !!abilityWith(token, 'Add two mana of any one color', 'battlefield', s); };
    expect(at(1)).toBe(false);
    expect(at(2)).toBe(true);
  });

  it("Esika lends vigilance's other half to other legendary creatures only", () => {
    const esika = card('Esika, God of the Tree // The Prismatic Bridge'), legend = card('Isamaru, Hound of Konda'), bear = card('Craw Wurm'), s = mine([esika, legend, bear]);
    expect(manaOf(s, 'ai', legend).sort()).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(manaOf(s, 'ai', bear)).toEqual([]);
    // Without her the hound has no such ability.
    expect(manaOf(mine([legend]), 'ai', legend)).toEqual([]);
  });
});

describe('a colour chosen as it resolves', () => {
  const loyalty = (who, answer) => {
    const domri = card('Domri, Anarch of Bolas', who, { counters: { loyalty: 4 } });
    let s = table(who, { [who + 'Battlefield']: [domri] });
    if (who === 'player') s = human(s, who);
    return drain(activate(s, who, domri, 'Add {R} or {G}'), answer);
  };
  it('Domri adds {R} or {G}, the one the person picks', () => {
    const asked = [];
    const n = loyalty('player', r => { asked.push(r); return r.labels.length - 1; });
    expect(asked).toHaveLength(1);
    expect(asked[0].labels).toEqual(['{R}', '{G}']);
    expect(n.playerManaPool.R + n.playerManaPool.G).toBe(1);
    expect(n.playerManaPool.W + n.playerManaPool.U + n.playerManaPool.B).toBe(0);
    expect(n.playerBattlefield[0].counters.loyalty).toBe(5);
  });
  it('a computer seat gets one of the two as well', () => {
    const n = loyalty('ai2');
    expect(n.ai2ManaPool.R + n.ai2ManaPool.G).toBe(1);
  });

  it('Traitorous Greed adds two mana of one colour after the rest of the spell', () => {
    const greed = card('Traitorous Greed'), wurm = card('Craw Wurm', 'ai2', { tapped: true });
    const s = mine([], { aiHand: [greed], aiManaPool: { ...RICH }, ai2Battlefield: [wurm] });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: greed.instanceId, targetCardId: wurm.instanceId });
    const before = Object.values(cast.aiManaPool).reduce((a, b) => a + b, 0), n = drain(cast);
    expect(n.aiBattlefield.map(c => [c.name, c.tapped])).toEqual([['Craw Wurm', false]]);
    const gained = ['W', 'U', 'B', 'R', 'G'].map(k => n.aiManaPool[k] - cast.aiManaPool[k]).filter(Boolean);
    expect(gained).toEqual([2]);
    expect(Object.values(n.aiManaPool).reduce((a, b) => a + b, 0)).toBe(before + 2);
  });
});
