// EDHREC cluster 117 — the token-copy vocabulary, the first cluster past the
// fixed top 1,000 (the survey of the live top 3,000 put token copies first).
// "Create a token that's a copy of target …" learns its counts, "another",
// "nonlegendary", "artifact or creature" and "nonland permanent", and the
// "except …" riders (haste, not legendary, an added type, a quoted ability, a
// stat-and-type overlay); "It/They gain haste[ and "…"]" rides the token;
// Miirym's copy of the entering Dragon is not legendary; and the clones learn
// "any nonland permanent", added types of more than one word and a quoted
// ability. Every oracle string is the fixture's Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-token-copies.json';
import { podState } from './precon-helpers';
import { compileAbilities, toMutations, triggerTargetSpec, compiledSpellTargetSpec, cloneShapeOf, parseEffectAtoms } from '../abilities';
import { applyMutations, fireUpkeepEndTriggers, cloneCandidates, applyCloneOnto } from '../mutations';
import { legalTargetsForSpec, resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner = 'ai', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`missing fixture card ${name}`);
  return { ...printed, instanceId: `${owner}_${name.replace(/\W+/g, '_')}_${++seq}`, owner, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const table = (over = {}) => ({ ...podState(), activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const activated = (c, i = 0) => compileAbilities(c).filter(a => a.kind === 'activated' && !a.keyword)[i];
const tokens = (s, seat = 'ai') => (s[`${seat}Battlefield`] || []).filter(c => c.isToken);
const mint = (ability, source, target, s, controller = 'ai') =>
  applyMutations(s, toMutations(ability, { controller, sourceCard: source, targetId: target?.instanceId, state: s }), controller, ctx);

describe('the targets', () => {
  it('Kiki-Jiki copies only a nonlegendary creature its controller controls', () => {
    const kiki = card('Kiki-Jiki, Mirror Breaker'), bears = card('Grizzly Bears'), orthion = card('Orthion, Hero of Lavabrink'), theirs = card('Grizzly Bears', 'ai2');
    const ability = activated(kiki);
    expect(ability.effects.map(e => e.kind)).toEqual(['tokenCopyOfTarget', 'lastTokenAtNextEndStep']);
    expect(ability.effects[0]).toMatchObject({ target: 'nonlegendary creature you control', amount: 1, exceptKeywords: ['haste'] });
    const s = table({ aiBattlefield: [kiki, bears, orthion], ai2Battlefield: [theirs] });
    expect(legalTargetsForSpec(s, triggerTargetSpec(ability, kiki), kiki, 'ai').map(c => c.instanceId)).toEqual([bears.instanceId]);
    const act = targetCardId => ({ type: 'ACTIVATE_ABILITY', cardId: kiki.instanceId, abilityId: ability.id, targetCardId });
    expect(validateAiAction(s, act(bears.instanceId)).ok).toBe(true);
    expect(validateAiAction(s, act(orthion.instanceId)).ok).toBe(false);
  });

  it('"another" leaves the source out (Orthion), and "nonland permanent" leaves lands out (Extravagant Replication)', () => {
    const orthion = card('Orthion, Hero of Lavabrink'), bears = card('Grizzly Bears');
    const s = table({ aiBattlefield: [orthion, bears] });
    expect(legalTargetsForSpec(s, triggerTargetSpec(activated(orthion), orthion), orthion, 'ai').map(c => c.name)).toEqual(['Grizzly Bears']);
    const rep = card('Extravagant Replication'), ring = card('Sol Ring'), forest = card('Forest');
    const trig = compileAbilities(rep).find(a => a.kind === 'triggered');
    expect(trig.effects[0]).toMatchObject({ kind: 'tokenCopyOfTarget', target: 'another nonland permanent you control' });
    const s2 = table({ aiBattlefield: [rep, ring, forest, bears] });
    expect(legalTargetsForSpec(s2, triggerTargetSpec(trig, rep), rep, 'ai').map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Sol Ring']);
  });

  it('Molten Duplication aims at an artifact or a creature its caster controls', () => {
    const molten = card('Molten Duplication'), ring = card('Sol Ring'), bears = card('Grizzly Bears'), forest = card('Forest'), theirs = card('Sol Ring', 'ai3');
    const s = table({ aiBattlefield: [ring, bears, forest], ai3Battlefield: [theirs] });
    expect(legalTargetsForSpec(s, compiledSpellTargetSpec(molten), molten, 'ai').map(c => c.instanceId).sort()).toEqual([bears.instanceId, ring.instanceId].sort());
  });
});

describe('the copies and their riders', () => {
  it('Kiki-Jiki: a hasty copy, sacrificed at the next end step', () => {
    const kiki = card('Kiki-Jiki, Mirror Breaker'), bears = card('Grizzly Bears');
    const s = mint(activated(kiki), kiki, bears, table({ aiBattlefield: [kiki, bears] }));
    const [token] = tokens(s);
    expect(token).toMatchObject({ name: 'Grizzly Bears', atNextEndStep: { action: 'sacrifice' } });
    expect(token.rulesText).toMatch(/Haste/);
    const end = fireUpkeepEndTriggers({ ...s, currentPhase: 'end' }, 'endStep', 'ai', ctx).state;
    expect(tokens(end)).toEqual([]);
  });

  it('Molten Duplication: the copy is an artifact too, hasty until end of turn, sacrificed at the next end step', () => {
    const molten = card('Molten Duplication'), bears = card('Grizzly Bears');
    const spell = compileAbilities(molten)[0];
    expect(spell.effects.map(e => e.kind)).toEqual(['tokenCopyOfTarget', 'lastTokenKeywords', 'lastTokenAtNextEndStep']);
    expect(spell.effects[1]).toMatchObject({ keywords: ['haste'], untilEndOfTurn: true });
    const s = mint(spell, molten, bears, table({ aiBattlefield: [bears] }));
    const [token] = tokens(s);
    expect(token.typeLine).toBe('Token Artifact Creature — Bear');
    expect(token).toMatchObject({ haste: true, tempGrants: ['haste'], atNextEndStep: { action: 'sacrifice' } });
  });

  it('Quantum Misalignment: the copy of a legendary creature is not legendary', () => {
    const quantum = card('Quantum Misalignment'), orthion = card('Orthion, Hero of Lavabrink');
    const s = mint(compileAbilities(quantum)[0], quantum, orthion, table({ aiBattlefield: [orthion] }));
    expect(tokens(s)[0].typeLine).toBe('Token Creature — Human Soldier');
  });

  it('Electroduplicate: haste and its own "At the beginning of the end step, sacrifice this token."', () => {
    const electro = card('Electroduplicate'), bears = card('Grizzly Bears');
    const s = mint(compileAbilities(electro)[0], electro, bears, table({ aiBattlefield: [bears] }));
    const [token] = tokens(s);
    expect(token.rulesText).toMatch(/Haste/);
    expect(token.rulesText).toMatch(/At the beginning of the end step, sacrifice this token\./);
    expect(compileAbilities(token).some(a => a.kind === 'triggered' && a.effects[0]?.kind === 'sacrificeSelf')).toBe(true);
    let end = fireUpkeepEndTriggers({ ...s, currentPhase: 'end' }, 'endStep', 'ai', ctx).state;
    while (end.stack.length) end = resolveScriptedItem(end, end.stack.at(-1), ctx).state;
    expect(tokens(end)).toEqual([]);
    expect(end.aiBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('Orthion: five hasty copies of another creature, all sacrificed at the next end step', () => {
    const orthion = card('Orthion, Hero of Lavabrink'), bears = card('Grizzly Bears');
    const five = activated(orthion, 1);
    expect(five.effects[0]).toMatchObject({ kind: 'tokenCopyOfTarget', amount: 5, target: 'another creature you control' });
    const s = mint(five, orthion, bears, table({ aiBattlefield: [orthion, bears] }));
    expect(tokens(s)).toHaveLength(5);
    expect(tokens(s).every(t => t.haste && t.atNextEndStep?.action === 'sacrifice')).toBe(true);
  });

  it('Jaxis: the copy gains haste and "When this token dies, draw a card."', () => {
    expect(parseEffectAtoms('Create a token that\'s a copy of another target creature you control. It gains haste and "When this token dies, draw a card." Sacrifice it at the beginning of the next end step.')
      .map(a => a.kind)).toEqual(['tokenCopyOfTarget', 'lastTokenKeywords', 'lastTokenAtNextEndStep']);
    const jaxis = card('Jaxis, the Troublemaker'), bears = card('Grizzly Bears');
    let s = mint(activated(jaxis), jaxis, bears, table({ aiBattlefield: [jaxis, bears], aiLibrary: [card('Mountain'), card('Mountain')] }));
    const [token] = tokens(s);
    expect(token.haste).toBe(true);
    expect(token.rulesText).toMatch(/When this token dies, draw a card\./);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: token.instanceId, to: 'graveyard' }], 'ai', ctx);
    while (s.stack.length) s = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
    expect(s.aiHand).toHaveLength(1);
  });

  it('The Jolly Balloon Man: a 1/1 red Balloon copy with flying and haste', () => {
    const balloon = card('The Jolly Balloon Man'), dragon = card('Shivan Dragon');
    const s = mint(activated(balloon), balloon, dragon, table({ aiBattlefield: [balloon, dragon] }));
    const [token] = tokens(s);
    expect(token).toMatchObject({ name: 'Shivan Dragon', power: 1, toughness: 1, typeLine: 'Token Creature — Dragon Balloon' });
    expect(token.colors).toContain('R');
    expect(token.rulesText).toMatch(/Flying, Haste/);
  });
});

describe('Miirym and the upkeep copy', () => {
  it('another nontoken Dragon its controller controls entering makes a copy that is not legendary', () => {
    const miirym = card('Miirym, Sentinel Wyrm'), dragon = card('Shivan Dragon');
    const s = emitEvent(table({ aiBattlefield: [miirym, dragon] }), { type: 'etb', controller: 'ai', subject: dragon }).state;
    let done = s;
    while (done.stack.length) done = resolveScriptedItem(done, done.stack.at(-1), ctx).state;
    expect(tokens(done).map(t => t.name)).toEqual(['Shivan Dragon']);
    expect(tokens(done)[0].typeLine).not.toMatch(/Legendary/);
    // Miirym entering herself, or an opponent's Dragon, makes nothing.
    const own = emitEvent(table({ aiBattlefield: [miirym] }), { type: 'etb', controller: 'ai', subject: miirym }).state;
    expect(own.stack.filter(i => /Miirym/.test(i.card?.name || ''))).toEqual([]);
    expect(tokens(own)).toEqual([]);
  });

  it('Extravagant Replication copies another nonland permanent at its controller\'s upkeep', () => {
    const rep = card('Extravagant Replication'), ring = card('Sol Ring');
    let s = fireUpkeepEndTriggers(table({ currentPhase: 'upkeep', aiBattlefield: [rep, ring] }), 'upkeep', 'ai', ctx).state;
    while (s.stack.length) s = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
    expect(tokens(s).map(t => t.name)).toEqual(['Sol Ring']);
  });
});

describe('the clones', () => {
  it('Clever Impersonator may copy any nonland permanent', () => {
    const imp = card('Clever Impersonator'), ring = card('Sol Ring', 'ai2'), forest = card('Forest'), bears = card('Grizzly Bears', 'ai3');
    const shape = cloneShapeOf(imp);
    expect(shape).toMatchObject({ filter: 'nonland permanent', scope: 'any' });
    const s = table({ aiBattlefield: [forest], ai2Battlefield: [ring], ai3Battlefield: [bears] });
    expect(cloneCandidates(s, imp, 'ai', shape).map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Sol Ring']);
    expect(applyCloneOnto(imp, ring, shape)).toMatchObject({ name: 'Sol Ring', typeLine: 'Artifact' });
  });

  it('Glasspool Mimic adds both of its types; Phantasmal Image adds Illusion and its sacrifice-when-targeted trigger', () => {
    const mimic = card('Glasspool Mimic // Glasspool Shore'), bears = card('Grizzly Bears');
    expect(cloneShapeOf(mimic)).toMatchObject({ scope: 'own', addTypes: ['Shapeshifter', 'Rogue'] });
    expect(applyCloneOnto(mimic, bears, cloneShapeOf(mimic)).typeLine).toBe('Creature — Bear Shapeshifter Rogue');
    const image = card('Phantasmal Image'), dragon = card('Shivan Dragon', 'ai2');
    const shape = cloneShapeOf(image);
    expect(shape).toMatchObject({ addTypes: ['Illusion'], addedAbilities: ['When this creature becomes the target of a spell or ability, sacrifice it.'] });
    const copy = applyCloneOnto(image, dragon, shape);
    expect(copy.typeLine).toBe('Creature — Dragon Illusion');
    expect(compileAbilities(copy).some(a => a.kind === 'triggered' && /becomes the target/.test(a.trigger) && a.effects[0]?.kind === 'sacrificeSelf')).toBe(true);
  });
});

describe('the riders stay honest', () => {
  it('a bare "It gains haste." with no token before it is not claimed; after any other sentence "It gains haste until end of turn" keeps its old meaning', () => {
    expect(parseEffectAtoms('Draw a card. It gains haste.').map(a => a.kind)).toEqual(['draw', 'unparsed']);
    expect(parseEffectAtoms('Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.').at(-1).kind).toBe('grantHasteIt');
  });
});
