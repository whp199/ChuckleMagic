import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bending-216.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, castableFromExile } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { stripUntilEndOfTurn } from '../temporary';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';
import { toScenario, loadScenario } from '../../services/scenario';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bd_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 10 && n.stack.length; i++) n = resolveTop(n); return n; };
const stats = (s, c) => effectiveStats(s, c);

describe('earthbend', () => {
  it('parses the keyword action with its reminder target, X definitions and Kyoshi\'s untap', () => {
    const cub = compileAbilities(card('Badgermole Cub', 'ai')).find(a => a.kind === 'triggered');
    expect(cub.effects).toEqual([expect.objectContaining({ kind: 'earthbend', amount: 1, target: 'land you control' })]);
    expect(compileAbilities(card('Rockalanche', 'ai'))[0].effects[0]).toMatchObject({ kind: 'earthbend', amount: 'X', xFrom: { kind: 'count' } });
    expect(compileAbilities(card('Toph, Earthbending Master', 'ai')).find(a => /attack/.test(a.trigger || '')).effects[0])
      .toMatchObject({ kind: 'earthbend', xFrom: { kind: 'playerCounter', counterType: 'experience' } });
    expect(compileAbilities(card("Beifong's Bounty Hunters", 'ai'))[0].effects[0]).toMatchObject({ kind: 'earthbend', xFrom: { kind: 'subjectPower' } });
    expect(compileAbilities(card('Avatar Kyoshi, Earthbender', 'ai')).find(a => a.kind === 'triggered').effects[0]).toMatchObject({ kind: 'earthbend', amount: 8, untap: true });
  });

  it.each(SEATS)('%s casts Earthbending Lesson: its Forest is a 4/4 land creature with haste', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const lesson = card('Earthbending Lesson', who);
    const forest = card('Forest', who, { enteredAt: 1 });
    s[who + 'Hand'] = [lesson]; s[who + 'Battlefield'] = [forest];
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 3 };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: lesson.instanceId, targetCardId: forest.instanceId }));
    const land = done[who + 'Battlefield'].find(c => c.instanceId === forest.instanceId);
    const statics = computeStatics(done);
    expect(effectiveTypeLine(land, statics)).toMatch(/Land Creature — Forest/);
    expect(stats(done, land)).toMatchObject({ power: 4, toughness: 4 });
    expect(hasKeywordWithStatics(land, 'haste', statics)).toBe(true);
    expect(land.earthbentOf).toMatchObject({ returns: 1, power: null });
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Earthbending Lesson']);
  });

  it.each(SEATS)('%s: an earthbent land that dies returns to the battlefield tapped, a plain land again', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const cub = card('Badgermole Cub', who);
    const forest = card('Forest', who);
    s[who + 'Hand'] = [cub]; s[who + 'Battlefield'] = [forest];
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 };
    let n = drain(act(s, who, { type: 'CAST_SPELL', cardId: cub.instanceId }));
    const bent = n[who + 'Battlefield'].find(c => c.instanceId === forest.instanceId);
    expect(stats(n, bent)).toMatchObject({ power: 1, toughness: 1 });
    const opp = who === 'ai' ? 'ai2' : 'ai';
    const bolt = card('Lightning Bolt', opp);
    n = { ...n, activePlayer: opp, priorityPlayer: opp, [opp + 'Hand']: [bolt], [opp + 'ManaPool']: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 } };
    n = act(n, opp, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: forest.instanceId });
    n = resolveTop(n);
    expect(n.stack.at(-1)?.card?.keywordReturn?.kind).toBe('earthbend');
    expect(n[who + 'Graveyard'].find(c => c.instanceId === forest.instanceId)?.typeLine).toBe('Basic Land — Forest');
    n = drain(n);
    const back = n[who + 'Battlefield'].find(c => c.name === 'Forest');
    expect(back).toMatchObject({ tapped: true });
    expect(back.earthbentOf).toBeUndefined();
    expect(back.typeLine).toBe('Basic Land — Forest');
    expect(back.counters?.['+1/+1'] || 0).toBe(0);
    expect(n[who + 'Graveyard'].some(c => c.name === 'Forest')).toBe(false);
  });

  it('an earthbent land that is exiled returns tapped; one that left exile first stays put', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const forest = card('Forest', 'ai3');
    s.ai3Battlefield = [forest];
    let n = applyMutations(s, [{ type: 'EARTHBEND', cardId: forest.instanceId, amount: 2 }, { type: 'ADD_COUNTER', cardId: forest.instanceId, counterType: '+1/+1', amount: 2 }], 'ai3');
    const plow = card('Swords to Plowshares', 'ai');
    n = { ...n, activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [plow], aiManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 } };
    n = resolveTop(act(n, 'ai', { type: 'CAST_SPELL', cardId: plow.instanceId, targetCardId: forest.instanceId }));
    expect(n.ai3Life).toBe(42);
    expect(n.ai3Exile.map(c => c.typeLine)).toEqual(['Basic Land — Forest']);
    const pending = n;
    n = drain(n);
    expect(n.ai3Battlefield.find(c => c.name === 'Forest')).toMatchObject({ tapped: true });
    // The card moved on before the return resolved: a new object, not returned.
    const moved = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: forest.instanceId, to: 'hand' }], 'ai3');
    const left = drain(moved);
    expect(left.ai3Hand.map(c => c.name)).toEqual(['Forest']);
    expect(left.ai3Battlefield.some(c => c.name === 'Forest')).toBe(false);
  });

  it('Ba Sing Se earthbends at sorcery speed for a model seat; the validator refuses an opponent\'s land', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const city = card('Ba Sing Se', 'ai2');
    const forest = card('Forest', 'ai2');
    const theirs = card('Forest', 'ai3');
    s.ai2Battlefield = [city, forest]; s.ai3Battlefield = [theirs];
    s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 2 };
    const ability = compileAbilities(city).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'earthbend');
    const view = viewFor(s, 'ai2');
    const bad = validateAiAction(view, swapAction({ type: 'ACTIVATE_ABILITY', cardId: city.instanceId, abilityId: ability.id, targetCardId: theirs.instanceId }, 'ai2', 'ai'));
    expect(bad.ok).toBe(false);
    const done = drain(act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: city.instanceId, abilityId: ability.id, targetCardId: forest.instanceId }));
    const land = done.ai2Battlefield.find(c => c.instanceId === forest.instanceId);
    expect(land.counters['+1/+1']).toBe(2);
    expect(done.ai2Battlefield.find(c => c.instanceId === city.instanceId).tapped).toBe(true);
  });

  it('Rockalanche counts Forests; an engine seat aims an entry earthbend at its own land', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const rock = card('Rockalanche', 'ai');
    const forests = [card('Forest', 'ai'), card('Forest', 'ai'), card('Forest', 'ai')];
    s.aiHand = [rock]; s.aiBattlefield = forests; s.aiManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 2 };
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: rock.instanceId, targetCardId: forests[1].instanceId }));
    expect(done.aiBattlefield.find(c => c.instanceId === forests[1].instanceId).counters['+1/+1']).toBe(3);
    const t = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const toph = card('Toph, the Blind Bandit', 'ai3');
    t.ai3Hand = [toph]; t.ai3Battlefield = [card('Forest', 'ai3')]; t.aiBattlefield = [card('Forest', 'ai')];
    t.ai3ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 2 };
    const after = drain(act(t, 'ai3', { type: 'CAST_SPELL', cardId: toph.instanceId }));
    expect(after.ai3Battlefield.find(c => c.name === 'Forest').counters['+1/+1']).toBe(2);
    expect(after.aiBattlefield[0].earthbentOf).toBeUndefined();
  });

  it('a human seat chooses the land; Avatar Kyoshi untaps the land it earthbends', () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const forest = card('Forest', 'player', { tapped: true });
    const kyoshi = card('Avatar Kyoshi, Earthbender', 'player');
    s.playerBattlefield = [kyoshi, forest];
    const ability = compileAbilities(kyoshi).find(a => a.kind === 'triggered');
    const item = { instanceId: 'trig_k', controller: 'player', isTrigger: true, card: { instanceId: 'trig_kc', isTrigger: true, name: 'Kyoshi', originalCard: kyoshi, ability },
      triggerContext: { eventType: 'beginCombat', subjectController: 'player' } };
    const waiting = resolveScriptedItem({ ...s, stack: [item] }, item);
    expect(waiting.handled).toBe(false);
    const chosen = { ...item, targetCardId: forest.instanceId };
    const done = resolveScriptedItem({ ...s, stack: [chosen] }, chosen).state;
    const land = done.playerBattlefield.find(c => c.instanceId === forest.instanceId);
    expect(land).toMatchObject({ tapped: false, counters: { '+1/+1': 8 } });
  });

  it('a land played this turn and earthbent can attack at once (haste); an older animation\'s P/T yields to the 0/0', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const forest = card('Forest', 'ai', { summoningSickness: true });
    s.aiBattlefield = [forest];
    expect(canDeclareAttacker(forest, computeStatics(s)).ok).toBe(false);
    const animated = applyMutations(s, [{ type: 'ANIMATE_PERMANENT', cardIds: [forest.instanceId], power: 5, toughness: 5 }], 'ai');
    const bent = applyMutations(animated, [{ type: 'EARTHBEND', cardId: forest.instanceId, amount: 2 }, { type: 'ADD_COUNTER', cardId: forest.instanceId, counterType: '+1/+1', amount: 2 }], 'ai');
    const land = bent.aiBattlefield[0];
    expect(canDeclareAttacker(land, computeStatics(bent)).ok).toBe(true);
    expect(stats(bent, land)).toMatchObject({ power: 2, toughness: 2 });
    // The animation's end-of-turn restore hands back the earthbent land, not the printed Forest.
    const cleaned = stripUntilEndOfTurn(land);
    expect(cleaned).toMatchObject({ typeLine: 'Basic Land Creature — Forest', power: 0, toughness: 0 });
    expect(cleaned.earthbentOf).toMatchObject({ typeLine: 'Basic Land — Forest', power: null });
  });

  it('keeps the stamp through capture and a named scenario; a blinked land is a plain land', async () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const forest = card('Forest', 'ai');
    s.aiBattlefield = [forest];
    const bent = applyMutations(s, [{ type: 'EARTHBEND', cardId: forest.instanceId, amount: 3 }, { type: 'ADD_COUNTER', cardId: forest.instanceId, counterType: '+1/+1', amount: 3 }], 'ai');
    const captured = await loadScenario(JSON.parse(JSON.stringify(toScenario(bent, { mode: 'capture' }))));
    expect(captured.state.aiBattlefield[0].earthbentOf).toMatchObject({ returns: 1 });
    const named = await loadScenario(JSON.parse(JSON.stringify(toScenario(bent))));
    const reloaded = named.state.aiBattlefield[0];
    expect(reloaded.earthbentOf).toMatchObject({ returns: 1 });
    expect(stats(named.state, reloaded)).toMatchObject({ power: 3, toughness: 3 });
    expect(reloaded.permanentKeywords).toEqual(['haste']);
    const blinked = applyMutations(bent, [{ type: 'MOVE_CARD', cardId: forest.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: forest.instanceId, to: 'battlefield', controller: 'ai' }], 'ai');
    const plain = blinked.aiBattlefield.find(c => c.name === 'Forest');
    expect(plain.earthbentOf).toBeUndefined();
    expect(plain.typeLine).toBe('Basic Land — Forest');
    expect(plain.permanentKeywords).toBeUndefined();
  });
});

