// 0.7.10 Y1 — animation, and the reported game it comes from.
//
// "Cyberdrive Awakener did not let me attack with my mana rocks." The card
// reads "When this creature enters, each noncreature artifact you control
// becomes a 4/4 artifact creature until end of turn", and from the saved log
// the enactor understood it completely:
//
//   thoughtProcess: "It affects all noncreature artifacts controlled by the
//     active player: Talisman of Indulgence, Geth's Grimoire, Mind's Eye, and
//     Dimir Signet. Each becomes a 4/4 artifact creature until end of turn
//     (and gains flying from Cyberdrive Awakener's static ability).
//     Continuous animation effects are tracked by the game engine's layer
//     system."
//   mutations: [ { type: "LOG_MESSAGE", ... } ]
//
// Right four permanents, right stats, right duration, right source for the
// flying — and one log line, because no verb existed. This file is about the
// verb, not the model.
//
// The teardown is deliberately NOT re-implemented here: `stripUntilEndOfTurn`
// has restored originalTypeLine/originalPower/originalToughness since 0.7.9
// W8. The last describe block proves the new `do` and the old `undo` agree,
// which is the pairing that actually has to hold.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { stripUntilEndOfTurn } from '../temporary';
import { canDeclareAttacker, getStats, hasKeyword, hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';
import { tokenCopySpec } from '../tokens';
import { progressPhase } from '../../services/gameEngine';
import { realCard } from './real-cards';

const onField = (key, id, over = {}) => ({
  ...realCard(key, { instanceId: id, owner: 'player' }),
  tapped: false, summoningSickness: false, ...over
});

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 6, ...over
});

const find = (s, id, side = 'playerBattlefield') => (s[side] || []).find(c => c.instanceId === id);

describe('Y1 — a mana rock animated by Cyberdrive can attack', () => {
  const rock = () => onField('sol ring', 'rock');

  it('becomes a creature with the base power and toughness it was given', () => {
    const s = applyMutations(state({ playerBattlefield: [rock()] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4 }], 'player', {});
    const c = find(s, 'rock');
    expect(c.typeLine.toLowerCase()).toContain('creature');
    expect(c.typeLine.toLowerCase()).toContain('artifact');
    expect(getStats(c)).toEqual({ power: 4, toughness: 4 });
  });

  it('and is a legal attacker — the actual reported complaint', () => {
    const before = rock();
    expect(canDeclareAttacker(before).ok).toBe(false);   // not a creature yet
    const s = applyMutations(state({ playerBattlefield: [before] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4 }], 'player', {});
    expect(canDeclareAttacker(find(s, 'rock')).ok).toBe(true);
  });

  it('a rock that entered THIS turn still cannot attack — no free haste', () => {
    // CR 302.6 is about how long you have controlled the permanent, not how
    // long it has been a creature. Cyberdrive grants no haste, so a Dimir
    // Signet cast the same turn stays home; the prompt says so explicitly
    // because a model that "helpfully" adds haste would be inventing text.
    const fresh = onField('sol ring', 'fresh', { summoningSickness: true });
    const s = applyMutations(state({ playerBattlefield: [fresh] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['fresh'], power: 4, toughness: 4 }], 'player', {});
    expect(canDeclareAttacker(find(s, 'fresh')).ok).toBe(false);
  });

  it('animates every id in one mutation, and names them all in one log line', () => {
    const s = applyMutations(
      state({ playerBattlefield: [onField('sol ring', 'a'), onField('dimir signet', 'b'), onField('grizzly bears', 'c')] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['a', 'b'], power: 4, toughness: 4 }], 'player', {});
    expect(getStats(find(s, 'a'))).toEqual({ power: 4, toughness: 4 });
    expect(getStats(find(s, 'b'))).toEqual({ power: 4, toughness: 4 });
    // The bystander is untouched: the id list is the whole restriction.
    expect(find(s, 'c').originalPower).toBeUndefined();
    const line = s.logHistory.join('\n');
    expect(line).toMatch(/"Sol Ring"/);
    expect(line).toMatch(/"Dimir Signet"/);
    expect(line).toMatch(/4\/4/);
  });

  it('says NOTHING when no id matched — silence beats a false claim', () => {
    const s = applyMutations(state({ playerBattlefield: [onField('sol ring', 'rock')] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['ghost'], power: 4, toughness: 4 }], 'player', {});
    expect(s.logHistory.join('\n')).not.toMatch(/becomes? a|become /);
  });

  it('carries granted keywords through hasKeyword', () => {
    const s = applyMutations(state({ playerBattlefield: [rock()] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 3, toughness: 3, flags: ['haste', 'flying'] }], 'player', {});
    const c = find(s, 'rock');
    expect(hasKeyword(c, 'haste')).toBe(true);
    expect(hasKeyword(c, 'flying')).toBe(true);
    expect(canDeclareAttacker(c).ok).toBe(true);
  });

  it('writes a subtype onto the type line — "3/2 blue and black Elemental"', () => {
    const s = applyMutations(state({ playerBattlefield: [onField('creeping tar pit', 'land')] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['land'], power: 3, toughness: 2, subtypes: ['Elemental'] }], 'player', {});
    const c = find(s, 'land');
    expect(c.typeLine).toMatch(/Elemental/);
    expect(c.typeLine.toLowerCase()).toContain('creature');
    // Still a land — animation ADDS a type, it never replaces one (CR 205.1b).
    expect(c.typeLine.toLowerCase()).toContain('land');
  });
});

