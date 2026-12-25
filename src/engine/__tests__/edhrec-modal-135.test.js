// EDHREC cluster 135 — modal spells and triggers, second pass. Step 1: a
// one-mode trigger whose modes cannot all resolve on the modal path, but each
// can alone, has its mode chosen as it is put on the stack (CR 603.3c) and
// becomes that mode (Kogla and Yidaro, Voracious Hydra, Atsushi, Aether
// Channeler). Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-modal-135.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, modalAbilityClause, collapsedModeAbility, triggerTargetSpec, soleModalClause, modalTargetSpecs, modalChoiceRange, modalMutations, additionalCastManaCost, modeAdapterShape } from '../abilities';
import { completeLibraryEntry } from '../libraryEntry';
import { modalSelectionLegal } from '../modalTargets';
import { formatManaCost } from '../../services/rules';
import { applyMutations, enterBattlefield } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import '../fight';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { compileEnactResolutionPrompt } from '../../services/gemini';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const names = cards => (cards || []).map(c => c.name);
const modal = name => compileAbilities(card(name)).find(a => Array.isArray(a.modes));
const top = s => s.stack[s.stack.length - 1];
const resolve = (s, item = top(s)) => resolveScriptedItem(s, item, ctx);
const modeChoices = s => zoneTargetCandidates(s, announcedTriggerSpec(s.stack.find(i => i.instanceId === s.pendingZoneTarget?.stackItemId)), s.pendingZoneTarget.controller).map(c => c.modeIndex);
const library = (side, n = 6) => Array.from({ length: n }, () => card('Island', side));

describe('135 step 1: which modal triggers collapse', () => {
  it('Kogla and Yidaro, Voracious Hydra, Atsushi, Aether Channeler and Charming Prince collapse; Hullbreaker, Monument and Glissa do not', () => {
    // 0.102 — Charming Prince's third mode, the exile and return, is read too.
    for (const name of ['Kogla and Yidaro', 'Voracious Hydra', 'Atsushi, the Blazing Sky', 'Aether Channeler', 'Charming Prince']) {
      expect(modal(name)).toMatchObject({ kind: 'triggered', announcedModes: true, collapseModes: true, confidence: 'parsed' });
    }
    const hull = modal('Hullbreaker Horror');
    expect(hull.collapseModes).toBeUndefined();
    expect(modalAbilityClause(hull)).not.toBeNull();
    expect(modal('Monument to Endurance').collapseModes).toBeUndefined();
    // EDHREC cluster 289 — Glissa's third mode ("Remove up to three counters
    // from target permanent") is read now: the whole modal is, uncollapsed.
    expect(modal('Glissa Sunslayer')).toMatchObject({ confidence: 'parsed' });
    expect(modal('Glissa Sunslayer').collapseModes).toBeUndefined();
  });
  it('a collapsed mode is the whole ability, trigger and id kept', () => {
    const kogla = modal('Kogla and Yidaro'), fight = collapsedModeAbility(kogla, 1);
    expect(fight).toMatchObject({ kind: 'triggered', trigger: kogla.trigger, id: kogla.id, modeSlice: { index: 1 } });
    expect(fight.effects.map(e => e.kind)).toEqual(['fight']);
    expect(fight.modes).toBeUndefined();
  });
});

