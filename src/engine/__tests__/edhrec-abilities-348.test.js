import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-abilities-348.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack, emitEvent } from '../events';
import { enterBattlefield } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { effectiveTypeLine } from '../replacements';
import { cardColors } from '../colors';
import { runCleanupStep } from '../cleanupStep';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ab_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const cast = (s, who, name, extra = {}) => drain(pushSpellToStack(s, spellItem(card(name, who), who, extra)).state);
const flies = (s, c) => hasKeywordWithStatics(c, 'flying', computeStatics(s));
const endTurn = s => runCleanupStep({ ...s, stack: [] });

describe('the reads (EDHREC cluster 348)', () => {
  it('reads each loss of all abilities', () => {
    expect(compiledSpellEffects(card('Turn to Frog', 'ai'))[0].effects).toMatchObject([{ kind: 'loseAbilities', scope: 'target', power: 1, toughness: 1, color: 'blue', subtype: 'Frog' }]);
    expect(compiledSpellEffects(card('Ovinize', 'ai'))[0].effects).toMatchObject([{ kind: 'loseAbilities', scope: 'target', power: 0, toughness: 1 }]);
    expect(compiledSpellEffects(card('Sudden Spoiling', 'ai'))[0].effects).toMatchObject([{ kind: 'loseAbilities', scope: 'targetPlayer', power: 0, toughness: 2 }]);
    expect(compiledSpellEffects(card("Polymorphist's Jest", 'ai'))[0].effects).toMatchObject([{ kind: 'loseAbilities', scope: 'targetPlayer', subtype: 'Frog' }]);
    expect(compileAbilities(card('Merfolk Trickster', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'tapTarget' }, { kind: 'loseAbilities', scope: 'it' }]);
  });
});

describe('abilities lost until end of turn (EDHREC cluster 348)', () => {
  it.each(ENGINE)("%s: Turn to Frog makes an opponent's Serra Angel a 1/1 blue Frog without flying, until end of turn", who => {
    const foe = othersOf(who)[0], angel = card('Serra Angel', foe);
    const s = cast(board(who, { [foe + 'Battlefield']: [angel] }), who, 'Turn to Frog', { targetCardId: angel.instanceId });
    const frog = on(s, foe, angel), statics = computeStatics(s);
    expect(effectiveStats(s, frog)).toMatchObject({ power: 1, toughness: 1 });
    expect(flies(s, frog)).toBe(false);
    expect(effectiveTypeLine(frog, statics)).toMatch(/Creature — Frog$/);
    expect([...cardColors(frog, statics)]).toEqual(['blue']);
    const t = endTurn(s), again = on(t, foe, angel);
    expect(effectiveStats(t, again)).toMatchObject({ power: 4, toughness: 4 });
    expect(flies(t, again)).toBe(true);
  });

  it.each(ENGINE)("%s: Sudden Spoiling blanks a player's creatures: the anthem stops and the dragon can't firebreathe", who => {
    const foe = othersOf(who)[1], marshal = card('Benalish Marshal', foe), bears = card('Grizzly Bears', foe), dragon = card('Shivan Dragon', foe);
    const mine = card('Grizzly Bears', who);
    const s = cast(board(who, { [foe + 'Battlefield']: [marshal, bears, dragon], [who + 'Battlefield']: [mine] }), who, 'Sudden Spoiling', { targetCardId: foe });
    [marshal, bears, dragon].forEach(c => expect(effectiveStats(s, on(s, foe, c))).toMatchObject({ power: 0, toughness: 2 }));
    expect(activatableAbilities(on(s, foe, dragon), computeStatics(s))).toHaveLength(0);
    expect(effectiveStats(s, on(s, who, mine))).toMatchObject({ power: 2, toughness: 2 });
  });

  it.each(ENGINE)("%s: Polymorphist's Jest turns a player's creatures into 1/1 Frogs; a Giant Growth after it still counts", who => {
    const foe = othersOf(who)[2], dragon = card('Shivan Dragon', foe), elves = card('Llanowar Elves', foe);
    let s = cast(board(who, { [foe + 'Battlefield']: [dragon, elves] }), who, "Polymorphist's Jest", { targetCardId: foe });
    expect(effectiveTypeLine(on(s, foe, elves), computeStatics(s))).toMatch(/— Frog$/);
    s = cast(s, foe, 'Giant Growth', { targetCardId: dragon.instanceId });
    expect(effectiveStats(s, on(s, foe, dragon))).toMatchObject({ power: 4, toughness: 4 });
    expect(flies(s, on(s, foe, dragon))).toBe(false);
  });

  it.each(ENGINE)("%s: Merfolk Trickster taps an opponent's Serra Angel and blanks it until end of turn", who => {
    const foe = othersOf(who)[0], angel = card('Serra Angel', foe);
    const stacked = enterBattlefield(board(who, { [foe + 'Battlefield']: [angel] }), card('Merfolk Trickster', who), who, { forceStackTriggers: true });
    const item = { ...stacked.stack.at(-1), targetCardId: angel.instanceId };
    const s = drain({ ...stacked, stack: [...stacked.stack.slice(0, -1), item] });
    expect(on(s, foe, angel).tapped).toBe(true);
    expect(flies(s, on(s, foe, angel))).toBe(false);
    expect(effectiveStats(s, on(s, foe, angel))).toMatchObject({ power: 4, toughness: 4 });
    expect(flies(endTurn(s), on(endTurn(s), foe, angel))).toBe(true);
  });

  it.each(ENGINE)("%s: Azure Beastbinder's attack blanks an opponent's Sol Ring until its controller's next turn", who => {
    const foe = othersOf(who)[0], ring = card('Sol Ring', foe), binder = card('Azure Beastbinder', who, { attacking: true });
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [binder], [foe + 'Battlefield']: [ring] }),
      { type: 'attack', controller: who, subject: binder, payload: { defender: foe, firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);
    const statics = computeStatics(s);
    expect(statics.get(ring.instanceId)?.losesAbilities).toBe(true);
    // The end of this turn keeps it; the loss lasts until its caster's next turn.
    expect(computeStatics(endTurn(s)).get(ring.instanceId)?.losesAbilities).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 348)', () => {
  it("aims Turn to Frog at an engine seat's Shivan Dragon", () => {
    const dragon = card('Shivan Dragon', 'ai');
    const s = human(board('player', { aiBattlefield: [dragon] }), 'player');
    const done = cast(s, 'player', 'Turn to Frog', { targetCardId: dragon.instanceId });
    expect(effectiveStats(done, on(done, 'ai', dragon))).toMatchObject({ power: 1, toughness: 1 });
    expect(activatableAbilities(on(done, 'ai', dragon), computeStatics(done))).toHaveLength(0);
  });
});
