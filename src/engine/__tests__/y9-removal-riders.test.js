// 0.4.2 — the generic-removal entry was silently eating riders.
//
// `generic-removal` destroys ONE permanent and does nothing else. It guarded
// that with a hand-written NAME list ("beast within", "putrefy", "abrupt
// decay") — the implement-cards-not-card-text anti-pattern this project moved
// away from in 0.3.0 — and the list was incomplete. Five top-200 cards slipped
// through and had a real rider dropped:
//
//   Anguished Unmaking  "You lose 3 life."       → the caster got free removal
//   Feed the Swarm      "You lose life equal…"   → the caster got free removal
//   Swords to Plowshares"…gains life equal…"     → the victim lost their life
//   Pongify             the 3/3 Ape token        → the victim lost their token
//   Stroke of Midnight  the 1/1 Human token      → the victim lost their token
//
// Each is the Ruinous Ultimatum failure in friendlier clothes: the card
// reports success while handing somebody a strictly better deal than the one
// printed. This is the §1a case where refusing to over-claim LOWERS the
// coverage number and that is the pass condition, not a regression.

import { describe, it, expect } from 'vitest';
import { matchEffect, removalRiders, getEffectTargetSpec } from '../effects';
import { compiledSpellEffects, toMutations } from '../abilities';

const spell = (name, rulesText, typeLine = 'Instant', manaCost = '{W}') =>
  ({ name, typeLine, manaCost, rulesText, instanceId: `s_${name}` });

const swords = spell('Swords to Plowshares',
  'Exile target creature. Its controller gains life equal to its power.');
const pongify = spell('Pongify',
  "Destroy target creature. It can't be regenerated. Its controller creates a 3/3 green Ape creature token.", 'Instant', '{U}');
const anguished = spell('Anguished Unmaking',
  'Exile target nonland permanent. You lose 3 life.', 'Instant', '{1}{W}{B}');
const pathToExile = spell('Path to Exile',
  'Exile target creature. Its controller may search their library for a basic land card, put that card onto the battlefield tapped, then shuffle.');
const plainRemoval = spell('Murder', 'Destroy target creature.', 'Instant', '{1}{B}{B}');
const rollick = spell('Deadly Rollick',
  'If you control a commander, you may cast this spell without paying its mana cost.\nExile target creature.', 'Instant', '{3}{B}');

// A 4/4 the spell is aimed at, controlled by the PLAYER, cast by the AI.
const state = () => ({
  playerBattlefield: [{ instanceId: 'T', name: 'Serra Angel', typeLine: 'Creature — Angel', power: '4', toughness: '4' }],
  aiBattlefield: [], stack: []
});
const muts = (card) => compiledSpellEffects(card)
  .flatMap(a => toMutations(a, { controller: 'ai', sourceCard: card, targetId: 'T', state: state() }));

describe('what the registry entry may still claim', () => {
  it('keeps plain removal with no rider at all', () => {
    expect(matchEffect(plainRemoval)?.id).toBe('generic-removal');
    expect(removalRiders(plainRemoval)).toEqual([]);
  });

  it('keeps a card whose only rider is an alternative COST — the cast flow owns it', () => {
    expect(removalRiders(rollick)).toEqual([]);
    expect(matchEffect(rollick)?.id).toBe('generic-removal');
  });

  it('ignores "can\'t be regenerated" — there is no regeneration to prevent', () => {
    expect(removalRiders(spell('X', "Destroy target creature. It can't be regenerated."))).toEqual([]);
  });
});

describe('what it must now decline', () => {
  it('declines a card that costs its caster life', () => {
    expect(matchEffect(anguished)?.id).not.toBe('generic-removal');
  });

  it('declines a card that compensates its victim', () => {
    [swords, pongify, pathToExile].forEach(c => {
      expect(matchEffect(c)?.id).not.toBe('generic-removal');
    });
  });

  it('still exposes a target spec after declining — the UI and canRespond need it', () => {
    // Tying the spec to registry membership meant Swords lost its
    // click-to-target spec the moment the entry stopped claiming it.
    const spec = getEffectTargetSpec(swords);
    expect(spec).toBeTruthy();
    expect(spec.legal({ typeLine: 'Creature — Bear' })).toBe(true);
    expect(spec.legal({ typeLine: 'Basic Land — Forest' })).toBe(false);
  });
});

describe('and the compiled rung now does them CORRECTLY', () => {
  it('Swords gives the victim life equal to the creature\'s power', () => {
    // The four-seat series, step 1B — the victim's controller is written as the
    // LOWERCASE seat id (the applier reads both spellings; the capitalised token
    // was the two-seat form that charges the human for a third seat's creature).
    expect(muts(swords)).toEqual([
      { type: 'MOVE_CARD', cardId: 'T', to: 'exile' },
      { type: 'CHANGE_LIFE', target: 'player', amount: 4 }
    ]);
  });

  it('Anguished Unmaking charges the CASTER, not the victim', () => {
    const m = muts(anguished);
    expect(m).toContainEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -3 });
  });

  it('Pongify gives the token to the VICTIM, not the caster', () => {
    const token = muts(pongify).find(m => m.type === 'CREATE_TOKEN');
    expect(token).toBeTruthy();
    expect(token.controller).toBe('player');   // the AI cast it; the player owned the creature
  });

  // 0.4.3 Z1 changed this deliberately. Y9's assertion was that Path to Exile
  // must not resolve as FREE REMOVAL — the rider had to be honoured or the
  // card had to decline — and that is still the assertion; what changed is
  // that the rider can now be honoured, so declining is no longer the only
  // honest answer available.
  it('Path to Exile now compiles, with its rider intact and addressed to the VICTIM', () => {
    const effects = compiledSpellEffects(pathToExile).flatMap(a => a.effects || []);
    expect(effects.map(e => e.kind)).toEqual(['exileTarget', 'search']);

    const search = effects.find(e => e.kind === 'search');
    // The whole point of the milestone: the searcher is the controller of the
    // exiled creature, never the caster.
    expect(search.who).toBe('targetController');
    // "MAY search" — a decline is a serviced request, not a failure.
    expect(search.optional).toBe(true);
    expect(search.filter).toEqual({ types: ['land'], basicOnly: true });
    expect(search.destination).toBe('battlefield');
    expect(search.tapped).toBe(true);
  });

  it('Assassin\'s Trophy fetches UNTAPPED — the destination is read, never assumed', () => {
    // Near-identical text to Path to Exile with one word different, which is
    // the 0.3.4 V1 rule this engine keeps being punished for relaxing.
    const trophy = spell("Assassin's Trophy",
      'Destroy target permanent an opponent controls. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.',
      'Instant', '{B}{G}');
    const search = compiledSpellEffects(trophy)
      .flatMap(a => a.effects || []).find(e => e.kind === 'search');
    expect(search.tapped).toBe(false);
    expect(search.who).toBe('targetController');
  });
});
