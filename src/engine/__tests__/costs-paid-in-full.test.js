// Who may pay, and what has to be there first. CR 602.2b: an activated ability
// is announced as a spell is — X (601.2b), then its targets (601.2c), and only
// then the costs are paid (601.2h).
import { describe, it, expect } from 'vitest';
import { card, table, act, activate, abilityWith, drain, names, lines, RICH } from './costs.fixture';
import { validateCosts, autoCostChoices } from '../abilityCosts';
import { triggerTargetSpec, describeCost, compileAbilities, compiledSpellEffects } from '../abilities';
import { matchEffect } from '../effects';
import { zoneTargetCandidates } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';

const mine = (cards, over = {}) => table('ai', { aiBattlefield: cards, aiManaPool: { ...RICH }, ...over });

describe('tapping permanents as a cost', () => {
  const vampires = n => Array.from({ length: n }, () => card('Vampire Nighthawk'));
  it('Captivating Vampire is one of the five, summoning sick or not; another tapped one is not', () => {
    const lord = card('Captivating Vampire', 'ai', { summoningSickness: true }), victim = card('Craw Wurm', 'ai2');
    const s = mine([lord, ...vampires(4)], { ai2Battlefield: [victim] });
    const n = drain(activate(s, 'ai', lord, 'Tap five untapped Vampires', { targetCardId: victim.instanceId }));
    expect(n.aiBattlefield.filter(c => c.tapped)).toHaveLength(5);
    expect(names(n.aiBattlefield)).toContain('Craw Wurm');
    const four = mine([lord, ...vampires(3), card('Vampire Nighthawk', 'ai', { tapped: true })], { ai2Battlefield: [victim] });
    expect(validateCosts(abilityWith(lord, 'Tap five'), lord, four, 'ai').ok).toBe(false);
  });
  it('is not itself tapped by a computer seat while others will do', () => {
    const lord = card('Captivating Vampire'), s = mine([lord, ...vampires(5)]);
    expect(autoCostChoices(s, abilityWith(lord, 'Tap five'), lord, 'ai')[0]).not.toContain(lord.instanceId);
  });
  it('"another" and a {T} beside it leave the source out', () => {
    const kumena = card('Kumena, Tyrant of Orazca'), drum = card('Springleaf Drum'), merfolk = card('Merfolk of the Pearl Trident');
    const alone = mine([kumena]);
    expect(validateCosts(abilityWith(kumena, 'Tap another untapped Merfolk'), kumena, alone, 'ai').ok).toBe(false);
    expect(validateCosts(abilityWith(kumena, 'Tap three untapped Merfolk'), kumena, mine([kumena, merfolk, card('Merfolk of the Pearl Trident')]), 'ai').ok).toBe(true);
    expect(validateCosts(abilityWith(drum, 'Tap an untapped creature'), drum, mine([drum]), 'ai').ok).toBe(false);
  });
});

describe('milling as a cost', () => {
  it('Millikin mills a card for {C}, which is no mana ability: it uses the stack', () => {
    const millikin = card('Millikin'), ability = abilityWith(millikin, 'Mill a card');
    expect(ability.kind).toBe('activated');
    expect(describeCost(ability)).toContain('Mill a card');
    const s = mine([millikin], { aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, aiLibrary: [card('Forest'), card('Craw Wurm')] });
    const n = activate(s, 'ai', millikin, 'Mill a card');
    expect(names(n.aiGraveyard)).toEqual(['Forest']);
    expect(n.stack).toHaveLength(1);
    expect(drain(n).aiManaPool.C).toBe(1);
  });
  it("can't be paid from an empty library (CR 701.17b)", () => {
    const millikin = card('Millikin'), s = mine([millikin]);
    expect(validateCosts(abilityWith(millikin, 'Mill a card'), millikin, s, 'ai')).toMatchObject({ ok: false });
    const n = activate(s, 'ai', millikin, 'Mill a card');
    expect(n.stack).toHaveLength(0);
    expect(n.aiBattlefield[0].tapped).toBe(false);
  });
});

