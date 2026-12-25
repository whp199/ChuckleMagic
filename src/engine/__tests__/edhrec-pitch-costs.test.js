// EDHREC cluster 120 — the pitch costs: an alternative cost paid with
// something other than the printed mana, offered where its condition holds —
// Force of Will's life and blue card, Force of Negation's "if it's not your
// turn", Commandeer's two blue cards, Snuff Out's life with a Swamp, Mindbreak
// Trap's {0} after three opposing spells, Blasphemous Edict's {B} at thirteen
// creatures, Baleful Mastery's {1}{B} with its gift, the Flares' creature, and
// the evoke elementals' pitched card with their entries. Every oracle string
// is the fixture's Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-pitch-costs.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { pitchOf, evokePitchOf, pitchAvailable, pitchDescription, castPitchCandidates, compileAbilities, evokeCostOf } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { validateAiAction } from '../../services/aiValidation';
import { respondableOptions } from '../priority';
import { generateDummyResponse } from '../../services/dummyAi';
import { zoneTargetCandidates, announcedTargetSpec } from '../zoneTargets';
import { toScenario, loadScenario } from '../../services/scenario';
import { parseManaCost } from '../../services/rules';

const ctx = { forceStackTriggers: true };
let seq = 0;
const card = (name, side, extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`missing fixture card ${name}`);
  return { ...printed, instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const table = (over = {}) => fourSeatState({ currentPhase: 'main1',
  ...Object.fromEntries(SEATS.map(s => [`${s}Library`, ['Island', 'Forest', 'Plains', 'Swamp', 'Mountain'].map(n => card(n, s))])), ...over });
const act = (state, side, action) => fromView(applyAiAction(viewFor(state, side), swapAction(action, side, 'ai'), ctx).state, side);
const validate = (state, side, action) => validateAiAction(viewFor(state, side), swapAction(action, side, 'ai'));
const resolveTop = state => { const r = resolveScriptedItem(state, state.stack.at(-1), ctx); expect(r.handled).toBe(true); return r.state; };
const drain = state => { let s = state; for (let i = 0; i < 12 && s.stack.length; i++) s = resolveTop(s); return s; };
const spellOnStack = (c, controller) => ({ instanceId: `stack_${c.instanceId}`, card: c, controller, targetCardId: null, countered: false });
const pool = (s, side) => Object.values(s[`${side}ManaPool`] || {}).reduce((n, v) => n + v, 0);

describe('the pitch costs compile', () => {
  it('reads each printed alternative cost; one it cannot pay is hard-cast only', () => {
    expect(pitchOf(card('Force of Will', 'ai'))).toEqual({ condition: null, mana: null, costs: [{ kind: 'life', amount: 1 }, { kind: 'pitchExile', count: 1, color: 'blue' }] });
    expect(pitchOf(card('Force of Negation', 'ai'))).toMatchObject({ condition: { kind: 'notYourTurn' }, costs: [{ kind: 'pitchExile', count: 1, color: 'blue' }] });
    expect(pitchOf(card('Commandeer', 'ai')).costs).toEqual([{ kind: 'pitchExile', count: 2, color: 'blue' }]);
    expect(pitchOf(card('Snuff Out', 'ai'))).toMatchObject({ condition: { kind: 'controlCount', filter: 'swamp' }, costs: [{ kind: 'life', amount: 4 }] });
    expect(pitchOf(card('Mindbreak Trap', 'ai'))).toMatchObject({ condition: { kind: 'opponentSpellsThisTurn', min: 3 }, mana: parseManaCost('{0}'), costs: [] });
    expect(pitchOf(card('Blasphemous Edict', 'ai'))).toMatchObject({ condition: { kind: 'creaturesOnBattlefield', min: 13 }, mana: parseManaCost('{B}') });
    expect(pitchOf(card('Baleful Mastery', 'ai'))).toMatchObject({ condition: null, mana: parseManaCost('{1}{B}') });
    expect(pitchOf(card('Flare of Fortitude', 'ai')).costs).toEqual([{ kind: 'sacrifice', count: 1, filter: 'creature', nontoken: true, color: 'white' }]);
    expect(pitchOf(card("Sephara, Sky's Blade", 'ai'))).toMatchObject({ mana: parseManaCost('{W}'), costs: [{ kind: 'tapOther', count: 4, filter: 'creature with flying' }] });
    expect(pitchDescription(pitchOf(card('Force of Will', 'ai')))).toBe('pay 1 life and exile a blue card from your hand');
    expect(evokeCostOf(card('Solitude', 'ai'))).toEqual(parseManaCost(''));
    expect(evokePitchOf(card('Solitude', 'ai'))).toEqual([{ kind: 'pitchExile', count: 1, color: 'white' }]);
  });
});

describe('Force of Will and its family, cast by an engine seat', () => {
  const response = (side, over = {}) => {
    const active = SEATS.find(s => s !== side);
    const dragon = card('Shivan Dragon', active), fow = card('Force of Will', side);
    const s = table({ activePlayer: active, priorityPlayer: side, stack: [spellOnStack(dragon, active)],
      [`${side}Hand`]: [fow, card('Counterspell', side), card('Brainstorm', side), card('Lightning Bolt', side)], ...over });
    return { s, fow, dragon, active, stackId: `stack_${dragon.instanceId}` };
  };
  it.each(SEATS)('%s: pays 1 life and exiles its cheapest blue card, no mana, and counters the spell', side => {
    const { s, fow, dragon, active, stackId } = response(side);
    const cast = act(s, side, { type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, targetCardId: stackId });
    expect(cast.stack.map(i => i.card.name)).toEqual(['Shivan Dragon', 'Force of Will']);
    expect(cast[`${side}Life`]).toBe(s[`${side}Life`] - 1);
    expect(cast[`${side}Exile`].map(c => c.name)).toEqual(['Brainstorm']);
    expect(cast[`${side}Hand`].map(c => c.name).sort()).toEqual(['Counterspell', 'Lightning Bolt']);
    expect(pool(cast, side)).toBe(0);
    expect(cast.logHistory.some(l => /exiles "Brainstorm" from hand to cast "Force of Will"/.test(l))).toBe(true);
    const done = resolveTop(cast);
    expect(done.stack).toEqual([]);
    expect(done[`${active}Graveyard`].map(c => c.name)).toContain(dragon.name);
  });
  it('the seat may name the card to pitch; a card of another colour, or the Force itself, is refused', () => {
    const { s, fow, stackId } = response('ai');
    const counterspell = s.aiHand.find(c => c.name === 'Counterspell'), bolt = s.aiHand.find(c => c.name === 'Lightning Bolt');
    const named = act(s, 'ai', { type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, pitchIds: [counterspell.instanceId], targetCardId: stackId });
    expect(named.aiExile.map(c => c.name)).toEqual(['Counterspell']);
    expect(validate(s, 'ai', { type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, pitchIds: [bolt.instanceId], targetCardId: stackId }).ok).toBe(false);
    expect(validate(s, 'ai', { type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, pitchIds: [fow.instanceId], targetCardId: stackId }).ok).toBe(false);
    expect(validate(s, 'ai', { type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, dashed: true, targetCardId: stackId }).ok).toBe(false);
    // No other blue card in hand: no pitch.
    const bare = { ...s, aiHand: [fow, bolt] };
    expect(pitchAvailable(fow, bare, 'ai')).toBe(false);
    expect(validate(bare, 'ai', { type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, targetCardId: stackId }).ok).toBe(false);
  });
  it('Force of Negation pitches only when it is not its caster\'s turn', () => {
    const fon = card('Force of Negation', 'ai'), ring = card('Sol Ring', 'ai2');
    const theirs = table({ activePlayer: 'ai2', priorityPlayer: 'ai', stack: [spellOnStack(ring, 'ai2')], aiHand: [fon, card('Brainstorm', 'ai')] });
    expect(pitchAvailable(fon, theirs, 'ai')).toBe(true);
    const done = drain(act(theirs, 'ai', { type: 'CAST_SPELL', cardId: fon.instanceId, pitched: true, targetCardId: `stack_${ring.instanceId}` }));
    expect(done.ai2Exile.map(c => c.name)).toContain('Sol Ring');
    const mine = { ...theirs, activePlayer: 'ai' };
    expect(pitchAvailable(fon, mine, 'ai')).toBe(false);
    expect(validate(mine, 'ai', { type: 'CAST_SPELL', cardId: fon.instanceId, pitched: true, targetCardId: `stack_${ring.instanceId}` }).ok).toBe(false);
  });
  it('Commandeer needs two other blue cards', () => {
    const cmd = card('Commandeer', 'ai');
    const one = table({ aiHand: [cmd, card('Brainstorm', 'ai')] });
    expect(pitchAvailable(cmd, one, 'ai')).toBe(false);
    const two = table({ aiHand: [cmd, card('Brainstorm', 'ai'), card('Ponder', 'ai')] });
    expect(pitchAvailable(cmd, two, 'ai')).toBe(true);
    expect(castPitchCandidates({ ...cmd, pitched: true }, two, 'ai').map(c => c.name).sort()).toEqual(['Brainstorm', 'Ponder']);
  });
});

describe('the conditional pitch costs', () => {
  it('Snuff Out costs 4 life with a Swamp, and is hard-cast only without one', () => {
    const snuff = card('Snuff Out', 'ai'), bears = card('Grizzly Bears', 'ai2');
    const s = table({ activePlayer: 'ai2', priorityPlayer: 'ai', aiHand: [snuff], aiBattlefield: [card('Swamp', 'ai', { tapped: true })], ai2Battlefield: [bears] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: snuff.instanceId, pitched: true, targetCardId: bears.instanceId }));
    expect(done.aiLife).toBe(s.aiLife - 4);
    expect(done.ai2Graveyard.map(c => c.name)).toContain('Grizzly Bears');
    const noSwamp = { ...s, aiBattlefield: [card('Island', 'ai', { tapped: true })] };
    expect(pitchAvailable(snuff, noSwamp, 'ai')).toBe(false);
    expect(validate(noSwamp, 'ai', { type: 'CAST_SPELL', cardId: snuff.instanceId, pitched: true, targetCardId: bears.instanceId }).ok).toBe(false);
  });
  it('Mindbreak Trap is free after an opponent\'s third spell this turn, and not after the second', () => {
    const trap = card('Mindbreak Trap', 'ai');
    const cast = n => table({ activePlayer: 'ai2', priorityPlayer: 'ai', aiHand: [trap], spellsCastThisTurn: { ai2: { all: n } } });
    expect(pitchAvailable(trap, cast(2), 'ai')).toBe(false);
    expect(pitchAvailable(trap, cast(3), 'ai')).toBe(true);
  });
  it('Blasphemous Edict costs {B} at thirteen creatures on the battlefield', () => {
    const edict = card('Blasphemous Edict', 'ai');
    const bears = (side, n) => Array.from({ length: n }, () => card('Grizzly Bears', side));
    const s = n => table({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [edict], aiManaPool: { B: 1 }, aiBattlefield: bears('ai', 6), ai2Battlefield: bears('ai2', n - 6) });
    expect(pitchAvailable(edict, s(12), 'ai')).toBe(false);
    expect(validate(s(12), 'ai', { type: 'CAST_SPELL', cardId: edict.instanceId, pitched: true }).ok).toBe(false);
    expect(pitchAvailable(edict, s(13), 'ai')).toBe(true);
    const cast = act(s(13), 'ai', { type: 'CAST_SPELL', cardId: edict.instanceId, pitched: true });
    expect(cast.stack.map(i => i.card.name)).toEqual(['Blasphemous Edict']);
    expect(pool(cast, 'ai')).toBe(0);
  });
  it('Baleful Mastery for {1}{B} exiles and an opponent — the least threatening — draws; cast normally, nobody draws', () => {
    const mastery = card('Baleful Mastery', 'ai'), dragon = card('Shivan Dragon', 'ai2');
    const s = table({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [mastery], aiManaPool: { B: 4 }, ai2Battlefield: [dragon, card('Sol Ring', 'ai2')] });
    const pitched = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: mastery.instanceId, pitched: true, targetCardId: dragon.instanceId }));
    expect(pitched.ai2Exile.map(c => c.name)).toContain('Shivan Dragon');
    expect(pool(pitched, 'ai')).toBe(2);
    const drew = SEATS.filter(seat => seat !== 'ai' && pitched[`${seat}Hand`].length === 1);
    expect(drew).toHaveLength(1);
    expect(drew[0]).not.toBe('ai2');
    const normal = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: mastery.instanceId, targetCardId: dragon.instanceId }));
    expect(SEATS.filter(seat => normal[`${seat}Hand`].length > 0)).toEqual([]);
    expect(pool(normal, 'ai')).toBe(0);
  });
  it('a Flare sacrifices a nontoken creature of its colour — never a token, never another colour', () => {
    const flare = card('Flare of Fortitude', 'ai'), angel = card('Serra Angel', 'ai');
    const token = { ...card('Serra Angel', 'ai'), isToken: true }, bears = card('Grizzly Bears', 'ai');
    expect(pitchAvailable(flare, table({ aiHand: [flare], aiBattlefield: [token, bears] }), 'ai')).toBe(false);
    const s = table({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [flare], aiBattlefield: [token, bears, angel] });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: flare.instanceId, pitched: true });
    expect(cast.stack.map(i => i.card.name)).toEqual(['Flare of Fortitude']);
    expect(cast.aiGraveyard.map(c => c.name)).toContain('Serra Angel');
    expect(cast.aiBattlefield.map(c => c.instanceId).sort()).toEqual([token.instanceId, bears.instanceId].sort());
  });
});

