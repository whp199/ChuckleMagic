import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-divided-307.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const enter = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
const damageOf = (before, after) => SEATS.reduce((n, seat) => n + Math.max(0, before[seat + 'Life'] - after[seat + 'Life']), 0)
  + SEATS.flatMap(seat => before[seat + 'Battlefield']).reduce((n, c) => n + (SEATS.flatMap(seat => after[seat + 'Battlefield']).find(x => x.instanceId === c.instanceId)?.damageMarked || (SEATS.some(seat => after[seat + 'Graveyard'].some(x => x.instanceId === c.instanceId)) ? Number(c.toughness) : 0)), 0);

describe('the reads (EDHREC cluster 307)', () => {
  it('reads the divisions', () => {
    const triggerOf = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered');
    expect(triggerOf('Inferno Titan').effects).toMatchObject([{ kind: 'dividedDamage', amount: 3, minTargets: 1, maxTargets: 3 }]);
    expect(triggerOf('Dragonlord Atarka').effects).toMatchObject([{ kind: 'dividedDamage', amount: 5, permanentsOnly: true, opponentOnly: true }]);
    expect(compileAbilities(card('Fireball', 'ai')).find(a => a.kind === 'spell').effects).toMatchObject([{ kind: 'fixedTargets', action: 'damage', anyTarget: true, evenly: true }]);
    expect(compileAbilities(card('Robe of Stars', 'ai')).find(a => /phases out/.test(a.raw || '')).effects).toMatchObject([{ kind: 'phaseOutHost' }]);
  });
});

describe('divided damage and phasing (EDHREC cluster 307)', () => {
  it.each(ENGINE)("%s: Inferno Titan's entry deals 3 among one to three targets; Dragonlord Atarka's 5 only among the opponents' creatures", who => {
    const foe = othersOf(who)[0], titan = card('Inferno Titan', who);
    const s0 = board(who, { [who + 'Hand']: [titan], [foe + 'Battlefield']: [card('Llanowar Elves', foe), card('Grizzly Bears', foe)] });
    const s = enter(s0, who, titan);
    expect(damageOf(s0, s)).toBe(3);
    const atarka = card('Dragonlord Atarka', who), own = card('Hill Giant', who), angel = card('Serra Angel', foe);
    const a0 = board(who, { [who + 'Hand']: [atarka], [who + 'Battlefield']: [own], [foe + 'Battlefield']: [angel] });
    const a = enter(a0, who, atarka);
    expect(a[foe + 'Graveyard'].some(c => c.instanceId === angel.instanceId)).toBe(true);
    expect(a[who + 'Battlefield'].find(c => c.instanceId === own.instanceId).damageMarked || 0).toBe(0);
    SEATS.forEach(seat => expect(a[seat + 'Life']).toBe(a0[seat + 'Life']));
  });

  it.each(ENGINE)("%s: Fireball for X=6 at two targets costs {1} more and deals 3 to each", who => {
    const [a, b] = othersOf(who), fireball = card('Fireball', who);
    const s0 = board(who, { [who + 'Hand']: [fireball], [who + 'ManaPool']: pool({ R: 1, C: 7 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: fireball.instanceId, xValue: 6, targetCardIds: [a, b] }));
    expect(s[a + 'Life']).toBe(s0[a + 'Life'] - 3);
    expect(s[b + 'Life']).toBe(s0[b + 'Life'] - 3);
    expect(s[who + 'ManaPool']).toMatchObject({ R: 0, C: 0 });
  });

  it.each(ENGINE)("%s: Robe of Stars phases its creature out", who => {
    const bears = card('Grizzly Bears', who), robe = card('Robe of Stars', who, { attachedTo: bears.instanceId });
    const ability = compileAbilities(robe).find(a => /phases out/.test(a.raw || ''));
    const s = drain(act(board(who, { [who + 'Battlefield']: [bears, robe], [who + 'ManaPool']: pool({ W: 1, C: 1 }) }), who,
      { type: 'ACTIVATE_ABILITY', cardId: robe.instanceId, abilityId: ability.id }));
    expect(s[who + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(false);
    expect((s[who + 'PhasedOut'] || []).some(c => c.instanceId === bears.instanceId)).toBe(true);
  });
});

