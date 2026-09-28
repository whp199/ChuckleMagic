// EDHREC cluster 182 — activated abilities: Spire of Industry's restricted
// life-cost mana, Siren Stormtamer's "spell or ability that targets you or a
// creature you control", Swarmyard's typed regeneration, Blast Zone's
// counter-sized destroy, Tyrite Sanctum's added God type, Tezzeret the
// Seeker's −5, Arcane Lighthouse's turn-long hexproof and shroud loss, and
// Nezahal's exile and delayed return. Every oracle string is real Scryfall
// text (fixtures/edhrec-activations-182.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-activations-182.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { validateCosts } from '../abilityCosts';
import { matchesCounterFilter } from '../counterTargets';
import { effectiveStats, computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const activated = (c, re = /./) => compileAbilities(c).find(a => ['activated', 'loyalty', 'mana'].includes(a.kind) && re.test(a.raw || ''));
const run = (s, c, re, extra = {}) => applyMutations(s, toMutations(activated(c, re), { state: s, controller: c.owner, sourceCard: c, ...extra }), c.owner, ctx);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('mana and counters', () => {
  it('Spire of Industry makes any colour only while its controller has an artifact', () => {
    const spire = card('Spire of Industry', 'player');
    const ability = compileAbilities(spire).find(a => a.kind === 'mana' && a.activationCondition);
    expect(validateCosts(ability, spire, fourSeatState({ playerBattlefield: [spire, card('Sol Ring', 'player')] }), 'player').ok).toBe(true);
    expect(validateCosts(ability, spire, fourSeatState({ playerBattlefield: [spire] }), 'player').ok).toBe(false);
  });
  it('Siren Stormtamer counters what targets its controller or their creature, and nothing else', () => {
    const tamer = card('Siren Stormtamer', 'player'), bears = card('Grizzly Bears', 'player'), theirs = card('Grizzly Bears', 'ai2');
    const filter = activated(tamer, /Counter/).effects[0].filter;
    const s = fourSeatState({ playerBattlefield: [tamer, bears], ai2Battlefield: [theirs] });
    const at = targetCardId => ({ instanceId: `stack_${++seq}`, card: card('Lightning Bolt', 'ai'), controller: 'ai', targetCardId });
    expect([at('player'), at(bears.instanceId), at('ai2'), at(theirs.instanceId)].map(i => matchesCounterFilter(i, filter, s, 'player'))).toEqual([true, true, false, false]);
    const ability = { instanceId: 'stack_ab', isAbility: true, card: { name: 'Shock Ability', isAbility: true, typeLine: 'Activated Ability' }, controller: 'ai', targetCardId: bears.instanceId };
    expect(matchesCounterFilter(ability, filter, s, 'player')).toBe(true);
  });
});

describe('targets and boards', () => {
  it('Swarmyard regenerates an Insect, Rat, Spider or Squirrel — not a Bear', () => {
    const yard = card('Swarmyard', 'player'), squirrel = card('Ravenous Squirrel', 'player'), bears = card('Grizzly Bears', 'player');
    const spec = triggerTargetSpec(activated(yard, /Regenerate/), yard);
    const st = computeStatics(fourSeatState({ playerBattlefield: [yard, squirrel, bears] }));
    expect([spec.legal(squirrel, st), spec.legal(bears, st)]).toEqual([true, false]);
    expect(toMutations(activated(yard, /Regenerate/), { state: fourSeatState(), controller: 'player', sourceCard: yard, targetId: squirrel.instanceId }))
      .toEqual([expect.objectContaining({ type: 'ADD_REGENERATION_SHIELD', cardId: squirrel.instanceId })]);
  });
  it('Blast Zone destroys each nonland permanent whose mana value is its charge counters', () => {
    const zone = card('Blast Zone', 'player', { counters: { charge: 2 } });
    const bears = card('Grizzly Bears', 'ai'), ring = card('Sol Ring', 'ai'), forest = card('Forest', 'ai');
    const s = fourSeatState({ aiBattlefield: [bears, ring, forest] });
    const done = applyMutations(s, toMutations(activated(zone, /Destroy/), { state: s, controller: 'player', sourceCard: zone }), 'player', ctx);
    expect(done.aiBattlefield.map(c => c.name).sort()).toEqual(['Forest', 'Sol Ring']);
  });
  it('Tyrite Sanctum makes a legendary creature a God and gives it a counter', () => {
    const sanctum = card('Tyrite Sanctum', 'player'), isamaru = card('Isamaru, Hound of Konda', 'player');
    const s = fourSeatState({ playerBattlefield: [sanctum, isamaru] });
    const spec = triggerTargetSpec(activated(sanctum, /God/), sanctum);
    expect([spec.legal(isamaru, computeStatics(s)), spec.legal(card('Grizzly Bears', 'player'), computeStatics(s))]).toEqual([true, false]);
    const done = run(s, sanctum, /God/, { targetId: isamaru.instanceId });
    expect(effectiveTypeLine(live(done, isamaru), computeStatics(done))).toMatch(/\bGod\b/);
    expect(live(done, isamaru).counters['+1/+1']).toBe(1);
  });
  it('Tezzeret the Seeker\'s −5 makes its controller\'s artifacts 5/5 artifact creatures', () => {
    const tez = card('Tezzeret the Seeker', 'player'), ring = card('Sol Ring', 'player'), theirs = card('Sol Ring', 'ai');
    const done = run(fourSeatState({ playerBattlefield: [tez, ring], aiBattlefield: [theirs] }), tez, /Artifacts you control become/);
    expect(effectiveStats(done, live(done, ring))).toEqual(expect.objectContaining({ power: 5, toughness: 5 }));
    expect(live(done, ring).typeLine).toMatch(/Artifact Creature/);
    expect(live(done, theirs).typeLine).not.toMatch(/Creature/);
  });
  it('Arcane Lighthouse strips hexproof from its controller\'s opponents\' creatures for the turn', () => {
    const lighthouse = card('Arcane Lighthouse', 'player'), bogle = card('Slippery Bogle', 'ai'), mine = card('Slippery Bogle', 'player');
    const s = fourSeatState({ playerBattlefield: [lighthouse, mine], aiBattlefield: [bogle] });
    expect(hasKeywordWithStatics(bogle, 'hexproof', computeStatics(s))).toBe(true);
    const done = run(s, lighthouse, /hexproof/);
    const st = computeStatics(done);
    expect([hasKeywordWithStatics(bogle, 'hexproof', st), hasKeywordWithStatics(mine, 'hexproof', st)]).toEqual([false, true]);
  });
  it('Nezahal exiles itself and schedules its tapped return at the next end step', () => {
    const nezahal = card('Nezahal, Primal Tide', 'player');
    const done = run(fourSeatState({ playerBattlefield: [nezahal] }), nezahal, /Exile Nezahal/);
    expect(done.playerExile.map(c => c.instanceId)).toEqual([nezahal.instanceId]);
    expect(done.delayedDepartures).toEqual([expect.objectContaining({ cardId: nezahal.instanceId, action: 'returnFromExile', tapped: true, owner: 'player' })]);
    // Another card's name is not Nezahal's own.
    expect(compileAbilities({ ...nezahal, name: 'Someone Else' }).find(a => /Exile Nezahal/.test(a.raw || '')).effects[0].kind).toBe('unparsed');
  });
});
