import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-casualty-conspire-243.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, additionalCastCostOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { restoreCastFace } from '../castFaces';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main2' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 5 }, () => card('Island', s))])), ...over });
const all = (s, who) => s[who + 'Battlefield'] || [];

describe('casualty and conspire (EDHREC cluster 243)', () => {
  it('compiles each as an optional additional cost that copies the spell', () => {
    const casualty = compileAbilities(card("Light 'Em Up", 'ai')).find(a => a.keyword === 'casualty');
    expect(casualty).toMatchObject({ kind: 'additionalCost', costs: [{ kind: 'choice', casualty: 2, declined: 1, options: [[{ kind: 'sacrifice', minPower: 2 }], []] }] });
    const conspire = compileAbilities(card('Burn Trail', 'ai')).find(a => a.keyword === 'conspire');
    expect(conspire).toMatchObject({ kind: 'additionalCost', costs: [{ kind: 'choice', conspire: true, options: [[{ kind: 'tapOther', count: 2, sharesColorWith: true }], []] }] });
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Join the Maestros with casualty 2 makes two Ogres; a 1/1 cannot pay it', who => {
    const bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who);
    const join = card('Join the Maestros', who);
    const s = board(who, { [who + 'Battlefield']: [bears, elves], [who + 'Hand']: [join], [who + 'ManaPool']: pool({ B: 1, C: 4 }) });
    const options = additionalCastCostOptions(join, s, who)[0].options;
    expect(options[0].candidates.map(c => c.instanceId)).toEqual([bears.instanceId]);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: join.instanceId, additionalCostChoices: [0], sacrificeIds: [bears.instanceId] }));
    expect(all(done, who).filter(c => /Ogre/.test(c.name))).toHaveLength(2);
    expect(all(done, who).some(c => c.instanceId === bears.instanceId)).toBe(false);
    const declined = drain(act(s, who, { type: 'CAST_SPELL', cardId: join.instanceId, additionalCostChoices: [1] }));
    expect(all(declined, who).filter(c => /Ogre/.test(c.name))).toHaveLength(1);
    const weak = board(who, { [who + 'Battlefield']: [elves], [who + 'Hand']: [join], [who + 'ManaPool']: pool({ B: 1, C: 4 }) });
    expect(additionalCastCostOptions(join, weak, who)[0].options[0].available).toBe(false);
  });

  it("Light 'Em Up's copy takes a new target", () => {
    const bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'ai3'), giant = card('Hill Giant', 'ai3');
    const light = card("Light 'Em Up", 'ai');
    const s = board('ai', { aiBattlefield: [bears], aiHand: [light], aiManaPool: pool({ R: 1, C: 1 }), ai3Battlefield: [angel, giant] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: light.instanceId, targetCardId: angel.instanceId, additionalCostChoices: [0], sacrificeIds: [bears.instanceId] }));
    expect(done.logHistory.join('\n')).toMatch(/copies "Light 'Em Up"/);
    const damaged = all(done, 'ai3').filter(c => c.damageMarked === 2).map(c => c.instanceId).sort();
    expect(damaged).toEqual([angel.instanceId, giant.instanceId].sort());
  });

  it('Burn Trail conspires with two red creatures and burns twice; creatures of another color cannot pay', () => {
    const goblin = card('Raging Goblin', 'ai2'), piker = card('Goblin Piker', 'ai2'), elves = card('Llanowar Elves', 'ai2');
    const trail = card('Burn Trail', 'ai2');
    const s = board('ai2', { ai2Battlefield: [goblin, piker, elves], ai2Hand: [trail], ai2ManaPool: pool({ R: 1, C: 3 }) });
    expect(additionalCastCostOptions(trail, s, 'ai2')[0].options[0].candidates.map(c => c.instanceId).sort()).toEqual([goblin.instanceId, piker.instanceId].sort());
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: trail.instanceId, targetCardId: 'ai3', additionalCostChoices: [0], tapIds: [goblin.instanceId, piker.instanceId] }));
    // The copy may take a new target: the seat's planner sends it at another opponent.
    expect(done.ai3Life).toBe(37);
    expect(['player', 'ai'].reduce((n, seat) => n + 40 - done[seat + 'Life'], 0)).toBe(3);
    expect(done.logHistory.join('\n')).toMatch(/copies "Burn Trail" with "Burn Trail Conspire"/);
    expect(all(done, 'ai2').filter(c => c.tapped).map(c => c.instanceId).sort()).toEqual([goblin.instanceId, piker.instanceId].sort());
    const green = board('ai2', { ai2Battlefield: [elves, card('Llanowar Elves', 'ai2')], ai2Hand: [trail], ai2ManaPool: pool({ R: 1, C: 3 }) });
    expect(additionalCastCostOptions(trail, green, 'ai2')[0].options[0].available).toBe(false);
  });

  it('the practice AI pays casualty with a small creature, and the stamps leave with the spell', () => {
    const token = card('Grizzly Bears', 'ai', { isToken: true, name: 'Bear Token' });
    const join = card('Join the Maestros', 'ai');
    const s = board('ai', { aiBattlefield: [token, ...Array.from({ length: 5 }, () => card('Swamp', 'ai'))], aiHand: [join] });
    expect(generateDummyActions(s).actions).toContainEqual(expect.objectContaining({ type: 'CAST_SPELL', cardId: join.instanceId, additionalCostChoices: [0] }));
    expect(restoreCastFace({ ...join, casualtyPaid: true, conspired: true })).not.toHaveProperty('casualtyPaid');
  });
});