describe('135 step 1: Kogla and Yidaro, the human', () => {
  const enter = (over = {}) => {
    const kogla = card('Kogla and Yidaro');
    const s = enterBattlefield(human(board({ playerLibrary: library('player'), ...over }), 'player'), kogla, 'player');
    return { s, kogla };
  };
  it('offers the fight only with a creature to fight', () => {
    const { s } = enter({ aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(s.pendingZoneTarget).toBeTruthy();
    expect(modeChoices(s)).toEqual([0, 1]);
    const { s: alone } = enter();
    expect(modeChoices(alone)).toEqual([0]);
  });
  it('the chosen fight becomes the ability; the target is asked at resolution and both creatures deal damage', () => {
    const bears = card('Grizzly Bears', 'ai');
    const { s, kogla } = enter({ aiBattlefield: [bears] });
    const chosen = chooseZoneTriggerTarget(s, 'mode_1');
    const item = top(chosen);
    expect(item.chosenModes).toBeUndefined();
    expect(item.card.ability.effects.map(e => e.kind)).toEqual(['fight']);
    expect(chosen.logHistory.join('\n')).toContain('chooses “It fights target creature you don\'t control.”');
    expect(resolve(chosen).handled).toBe(false);
    const done = resolve(chosen, { ...item, targetCardId: bears.instanceId }).state;
    expect(names(done.aiGraveyard)).toContain('Grizzly Bears');
    expect(done.playerBattlefield.find(c => c.instanceId === kogla.instanceId).damageMarked || 0).toBe(2);
  });
  it('with Kogla gone, no damage is dealt (CR 701.12b)', () => {
    const bears = card('Grizzly Bears', 'ai');
    const { s, kogla } = enter({ aiBattlefield: [bears] });
    const chosen = chooseZoneTriggerTarget(s, 'mode_1');
    const gone = applyMutations(chosen, [{ type: 'MOVE_CARD', cardId: kogla.instanceId, to: 'graveyard' }], 'player');
    const done = resolve(gone, { ...top(gone), targetCardId: bears.instanceId }).state;
    expect(names(done.aiBattlefield)).toContain('Grizzly Bears');
  });
  it('the trample-and-haste mode grants Kogla both until end of turn', () => {
    const { s, kogla } = enter({ aiBattlefield: [card('Grizzly Bears', 'ai')] });
    const done = resolve(chooseZoneTriggerTarget(s, 'mode_0')).state;
    const live = done.playerBattlefield.find(c => c.instanceId === kogla.instanceId);
    expect(JSON.stringify(live)).toMatch(/haste/i);
  });
});

describe('135 step 1: the engine seat', () => {
  it('Voracious Hydra fights when the fight kills and it survives; otherwise it doubles its counters', () => {
    const hydra = card('Voracious Hydra', 'ai', { xValue: 4 });
    const bears = card('Grizzly Bears');
    let s = enterBattlefield(board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [bears] }), hydra, 'ai', { castEntry: true });
    expect(top(s).card.ability.effects.map(e => e.kind)).toEqual(['fight']);
    expect(s.logHistory.join('\n')).toMatch(/\[Mode\] AI chooses/);
    s = resolve(s).state;
    expect(names(s.playerGraveyard)).toContain('Grizzly Bears');
    const dragon = card('Shivan Dragon');
    let t = enterBattlefield(board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [dragon] }), card('Voracious Hydra', 'ai', { xValue: 4 }), 'ai', { castEntry: true });
    expect(top(t).card.ability.effects.map(e => e.kind)).toEqual(['doubleCounters']);
    t = resolve(t).state;
    expect(t.aiBattlefield.find(c => c.name === 'Voracious Hydra').counters['+1/+1']).toBe(8);
  });
  it.each(['ai', 'player'])('Atsushi dies (%s): the impulse, or three Treasures', side => {
    const atsushi = card('Atsushi, the Blazing Sky', side);
    const base = board({ activePlayer: side, priorityPlayer: side, [`${side}Battlefield`]: [atsushi], [`${side}Library`]: library(side) });
    const s0 = side === 'player' ? human(base, 'player') : base;
    let s = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: atsushi.instanceId, to: 'graveyard', destroy: true }], side);
    if (side === 'player') {
      expect(modeChoices(s)).toEqual([0, 1]);
      s = chooseZoneTriggerTarget(s, 'mode_1');
      s = resolve(s).state;
      expect(s.playerBattlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(3);
    } else {
      expect(top(s).card.ability.effects.map(e => e.kind)).toEqual(['exileTopSelf', 'playExiledWindow']);
      s = resolve(s).state;
      expect(s.aiExile.filter(c => c.castPermission)).toHaveLength(2);
    }
  });
});

