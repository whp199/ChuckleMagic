// 0.6.0 E3 — the template pass: six cards from the four-decks corpus, each
// probe-verified as a single-clause gap (docs/milestones/four-decks-060.md).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, toMutations, matchesSearchFilter } from '../abilities';
import { collectReplacements } from '../replacements';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e3_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

describe('E3 — Adrix and Nev: the passive-voice token doubling', () => {
  it('registers a token multiply replacement, factor 2', () => {
    const adrix = card('Adrix and Nev, Twincasters', 'Legendary Creature — Merfolk Wizard',
      'Ward {2} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)\nIf one or more tokens would be created under your control, twice that many of those tokens are created instead.');
    const reps = collectReplacements({ playerBattlefield: [adrix], aiBattlefield: [] });
    const tokenRep = reps.find(r => r.event === 'token' && r.side === 'player');
    expect(tokenRep).toBeTruthy();
    expect(tokenRep.factor).toBe(2);
  });

  it('the active voice (Parallel Lives wording) still registers', () => {
    const pl = card('Parallel Lives', 'Enchantment',
      'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.');
    const reps = collectReplacements({ playerBattlefield: [pl], aiBattlefield: [] });
    expect(reps.find(r => r.event === 'token')?.factor).toBe(2);
  });
});

describe("E3 — Rapid Hybridization: \"That creature's controller\" is the V3 subject", () => {
  it('compiles fully: destroy + the token aimed at the victim side', () => {
    const rh = card('Rapid Hybridization', 'Instant',
      "Destroy target creature. It can't be regenerated. That creature's controller creates a 3/3 green Frog Lizard creature token.");
    const effects = compiledSpellEffects(rh).flatMap(a => a.effects || []);
    expect(effects.some(e => e.kind === 'unparsed')).toBe(false);
    expect(effects.some(e => e.kind === 'destroy')).toBe(true);
    const token = effects.find(e => e.kind === 'token');
    expect(token).toMatchObject({ power: 3, toughness: 3, subtype: 'Frog Lizard', who: 'targetController' });
  });
});

describe('E3 — Overprotect: pump and grant in one sentence', () => {
  it('emits a single GRANT_TEMP carrying both halves', () => {
    const op = card('Overprotect', 'Instant',
      'Target creature you control gets +3/+3 and gains trample, hexproof, and indestructible until end of turn.');
    const abilities = compiledSpellEffects(op);
    const muts = abilities.flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: op, targetId: 'e3_bear1', state: null }));
    const grant = muts.find(m => m.type === 'GRANT_TEMP');
    expect(grant).toBeTruthy();
    expect(grant.cardIds).toEqual(['e3_bear1']);
    expect(grant.tempPower).toBe(3);
    expect(grant.tempToughness).toBe(3);
    expect(grant.flags).toEqual(expect.arrayContaining(['trample', 'hexproof', 'indestructible']));
  });
});

describe('E3 — Snakeskin Veil: "It gains hexproof" grants the spell target', () => {
  it('compiles counter + grant, both aimed at the target', () => {
    const sv = card('Snakeskin Veil', 'Instant',
      "Put a +1/+1 counter on target creature you control. It gains hexproof until end of turn. (It can't be the target of spells or abilities your opponents control.)");
    const effects = compiledSpellEffects(sv).flatMap(a => a.effects || []);
    expect(effects.some(e => e.kind === 'unparsed')).toBe(false);
    const muts = compiledSpellEffects(sv).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: sv, targetId: 'e3_bear1', state: null }));
    expect(muts.find(m => m.type === 'ADD_COUNTER')?.cardId).toBe('e3_bear1');
    const grant = muts.find(m => m.type === 'GRANT_TEMP');
    expect(grant?.cardIds).toEqual(['e3_bear1']);
    expect(grant?.flags).toContain('hexproof');
  });
});

describe('E3 — One with the Machine: the board-max mana value draw', () => {
  it('draws cards equal to the greatest artifact mana value', () => {
    const owm = card('One with the Machine', 'Sorcery',
      'Draw cards equal to the greatest mana value among artifacts you control.');
    const state = {
      playerBattlefield: [
        card('Sol Ring', 'Artifact', '{T}: Add {C}{C}.', { cmc: 1 }),
        card('Myr Battlesphere', 'Artifact Creature — Myr Construct', '', { cmc: 7 }),
        card('Bear', 'Creature — Bear', '', { cmc: 9 })   // not an artifact — must not count
      ],
      aiBattlefield: []
    };
    const muts = compiledSpellEffects(owm).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: owm, targetId: null, state }));
    expect(muts.find(m => m.type === 'DRAW_CARDS')?.amount).toBe(7);
  });

  it('emits nothing without a board (silence beats a guess)', () => {
    const owm = card('One with the Machine', 'Sorcery',
      'Draw cards equal to the greatest mana value among artifacts you control.');
    const muts = compiledSpellEffects(owm).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: owm, targetId: null, state: null }));
    expect(muts.filter(m => m.type === 'DRAW_CARDS')).toEqual([]);
  });
});

describe('E3 — Scrapyard Recombiner: a Construct tutor', () => {
  it('the activated search compiles with a construct subtype filter', () => {
    const sr = card('Scrapyard Recombiner', 'Artifact Creature — Construct',
      'Modular 2 (This creature enters with two +1/+1 counters on it. When it dies, you may put its +1/+1 counters on target artifact creature.)\n{T}, Sacrifice an artifact: Search your library for a Construct card, reveal it, put it into your hand, then shuffle.');
    const search = compileAbilities(sr)
      .flatMap(a => a.effects || [])
      .find(e => e.kind === 'search');
    expect(search).toBeTruthy();
    expect(matchesSearchFilter(
      card('Myr Battlesphere', 'Artifact Creature — Myr Construct', ''), search.filter)).toBe(true);
    expect(matchesSearchFilter(
      card('Llanowar Elves', 'Creature — Elf Druid', ''), search.filter)).toBe(false);
  });

  it('an unrecognised subtype still refuses the search (closed list)', () => {
    const probe = card('Probe Tutor', 'Sorcery',
      'Search your library for a Lhurgoyf card, reveal it, put it into your hand, then shuffle.');
    const search = compiledSpellEffects(probe)
      .flatMap(a => a.effects || [])
      .find(e => e.kind === 'search');
    expect(search).toBeFalsy();
  });
});
