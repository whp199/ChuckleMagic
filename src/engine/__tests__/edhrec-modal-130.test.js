// EDHREC cluster 130 — the modal leftovers. A modal spell is served only when
// every mode DOES something when chosen (a mode whose atom only a dedicated
// rung serves did nothing at all); the decision modes a single-mode cast can
// hand to their rungs (counter-unless-pay, the edict); the mode atoms the top
// 3,000 printed (Cryptic Command's tap-all, Crux of Fate's Dragons, Split Up's
// tapped state, Perplexing Test's tokens, Golgari Charm's -1/-1 and
// regeneration, Null Elemental Blast's multicolored spell, Dawn Charm's "spell
// that targets you", Sheoldred's Edict's token and planeswalker, Warping Wail's
// Scion and "power or toughness 1 or less", Will of the Sultai's land return
// and X counters, Drown in Dreams' twice X) and the header forms (the
// Confluences' repeated modes, Flame of Anor's Wizard bonus, Savage Beating's
// entwine and combat-only timing). Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-modal-130.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, soleModalClause, modalChoiceRange, modalTargetSpecs, modalMutations, additionalCastCosts, compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { printedCastTimingProblem } from '../castingTiming';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyResponse, generateDummyActions } from '../../services/dummyAi';
import { castFaceOf } from '../castFaces';
import { cardColors } from '../colors';

