// EDHREC top-1000 — the sacrifice tutors, Harmonize as a keyword line, and
// the untap-all effects. Expedition Map's and Inventors' Fair's
// battlefield-activated sole search has resolved through the search rung all
// along and the report scored it dead (its activated arm asked only the hand
// zone); Inventors' Fair's "three or more artifacts" is the count form of the
// activation restriction; Nature's Rhythm's "Harmonize {X}{G}{G}{G}{G}" is
// read as the keyword line it is (refused as a cast option, offered nowhere)
// so the spell's own search stands alone; Unwinding Clock's "Untap all
// artifacts you control during each other player's untap step" is the class
// form of Seedborn Muse's untap-step static; Dramatic Reversal's "Untap all
// nonland permanents you control" is the class form of the Swords' untap.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, soleSearchSpec, toMutations, graveyardActivatableAbilities, graveyardCastOptions } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { resolveScriptedItem } from '../resolution';
import { progressPhase } from '../../services/gameEngine';
import { untapsAllDuringOthersUntap, untapsAllOnOthersServed } from '../../services/triggers';
import { twoSeatState, fourSeatState, perm, bear, spellItem, abilityItem } from './deckd.fixture';

const MAP_TEXT = '{2}, {T}, Sacrifice this artifact: Search your library for a land card, reveal it, put it into your hand, then shuffle.';
const FAIR_TEXT = "At the beginning of your upkeep, if you control three or more artifacts, you gain 1 life.\n{T}: Add {C}.\n{4}, {T}, Sacrifice Inventors' Fair: Search your library for an artifact card, reveal it, put it into your hand, then shuffle. Activate only if you control three or more artifacts.";
const RHYTHM_TEXT = 'Search your library for a creature card with mana value X or less, put it onto the battlefield, then shuffle.\nHarmonize {X}{G}{G}{G}{G} (You may cast this card from your graveyard for its harmonize cost. You may tap a creature you control to reduce that cost by an amount of generic mana equal to its power. Then exile this spell.)';
const CLOCK_TEXT = "Untap all artifacts you control during each other player's untap step.";
const MUSE_TEXT = "Untap all permanents you control during each other player's untap step.";
const REVERSAL_TEXT = 'Untap all nonland permanents you control.';

const map = (owner) => perm(owner, 'map', 'Expedition Map', 'Artifact', { rulesText: MAP_TEXT, manaCost: '{1}', cmc: 1 });
const fair = (owner) => perm(owner, 'fair', "Inventors' Fair", 'Legendary Land', { rulesText: FAIR_TEXT });
const rhythm = (owner, over = {}) => perm(owner, 'rhythm', "Nature's Rhythm", 'Sorcery', { rulesText: RHYTHM_TEXT, manaCost: '{2}{G}{G}', cmc: 4, ...over });
const clock = (owner) => perm(owner, 'clock', 'Unwinding Clock', 'Artifact', { rulesText: CLOCK_TEXT, manaCost: '{4}', cmc: 4 });
const muse = (owner) => perm(owner, 'muse', 'Seedborn Muse', 'Creature — Spirit', { rulesText: MUSE_TEXT, manaCost: '{3}{G}{G}', cmc: 5, power: '2', toughness: '4' });
const reversal = (owner) => perm(owner, 'reversal', 'Dramatic Reversal', 'Instant', { rulesText: REVERSAL_TEXT, manaCost: '{1}{U}', cmc: 2 });
const rock = (owner, id = 'rock', over = {}) => perm(owner, id, 'Mana Rock', 'Artifact', { manaCost: '{2}', cmc: 2, ...over });
const forest = (owner, id = 'forest', over = {}) => perm(owner, id, 'Forest', 'Basic Land — Forest', over);
const titan = (owner) => perm(owner, 'titan', 'Sun Titan', 'Creature — Giant', { manaCost: '{4}{W}{W}', cmc: 6, power: '6', toughness: '6' });
const activatedOf = (card) => compileAbilities(card).filter(a => a.kind === 'activated');
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, {}); expect(r.handled).toBe(true); return r.state; };
const nextTurn = (s) => { let n = s; for (let i = 0; i < 6 && n.activePlayer === s.activePlayer; i++) n = progressPhase(n); expect(n.activePlayer).not.toBe(s.activePlayer); return n; };

