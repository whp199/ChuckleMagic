// EDHREC top-1000 — "the chosen type" and "the chosen color", on five small
// seams: the cast-time "Choose a creature type." ahead of a MASS effect
// (Kindred Dominance's wipe, Raise the Palisade's bounce, Distant Melody's
// draw) riding the type decision Crippling Fear already uses; "Add one mana
// of the chosen color" (Heraldic Banner) and Throne of Eldraine's four, with
// its "monocolored spells of that color" restriction; Cloud Key's as-enters
// choice printed as a list of five card types; and Metallic Mimic's entry
// counter on other creatures of the chosen type, a CR 614.1c replacement
// read off another permanent's text as the creature enters.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, soleChooseTypeEffect } from '../abilities';
import { creatureTypeEffectOptions } from '../creatureTypeEffects';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, enterBattlefield } from '../mutations';
import { asEntersChoice, defaultAsEntersAnswer } from '../asEnters';
import { hasReplacementEffect } from '../replacements';
import { effectiveCost } from '../statics';
import { getManaProduction, parseManaRestriction, manaRestrictionAllows, solveManaPayment, parseManaCost } from '../../services/rules';
import '../abilityTriggers';
import { twoSeatState, fourSeatState, human, perm, bear, spellItem, top } from './deckd.fixture';

const KINDRED_DOMINANCE = "Choose a creature type. Destroy all creatures that aren't of the chosen type.";
const RAISE_THE_PALISADE = "Choose a creature type. Return all creatures that aren't of the chosen type to their owners' hands.";
const DISTANT_MELODY = 'Choose a creature type. Draw a card for each permanent you control of that type.';
const HERALDIC_BANNER = 'As this artifact enters, choose a color.\nCreatures you control of the chosen color get +1/+0.\n{T}: Add one mana of the chosen color.';
const THRONE = 'As Throne of Eldraine enters, choose a color.\n{T}: Add four mana of the chosen color. Spend this mana only to cast monocolored spells of that color.\n{3}, {T}: Draw two cards. Spend only mana of the chosen color to activate this ability.';
const CLOUD_KEY = 'As this artifact enters, choose artifact, creature, enchantment, instant, or sorcery.\nSpells you cast of the chosen type cost {1} less to cast.';
const METALLIC_MIMIC = 'As this creature enters, choose a creature type.\nThis creature is the chosen type in addition to its other types.\nEach other creature you control of the chosen type enters with an additional +1/+1 counter on it.';

const sorcery = (owner, id, name, rulesText) => perm(owner, id, name, 'Sorcery', { rulesText, manaCost: '{3}{U}', cmc: 4 });
const kindred = (owner) => sorcery(owner, 'kindred', 'Kindred Dominance', KINDRED_DOMINANCE);
const palisade = (owner) => sorcery(owner, 'palisade', 'Raise the Palisade', RAISE_THE_PALISADE);
const melody = (owner) => sorcery(owner, 'melody', 'Distant Melody', DISTANT_MELODY);
const elf = (owner, id, over = {}) => perm(owner, id, `Elf ${id}`, 'Creature — Elf', { manaCost: '{G}', cmc: 1, power: '1', toughness: '1', ...over });
const names = (cards) => (cards || []).map(c => c.name).sort();
const resolve = (s) => { const r = resolveScriptedItem(s, top(s), {}); expect(r.handled).toBe(true); return r; };

/** Two seats: the caster's two Elves and a Bear face the opponent's Elf, two Bears and a Bear token. */
const board = (caster, spell) => {
  const s = twoSeatState();
  s.activePlayer = caster; s.priorityPlayer = caster;
  const other = caster === 'player' ? 'ai' : 'player';
  s[`${caster}Battlefield`] = [elf(caster, 'e1'), elf(caster, 'e2'), bear(caster, 'mybear')];
  s[`${other}Battlefield`] = [elf(other, 'theirElf'), bear(other, 'b1'), bear(other, 'b2'), bear(other, 'tok', { isToken: true })];
  s.stack = [spellItem(spell(caster), caster)];
  return s;
};

