// "You may choose new targets for the copy" (CR 707.10c), for a copy made by a
// spell: the person is asked whatever the copied spell aims at, a computer seat
// aims it, and the copying spell goes to its graveyard once, when that is done.
import { describe, it, expect } from 'vitest';
import { card, human, idOf, names, settle, table } from './r3-table.fixture';
import { answerResolutionChoice } from '../resolutionChoices';
import { canRestorePendingRequests } from '../../services/captureEligibility';

const onStack = (name, controller, over = {}) => { const c = card(name, controller, over.card); return { instanceId: `stack_${c.instanceId}`, controller, targetCardId: null, countered: false, ...over, card: c }; };
/** `who` answers a spell of `ai` with `copy`; `aim` says what the first spell is aimed at. */
const respond = (copy, name, aim, { who = 'player', over = {}, more = {}, stamp = null } = {}) => {
  const zones = seat => ({ lib: ['Forest', 'Island', 'Swamp', 'Forest', 'Island'], ...more[seat], bf: [...({ player: ['Hill Giant'], ai: ['Grizzly Bears'], ai2: ['Serra Angel'], ai3: [] }[seat]), ...(more[seat]?.bf || [])] });
  let s = table({ player: zones('player'), ai: zones('ai'), ai2: zones('ai2'), ai3: zones('ai3') });
  if (who === 'player') s = human(s, 'player');
  const first = onStack(name, 'ai', typeof aim === 'function' ? aim(s) : aim);
  const answer = onStack(copy, who, { targetCardId: first.instanceId, ...over });
  if (stamp) answer.card = { ...answer.card, ...stamp(answer) };
  return settle({ ...s, stack: [first, answer] });
};
const labels = s => s.pendingResolutionChoice?.labels;
const choose = (s, want) => { const i = labels(s).findIndex(l => want.test(l)); if (i < 0) throw new Error(`no ${want} in ${labels(s)}`); return settle(answerResolutionChoice(s, i, {})); };
const lives = s => ['player', 'ai', 'ai2', 'ai3'].map(seat => s[`${seat}Life`]);

