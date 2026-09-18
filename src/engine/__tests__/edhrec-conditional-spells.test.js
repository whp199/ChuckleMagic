// EDHREC cluster 65 — the conditional spells.
//
// Flare of Fortitude's turn-long life lock beside its mass grant,
// Unbreakable Formation's addendum, Tragic Slip's morbid, Culling Ritual's
// capped sweep with its mana, All Is Dust's sacrifice by colour, and
// Approach of the Second Sun's second cast. Every oracle string in the
// fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-conditional-spells.json';
import { fourSeatState, human, perm, basic, bear, spellItem, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { pushSpellToStack } from '../events';
import { effectiveStats } from '../statics';
import { hasKeyword } from '../../services/rules';
import { playerProtectionFor, clearPlayerHexproof, stampPlayerProtection, isLifeLocked } from '../playerProtection';
import { allocateMana } from '../manaAllocation';
import { toScenario, loadScenario } from '../../services/scenario';

const card = (name, seat = 'ai2', over = {}) => ({ ...fixture.cards.find(c => c.name === name), keywords: [], instanceId: `${seat}_${name.replace(/[^A-Za-z]/g, '')}`, owner: seat, ...over });
const resolve = (state, item) => { const r = resolveScriptedItem({ ...state, stack: [item] }, item, { forceStackTriggers: true }); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };
const drop = (side, id, cmc, letter = 'B', over = {}) => perm(side, id, `Drop ${id}`, 'Creature — Skeleton', { manaCost: cmc > 1 ? `{${cmc - 1}}{${letter}}` : `{${letter}}`, cmc, power: '1', toughness: '1', enteredAt: 1, ...over });
const rock = (side, id) => perm(side, id, `Rock ${id}`, 'Artifact', { manaCost: '{1}', cmc: 1, rulesText: '{T}: Add {C}.', enteredAt: 1 });
const token = (side, id) => perm(side, id, 'Elf Warrior Token', 'Creature — Elf Warrior', { power: '1', toughness: '1', isToken: true, colors: ['G'], enteredAt: 1 });
const ids = (cards) => cards.map(c => c.instanceId).sort();
const at = (side, phase = 'main1', over = {}) => fourSeatState({ currentPhase: phase, activePlayer: side, priorityPlayer: side, ...over });

describe('the compiler', () => {
  it('reads every card in the family', () => {
    const spells = (name) => compileAbilities(card(name)).filter(a => a.kind === 'spell');
    expect(spells('Flare of Fortitude')).toHaveLength(1);
    expect(spells('Flare of Fortitude')[0]).toMatchObject({ confidence: 'parsed', effects: [
      { kind: 'playerProtection', who: 'you', everything: false, lifeLock: true, until: 'endOfTurn' },
      { kind: 'massGrant', keywords: ['hexproof', 'indestructible'], scope: 'permanent' }] });
    expect(spells('Unbreakable Formation')).toHaveLength(1);
    expect(spells('Unbreakable Formation')[0].effects).toEqual([expect.objectContaining({ kind: 'massGrant', keywords: ['indestructible'], addendum: { counters: 1, keywords: ['vigilance'] } })]);
    expect(spells('Tragic Slip')).toHaveLength(1);
    expect(spells('Tragic Slip')[0].effects).toEqual([expect.objectContaining({ kind: 'pump', power: -1, toughness: -1, target: 'creature', morbid: { power: -13, toughness: -13 } })]);
    expect(spells('Culling Ritual')[0].effects).toEqual([
      expect.objectContaining({ kind: 'wipe', filter: 'permanent', side: 'both', notTypes: ['land'], mvMax: 2 }),
      expect.objectContaining({ kind: 'wipeManaRider', colors: ['B', 'G'] })]);
    expect(spells('All Is Dust')[0].effects).toEqual([expect.objectContaining({ kind: 'wipe', filter: 'permanent', side: 'both', sacrifice: true, colored: true })]);
    expect(spells('Approach of the Second Sun')[0].effects).toEqual([expect.objectContaining({ kind: 'secondSunApproach', name: 'Approach of the Second Sun', depth: 7, life: 7 })]);
    // A rider with no partner re-reads unparsed.
    expect(compileAbilities(card('Tragic Slip', 'ai2', { rulesText: 'Draw a card.\nMorbid — That creature gets -13/-13 until end of turn instead if a creature died this turn.' }))[1].effects[0].kind).toBe('unparsed');
  });
});

describe('Flare of Fortitude', () => {
  it.each(SEATS)("%s: the caster's life total cannot change and its permanents have hexproof and indestructible, all until end of turn", (side) => {
    const b = bear(side, 'b', { enteredAt: 1 }), r = rock(side, 'r');
    let s = resolve(at(side, 'main1', { [`${side}Battlefield`]: [b, r] }), spellItem(card('Flare of Fortitude', side), side));
    expect(playerProtectionFor(s, side)).toMatchObject({ everything: false, lifeLocked: true, until: 'endOfTurn', source: 'Flare of Fortitude' });
    expect(isLifeLocked(s, side)).toBe(true);
    for (const id of [b.instanceId, r.instanceId]) {
      const c = s[`${side}Battlefield`].find(x => x.instanceId === id);
      expect(hasKeyword(c, 'hexproof')).toBe(true);
      expect(hasKeyword(c, 'indestructible')).toBe(true);
    }
    const before = s[`${side}Life`];
    s = applyMutations(s, [{ type: 'CHANGE_LIFE', target: side, amount: -5 }, { type: 'CHANGE_LIFE', target: side, amount: 3 }], 'ai3');
    expect(s[`${side}Life`]).toBe(before);
    expect(s.logHistory.some(l => /life total can't change until end of turn \(Flare of Fortitude\)/.test(l))).toBe(true);
    // The cleanup step's teardown drops the whole row; a next-turn grant keeps its other halves.
    const other = SEATS.find(x => x !== side);
    const torn = clearPlayerHexproof(stampPlayerProtection(s, other, { everything: true, lifeLock: true, hexproof: true, source: "Teferi's Protection" }));
    expect(playerProtectionFor(torn, side)).toBeNull();
    expect(playerProtectionFor(torn, other)).toMatchObject({ everything: true, lifeLocked: true, until: 'nextTurn' });
    expect(playerProtectionFor(torn, other).hexproof).toBeUndefined();
    expect(applyMutations(torn, [{ type: 'CHANGE_LIFE', target: side, amount: -5 }], 'ai3')[`${side}Life`]).toBe(before - 5);
  });
});

describe('Unbreakable Formation', () => {
  it('cast in its controller’s main phase: indestructible, a +1/+1 counter each and vigilance; cast elsewhere: indestructible only', () => {
    const board = () => at('ai2', 'main1', { ai2Battlefield: [bear('ai2', 'a', { enteredAt: 1 }), bear('ai2', 'b', { enteredAt: 1 }), rock('ai2', 'r')], aiBattlefield: [bear('ai', 'x', { enteredAt: 1 })] });
    const main = resolve(board(), spellItem(card('Unbreakable Formation'), 'ai2', { castDuringOwnMain: true }));
    for (const c of main.ai2Battlefield.filter(x => /Bear/.test(x.name))) {
      expect(hasKeyword(c, 'indestructible')).toBe(true);
      expect(hasKeyword(c, 'vigilance')).toBe(true);
      expect(c.counters['+1/+1']).toBe(1);
    }
    expect(main.ai2Battlefield.find(x => x.instanceId === 'ai2_r').counters?.['+1/+1']).toBeUndefined();
    expect(main.aiBattlefield[0].counters?.['+1/+1']).toBeUndefined();
    expect(main.logHistory.some(l => /\[Addendum\] "Unbreakable Formation" was cast during its controller's main phase\./.test(l))).toBe(true);
    const combat = resolve({ ...board(), currentPhase: 'declareBlockers', activePlayer: 'ai' }, spellItem(card('Unbreakable Formation'), 'ai2', { castDuringOwnMain: false }));
    for (const c of combat.ai2Battlefield.filter(x => /Bear/.test(x.name))) {
      expect(hasKeyword(c, 'indestructible')).toBe(true);
      expect(hasKeyword(c, 'vigilance')).toBe(false);
      expect(c.counters?.['+1/+1']).toBeUndefined();
    }
    expect(combat.logHistory.some(l => /\[Addendum\] "Unbreakable Formation" was not cast during its controller's main phase — no counters\./.test(l))).toBe(true);
  });
});

describe('Tragic Slip', () => {
  it('is -1/-1, or -13/-13 instead once a creature died this turn', () => {
    const big = perm('ai3', 'big', 'Big Bear', 'Creature — Bear', { manaCost: '{4}{G}', cmc: 5, power: '5', toughness: '5', enteredAt: 1 });
    const quiet = resolve(at('ai2', 'main1', { ai3Battlefield: [big] }), spellItem(card('Tragic Slip'), 'ai2', { targetCardId: big.instanceId }));
    expect(effectiveStats(quiet, quiet.ai3Battlefield[0]).power).toBe(4);
    const morbid = resolve(at('ai2', 'main1', { ai3Battlefield: [big], creatureDiedThisTurn: true }), spellItem(card('Tragic Slip'), 'ai2', { targetCardId: big.instanceId }));
    expect(morbid.ai3Battlefield).toEqual([]);
    expect(morbid.ai3Graveyard.map(c => c.name)).toEqual(['Big Bear']);
    expect(morbid.logHistory.some(l => /\[Morbid\] "Tragic Slip": a creature died this turn\./.test(l))).toBe(true);
  });
});

describe('Culling Ritual', () => {
  it('destroys every nonland permanent with mana value 2 or less, and the caster chooses black or green for each casualty', () => {
    let s = human(at('player', 'main1', {
      playerBattlefield: [bear('player', 'own', { enteredAt: 1 }), basic('player', 'land', 'Forest', 'G'), drop('player', 'three', 3)],
      aiBattlefield: [rock('ai', 'r'), token('ai', 't')],
      ai2Battlefield: [drop('ai2', 'two', 2), drop('ai2', 'four', 4, 'B', { manaCost: '{3}{B}' })],
    }), 'player');
    s = resolve(s, spellItem(card('Culling Ritual', 'player'), 'player'));
    expect(ids(s.playerBattlefield)).toEqual(['player_land', 'player_three']);
    expect(s.aiBattlefield).toEqual([]);
    expect(ids(s.ai2Battlefield)).toEqual(['ai2_four']);
    expect(s.pendingManaAllocation).toMatchObject({ controller: 'player', amount: 4, allowedColors: ['B', 'G'], sourceCardName: 'Culling Ritual' });
    expect(s.logHistory.some(l => /PLAYER adds 4 mana among \{B\} or \{G\} \("Culling Ritual"\)/.test(l))).toBe(true);
    // An off-colour answer is refused; a legal split lands in the pool.
    expect(allocateMana(s, { R: 4 })).toBe(s);
    const paid = allocateMana(s, { B: 3, G: 1 });
    expect(paid.pendingManaAllocation).toBeNull();
    expect(paid.playerManaPool).toMatchObject({ B: 3, G: 1 });
  });
  it('a single printed colour adds outright, and no casualty adds nothing', () => {
    const ritual = card('Culling Ritual', 'ai2', { rulesText: 'Destroy each nonland permanent with mana value 2 or less. Add {B} for each permanent destroyed this way.' });
    const some = resolve(at('ai2', 'main1', { aiBattlefield: [rock('ai', 'r'), bear('ai', 'b', { enteredAt: 1 })] }), spellItem(ritual, 'ai2'));
    expect(some.ai2ManaPool).toMatchObject({ B: 2 });
    expect(some.pendingManaAllocation).toBeFalsy();
    const none = resolve(at('ai2', 'main1', { aiBattlefield: [drop('ai', 'five', 5, 'B', { manaCost: '{4}{B}' })] }), spellItem(ritual, 'ai2'));
    expect(none.ai2ManaPool?.B || 0).toBe(0);
    expect(none.aiBattlefield).toHaveLength(1);
  });
});

describe('All Is Dust', () => {
  it('every seat sacrifices its coloured permanents — indestructible included, tokens gone — and keeps colourless ones and lands', () => {
    const shield = bear('ai3', 'shield', { enteredAt: 1, keywords: ['Indestructible'], rulesText: 'Indestructible' });
    let s = at('ai2', 'main1', {
      ai2Battlefield: [bear('ai2', 'own', { enteredAt: 1 }), rock('ai2', 'r'), basic('ai2', 'land', 'Forest', 'G')],
      aiBattlefield: [token('ai', 't'), rock('ai', 'r')],
      ai3Battlefield: [shield, perm('ai3', 'aura', 'Pacifism', 'Enchantment — Aura', { manaCost: '{1}{W}', cmc: 2, enteredAt: 1 })],
    });
    s = resolve(s, spellItem(card('All Is Dust'), 'ai2'));
    expect(ids(s.ai2Battlefield)).toEqual(['ai2_land', 'ai2_r']);
    expect(ids(s.aiBattlefield)).toEqual(['ai_r']);
    expect(s.ai3Battlefield).toEqual([]);
    expect(s.ai2Graveyard.map(c => c.name).sort()).toEqual(['All Is Dust', 'Bear own']);
    expect(s.aiGraveyard).toEqual([]);
    expect(ids(s.ai3Graveyard)).toEqual(['ai3_aura', 'ai3_shield']);
    expect(s.logHistory.some(l => /"Bear shield" is sacrificed and moves to AI3's Graveyard\./.test(l))).toBe(true);
  });
});

describe('Approach of the Second Sun', () => {
  const library = (side) => Array.from({ length: 10 }, (_, i) => basic(side, `lib${i}`, 'Plains', 'W'));
  it('the first cast from hand goes seventh from the top with 7 life; the second cast from hand wins the game', () => {
    const approach = card('Approach of the Second Sun');
    let s = at('ai2', 'main1', { ai2Library: library('ai2'), ai2Hand: [approach], ai2Life: 30 });
    s = pushSpellToStack({ ...s, ai2Hand: [] }, spellItem(approach, 'ai2')).state;
    expect(s.spellsCastThisGame.ai2['Approach of the Second Sun']).toBe(1);
    s = resolve(s, s.stack[0]);
    expect(s.ai2Life).toBe(37);
    expect(s.ai2Graveyard).toEqual([]);
    expect(s.ai2Library.findIndex(c => c.name === 'Approach of the Second Sun')).toBe(6);
    expect(s.logHistory.some(l => /the first cast from hand this game — it goes back into the library/.test(l))).toBe(true);
    // Drawn again and cast again from hand.
    const again = s.ai2Library.find(c => c.name === 'Approach of the Second Sun');
    let t = { ...s, ai2Library: s.ai2Library.filter(c => c !== again), ai2Hand: [] };
    t = pushSpellToStack(t, spellItem(again, 'ai2')).state;
    expect(t.spellsCastThisGame.ai2['Approach of the Second Sun']).toBe(2);
    t = resolve(t, t.stack[0]);
    expect(t.gameOver).toBeTruthy();
    expect(JSON.stringify(t.gameOver) + JSON.stringify(t.winner ?? '')).toMatch(/ai2/);
    expect(t.logHistory.some(l => /was cast from hand for the second time this game/.test(l))).toBe(true);
  });
  it('a second cast from the graveyard or exile is not a cast from hand, and the count survives a capture', async () => {
    const approach = card('Approach of the Second Sun');
    let s = at('ai2', 'main1', { ai2Library: library('ai2'), ai2Life: 30, spellsCastThisGame: { ai2: { 'Approach of the Second Sun': 1 } } });
    s = pushSpellToStack(s, spellItem(approach, 'ai2', { castFrom: 'graveyard' })).state;
    expect(s.spellsCastThisGame.ai2['Approach of the Second Sun']).toBe(2);
    s = resolve(s, s.stack[0]);
    expect(s.gameOver).toBeFalsy();
    expect(s.ai2Life).toBe(37);
    expect(s.ai2Library.findIndex(c => c.name === 'Approach of the Second Sun')).toBe(6);
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]);
    expect(loaded.state.spellsCastThisGame).toEqual({ ai2: { 'Approach of the Second Sun': 2 } });
  });
  it('the cast facts on a stack item survive a capture', async () => {
    const s = at('ai2', 'main1', { ai2Battlefield: [bear('ai2', 'a', { enteredAt: 1 })] });
    const withItem = { ...s, stack: [spellItem(card('Unbreakable Formation'), 'ai2', { castDuringOwnMain: true }), spellItem(card('Approach of the Second Sun'), 'ai2', { castFrom: 'graveyard' })] };
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(withItem, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]);
    expect(loaded.state.stack.map(i => ({ name: i.card.name, own: i.castDuringOwnMain, from: i.castFrom }))).toEqual([
      { name: 'Unbreakable Formation', own: true, from: undefined }, { name: 'Approach of the Second Sun', own: undefined, from: 'graveyard' }]);
  });
});