describe('the compiler', () => {
  it('reads the three mass sentences as one rung-only type choice each, with their effect', () => {
    expect(soleChooseTypeEffect(compiledSpellEffects(kindred('player')))).toMatchObject({ kind: 'chooseTypeEffect', effect: 'destroyOthers' });
    expect(soleChooseTypeEffect(compiledSpellEffects(palisade('player')))).toMatchObject({ kind: 'chooseTypeEffect', effect: 'bounceOthers' });
    expect(soleChooseTypeEffect(compiledSpellEffects(melody('player')))).toMatchObject({ kind: 'chooseTypeEffect', effect: 'drawPerOwn' });
    expect(compileAbilities(kindred('player'))[0]).toMatchObject({ kind: 'spell', confidence: 'parsed' });
    expect(soleChooseTypeEffect(compiledSpellEffects(bear('player')))).toBeNull();
  });
});

describe('the type decision ahead of a mass effect', () => {
  it('Kindred Dominance: the best option spares the caster and sweeps the rest; the human is asked, the AI takes it', () => {
    const options = creatureTypeEffectOptions(board('player', kindred), 'player', { effect: 'destroyOthers' });
    expect(options[0].type).toBe('Elf');
    expect(options[0].mutations).toEqual([{ type: 'DESTROY_ALL', filter: { side: 'both', cardIds: ['player_mybear', 'ai_b1', 'ai_b2', 'ai_tok'] } }]);
    const asked = resolve(human(board('player', kindred), 'player'));
    expect(asked.requests[0]).toMatchObject({ type: 'chooseOne', choiceKind: 'creatureType', min: 1, max: 1 });
    const index = asked.requests[0].labels.indexOf('Elf');
    const s = board('player', kindred);
    const done = applyMutations({ ...s, stack: [] }, asked.requests[0].optionMutations[index], 'player', { resolvingCard: top(s).card });
    expect(names(done.playerBattlefield)).toEqual(['Elf e1', 'Elf e2']);
    expect(names(done.aiBattlefield)).toEqual(['Elf theirElf']);
    expect(names(done.playerGraveyard)).toEqual(['Bear mybear', 'Kindred Dominance']);
    expect(names(done.aiGraveyard)).toEqual(['Bear b1', 'Bear b2']);
    // The AI seat resolves without a question, choosing the same.
    const ai = resolve(board('ai', kindred));
    expect(ai.state.stack).toEqual([]);
    expect(names(ai.state.aiBattlefield)).toEqual(['Elf e1', 'Elf e2']);
    expect(names(ai.state.playerBattlefield)).toEqual(['Elf theirElf']);
    expect(ai.state.logHistory.some(l => /AI chooses Elf for "Kindred Dominance"/.test(l))).toBe(true);
  });

  it('Raise the Palisade: the others go home — a token ceases to exist, a card returns to its owner\'s hand', () => {
    const r = resolve(board('ai', palisade));
    expect(names(r.state.aiBattlefield)).toEqual(['Elf e1', 'Elf e2']);
    expect(names(r.state.playerBattlefield)).toEqual(['Elf theirElf']);
    expect(names(r.state.playerHand)).toEqual(['Bear b1', 'Bear b2']);
    expect(names(r.state.aiHand)).toEqual(['Bear mybear']);
    expect(r.state.playerGraveyard).toEqual([]);
  });

  it('Distant Melody: draws one per permanent the caster controls of the type, a changeling counting for every type', () => {
    const s = board('ai', melody);
    s.aiBattlefield.push(perm('ai', 'shape', 'Shapeshifter', 'Creature — Shapeshifter', { keywords: ['Changeling'], power: '1', toughness: '1' }));
    s.aiLibrary = Array.from({ length: 6 }, (_, i) => bear('ai', `lib${i}`));
    const options = creatureTypeEffectOptions(s, 'ai', { effect: 'drawPerOwn' });
    expect(options[0].type).toBe('Elf');
    expect(options[0].mutations).toEqual([{ type: 'DRAW_CARDS', controller: 'ai', amount: 3 }]);
    const r = resolve(s);
    expect(r.state.aiHand).toHaveLength(3);
    expect(r.state.playerBattlefield).toHaveLength(4);
  });

  it('at four seats the caster spares only its own creatures and sweeps every other seat', () => {
    const s = fourSeatState();
    s.activePlayer = 'ai2'; s.priorityPlayer = 'ai2';
    s.ai2Battlefield = [elf('ai2', 'mine')];
    s.playerBattlefield = [bear('player', 'p1')]; s.aiBattlefield = [elf('ai', 'a1'), bear('ai', 'a2')]; s.ai3Battlefield = [bear('ai3', 'c1')];
    s.stack = [spellItem(kindred('ai2'), 'ai2')];
    const r = resolve(s);
    expect(names(r.state.ai2Battlefield)).toEqual(['Elf mine']);
    expect(names(r.state.aiBattlefield)).toEqual(['Elf a1']);
    expect(r.state.playerBattlefield).toEqual([]);
    expect(r.state.ai3Battlefield).toEqual([]);
  });
});

