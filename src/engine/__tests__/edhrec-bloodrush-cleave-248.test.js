import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bloodrush-248.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, handActivatableAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { cleaveCostOf, cleaveCard, cleavedText, restoreCleave } from '../cleave';
import { restoreCastFace } from '../castFaces';
import { hasKeywordWithStatics } from '../../services/rules';
import { generateDummyActions, aiBloodrushPlan } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_br_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const inCombat = (who, over = {}) => board(who, { currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true,
  blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });

describe('bloodrush (EDHREC cluster 248)', () => {
  it('reads every bloodrush as a hand activation aimed at an attacking creature', () => {
    for (const name of ['Wasteland Viper', 'Rubblehulk', 'Ghor-Clan Rampager', 'Rubblebelt Maaka', 'Viashino Shanktail']) {
      const ability = handActivatableAbilities(card(name, 'ai'))[0];
      expect(ability).toMatchObject({ keyword: 'bloodrush', activationZone: 'hand' });
      expect(ability.effects[0].target).toBe('attacking creature');
    }
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Ghor-Clan Rampager discarded onto an attacking Bears gives +4/+4 and trample', who => {
    const rampager = card('Ghor-Clan Rampager', who);
    const bears = card('Grizzly Bears', who, { attacking: true, attackingPlayer: who === 'ai' ? 'ai2' : 'ai', tapped: true });
    const s = inCombat(who, { [who + 'Hand']: [rampager], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ R: 1, G: 1 }) });
    const ability = handActivatableAbilities(rampager)[0];
    const done = drain(act(s, who, { type: 'CYCLE_CARD', cardId: rampager.instanceId, abilityId: ability.id, targetCardId: bears.instanceId }));
    expect(done[who + 'Graveyard'].map(c => c.instanceId)).toContain(rampager.instanceId);
    const after = live(done, who, bears.instanceId);
    expect(effectiveStats(done, after)).toMatchObject({ power: 6, toughness: 6 });
    expect(hasKeywordWithStatics(after, 'trample', computeStatics(done))).toBe(true);
  });

  it('Rubblehulk pumps by the lands its controller has; a creature that is not attacking cannot be aimed at', () => {
    const hulk = card('Rubblehulk', 'ai');
    const giant = card('Hill Giant', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true });
    const idle = card('Grizzly Bears', 'ai');
    const lands = [card('Forest', 'ai'), card('Mountain', 'ai'), card('Forest', 'ai', { tapped: true })];
    const s = inCombat('ai', { aiHand: [hulk], aiBattlefield: [giant, idle, ...lands], aiManaPool: pool({ R: 1, G: 1, C: 1 }) });
    const ability = handActivatableAbilities(hulk)[0];
    const done = drain(act(s, 'ai', { type: 'CYCLE_CARD', cardId: hulk.instanceId, abilityId: ability.id, targetCardId: giant.instanceId }));
    expect(effectiveStats(done, live(done, 'ai', giant.instanceId))).toMatchObject({ power: 6, toughness: 6 });
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: hulk.instanceId, abilityId: ability.id, targetCardId: idle.instanceId }).reason).toMatch(/targets attacking creature/);
  });

  it('the practice AI bloodrushes onto its unblocked attacker once blockers are declared', () => {
    const maaka = card('Rubblebelt Maaka', 'ai');
    const blocked = card('Hill Giant', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: ['ai2_wall'] });
    const free = card('Grizzly Bears', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true });
    const s = inCombat('ai', { aiHand: [maaka], aiBattlefield: [blocked, free, card('Mountain', 'ai')] });
    expect(aiBloodrushPlan(s)).toMatchObject({ card: { instanceId: maaka.instanceId }, target: { instanceId: free.instanceId } });
    expect(generateDummyActions(s).actions[0]).toMatchObject({ type: 'CYCLE_CARD', cardId: maaka.instanceId, targetCardId: free.instanceId });
    expect(aiBloodrushPlan({ ...s, currentPhase: 'main1' })).toBeNull();
  });

  it('Pyrewild Shaman pays {3} from the graveyard to return to hand after its controller\'s creatures connect', () => {
    const shaman = card('Pyrewild Shaman', 'ai');
    const ability = compileAbilities(shaman).find(a => a.kind === 'triggered');
    expect(ability.effects.map(e => e.kind)).toEqual(['payGate', 'ifYouDo']);
    expect(ability.effects[1].then[0]).toMatchObject({ kind: 'returnSelfFromGraveyard', destination: 'hand' });
  });
});

