// EDHREC cluster 144 — intervening conditions: "At the beginning of …, if
// <condition>, <effect>" (and the other triggers that print one), read off
// this turn's trackers and the board — the life gained or lost this turn, a
// token created, a life total, a hand, the monarch, the creatures a player
// controls, a graveyard, the permanents you control but don't own, a colour
// or basic type on your side, the source's own counters — checked when the
// event happens and again as the trigger resolves. Every oracle string is
// real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-conditions-144.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { fireUpkeepEndTriggers, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent, pushSpellToStack } from '../events';
import { declareAttackers } from '../attackers';
import { toScenario, loadScenario } from '../../services/scenario';
import { boardTriggerCondition } from '../boardTriggerConditions';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side) => Array.from({ length: n }, () => card(name, side));
const ctx = () => ({ tokensData: [] });
const settle = s => {
  for (let i = 0; s.stack.length && i < 20; i++) {
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx());
    expect(r.handled, s.stack.at(-1).card.name).toBe(true);
    expect(r.requests, s.stack.at(-1).card.name).toBeUndefined();
    s = r.state;
  }
  return s;
};
const step = (s, event, active) => settle(fireUpkeepEndTriggers({ ...s, activePlayer: active, priorityPlayer: active,
  currentPhase: event === 'upkeep' ? 'upkeep' : 'end' }, event, active, ctx()).state);
const tokens = (s, seat) => (s[`${seat}Battlefield`] || []).filter(c => c.isToken);
const library = side => many('Island', 6, side);
const triggered = name => compileAbilities({ ...card(name), instanceId: 'x' }).filter(a => a.kind === 'triggered');

describe('144: the conditions are read', () => {
  it('splits each condition off its effect, with its number', () => {
    expect(boardTriggerCondition('if you gained 3 or more life this turn, draw a card')).toMatchObject({ kind: 'lifeGained', params: { min: 3 }, effect: 'draw a card' });
    expect(boardTriggerCondition('if a player lost 4 or more life this turn, you draw a card')).toMatchObject({ kind: 'lifeLost', params: { who: 'any', min: 4 } });
    expect(boardTriggerCondition('if you have exactly thirteen cards in your hand, you win the game')).toMatchObject({ kind: 'handExactly', params: { count: 13 } });
    expect(boardTriggerCondition('if this enchantment has twenty or more growth counters on it, you win the game')).toMatchObject({ kind: 'sourceCounters', params: { min: 20, counterType: 'growth' } });
    // EDHREC cluster 418 — Valakut is read now: a search's lands enter as one
    // batch (enterBattlefieldBatch), so each sees the others.
    expect(boardTriggerCondition('if you control at least five other Mountains, you may have this land deal 3 damage to any target')?.kind).toBe('otherTypeCountAtLeast');
    expect(boardTriggerCondition('if you have umpteen or more life, you win the game')).toBe(null);
    for (const n of ['The Gaffer', 'Resplendent Angel', 'Valkyrie Harbinger', "Y'shtola, Night's Blessed", 'Bennie Bracks, Zoologist', 'Felidar Sovereign',
      'Triskaidekaphile', 'Simic Ascendancy', 'Queen Marchesa', 'Keeper of the Accord', 'Ghirapur Orrery', 'Oversold Cemetery', 'Agent of Treachery',
      'Pyrohemia', 'Kederekt Parasite', 'Runaway Steam-Kin', 'Angel of Destiny']) {
      const conditioned = triggered(n).filter(a => a.interveningIf?.kind === 'boardTrigger');
      expect(conditioned, n).toHaveLength(1);
      expect(conditioned[0].effects.every(e => e.kind !== 'unparsed'), n).toBe(true);
    }
  });
  // EDHREC cluster 284 — both read now: decayed is enforced (combat.js, attackers.js)
  // and each seat's loyalty activations are tallied for the turn.
  it('reads Jadar (decayed enforced) and The Chain Veil (the per-seat loyalty tally)', () => {
    expect(triggered('Jadar, Ghoulcaller of Nephalia').some(a => a.effects.some(e => e.kind === 'unparsed'))).toBe(false);
    expect(triggered('The Chain Veil').some(a => a.effects.some(e => e.kind === 'unparsed'))).toBe(false);
  });
});