const ctx = { tokensData: [] };
let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const spell = (c, controller, extra = {}) => ({ instanceId: `stack_${++seq}`, card: c, controller, targetCardId: null, countered: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const resolve = (state, item) => resolveScriptedItem(state, item, ctx).state;
const MODAL_DECISIONS = ['counterUnlessPay', 'keepSacrifice', 'changeTarget', 'impulseOpponentChoice', 'targetedStackCopy', 'counterSpell'];

describe('a mode must do something', () => {
  // EDHREC cluster 135 — Jeska's Will's impulse mode is served by a spell mode
  // adapter now (edhrec-modal-135.test.js); Mystic Confluence's pay-or-counter
  // tax still needs a decision nobody asks.
  it("a modal whose mode only a dedicated rung serves is not claimed (Mystic Confluence)", () => {
    expect(soleModalClause(card("Jeska's Will"))).not.toBeNull();
    expect(soleModalClause(card('Mystic Confluence'))).toBeNull();
  });
  it('every mode of every served modal in the fixture emits, or is a decision its rung serves', () => {
    const bears = card('Grizzly Bears', 'ai'), ring = card('Sol Ring', 'ai'), dragon = card('Shivan Dragon', 'ai');
    const state = fourSeatState({ aiBattlefield: [bears, ring, dragon], playerBattlefield: [card('Llanowar Elves')],
      aiLibrary: [card('Island', 'ai'), card('Island', 'ai')], playerLibrary: [card('Island'), card('Island')], playerGraveyard: [card('Grizzly Bears')] });
    const stackItem = spell(card('Divination', 'ai'), 'ai');
    const withStack = { ...state, stack: [stackItem] };
    for (const printed of fixture.cards) {
      const c = { ...card(printed.name), xValue: 2 };
      const modal = soleModalClause(c);
      if (!modal) continue;
      const specs = modalTargetSpecs(c);
      modal.modes.forEach((mode, i) => {
        if (mode.effects.some(e => MODAL_DECISIONS.includes(e.kind))) return;
        const spec = specs[i];
        const targetId = !spec ? null : spec.zone === 'stack' ? stackItem.instanceId : spec.zone === 'players' ? 'ai'
          : [...(spec.zone === 'graveyard' ? state.playerGraveyard : [bears, ring, dragon]), ...state.playerBattlefield].find(t => spec.legal?.(t, null, withStack))?.instanceId || null;
        if (spec && !targetId) return;   // nothing on this board it could aim at
        // EDHREC cluster 530 — the rung's own context: a search mode (Tooth and Nail's, served now) emits its policy search.
        const muts = modalMutations(modal, [i], { controller: 'player', sourceCard: c, state: withStack, targetId, policySearch: true });
        expect(muts.length, `${c.name} mode ${i}: ${mode.text}`).toBeGreaterThan(0);
      });
    }
  });
});

describe('decision modes go to their rungs', () => {
  it("Izzet Charm's tax counters a tapped-out AI's spell", () => {
    const charm = card('Izzet Charm'), divination = card('Divination', 'ai');
    const target = spell(divination, 'ai');
    const item = spell(charm, 'player', { chosenModes: [0], targetCardIds: [target.instanceId], modeTargets: [{ mode: 0, targetId: target.instanceId }] });
    const s = human(fourSeatState({ stack: [target, item] }), 'player');
    const a = resolve(s, item);
    expect(a.stack.some(i => i.instanceId === target.instanceId)).toBe(false);
    expect(names(a.aiGraveyard)).toContain('Divination');
  });
  it("Sheoldred's Edict takes a token, or a planeswalker, from each opponent", () => {
    const edict = card("Sheoldred's Edict");
    const token = { ...card('Grizzly Bears', 'ai'), isToken: true, name: 'Bear Token' };
    const bears = card('Grizzly Bears', 'ai'), teferi = card('Teferi, Hero of Dominaria', 'ai2', { counters: { loyalty: 4 } });
    const s = human(fourSeatState({ aiBattlefield: [token, bears], ai2Battlefield: [teferi, card('Hill Giant', 'ai2')] }), 'player');
    const tokens = resolve({ ...s, stack: [spell(edict, 'player', { chosenModes: [1] })] }, { ...spell(edict, 'player', { chosenModes: [1] }) });
    expect(names(tokens.aiBattlefield)).toEqual(['Grizzly Bears']);
    const walkerItem = spell(edict, 'player', { chosenModes: [2] });
    const walkers = resolve({ ...s, stack: [walkerItem] }, walkerItem);
    expect(names(walkers.ai2Battlefield)).toEqual(['Hill Giant']);
  });
});

describe('Cryptic Command', () => {
  it('is a choose-two modal: a counter, a bounce, a tap-all and a draw', () => {
    const cryptic = card('Cryptic Command');
    const modal = soleModalClause(cryptic);
    expect(modalChoiceRange(modal, fourSeatState({}), 'player')).toEqual({ min: 2, max: 2 });
    expect(modalTargetSpecs(cryptic).map(s => s ? (s.zone || 'battlefield') : null)).toEqual(['stack', 'battlefield', null, null]);
  });
  it("taps every opponent's creatures, not the caster's", () => {
    const cryptic = card('Cryptic Command'), divination = card('Divination', 'ai');
    const target = spell(divination, 'ai');
    const mine = card('Grizzly Bears');
    const item = spell(cryptic, 'player', { chosenModes: [0, 2], targetCardIds: [target.instanceId], modeTargets: [{ mode: 0, targetId: target.instanceId }] });
    const s = human(fourSeatState({ stack: [target, item], playerBattlefield: [mine],
      aiBattlefield: [card('Hill Giant', 'ai')], ai2Battlefield: [card('Serra Angel', 'ai2')], ai3Battlefield: [card('Llanowar Elves', 'ai3')] }), 'player');
    const a = resolve(s, item);
    expect(a.stack.some(i => i.instanceId === target.instanceId)).toBe(false);
    expect([...a.aiBattlefield, ...a.ai2Battlefield, ...a.ai3Battlefield].every(c => c.tapped)).toBe(true);
    expect(a.playerBattlefield[0].tapped).toBe(false);
  });
  it('the engine seat counters with two modes that the validator accepts', () => {
    const cryptic = card('Cryptic Command', 'ai');
    const target = spell(card('Divination'), 'player');
    const s = fourSeatState({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'main1', stack: [target], aiHand: [cryptic],
      aiBattlefield: ['Island', 'Island', 'Island', 'Island'].map(n => card(n, 'ai')), playerBattlefield: [card('Shivan Dragon')],
      aiLibrary: [card('Island', 'ai'), card('Island', 'ai')] });
    const plan = generateDummyResponse(s);
    const cast = plan.actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toBeTruthy();
    expect(cast.chosenModes).toHaveLength(2);
    expect(cast.chosenModes).toContain(0);
    expect(validateAiAction(s, cast).ok).toBe(true);
  });
});

describe('the mass atoms', () => {
  it('Crux of Fate: the Dragons, or everything else', () => {
    const crux = card('Crux of Fate');
    const board = () => human(fourSeatState({ aiBattlefield: [card('Shivan Dragon', 'ai'), card('Grizzly Bears', 'ai')] }), 'player');
    const dragons = spell(crux, 'player', { chosenModes: [0] });
    expect(names(resolve({ ...board(), stack: [dragons] }, dragons).aiBattlefield)).toEqual(['Grizzly Bears']);
    const others = spell(crux, 'player', { chosenModes: [1] });
    expect(names(resolve({ ...board(), stack: [others] }, others).aiBattlefield)).toEqual(['Shivan Dragon']);
  });
  it('Split Up: the tapped creatures, or the untapped ones', () => {
    const split = card('Split Up');
    const board = () => human(fourSeatState({ aiBattlefield: [card('Hill Giant', 'ai', { tapped: true }), card('Grizzly Bears', 'ai')] }), 'player');
    const tappedMode = spell(split, 'player', { chosenModes: [0] });
    expect(names(resolve({ ...board(), stack: [tappedMode] }, tappedMode).aiBattlefield)).toEqual(['Grizzly Bears']);
    const untappedMode = spell(split, 'player', { chosenModes: [1] });
    expect(names(resolve({ ...board(), stack: [untappedMode] }, untappedMode).aiBattlefield)).toEqual(['Hill Giant']);
  });
  it('Perplexing Test: the creature tokens, or the nontoken creatures', () => {
    const test = card('Perplexing Test');
    const board = () => human(fourSeatState({ aiBattlefield: [{ ...card('Grizzly Bears', 'ai'), isToken: true, name: 'Bear Token' }, card('Hill Giant', 'ai')] }), 'player');
    const tokens = spell(test, 'player', { chosenModes: [0] });
    const a = resolve({ ...board(), stack: [tokens] }, tokens);
    expect(names(a.aiBattlefield)).toEqual(['Hill Giant']);
    const nontoken = spell(test, 'player', { chosenModes: [1] });
    const b = resolve({ ...board(), stack: [nontoken] }, nontoken);
    expect(names(b.aiBattlefield)).toEqual(['Bear Token']);
    expect(names(b.aiHand)).toContain('Hill Giant');
  });
  it('Golgari Charm: -1/-1 to all creatures; a regeneration shield on each of yours', () => {
    const charm = card('Golgari Charm');
    const board = () => human(fourSeatState({ playerBattlefield: [card('Llanowar Elves'), card('Grizzly Bears')], aiBattlefield: [card('Llanowar Elves', 'ai')] }), 'player');
    const shrink = spell(charm, 'player', { chosenModes: [0] });
    const a = resolve({ ...board(), stack: [shrink] }, shrink);
    expect(names(a.playerBattlefield)).toEqual(['Grizzly Bears']);
    expect(a.aiBattlefield).toEqual([]);
    const regen = spell(charm, 'player', { chosenModes: [2] });
    const b = resolve({ ...board(), stack: [regen] }, regen);
    const c = applyMutations(b, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' } }], 'ai', ctx);
    expect(names(c.playerBattlefield)).toEqual(['Grizzly Bears', 'Llanowar Elves']);
    expect(c.aiBattlefield).toEqual([]);
  });
  it('Wrap in Vigor regenerates each creature its caster controls', () => {
    expect(compiledSpellEffects(card('Wrap in Vigor'))[0].effects.map(e => e.kind)).toEqual(['regenerateAll']);
  });
});

describe('the targeted and counter atoms', () => {
  it("Null Elemental Blast counters a multicolored spell and not a monocolored one", () => {
    const blast = card('Null Elemental Blast');
    const charm = spell(card('Izzet Charm', 'ai'), 'ai'), div = spell(card('Divination', 'ai'), 'ai');
    const spec = modalTargetSpecs(blast)[0];
    const s = fourSeatState({ stack: [charm, div] });
    expect(spec.legal(charm, null, s, 'player')).toBe(true);
    expect(spec.legal(div, null, s, 'player')).toBe(false);
  });
  it('Dawn Charm counters a spell that targets its caster, and only such a spell', () => {
    const charm = card('Dawn Charm');
    const bolt = card('Lightning Bolt', 'ai');
    const atMe = spell(bolt, 'ai', { targetCardId: 'player' }), atThem = spell({ ...bolt, instanceId: 'b2' }, 'ai', { targetCardId: 'ai2' });
    const spec = modalTargetSpecs(charm)[2];
    const s = fourSeatState({ stack: [atMe, atThem] });
    expect(spec.legal(atMe, null, s, 'player')).toBe(true);
    expect(spec.legal(atThem, null, s, 'player')).toBe(false);
    const item = spell(charm, 'player', { chosenModes: [2], targetCardIds: [atMe.instanceId], modeTargets: [{ mode: 2, targetId: atMe.instanceId }] });
    const a = resolve({ ...human(s, 'player'), stack: [atMe, atThem, item] }, item);
    expect(a.stack.some(i => i.instanceId === atMe.instanceId)).toBe(false);
  });
  it("Warping Wail's exile reads power or toughness, and its Scion makes colorless mana", () => {
    const wail = card('Warping Wail');
    const spec = modalTargetSpecs(wail)[0];
    expect(spec.legal(card('Llanowar Elves', 'ai'))).toBe(true);
    expect(spec.legal({ ...card('Hill Giant', 'ai'), toughness: '1' })).toBe(true);
    expect(spec.legal(card('Hill Giant', 'ai'))).toBe(false);
    const scion = soleModalClause(wail).modes[2].effects[0];
    expect(scion).toMatchObject({ kind: 'token', subtype: 'Eldrazi Scion', rulesText: 'Sacrifice this token: Add {C}.' });
  });
  it('Will of the Sultai puts counters equal to the lands its caster controls', () => {
    const will = card('Will of the Sultai');
    const target = card('Grizzly Bears');
    const item = spell(will, 'player', { chosenModes: [1], targetCardIds: [target.instanceId], modeTargets: [{ mode: 1, targetId: target.instanceId }] });
    const s = human(fourSeatState({ playerBattlefield: [target, card('Forest'), card('Forest'), card('Island')], stack: [] }), 'player');
    const a = resolve({ ...s, stack: [item] }, item);
    expect(a.playerBattlefield.find(c => c.instanceId === target.instanceId).counters['+1/+1']).toBe(3);
  });
  it('Drown in Dreams mills twice X', () => {
    const drown = { ...card('Drown in Dreams'), xValue: 2 };
    const item = spell(drown, 'player', { chosenModes: [1], targetCardIds: ['ai'], modeTargets: [{ mode: 1, targetId: 'ai' }], targetCardId: 'ai' });
    const lib = Array.from({ length: 6 }, () => card('Island', 'ai'));
    const a = resolve(human(fourSeatState({ aiLibrary: lib, stack: [item] }), 'player'), item);
    expect(a.aiLibrary).toHaveLength(2);
  });
});

describe('the header forms', () => {
  it('Fiery Confluence: three modes, each printed mode takeable three times', () => {
    const fiery = card('Fiery Confluence');
    const modal = soleModalClause(fiery);
    expect(modal.modes).toHaveLength(9);
    expect(modalChoiceRange(modal, fourSeatState({}), 'player')).toEqual({ min: 3, max: 3 });
    const bigs = [card('Hill Giant', 'ai'), card('Grizzly Bears', 'ai2')];
    const item = spell(fiery, 'player', { chosenModes: [0, 1, 2] });
    const a = resolve(human(fourSeatState({ aiBattlefield: [bigs[0]], ai2Battlefield: [bigs[1]], stack: [item] }), 'player'), item);
    expect(a.aiBattlefield).toEqual([]);
    expect(a.ai2Battlefield).toEqual([]);
    const burn = spell(fiery, 'player', { chosenModes: [3, 4, 5] });
    const b = resolve(human(fourSeatState({ stack: [burn] }), 'player'), burn);
    expect([b.aiLife, b.ai2Life, b.ai3Life]).toEqual([34, 34, 34]);
  });
  it('the validator refuses a repeated index, and reads the expanded ones', () => {
    const fiery = card('Fiery Confluence', 'ai');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [fiery], aiManaPool: { R: 2, C: 2 } });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: fiery.instanceId, chosenModes: [3, 3, 4], targetCardIds: [] }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: fiery.instanceId, chosenModes: [3, 4, 5], targetCardIds: [] }).ok).toBe(true);
  });
  it('Flame of Anor: one mode, or two with a Wizard', () => {
    const flame = card('Flame of Anor');
    const modal = soleModalClause(flame);
    expect(modalChoiceRange(modal, fourSeatState({}), 'player')).toEqual({ min: 1, max: 1 });
    expect(modalChoiceRange(modal, fourSeatState({ playerBattlefield: [card('Snapcaster Mage')] }), 'player')).toEqual({ min: 1, max: 2 });
  });
  it('Savage Beating: only during combat on its caster\'s turn; entwine for both modes', () => {
    const beating = card('Savage Beating');
    const modal = soleModalClause(beating);
    expect(modal.entwine).toBe(true);
    expect(modalChoiceRange(modal, fourSeatState({}), 'player')).toEqual({ min: 1, max: 2 });
    expect(printedCastTimingProblem(beating, fourSeatState({ activePlayer: 'player', currentPhase: 'main1' }), 'player')).toMatch(/only during combat/);
    expect(printedCastTimingProblem(beating, fourSeatState({ activePlayer: 'ai', currentPhase: 'declareAttackers' }), 'player')).toMatch(/only during combat/);
    expect(printedCastTimingProblem(beating, fourSeatState({ activePlayer: 'player', currentPhase: 'declareAttackers' }), 'player')).toBeNull();
    const costs = selection => additionalCastCosts(beating, fourSeatState({}), 'player', null, selection).filter(a => a.kind === 'mana');
    expect(costs({ chosenModes: [0] })).toEqual([]);
    expect(costs({ chosenModes: [0, 1] })).toHaveLength(1);
    expect(compileAbilities(beating).some(a => a.kind === 'property' && a.property === 'castTiming')).toBe(true);
  });
});