describe('135 step 1: Aether Channeler', () => {
  it('its bounce never names Channeler itself; a chosen bounce returns the target', () => {
    const channeler = card('Aether Channeler'), ring = card('Sol Ring', 'ai');
    let s = enterBattlefield(human(board({ aiBattlefield: [ring], playerLibrary: library('player') }), 'player'), channeler, 'player');
    expect(modeChoices(s)).toEqual([0, 1, 2]);
    const bounce = collapsedModeAbility(modal('Aether Channeler'), 1);
    const spec = triggerTargetSpec(bounce, channeler);
    expect(spec.legal(channeler, null)).toBe(false);
    expect(spec.legal(ring, null)).toBe(true);
    s = chooseZoneTriggerTarget(s, 'mode_1');
    const done = resolve(s, { ...top(s), targetCardId: ring.instanceId }).state;
    expect(names(done.aiHand)).toContain('Sol Ring');
  });
  it('the Bird and the draw resolve', () => {
    const channeler = card('Aether Channeler');
    let s = enterBattlefield(human(board({ playerLibrary: library('player') }), 'player'), channeler, 'player');
    const bird = resolve(chooseZoneTriggerTarget(s, 'mode_0')).state;
    expect(bird.playerBattlefield.some(c => /Bird/.test(c.name))).toBe(true);
    s = enterBattlefield(human(board({ playerLibrary: library('player') }), 'player'), card('Aether Channeler'), 'player');
    const draw = resolve(chooseZoneTriggerTarget(s, 'mode_2')).state;
    expect(draw.playerHand).toHaveLength(1);
  });
});

describe('135 step 1: a collapsed item survives a copy and a save', () => {
  it('a JSON round trip of the collapsed item resolves identically', () => {
    const hydra = card('Voracious Hydra', 'ai', { xValue: 2 });
    const s = enterBattlefield(board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [card('Shivan Dragon')] }), hydra, 'ai', { castEntry: true });
    const a = resolve(s).state, b = resolve(JSON.parse(JSON.stringify(s))).state;
    expect(a.aiBattlefield.find(c => c.name === 'Voracious Hydra').counters).toEqual(b.aiBattlefield.find(c => c.name === 'Voracious Hydra').counters);
  });
  it('a copy of a collapsed trigger keeps its mode', () => {
    const hydra = card('Voracious Hydra', 'ai', { xValue: 2 });
    let s = enterBattlefield(board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [card('Shivan Dragon')] }), hydra, 'ai', { castEntry: true });
    const copy = { ...top(s), instanceId: 'copy_1', card: { ...top(s).card, isCopy: true } };
    s = { ...s, stack: [...s.stack, copy] };
    s = resolve(s).state;
    s = resolve(s).state;
    expect(s.aiBattlefield.find(c => c.name === 'Voracious Hydra').counters['+1/+1']).toBe(8);
  });
});

