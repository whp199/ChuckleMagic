import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-impulse-323.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, spellSelfImpulse } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { finishResolutionCast } from '../resolutionCast';
import { effectiveStats } from '../statics';
import { turnOrdinal } from '../phases';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_im_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || SEATS.find(s => s !== who);
const othersOf = who => SEATS.filter(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const exiled = (s, seat, c) => (s[seat + 'Exile'] || []).find(x => x.instanceId === c.instanceId);
const atStep = (s, who, phase) => drain(beginPhaseTriggers({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: phase, phaseTriggersFiredFor: null }));

describe('the reads (EDHREC cluster 323)', () => {
  it('reads each impulse with its rider', () => {
    const effects = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered' || a.kind === 'loyalty').map(a => a.effects.map(e => e.kind));
    expect(spellSelfImpulse(compiledSpellEffects(card('Blazing Crescendo', 'ai')))).toMatchObject({ amount: 1, duration: 'endOfNextTurn', lead: [{ kind: 'pump' }] });
    expect(spellSelfImpulse(compiledSpellEffects(card('Glimpse the Impossible', 'ai')))).toMatchObject({ amount: 3, delayed: { token: { subtype: 'Eldrazi Spawn' } } });
    expect(effects('Chandra, Torch of Defiance')[0]).toEqual(['castTopOrBurn']);
    expect(effects('Bonehoard Dracosaur')[0]).toEqual(['exileTopSelf', 'playExiledWindow', 'token', 'token']);
    expect(effects('Stolen Strategy')[0]).toEqual(['exileTopPlayersPlay']);
    expect(effects('Fallen Shinobi').at(-1)).toEqual(['exileTopPlayersPlay']);
    expect(effects('Tablet of Discovery')[0]).toEqual(['millThenWindow']);
    expect(compileAbilities(card('Savvy Trader', 'ai')).find(a => a.kind === 'triggered').effects[0]).toMatchObject({ kind: 'exileTarget', zone: 'graveyard', castWindow: { duration: 'whileExiled', includeLands: true } });
  });
});

describe('impulse draws (EDHREC cluster 323)', () => {
  it.each(ENGINE)("%s: Blazing Crescendo pumps its target, then exiles the top card until the end of its controller's next turn", who => {
    const bears = card('Grizzly Bears', who), crescendo = card('Blazing Crescendo', who), bolt = card('Lightning Bolt', who);
    const s0 = board(who, { [who + 'Battlefield']: [bears], [who + 'Hand']: [crescendo], [who + 'ManaPool']: pool({ R: 1, C: 1 }), [who + 'Library']: [bolt, card('Island', who)] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: crescendo.instanceId, targetCardId: bears.instanceId }));
    expect(effectiveStats(s, on(s, who, bears))).toMatchObject({ power: 5, toughness: 3 });
    expect(exiled(s, who, bolt)?.castPermission).toMatchObject({ by: who, includeLands: true });
    expect(exiled(s, who, bolt).castPermission.expiresAfterTurn).toBeGreaterThan(turnOrdinal(s));
  });

  it.each(ENGINE)("%s: Tablet of Discovery mills a card its controller may play from the graveyard this turn", who => {
    const tablet = card('Tablet of Discovery', who), forest = card('Forest', who);
    const s = drain(act(board(who, { [who + 'Hand']: [tablet], [who + 'ManaPool']: pool({ R: 1, C: 2 }), [who + 'Library']: [forest, card('Island', who)] }), who,
      { type: 'CAST_SPELL', cardId: tablet.instanceId }));
    expect(s[who + 'Graveyard'].find(c => c.instanceId === forest.instanceId)?.castPermission).toMatchObject({ by: who, zone: 'graveyard', includeLands: true });
  });

  it.each(ENGINE)("%s: Savvy Trader exiles a permanent card from its graveyard to play while it stays exiled", who => {
    const trader = card('Savvy Trader', who), stone = card('Mind Stone', who);
    const s = drain(act(board(who, { [who + 'Hand']: [trader], [who + 'ManaPool']: pool({ G: 1, C: 3 }), [who + 'Graveyard']: [stone] }), who,
      { type: 'CAST_SPELL', cardId: trader.instanceId }));
    expect(exiled(s, who, stone)?.castPermission).toMatchObject({ by: who, includeLands: true });
    expect(exiled(s, who, stone).castPermission.expiresAfterTurn).toBeUndefined();
  });

  it.each(ENGINE)("%s: Bonehoard Dracosaur's upkeep: two cards to play this turn, a Dinosaur for a land, a Treasure for a nonland card", who => {
    const forest = card('Forest', who), bolt = card('Lightning Bolt', who);
    const s = atStep(board(who, { [who + 'Battlefield']: [card('Bonehoard Dracosaur', who)], [who + 'Library']: [forest, bolt, card('Island', who)] }), who, 'upkeep');
    expect([exiled(s, who, forest), exiled(s, who, bolt)].every(c => c?.castPermission?.by === who)).toBe(true);
    const tokens = s[who + 'Battlefield'].filter(c => c.isToken).map(c => c.name).sort();
    expect(tokens).toEqual(['Dinosaur Token', 'Treasure Token']);
    const lands = atStep(board(who, { [who + 'Battlefield']: [card('Bonehoard Dracosaur', who)], [who + 'Library']: [card('Forest', who), card('Island', who)] }), who, 'upkeep');
    expect(lands[who + 'Battlefield'].filter(c => c.isToken).map(c => c.name)).toEqual(['Dinosaur Token']);
  });

  it.each(ENGINE)("%s: Fallen Shinobi takes the damaged player's top two, free this turn", who => {
    const foe = foeOf(who), shinobi = card('Fallen Shinobi', who), dragon = card('Shivan Dragon', foe), forest = card('Forest', foe);
    const s0 = board(who, { [who + 'Battlefield']: [shinobi], [foe + 'Library']: [dragon, forest, card('Island', foe)] });
    const s = drain(emitEvent(s0, { type: 'combatDamageToPlayer', controller: who, subject: shinobi, payload: { damage: 5, defender: foe } }, {}).state);
    expect(exiled(s, foe, dragon)?.castPermission).toMatchObject({ by: who, free: true, includeLands: true });
    expect(exiled(s, foe, forest)?.castPermission?.by).toBe(who);
  });

  it.each(ENGINE)("%s: Stolen Strategy exiles each opponent's top card to cast with any color this turn", who => {
    const s = atStep(board(who, { [who + 'Battlefield']: [card('Stolen Strategy', who)],
      ...Object.fromEntries(othersOf(who).map(seat => [seat + 'Library', [card('Lightning Bolt', seat), card('Island', seat)]])) }), who, 'upkeep');
    for (const seat of othersOf(who)) {
      const taken = s[seat + 'Exile'].filter(c => c.castPermission?.by === who);
      expect(taken).toHaveLength(1);
      expect(taken[0].castPermission).toMatchObject({ anyColor: true, includeLands: false });
    }
  });

  it.each(ENGINE)("%s: Chandra's +1 burns each opponent for a card not cast — a land, or one it can't pay for", who => {
    const plus = c => compileAbilities(c).find(a => a.kind === 'loyalty' && a.effects[0].kind === 'castTopOrBurn');
    for (const top of ['Forest', 'Shivan Dragon']) {
      const chandra = card('Chandra, Torch of Defiance', who, { counters: { loyalty: 4 } }), first = card(top, who);
      const s0 = board(who, { [who + 'Battlefield']: [chandra], [who + 'Library']: [first, card('Island', who)] });
      const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: chandra.instanceId, abilityId: plus(chandra).id }));
      expect(exiled(s, who, first)).toBeTruthy();
      expect(exiled(s, who, first).castPermission).toBeUndefined();
      for (const seat of othersOf(who)) expect(s[seat + 'Life']).toBe(s0[seat + 'Life'] - 2);
    }
  });

  it.each(ENGINE)("%s: Chandra's +1 casts a Lightning Bolt it can pay for, and burns nobody", who => {
    const chandra = card('Chandra, Torch of Defiance', who, { counters: { loyalty: 4 } }), bolt = card('Lightning Bolt', who);
    const plus = compileAbilities(chandra).find(a => a.kind === 'loyalty' && a.effects[0].kind === 'castTopOrBurn');
    const s0 = board(who, { [who + 'Battlefield']: [chandra, card('Mountain', who)], [who + 'Library']: [bolt, card('Island', who)] });
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: chandra.instanceId, abilityId: plus.id }));
    expect(s[who + 'Graveyard'].some(c => c.instanceId === bolt.instanceId)).toBe(true);
    expect(othersOf(who).reduce((n, seat) => n + (s0[seat + 'Life'] - s[seat + 'Life']), 0)).toBe(3);
    // The Bolt was paid for: the Mountain is tapped.
    expect(s[who + 'Battlefield'].find(c => c.name === 'Mountain')?.tapped).toBe(true);
  });

  it.each(ENGINE)("%s: Glimpse the Impossible's end step sweeps what is still exiled into Eldrazi Spawn", who => {
    const glimpse = card('Glimpse the Impossible', who), cards = [card('Lightning Bolt', who), card('Shivan Dragon', who), card('Forest', who)];
    const s = drain(act(board(who, { [who + 'Hand']: [glimpse], [who + 'ManaPool']: pool({ R: 1, C: 2 }), [who + 'Library']: [...cards, card('Island', who)] }), who,
      { type: 'CAST_SPELL', cardId: glimpse.instanceId }));
    expect(cards.every(c => exiled(s, who, c)?.castPermission?.by === who)).toBe(true);
    const end = drain(emitEvent({ ...s, currentPhase: 'end' }, { type: 'endStep', controller: who }, {}).state);
    expect(cards.every(c => end[who + 'Graveyard'].some(g => g.instanceId === c.instanceId))).toBe(true);
    expect(end[who + 'Battlefield'].filter(c => c.isToken && /Spawn/.test(c.name))).toHaveLength(3);
  });
});

describe('the human decides (EDHREC cluster 323)', () => {
  it("is offered Chandra's exiled card, and declining it burns each opponent", () => {
    const chandra = card('Chandra, Torch of Defiance', 'player', { counters: { loyalty: 4 } }), bolt = card('Lightning Bolt', 'player');
    const plus = compileAbilities(chandra).find(a => a.kind === 'loyalty' && a.effects[0].kind === 'castTopOrBurn');
    const s0 = human(board('player', { playerBattlefield: [chandra], playerLibrary: [bolt, card('Island', 'player')] }), 'player');
    const asked = drain(act(s0, 'player', { type: 'ACTIVATE_ABILITY', cardId: chandra.instanceId, abilityId: plus.id }));
    expect(asked.pendingResolutionCast).toMatchObject({ cardIds: [bolt.instanceId] });
    const done = finishResolutionCast(asked, null);
    expect(exiled(done, 'player', bolt)).toBeTruthy();
    for (const seat of othersOf('player')) expect(done[seat + 'Life']).toBe(s0[seat + 'Life'] - 2);
  });
});
