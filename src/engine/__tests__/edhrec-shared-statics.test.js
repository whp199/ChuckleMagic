// EDHREC top-1,000 gaps served through shared mechanisms: the own-lands
// every-type grant (Dryad of the Ilysian Grove), Branching Evolution's wording
// of the counter doubler, Seedborn Muse's whole-board untap, mass bounce
// (Aetherize, Evacuation), "its controller gains N life" (Nature's Claim),
// opponents' permanents entering tapped (Authority of the Consuls, Blind
// Obedience, Kismet), and "your opponents can't cast spells during your turn"
// (Kutzil, Malamet Exemplar).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations, enterBattlefield } from '../mutations';
import { computeStatics, staticClauseServed, ownLandsEveryTypeOf, entersTappedTypesOf, cantCastDuringMyTurnOf } from '../statics';
import { effectiveTypeLine, replaceCounterAmount, hasReplacementEffect } from '../replacements';
import { getManaProduction, canCastNow } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { printedCastTimingProblem } from '../castingTiming';
import { fourSeatState, twoSeatState, human, bear, basic, perm, spellItem, top } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';

const DRYAD = 'Lands you control are every basic land type in addition to their other types.\nYou may play an additional land on each of your turns.';
const BRANCHING = 'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on that creature instead.';
const SEEDBORN = "Untap all permanents you control during each other player's untap step.";
const AETHERIZE = "Return all attacking creatures to their owner's hand.";
const EVACUATION = "Return all creatures to their owners' hands.";
const CLAIM = "Destroy target artifact or enchantment. Its controller gains 4 life.";
const AUTHORITY = 'Creatures your opponents control enter tapped.\nWhenever a creature enters under an opponent\'s control, you gain 1 life.';
const OBEDIENCE = 'Extort (Whenever you cast a spell, you may pay {W/B}. If you do, each opponent loses 1 life and you gain that much life.)\nArtifacts and creatures your opponents control enter tapped.';
const KUTZIL = "Your opponents can't cast spells during your turn.\nWhenever one or more creatures you control deal combat damage to a player, if their total power is greater than that player's life total... draw a card.";
const ABOLISHER = 'During your turn, your opponents can\'t cast spells or activate abilities of artifacts, creatures, or enchantments.';

const colours = (card, state) => getManaProduction(card, { staticsMap: computeStatics(state) }).options
  .map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([c]) => c).join('')).sort();

describe('Dryad of the Ilysian Grove: lands you control are every basic land type', () => {
  it('stamps the five types on the controller\'s lands only, and the mana rules read them', () => {
    const dryad = perm('ai2', 'dryad', 'Dryad of the Ilysian Grove', 'Enchantment Creature — Nymph Dryad', { rulesText: DRYAD, power: '2', toughness: '4' });
    const mine = basic('ai2', 'f1', 'Forest', 'G'); const theirs = basic('ai', 'f2', 'Forest', 'G');
    const s = fourSeatState({ ai2Battlefield: [dryad, mine], aiBattlefield: [theirs] });
    expect(effectiveTypeLine(mine, computeStatics(s))).toBe('Basic Land — Forest Plains Island Swamp Mountain');
    expect(effectiveTypeLine(theirs, computeStatics(s))).toBe('Basic Land — Forest');
    expect(colours(mine, s)).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(colours(theirs, s)).toEqual(['G']);
    expect(ownLandsEveryTypeOf(DRYAD.split('\n')[0])).toHaveLength(5);
    expect(staticClauseServed(dryad, DRYAD.split('\n')[0])).toBe(true);
  });
});

describe("Branching Evolution: twice that many +1/+1 counters", () => {
  it('doubles +1/+1 counters on your creature and nothing else', () => {
    const tree = perm('ai2', 'branch', 'Branching Evolution', 'Enchantment', { rulesText: BRANCHING });
    const s = fourSeatState({ ai2Battlefield: [tree, bear('ai2', 'b2')], aiBattlefield: [bear('ai', 'b1')] });
    expect(replaceCounterAmount(s, 'ai2', s.ai2Battlefield[1], '+1/+1', 2).amount).toBe(4);
    expect(replaceCounterAmount(s, 'ai2', s.ai2Battlefield[1], '-1/-1', 2).amount).toBe(2);
    expect(replaceCounterAmount(s, 'ai', s.aiBattlefield[0], '+1/+1', 2).amount).toBe(2);
    expect(hasReplacementEffect(tree)).toBe(true);
    const after = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: 'ai2_b2', counterType: '+1/+1', amount: 1 }], 'ai2', {});
    expect(after.ai2Battlefield[1].counters['+1/+1']).toBe(2);
  });
});

