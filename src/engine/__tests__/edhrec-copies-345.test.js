import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-copies-345.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { emitEvent, pushSpellToStack } from '../events';
import { usedTriggerModes, triggerModeSource } from '../triggerModeHistory';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, extra = {}) => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', rulesText: '', isToken: true, colors: ['W'], instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const triggered = c => compileAbilities(c).find(a => a.kind === 'triggered');
const foeOf = who => SEATS.find(s => s !== who);

describe('the reads (EDHREC cluster 345)', () => {
  it('reads each copy', () => {
    expect(triggered(card('Silent Hallcreeper', 'ai'))).toMatchObject({ modeOncePerTurn: true, modeOnceEver: true });
    expect(compiledSpellEffects(card('For the Common Good', 'ai'))[0].effects.map(e => e.kind)).toEqual(['tokenCopyOfTarget', 'massGrantUntilNextTurn', 'life']);
    expect(triggered(card('Sunfrill Imitator', 'ai')).effects).toMatchObject([{ kind: 'becomeCopyOfTarget', target: 'another Dinosaur creature you control', keepName: true, keepOwnAbility: true, targetMin: 0 }]);
    expect(triggered(card('Irma, Part-Time Mutant', 'ai')).effects.map(e => e.kind)).toEqual(['becomeCopyOfTarget', 'counter']);
  });
});

describe('copies (EDHREC cluster 345)', () => {
  it.each(ENGINE)('%s: Silent Hallcreeper chooses each mode once, even across turns', who => {
    const creeper = card('Silent Hallcreeper', who), foe = foeOf(who);
    const hit = s => drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject: on(s, who, creeper), payload: { damage: 1, defender: foe } }, { forceStackTriggers: true }).state);
    let s = hit(board(who, { [who + 'Battlefield']: [creeper, card('Grizzly Bears', who)] }));
    const source = { triggerContext: {}, card: { originalCard: on(s, who, creeper), ability: triggered(creeper) } };
    expect(usedTriggerModes(s, triggerModeSource(source))).toHaveLength(1);
    s = hit({ ...s, turnNumber: (s.turnNumber || 1) + 4 });
    const used = usedTriggerModes(s, triggerModeSource(source));
    expect(used).toHaveLength(2);
    expect(new Set(used).size).toBe(2);
  });

  it.each(ENGINE)('%s: For the Common Good copies a token X times, then every token is indestructible and counts for life', who => {
    const soldier = token(who);
    const s = drain(pushSpellToStack(board(who, { [who + 'Battlefield']: [soldier], [who + 'Life']: 40 }),
      spellItem(card('For the Common Good', who, { xValue: 2 }), who, { targetCardId: soldier.instanceId })).state);
    const tokens = s[who + 'Battlefield'].filter(c => c.isToken);
    expect(tokens).toHaveLength(3);
    expect(tokens.every(c => (c.nextTurnGrants || []).some(g => g.keyword === 'indestructible'))).toBe(true);
    expect(s[who + 'Life']).toBe(43);
  });

  it.each(ENGINE)("%s: Sunfrill Imitator becomes its controller's best other Dinosaur as it attacks, keeping its name and ability", who => {
    const sunfrill = card('Sunfrill Imitator', who, { attacking: true, tapped: true }), dreadmaw = card('Colossal Dreadmaw', who), bears = card('Grizzly Bears', who);
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [sunfrill, dreadmaw, bears] }),
      { type: 'attack', controller: who, subject: sunfrill, payload: { defender: foeOf(who), firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);
    const copied = on(s, who, sunfrill);
    expect(copied.name).toBe('Sunfrill Imitator');
    expect(effectiveStats(s, copied)).toMatchObject({ power: 6, toughness: 6 });
    expect(copied.rulesText).toMatch(/you may have it become a copy of another target Dinosaur/);
  });

  it.each(ENGINE)("%s: Irma becomes a copy of another creature, keeps her name, and gets a +1/+1 counter", who => {
    const irma = card('Irma, Part-Time Mutant', who), giant = card('Hill Giant', who);
    const s = drain(beginPhaseTriggers({ ...board(who, { [who + 'Battlefield']: [irma, giant] }), currentPhase: 'beginCombat', phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
    const copied = on(s, who, irma);
    expect(copied.name).toBe('Irma, Part-Time Mutant');
    expect(copied.counters['+1/+1']).toBe(1);
    expect(effectiveStats(s, copied)).toMatchObject({ power: 4, toughness: 4 });
  });
});

describe('the human decides (EDHREC cluster 345)', () => {
  it("may decline Sunfrill Imitator's copy by choosing no Dinosaur", () => {
    const sunfrill = card('Sunfrill Imitator', 'player', { attacking: true, tapped: true }), dreadmaw = card('Colossal Dreadmaw', 'player');
    const s = human(board('player', { currentPhase: 'declareAttackers', playerBattlefield: [sunfrill, dreadmaw] }), 'player');
    const stacked = emitEvent(s, { type: 'attack', controller: 'player', subject: sunfrill, payload: { defender: 'ai', firstAttackThisTurn: true } }, { forceStackTriggers: true }).state;
    const item = stacked.stack.at(-1);
    // The table asks for the Dinosaur (click-to-target); Esc declines the copy.
    expect(resolveScriptedItem(stacked, item).handled).toBe(false);
    const declined = resolveScriptedItem(stacked, item, { skipTargeting: true }).state;
    expect(on(declined, 'player', sunfrill).name).toBe('Sunfrill Imitator');
    expect(effectiveStats(declined, on(declined, 'player', sunfrill))).toMatchObject({ power: 3, toughness: 3 });
  });
});