describe('the chosen colour', () => {
  const banner = (chosenColor) => perm('player', 'banner', 'Heraldic Banner', 'Artifact', { rulesText: HERALDIC_BANNER, manaCost: '{3}', cmc: 3, ...(chosenColor ? { chosenColor } : {}) });
  const throne = (chosenColor) => perm('player', 'throne', 'Throne of Eldraine', 'Legendary Artifact', { rulesText: THRONE, manaCost: '{5}', cmc: 5, ...(chosenColor ? { chosenColor } : {}) });
  it('Heraldic Banner taps for the chosen colour, and for nothing before the choice', () => {
    expect(getManaProduction(banner('Red'), {}).options).toEqual([{ bundle: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 }, cost: 0 }]);
    expect(getManaProduction(banner('green'), {}).options[0].bundle.G).toBe(1);
    expect(getManaProduction(banner(null), {})).toBeNull();
  });
  it('Throne of Eldraine adds four of the colour for a monocolored spell of that colour only', () => {
    const restriction = parseManaRestriction('Add four mana of the chosen color. Spend this mana only to cast monocolored spells of that color.');
    expect(restriction).toEqual({ raw: 'monocolored spells of that color', monocoloredOfChosenColor: true });
    const source = throne('Blue');
    const blue = perm('player', 'cs', 'Counterspell', 'Instant', { manaCost: '{U}{U}', colors: ['U'] });
    const gold = perm('player', 'g', 'Gold', 'Instant', { manaCost: '{U}{R}', colors: ['U', 'R'] });
    const red = perm('player', 'r', 'Bolt', 'Instant', { manaCost: '{R}', colors: ['R'] });
    expect(getManaProduction(source, {}).options).toEqual([{ bundle: { W: 0, U: 4, B: 0, R: 0, G: 0, C: 0 }, cost: 0, restriction }]);
    expect([blue, gold, red].map(spell => manaRestrictionAllows(restriction, spell, source))).toEqual([true, false, false]);
    expect(manaRestrictionAllows(restriction, blue, throne(null))).toBe(false);
    expect(solveManaPayment(parseManaCost('{U}{U}'), {}, [source], 0, { battlefield: [source], spell: blue }).ok).toBe(true);
    expect(solveManaPayment(parseManaCost('{U}{R}'), {}, [source], 0, { battlefield: [source], spell: gold }).ok).toBe(false);
    expect(solveManaPayment(parseManaCost('{U}'), {}, [source], 0, { battlefield: [source] }).ok).toBe(false);
  });
});

