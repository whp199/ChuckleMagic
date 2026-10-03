import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-riders-312.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { adventureFaceIndex } from '../castFaces';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const dies = (s, who, id) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard' }], who, { forceStackTriggers: true }));
const endStep = (s, who) => drain(beginPhaseTriggers({ ...s, activePlayer: who, currentPhase: 'end', phaseTriggersFiredFor: null }));

describe('the reads (EDHREC cluster 312)', () => {
  it('reads the gates, the returns and the riders', () => {
    const triggerOf = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered');
    expect(compileAbilities(card('Wilhelt, the Rotcleaver', 'ai')).filter(a => a.kind === 'triggered')[1].effects).toMatchObject([{ kind: 'sacrificeGate', filter: 'zombie', optional: true }]);
    expect(triggerOf('Angelic Destiny').effects).toMatchObject([{ kind: 'returnAuraAfterHostDies' }]);
    expect(triggerOf('Ghoulish Impetus').effects).toMatchObject([{ kind: 'returnAuraNextEndStep' }]);
    expect(triggerOf('Gift of Immortality').effects).toMatchObject([{ kind: 'returnAuraNextEndStep', withHost: true }]);
    expect(triggerOf('Disciple of the Vault').effects).toMatchObject([{ kind: 'life', amount: -1, who: 'opponent', scope: 'target', optional: true }]);
    const folio = compileAbilities(card('Folio of Fancies', 'ai')).filter(a => a.kind === 'activated');
    expect(folio[0].effects).toMatchObject([{ kind: 'draw', amount: 'X', xFrom: { kind: 'activationX' } }]);
    expect(folio[1].effects).toMatchObject([{ kind: 'millEachOpponentByHand' }]);
  });
});

describe('returns and riders (EDHREC cluster 312)', () => {
  it.each(ENGINE)("%s: Wilhelt's end step trades a Zombie for a card; Reactor Raid trades an artifact for two", who => {
    // A token Zombie is the one the engine seat gives up for a card.
    const corpse = card('Walking Corpse', who, { isToken: true }), wilhelt = card('Wilhelt, the Rotcleaver', who);
    const s = endStep(board(who, { [who + 'Battlefield']: [wilhelt, corpse], [who + 'Hand']: [] }), who);
    expect(s[who + 'Battlefield'].some(c => c.instanceId === corpse.instanceId)).toBe(false);
    expect(s[who + 'Hand'].length).toBeGreaterThanOrEqual(1);
    const midgar = card('Midgar, City of Mako // Reactor Raid', who), stone = card('Mind Stone', who);
    const r = drain(act(board(who, { [who + 'Hand']: [midgar], [who + 'Battlefield']: [stone], [who + 'ManaPool']: pool({ B: 1, C: 2 }) }), who,
      { type: 'CAST_SPELL', cardId: midgar.instanceId, castFace: adventureFaceIndex(midgar) }));
    expect(r[who + 'Graveyard'].some(c => c.instanceId === stone.instanceId)).toBe(true);
    expect(r[who + 'Hand'].length).toBe(2);
  });

  it.each(ENGINE)("%s: Angelic Destiny goes back to hand; Ghoulish Impetus comes back at the end step", who => {
    const bears = card('Grizzly Bears', who), destiny = card('Angelic Destiny', who, { attachedTo: bears.instanceId });
    const s = dies(board(who, { [who + 'Battlefield']: [bears, destiny] }), who, bears.instanceId);
    expect(s[who + 'Hand'].some(c => c.instanceId === destiny.instanceId)).toBe(true);
    const giant = card('Hill Giant', who), other = card('Grizzly Bears', who), impetus = card('Ghoulish Impetus', who, { attachedTo: giant.instanceId });
    const died = dies(board(who, { [who + 'Battlefield']: [giant, other, impetus] }), who, giant.instanceId);
    expect(died[who + 'Graveyard'].some(c => c.instanceId === impetus.instanceId)).toBe(true);
    const back = endStep(died, who);
    const returned = back[who + 'Battlefield'].find(c => c.instanceId === impetus.instanceId);
    expect(returned?.attachedTo).toBe(other.instanceId);
  });

  it.each(ENGINE)("%s: Gift of Immortality returns its creature now and itself attached at the end step", who => {
    const bears = card('Grizzly Bears', who), gift = card('Gift of Immortality', who, { attachedTo: bears.instanceId });
    const s = dies(board(who, { [who + 'Battlefield']: [bears, gift] }), who, bears.instanceId);
    expect(s[who + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === gift.instanceId)).toBe(true);
    const back = endStep(s, who);
    expect(back[who + 'Battlefield'].find(c => c.instanceId === gift.instanceId)?.attachedTo).toBe(bears.instanceId);
  });

  it.each(ENGINE)("%s: Disciple of the Vault drains an opponent as an artifact goes to the graveyard; Folio of Fancies draws X and mills by hand", who => {
    const foe = foeOf(who), disciple = card('Disciple of the Vault', who), stone = card('Mind Stone', foe);
    const s0 = board(who, { [who + 'Battlefield']: [disciple], [foe + 'Battlefield']: [stone] });
    const s = dies(s0, foe, stone.instanceId);
    expect(SEATS.filter(seat => seat !== who).reduce((n, seat) => n + (s0[seat + 'Life'] - s[seat + 'Life']), 0)).toBe(1);
    const folio = card('Folio of Fancies', who);
    const [draw, mill] = compileAbilities(folio).filter(a => a.kind === 'activated');
    const drawn = drain(act(board(who, { [who + 'Battlefield']: [folio], [who + 'ManaPool']: pool({ C: 4 }) }), who,
      { type: 'ACTIVATE_ABILITY', cardId: folio.instanceId, abilityId: draw.id, xValue: 2 }));
    SEATS.forEach(seat => expect(drawn[seat + 'Hand']).toHaveLength(2));
    const milled = drain(act(board(who, { [who + 'Battlefield']: [folio], [who + 'ManaPool']: pool({ U: 1, C: 2 }),
      [foe + 'Hand']: [card('Island', foe), card('Island', foe), card('Island', foe)] }), who, { type: 'ACTIVATE_ABILITY', cardId: folio.instanceId, abilityId: mill.id }));
    expect(milled[foe + 'Graveyard']).toHaveLength(3);
    expect(milled[who + 'Graveyard']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Gond Gate lets a Gate enter untapped, and no other land", who => {
    const gate = card('Azorius Guildgate', who), plains = card('Plains', who, { rulesText: 'This land enters tapped.\n({T}: Add {W}.)' });
    const s = act(board(who, { [who + 'Battlefield']: [card('Gond Gate', who)], [who + 'Hand']: [gate] }), who, { type: 'PLAY_LAND', cardId: gate.instanceId });
    expect(s[who + 'Battlefield'].find(c => c.instanceId === gate.instanceId).tapped).toBeFalsy();
    const t = act({ ...board(who, { [who + 'Battlefield']: [card('Gond Gate', who)], [who + 'Hand']: [plains] }) }, who, { type: 'PLAY_LAND', cardId: plains.instanceId });
    expect(t[who + 'Battlefield'].find(c => c.instanceId === plains.instanceId).tapped).toBe(true);
  });
});
