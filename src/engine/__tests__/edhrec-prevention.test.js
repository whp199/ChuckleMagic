// EDHREC cluster 118 — the prevention family, past the fixed top 1,000. The
// static lines (Iroas, Dolmen Gate, Glacial Chasm, Crystal Barricade, Fog
// Bank; Frenzied Baloth's and Questing Beast's "can't be prevented") and the
// "this turn" spells (Obscuring Haze from opponents' creatures, the Spider and
// Elf fogs from creatures without the subtype, Riot Control and Selfless
// Squire to their controller) all meet damage in the one replacement layer,
// combat and noncombat alike. Every oracle string is the fixture's Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prevention.json';
import { podState } from './precon-helpers';
import { replaceDamageAmount, hasReplacementEffect } from '../replacements';
import { resolveCombatDamageStep } from '../combatDamage';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner = 'ai', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`missing fixture card ${name}`);
  return { ...printed, instanceId: `${owner}_${name.replace(/\W+/g, '_')}_${++seq}`, owner, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const table = (over = {}) => ({ ...podState(), activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'declareBlockers',
  blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });
const attacker = (name, side, defender, over = {}) => card(name, side, { attacking: true, attackingPlayer: defender, tapped: true, ...over });
// One damage event through the layer: 3 from `source` to a player or a permanent.
const hit = (s, source, { to = null, player = 'ai', combat = true, amount = 3 } = {}) => replaceDamageAmount(s, {
  amount, sourceCard: source, sourceSide: source?.owner, isCombat: combat,
  targetKind: to ? 'permanent' : 'player', targetSide: to ? to.owner : player, targetCard: to, targetAttacking: !!to?.attacking
}).amount;
const cast = (s, side, c, action = {}) => {
  const view = viewFor({ ...s, [`${side}Hand`]: [c], priorityPlayer: side }, side);
  const state = fromView(applyAiAction(view, swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, ...action }, side, 'ai'), { tokensData: [] }).state, side);
  let done = state;
  while (done.stack.length) done = resolveScriptedItem(done, done.stack.at(-1), { tokensData: [] }).state;
  return done;
};

