import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-command-353.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack, emitEvent } from '../events';
import { beginPhaseTriggers, enterBattlefield } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { effectiveStats } from '../statics';
import { hasKeyword } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cz_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const zone = c => ({ commander: { ...c, isCommander: true }, taxCount: 0, inZone: true });
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const cast = (s, who, c) => drain(pushSpellToStack(s, spellItem(c, who), { forceStackTriggers: true }).state);
const step = (s, active, phase) => drain(beginPhaseTriggers({ ...s, activePlayer: active, priorityPlayer: active, currentPhase: phase, phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const tokens = (s, seat) => s[seat + 'Battlefield'].filter(c => c.isToken);
const triggers = c => compileAbilities(c).filter(a => a.kind === 'triggered');

describe('the reads (EDHREC cluster 353)', () => {
  it('reads what works from the command zone', () => {
    const fromZone = { interveningIf: { kind: 'boardTrigger', condition: 'sourceCommandOrBattlefield' } };
    expect(triggers(card('Edgar Markov', 'ai'))[0]).toMatchObject({ ...fromZone, effects: [{ kind: 'token', subtype: 'Vampire', power: 1, toughness: 1 }] });
    const [eminence, attack] = triggers(card('Arahbo, Roar of the World', 'ai'));
    expect(eminence).toMatchObject({ ...fromZone, effects: [{ kind: 'pump', target: 'another Cat you control', power: 3, toughness: 3 }] });
    expect(attack.effects).toMatchObject([{ kind: 'payGate', manaCost: '{1}{G}{W}' }, { kind: 'ifYouDo', then: [{ kind: 'pumpIt', power: 'X', keywords: ['trample'], xFrom: { kind: 'subjectPower' } }] }]);
    expect(triggers(card('Inalla, Archmage Ritualist', 'ai'))[0]).toMatchObject({ ...fromZone, effects: [{ kind: 'payGate', manaCost: '{1}' },
      { kind: 'ifYouDo', then: [{ kind: 'tokenCopyOfSubject' }, { kind: 'lastTokenKeywords', keywords: ['haste'] }, { kind: 'lastTokenAtNextEndStep', action: 'exile' }] }] });
    expect(triggers(card('Oloro, Ageless Ascetic', 'ai'))[2]).toMatchObject({ interveningIf: { condition: 'sourceInCommandZone' }, effects: [{ kind: 'life', amount: 2, who: 'you' }] });
    expect(triggers(card('Hellkite Courser', 'ai'))[0].effects).toMatchObject([{ kind: 'commanderFromCommandZone', haste: true, returnAtEndStep: true }]);
  });
});

describe('from the command zone (EDHREC cluster 353)', () => {
  it.each(ENGINE)("%s: Edgar Markov makes a Vampire for another Vampire spell from the command zone and from the battlefield, not for others' spells", who => {
    const s = cast(board(who, { [who + 'CommandZone']: zone(card('Edgar Markov', who)) }), who, card('Vampire Nighthawk', who));
    expect(tokens(s, who).filter(c => /Vampire/.test(c.name))).toHaveLength(1);
    const t = cast(board(who, { [who + 'CommandZone']: zone(card('Edgar Markov', who)) }), who, card('Grizzly Bears', who));
    expect(tokens(t, who)).toHaveLength(0);
    const u = cast(board(who, { [who + 'Battlefield']: [card('Edgar Markov', who)] }), who, card('Vampire Nighthawk', who));
    expect(tokens(u, who).filter(c => /Vampire/.test(c.name))).toHaveLength(1);
    const foe = foeOf(who);
    const v = cast(board(who, { [who + 'CommandZone']: zone(card('Edgar Markov', who)) }), foe, card('Vampire Nighthawk', foe));
    expect(SEATS.flatMap(seat => tokens(v, seat))).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Arahbo gives another Cat +3/+3 as combat begins, from the command zone", who => {
    const lions = card('Savannah Lions', who);
    const s = step(board(who, { [who + 'CommandZone']: zone(card('Arahbo, Roar of the World', who)), [who + 'Battlefield']: [lions] }), who, 'beginCombat');
    expect(effectiveStats(s, on(s, who, lions))).toMatchObject({ power: 5, toughness: 4 });
    const foe = foeOf(who), theirs = card('Savannah Lions', foe);
    const t = step(board(who, { [who + 'CommandZone']: zone(card('Arahbo, Roar of the World', who)), [foe + 'Battlefield']: [theirs] }), foe, 'beginCombat');
    expect(effectiveStats(t, on(t, foe, theirs)).power).toBe(2);
  });

  it.each(ENGINE)("%s: Arahbo on the battlefield pumps an attacking Cat by its power with trample for {1}{G}{W}", who => {
    const lions = card('Savannah Lions', who, { attacking: true, tapped: true }), foe = foeOf(who);
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [card('Arahbo, Roar of the World', who), lions], [who + 'ManaPool']: pool({ G: 1, W: 1, C: 1 }) }),
      { type: 'attack', controller: who, subject: lions, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    const live = on(s, who, lions);
    expect(effectiveStats(s, live)).toMatchObject({ power: 4, toughness: 3 });
    expect(hasKeyword(live, 'trample')).toBe(true);
  });

  it.each(ENGINE)("%s: Inalla copies a nontoken Wizard as it enters, from the command zone, hasty and exiled at the end step", who => {
    const s = drain(enterBattlefield(board(who, { [who + 'CommandZone']: zone(card('Inalla, Archmage Ritualist', who)), [who + 'ManaPool']: pool({ C: 1 }) }),
      card('Snapcaster Mage', who), who, { forceStackTriggers: true }));
    const copy = tokens(s, who).find(c => /Snapcaster/.test(c.name));
    expect(copy).toBeTruthy();
    expect(hasKeyword(copy, 'haste')).toBe(true);
    const ended = step(s, who, 'end');
    expect(tokens(ended, who).filter(c => /Snapcaster/.test(c.name))).toHaveLength(0);
    expect(ended[who + 'Battlefield'].some(c => c.name === 'Snapcaster Mage' && !c.isToken)).toBe(true);
  });

  it.each(ENGINE)("%s: Oloro gains 2 life at its controller's upkeep from the command zone, and not twice on the battlefield", who => {
    const s = step(board(who, { [who + 'CommandZone']: zone(card('Oloro, Ageless Ascetic', who)) }), who, 'upkeep');
    expect(s[who + 'Life']).toBe(42);
    const t = step(board(who, { [who + 'Battlefield']: [card('Oloro, Ageless Ascetic', who)] }), who, 'upkeep');
    expect(t[who + 'Life']).toBe(42);
    const foe = foeOf(who);
    const u = step(board(who, { [who + 'CommandZone']: zone(card('Oloro, Ageless Ascetic', who)) }), foe, 'upkeep');
    expect(u[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)("%s: Hellkite Courser puts the commander onto the battlefield with haste, back to the command zone at the end step", who => {
    const edgar = card('Edgar Markov', who);
    const s = drain(enterBattlefield(board(who, { [who + 'CommandZone']: zone(edgar) }), card('Hellkite Courser', who), who, { forceStackTriggers: true }));
    const live = on(s, who, edgar);
    expect(live).toBeTruthy();
    expect(hasKeyword(live, 'haste')).toBe(true);
    expect(s[who + 'CommandZone'].inZone).toBe(false);
    const ended = step(s, who, 'end');
    expect(on(ended, who, edgar)).toBeFalsy();
    expect(ended[who + 'CommandZone'].inZone).toBe(true);
    expect(ended[who + 'Graveyard'].some(c => c.name === 'Edgar Markov')).toBe(false);
  });
});

describe('the human decides (EDHREC cluster 353)', () => {
  it("chooses whether Hellkite Courser brings out their commander", () => {
    const edgar = card('Edgar Markov', 'player');
    const s = human(board('player', { playerCommandZone: zone(edgar) }), 'player');
    const asked = drain(enterBattlefield(s, card('Hellkite Courser', 'player'), 'player', { forceStackTriggers: true }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'commanderPut', controller: 'player' });
    const left = drain(answerResolutionChoice(asked, 1));
    expect(left.playerCommandZone.inZone).toBe(true);
    const put = drain(answerResolutionChoice(asked, 0));
    expect(on(put, 'player', edgar)).toBeTruthy();
    expect(put.playerCommandZone.inZone).toBe(false);
  });

  it("gets a Vampire from their own Edgar Markov in the command zone", () => {
    const s = human(board('player', { playerCommandZone: zone(card('Edgar Markov', 'player')) }), 'player');
    const t = cast(s, 'player', card('Vampire Nighthawk', 'player'));
    expect(tokens(t, 'player').filter(c => /Vampire/.test(c.name))).toHaveLength(1);
  });
});
