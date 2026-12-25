// A spell that searches for lands does the rest of its text as well, in the
// order written (CR 608.2c): "Sacrifice a land." before the search is part of
// the effect, and so is "You gain 7 life." after it.
import { describe, it, expect } from 'vitest';
import { card, table, act, drain, names, RICH } from './costs.fixture';
import { human } from './deckd.fixture';
import { matchEffect } from '../effects';
import { compiledSpellEffects, soleSearchSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { zoneKey } from '../seats';

const LIBRARY = ['Forest', 'Island', 'Swamp', 'Forest', 'Llanowar Elves'];
const cast = (who, name, field, extra = {}, over = {}) => {
  const spell = card(name, who);
  const s = table(who, { [zoneKey(who, 'Hand')]: [spell], [zoneKey(who, 'ManaPool')]: { ...RICH }, [zoneKey(who, 'Battlefield')]: field.map(x => typeof x === 'string' ? card(x, who) : x),
    [zoneKey(who, 'Library')]: LIBRARY.map(x => card(x, who)), ...over });
  const on = act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
  expect(on.stack).toHaveLength(1);
  return on;
};
const after = (who, ...rest) => { const n = drain(cast(who, ...rest)); return { n, field: names(n[zoneKey(who, 'Battlefield')]), gy: names(n[zoneKey(who, 'Graveyard')]) }; };

describe('"Sacrifice a land. Search your library …"', () => {
  it.each(['ai', 'ai2'])('Roiling Regrowth costs %s a land for its two', who => {
    const { n, field, gy } = after(who, 'Roiling Regrowth', ['Wastes', 'Wastes']);
    expect(field).toEqual(['Wastes', 'Forest', 'Island']);
    expect(gy).toEqual(expect.arrayContaining(['Wastes', 'Roiling Regrowth']));
    expect(n[zoneKey(who, 'Battlefield')].filter(c => c.name !== 'Wastes').every(c => c.tapped)).toBe(true);
  });

  it('with no land to give up it still searches', () => {
    expect(after('ai', 'Cycle of Renewal', ['Sol Ring']).field).toEqual(['Sol Ring', 'Forest', 'Island']);
  });

  it('Entish Restoration finds three with a creature of power 4, counters included, two otherwise', () => {
    expect(after('ai', 'Entish Restoration', ['Wastes', 'Llanowar Elves']).field).toEqual(['Llanowar Elves', 'Forest', 'Island']);
    expect(after('ai', 'Entish Restoration', ['Wastes', card('Llanowar Elves', 'ai', { counters: { '+1/+1': 3 } })]).field).toEqual(['Llanowar Elves', 'Forest', 'Island', 'Swamp']);
  });

  it('a person chooses the land, then searches', () => {
    const on = human(cast('player', 'Roiling Regrowth', ['Wastes', 'Forest']), 'player');
    const asked = resolveScriptedItem(on, on.stack[0]).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'landSacrificeSearch', min: 1, max: 1 });
    const wastes = asked.playerBattlefield.find(c => c.name === 'Wastes');
    const chosen = resumeRequest(asked, asked.pendingResolutionChoice, [wastes.instanceId]).state;
    const search = resolveScriptedItem(chosen, chosen.stack[0]).requests?.[0];
    expect(search).toMatchObject({ type: 'search', slotConfig: [{ id: 'battlefield', count: 2, tapped: true }] });
    expect(JSON.stringify(search.preMutations)).toContain(wastes.instanceId);
  });
});

describe('what comes after the search', () => {
  it("Nissa's Renewal gains 7 life, Growth Spasm makes its Spawn, They Went This Way investigates", () => {
    expect(after('ai', "Nissa's Renewal", ['Wastes']).n.aiLife).toBe(47);
    expect(after('ai', 'Growth Spasm', ['Wastes']).field).toEqual(['Wastes', 'Forest', expect.stringMatching(/Eldrazi Spawn/)]);
    expect(after('ai', 'They Went This Way', ['Wastes']).field).toEqual(['Wastes', 'Forest', expect.stringMatching(/Clue/)]);
  });

  it('Hour of Promise counts the Deserts it has just found', () => {
    const deserts = { aiLibrary: ['Desert', 'Desert'].map(x => card(x)) };
    const { field } = after('ai', 'Hour of Promise', ['Desert'], {}, deserts);
    expect(field.filter(x => /Zombie/.test(x))).toHaveLength(2);
    expect(after('ai', 'Hour of Promise', ['Wastes'], {}, deserts).field.filter(x => /Zombie/.test(x))).toHaveLength(0);
  });

  it('Vastwood Surge puts its counters only when kicked', () => {
    const elf = r => r.n.aiBattlefield.find(c => c.name === 'Llanowar Elves').counters['+1/+1'] || 0;
    expect(elf(after('ai', 'Vastwood Surge', ['Llanowar Elves'], { kicked: true }))).toBe(2);
    expect(elf(after('ai', 'Vastwood Surge', ['Llanowar Elves']))).toBe(0);
  });

  it("Deathsprout destroys its target and then searches", () => {
    const elf = card('Llanowar Elves', 'player');
    const { n, field } = after('ai', 'Deathsprout', ['Wastes'], { targetCardId: elf.instanceId }, { playerBattlefield: [elf] });
    expect(names(n.playerGraveyard)).toEqual(['Llanowar Elves']);
    expect(field).toEqual(['Wastes', 'Forest']);
  });

  it("a person's search carries the rest with it", () => {
    const on = human(cast('player', "Nissa's Renewal", ['Wastes']), 'player');
    expect(resolveScriptedItem(on, on.stack[0]).requests?.[0]).toMatchObject({ type: 'search', afterSearchEffects: [{ kind: 'life', amount: 7 }] });
  });
});

