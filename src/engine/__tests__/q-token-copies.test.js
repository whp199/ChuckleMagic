// 0.7.1 Q1–Q4 — token copies (CR 707), the readable half.
//
// Before Q1 the answer to "what does a token copy of this permanent look like?"
// was written out by hand at three call sites, each rebuilding the same
// six-field literal. `tokens.js` is one definition; these tests pin what it
// carries, what it drops, and — for each new template — that the card actually
// emits what it prints.
//
// Esix itself is NOT here. It is a CR 614 replacement that SUBSTITUTES a token
// spec rather than scaling a count, needs a once-per-turn gate, an optional
// choice and a pick before the tokens exist, and none of that is in this file.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { tokenCopySpec, addTypesToLine } from '../tokens';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `q_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const board = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], ...over
});

describe('Q1 — one minter, and what it deliberately drops', () => {
  it('copies name, type line, printed P/T, colour, rules text and art (S6)', () => {
    const source = card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.',
      { power: '1', toughness: '1', color: 'green', imageUrl: 'https://img.example/elves.jpg' });
    expect(tokenCopySpec(source, { controller: 'player' })).toEqual({
      type: 'CREATE_TOKEN', controller: 'player', name: 'Llanowar Elves',
      typeLine: 'Token Creature — Elf Druid', power: '1', toughness: '1',
      color: 'green', rulesText: '{T}: Add {G}.',
      imageUrl: 'https://img.example/elves.jpg', amount: 1, custom: true
    });
  });

  it('drops counters and temp buffs, which is CR 707-faithful', () => {
    // `getStats` keeps `card.power` PRINTED and adds counters, temp deltas and
    // statics only on read, so lifting `source.power` copies the printed value
    // and nothing else — which is what a copy takes.
    const buffed = card('Bear', 'Creature — Bear', '',
      { power: '2', toughness: '2', counters: { '+1/+1': 3 }, tempPower: 5, hexproof: true });
    const spec = tokenCopySpec(buffed, { controller: 'player' });
    expect(spec.power).toBe('2');
    expect(spec.toughness).toBe('2');
    expect(spec).not.toHaveProperty('counters');
    expect(spec).not.toHaveProperty('tempPower');
    expect(spec).not.toHaveProperty('hexproof');
  });

  it('a copy of a token is still one token, not "Token Token"', () => {
    const tok = card('Elf', 'Token Creature — Elf Warrior', '',
      { power: '1', toughness: '1', isToken: true });
    expect(tokenCopySpec(tok, { controller: 'ai' }).typeLine).toBe('Token Creature — Elf Warrior');
  });

  it('returns null for a missing source rather than a token of nothing', () => {
    expect(tokenCopySpec(null, { controller: 'player' })).toBeNull();
    expect(tokenCopySpec(undefined, { controller: 'player' })).toBeNull();
  });
});

describe('Q1 — addTypesToLine keeps everything the line already said', () => {
  it('inserts before "Creature" and preserves supertypes and subtypes', () => {
    expect(addTypesToLine('Token Creature — Dinosaur', ['Artifact']))
      .toBe('Token Artifact Creature — Dinosaur');
    expect(addTypesToLine('Legendary Artifact — Vehicle', ['Creature']))
      .toBe('Legendary Artifact Creature — Vehicle');
    expect(addTypesToLine('Artifact', ['Creature'])).toBe('Artifact Creature');
  });

  it('is idempotent per type', () => {
    expect(addTypesToLine('Token Artifact Creature — Dinosaur', ['Artifact']))
      .toBe('Token Artifact Creature — Dinosaur');
  });
});

describe('Q2 — Second Harvest copies every token and nothing else', () => {
  const SECOND_HARVEST = card('Second Harvest', 'Instant',
    "For each token you control, create a token that's a copy of that permanent.");

  const run = (field) => {
    const [ability] = compiledSpellEffects(SECOND_HARVEST);
    return toMutations(ability, {
      controller: 'player', sourceCard: SECOND_HARVEST, state: board({ playerBattlefield: field })
    });
  };

  it('one copy per token, and real permanents are left alone', () => {
    const tok = (id) => card('Elf Warrior', 'Token Creature — Elf Warrior', '',
      { instanceId: id, power: '1', toughness: '1', isToken: true });
    const real = card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.',
      { instanceId: 'real', power: '1', toughness: '1' });
    const muts = run([tok('t1'), tok('t2'), real]);
    expect(muts).toHaveLength(1);
    expect(muts[0].type).toBe('CREATE_TOKEN_BATCH');
    expect(muts[0].tokens).toHaveLength(2);
    expect(muts[0].tokens.every(m => m.name === 'Elf Warrior')).toBe(true);
  });

  it('emits nothing on a board with no tokens, which is what the card does', () => {
    expect(run([card('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' })])).toEqual([]);
  });
});