describe('cleave (EDHREC cluster 248)', () => {
  it('reads the printed words without the brackets, and the cleaved words without the bracketed ones', () => {
    const wash = card('Wash Away', 'ai');
    expect(cleaveCostOf(wash)).toBe('{1}{U}{U}');
    expect(compiledSpellEffects(wash)[0].effects[0]).toMatchObject({ kind: 'counterSpell', filter: { notCastFromHand: true } });
    expect(compiledSpellEffects(cleaveCard(wash))[0].effects[0]).toMatchObject({ kind: 'counterSpell', filter: { any: true } });
    expect(cleavedText(card('Dig Up', 'ai').rulesText)).toMatch(/Search your library for a card, put it into your hand, then shuffle\./);
    expect(restoreCleave(cleaveCard(wash)).rulesText).toBe(wash.rulesText);
    expect(restoreCastFace({ ...wash, cleaved: false })).not.toHaveProperty('cleaved');
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Fierce Retribution cleaved destroys a creature that is not attacking; cast normally it cannot', who => {
    const fierce = card('Fierce Retribution', who);
    const foe = who === 'ai' ? 'ai2' : 'ai';
    const angel = card('Serra Angel', foe);
    const s = board(who, { [who + 'Hand']: [fierce], [who + 'ManaPool']: pool({ W: 1, C: 5 }), [foe + 'Battlefield']: [angel] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: fierce.instanceId, cleaved: true, targetCardId: angel.instanceId }));
    expect(done[foe + 'Graveyard'].map(c => c.instanceId)).toContain(angel.instanceId);
    const back = done[who + 'Graveyard'].find(c => c.instanceId === fierce.instanceId);
    expect(back.rulesText).toMatch(/\[attacking\]/);
    expect(back).not.toHaveProperty('cleaved');
    const plain = act({ ...s, [who + 'ManaPool']: pool({ W: 1, C: 1 }) }, who, { type: 'CAST_SPELL', cardId: fierce.instanceId, targetCardId: angel.instanceId });
    expect(plain[who + 'Hand'].map(c => c.instanceId)).toContain(fierce.instanceId);
  });

  it('Winged Portent counts creatures with flying, cleaved every creature; Wash Away counters only a spell not cast from the hand unless cleaved', () => {
    const portent = card('Winged Portent', 'ai3');
    const field = [card('Serra Angel', 'ai3'), card('Grizzly Bears', 'ai3'), card('Hill Giant', 'ai3')];
    const s = board('ai3', { ai3Hand: [portent], ai3Battlefield: field, ai3ManaPool: pool({ U: 2, G: 1, C: 3 }) });
    const plain = drain(act({ ...s, ai3ManaPool: pool({ U: 2, C: 1 }) }, 'ai3', { type: 'CAST_SPELL', cardId: portent.instanceId }));
    expect(plain.ai3Hand).toHaveLength(1);
    const cleaved = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: portent.instanceId, cleaved: true }));
    expect(cleaved.ai3Hand).toHaveLength(3);

    const wash = card('Wash Away', 'ai2');
    const bolt = card('Lightning Bolt', 'ai');
    const spellFromHand = { instanceId: 'stack_bolt', card: bolt, controller: 'ai', castFrom: 'hand', targetCardId: 'ai2' };
    const t = board('ai2', { ai2Hand: [wash], ai2ManaPool: pool({ U: 3 }), stack: [spellFromHand], priorityPlayer: 'ai2', activePlayer: 'ai' });
    // As printed, a spell cast from its owner's hand is no legal target: nothing is countered.
    const printed = act(t, 'ai2', { type: 'CAST_SPELL', cardId: wash.instanceId, targetCardId: 'stack_bolt' });
    const resolved = resolveScriptedItem(printed, printed.stack.at(-1)).state;
    expect(resolved.stack.map(i => i.instanceId)).toEqual(['stack_bolt']);
    const countered = drain(act(t, 'ai2', { type: 'CAST_SPELL', cardId: wash.instanceId, cleaved: true, targetCardId: 'stack_bolt' }));
    expect(countered.aiGraveyard.map(c => c.instanceId)).toContain(bolt.instanceId);
    expect(applyMutations(countered, [], 'ai2')).toBeTruthy();
  });
});
