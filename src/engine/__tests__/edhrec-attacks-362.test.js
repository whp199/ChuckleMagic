import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attacks-362.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { declareAttackers } from '../attackers';
import { attackDeclarationOf } from '../eventAmount';
import { hasProtectionFromSource } from '../targeting';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_atk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const library = (who, ...names) => names.map(n => card(n, who));
const field = (s, who) => s[who + 'Battlefield'];
const live = (s, who, c) => field(s, who).find(x => x.instanceId === c.instanceId);
// `who` declares `attackers` (each at `defender`, or its own pick) on a board of `others` beside them.
const attack = (who, others, attackers, over = {}, defender = null) => {
  const s = board(who, { [who + 'Battlefield']: [...others, ...attackers], ...over });
  return drain(declareAttackers(s, who, attackers.map(a => ({ cardId: a.instanceId, defender: defender || foesOf(who)[0] }))).state);
};

describe('the reads (EDHREC cluster 362)', () => {
  it('reads the qualified attacks, Within Range, Paladin Class and the Dungeoneer', () => {
    expect(attackDeclarationOf('Whenever you attack with one or more Birds')).toMatchObject({ who: 'you', subtype: 'bird' });
    expect(attackDeclarationOf('Whenever you attack with Merry and another legendary creature')).toMatchObject({ withSelf: true, otherLegendary: true });
    expect(compileAbilities(card('Within Range', 'ai')).find(a => /attack/.test(a.trigger || '')).effects).toMatchObject([{ kind: 'opponentsLoseAttackers' }]);
    const paladin = compileAbilities(card('Paladin Class', 'ai', { classLevel: 3 })).find(a => /attack/.test(a.trigger || ''));
    expect(paladin.effects).toMatchObject([{ kind: 'pumpX', target: 'attacking creature', xFrom: { kind: 'attackingCreatures', excludeTarget: true }, keywords: ['double strike'] }]);
    const dungeoneer = card('Seasoned Dungeoneer', 'ai'), trigger = compileAbilities(dungeoneer).find(a => /attack/.test(a.trigger || ''));
    expect(trigger.effects).toMatchObject([{ kind: 'targetGrant', protection: ['card type:creature'] }, { kind: 'explore', target: 'it' }]);
    const spec = triggerTargetSpec(trigger, dungeoneer);
    expect(spec.legal({ ...card('Prodigal Sorcerer', 'ai'), attacking: true })).toBe(true);
    expect(spec.legal({ ...card('Llanowar Elves', 'ai'), attacking: true })).toBe(false);
    expect(spec.legal(card('Prodigal Sorcerer', 'ai'))).toBe(false);
  });
});

describe('qualified attacks (EDHREC cluster 362)', () => {
  it.each(ENGINE)('%s: Hermes scries when a Bird attacks, not when only a Bears does', who => {
    const hermes = card('Hermes, Overseer of Elpis', who);
    const lib = { [who + 'Library']: library(who, 'Island', 'Forest', 'Plains') };
    const birds = attack(who, [hermes], [card('Birds of Paradise', who), card('Grizzly Bears', who)], lib);
    expect(birds.logHistory.join('\n')).toMatch(/scry/i);
    const bears = attack(who, [hermes], [card('Grizzly Bears', who)], lib);
    expect(bears.logHistory.join('\n')).not.toMatch(/scry/i);
  });

  it.each(ENGINE)('%s: Merry draws when it attacks beside another legendary creature only', who => {
    const lib = { [who + 'Library']: library(who, 'Island', 'Forest') };
    const merry = card('Merry, Esquire of Rohan', who);
    expect(attack(who, [], [merry, card('Isamaru, Hound of Konda', who)], lib)[who + 'Hand'].length).toBe(1);
    expect(attack(who, [], [card('Merry, Esquire of Rohan', who), card('Grizzly Bears', who)], lib)[who + 'Hand'].length).toBe(0);
    expect(attack(who, [card('Merry, Esquire of Rohan', who)], [card('Isamaru, Hound of Konda', who)], lib)[who + 'Hand'].length).toBe(0);
  });

  it.each(ENGINE)('%s: Bitter Work draws when a power-4 creature attacks a player, not a smaller one', who => {
    const lib = { [who + 'Library']: library(who, 'Island', 'Forest') };
    expect(attack(who, [card('Bitter Work', who)], [card('Craw Wurm', who)], lib)[who + 'Hand'].length).toBe(1);
    expect(attack(who, [card('Bitter Work', who)], [card('Hill Giant', who)], lib)[who + 'Hand'].length).toBe(0);
  });
});