describe('135 step 2: Gala Greeters, one mode that has not been chosen this turn', () => {
  const gala = side => card('Gala Greeters', side);
  it('the engine seat spends each mode once, then the fourth trigger has no mode and leaves', () => {
    let s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [gala('ai')] });
    for (let i = 0; i < 4; i++) s = enterBattlefield(s, card('Grizzly Bears', 'ai'), 'ai');
    const galaItems = s.stack.filter(i => /Gala Greeters/.test(i.card.name));
    expect(galaItems.map(i => i.chosenModes?.[0])).toEqual([0, 1, 2]);
    while (s.stack.length) s = resolve(s).state;
    const g = s.aiBattlefield.find(c => c.name === 'Gala Greeters');
    expect(g.counters['+1/+1']).toBe(1);
    expect(s.aiBattlefield.filter(c => /Treasure/.test(c.name) && c.tapped)).toHaveLength(1);
    expect(s.aiLife).toBe(42);
  });
  // Play report 2026-10-27 — the fourth trigger left the stack without a
  // word (CR 603.3c: no mode can be chosen); the log now says so, once.
  it('the fourth trigger\'s removal is logged', () => {
    let s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [gala('ai')] });
    for (let i = 0; i < 4; i++) s = enterBattlefield(s, card('Grizzly Bears', 'ai'), 'ai');
    expect(s.logHistory.filter(l => /removed from the Stack/.test(l)))
      .toEqual(['[Trigger] "Gala Greeters" has no legal mode and is removed from the Stack.']);
  });
  it('the human picker narrows between waiting triggers, and a new turn resets it', () => {
    let s = human(board({ playerBattlefield: [gala('player')] }), 'player');
    s = enterBattlefield(s, card('Grizzly Bears'), 'player');
    expect(modeChoices(s)).toEqual([0, 1, 2]);
    s = chooseZoneTriggerTarget(s, 'mode_1');
    s = enterBattlefield(s, card('Grizzly Bears'), 'player');
    expect(modeChoices(s)).toEqual([0, 2]);
    s = chooseZoneTriggerTarget(s, 'mode_2');
    while (s.stack.length) s = resolve(s).state;
    expect(s.playerLife).toBe(42);
    // Another seat's turn (the restricted-modes precedent): the modes reset.
    const again = enterBattlefield({ ...s, activePlayer: 'ai', priorityPlayer: 'ai' }, card('Grizzly Bears'), 'player');
    expect(again.pendingZoneTarget).toBeTruthy();
    expect(modeChoices(again)).toEqual([0, 1, 2]);
  });
});

// --- steps 3–5: spell mode adapters, searches inside modal spells, Tiered ------
const spellItem = (c, side, chosenModes, modeTargets = []) => ({ instanceId: `st_${c.instanceId}`, controller: side, card: c, chosenModes, modeTargets });
const cardsIn = (side, n) => Array.from({ length: n }, () => card('Opt', side));

describe("135 step 3: Jeska's Will", () => {
  it('its mana mode aims at an opponent; a commander you control allows both modes', () => {
    const jeska = card("Jeska's Will");
    expect(modalTargetSpecs(jeska)[0]).toMatchObject({ zone: 'players', opponentOnly: true });
    const modal = soleModalClause(jeska);
    expect(modalChoiceRange(modal, board({}), 'player')).toEqual({ min: 1, max: 1 });
    expect(modalChoiceRange(modal, board({ playerBattlefield: [card('Krenko, Mob Boss', 'player', { isCommander: true })] }), 'player')).toEqual({ min: 1, max: 2 });
  });
  it("both modes: {R} for each card in the target's hand, counted as it resolves, and three cards to play this turn", () => {
    const jeska = card("Jeska's Will");
    const s = board({ ai2Hand: cardsIn('ai2', 4), playerLibrary: library('player'), stack: [spellItem(jeska, 'player', [0, 1], [{ mode: 0, targetId: 'ai2' }])] });
    const done = resolve({ ...s, ai2Hand: cardsIn('ai2', 5) }).state;
    expect(done.playerManaPool.R).toBe(5);
    expect(done.playerExile.filter(c => c.castPermission)).toHaveLength(3);
    expect(names(done.playerGraveyard)).toContain("Jeska's Will");
  });
});

