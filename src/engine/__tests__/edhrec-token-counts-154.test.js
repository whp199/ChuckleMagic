// EDHREC cluster 154 — token counts: the bare "Create X …" of an {X} spell
// (Secure the Wastes, Awaken the Woods' Forest Dryads, Grand Crescendo, Song
// of Totentanz), "If X is N or more, …" (Finale of Glory's Angels, White Sun's
// Twilight's wipe before its Mites), "thirteen tapped" (Army of the Damned),
// two different tokens in one sentence (Wurmcoil Engine), the turn's death
// tally (Mahadi), the damaged player's artifacts (Cavern-Hoard Dragon), a dying
// creature's power (Goldvein Hydra), the destroyed enchantment's mana value
// (Aura Mutation), an X/1 body (Urabrask's Forge), and the Gold, Blood and
// Lander tokens. Every oracle string is real Scryfall text
// (fixtures/edhrec-token-counts-154.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-token-counts-154.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, toMutations, parseTokenSpec, resolveXAmount, parseXDescriptor } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { getManaProduction } from '../../services/rules';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const tokens = (state, side) => (state[`${side}Battlefield`] || []).filter(c => c.isToken);
const names = cards => (cards || []).map(c => c.name).sort();
const cast = (state, name, side, x) => {
  const spell = card(name, side, { xValue: x });
  const s = { ...state, stack: [{ instanceId: `stack_${spell.instanceId}`, card: spell, controller: side }] };
  const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
  expect(r.handled).toBe(true);
  return r.state;
};
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const run = (state, ability, source, side, extra = {}) =>
  applyMutations(state, toMutations(ability, { state, controller: side, sourceCard: source, ...extra }), side, ctx);

describe('the bare X of an {X} spell', () => {
  it('Secure the Wastes makes X Warriors, and X=0 makes none', () => {
    const three = cast(fourSeatState(), 'Secure the Wastes', 'ai2', 3);
    expect(tokens(three, 'ai2')).toHaveLength(3);
    expect(tokens(three, 'ai2').every(t => t.name === 'Warrior Token' && t.power === 1 && t.toughness === 1)).toBe(true);
    expect(tokens(cast(fourSeatState(), 'Secure the Wastes', 'ai2', 0), 'ai2')).toHaveLength(0);
  });
  it('Awaken the Woods: Forest Dryad land creatures that tap for {G}', () => {
    const done = cast(fourSeatState(), 'Awaken the Woods', 'ai2', 2);
    const dryads = tokens(done, 'ai2');
    expect(dryads).toHaveLength(2);
    expect(dryads[0].typeLine).toBe('Token Land Creature — Forest Dryad');
    expect(getManaProduction(dryads[0], { state: done }).options[0].bundle).toMatchObject({ G: 1 });
  });
  it('Grand Crescendo and Song of Totentanz: X tokens beside the grant', () => {
    const crescendo = cast(fourSeatState(), 'Grand Crescendo', 'ai2', 2);
    expect(tokens(crescendo, 'ai2')).toHaveLength(2);
    // The grant reaches the Citizens it just made (they are the caster's
    // creatures when it applies), until end of turn.
    expect(tokens(crescendo, 'ai2').every(t => t.indestructible && (t.tempGrants || []).includes('indestructible'))).toBe(true);
    const song = cast(fourSeatState(), 'Song of Totentanz', 'ai2', 3);
    expect(tokens(song, 'ai2')).toHaveLength(3);
    expect(tokens(song, 'ai2')[0].rulesText).toBe("This token can't block.");
    expect(tokens(song, 'ai2').every(t => t.haste)).toBe(true);
  });
  it('the bare X is refused where no {X} is paid', () => {
    const fake = { ...card('Secure the Wastes', 'ai2'), manaCost: '{2}{W}' };
    expect(compiledSpellEffects(fake)).toEqual([]);
  });
});

describe('If X is N or more', () => {
  it('Finale of Glory: the Angels only at X of 10 or more', () => {
    const low = cast(fourSeatState(), 'Finale of Glory', 'ai2', 3);
    expect(names(tokens(low, 'ai2'))).toEqual(['Soldier Token', 'Soldier Token', 'Soldier Token']);
    const high = cast(fourSeatState(), 'Finale of Glory', 'ai2', 10);
    expect(tokens(high, 'ai2').filter(t => t.name === 'Angel Token')).toHaveLength(10);
    expect(tokens(high, 'ai2').filter(t => t.name === 'Soldier Token')).toHaveLength(10);
  });
  it('White Sun\'s Twilight: the life, the wipe of every OTHER creature, then the Mites', () => {
    const board = fourSeatState({ aiBattlefield: [card('Colossal Dreadmaw', 'ai')], ai2Battlefield: [card('Grizzly Bears', 'ai2')] });
    const five = cast(board, "White Sun's Twilight", 'ai2', 5);
    expect(five.ai2Life).toBe(45);
    expect(five.aiBattlefield).toEqual([]);
    expect(names(five.ai2Battlefield)).toEqual(Array(5).fill('Phyrexian Mite Token'));
    const four = cast(board, "White Sun's Twilight", 'ai2', 4);
    expect(names(four.aiBattlefield)).toEqual(['Colossal Dreadmaw']);
    expect(tokens(four, 'ai2')).toHaveLength(4);
    expect(tokens(four, 'ai2')[0].rulesText).toBe("Toxic 1\nThis token can't block.");
  });
  it('Martial Coup reads the same way', () => {
    const board = fourSeatState({ aiBattlefield: [card('Colossal Dreadmaw', 'ai')] });
    const done = cast(board, 'Martial Coup', 'ai2', 5);
    expect(done.aiBattlefield).toEqual([]);
    expect(tokens(done, 'ai2')).toHaveLength(5);
  });
});

