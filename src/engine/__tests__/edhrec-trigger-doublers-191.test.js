import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-trigger-doublers-191.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { emitEvent } from '../events';
import { extraTriggerTimes, hasReplacementEffect } from '../replacements';
import { scopedTriggerDoublerOf } from '../triggerDoublerShape';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_doubler_${++seq}`, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const board = (side, names) => fourSeatState({ activePlayer: side, priorityPlayer: side,
  [side + 'Battlefield']: names.map(n => card(n, side)),
  [side + 'Library']: Array.from({ length: 15 }, () => card('Mountain', side)) });
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const settle = s => { for (let i = 0; s.stack.length && i < 20; i++) s = resolve(s); expect(s.stack).toEqual([]); return s; };
const emit = (s, type, subject, controller = subject.owner) => emitEvent(s, { type, controller, subject }).state;
const ownTriggers = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const cast = (s, spell) => emit({ ...s, stack: [...s.stack, { instanceId: 'spell_' + spell.instanceId, controller: spell.owner, card: spell }] }, 'cast', spell);

describe('legendary creature trigger instances', () => {
  it.each(SEATS)('%s stacks and resolves two independent Aesi triggers', async side => {
    let s = board(side, ['Annie Joins Up', 'Aesi, Tyrant of Gyre Strait', 'Mountain']);
    s = emit(s, 'landfall', s[side + 'Battlefield'][2]);
    expect(ownTriggers(s, 'Aesi, Tyrant of Gyre Strait')).toHaveLength(2);
    expect(s[side + 'Hand']).toEqual([]);
    for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s);
    const saved = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(saved.warnings).toEqual([]);
    s = settle(saved.state); expect(s[side + 'Hand']).toHaveLength(2);
  });
  it('legendary is derived, multiple doublers add instances, and losing the source affects only later events', () => {
    let s = board('ai2', ['Annie Joins Up', 'Soul Warden', 'Grizzly Bears']);
    const [annie, warden, bears] = s.ai2Battlefield;
    expect(ownTriggers(emit(s, 'etb', bears), 'Soul Warden')).toHaveLength(1);
    s = { ...s, ai2Battlefield: [annie, { ...warden, permanentAddedTypes: ['Legendary'] }, bears,
      card('Roaming Throne', 'ai2', { chosenType: 'Human' })] };
    let pending = emit(s, 'etb', bears); expect(ownTriggers(pending, 'Soul Warden')).toHaveLength(3);
    pending = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: annie.instanceId, to: 'graveyard' }], 'ai2');
    expect(settle(pending).ai2Life).toBe(43);
    expect(settle(emit({ ...s, ai2Battlefield: s.ai2Battlefield.map(c => c === annie ? { ...c, phasedOut: true } : c) }, 'etb', bears)).ai2Life).toBe(42);
  });
  it('does not double legendary creature spells or opposing creatures, and ability loss turns the source off', () => {
    let s = board('ai2', ['Annie Joins Up', 'Aesi, Tyrant of Gyre Strait', 'Mountain']);
    const spell = card('Kozilek, the Great Distortion');
    expect(ownTriggers(cast(s, spell), spell.name)).toHaveLength(1);
    s = { ...s, ai3Battlefield: [card('Aesi, Tyrant of Gyre Strait', 'ai3'), card('Mountain', 'ai3')], ai3Library: [card('Plains', 'ai3')] };
    expect(ownTriggers(emit(s, 'landfall', s.ai3Battlefield[1]), 'Aesi, Tyrant of Gyre Strait')).toHaveLength(1);
    expect(settle(emit(s, 'landfall', s.ai3Battlefield[1])).ai3Hand).toHaveLength(1);
    s = { ...s, ai2Battlefield: [...s.ai2Battlefield, card('Song of the Dryads', 'ai2', { attachedTo: s.ai2Battlefield[0].instanceId })] };
    expect(settle(emit(s, 'landfall', s.ai2Battlefield[2])).ai2Hand).toHaveLength(1);
  });
});

describe('Echoes of Eternity source and zone scopes', () => {
  it('doubles a colorless spell\'s cast trigger, but not its own permanent trigger', () => {
    const s = board('ai2', ['Echoes of Eternity']), spell = card('Kozilek, the Great Distortion');
    const done = cast(s, spell);
    expect(ownTriggers(done, spell.name)).toHaveLength(2);
    expect(ownTriggers(done, 'Echoes of Eternity')).toHaveLength(1);
    expect(new Set(done.stack.map(i => i.instanceId)).size).toBe(done.stack.length);
  });
  it('two Echoes each get two triggers, and separate cast triggers can be countered', () => {
    const s = board('ai2', ['Echoes of Eternity', 'Echoes of Eternity']), spell = card('Kozilek, the Great Distortion');
    let done = cast(s, spell);
    expect(ownTriggers(done, 'Echoes of Eternity')).toHaveLength(4);
    expect(ownTriggers(done, spell.name)).toHaveLength(3);
    // Resolve just one of the spell's triggers, with its sibling countered.
    const triggers = ownTriggers(done, spell.name);
    done = { ...done, stack: [triggers[0], { ...triggers[1], countered: true }] };
    done = resolve(done); expect(done.ai2Hand).toHaveLength(0);
    done = resolve(done); expect(done.ai2Hand).toHaveLength(7);
  });
  it('uses current colors and excludes a graveyard card and an opposing spell', () => {
    const s = board('ai2', ['Echoes of Eternity', 'Soul Warden']);
    const warden = s.ai2Battlefield[1];
    expect(extraTriggerTimes(s, warden, 'ai2')).toBe(0);
    const colorless = { ...warden, setColors: [] };
    expect(extraTriggerTimes({ ...s, ai2Battlefield: [s.ai2Battlefield[0], colorless] }, colorless, 'ai2')).toBe(1);
    const graveCard = card('Solemn Simulacrum');
    expect(extraTriggerTimes({ ...s, ai2Graveyard: [graveCard] }, graveCard, 'ai2')).toBe(0);
    const spell = card('Kozilek, the Great Distortion', 'ai3');
    expect(ownTriggers(cast(s, spell), spell.name)).toHaveLength(1);
  });
});

describe('Cloud equipped-source scope', () => {
  it.each(['ai2', 'ai3'])('doubles the attached Skullclamp controlled by %s when Cloud dies', side => {
    let s = board('ai2', ['Cloud, Midgar Mercenary']);
    const cloud = { ...s.ai2Battlefield[0], counters: { '+1/+1': 1 } };
    s.ai2Battlefield = [cloud]; s[side + 'Battlefield'] = [...s[side + 'Battlefield'], card('Skullclamp', side, { attachedTo: cloud.instanceId })];
    s[side + 'Library'] = Array.from({ length: 8 }, () => card('Plains', side));
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: cloud.instanceId, to: 'graveyard' }], 'ai2');
    expect(ownTriggers(s, 'Skullclamp')).toHaveLength(2);
    expect(ownTriggers(s, 'Skullclamp').every(i => i.controller === side)).toBe(true);
    expect(settle(s)[side + 'Hand']).toHaveLength(4);
  });
  it('granted myriad on Cloud doubles only while equipped, and does not double an unrelated creature', () => {
    let s = board('ai2', ['Cloud, Midgar Mercenary', 'Legion Loyalty', 'Grizzly Bears']);
    const cloud = { ...s.ai2Battlefield[0], counters: { '+1/+1': 1 } };
    s.ai2Battlefield = [cloud, ...s.ai2Battlefield.slice(1)];
    s.currentPhase = 'declareAttackers';
    const attack = st => declareAttackers(st, 'ai2', [{ cardId: cloud.instanceId, defender: 'ai' }]).state;
    expect(attack(s).stack.filter(i => i.card.ability?.keyword === 'myriad')).toHaveLength(1);
    s = { ...s, ai2Battlefield: [...s.ai2Battlefield, card('Skullclamp', 'ai2', { attachedTo: cloud.instanceId })] };
    expect(attack(s).stack.filter(i => i.card.ability?.keyword === 'myriad')).toHaveLength(2);
    expect(extraTriggerTimes(s, s.ai2Battlefield[2], 'ai2')).toBe(0);
    const phased = { ...s, ai2Battlefield: s.ai2Battlefield.map(c => c.name === 'Skullclamp' ? { ...c, phasedOut: true } : c) };
    expect(attack(phased).stack.filter(i => i.card.ability?.keyword === 'myriad')).toHaveLength(1);
  });
});

describe('Gandalf entry and departure causes', () => {
  it.each(['ai2', 'ai3'])('doubles Soul Warden when %s has an artifact or legendary creature enter', side => {
    let s = board('ai2', ['Gandalf the White', 'Soul Warden']);
    const artifact = card('Solemn Simulacrum', side);
    s = { ...s, [side + 'Battlefield']: [...s[side + 'Battlefield'], artifact] };
    expect(ownTriggers(emit(s, 'etb', artifact), 'Soul Warden')).toHaveLength(2);
    const bears = card('Grizzly Bears', side); s = { ...s, [side + 'Battlefield']: [...s[side + 'Battlefield'], bears] };
    expect(ownTriggers(emit(s, 'etb', bears), 'Soul Warden')).toHaveLength(1);
    const legendary = { ...bears, permanentAddedTypes: ['Legendary'] };
    s = { ...s, [side + 'Battlefield']: s[side + 'Battlefield'].map(c => c === bears ? legendary : c) };
    expect(ownTriggers(emit(s, 'etb', legendary), 'Soul Warden')).toHaveLength(2);
  });
  it('uses the battlefield before simultaneous deaths, even when Gandalf leaves with the artifact', () => {
    let s = board('ai2', ['Gandalf the White', 'Solemn Simulacrum']);
    s = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { side: 'ai2', types: ['creature'] } }], 'ai2');
    expect(s.ai2Battlefield).toEqual([]);
    expect(ownTriggers(s, 'Solemn Simulacrum')).toHaveLength(2);
    expect(settle(s).ai2Hand).toHaveLength(2);
  });
  it('doubles Soulherder on an artifact creature\'s exile, which is not a death', () => {
    let s = board('ai2', ['Gandalf the White', 'Soulherder', 'Solemn Simulacrum']);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai2Battlefield[2].instanceId, to: 'exile' }], 'ai2');
    expect(ownTriggers(s, 'Soulherder')).toHaveLength(2);
    expect(ownTriggers(s, 'Solemn Simulacrum')).toEqual([]);
    expect(settle(s).ai2Battlefield.find(c => c.name === 'Soulherder').counters['+1/+1']).toBe(2);
  });
  it.each([false, true])('from-anywhere triggers use legendary land departure facts but the post-event board (Gandalf leaves=%s)', leaves => {
    let s = board('ai2', ['Gandalf the White', 'The Gitrog Monster', 'Mountain', 'Geier Reach Sanitarium']);
    const ids = s.ai2Battlefield.filter(c => /Land/.test(c.typeLine) || leaves && c.name === 'Gandalf the White').map(c => c.instanceId);
    s = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { side: 'ai2', cardIds: ids } }], 'ai2');
    expect(ownTriggers(s, 'The Gitrog Monster')).toHaveLength(leaves ? 1 : 2);
    expect(settle(s).ai2Hand).toHaveLength(leaves ? 1 : 2);
  });
  it('counts a legendary land entering and a non-death departure, but not sacrifice or graveyard arrival from another zone', () => {
    const s = board('ai2', ['Gandalf the White', 'Aesi, Tyrant of Gyre Strait', 'Mountain']);
    const [gandalf, listener, land] = s.ai2Battlefield;
    const legendaryLand = { ...land, permanentAddedTypes: ['Legendary'] };
    const event = type => ({ type, controller: 'ai3', subject: legendaryLand });
    for (const type of ['etb', 'landfall', 'leavesBattlefield']) expect(extraTriggerTimes(s, listener, 'ai2', event(type))).toBe(1);
    for (const type of ['sacrificed', 'graveyardArrival', 'cast', 'upkeep']) expect(extraTriggerTimes(s, listener, 'ai2', event(type))).toBe(0);
    const two = { ...s, ai2Battlefield: [...s.ai2Battlefield, { ...gandalf, name: 'Gandalf copy', instanceId: 'second_gandalf' }] };
    expect(extraTriggerTimes(two, listener, 'ai2', event('etb'))).toBe(2);
  });
});

it('credits only complete supported doubler clauses', () => {
  for (const name of ['Annie Joins Up', 'Echoes of Eternity', 'Cloud, Midgar Mercenary', 'Gandalf the White']) {
    const source = card(name), line = source.rulesText.split('\n').find(scopedTriggerDoublerOf);
    expect(line, name).toBeTruthy(); expect(hasReplacementEffect({ ...source, rulesText: line })).toBe(true);
    expect(scopedTriggerDoublerOf(line + ' Then draw a card.')).toBeNull();
  }
});
