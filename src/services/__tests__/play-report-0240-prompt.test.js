// The 0.24.0 play report (2026-09-22) — what the model is shown, and what it
// may answer. The engine half of the report is in
// engine/__tests__/play-report-0240.test.js.
//
//  - The GRAVEYARDS section listed names only, so a seat casting Zombify (or
//    activating Priest of Fell Rites) had no id to name and named the card.
//  - Every stack line read "(Top of Stack)", and a seat target read as a bare
//    id — a model redirecting one of fourteen Archon of Cruelty triggers had
//    to work out that "Target card ID: ai" meant itself.
//  - The enactor's reply for Threefold Thunderhulk was the mutation list
//    itself, a bare array, and was refused for the missing wrapper.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { podState, bears, bolt } from './seats-prompts.fixture';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
vi.mock('../aiConfig', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getAiConfig: vi.fn(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' })) };
});

import { getAiConfig } from '../aiConfig';
import { compileGameStatePrompt, queryAiEnactor } from '../gemini';

const ZOMBIFY = { instanceId: 'ai_zombify', owner: 'ai', name: 'Zombify', typeLine: 'Sorcery', manaCost: '{3}{B}', cmc: 4,
  rulesText: 'Return target creature card from your graveyard to the battlefield.', counters: {} };

beforeEach(() => {
  getAiConfig.mockImplementation(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' }));
});

describe('the graveyards carry ids', () => {
  it('every graveyard card is listed with the id a target names, and a reanimation spell says so', () => {
    const prompt = compileGameStatePrompt(podState({
      aiHand: [ZOMBIFY], aiGraveyard: [bears('ai_g_bears', 'ai')], playerGraveyard: [bears('player_g_bears', 'player')]
    }), 'jace');
    const section = prompt.slice(prompt.indexOf('-- GRAVEYARDS'), prompt.indexOf('-- EXILE ZONE --'));
    expect(section).toContain('Your Graveyard (AI): [ID: ai_g_bears] "Grizzly Bears"');
    expect(section).toContain('[ID: player_g_bears] "Grizzly Bears"');
    expect(section).toContain('[ID: ai2_g1] "Murder"');
    expect(prompt).toMatch(/\[ID: ai_zombify\] "Zombify"[^\n]*Cast target: pass targetCardId as the \[ID\] of a creature card in your graveyard/);
  });
});

describe('the stack says which item is on top and whom it aims at', () => {
  it('one top, one bottom, and a seat target reads as YOU or as the seat', () => {
    const trig = (id, target) => ({ instanceId: id, controller: 'player', targetCardId: target,
      card: { instanceId: `${id}_card`, name: 'Archon of Cruelty ETB Trigger', typeLine: 'Triggered Ability', isTrigger: true, manaCost: '',
        rulesText: 'Whenever this creature enters or attacks, target opponent sacrifices a creature or planeswalker of their choice, discards a card, and loses 3 life. You draw a card and gain 3 life.' } });
    const prompt = compileGameStatePrompt(podState({
      activePlayer: 'player', priorityPlayer: 'ai',
      stack: [trig('t_bottom', 'ai'), trig('t_middle', 'ai2'), { instanceId: 's_bolt', controller: 'player', card: bolt('player_bolt', 'player'), targetCardId: 'ai_bear' }]
    }), 'jace');
    const lines = prompt.split('\n').filter(l => /^\[Position \d/.test(l));
    expect(lines).toHaveLength(3);
    expect(lines.filter(l => l.includes('(Top of Stack)'))).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[Position 3 \(Top of Stack\)\] \[ID: s_bolt\].*\| Target: ai_bear$/);
    expect(lines[1]).toMatch(/^\[Position 2 \(below the top\)\] \[ID: t_middle\].*\| Target: .* \(seat "ai2"\)$/);
    expect(lines[2]).toMatch(/^\[Position 1 \(Bottom of Stack\)\] \[ID: t_bottom\].*\| Target: YOU \(seat "ai"\)$/);
  });
});

describe('the enactor', () => {
  it('reads a reply that IS the mutation list', async () => {
    const reply = [{ type: 'CREATE_TOKEN', controller: 'player', name: 'Gnome', typeLine: 'Artifact Creature — Gnome', power: 1, toughness: 1, amount: 3 }];
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => '',
      json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) }));
    const state = podState();
    const item = { instanceId: 'trigger_hulk', controller: 'player',
      card: { name: 'Threefold Thunderhulk Attack Trigger', typeLine: 'Triggered Ability', isTrigger: true, rulesText: 'Create Gnomes.' } };
    const parsed = await queryAiEnactor('k', state, item, {});
    expect(parsed).toEqual({ mutations: reply });
  });
});
