// 0.7.21 ZJ — "Choose target artifact card in your graveyard. You may cast
// that card this turn." (Emry, Lurker of the Loch)
//
// Reported live: the AI activated Emry twice, the LLM narrated the window,
// and the AI's cast of the chosen card was then rejected — "not in the AI's
// hand, castable command zone, or exiled with a cast permission" — because
// no permission existed anywhere but in prose. The permission travels on the
// card now (the 0.6.0 E12a rule), stamped by GRANT_CAST_WINDOW with this
// turn's expiry, and every read site asks the one answer (castableFromExile,
// which reads the stamp and never the pile).

import { describe, it, expect } from 'vitest';
import { compileAbilities, activatableAbilities, soleGraveyardCastWindow, decisionServedActivated, castableFromExile, ghostHandEntries } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { pickActionMutations, CHOICE_ACTIONS } from '../cardPick';
import { validateAiAction } from '../../services/aiValidation';
import { applyAiAction } from '../aiExecutor';

const EMRY = (side) => ({
  instanceId: `${side}_emry`, owner: side, name: 'Emry, Lurker of the Loch', typeLine: 'Legendary Creature — Merfolk Wizard',
  manaCost: '{2}{U}',
  rulesText: 'This spell costs {1} less to cast for each artifact you control.\nWhen Emry, Lurker of the Loch enters, mill four cards.\n{T}: Choose target artifact card in your graveyard. You may cast that card this turn.',
  power: '1', toughness: '2', counters: 0, tapped: false, summoningSickness: false
});
const art = (id, side, name, cmc) => ({ instanceId: `${side}_${id}`, owner: side, name, typeLine: 'Artifact', manaCost: `{${cmc}}`, cmc, rulesText: '', counters: 0 });
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 6 },
  playerCommandZone: { inZone: false, commander: null }, aiCommandZone: { inZone: false, commander: null },
  stack: [], logHistory: [], turnNumber: 6, activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', ...over
});
const abilityItem = (side) => {
  const emry = EMRY(side);
  const ability = activatableAbilities(emry).find(a => /choose target artifact card/i.test(a.raw));
  return { instanceId: `${side}_emry_item`, controller: side, targetCardId: null,
    card: { instanceId: `${side}_emry_ability`, name: `${emry.name} Ability`, isAbility: true, originalCard: emry, ability, rulesText: ability.effectText } };
};

describe('ZJ — the shape', () => {
  it('compiles Emry\'s tap ability as the graveyard cast window, served by the activated decision rung', () => {
    const a = activatableAbilities(EMRY('ai')).find(x => /choose target artifact card/i.test(x.raw));
    expect(a.effects.map(e => e.kind)).toEqual(['chooseGraveyardCard', 'playExiledWindow']);
    expect(soleGraveyardCastWindow(a)).toEqual({ filterTypes: ['artifact'], verb: 'cast' });
    expect(decisionServedActivated(a)).toBe(true);
    expect(compileAbilities(EMRY('ai')).some(x => x.effects?.some(e => e.kind === 'unparsed' && /choose target artifact/i.test(e.raw)))).toBe(false);
  });
  it('the pick action exists for the graveyard only and emits the stamp', () => {
    expect(CHOICE_ACTIONS.grantCastWindow.from).toEqual(['Graveyard']);
    expect(pickActionMutations('grantCastWindow', ['x_1'], { controller: 'player' })).toEqual([{ type: 'GRANT_CAST_WINDOW', cardId: 'x_1', controller: 'player' }]);
  });
});

describe('ZJ — resolution', () => {
  it('the PLAYER gets the graveyard picker, filtered to artifacts', () => {
    const item = abilityItem('player');
    const s = state({ activePlayer: 'player', priorityPlayer: 'player', stack: [item], playerBattlefield: [EMRY('player')],
      playerGraveyard: [art('a', 'player', 'Sol Ring', 1), { ...art('b', 'player', 'Grizzly Bears', 2), typeLine: 'Creature — Bear' }] });
    const res = resolveScriptedItem(s, item, {});
    expect(res.handled).toBe(true);
    expect(res.requests[0]).toMatchObject({ type: 'cardPick', zone: 'playerGraveyard', filterTypes: ['artifact'], action: 'grantCastWindow', min: 1, count: 1 });
  });
  it('the AI stamps its most expensive artifact, castable this turn and not next', () => {
    const item = abilityItem('ai');
    const s = state({ stack: [item], aiBattlefield: [EMRY('ai')], aiGraveyard: [art('a', 'ai', 'Sol Ring', 1), art('b', 'ai', 'Wurmcoil Engine', 6)] });
    const res = resolveScriptedItem(s, item, {});
    expect(res.handled).toBe(true);
    const wurm = res.state.aiGraveyard.find(c => c.name === 'Wurmcoil Engine');
    expect(wurm.castPermission).toMatchObject({ by: 'ai', zone: 'graveyard', sourceName: 'Emry, Lurker of the Loch' });
    expect(res.state.aiGraveyard.find(c => c.name === 'Sol Ring').castPermission).toBeUndefined();
    expect(castableFromExile(wurm, res.state, 'ai')).toBe(true);
    expect(castableFromExile(wurm, res.state, 'player')).toBe(false);
    expect(castableFromExile(wurm, { ...res.state, turnNumber: 7, activePlayer: 'player' }, 'ai')).toBe(false);
    expect(res.state.logHistory.join('\n')).toMatch(/AI may cast "Wurmcoil Engine" from the graveyard this turn/);
  });
  it('with no artifact in the graveyard it does nothing and says so', () => {
    const item = abilityItem('ai');
    const res = resolveScriptedItem(state({ stack: [item], aiBattlefield: [EMRY('ai')] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.stack).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/no artifact card in the graveyard/);
  });
});

describe('ZJ — the cast, on both sides', () => {
  const stamped = () => {
    const s = state({ aiBattlefield: [EMRY('ai')], aiGraveyard: [art('b', 'ai', 'Wurmcoil Engine', 6)] });
    return applyMutations(s, [{ type: 'GRANT_CAST_WINDOW', cardId: 'ai_b', controller: 'ai', sourceName: 'Emry, Lurker of the Loch' }], 'ai', {});
  };
  it('the ghost hand lists the stamped graveyard card at its normal cost', () => {
    const s = stamped();
    const entries = ghostHandEntries(s, 'ai');
    expect(entries.map(e => [e.card.name, e.zone, e.option])).toEqual([['Wurmcoil Engine', 'graveyard', null]]);
    expect(ghostHandEntries(s, 'player')).toEqual([]);
  });
  it('the validator accepts the AI\'s cast of it and the executor moves it from the graveyard to the stack', () => {
    const s = stamped();
    const v = validateAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_b' });
    expect(v.ok).toBe(true);
    const res = applyAiAction(s, v.action, {});
    expect(res.state.aiGraveyard).toEqual([]);
    expect(res.state.stack.map(i => i.card?.name)).toEqual(['Wurmcoil Engine']);
  });
  it('without the stamp the same cast is refused, as before', () => {
    const s = state({ aiBattlefield: [EMRY('ai')], aiGraveyard: [art('b', 'ai', 'Wurmcoil Engine', 6)] });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_b' }).ok).toBe(false);
  });
});
