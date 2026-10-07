import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-grants-357.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { enterBattlefield } from '../mutations';
import { computeStatics, effectiveStats, staticClauseServed } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_grant_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const attacking = (c, foe) => ({ ...c, attacking: true, tapped: true, attackingPlayer: foe });
const attack = (s, who, c, foe) => drain(emitEvent(s, { type: 'attack', controller: who, subject: c, payload: { defender: foe, opponentsAttacked: 1 } }, { forceStackTriggers: true }).state);

describe('the reads (EDHREC cluster 357)', () => {
  it('serves each granted keyword line', () => {
    for (const [name, line] of [['Cyberman Patrol', 0], ['Lost Monarch of Ifnir', 1], ['Adriana, Captain of the Guard', 1], ['Depthshaker Titan', 1],
      ['Skyhunter Strike Force', 2], ['Marchesa, the Black Rose', 1], ['Spider-Punk', 1], ['Behind the Scenes', 0]]) {
      const c = card(name, 'ai');
      expect(staticClauseServed(c, c.rulesText.split('\n')[line]), name).toBe(true);
    }
  });
});

describe('granted attack and block keywords (EDHREC cluster 357)', () => {
  it.each(ENGINE)("%s: Adriana's melee gives an attacking creature +1/+1 per opponent attacked; Depthshaker Titan's artifact creatures have melee, trample and haste", who => {
    const foe = othersOf(who)[0], bears = attacking(card('Grizzly Bears', who), foe);
    const s = attack(board(who, { [who + 'Battlefield']: [card('Adriana, Captain of the Guard', who), bears] }), who, bears, foe);
    expect(effectiveStats(s, on(s, who, bears))).toMatchObject({ power: 3, toughness: 3 });
    const thopter = card('Ornithopter', who), plain = card('Grizzly Bears', who), t = board(who, { [who + 'Battlefield']: [card('Depthshaker Titan', who), thopter, plain] }), map = computeStatics(t);
    expect(['melee', 'trample', 'haste'].every(k => hasKeywordWithStatics(thopter, k, map))).toBe(true);
    expect(hasKeywordWithStatics(plain, 'melee', map)).toBe(false);
  });

  it.each(ENGINE)("%s: Marchesa's dethrone puts a counter on a creature attacking the player with the most life, and not otherwise", who => {
    const [foe, other] = othersOf(who), bears = attacking(card('Grizzly Bears', who), foe);
    const s = attack(board(who, { [who + 'Battlefield']: [card('Marchesa, the Black Rose', who), bears] }), who, bears, foe);
    expect(on(s, who, bears).counters['+1/+1']).toBe(1);
    const t = attack(board(who, { [foe + 'Life']: 30, [other + 'Life']: 40, [who + 'Battlefield']: [card('Marchesa, the Black Rose', who), bears] }), who, bears, foe);
    expect(on(t, who, bears).counters['+1/+1'] || 0).toBe(0);
  });

  it.each(ENGINE)("%s: Cyberman Patrol's and Lost Monarch's afflict 3 — the defending player loses 3 as the creature becomes blocked", who => {
    const foe = othersOf(who)[0], thopter = attacking(card('Ornithopter', who), foe), corpse = attacking(card('Walking Corpse', who), foe);
    const s = board(who, { [who + 'Battlefield']: [card('Cyberman Patrol', who), card('Lost Monarch of Ifnir', who), thopter, corpse] });
    const blocked = (state, c) => drain(emitEvent(state, { type: 'becomesBlocked', controller: who, subject: c, defender: foe, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    expect(blocked(s, thopter)[foe + 'Life']).toBe(37);
    expect(blocked(s, corpse)[foe + 'Life']).toBe(37);
    const bears = attacking(card('Grizzly Bears', who), foe);
    expect(blocked(board(who, { [who + 'Battlefield']: [card('Cyberman Patrol', who), bears] }), bears)[foe + 'Life']).toBe(40);
  });

  it.each(ENGINE)("%s: Behind the Scenes gives skulk; Skyhunter Strike Force gives melee only while its controller controls their commander", who => {
    const foe = othersOf(who)[0], bears = card('Grizzly Bears', who);
    const map = computeStatics(board(who, { [who + 'Battlefield']: [card('Behind the Scenes', who), bears] }));
    expect(blockPairError(bears, card('Hill Giant', foe), map)).toMatch(/Skulk/);
    expect(blockPairError(bears, card('Llanowar Elves', foe), map)).toBeNull();
    const commander = card('Hill Giant', who, { isCommander: true });
    const led = computeStatics(board(who, { [who + 'Battlefield']: [card('Skyhunter Strike Force', who), bears, commander] }));
    expect(hasKeywordWithStatics(bears, 'melee', led)).toBe(true);
    const alone = computeStatics(board(who, { [who + 'Battlefield']: [card('Skyhunter Strike Force', who), bears] }));
    expect(hasKeywordWithStatics(bears, 'melee', alone)).toBe(false);
  });

  it.each(ENGINE)("%s: Spider-Punk gives another entering Spider riot — a +1/+1 counter for an engine seat — and not a Bear", who => {
    const spider = card('Giant Spider', who);
    const s = enterBattlefield(board(who, { currentPhase: 'main1', [who + 'Battlefield']: [card('Spider-Punk', who)] }), spider, who);
    const entered = s[who + 'Battlefield'].find(c => c.name === 'Giant Spider');
    expect((entered.counters?.['+1/+1'] || 0) + (entered.riotHaste ? 1 : 0)).toBe(1);
    const t = enterBattlefield(board(who, { currentPhase: 'main1', [who + 'Battlefield']: [card('Spider-Punk', who)] }), card('Grizzly Bears', who), who);
    const bears = t[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears');
    expect((bears.counters?.['+1/+1'] || 0) + (bears.riotHaste ? 1 : 0)).toBe(0);
  });
});
