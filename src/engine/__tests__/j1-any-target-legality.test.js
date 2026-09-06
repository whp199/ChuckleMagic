// 0.6.4 J1/J2 — the any-target rung asks the targeting layer, offers
// planeswalkers, and non-combat damage takes loyalty rather than nothing.
//
// J1 closes the one targeting site in the engine that never called canTarget.
// Measured before the fix: Warstorm Surge offered "Deal 5 to Guarded Bear" and
// "Deal 5 to Hexy Bear" while those creatures carried shroud and hexproof, and
// offered no option at all for a planeswalker on the same board.
//
// J2 is the other half of 0.6.3 H7a. That fix stopped this rung DESTROYING a
// walker outright (getStats returns toughness 0 for a card with no printed P/T,
// so `marked >= tough` was `N >= 0` — always true). It left the walker immune
// instead. CR 306.8 says damage removes that many loyalty counters.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { loyaltyOf } from '../planeswalkers';

const WARSTORM_TEXT = 'Whenever a creature you control enters, it deals damage equal to its power to any target.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `j1_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const walker = (name, loyalty, over = {}) =>
  card(name, 'Legendary Planeswalker — Daretti', '', { counters: { loyalty }, ...over });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

// Warstorm Surge is the source of the triggered ability (targeting); the
// entering creature is the source of damage (prevention and lifelink).
// https://media.wizards.com/2025/downloads/TLA_Release_Notes_06HVqa76yI/EN_MTGTLA_ReleaseNotes_20250925.pdf
const surgeItem = (controller, subject) => ({
  instanceId: 'j1_s1',
  card: {
    name: 'Warstorm Surge Trigger', typeLine: 'Triggered Ability',
    rulesText: WARSTORM_TEXT, instanceId: 'j1_s1c', isTrigger: true,
    originalCard: card('Warstorm Surge', 'Enchantment', WARSTORM_TEXT, { owner: controller, manaCost: '{5}{R}' })
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType: 'etb', subjectName: subject.name, payload: null, subject
  }
});

const SUBJECT = {
  name: 'Big Beast', typeLine: 'Creature — Beast', power: 5, toughness: 5,
  rulesText: '', manaCost: '{4}{G}', cmc: 5, color: 'G'
};

const labelsFor = (state, controller = 'player') => {
  const item = surgeItem(controller, SUBJECT);
  const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
  return res.requests?.[0]?.labels || [];
};

describe('J1 — the any-target rung asks canTarget', () => {
  it('a plain creature is offered', () => {
    const bear = card('Plain Bear', 'Creature — Bear', '', { owner: 'ai', instanceId: 'j1_plain' });
    expect(labelsFor(baseState({ aiBattlefield: [bear] })))
      .toContain('Deal 5 to "Plain Bear"');
  });

  it('a SHROUD creature is not offered', () => {
    const bear = card('Guarded Bear', 'Creature — Bear', 'Shroud', { owner: 'ai', instanceId: 'j1_shroud' });
    expect(labelsFor(baseState({ aiBattlefield: [bear] })))
      .not.toContain('Deal 5 to "Guarded Bear"');
  });

  it('an opposing HEXPROOF creature is not offered', () => {
    const bear = card('Hexy Bear', 'Creature — Bear', 'Hexproof', { owner: 'ai', instanceId: 'j1_hexy' });
    expect(labelsFor(baseState({ aiBattlefield: [bear] })))
      .not.toContain('Deal 5 to "Hexy Bear"');
  });

  it('YOUR OWN hexproof creature is still offered — hexproof stops opponents only', () => {
    const bear = card('My Bear', 'Creature — Bear', 'Hexproof', { owner: 'player', instanceId: 'j1_mine' });
    expect(labelsFor(baseState({ playerBattlefield: [bear] })))
      .toContain('Deal 5 to "My Bear"');
  });

  it('targeting checks protection against Warstorm Surge even when the creature is green', () => {
    const bear = card('Red Ward Bear', 'Creature — Bear', 'Protection from red', { owner: 'ai', instanceId: 'j1_pro' });
    expect(labelsFor(baseState({ aiBattlefield: [bear] })))
      .not.toContain('Deal 5 to "Red Ward Bear"');
  });

  it('protection from the green damage source does not prevent the red ability targeting it', () => {
    const bear = card('Green Ward Bear', 'Creature — Bear', 'Protection from green', { owner: 'ai' });
    expect(labelsFor(baseState({ aiBattlefield: [bear] }))).toContain('Deal 5 to "Green Ward Bear"');
  });

  it('a planeswalker IS offered — it never was before', () => {
    const daretti = walker('Daretti, Scrap Savant', 3, { owner: 'ai', instanceId: 'j1_daretti' });
    expect(labelsFor(baseState({ aiBattlefield: [daretti] })))
      .toContain('Deal 5 to "Daretti, Scrap Savant"');
  });

  it('both faces are still offered when no permanent is legal', () => {
    const bear = card('Guarded Bear', 'Creature — Bear', 'Shroud', { owner: 'ai', instanceId: 'j1_only' });
    const labels = labelsFor(baseState({ aiBattlefield: [bear] }));
    expect(labels).toEqual(['Deal 5 to the AI', 'Deal 5 to yourself']);
  });
});