describe('the review fixes', () => {
  it('a split half on the stack is its own colour', () => {
    const wear = castFaceOf(card('Wear // Tear'), 'hand', 0);
    expect([...cardColors(wear)]).toEqual(['red']);
    const blast = modalTargetSpecs(card('Null Elemental Blast'))[0];
    expect(blast.legal(spell(wear, 'ai'), null, fourSeatState({}), 'player')).toBe(false);
  });
  it('a second destroy of the same permanent does nothing once it has left', () => {
    const ring = card('Sol Ring', 'ai');
    const s = applyMutations(fourSeatState({ aiBattlefield: [ring] }), [
      { type: 'MOVE_CARD', cardId: ring.instanceId, to: 'graveyard', destroy: true, controller: 'player' },
      { type: 'MOVE_CARD', cardId: ring.instanceId, to: 'graveyard', destroy: true, controller: 'player' }], 'player', ctx);
    expect(s.aiGraveyard.filter(c => c.instanceId === ring.instanceId)).toHaveLength(1);
    expect(s.logHistory.join('\n')).toMatch(/not destroyed again/);
  });
  // EDHREC cluster 530 — Tooth and Nail was this test's entwine card whose
  // modes were not served, cast as it was for the enactor. Its modes are
  // served now (edhrec-seasons-530): it is cast with them, like every modal.
  it('Tooth and Nail, its modes served since cluster 530, is cast with its modes', () => {
    const tooth = card('Tooth and Nail', 'ai');
    expect(soleModalClause(tooth)).toMatchObject({ entwine: true, sequence: true, confidence: 'parsed' });
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [tooth], aiManaPool: { G: 2, C: 9 } });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: tooth.instanceId }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: tooth.instanceId, chosenModes: [0, 1], targetCardIds: [] }).ok).toBe(true);
  });
  it("the engine seat answers with Silumgar's Command: the counter and a targeted mode", () => {
    const command = card("Silumgar's Command", 'ai');
    const target = spell(card('Divination'), 'player');
    const s = fourSeatState({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'main1', stack: [target], aiHand: [command],
      aiBattlefield: ['Island', 'Island', 'Island', 'Swamp', 'Swamp', 'Swamp'].map(n => card(n, 'ai')), playerBattlefield: [card('Grizzly Bears')] });
    const cast = generateDummyResponse(s).actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toBeTruthy();
    expect(cast.chosenModes).toHaveLength(2);
    expect(cast.chosenModes).toContain(0);
    expect(validateAiAction(s, cast).ok).toBe(true);
  });
  it("the practice seat does not stack a Confluence's copies onto its own board", () => {
    const fiery = card('Fiery Confluence', 'ai');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [fiery],
      aiBattlefield: [...['Mountain', 'Mountain', 'Mountain', 'Mountain'].map(n => card(n, 'ai')), card('Hill Giant', 'ai'), card('Hill Giant', 'ai')],
      playerBattlefield: [card('Llanowar Elves')] });
    const cast = generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toBeTruthy();
    expect(cast.chosenModes.filter(i => i < 3).length).toBeLessThan(3);
  });
  it('the practice seat casts a served entwine card for its printed count', () => {
    const promise = card('Promise of Power', 'ai');
    expect(soleModalClause(promise)).toBeTruthy();
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [promise],
      aiBattlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'].map(n => card(n, 'ai')), aiLife: 40,
      aiLibrary: Array.from({ length: 8 }, () => card('Island', 'ai')) });
    const cast = generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL');
    expect(cast?.chosenModes).toHaveLength(1);
  });
});
