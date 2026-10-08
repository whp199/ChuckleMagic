// EDHREC cluster 141 — event amounts: "that much" and "that many" read the
// number the firing event carried (engine/eventAmount.js), at every rung that
// resolves a trigger; and the damage events fire only for the damage their
// trigger names (the subject's side, the recipient, the turn, a commander or
// a creature type). Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-events-141.json';
import { fourSeatState, twoSeatState, human } from './deckd.fixture';
import { resolveCombatDamageStep } from '../combatDamage';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compileAbilities, toMutations, stackedEffectRequired, decisionServedTrigger } from '../abilities';
import { triggerScopeOf } from '../abilityTriggers';
import { eventAmountOf, eventAmountNote } from '../eventAmount';
import { viewFor, fromView } from '../mirror';
import { triggerReachable, emitEvent } from '../events';
import { transformFace } from '../transform';
import { asEntersChoice, defaultAsEntersAnswer } from '../asEnters';
import { hasKeyword } from '../../services/rules';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side) => Array.from({ length: n }, () => card(name, side));
const combat = over => fourSeatState({ activePlayer: 'ai2', currentPhase: 'declareBlockers', blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });
const attacker = (name, side, target, extra = {}) => card(name, side, { tapped: true, attacking: true, attackingPlayer: target, ...extra });
const ctx = { forceStackTriggers: true, tokensData: [] };
const mutate = (s, m, seat = s.activePlayer) => applyMutations(s, m, seat, ctx);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1), ctx);
const settle = s => {
  for (let i = 0; s.stack.length && i < 20; i++) {
    const r = resolveTop(s);
    expect(r.handled).toBe(true);
    expect(r.requests).toBeUndefined();
    s = r.state;
  }
  expect(s.stack).toEqual([]);
  return s;
};
const triggered = c => compileAbilities(c).filter(a => a.kind === 'triggered');

describe('141: the amount reaches the effect', () => {
  it('reads each event\'s own number', () => {
    const ab = { trigger: 'Whenever a creature you control deals combat damage to an opponent' };
    expect(eventAmountOf('lifeLost', { lifeLost: 4 })).toBe(4);
    expect(eventAmountOf('damageDealt', { damage: 2, damageToRecipient: 5, damageBySource: 7 }, ab)).toBe(5);
    expect(eventAmountOf('damageDealt', { damage: 2, damageToRecipient: 5, damageBySource: 7 }, { trigger: 'Whenever a creature you control deals combat damage during your turn' })).toBe(7);
    expect(eventAmountOf('countersPlaced', { amount: 3 })).toBe(3);
    expect(eventAmountOf('etb', { damage: 3 })).toBe(null);
  });
  it('Vilis draws the life lost, at two seats and at four', () => {
    for (const s0 of [twoSeatState({ activePlayer: 'player' }), fourSeatState()]) {
      const vilis = card('Vilis, Broker of Blood', 'ai');
      const s = { ...s0, aiBattlefield: [vilis], aiLibrary: many('Island', 6, 'ai') };
      const done = settle(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai', amount: -3 }], 'ai'));
      expect(done.aiHand).toHaveLength(3);
    }
  });
  it('Body of Knowledge dealt lethal damage still draws that many', () => {
    const body = card('Body of Knowledge', 'ai');
    const s = fourSeatState({ aiBattlefield: [body], aiHand: many('Island', 2, 'ai'), aiLibrary: many('Island', 8, 'ai') });
    const bolt = card('Lightning Bolt', 'ai2');
    const hit = mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: body.instanceId, amount: 3, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'ai2' }], 'ai2');
    const done = settle(hit);
    expect(done.aiGraveyard.map(c => c.name)).toContain('Body of Knowledge');
    expect(done.aiHand).toHaveLength(5);
  });
  it('Cold-Eyed Selkie\'s practice seat takes the may and draws the damage; a human is asked with the number', () => {
    const selkie = attacker('Cold-Eyed Selkie', 'ai2', 'ai3', { counters: { '+1/+1': 2 } });
    const s = combat({ ai2Battlefield: [selkie], ai2Library: many('Island', 6, 'ai2') });
    const pending = resolveCombatDamageStep(s);
    expect(pending.stack).toHaveLength(1);
    expect(settle(pending).ai2Hand).toHaveLength(3);
    const asked = resolveTop(human(pending, 'ai2'));
    expect(asked.requests?.[0]).toMatchObject({ type: 'mayGate', eventFacts: expect.objectContaining({ eventAmount: 3 }) });
  });
  it('a stacked Vilis trigger keeps its number through a save and a mirror', () => {
    const vilis = card('Vilis, Broker of Blood', 'ai');
    const s = { ...fourSeatState(), aiBattlefield: [vilis], aiLibrary: many('Island', 6, 'ai') };
    const pending = mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai', amount: -4 }], 'ai');
    const saved = JSON.parse(JSON.stringify(pending));
    expect(settle(saved).aiHand).toHaveLength(4);
    const mirrored = fromView(viewFor(saved, 'ai2'), 'ai2');
    expect(settle(mirrored).aiHand).toHaveLength(4);
  });
  it('an entry trigger sized by "that much" has no number and does nothing (Ingenious Artillerist)', () => {
    const [artillerist] = triggered(card('Ingenious Artillerist'));
    expect(toMutations(artillerist, { controller: 'ai2', state: fourSeatState() })).toEqual([]);
  });
});

