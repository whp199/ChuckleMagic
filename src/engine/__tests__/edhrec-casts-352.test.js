import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-casts-352.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { roomWithDoors } from '../rooms';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ca_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const stacked = (s, who, c) => pushSpellToStack(s, spellItem(c, who), { forceStackTriggers: true }).state;
const cast = (s, who, c) => drain(stacked(s, who, c));
const triggered = c => compileAbilities(c).find(a => a.kind === 'triggered');
const parlor = who => roomWithDoors(card('Secret Arcade // Dusty Parlor', who), [1]);
const wraith = (who, i) => ({ instanceId: `${who}_wraith_${i}`, owner: who, name: 'Wraith Token', typeLine: 'Token Creature — Wraith', power: 3, toughness: 3,
  isToken: true, counters: {}, keywords: [], rulesText: '', summoningSickness: false, enteredAt: 0 });

describe('the reads (EDHREC cluster 352)', () => {
  it('reads each spell watcher', () => {
    expect(triggered(card('Memory Erosion', 'ai')).effects).toMatchObject([{ kind: 'mill', who: 'subjectController', amount: 2 }]);
    expect(triggered(card('Rug of Smothering', 'ai')).effects).toMatchObject([{ kind: 'subjectControllerLifeLoss', amount: 1, perSpellCast: true }]);
    expect(triggered(card('Heartwood Storyteller', 'ai')).effects).toMatchObject([{ kind: 'offeredDrawEach', amount: 1 }]);
    expect(triggered(parlor('ai')).effects).toMatchObject([{ kind: 'counter', amount: 'X', xFrom: { kind: 'subjectMv' }, target: 'up to one target creature' }]);
    expect(triggered(card('Lord of the Nazgûl', 'ai')).effects).toMatchObject([{ kind: 'token', subtype: 'Wraith' },
      { kind: 'conditional', condition: { board: 'typeCountAtLeast', params: { min: 9, type: 'Wraith' } }, then: [{ kind: 'massCharacteristics', power: 9, subtype: 'Wraith' }] }]);
    expect(triggered(card('Ichormoon Gauntlet', 'ai')).effects).toMatchObject([{ kind: 'counterKindAgain' }]);
    expect(triggered(card('Deekah, Fractal Theorist', 'ai')).effects).toMatchObject([{ kind: 'token', subtype: 'Fractal' }, { kind: 'counter', target: 'it', xFrom: { kind: 'subjectMv' } }]);
    expect(triggered(card('Lurking Predators', 'ai')).effects.map(e => e.kind)).toEqual(['revealTop', 'routeLandBattlefield', 'routeOtherBottom']);
    expect(triggered(card('Cori-Steel Cutter', 'ai')).effects).toMatchObject([{ kind: 'token', subtype: 'Monk', attachSourceEquipment: true, attachOptional: true }]);
  });
});

