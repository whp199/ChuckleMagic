import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-top-dead-rows-268.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dz_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('Time Wipe (EDHREC cluster 268)', () => {
  it.each(ENGINE)('%s: keeps the Mulldrifter in hand and destroys every creature', who => {
    const foe = foeOf(who), wipe = card('Time Wipe', who), drifter = card('Mulldrifter', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', foe);
    const s = board(who, { [who + 'Hand']: [wipe], [who + 'Battlefield']: [drifter, bears], [foe + 'Battlefield']: [angel], [who + 'ManaPool']: pool({ W: 2, U: 1, C: 2 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: wipe.instanceId }));
    expect(done[who + 'Hand'].map(c => c.instanceId)).toEqual([drifter.instanceId]);
    expect(live(done, bears.instanceId)).toBeFalsy();
    expect(live(done, angel.instanceId)).toBeFalsy();
    expect(done[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Time Wipe']);
  });

  it('a human chooses the creature to keep; with none, the wipe alone', () => {
    const wipe = card('Time Wipe', 'player'), drifter = card('Mulldrifter', 'player'), bears = card('Grizzly Bears', 'player'), angel = card('Serra Angel', 'ai');
    const s = human(board('player', { playerHand: [wipe], playerBattlefield: [drifter, bears], aiBattlefield: [angel], playerManaPool: pool({ W: 2, U: 1, C: 2 }) }), 'player');
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: wipe.instanceId }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'timeWipe', kind: 'cards', min: 1, max: 1 });
    expect(asked.pendingResolutionChoice.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Mulldrifter']);
    const done = resumeRequest(asked, asked.pendingResolutionChoice, [bears.instanceId]).state;
    expect(done.playerHand.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(live(done, drifter.instanceId)).toBeFalsy();
    expect(live(done, angel.instanceId)).toBeFalsy();
    const lone = drain(act(human(board('player', { playerHand: [wipe], aiBattlefield: [angel], playerManaPool: pool({ W: 2, U: 1, C: 2 }) }), 'player'), 'player', { type: 'CAST_SPELL', cardId: wipe.instanceId }));
    expect(lone.pendingResolutionChoice).toBeFalsy();
    expect(live(lone, angel.instanceId)).toBeFalsy();
  });
});

describe('Traverse the Outlands (EDHREC cluster 268)', () => {
  it.each(ENGINE)('%s: a 4-power creature fetches four basic lands, tapped', who => {
    const traverse = card('Traverse the Outlands', who), angel = card('Serra Angel', who);
    const lib = ['Forest', 'Forest', 'Mulldrifter', 'Forest', 'Forest', 'Forest'].map(n => card(n, who));
    const s = board(who, { [who + 'Hand']: [traverse], [who + 'Battlefield']: [angel], [who + 'Library']: lib, [who + 'ManaPool']: pool({ G: 1, C: 4 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: traverse.instanceId }));
    const forests = done[who + 'Battlefield'].filter(c => c.name === 'Forest');
    expect(forests).toHaveLength(4);
    expect(forests.every(c => c.tapped)).toBe(true);
    expect(done[who + 'Library']).toHaveLength(2);
  });

  it('with no creature it finds nothing', () => {
    const traverse = card('Traverse the Outlands', 'ai');
    const s = board('ai', { aiHand: [traverse], aiManaPool: pool({ G: 1, C: 4 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: traverse.instanceId }));
    expect(done.aiBattlefield).toHaveLength(0);
    expect(done.aiGraveyard.map(c => c.name)).toContain('Traverse the Outlands');
  });
});

describe('Grapple with the Past (EDHREC cluster 268)', () => {
  it.each(ENGINE)('%s: mills three and returns the best creature or land', who => {
    const grapple = card('Grapple with the Past', who), lib = ['Island', 'Serra Angel', 'Divination', 'Island'].map(n => card(n, who));
    const s = board(who, { [who + 'Hand']: [grapple], [who + 'Library']: lib, [who + 'ManaPool']: pool({ G: 1, C: 1 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: grapple.instanceId }));
    expect(done[who + 'Hand'].map(c => c.name)).toEqual(['Serra Angel']);
    expect(done[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Divination', 'Grapple with the Past', 'Island']);
  });

  it('a human is asked whether to return one', () => {
    const grapple = card('Grapple with the Past', 'player');
    const s = human(board('player', { playerHand: [grapple], playerManaPool: pool({ G: 1, C: 1 }) }), 'player');
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: grapple.instanceId });
    const r = resolveScriptedItem(cast, cast.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'mayGate', mandatory: false });
  });
});

describe('Liliana of the Dark Realms (EDHREC cluster 268)', () => {
  it.each(ENGINE)('%s: −3 shrinks an opponent\'s creature by the Swamps and grows its own', who => {
    const foe = foeOf(who), lili = card('Liliana of the Dark Realms', who, { counters: { loyalty: 6 } }), swamps = [card('Swamp', who), card('Swamp', who)];
    const theirs = card('Grizzly Bears', foe), mine = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [lili, ...swamps, mine], [foe + 'Battlefield']: [theirs] });
    const minus = compileAbilities(lili).find(a => a.effects?.[0]?.kind === 'pumpOrShrinkX');
    const shrunk = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: lili.instanceId, abilityId: minus.id, targetCardId: theirs.instanceId }));
    expect(live(shrunk, theirs.instanceId)).toBeFalsy();
    const grown = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: lili.instanceId, abilityId: minus.id, targetCardId: mine.instanceId }));
    expect(effectiveStats(grown, live(grown, mine.instanceId))).toMatchObject({ power: 5, toughness: 5 });
  });

  it('a human picks the sign', () => {
    const lili = card('Liliana of the Dark Realms', 'player', { counters: { loyalty: 6 } }), bears = card('Grizzly Bears', 'ai');
    const s = human(board('player', { playerBattlefield: [lili, card('Swamp', 'player')], aiBattlefield: [bears] }), 'player');
    const minus = compileAbilities(lili).find(a => a.effects?.[0]?.kind === 'pumpOrShrinkX');
    const activated = act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: lili.instanceId, abilityId: minus.id, targetCardId: bears.instanceId });
    const r = resolveScriptedItem(activated, activated.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'chooseOne', labels: ['+1/+1', '-1/-1'] });
  });
});
