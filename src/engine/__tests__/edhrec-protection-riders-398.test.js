// EDHREC cluster 398 — protection and riders: protection from a colour of
// the caster's choice with a draw or a scry after it (Shelter, Gods Willing),
// a grant whose counter needs a Vampire (Sorin, Imperious Bloodlord), each
// artifact of exactly X destroyed (Dauntless Dismantler), and a player with
// protection from each of their opponents (Absolute Virtue). Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-protection-riders-398.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const islands = (owner, n) => Array.from({ length: n }, () => card('Island', owner));
const protectedFrom = c => (c.tempProtection || []).length > 0 || (c.protection || []).length > 0 || Object.keys(c).some(k => /protection/i.test(k) && Array.isArray(c[k]) && c[k].length);

describe('protection and riders (EDHREC cluster 398)', () => {
  it.each(ENGINE)('%s: Shelter gives a creature protection from a colour and draws a card', who => {
    const bears = card('Grizzly Bears', who), shelter = card('Shelter', who);
    const done = act(board(who, { [who + 'Battlefield']: [bears], [who + 'Hand']: [shelter], [who + 'Library']: islands(who, 3), [who + 'ManaPool']: pool({ W: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: shelter.instanceId, targetCardId: bears.instanceId });
    expect(protectedFrom(live(done, bears))).toBe(true);
    expect(done[who + 'Hand']).toHaveLength(1);
    expect(done[who + 'Library']).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Gods Willing gives a creature protection from a colour and scries 1', who => {
    const bears = card('Grizzly Bears', who), willing = card('Gods Willing', who);
    const done = act(board(who, { [who + 'Battlefield']: [bears], [who + 'Hand']: [willing], [who + 'Library']: islands(who, 3), [who + 'ManaPool']: pool({ W: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: willing.instanceId, targetCardId: bears.instanceId });
    expect(protectedFrom(live(done, bears))).toBe(true);
    expect(done.logHistory.some(l => /scr(y|ies)|top of (their|its) library|looks at the top/i.test(l))).toBe(true);
  });

  it.each(ENGINE)("%s: Sorin's +1 grants deathtouch and lifelink, and a +1/+1 counter only to a Vampire", who => {
    const sorin = card('Sorin, Imperious Bloodlord', who, { counters: { loyalty: 4 } });
    const nighthawk = card('Vampire Nighthawk', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [sorin, nighthawk, bears] });
    const plusOne = activatableAbilities(sorin, computeStatics(s)).find(a => /deathtouch and lifelink/.test(a.raw || ''));
    const onVampire = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sorin.instanceId, abilityId: plusOne.id, targetCardId: nighthawk.instanceId });
    expect(normalizeCounters(live(onVampire, nighthawk))['+1/+1']).toBe(1);
    const onBears = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sorin.instanceId, abilityId: plusOne.id, targetCardId: bears.instanceId });
    expect(normalizeCounters(live(onBears, bears))['+1/+1'] || 0).toBe(0);
    expect(hasKeywordWithStatics(live(onBears, bears), 'deathtouch', computeStatics(onBears))).toBe(true);
  });

  it.each(ENGINE)('%s: Dauntless Dismantler destroys each artifact with mana value exactly X', who => {
    const [foe] = foesOf(who);
    const dismantler = card('Dauntless Dismantler', who);
    const stone = card('Mind Stone', foe), ring = card('Sol Ring', foe), thopter = card('Ornithopter', foe);
    const s = board(who, { [who + 'Battlefield']: [dismantler], [foe + 'Battlefield']: [stone, ring, thopter], [who + 'ManaPool']: pool({ W: 1, C: 4 }) });
    const ability = activatableAbilities(dismantler, computeStatics(s)).find(a => /Destroy each artifact/.test(a.raw || ''));
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: dismantler.instanceId, abilityId: ability.id, xValue: 2 });
    expect([stone, ring, thopter].map(c => !!live(done, c))).toEqual([false, true, true]);
    expect(live(done, dismantler)).toBeUndefined();
  });

  it.each(ENGINE)('%s: Absolute Virtue keeps opponents from targeting or damaging its controller', who => {
    const [foe] = foesOf(who);
    const s = board(foe, { [who + 'Battlefield']: [card('Absolute Virtue', who)], [foe + 'ManaPool']: pool({ R: 1 }) });
    const bolt = card('Lightning Bolt', foe);
    expect(valid({ ...s, [foe + 'Hand']: [bolt] }, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who })).toBe(false);
    // Its controller's own spell may still aim at them.
    const own = card('Lightning Bolt', who);
    expect(valid(board(who, { [who + 'Battlefield']: s[who + 'Battlefield'], [who + 'Hand']: [own], [who + 'ManaPool']: pool({ R: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: own.instanceId, targetCardId: who })).toBe(true);
    // An opponent's attacker deals it no combat damage.
    const giant = card('Hill Giant', foe);
    const fight = board(foe, { currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
      [who + 'Battlefield']: s[who + 'Battlefield'], [foe + 'Battlefield']: [{ ...giant, attacking: true, attackingPlayer: who, tapped: true, blockedBy: [] }] });
    expect(drain(resolveCombatDamageStep(fight))[who + 'Life']).toBe(40);
  });
});