describe('spell watchers (EDHREC cluster 352)', () => {
  it.each(ENGINE)("%s: Memory Erosion mills an opponent who casts; Rug of Smothering drains each caster per spell this turn", who => {
    const foe = foeOf(who);
    const s = cast(board(who, { [who + 'Battlefield']: [card('Memory Erosion', who)] }), foe, card('Sol Ring', foe));
    expect(s[foe + 'Graveyard']).toHaveLength(2);
    expect(s[foe + 'Library']).toHaveLength(8);
    const t = cast(board(who, { [who + 'Battlefield']: [card('Memory Erosion', who)] }), who, card('Sol Ring', who));
    expect(t[who + 'Graveyard']).toHaveLength(0);
    const u = cast(board(who, { [who + 'Battlefield']: [card('Rug of Smothering', who)], spellsCastThisTurn: { [foe]: { all: 2, noncreature: 2 } } }), foe, card('Sol Ring', foe));
    expect(u[foe + 'Life']).toBe(37);
    const v = cast(board(who, { [who + 'Battlefield']: [card('Rug of Smothering', who)] }), who, card('Sol Ring', who));
    expect(v[who + 'Life']).toBe(39);
  });

  it.each(ENGINE)("%s: Heartwood Storyteller offers a card to each opponent of whoever casts a noncreature spell", who => {
    const foe = foeOf(who);
    const s = cast(board(who, { [who + 'Battlefield']: [card('Heartwood Storyteller', who)] }), foe, card('Sol Ring', foe));
    SEATS.filter(x => x !== foe).forEach(x => expect(s[x + 'Hand']).toHaveLength(1));
    expect(s[foe + 'Hand']).toHaveLength(0);
    const t = cast(board(who, { [who + 'Battlefield']: [card('Heartwood Storyteller', who)] }), foe, card('Grizzly Bears', foe));
    SEATS.forEach(x => expect(t[x + 'Hand']).toHaveLength(0));
  });

  it.each(ENGINE)("%s: Dusty Parlor counts the enchantment spell's mana value in counters; Deekah's Fractal the instant's or sorcery's", who => {
    const bears = card('Grizzly Bears', who);
    const s = cast(board(who, { [who + 'Battlefield']: [parlor(who), bears] }), who, card('Memory Erosion', who));
    expect(on(s, who, bears).counters['+1/+1']).toBe(3);
    const t = cast(board(who, { [who + 'Battlefield']: [card('Deekah, Fractal Theorist', who)] }), who, card('Divination', who));
    const fractal = t[who + 'Battlefield'].find(c => c.isToken && /Fractal/.test(c.name));
    expect(fractal.counters['+1/+1']).toBe(3);
    expect(effectiveStats(t, fractal)).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)("%s: Lord of the Nazgûl makes a Wraith, and at nine Wraiths every one is 9/9 until end of turn", who => {
    const lord = card('Lord of the Nazgûl', who);
    const s = cast(board(who, { [who + 'Battlefield']: [lord] }), who, card('Opt', who));
    const made = s[who + 'Battlefield'].filter(c => c.isToken && /Wraith/.test(c.typeLine));
    expect(made).toHaveLength(1);
    expect(effectiveStats(s, made[0]).power).toBe(3);
    const t = cast(board(who, { [who + 'Battlefield']: [lord, ...Array.from({ length: 7 }, (_, i) => wraith(who, i))] }), who, card('Opt', who));
    const all = t[who + 'Battlefield'].filter(c => /Wraith/.test(c.typeLine));
    expect(all).toHaveLength(9);
    all.forEach(c => expect(effectiveStats(t, c)).toMatchObject({ power: 9, toughness: 9 }));
  });

  it.each(ENGINE)("%s: Ichormoon Gauntlet adds another counter of a kind already there: loyalty, then +1/+1", who => {
    const chandra = card('Chandra, Torch of Defiance', who, { loyalty: 4, counters: { loyalty: 4 } });
    const s = cast(board(who, { [who + 'Battlefield']: [card('Ichormoon Gauntlet', who), chandra] }), who, card('Sol Ring', who));
    expect(on(s, who, chandra).counters.loyalty).toBe(5);
    const giant = card('Hill Giant', who, { counters: { '+1/+1': 2 } });
    const t = cast(board(who, { [who + 'Battlefield']: [card('Ichormoon Gauntlet', who), giant] }), who, card('Sol Ring', who));
    expect(on(t, who, giant).counters['+1/+1']).toBe(3);
  });

  it.each(ENGINE)("%s: Lurking Predators puts a revealed creature onto the battlefield, and bottoms anything else", who => {
    const foe = foeOf(who);
    const s = cast(board(who, { [who + 'Battlefield']: [card('Lurking Predators', who)], [who + 'Library']: [card('Hill Giant', who), card('Island', who)] }), foe, card('Sol Ring', foe));
    expect(s[who + 'Battlefield'].map(c => c.name)).toContain('Hill Giant');
    const t = cast(board(who, { [who + 'Battlefield']: [card('Lurking Predators', who)], [who + 'Library']: [card('Forest', who), card('Hill Giant', who)] }), foe, card('Sol Ring', foe));
    expect(t[who + 'Library'].map(c => c.name)).toEqual(['Hill Giant', 'Forest']);
  });

  it.each(ENGINE)("%s: Cori-Steel Cutter's second spell makes a Monk and the Equipment moves to it, not off its host after combat", who => {
    const cutter = card('Cori-Steel Cutter', who);
    const s = cast(board(who, { [who + 'Battlefield']: [cutter], spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } }), who, card('Opt', who));
    const monk = s[who + 'Battlefield'].find(c => c.isToken && /Monk/.test(c.name));
    expect(monk).toBeTruthy();
    expect(on(s, who, cutter).attachedTo).toBe(monk.instanceId);
    const bears = card('Grizzly Bears', who), held = card('Cori-Steel Cutter', who, { attachedTo: bears.instanceId });
    const t = cast(board(who, { currentPhase: 'main2', [who + 'Battlefield']: [held, bears], spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } }), who, card('Opt', who));
    expect(t[who + 'Battlefield'].some(c => c.isToken && /Monk/.test(c.name))).toBe(true);
    expect(on(t, who, held).attachedTo).toBe(bears.instanceId);
  });
});

