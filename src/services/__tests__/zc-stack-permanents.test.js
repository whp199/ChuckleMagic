// 0.7.13 — identical permanents collapse into one stack, the way Arena does.
//
// The rendering is the easy half. These pin the identity rule, which is the
// hard half and the one that can be wrong silently: a stack that merges two
// permanents differing in something the player needed to see is a lie with a
// count badge on it.

import { describe, it, expect } from 'vitest';
import { stackKey, stackPermanents } from '../stackPermanents';

const token = (id, over = {}) => ({
  instanceId: id, owner: 'ai', name: 'Zombie', typeLine: 'Creature — Zombie',
  power: '2', toughness: '2', color: 'black', manaCost: '', cmc: 0,
  imageUrl: '', rulesText: '', tapped: false, counters: 0,
  summoningSickness: false, isToken: true, ...over
});

const groups = (cards, field = cards) => stackPermanents(cards, field);

describe('0.7.13 — what stacks', () => {
  it('four tokens from one batch collapse to one group of four', () => {
    const g = groups([token('a'), token('b'), token('c'), token('d')]);
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(4);
    expect(g[0].rep.instanceId).toBe('a');
  });

  it('stacks REAL cards too — five untapped Forests are one row, as in Arena', () => {
    // This is where most of the screen space actually is. It is safe for the
    // same reason tokens are: everything a player tracks separately about two
    // Forests (tapped, attached, counters) is a FIELD, and every field splits.
    const forest = (id, over) => ({ ...token(id), isToken: false, name: 'Forest', typeLine: 'Basic Land — Forest', power: null, toughness: null, ...over });
    const g = groups([forest('a'), forest('b'), forest('c'), forest('d'), forest('e')]);
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(5);
  });

  it('...and one tapped Forest stands alone, because that is a difference', () => {
    const forest = (id, over) => ({ ...token(id), isToken: false, name: 'Forest', typeLine: 'Basic Land — Forest', power: null, toughness: null, ...over });
    const g = groups([forest('a'), forest('b'), forest('c', { tapped: true })]);
    expect(g.map(x => x.count)).toEqual([2, 1]);
  });

  it('never stacks a commander with an ordinary copy', () => {
    // `isCommander` is a field, so this falls out of the denylist for free.
    const cmdr = { ...token('a'), isToken: false, name: 'Lathril', isCommander: true };
    const plain = { ...token('b'), isToken: false, name: 'Lathril' };
    expect(groups([cmdr, plain])).toHaveLength(2);
  });

  it('keeps the arranged order, a group taking its FIRST member\'s place', () => {
    // 0.7.3 S8's drag invariant: array order is presentation, and the player
    // arranged it.
    const cards = [token('z1'), { ...token('bear'), name: 'Bear', isToken: false }, token('z2')];
    const g = groups(cards);
    expect(g.map(x => x.rep.instanceId)).toEqual(['z1', 'bear']);
    expect(g[0].count).toBe(2);
  });
});

describe('0.7.13 — what SPLITS a stack, which is everything', () => {
  const splitsOn = (over) => {
    const cards = [token('a'), token('b', over)];
    const g = groups(cards);
    return g.length === 2;
  };

  it.each([
    ['tapping one', { tapped: true }],
    ['a +1/+1 counter', { counters: { '+1/+1': 1 } }],
    ['attacking', { attacking: true }],
    ['blocking a different attacker', { blocking: 'atk9' }],
    ['marked damage', { damageMarked: 2 }],
    ['an until-end-of-turn pump', { tempPower: 2, tempToughness: 2 }],
    ['a granted keyword', { flying: true, tempGrants: ['flying'] }],
    ['summoning sickness — this turn\'s mints vs last turn\'s', { summoningSickness: true }],
    ['a different name', { name: 'Soldier' }],
    ['a different size', { power: '3' }],
    ['an animated type line', { typeLine: 'Creature — Zombie Elemental' }]
  ])('%s', (_label, over) => {
    expect(splitsOn(over)).toBe(true);
  });

  it('splits on a field NOBODY HAS THOUGHT OF YET', () => {
    // This is the denylist doing its job. An allowlist of
    // "name, P/T, tapped, counters" would merge these two and hide the
    // difference behind a count badge.
    expect(splitsOn({ someFutureFieldAddedInV9: 'x' })).toBe(true);
  });

  it('does NOT split on counters written three different ways', () => {
    // 0, {} and {'+1/+1': 0} are the same game state.
    const g = groups([token('a', { counters: 0 }), token('b', { counters: {} }),
                      token('c', { counters: { '+1/+1': 0 } })]);
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(3);
  });

  it('never collapses a token something is attached to', () => {
    const equip = { instanceId: 'eq', name: 'Bonesplitter', typeLine: 'Artifact — Equipment', attachedTo: 'b' };
    const field = [token('a'), token('b'), equip];
    const g = groups([token('a'), token('b')], field);
    expect(g).toHaveLength(2);
    expect(stackKey(token('b'), field)).toBeNull();
  });

  it('re-merges once the difference goes away', () => {
    // Tap one, then untap it: the stack comes back with no merge code, because
    // the key is derived and not stored.
    const tapped = [token('a'), token('b', { tapped: true })];
    expect(groups(tapped)).toHaveLength(2);
    const untapped = tapped.map(c => ({ ...c, tapped: false }));
    expect(groups(untapped)).toHaveLength(1);
  });

  it('three tokens blocking the SAME attacker stay one group', () => {
    // Field-equal, so one assignment line is drawn instead of three coincident
    // ones — visually identical. Blocking DIFFERENT attackers splits, above.
    const g = groups([token('a', { blocking: 'atk1' }), token('b', { blocking: 'atk1' }),
                      token('c', { blocking: 'atk1' })]);
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(3);
  });
});

