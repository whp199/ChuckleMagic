// The question to a person whose commander would go to a hand or a library (CR 903.9b) comes in the middle of a
// resolution: what chance had decided before it stays so, the cards merged with the commander are not lost, a person who
// leaves keeps nobody waiting, and the answer to one question is not the answer to the next.
import { describe, it, expect, vi, afterEach } from 'vitest';
import more from './fixtures/r6-rules-cards.json';
import { table, card, cast, withPerson, answer, commandZone, zone, settle, resolveSpell } from './r5-zones.fixture';
import { commanderReturnChoices } from '../commanderReturn';
import { commanderEntries } from '../commandZone';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { eliminateSeat } from '../elimination';
import { mergeOnto } from '../mutate';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import ResolutionChoiceModal from '../../components/ResolutionChoiceModal';

const KARADOR = 'Karador, Ghost Chieftain', HOME = 0, LET_GO = 1;
const printed = (name, owner, over = {}) => card('Forest', owner, { ...more[name], ...over });
const inZone = s => commanderEntries(s.playerCommandZone).map(e => e.inZone);
const chief = (name = KARADOR, over = {}) => (more[name] ? printed(name, 'player', { isCommander: true, ...over }) : card(name, 'player', { isCommander: true, ...over }));

afterEach(() => vi.restoreAllMocks());
/** The random numbers in the order they are drawn, and none after them. */
const chances = (...numbers) => vi.spyOn(Math, 'random').mockImplementation(() => { if (!numbers.length) throw new Error('one draw too many'); return numbers.shift(); });

/** The ability of `source` on the stack of a table where `source` lies on the battlefield of the person. */
const ofPermanent = (source, kind, zones = {}, over = {}) => {
  const ability = compileAbilities(source).find(a => a.kind === kind && !a.isManaAbility);
  const its = kind === 'triggered' ? { isTrigger: true } : { isAbility: true };
  const item = { instanceId: 'waits', controller: 'player', targetCardId: null, ...(its.isTrigger ? { isTrigger: true, triggerContext: { eventType: 'upkeep' } } : {}),
    card: { name: `${source.name} Ability`, typeLine: its.isTrigger ? 'Triggered Ability' : 'Activated Ability', manaCost: '', cmc: 0,
      rulesText: ability.effectText || ability.raw, instanceId: `${source.instanceId}_ability`, ...its, originalCard: source, ability } };
  const s = withPerson(table({ player: { bf: [source], ...zones } }, { ...over, stack: [item] }));
  return resolveScriptedItem(s, item, { tokensData: {} }).state;
};

describe('chance is asked once (CR 608.2)', () => {
  it('a coin that was lost before the question stays lost (Scoria Wurm)', () => {
    const wurm = chief('Scoria Wurm');
    chances(0.9, 0.1);
    const asked = ofPermanent(wurm, 'triggered', {}, { playerCommandZone: commandZone([wurm]) });
    expect(asked.pendingResolutionChoice.resumeKey).toBe('commanderHome');
    const kept = answer(asked, LET_GO);
    expect([zone(kept, 'player', 'Hand'), zone(kept, 'player', 'Battlefield')]).toEqual([['Scoria Wurm'], []]);
    expect(inZone(answer(asked, HOME))).toEqual([true]);
  });

  it('the card picked at random is the same whatever the answer, in a saved match too (Haunted Fengraf)', () => {
    const mine = chief(KARADOR, { zoneChoiceMade: true });
    chances(0, 0.9, 0.9, 0.9, 0.9);
    const asked = ofPermanent(printed('Haunted Fengraf', 'player'), 'activated', { gy: [mine, 'Hill Giant'] }, { playerCommandZone: commandZone([mine]) });
    const loaded = JSON.parse(JSON.stringify(asked));
    expect([asked.pendingResolutionChoice?.resumeKey, canRestorePendingRequests(loaded)]).toEqual(['commanderHome', true]);
    for (const from of [asked, loaded]) {
      const home = answer(from, HOME), there = answer(from, LET_GO);
      expect([inZone(home), zone(home, 'player', 'Hand'), zone(home, 'player', 'Graveyard')]).toEqual([[true], [], ['Hill Giant']]);
      expect([inZone(there), zone(there, 'player', 'Hand'), zone(there, 'player', 'Graveyard')]).toEqual([[false], [KARADOR], ['Hill Giant']]);
    }
    const { payload } = asked.pendingResolutionChoice;
    for (const drawn of [[1.5], ['0.1'], 'no'])
      expect(canRestorePendingRequests({ ...asked, pendingResolutionChoice: { ...asked.pendingResolutionChoice, payload: { ...payload, drawn } } })).toBe(false);
  });
});