describe('the card a graveyard ability returns is chosen before the cost is paid', () => {
  const foods = () => Array.from({ length: 3 }, () => card('Sol Ring', 'ai', { name: 'Food', typeLine: 'Token Artifact — Food', isToken: true, rulesText: '' }));
  it('Samwise returns a historic card, and keeps the Foods when there is none (CR 700.6)', () => {
    const sam = card('Samwise Gamgee'), ring = card('Sol Ring'), legend = card('Isamaru, Hound of Konda'), wurm = card('Craw Wurm');
    const s = mine([sam, ...foods()], { aiGraveyard: [wurm, ring, legend] });
    expect(names(zoneTargetCandidates(s, triggerTargetSpec(abilityWith(sam, 'historic'), sam), 'ai'))).toEqual(['Sol Ring', 'Isamaru, Hound of Konda']);
    const n = drain(activate(s, 'ai', sam, 'historic', { targetCardId: ring.instanceId }));
    expect(names(n.aiHand)).toEqual(['Sol Ring']);
    expect(names(n.aiBattlefield)).toEqual(['Samwise Gamgee']);
    const action = { type: 'ACTIVATE_ABILITY', cardId: sam.instanceId, abilityId: abilityWith(sam, 'historic').id, targetCardId: wurm.instanceId };
    expect(validateAiAction(s, action).ok).toBe(false);
  });
  it('Codex Shredder, sacrificed for its own ability, is never the card it returns', () => {
    const shredder = card('Codex Shredder'), action = s => ({ type: 'ACTIVATE_ABILITY', cardId: shredder.instanceId, abilityId: abilityWith(shredder, 'Return target card').id, targetCardId: s.aiGraveyard[0]?.instanceId ?? shredder.instanceId });
    const empty = mine([shredder]), full = mine([shredder], { aiGraveyard: [card('Craw Wurm')] });
    expect(validateAiAction(empty, action(empty)).ok).toBe(false);
    expect(validateAiAction(full, action(full)).ok).toBe(true);
    const n = drain(activate(full, 'ai', shredder, 'Return target card', { targetCardId: full.aiGraveyard[0].instanceId }));
    expect(names(n.aiHand)).toEqual(['Craw Wurm']);
    expect(names(n.aiGraveyard)).toEqual(['Codex Shredder']);
  });
  it('Lord of the Undead takes a Zombie card or one that is every creature type (CR 702.73a), Groundskeeper a basic land card', () => {
    const lord = card('Lord of the Undead'), keeper = card('Groundskeeper');
    const s = mine([lord, keeper], { aiGraveyard: [card('Craw Wurm'), card('Walking Corpse'), card('Changeling Outcast'), card('Command Tower'), card('Forest')] });
    const offered = (c, text) => names(zoneTargetCandidates(s, triggerTargetSpec(abilityWith(c, text), c), 'ai'));
    expect(offered(lord, 'Zombie card')).toEqual(['Walking Corpse', 'Changeling Outcast']);
    expect(offered(keeper, 'basic land card')).toEqual(['Forest']);
  });
  it('Colossal Skyturtle channels for a card that was there before it', () => {
    const turtle = card('Colossal Skyturtle'), wurm = card('Craw Wurm');
    const n = drain(activate(table('ai', { aiHand: [turtle], aiGraveyard: [wurm], aiManaPool: { ...RICH } }), 'ai', turtle, 'Return target card from your graveyard', { targetCardId: wurm.instanceId }));
    expect(names(n.aiHand)).toEqual(['Craw Wurm']);
    expect(names(n.aiGraveyard)).toEqual(['Colossal Skyturtle']);
  });
});