describe('airbend', () => {
  it.each(SEATS)('%s airbends an opponent\'s creature; its owner may cast it for {2} while it is exiled', who => {
    const opp = who === 'ai' ? 'ai2' : 'ai';
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const lesson = card('Airbending Lesson', who);
    const bears = card('Grizzly Bears', opp);
    s[who + 'Hand'] = [lesson]; s[opp + 'Battlefield'] = [bears];
    s[who + 'Library'] = [card('Island', who)];
    s[who + 'ManaPool'] = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 2 };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: lesson.instanceId, targetCardId: bears.instanceId }));
    const exiled = done[opp + 'Exile'].find(c => c.instanceId === bears.instanceId);
    expect(exiled.castPermission).toMatchObject({ by: opp, airbend: true, altCost: '{2}', free: false });
    expect(done[who + 'Hand'].map(c => c.name)).toEqual(['Island']);
    expect(castableFromExile(exiled, { ...done, activePlayer: opp, priorityPlayer: opp }, opp)).toBe(true);
    expect(castableFromExile(exiled, done, who)).toBe(false);
    const theirTurn = { ...done, activePlayer: opp, priorityPlayer: opp, currentPhase: 'main1', [opp + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } };
    const cast = act(theirTurn, opp, { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect(cast.stack).toHaveLength(1);
    expect(cast[opp + 'ManaPool'].C).toBe(0);
    const back = drain(cast);
    expect(back[opp + 'Battlefield'].map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(back[opp + 'Battlefield'][0].castPermission).toBeUndefined();
  });

  it('a token airbended is gone; Aang\'s "another target creature" never takes Aang, and an engine seat aims at an opponent', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const aang = card('Aang, Airbending Master', 'ai');
    const bears = card('Grizzly Bears', 'ai2');
    s.aiHand = [aang]; s.ai2Battlefield = [bears]; s.aiManaPool = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 4 };
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: aang.instanceId }));
    expect(done.aiBattlefield.map(c => c.name)).toEqual(['Aang, Airbending Master']);
    expect(done.ai2Exile.map(c => c.name)).toEqual(['Grizzly Bears']);
    const token = { ...card('Grizzly Bears', 'ai3'), isToken: true };
    const gone = applyMutations({ ...s, ai3Battlefield: [token] }, [{ type: 'MOVE_CARD', cardId: token.instanceId, to: 'exile' },
      { type: 'GRANT_EXILED_CAST', cardId: token.instanceId, airbend: true }], 'ai');
    expect(gone.ai3Exile || []).toHaveLength(0);
  });

  it('a cast from exile without the {2} is refused; an airbended instant is a response the priority scan sees', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const bolt = card('Lightning Bolt', 'ai3', { castPermission: { by: 'ai3', free: false, altCost: '{2}', airbend: true, sourceName: 'Airbend' } });
    s.ai3Exile = [bolt]; s.aiBattlefield = [card('Grizzly Bears', 'ai')];
    s.ai3ManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 };
    const poor = act(s, 'ai3', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: s.aiBattlefield[0].instanceId });
    expect(poor.stack).toHaveLength(0);
    const rich = { ...s, ai3ManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } };
    const cast = act(rich, 'ai3', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: s.aiBattlefield[0].instanceId });
    expect(cast.stack).toHaveLength(1);
  });
});

