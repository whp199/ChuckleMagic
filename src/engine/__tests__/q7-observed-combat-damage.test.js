// 0.7.1 Q7 — "Whenever a Horror YOU CONTROL deals combat damage to a player"
// had never fired, for anybody, ever.
//
// Reported live: Captain N'ghathrod on the battlefield, Phyrexian Revoker (an
// Artifact Creature — Phyrexian Horror) connected, and nothing happened. It
// could not: `combatDamageToPlayer` was `mode: 'subject'`, so the ONLY card the
// bus consulted was the one that dealt the damage. A listener watching another
// creature connect was never asked.
//
// This is the same bug 0.6.0 E7b fixed for `etb`, word for word. Its comment
// still sits at the top of EVENT_CATALOG: "'observed', not 'subject': whenever
// ANOTHER creature enters listeners never fired at all under subject mode,
// because only the entering card itself was consulted." Every other event that
// can have observers was moved over in E7b, 0.6.4 J3d or 0.6.6 L2. This one was
// left behind, and only a card that names a SUBTYPE made it visible.
//
// Measured before building: 4 observer-shaped combat-damage triggers in the
// corpus, against 10 self-shaped ones that always worked.
//   Captain N'ghathrod (Mind Flayarrrs COMMANDER) · Reconnaissance Mission
//   Toski, Bearer of Secrets (Kotis deck) · The Indomitable
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `q7_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false,
  power: '2', toughness: '2', ...over
});

const CAPTAIN = card("Captain N'ghathrod", 'Legendary Creature — Horror Pirate',
  'Horrors you control have menace.\nWhenever a Horror you control deals combat damage to a player, that player mills that many cards.\nAt the beginning of your end step, choose target artifact or creature card in an opponent\'s graveyard that was put there from their library this turn. Put it onto the battlefield under your control.',
  { power: '5', toughness: '5' });

const REVOKER = card('Phyrexian Revoker', 'Artifact Creature — Phyrexian Horror',
  'As this creature enters, choose a nonland card name.\nActivated abilities of sources with the chosen name can\'t be activated.',
  { power: '2', toughness: '1' });

const BEAR = card('Grizzly Bears', 'Creature — Bear', '');

const board = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'player', ...over
});

const connect = (state, subject, controller = 'player', damage = 2) =>
  emitEvent(state, { type: 'combatDamageToPlayer', controller, subject, payload: { damage } }, {});

describe('Q7 — the reported board', () => {
  it("a Horror connecting wakes Captain N'ghathrod", () => {
    const res = connect(board({ playerBattlefield: [CAPTAIN, REVOKER] }), REVOKER);
    expect([...res.fired, ...res.stacked]).toContain("Captain N'ghathrod");
  });

  it('and an observer that STACKS names the creature that dealt the damage', () => {
    // Not cosmetic: `fallbackRules` is handed to the enactor VERBATIM, so
    // "<listener> dealt 2 damage" would be a false premise given to a model
    // about a board it cannot see. Exercised with an observer whose effect the
    // compiler cannot read, because a listener the compiler CAN serve (the
    // Captain, since Q7b) resolves inline and never reaches the stack log.
    const watcher = card('Probe Watcher', 'Enchantment',
      'Whenever a creature you control deals combat damage to a player, exile the top card of their library face down and gaze into the abyss.');
    const res = connect(board({ playerBattlefield: [watcher, BEAR] }), BEAR);
    expect(res.stacked).toContain('Probe Watcher');
    const log = res.state.logHistory.join('\n');
    expect(log).toMatch(/"Grizzly Bears" dealt combat damage/);
    expect(log).not.toMatch(/"Probe Watcher" dealt combat damage/);
  });
});

describe('Q7b — and the mill actually happens', () => {
  // The second half of the same report: "I also did combat damage with
  // N'ghathrod himself and no mill trigger." The trigger DID fire and stack —
  // it was the effect that did nothing, because "that player mills that many
  // cards" was unparsed and went to the enactor, which is a no-op in Practice
  // Mode. Both halves of that sentence come from the EVENT rather than the
  // card: WHO was damaged, and HOW MANY.
  const withLib = (n) => board({
    playerBattlefield: [CAPTAIN, REVOKER],
    aiLibrary: Array.from({ length: n }, (_, i) =>
      card(`Lib ${i}`, 'Creature — Bear', '', { instanceId: `q7_l${i}`, owner: 'ai' }))
  });

  it('milling THAT MANY — the damage, not a fixed number', () => {
    const res = connect(withLib(8), REVOKER, 'player', 3);
    expect(res.fired).toContain("Captain N'ghathrod");
    expect(res.state.aiLibrary).toHaveLength(5);
    expect(res.state.aiGraveyard).toHaveLength(3);
  });

  it('milling THAT PLAYER — the one who took the damage', () => {
    const res = connect(withLib(8), REVOKER, 'player', 2);
    expect(res.state.aiLibrary).toHaveLength(6);
    expect(res.state.playerLibrary).toHaveLength(0);   // untouched
  });

  it('the Captain milling on its OWN swing', () => {
    const res = connect(withLib(8), CAPTAIN, 'player', 5);
    expect(res.state.aiLibrary).toHaveLength(3);
  });

  it('a context with NO damage mills nothing rather than guessing a count', () => {
    // 0.6.2's rule: an amount nobody can compute must not become a mutation.
    // It is also what keeps the atom honest on every other event — only a
    // combat-damage trigger supplies the number.
    const res = emitEvent(withLib(8), {
      type: 'combatDamageToPlayer', controller: 'player', subject: REVOKER, payload: {}
    }, {});
    expect(res.state.aiLibrary).toHaveLength(8);
  });
});

describe('Q7 — the narrowing, which is what stops it firing for everything', () => {
  it('a NON-Horror connecting does not wake it', () => {
    const res = connect(board({ playerBattlefield: [CAPTAIN, BEAR] }), BEAR);
    expect([...res.fired, ...res.stacked]).toEqual([]);
  });

  it("an OPPONENT's Horror does not wake it — the clause says you control", () => {
    const theirs = { ...REVOKER, instanceId: 'q7_opp', owner: 'ai' };
    const res = connect(board({ playerBattlefield: [CAPTAIN], aiBattlefield: [theirs] }), theirs, 'ai');
    expect([...res.fired, ...res.stacked]).toEqual([]);
  });

  it('the Captain connecting itself is the SUBJECT half, and is not doubled', () => {
    const res = connect(board({ playerBattlefield: [CAPTAIN] }), CAPTAIN);
    const all = [...res.fired, ...res.stacked];
    expect(all.filter(n => n === "Captain N'ghathrod")).toHaveLength(1);
  });
});

describe('Q7 — the other three observers the same mode was hiding', () => {
  it('Toski sees any creature you control connect', () => {
    const toski = card('Toski, Bearer of Secrets', 'Legendary Creature — Squirrel',
      'Indestructible\nWhenever a creature you control deals combat damage to a player, draw a card.\nToski attacks each combat if able.');
    const res = connect(board({ playerBattlefield: [toski, BEAR] }), BEAR);
    expect([...res.fired, ...res.stacked]).toContain('Toski, Bearer of Secrets');
  });

  it('Reconnaissance Mission does too', () => {
    const recon = card('Reconnaissance Mission', 'Enchantment',
      'Whenever a creature you control deals combat damage to a player, you may draw a card.');
    const res = connect(board({ playerBattlefield: [recon, BEAR] }), BEAR);
    expect([...res.fired, ...res.stacked]).toContain('Reconnaissance Mission');
  });
});

describe('Q7 — the SELF half is untouched', () => {
  it('a self-trigger by NAME still fires deterministically', () => {
    // Lathril is the regression this mode change nearly broke: with no amount
    // handed on she made zero Elf Warriors.
    const lathril = card('Lathril, Blade of the Elves', 'Legendary Creature — Elf Noble',
      'Menace\nWhenever Lathril, Blade of the Elves deals combat damage to a player, create that many 1/1 green Elf Warrior creature tokens.',
      { owner: 'ai', instanceId: 'q7_lathril' });
    const res = connect(board({ aiBattlefield: [lathril] }), lathril, 'ai', 3);
    expect([...res.fired, ...res.stacked]).toEqual(['Lathril, Blade of the Elves']);
    const done = res.state.stack.length ? resolveScriptedItem(res.state, res.state.stack[0]).state : res.state;
    expect(done.aiBattlefield.filter(c => (c.name || '').includes('Elf Warrior'))).toHaveLength(3);
  });

  it('a card with no combat-damage clause at all stays silent', () => {
    const res = connect(board({ playerBattlefield: [BEAR, { ...BEAR, instanceId: 'q7_b2' }] }), BEAR);
    expect([...res.fired, ...res.stacked]).toEqual([]);
  });
});
