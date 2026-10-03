import { describe, it, expect, vi, afterEach } from 'vitest';
import fixture from './fixtures/edhrec-trickery-and-mirror-265.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { finishResolutionCast } from '../resolutionCast';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
afterEach(() => vi.restoreAllMocks());

// The foe's Divination on the stack, then `who` holding priority with the Trickery.
const trickeryBoard = (who, foe, library) => {
  const divination = card('Divination', foe), trickery = card("Tibalt's Trickery", who);
  const s = board(foe, { [foe + 'Hand']: [divination], [foe + 'ManaPool']: pool({ U: 1, C: 2 }), [foe + 'Library']: library,
    [who + 'Hand']: [trickery], [who + 'ManaPool']: pool({ R: 1, C: 1 }) });
  const cast = act(s, foe, { type: 'CAST_SPELL', cardId: divination.instanceId });
  return { divination, trickery, cast: { ...cast, priorityPlayer: who } };
};

describe("Tibalt's Trickery (EDHREC cluster 265)", () => {
  it('reads one counter whose rest is its rung', () => {
    expect(compileAbilities(card("Tibalt's Trickery", 'ai'))[0].effects).toMatchObject([{ kind: 'counterSpell', trickery: true }]);
  });

  it.each(ENGINE)('%s: counters, mills one at random, skips the same name and the lands, and its victim casts the Mulldrifter free', who => {
    const foe = foeOf(who);
    const library = ['Island', 'Island', 'Divination', 'Island', 'Mulldrifter', 'Swamp', 'Swamp', 'Swamp', 'Swamp'].map(n => card(n, foe));
    const { divination, trickery, cast } = trickeryBoard(who, foe, library);
    const item = cast.stack.find(i => i.card.instanceId === divination.instanceId);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const done = drain(act(cast, who, { type: 'CAST_SPELL', cardId: trickery.instanceId, targetCardId: item.instanceId }));
    expect(done[foe + 'Graveyard'].map(c => c.name).sort()).toEqual(['Divination', 'Island']);
    expect(done[who + 'Graveyard'].map(c => c.name)).toContain("Tibalt's Trickery");
    expect(live(done, library[4].instanceId)).toBeTruthy();
    expect(done.pendingResolutionCast).toBeFalsy();
    // The exiled Island, Divination and Island go to the bottom.
    expect(done[foe + 'Library'].slice(-3).map(c => c.name).sort()).toEqual(['Divination', 'Island', 'Island']);
    expect(done[foe + 'Exile']).toHaveLength(0);
    expect(done.logHistory.some(l => /\[Trickery\] "Tibalt's Trickery": 1 is chosen at random\./.test(l))).toBe(true);
  });

  it('the random pick can be three, and a human victim is offered the cast', () => {
    const library = ['Island', 'Island', 'Island', 'Hill Giant', 'Mulldrifter', 'Swamp'].map(n => card(n, 'player'));
    const divination = card('Divination', 'player'), trickery = card("Tibalt's Trickery", 'ai');
    const s = human(board('player', { playerHand: [divination], playerManaPool: pool({ U: 1, C: 2 }), playerLibrary: library,
      aiHand: [trickery], aiManaPool: pool({ R: 1, C: 1 }) }), 'player');
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: divination.instanceId });
    const item = cast.stack.find(i => i.card.instanceId === divination.instanceId);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const done = drain(act({ ...cast, priorityPlayer: 'ai' }, 'ai', { type: 'CAST_SPELL', cardId: trickery.instanceId, targetCardId: item.instanceId }));
    expect(done.playerGraveyard.map(c => c.name).sort()).toEqual(['Divination', 'Island', 'Island', 'Island']);
    expect(done.pendingResolutionCast).toMatchObject({ controller: 'player', cardIds: [library[3].instanceId] });
    const declined = finishResolutionCast(done, null);
    expect(declined.playerLibrary.at(-1).name).toBe('Hill Giant');
    expect(declined.aiGraveyard.map(c => c.name)).toContain("Tibalt's Trickery");
    expect(declined.playerGraveyard.map(c => c.name)).not.toContain("Tibalt's Trickery");
  });
});