describe('141: the damage a trigger names', () => {
  it('reads the subject half of a damage condition', () => {
    const piracy = card('Coastal Piracy');
    expect(triggerScopeOf(triggered(piracy)[0].trigger, piracy)).toBe('ownSide');
    const obliterator = card('Phyrexian Obliterator');
    expect(triggerScopeOf(triggered(obliterator)[0].trigger, obliterator)).toBe('any');
  });
  it('Coastal Piracy draws for its own creature at two seats, and not for one opponent hitting another', () => {
    const piracy = card('Coastal Piracy', 'ai');
    const two = twoSeatState({ activePlayer: 'ai', currentPhase: 'declareBlockers', aiBattlefield: [piracy, attacker('Grizzly Bears', 'ai', 'player')], aiLibrary: many('Island', 3, 'ai') });
    expect(settle(resolveCombatDamageStep(two)).aiHand).toHaveLength(1);
    const pod = combat({ aiBattlefield: [card('Coastal Piracy', 'ai')], ai2Battlefield: [attacker('Grizzly Bears', 'ai2', 'ai3')], aiLibrary: many('Island', 3, 'ai') });
    expect(resolveCombatDamageStep(pod).stack).toEqual([]);
  });
  it('Kediss, Questing Beast and Phyrexian Obliterator stack nothing for other seats\' combat', () => {
    const pod = combat({
      aiBattlefield: [card('Kediss, Emberclaw Familiar', 'ai'), card('Questing Beast', 'ai'), card('Phyrexian Obliterator', 'ai')],
      ai2Battlefield: [attacker('Grizzly Bears', 'ai2', 'ai3', { isCommander: true })]
    });
    expect(resolveCombatDamageStep(pod).stack).toEqual([]);
  });
  it('a trampler over a blocker triggers once for the player it hit, with what it dealt that player', () => {
    const host = attacker('Hill Giant', 'ai2', 'ai3', { keywords: ['Trample'], power: '9', toughness: '9', blockedBy: ['ai3_blocker'] });
    const blocker = card('Grizzly Bears', 'ai3', { instanceId: 'ai3_blocker', blocking: host.instanceId });
    const s = combat({ ai2Battlefield: [host, card('Coastal Piracy', 'ai2')], ai3Battlefield: [blocker], ai2Library: many('Island', 3, 'ai2') });
    const pending = resolveCombatDamageStep(s);
    expect(pending.ai3Life).toBe(33);
    expect(pending.stack).toHaveLength(1);
  });
  it('Niv-Mizzet, Visionary draws for each opponent a noncombat source hit, and not for combat damage', () => {
    const niv = card('Niv-Mizzet, Visionary', 'ai2');
    const act = card('Blasphemous Act', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [niv], ai2Library: many('Island', 12, 'ai2') });
    const burned = mutate(s, ['player', 'ai', 'ai3'].map((seat, i) => ({ type: 'CHANGE_LIFE', target: seat, amount: -(i + 1), isDamage: true, sourceCard: act, sourceSide: 'ai2' })), 'ai2');
    expect(burned.stack).toHaveLength(3);
    expect(settle(burned).ai2Hand).toHaveLength(6);
    const swing = combat({ ai2Battlefield: [card('Niv-Mizzet, Visionary', 'ai2'), attacker('Grizzly Bears', 'ai2', 'ai3')] });
    expect(resolveCombatDamageStep(swing).stack).toEqual([]);
  });
  it('Quilled Greatwurm and Kefka read "during your turn"', () => {
    const wurm = card('Quilled Greatwurm', 'ai3');
    const blocked = attacker('Grizzly Bears', 'ai2', 'ai3', { blockedBy: ['ai3_wall'] });
    const wall = card('Hill Giant', 'ai3', { instanceId: 'ai3_wall', blocking: blocked.instanceId });
    expect(resolveCombatDamageStep(combat({ ai2Battlefield: [blocked], ai3Battlefield: [wurm, wall] })).stack).toEqual([]);
    const ruler = transformFace(card('Kefka, Court Mage // Kefka, Ruler of Ruin', 'ai'), 1);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [ruler], aiLibrary: many('Island', 5, 'ai') });
    expect(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2 }], 'ai').stack).toHaveLength(1);
    expect(mutate({ ...s, activePlayer: 'ai2' }, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2 }], 'ai2').stack).toEqual([]);
  });
  it('Phyrexian Obliterator triggers for any source hitting it — an instant too — and Mikaeus only for a Human', () => {
    const obliterator = card('Phyrexian Obliterator', 'ai3');
    const bolt = card('Lightning Bolt', 'ai2');
    const s = fourSeatState({ ai3Battlefield: [obliterator] });
    expect(mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: obliterator.instanceId, amount: 3, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'ai2' }], 'ai2').stack).toHaveLength(1);
    const mikaeus = card('Mikaeus, the Unhallowed', 'ai3');
    const bears = card('Grizzly Bears', 'ai2'), isamaru = card('Isamaru, Hound of Konda', 'ai2');
    const m = fourSeatState({ ai3Battlefield: [mikaeus] });
    expect(mutate(m, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2, isDamage: true, sourceCard: bears, sourceSide: 'ai2' }], 'ai2').stack).toEqual([]);
    const human = { ...isamaru, typeLine: 'Legendary Creature — Human Samurai' };
    expect(mutate(m, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2, isDamage: true, sourceCard: human, sourceSide: 'ai2' }], 'ai2').stack).toHaveLength(1);
  });
});

