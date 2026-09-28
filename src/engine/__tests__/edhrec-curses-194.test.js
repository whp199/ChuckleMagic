import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-curses-194.json';
import { fourSeatState, twoSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger, enchantedAttackReward } from '../abilities';
import { triggerReachable } from '../events';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, applyTapPlanSacrifices } from '../mutations';
import { applyManaTapPlan } from '../manaPool';
import { computeStatics } from '../statics';
import { answerResolutionChoice } from '../resolutionChoices';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';
import { solveManaPayment, parseManaCost } from '../../services/rules';

vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name) }));
let seq = 0;
const card = (name, owner = 'ai', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_curse_${++seq}`, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const setup = (name = 'Curse of Opulence', side = 'ai', attacker = 'ai2', defender = 'ai3') => {
  const s = fourSeatState({ activePlayer: attacker, priorityPlayer: attacker, currentPhase: 'declareAttackers' });
  for (const seat of SEATS) {
    s[seat + 'Battlefield'] = [card('Sol Ring', seat, { tapped: true }), card('Forest', seat, { tapped: true })];
    s[seat + 'Library'] = Array.from({ length: 8 }, () => card('Forest', seat));
  }
  s[side + 'Battlefield'].push(card(name, side, { attachedToPlayer: defender }));
  s[attacker + 'Battlefield'].push(card('Grizzly Bears', attacker), card('Grizzly Bears', attacker));
  return s;
};
const attack = (s, defender = 'ai3', walkerId = null) => {
  const r = declareAttackers(s, s.activePlayer, s[s.activePlayer + 'Battlefield'].filter(c => c.name === 'Grizzly Bears')
    .map(c => ({ cardId: c.instanceId, defender, ...(walkerId ? { walkerId } : {}) })));
  expect(r.refused).toEqual([]); return r.state;
};
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const tokens = (s, side) => s[side + 'Battlefield'].filter(c => c.isToken);
const restore = async s => { const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
  expect(r.warnings).toEqual([]); return r.state; };

describe('enchanted-player attack rewards', () => {
  it.each(SEATS)('%s controls a single Opulence trigger for two attackers, rewarding only it and the attacker', side => {
    const [attacker, defender, other] = SEATS.filter(s => s !== side);
    const pending = attack(setup('Curse of Opulence', side, attacker, defender), defender);
    expect(pending.stack).toHaveLength(1); expect(pending.stack[0].controller).toBe(side);
    expect(tokens(pending, side)).toHaveLength(0);
    const s = resolve(pending);
    expect([side, attacker, defender, other].map(seat => tokens(s, seat).length)).toEqual([1, 1, 0, 0]);
    expect(s.currentPhase).toBe('declareAttackers');
    expect(tokens(s, side)[0].owner).toBe(side);
    const gold = tokens(s, side)[0];
    expect(gold.rulesText).not.toContain('{T}');
    const payment = solveManaPayment(parseManaCost('{R}'), {}, [{ ...gold, tapped: true }], 0,
      { battlefield: s[side + 'Battlefield'], allowTokenSelfSac: true });
    expect(payment.ok).toBe(true); expect(payment.tapPlan[0].sacrifice).toBe(true);
  });
  it.each(['Curse of Opulence', 'Curse of Verbosity', 'Curse of Vitality', 'Curse of Disturbance', 'Curse of Bounty'])('%s resolves both recipients through the shared mechanism', name => {
    const pending = attack(setup(name));
    expect(pending.stack).toHaveLength(1);
    const ability = pending.stack[0].card.ability;
    expect(decisionServedTrigger(ability)).toBe(true);
    expect(triggerReachable(pending.stack[0].card.originalCard, ability)).toBe(true);
    const s = resolve(pending);
    for (const seat of SEATS) {
      const rewarded = ['ai', 'ai2'].includes(seat);
      expect(s[seat + 'Hand'].length).toBe(name === 'Curse of Verbosity' && rewarded ? 1 : 0);
      expect(s[seat + 'Life']).toBe(name === 'Curse of Vitality' && rewarded ? 42 : 40);
      expect(tokens(s, seat).length).toBe(['Curse of Opulence', 'Curse of Disturbance'].includes(name) && rewarded ? 1 : 0);
      expect(s[seat + 'Battlefield'].find(c => c.name === 'Sol Ring').tapped).toBe(!(name === 'Curse of Bounty' && rewarded));
      expect(s[seat + 'Battlefield'].find(c => c.name === 'Forest').tapped).toBe(true);
    }
    if (name === 'Curse of Disturbance') expect(tokens(s, 'ai2')[0]).toMatchObject({ power: 2, toughness: 2, summoningSickness: true });
    if (name === 'Curse of Bounty') expect(s.ai2Battlefield.filter(c => c.attacking).every(c => !c.tapped)).toBe(true);
  });
  it('the attacking Curse controller receives one reward, and a Curse enchanting its controller still rewards both seats', () => {
    const own = resolve(attack(setup('Curse of Opulence', 'ai2')));
    expect(tokens(own, 'ai2')).toHaveLength(1);
    const self = resolve(attack(setup('Curse of Opulence', 'ai3')));
    expect(tokens(self, 'ai3')).toHaveLength(1); expect(tokens(self, 'ai2')).toHaveLength(1);
  });
  it('ignores attacks on another player or only the enchanted player\'s planeswalker', () => {
    expect(attack(setup(), 'player').stack).toEqual([]);
    const s = setup(), walker = card('Jace, the Mind Sculptor', 'ai3', { counters: { loyalty: 3 } });
    s.ai3Battlefield.push(walker);
    expect(attack(s, 'ai3', walker.instanceId).stack).toEqual([]);
  });
  it.each(['removed', 'phased', 'no longer attacking', 'different defender'])('rechecks attacking opponents at resolution: %s', changed => {
    let s = attack(setup());
    s = { ...s, ai2Battlefield: s.ai2Battlefield.flatMap(c => c.attacking ? changed === 'removed' ? []
      : [{ ...c, ...(changed === 'phased' ? { phasedOut: true } : changed === 'no longer attacking' ? { attacking: false } : { attackingPlayer: 'player' }) }] : [c]) };
    s = resolve(s); expect(tokens(s, 'ai')).toHaveLength(1); expect(tokens(s, 'ai2')).toHaveLength(0);
  });
  it('counts a creature entering attacking, but does not create another declaration trigger for it', () => {
    let s = attack(setup());
    s.ai2Battlefield = s.ai2Battlefield.filter(c => !c.attacking);
    s = applyMutations(s, [{ type: 'CREATE_TOKEN', controller: 'ai2', name: 'Soldier', custom: true,
      typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, amount: 1, attacking: true, defaultDefender: 'ai3', defender: 'ai3' }], 'ai2');
    expect(s.stack).toHaveLength(1);
    s = resolve(s); expect(tokens(s, 'ai2').filter(c => /Gold/.test(c.typeLine))).toHaveLength(1);
  });
  it('retains the enchanted player and trigger controller after the Aura moves or leaves', () => {
    let pending = attack(setup());
    const aura = pending.aiBattlefield.find(c => c.attachedToPlayer);
    const moved = { ...pending, aiBattlefield: pending.aiBattlefield.filter(c => c !== aura),
      playerBattlefield: [...pending.playerBattlefield, { ...aura, attachedToPlayer: 'player' }] };
    const s = resolve(moved);
    expect(tokens(s, 'ai')).toHaveLength(1); expect(tokens(s, 'ai2')).toHaveLength(1); expect(tokens(s, 'player')).toHaveLength(0);
    pending = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'graveyard' }], 'ai');
    expect(tokens(resolve(pending), 'ai2')).toHaveLength(1);
  });
  it('countering the trigger gives no rewards; a phased Aura cannot trigger', () => {
    const s = attack(setup()); s.stack[0] = { ...s.stack[0], countered: true };
    expect(tokens(resolve(s), 'ai')).toHaveLength(0);
    const base = setup(); base.aiBattlefield.find(c => c.attachedToPlayer).phasedOut = true;
    expect(attack(base).stack).toEqual([]);
  });
  it('Isshin adds one instance to the grouped trigger; Wulfgar needs its own creature attacking', () => {
    const base = setup(); base.aiBattlefield.push(card('Isshin, Two Heavens as One'));
    let s = attack(base); expect(s.stack).toHaveLength(2);
    s = resolve(resolve(s)); expect(tokens(s, 'ai')).toHaveLength(2); expect(tokens(s, 'ai2')).toHaveLength(2);
    base.aiBattlefield = base.aiBattlefield.filter(c => !c.name.startsWith('Isshin'));
    base.aiBattlefield.push(card('Wulfgar of Icewind Dale'));
    expect(attack(base).stack).toHaveLength(1);
    const own = setup('Curse of Vitality', 'ai2'); own.ai2Battlefield.push(card('Wulfgar of Icewind Dale', 'ai2'));
    expect(attack(own).stack).toHaveLength(2);
  });
  it('the same grouped cause also doubles a once-per-declaration attack trigger', () => {
    const s = setup(); s.ai2Battlefield.push(card('Karlach, Fury of Avernus', 'ai2'), card('Isshin, Two Heavens as One', 'ai2'));
    const pending = attack(s);
    expect(pending.stack.filter(i => i.card.originalCard?.name === 'Karlach, Fury of Avernus')).toHaveLength(2);
    expect(pending.stack.filter(i => i.card.originalCard?.name === 'Curse of Opulence')).toHaveLength(1);
  });
  it('uses each recipient\'s token, life and draw replacements', () => {
    for (const [name, helper] of [['Curse of Opulence', 'Doubling Season'], ['Curse of Vitality', "Alhammarret's Archive"], ['Curse of Verbosity', "Alhammarret's Archive"]]) {
      const base = setup(name); base.ai2Battlefield.push(card(helper, 'ai2'));
      const s = resolve(attack(base));
      if (name === 'Curse of Opulence') expect([tokens(s, 'ai').length, tokens(s, 'ai2').length]).toEqual([1, 2]);
      if (name === 'Curse of Vitality') expect([s.aiLife, s.ai2Life]).toEqual([42, 44]);
      if (name === 'Curse of Verbosity') expect([s.aiHand.length, s.ai2Hand.length]).toEqual([1, 2]);
    }
  });
  it('Bounty uses derived nonland types and leaves phased permanents tapped', () => {
    const base = setup('Curse of Bounty'), ring = base.ai2Battlefield.find(c => c.name === 'Sol Ring');
    base.playerBattlefield.push(card('Song of the Dryads', 'player', { attachedTo: ring.instanceId }));
    base.aiBattlefield.find(c => c.name === 'Sol Ring').phasedOut = true;
    const s = resolve(attack(base));
    expect(s.ai2Battlefield.find(c => c.instanceId === ring.instanceId).tapped).toBe(true);
    expect(s.aiBattlefield.find(c => c.name === 'Sol Ring').tapped).toBe(true);
  });
  it('a paused first draw retains the attacking opponent\'s reward through capture and every seat view', async () => {
    const base = human(setup('Curse of Verbosity', 'player'), 'player');
    base.playerGraveyard.push(card('Life from the Loam', 'player'));
    let s = resolve(attack(base)); expect(s.pendingResolutionChoice?.resumeKey).toBe('dredgeDraw');
    expect(s.ai2Hand).toHaveLength(0);
    s = await restore(s);
    for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s);
    s = answerResolutionChoice(s, 0);
    expect(s.playerHand[0].name).toBe('Life from the Loam'); expect(s.ai2Hand).toHaveLength(1);
    expect(s.playerLibrary).toHaveLength(5);
  });
  it('named scenarios preserve the player attachment; captured triggers retain recipients', async () => {
    const base = setup(); const named = await loadScenario(toScenario(base)); expect(named.warnings).toEqual([]);
    expect(named.state.aiBattlefield.find(c => c.name === 'Curse of Opulence').attachedToPlayer).toBe('ai3');
    let s = await restore(attack(named.state));
    for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s);
    s = resolve(s); expect(tokens(s, 'ai2')).toHaveLength(1);
  });
  it('reads an unstamped attacker in a legacy two-seat state', () => {
    const base = setup('Curse of Opulence', 'player', 'ai', 'player');
    let s = attack(twoSeatState({ ...base, turnOrder: ['player', 'ai'], seats: { player: { kind: 'ai' }, ai: { kind: 'ai' } } }), 'player');
    s.aiBattlefield = s.aiBattlefield.map(c => { const copy = { ...c }; delete copy.attackingPlayer; return copy; });
    s = resolve(s); expect(tokens(s, 'ai')).toHaveLength(1);
  });
  it('leaves an unsupported sibling instruction unclaimed', () => {
    const c = card('Curse of Opulence');
    c.rulesText += '\nWhenever enchanted player is attacked, create a Gold token. Each opponent attacking that player does the same. Then invent a rule.';
    const unknown = compileAbilities(c).at(-1); expect(enchantedAttackReward(unknown)).toBeNull();
    expect(decisionServedTrigger(unknown)).toBe(false);
  });
  it('Gold sacrifices for one mana without tapping, tap multipliers or tap triggers, including when tapped or sick', () => {
    const base = setup(); base.aiBattlefield.push(card('Mana Reflection'), card('Manabarbs'));
    let s = resolve(attack(base));
    const gold = { ...tokens(s, 'ai')[0], typeLine: 'Token Artifact Creature — Gold', summoningSickness: true };
    s.aiBattlefield = s.aiBattlefield.map(c => c.instanceId === gold.instanceId ? gold : c);
    const payment = solveManaPayment(parseManaCost('{G}'), {}, [gold], 0,
      { battlefield: s.aiBattlefield, allowTokenSelfSac: true, staticsMap: computeStatics(s) });
    expect(payment.ok).toBe(true); expect(payment.tapPlan[0]).toMatchObject({ noTap: true, sacrifice: true, produces: { G: 1 } });
    s = { ...s, aiBattlefield: applyManaTapPlan(s.aiBattlefield, payment.tapPlan) };
    expect(s.aiBattlefield.find(c => c.instanceId === gold.instanceId).tapped).toBe(false);
    s = applyTapPlanSacrifices(s, payment.tapPlan, 'ai');
    expect(tokens(s, 'ai')).toHaveLength(0); expect(s.aiLife).toBe(40); expect(s.stack).toEqual([]);
  });
  it('a tapped Gold with Jaheira can sacrifice, but cannot use its granted tap ability', () => {
    const base = setup(); base.aiBattlefield.push(card('Jaheira, Friend of the Forest'));
    const s = resolve(attack(base)), gold = { ...tokens(s, 'ai')[0], tapped: true };
    const p = solveManaPayment(parseManaCost('{G}'), {}, [gold], 0,
      { battlefield: s.aiBattlefield, allowTokenSelfSac: true, staticsMap: computeStatics(s) });
    expect(p.ok).toBe(true); expect(p.tapPlan[0]).toMatchObject({ noTap: true, sacrifice: true });
    const treasure = { ...gold, rulesText: '{T}, Sacrifice this token: Add one mana of any color.', typeLine: 'Token Artifact — Treasure' };
    expect(solveManaPayment(parseManaCost('{G}'), {}, [treasure], 0, { allowTokenSelfSac: true }).ok).toBe(false);
  });
});
