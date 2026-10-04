import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-deaths-350.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_de_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const kill = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
const triggered = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));

describe('the reads (EDHREC cluster 350)', () => {
  it('reads each last breath', () => {
    expect(triggered(card('God-Eternal Oketra', 'ai'), /dies or is put into exile/).effects).toMatchObject([{ kind: 'tuckSubject', depth: 3, optional: true }]);
    expect(triggered(card('Lifeblood Hydra', 'ai'), /dies/).effects).toMatchObject([{ kind: 'life', per: 1, xFrom: { kind: 'subjectPower' } }, { kind: 'draw', amount: 'X', xFrom: { kind: 'subjectPower' } }]);
    expect(triggered(card('Essence Channeler', 'ai'), /dies/).effects).toMatchObject([{ kind: 'departedCountersTo', target: 'creature you control' }]);
    expect(triggered(card('Reluctant Role Model', 'ai'), /dies/)).toMatchObject({ interveningIf: { kind: 'departedCounters' }, effects: [{ kind: 'departedCountersTo', min: 0 }] });
    expect(triggered(card("Death's Presence", 'ai'), /dies/).effects).toMatchObject([{ kind: 'counter', amount: 'X', xFrom: { kind: 'subjectPower' } }]);
    expect(triggered(card('Rakdos Joins Up', 'ai'), /dies/).effects).toMatchObject([{ kind: 'damage', target: 'target opponent', xFrom: { kind: 'subjectPower' } }]);
    expect(triggered(card('Felisa, Fang of Silverquill', 'ai'), /dies/).interveningIf).toMatchObject({ kind: 'departedCounters' });
    expect(triggered(card('Patron of the Vein', 'ai'), /dies/).effects.map(e => e.kind)).toEqual(['exileSubjectFromGraveyard', 'counter']);
    expect(triggered(card('Ilharg, the Raze-Boar', 'ai'), /attacks/).effects).toMatchObject([{ kind: 'putFromHand', attacking: true, departure: 'hand' }]);
  });
});

describe('last breaths (EDHREC cluster 350)', () => {
  it.each(ENGINE)("%s: God-Eternal Oketra goes third from the top when it dies; Bontu when it's exiled", who => {
    const oketra = card('God-Eternal Oketra', who);
    const s = kill(board(who, { [who + 'Battlefield']: [oketra] }), who, oketra);
    expect(s[who + 'Library'][2].name).toBe('God-Eternal Oketra');
    expect(s[who + 'Graveyard']).toHaveLength(0);
    const bontu = card('God-Eternal Bontu', who);
    const t = drain(applyMutations(board(who, { [who + 'Battlefield']: [bontu] }), [{ type: 'MOVE_CARD', cardId: bontu.instanceId, to: 'exile' }], who, { forceStackTriggers: true }));
    expect(t[who + 'Library'][2].name).toBe('God-Eternal Bontu');
  });

  it.each(ENGINE)("%s: Lifeblood Hydra's last power is the life and the cards", who => {
    const hydra = card('Lifeblood Hydra', who, { counters: { '+1/+1': 3 } });
    const s = kill(board(who, { [who + 'Battlefield']: [hydra], [who + 'Life']: 40 }), who, hydra);
    expect(s[who + 'Life']).toBe(43);
    expect(s[who + 'Hand']).toHaveLength(3);
  });

  it.each(ENGINE)("%s: Essence Channeler's counters go to another creature; Reluctant Role Model passes a creature's on", who => {
    const channeler = card('Essence Channeler', who, { counters: { '+1/+1': 2 } }), bears = card('Grizzly Bears', who);
    const s = kill(board(who, { [who + 'Battlefield']: [channeler, bears] }), who, channeler);
    expect(on(s, who, bears).counters['+1/+1']).toBe(2);
    const model = card('Reluctant Role Model', who), giant = card('Hill Giant', who, { counters: { '+1/+1': 1 } }), b2 = card('Grizzly Bears', who);
    const t = kill(board(who, { [who + 'Battlefield']: [model, giant, b2] }), who, giant);
    expect((on(t, who, model).counters['+1/+1'] || 0) + (on(t, who, b2).counters['+1/+1'] || 0)).toBe(1);
    const plain = card('Grizzly Bears', who), b3 = card('Grizzly Bears', who);
    const u = kill(board(who, { [who + 'Battlefield']: [card('Reluctant Role Model', who), plain, b3] }), who, plain);
    expect(u.stack).toHaveLength(0);
    expect(on(u, who, b3).counters['+1/+1'] || 0).toBe(0);
  });

  it.each(ENGINE)("%s: Death's Presence counts the dead creature's power; Rakdos Joins Up burns an opponent for a legend", who => {
    const giant = card('Hill Giant', who), bears = card('Grizzly Bears', who);
    const s = kill(board(who, { [who + 'Battlefield']: [card("Death's Presence", who), giant, bears] }), who, giant);
    expect(on(s, who, bears).counters['+1/+1']).toBe(3);
    const isamaru = card('Isamaru, Hound of Konda', who);
    const t = kill(board(who, { [who + 'Battlefield']: [card('Rakdos Joins Up', who), isamaru] }), who, isamaru);
    expect(SEATS.filter(x => x !== who).reduce((n, x) => n + (40 - t[x + 'Life']), 0)).toBe(2);
  });

  it.each(ENGINE)("%s: Felisa makes an Inkling for each counter; Patron of the Vein exiles an opponent's dead creature", who => {
    const giant = card('Hill Giant', who, { counters: { '+1/+1': 2 } });
    const s = kill(board(who, { [who + 'Battlefield']: [card('Felisa, Fang of Silverquill', who), giant] }), who, giant);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Inkling/.test(c.name) && c.tapped)).toHaveLength(2);
    const foe = foeOf(who), theirs = card('Grizzly Bears', foe), bat = card('Vampire Nighthawk', who);
    const t = kill(board(who, { [who + 'Battlefield']: [card('Patron of the Vein', who), bat], [foe + 'Battlefield']: [theirs] }), foe, theirs);
    expect(t[foe + 'Exile'].map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(on(t, who, bat).counters['+1/+1']).toBe(1);
  });

  it.each(ENGINE)("%s: Ilharg puts a creature from hand onto the battlefield attacking, back to hand at the end step", who => {
    const ilharg = card('Ilharg, the Raze-Boar', who, { attacking: true, tapped: true }), giant = card('Hill Giant', who), foe = foeOf(who);
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [ilharg], [who + 'Hand']: [giant] }),
      { type: 'attack', controller: who, subject: ilharg, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    expect(on(s, who, giant)).toMatchObject({ tapped: true, attacking: true, attackingPlayer: foe });
    expect((s.delayedDepartures || []).some(r => r.cardId === giant.instanceId && r.action === 'hand')).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 350)', () => {
  it("is asked whether God-Eternal Oketra goes third from the top", () => {
    const oketra = card('God-Eternal Oketra', 'player');
    const s = human(board('player', { playerBattlefield: [oketra] }), 'player');
    const dead = applyMutations(s, [{ type: 'MOVE_CARD', cardId: oketra.instanceId, to: 'graveyard' }], 'player', { forceStackTriggers: true });
    const item = dead.stack.at(-1);
    const r = resolveScriptedItem(dead, item);
    expect(r.handled).toBe(true);
    expect(r.requests?.[0]?.type || r.state?.pendingResolutionChoice?.kind).toBeTruthy();
  });
});
