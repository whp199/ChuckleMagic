// "If a commander would be put into its owner's hand or library from anywhere, its owner may put it into the command zone
// instead" (CR 903.9b): it replaces the move, and its owner decides, whoever controls the commander.
import { describe, it, expect } from 'vitest';
import { table, card, cast, withPerson, answer, commandZone, zone, said, settle, announce, idOf, resolveSpell } from './r5-zones.fixture';
import { commanderReturnChoices, returnAiCommanders, takeCommanderHome, leaveCommander, canRestoreCommanderChoice } from '../commanderReturn';
import { commanderEntries } from '../commandZone';
import { resolveCommanderToHand } from '../commanderHandResolution';
import { compileAbilities } from '../abilities';
import { abilityItem } from '../unreadEffects';
import { canRestorePendingRequests } from '../../services/captureEligibility';

const KARADOR = 'Karador, Ghost Chieftain', HOME = 0, LET_GO = 1;
const inZone = (s, seat = 'player') => commanderEntries(s[`${seat}CommandZone`]).map(e => e.inZone);
/** `seat`'s commander(s) under the control of `where`; the computer seat "ai" is to cast `spell`. */
const board = (spell, { seat = 'player', names = [KARADOR], where = seat, ...zones } = {}) => {
  const cards = names.map(n => card(n, seat, { isCommander: true }));
  return withPerson(table({ ai: { hand: [spell], lib: ['Forest', 'Forest'] }, ...zones, [where]: { lib: ['Island', 'Island', 'Island'], ...zones[where], ...(where === 'ai' ? { hand: [spell] } : {}), bf: [...cards, ...(zones[where]?.bf || [])] } },
    { [`${seat}CommandZone`]: commandZone(cards) }));
};

describe('a person is asked before their commander moves', () => {
  it.each([['Unsummon', [KARADOR], 'Hand'], ['Evacuation', [], 'Hand'], ['Oust', [KARADOR], 'Library'], ['Terminus', [], 'Library'], ['Hallowed Burial', [], 'Library']])('%s', (spell, targets, to) => {
    const asked = cast(board(spell), spell, { targets });
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'commanderHome', who: 'player', sourceCardName: spell });
    expect([zone(asked, 'player', 'Battlefield'), asked.stack.length]).toEqual([[KARADOR], 1]);
    const home = answer(asked, HOME), there = answer(asked, LET_GO);
    expect([inZone(home), zone(home, 'player', to).includes(KARADOR), home.stack.length, zone(home, 'ai', 'Graveyard')]).toEqual([[true], false, 0, [spell]]);
    expect([inZone(there), zone(there, 'player', to).filter(n => n === KARADOR)]).toEqual([[false], [KARADOR]]);
    // The choice stands: the table does not ask again.
    expect([commanderReturnChoices(home), commanderReturnChoices(there)]).toEqual([[], []]);
    expect(home.playerCommandZone.taxCount).toBe(1);
  });

  it('an answer that is neither of the two asks again', () => {
    const asked = cast(board('Unsummon'), 'Unsummon', { targets: [KARADOR] });
    expect(answer(asked, 7).pendingResolutionChoice?.resumeKey).toBe('commanderHome');
  });

  it('Chaos Warp: kept out of the library it is not the card revealed; let go it is shuffled in first', () => {
    const asked = cast(board('Chaos Warp', { player: { lib: [] } }), 'Chaos Warp', { targets: [KARADOR] });
    const home = answer(asked, HOME), there = answer(asked, LET_GO);
    expect([inZone(home), zone(home, 'player', 'Battlefield')]).toEqual([[true], []]);
    expect([inZone(there), zone(there, 'player', 'Battlefield')]).toEqual([[false], [KARADOR]]);
  });

  it('two partner commanders are two choices', () => {
    const asked = cast(board('Evacuation', { names: ['Thrasios, Triton Hero', 'Tymna the Weaver'] }), 'Evacuation');
    const second = answer(asked, HOME);
    expect([asked, second].map(s => s.pendingResolutionChoice.choiceNote.match(/"(.+?)"/)[1])).toEqual(['Thrasios, Triton Hero', 'Tymna the Weaver']);
    const done = answer(second, LET_GO);
    expect([inZone(done), zone(done, 'player', 'Hand')]).toEqual([[true, false], ['Tymna the Weaver']]);
  });

  it('the owner is asked, not the player who stole it', () => {
    const asked = cast(board('Unsummon', { where: 'ai2' }), 'Unsummon', { targets: [KARADOR] });
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player' });
    expect([inZone(answer(asked, HOME)), zone(answer(asked, LET_GO), 'player', 'Hand')]).toEqual([[true], [KARADOR]]);
    const theirs = cast(board('Unsummon', { seat: 'ai2', where: 'player' }), 'Unsummon', { targets: [KARADOR] });
    expect([!!theirs.pendingResolutionChoice, zone(theirs, 'ai2', 'Hand')]).toEqual([false, [KARADOR]]);
  });

  it('a spell of the second computer seat asks the same', () => {
    const s = board('Unsummon', { ai2: { hand: ['Unsummon'] } });
    const asked = settle(announce(s, 'ai2', 'Unsummon', { targetCardId: idOf(s, KARADOR) }));
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player' });
    const done = answer(asked, HOME);
    expect([inZone(done), zone(done, 'ai2', 'Graveyard')]).toEqual([[true], ['Unsummon']]);
  });

  it('a commander in a hand that is shuffled away, and a commander spell sent back (Remand, Memory Lapse)', () => {
    const chief = card(KARADOR, 'player', { isCommander: true });
    const wheel = withPerson(table({ ai: { hand: ['Timetwister'] }, player: { hand: [chief, 'Forest'], lib: ['Island'] } }, { playerCommandZone: commandZone([chief]) }));
    const home = answer(cast(wheel, 'Timetwister'), HOME);
    expect([inZone(home), zone(home, 'player', 'Hand').sort()]).toEqual([[true], ['Forest', 'Island']]);
    for (const [spell, to] of [['Remand', 'Hand'], ['Memory Lapse', 'Library']]) {
      const s = withPerson(table({ ai: { hand: [spell], lib: ['Forest', 'Forest'] } }, { playerCommandZone: commandZone([chief]),
        stack: [{ instanceId: 'stack_chief', controller: 'player', card: chief, targetCardId: null }] }));
      const asked = settle(announce(s, 'ai', spell, { targetCardId: 'stack_chief' }));
      expect([inZone(answer(asked, HOME)), zone(answer(asked, LET_GO), 'player', to)]).toEqual([[true], [KARADOR]]);
    }
  });

  it('a match can be saved while the question is open, and not with a question that is made up', () => {
    const asked = cast(board('Unsummon'), 'Unsummon', { targets: [KARADOR] }), request = asked.pendingResolutionChoice;
    const loaded = JSON.parse(JSON.stringify(asked));
    expect(canRestorePendingRequests(loaded)).toBe(true);
    expect(inZone(answer(loaded, HOME))).toEqual([true]);
    for (const payload of [{ itemId: 'nothing' }, { to: 'exile' }, { cardId: 'nobody' }, { known: 'no' }])
      expect(canRestorePendingRequests({ ...asked, pendingResolutionChoice: { ...request, payload: { ...request.payload, ...payload } } })).toBe(false);
  });
});