describe('Beseech the Mirror (EDHREC cluster 265)', () => {
  const library = owner => ['Island', 'Mulldrifter', 'Hill Giant', 'Shivan Dragon', 'Island', 'Serra Angel'].map(n => card(n, owner));

  it('reads bargain and the search-exile-cast as one rung', () => {
    const abilities = compileAbilities(card('Beseech the Mirror', 'ai'));
    expect(abilities.find(a => a.keyword === 'bargain')).toMatchObject({ kind: 'additionalCost' });
    expect(abilities.find(a => a.kind === 'spell').effects).toMatchObject([{ kind: 'beseech', mvMax: 4 }]);
  });

  it.each(ENGINE)('%s: bargained, it finds Hill Giant and casts it free; unbargained, Shivan Dragon goes to the hand', who => {
    const beseech = card('Beseech the Mirror', who), thopter = card('Ornithopter', who), lib = library(who);
    const s = board(who, { [who + 'Hand']: [beseech], [who + 'Battlefield']: [thopter], [who + 'Library']: lib, [who + 'ManaPool']: pool({ B: 3, C: 1 }) });
    const bargained = drain(act(s, who, { type: 'CAST_SPELL', cardId: beseech.instanceId, additionalCostChoices: [0], sacrificeIds: [thopter.instanceId] }));
    expect(live(bargained, lib[2].instanceId)).toBeTruthy();
    expect(bargained[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Beseech the Mirror', 'Ornithopter']);
    expect(bargained[who + 'Library']).toHaveLength(5);
    expect(bargained.logHistory.some(l => /exiles a card face down/.test(l))).toBe(true);
    expect(bargained.logHistory.some(l => /exiles a card face down.*Hill Giant/.test(l))).toBe(false);
    const plain = drain(act(s, who, { type: 'CAST_SPELL', cardId: beseech.instanceId, additionalCostChoices: [1] }));
    expect(plain[who + 'Hand'].map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(plain[who + 'Exile']).toHaveLength(0);
    expect(live(plain, thopter.instanceId)).toBeTruthy();
  });

  it('a human picks from the library; bargained, a card of mana value 4 or less is offered free, else it goes to the hand', () => {
    const beseech = card('Beseech the Mirror', 'player'), thopter = card('Ornithopter', 'player'), lib = library('player');
    const s = human(board('player', { playerHand: [beseech], playerBattlefield: [thopter], playerLibrary: lib, playerManaPool: pool({ B: 3, C: 1 }) }), 'player');
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: beseech.instanceId, additionalCostChoices: [0], sacrificeIds: [thopter.instanceId] });
    const asked = drain(cast);
    const req = asked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'beseechPick', kind: 'cards', min: 1, max: 1, audience: 'player' });
    expect(req.cards).toHaveLength(6);
    const giant = resumeRequest(asked, req, [lib[2].instanceId]).state;
    expect(giant.pendingResolutionCast).toMatchObject({ controller: 'player', cardIds: [lib[2].instanceId] });
    expect(giant.playerExile.find(c => c.instanceId === lib[2].instanceId)).toMatchObject({ faceDown: true, hiddenBy: 'player' });
    const kept = finishResolutionCast(giant, null);
    expect(kept.playerHand.map(c => c.name)).toEqual(['Hill Giant']);
    expect(kept.playerHand[0].faceDown).toBeFalsy();
    expect(kept.playerGraveyard.map(c => c.name)).toContain('Beseech the Mirror');
    const dragon = resumeRequest(asked, req, [lib[3].instanceId]).state;
    expect(dragon.pendingResolutionCast).toBeFalsy();
    expect(dragon.playerHand.map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(dragon.stack).toHaveLength(0);
  });
});
