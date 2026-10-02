import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-combat-keywords-252.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { applyMutations } from '../mutations';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ck_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const stats = (s, id) => effectiveStats(s, live(s, id));
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
// One attacker of `who` at `foe`, blocked by `blockers` of `foe` (none: unblocked).
const combat = (who, attacker, foe, blockers = [], over = {}) => ({
  ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareBlockers' }), blocksDeclared: true,
  [who + 'Battlefield']: [{ ...attacker, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: blockers.map(b => b.instanceId) }],
  [foe + 'Battlefield']: blockers.map(b => ({ ...b, blocking: attacker.instanceId })), ...over
});

describe('bushido, flanking and renown (EDHREC cluster 252)', () => {
  it('reads the three keywords as their triggers', () => {
    const trig = name => compileAbilities(card(name, 'ai')).find(a => ['bushido', 'flanking', 'renown'].includes(a.keyword));
    expect(trig('Konda, Lord of Eiganjo')).toMatchObject({ trigger: 'Whenever this creature blocks or becomes blocked', effects: [{ kind: 'selfPump', power: 5, toughness: 5 }] });
    expect(trig('Sidar Kondo of Jamuraa')).toMatchObject({ flanking: true, effects: [{ kind: 'pumpIt', power: -1, toughness: -1 }] });
    expect(trig('Outland Colossus')).toMatchObject({ interveningIf: { kind: 'sourceNotRenowned' }, effects: [{ kind: 'counter', amount: 6 }, { kind: 'becomeRenowned' }] });
    expect(compileAbilities(card('Consul\'s Lieutenant', 'ai')).find(a => /attacks/.test(a.trigger || ''))).toMatchObject({ interveningIf: { kind: 'sourceRenowned' } });
  });

  it.each(ENGINE)('%s: a bushido creature gets +N/+N when it becomes blocked, and when it blocks', who => {
    const foe = foeOf(who), samurai = card('Isao, Enlightened Bushi', who), bears = card('Grizzly Bears', foe);
    const blocked = finishBlockDeclarations(combat(who, samurai, foe, [bears]));
    expect(blocked.stack.map(i => i.card.ability?.keyword)).toContain('bushido');
    const done = drain(blocked);
    expect(stats(done, samurai.instanceId)).toMatchObject({ power: 4, toughness: 3 });
    const blocker = card('Isao, Enlightened Bushi', foe), raider = card('Hill Giant', who);
    const blocks = drain(finishBlockDeclarations(combat(who, raider, foe, [blocker])));
    expect(stats(blocks, blocker.instanceId)).toMatchObject({ power: 4, toughness: 3 });
    const free = finishBlockDeclarations(combat(who, samurai, foe, []));
    expect(free.stack.some(i => i.card.ability?.keyword === 'bushido')).toBe(false);
  });

  it.each(ENGINE)('%s: flanking shrinks each blocker without flanking, one trigger per blocker', who => {
    const foe = foeOf(who), knight = card('Knight of the Holy Nimbus', who);
    const bears = card('Grizzly Bears', foe), bears2 = card('Grizzly Bears', foe), lancer = card('Sidar Kondo of Jamuraa', foe);
    const blocked = finishBlockDeclarations(combat(who, knight, foe, [bears, bears2, lancer]));
    expect(blocked.stack.filter(i => i.card.ability?.keyword === 'flanking')).toHaveLength(2);
    const done = drain(blocked);
    expect(stats(done, bears.instanceId)).toMatchObject({ power: 1, toughness: 1 });
    expect(stats(done, bears2.instanceId)).toMatchObject({ power: 1, toughness: 1 });
    expect(stats(done, lancer.instanceId).toughness).toBe(Number(lancer.toughness));
  });

  it('Acolyte of the Inferno deals 2 damage to each creature that blocks it', () => {
    const acolyte = card('Acolyte of the Inferno', 'ai'), wall = card('Wall of Omens', 'ai2'), bears = card('Grizzly Bears', 'ai2');
    const done = drain(finishBlockDeclarations(combat('ai', acolyte, 'ai2', [wall, bears])));
    expect(done.ai2Graveyard.map(c => c.instanceId)).toContain(bears.instanceId);
    expect(live(done, wall.instanceId)?.damage || live(done, wall.instanceId)?.damageMarked || 0).toBeGreaterThan(0);
  });

  it.each(ENGINE)('%s: renown puts its counters on the creature the first time it connects, and it becomes renowned', who => {
    const foe = foeOf(who), chaser = card('Goblin Glory Chaser', who);
    const s = finishBlockDeclarations(combat(who, chaser, foe, []));
    const hit = resolveCombatDamageStep(s);
    expect(hit[foe + 'Life']).toBe(39);
    const done = drain(hit);
    const renowned = live(done, chaser.instanceId);
    expect(plus(renowned)).toBe(1);
    expect(renowned.renowned).toBe(true);
    expect(hasKeywordWithStatics(renowned, 'menace', computeStatics(done))).toBe(true);
    const again = drain(resolveCombatDamageStep(finishBlockDeclarations(combat(who, renowned, foe, [], { [foe + 'Life']: 30 }))));
    expect(plus(live(again, chaser.instanceId))).toBe(1);
  });

  it('Valeron Wardens draws when a creature its controller controls becomes renowned; Relic Seeker\'s own trigger fires', () => {
    const wardens = card('Valeron Wardens', 'ai3'), aven = card('Stalwart Aven', 'ai3');
    const s = { ...fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' }), ai3Battlefield: [wardens, aven],
      ai3Library: Array.from({ length: 5 }, () => card('Island', 'ai3')) };
    const hand = s.ai3Hand.length;
    const done = drain(applyMutations(s, [{ type: 'BECOME_RENOWNED', cardId: aven.instanceId }], 'ai3'));
    expect(live(done, aven.instanceId).renowned).toBe(true);
    expect(done.ai3Hand.length).toBe(hand + 1);
    const seeker = card('Relic Seeker', 'ai3');
    const t = { ...s, ai3Battlefield: [seeker] };
    const stacked = applyMutations(t, [{ type: 'BECOME_RENOWNED', cardId: seeker.instanceId }], 'ai3', { forceStackTriggers: true });
    expect(stacked.stack.some(i => /Relic Seeker/.test(i.card.name || ''))).toBe(true);
  });
});
