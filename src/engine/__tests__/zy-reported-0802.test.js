import {resumeRequest} from '../requests';
// 0.8.1 — three live reports from one game (debug capture 2026-09-02):
//   · a Talisman tapped for a colour dealt no damage (the pain rider);
//   · Koma, Cosmos Serpent's modal activated ability chose its own mode;
//   · Curse of the Swine resolved without asking for its X targets.
// The fourth report (Scrap Trawler) was correct behaviour: Oildeep Gearhulk
// is mana value 4 and no lesser artifact was in the graveyard.

import { describe, it, expect } from 'vitest';
import { getManaProduction, solveManaPayment, parseManaCost } from '../../services/rules';
import { applyTapPlanSacrifices, applyMutations, painForFloatedColor } from '../mutations';
import { compileAbilities, toMutations, activatableAbilities, modalAbilityClause, variableTargetSpec, fixedSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { stripUntilEndOfTurn } from '../temporary';

const TALISMAN = '{T}: Add {C}.\n{T}: Add {G} or {U}. This artifact deals 1 damage to you.';
const KOMA = "This spell can't be countered.\nAt the beginning of each upkeep, create a 3/3 blue Serpent creature token named Koma's Coil.\nSacrifice another Serpent: Choose one —\n• Tap target permanent. Its activated abilities can't be activated this turn.\n• Koma gains indestructible until end of turn.";
const SWINE = 'Exile X target creatures. For each creature exiled this way, its controller creates a 2/2 green Boar creature token.';

const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false, owner: id.startsWith('ai') ? 'ai' : 'player', ...over });
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 3, ...over
});
const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

describe('the pain rider — Talismans and pain lands', () => {
  it('stamps pain on the coloured options only', () => {
    const t = card('p_tal', 'Talisman of Curiosity', 'Artifact', TALISMAN);
    const prod = getManaProduction(t, {});
    const colourless = prod.options.find(o => o.bundle.C === 1);
    const green = prod.options.find(o => o.bundle.G === 1);
    expect(colourless.pain).toBeUndefined();
    expect(green.pain).toBe(1);
    expect(painForFloatedColor(prod.options, 'G')).toBe(1);
    expect(painForFloatedColor(prod.options, 'C')).toBe(0);
  });
  it('the tap plan carries it and the applier deals it', () => {
    const t = card('p_tal', 'Talisman of Curiosity', 'Artifact', TALISMAN);
    const payment = solveManaPayment(parseManaCost('{G}'), emptyPool(), [t], 0, {});
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan[0]).toMatchObject({ name: 'Talisman of Curiosity', pain: 1 });
    const after = applyTapPlanSacrifices(base({ playerBattlefield: [t] }), payment.tapPlan, 'player', { tokensData: [] });
    expect(after.playerLife).toBe(39);
    expect(after.logHistory.some(l => /deals 1 damage to PLAYER/.test(l))).toBe(true);
    // generic mana takes the painless {C}
    const generic = solveManaPayment(parseManaCost('{1}'), emptyPool(), [t], 0, {});
    expect(generic.tapPlan[0].pain).toBeUndefined();
  });
  it('the AI pays it when it casts with a Talisman', () => {
    const t = card('ai_tal', 'Talisman of Curiosity', 'Artifact', TALISMAN);
    const bear = card('ai_bear', 'Grizzly Bears', 'Creature — Bear', '', { manaCost: '{G}', cmc: 1 });
    const s = base({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [t], aiHand: [bear] });
    const { state: after } = applyAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_bear' }, { tokensData: [] });
    expect(after.stack.map(i => i.card.name)).toEqual(['Grizzly Bears']);
    expect(after.aiLife).toBe(39);
  });
});

