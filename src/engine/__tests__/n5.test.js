import { describe, it, expect } from 'vitest';
import {
  evaluateLandEntry, resolveLandChoice, isShockLand, isCheckLand,
  isRevealLand, isKarooLand, isScryLand, isSurveilLand, isFetchLand,
  isTrueFetch, fetchTargets, entersTappedAlways
} from '../landEntry';
import { enterBattlefield } from '../mutations';
import { matchEffect } from '../effects';
import { resolveScriptedItem } from '../resolution';

const land = (name, over = {}) => ({
  instanceId: over.instanceId || `l_${name.replace(/\W/g, '')}_${Math.random().toString(36).slice(2, 5)}`,
  name, typeLine: over.typeLine || 'Land',
  rulesText: over.rulesText || '',
  tapped: false, counters: 0, cmc: 0, ...over
});

const baseState = (over = {}) => ({
  playerLibrary: [], playerHand: [], playerBattlefield: [], playerGraveyard: [], playerExile: [],
  aiLibrary: [], aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [],
  playerLife: 40, aiLife: 40, activePlayer: 'player',
  stack: [], logHistory: [], ...over
});

// ---------- detectors ----------
describe('N5 land detectors', () => {
  it('shock land', () => {
    expect(isShockLand(land('Overgrown Tomb', { rulesText: "({T}: Add {B} or {G}.)\nAs Overgrown Tomb enters the battlefield, you may pay 2 life. If you don't, it enters the battlefield tapped." }))).toBe(true);
  });
  it('check land', () => {
    expect(isCheckLand(land('Woodland Cemetery', { rulesText: 'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.\n{T}: Add {B} or {G}.' }))).toBe(true);
  });
  it('reveal land', () => {
    expect(isRevealLand(land('Gilt-Leaf Palace', { rulesText: 'Gilt-Leaf Palace enters the battlefield tapped unless you reveal an Elf card from your hand.\n{T}: Add {B} or {G}.' }))).toBe(true);
  });
  it('karoo land', () => {
    expect(isKarooLand(land('Golgari Rot Farm', { rulesText: 'Golgari Rot Farm enters the battlefield tapped.\nWhen Golgari Rot Farm enters the battlefield, return a land you control to its owner\'s hand.\n{T}: Add {B}{G}.' }))).toBe(true);
  });
  it('scry / surveil lands', () => {
    expect(isScryLand(land('Temple of Malady', { rulesText: 'Temple of Malady enters the battlefield tapped.\nWhen Temple of Malady enters the battlefield, scry 1.\n{T}: Add {B} or {G}.' }))).toBe(true);
    expect(isSurveilLand(land('Underground Mortuary', { rulesText: 'Underground Mortuary enters the battlefield tapped.\nWhen Underground Mortuary enters the battlefield, surveil 1.\n{T}: Add {B} or {G}.' }))).toBe(true);
  });
  it('fetch lands + targets', () => {
    const wilds = land('Evolving Wilds', { rulesText: '{T}, Sacrifice Evolving Wilds: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.' });
    const catacombs = land('Verdant Catacombs', { rulesText: '{T}, Pay 1 life, Sacrifice Verdant Catacombs: Search your library for a Swamp or Forest card, put it onto the battlefield, then shuffle.' });
    expect(isFetchLand(wilds)).toBe(true);
    expect(isTrueFetch(wilds)).toBe(false);
    expect(isTrueFetch(catacombs)).toBe(true);
    expect(fetchTargets(wilds).basicOnly).toBe(true);
    expect(fetchTargets(catacombs).subtypes).toEqual(['forest', 'swamp']);
  });
  it('generic ETB-tapped', () => {
    expect(entersTappedAlways(land('Jungle Hollow', { rulesText: 'Jungle Hollow enters the battlefield tapped.\n{T}: Add {B} or {G}.' }))).toBe(true);
  });
});