describe('attack payoffs (EDHREC cluster 362)', () => {
  it.each(ENGINE)('%s: Within Range drains each opponent by the creatures attacking them', who => {
    const [a, b, c] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Within Range', who)] });
    const bears = [card('Grizzly Bears', who), card('Grizzly Bears', who), card('Hill Giant', who)];
    const declared = drain(declareAttackers({ ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], ...bears] }, who,
      [{ cardId: bears[0].instanceId, defender: a }, { cardId: bears[1].instanceId, defender: a }, { cardId: bears[2].instanceId, defender: b }]).state);
    expect(40 - declared[a + 'Life']).toBe(2);
    expect(40 - declared[b + 'Life']).toBe(1);
    expect(40 - declared[c + 'Life']).toBe(0);
  });

  it.each(ENGINE)('%s: Paladin Class at level 3 gives one attacker +1/+1 for each other attacker and double strike', who => {
    const paladin = card('Paladin Class', who, { classLevel: 3 });
    const attackers = [card('Grizzly Bears', who), card('Hill Giant', who), card('Craw Wurm', who)];
    const done = attack(who, [paladin], attackers);
    const map = computeStatics(done);
    const pumped = attackers.map(a => live(done, who, a)).filter(c => hasKeywordWithStatics(c, 'double strike', map));
    expect(pumped).toHaveLength(1);
    const printed = fixture.cards.find(c => c.name === pumped[0].name);
    // Level 2's +1/+1 to every creature, and +2/+2 for the two others.
    expect(effectiveStats(done, pumped[0])).toMatchObject({ power: Number(printed.power) + 3, toughness: Number(printed.toughness) + 3 });
    const level1 = attack(who, [card('Paladin Class', who)], [card('Grizzly Bears', who), card('Hill Giant', who)]);
    expect(field(level1, who).some(c => hasKeywordWithStatics(c, 'double strike', computeStatics(level1)))).toBe(false);
  });

  it.each(ENGINE)("%s: Seasoned Dungeoneer protects an attacking Warrior or Wizard from creatures, and it explores", who => {
    const dungeoneer = card('Seasoned Dungeoneer', who), sorcerer = card('Prodigal Sorcerer', who);
    const done = attack(who, [], [dungeoneer, sorcerer], { [who + 'Library']: library(who, 'Forest', 'Island') });
    const protectedOnes = [dungeoneer, sorcerer].map(c => live(done, who, c)).filter(c => hasProtectionFromSource(c, card('Grizzly Bears', 'player'), computeStatics(done)));
    expect(protectedOnes).toHaveLength(1);
    expect(hasProtectionFromSource(protectedOnes[0], card('Island', 'player'), computeStatics(done))).toBe(false);
    expect(done[who + 'Hand']).toHaveLength(1);
    expect(done[who + 'Hand'][0].typeLine).toMatch(/Land/);
    const elves = attack(who, [card('Seasoned Dungeoneer', who, { attacking: false })], [card('Llanowar Elves', who)], { [who + 'Library']: library(who, 'Forest') });
    expect(hasProtectionFromSource(field(elves, who).find(c => c.name === 'Llanowar Elves'), card('Grizzly Bears', 'player'), computeStatics(elves))).toBe(false);
  });
});
