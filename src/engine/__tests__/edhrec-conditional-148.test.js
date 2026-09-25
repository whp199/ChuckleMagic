// EDHREC cluster 148 — statics that hold "as long as" something is true: a
// self static or an anthem behind a condition, asked each time the statics
// map is built. Every oracle string is real Scryfall text.
import { describe, it, expect, vi, afterEach } from 'vitest';
import fixture from './fixtures/edhrec-conditional-148.json';
import { fourSeatState, twoSeatState } from './deckd.fixture';
import { computeStatics, effectiveStats, staticClauseServed } from '../statics';
import { hasKeywordWithStatics, grantedKeywordsNow } from '../../services/rules';
import { staticConditionOf, selfStaticOf } from '../staticConditions';
import { cardTypeLinesOf } from '../cardTypes';
import { declareAttackers } from '../attackers';
// The model's prompt reads the same map (review): gemini is loaded after a
// storage stub, as the prompt tests do.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k), clear: () => store.clear(), get length() { return store.size; }, key: (i) => [...store.keys()][i]
};
const { queryGeminiAi } = await import('../../services/gemini');
const { setAiConfig } = await import('../../services/aiConfig');
afterEach(() => { vi.unstubAllGlobals(); });

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const cards = (side, ...list) => list.map(n => card(n, side));
const token = (subtype, extra = {}) => ({ instanceId: `ai2_${subtype}_${++seq}`, name: `${subtype} Token`, typeLine: `Token Creature — ${subtype}`, isToken: true,
  power: '1', toughness: '1', owner: 'ai2', keywords: [], counters: {}, rulesText: '', enteredAt: seq, ...extra });
const pt = (s, c) => { const st = effectiveStats(s, c); return `${st.power}/${st.toughness}`; };
const kw = (s, c, k) => hasKeywordWithStatics(c, k, computeStatics(s));
const lines = name => fixture.cards.find(c => c.name === name).rulesText.split('\n');

describe('148: the conditions are read', () => {
  it('reads the leading and trailing forms, the condition and the sentence behind it', () => {
    expect(staticConditionOf('This creature has haste as long as an opponent has 10 or less life.'))
      .toEqual({ sentence: 'This creature has haste', condition: { kind: 'opponentLifeAtMost', n: 10 } });
    expect(staticConditionOf('As long as you have 30 or more life, this creature gets +5/+5 and has flying.'))
      .toEqual({ sentence: 'this creature gets +5/+5 and has flying', condition: { kind: 'lifeAtLeast', n: 30 } });
    expect(staticConditionOf('Creatures you control also get +1/+0 and have trample as long as you control six or more creatures.'))
      .toEqual({ sentence: 'Creatures you control get +1/+0 and have trample', condition: { kind: 'controlCount', min: 6, type: 'creature' } });
    expect(staticConditionOf('This creature has hexproof as long as it\'s untapped. (It can\'t be the target of spells or abilities your opponents control.)'))
      .toMatchObject({ condition: { kind: 'selfUntapped' } });
    expect(staticConditionOf('This creature has flying as long as it\'s attacking.')).toBeNull();
    expect(selfStaticOf('this creature gets +2/+2, has flying, and attacks each combat if able', { name: 'X' }))
      .toEqual({ power: 2, toughness: 2, keywordText: 'flying', mustAttack: true });
    expect(selfStaticOf('Syr Ginger has trample, hexproof, and haste', { name: 'Syr Ginger, the Meal Ender' }))
      .toEqual({ power: 0, toughness: 0, keywordText: 'trample, hexproof, and haste', mustAttack: false });
  });
  it('credits every conditional line the map applies, and no other', () => {
    const served = [
      ['Bloodghast', 1], ['Serra Ascendant', 1], ['Tendershoot Dryad', 2], ['Dragon\'s Rage Channeler', 1], ['Thunderfoot Baloth', 1],
      ['Righteous Valkyrie', 2], ['Elvish Reclaimer', 0], ['Angel of Vitality', 2], ['Paradise Druid', 0], ['Illustrious Wanderglyph', 1],
      ['Jetmir, Nexus of Revels', 1], ['Jetmir, Nexus of Revels', 2], ['Primordial Hydra', 2], ['Shimmer Dragon', 1], ['Fecund Greenshell', 1],
      ['Syr Ginger, the Meal Ender', 0]];
    for (const [name, i] of served) expect(staticClauseServed(card(name), lines(name)[i]), `${name} #${i}`).toBe(true);
    expect(staticClauseServed(card('Bloodghast'), 'This creature has flying as long as it\'s attacking.')).toBe(false);
    // A quoted ability granted under the condition is not a keyword: not credited, not applied.
    const kraken = card('Stormsurge Kraken');
    const line = lines('Stormsurge Kraken').find(l => /as long as/i.test(l));
    expect(staticClauseServed(kraken, line)).toBe(false);
    const led = fourSeatState({ ai2Battlefield: [kraken, card('Llanowar Elves', 'ai2', { isCommander: true })] });
    expect(pt(led, kraken)).toBe(`${kraken.power}/${kraken.toughness}`);
  });
});