describe('the practice AI bends', () => {
  it('activates Ba Sing Se on its own land, casts Earthbending Lesson, and airbends an opponent\'s best creature', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const city = card('Ba Sing Se', 'ai'), forest = card('Forest', 'ai');
    s.aiBattlefield = [city, forest, card('Forest', 'ai'), card('Forest', 'ai')];
    s.ai2Battlefield = [card('Forest', 'ai2')];
    const plan = generateDummyActions(s).actions;
    const activation = plan.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === city.instanceId);
    expect(activation).toBeTruthy();
    expect(s.aiBattlefield.some(c => c.instanceId === activation.targetCardId)).toBe(true);
    const lesson = card('Earthbending Lesson', 'ai');
    const t = { ...s, aiBattlefield: [forest], aiHand: [lesson], aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 3 } };
    const cast = generateDummyActions(t).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === lesson.instanceId);
    expect(cast).toMatchObject({ targetCardId: forest.instanceId });
    const air = card('Airbending Lesson', 'ai');
    const u = { ...s, aiBattlefield: [], aiHand: [air], aiManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 2 }, ai2Battlefield: [card('Grizzly Bears', 'ai2')] };
    const aimed = generateDummyActions(u).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === air.instanceId);
    expect(u.ai2Battlefield.some(c => c.instanceId === aimed?.targetCardId)).toBe(true);
  });
});