describe('135 step 3: Prismari Command', () => {
  it('2 damage to a face is damage; the Treasure goes to its target', () => {
    const cmd = card('Prismari Command');
    const s = board({ stack: [spellItem(cmd, 'player', [0, 2], [{ mode: 0, targetId: 'ai2' }, { mode: 2, targetId: 'ai3' }])] });
    const done = resolve(s).state;
    expect(done.ai2Life).toBe(s.ai2Life - 2);
    expect(done.logHistory.join('\n')).not.toMatch(/Enactor/);
    expect(done.ai3Battlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(1);
  });
  it('2 damage to a creature and an artifact destroyed', () => {
    const cmd = card('Prismari Command'), bears = card('Grizzly Bears', 'ai2'), ring = card('Sol Ring', 'ai3');
    const s = board({ ai2Battlefield: [bears], ai3Battlefield: [ring], stack: [spellItem(cmd, 'player', [0, 3], [{ mode: 0, targetId: bears.instanceId }, { mode: 3, targetId: ring.instanceId }])] });
    const done = resolve(s).state;
    expect(names(done.ai2Graveyard)).toContain('Grizzly Bears');
    expect(names(done.ai3Graveyard)).toContain('Sol Ring');
  });
  it('an engine target loots inline', () => {
    const cmd = card('Prismari Command');
    const s = board({ aiHand: cardsIn('ai', 2), aiLibrary: library('ai'), stack: [spellItem(cmd, 'player', [1, 2], [{ mode: 1, targetId: 'ai' }, { mode: 2, targetId: 'ai' }])] });
    const done = resolve(s).state;
    expect(done.aiHand).toHaveLength(2);
    expect(done.aiGraveyard).toHaveLength(2);
  });
  it("the practice seat casts Jeska's Will for its impulse", () => {
    // Prismari Command is held for a response (its "destroy target"); Jeska's
    // Will is a sorcery the seat casts in its main phase.
    const jeska = card("Jeska's Will", 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [jeska], aiLibrary: library('ai'), ai2Hand: cardsIn('ai2', 2), ai3Hand: cardsIn('ai3', 6),
      aiBattlefield: [card('Mountain', 'ai'), card('Mountain', 'ai'), card('Mountain', 'ai'), card('Krenko, Mob Boss', 'ai', { isCommander: true })] });
    const cast = (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === jeska.instanceId);
    expect(cast).toBeTruthy();
    // The accepted approximation: the seat's veto reads mana as no board
    // change, so the mana mode is not taken; the impulse is.
    expect(cast.chosenModes).toEqual([1]);
  });
});

describe('135 step 3: Insatiable Avarice and the player specs', () => {
  it('"Target player draws three cards and loses 3 life", aimed at the engine seat itself', () => {
    const avarice = card('Insatiable Avarice', 'ai');
    const s = board({ activePlayer: 'ai', aiLibrary: library('ai'), stack: [spellItem(avarice, 'ai', [1], [{ mode: 1, targetId: 'ai' }])] });
    const done = resolve(s).state;
    expect(done.aiHand).toHaveLength(3);
    expect(done.aiLife).toBe(s.aiLife - 3);
  });
  it("the validator takes an opponent's seat for Jeska's Will and refuses the caster's", () => {
    const jeska = card("Jeska's Will", 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [jeska], aiBattlefield: [card('Mountain', 'ai'), card('Mountain', 'ai'), card('Mountain', 'ai')] });
    expect(modalSelectionLegal(s, jeska, 'ai', [0], ['ai2'])).toBe(true);
    expect(modalSelectionLegal(s, jeska, 'ai', [0], ['ai'])).toBe(false);
  });
});

