// 0.7.0 P1 — the two engine answers the coverage report gained so it could
// stop giving one verdict per CARD where the question is about a CLAUSE.
//
// Both are "ask the owning rung" shims and both exist for the same reason:
// §1a's recurring trap, where the report over- or under-counts because it does
// not know which rung owns a sentence. A shim like this is only worth anything
// if it cannot drift from the rung it speaks for, so each test below pins the
// shim against the behaviour of the real machine rather than against a
// remembered answer.
//
// Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { staticClauseServed, ownsStaticGrant, computeStatics } from '../statics';
import { vanishingCounterType } from '../events';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `p1_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

// Lightning Greaves: one sentence the attach scan reads, one it does not.
const GREAVES = 'Equipped creature has haste and shroud.\nEquip {0}';
// Combat Research is the shape that made this necessary: a static sentence the
// scan CAN read sitting beside two it cannot.
const COMBAT_RESEARCH = 'Enchant creature\nEnchanted creature gets +1/+0.\n' +
  'Enchanted creature has "Whenever this creature deals combat damage to a player, draw a card."\n' +
  'As long as enchanted creature is legendary, it gets +1/+1 and has ward {1}.';

describe('P1 — staticClauseServed is ownsStaticGrant at the right granularity', () => {
  it('agrees with the card-level answer when the card has ONE static sentence', () => {
    const greaves = card('Lightning Greaves', 'Artifact — Equipment', GREAVES);
    expect(ownsStaticGrant(greaves)).toBe(true);
    expect(staticClauseServed(greaves, 'Equipped creature has haste and shroud.')).toBe(true);
  });

  it('separates the readable sentence from its unreadable siblings', () => {
    const cr = card('Combat Research', 'Enchantment — Aura', COMBAT_RESEARCH);
    // The card-level answer is TRUE — which is right for a bucket and is
    // exactly why it was wrong for a row: it marked all three siblings served.
    expect(ownsStaticGrant(cr)).toBe(true);

    expect(staticClauseServed(cr, 'Enchanted creature gets +1/+0.')).toBe(true);
    // EDHREC cluster 142 — the quoted trigger is delivered for the host now.
    expect(staticClauseServed(cr,
      'Enchanted creature has "Whenever this creature deals combat damage to a player, draw a card."')).toBe(true);
    // 0.7.0 P6 — the conditional clause became EXPRESSIBLE: `legendary` is in
    // the closed HOST_CONDITIONS vocabulary, so the scan reads it and grants
    // the +1/+1 to a legendary host. (The `ward {1}` still is not served, which
    // is why unclaimedStaticRestriction keeps the CARD refused.)
    expect(staticClauseServed(cr,
      'As long as enchanted creature is legendary, it gets +1/+1 and has ward {1}.')).toBe(true);
    // A condition the vocabulary does NOT know still answers false.
    expect(staticClauseServed(cr,
      'As long as enchanted creature is enchanted by two other Auras, it gets +5/+5.')).toBe(false);
  });

  it('is silent on an empty or missing clause rather than answering for the card', () => {
    const cr = card('Combat Research', 'Enchantment — Aura', COMBAT_RESEARCH);
    expect(staticClauseServed(cr, '')).toBe(false);
    expect(staticClauseServed(cr, null)).toBe(false);
    expect(staticClauseServed(null, 'Enchanted creature gets +1/+0.')).toBe(false);
  });

  it('what it claims, computeStatics actually grants — the no-drift contract', () => {
    // The point of a shared answer is that the report and the game cannot
    // disagree. Drive the real scan and check the grant is there.
    const host = card('Bear', 'Creature — Bear', '', { instanceId: 'p1_host', power: 2, toughness: 2 });
    const greaves = card('Lightning Greaves', 'Artifact — Equipment', GREAVES,
      { instanceId: 'p1_greaves', attachedTo: 'p1_host' });
    const rec = computeStatics({ playerBattlefield: [greaves, host], aiBattlefield: [] }).get('p1_host');
    expect(rec.grantedKeywords).toEqual(expect.arrayContaining(['haste', 'shroud']));
  });

  it('EXPRESSIBLE and APPLIES-HERE are different questions', () => {
    // 0.7.0 P6 sharpened this pair, and the distinction is the whole reason the
    // probe host satisfies every condition: `staticClauseServed` asks whether
    // the SENTENCE can be read, while the scan asks whether it applies to THIS
    // host. A non-legendary Bear gets nothing from a legendary-gated clause,
    // and the clause is still perfectly readable.
    const host = card('Bear', 'Creature — Bear', '', { instanceId: 'p1_host2', power: 2, toughness: 2 });
    const aura = card('Combat Research', 'Enchantment — Aura',
      'As long as enchanted creature is legendary, it gets +1/+1 and has ward {1}.',
      { instanceId: 'p1_aura2', attachedTo: 'p1_host2' });
    expect(staticClauseServed(aura, aura.rulesText)).toBe(true);
    const rec = computeStatics({ playerBattlefield: [aura, host], aiBattlefield: [] }).get('p1_host2');
    expect(rec?.powerDelta || 0).toBe(0);
    expect(rec?.grantedKeywords || []).toEqual([]);
  });

  it('an unreadable clause grants nothing, and says so', () => {
    // The inverse of the contract, which P6 must not weaken: a condition the
    // closed vocabulary does not know grants NOTHING, on any host.
    const host = card('Bear', 'Legendary Creature — Bear', '',
      { instanceId: 'p1_host3', power: 2, toughness: 2 });
    const aura = card('Probe Aura', 'Enchantment — Aura',
      'As long as enchanted creature is enchanted by two other Auras, it gets +5/+5.',
      { instanceId: 'p1_aura3', attachedTo: 'p1_host3' });
    expect(staticClauseServed(aura, aura.rulesText)).toBe(false);
    const rec = computeStatics({ playerBattlefield: [aura, host], aiBattlefield: [] }).get('p1_host3');
    expect(rec?.powerDelta || 0).toBe(0);
  });
});

describe('P1 — vanishingCounterType speaks for the machine that runs vanishing', () => {
  it('reads both keywords and their counter types', () => {
    expect(vanishingCounterType(card('Deep Forest Hermit', 'Creature — Squirrel Druid',
      'Vanishing 3 (This creature enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)'))).toBe('time');
    expect(vanishingCounterType(card('Chronosavant', 'Creature — Giant',
      'Fading 3 (This creature enters with three fade counters on it.)'))).toBe('fade');
  });

  it('answers null for a card with neither, including one that merely counts', () => {
    expect(vanishingCounterType(card('Sol Ring', 'Artifact', '{T}: Add {C}{C}.'))).toBeNull();
    // "time" appears in plenty of text that is not vanishing; the keyword is
    // what gates the machine, so the predicate must be keyword-anchored.
    expect(vanishingCounterType(card('Probe', 'Creature — Probe',
      'At the beginning of your upkeep, remove a time counter from target permanent.'))).toBeNull();
    expect(vanishingCounterType(null)).toBeNull();
  });
});