describe('0.7.13 — a stack is a VIEW', () => {
  it('every member is preserved, so nothing is lost', () => {
    const cards = [token('a'), token('b'), token('c')];
    const g = groups(cards);
    expect(g[0].members.map(c => c.instanceId)).toEqual(['a', 'b', 'c']);
  });

  it('rep is a real member of the battlefield, not a synthetic card', () => {
    const cards = [token('a'), token('b')];
    expect(cards).toContain(groups(cards)[0].rep);
  });

  it('handles an empty and a missing field without throwing', () => {
    expect(stackPermanents([], [])).toEqual([]);
    expect(stackPermanents(undefined, undefined)).toEqual([]);
    expect(stackKey(null)).toBeNull();
  });
});

// 0.8.5 — the entry ordinal is identity, not state. The legend rule
// (a745b3f) stamps `enteredAt` on every arrival; the 0.8.5 gate found the
// koma-each-upkeep and multi-attacker-blocks DOM captures had lost their "×3"
// and "×2" badges — two tokens of one mint now differed in a field this
// file's one-field denylist did not know. The denylist is the shared
// IDENTITY_FIELDS now, and these pins go through the REAL funnel (a mint and
// an entry), which the older pins above never did.
import {progressPhase} from '../gameEngine';
import { IDENTITY_FIELDS, withoutIdentity } from '../../engine/identity';
import { applyMutations, enterBattlefield } from '../../engine/mutations';

const bare = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, ...over
});

describe('0.8.5 — the entry ordinal never splits a stack', () => {
  it('the identity fields are exactly the id and the entry ordinal, and nothing else', () => {
    expect([...IDENTITY_FIELDS]).toEqual(['instanceId', 'enteredAt']);
    expect(withoutIdentity({ instanceId: 'x', enteredAt: 7, name: 'Forest' })).toEqual({ name: 'Forest' });
  });

  it('two tokens that differ only in enteredAt are one slot', () => {
    expect(stackKey(token('a', { enteredAt: 11 }))).toBe(stackKey(token('b', { enteredAt: 12 })));
  });

  it('a mint of two tokens through the applier is ONE group of two (the gate\'s repro)', () => {
    const s = applyMutations(bare(), [{
      type: 'CREATE_TOKEN', controller: 'ai', name: 'Zombie Token', typeLine: 'Token Creature — Zombie',
      power: 2, toughness: 2, color: 'black', amount: 2
    }], { tokensData: [] });
    const zombies = s.aiBattlefield.filter(c => /Zombie/.test(c.name));
    expect(zombies).toHaveLength(2);
    // the two DO carry different ordinals — that is what the stack must ignore
    expect(zombies[0].enteredAt).not.toBe(zombies[1].enteredAt);
    const g = stackPermanents(zombies, s.aiBattlefield);
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(2);
  });

  it('different entry-turn eligibility splits permanents until the turn passes', () => {
    const forest = (id) => ({ instanceId: id, owner: 'player', name: 'Forest', typeLine: 'Basic Land — Forest',
      rulesText: '({T}: Add {G}.)', tapped: false, counters: 0, cmc: 0, manaCost: '', summoningSickness: false });
    let s = enterBattlefield(bare(), forest('player_f1'), 'player', { tokensData: [] });
    s = enterBattlefield({ ...s, turnNumber: 6 }, forest('player_f2'), 'player', { tokensData: [] });
    const forests = s.playerBattlefield.filter(c => c.name === 'Forest');
    expect(forests).toHaveLength(2);
    expect(stackPermanents(forests, s.playerBattlefield)).toHaveLength(2);
    s=progressPhase({...s,currentPhase:'end'});
    expect(s.playerBattlefield.every(c=>c.enteredTurn===undefined)).toBe(true);
    expect(stackPermanents(s.playerBattlefield,s.playerBattlefield)).toHaveLength(1);
  });
});