describe('Y1 — the rest of Cyberdrive follows on its own', () => {
  it('the static grants flying to what the ETB animated', () => {
    // The model's reasoning included "(and gains flying from Cyberdrive
    // Awakener's static ability)". It is right, and it means the ANIMATION is
    // the whole fix: "Other artifact creatures you control have flying" starts
    // applying the instant the rock becomes an artifact creature. Asserted
    // because if it were false, the verb would only be half the answer.
    const awakener = onField('cyberdrive awakener', 'awk');
    const s = applyMutations(state({ playerBattlefield: [awakener, onField('sol ring', 'rock')] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4 }], 'player', {});
    const rock = find(s, 'rock');
    expect(hasKeywordWithStatics(rock, 'flying', computeStatics(s))).toBe(true);
  });

  it('and it does NOT reach a rock that was never animated', () => {
    const awakener = onField('cyberdrive awakener', 'awk');
    const s = state({ playerBattlefield: [awakener, onField('sol ring', 'rock')] });
    expect(hasKeywordWithStatics(find(s, 'rock'), 'flying', computeStatics(s))).toBe(false);
  });
});

describe('Y1 — a COPY takes the printed values, not the animated ones', () => {
  // CR 707.2. Recorded as a deferred finding for crew ("a permanently animated
  // copy"), and animation would have widened it from one field to three: a
  // token copy of an animated Sol Ring, minted with no stamp of its own, could
  // never be restored by anything. Closed here because Y1 is what widened it.
  it('a token copy of an animated Sol Ring is a Sol Ring', () => {
    const s = applyMutations(state({ playerBattlefield: [onField('sol ring', 'rock')] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4 }], 'player', {});
    const spec = tokenCopySpec(find(s, 'rock'), { controller: 'player' });
    expect(spec.typeLine).toBe('Token Artifact');
    expect(spec.power).toBeNull();
    expect(spec.toughness).toBeNull();
  });

  it('and a copy of a crewed Vehicle is a Vehicle', () => {
    const ship = onField('weatherlight', 'ship');
    const s = applyMutations(state({ playerBattlefield: [ship] }),
      [{ type: 'BECOME_CREATURE', cardIds: ['ship'], sourceName: 'Weatherlight' }], 'player', {});
    expect(tokenCopySpec(find(s, 'ship'), { controller: 'player' }).typeLine)
      .toBe(`Token ${ship.typeLine}`);
  });

  it('an UNtouched creature still copies its real stats', () => {
    const spec = tokenCopySpec(onField('grizzly bears', 'bear'), { controller: 'player' });
    expect(spec.power).toBe('2');
    expect(spec.toughness).toBe('2');
  });
});