describe('"If …, instead search your library …"', () => {
  it('Far Wanderings finds three only with seven cards in the graveyard', () => {
    const buried = n => ({ aiGraveyard: Array.from({ length: n }, () => card('Swamp')) });
    expect(after('ai', 'Far Wanderings', ['Wastes'], {}, buried(6)).field).toEqual(['Wastes', 'Forest']);
    expect(after('ai', 'Far Wanderings', ['Wastes'], {}, buried(7)).field).toEqual(['Wastes', 'Forest', 'Island', 'Swamp']);
  });

  it('Grow from the Ashes finds one untapped land, two when kicked', () => {
    const plain = after('ai', 'Grow from the Ashes', ['Wastes']), kicked = after('ai', 'Grow from the Ashes', ['Wastes'], { kicked: true });
    expect(plain.field).toEqual(['Wastes', 'Forest']);
    expect(kicked.field).toEqual(['Wastes', 'Forest', 'Island']);
    expect([...plain.n.aiBattlefield, ...kicked.n.aiBattlefield].some(c => c.tapped)).toBe(false);
  });

  it('Primal Growth without its kicker finds one', () => {
    expect(after('ai', 'Primal Growth', ['Wastes', 'Llanowar Elves']).field).toEqual(['Wastes', 'Llanowar Elves', 'Forest']);
    expect(soleSearchSpec(compiledSpellEffects(card('Primal Growth', 'ai', { isKicked: true })))).toMatchObject({ amount: 2, tapped: false });
  });
});

describe('the land search on its own', () => {
  it('is claimed only where it is the whole of the spell', () => {
    // An additional cost that is charged as the spell is cast is no part of it (CR 601.2f).
    for (const name of ['Harrow', 'Crop Rotation', 'Search for Tomorrow', 'Thunderherd Migration']) expect(matchEffect(card(name))?.id, name).toBe('land-ramp-search');
    // An instruction nobody reads leaves the card unread instead of half done.
    for (const name of ['Edge of Autumn', 'Emergent Sequence']) {
      expect(matchEffect(card(name))?.id, name).not.toBe('land-ramp-search');
    }
    expect(compiledSpellEffects(card('Emergent Sequence'))).toEqual([]);
  });
});

describe('a land search among the modes of a spell (CR 700.2)', () => {
  it('Return from the Wilds does the two modes chosen, and no third', () => {
    expect(after('ai', 'Return from the Wilds', [], { chosenModes: [0, 2] })).toMatchObject({ field: ['Forest', 'Food Token'], n: { aiBattlefield: [{ tapped: true }, {}] } });
    expect(after('ai', 'Return from the Wilds', [], { chosenModes: [1, 2] }).field).toEqual(['Human Token', 'Food Token']);
  });
  it('a person looks for the land, and the other mode follows', () => {
    const on = human(cast('player', 'Return from the Wilds', [], { chosenModes: [0, 1] }), 'player');
    expect(resolveScriptedItem(on, on.stack[0]).requests?.[0]).toMatchObject({ type: 'search', slotConfig: [{ id: 'battlefield', count: 1, tapped: true }],
      afterSearchEffects: [{ kind: 'presetMutations', mutations: [{ type: 'CREATE_TOKEN' }] }] });
  });
  it('is not taken for the whole spell', () => {
    for (const name of ['Return from the Wilds', 'Glimpse the Core']) expect(matchEffect(card(name))?.id, name).not.toBe('land-ramp-search');
    const wrapper = kind => ({ ...card('Glimpse the Core'), isAbility: true, ability: { kind, raw: card('Glimpse the Core').rulesText } });
    expect(matchEffect(wrapper('modal'))?.id).not.toBe('land-ramp-search');
  });
});