describe('141: who deals it, and to whom', () => {
  it('Kediss: the commander deals what it dealt one opponent to each other opponent — noncombat, so Niv-Mizzet draws', () => {
    const commander = attacker('Grizzly Bears', 'ai2', 'ai3', { isCommander: true });
    const s = combat({ ai2Battlefield: [card('Kediss, Emberclaw Familiar', 'ai2'), commander, card('Niv-Mizzet, Visionary', 'ai2')], ai2Library: many('Island', 8, 'ai2') });
    const done = settle(resolveCombatDamageStep(s));
    expect([done.ai3Life, done.playerLife, done.aiLife]).toEqual([38, 38, 38]);
    expect(done.ai2Hand).toHaveLength(4);
    expect(done.commanderDamage.player?.[commander.instanceId] ?? 0).toBe(0);
  });
  it('Super State: the enchanted creature is the source, its lifelink its own', () => {
    const host = attacker('Hill Giant', 'ai2', 'ai3', { keywords: ['Lifelink'] });
    const s = combat({ ai2Battlefield: [host, card('Super State', 'ai2', { attachedTo: host.instanceId })] });
    const done = settle(resolveCombatDamageStep(s));
    expect([done.ai3Life, done.playerLife, done.aiLife]).toEqual([31, 31, 31]);
    expect(done.ai2Life).toBe(40 + 9 * 3);
  });
  it('Balefire Dragon deals the damage to each creature the player it hit controls, from the stack', () => {
    const dragon = attacker('Balefire Dragon', 'ai2', 'ai3');
    const s = combat({ ai2Battlefield: [dragon], ai3Battlefield: [card('Hill Giant', 'ai3'), card('Craterhoof Behemoth', 'ai3')], aiBattlefield: [card('Grizzly Bears', 'ai')] });
    const pending = resolveCombatDamageStep(s);
    expect(pending.stack).toHaveLength(1);
    const done = settle(pending);
    expect(done.ai3Battlefield).toEqual([]);
    expect(done.aiBattlefield).toHaveLength(1);
  });
  it('Stuffy Doll asks for a player as it enters and deals it what it was dealt', () => {
    const doll = card('Stuffy Doll', 'ai2', { chosenPlayer: 'ai3' });
    expect(asEntersChoice(doll)).toMatchObject({ kind: 'player' });
    const bolt = card('Lightning Bolt', 'player');
    const done = settle(mutate(fourSeatState({ ai2Battlefield: [doll] }), [{ type: 'DAMAGE_CREATURE', cardId: doll.instanceId, amount: 3, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'player' }], 'player'));
    expect(done.ai3Life).toBe(37);
    expect(done.playerLife).toBe(40);
  });
  it('Repercussion hits the damaged creature\'s controller; Angel of Destiny gains its controller and the hit player that much', () => {
    const giant = card('Hill Giant', 'ai3');
    const bolt = card('Lightning Bolt', 'player');
    const r = settle(mutate(fourSeatState({ aiBattlefield: [card('Repercussion', 'ai')], ai3Battlefield: [giant] }), [{ type: 'DAMAGE_CREATURE', cardId: giant.instanceId, amount: 2, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'player' }], 'player'));
    expect(r.ai3Life).toBe(38);
    const angel = combat({ ai2Battlefield: [card('Angel of Destiny', 'ai2'), attacker('Hill Giant', 'ai2', 'ai3')] });
    const done = settle(resolveCombatDamageStep(angel));
    expect([done.ai2Life, done.ai3Life]).toEqual([43, 40]);
  });
  it('Pain for All: the enchanted creature deals it, with its own lifelink', () => {
    const host = card('Hill Giant', 'ai2', { keywords: ['Lifelink'] });
    const s = fourSeatState({ ai2Battlefield: [host, card('Pain for All', 'ai2', { attachedTo: host.instanceId })] });
    const bolt = card('Lightning Bolt', 'player');
    const done = settle(mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: host.instanceId, amount: 2, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'player' }], 'player'));
    expect([done.playerLife, done.aiLife, done.ai3Life]).toEqual([38, 38, 38]);
    expect(done.ai2Life).toBe(46);
  });
});