// ---------- evaluation ----------
describe('N5 evaluateLandEntry', () => {
  it('check land: untapped when condition met, tapped otherwise', () => {
    const forest = land('Forest', { typeLine: 'Basic Land — Forest' });
    const cemetery = land('Woodland Cemetery', { rulesText: 'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.' });
    expect(evaluateLandEntry(baseState({ playerBattlefield: [forest] }), cemetery, 'player').tapped).toBe(false);
    expect(evaluateLandEntry(baseState({ playerBattlefield: [] }), cemetery, 'player').tapped).toBe(true);
  });

  it('reveal land: untapped when a matching card is in hand', () => {
    const palace = land('Gilt-Leaf Palace', { rulesText: 'Gilt-Leaf Palace enters the battlefield tapped unless you reveal an Elf card from your hand.' });
    const elf = { instanceId: 'e1', name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', rulesText: '' };
    expect(evaluateLandEntry(baseState({ playerHand: [elf] }), palace, 'player').tapped).toBe(false);
    expect(evaluateLandEntry(baseState({ playerHand: [] }), palace, 'player').tapped).toBe(true);
  });

  it('player shock land emits a shockChoice request', () => {
    const tomb = land('Overgrown Tomb', { rulesText: 'As Overgrown Tomb enters the battlefield, you may pay 2 life. If you don\'t, it enters the battlefield tapped.' });
    const r = evaluateLandEntry(baseState(), tomb, 'player');
    expect(r.request?.type).toBe('shockChoice');
    expect(r.tapped).toBe(true);
  });

  it('AI shock land pays 2 life when life > 10, else enters tapped', () => {
    const tomb = land('Overgrown Tomb', { rulesText: 'As Overgrown Tomb enters the battlefield, you may pay 2 life. If you don\'t, it enters the battlefield tapped.' });
    const rich = evaluateLandEntry(baseState({ aiLife: 20 }), tomb, 'ai');
    expect(rich.tapped).toBe(false);
    expect(rich.lifeDelta).toBe(-2);
    const poor = evaluateLandEntry(baseState({ aiLife: 8 }), tomb, 'ai');
    expect(poor.tapped).toBe(true);
    expect(poor.lifeDelta).toBe(0);
  });

  it('triggered land abilities do not run inside tapped-entry evaluation', () => {
    const karoo = land('Golgari Rot Farm', { rulesText: 'Golgari Rot Farm enters the battlefield tapped.\nWhen Golgari Rot Farm enters the battlefield, return a land you control to its owner\'s hand.' });
    expect(evaluateLandEntry(baseState(), karoo, 'player')).toEqual({tapped:true,log:'Golgari Rot Farm enters tapped.'});
    expect(evaluateLandEntry(baseState(), karoo, 'ai').aiBounce).toBeUndefined();

    const temple = land('Temple of Malady', { rulesText: 'This land enters tapped.\nWhen Temple of Malady enters the battlefield, scry 1.' });
    expect(evaluateLandEntry(baseState(), temple, 'player')).toMatchObject({tapped:true});
    expect(evaluateLandEntry(baseState(), temple, 'player').request).toBeUndefined();
    expect(evaluateLandEntry(baseState(), temple, 'ai').aiScry).toBeUndefined();
  });
});

// ---------- enterBattlefield integration ----------
describe('N5 enterBattlefield integration', () => {
  it('check land enters untapped when condition met (no request)', () => {
    const forest = land('Forest', { typeLine: 'Basic Land — Forest' });
    const cemetery = land('Woodland Cemetery', { rulesText: 'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.' });
    const s = baseState({ playerBattlefield: [forest] });
    const next = enterBattlefield(s, cemetery, 'player', {});
    const placed = next.playerBattlefield.find(c => c.name === 'Woodland Cemetery');
    expect(placed.tapped).toBe(false);
    expect(next.pendingLandRequests || []).toHaveLength(0);
  });

  it('player shock land enters tapped and queues a shockChoice request', () => {
    const tomb = land('Overgrown Tomb', { rulesText: 'As Overgrown Tomb enters the battlefield, you may pay 2 life. If you don\'t, it enters the battlefield tapped.' });
    const next = enterBattlefield(baseState(), tomb, 'player', {});
    const placed = next.playerBattlefield.find(c => c.name === 'Overgrown Tomb');
    expect(placed.tapped).toBe(true);
    expect(next.pendingLandRequests[0]?.type).toBe('shockChoice');
  });

  it('AI shock land auto-pays and enters untapped', () => {
    const tomb = land('Overgrown Tomb', { rulesText: 'As Overgrown Tomb enters the battlefield, you may pay 2 life. If you don\'t, it enters the battlefield tapped.' });
    const s = baseState({ aiLife: 30 });
    const next = enterBattlefield(s, tomb, 'ai', {});
    expect(next.aiBattlefield.find(c => c.name === 'Overgrown Tomb').tapped).toBe(false);
    expect(next.aiLife).toBe(28);
    expect(next.pendingLandRequests || []).toHaveLength(0);
  });

  it('search spells forcing tapped:true bypass land-entry behavior', () => {
    const cemetery = land('Woodland Cemetery', { rulesText: 'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.' });
    const next = enterBattlefield(baseState(), cemetery, 'player', {}, { tapped: true });
    expect(next.playerBattlefield[0].tapped).toBe(true);
    expect(next.pendingLandRequests || []).toHaveLength(0);
  });
});

// ---------- resolveLandChoice ----------
describe('N5 resolveLandChoice', () => {
  it('shockChoice pay: -2 life and untap the land', () => {
    const tomb = land('Overgrown Tomb', {});
    tomb.tapped = true;
    const request = { type: 'shockChoice', cardName: 'Overgrown Tomb', instanceId: tomb.instanceId };
    const s = baseState({ playerBattlefield: [tomb], pendingLandRequests: [request] });
    const next = resolveLandChoice(s, request, 'pay');
    expect(next.playerLife).toBe(38);
    expect(next.playerBattlefield[0].tapped).toBe(false);
    expect(next.pendingLandRequests).toHaveLength(0);
  });

  it('karooBounce: returns the chosen land to hand', () => {
    const karoo = land('Golgari Rot Farm', {});
    const other = land('Forest', { typeLine: 'Basic Land — Forest' });
    const request = { type: 'karooBounce', cardName: 'Golgari Rot Farm', instanceId: karoo.instanceId };
    const s = baseState({ playerBattlefield: [karoo, other], pendingLandRequests: [request] });
    const next = resolveLandChoice(s, request, other.instanceId);
    expect(next.playerBattlefield.map(c => c.name)).toEqual(['Golgari Rot Farm']);
    expect(next.playerHand.map(c => c.name)).toEqual(['Forest']);
    expect(next.pendingLandRequests).toHaveLength(0);
  });

  it('scrySurveil bottom: moves top card to library bottom', () => {
    const top = { instanceId: 't1', name: 'Spell', typeLine: 'Sorcery', rulesText: '' };
    const below = { instanceId: 't2', name: 'Land2', typeLine: 'Land', rulesText: '' };
    const request = { type: 'scrySurveil', mode: 'scry', cardName: 'Temple', instanceId: 'x' };
    const s = baseState({ playerLibrary: [top, below], pendingLandRequests: [request] });
    const next = resolveLandChoice(s, request, 'bottom');
    expect(next.playerLibrary.map(c => c.name)).toEqual(['Land2', 'Spell']);
    expect(next.pendingLandRequests).toHaveLength(0);
  });

  it('surveil graveyard: bins the top card', () => {
    const top = { instanceId: 't1', name: 'Spell', typeLine: 'Sorcery', rulesText: '' };
    const request = { type: 'scrySurveil', mode: 'surveil', cardName: 'Mortuary', instanceId: 'x' };
    const s = baseState({ playerLibrary: [top], pendingLandRequests: [request] });
    const next = resolveLandChoice(s, request, 'graveyard');
    expect(next.playerLibrary).toHaveLength(0);
    expect(next.playerGraveyard.map(c => c.name)).toEqual(['Spell']);
  });
});

// ---------- fetch ability ----------
describe('N5 fetch-land ability', () => {
  const wilds = land('Evolving Wilds', { rulesText: '{T}, Sacrifice Evolving Wilds: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.' });

  const abilityItem = (source, controller) => ({
    instanceId: `ability_${source.instanceId}`,
    card: {
      name: `${source.name} Ability`, typeLine: 'Activated Ability',
      isAbility: true, originalCard: source, instanceId: `${source.instanceId}_ability`
    },
    controller, targetCardId: null, countered: false, isAbility: true
  });

  it('the fetch ability matches the fetch-land entry', () => {
    expect(matchEffect(abilityItem(wilds, 'player').card)?.id).toBe('fetch-land');
  });

  it('player fetch yields a fetchSearch request (tapped, basic-only)', () => {
    const item = abilityItem(wilds, 'player');
    const s = baseState({ stack: [item] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.handled).toBe(true);
    expect(r.state).toBeUndefined();
    expect(r.requests?.[0]?.type).toBe('fetchSearch');
    expect(r.requests?.[0]?.basicOnly).toBe(true);
    expect(r.requests?.[0]?.lifeCost).toBe(0);
  });

  it('AI fetch puts a matching basic onto the battlefield tapped and shuffles', () => {
    const item = abilityItem(wilds, 'ai');
    const forest = { instanceId: 'f1', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '' };
    const spell = { instanceId: 's1', name: 'Spell', typeLine: 'Sorcery', rulesText: '' };
    const s = baseState({ stack: [item], aiLibrary: [forest, spell] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.handled).toBe(true);
    expect(r.state.aiBattlefield.map(c => c.name)).toEqual(['Forest']);
    expect(r.state.aiBattlefield[0].tapped).toBe(true);
    expect(r.state.stack).toHaveLength(0);
  });

  // CR 602.2b — the life is a cost, paid as the ability was activated.
  it('true fetch: the AI pays no life again as it resolves, and the land enters untapped', () => {
    const catacombs = land('Verdant Catacombs', { rulesText: '{T}, Pay 1 life, Sacrifice Verdant Catacombs: Search your library for a Swamp or Forest card, put it onto the battlefield, then shuffle.' });
    const item = abilityItem(catacombs, 'ai');
    const swamp = { instanceId: 'sw1', name: 'Swamp', typeLine: 'Basic Land — Swamp', rulesText: '' };
    const s = baseState({ stack: [item], aiLibrary: [swamp], aiLife: 30 });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.aiLife).toBe(30);
    expect(r.state.aiBattlefield[0].tapped).toBe(false);
  });
});