describe('new targets for the copy a spell makes', () => {
  it.each(['Reverberate', 'Twincast', 'Fork'])('%s on Lightning Bolt: a player or a creature may be the new target', (name) => {
    let s = respond(name, 'Lightning Bolt', { targetCardId: 'player' });
    expect(s.pendingResolutionChoice.who).toBe('player');
    expect(labels(s)[0]).toBe('Keep all original targets');
    expect(labels(s).some(l => /Serra Angel/.test(l)) && labels(s).some(l => /AI3/i.test(l))).toBe(true);
    expect(names(s, 'player', 'gy')).toEqual([]); // still resolving
    s = choose(s, /AI3/i);
    expect(lives(s)).toEqual([37, 40, 40, 37]); // the copy hits the new target, the original its own
    expect(names(s, 'player', 'gy')).toEqual([name]);
    expect(names(s, 'ai', 'gy')).toEqual(['Lightning Bolt']);
    expect(s.playerGraveyard[0].copyInstruction).toBeUndefined();
  });
  it('the person may keep the target', () => {
    const s = choose(respond('Reverberate', 'Lightning Bolt', { targetCardId: 'player' }), /^Keep all/);
    expect(lives(s)).toEqual([34, 40, 40, 40]);
  });
  it('a target player: Sign in Blood', () => {
    const s = choose(respond('Reverberate', 'Sign in Blood', { targetCardId: 'ai' }), /PLAYER/);
    expect([names(s, 'player', 'hand').length, names(s, 'ai', 'hand').length]).toEqual([2, 2]);
    expect(lives(s)).toEqual([38, 38, 40, 40]);
  });
  it("Narset's Reversal: the copy with its new target, then the original in its owner's hand", () => {
    const open = respond("Narset's Reversal", 'Lightning Bolt', { targetCardId: 'player' });
    expect(names(open, 'ai', 'hand')).toEqual([]);
    const s = choose(open, /AI2/i);
    expect(lives(s)).toEqual([40, 40, 37, 40]);
    expect(names(s, 'ai', 'hand')).toEqual(['Lightning Bolt']);
    expect(names(s, 'ai', 'gy')).toEqual([]);
    expect(names(s, 'player', 'gy')).toEqual(["Narset's Reversal"]);
  });
  it('Fork: the copy is red', () => {
    let s = respond('Fork', 'Sign in Blood', { targetCardId: 'ai' });
    s = answerResolutionChoice(s, labels(s).findIndex(l => /PLAYER/.test(l)), {});
    expect(s.stack.find(i => i.isCopy).card.colors).toEqual(['R']);
    expect(s.stack.find(i => !i.isCopy).card.colors).toEqual(['B']);
  });
  it('a permanent is still clicked on the board, as before', () => {
    const s = respond('Reverberate', 'Murder', t => ({ targetCardId: idOf(t, 'Hill Giant') }));
    expect(s.pendingResolutionChoice).toBeFalsy();
  });
  it('a spell without a target is copied without a question', () => {
    const s = respond('Reverberate', 'Divination', {});
    expect(s.pendingResolutionChoice).toBeFalsy();
    expect([names(s, 'player', 'hand').length, names(s, 'ai', 'hand').length]).toEqual([2, 2]);
  });
  it('a computer seat is not asked: its copy does not hit itself', () => {
    const s = respond('Reverberate', 'Lightning Bolt', { targetCardId: 'ai2' }, { who: 'ai2' });
    expect(s.pendingResolutionChoice).toBeFalsy();
    expect(s.ai2Life).toBe(37); // the original only
    expect(names(s, 'ai2', 'gy')).toEqual(['Reverberate']);
  });
  it('and it keeps a target that is not its own', () => {
    expect(lives(respond('Reverberate', 'Lightning Bolt', { targetCardId: 'player' }, { who: 'ai2' }))).toEqual([34, 40, 40, 40]);
  });
  it('Twinning Staff: each of the two copies has its own target', () => {
    let s = respond('Reverberate', 'Lightning Bolt', { targetCardId: 'player' }, { more: { player: { bf: ['Twinning Staff'] } } });
    s = choose(choose(s, /AI2/i), /AI3/i);
    expect(lives(s)).toEqual([37, 40, 37, 37]);
    expect(names(s, 'player', 'gy')).toEqual(['Reverberate']);
  });
  it('a copying spell cast by flashback is exiled, not put into the graveyard (CR 702.34a)', () => {
    const s = choose(respond('Reverberate', 'Lightning Bolt', { targetCardId: 'player' }, { over: { exileOnResolve: true } }), /AI2/i);
    expect(names(s, 'player', 'gy')).toEqual([]);
    expect(names(s, 'player', 'ex')).toEqual(['Reverberate']);
  });
  it('buyback and rebound hold after the answer as well (CR 702.27a, 702.88a)', () => {
    const back = respond('Reiterate', 'Lightning Bolt', { targetCardId: 'player' }, { over: { castFrom: 'hand' }, stamp: () => ({ castBuyback: true }) });
    expect(names(choose(back, /AI2/i), 'player', 'hand')).toEqual(['Reiterate']);
    const again = respond('Reverberate', 'Lightning Bolt', { targetCardId: 'player' }, { over: { castFrom: 'hand' }, stamp: item => ({ grantedReboundCast: item.instanceId }) });
    expect(names(choose(again, /AI2/i), 'player', 'ex')).toEqual(['Reverberate']);
  });
  it('Increasing Vengeance cast from the graveyard makes two copies and is exiled after the second', () => {
    let s = human(table({ player: { lib: ['Forest'] }, ai: {}, ai2: {}, ai3: {} }), 'player');
    const own = onStack('Lightning Bolt', 'player', { targetCardId: 'ai' });
    s = settle({ ...s, stack: [own, onStack('Increasing Vengeance', 'player', { targetCardId: own.instanceId, exileOnResolve: true, castFrom: 'graveyard' })] });
    s = choose(choose(s, /AI2/i), /AI3/i);
    expect(lives(s)).toEqual([40, 37, 37, 37]);
    expect(names(s, 'player', 'ex')).toEqual(['Increasing Vengeance']);
    expect(names(s, 'player', 'gy')).toEqual(['Lightning Bolt']);
  });
  it('a match may be saved while the question is open', () => {
    const s = JSON.parse(JSON.stringify(respond('Reverberate', 'Lightning Bolt', { targetCardId: 'player' })));
    expect(canRestorePendingRequests(s)).toBe(true);
    expect(lives(choose(s, /AI2/i))).toEqual([37, 40, 37, 40]);
  });
});