describe('the evoke elementals pitch a card, and their entries work', () => {
  it('Solitude evoked by exiling a white card: its entry exiles another creature and that controller gains its power', () => {
    const solitude = card('Solitude', 'ai'), dragon = card('Shivan Dragon', 'ai2');
    const s = table({ activePlayer: 'ai2', priorityPlayer: 'ai', aiHand: [solitude, card('Swords to Plowshares', 'ai')], ai2Battlefield: [dragon] });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: solitude.instanceId, evoked: true });
    expect(cast.aiExile.map(c => c.name)).toEqual(['Swords to Plowshares']);
    const done = drain(cast);
    expect(done.ai2Exile.map(c => c.name)).toContain('Shivan Dragon');
    expect(done.ai2Life).toBe(s.ai2Life + 5);
    expect(done.aiGraveyard.map(c => c.name)).toContain('Solitude');
  });
  it('Endurance puts the target player\'s graveyard on the bottom of their library; the engine seat aims at the fullest opposing one', () => {
    const endurance = card('Endurance', 'ai');
    const gy = (side, n) => Array.from({ length: n }, () => card('Grizzly Bears', side));
    const s = table({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [endurance], aiManaPool: { G: 3 }, ai2Graveyard: gy('ai2', 2), ai3Graveyard: gy('ai3', 4) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: endurance.instanceId }));
    expect(done.ai3Graveyard).toEqual([]);
    expect(done.ai3Library.slice(-4).map(c => c.name)).toEqual(Array(4).fill('Grizzly Bears'));
    expect(done.ai2Graveyard).toHaveLength(2);
  });
  it('Fury divides its damage among creatures and planeswalkers only — no player is a candidate', () => {
    const fury = card('Fury', 'ai');
    const entry = compileAbilities(fury).find(a => a.kind === 'triggered');
    const spec = announcedTargetSpec(entry, null, fury);
    expect(spec).toMatchObject({ zone: 'damageTargets', permanentsOnly: true, dividedDamage: 4 });
    const s = table({ aiBattlefield: [fury], ai2Battlefield: [card('Grizzly Bears', 'ai2')] });
    const candidates = zoneTargetCandidates(s, spec, 'ai');
    expect(candidates.map(c => c.name)).toEqual(['Fury', 'Grizzly Bears']);
    expect(candidates.some(c => c.isPlayerTarget)).toBe(false);
  });
});