describe('the sacrifice tutors', () => {
  it("Expedition Map: the battlefield-activated sole search is the rung's, and it resolves for an AI seat", () => {
    const [a] = activatedOf(map('ai'));
    expect(a.costs.map(c => c.kind)).toEqual(['mana', 'tap', 'sacrifice']);
    expect(soleSearchSpec([a])).toMatchObject({ kind: 'search', destination: 'hand', filter: { types: ['land'] } });
    const s = twoSeatState({ aiGraveyard: [map('ai')], aiLibrary: [bear('ai', 'l0'), forest('ai')], aiHand: [] });
    const item = abilityItem(map('ai'), a, 'ai');
    const after = resolve({ ...s, stack: [item] }, item);
    expect(after.aiHand.map(c => c.name)).toEqual(['Forest']);
    expect(after.stack).toEqual([]);
  });
  it("Inventors' Fair: the count restriction refuses with two artifacts and allows with three; the search is the sole effect", () => {
    const a = activatedOf(fair('player')).find(x => x.costs.some(c => c.kind === 'sacrifice'));
    expect(a.activationCondition).toEqual({ kind: 'controlsCount', type: 'artifact', min: 3 });
    expect(a.effects.map(e => e.kind)).toEqual(['search']);
    expect(soleSearchSpec([a])).toMatchObject({ destination: 'hand', filter: { types: ['artifact'] } });
    const two = fourSeatState({ playerBattlefield: [fair('player'), rock('player', 'r1'), rock('player', 'r2')], playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 4 }, activePlayer: 'player' });
    expect(validateCosts(a, fair('player'), two, 'player')).toEqual({ ok: false, reason: 'Activate only if you control 3 or more artifacts (you control 2).' });
    const three = { ...two, playerBattlefield: [...two.playerBattlefield, rock('player', 'r3')] };
    expect(validateCosts(a, fair('player'), three, 'player').ok).toBe(true);
  });
});

describe("Nature's Rhythm and Harmonize", () => {
  // EDHREC cluster 242 — WAS "an unparsed graveyard keyword ability offered
  // nowhere". Harmonize is now a graveyard cast route (graveyardCastOptions),
  // still never an activated ability, and the search still stands alone.
  it('the Harmonize line is a graveyard cast route, never an activated ability, and the search stands alone as the spell', () => {
    const all = compileAbilities(rhythm('ai'));
    const harmonize = all.find(a => a.keyword === 'harmonize');
    expect(harmonize).toMatchObject({ kind: 'activated', activationZone: 'graveyard', confidence: 'exact' });
    expect(harmonize.costs[0].cost.x).toBe(1);
    expect(graveyardActivatableAbilities(rhythm('ai'))).toEqual([]);
    expect(graveyardCastOptions(rhythm('ai'))).toEqual([expect.objectContaining({ id: 'printed-harmonize', exileOnResolve: true })]);
    const spell = compiledSpellEffects(rhythm('ai'));
    expect(spell.flatMap(a => a.effects.map(e => e.kind))).toEqual(['search']);
    expect(soleSearchSpec(spell)).toMatchObject({ destination: 'battlefield', filter: { types: ['creature'], mvMax: 'X' } });
  });
  it('an AI seat resolving it with X=2 fetches the Bears onto the battlefield and leaves the Titan in the library', () => {
    const card = rhythm('ai', { xValue: 2 });
    const s = twoSeatState({ aiLibrary: [titan('ai'), bear('ai', 'b')], aiBattlefield: [], activePlayer: 'ai', priorityPlayer: 'ai' });
    const item = spellItem(card, 'ai');
    const after = resolve({ ...s, stack: [item] }, item);
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Bear b']);
    expect(after.aiLibrary.map(c => c.name)).toEqual(['Sun Titan']);
    expect(after.aiGraveyard.map(c => c.name)).toEqual(["Nature's Rhythm"]);
  });
});

