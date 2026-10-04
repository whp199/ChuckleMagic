import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-hands-347.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, handCardFilter } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { enterBattlefield } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_hd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, extra = {}) => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', rulesText: '', isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingPlayerChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const lands = (who, ...names) => names.map(n => card(n, who));
// The engine seat's own plan: its first cast, as its decision flow proposes it.
const planned = (s, who) => {
  const view = viewFor(s, who), plan = generateDummyActions(view).actions.find(a => a.type === 'CAST_SPELL');
  return plan ? drain(fromView(applyAiAction(view, plan).state, who)) : null;
};
const names = cards => cards.map(c => c.name).sort();

describe('the reads (EDHREC cluster 347)', () => {
  it('reads each hand pick and one player’s board or graveyard', () => {
    expect(handCardFilter('noncreature, nonland')).toEqual({ not: ['creature', 'land'] });
    expect(handCardFilter('creature or planeswalker')).toEqual({ anyOf: ['creature', 'planeswalker'] });
    expect(handCardFilter('red')).toBeNull();
    expect(compiledSpellEffects(card('Duress', 'ai'))[0].effects).toMatchObject([{ kind: 'revealPickDiscard', opponentOnly: true, filter: { not: ['creature', 'land'] } }]);
    expect(compiledSpellEffects(card('Thoughtseize', 'ai'))[0].effects).toMatchObject([{ kind: 'revealPickDiscard', filter: { not: ['land'] }, then: [{ kind: 'life', amount: -2, who: 'you' }] }]);
    expect(compiledSpellEffects(card('Inquisition of Kozilek', 'ai'))[0].effects).toMatchObject([{ filter: { not: ['land'], mvMax: 3 } }]);
    expect(compiledSpellTargetSpec(card('Duress', 'ai'))).toMatchObject({ zone: 'players', opponentOnly: true, preferHandSize: true });
    expect(compiledSpellEffects(card("River's Rebuke", 'ai'))[0].effects).toMatchObject([{ kind: 'massBounce', filter: 'nonland permanent', targetPlayer: true }]);
    expect(compiledSpellEffects(card('Crypt Incursion', 'ai'))[0].effects).toMatchObject([{ kind: 'graveyardExileCount', filter: 'creature', perLife: 3 }]);
    expect(compileAbilities(card('Canoptek Scarab Swarm', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'graveyardExileCount', perTypes: ['artifact', 'land'], perToken: { power: 1, toughness: 1 } }]);
    expect(compiledSpellEffects(card('Blessed Respite', 'ai'))[0].effects).toMatchObject([{ kind: 'shuffleGraveyardIn', targetPlayer: true }, { kind: 'combatShield' }]);
  });
});

describe('hand picks (EDHREC cluster 347)', () => {
  it.each(ENGINE)("%s: Duress goes at the fullest opposing hand and takes its costliest noncreature, nonland card", who => {
    const [a, b, c] = othersOf(who), duress = card('Duress', who);
    const s = planned(board(who, { [who + 'Hand']: [duress], [who + 'Battlefield']: lands(who, 'Swamp'),
      [a + 'Hand']: [card('Lightning Bolt', a)], [b + 'Hand']: [card('Lightning Bolt', b), card('Divination', b), card('Hill Giant', b), card('Swamp', b)], [c + 'Hand']: [] }), who);
    expect(names(s[b + 'Hand'])).toEqual(['Hill Giant', 'Lightning Bolt', 'Swamp']);
    expect(names(s[b + 'Graveyard'])).toEqual(['Divination']);
    expect(s[a + 'Hand']).toHaveLength(1);
    expect(s.logHistory.some(l => l.includes('reveals their hand') && l.includes('"Hill Giant"'))).toBe(true);
  });

  it.each(ENGINE)("%s: Thoughtseize takes a creature too and costs 2 life; Inquisition of Kozilek only mana value 3 or less", who => {
    const foe = othersOf(who)[0];
    const seize = drain(pushSpellToStack(board(who, { [foe + 'Hand']: [card('Lightning Bolt', foe), card('Hill Giant', foe)] }),
      spellItem(card('Thoughtseize', who), who, { targetCardId: foe })).state);
    expect(names(seize[foe + 'Graveyard'])).toEqual(['Hill Giant']);
    expect(seize[who + 'Life']).toBe(38);
    const inquire = drain(pushSpellToStack(board(who, { [foe + 'Hand']: [card('Grizzly Bears', foe), card('Hill Giant', foe)] }),
      spellItem(card('Inquisition of Kozilek', who), who, { targetCardId: foe })).state);
    expect(names(inquire[foe + 'Graveyard'])).toEqual(['Grizzly Bears']);
  });

  it.each(ENGINE)("%s: Duress at a hand with no noncreature, nonland card discards nothing", who => {
    const foe = othersOf(who)[0];
    const s = drain(pushSpellToStack(board(who, { [foe + 'Hand']: [card('Hill Giant', foe), card('Swamp', foe)] }), spellItem(card('Duress', who), who, { targetCardId: foe })).state);
    expect(s[foe + 'Hand']).toHaveLength(2);
    expect(s[who + 'Graveyard'].map(c => c.name)).toEqual(['Duress']);
  });
});