describe('the practice seat and the model seats', () => {
  it('lists a pitch-castable counter as a response with the lands tapped out, and pitches it at a spell worth three mana', () => {
    const fow = card('Force of Will', 'ai'), dragon = card('Shivan Dragon', 'ai2');
    const s = table({ activePlayer: 'ai2', priorityPlayer: 'ai', stack: [spellOnStack(dragon, 'ai2')], aiHand: [fow, card('Brainstorm', 'ai')] });
    expect(respondableOptions(s, 'ai').spells).toEqual([expect.objectContaining({ card: expect.objectContaining({ name: 'Force of Will' }), pitched: true })]);
    const reply = generateDummyResponse(s);
    expect(reply.actions).toEqual([expect.objectContaining({ type: 'CAST_SPELL', cardId: fow.instanceId, pitched: true, targetCardId: `stack_${dragon.instanceId}` })]);
    // Not at a one-mana spell: two cards for a Bolt is a bad trade.
    const bolt = card('Lightning Bolt', 'ai2');
    const cheap = { ...s, stack: [spellOnStack(bolt, 'ai2')] };
    expect(generateDummyResponse(cheap).actions.some(a => a.cardId === fow.instanceId)).toBe(false);
  });
  it('the model seat is told the alternative cost and the cards it may pitch', async () => {
    const { compileGameStatePrompt } = await import('../../services/gemini');
    const fow = card('Force of Will', 'ai'), brainstorm = card('Brainstorm', 'ai'), dragon = card('Shivan Dragon', 'ai2');
    const s = table({ activePlayer: 'ai2', priorityPlayer: 'ai', stack: [spellOnStack(dragon, 'ai2')], aiHand: [fow, brainstorm, card('Solitude', 'ai')] });
    const prompt = compileGameStatePrompt(s);
    expect(prompt).toContain(`"Force of Will": alternative cost — add "pitched": true to its CAST_SPELL to pay 1 life and exile a blue card from your hand instead of paying {3}{U}{U}.`);
    expect(prompt).toContain(`"pitchIds" from ${JSON.stringify([brainstorm.instanceId])}`);
    expect(prompt).toMatch(/"Solitude": evoke — add "evoked": true to its CAST_SPELL to exile a white card from your hand/);
  });
  it.each(SEATS)('%s: a pitched spell keeps its stamp on the stack through a capture', async side => {
    const active = SEATS.find(x => x !== side);
    const mastery = card('Baleful Mastery', side), dragon = card('Shivan Dragon', active);
    const s = table({ activePlayer: side, priorityPlayer: side, [`${side}Hand`]: [mastery], [`${side}ManaPool`]: { B: 2 }, [`${active}Battlefield`]: [dragon] });
    const cast = act(s, side, { type: 'CAST_SPELL', cardId: mastery.instanceId, pitched: true, targetCardId: dragon.instanceId });
    expect(cast.stack[0].card.pitched).toBe(true);
    const restored = (await loadScenario(JSON.parse(JSON.stringify(toScenario(cast, { mode: 'capture' }))))).state;
    expect(restored.stack[0].card.pitched).toBe(true);
  });
});
