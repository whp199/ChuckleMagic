// Play report 2026-10-27 — what a pod seat's CHAT prompt is told is going on
// (`tableSeats.chatSituationOf`). In a four-seat game ai3's Chatterfang
// attacked the human, the human cast Swords to Plowshares at it before
// declaring blocks, and ai3's chat reply was "No blockers? Smart logistics …
// Chatterfang takes the open road": its prompt carried life totals and board
// sizes and nothing about the stack or the blocks still to come.
//
// Public information only (the no-hidden-info rule): the stack and the
// attackers, never a card in a hand, never a face-down card's name. The
// human's profile name is a placeholder ("Hum"). Every oracle string is real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import { fourSeatState, human, perm, spellItem, counterspell, lilianaDreadhorde } from '../../engine/__tests__/deckd.fixture';
import { faceDownObject } from '../../engine/faceDown';
import { chatSituationOf } from '../tableSeats';
import { seatShortOf } from '../gemini';

const CHATTERFANG_TEXT = "Forestwalk (This creature can't be blocked as long as defending player controls a Forest.)\nIf one or more tokens would be created under your control, those tokens plus that many 1/1 green Squirrel creature tokens are created instead.\n{B}, Sacrifice X Squirrels: Target creature gets +X/-X until end of turn.";
const SWORDS_TEXT = 'Exile target creature. Its controller gains life equal to its power.';
const SIGN_IN_BLOOD_TEXT = 'Target player draws two cards and loses 2 life.';
const EXALTED_ANGEL_TEXT = 'Flying\nWhenever this creature deals damage, you gain that much life.\nMorph {2}{W}{W} (You may cast this card face down as a 2/2 creature for {3}. Turn it face up any time for its morph cost.)';

const chatterfang = (over = {}) => perm('ai3', 'chatterfang', 'Chatterfang, Squirrel General', 'Legendary Creature — Squirrel Warrior',
  { rulesText: CHATTERFANG_TEXT, keywords: ['Forestwalk'], manaCost: '{2}{G}', power: '3', toughness: '3', ...over });
const squirrel = (owner, id, over = {}) => perm(owner, id, 'Squirrel', 'Token Creature — Squirrel', { isToken: true, power: '1', toughness: '1', ...over });
const swords = (owner) => perm(owner, 'swords', 'Swords to Plowshares', 'Instant', { rulesText: SWORDS_TEXT, manaCost: '{W}' });
const signInBlood = (owner) => perm(owner, 'sib', 'Sign in Blood', 'Sorcery', { rulesText: SIGN_IN_BLOOD_TEXT, manaCost: '{B}{B}' });
const exaltedAngel = (owner) => perm(owner, 'angel', 'Exalted Angel', 'Creature — Angel', { rulesText: EXALTED_ANGEL_TEXT, keywords: ['Flying', 'Morph'], manaCost: '{4}{W}{W}', power: '4', toughness: '5' });

/** The pod as played: the human (placeholder "Hum") in the `player` chair, ai3 (Nissa) attacking it. */
const table = (over = {}) => {
  const s = human(fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'player', currentPhase: 'declareBlockers', ...over }), 'player');
  return { ...s, seats: { ...s.seats, player: { ...s.seats.player, profile: { name: 'Hum' } } } };
};
const situationFor = (state, seat) => chatSituationOf(state, seat, s => seatShortOf(state, s));

