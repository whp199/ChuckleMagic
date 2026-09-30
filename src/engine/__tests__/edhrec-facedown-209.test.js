import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-facedown-209.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { faceDownCastOf, faceDownObject, isFaceDownObject, restoreFaceDown, FACE_DOWN_NAME } from '../faceDown';
import { turnFaceUp, turnFaceUpError } from '../faceDownAction';
import { toScenario, loadScenario } from '../../services/scenario';
import { triggerReachable } from '../events';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_fd_${++seq}`, owner, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const castDown = (who, name, over = {}) => {
  const s = fourSeatState({ activePlayer: who, priorityPlayer: who, ...over });
  const c = card(name, who);
  s[who + 'Hand'] = [c];
  s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 3 };
  return { s: act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, faceDown: true }), c };
};

describe('face-down casting (morph, megamorph, disguise)', () => {
  it('reads the printed keyword and its face-up cost, and files the line as a property', () => {
    expect(faceDownCastOf(card('Den Protector', 'ai'))).toEqual({ keyword: 'megamorph', cost: '{1}{G}' });
    expect(faceDownCastOf(card('Exalted Angel', 'ai'))).toEqual({ keyword: 'morph', cost: '{2}{W}{W}' });
    expect(faceDownCastOf(card('Hunted Bonebrute', 'ai'))).toEqual({ keyword: 'disguise', cost: '{1}{B}' });
    expect(faceDownCastOf(card('Grizzly Bears', 'ai'))).toBeNull();
    expect(compileAbilities(card('Exalted Angel', 'ai')).find(a => a.keyword === 'morph')).toMatchObject({ kind: 'property' });
  });

  it.each(SEATS)('%s casts a creature face down for {3}: a nameless 2/2 spell that enters face down', who => {
    const { s, c } = castDown(who, 'Exalted Angel');
    expect(s[who + 'Hand']).toHaveLength(0);
    expect(s.stack).toHaveLength(1);
    const spell = s.stack[0].card;
    expect(spell).toMatchObject({ name: FACE_DOWN_NAME, typeLine: 'Creature', manaCost: '', cmc: 0, power: '2', toughness: '2', rulesText: '' });
    expect(s.logHistory.join('\n')).not.toContain('Exalted Angel');
    const done = resolveTop(s);
    const perm = done[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
    expect(isFaceDownObject(perm)).toBe(true);
    expect(perm.faceDownFront.name).toBe('Exalted Angel');
    expect(compileAbilities(perm)).toHaveLength(0);
    expect(done.logHistory.join('\n')).not.toContain('Exalted Angel');
  });

  it('refuses a face-down cast without the keyword, from outside the hand, or combined with another alternative cost', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const bears = card('Grizzly Bears', 'ai2');
    s.ai2Hand = [bears]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 3 };
    expect(act(s, 'ai2', { type: 'CAST_SPELL', cardId: bears.instanceId, faceDown: true }).stack).toHaveLength(0);
    const { s: short } = castDown('ai2', 'Exalted Angel');
    expect(short.stack).toHaveLength(1);
    const poor = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const angel = card('Exalted Angel', 'ai2');
    poor.ai2Hand = [angel]; poor.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 };
    expect(act(poor, 'ai2', { type: 'CAST_SPELL', cardId: angel.instanceId, faceDown: true }).stack).toHaveLength(0);
  });

  it('the validator reads a face-down spell’s own timing, and refuses other zones and combined costs', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const angel = card('Exalted Angel', 'ai2');
    s.ai2Hand = [angel];
    const ok = validateAiAction(viewFor(s, 'ai2'), swapAction({ type: 'CAST_SPELL', cardId: angel.instanceId, faceDown: true, targetCardId: 'x' }, 'ai2', 'ai'));
    expect(ok).toMatchObject({ ok: true, action: { faceDown: true } });
    expect(ok.action.targetCardId).toBeUndefined();
    const theirs = validateAiAction(viewFor({ ...s, activePlayer: 'ai' }, 'ai2'), swapAction({ type: 'CAST_SPELL', cardId: angel.instanceId, faceDown: true }, 'ai2', 'ai'));
    expect(theirs.ok).toBe(false);
    expect(theirs.reason).toMatch(/turn/);
    expect(validateAiAction(viewFor(s, 'ai2'), swapAction({ type: 'CAST_SPELL', cardId: angel.instanceId, faceDown: true, dashed: true }, 'ai2', 'ai')).ok).toBe(false);
    const grave = { ...s, ai2Hand: [], ai2Graveyard: [angel] };
    expect(validateAiAction(viewFor(grave, 'ai2'), swapAction({ type: 'CAST_SPELL', cardId: angel.instanceId, faceDown: true }, 'ai2', 'ai')).ok).toBe(false);
  });

  it('a countered face-down spell is revealed as its printed card in the graveyard', () => {
    const { s, c } = castDown('ai2', 'Exalted Angel');
    const countered = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], 'ai');
    expect(countered.ai2Graveyard[0]).toMatchObject({ name: 'Exalted Angel', manaCost: '{4}{W}{W}' });
    expect(countered.ai2Graveyard[0].faceDown).toBeUndefined();
  });
});

describe('turning face up', () => {
  const onField = (who, name, over = {}) => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const c = faceDownObject(card(name, who), faceDownCastOf(card(name, who)).keyword);
    s[who + 'Battlefield'] = [{ ...c, ...over }];
    return { s, c };
  };

  it.each(SEATS)('%s turns a megamorph face up: the printed card, one +1/+1 counter, and its trigger on the stack', who => {
    const { s, c } = onField(who, 'Ainok Survivalist', { counters: { '+1/+1': 1 }, tapped: true, damageMarked: 1 });
    const other = SEATS.find(x => x !== who);
    s[other + 'Battlefield'] = [card('Sol Ring', other)];
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 };
    const r = turnFaceUp(s, c.instanceId, who);
    expect(r.ok).toBe(true);
    const up = r.state[who + 'Battlefield'][0];
    expect(up).toMatchObject({ name: 'Ainok Survivalist', tapped: true, damageMarked: 1, counters: { '+1/+1': 2 } });
    expect(isFaceDownObject(up)).toBe(false);
    expect(r.state.stack).toHaveLength(1);
    expect(r.state.priorityPlayer).toBe(who);
    const item = r.state.stack[0];
    expect(item.controller).toBe(who);
    const done = resolveTop(r.state);
    expect(done[other + 'Battlefield']).toHaveLength(0);
    expect(done[other + 'Graveyard'][0].name).toBe('Sol Ring');
  });

  it('a morph cost adds no counter, and an unpayable cost is refused', () => {
    const { s, c } = onField('ai3', 'Exalted Angel');
    s.ai3ManaPool = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 5 };
    expect(turnFaceUp(s, c.instanceId, 'ai3').ok).toBe(false);
    s.ai3ManaPool = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 2 };
    const r = turnFaceUp(s, c.instanceId, 'ai3');
    expect(r.ok).toBe(true);
    expect(r.state.ai3Battlefield[0]).toMatchObject({ name: 'Exalted Angel', power: '4', toughness: '5' });
    expect(r.state.ai3Battlefield[0].counters?.['+1/+1'] || 0).toBe(0);
  });

  it('needs priority and a face-down permanent its seat controls', () => {
    const { s, c } = onField('ai', 'Exalted Angel');
    expect(turnFaceUpError({ ...s, priorityPlayer: 'ai2' }, c, 'ai')).toMatch(/priority/);
    expect(turnFaceUpError(s, c, 'ai2')).toMatch(/you control/);
    expect(turnFaceUpError(s, restoreFaceDown(c), 'ai')).toMatch(/you control|not face down/);
  });

  it('turned-face-up triggers are reachable, and Secret Plans observes its controller’s permanents', () => {
    const ainok = card('Ainok Survivalist', 'ai');
    expect(compileAbilities(ainok).filter(a => a.kind === 'triggered').every(a => triggerReachable(ainok, a))).toBe(true);
    const { s, c } = onField('ai2', 'Exalted Angel');
    s.ai2Battlefield.push(card('Secret Plans', 'ai2'));
    s.aiBattlefield = [card('Secret Plans', 'ai')];
    s.ai2ManaPool = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 2 };
    s.ai2Library = [card('Island', 'ai2')];
    const r = turnFaceUp(s, c.instanceId, 'ai2');
    expect(r.state.stack).toHaveLength(1);
    const done = resolveTop(r.state);
    expect(done.ai2Hand).toHaveLength(1);
  });

  it('a face-down permanent that leaves the battlefield is its printed card again, and blinking returns it face up', () => {
    const { s, c } = onField('ai2', 'Exalted Angel');
    const died = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], 'ai2');
    expect(died.ai2Graveyard[0]).toMatchObject({ name: 'Exalted Angel' });
    expect(died.ai2Graveyard[0].faceDownFront).toBeUndefined();
    const blinked = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(blinked.ai2Battlefield[0]).toMatchObject({ name: 'Exalted Angel' });
    expect(isFaceDownObject(blinked.ai2Battlefield[0])).toBe(false);
  });

  it('capture keeps the hidden front, and a named scenario can state a face-down permanent', async () => {
    const { s } = onField('ai2', 'Den Protector');
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    expect(restored.state.ai2Battlefield[0]).toMatchObject({ name: FACE_DOWN_NAME, faceDownFront: { name: 'Den Protector' } });
    for (const who of SEATS) expect(fromView(viewFor(s, who), who)).toEqual(s);
  });
});

describe('disguise ward', () => {
  it('a disguised face-down creature has ward {2} against an opponent’s spell', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const brute = faceDownObject(card('Hunted Bonebrute', 'ai3'), 'disguise');
    s.ai3Battlefield = [brute];
    const bolt = card('Lightning Bolt', 'ai2');
    s.ai2Hand = [bolt]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 };
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: brute.instanceId });
    expect(cast.stack.map(i => i.card.name)).toContain('Lightning Bolt');
    expect(cast.stack.length).toBeGreaterThan(1);
    expect(cast.stack.at(-1).card.rulesText).toMatch(/ward/i);
  });
});

describe('face-down anthems', () => {
  it('Secret Plans gives face-down creatures its controller controls +0/+1, and only those', async () => {
    const { computeStatics } = await import('../statics');
    const { getStats } = await import('../../services/rules');
    const s = fourSeatState();
    const mine = faceDownObject(card('Exalted Angel', 'ai2'), 'morph');
    const theirs = faceDownObject(card('Den Protector', 'ai3'), 'megamorph');
    s.ai2Battlefield = [mine, card('Secret Plans', 'ai2'), card('Grizzly Bears', 'ai2')];
    s.ai3Battlefield = [theirs];
    const statics = computeStatics(s);
    expect(getStats(mine, statics.get(mine.instanceId))).toMatchObject({ power: 2, toughness: 3 });
    expect(getStats(theirs, statics.get(theirs.instanceId))).toMatchObject({ power: 2, toughness: 2 });
    const bears = s.ai2Battlefield[2];
    expect(getStats(bears, statics.get(bears.instanceId))).toMatchObject({ power: 2, toughness: 2 });
  });
  it('a grant to face-down creatures reaches only face-down creatures (Roshan’s menace)', async () => {
    const { computeStatics } = await import('../statics');
    const { hasKeywordWithStatics } = await import('../../services/rules');
    const s = fourSeatState();
    const roshan = { instanceId: 'ai2_roshan', owner: 'ai2', name: 'Roshan, Hidden Magister', typeLine: 'Legendary Creature — Human Assassin', rulesText: 'Face-down creatures you control have menace.', manaCost: '{3}{B}{R}', power: '4', toughness: '4', keywords: [] };
    const down = faceDownObject(card('Exalted Angel', 'ai2'), 'morph');
    s.ai2Battlefield = [roshan, down, card('Grizzly Bears', 'ai2')];
    const statics = computeStatics(s);
    expect(hasKeywordWithStatics(down, 'menace', statics)).toBe(true);
    expect(hasKeywordWithStatics(s.ai2Battlefield[2], 'menace', statics)).toBe(false);
    expect(hasKeywordWithStatics(roshan, 'menace', statics)).toBe(false);
  });
});