describe("Seedborn Muse: untap everything during each other player's untap step", () => {
  it("untaps the controller's permanents at an opponent's untap step; without it they stay tapped", () => {
    const muse = perm('player', 'muse', 'Seedborn Muse', 'Creature — Spirit', { rulesText: SEEDBORN, power: '2', toughness: '4', tapped: true });
    const withMuse = fourSeatState({ playerBattlefield: [muse, basic('player', 'f1', 'Forest', 'G'), bear('player', 'b0', { tapped: true })], currentPhase: 'end', activePlayer: 'ai', priorityPlayer: 'ai', turnNumber: 6 });
    withMuse.playerBattlefield[1].tapped = true;
    const next = progressPhase(withMuse);
    expect(next.activePlayer).toBe('ai2');
    expect(next.playerBattlefield.every(c => !c.tapped)).toBe(true);
    expect(next.logHistory.join('\n')).toMatch(/PLAYER's permanents untap during AI2's untap step \(Seedborn Muse\)/);
    const without = fourSeatState({ playerBattlefield: [basic('player', 'f1', 'Forest', 'G', ), bear('player', 'b0', { tapped: true })], currentPhase: 'end', activePlayer: 'ai', priorityPlayer: 'ai', turnNumber: 6 });
    without.playerBattlefield[0].tapped = true;
    expect(progressPhase(without).playerBattlefield.every(c => c.tapped)).toBe(true);
    expect(staticClauseServed(muse, SEEDBORN)).toBe(true);
  });
});

describe('mass bounce', () => {
  it('Aetherize returns only the attacking creatures; Evacuation returns every creature', () => {
    expect(parseEffectAtoms(AETHERIZE)).toEqual([{ kind: 'massBounce', filter: 'creature', attacking: true, raw: AETHERIZE.replace(/\.$/, '') }]);
    expect(parseEffectAtoms(EVACUATION)[0]).toMatchObject({ kind: 'massBounce', filter: 'creature' });
    const s = fourSeatState({
      aiBattlefield: [{ ...bear('ai', 'atk'), attacking: true, tapped: true }, bear('ai', 'home')],
      ai2Battlefield: [{ ...bear('ai2', 'tok'), isToken: true, attacking: true }, bear('ai2', 'stay')]
    });
    const spell = perm('player', 'aetherize', 'Aetherize', 'Instant', { rulesText: AETHERIZE, manaCost: '{3}{U}', cmc: 4 });
    const muts = toMutations(compiledSpellEffects(spell)[0], { controller: 'player', sourceCard: spell, state: s });
    expect(muts).toEqual([{ type: 'BOUNCE_ALL', filter: { side: 'both', nonland: false, types: ['creature'], attacking: true } }]);
    const after = applyMutations(s, muts, 'player', {});
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Bear home']);
    expect(after.aiHand.map(c => c.name)).toEqual(['Bear atk']);
    expect(after.ai2Battlefield.map(c => c.name)).toEqual(['Bear stay']);
    expect(after.ai2Hand).toEqual([]);   // the token ceased to exist
    const evac = perm('player', 'evac', 'Evacuation', 'Instant', { rulesText: EVACUATION, manaCost: '{3}{U}{U}', cmc: 5 });
    const all = applyMutations(s, toMutations(compiledSpellEffects(evac)[0], { controller: 'player', sourceCard: evac, state: s }), 'player', {});
    expect(all.aiBattlefield).toEqual([]); expect(all.ai2Battlefield).toEqual([]);
  });
});

describe("Nature's Claim: its controller gains 4 life", () => {
  it('destroys the target and its controller — not the caster — gains 4', () => {
    expect(parseEffectAtoms(CLAIM).map(e => [e.kind, e.who])).toEqual([['destroy', undefined], ['life', 'targetController']]);
    const claim = perm('player', 'claim', "Nature's Claim", 'Instant', { rulesText: CLAIM, manaCost: '{G}', cmc: 1 });
    const rock = perm('ai2', 'rock', 'Sol Ring', 'Artifact', { rulesText: '{T}: Add {C}{C}.' });
    const s = fourSeatState({ ai2Battlefield: [rock], stack: [{ ...spellItem(claim, 'player'), targetCardId: 'ai2_rock' }] });
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.handled).toBe(true);
    expect(res.state.ai2Battlefield).toEqual([]);
    expect(res.state.ai2Life).toBe(44);
    expect(res.state.playerLife).toBe(40);
  });
});