describe("one player's board and graveyard (EDHREC cluster 347)", () => {
  it.each(ENGINE)("%s: River's Rebuke returns that player's nonland permanents; its tokens are gone", who => {
    const foe = othersOf(who)[1], bears = card('Grizzly Bears', foe), ring = card('Sol Ring', foe), forest = card('Forest', foe);
    const s = drain(pushSpellToStack(board(who, { [foe + 'Battlefield']: [bears, ring, forest, token(foe)], [who + 'Battlefield']: [card('Hill Giant', who)] }),
      spellItem(card("River's Rebuke", who), who, { targetCardId: foe })).state);
    expect(s[foe + 'Battlefield'].map(c => c.name)).toEqual(['Forest']);
    expect(names(s[foe + 'Hand'])).toEqual(['Grizzly Bears', 'Sol Ring']);
    expect(s[who + 'Battlefield'].map(c => c.name)).toEqual(['Hill Giant']);
  });

  it.each(ENGINE)("%s: Crypt Incursion exiles the fullest graveyard's creature cards for 3 life each", who => {
    const [foe, other] = othersOf(who);
    const s = drain(pushSpellToStack(board(who, { [foe + 'Graveyard']: [card('Grizzly Bears', foe), card('Hill Giant', foe), card('Lightning Bolt', foe)], [other + 'Graveyard']: [card('Grizzly Bears', other)] }),
      spellItem(card('Crypt Incursion', who), who)).state);
    expect(s[foe + 'Graveyard'].map(c => c.name)).toEqual(['Lightning Bolt']);
    expect(names(s[foe + 'Exile'])).toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(s[who + 'Life']).toBe(46);
  });

  it.each(ENGINE)("%s: Canoptek Scarab Swarm exiles a graveyard and makes an Insect for each artifact and land", who => {
    const foe = othersOf(who)[2];
    const swarm = card('Canoptek Scarab Swarm', who);
    const s = drain(enterBattlefield(board(who, { [foe + 'Graveyard']: [card('Sol Ring', foe), card('Forest', foe), card('Hill Giant', foe)],
      ...Object.fromEntries(othersOf(who).filter(x => x !== foe).map(x => [x + 'Graveyard', [card('Mind Stone', x)]])) }), swarm, who, { forceStackTriggers: true, chosenSeat: foe }));
    const exiled = othersOf(who).find(x => s[x + 'Graveyard'].length === 0);
    expect(exiled).toBeTruthy();
    const made = s[who + 'Battlefield'].filter(c => c.isToken && /Insect/.test(c.name));
    expect(made).toHaveLength(exiled === foe ? 2 : 1);
  });

  it.each(ENGINE)("%s: Blessed Respite shuffles that player's graveyard into their library and stops combat damage", who => {
    const foe = othersOf(who)[0];
    const s = drain(pushSpellToStack(board(who, { [foe + 'Graveyard']: [card('Hill Giant', foe), card('Grizzly Bears', foe)] }),
      spellItem(card('Blessed Respite', who), who, { targetCardId: foe })).state);
    expect(s[foe + 'Graveyard']).toHaveLength(0);
    expect(s[foe + 'Library']).toHaveLength(10);
    expect(s.logHistory.some(l => /prevent|combat damage/i.test(l))).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 347)', () => {
  it("chooses Despise's creature or planeswalker from an engine seat's revealed hand", () => {
    const liliana = card('Liliana of the Veil', 'ai'), giant = card('Hill Giant', 'ai');
    const s = human(board('player', { aiHand: [liliana, giant, card('Lightning Bolt', 'ai')] }), 'player');
    const asked = drain(pushSpellToStack(s, spellItem(card('Despise', 'player'), 'player', { targetCardId: 'ai' })).state);
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'revealPickDiscard', min: 1, max: 1 });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Hill Giant', 'Liliana of the Veil']);
    const done = answerResolutionChoice(asked, [liliana.instanceId]);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(names(done.aiGraveyard)).toEqual(['Liliana of the Veil']);
    expect(done.playerGraveyard.map(c => c.name)).toEqual(['Despise']);
  });

  it("loses their costliest nonland card to an engine seat's Thoughtseize", () => {
    const s = human(board('ai', { playerHand: [card('Lightning Bolt', 'player'), card('Divination', 'player'), card('Island', 'player')] }), 'player');
    const done = drain(pushSpellToStack(s, spellItem(card('Thoughtseize', 'ai'), 'ai', { targetCardId: 'player' })).state);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(names(done.playerHand)).toEqual(['Island', 'Lightning Bolt']);
    expect(done.aiLife).toBe(38);
  });
});