describe('counts and bodies', () => {
  it('Army of the Damned: thirteen tapped Zombies', () => {
    const done = cast(fourSeatState(), 'Army of the Damned', 'ai2', 0);
    expect(tokens(done, 'ai2')).toHaveLength(13);
    expect(tokens(done, 'ai2').every(t => t.tapped && t.power === 2)).toBe(true);
  });
  it('Wurmcoil Engine: a deathtouch Wurm and a lifelink Wurm', () => {
    const wurm = card('Wurmcoil Engine', 'ai');
    const done = run(fourSeatState(), trig(wurm, /dies/), wurm, 'ai');
    const wurms = tokens(done, 'ai');
    expect(wurms).toHaveLength(2);
    expect(wurms.map(t => t.rulesText).sort()).toEqual([
      '3/3 colorless Phyrexian Wurm creature token with deathtouch.', '3/3 colorless Phyrexian Wurm creature token with lifelink.']);
    expect(wurms.every(t => t.typeLine === 'Token Artifact Creature — Phyrexian Wurm')).toBe(true);
  });
  it('Mahadi: a Treasure for each creature that died this turn, every seat\'s', () => {
    let s = fourSeatState();
    for (const side of ['ai', 'ai3', 'player']) s = emitEvent(s, { type: 'dies', controller: side, subject: card('Grizzly Bears', side) }, {}).state;
    expect(s.creaturesDiedThisTurn).toBe(3);
    expect(resolveXAmount(parseXDescriptor('creature that died this turn'), { state: s })).toBe(3);
    const mahadi = card('Mahadi, Emporium Master', 'ai2');
    const done = run(s, trig(mahadi), mahadi, 'ai2');
    expect(names(tokens(done, 'ai2'))).toEqual(['Treasure Token', 'Treasure Token', 'Treasure Token']);
  });
  it('Cavern-Hoard Dragon: a Treasure for each artifact the damaged player controls', () => {
    const dragon = card('Cavern-Hoard Dragon', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [dragon, card('Sol Ring', 'ai2')], aiBattlefield: [card('Sol Ring', 'ai'), card('Mind Stone', 'ai'), card('Arcane Signet', 'ai')] });
    const done = run(s, trig(dragon, /combat damage/), dragon, 'ai2', { damaged: 'ai' });
    expect(tokens(done, 'ai2')).toHaveLength(3);
    // No damaged player named: nothing (not the controller's own artifacts).
    expect(toMutations(trig(dragon, /combat damage/), { state: s, controller: 'ai2', sourceCard: dragon })).toEqual([]);
  });
  it('Goldvein Hydra: tapped Treasures equal to its power as it last existed', () => {
    const hydra = card('Goldvein Hydra', 'ai', { lastKnownPower: 4 });
    const done = run(fourSeatState(), trig(hydra, /dies/), hydra, 'ai');
    expect(tokens(done, 'ai')).toHaveLength(4);
    expect(tokens(done, 'ai').every(t => t.tapped)).toBe(true);
  });
  it('Aura Mutation: Saprolings equal to the destroyed enchantment\'s mana value', () => {
    const study = card('Rhystic Study', 'ai');
    const spell = card('Aura Mutation', 'ai2');
    const s = fourSeatState({ aiBattlefield: [study], stack: [{ instanceId: 'stack_mutation', card: spell, controller: 'ai2', targetCardId: study.instanceId }] });
    const done = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
    expect(done.aiBattlefield).toEqual([]);
    expect(names(tokens(done, 'ai2'))).toEqual(['Saproling Token', 'Saproling Token', 'Saproling Token']);
  });
  it('Urabrask\'s Forge: an oil counter, then an X/1 Horror that is sacrificed at the next end step', () => {
    const forge = card("Urabrask's Forge", 'ai2', { counters: { oil: 2 } });
    const s = fourSeatState({ ai2Battlefield: [forge] });
    const done = run(s, trig(forge), forge, 'ai2');
    const horror = tokens(done, 'ai2')[0];
    expect(horror).toMatchObject({ name: 'Phyrexian Horror Token', power: 3, toughness: 1 });
    expect(horror.atNextEndStep).toMatchObject({ action: 'sacrifice' });
  });
});

describe('the Gold, Blood and Lander tokens', () => {
  it('each carries a game-defined ability that compiles whole', () => {
    for (const [word, kind] of [['Gold', 'mana'], ['Blood', 'activated'], ['Lander', 'activated']]) {
      const spec = parseTokenSpec(`create a ${word} token`);
      expect(spec).toMatchObject({ kind: 'token', subtype: word, typeLine: `Token Artifact — ${word}` });
      const abilities = compileAbilities({ instanceId: 't', name: `${word} Token`, typeLine: spec.typeLine, rulesText: spec.rulesText, keywords: [] });
      expect(abilities).toHaveLength(1);
      expect(abilities[0].kind).toBe(kind);
      expect(abilities[0].effects.every(e => e.kind !== 'unparsed')).toBe(true);
    }
  });
  it('Horizon Explorer attacks a player and makes a Lander', () => {
    const explorer = card('Horizon Explorer', 'ai2');
    const done = run(fourSeatState({ ai2Battlefield: [explorer] }), trig(explorer, /attack a player/), explorer, 'ai2');
    expect(names(tokens(done, 'ai2'))).toEqual(['Lander Token']);
  });
});