describe('135 step 4: searches inside modal spells', () => {
  it('Thirsting Roots, the human: the ordinary search request, then the card is filed', () => {
    const roots = card('Thirsting Roots'), forest = card('Forest');
    const s = human(board({ playerLibrary: [card('Opt'), forest, card('Island')], stack: [spellItem(roots, 'player', [0])] }), 'player');
    const r = resolve(s);
    const req = r.requests?.[0];
    expect(req).toMatchObject({ type: 'search', reveal: true, preMutations: [] });
    expect(req.cardFilter).toMatchObject({ types: ['land'], basicOnly: true });
    expect(req.slotConfig[0].id).toBe('hand');
    const popped = { ...s, stack: [] };
    const done = completeLibraryEntry(popped, { controller: 'player', assignments: { hand: [forest] },
      newLibrary: popped.playerLibrary.filter(c => c !== forest), request: { ...req, card: roots, newStack: [] } });
    expect(names(done.playerHand)).toEqual(['Forest']);
    expect(names(done.playerGraveyard)).toContain('Thirsting Roots');
  });
  it('Thirsting Roots, the engine seat: a policy search inline', () => {
    const roots = card('Thirsting Roots', 'ai');
    const s = board({ activePlayer: 'ai', aiLibrary: [card('Opt', 'ai'), card('Forest', 'ai'), card('Island', 'ai')], stack: [spellItem(roots, 'ai', [0])] });
    const done = resolve(s).state;
    expect(done.aiHand.filter(c => /Forest|Island/.test(c.name))).toHaveLength(1);
    expect(names(done.aiGraveyard)).toContain('Thirsting Roots');
  });
  it('Insatiable Avarice, both modes, the human: the card goes on top, then three are drawn and 3 life lost', () => {
    const avarice = card('Insatiable Avarice'), dragon = card('Shivan Dragon');
    const lib = [...library('player', 5), dragon];
    const s = human(board({ playerLibrary: lib, stack: [spellItem(avarice, 'player', [0, 1], [{ mode: 1, targetId: 'player' }])] }), 'player');
    const req = resolve(s).requests[0];
    expect(req.afterSearchEffects[0].kind).toBe('presetMutations');
    const popped = { ...s, stack: [] };
    const done = completeLibraryEntry(popped, { controller: 'player', assignments: { top: [dragon] },
      newLibrary: popped.playerLibrary.filter(c => c !== dragon), request: { ...req, card: avarice, newStack: [] } });
    expect(names(done.playerHand)).toContain('Shivan Dragon');
    expect(done.playerHand).toHaveLength(3);
    expect(done.playerLife).toBe(s.playerLife - 3);
    expect(names(done.playerGraveyard)).toContain('Insatiable Avarice');
  });
  it('Insatiable Avarice, both modes, the engine seat: the same, inline', () => {
    const avarice = card('Insatiable Avarice', 'ai');
    const s = board({ activePlayer: 'ai', aiLibrary: [...library('ai', 5), card('Shivan Dragon', 'ai')], stack: [spellItem(avarice, 'ai', [0, 1], [{ mode: 1, targetId: 'ai' }])] });
    const done = resolve(s).state;
    expect(done.aiHand).toHaveLength(3);
    expect(done.aiLife).toBe(s.aiLife - 3);
  });
  // EDHREC cluster 509 — Bushwhack's fight mode is served now (edhrec-bushwhack-509).
  // EDHREC cluster 530 — both were refused here while another of their modes
  // was unread; their modes are carried out in order now (edhrec-seasons-530).
  it('Lively Dirge and Tooth and Nail, refused while another mode was unread, are served since cluster 530', () => {
    for (const name of ['Lively Dirge', 'Tooth and Nail']) expect(soleModalClause(card(name))).toMatchObject({ sequence: true, confidence: 'parsed' });
    expect(soleModalClause(card('Bushwhack'))).not.toBeNull();
  });
  it('a modal ABILITY with a search mode is not credited by the spell rule', () => {
    expect(modeAdapterShape({ effects: [] })).toBeNull();
  });
});