describe('144: this turn\'s tallies', () => {
  it('The Gaffer draws at any player\'s end step after 3 or more life gained, not after 2', () => {
    const base = fourSeatState({ ai2Battlefield: [card('The Gaffer')], ai2Library: library('ai2') });
    expect(step({ ...base, lifeGainedThisTurn: { ai2: 3 } }, 'endStep', 'ai3').ai2Hand).toHaveLength(1);
    expect(step({ ...base, lifeGainedThisTurn: { ai2: 2 } }, 'endStep', 'ai3').ai2Hand).toHaveLength(0);
  });
  it('Resplendent Angel and Valkyrie Harbinger make an Angel at 5 and 4 life gained', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Resplendent Angel'), card('Valkyrie Harbinger')], lifeGainedThisTurn: { ai2: 4 } });
    expect(tokens(step(s, 'endStep', 'ai2'), 'ai2')).toHaveLength(1);
    expect(tokens(step({ ...s, lifeGainedThisTurn: { ai2: 5 } }, 'endStep', 'ai2'), 'ai2').map(t => t.name)).toEqual(['Angel Token', 'Angel Token']);
  });
  it('Y\'shtola draws when any player — the controller too — lost 4 or more life this turn', () => {
    const s = fourSeatState({ ai2Battlefield: [card("Y'shtola, Night's Blessed")], ai2Library: library('ai2') });
    expect(step({ ...s, lifeLostThisTurn: { ai2: 4 } }, 'endStep', 'player').ai2Hand).toHaveLength(1);
    expect(step({ ...s, lifeLostThisTurn: { ai3: 3 } }, 'endStep', 'player').ai2Hand).toHaveLength(0);
  });
  it('Bennie Bracks draws at each end step after its controller created a token', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Bennie Bracks, Zoologist')], ai2Library: library('ai2') });
    expect(step({ ...s, tokensCreatedThisTurn: { ai2: 1 } }, 'endStep', 'ai').ai2Hand).toHaveLength(1);
    expect(step({ ...s, tokensCreatedThisTurn: { ai: 2 } }, 'endStep', 'ai').ai2Hand).toHaveLength(0);
  });
});

describe('144: life, hand and counters', () => {
  it('Felidar Sovereign wins at 40 or more life, not at 39', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Felidar Sovereign')] });
    expect(step({ ...s, ai2Life: 40 }, 'upkeep', 'ai2').gameOver).toMatchObject({ winner: 'ai2' });
    expect(step({ ...s, ai2Life: 39 }, 'upkeep', 'ai2').gameOver).toBeFalsy();
  });
  it('Triskaidekaphile wins with exactly thirteen cards in hand', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Triskaidekaphile')] });
    expect(step({ ...s, ai2Hand: many('Island', 13, 'ai2') }, 'upkeep', 'ai2').gameOver).toMatchObject({ winner: 'ai2' });
    expect(step({ ...s, ai2Hand: many('Island', 14, 'ai2') }, 'upkeep', 'ai2').gameOver).toBeFalsy();
  });
  it('Simic Ascendancy wins with twenty growth counters; Runaway Steam-Kin grows only below three counters', () => {
    const asc = card('Simic Ascendancy', 'ai2', { counters: { growth: 20 } });
    expect(step(fourSeatState({ ai2Battlefield: [asc] }), 'upkeep', 'ai2').gameOver).toMatchObject({ winner: 'ai2' });
    expect(step(fourSeatState({ ai2Battlefield: [{ ...asc, counters: { growth: 19 } }] }), 'upkeep', 'ai2').gameOver).toBeFalsy();
    const kin = counters => card('Runaway Steam-Kin', 'ai2', { counters: { '+1/+1': counters } });
    const cast = k => settle(pushSpellToStack(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [k] }),
      { instanceId: 'stack_bolt', card: card('Lightning Bolt'), controller: 'ai2', targetCardId: 'ai3' }, ctx()).state);
    const two = kin(2), three = kin(3);
    expect(cast(two).ai2Battlefield.find(c => c.instanceId === two.instanceId).counters['+1/+1']).toBe(3);
    expect(cast(three).ai2Battlefield.find(c => c.instanceId === three.instanceId).counters['+1/+1']).toBe(3);
  });
  it('Angel of Destiny: 15 over the starting life, each player it attacked this turn loses', () => {
    const angel = card('Angel of Destiny', 'ai2', { attackedSeatsThisTurn: ['ai3', 'player'], attackedPlayersThisTurn: ['ai3'] });
    const s = fourSeatState({ ai2Battlefield: [angel], startingLife: { player: 40, ai: 40, ai2: 40, ai3: 40 } });
    const won = step({ ...s, ai2Life: 55 }, 'endStep', 'ai2');
    expect(won.seats.ai3.eliminated).toBeTruthy();
    expect(won.seats.player.eliminated).toBeFalsy();
    expect(step({ ...s, ai2Life: 54 }, 'endStep', 'ai2').seats.ai3.eliminated).toBeFalsy();
  });
  it('Cosmos Elixir draws above the starting life total and gains 2 otherwise', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Cosmos Elixir')], ai2Library: library('ai2'), startingLife: { ai2: 40 } });
    const above = step({ ...s, ai2Life: 41 }, 'endStep', 'ai2');
    expect(above.ai2Hand).toHaveLength(1);
    expect(above.ai2Life).toBe(41);
    const at = step({ ...s, ai2Life: 40 }, 'endStep', 'ai2');
    expect(at.ai2Hand).toHaveLength(0);
    expect(at.ai2Life).toBe(42);
  });
});

