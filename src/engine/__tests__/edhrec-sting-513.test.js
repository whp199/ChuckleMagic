// EDHREC cluster 513 — Sting, the Glinting Dagger: "Equipped creature has
// first strike as long as it's blocking or blocked by a Goblin or Orc." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sting-513.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { computeStatics, combatTypeGrantOf, staticClauseServed } from '../statics';
import { resolveCombatDamageStep } from '../combatDamage';
import { resumeRequest } from '../requests';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_st_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const LINE = "Equipped creature has first strike as long as it's blocking or blocked by a Goblin or Orc.";
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
// Both damage steps, as the table walks them: the first-strike step, then the regular one.
const damage = s => { let n = resolveCombatDamageStep(s); for (let i = 0; i < 3 && n.pendingCombatDamage && !n.pendingResolutionChoice; i++) n = resolveCombatDamageStep(n); return n; };
// `who`'s Grizzly Bears wearing Sting attacks `foe` and is blocked by `blockers`.
const attack = (who, foe, blockers, over = {}) => {
  const bears = card('Grizzly Bears', who), sting = card('Sting, the Glinting Dagger', who, { attachedTo: bears.instanceId });
  const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'combatDamage' }), blocksDeclared: true, blockTriggersFired: true,
    [who + 'Battlefield']: [{ ...bears, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: blockers.map(b => b.instanceId) }, sting],
    [foe + 'Battlefield']: blockers.map(b => ({ ...b, blocking: bears.instanceId })), ...over };
  return { s, bears, sting };
};
// …or blocks `foe`'s attacking `raider`.
const block = (who, foe, raider) => {
  const bears = card('Grizzly Bears', who), sting = card('Sting, the Glinting Dagger', who, { attachedTo: bears.instanceId });
  const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: foe, currentPhase: 'combatDamage' }), blocksDeclared: true, blockTriggersFired: true,
    [foe + 'Battlefield']: [{ ...raider, attacking: true, tapped: true, attackingPlayer: who, blockedBy: [bears.instanceId] }],
    [who + 'Battlefield']: [{ ...bears, blocking: raider.instanceId }, sting] };
  return { s, bears, sting };
};
const firstStrike = (s, c) => hasKeywordWithStatics(live(s, c.instanceId), 'first strike', computeStatics(s));

describe('Sting, the Glinting Dagger (EDHREC cluster 513)', () => {
  it('reads the grant and its combat condition, and the report sees it served', () => {
    const sting = card('Sting, the Glinting Dagger', 'ai');
    expect(compileAbilities(sting).filter(a => a.kind === 'static').map(a => a.raw)).toContain(LINE);
    expect(combatTypeGrantOf(LINE)).toEqual({ subject: 'equipped', rest: 'has first strike', types: ['Goblin', 'Orc'] });
    expect(staticClauseServed(sting, LINE)).toBe(true);
    // A word that names no creature type reads nothing.
    expect(combatTypeGrantOf("Equipped creature has first strike as long as it's blocking or blocked by a Goblin or Wizardry.")).toBeNull();
  });

  it.each(ENGINE)("%s: blocked by Krenko, its Grizzly Bears strikes first and survives; Hill Giant trades with it", who => {
    const foe = foeOf(who), krenko = card('Krenko, Mob Boss', foe);
    const { s, bears } = attack(who, foe, [krenko]);
    expect(firstStrike(s, bears)).toBe(true);
    const done = damage(s);
    expect([done[foe + 'Graveyard'].map(c => c.name), live(done, bears.instanceId)?.damageMarked || 0]).toEqual([['Krenko, Mob Boss'], 0]);
    const giant = card('Hill Giant', foe), plain = attack(who, foe, [giant]);
    expect(firstStrike(plain.s, plain.bears)).toBe(false);
    const traded = damage(plain.s);
    expect([traded[foe + 'Graveyard'].map(c => c.name), traded[who + 'Graveyard'].map(c => c.name)]).toEqual([['Hill Giant'], ['Grizzly Bears']]);
    // Blocked by an Orc and Hill Giant: it kills the Orc first, and with the
    // Orc gone it deals no regular damage (CR 702.7c); the Giant keeps its 2.
    const orc = card('Orcish Bowmasters', foe), giant2 = card('Hill Giant', foe), pair = attack(who, foe, [orc, giant2]);
    const split = damage(pair.s);
    expect([split[foe + 'Graveyard'].map(c => c.name), live(split, giant2.instanceId)?.damageMarked, split[who + 'Graveyard'].map(c => c.name)]).toEqual([['Orcish Bowmasters'], 2, ['Grizzly Bears']]);
  });

  it.each(ENGINE)("%s: blocking an Orc, and a Changeling, its Grizzly Bears strikes first and takes no damage", who => {
    const foe = foeOf(who);
    for (const name of ['Orcish Bowmasters', 'Universal Automaton']) {
      const raider = card(name, foe), { s, bears } = block(who, foe, raider);
      expect(firstStrike(s, bears)).toBe(true);
      const done = damage(s);
      expect([done[foe + 'Graveyard'].map(c => c.name), live(done, bears.instanceId)?.damageMarked || 0]).toEqual([[name], 0]);
    }
  });

  it('the human divides its Bears\' damage in the first-strike step, and both blockers die unanswered', () => {
    const bow = card('Orcish Bowmasters', 'ai'), auto = card('Universal Automaton', 'ai');
    const { s, bears } = attack('player', 'ai', [bow, auto]);
    const asked = resolveCombatDamageStep(human(s, 'player'));
    const q = asked.pendingResolutionChoice;
    expect([q?.resumeKey, q?.payload?.index, q?.assignments?.[0]?.blockers.map(b => b.card.name)]).toEqual(['combatDistribution', 'first', ['Orcish Bowmasters', 'Universal Automaton']]);
    const answer = [{ cardId: bears.instanceId, blockers: [{ cardId: bow.instanceId, amount: 2 }, { cardId: auto.instanceId, amount: 1 }], defenderDamage: 0 }];
    const done = damage(resumeRequest(asked, q, answer).state);
    expect([done.aiGraveyard.map(c => c.name).sort(), live(done, bears.instanceId)?.damageMarked || 0]).toEqual([['Orcish Bowmasters', 'Universal Automaton'], 0]);
  });

  it('grants nothing out of combat, unblocked, blocked by another type, or once the Goblin has left', () => {
    const krenko = card('Krenko, Mob Boss', 'ai');
    const bears = card('Grizzly Bears', 'player'), sting = card('Sting, the Glinting Dagger', 'player', { attachedTo: bears.instanceId });
    const idle = fourSeatState({ playerBattlefield: [bears, sting], aiBattlefield: [krenko] });
    expect(firstStrike(idle, bears)).toBe(false);
    expect(hasKeywordWithStatics(bears, 'haste', computeStatics(idle))).toBe(true);
    // Unblocked; and blocked by Krenko, which is then gone: still blocked, by no Goblin.
    const gone = attack('player', 'ai', [krenko]);
    expect(firstStrike({ ...gone.s, aiBattlefield: [] }, gone.bears)).toBe(false);
    // Krenko blocks another attacker: not this one's.
    const alone = attack('player', 'ai', []), giant = card('Hill Giant', 'player', { attacking: true, attackingPlayer: 'ai', blockedBy: [krenko.instanceId] });
    const s = { ...alone.s, playerBattlefield: [...alone.s.playerBattlefield, giant], aiBattlefield: [{ ...krenko, blocking: giant.instanceId }] };
    expect([firstStrike(s, alone.bears), hasKeywordWithStatics(giant, 'first strike', computeStatics(s))]).toEqual([false, false]);
  });
});