describe('opponents\' permanents enter tapped', () => {
  it('reads the printed type lists', () => {
    expect(entersTappedTypesOf(AUTHORITY.split('\n')[0])).toEqual(['creature']);
    expect(entersTappedTypesOf(OBEDIENCE.split('\n')[1])).toEqual(['artifact', 'creature']);
    expect(entersTappedTypesOf('Artifacts, creatures, and lands your opponents control enter tapped.')).toEqual(['artifact', 'creature', 'land']);
    expect(entersTappedTypesOf('Creatures you control enter tapped.')).toBeNull();
    expect(staticClauseServed(perm('ai', 'auth', 'Authority of the Consuls', 'Enchantment', { rulesText: AUTHORITY }), AUTHORITY.split('\n')[0])).toBe(true);
  });

  it("an opponent's creature enters tapped and says why; the controller's own does not; an artifact only under Blind Obedience; a land is not read", () => {
    const authority = perm('ai', 'auth', 'Authority of the Consuls', 'Enchantment', { rulesText: AUTHORITY });
    const s = fourSeatState({ aiBattlefield: [authority] });
    const theirs = enterBattlefield(s, bear('ai2', 'b2'), 'ai2', { castEntry: true });
    expect(theirs.ai2Battlefield[0].tapped).toBe(true);
    expect(theirs.logHistory.join('\n')).toMatch(/\[Static\] "Bear b2" enters tapped \("Authority of the Consuls"\)\./);
    const own = enterBattlefield(s, bear('ai', 'b1'), 'ai', { castEntry: true });
    expect(own.aiBattlefield.find(c => c.name === 'Bear b1').tapped).toBe(false);
    const rock = enterBattlefield(s, perm('ai2', 'rock', 'Sol Ring', 'Artifact'), 'ai2', { castEntry: true });
    expect(rock.ai2Battlefield[0].tapped).toBe(false);
    const obedience = fourSeatState({ aiBattlefield: [perm('ai', 'obey', 'Blind Obedience', 'Enchantment', { rulesText: OBEDIENCE })] });
    expect(enterBattlefield(obedience, perm('ai2', 'rock', 'Sol Ring', 'Artifact'), 'ai2', { castEntry: true }).ai2Battlefield[0].tapped).toBe(true);
    const land = enterBattlefield(obedience, basic('ai2', 'f', 'Forest', 'G'), 'ai2', {});
    expect(land.ai2Battlefield[0].tapped).toBe(false);
  });

  it('at two seats the AI\'s Authority taps the human\'s creature', () => {
    const s = twoSeatState({ aiBattlefield: [perm('ai', 'auth', 'Authority of the Consuls', 'Enchantment', { rulesText: AUTHORITY })] });
    expect(enterBattlefield(s, bear('player', 'b0'), 'player', { castEntry: true }).playerBattlefield[0].tapped).toBe(true);
  });
});

describe("Kutzil: your opponents can't cast spells during your turn", () => {
  const kutzil = (owner, over = {}) => perm(owner, 'kutzil', 'Kutzil, Malamet Exemplar', 'Legendary Creature — Cat Warrior', { rulesText: KUTZIL, power: '4', toughness: '3', ...over });
  const spell = (owner) => perm(owner, 'bolt', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.', manaCost: '{R}', cmc: 1 });

  it("refuses an opponent's cast on Kutzil's controller's turn, with the reason, and allows it on any other turn", () => {
    const s = human(fourSeatState({ ai2Battlefield: [kutzil('ai2')], activePlayer: 'ai2', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    expect(canCastNow(spell('player'), s, 'player')).toMatchObject({ ok: false, reason: "AI2's Kutzil, Malamet Exemplar: you can't cast spells during AI2's turn." });
    expect(printedCastTimingProblem(spell('ai'), s, 'ai')).toMatch(/can't cast spells during AI2's turn/);
    expect(printedCastTimingProblem(spell('ai2'), s, 'ai2')).toBeNull();
    expect(printedCastTimingProblem(spell('player'), { ...s, activePlayer: 'ai' }, 'player')).toBeNull();
    expect(printedCastTimingProblem(spell('player'), s)).toBeNull();   // a caller that names no caster asks nothing new
  });

  it('a phased-out Kutzil forbids nothing; the claim covers Kutzil and, since the cast-permissions checkpoint, Grand Abolisher\'s two-part sentence', () => {
    const s = fourSeatState({ ai2Battlefield: [kutzil('ai2', { phasedOut: true })], activePlayer: 'ai2' });
    expect(printedCastTimingProblem(spell('player'), s, 'player')).toBeNull();
    expect(cantCastDuringMyTurnOf(KUTZIL.split('\n')[0])).toBe('spells');
    expect(cantCastDuringMyTurnOf(ABOLISHER)).toBe('spellsAndAbilities');
    expect(staticClauseServed(kutzil('ai2'), KUTZIL.split('\n')[0])).toBe(true);
    expect(staticClauseServed(perm('ai2', 'abol', 'Grand Abolisher', 'Creature — Human Cleric', { rulesText: ABOLISHER, power: '2', toughness: '2' }), ABOLISHER)).toBe(true);
  });
});