describe('Cloud Key', () => {
  const cloud = (over = {}) => perm('player', 'cloud', 'Cloud Key', 'Artifact', { rulesText: CLOUD_KEY, manaCost: '{3}', cmc: 3, ...over });
  it('asks the printed five types as it enters, and the default is the type the deck holds most', () => {
    expect(asEntersChoice(cloud())).toEqual({ kind: 'cardType', options: ['Artifact', 'Creature', 'Enchantment', 'Instant', 'Sorcery'] });
    const s = { playerHand: [perm('player', 'x', 'X', 'Instant')], playerLibrary: [elf('player', 'y'), elf('player', 'z'), perm('player', 'l', 'Forest', 'Basic Land — Forest')] };
    expect(defaultAsEntersAnswer(s, 'player', asEntersChoice(cloud()))).toBe('Creature');
    expect(defaultAsEntersAnswer({ playerLibrary: [perm('player', 'l', 'Forest', 'Basic Land — Forest')] }, 'player', asEntersChoice(cloud()))).toBe('Creature');
  });
  it('the chosen type is what the cost reducer discounts', () => {
    const s = twoSeatState();
    s.playerBattlefield = [cloud({ chosenType: 'Creature' })];
    expect(effectiveCost(elf('player', 'spell', { manaCost: '{1}{G}' }), parseManaCost('{1}{G}'), s, 'player').generic).toBe(0);
    expect(effectiveCost(perm('player', 'inst', 'Bolt', 'Instant', { manaCost: '{1}{R}' }), parseManaCost('{1}{R}'), s, 'player').generic).toBe(1);
    s.playerBattlefield = [cloud()];
    expect(effectiveCost(elf('player', 'spell', { manaCost: '{1}{G}' }), parseManaCost('{1}{G}'), s, 'player').generic).toBe(1);
  });
});

describe('Metallic Mimic', () => {
  const mimic = (over = {}) => perm('player', 'mimic', 'Metallic Mimic', 'Artifact Creature — Shapeshifter', { rulesText: METALLIC_MIMIC, manaCost: '{2}', cmc: 2, power: '2', toughness: '1', ...over });
  const enter = (s, card) => enterBattlefield(s, card, 'player', {}).state ?? enterBattlefield(s, card, 'player', {});
  it('owns its entry replacement, and another creature of the chosen type enters with an extra +1/+1 counter', () => {
    expect(hasReplacementEffect(mimic())).toBe(true);
    const s = twoSeatState();
    s.playerBattlefield = [mimic({ chosenType: 'Elf' })];
    const withElf = enter(s, elf('player', 'newElf'));
    expect(withElf.playerBattlefield.find(c => c.instanceId === 'player_newElf').counters).toEqual({ '+1/+1': 1 });
    const withBear = enter(s, bear('player', 'newBear'));
    expect(withBear.playerBattlefield.find(c => c.instanceId === 'player_newBear').counters?.['+1/+1'] || 0).toBe(0);
    const changeling = enter(s, perm('player', 'shape', 'Shapeshifter', 'Creature — Shapeshifter', { keywords: ['Changeling'], power: '1', toughness: '1' }));
    expect(changeling.playerBattlefield.find(c => c.instanceId === 'player_shape').counters).toEqual({ '+1/+1': 1 });
  });
  it('grants nothing without a chosen type, and never to the opponent\'s creatures', () => {
    const s = twoSeatState();
    s.playerBattlefield = [mimic()];
    expect(enter(s, elf('player', 'newElf')).playerBattlefield.find(c => c.instanceId === 'player_newElf').counters?.['+1/+1'] || 0).toBe(0);
    const t = twoSeatState(); t.playerBattlefield = [mimic({ chosenType: 'Elf' })];
    const r = enterBattlefield(t, elf('ai', 'theirs'), 'ai', {});
    const after = r.state ?? r;
    expect(after.aiBattlefield.find(c => c.instanceId === 'ai_theirs').counters?.['+1/+1'] || 0).toBe(0);
  });
});