describe('141: counts into bodies', () => {
  const bolt = () => card('Lightning Bolt', 'player');
  const hit = (s, target, amount, seat = 'player') => mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: target.instanceId, amount, sourceCard: bolt(), sourceName: 'Lightning Bolt', sourceSide: seat }], seat);
  it('Hornet Nest dealt lethal damage makes that many Insects with flying and deathtouch', () => {
    const nest = card('Hornet Nest', 'ai2');
    const done = settle(hit(fourSeatState({ ai2Battlefield: [nest] }), nest, 3));
    const insects = done.ai2Battlefield.filter(c => c.isToken);
    expect(insects).toHaveLength(3);
    expect(['flying', 'deathtouch'].every(k => hasKeyword(insects[0], k))).toBe(true);
  });
  it('Simic Ascendancy grows by the counters anyone puts on its controller\'s creatures', () => {
    const asc = card('Simic Ascendancy', 'ai2'), bears = card('Grizzly Bears', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [asc, bears] });
    const theirs = settle(mutate(s, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 2 }], 'ai3'));
    expect(theirs.ai2Battlefield.find(c => c.name === 'Simic Ascendancy').counters.growth).toBe(2);
    const opp = card('Grizzly Bears', 'ai3');
    expect(mutate({ ...s, ai3Battlefield: [opp] }, [{ type: 'ADD_COUNTER', cardId: opp.instanceId, counterType: '+1/+1', amount: 2 }], 'ai2').stack).toEqual([]);
  });
  it('Quilled Greatwurm puts on a creature what it dealt in combat on its controller\'s turn — a trampler\'s whole damage', () => {
    const giant = attacker('Hill Giant', 'ai2', 'ai3', { keywords: ['Trample'], power: '5', toughness: '5', blockedBy: ['ai3_chump'] });
    const chump = card('Llanowar Elves', 'ai3', { instanceId: 'ai3_chump', blocking: giant.instanceId });
    const done = settle(resolveCombatDamageStep(combat({ ai2Battlefield: [card('Quilled Greatwurm', 'ai2'), giant], ai3Battlefield: [chump] })));
    expect(done.ai2Battlefield.find(c => c.instanceId === giant.instanceId).counters['+1/+1']).toBe(5);
  });
  it('Power Fist\'s creature gets what it dealt the player as +1/+1 counters, and the static row is its grant', () => {
    const host = attacker('Grizzly Bears', 'ai2', 'ai3');
    const fist = card('Power Fist', 'ai2', { attachedTo: host.instanceId });
    const done = settle(resolveCombatDamageStep(combat({ ai2Battlefield: [host, fist] })));
    expect(done.ai2Battlefield.find(c => c.instanceId === host.instanceId).counters['+1/+1']).toBe(2);
  });
  it('Nykthos Paragon puts that many counters on each creature, once a turn', () => {
    const paragon = card('Nykthos Paragon', 'ai2'), bears = card('Grizzly Bears', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [paragon, bears] });
    const once = settle(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai2', amount: 3 }], 'ai2'));
    expect(once.ai2Battlefield.map(c => c.counters['+1/+1'] || 0)).toEqual([3, 3]);
    expect(mutate(once, [{ type: 'CHANGE_LIFE', target: 'ai2', amount: 2 }], 'ai2').stack).toEqual([]);
  });
});

