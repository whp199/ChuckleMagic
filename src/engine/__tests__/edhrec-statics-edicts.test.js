// EDHREC top-1000 — the statics SUBJECT vocabulary, the power-threshold wipe
// and the edict's count, pool and rungs:
//
// - anthem subjects the type line cannot carry — a colour (Forsaken Monument),
//   a combat state (Ohran Frostfang), a negation (Flowering of the White Tree's
//   "Nonlegendary"), the choice the source made as it entered (Vanquisher's
//   Banner, Caged Sun, Heraldic Banner) — and the OPPONENTS' anthem (Elesh
//   Norn, Grand Cenobite); a lord's "ward {1}" carried as a parameter;
// - "Destroy all creatures with power N or greater" (Dusk, Elspeth's −3) as
//   the applier's live-power floor;
// - "each player sacrifices THIRTEEN creatures" (Blasphemous Edict) and "a
//   NONTOKEN creature" (Accursed Marauder) of their choice, with the keep-
//   sacrifice walk reached from a spell and from a loyalty ability (Liliana,
//   Dreadhorde General's −4) as well as from a trigger;
// - Massacre Wurm's "creatures your opponents control get -2/-2 until end of
//   turn".
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, effectiveStats, staticClauseServed } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { compileAbilities, compiledSpellEffects, toMutations, decisionServedActivated, sacrificePool } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { resumeRequest } from '../requests';
import '../abilityTriggers';
import {
  fourSeatState, twoSeatState, human, perm, bear, spellItem, abilityItem, triggerItem, critter,
  eleshNorn, forsakenMonument, flowering, frostfang, vanquishersBanner, cagedSun, heraldicBanner,
  dusk, elspeth, blasphemousEdict, accursedMarauder, lilianaDreadhorde, massacreWurm
} from './deckd.fixture';

const stats = (s, card) => { const r = effectiveStats(s, card); return `${r.power}/${r.toughness}`; };
const names = (cards) => (cards || []).map(c => c.name).sort();
const legend = (owner, id, name, power, toughness, over = {}) => perm(owner, id, name, 'Legendary Creature — Human Knight', { colors: ['W'], manaCost: '{1}{W}', cmc: 2, power: String(power), toughness: String(toughness), ...over });
const triggerOf = (card) => compileAbilities(card).find(a => a.kind === 'triggered');
const loyaltyOf = (card, kind) => compileAbilities(card).find(a => a.kind === 'loyalty' && a.effects?.[0]?.kind === kind);