describe('X target cards', () => {
  const channel = 'Return X target nonlegendary cards';
  const setup = () => { const shigeki = card('Shigeki, Jukai Visionary'), grave = ['Craw Wurm', 'Isamaru, Hound of Konda', 'Forest'].map(n => card(n)); return { shigeki, grave, s: table('ai', { aiHand: [shigeki], aiGraveyard: grave, aiManaPool: { ...RICH } }) }; };
  it('Shigeki pays X twice and returns exactly X nonlegendary cards', () => {
    const { shigeki, grave, s } = setup(), ids = [grave[0].instanceId, grave[2].instanceId];
    const paid = activate(s, 'ai', shigeki, channel, { xValue: 2, targetCardIds: ids });
    expect(Object.values(paid.aiManaPool).reduce((a, b) => a + b, 0)).toBe(Object.values(RICH).reduce((a, b) => a + b, 0) - 6);
    const n = drain(paid);
    expect(names(n.aiHand).sort()).toEqual(['Craw Wurm', 'Forest']);
    expect(names(n.aiGraveyard).sort()).toEqual(['Isamaru, Hound of Konda', 'Shigeki, Jukai Visionary']);
  });
  it('is not activated for more cards than there are, for the wrong number, or for a legendary one', () => {
    const { shigeki, grave, s } = setup(), id = abilityWith(shigeki, channel, 'hand').id;
    const ok = (xValue, targets) => validateAiAction(s, { type: 'CYCLE_CARD', cardId: shigeki.instanceId, abilityId: id, xValue, targetCardIds: targets.map(i => grave[i].instanceId) }).ok;
    expect([ok(2, [0, 2]), ok(1, [2]), ok(3, [0, 1, 2]), ok(2, [0]), ok(2, [0, 1]), ok(2, [0, 0])]).toEqual([true, true, false, false, false, false]);
    expect(activate(s, 'ai', shigeki, channel, { xValue: 2, targetCardIds: [grave[0].instanceId] }).aiHand).toHaveLength(1);
  });
  it('a seat that names X and no cards aims at its best ones', () => {
    const { shigeki, s } = setup();
    expect(names(drain(activate(s, 'ai', shigeki, channel, { xValue: 1 })).aiHand)).toEqual(['Craw Wurm']);
    expect(activate(s, 'ai', shigeki, channel, { xValue: 3 }).stack).toHaveLength(0);
  });
  it('returns the ones still there, and does nothing once all are gone (CR 608.2b)', () => {
    const { shigeki, grave, s } = setup(), paid = activate(s, 'ai', shigeki, channel, { xValue: 2, targetCardIds: [grave[0].instanceId, grave[2].instanceId] });
    const without = keep => ({ ...paid, aiGraveyard: paid.aiGraveyard.filter(c => keep.includes(c.name)) });
    expect(names(drain(without(['Forest'])).aiHand)).toEqual(['Forest']);
    const gone = drain(without([]));
    expect(gone.aiHand).toHaveLength(0);
    expect(lines(gone)).toContain('no longer has a targeted card');
  });
});

describe('cycling for something other than mana', () => {
  const library = [card('Forest'), card('Forest')];
  it('Street Wraith costs 2 life, Edge of Autumn a land', () => {
    const wraith = card('Street Wraith'), n = drain(activate(table('ai', { aiHand: [wraith], aiLibrary: library }), 'ai', wraith, 'Cycling'));
    expect([names(n.aiHand), n.aiLife, names(n.aiGraveyard)]).toEqual([['Forest'], 38, ['Street Wraith']]);
    const edge = card('Edge of Autumn'), s = table('ai', { aiHand: [edge], aiLibrary: library, aiBattlefield: [card('Command Tower'), card('Sol Ring')] });
    const cycled = drain(activate(s, 'ai', edge, 'Cycling'));
    expect([names(cycled.aiHand), names(cycled.aiBattlefield)]).toEqual([['Forest'], ['Sol Ring']]);
    // No land, no cycling (CR 118.3).
    expect(validateCosts(abilityWith(edge, 'Cycling', 'hand'), edge, { ...s, aiBattlefield: [card('Sol Ring')] }, 'ai').ok).toBe(false);
  });
  it('Edge of Autumn finds a land with four lands on the battlefield and none with five', () => {
    const lands = n => { const edge = card('Edge of Autumn'), s = table('ai', { aiHand: [edge], aiLibrary: library, aiManaPool: { ...RICH }, aiBattlefield: Array.from({ length: n }, () => card('Command Tower')) });
      return drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: edge.instanceId })).aiBattlefield.length; };
    expect([lands(4), lands(5)]).toEqual([5, 5]);
  });
  it('halflingcycling finds a Halfling card', () => {
    expect(abilityWith(card('Hobbit Hole'), 'Halflingcycling', 'hand').effects[0]).toMatchObject({ kind: 'search', filter: { subtypes: ['halfling'] }, destination: 'hand' });
  });
});

describe('an X nobody asks for', () => {
  it('Restless Dreams is left unread, while Toxic Deluge asks for its life', () => {
    expect(compileAbilities(card('Restless Dreams'))[0].effects).toMatchObject([{ kind: 'unparsed' }]);
    expect(compiledSpellEffects(card('Restless Dreams'))).toEqual([]);
    for (const name of ['Restless Dreams', 'Death Denied', 'Soul Strings']) expect(matchEffect(card(name)), name).toBeFalsy();
    expect(matchEffect(card('Regrowth'))?.id).toBe('recursion-to-hand');
    expect(compileAbilities(card('Toxic Deluge'))[0]).toMatchObject({ kind: 'additionalCost', costs: [{ kind: 'life', amount: 'X' }] });
  });
});