describe('Q3 — a copy of the permanent whose trigger this is', () => {
  const GRUFF = card('Gruff Triplets', 'Creature — Satyr Warrior',
    "Trample\nWhen this creature enters, if it isn't a token, create two tokens that are copies of it.\nWhen this creature dies, put a number of +1/+1 counters equal to its power on each creature you control named Gruff Triplets.",
    { instanceId: 'q_gruff', power: '3', toughness: '3' });

  const VAULTBORN = card('Vaultborn Tyrant', 'Creature — Dinosaur',
    "Trample\nWhen this creature dies, if it's not a token, create a token that's a copy of it, except it's an artifact in addition to its other types.",
    { instanceId: 'q_vault', power: '6', toughness: '6' });

  const copyTrigger = (c) => compileAbilities(c)
    .find(a => (a.effects || []).some(x => x.kind === 'tokenCopyOfSelf'));

  const emit = (c, subject) => toMutations(copyTrigger(c), {
    controller: 'player', sourceCard: subject, subject, state: board()
  });

  it('Gruff Triplets makes TWO copies of itself', () => {
    const [m] = emit(GRUFF, GRUFF);
    expect(m).toMatchObject({
      type: 'CREATE_TOKEN', name: 'Gruff Triplets', amount: 2,
      typeLine: 'Token Creature — Satyr Warrior', power: '3', toughness: '3'
    });
  });

  it('THE INTERVENING IF — a token copy makes no copies of its own', () => {
    // Without it, one Gruff Triplets fills the battlefield: each copy enters,
    // triggers, and makes two more. The same runaway Squad prevents by
    // stripping `squadCount` from its copies.
    expect(emit(GRUFF, { ...GRUFF, isToken: true })).toEqual([]);
    expect(emit(VAULTBORN, { ...VAULTBORN, isToken: true })).toEqual([]);
  });

  it("Vaultborn Tyrant's copy is an artifact in addition to its other types", () => {
    const [m] = emit(VAULTBORN, VAULTBORN);
    expect(m.typeLine).toBe('Token Artifact Creature — Dinosaur');
    expect(m.amount).toBe(1);
  });

  it('emits nothing with no subject at all', () => {
    expect(toMutations(copyTrigger(GRUFF), { controller: 'player', state: board() })).toEqual([]);
  });
});

describe('Q4 — Rite of Replication, and the rider that must not be a second atom', () => {
  const RITE = card('Rite of Replication', 'Sorcery',
    "Kicker {5} (You may pay an additional {5} as you cast this spell.)\nCreate a token that's a copy of target creature. If this spell was kicked, create five of those tokens instead.",
    { instanceId: 'q_rite' });

  const victim = card('Sheoldred, Whispering One', 'Legendary Creature — Phyrexian Praetor',
    'Swampwalk', { instanceId: 'q_victim', power: '6', toughness: '6' });

  const emit = (isKicked) => {
    const [ability] = compiledSpellEffects(RITE);
    return toMutations(ability, {
      controller: 'player', sourceCard: { ...RITE, isKicked },
      state: board({ aiBattlefield: [victim] }), targetId: 'q_victim'
    });
  };

  it('the bare Kicker LINE stops blocking the card', () => {
    // It compiled as unparsed spell text, and architecture rule 9 refused the
    // whole card for it, so the real clause never got a hearing. It is an
    // additionalCost carrying NO cost atoms: the cast flow already charges the
    // kicker off the rules text through `getKickerCost`.
    const kickerLine = compileAbilities(RITE).find(a => /^kicker/i.test(a.raw || ''));
    expect(kickerLine).toMatchObject({ kind: 'additionalCost', confidence: 'exact' });
    expect(kickerLine.costs).toEqual([]);
  });

  it('the copy clause compiles and can be aimed', () => {
    const [ability] = compiledSpellEffects(RITE);
    expect((ability.effects || []).map(e => e.kind)).toEqual(['tokenCopyOfTarget']);
    expect(compiledSpellTargetSpec(RITE)).toBeTruthy();
  });

  it('ONE token unkicked, FIVE kicked — never six', () => {
    // "create five of those tokens INSTEAD". Emitted as a second atom the
    // rider would add five to the one already made.
    expect(emit(false)).toHaveLength(1);
    expect(emit(false)[0].amount).toBe(1);
    expect(emit(true)).toHaveLength(1);
    expect(emit(true)[0].amount).toBe(5);
  });

  it('copies the target, not the spell', () => {
    expect(emit(false)[0]).toMatchObject({
      name: 'Sheoldred, Whispering One',
      typeLine: 'Token Legendary Creature — Phyrexian Praetor',
      power: '6', toughness: '6'
    });
  });

  it('emits nothing without a target', () => {
    const [ability] = compiledSpellEffects(RITE);
    expect(toMutations(ability, {
      controller: 'player', sourceCard: RITE, state: board({ aiBattlefield: [victim] })
    })).toEqual([]);
  });

  it('a kicked rider with NO copy clause refuses whole', () => {
    // The E9b rule: an atom the parser knows but the emitter cannot pair must
    // normalise to unparsed at PARSE time, or it leaks past every acceptor
    // keyed on 'unparsed'.
    const orphan = card('Probe Spell', 'Sorcery',
      'Draw a card. If this spell was kicked, create five of those tokens instead.');
    // The rider normalises to `unparsed`, so architecture rule 9 refuses the
    // whole spell and `compiledSpellEffects` offers nothing to run. What must
    // NOT happen is a `kickedInstead` atom surviving to the emitter with
    // nothing to modify.
    const kinds = compileAbilities(orphan).flatMap(a => (a.effects || []).map(e => e.kind));
    expect(kinds).toContain('unparsed');
    expect(kinds).not.toContain('kickedInstead');
    expect(compiledSpellEffects(orphan)).toEqual([]);
  });
});

describe('Q2/Q3/Q4 — the copies actually reach the battlefield', () => {
  it('applyMutations puts them there as tokens', () => {
    const source = card('Bear', 'Creature — Bear', '',
      { instanceId: 'q_src', power: '2', toughness: '2' });
    const after = applyMutations(board(),
      [tokenCopySpec(source, { controller: 'player', amount: 3 })], 'player', {});
    expect(after.playerBattlefield).toHaveLength(3);
    expect(after.playerBattlefield.every(c => c.isToken)).toBe(true);
    expect(after.playerBattlefield.every(c => c.name === 'Bear')).toBe(true);
  });
});