describe('anthem subjects the type line cannot carry', () => {
  it("Elesh Norn: her own other creatures get +2/+2, every opponent's creature at the table gets -2/-2, she herself neither", () => {
    const norn = eleshNorn('ai2');
    const mine = critter('ai2', 'mine', 'Loyal Beast', ['W'], 2, 2);
    const theirs = [critter('player', 'p', 'Player Beast', ['G'], 3, 3), critter('ai', 'a', 'AI Beast', ['R'], 3, 3), critter('ai3', 'a3', 'AI3 Beast', ['U'], 3, 3)];
    const s = fourSeatState({ ai2Battlefield: [norn, mine], playerBattlefield: [theirs[0]], aiBattlefield: [theirs[1]], ai3Battlefield: [theirs[2]] });
    expect(stats(s, mine)).toBe('4/4');
    expect(stats(s, norn)).toBe('4/7');
    theirs.forEach(c => expect(stats(s, c)).toBe('1/1'));
    expect(staticClauseServed(norn, 'Creatures your opponents control get -2/-2.')).toBe(true);
    // The two-seat regression: the one opponent's creature.
    const two = twoSeatState({ aiBattlefield: [eleshNorn('ai')], playerBattlefield: [critter('player', 'p', 'Player Beast', ['G'], 3, 3)] });
    expect(stats(two, two.playerBattlefield[0])).toBe('1/1');
  });

  it('Forsaken Monument: colorless creatures only', () => {
    const construct = critter('player', 'c', 'Construct', [], 3, 3);
    const elf = critter('player', 'e', 'Elf', ['G'], 2, 2);
    const s = twoSeatState({ playerBattlefield: [forsakenMonument('player'), construct, elf] });
    expect(stats(s, construct)).toBe('5/5');
    expect(stats(s, elf)).toBe('2/2');
    expect(staticClauseServed(forsakenMonument('player'), 'Colorless creatures you control get +2/+2.')).toBe(true);
  });

  it('Flowering of the White Tree: legendary creatures get +2/+1 and ward {1}, nonlegendary ones +1/+1, and neither gets the other', () => {
    const knight = legend('player', 'k', 'Sir Knight', 2, 2);
    const peasant = critter('player', 'p', 'Peasant', ['W'], 1, 1);
    const s = twoSeatState({ playerBattlefield: [flowering('player'), knight, peasant] });
    expect(stats(s, knight)).toBe('4/3');
    expect(stats(s, peasant)).toBe('2/2');
    const map = computeStatics(s);
    expect(map.get(knight.instanceId).wardCosts).toEqual([1]);
    expect(map.get(peasant.instanceId)?.wardCosts || []).toEqual([]);
    expect(staticClauseServed(flowering('player'), 'Legendary creatures you control get +2/+1 and have ward {1}.')).toBe(true);
    expect(staticClauseServed(flowering('player'), 'Nonlegendary creatures you control get +1/+1.')).toBe(true);
  });

  it('Ohran Frostfang: attacking creatures have deathtouch, the ones at home do not', () => {
    const attacker = critter('player', 'att', 'Charger', ['G'], 2, 2, { attacking: true, tapped: true });
    const homebody = critter('player', 'home', 'Sitter', ['G'], 2, 2);
    const s = twoSeatState({ playerBattlefield: [frostfang('player'), attacker, homebody] });
    const map = computeStatics(s);
    expect(hasKeywordWithStatics(attacker, 'deathtouch', map)).toBe(true);
    expect(hasKeywordWithStatics(homebody, 'deathtouch', map)).toBe(false);
    expect(staticClauseServed(frostfang('player'), 'Attacking creatures you control have deathtouch.')).toBe(true);
  });

  it("Vanquisher's Banner: the chosen creature type only, and nothing at all with no choice stamped", () => {
    const elf = perm('player', 'elf', 'Elvish Warrior', 'Creature — Elf Warrior', { colors: ['G'], manaCost: '{G}{G}', cmc: 2, power: '2', toughness: '3' });
    const man = perm('player', 'man', 'Human Soldier', 'Creature — Human Soldier', { colors: ['W'], manaCost: '{W}', cmc: 1, power: '1', toughness: '1' });
    const chosen = twoSeatState({ playerBattlefield: [vanquishersBanner('player', { chosenType: 'Elf' }), elf, man] });
    expect(stats(chosen, elf)).toBe('3/4');
    expect(stats(chosen, man)).toBe('1/1');
    const unstamped = twoSeatState({ playerBattlefield: [vanquishersBanner('player'), elf, man] });
    expect(stats(unstamped, elf)).toBe('2/3');
    expect(staticClauseServed(vanquishersBanner('player'), 'Creatures you control of the chosen type get +1/+1.')).toBe(true);
  });

  it('Caged Sun and Heraldic Banner: the chosen colour only', () => {
    const green = critter('player', 'g', 'Green Beast', ['G'], 2, 2);
    const black = critter('player', 'b', 'Black Beast', ['B'], 2, 2);
    const sun = twoSeatState({ playerBattlefield: [cagedSun('player', { chosenColor: 'green' }), green, black] });
    expect(stats(sun, green)).toBe('3/3');
    expect(stats(sun, black)).toBe('2/2');
    const banner = twoSeatState({ playerBattlefield: [heraldicBanner('player', { chosenColor: 'green' }), green, black] });
    expect(stats(banner, green)).toBe('3/2');
    expect(stats(banner, black)).toBe('2/2');
    expect(staticClauseServed(cagedSun('player'), 'Creatures you control of the chosen color get +1/+1.')).toBe(true);
  });

  it('a sentence the vocabulary still cannot read is not claimed', () => {
    const coat = perm('player', 'coat', 'Coat of Arms', 'Artifact', { rulesText: 'Each creature gets +1/+1 for each other creature on the battlefield that shares a creature type with it.' });
    expect(staticClauseServed(coat, coat.rulesText)).toBe(false);
  });
});

