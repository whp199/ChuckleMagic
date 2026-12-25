// A card that comes back from a graveyard only for what is printed before it: a
// price, a mode, and with the target the trigger was put on the stack with.
import { describe, it, expect } from 'vitest';
import { card, table, move, cast, die, settle } from './hearing-cards';
import { announceZoneTargets, announcedItemSpec, chooseZoneTriggerTarget } from '../zoneTargets';
import { resolveScriptedItem } from '../resolution';

const names = cards => cards.map(c => c.name).sort();
const spec = state => announcedItemSpec(state.stack.find(i => i.instanceId === state.pendingZoneTarget.stackItemId));
const asked = state => resolveScriptedItem(state, state.stack.at(-1), {}).requests?.[0] || null;

describe('Toph, Hardheaded Teacher: "you may discard a card. If you do, return target instant or sorcery card"', () => {
  const enters = (seat, over) => { const toph = card('Toph, Hardheaded Teacher', seat);
    const { [`${seat}Hand`]: hand = [], ...rest } = over;
    return announceZoneTargets(move(table({ ...rest, [`${seat}Hand`]: [toph, ...hand] }), toph.instanceId, 'battlefield', seat)); };
  it('a person aims at an instant or sorcery card, and is asked for the price before it comes back', () => {
    const shock = card('Shock', 'player'), s = enters('player', { playerHand: [card('Hill Giant', 'player')], playerGraveyard: [shock, card('Divination', 'player'), card('Grizzly Bears', 'player')] });
    expect(names(s.playerGraveyard.filter(c => spec(s).legal(c)))).toEqual(['Divination', 'Shock']);
    const aimed = chooseZoneTriggerTarget(s, shock.instanceId);
    expect(names(aimed.playerGraveyard)).toContain('Shock');
    expect(asked(aimed)).toMatchObject({ type: 'payGate', payoffMutations: [{ type: 'MOVE_CARD', cardId: shock.instanceId, to: 'hand' }] });
  });
  it('a computer seat pays with a card of its hand and gets the other back', () => {
    const s = settle(enters('ai', { aiHand: [card('Swamp')], aiGraveyard: [card('Shock')] }));
    expect([names(s.aiHand), names(s.aiGraveyard)]).toEqual([['Shock'], ['Swamp']]);
  });
  it('without a card to discard nothing comes back', () => {
    const s = settle(enters('ai', { aiGraveyard: [card('Shock')] }));
    expect([names(s.aiHand), names(s.aiGraveyard)]).toEqual([[], ['Shock']]);
  });
  it('its target gone, no price is asked (CR 608.2b)', () => {
    const shock = card('Shock', 'player'), s = enters('player', { playerHand: [card('Hill Giant', 'player')], playerGraveyard: [shock, card('Divination', 'player')] });
    const late = { ...chooseZoneTriggerTarget(s, shock.instanceId), playerGraveyard: [] };
    expect(asked(late)).toBeNull();
    expect(names(settle(late).playerHand)).toEqual(['Hill Giant']);
  });
});

describe('Junji, the Midnight Sky: the return is one of two modes', () => {
  const dies = (seat, over = {}) => { const junji = card('Junji, the Midnight Sky', seat);
    return announceZoneTargets(die(table({ [`${seat}Battlefield`]: [junji], ...over }), junji.instanceId, seat)); };
  const graves = () => ({ aiGraveyard: [card('Shivan Dragon'), card('Hill Giant')], playerGraveyard: [card('Grizzly Bears', 'player')] });
  it('a person who takes it aims at a creature card that is no Dragon, in any graveyard', () => {
    const s = chooseZoneTriggerTarget(dies('player', graves()), 'mode_1');
    expect(names([...s.aiGraveyard, ...s.playerGraveyard].filter(c => spec(s).legal(c)))).toEqual(['Grizzly Bears', 'Hill Giant']);
    const giant = s.aiGraveyard.find(c => c.name === 'Hill Giant'), done = settle(chooseZoneTriggerTarget(s, giant.instanceId));
    expect([names(done.playerBattlefield), done.playerLife, done.aiLife]).toEqual([['Hill Giant'], 38, 40]);
    expect(names(done.playerGraveyard)).toContain('Junji, the Midnight Sky');
  });
  it('the other mode takes two cards and 2 life of each opponent', () => {
    const s = settle(chooseZoneTriggerTarget(dies('player', { ...graves(), aiHand: [card('Swamp'), card('Shock')] }), 'mode_0'));
    expect([s.aiLife, s.playerLife, s.aiHand.length]).toEqual([38, 40, 0]);
  });
  it('a computer seat with only Dragons to bring back takes the other mode', () => {
    const s = settle(dies('ai', { aiGraveyard: [card('Shivan Dragon')] }));
    expect([names(s.aiBattlefield), s.aiLife]).toEqual([[], 40]);
  });
});

describe('Bruna, the Fading Light: "target Angel or Human creature card"', () => {
  const casts = grave => { const s = announceZoneTargets(cast(table({ aiGraveyard: grave }), card('Bruna, the Fading Light')));
    return settle({ ...s, stack: s.stack.filter(i => i.card.isTrigger) }); };
  it('brings back an Angel', () => {
    expect(names(casts([card('Hill Giant'), card('Serra Angel')]).aiBattlefield)).toEqual(['Serra Angel']);
  });
  it('and never a creature of another type', () => {
    expect(names(casts([card('Hill Giant')]).aiBattlefield)).toEqual([]);
  });
});

describe('Thickest in the Thicket: "target creature" is no choice (CR 603.3d)', () => {
  const enters = over => { const c = card('Thickest in the Thicket');
    return settle(announceZoneTargets(move(table({ aiHand: [c], ...over }), c.instanceId, 'battlefield'))); };
  const count = c => c.counters?.['+1/+1'] || 0;
  it('a computer seat gives the counters to an opponent\'s creature when no other is there, to its own when one is', () => {
    const alone = enters({ playerBattlefield: [card('Hill Giant', 'player')] });
    expect(alone.playerBattlefield.map(count)).toEqual([3]);
    const both = enters({ aiBattlefield: [card('Grizzly Bears')], playerBattlefield: [card('Hill Giant', 'player')] });
    expect([both.playerBattlefield.map(count), both.aiBattlefield.map(count).sort()]).toEqual([[0], [0, 2]]);
  });
});
