import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-blocking-330.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { computeStatics } from '../statics';
import { blockPairError, blockDeclarationError, menaceError, isUnblockableAttacker, assignAiBlocks } from '../../services/combat';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const legal = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const activated = c => compileAbilities(c).filter(a => a.kind === 'activated' || a.kind === 'loyalty');
const activate = (s, who, source, ability, targetCardId) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...(targetCardId ? { targetCardId } : {}) }));
const blockedBy = (s, attacker, blocker) => blockPairError(attacker, blocker, computeStatics(s));

describe('the reads (EDHREC cluster 330)', () => {
  it('reads each blocking restriction', () => {
    const grant = c => activated(c).flatMap(a => a.effects).find(e => e.kind === 'targetGrant');
    expect(grant(card('K-9, Mark I', 'ai'))).toMatchObject({ target: 'legendary creature', keywords: ['unblockable'] });
    expect(grant(card('Merfolk Sovereign', 'ai'))).toMatchObject({ target: 'Merfolk creature' });
    expect(grant(card('Deekah, Fractal Theorist', 'ai'))).toMatchObject({ target: 'creature token' });
    expect(grant(card('Kaito, Cunning Infiltrator', 'ai'))).toMatchObject({ target: 'creature you control', targetMin: 0 });
    expect(activated(card('Gingerbrute', 'ai'))[0].effects).toMatchObject([{ kind: 'selfUnblockable', flag: 'blockableOnlyByHaste' }]);
  });
});