describe('the static lines', () => {
  it('Iroas prevents all damage to its controller\'s attacking creatures — not to its blockers, not to its other creatures', () => {
    const iroas = card('Iroas, God of Victory', 'ai2'), bears = attacker('Grizzly Bears', 'ai2', 'ai'), home = card('Grizzly Bears', 'ai2');
    const bolt = card('Lightning Bolt', 'ai'), dragon = card('Shivan Dragon', 'ai');
    const s = table({ ai2Battlefield: [iroas, bears, home], aiBattlefield: [dragon] });
    expect(hit(s, dragon, { to: bears })).toBe(0);
    expect(hit(s, bolt, { to: bears, combat: false })).toBe(0);
    expect(hit(s, dragon, { to: home })).toBe(3);
    expect(hasReplacementEffect(iroas)).toBe(true);
  });

  it('Dolmen Gate prevents only COMBAT damage to attacking creatures', () => {
    const gate = card('Dolmen Gate', 'ai2'), bears = attacker('Grizzly Bears', 'ai2', 'ai'), dragon = card('Shivan Dragon', 'ai'), bolt = card('Lightning Bolt', 'ai');
    const s = table({ ai2Battlefield: [gate, bears], aiBattlefield: [dragon] });
    expect(hit(s, dragon, { to: bears })).toBe(0);
    expect(hit(s, bolt, { to: bears, combat: false })).toBe(3);
  });

  it('Glacial Chasm prevents all damage to its controller, and none to their creatures', () => {
    const chasm = card('Glacial Chasm', 'ai'), bears = card('Grizzly Bears', 'ai'), dragon = card('Shivan Dragon', 'ai2'), bolt = card('Lightning Bolt', 'ai2');
    const s = table({ aiBattlefield: [chasm, bears], ai2Battlefield: [dragon] });
    expect(hit(s, dragon, { player: 'ai' })).toBe(0);
    expect(hit(s, bolt, { player: 'ai', combat: false })).toBe(0);
    expect(hit(s, dragon, { player: 'ai3' })).toBe(3);
    expect(hit(s, dragon, { to: bears })).toBe(3);
  });

  it('Crystal Barricade prevents noncombat damage to its controller\'s OTHER creatures only', () => {
    const wall = card('Crystal Barricade', 'ai'), bears = card('Grizzly Bears', 'ai'), bolt = card('Lightning Bolt', 'ai2'), dragon = card('Shivan Dragon', 'ai2');
    const s = table({ aiBattlefield: [wall, bears], ai2Battlefield: [dragon] });
    expect(hit(s, bolt, { to: bears, combat: false })).toBe(0);
    expect(hit(s, bolt, { to: wall, combat: false })).toBe(3);
    expect(hit(s, dragon, { to: bears })).toBe(3);
  });

  it('Fog Bank prevents combat damage to and by itself, and nothing else', () => {
    const bank = card('Fog Bank', 'ai'), dragon = attacker('Shivan Dragon', 'ai2', 'ai'), bolt = card('Lightning Bolt', 'ai2'), bears = card('Grizzly Bears', 'ai');
    const s = table({ aiBattlefield: [bank, bears], ai2Battlefield: [dragon] });
    expect(hit(s, dragon, { to: bank })).toBe(0);
    expect(hit(s, bank, { to: dragon })).toBe(0);
    expect(hit(s, bolt, { to: bank, combat: false })).toBe(3);
    expect(hit(s, dragon, { to: bears })).toBe(3);
  });

  it('a blocked attacker into Fog Bank deals and takes nothing in a real combat damage step', () => {
    const dragon = attacker('Shivan Dragon', 'ai2', 'ai', { blockedBy: [] }), bank = card('Fog Bank', 'ai');
    dragon.blockedBy = [bank.instanceId]; bank.blocking = dragon.instanceId;
    const done = resolveCombatDamageStep(table({ ai2Battlefield: [dragon], aiBattlefield: [bank] }));
    expect(done.aiBattlefield.find(c => c.name === 'Fog Bank').damageMarked || 0).toBe(0);
    expect(done.ai2Battlefield.find(c => c.name === 'Shivan Dragon').damageMarked || 0).toBe(0);
  });

  it('"Combat damage can\'t be prevented" (Frenzied Baloth) beats Fog Bank; Questing Beast only for its controller\'s creatures', () => {
    const bank = card('Fog Bank', 'ai'), dragon = attacker('Shivan Dragon', 'ai2', 'ai');
    const baloth = card('Frenzied Baloth', 'ai3');
    expect(hit(table({ aiBattlefield: [bank], ai2Battlefield: [dragon], ai3Battlefield: [baloth] }), dragon, { to: bank })).toBe(3);
    const beast = card('Questing Beast', 'ai2');
    const s = table({ aiBattlefield: [bank], ai2Battlefield: [dragon, beast] });
    expect(hit(s, dragon, { to: bank })).toBe(3);
    expect(hit(s, bank, { to: dragon })).toBe(0);
    expect(hasReplacementEffect(card('Sunspine Lynx'))).toBe(true);
  });
});