describe('141: aimed at what the event hit', () => {
  it('Questing Beast deals what it dealt a player to a planeswalker that player controls — only that player\'s', () => {
    const beast = attacker('Questing Beast', 'ai2', 'ai3');
    const theirs = card('Jace Beleren', 'ai3', { counters: { loyalty: 3 } }), others = card('Jace Beleren', 'ai', { counters: { loyalty: 3 } });
    const pending = resolveCombatDamageStep(combat({ ai2Battlefield: [beast], ai3Battlefield: [theirs], aiBattlefield: [others] }));
    expect(pending.stack).toHaveLength(1);
    expect(pending.stack[0].card.ability.targetSeat).toBe('ai3');
    const done = settle(pending);
    expect(done.ai3Battlefield).toEqual([]);
    expect(done.aiBattlefield).toHaveLength(1);
  });
  it('Chandra\'s Incinerator answers noncombat damage to an opponent with that much to a creature that player controls', () => {
    const incinerator = card("Chandra's Incinerator", 'ai2'), giant = card('Hill Giant', 'ai3'), bystander = card('Hill Giant', 'ai');
    const bolt = card('Lightning Bolt', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [incinerator], ai3Battlefield: [giant], aiBattlefield: [bystander] });
    const done = settle(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -3, isDamage: true, sourceCard: bolt, sourceSide: 'ai2' }], 'ai2'));
    expect(done.ai3Graveyard.map(c => c.name)).toContain('Hill Giant');
    expect(done.aiBattlefield).toHaveLength(1);
  });
  it('Wrathful Red Dragon: the damaged Dragon deals that much to any target that is not a Dragon', () => {
    const wrathful = card('Wrathful Red Dragon', 'ai2'), shivan = card('Shivan Dragon', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [wrathful, shivan], ai3Battlefield: [card('Shivan Dragon', 'ai3')], ai3Life: 10 });
    const bolt = card('Lightning Bolt', 'player');
    const pending = mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: shivan.instanceId, amount: 3, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'player' }], 'player');
    expect(pending.stack).toHaveLength(1);
    expect(settle(pending).ai3Life).toBe(7);
    const asked = resolveTop(human(pending, 'ai2'));
    const labels = asked.requests?.[0]?.labels || [];
    expect(labels.some(l => /Shivan/.test(l))).toBe(false);
    expect(labels.some(l => /Deal 3/.test(l))).toBe(true);
  });
});