describe('Y1 review — residue does not outlive the turn ANYWHERE', () => {
  // Confirmed pre-tag by execution: a Sol Ring animated into a 4/4 that died
  // the same turn sat in the graveyard as a CREATURE-typed 4/4 for the rest
  // of the game — freshOnEntry strips on battlefield ENTRY and the
  // end-of-turn sweep reached only the two battlefields, so a card AT REST
  // was never restored. CR 121.7: off the battlefield it has its printed
  // characteristics; "return a creature card from your graveyard" was
  // offering the rock. Crew's type line had leaked this way since 0.7.0.
  // The sweep now walks every zone through the same shared teardown.
  it('an animated permanent that DIED is printed-again by end of turn', () => {
    const rock = onField('sol ring', 'rock');
    let s = applyMutations(state({ playerBattlefield: [rock] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4 }], 'player', {});
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'rock', to: 'graveyard' }], 'player', {});
    const dead = s.playerGraveyard.find(c => c.instanceId === 'rock');
    expect(dead.typeLine.toLowerCase()).toContain('creature');   // the leak, mid-turn
    const swept = progressPhase({ ...s, currentPhase: 'end', turnNumber: 3 });
    const rested = swept.playerGraveyard.find(c => c.instanceId === 'rock');
    expect(rested.typeLine).toBe(rock.typeLine);
    expect(rested.power).toBeUndefined();
    expect(rested.toughness).toBeUndefined();
    expect(rested.originalTypeLine).toBeUndefined();
  });

  it('a crewed Vehicle that died is a plain Vehicle card again too', () => {
    const ship = onField('weatherlight', 'ship');
    let s = applyMutations(state({ playerBattlefield: [ship] }),
      [{ type: 'BECOME_CREATURE', cardIds: ['ship'], sourceName: 'Weatherlight' }], 'player', {});
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ship', to: 'graveyard' }], 'player', {});
    const swept = progressPhase({ ...s, currentPhase: 'end', turnNumber: 3 });
    const rested = swept.playerGraveyard.find(c => c.instanceId === 'ship');
    expect(rested.typeLine).toBe(ship.typeLine);
    expect(rested.crewedThisTurn).toBeUndefined();
  });

  it('the sweep does not disturb counters on cards at rest', () => {
    // stripUntilEndOfTurn never touches counters — that is freshOnEntry's
    // own extra, and deleting them here would strip every suspended and
    // flashback-adjacent card in every graveyard once per turn.
    const bear = { ...onField('grizzly bears', 'bear'), counters: 3 };
    const s = state({ playerGraveyard: [bear] });
    const swept = progressPhase({ ...s, currentPhase: 'end', turnNumber: 3 });
    expect(swept.playerGraveyard[0].counters).toBe(3);
  });
});

describe('Y1 — the DO and the 0.7.9 W8 UNDO agree', () => {
  it('end of turn restores the printed type line and stats exactly', () => {
    const rock = onField('sol ring', 'rock');
    const s = applyMutations(state({ playerBattlefield: [rock] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4, flags: ['haste'] }], 'player', {});
    const cleaned = stripUntilEndOfTurn(find(s, 'rock'));
    expect(cleaned.typeLine).toBe(rock.typeLine);
    expect(cleaned.power).toBe(rock.power);
    expect(cleaned.toughness).toBe(rock.toughness);
    expect(cleaned.haste).toBeUndefined();
    expect(cleaned.originalTypeLine).toBeUndefined();
    expect(cleaned.originalPower).toBeUndefined();
    expect(cleaned.originalToughness).toBeUndefined();
  });

  it('a SECOND animation in the same turn does not overwrite the printed values', () => {
    // The bug this guards: recording `originalPower` on every application
    // means the second animation records the FIRST one's 4, and end of turn
    // hands back a permanent that was never printed. `??` records once.
    const rock = onField('sol ring', 'rock');
    let s = applyMutations(state({ playerBattlefield: [rock] }),
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4 }], 'player', {});
    s = applyMutations(s,
      [{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 7, toughness: 7 }], 'player', {});
    expect(getStats(find(s, 'rock'))).toEqual({ power: 7, toughness: 7 });
    const cleaned = stripUntilEndOfTurn(find(s, 'rock'));
    expect(cleaned.power).toBe(rock.power);
    expect(cleaned.typeLine).toBe(rock.typeLine);
  });

  it('does not disturb an already-crewed Vehicle sharing the same fields', () => {
    // BECOME_CREATURE (crew) writes originalTypeLine too. Both must survive
    // one cleanup, because they are one mechanism with two callers.
    const ship = onField('weatherlight', 'ship');
    let s = applyMutations(state({ playerBattlefield: [ship] }),
      [{ type: 'BECOME_CREATURE', cardIds: ['ship'], sourceName: 'Weatherlight' }], 'player', {});
    expect(find(s, 'ship').crewedThisTurn).toBe(true);
    const cleaned = stripUntilEndOfTurn(find(s, 'ship'));
    expect(cleaned.typeLine).toBe(ship.typeLine);
    expect(cleaned.crewedThisTurn).toBeUndefined();
  });
});