describe('the "this turn" spells', () => {
  it('Obscuring Haze prevents damage from creatures its caster\'s opponents control, combat or not, for the turn', () => {
    const dragon = attacker('Shivan Dragon', 'ai2', 'ai'), mine = card('Grizzly Bears', 'ai');
    const s = cast(table({ ai2Battlefield: [dragon], aiBattlefield: [mine], aiManaPool: { G: 3 } }), 'ai', card('Obscuring Haze', 'ai'), { payMana: { G: 3 } });
    expect(s.combatPreventionEffects).toHaveLength(1);
    expect(hit(s, dragon, { player: 'ai' })).toBe(0);
    expect(hit(s, dragon, { to: mine, combat: false })).toBe(0);
    expect(hit(s, mine, { player: 'ai2' })).toBe(3);
    expect(s.logHistory.join('\n')).toMatch(/\[Prevention\] "Obscuring Haze": damage from creatures AI's opponents control is prevented this turn\./);
  });

  it('Arachnogenesis makes a Spider per creature attacking its caster and fogs everything that is not a Spider', () => {
    const a = attacker('Shivan Dragon', 'ai2', 'ai'), b = attacker('Grizzly Bears', 'ai2', 'ai'), c = attacker('Grizzly Bears', 'ai3', 'player');
    const s = cast(table({ ai2Battlefield: [a, b], ai3Battlefield: [c], aiManaPool: { G: 3 } }), 'ai', card('Arachnogenesis', 'ai'), { payMana: { G: 3 } });
    const spiders = s.aiBattlefield.filter(t => t.isToken);
    expect(spiders).toHaveLength(2);
    expect(spiders[0]).toMatchObject({ power: 1, toughness: 2 });
    expect(hit(s, a, { player: 'ai' })).toBe(0);
    expect(hit(s, spiders[0], { to: a })).toBe(3);
    expect(hit(s, a, { player: 'ai', combat: false })).toBe(3);
  });

  it('Galadhrim Ambush makes an Elf per attacking creature and fogs everything that is not an Elf', () => {
    const a = attacker('Shivan Dragon', 'ai2', 'ai'), c = attacker('Grizzly Bears', 'ai3', 'player'), elf = card('Llanowar Elves', 'ai');
    const s = cast(table({ ai2Battlefield: [a], ai3Battlefield: [c], aiBattlefield: [elf], aiManaPool: { G: 4 } }), 'ai', card('Galadhrim Ambush', 'ai'), { payMana: { G: 4 } });
    expect(s.aiBattlefield.filter(t => t.isToken)).toHaveLength(2);
    expect(hit(s, a, { player: 'ai' })).toBe(0);
    expect(hit(s, elf, { player: 'ai2' })).toBe(3);
  });

  it('Riot Control gains a life per opposing creature and prevents all damage to its caster this turn', () => {
    const d = card('Shivan Dragon', 'ai2'), b = card('Grizzly Bears', 'ai3'), bolt = card('Lightning Bolt', 'ai3');
    const s = cast(table({ ai2Battlefield: [d], ai3Battlefield: [b], aiManaPool: { W: 3 } }), 'ai', card('Riot Control', 'ai'), { payMana: { W: 3 } });
    expect(s.aiLife).toBe(42);
    expect(hit(s, d, { player: 'ai' })).toBe(0);
    expect(hit(s, bolt, { player: 'ai', combat: false })).toBe(0);
    expect(hit(s, d, { player: 'ai3' })).toBe(3);
  });

  it('Selfless Squire\'s entry prevents all damage to its controller this turn', () => {
    const squire = card('Selfless Squire', 'ai'), d = card('Shivan Dragon', 'ai2');
    let s = emitEvent(table({ aiBattlefield: [squire], ai2Battlefield: [d] }), { type: 'etb', controller: 'ai', subject: squire }).state;
    while (s.stack.length) s = resolveScriptedItem(s, s.stack.at(-1), { tokensData: [] }).state;
    expect(hit(s, d, { player: 'ai' })).toBe(0);
    expect(hit(s, d, { player: 'ai3' })).toBe(3);
  });

  it('the prevention reaches a real damage mutation', () => {
    const d = card('Shivan Dragon', 'ai2');
    let s = cast(table({ ai2Battlefield: [d], aiManaPool: { W: 3 } }), 'ai', card('Riot Control', 'ai'), { payMana: { W: 3 } });
    s = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai', amount: -5, isDamage: true, sourceCard: d, sourceSide: 'ai2' }], 'ai2', {});
    expect(s.aiLife).toBe(41);
  });
});