describe('what a pod seat\'s chat prompt is told is going on', () => {
  it('the play report: Swords on the stack at Chatterfang, and the human\'s blocks still to come', () => {
    const fang = chatterfang({ attacking: true, attackingPlayer: 'player' });
    const s = table({ ai3Battlefield: [fang], stack: [spellItem(swords('player'), 'player', { targetCardId: fang.instanceId })] });
    // ai3 — Chatterfang's controller — is "you"; the human is named.
    expect(situationFor(s, 'ai3')).toEqual([
      'Stack 1 (top): "Swords to Plowshares" (Hum\'s), targeting "Chatterfang, Squirrel General" (yours)',
      'Combat: your "Chatterfang, Squirrel General" attacking Hum — blockers not declared yet'
    ]);
    // Another seat reads the same facts with Nissa named.
    expect(situationFor(s, 'ai2')).toEqual([
      'Stack 1 (top): "Swords to Plowshares" (Hum\'s), targeting "Chatterfang, Squirrel General" (Nissa\'s)',
      'Combat: Nissa\'s "Chatterfang, Squirrel General" attacking Hum — blockers not declared yet'
    ]);
  });

  it('once the defender has declared, the line says so and counts what was blocked; a token army is one entry', () => {
    const attackers = [
      chatterfang({ attacking: true, attackingPlayer: 'player' }),
      squirrel('ai3', 'sq1', { attacking: true, attackingPlayer: 'player' }),
      squirrel('ai3', 'sq2', { attacking: true, attackingPlayer: 'player', blockedBy: ['player_wall'] })
    ];
    const none = table({ ai3Battlefield: attackers.map(c => ({ ...c, blockedBy: [] })), blocksDeclared: true, blocksDeclaredBy: { player: true } });
    expect(situationFor(none, 'ai3')).toEqual(['Combat: your "Chatterfang, Squirrel General", "Squirrel" ×2 attacking Hum — blocks declared, none blocked']);
    const one = table({ ai3Battlefield: attackers, blocksDeclared: true, blocksDeclaredBy: { player: true } });
    expect(situationFor(one, 'ai3')).toEqual(['Combat: your "Chatterfang, Squirrel General", "Squirrel" ×2 attacking Hum — blocks declared, 1 of 3 blocked']);
  });

  it('a split attack is one line per defender, each with its own block status, and a planeswalker is named', () => {
    const walker = lilianaDreadhorde('ai');
    const s = table({
      aiBattlefield: [walker],
      ai3Battlefield: [
        chatterfang({ attacking: true, attackingPlayer: 'player' }),
        squirrel('ai3', 'sq1', { attacking: true, attackingWalkerId: walker.instanceId })
      ],
      blocksDeclaredBy: { player: true }
    });
    expect(situationFor(s, 'ai2')).toEqual([
      'Combat: Nissa\'s "Chatterfang, Squirrel General" attacking Hum — blocks declared, none blocked',
      'Combat: Nissa\'s "Squirrel" (at "Liliana, Dreadhorde General") attacking Jace — blockers not declared yet'
    ]);
    // Jace's own prompt: "attacking you".
    expect(situationFor(s, 'ai')[1]).toBe('Combat: Nissa\'s "Squirrel" (at "Liliana, Dreadhorde General") attacking you — blockers not declared yet');
  });

  it('names a spell aimed at a spell, a player and a target that has left — never "undefined"', () => {
    const fang = chatterfang({ attacking: true, attackingPlayer: 'player' });
    const swordsItem = spellItem(swords('player'), 'player', { targetCardId: fang.instanceId });
    const s = table({
      currentPhase: 'main2',
      ai3Battlefield: [fang],
      stack: [
        swordsItem,
        spellItem(counterspell('ai2'), 'ai2', { targetCardId: swordsItem.instanceId }),
        spellItem(signInBlood('ai'), 'ai', { targetCardId: 'player' }),
        spellItem(swords('ai2'), 'ai2', { instanceId: 'stack_gone', targetCardId: 'ai3_long_gone' })
      ]
    });
    const lines = situationFor(s, 'ai3');
    expect(lines).toEqual([
      'Stack 1 (top): "Swords to Plowshares" (Liliana\'s), targeting a target that has left',
      'Stack 2: "Sign in Blood" (Jace\'s), targeting Hum',
      'Stack 3: "Counterspell" (Liliana\'s), countering "Swords to Plowshares" on the stack',
      'Stack 4: "Swords to Plowshares" (Hum\'s), targeting "Chatterfang, Squirrel General" (yours)'
    ]);
    // main2: the stale `attacking` stamp is not a combat.
    expect(lines.join('\n')).not.toContain('Combat');
    expect(lines.join('\n')).not.toContain('undefined');
  });

  it('a ragged caller never prints "undefined": no name, no controller, no card name', () => {
    const s = table({ stack: [{ instanceId: 'stack_x', controller: undefined, card: { instanceId: 'x' } }] });
    const lines = chatSituationOf(s, 'ai3', () => undefined);
    expect(lines).toEqual(['Stack 1 (top): an ability (another player\'s)']);
    expect(chatSituationOf(null, 'ai3', () => 'x')).toEqual([]);
  });

  it('never names a card in a hand, a face-down spell or a face-down card in exile', () => {
    const inHand = perm('player', 'secret', 'Demonic Tutor', 'Sorcery', { rulesText: 'Search your library for a card, put that card into your hand, then shuffle.', manaCost: '{1}{B}' });
    const exiled = { ...exaltedAngel('ai2'), instanceId: 'ai2_hidden', faceDown: true };
    const morph = faceDownObject(exaltedAngel('ai'), 'morph');
    const s = table({
      playerHand: [inHand],
      ai2Exile: [exiled],
      stack: [
        spellItem(swords('ai2'), 'ai2', { instanceId: 'stack_a', targetCardId: inHand.instanceId }),
        spellItem(swords('ai3'), 'ai3', { instanceId: 'stack_b', targetCardId: exiled.instanceId }),
        spellItem(morph, 'ai')
      ]
    });
    const lines = situationFor(s, 'ai3');
    expect(lines).toEqual([
      'Stack 1 (top): a face-down spell (Jace\'s)',
      'Stack 2: "Swords to Plowshares" (yours), targeting a face-down card in exile',
      'Stack 3: "Swords to Plowshares" (Liliana\'s), targeting a card in Hum\'s hand'
    ]);
    const text = lines.join('\n');
    expect(text).not.toContain('Demonic Tutor');
    expect(text).not.toContain('Exalted Angel');
  });

  it('a deep stack is its top four and a count', () => {
    const items = Array.from({ length: 6 }, (_, i) => spellItem(counterspell('ai2'), 'ai2', { instanceId: `stack_${i}` }));
    const lines = situationFor(table({ stack: items }), 'ai3');
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe('Stack 1 (top): "Counterspell" (Liliana\'s)');
    expect(lines[4]).toBe('Stack: 2 more below');
  });

  it('nothing going on is no lines at all', () => {
    expect(situationFor(table({ currentPhase: 'main1' }), 'ai3')).toEqual([]);
    // declareAttackers before any attacker is declared: nothing to say yet.
    expect(situationFor(table({ currentPhase: 'declareAttackers', ai3Battlefield: [chatterfang({ proposedAttack: true })] }), 'ai3')).toEqual([]);
  });
});