describe('144: the board', () => {
  it('Queen Marchesa makes an Assassin only while an opponent is the monarch', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Queen Marchesa')] });
    expect(tokens(step({ ...s, monarch: 'ai3' }, 'upkeep', 'ai2'), 'ai2')).toHaveLength(1);
    expect(tokens(step({ ...s, monarch: 'ai2' }, 'upkeep', 'ai2'), 'ai2')).toHaveLength(0);
    expect(tokens(step({ ...s, monarch: null }, 'upkeep', 'ai2'), 'ai2')).toHaveLength(0);
  });
  it('Keeper of the Accord makes a Soldier at the end step of an opponent with more creatures', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Keeper of the Accord')], ai3Battlefield: many('Grizzly Bears', 2, 'ai3') });
    expect(tokens(step(s, 'endStep', 'ai3'), 'ai2')).toHaveLength(1);
    expect(tokens(step(s, 'endStep', 'player'), 'ai2')).toHaveLength(0);
  });
  it('Ghirapur Orrery: the player whose upkeep it is draws three from an empty hand', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Ghirapur Orrery')], ai3Library: library('ai3'), ai3Hand: [] });
    const drew = step(s, 'upkeep', 'ai3');
    expect(drew.ai3Hand).toHaveLength(3);
    expect(drew.ai2Hand).toHaveLength(0);
    expect(step({ ...s, ai3Hand: [card('Opt', 'ai3')] }, 'upkeep', 'ai3').ai3Hand).toHaveLength(1);
  });
  it('Oversold Cemetery returns a creature card with four in the graveyard, not three', () => {
    const s = n => fourSeatState({ ai2Battlefield: [card('Oversold Cemetery')], ai2Graveyard: many('Grizzly Bears', n, 'ai2') });
    expect(step(s(4), 'upkeep', 'ai2').ai2Hand).toHaveLength(1);
    expect(step(s(3), 'upkeep', 'ai2').ai2Hand).toHaveLength(0);
  });
  it('Agent of Treachery draws three with three permanents it does not own', () => {
    const stolen = many('Grizzly Bears', 3, 'ai3').map(c => ({ ...c, owner: 'ai3' }));
    const s = fourSeatState({ ai2Battlefield: [card('Agent of Treachery'), ...stolen], ai2Library: library('ai2') });
    expect(step(s, 'endStep', 'ai2').ai2Hand).toHaveLength(3);
    expect(step({ ...s, ai2Battlefield: s.ai2Battlefield.slice(0, 3) }, 'endStep', 'ai2').ai2Hand).toHaveLength(0);
  });
  it('Pyrohemia is sacrificed at an end step with no creature on the battlefield', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Pyrohemia')] });
    expect(step(s, 'endStep', 'ai3').ai2Battlefield).toHaveLength(0);
    expect(step({ ...s, ai3Battlefield: [card('Grizzly Bears', 'ai3')] }, 'endStep', 'ai3').ai2Battlefield).toHaveLength(1);
  });
  it('Valakut is read (EDHREC cluster 418)', () => {
    expect(triggered('Valakut, the Molten Pinnacle').some(a => a.effects.some(e => e.kind === 'unparsed'))).toBe(false);
  });
  it('Kederekt Parasite pings the drawing opponent while its controller has a red permanent', () => {
    const s = red => fourSeatState({ ai2Battlefield: [card('Kederekt Parasite'), ...(red ? [card('Hill Giant')] : [])], ai3Library: library('ai3') });
    const draw = st => settle(applyMutations(st, [{ type: 'DRAW_CARDS', controller: 'ai3', amount: 1 }], 'ai3', { ...ctx(), forceStackTriggers: true }));
    expect(draw(s(true)).ai3Life).toBe(39);
    expect(draw(s(false)).ai3Life).toBe(40);
  });
});

