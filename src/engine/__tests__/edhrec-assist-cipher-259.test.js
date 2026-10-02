import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-assist-cipher-259.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { encodedCardsOn, bestCipherHost } from '../cipher';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ci_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const attackWith = (s, who, attacker, foe) => ({ ...s, currentPhase: 'declareBlockers', blocksDeclared: true,
  [who + 'Battlefield']: (s[who + 'Battlefield'] || []).map(c => c.instanceId === attacker.instanceId ? { ...c, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] } : c) });

describe('assist (EDHREC cluster 259)', () => {
  it('reads assist as a way to pay that no one is asked about; "your team" is you', () => {
    expect(compileAbilities(card('Bring Down', 'ai')).find(a => a.kind === 'property')?.property).toBe('assist');
    expect(compileAbilities(card('Dwarven Lightsmith', 'ai')).find(a => a.kind === 'triggered')?.effects).toEqual([expect.objectContaining({ kind: 'massPump' })]);
  });

  it.each(ENGINE)('%s: Bring Down is cast for its full cost and destroys a power-4 creature; Dwarven Lightsmith pumps its controller\'s creatures', who => {
    const bringDown = card('Bring Down', who), giant = card('Hill Giant', foeOf(who)), angel = card('Serra Angel', foeOf(who));
    const s = board(who, { [who + 'Hand']: [bringDown], [who + 'ManaPool']: pool({ W: 1, C: 4 }), [foeOf(who) + 'Battlefield']: [giant, angel] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: bringDown.instanceId, targetCardId: angel.instanceId }));
    expect(done[foeOf(who) + 'Graveyard'].map(c => c.instanceId)).toContain(angel.instanceId);
    const smith = card('Dwarven Lightsmith', who), bears = card('Grizzly Bears', who), foeBears = card('Grizzly Bears', foeOf(who));
    const t = board(who, { [who + 'Hand']: [smith], [who + 'Battlefield']: [bears], [foeOf(who) + 'Battlefield']: [foeBears], [who + 'ManaPool']: pool({ W: 1, C: 5 }) });
    const entered = drain(act(t, who, { type: 'CAST_SPELL', cardId: smith.instanceId }));
    expect(effectiveStats(entered, live(entered, bears.instanceId)).power).toBe(3);
    expect(effectiveStats(entered, live(entered, foeBears.instanceId)).power).toBe(2);
  });
});