describe('141: the table around it', () => {
  it('Rampaging Ferocidon hits the controller of another creature that enters', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Rampaging Ferocidon', 'ai2')] });
    const bears = card('Grizzly Bears', 'ai3');
    const done = settle(mutate({ ...s, ai3Hand: [bears] }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield', controller: 'ai3' }], 'ai3'));
    expect(done.ai3Life).toBe(39);
    expect(done.ai2Life).toBe(40);
  });
  it('a model\'s stack line names the number an event-sized trigger will read', () => {
    const vilis = card('Vilis, Broker of Blood', 'ai');
    const pending = mutate({ ...fourSeatState(), aiBattlefield: [vilis], aiLibrary: many('Island', 6, 'ai') }, [{ type: 'CHANGE_LIFE', target: 'ai', amount: -4 }], 'ai');
    expect(eventAmountNote(pending.stack[0])).toMatch(/is 4\.$/);
  });
});

describe('141: review', () => {
  it('Stuffy Doll\'s engine seat names the opponent with the least life, never itself', () => {
    const doll = card('Stuffy Doll', 'ai2');
    const s = fourSeatState({ ai2Graveyard: many('Island', 9, 'ai2'), ai3Life: 12 });
    expect(asEntersChoice(doll)).toMatchObject({ kind: 'player', harms: true });
    expect(defaultAsEntersAnswer(s, 'ai2', asEntersChoice(doll))).toBe('ai3');
  });
  it('the engine seat declines "draw that many" its library cannot pay', () => {
    const selkie = attacker('Cold-Eyed Selkie', 'ai2', 'ai3', { counters: { '+1/+1': 2 } });
    const done = settle(resolveCombatDamageStep(combat({ ai2Battlefield: [selkie], ai2Library: many('Island', 2, 'ai2') })));
    expect(done.ai2Hand).toHaveLength(0);
    expect(done.ai2Library).toHaveLength(2);
  });
  it('a human is asked with the number in the question', () => {
    const selkie = attacker('Cold-Eyed Selkie', 'ai2', 'ai3', { counters: { '+1/+1': 2 } });
    const pending = resolveCombatDamageStep(combat({ ai2Battlefield: [selkie], ai2Library: many('Island', 6, 'ai2') }));
    expect(resolveTop(human(pending, 'ai2')).requests[0].effectText).toMatch(/\(that many: 3\)$/);
  });
  it('an event-sized clause beside an unreadable sentence is not stacked for a rung, nor credited', () => {
    const odd = { ...card('Hill Giant'), name: 'Probe Beast', rulesText: 'Whenever you lose life, this creature deals that much damage to each opponent. Then florble the snarf.' };
    const [trigger] = triggered(odd);
    expect(trigger.effects.map(e => e.kind)).toContain('unparsed');
    expect(stackedEffectRequired(trigger)).toBe(false);
    expect(decisionServedTrigger(trigger)).toBe(false);
  });
  it('Chandra\'s Incinerator\'s engine seat kills the most valuable creature the damage kills', () => {
    const elves = card('Llanowar Elves', 'ai3'), hoof = card('Craterhoof Behemoth', 'ai3');
    const bolt = card('Blasphemous Act', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [card("Chandra's Incinerator", 'ai2')], ai3Battlefield: [elves, hoof] });
    const done = settle(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -5, isDamage: true, sourceCard: bolt, sourceSide: 'ai2' }], 'ai2'));
    expect(done.ai3Battlefield.map(c => c.name)).toEqual(['Llanowar Elves']);
  });
  it('"one or more … enter" once each turn fires once a turn for the creatures it names', () => {
    const vamp = card('Welcoming Vampire', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [vamp], ai2Library: many('Island', 5, 'ai2'), ai2Hand: [card('Llanowar Elves', 'ai2'), card('Grizzly Bears', 'ai2'), card('Hill Giant', 'ai2')] });
    const enter = (st, name) => mutate(st, [{ type: 'MOVE_CARD', cardId: st.ai2Hand.find(c => c.name === name).instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    const giant = settle(enter(s, 'Hill Giant'));
    expect(giant.ai2Hand).toHaveLength(2);
    const once = settle(enter(s, 'Llanowar Elves'));
    expect(once.ai2Hand).toHaveLength(2 + 1);
    const twice = enter(once, 'Grizzly Bears');
    expect(twice.stack).toEqual([]);
    const theirs = card('Llanowar Elves', 'ai3');
    const tocasia = fourSeatState({ ai2Battlefield: [card("Tocasia's Welcome", 'ai2')], ai3Hand: [theirs] });
    expect(mutate(tocasia, [{ type: 'MOVE_CARD', cardId: theirs.instanceId, to: 'battlefield', controller: 'ai3' }], 'ai3').stack).toEqual([]);
    const warmaster = fourSeatState({ ai2Battlefield: [card('Elvish Warmaster', 'ai2')], ai2Hand: [card('Elvish Mystic', 'ai2')] });
    const elf = settle(mutate(warmaster, [{ type: 'MOVE_CARD', cardId: warmaster.ai2Hand[0].instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2'));
    expect(elf.ai2Battlefield.filter(c => c.isToken)).toHaveLength(1);
  });
  // EDHREC cluster 409 — the riderless batch hears the entry batch (enteredBatch).
  it('a batch "one or more … enter" without the once-a-turn rider is the entry batch\'s', () => {
    const artillerist = card('Ingenious Artillerist');
    expect(triggerReachable(artillerist, triggered(artillerist)[0])).toBe(true);
    const vamp = card('Welcoming Vampire');
    expect(triggerReachable(vamp, triggered(vamp)[0])).toBe(true);
  });
});

describe('141: review — what must not fire', () => {
  it('Quilled Greatwurm blocking on an opponent\'s turn stacks nothing, not even a wrapper', () => {
    const attackerCard = attacker('Hill Giant', 'ai2', 'ai3', { blockedBy: ['ai3_wurm'] });
    const wurm = card('Quilled Greatwurm', 'ai3', { instanceId: 'ai3_wurm', blocking: attackerCard.instanceId });
    expect(resolveCombatDamageStep(combat({ ai2Battlefield: [attackerCard], ai3Battlefield: [wurm] })).stack).toEqual([]);
  });
  it('The Cabbage Merchant trampling over a chump blocker into an opponent is not "damage to you"', () => {
    const merchant = attacker('The Cabbage Merchant', 'ai2', 'ai3', { keywords: ['Trample'], power: '5', blockedBy: ['ai3_chump'] });
    const chump = card('Llanowar Elves', 'ai3', { instanceId: 'ai3_chump', blocking: merchant.instanceId });
    expect(resolveCombatDamageStep(combat({ ai2Battlefield: [merchant], ai3Battlefield: [chump] })).stack).toEqual([]);
  });
  it('Psychic Frog hitting a player stacks its one trigger and no second item', () => {
    const pending = resolveCombatDamageStep(combat({ ai2Battlefield: [attacker('Psychic Frog', 'ai2', 'ai3')], ai2Library: many('Island', 3, 'ai2') }));
    expect(pending.stack).toHaveLength(1);
    expect(pending.stack[0].card.ability).toBeTruthy();
  });
  it('Alela and Wavebreak Hippocamp: the first spell cast in each opponent\'s turn, not your own', () => {
    const hippo = card('Wavebreak Hippocamp', 'ai2'), opt = card('Opt', 'ai2');
    const cast = (st, ordinal) => emitEvent(st, { type: 'cast', controller: 'ai2', subject: opt, payload: { castOrdinal: ordinal } }, ctx).state;
    const theirTurn = fourSeatState({ activePlayer: 'ai3', ai2Battlefield: [hippo], ai2Library: many('Island', 3, 'ai2') });
    expect(cast(theirTurn, 1).stack).toHaveLength(1);
    expect(cast(theirTurn, 2).stack).toEqual([]);
    expect(cast({ ...theirTurn, activePlayer: 'ai2' }, 1).stack).toEqual([]);
  });
  it('Mikaeus destroys the Human that dealt the damage, not a creature it picks', () => {
    const human = { ...card('Isamaru, Hound of Konda', 'ai2'), typeLine: 'Legendary Creature — Human Samurai' };
    const bears = card('Grizzly Bears', 'ai2');
    const s = fourSeatState({ ai3Battlefield: [card('Mikaeus, the Unhallowed', 'ai3')], ai2Battlefield: [bears, human], playerBattlefield: [card('Craterhoof Behemoth', 'player')] });
    const done = settle(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2, isDamage: true, sourceCard: human, sourceSide: 'ai2' }], 'ai2'));
    expect(done.ai2Graveyard.map(c => c.name)).toEqual(['Isamaru, Hound of Konda']);
    expect(done.ai2Battlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done.playerBattlefield.map(c => c.name)).toEqual(['Craterhoof Behemoth']);
  });
  it('"Whenever an opponent is dealt damage" is not a creature being dealt damage', () => {
    const watcher = { ...card('Hill Giant', 'ai2'), name: 'Probe Watcher', rulesText: 'Whenever an opponent is dealt damage, draw a card.' };
    const giant = card('Hill Giant', 'ai3');
    const bolt = card('Lightning Bolt', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [watcher], ai3Battlefield: [giant] });
    expect(mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: giant.instanceId, amount: 2, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'ai2' }], 'ai2').stack).toEqual([]);
  });
});