describe('148: the statics hold while their conditions do', () => {
  it('Bloodghast has haste while an opponent is at 10 or less', () => {
    const g = card('Bloodghast');
    expect(kw(fourSeatState({ ai2Battlefield: [g] }), g, 'haste')).toBe(false);
    expect(kw(fourSeatState({ ai2Battlefield: [g], ai3Life: 10 }), g, 'haste')).toBe(true);
  });
  it('Serra Ascendant at 30 life, Angel of Vitality at 25', () => {
    const serra = card('Serra Ascendant'), angel = card('Angel of Vitality');
    const low = fourSeatState({ ai2Battlefield: [serra, angel], ai2Life: 24 });
    expect([pt(low, serra), kw(low, serra, 'flying'), pt(low, angel)]).toEqual(['1/1', false, '2/2']);
    const high = fourSeatState({ ai2Battlefield: [serra, angel], ai2Life: 30 });
    expect([pt(high, serra), kw(high, serra, 'flying'), pt(high, angel)]).toEqual(['6/6', true, '4/4']);
  });
  it('the city\'s blessing: Tendershoot Dryad\'s Saprolings and Illustrious Wanderglyph\'s other artifact creatures', () => {
    const dryad = card('Tendershoot Dryad'), glyph = card('Illustrious Wanderglyph'), sap = token('Saproling'), thopter = card('Ornithopter');
    const without = fourSeatState({ ai2Battlefield: [dryad, glyph, sap, thopter] });
    expect([pt(without, sap), pt(without, thopter), pt(without, glyph)]).toEqual(['1/1', '0/2', '2/2']);
    const blessed = { ...without, cityBlessing: { ai2: true } };
    expect([pt(blessed, sap), pt(blessed, thopter), pt(blessed, glyph)]).toEqual(['3/3', '2/4', '2/2']);
  });
  it('Dragon\'s Rage Channeler with delirium: +2/+2, flying, and it must attack', () => {
    const drc = card('Dragon\'s Rage Channeler');
    const three = fourSeatState({ ai2Battlefield: [drc], ai2Graveyard: cards('ai2', 'Forest', 'Opt', 'Grizzly Bears') });
    expect([pt(three, drc), kw(three, drc, 'flying'), !!computeStatics(three).get(drc.instanceId)?.mustAttack]).toEqual(['1/1', false, false]);
    const four = fourSeatState({ ai2Battlefield: [drc], ai2Graveyard: cards('ai2', 'Forest', 'Opt', 'Grizzly Bears', 'Sol Ring') });
    expect([pt(four, drc), kw(four, drc, 'flying'), !!computeStatics(four).get(drc.instanceId)?.mustAttack]).toEqual(['3/3', true, true]);
  });
  it('Thunderfoot Baloth while its controller controls its commander: itself and the others', () => {
    const baloth = card('Thunderfoot Baloth'), bear = card('Grizzly Bears'), commander = card('Llanowar Elves', 'ai2', { isCommander: true });
    const without = fourSeatState({ ai2Battlefield: [baloth, bear] });
    expect([pt(without, baloth), pt(without, bear), kw(without, bear, 'trample')]).toEqual(['5/5', '2/2', false]);
    const led = fourSeatState({ ai2Battlefield: [baloth, bear, commander] });
    expect([pt(led, baloth), pt(led, bear), kw(led, bear, 'trample'), pt(led, commander)]).toEqual(['7/7', '4/4', true, '3/3']);
  });
  it('Righteous Valkyrie at 7 over the starting life; Fecund Greenshell with ten lands', () => {
    const valk = card('Righteous Valkyrie'), bear = card('Grizzly Bears');
    const base = fourSeatState({ ai2Battlefield: [valk, bear], ai2Life: 46 });
    const start = { ...base, startingLife: { player: 40, ai: 40, ai2: 40, ai3: 40 } };
    expect(pt(start, bear)).toBe('2/2');
    expect(pt({ ...start, ai2Life: 47 }, bear)).toBe('4/4');
    const shell = card('Fecund Greenshell');
    const nine = fourSeatState({ ai2Battlefield: [shell, bear, ...cards('ai2', ...Array(9).fill('Forest'))] });
    expect(pt(nine, bear)).toBe('2/2');
    const ten = fourSeatState({ ai2Battlefield: [shell, bear, ...cards('ai2', ...Array(10).fill('Forest'))] });
    expect([pt(ten, bear), pt(ten, shell)]).toEqual(['4/4', '6/8']);
  });
  it('Elvish Reclaimer with three lands in the graveyard; Paradise Druid while untapped', () => {
    const rec = card('Elvish Reclaimer');
    expect(pt(fourSeatState({ ai2Battlefield: [rec], ai2Graveyard: cards('ai2', 'Forest', 'Forest') }), rec)).toBe('1/2');
    expect(pt(fourSeatState({ ai2Battlefield: [rec], ai2Graveyard: cards('ai2', 'Forest', 'Forest', 'Island') }), rec)).toBe('3/4');
    const druid = card('Paradise Druid');
    expect(kw(fourSeatState({ ai2Battlefield: [druid] }), druid, 'hexproof')).toBe(true);
    const tapped = { ...druid, tapped: true };
    expect(kw(fourSeatState({ ai2Battlefield: [tapped] }), tapped, 'hexproof')).toBe(false);
  });
  it('Jetmir at six and nine creatures; Primordial Hydra at ten counters; Shimmer Dragon at four artifacts; Syr Ginger facing a planeswalker', () => {
    const jetmir = card('Jetmir, Nexus of Revels');
    const six = fourSeatState({ ai2Battlefield: [jetmir, ...cards('ai2', ...Array(5).fill('Grizzly Bears'))] });
    expect([pt(six, jetmir), kw(six, jetmir, 'trample'), kw(six, jetmir, 'double strike')]).toEqual(['7/4', true, false]);
    const nine = fourSeatState({ ai2Battlefield: [jetmir, ...cards('ai2', ...Array(8).fill('Grizzly Bears'))] });
    expect([pt(nine, jetmir), kw(nine, jetmir, 'double strike')]).toEqual(['8/4', true]);
    const hydra = card('Primordial Hydra', 'ai2', { counters: { '+1/+1': 9 } });
    expect(kw(fourSeatState({ ai2Battlefield: [hydra] }), hydra, 'trample')).toBe(false);
    const big = { ...hydra, counters: { '+1/+1': 10 } };
    expect(kw(fourSeatState({ ai2Battlefield: [big] }), big, 'trample')).toBe(true);
    const dragon = card('Shimmer Dragon');
    expect(kw(fourSeatState({ ai2Battlefield: [dragon, ...cards('ai2', 'Sol Ring', 'Sol Ring', 'Sol Ring')] }), dragon, 'hexproof')).toBe(false);
    expect(kw(fourSeatState({ ai2Battlefield: [dragon, ...cards('ai2', 'Sol Ring', 'Sol Ring', 'Sol Ring', 'Ornithopter')] }), dragon, 'hexproof')).toBe(true);
    const ginger = card('Syr Ginger, the Meal Ender');
    expect(kw(fourSeatState({ ai2Battlefield: [ginger] }), ginger, 'haste')).toBe(false);
    const faced = fourSeatState({ ai2Battlefield: [ginger], ai3Battlefield: [card('Chandra, Torch of Defiance', 'ai3')] });
    expect(['trample', 'hexproof', 'haste'].map(k => kw(faced, ginger, k))).toEqual([true, true, true]);
  });
});

