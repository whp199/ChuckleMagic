import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-self-refs-282.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { findPermanent } from '../seats';
import { computeStatics, effectiveStats } from '../statics';
import { staticConditionOf } from '../staticConditions';
import { powerBlockRestrictionOf } from '../powerStaticShape';
import { blockPairError } from '../../services/combat';
import { hasKeywordWithStatics } from '../../services/rules';
import { untapsAllDuringOthersUntap, untapsAllColorsOf } from '../../services/triggers';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 30 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const activated = (c, re) => compileAbilities(c).find(a => a.kind === 'activated' && re.test(a.raw || ''));
const destroy = (s, id, by) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard', destroy: true }], by, { forceStackTriggers: true }));

describe('the reads (EDHREC cluster 282)', () => {
  it('reads each ability by the name its own text calls it', () => {
    expect(activated(card('Skithiryx, the Blight Dragon', 'ai'), /Regenerate/).effects).toMatchObject([{ kind: 'regenerateSelf', on: 'Skithiryx' }]);
    expect(activated(card('Ink-Eyes, Servant of Oni', 'ai'), /Regenerate/).effects).toMatchObject([{ kind: 'regenerateSelf', on: 'Ink-Eyes' }]);
    expect(activated(card('Underrealm Lich', 'ai'), /indestructible/).effects.map(e => e.kind)).toEqual(['grantKeywordsSelf', 'tapSelf']);
    expect(activated(card('Witch-king of Angmar', 'ai'), /indestructible/).effects.map(e => e.kind)).toEqual(['grantKeywordsSelf', 'tapSelf']);
    const tyvar = activated(card('Tyvar, the Pummeler', 'ai'), /indestructible/);
    expect(tyvar.costs).toEqual([{ kind: 'tapOther', amount: 1, filter: 'creature' }]);
    expect(activated(card('Arcanis the Omnipotent', 'ai'), /Return/).effects).toMatchObject([{ kind: 'returnNamedSelf', on: 'Arcanis' }]);
    const beast = card('Questing Beast', 'ai');
    expect(powerBlockRestrictionOf("Questing Beast can't be blocked by creatures with power 2 or less.", beast)).toEqual({ kind: 'floor', min: 3, selfOnly: true });
    expect(powerBlockRestrictionOf("Grizzly Bears can't be blocked by creatures with power 2 or less.", beast)).toBeNull();
    expect(compileAbilities(card('Jumbo Cactuar', 'ai'))[0]).toMatchObject({ kind: 'triggered', effects: [{ kind: 'selfPump', power: 9999 }] });
    expect(staticConditionOf('During your turn, Cid has flying.')).toEqual({ sentence: 'Cid has flying', condition: { kind: 'yourTurn' } });
    expect(staticConditionOf("During your turn, your opponents can't cast spells.")).toBeNull();
    const liege = card('Murkfiend Liege', 'ai');
    expect([untapsAllDuringOthersUntap(liege), untapsAllColorsOf(liege)]).toEqual(['creatures', ['green', 'blue']]);
  });
});

describe('regenerate by name (EDHREC cluster 282)', () => {
  it.each(ENGINE)('%s: Skithiryx and Ink-Eyes regenerate instead of being destroyed', who => {
    const foe = foeOf(who), sk = card('Skithiryx, the Blight Dragon', who), eyes = card('Ink-Eyes, Servant of Oni', who);
    const s = board(who, { [who + 'Battlefield']: [sk, eyes], [who + 'ManaPool']: pool({ B: 4, C: 1 }) });
    let t = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sk.instanceId, abilityId: activated(sk, /Regenerate/).id }));
    t = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: eyes.instanceId, abilityId: activated(eyes, /Regenerate/).id }));
    expect([on(t, sk.instanceId).regenerationShields, on(t, eyes.instanceId).regenerationShields]).toEqual([1, 1]);
    const hit = destroy(destroy(t, sk.instanceId, foe), eyes.instanceId, foe);
    expect(on(hit, sk.instanceId)).toMatchObject({ tapped: true, regenerationShields: 0 });
    expect(on(hit, eyes.instanceId)).toMatchObject({ tapped: true, regenerationShields: 0 });
  });
});