describe('blocking restrictions (EDHREC cluster 330)', () => {
  it.each(ENGINE)("%s: K-9 makes a legendary creature unblockable, and refuses a nonlegendary target", who => {
    const k9 = card('K-9, Mark I', who), isamaru = card('Isamaru, Hound of Konda', who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [k9, isamaru, bears], [who + 'ManaPool']: pool({ U: 1, C: 1 }) });
    const affirm = activated(k9).find(a => a.effects.some(e => e.kind === 'targetGrant'));
    expect(legal(s0, who, { type: 'ACTIVATE_ABILITY', cardId: k9.instanceId, abilityId: affirm.id, targetCardId: bears.instanceId })).toBe(false);
    const s = activate(s0, who, k9, affirm, isamaru.instanceId);
    expect(isUnblockableAttacker(on(s, who, isamaru), computeStatics(s))).toBe(true);
    expect(blockedBy(s, on(s, who, isamaru), card('Hill Giant', foeOf(who)))).toBeTruthy();
  });

  it.each(ENGINE)('%s: Merfolk Sovereign and Deekah aim only at a Merfolk or a creature token', who => {
    const sovereign = card('Merfolk Sovereign', who), looter = card('Merfolk Looter', who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [sovereign, looter, bears] });
    const tap = activated(sovereign)[0];
    expect(legal(s0, who, { type: 'ACTIVATE_ABILITY', cardId: sovereign.instanceId, abilityId: tap.id, targetCardId: bears.instanceId })).toBe(false);
    expect(isUnblockableAttacker(on(activate(s0, who, sovereign, tap, looter.instanceId), who, looter), null)).toBe(true);
    const deekah = card('Deekah, Fractal Theorist', who), token = card('Grizzly Bears', who, { isToken: true, name: 'Bear Token', typeLine: 'Token Creature — Bear' });
    const t0 = board(who, { [who + 'Battlefield']: [deekah, token, card('Hill Giant', who)], [who + 'ManaPool']: pool({ U: 1, C: 3 }) });
    const grant = activated(deekah).find(a => a.effects.some(e => e.kind === 'targetGrant'));
    expect(legal(t0, who, { type: 'ACTIVATE_ABILITY', cardId: deekah.instanceId, abilityId: grant.id, targetCardId: t0[who + 'Battlefield'][2].instanceId })).toBe(false);
    expect(isUnblockableAttacker(on(activate(t0, who, deekah, grant, token.instanceId), who, token), null)).toBe(true);
  });

  it.each(ENGINE)("%s: Gingerbrute can't be blocked this turn except by a creature with haste", who => {
    const ginger = card('Gingerbrute', who), s0 = board(who, { [who + 'Battlefield']: [ginger], [who + 'ManaPool']: pool({ C: 1 }) });
    const s = activate(s0, who, ginger, activated(ginger)[0]);
    const g = on(s, who, ginger), foe = foeOf(who);
    expect(blockedBy(s, g, card('Grizzly Bears', foe))).toMatch(/except by creatures with haste/);
    expect(blockedBy(s, g, card('Raging Goblin', foe))).toBeNull();
    expect(blockedBy(s0, on(s0, who, ginger), card('Grizzly Bears', foe))).toBeNull();
  });

  it.each(ENGINE)("%s: Hungering Hydra and Alpha Authority's host take one blocker at most", who => {
    const hydra = card('Hungering Hydra', who, { counters: { '+1/+1': 4 } }), bears = card('Grizzly Bears', who), aura = card('Alpha Authority', who, { attachedTo: bears.instanceId });
    const s = board(who, { [who + 'Battlefield']: [hydra, bears, aura] }), map = computeStatics(s), foe = foeOf(who);
    const [b1, b2] = [card('Grizzly Bears', foe), card('Hill Giant', foe)];
    expect(menaceError(hydra, 2, map)).toMatch(/more than one creature/);
    expect(menaceError(hydra, 1, map)).toBeNull();
    expect(blockDeclarationError(hydra, b2, { currentBlockerIds: [b1.instanceId], sideCreatures: [b1, b2], staticsMap: map })).toMatch(/more than one creature/);
    expect(menaceError(bears, 2, map)).toMatch(/more than one creature/);
    expect(hasKeywordWithStatics(bears, 'hexproof', map)).toBe(true);
  });

  it.each(ENGINE)("%s: Azure Beastbinder and Locke refuse the blockers their power edges name", who => {
    const binder = card('Azure Beastbinder', who), locke = card('Locke, Treasure Hunter', who);
    const s = board(who, { [who + 'Battlefield']: [binder, locke] }), foe = foeOf(who);
    expect(blockedBy(s, binder, card('Grizzly Bears', foe))).toMatch(/power is greater than 1/);
    expect(blockedBy(s, binder, card('Llanowar Elves', foe))).toBeNull();
    expect(blockedBy(s, locke, card('Hill Giant', foe))).toMatch(/power is greater/);
    expect(blockedBy(s, locke, card('Grizzly Bears', foe))).toBeNull();
    // The practice seat's blocks agree.
    const giant = card('Hill Giant', foe), elves = card('Llanowar Elves', foe);
    const { assignments } = assignAiBlocks({ attackers: [binder], blockers: [giant, elves], staticsMap: computeStatics(s) });
    expect(assignments[binder.instanceId] || []).not.toContain(giant.instanceId);
  });

  it.each(ENGINE)("%s: Norman Osborn can't be blocked", who => {
    const norman = card('Norman Osborn // Green Goblin', who), s = board(who, { [who + 'Battlefield']: [norman] });
    expect(isUnblockableAttacker(norman, computeStatics(s))).toBe(true);
  });

  it.each(ENGINE)("%s: Kaito's +1 makes up to one of its controller's creatures unblockable and loots", who => {
    const kaito = card('Kaito, Cunning Infiltrator', who, { counters: { loyalty: 3 } }), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [kaito, bears], [who + 'Hand']: [card('Forest', who)] });
    const plus = activated(kaito).find(a => a.costs?.[0]?.amount === 1);
    const s = activate(s0, who, kaito, plus, bears.instanceId);
    expect(isUnblockableAttacker(on(s, who, bears), computeStatics(s))).toBe(true);
    expect(s[who + 'Graveyard']).toHaveLength(1);
    expect(on(s, who, kaito).counters.loyalty).toBe(4);
  });
});

describe('the human decides (EDHREC cluster 330)', () => {
  it("is refused a second blocker on an engine seat's Hungering Hydra", () => {
    const hydra = card('Hungering Hydra', 'ai', { counters: { '+1/+1': 3 }, attacking: true });
    const [b1, b2] = [card('Grizzly Bears', 'player'), card('Hill Giant', 'player')];
    const s = human(board('ai', { aiBattlefield: [hydra], playerBattlefield: [b1, b2] }), 'player');
    expect(blockDeclarationError(hydra, b1, { currentBlockerIds: [], sideCreatures: [b1, b2], staticsMap: computeStatics(s) })).toBeNull();
    expect(blockDeclarationError(hydra, b2, { currentBlockerIds: [b1.instanceId], sideCreatures: [b1, b2], staticsMap: computeStatics(s) })).toMatch(/more than one creature/);
  });
});