describe('the power-threshold wipe', () => {
  it('compiles as the live-power floor and destroys by live power', () => {
    const card = dusk('player');
    expect(compiledSpellEffects(card)[0].effects).toMatchObject([{ kind: 'wipe', filter: 'creature', side: 'both', powerGt: 2 }]);
    const big = critter('player', 'big', 'Big Beast', ['G'], 3, 3);
    const small = critter('player', 'small', 'Small Beast', ['G'], 2, 2);
    const pumped = critter('ai', 'pumped', 'Pumped Beast', ['R'], 2, 2);
    const anthem = perm('ai', 'anthem', 'Glorious Anthem', 'Enchantment', { rulesText: 'Creatures you control get +1/+1.' });
    const s = twoSeatState({ playerBattlefield: [big, small], aiBattlefield: [anthem, pumped], stack: [spellItem(card, 'player')] });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.playerBattlefield)).toEqual(['Small Beast']);
    expect(names(res.state.aiBattlefield)).toEqual(['Glorious Anthem']);
    expect(names(res.state.aiGraveyard)).toEqual(['Pumped Beast']);
  });

  it("Elspeth's −3 compiles the same floor at 4", () => {
    const minus3 = compileAbilities(elspeth('player')).find(a => a.kind === 'loyalty' && a.effects?.[0]?.kind === 'wipe');
    expect(minus3.effects).toMatchObject([{ kind: 'wipe', filter: 'creature', powerGt: 3 }]);
    const s = twoSeatState({ playerBattlefield: [critter('player', 'x', 'Beast', ['W'], 4, 4)] });
    expect(toMutations(minus3, { controller: 'player', sourceCard: elspeth('player'), state: s })).toMatchObject([{ type: 'DESTROY_ALL', filter: { types: ['creature'], powerGt: 3 } }]);
  });
});

