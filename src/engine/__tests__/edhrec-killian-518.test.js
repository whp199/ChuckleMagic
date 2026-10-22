// EDHREC cluster 518 — Killian, Ink Duelist: "Spells you cast that target a
// creature cost {2} less to cast." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-killian-518.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { effectiveCost, hasCostModifier, spellCostClauseOf } from '../statics';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { parseManaCost } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ki_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, action) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, ...action }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const price = (s, spell, who, selection) => { const c = effectiveCost(spell, parseManaCost(spell.manaCost), s, who, selection); return [c.generic, Object.entries(c.pips).filter(([, n]) => n).map(([k, n]) => k.repeat(n)).join('')]; };
const table = (who, over = {}) => {
  const foe = SEATS.find(s => s !== who), killian = card('Killian, Ink Duelist', who), wurm = card('Craw Wurm', foe);
  return { foe, killian, wurm, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [killian], [foe + 'Battlefield']: [wurm], ...over } };
};

describe('Killian, Ink Duelist (EDHREC cluster 518)', () => {
  it('reads the discount as one that needs a creature target', () => {
    const killian = card('Killian, Ink Duelist', 'ai'), line = killian.rulesText.split('\n')[2];
    expect(spellCostClauseOf(line)).toEqual({ types: [], who: 'you', zones: null, targetsCreature: true, amount: 2, sign: -1 });
    expect(hasCostModifier({ ...killian, rulesText: line })).toBe(true);
  });

  it.each(ENGINE)("%s: Murder aimed at an opponent's Craw Wurm costs {B}{B}, paid and resolved", who => {
    const murder = card('Murder', who);
    const { s, wurm, foe } = table(who, { [who + 'Hand']: [murder], [who + 'ManaPool']: pool({ B: 2 }) });
    const done = drain(cast(s, who, murder, { targetCardId: wurm.instanceId }));
    expect([done[foe + 'Graveyard'].map(c => c.name), done[who + 'Graveyard'].map(c => c.name), done[who + 'ManaPool'].B]).toEqual([['Craw Wurm'], ['Murder'], 0]);
  });

  it.each(ENGINE)("%s: Lightning Strike costs {R} at a creature, {1}{R} at a player — refused on {R} alone", who => {
    const strike = card('Lightning Strike', who);
    const { s, wurm, foe } = table(who, { [who + 'Hand']: [strike], [who + 'ManaPool']: pool({ R: 1 }) });
    expect([price(s, strike, who, { targetCardId: wurm.instanceId }), price(s, strike, who, { targetCardId: foe })]).toEqual([[0, 'R'], [1, 'R']]);
    const refused = cast(s, who, strike, { targetCardId: foe });
    expect([refused.stack.length, refused[who + 'Hand'].length, refused[who + 'ManaPool'].R]).toEqual([0, 1, 1]);
    const done = drain(cast(s, who, strike, { targetCardId: wurm.instanceId }));
    expect([done[foe + 'Battlefield'][0].damageMarked, done[who + 'ManaPool'].R]).toEqual([3, 0]);
  });

  it.each(ENGINE)('%s: the practice seat plans Pacifism on {W} alone, on the opposing Craw Wurm, and casts it', who => {
    const pacifism = card('Pacifism', who);
    const { s, wurm } = table(who, { [who + 'Hand']: [pacifism], [who + 'ManaPool']: pool({ W: 1 }) });
    // The plan is made from the seat's chair (its view), and read back for the table.
    const planned = swapAction((generateDummyActions(viewFor(s, who)).actions || []).find(a => a.type === 'CAST_SPELL'), who, 'ai');
    expect(planned).toMatchObject({ cardId: pacifism.instanceId, targetCardId: wurm.instanceId });
    const done = drain(cast(s, who, pacifism, { targetCardId: planned.targetCardId }));
    expect([done[who + 'Battlefield'].find(c => c.name === 'Pacifism')?.attachedTo, done[who + 'ManaPool'].W]).toEqual([wurm.instanceId, 0]);
    // Without Killian, {1}{W} is out of reach and nothing is planned.
    expect((generateDummyActions(viewFor({ ...s, [who + 'Battlefield']: [] }, who)).actions || []).some(a => a.type === 'CAST_SPELL')).toBe(false);
  });

  it('the human aims Pacifism at the Wurm for {W}', () => {
    const pacifism = card('Pacifism', 'player');
    const { s, wurm, foe } = table('player', { playerHand: [pacifism], playerManaPool: pool({ W: 1 }) });
    const done = drain(cast(human(s, 'player'), 'player', pacifism, { targetCardId: wurm.instanceId }));
    expect([done.playerBattlefield.find(c => c.name === 'Pacifism')?.attachedTo, done.playerManaPool.W, done[foe + 'Battlefield'].length]).toEqual([wurm.instanceId, 0, 1]);
  });

  it('a modal spell is cheaper only when a chosen mode targets a creature', () => {
    const { s, wurm } = table('ai');
    const command = card('Prismari Command', 'ai');
    expect([
      price(s, command, 'ai', { chosenModes: [0, 1], targetCardIds: [wurm.instanceId, 'ai'] }),
      price(s, command, 'ai', { chosenModes: [0, 1], targetCardIds: ['ai2', 'ai'] }),
      price(s, { ...command, modeTargets: [{ mode: 0, targetId: wurm.instanceId }, { mode: 2, targetId: 'ai' }] }, 'ai')
    ]).toEqual([[0, 'UR'], [1, 'UR'], [0, 'UR']]);
  });

  it('counts only creatures on the battlefield, only spells that target, only its controller', () => {
    const { s, wurm, foe } = table('ai');
    const bears = card('Grizzly Bears', 'ai'), scatter = card('Essence Scatter', 'ai'), murder = card('Murder', 'ai');
    // A creature SPELL is not a creature (CR 109.2); a creature spell's entry hint is not a target.
    expect(price({ ...s, stack: [{ instanceId: 'st1', card: card('Craw Wurm', foe), controller: foe }] }, scatter, 'ai', { targetCardId: 'st1' })).toEqual([1, 'U']);
    expect(price(s, bears, 'ai', { targetCardId: wurm.instanceId })).toEqual([1, 'G']);
    // An opponent's Killian discounts nothing of this seat's.
    expect(price(s, card('Murder', foe), foe, { targetCardId: wurm.instanceId })).toEqual([1, 'BB']);
    // A phased-out target is not on the battlefield; an overloaded spell has no targets.
    expect(price({ ...s, [foe + 'Battlefield']: [{ ...wurm, phasedOut: true }] }, murder, 'ai', { targetCardId: wurm.instanceId })).toEqual([1, 'BB']);
    expect(price(s, murder, 'ai', { isOverloaded: true })).toEqual([1, 'BB']);
  });

  it('before targets are chosen, only a spell that must target a creature is cheaper', () => {
    const { s } = table('ai');
    // Murder and Pacifism can't be cast without a creature target; Lightning
    // Strike and a modal spell can.
    expect(['Murder', 'Pacifism', 'Lightning Strike', 'Prismari Command'].map(name => price(s, card(name, 'ai'), 'ai')))
      .toEqual([[0, 'BB'], [0, 'W'], [1, 'R'], [1, 'UR']]);
  });

  it("totals the cost before reducing it (CR 601.2f): Thalia's {1} and Killian's {2} leave Lightning Strike at {R}", () => {
    const { s, wurm, foe } = table('ai');
    s[foe + 'Battlefield'].push(card('Thalia, Guardian of Thraben', foe));
    const strike = card('Lightning Strike', 'ai');
    expect([price(s, strike, 'ai', { targetCardId: wurm.instanceId }), price(s, strike, 'ai', { targetCardId: foe })]).toEqual([[0, 'R'], [2, 'R']]);
  });
});