describe('144: "that player" and the audit', () => {
  it('Horn of Greed and Forced Fruition: "that player draws" is the player whose event it is', () => {
    const horn = fourSeatState({ ai2Battlefield: [card('Horn of Greed')], ai3Library: library('ai3') });
    const forest = card('Forest', 'ai3');
    const played = settle(emitEvent(horn, { type: 'landPlayed', controller: 'ai3', subject: forest }, ctx()).state);
    expect(played.ai3Hand).toHaveLength(1);
    expect(played.ai2Hand || []).toHaveLength(0);
    const fruition = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai2Battlefield: [card('Forced Fruition')], ai3Library: many('Island', 8, 'ai3') });
    const cast = settle(pushSpellToStack(fruition, { instanceId: 'stack_opt', card: card('Opt', 'ai3'), controller: 'ai3' }, ctx()).state);
    expect(cast.ai3Hand.length).toBeGreaterThanOrEqual(7);
  });
  it('a condition read beside an unread effect is not credited: Claim Jumper', () => {
    // EDHREC cluster 161 — Ocelot Pride's city's-blessing copies and Witch of
    // the Moors' "and you return …" now read whole, so both are credited.
    for (const [n, served] of [['Ocelot Pride', true], ['Witch of the Moors', true], ['Claim Jumper', false]]) {
      const conditioned = triggered(n).filter(a => a.interveningIf?.kind === 'boardTrigger');
      expect(conditioned, n).toHaveLength(1);
      expect(decisionServedTrigger(conditioned[0]), n).toBe(served);
    }
    expect(decisionServedTrigger(triggered('The Gaffer')[0])).toBe(true);
  });
});

describe('144: the human\'s questions (found by the drive)', () => {
  it('a "may … deal N damage to any target" offers a way out; the practice seat never hits its own permanents with it', () => {
    // Where Ancients Tread: a 6-power creature enters under its controller.
    const stackValakut = side => {
      const fresh = card('Colossal Dreadmaw', side);
      const s0 = fourSeatState({ activePlayer: side, priorityPlayer: side, [`${side}Battlefield`]: [card('Where Ancients Tread', side)], [`${side}Hand`]: [fresh] });
      return applyMutations(s0, [{ type: 'MOVE_CARD', cardId: fresh.instanceId, to: 'battlefield', controller: side }], side, { ...ctx(), forceStackTriggers: true });
    };
    const mine = human(stackValakut('player'), 'player');
    const r = resolveScriptedItem(mine, mine.stack.at(-1), ctx());
    const pick = (r.requests || []).find(q => q.type === 'chooseOne');
    expect(pick.labels.at(-1)).toBe('Deal no damage');
    expect(pick.optionMutations.at(-1)).toEqual([]);
    const lonely = stackValakut('ai2');
    const alone = { ...lonely, seats: { ...lonely.seats, player: { ...lonely.seats.player, eliminated: { reason: 'life' } },
      ai: { ...lonely.seats.ai, eliminated: { reason: 'life' } }, ai3: { ...lonely.seats.ai3, eliminated: { reason: 'life' } } } };
    const after = resolveScriptedItem(alone, alone.stack.at(-1), ctx());
    expect(after.state.ai2Life).toBe(40);
    // …nor its own creature, the only permanent left to aim at.
    expect(after.state.ai2Battlefield.every(c => !(c.damage > 0) && !(c.damageMarked > 0))).toBe(true);
    expect(after.state.logHistory.at(-2) + after.state.logHistory.at(-1)).toMatch(/declines/);
  });
  it('Kederekt Parasite\'s question carries the drawing player', () => {
    const d = human(fourSeatState({ playerBattlefield: [card('Kederekt Parasite', 'player'), card('Hill Giant', 'player')], ai3Library: library('ai3') }), 'player');
    const drawn = applyMutations(d, [{ type: 'DRAW_CARDS', controller: 'ai3', amount: 1 }], 'ai3', { ...ctx(), forceStackTriggers: true });
    const q = resolveScriptedItem(drawn, drawn.stack.at(-1), ctx()).requests?.find(r => r.type === 'mayGate');
    expect(q.eventFacts).toMatchObject({ subjectController: 'ai3' });
    expect(q.effectText).toMatch(/\(that player: AI3\)$/);
  });
});