describe('the human decides (EDHREC cluster 352)', () => {
  it("is offered Heartwood Storyteller's card when an opponent casts, and may decline it", () => {
    const s = human(board('ai', { aiBattlefield: [card('Heartwood Storyteller', 'ai')] }), 'player');
    const asked = cast(s, 'ai', card('Sol Ring', 'ai'));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'offeredDraw', controller: 'player' });
    const declined = drain(answerResolutionChoice(asked, 1));
    expect(declined.playerHand).toHaveLength(0);
    ['ai2', 'ai3'].forEach(x => expect(declined[x + 'Hand']).toHaveLength(1));
    expect(declined.aiHand).toHaveLength(0);
  });

  it("chooses whether Lurking Predators bottoms a revealed land", () => {
    const s = human(board('ai', { playerBattlefield: [card('Lurking Predators', 'player')], playerLibrary: [card('Forest', 'player'), card('Hill Giant', 'player')] }), 'player');
    const asked = cast(s, 'ai', card('Sol Ring', 'ai'));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'acceptOffer', controller: 'player' });
    const kept = drain(answerResolutionChoice(asked, 1));
    expect(kept.playerLibrary.map(c => c.name)).toEqual(['Forest', 'Hill Giant']);
    const bottomed = drain(answerResolutionChoice(asked, 0));
    expect(bottomed.playerLibrary.map(c => c.name)).toEqual(['Hill Giant', 'Forest']);
  });

  it("chooses whether Cori-Steel Cutter moves to the Monk", () => {
    const cutter = card('Cori-Steel Cutter', 'player');
    const s = human(board('player', { playerBattlefield: [cutter], spellsCastThisTurn: { player: { all: 1, noncreature: 1 } } }), 'player');
    const asked = cast(s, 'player', card('Opt', 'player'));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'acceptOffer', controller: 'player' });
    const left = drain(answerResolutionChoice(asked, 1));
    expect(on(left, 'player', cutter).attachedTo).toBeFalsy();
    const moved = drain(answerResolutionChoice(asked, 0));
    expect(moved.playerBattlefield.find(c => c.instanceId === on(moved, 'player', cutter).attachedTo)?.name).toMatch(/Monk/);
  });

  it("chooses which kind of counter Ichormoon Gauntlet adds", () => {
    const giant = card('Hill Giant', 'player', { counters: { '+1/+1': 1, shield: 1 } });
    const s = human(board('player', { playerBattlefield: [card('Ichormoon Gauntlet', 'player'), giant] }), 'player');
    const pushed = stacked(s, 'player', card('Sol Ring', 'player'));
    const aimed = drain({ ...pushed, pendingZoneTarget: null, stack: pushed.stack.map(i => i.isTrigger ? { ...i, targetCardId: giant.instanceId, awaitingTarget: false } : i) });
    expect(aimed.pendingResolutionChoice).toMatchObject({ resumeKey: 'counterKind', controller: 'player' });
    const done = answerResolutionChoice(aimed, 1);
    expect(on(done, 'player', giant).counters).toMatchObject({ '+1/+1': 1, shield: 2 });
  });
});
