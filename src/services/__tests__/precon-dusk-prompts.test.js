import { describe, it, expect } from 'vitest';
import { compileGameStatePrompt } from '../gemini';
import { twoSeatState, fourSeatState, emptyPool, card } from './seats-prompts.fixture';
import { preconCard } from '../../engine/__tests__/precon-helpers';
import { viewFor } from '../../engine/mirror';

const mangler = (side = 'ai', extra = {}) => preconCard('Dusk Mangler', side, extra);
const marker = '-- ADDITIONAL CAST COST CHOICES (AI) --';
const setup = extra => twoSeatState({ aiHand: [mangler()], aiBattlefield: [], aiGraveyard: [],
  aiExile: [], playerExile: [], stack: [], aiManaPool: emptyPool(), aiLife: 40, ...extra });
const prompt = state => compileGameStatePrompt(state, 'jace');
const choices = state => prompt(state).split(marker)[1]?.split('-- YOUR BATTLEFIELD')[0];

describe('Dusk Mangler additional-cost instructions for model opponents', () => {
  it('announces every printed alternative and the card-ID fields to pay it', () => {
    const state = setup({ aiHand: [mangler(), card('ai_spare', 'ai', 'Swamp', 'Basic Land — Swamp')],
      aiBattlefield: [card('ai_token', 'ai', 'Soldier', 'Creature — Soldier', { power: '1', toughness: '1' })] });
    const section = choices(state);
    expect(section).toContain('CAST_SPELL must include additionalCostChoices as an array of option indexes');
    expect(section).toContain('[ID: ai_Dusk Mangler] "Dusk Mangler"');
    expect(section).toMatch(/Option 0:.*available; sacrificeIds: choose 1 from \["ai_token"\]/);
    expect(section).toMatch(/Option 1:.*available; discardIds: choose 1 from \["ai_spare"\]/);
    expect(section).toMatch(/Option 2:.*available/);
    expect(section).toContain('paid even when the spell\'s mana cost is waived');
    expect(section).toContain('a land you already plan to play');
  });

  it('marks unaffordable alternatives unavailable and excludes the spell from discard IDs', () => {
    const section = choices(setup({ aiLife: 3 }));
    expect(section).toMatch(/Option 0:.*unavailable:/);
    expect(section).toMatch(/Option 1:.*unavailable:.*discardIds: choose 1 from \[\]/);
    expect(section).toMatch(/Option 2:.*unavailable:/);
    expect(section).not.toContain('discardIds: choose 1 from ["ai_Dusk Mangler"]');
  });

  it('uses current life-lock and phased-creature restrictions', () => {
    const section = choices(setup({ playerProtection: { ai: { lifeLocked: true } },
      aiBattlefield: [card('ai_phased', 'ai', 'Soldier', 'Creature — Soldier', { phasedOut: true })] }));
    expect(section).toMatch(/Option 0:.*unavailable:.*sacrificeIds: choose 1 from \[\]/);
    expect(section).toMatch(/Option 2:.*unavailable:.*cannot change/);
  });

  it('lists an opponent-owned exiled card only while the AI has permission to cast it', () => {
    const state = setup({ aiHand: [], playerExile: [mangler('player', { castPermission: { by: 'ai', free: true } })] });
    expect(choices(state)).toContain('[ID: player_Dusk Mangler]');
    delete state.playerExile[0].castPermission;
    expect(prompt(state)).not.toContain(marker);
  });

  it('does not reveal alternative costs or card IDs from an opponent’s hidden hand', () => {
    const state = setup({ aiHand: [], playerHand: [mangler('player')] });
    expect(prompt(state)).not.toContain(marker);
    expect(prompt(state)).not.toContain('player_Dusk Mangler');
  });

  it('keeps a third-seat actor’s payment candidates in its own view', () => {
    const state = fourSeatState({ activePlayer: 'ai2', ai2Hand: [mangler('ai2')],
      ai2Battlefield: [card('ai2_token', 'ai2', 'Soldier', 'Creature — Soldier')],
      aiBattlefield: [card('ai_other_token', 'ai', 'Goblin', 'Creature — Goblin')] });
    const section = choices(viewFor(state, 'ai2'));
    expect(section).toContain('[ID: ai_Dusk Mangler]');
    expect(section).toMatch(/sacrificeIds: choose 1 from \["ai_token"\]/);
    expect(section).not.toContain('ai2_other_token');
  });
});
