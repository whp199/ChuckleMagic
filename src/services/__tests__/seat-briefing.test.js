import { describe, it, expect } from 'vitest';
import { combatBrief, projectCombat, seatFacts, turnInWords } from '../seatBriefing';
import { compileGameStatePrompt } from '../gemini';
import { viewFor } from '../../engine/mirror';
import { anthem, bears, card, elves, forest, fourSeatState, jaceWalker, muldrotha, plains, serra, twoSeatState } from './seats-prompts.fixture';

const NAMES = { ai: 'You', ai2: 'Liliana', ai3: 'Chandra', player: 'Player' };
const nameOf = (seat) => NAMES[seat];
const at = (seat, over = {}) => ({ attacking: true, attackingPlayer: seat, tapped: true, blockedBy: [], ...over });
const beast = (id, owner, power, toughness, text = '', over = {}) => card(id, owner, `Beast ${id}`, 'Creature — Beast', { power: String(power), toughness: String(toughness), rulesText: text, ...over });
const fight = (over = {}) => fourSeatState({ activePlayer: 'ai2', currentPhase: 'declareBlockers', aiLife: 12, ...over });

describe('whose turn and step it is, in words', () => {
  it('names the seat and the step', () => {
    expect(turnInWords(fourSeatState(), nameOf)).toBe('It is your turn, first main phase.');
    expect(turnInWords(fight(), nameOf)).toBe("It is Liliana's turn, declare blockers step.");
    expect(turnInWords(fourSeatState({ currentPhase: 'upkeep', activePlayer: 'player' }), nameOf)).toBe("It is Player's turn, upkeep step.");
  });
});

describe('cards left and commander damage', () => {
  it('counts every live seat\'s library and hand', () => {
    const state = fourSeatState({ aiLibrary: [forest('a', 'ai')], ai2Hand: [forest('b', 'ai2'), forest('c', 'ai2')] }, { eliminated: ['ai3'] });
    expect(seatFacts(state, nameOf).split('\n')[0]).toBe('Cards left — You: library 1, hand 0 | Player: library 0, hand 0 | Liliana: library 0, hand 2');
  });

  it('says what this seat has taken from every commander, by name', () => {
    const state = fourSeatState({
      playerCommandZone: { commander: muldrotha('m', 'player'), taxCount: 0, inZone: false },
      ai2CommandZone: { commander: card('l', 'ai2', 'Liliana, Heretical Healer', 'Legendary Creature'), taxCount: 0, inZone: false },
      aiCommandZone: { commander: card('j', 'ai', 'Jace, Vryn\'s Prodigy', 'Legendary Creature'), taxCount: 0, inZone: false },
      commanderDamage: { ai: { m: 14, l: 3 }, ai3: { j: 6 }, player: { l: 0 }, ai2: {} }
    });
    expect(seatFacts(state, nameOf).split('\n')[1]).toBe('Commander damage taken (21 from one commander loses the game) — ' +
      'You: 14 from Player\'s "Muldrotha, the Gravetide", 3 from Liliana\'s "Liliana, Heretical Healer" | Chandra: 6 from your "Jace, Vryn\'s Prodigy"');
  });
});