describe('Koma, Cosmos Serpent — a modal activated ability', () => {
  it('compiles as an activated modal ability with a sacrifice cost and two readable modes', () => {
    const koma = card('p_koma', 'Koma, Cosmos Serpent', 'Legendary Creature — Serpent', KOMA);
    const abilities = compileAbilities(koma);
    const modal = abilities.map(modalAbilityClause).find(Boolean);
    expect(modal).toBeTruthy();
    expect(modal.kind).toBe('activated');
    expect(modal.costs).toEqual([expect.objectContaining({ kind: 'sacrifice' })]);
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([['tapTarget', 'lockActivations'], ['grantKeywordsSelf']]);
    expect(modal.confidence).toBe('parsed');
    expect(activatableAbilities(koma).some(a => a.id === modal.id)).toBe(true);
  });
  it('asks the player for the mode at resolution, and the AI picks one', () => {
    const koma = card('p_koma', 'Koma, Cosmos Serpent', 'Legendary Creature — Serpent', KOMA);
    const modal = compileAbilities(koma).map(modalAbilityClause).find(Boolean);
    const item = (controller, extra = {}) => ({
      instanceId: 'stack_koma', controller,
      card: { name: 'Koma Ability', typeLine: 'Activated Ability', rulesText: modal.raw, instanceId: 'p_koma_ability', isAbility: true, originalCard: koma, ability: modal },
      ...extra
    });
    const s = base({ playerBattlefield: [koma, card('p_rock', 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.')], stack: [item('player')] });
    const probe = resolveScriptedItem(s, s.stack[0], { tokensData: [] });
    expect(probe.handled).toBe(true);
    expect(probe.requests?.[0]).toMatchObject({ type: 'modal', forAbility: true, min: 1, max: 1 });
    expect(probe.requests[0].modes.length).toBe(2);
    // mode 2 chosen: Koma is indestructible until end of turn
    const chosen = { ...s, stack: [item('player', { chosenModes: [1] })] };
    const res = resolveScriptedItem(chosen, chosen.stack[0], { tokensData: [] });
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield.find(c => c.name === 'Koma, Cosmos Serpent').indestructible).toBeTruthy();
  });
  it('mode 1 taps the target and locks its activated abilities until cleanup', () => {
    const koma = card('p_koma', 'Koma, Cosmos Serpent', 'Legendary Creature — Serpent', KOMA);
    const modal = compileAbilities(koma).map(modalAbilityClause).find(Boolean);
    const rock = card('ai_rock', 'Basalt Monolith', 'Artifact', "This artifact doesn't untap during your untap step.\n{T}: Add {C}{C}{C}.\n{3}: Untap this artifact.");
    const s = base({ playerBattlefield: [koma], aiBattlefield: [rock] });
    const muts = toMutations({ effects: modal.modes[0].effects }, { controller: 'player', sourceCard: koma, targetId: 'ai_rock', state: s });
    expect(muts.map(m => m.type)).toEqual(['TAP_UNTAP_CARD', 'LOCK_ACTIVATIONS']);
    const after = applyMutations(s, muts, 'player', { tokensData: [] });
    const locked = after.aiBattlefield[0];
    expect(locked.tapped).toBe(true);
    expect(locked.activationLocked).toBe(true);
    expect(activatableAbilities(locked)).toEqual([]);
    expect(getManaProduction(locked, {})).toBeNull();
    expect(validateAiAction({ ...after, activePlayer: 'ai', priorityPlayer: 'ai' }, { type: 'ACTIVATE_ABILITY', cardId: 'ai_rock' }).reason).toMatch(/can't be activated this turn/);
    expect(stripUntilEndOfTurn(locked).activationLocked).toBeUndefined();
  });
});

describe('Curse of the Swine — X targets', () => {
  it('compiles whole and declares its X-target shape', () => {
    const swine = card('p_swine', 'Curse of the Swine', 'Sorcery', SWINE, { manaCost: '{X}{U}{U}' });
    const [spell] = compileAbilities(swine);
    // The fixed-target session's shape: the spell's X names how many.
    expect(spell.effects).toMatchObject([{ kind: 'fixedTargets', action: 'exile', types: ['creature'], min: 'X', max: 'X', perCasualtyToken: { subtype: 'Boar' } }]);
    expect(spell.confidence).not.toBe('unparsed');
    expect(fixedSpellTargetSpec({ ...swine, xValue: 2 }, base(), 'player')).toMatchObject({ min: 2, max: 2 });
    expect(variableTargetSpec(swine)).toBeNull();
    expect(variableTargetSpec(card('x', 'Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.'))).toBeNull();
  });
  it('exiles every target and gives each controller a Boar', () => {
    const swine = card('p_swine', 'Curse of the Swine', 'Sorcery', SWINE, { manaCost: '{X}{U}{U}', xValue: 2 });
    const mine = card('p_elf', 'Llanowar Elves', 'Creature — Elf Druid', '');
    const theirs = card('ai_bear', 'Grizzly Bears', 'Creature — Bear', '');
    const s = base({
      playerBattlefield: [mine], aiBattlefield: [theirs],
      stack: [{ instanceId: 'stack_swine', controller: 'player', card: swine, targetCardId: 'p_elf', targetCardIds: ['p_elf', 'ai_bear'] }]
    });
    const res = resolveScriptedItem(s, s.stack[0], { tokensData: [] });
    expect(res.handled).toBe(true);
    const after = res.state;
    expect(after.playerExile.map(c => c.name)).toEqual(['Llanowar Elves']);
    expect(after.aiExile.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Boar Token']);
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Boar Token']);
    expect([Number(after.playerBattlefield[0].power), Number(after.playerBattlefield[0].toughness)]).toEqual([2, 2]);
  });
});

describe('proliferate — Karn\'s Bastion and Cankerbloom', () => {
  const BASTION = "{T}: Add {C}.\n{4}, {T}: Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)";
  const CANKERBLOOM = "{1}, Sacrifice this creature: Choose one —\n• Destroy target artifact.\n• Destroy target enchantment.\n• Proliferate.";
  it('compiles the activated proliferate and Cankerbloom whole', () => {
    const bastion = card('p_bastion', "Karn's Bastion", 'Land', BASTION);
    const prolif = activatableAbilities(bastion).find(a => a.effects?.some(e => e.kind === 'proliferate'));
    expect(prolif).toBeTruthy();
    const bloom = compileAbilities(card('p_bloom', 'Cankerbloom', 'Creature — Phyrexian Fungus', CANKERBLOOM));
    const modal = bloom.map(modalAbilityClause).find(Boolean);
    expect(modal?.confidence).toBe('parsed');
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([['destroy'], ['destroy'], ['proliferate']]);
  });
  it('asks the player over every permanent with counters, and the pick grows each kind', () => {
    const bastion = card('p_bastion', "Karn's Bastion", 'Land', BASTION);
    const mine = card('p_hydra', 'Hydra', 'Creature — Hydra', '', { counters: { '+1/+1': 2 } });
    const theirs = card('ai_walker', 'Jace', 'Legendary Planeswalker — Jace', '', { counters: { loyalty: 3 } });
    const plain = card('ai_bear', 'Bear', 'Creature — Bear', '');
    const s = base({ playerBattlefield: [bastion, mine], aiBattlefield: [theirs, plain] });
    const prolif = activatableAbilities(bastion).find(a => a.effects?.some(e => e.kind === 'proliferate'));
    const muts = toMutations(prolif, { controller: 'player', sourceCard: bastion, state: s });
    expect(muts).toEqual([{ type: 'PROLIFERATE', controller: 'player', sourceName: "Karn's Bastion" }]);
    const asked = applyMutations(s, muts, 'player', { tokensData: [] });
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'proliferate', min: 0, max: 2, payload:{candidateIds: ['p_hydra', 'ai_walker']} });
    const picked = resumeRequest(asked,asked.pendingResolutionChoice,['p_hydra'],{tokensData:[]}).state;
    expect(picked.playerBattlefield.find(c => c.name === 'Hydra').counters['+1/+1']).toBe(3);
    expect(picked.aiBattlefield.find(c => c.name === 'Jace').counters.loyalty).toBe(3);
  });
  it("the AI's policy grows its own counters and the opponent's harmful ones", () => {
    const mine = card('p_hydra', 'Hydra', 'Creature — Hydra', '', { counters: { '+1/+1': 2 } });
    const shrunk = card('p_shrunk', 'Shrunk', 'Creature — Bear', '', { counters: { '-1/-1': 1 } });
    const theirs = card('ai_walker', 'Jace', 'Legendary Planeswalker — Jace', '', { counters: { loyalty: 3 } });
    const s = base({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [mine, shrunk], aiBattlefield: [theirs] });
    const after = applyMutations(s, [{ type: 'PROLIFERATE', controller: 'ai', sourceName: 'Thrummingbird' }], 'ai', { tokensData: [] });
    expect(after.pendingCardPick).toBeFalsy();
    expect(after.aiBattlefield[0].counters.loyalty).toBe(4);
    expect(after.playerBattlefield.find(c => c.name === 'Hydra').counters['+1/+1']).toBe(2);
    expect(after.playerBattlefield.find(c => c.name === 'Shrunk').counters['-1/-1']).toBe(2);
  });
});