describe('the edict', () => {
  it('Blasphemous Edict: thirteen of their choice, walked through every seat as a spell', () => {
    const card = blasphemousEdict('player');
    expect(compiledSpellEffects(card)[0].effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 13, filter: 'creature' }]);
    const s = fourSeatState({
      playerBattlefield: [bear('player', 'p1'), bear('player', 'p2'), bear('player', 'p3')],
      aiBattlefield: [bear('ai', 'a1'), bear('ai', 'a2')], ai2Battlefield: [bear('ai2', 'b1')], ai3Battlefield: [],
      stack: [spellItem(card, 'player')]
    });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    ['player', 'ai', 'ai2', 'ai3'].forEach(seat => expect(res.state[`${seat}Battlefield`]).toEqual([]));
    expect(res.state.playerGraveyard.map(c => c.name)).toHaveLength(4); // three bears and the spell
    expect(res.state.aiGraveyard).toHaveLength(2);
    expect(res.state.ai2Graveyard).toHaveLength(1);
    expect(res.state.logHistory.join('\n')).toMatch(/Blasphemous Edict/);
  });

  it('a human seat is asked through the keep-sacrifice request, at two seats', () => {
    const card = blasphemousEdict('player');
    const s = human(twoSeatState({ playerBattlefield: [bear('player', 'p1'), bear('player', 'p2')], aiBattlefield: [bear('ai', 'a1')], stack: [spellItem(card, 'player')] }), 'player');
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0] || res.state.pendingKeepSacrifice;
    expect(req.type).toBe('keepSacrifice');
    expect(req.sourceCardName).toBe('Blasphemous Edict');
    expect(req.filter).toBe('creature');
    // The parked spell rides the request, so the settle can file it.
    expect(req.payload?.resolvingCard?.name).toBe('Blasphemous Edict');
  });

  it('a human seat mid-walk at four seats: the rung parks the request, and the answer settles every seat AND files the spell', () => {
    const card = blasphemousEdict('player');
    const s = human(fourSeatState({ playerBattlefield: [bear('player', 'p1'), bear('player', 'p2')], aiBattlefield: [bear('ai', 'a1')], ai2Battlefield: [bear('ai2', 'b1')], stack: [spellItem(card, 'player')] }), 'player');
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0] || res.state.pendingKeepSacrifice;
    expect(req.type).toBe('keepSacrifice');
    const answered = resumeRequest({ ...(res.state || s), pendingKeepSacrifice: req }, req, ['player_p1', 'player_p2'], {});
    expect(answered.request).toBeNull();
    const a = answered.state;
    ['player', 'ai', 'ai2'].forEach(seat => expect(a[`${seat}Battlefield`]).toEqual([]));
    expect(names(a.playerGraveyard)).toEqual(['Bear p1', 'Bear p2', 'Blasphemous Edict']);
    expect(a.logHistory.join('\n')).toMatch(/"Blasphemous Edict" resolves and moves to Graveyard\./);
  });

  it('Accursed Marauder: a NONTOKEN creature of their choice — tokens are never offered and never go', () => {
    const marauder = accursedMarauder('ai2');
    const ability = triggerOf(marauder);
    expect(ability.effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', nontoken: true }]);
    const token = (owner, id) => bear(owner, id, { isToken: true, name: 'Zombie Token' });
    const s = fourSeatState({
      ai2Battlefield: [marauder, token('ai2', 't2')],
      playerBattlefield: [token('player', 'tp')],
      aiBattlefield: [bear('ai', 'a1'), token('ai', 'ta')],
      ai3Battlefield: [],
      stack: [triggerItem(marauder, ability, 'ai2')]
    });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.ai2Battlefield)).toEqual(['Zombie Token']);
    expect(names(res.state.playerBattlefield)).toEqual(['Zombie Token']);
    expect(names(res.state.aiBattlefield)).toEqual(['Zombie Token']);
    expect(names(res.state.aiGraveyard)).toEqual(['Bear a1']);
    // The human's pool is the nontoken creatures, and the request says so.
    const askedBoard = human(fourSeatState({ playerBattlefield: [bear('player', 'p1'), token('player', 'tp')], ai2Battlefield: [marauder], stack: [triggerItem(marauder, ability, 'ai2')] }), 'player');
    const asked = resolveScriptedItem(askedBoard, askedBoard.stack[0], {});
    const req = asked.requests?.[0] || asked.state.pendingKeepSacrifice;
    expect(req.type).toBe('keepSacrifice');
    expect(req.nontoken).toBe(true);
    expect(names(sacrificePool(askedBoard.playerBattlefield, req.filter, { nontoken: !!req.nontoken }))).toEqual(['Bear p1']);
  });

  it("Liliana, Dreadhorde General's −4 walks every seat from a loyalty ability: two of their choice, the weakest by policy", () => {
    const liliana = lilianaDreadhorde('player');
    const minus4 = loyaltyOf(liliana, 'keepSacrifice');
    expect(minus4.effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 2, filter: 'creature' }]);
    expect(decisionServedActivated(minus4)).toBe(true);
    const s = fourSeatState({
      playerBattlefield: [liliana, critter('player', 'p1', 'Weak', ['B'], 1, 1), critter('player', 'p2', 'Mid', ['B'], 2, 2), critter('player', 'p3', 'Strong', ['B'], 5, 5)],
      aiBattlefield: [critter('ai', 'a1', 'Lone', ['R'], 3, 3)],
      ai2Battlefield: [], ai3Battlefield: [critter('ai3', 'c1', 'One', ['U'], 1, 1), critter('ai3', 'c2', 'Two', ['U'], 2, 2)],
      // Her static draws a card per creature of hers that dies; a library to draw from.
      playerLibrary: [bear('player', 'lib1'), bear('player', 'lib2'), bear('player', 'lib3')],
      stack: [abilityItem(liliana, minus4, 'player')]
    });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.playerBattlefield)).toEqual(['Liliana, Dreadhorde General', 'Strong']);
    expect(res.state.aiBattlefield).toEqual([]);
    expect(res.state.ai3Battlefield).toEqual([]);
    // Two of hers died: her static drew two.
    expect(res.state.playerHand).toHaveLength(2);
  });
});

describe("Massacre Wurm's entry", () => {
  it("shrinks every opponent's creature at the table until end of turn and none of its controller's", () => {
    const wurm = massacreWurm('ai2');
    const ability = triggerOf(wurm);
    expect(ability.effects).toMatchObject([{ kind: 'massPump', audience: 'opponents', power: -2, toughness: -2 }]);
    const mine = critter('ai2', 'mine', 'Loyal Beast', ['B'], 2, 2);
    const big = critter('player', 'big', 'Big Beast', ['G'], 3, 3);
    const small = critter('ai', 'small', 'Small Beast', ['R'], 2, 2);
    const s = fourSeatState({ ai2Battlefield: [wurm, mine], playerBattlefield: [big], aiBattlefield: [small], stack: [triggerItem(wurm, ability, 'ai2')] });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    const settled = runStateBasedActions(res.state, {});
    expect(stats(settled, settled.playerBattlefield[0])).toBe('1/1');
    expect(stats(settled, settled.ai2Battlefield.find(c => c.name === 'Loyal Beast'))).toBe('2/2');
    expect(settled.aiBattlefield).toEqual([]);
    expect(names(settled.aiGraveyard)).toEqual(['Small Beast']);
  });
});