describe('the combat in progress', () => {
  it('is said only in combat and only while something attacks', () => {
    const ai2Battlefield = [beast('b1', 'ai2', 3, 3, '', at('ai'))];
    expect(combatBrief(fight({ ai2Battlefield, currentPhase: 'main2' }), nameOf)).toBe('');
    expect(combatBrief(fight(), nameOf)).toBe('');
    expect(combatBrief(fight({ ai2Battlefield }), nameOf)).toContain('-- COMBAT NOW --');
  });

  it('lists who attacks this seat, how big and how evasive, and what gets through', () => {
    const text = combatBrief(fight({
      ai2Battlefield: [serra('s1', 'ai2', at('ai')), beast('b1', 'ai2', 5, 4, 'Trample, menace', at('ai')), anthem('an', 'ai2'), bears('home', 'ai2')]
    }), nameOf);
    expect(text).toBe('-- COMBAT NOW --\nAttacking YOU:\n' +
      '[ID: s1] "Serra Angel" 5/5, controlled by Liliana, flying\n' +
      '[ID: b1] "Beast b1" 6/5, controlled by Liliana, menace, trample\n' +
      'If nothing more is blocked, you take 11 damage (life 12 -> 1). Not lethal.');
  });

  it('says when it is lethal, and why', () => {
    const lethal = (over, field) => combatBrief(fight({ ai2Battlefield: field, ...over }), nameOf).split('\n').at(-1);
    expect(lethal({ aiLife: 5 }, [beast('b1', 'ai2', 5, 5, '', at('ai'))])).toBe('If nothing more is blocked, you take 5 damage (life 5 -> 0). LETHAL: you lose the game (your life reaches 0).');
    const cmd = card('cmd', 'ai2', 'Grim Marshal', 'Legendary Creature — Knight', { power: '4', toughness: '4', isCommander: true, ...at('ai') });
    expect(lethal({ aiLife: 40, ai2CommandZone: { commander: cmd, taxCount: 0, inZone: false }, commanderDamage: { ai: { cmd: 18 } } }, [cmd]))
      .toBe('If nothing more is blocked, you take 4 damage (life 40 -> 36). LETHAL: you lose the game (21 commander damage from "Grim Marshal").');
    expect(lethal({ aiLife: 40, playerCounters: { ai: { poison: 7 } } }, [beast('b1', 'ai2', 3, 3, 'Infect', at('ai'))])).toContain('3 more poison). LETHAL: you lose the game (ten poison counters).');
  });

  it('counts double strike twice, and only what tramples over a blocker', () => {
    const state = fight({
      aiLife: 20, blocksDeclared: true, aiBattlefield: [bears('wall', 'ai', { blocking: 'b2' })],
      ai2Battlefield: [beast('b1', 'ai2', 3, 3, 'Double strike', at('ai')), beast('b2', 'ai2', 5, 5, 'Trample', at('ai', { blockedBy: ['wall'] }))]
    });
    expect(projectCombat(state).damage).toEqual({ ai: 9 });
    const text = combatBrief(state, nameOf);
    expect(text).toContain('"Beast b2" 5/5, controlled by Liliana, trample, blocked by "Grizzly Bears"');
    expect(text).toContain('With the blocks as declared, you take 9 damage (life 20 -> 11). Not lethal.');
  });

  it('an attacker on a planeswalker is no damage to the player', () => {
    const text = combatBrief(fight({ aiBattlefield: [jaceWalker('w', 'ai', 4)], ai2Battlefield: [beast('b1', 'ai2', 3, 3, "This creature can't be blocked.", at('ai', { attackingWalkerId: 'w' }))] }), nameOf);
    expect(text).toContain('"Beast b1" 3/3, controlled by Liliana, can\'t be blocked, attacking your "Jace, the Mind Sculptor" (4 loyalty)');
    expect(text).toContain('you take 0 damage (life 12 -> 12). Not lethal.');
  });

  it('gives the other fights a line each, and groups a swarm', () => {
    const swarm = Array.from({ length: 14 }, (_, i) => elves(`e${i}`, 'ai2', at('ai')));
    const text = combatBrief(fight({ ai2Battlefield: [...swarm, beast('b1', 'ai2', 6, 6, '', at('ai3'))], ai3Life: 6 }), nameOf);
    expect(text).toContain('[ID: e0, e1, e2, e3, e4, e5, e6, e7, e8, e9, e10, e11, …] "Llanowar Elves" 1/1, controlled by Liliana (×14)');
    expect(text).toContain('you take 14 damage (life 12 -> 0). LETHAL');
    expect(text).toContain('Attacking Chandra: "Beast b1" 6/6. If nothing more is blocked, Chandra takes 6 damage (life 6 -> 0). LETHAL: Chandra loses the game (its life reaches 0).');
    const elsewhere = combatBrief(fight({ ai2Battlefield: [beast('b1', 'ai2', 2, 2, '', at('player'))] }), nameOf);
    expect(elsewhere).toContain('Nothing is attacking you.\nAttacking Player:');
  });

  it('claims nothing about damage already dealt', () => {
    expect(combatBrief(fight({ currentPhase: 'combatDamage', combatDamageComplete: true, ai2Battlefield: [beast('b1', 'ai2', 3, 3, '', at('ai'))] }), nameOf)).toContain('Combat damage has been dealt.');
  });
});

describe('in the actor prompt', () => {
  it('a seat in a pod is told it is being attacked, whichever seat it is', () => {
    const state = fourSeatState({ activePlayer: 'player', currentPhase: 'declareBlockers', ai3Life: 7, playerBattlefield: [plains('p', 'player'), beast('b1', 'player', 7, 7, 'Flying', at('ai3'))] });
    const mine = compileGameStatePrompt(viewFor(state, 'ai3'), 'chandra');
    expect(mine).toContain('It is Player\'s turn, declare blockers step.\nActive Player: OPPONENT (Player, seat "player")');
    expect(mine).toContain('Attacking YOU:\n[ID: b1] "Beast b1" 7/7, controlled by Player, flying\nIf nothing more is blocked, you take 7 damage (life 7 -> 0). LETHAL');
    expect(compileGameStatePrompt(viewFor(state, 'ai2'), 'liliana')).toContain('Nothing is attacking you.\nAttacking Chandra: "Beast b1" 7/7, flying.');
  });

  it('a duel says the opponent\'s hand and library, and nothing about combat outside it', () => {
    const prompt = compileGameStatePrompt(twoSeatState(), 'jace');
    expect(prompt).toContain('Cards left — You: library 1, hand 2 | the player: library 3, hand 1');
    expect(prompt).not.toContain('COMBAT NOW');
    const attacked = compileGameStatePrompt(twoSeatState({ activePlayer: 'player', currentPhase: 'declareBlockers', stack: [], playerBattlefield: [serra('s', 'player', at('ai'))] }), 'jace');
    expect(attacked).toContain("It is the player's turn, declare blockers step.");
    expect(attacked).toContain('[ID: s] "Serra Angel" 4/4, controlled by the player, flying\nIf nothing more is blocked, you take 4 damage (life 40 -> 36). Not lethal.');
  });
});