describe('a commander merged with another card, returned with everything else (CR 725.3)', () => {
  it.each([['on top', true], ['underneath', false]])('the other card %s of it goes to the hand', (_, onTop) => {
    const mine = chief(), pile = mergeOnto(mine, printed('Sea-Dasher Octopus', 'player'), onTop);
    const s = withPerson(table({ ai: { hand: ['Evacuation'] }, player: { bf: [pile] } }, { playerCommandZone: commandZone([mine]) }));
    const asked = cast(s, 'Evacuation'), home = answer(asked, HOME), there = answer(asked, LET_GO);
    expect([inZone(home), zone(home, 'player', 'Hand'), zone(home, 'player', 'Battlefield')]).toEqual([[true], ['Sea-Dasher Octopus'], []]);
    expect([inZone(there), zone(there, 'player', 'Hand').sort()]).toEqual([[false], [KARADOR, 'Sea-Dasher Octopus']]);
    expect(commanderEntries(home.playerCommandZone)[0].commander.name).toBe(KARADOR);
    // The choice stands: the table does not ask again.
    expect([commanderReturnChoices(home), commanderReturnChoices(there)]).toEqual([[], []]);
  });
});

describe('a question nobody answers any more, and the next one', () => {
  it('its owner leaves the game: the spell resolves without them (CR 800.4a)', () => {
    const mine = chief(), s = withPerson(table({ ai: { hand: ['Evacuation'], bf: ['Serra Angel'] }, player: { bf: [mine], lib: ['Forest'] }, ai2: { bf: ['Hill Giant'] }, ai3: {} }, { playerCommandZone: commandZone([mine]) }));
    const left = settle(eliminateSeat(cast(s, 'Evacuation'), 'player', 'concede'));
    expect([left.pendingResolutionChoice ?? null, left.stack, zone(left, 'ai2', 'Hand'), zone(left, 'ai', 'Graveyard')]).toEqual([null, [], ['Hill Giant'], ['Evacuation']]);
  });

  it('the log of a spell of the second computer seat names the seats as they sit at the table', () => {
    const mine = chief(), s = withPerson(table({ player: { bf: [mine] }, ai: { bf: ['Serra Angel'] }, ai2: { hand: ['Evacuation'], bf: ['Hill Giant'] } }, { playerCommandZone: commandZone([mine]) }));
    const after = answer(resolveSpell(s, 'Evacuation', {}, 'ai2'), LET_GO), log = after.logHistory.join('\n');
    expect([zone(after, 'ai', 'Hand'), zone(after, 'ai2', 'Hand'), zone(after, 'ai2', 'Graveyard')]).toEqual([['Serra Angel'], ['Hill Giant'], ['Evacuation']]);
    for (const line of [`"${KARADOR}" is returned to PLAYER's hand.`, `"Serra Angel" is returned to AI's hand.`, `"Hill Giant" is returned to AI2's hand.`]) expect(log).toContain(line);
  });

  it('two partner commanders: the window of the first question is not the window of the second', () => {
    const names = ['Thrasios, Triton Hero', 'Tymna the Weaver'], cards = names.map(n => chief(n));
    const s = withPerson(table({ ai: { hand: ['Evacuation'] }, player: { bf: cards } }, { playerCommandZone: commandZone(cards) }));
    const first = cast(s, 'Evacuation'), second = answer(first, HOME);
    const keys = [first, second].map(x => ResolutionChoiceModal({ request: x.pendingResolutionChoice, onAnswer: () => {} }).key);
    expect(keys[0]).not.toBe(keys[1]);
  });
});
