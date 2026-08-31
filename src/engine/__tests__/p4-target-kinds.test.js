// 0.7.0 P4 — two atoms whose emitters worked all along, and which nothing ever
// aimed because they were not in TARGETING_KINDS.
//
// The H7a warning that lives inside that table is about adding a kind whose
// EMITTER CANNOT SERVE it — 18 rows gained a spec, demanded a target, charged a
// cost and did nothing. These are the opposite case: `ADD_COUNTER` and
// `GRANT_TEMP` both already emit the complete effect when handed a targetId and
// nothing when not, so the precedent supports this rather than forbidding it.
//
// The dangerous half is `ownSideOnly`, and it is not optional. `opponentOnly`
// existed on its own, so "target creature YOU CONTROL" offered the whole table.
// Every other spec in the file narrows; that was the one direction that
// widened, and 0.5.0's rule is that an unread qualifier must never widen.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, triggerTargetSpec, toMutations } from '../abilities';
import { legalTargetsForSpec } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `p4_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const SNAKESKIN_VEIL = card('Snakeskin Veil', 'Instant',
  'Put a +1/+1 counter on target creature you control. It gains hexproof until end of turn.');

const ROGUES_PASSAGE = card("Rogue's Passage", 'Land',
  '{T}: Add {C}.\n{4}, {T}: Target creature can\'t be blocked this turn.');

const mine = card('Grizzly Bears', 'Creature — Bear', '',
  { instanceId: 'p4_mine', power: '2', toughness: '2', owner: 'player' });
const theirs = card('Hill Giant', 'Creature — Giant', '',
  { instanceId: 'p4_theirs', power: '3', toughness: '3', owner: 'ai' });

const board = () => ({
  playerBattlefield: [mine], aiBattlefield: [theirs],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: []
});

describe('P4 — a counter clause can be aimed, and only where the card says', () => {
  it('Snakeskin Veil now has a cast-time target spec', () => {
    expect(compiledSpellTargetSpec(SNAKESKIN_VEIL)).toBeTruthy();
  });

  it('OWN SIDE ONLY — it must not offer the opponent\'s creature', () => {
    const spec = compiledSpellTargetSpec(SNAKESKIN_VEIL);
    expect(spec.ownSideOnly).toBe(true);
    const legal = legalTargetsForSpec(board(), spec, SNAKESKIN_VEIL, 'player');
    expect(legal.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('handed a target it emits the whole spell; handed none it emits nothing', () => {
    const [ability] = compiledSpellEffects(SNAKESKIN_VEIL);
    const ctx = { controller: 'player', sourceCard: SNAKESKIN_VEIL, state: board() };
    expect(toMutations(ability, { ...ctx, targetId: null })).toEqual([]);
    const out = toMutations(ability, { ...ctx, targetId: 'p4_mine' });
    expect(out.map(m => m.type)).toEqual(expect.arrayContaining(['ADD_COUNTER', 'GRANT_TEMP']));
  });
});

describe('P4 — a SELF counter is not a target, and must stay unaimed', () => {
  it('Chasm Skulker\'s own trigger gets no target spec', () => {
    // `e.target` is truthy on a self counter — it holds the card's own name —
    // so the first draft of the table made this trigger demand a target nobody
    // supplies, and the counter never landed. The guard is the same test the
    // ADD_COUNTER emitter makes.
    const skulker = card('Chasm Skulker', 'Creature — Squid Horror',
      'Whenever you draw a card, put a +1/+1 counter on Chasm Skulker.',
      { power: '0', toughness: '1' });
    const trig = compileAbilities(skulker).find(a => a.kind === 'triggered');
    expect(trig).toBeTruthy();
    expect(triggerTargetSpec(trig)).toBeNull();
  });
});

describe('P4 — an activated grant can be aimed', () => {
  it("Rogue's Passage's ability targets a creature on either side", () => {
    const ability = compileAbilities(ROGUES_PASSAGE)
      .find(a => a.kind === 'activated' && (a.effects || []).some(e => e.kind === 'targetGrant'));
    expect(ability).toBeTruthy();
    const spec = triggerTargetSpec(ability);
    expect(spec).toBeTruthy();
    // "Target creature" with no controller qualifier — both boards are legal,
    // and making your opponent's creature unblockable is a legal (if odd) play.
    expect(spec.ownSideOnly).toBe(false);
    expect(legalTargetsForSpec(board(), spec, ROGUES_PASSAGE, 'player').map(c => c.name))
      .toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(toMutations(ability, {
      controller: 'player', sourceCard: ROGUES_PASSAGE, state: board(), targetId: 'p4_theirs'
    })).toEqual([{ type: 'GRANT_TEMP', cardIds: ['p4_theirs'], flags: ['unblockable'], protection: [] }]);
  });
});

describe('P4 — "That creature gains …" is the same sentence as "It gains …"', () => {
  it('parses the spelled-out pronoun', () => {
    const c = card('Eutropia the Twice-Favored', 'Legendary Creature — Human Wizard',
      'Constellation — Whenever an enchantment you control enters, put a +1/+1 counter on target creature. That creature gains flying until end of turn.');
    const trig = compileAbilities(c).find(a => a.kind === 'triggered');
    expect((trig.effects || []).map(e => e.kind)).toEqual(['counter', 'grantKeywordsIt']);
    // Both halves aimed at the one target the first sentence named.
    const out = toMutations(trig, {
      controller: 'player', sourceCard: c, state: board(), targetId: 'p4_mine'
    });
    expect(out.map(m => m.type)).toEqual(expect.arrayContaining(['ADD_COUNTER', 'GRANT_TEMP']));
  });
});
