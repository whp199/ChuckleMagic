// A target has to be everything its words say (CR 115.1, 601.2c, 602.2b), and "up to one" may be none (CR 601.2c).
import { describe, it, expect } from 'vitest';
import { table, card, act, activate, settle, names } from './r2-rest.fixture';
import { modalTargetSpecs, compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const play = (s, more = {}) => settle(act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, ...more }));

describe('Selesnya Eulogist, "target creature card from a graveyard, then populate"', () => {
  const board = name => { const s = table({ ai: { bf: ['Selesnya Eulogist', card('Hill Giant', 'ai', { isToken: true })], gy: [name] } });
    return activate(s, 'Selesnya Eulogist', /Exile/, { targets: [s.aiGraveyard[0].instanceId] }); };
  it('exiles the creature card and populates', () => {
    const s = board('Craw Wurm');
    expect([names(s, 'ai', 'Exile'), names(s, 'ai', 'Battlefield')]).toEqual([['Craw Wurm'], ['Selesnya Eulogist', 'Hill Giant', 'Hill Giant']]);
  });
  it('no other card is a legal target', () => { expect(() => board('Divination')).toThrow(/targets creature card/); });
});

describe('Clever Conjurer, "target permanent not named Clever Conjurer"', () => {
  const untap = i => { const s = table({ ai: { bf: ['Clever Conjurer', card('Forest', 'ai', { tapped: true })] } });
    return activate(s, 'Clever Conjurer', /Untap/, { targets: [s.aiBattlefield[i].instanceId] }); };
  it('untaps another permanent', () => { expect(untap(1).aiBattlefield[1].tapped).toBe(false); });
  it('never itself', () => { expect(() => untap(0)).toThrow(/targets permanent not named/); });
});

describe('a mode that returns a permanent card (CR 110.4a)', () => {
  const allows = (name, back) => modalTargetSpecs(card(name)).filter(s => s?.zone === 'graveyard').map(s => s.legal(card(back)));
  it.each(['You Happen On a Glade', "Rydia's Return"])('%s takes a creature or a land, no sorcery', name => {
    expect([allows(name, 'Hill Giant'), allows(name, 'Forest'), allows(name, 'Divination'), allows(name, 'Shock')]).toEqual([[true], [true], [false], [false]]);
  });
  it("Kolaghan's Command still takes creature cards only", () => {
    expect([allows("Kolaghan's Command", 'Hill Giant'), allows("Kolaghan's Command", 'Divination')]).toEqual([[true], [false]]);
  });
});

describe('Rotten Reunion, "up to one target card from a graveyard"', () => {
  const start = () => table({ ai: { hand: ['Rotten Reunion'], gy: ['Divination'] } });
  it('may be cast with no target, and makes its Zombie', () => {
    expect(names(play(start()), 'ai', 'Battlefield')).toEqual(['Zombie Token']);
    expect(names(play(table({ ai: { hand: ['Rotten Reunion'] } })), 'ai', 'Battlefield')).toEqual(['Zombie Token']);
  });
  it('exiles the card it does name', () => { const s = start(); expect(names(play(s, { targetCardId: s.aiGraveyard[0].instanceId }), 'ai', 'Exile')).toEqual(['Divination']); });
  it('a card that is in no graveyard is still refused', () => { expect(() => play(start(), { targetCardId: 'nowhere' })).toThrow(/requires a legal card/); });
});

describe('put a counter or remove one', () => {
  it('Plague Boiler asks a person which of the two (CR 608.2d)', () => {
    const s = table({ player: { bf: [card('Plague Boiler', 'player', { counters: { plague: 1 } })] } }), boiler = s.playerBattlefield[0], ability = compileAbilities(boiler).find(a => /or remove/.test(a.raw));
    const item = { instanceId: 'st', controller: 'player', card: { name: 'Plague Boiler Ability', isAbility: true, ability, originalCard: boiler, rulesText: ability.raw } };
    const [request] = resolveScriptedItem({ ...s, seats: undefined, stack: [item] }, item, {}).requests;
    expect(request.optionMutations.map(o => o[0].type)).toEqual(['ADD_COUNTER', 'REMOVE_COUNTER']);
  });
  it('for a target Saga the line is not read, and not taken for "put" alone', () => {
    const boast = compileAbilities(card('Sigurd, Jarl of Ravensthorpe')).find(a => /Boast/.test(a.raw));
    expect(boast.effects.map(e => e.kind)).toEqual(['unparsed']);
  });
});