describe('a computer seat decides at once', () => {
  it('its library: the command zone; its hand: the hand', () => {
    const run = (spell, targets) => cast(board(spell, { seat: 'ai2' }), spell, { targets });
    for (const [spell, targets] of [['Oust', [KARADOR]], ['Terminus', []], ['Chaos Warp', [KARADOR]]])
      expect([inZone(run(spell, targets), 'ai2'), zone(run(spell, targets), 'ai2', 'Library').includes(KARADOR)]).toEqual([[true], false]);
    for (const [spell, targets] of [['Unsummon', [KARADOR]], ['Evacuation', []]]) {
      const s = run(spell, targets);
      expect([inZone(s, 'ai2'), zone(s, 'ai2', 'Hand')]).toEqual([[false], [KARADOR]]);
      expect(commanderReturnChoices(s)).toEqual([]);
    }
  });
  it('one that works from the command zone goes back there', () => {
    const s = cast(board('Unsummon', { seat: 'ai2', names: ["Yuriko, the Tiger's Shadow"] }), 'Unsummon', { targets: ["Yuriko, the Tiger's Shadow"] });
    expect([inZone(s, 'ai2'), zone(s, 'ai2', 'Hand')]).toEqual([[true], []]);
  });
});

describe('a way that does not ask by itself (a draw, a cost, a search) is asked about once the card is there', () => {
  const drawn = seat => {
    const chief = card(KARADOR, seat, { isCommander: true });
    const s = withPerson(table({ [seat]: { hand: ['Divination'], lib: [chief, 'Forest', 'Forest'] } }, { [`${seat}CommandZone`]: commandZone([chief]) }));
    return resolveSpell(s, 'Divination', {}, seat);
  };
  it('a person who draws it is asked, may keep it without a word in the log, and is not asked again', () => {
    const s = drawn('player'), [choice, ...more] = commanderReturnChoices(s);
    expect([choice.controller, choice.fromZone, more, canRestoreCommanderChoice(s, choice)]).toEqual(['player', 'hand', [], true]);
    const kept = leaveCommander(s, choice), home = takeCommanderHome(s, choice);
    expect([commanderReturnChoices(kept), kept.logHistory, zone(kept, 'player', 'Hand')]).toEqual([[], s.logHistory, [KARADOR, 'Forest']]);
    expect([inZone(home), zone(home, 'player', 'Hand')]).toEqual([[true], ['Forest']]);
  });
  it('a computer seat keeps the one it draws and says nothing; one found in its library goes home', () => {
    const s = drawn('ai2'), after = returnAiCommanders(s);
    expect([zone(after, 'ai2', 'Hand'), after.logHistory.length, commanderReturnChoices(after)]).toEqual([[KARADOR, 'Forest'], s.logHistory.length, []]);
    expect(said(after)).not.toContain('Karador');
    const buried = { ...s, ai2Hand: [], ai2Library: s.ai2Hand }, home = returnAiCommanders(buried);
    expect([inZone(home, 'ai2'), zone(home, 'ai2', 'Library')]).toEqual([[true], ['Forest']]);
  });
  it('a card that is a commander nowhere in the records is let be', () => {
    const s = drawn('player');
    expect(commanderReturnChoices({ ...s, playerCommandZone: { inZone: false, commander: null, taxCount: 0 } })).toEqual([]);
  });
  it('Command Beacon puts it into the hand on purpose: nobody asks', () => {
    const chief = card(KARADOR, 'player', { isCommander: true }), beacon = card('Command Beacon', 'player');
    const item = abilityItem(beacon, compileAbilities(beacon).find(a => a.effects?.some(e => e.kind === 'commanderToHand')), { controller: 'player' });
    const s = withPerson(table({}, { playerCommandZone: commandZone([chief], true), stack: [item] })), done = resolveCommanderToHand(s, item).state;
    expect([zone(done, 'player', 'Hand'), commanderReturnChoices(done)]).toEqual([[KARADOR], []]);
  });
});