describe('J2 — damage to a planeswalker removes loyalty (CR 306.8)', () => {
  const damage = (state, cardId, amount) =>
    applyMutations(state, [{ type: 'DAMAGE_CREATURE', cardId, amount, sourceName: 'Shivan Hellkite' }], 'player', {});

  it('takes loyalty rather than doing nothing', () => {
    const daretti = walker('Daretti, Scrap Savant', 3, { owner: 'ai', instanceId: 'j2_d' });
    const next = damage(baseState({ aiBattlefield: [daretti] }), 'j2_d', 2);
    expect(loyaltyOf(next.aiBattlefield[0])).toBe(1);
  });

  it('never goes below zero', () => {
    const daretti = walker('Daretti, Scrap Savant', 3, { owner: 'ai', instanceId: 'j2_d2' });
    const next = damage(baseState({ aiBattlefield: [daretti] }), 'j2_d2', 9);
    expect(loyaltyOf(next.aiBattlefield[0])).toBe(0);
  });

  it('logs the loyalty lost and what remains', () => {
    const daretti = walker('Daretti, Scrap Savant', 3, { owner: 'ai', instanceId: 'j2_d3' });
    const next = damage(baseState({ aiBattlefield: [daretti] }), 'j2_d3', 1);
    expect(next.logHistory.join('\n')).toMatch(/loses 1 loyalty \(2 remaining\)/);
  });

  it('does NOT destroy the walker outright — the H7a regression stays closed', () => {
    const daretti = walker('Daretti, Scrap Savant', 3, { owner: 'ai', instanceId: 'j2_d4' });
    const next = damage(baseState({ aiBattlefield: [daretti], aiGraveyard: [] }), 'j2_d4', 1);
    expect(next.aiBattlefield.map(c => c.name)).toContain('Daretti, Scrap Savant');
    expect(next.aiGraveyard || []).toHaveLength(0);
  });

  // 0.6.4 J2b — found by DRIVING the natural path, not by reading the patch.
  // A walker minted onto the battlefield without going through enterBattlefield
  // (the scenario loader, and any other direct-placement route) carries its
  // printed `loyalty` string and no loyalty COUNTERS. `loyaltyOf` read that as
  // zero, so one damage took it to zero and the SBA swept it: measured, Shivan
  // Hellkite's {1}{R} destroyed a 3-loyalty Daretti outright. That is 0.6.3
  // H7's defect — one damage annihilating a planeswalker — through a new door,
  // and the COMBAT path had the identical hole.
  it('establishes printed loyalty before subtracting, for an unstamped walker', () => {
    const raw = card('Daretti, Scrap Savant', 'Legendary Planeswalker — Daretti', '',
      { owner: 'ai', instanceId: 'j2_raw', counters: 0, loyalty: '3' });
    const next = damage(baseState({ aiBattlefield: [raw] }), 'j2_raw', 1);
    expect(loyaltyOf(next.aiBattlefield[0])).toBe(2);
  });

  it('a walker legitimately AT zero is not re-stamped back to printed loyalty', () => {
    const spent = walker('Daretti, Scrap Savant', 0, { owner: 'ai', instanceId: 'j2_zero', loyalty: '3' });
    const next = damage(baseState({ aiBattlefield: [spent] }), 'j2_zero', 1);
    expect(loyaltyOf(next.aiBattlefield[0])).toBe(0);
  });

  it('a non-creature non-walker permanent still takes nothing', () => {
    const ring = card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'j2_ring' });
    const next = damage(baseState({ aiBattlefield: [ring] }), 'j2_ring', 5);
    expect(next.aiBattlefield.map(c => c.name)).toContain('Sol Ring');
    expect(next.logHistory.join('\n')).toMatch(/is not a creature/);
  });
});
