import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-emblems-234.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, quotedEmblemServed } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { quotedEmblemText } from '../quotedEmblem';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_em_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const emblemLine = name => card(name, 'ai').rulesText.split('\n').find(l => /emblem/i.test(l));
const quoteOf = name => quotedEmblemText(emblemLine(name).replace(/^[+−-]?\d+:\s*/, ''));
// The walker's own ultimate, activated at sorcery speed: the emblem lands on its controller.
const ult = (s, who, name) => {
  const walker = card(name, who, { counters: { loyalty: 10 } });
  const ability = compileAbilities(walker).find(a => a.kind === 'loyalty' && a.effects?.some(e => e.kind === 'quotedEmblem'));
  const ready = { ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'Battlefield']: [...(s[who + 'Battlefield'] || []), walker] };
  return drain(act(ready, who, { type: 'ACTIVATE_ABILITY', cardId: walker.instanceId, abilityId: ability.id }));
};

describe('emblem triggers', () => {
  // EDHREC cluster 543 — "becomes tapped" is served now, by the tapped collector (Tezzeret, Betrayer of Flesh).
  it('serves the delivered trigger shapes, and "becomes tapped" through the tapped collector', () => {
    for (const name of ['Kiora, the Crashing Wave', 'Nissa, Vital Force', 'Kaito, Cunning Infiltrator', 'Sorin, Solemn Visitor', 'Tyvar Kell',
      'Professor Dellian Fel', 'Basri Ket', 'Teferi, Hero of Dominaria', 'Koth, Fire of Resistance']) expect([name, quotedEmblemServed(quoteOf(name))]).toEqual([name, true]);
    expect(quotedEmblemServed(quoteOf('Tezzeret, Betrayer of Flesh'))).toBe(true);
  });

  it.each(SEATS)('%s: Kiora, the Crashing Wave\'s emblem makes a 9/9 Kraken at its controller\'s end step', who => {
    const s = ult(fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), who, 'Kiora, the Crashing Wave');
    expect(s.emblems).toEqual([expect.objectContaining({ kind: 'quoted', controller: who })]);
    const end = drain(emitEvent({ ...s, currentPhase: 'end' }, { type: 'endStep', controller: who }, {}).state);
    expect(end[who + 'Battlefield'].filter(c => /Kraken/.test(c.name))).toHaveLength(1);
    const theirs = drain(emitEvent({ ...s, activePlayer: other(who), currentPhase: 'end' }, { type: 'endStep', controller: other(who) }, {}).state);
    expect(theirs[who + 'Battlefield'].some(c => /Kraken/.test(c.name))).toBe(false);
  });

  it.each(SEATS)('%s: Nissa, Vital Force\'s emblem draws a card as a land enters under its controller', who => {
    const s = ult(fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), who, 'Nissa, Vital Force');
    const forest = card('Forest', who);
    const ready = { ...s, [who + 'Hand']: [forest], [who + 'Library']: [card('Island', who), card('Island', who)], landsPlayedThisTurn: 0 };
    const played = drain(act(ready, who, { type: 'PLAY_LAND', cardId: forest.instanceId }));
    expect(played[who + 'Hand']).toHaveLength(1);
  });

  it('Kaito\'s emblem makes its controller a Ninja whenever any player casts a spell', () => {
    const s = ult(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), 'ai', 'Kaito, Cunning Infiltrator');
    const bolt = card('Lightning Bolt', 'ai3');
    const theirTurn = { ...s, activePlayer: 'ai3', priorityPlayer: 'ai3', ai3Hand: [bolt], ai3ManaPool: pool({ R: 1 }) };
    const cast = drain(act(theirTurn, 'ai3', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: 'ai2' }));
    expect(cast.aiBattlefield.filter(c => /Ninja/.test(c.name))).toHaveLength(1);
  });

  it('Sorin, Solemn Visitor\'s emblem: each opponent sacrifices a creature at their upkeep, not its controller', () => {
    const s = ult(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), 'ai', 'Sorin, Solemn Visitor');
    const withBears = { ...s, ai2Battlefield: [card('Grizzly Bears', 'ai2')], aiBattlefield: [...s.aiBattlefield, card('Grizzly Bears', 'ai')] };
    const upkeep = drain(emitEvent({ ...withBears, activePlayer: 'ai2', currentPhase: 'upkeep' }, { type: 'upkeep', controller: 'ai2' }, {}).state);
    expect(upkeep.ai2Battlefield.some(c => c.name === 'Grizzly Bears')).toBe(false);
    const own = drain(emitEvent({ ...withBears, currentPhase: 'upkeep' }, { type: 'upkeep', controller: 'ai' }, {}).state);
    expect(own.aiBattlefield.some(c => c.name === 'Grizzly Bears')).toBe(true);
  });

  it('Tyvar Kell\'s emblem: an Elf spell draws two, and the Elf has haste', () => {
    const s = ult(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' }), 'ai2', 'Tyvar Kell');
    const elves = card('Llanowar Elves', 'ai2', { summoningSickness: true });
    const ready = { ...s, ai2Hand: [elves], ai2ManaPool: pool({ G: 1 }), ai2Library: [card('Forest', 'ai2'), card('Forest', 'ai2'), card('Forest', 'ai2')] };
    const cast = drain(act(ready, 'ai2', { type: 'CAST_SPELL', cardId: elves.instanceId }));
    expect(cast.ai2Hand).toHaveLength(2);
    const onField = cast.ai2Battlefield.find(c => c.name === 'Llanowar Elves');
    expect(hasKeywordWithStatics(onField, 'haste', computeStatics(cast))).toBe(true);
  });

  it('Professor Dellian Fel\'s emblem: gaining life makes a target opponent lose that much', () => {
    const s = ult(fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' }), 'ai3', 'Professor Dellian Fel');
    const before = Object.fromEntries(SEATS.map(p => [p, s[p + 'Life']]));
    const gained = drain(applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: 3 }], 'ai3'));
    const lost = SEATS.filter(p => p !== 'ai3' && gained[p + 'Life'] === before[p] - 3);
    expect(gained.ai3Life).toBe(before.ai3 + 3);
    expect(lost).toHaveLength(1);
  });

  it('Koth, Fire of Resistance\'s emblem deals 4 damage when a Mountain enters under its controller', () => {
    const s = ult(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player', 'Koth, Fire of Resistance');
    const mountain = card('Mountain', 'player');
    const ready = { ...s, playerHand: [mountain], landsPlayedThisTurn: 0, aiBattlefield: [card('Grizzly Bears', 'ai')] };
    const played = drain(act(ready, 'player', { type: 'PLAY_LAND', cardId: mountain.instanceId }));
    const hit = played.logHistory.slice(ready.logHistory.length).filter(l => /Emblem" deals 4 damage/.test(l));
    expect(hit).toHaveLength(1);
  });

  it('each step and enter shape fires for the seats it names, and only those', () => {
    const quoted = text => ({ id: 'emblem_probe', controller: 'ai', kind: 'quoted', name: 'Probe Emblem', text, enteredAt: 1 });
    const pacifism = { instanceId: 'ai_pacifism', owner: 'ai', name: 'Pacifism', typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature', manaCost: '{1}{W}', cmc: 2, enteredAt: 2 };
    const fires = (text, event) => {
      const s = { ...fourSeatState({ activePlayer: event.controller, priorityPlayer: event.controller, currentPhase: 'main1' }), emblems: [quoted(text)] };
      const stacked = emitEvent(s, event, {}).state;
      return stacked.stack.length ? drain(stacked).aiLife - s.aiLife : 0;
    };
    expect(fires('Whenever an enchantment you control enters, you gain 2 life.', { type: 'etb', controller: 'ai', subject: pacifism })).toBe(2);
    expect(fires('At the beginning of your upkeep, you gain 2 life.', { type: 'upkeep', controller: 'ai' })).toBe(2);
    expect(fires('At the beginning of your upkeep, you gain 2 life.', { type: 'upkeep', controller: 'ai2' })).toBe(0);
    expect(fires('At the beginning of each upkeep, you gain 2 life.', { type: 'upkeep', controller: 'ai3' })).toBe(2);
    expect(fires('At the beginning of your draw step, you gain 2 life.', { type: 'drawStep', controller: 'ai' })).toBe(2);
    expect(fires("At the beginning of each opponent's end step, you gain 2 life.", { type: 'endStep', controller: 'ai2' })).toBe(2);
    expect(fires("At the beginning of each opponent's end step, you gain 2 life.", { type: 'endStep', controller: 'ai' })).toBe(0);
  });

  it('the practice AI takes an emblem ultimate as soon as the loyalty allows', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const kiora = card('Kiora, the Crashing Wave', 'ai', { counters: { loyalty: 5 } });
    s.aiBattlefield = [kiora];
    const ultimate = compileAbilities(kiora).find(a => a.effects?.some(e => e.kind === 'quotedEmblem'));
    expect(generateDummyActions(s).actions).toContainEqual(expect.objectContaining({ type: 'ACTIVATE_ABILITY', cardId: kiora.instanceId, abilityId: ultimate.id }));
  });
});