describe('135 sweep: every mode of every served modal spell in the fixture emits', () => {
  it('with an engine controller, a policy search and a target where it needs one', () => {
    const bears = card('Grizzly Bears', 'ai2'), ring = card('Sol Ring', 'ai2');
    const s = board({ activePlayer: 'ai', aiBattlefield: [card('Hill Giant', 'ai')], ai2Battlefield: [bears, ring], ai2Hand: cardsIn('ai2', 3), aiLibrary: [...library('ai'), card('Forest', 'ai')] });
    let checked = 0;
    for (const printed of fixture.cards) {
      const c = card(printed.name, 'ai');
      const modal = soleModalClause(c);
      if (!modal || modal.condition) continue;
      const specs = modalTargetSpecs(c) || [];
      modal.modes.forEach((m, i) => {
        const spec = specs[i];
        const targetId = !spec ? null : ['players', 'damageTargets'].includes(spec.zone) ? (spec.beneficialTarget ? 'ai' : 'ai2')
          : [bears, ring].find(x => spec.legal?.(x, null, s))?.instanceId || null;
        const muts = modalMutations(modal, [i], { controller: 'ai', sourceCard: c, state: s, policySearch: true, targetId });
        expect(muts.length, `${printed.name} mode ${i}`).toBeGreaterThan(0);
        checked++;
      });
    }
    expect(checked).toBeGreaterThan(10);
  });
});

describe('135 step 5: Tiered (Restoration Magic)', () => {
  it('one modal and the property; one mode; the chosen tier adds its cost', () => {
    const magic = card('Restoration Magic');
    const kinds = compileAbilities(magic).map(a => a.kind === 'property' ? a.property : a.kind);
    expect(kinds).toEqual(['tiered', 'modal']);
    const modal = soleModalClause(magic);
    expect(modal.tiered).toBe(true);
    expect(modalChoiceRange(modal, board({}), 'player')).toEqual({ min: 1, max: 1 });
    expect(formatManaCost(additionalCastManaCost(magic, board({}), 'player', null, { chosenModes: [2] }))).toBe('{3}{W}');
    expect(formatManaCost(additionalCastManaCost(magic, board({}), 'player', null, { chosenModes: [0] }) || { generic: 0 })).toMatch(/^\{?0\}?$|^$/);
    const bears = card('Grizzly Bears');
    expect(modalSelectionLegal(board({ playerBattlefield: [bears] }), magic, 'player', [0, 1], [bears.instanceId, bears.instanceId])).toBe(false);
  });
  it('Curaga resolves: hexproof and indestructible for your permanents, and 6 life', () => {
    const magic = card('Restoration Magic'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bears], stack: [spellItem(magic, 'player', [2])] });
    const done = resolve(s).state;
    expect(done.playerLife).toBe(s.playerLife + 6);
    expect(JSON.stringify(done.playerBattlefield.find(c => c.instanceId === bears.instanceId))).toMatch(/indestructible/);
  });
});

describe('135: "another target" on a bounce (the routing sweep found Dour Port-Mage)', () => {
  it("Dour Port-Mage returns another creature you control, never itself or an opponent's", () => {
    const mage = card('Dour Port-Mage'), bears = card('Grizzly Bears'), theirs = card('Hill Giant', 'ai');
    const ability = compileAbilities(mage).find(a => a.kind === 'activated');
    expect(ability.effects.map(e => e.kind)).toEqual(['bounce']);
    const spec = triggerTargetSpec(ability, mage);
    const s = board({ playerBattlefield: [mage, bears], aiBattlefield: [theirs] });
    const legal = zoneTargetCandidates(s, { ...spec, zone: spec.zone || 'battlefield', sourceCard: mage }, 'player').map(c => c.name);
    expect(legal).toEqual(['Grizzly Bears']);
  });
});