describe('the untap-step class form', () => {
  it("Unwinding Clock reads 'artifacts' and is claimed; at another player's untap step the controller's tapped artifacts untap and its creatures do not", () => {
    expect(untapsAllDuringOthersUntap(clock('player'))).toBe('artifacts');
    expect(untapsAllDuringOthersUntap(muse('player'))).toBe('permanents');
    expect(untapsAllDuringOthersUntap(bear('player'))).toBeNull();
    expect(untapsAllOnOthersServed(CLOCK_TEXT)).toBe(true);
    const s = twoSeatState({ playerBattlefield: [clock('player'), rock('player', 'rock', { tapped: true }), bear('player', 'b', { tapped: true }), forest('player', 'f', { tapped: true })],
      activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'end', playerLibrary: [bear('player', 'l1')], aiLibrary: [bear('ai', 'l2')] });
    const next = nextTurn(s);
    expect(next.activePlayer).toBe('ai');
    const by = Object.fromEntries(next.playerBattlefield.map(c => [c.instanceId, c.tapped]));
    expect(by.player_rock).toBe(false);
    expect(by.player_b).toBe(true);
    expect(by.player_f).toBe(true);
    expect(next.logHistory.join('\n')).toMatch(/\[Untap\] PLAYER's artifacts untap during AI's untap step \(Unwinding Clock\)/);
  });
  it("Seedborn Muse's whole-board form still untaps everything", () => {
    const s = twoSeatState({ playerBattlefield: [muse('player'), rock('player', 'rock', { tapped: true }), bear('player', 'b', { tapped: true })],
      activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'end', playerLibrary: [bear('player', 'l1')], aiLibrary: [bear('ai', 'l2')] });
    const next = nextTurn(s);
    expect(next.playerBattlefield.every(c => !c.tapped)).toBe(true);
    expect(next.logHistory.join('\n')).toMatch(/\[Untap\] PLAYER's permanents untap during AI's untap step \(Seedborn Muse\)/);
  });
});

describe('the untap-all class form', () => {
  it('Dramatic Reversal untaps the tapped nonland permanents and leaves the land; "creatures" untaps only creatures', () => {
    const s = twoSeatState({ playerBattlefield: [rock('player', 'rock', { tapped: true }), bear('player', 'b', { tapped: true }), forest('player', 'f', { tapped: true }), bear('player', 'up')] });
    const spell = compileAbilities(reversal('player')).find(a => a.kind === 'spell');
    expect(spell.effects).toEqual([{ kind: 'untapAll', filter: 'nonland permanents', raw: expect.any(String) }]);
    const muts = toMutations(spell, { controller: 'player', sourceCard: reversal('player'), state: s });
    expect(muts.filter(m => m.type === 'TAP_UNTAP_CARD').map(m => m.cardId).sort()).toEqual(['player_b', 'player_rock']);
    expect(muts.at(-1)).toEqual({ type: 'LOG_MESSAGE', message: 'PLAYER resolves an untap instruction for "Mana Rock", "Bear b".' });
    const creatures = compileAbilities(perm('player', 'x', 'Test', 'Instant', { rulesText: 'Untap all creatures you control.' })).find(a => a.kind === 'spell');
    expect(creatures.effects[0]).toMatchObject({ kind: 'untapAll', filter: 'creatures' });
    expect(toMutations(creatures, { controller: 'player', sourceCard: reversal('player'), state: s }).filter(m => m.type === 'TAP_UNTAP_CARD').map(m => m.cardId)).toEqual(['player_b']);
  });
});
