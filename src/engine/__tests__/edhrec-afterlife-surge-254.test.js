import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-afterlife-surge-254.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { surgeAvailable, spectacleAvailable } from '../surge';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_as_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const zero = { player: 0, ai: 0, ai2: 0, ai3: 0 };

describe('afterlife (EDHREC cluster 254)', () => {
  it.each(ENGINE)('%s: a dying afterlife creature leaves its 1/1 flying Spirits', who => {
    const ministrant = card('Ministrant of Obligation', who);
    const trig = compileAbilities(ministrant).find(a => a.keyword === 'afterlife');
    expect(trig).toMatchObject({ trigger: 'When this creature dies', effects: [{ kind: 'token', amount: 2 }] });
    const s = board(who, { [who + 'Battlefield']: [ministrant] });
    const died = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: ministrant.instanceId, to: 'graveyard' }], who));
    const spirits = died[who + 'Battlefield'].filter(c => /Spirit/.test(c.typeLine || ''));
    expect(spirits).toHaveLength(2);
    expect(hasKeywordWithStatics(spirits[0], 'flying', computeStatics(died))).toBe(true);
    expect(effectiveStats(died, spirits[0])).toMatchObject({ power: 1, toughness: 1 });
  });
});

describe('surge and spectacle (EDHREC cluster 254)', () => {
  it('reads both as ways to cast, and their "cost was paid" riders', () => {
    const props = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'property').map(a => a.property);
    expect(props('Reckless Bushwhacker')).toContain('surge');
    expect(props('Skewer the Critics')).toContain('spectacle');
    const crush = compileAbilities(card('Crush of Tentacles', 'ai')).flatMap(a => a.effects || []);
    expect(crush).toContainEqual(expect.objectContaining({ kind: 'conditional', condition: { kind: 'altKeywordPaid', keyword: 'surge' } }));
  });

  it.each(ENGINE)('%s: surge is offered only after another spell this turn; Reckless Bushwhacker\'s rider reads it', who => {
    const bush = card('Reckless Bushwhacker', who), opt = card('Opt', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Hand']: [opt, bush], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ U: 1, R: 1, C: 1 }) });
    expect(surgeAvailable(bush, s, who)).toBe(false);
    const early = act(s, who, { type: 'CAST_SPELL', cardId: bush.instanceId, surged: true });
    expect(early[who + 'Hand'].map(c => c.instanceId)).toContain(bush.instanceId);
    const afterOpt = drain(act(s, who, { type: 'CAST_SPELL', cardId: opt.instanceId }));
    expect(surgeAvailable(bush, afterOpt, who)).toBe(true);
    const done = drain(act(afterOpt, who, { type: 'CAST_SPELL', cardId: bush.instanceId, surged: true }));
    const entered = live(done, bush.instanceId);
    expect(entered).toBeTruthy();
    expect(entered.surged).toBe(true);
    const statics = computeStatics(done);
    expect(effectiveStats(done, live(done, bears.instanceId)).power).toBe(3);
    expect(hasKeywordWithStatics(live(done, bears.instanceId), 'haste', statics)).toBe(true);
  });

  it('Crush of Tentacles surged bounces every nonland permanent and leaves its 8/8 Octopus', () => {
    const crush = card('Crush of Tentacles', 'ai2'), opt = card('Opt', 'ai2');
    const angel = card('Serra Angel', 'ai3'), bears = card('Grizzly Bears', 'ai2'), land = card('Island', 'ai2');
    const s = board('ai2', { ai2Hand: [opt, crush], ai2Battlefield: [bears, land], ai3Battlefield: [angel], ai2ManaPool: pool({ U: 3, C: 3 }) });
    const afterOpt = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: opt.instanceId }));
    const done = drain(act(afterOpt, 'ai2', { type: 'CAST_SPELL', cardId: crush.instanceId, surged: true }));
    expect(done.ai3Hand.map(c => c.instanceId)).toContain(angel.instanceId);
    expect(done.ai2Hand.map(c => c.instanceId)).toContain(bears.instanceId);
    expect(live(done, land.instanceId)).toBeTruthy();
    expect(done.ai2Battlefield.some(c => /Octopus/.test(c.typeLine || '') && Number(c.power) === 8)).toBe(true);
  });

  it.each(ENGINE)('%s: spectacle is offered only after an opponent lost life this turn', who => {
    const skewer = card('Skewer the Critics', who), foe = foeOf(who);
    const s = board(who, { [who + 'Hand']: [skewer], [who + 'ManaPool']: pool({ R: 1 }), lifeLostThisTurn: { ...zero } });
    expect(spectacleAvailable(skewer, s, who)).toBe(false);
    expect(validateAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: skewer.instanceId, spectacled: true, targetCardId: foe }, who, 'ai')).ok).toBe(false);
    const hurt = { ...s, lifeLostThisTurn: { ...zero, [foe]: 2 } };
    expect(spectacleAvailable(skewer, hurt, who)).toBe(true);
    const selfOnly = { ...s, lifeLostThisTurn: { ...zero, [who]: 2 } };
    expect(spectacleAvailable(skewer, selfOnly, who)).toBe(false);
    const done = drain(act(hurt, who, { type: 'CAST_SPELL', cardId: skewer.instanceId, spectacled: true, targetCardId: foe }));
    expect(done[foe + 'Life']).toBe(37);
  });

  it('Rafter Demon cast for spectacle makes each opponent discard; the practice AI takes the cheaper surge', () => {
    const demon = card('Rafter Demon', 'ai');
    const hands = Object.fromEntries(['player', 'ai2', 'ai3'].map(seat => [seat + 'Hand', [card('Island', seat), card('Island', seat)]]));
    const s = board('ai', { aiHand: [demon], aiManaPool: pool({ B: 1, R: 1, C: 3 }), lifeLostThisTurn: { ...zero, ai3: 1 }, ...hands });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: demon.instanceId, spectacled: true }));
    expect(['player', 'ai2', 'ai3'].map(seat => done[seat + 'Hand'].length)).toEqual([1, 1, 1]);

    const avenger = card('Jwar Isle Avenger', 'ai2');
    const t = board('ai2', { ai2Hand: [avenger], ai2ManaPool: pool({ U: 1, C: 2 }), spellsCastThisTurn: { ai2: { all: 1, noncreature: 1 } } });
    const plan = generateDummyActions(viewFor(t, 'ai2')).actions.find(a => a.type === 'CAST_SPELL');
    expect(plan).toMatchObject({ surged: true });
  });
});