describe('144: the review', () => {
  // EDHREC cluster 351 — Fevered Visions' conditional damage is read now (damageStepOwnerIf).
  it('a read condition reaches the stack and, read whole since cluster 161, resolves (Ocelot Pride); Fevered Visions\' conditional damage is read since cluster 351', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'end', ai2Battlefield: [card('Ocelot Pride')], lifeGainedThisTurn: { ai2: 1 } });
    const fired = fireUpkeepEndTriggers(s, 'endStep', 'ai2', ctx()).state;
    expect(fired.stack).toHaveLength(1);
    expect(resolveScriptedItem(fired, fired.stack.at(-1), ctx()).handled).toBe(true);
    const visions = triggered('Fevered Visions')[0];
    expect(visions.effects.map(e => e.kind)).toEqual(['draw', 'damageStepOwnerIf']);
  });
  it('attacking a planeswalker is not attacking its controller (Angel of Destiny\'s players)', () => {
    const angel = card('Angel of Destiny', 'ai2'), teferi = card('Teferi, Hero of Dominaria', 'ai3', { counters: { loyalty: 4 } });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'declareAttackers', ai2Battlefield: [angel], ai3Battlefield: [teferi] });
    const at = declareAttackers(s, 'ai2', [{ cardId: angel.instanceId, walkerId: teferi.instanceId, defender: 'ai3' }], {}).state;
    const attacker = at.ai2Battlefield.find(c => c.instanceId === angel.instanceId);
    expect(attacker.attackedSeatsThisTurn).toEqual(['ai3']);
    expect(attacker.attackedPlayersThisTurn || []).toEqual([]);
  });
  it('a saved game keeps each seat\'s starting life and the turn\'s tallies the conditions read', async () => {
    const s = fourSeatState({ startingLife: { player: 30, ai: 40, ai2: 40, ai3: 50 },
      lifeGainedThisTurn: { player: 0, ai: 0, ai2: 3, ai3: 0 }, tokensCreatedThisTurn: { player: 0, ai: 0, ai2: 1, ai3: 0 },
      attackedWithThisTurn: { player: 0, ai: 0, ai2: 2, ai3: 0 } });
    for (const mode of ['capture', undefined]) {
      const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, mode ? { mode } : {}))));
      expect(loaded.state.startingLife, mode || 'scenario').toEqual({ player: 30, ai: 40, ai2: 40, ai3: 50 });
      expect(loaded.state.lifeGainedThisTurn?.ai2, mode || 'scenario').toBe(3);
      expect(loaded.state.tokensCreatedThisTurn?.ai2, mode || 'scenario').toBe(1);
      expect(loaded.state.attackedWithThisTurn?.ai2, mode || 'scenario').toBe(2);
    }
  });
});

describe('144: conditions the damage template used to drop', () => {
  it('Roiling Vortex hits a player whose spell was cast without mana, not one who paid', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai2Battlefield: [card('Roiling Vortex')] });
    const cast = manaSpent => settle(pushSpellToStack(s, { instanceId: 'stack_opt', card: card('Opt', 'ai3'), controller: 'ai3', manaSpent }, ctx()).state);
    expect(cast(false).ai3Life).toBe(35);
    expect(cast(true).ai3Life).toBe(40);
  });
  it('Grab the Prize\'s damage waits on the discarded card, so it is not read as unconditional', () => {
    const spell = compileAbilities({ ...card('Grab the Prize'), instanceId: 'x' }).find(a => a.kind === 'spell');
    // EDHREC cluster 419 — read now as the condition it is, on the cost's discard.
    expect(spell.effects.map(e => e.kind)).toEqual(['draw', 'conditional']);
    expect(spell.effects[1].condition).toEqual({ kind: 'costDiscardedType', type: 'land', negate: true });
  });
});