describe('148 review: what the readers refuse', () => {
  it('a self static with a condition of its own is not one: "unless", "if it devoured"', () => {
    for (const name of ['Tromokratis', 'Tadeas, Juniper Ascendant', 'Hellkite Hatchling']) {
      const c = card(name, 'ai2', { attacking: true });
      const line = lines(name).find(l => /\bunless it's attacking\b|\bif it devoured\b/i.test(l));
      expect(staticClauseServed(c, line), name).toBe(false);
      const s = fourSeatState({ ai2Battlefield: [c] });
      expect(['hexproof', 'flying', 'trample'].map(k => kw(s, c, k)), name).toEqual([false, false, false]);
    }
    expect(selfStaticOf('Tromokratis has hexproof unless it\'s attacking or blocking', { name: 'Tromokratis' })).toBeNull();
    expect(selfStaticOf('this creature attacks each combat if able', { name: 'X' })).toMatchObject({ mustAttack: true });
  });
  it('"has …" is keywords and nothing else: Slippery Scoundrel\'s "and can\'t be blocked" refuses the sentence', () => {
    const rogue = card('Slippery Scoundrel');
    const line = lines('Slippery Scoundrel').find(l => /as long as/i.test(l));
    expect(staticClauseServed(rogue, line)).toBe(false);
    const blessed = { ...fourSeatState({ ai2Battlefield: [rogue] }), cityBlessing: { ai2: true } };
    expect(kw(blessed, rogue, 'hexproof')).toBe(false);
  });
  it('an Aura\'s "enchanted creature … as long as it\'s untapped" is left to the attach path (Spectral Cloak)', () => {
    const cloak = card('Spectral Cloak');
    const line = lines('Spectral Cloak').find(l => /as long as/i.test(l));
    expect(staticClauseServed(cloak, line)).toBe(false);
  });
  it('a split card in the graveyard is both halves\' types (CR 709.4): Commit // Memory gives delirium', () => {
    const memory = card('Commit // Memory', 'ai2');
    expect(cardTypeLinesOf(memory)).toEqual(['Instant', 'Sorcery']);
    expect(cardTypeLinesOf({ typeLine: 'Creature — Giant', layout: 'adventure', cardFaces: [{ typeLine: 'Creature — Giant' }, { typeLine: 'Instant — Adventure' }] }))
      .toEqual(['Creature — Giant']);
    const drc = card('Dragon\'s Rage Channeler');
    const s = fourSeatState({ ai2Battlefield: [drc], ai2Graveyard: [...cards('ai2', 'Forest', 'Grizzly Bears'), memory] });
    expect([pt(s, drc), kw(s, drc, 'flying')]).toEqual(['3/3', true]);
  });
});

describe('148 review: the requirement obeys the rules around it', () => {
  const delirious = (side) => cards(side, 'Forest', 'Opt', 'Grizzly Bears', 'Sol Ring');
  it('a forced attacker never pays an attack tax: Propaganda keeps it home, an untaxed seat is attacked instead', () => {
    const drc = card('Dragon\'s Rage Channeler', 'player');
    const forests = cards('player', 'Forest', 'Forest');
    const at = { activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers', turnNumber: 3,
      playerBattlefield: [drc, ...forests], playerGraveyard: delirious('player'), aiBattlefield: [card('Propaganda', 'ai')] };
    const two = declareAttackers(twoSeatState(at), 'player', []);
    expect(two.declared).toEqual([]);
    expect(two.state.playerBattlefield.filter(c => c.tapped)).toEqual([]);
    expect(two.state.logHistory.join('\n')).not.toMatch(/Attack tax/);
    const four = declareAttackers(fourSeatState(at), 'player', []);
    expect(four.declared.map(c => c.name)).toEqual(['Dragon\'s Rage Channeler']);
    expect(four.state.playerBattlefield.find(c => c.instanceId === drc.instanceId).attackingPlayer).not.toBe('ai');
    expect(four.state.playerBattlefield.filter(c => c.tapped).map(c => c.name)).toEqual(['Dragon\'s Rage Channeler']);
  });
  it('the log says why a conditionally forced creature attacked, at two seats too', () => {
    const drc = card('Dragon\'s Rage Channeler', 'player');
    const s = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers', turnNumber: 3,
      playerBattlefield: [drc], playerGraveyard: delirious('player') });
    const r = declareAttackers(s, 'player', []);
    expect(r.declared.map(c => c.name)).toEqual(['Dragon\'s Rage Channeler']);
    expect(r.state.logHistory).toContain('Combat: "Dragon\'s Rage Channeler" attacks each combat if able.');
  });
  it('the preview and the model are told what a static gives a creature now, and the attack it must make', async () => {
    const serra = card('Serra Ascendant', 'ai'), drc = card('Dragon\'s Rage Channeler', 'ai');
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiLife: 30,
      aiBattlefield: [serra, drc], aiGraveyard: delirious('ai') });
    const statics = computeStatics(s);
    expect([grantedKeywordsNow(serra, statics), grantedKeywordsNow(drc, statics)]).toEqual([['flying'], ['flying']]);
    expect(grantedKeywordsNow(serra, computeStatics({ ...s, aiLife: 29 }))).toEqual([]);
    setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'm', baseUrl: 'https://example.invalid/api/v1' });
    const reply = JSON.stringify({ thoughtProcess: 'short', dialogue: 'hi', actions: [{ type: 'PASS_PHASE' }] });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: reply } }] }), text: async () => '' });
    vi.stubGlobal('fetch', fetchMock);
    await queryGeminiAi('k', s, 'default', { seat: 'ai' });
    const prompt = JSON.parse(fetchMock.mock.calls[0][1].body).messages[1].content;
    expect(prompt).toMatch(/"Serra Ascendant"[^\n]*\(currently 6\/6\)[^\n]*\| Has now: flying/);
    expect(prompt).toMatch(/"Dragon's Rage Channeler"[^\n]*\| Has now: flying \| MUST ATTACK each combat if able/);
  });
});