describe('cipher (EDHREC cluster 259)', () => {
  it('reads cipher as the card\'s encoding; Hands of Binding\'s "That creature doesn\'t untap" rides its tap', () => {
    expect(compileAbilities(card('Shadow Slice', 'ai')).find(a => a.kind === 'property')?.property).toBe('cipher');
    expect(compileAbilities(card('Hands of Binding', 'ai')).flatMap(a => a.effects || []).map(e => e.kind)).toEqual(['tapTarget', 'skipNextUntap']);
  });

  it.each(ENGINE)('%s: Shadow Slice is encoded on its best attacker, and that creature\'s combat damage casts a free copy', who => {
    const slice = card('Shadow Slice', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', who), foe = foeOf(who);
    const s = board(who, { [who + 'Hand']: [slice], [who + 'Battlefield']: [bears, angel], [who + 'ManaPool']: pool({ B: 1, C: 4 }) });
    // "Target opponent" is chosen as the spell resolves (an engine seat's policy).
    const lives = st => SEATS.filter(seat => seat !== who).reduce((n, seat) => n + st[seat + 'Life'], 0);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: slice.instanceId }));
    expect(lives(done)).toBe(117);
    const encoded = done[who + 'Exile'].find(c => c.instanceId === slice.instanceId);
    expect(encoded?.encodedOn).toMatchObject({ id: angel.instanceId });
    expect(done[who + 'Graveyard'].map(c => c.instanceId)).not.toContain(slice.instanceId);
    expect(encodedCardsOn(done, live(done, angel.instanceId)).map(c => c.instanceId)).toEqual([slice.instanceId]);
    // The Angel connects: the trigger casts a copy for free.
    const fought = drain(resolveCombatDamageStep(finishBlockDeclarations(attackWith({ ...done, activePlayer: who }, who, angel, foe))));
    expect(lives(fought)).toBe(117 - 4 - 3);
    expect(fought.logHistory.some(l => /\[Cipher\] "Serra Angel": .* may cast a copy of "Shadow Slice"/.test(l))).toBe(true);
    expect(fought[who + 'Exile'].find(c => c.instanceId === slice.instanceId)?.encodedOn).toBeTruthy();
    expect(fought[who + 'Exile'].filter(c => c.isCopy)).toHaveLength(0);
  });

  it('with no creature the card goes to the graveyard; a creature that leaves and returns has nothing encoded on it', () => {
    const thoughts = card('Last Thoughts', 'ai');
    const s = board('ai', { aiHand: [thoughts], aiManaPool: pool({ U: 1, C: 3 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: thoughts.instanceId }));
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain(thoughts.instanceId);
    const host = card('Grizzly Bears', 'ai3'), encodedCard = { ...card('Last Thoughts', 'ai3'), encodedOn: { id: host.instanceId, enteredAt: host.enteredAt, name: host.name } };
    const t = board('ai3', { ai3Battlefield: [host], ai3Exile: [encodedCard] });
    expect(encodedCardsOn(t, host)).toHaveLength(1);
    const returned = { ...host, enteredAt: 999 };
    expect(encodedCardsOn({ ...t, ai3Battlefield: [returned] }, returned)).toHaveLength(0);
    expect(bestCipherHost(board('ai', { aiBattlefield: [card('Hill Giant', 'ai'), card('Serra Angel', 'ai')] }), 'ai')?.name).toBe('Serra Angel');
  });

  it('a human picks the creature to encode on, or declines and the card goes to the graveyard', () => {
    const thoughts = card('Last Thoughts', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(board('player', { playerHand: [thoughts], playerBattlefield: [bears], playerManaPool: pool({ U: 1, C: 3 }) }), 'player');
    const item = { instanceId: 'stack_lt', card: thoughts, controller: 'player', countered: false };
    const resolved = resolveScriptedItem({ ...s, playerHand: [], stack: [item] }, item).state;
    const req = resolved.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'cipherEncode', kind: 'cards', min: 0, max: 1 });
    const encoded = resumeRequest(resolved, req, [bears.instanceId]).state;
    expect(encoded.playerExile.find(c => c.instanceId === thoughts.instanceId)?.encodedOn).toMatchObject({ id: bears.instanceId });
    const declined = resumeRequest(resolved, req, []).state;
    expect(declined.playerGraveyard.map(c => c.instanceId)).toContain(thoughts.instanceId);
    expect(declined.playerExile.map(c => c.instanceId)).not.toContain(thoughts.instanceId);
  });

  it('a human\'s encoded creature that connects opens the free cast of a copy', () => {
    const host = card('Grizzly Bears', 'player'), slice = { ...card('Shadow Slice', 'player'), encodedOn: null };
    const s = human(board('player', { playerBattlefield: [host], playerExile: [{ ...slice, encodedOn: { id: host.instanceId, enteredAt: host.enteredAt, name: host.name } }] }), 'player');
    const fought = drain(resolveCombatDamageStep(finishBlockDeclarations(attackWith(s, 'player', host, 'ai'))));
    expect(fought.aiLife).toBe(38);
    expect(fought.pendingResolutionCast).toBeTruthy();
    const copyId = fought.pendingResolutionCast.cardIds[0];
    expect(fought.playerExile.find(c => c.instanceId === copyId)).toMatchObject({ name: 'Shadow Slice', isCopy: true });
  });
});

describe('cipher and a countered spell (EDHREC cluster 259)', () => {
  it('a cipher spell whose target is gone is countered on resolution and is not encoded', () => {
    const binding = card('Hands of Binding', 'ai'), bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'ai2');
    const s = board('ai', { aiHand: [binding], aiBattlefield: [bears], ai2Battlefield: [angel], aiManaPool: pool({ U: 1, C: 1 }) });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: binding.instanceId, targetCardId: angel.instanceId });
    const gone = drain(applyMutations(cast, [{ type: 'MOVE_CARD', cardId: angel.instanceId, to: 'hand' }], 'ai2'));
    expect(gone.aiGraveyard.map(c => c.instanceId)).toContain(binding.instanceId);
    expect((gone.aiExile || []).map(c => c.instanceId)).not.toContain(binding.instanceId);
    const tapped = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: binding.instanceId, targetCardId: angel.instanceId }));
    expect(live(tapped, angel.instanceId)).toMatchObject({ tapped: true });
    expect(tapped.aiExile.find(c => c.instanceId === binding.instanceId)?.encodedOn).toMatchObject({ id: bears.instanceId });
  });
});