describe('indestructible, then tap it (EDHREC cluster 282)', () => {
  it.each(ENGINE)('%s: Underrealm Lich, Witch-king and Tyvar gain indestructible and tap; Day of Judgment spares them', who => {
    const foe = foeOf(who), lich = card('Underrealm Lich', who), king = card('Witch-king of Angmar', who), tyvar = card('Tyvar, the Pummeler', who), bears = card('Grizzly Bears', who), fodder = card('Island', who);
    const s = board(who, { [who + 'Battlefield']: [lich, king, tyvar, bears], [who + 'Hand']: [fodder] });
    let t = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: lich.instanceId, abilityId: activated(lich, /indestructible/).id }));
    expect(t[who + 'Life']).toBe(36);
    t = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: king.instanceId, abilityId: activated(king, /indestructible/).id }));
    expect(t[who + 'Hand']).toHaveLength(0);
    t = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: tyvar.instanceId, abilityId: activated(tyvar, /indestructible/).id }));
    // Tyvar's cost tapped the other creature, then the ability tapped Tyvar.
    expect(on(t, bears.instanceId).tapped).toBe(true);
    for (const c of [lich, king, tyvar]) {
      expect(on(t, c.instanceId).tapped).toBe(true);
      expect(on(t, c.instanceId).tempGrants).toContain('indestructible');
    }
    const wiped = drain(applyMutations(t, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' }, exile: false }], foe, {}));
    expect([lich, king, tyvar].every(c => on(wiped, c.instanceId))).toBe(true);
    expect(on(wiped, bears.instanceId)).toBeFalsy();
  });
});

describe('Arcanis, Questing Beast and Jumbo Cactuar (EDHREC cluster 282)', () => {
  it.each(ENGINE)('%s: Arcanis returns itself; Questing Beast evades power 2 or less; the Cactuar swings for 10,000', who => {
    const foe = foeOf(who), arcanis = card('Arcanis the Omnipotent', who);
    const s = board(who, { [who + 'Battlefield']: [arcanis], [who + 'ManaPool']: pool({ U: 2, C: 2 }) });
    const back = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: arcanis.instanceId, abilityId: activated(arcanis, /Return/).id }));
    expect(on(back, arcanis.instanceId)).toBeFalsy();
    expect(back[who + 'Hand'].map(c => c.instanceId)).toContain(arcanis.instanceId);
    const beast = card('Questing Beast', who, { attacking: true, tapped: true, attackingPlayer: foe }), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const qs = board(who, { [who + 'Battlefield']: [beast], [foe + 'Battlefield']: [bears, giant] });
    const st = computeStatics(qs);
    expect(blockPairError(beast, bears, st)).toMatch(/power is less than 3/);
    expect(blockPairError(beast, giant, st)).toBeNull();
    const cactuar = card('Jumbo Cactuar', who);
    const cs = board(who, { [who + 'Battlefield']: [cactuar], currentPhase: 'declareAttackers' });
    const attacked = drain(act(cs, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: cactuar.instanceId, target: foe }] }));
    expect(effectiveStats(attacked, on(attacked, cactuar.instanceId)).power).toBe(10000);
  });
});

describe('Cid and Murkfiend Liege (EDHREC cluster 282)', () => {
  it.each(ENGINE)("%s: Cid flies only during its controller's turn; Murkfiend Liege untaps green and blue creatures at another player's untap step", who => {
    const cid = card('Cid, Freeflier Pilot', who), foe = foeOf(who);
    const mine = board(who, { [who + 'Battlefield']: [cid] });
    expect(hasKeywordWithStatics(cid, 'flying', computeStatics(mine))).toBe(true);
    const theirs = { ...mine, activePlayer: foe, priorityPlayer: foe };
    expect(hasKeywordWithStatics(cid, 'flying', computeStatics(theirs))).toBe(false);
    const liege = card('Murkfiend Liege', who, { tapped: true }), elves = card('Llanowar Elves', who, { tapped: true }),
      merfolk = card('Coral Merfolk', who, { tapped: true }), giant = card('Hill Giant', who, { tapped: true });
    const order = ['player', 'ai', 'ai2', 'ai3'];
    // The seat before the next active player ends its turn; the next one is not `who`.
    const enders = order.filter(s => order[(order.indexOf(s) + 1) % 4] !== who && s !== who);
    const ender = enders[0];
    const s = { ...board(ender, { [who + 'Battlefield']: [liege, elves, merfolk, giant] }), currentPhase: 'end', turnNumber: 6 };
    const next = progressPhase(s);
    expect(next.activePlayer).not.toBe(who);
    expect([liege, elves, merfolk].map(c => on(next, c.instanceId).tapped)).toEqual([false, false, false]);
    expect(on(next, giant.instanceId).tapped).toBe(true);
  });
});