// --- found in review ----------------------------------------------------------
describe('135 review: fixes with tests', () => {
  it("the engine seat's fight is locked to its target when the mode is chosen, and fights even if the target grew", () => {
    const hydra = card('Voracious Hydra', 'ai', { xValue: 3 }), bears = card('Grizzly Bears');
    let s = enterBattlefield(board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [bears] }), hydra, 'ai', { castEntry: true });
    expect(top(s)).toMatchObject({ targetCardId: bears.instanceId });
    s = { ...s, playerBattlefield: s.playerBattlefield.map(c => c.instanceId === bears.instanceId ? { ...c, counters: { '+1/+1': 3 } } : c) };
    const done = resolve(s).state;
    expect(done.logHistory.join('\n')).toMatch(/fights "Grizzly Bears"/);
    expect(done.aiBattlefield.find(c => c.name === 'Voracious Hydra')?.damageMarked || names(done.aiGraveyard).includes('Voracious Hydra')).toBeTruthy();
  });
  it('a mandatory fight with no good kill still fights a legal creature', () => {
    // A 1/2 Hydra cannot kill the Bears: aiFightTarget finds nothing, and the
    // fight (not "up to one") must still happen (CR 603.3d).
    const hydra = card('Voracious Hydra', 'ai', { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears');
    const mode = collapsedModeAbility(modal('Voracious Hydra'), 1);
    const s = board({ activePlayer: 'ai', aiBattlefield: [hydra], playerBattlefield: [bears],
      stack: [{ instanceId: 'st_h', controller: 'ai', card: { ...hydra, name: 'Voracious Hydra ETB Trigger', isTrigger: true, ability: mode, originalCard: hydra },
        triggerContext: { eventType: 'etb', subject: hydra } }] });
    const done = resolve(s).state;
    expect(done.logHistory.join('\n')).toMatch(/fights "Grizzly Bears"/);
  });
  it("Prismari Command's any-target mode names the spell, so protection from red keeps a creature out", () => {
    const cmd = card('Prismari Command'), paladin = card('Paladin en-Vec', 'ai2');
    const spec = modalTargetSpecs(cmd)[0];
    expect(spec.sourceCard).toBe(cmd);
    const s = board({ ai2Battlefield: [paladin] });
    expect(zoneTargetCandidates(s, spec, 'player').map(c => c.instanceId)).not.toContain(paladin.instanceId);
    const aiCmd = card('Prismari Command', 'ai');
    const t = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [aiCmd], ai2Battlefield: [paladin],
      aiBattlefield: [card('Island', 'ai'), card('Mountain', 'ai'), card('Mountain', 'ai')] });
    expect(validateAiAction(t, { type: 'CAST_SPELL', cardId: aiCmd.instanceId, chosenModes: [0, 2], targetCardIds: [paladin.instanceId, 'ai'] }).ok).toBe(false);
    expect(validateAiAction(t, { type: 'CAST_SPELL', cardId: aiCmd.instanceId, chosenModes: [0, 2], targetCardIds: ['ai2', 'ai'] }).ok).toBe(true);
  });
  it("the practice seat's removal response casts Prismari Command with both its modes", () => {
    const cmd = card('Prismari Command', 'ai'), golem = card('Solemn Simulacrum', 'player', { attacking: true, attackingPlayer: 'ai' });
    const s = board({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, playerBattlefield: [golem], aiHand: [cmd], aiLibrary: library('ai'),
      aiBattlefield: [card('Island', 'ai'), card('Mountain', 'ai'), card('Mountain', 'ai')] });
    const cast = (generateDummyResponse(s).actions || []).find(a => a.type === 'CAST_SPELL');
    expect(cast).toBeTruthy();
    expect(cast.chosenModes).toHaveLength(2);
    expect(cast.chosenModes).toContain(3);
    expect(validateAiAction(s, cast).ok).toBe(true);
  });
  it("the enactor prompt names a seat-id mode target as the player", () => {
    const cmd = card('Prismari Command');
    const s = board({ stack: [] });
    const text = compileEnactResolutionPrompt(s, { instanceId: 'st', controller: 'player', card: cmd, chosenModes: [0, 2], modeTargets: [{ mode: 0, targetId: 'ai2' }, { mode: 2, targetId: 'player' }] });
    expect(text).toContain('[ID: ai2] the player');
    expect(text).not.toContain('target no longer in any public zone');
  });
});
