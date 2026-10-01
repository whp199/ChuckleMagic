// 0.7.20 ZD — additional land drops, both printings.
//
// The play-rate corpus's second-largest blocker (5 cards) and the presets'
// largest (3): "You may play an additional land on each of your turns" (a
// static — Icetill Explorer, The Gitrog Monster, Oracle of Mul Daya,
// Exploration; Azusa's "two") and "You may play an additional land this turn"
// (a one-shot — Explore, Summer Bloom's "up to three"). The static is read
// off the printed text by services/triggers.js, which both land-play gates
// already consulted for Aesi's registry entry; the one-shot is a mutation
// that raises this turn's allowance and is cleared with the turn.

import { describe, it, expect } from 'vitest';
import { getExtraLandAllowance, extraLandsPerTurnOf, extraLandStaticServed } from '../../services/triggers';
import { compileAbilities, compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { ownsStaticGrant } from '../statics';
import { progressPhase } from '../../services/gameEngine';
import { applyAiAction } from '../aiExecutor';

const perm = (name, rulesText, over = {}) => ({
  instanceId: `zd_${name.replace(/\W/g, '')}`, owner: 'player', name, typeLine: 'Creature — Human Scout',
  rulesText, counters: 0, tapped: false, ...over
});
const ICETILL = perm('Icetill Explorer',
  'You may play an additional land on each of your turns.\nYou may play lands from your graveyard.\nWhenever a land you control leaves the battlefield, this creature deals 1 damage to each opponent.');
const AZUSA = perm('Azusa, Lost but Seeking', 'You may play two additional lands on each of your turns.');
const AESI = perm('Aesi, Tyrant of Gyre Strait',
  'You may play an additional land on each of your turns.\nWhenever a land you control enters, you may draw a card.');
const EXPLORE = { instanceId: 'zd_explore', owner: 'player', name: 'Explore', typeLine: 'Sorcery',
  rulesText: 'You may play an additional land this turn.\nDraw a card.', counters: 0 };

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [{ instanceId: 'zd_l1', owner: 'player', name: 'Island', typeLine: 'Basic Land — Island', rulesText: '' }], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], turnNumber: 3, activePlayer: 'player',
  landsPlayedThisTurn: 0, currentPhase:'main1', ...over
});

describe('ZD — the static: "an additional land on each of your turns"', () => {
  it('reads one, two, and nothing', () => {
    expect(extraLandsPerTurnOf(ICETILL)).toBe(1);
    expect(extraLandsPerTurnOf(AZUSA)).toBe(2);
    expect(extraLandsPerTurnOf(EXPLORE)).toBe(0);
    expect(extraLandStaticServed('You may play an additional land on each of your turns.')).toBe(true);
    expect(extraLandStaticServed('You may play an additional land this turn.')).toBe(false);
  });

  it('getExtraLandAllowance sums the board — and never counts Aesi twice', () => {
    expect(getExtraLandAllowance([ICETILL, AZUSA])).toBe(3);
    expect(getExtraLandAllowance([AESI])).toBe(1);
  });

  it('the compiler files the sentence as a static the statics rung owns (rule 9)', () => {
    const a = compileAbilities(ICETILL);
    expect(a[0]).toMatchObject({ kind: 'static', confidence: 'exact' });
    expect(ownsStaticGrant(ICETILL)).toBe(true);
    expect(compileAbilities(AZUSA)[0].kind).toBe('static');
  });
});

describe('ZD — the one-shot: "an additional land this turn"', () => {
  it('Explore compiles whole and emits EXTRA_LAND_DROP then a draw', () => {
    const spells = compiledSpellEffects(EXPLORE);
    expect(spells).toHaveLength(2);
    const muts = spells.flatMap(s => toMutations(s, { controller: 'player', sourceCard: EXPLORE, state: state() }));
    expect(muts.map(m => m.type)).toEqual(['EXTRA_LAND_DROP', 'DRAW_CARDS']);
    expect(muts[0]).toMatchObject({ controller: 'player', amount: 1 });
  });

  it('"up to three additional lands" reads 3', () => {
    const bloom = { ...EXPLORE, name: 'Summer Bloom', rulesText: 'You may play up to three additional lands this turn.' };
    expect(compiledSpellEffects(bloom)[0].effects[0]).toMatchObject({ kind: 'extraLandDrop', amount: 3 });
  });

  it('the applier raises the side\'s allowance and the turn wrap clears it', () => {
    const s = applyMutations(state(), [{ type: 'EXTRA_LAND_DROP', controller: 'player', amount: 1 }], 'player', {});
    expect(s.extraLandDrops).toEqual({ player: 1 });
    expect(s.logHistory.at(-1)).toMatch(/PLAYER may play an additional land this turn/);
    const wrapped = progressPhase({ ...s, currentPhase: 'end' });
    expect(wrapped.activePlayer).toBe('ai');
    expect(wrapped.extraLandDrops).toEqual({});
  });

  it('the AI gate counts it: a second land in one turn goes through, a third does not', () => {
    const land = (id) => ({ instanceId: `ai_${id}`, owner: 'ai', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)' });
    const s = state({ activePlayer: 'ai', aiHand: [land('a'), land('b'), land('c')], landsPlayedThisTurn: 1, extraLandDrops: { ai: 1 } });
    const second = applyAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_a' }, {});
    expect(second.state.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_a']);
    const third = applyAiAction(second.state, { type: 'PLAY_LAND', cardId: 'ai_b' }, {});
    expect(third.state.aiBattlefield).toHaveLength(1);
    // 0.51.0 fix pass 2 — the refusal comes back as `notes`, never in the public log
    expect(third.notes.join('\n')).toMatch(/illegal land/);
    expect(third.state.logHistory.join('\n')).not.toMatch(/illegal land/);
  });
});
