import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-per-opponent-276.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { fixedTargetSelection, fixedTargetLegal } from '../fixedTargets';
import { transformFace } from '../transform';
import { findPermanent } from '../seats';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_po_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const others = who => SEATS.filter(s => s !== who);
const on = (s, id) => findPermanent(s, id);
const inExile = (s, id) => SEATS.some(seat => (s[seat + 'Exile'] || []).some(c => c.instanceId === id));

describe('the reads (EDHREC cluster 276)', () => {
  it('reads the per-opponent targets on the fixed-target session', () => {
    const grasp = compileAbilities(card('Grasp of Fate', 'ai')).find(a => a.kind === 'triggered').effects[0];
    expect(grasp).toMatchObject({ kind: 'fixedTargets', action: 'exileUntilLeaves', types: ['nonland permanent'], min: 0, perOpponent: true, opponentOnly: true });
    expect(compileAbilities(card('Riptide Gearhulk', 'ai')).find(a => a.trigger === 'When this creature enters').effects[0]).toMatchObject({ action: 'tuck', depth: 3, perOpponent: true });
    expect(compileAbilities(card('Bronzebeak Foragers', 'ai'))[0].effects[0]).toMatchObject({ action: 'exileUntilLeaves', perOpponent: true });
    expect(compiledSpellEffects(card('Dismantling Wave', 'ai'))[0].effects[0]).toMatchObject({ action: 'destroy', types: ['artifact', 'enchantment'], perOpponent: true });
    expect(compileAbilities(card('Desecrate Reality', 'ai'))[0].effects[0]).toMatchObject({ action: 'exile', types: ['permanent'], evenManaValue: true });
    expect(compileAbilities(card('Hammers of Moradin', 'ai')).find(a => a.trigger === 'Whenever this creature attacks' && a.effects[0].kind === 'fixedTargets').effects[0]).toMatchObject({ action: 'tap', types: ['creature'] });
    expect(compiledSpellEffects(card('Blatant Thievery', 'ai'))[0].effects[0]).toMatchObject({ action: 'gainControl', eachRequired: true, types: ['permanent'] });
    expect(compileAbilities(card('Hideous Taskmaster', 'ai')).find(a => a.trigger === 'When you cast this spell').effects).toEqual([
      expect.objectContaining({ action: 'gainControl', duration: 'endOfTurn', untap: true, keywords: ['trample', 'haste'], annihilator: 1 })]);
    const darkness = compileAbilities(card('In the Darkness Bind Them', 'ai')).at(-1).effects;
    expect(darkness).toEqual([expect.objectContaining({ action: 'gainControl', duration: 'endOfTurn', untap: true, keywords: ['haste'], rest: [expect.objectContaining({ kind: 'ringTempts' })] })]);
    const sheoldred = card('Sheoldred // The True Scriptures', 'ai');
    const chapters = compileAbilities(transformFace(sheoldred, 1)).filter(a => a.kind === 'triggered').map(a => a.effects.map(e => e.kind + (e.action ? ':' + e.action : '')));
    expect(chapters).toEqual([['fixedTargets:destroy'], ['discard', 'millPlayers'], ['returnAllGraveyard', 'exileReturnSelf']]);
  });
});

describe('Grasp of Fate (EDHREC cluster 276)', () => {
  it.each(ENGINE)("%s: one nonland permanent of each opponent's is exiled until Grasp leaves, then each returns", who => {
    const grasp = card('Grasp of Fate', who);
    const theirs = Object.fromEntries(others(who).map(seat => [seat, { big: card('Serra Angel', seat), small: card('Llanowar Elves', seat), land: card('Plains', seat) }]));
    const s = board(who, { [who + 'Hand']: [grasp], [who + 'ManaPool']: pool({ W: 2, C: 1 }), [who + 'Battlefield']: [card('Grizzly Bears', who)],
      ...Object.fromEntries(others(who).map(seat => [seat + 'Battlefield', Object.values(theirs[seat])])) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: grasp.instanceId }));
    expect(done.stack).toHaveLength(0);
    for (const seat of others(who)) {
      expect(inExile(done, theirs[seat].big.instanceId)).toBe(true);
      expect(on(done, theirs[seat].small.instanceId)).toBeTruthy();
      expect(on(done, theirs[seat].land.instanceId)).toBeTruthy();
    }
    const live = on(done, grasp.instanceId).card;
    const gone = applyMutations(done, [{ type: 'MOVE_CARD', cardId: live.instanceId, to: 'graveyard', destroy: true }], others(who)[0]);
    for (const seat of others(who)) expect(on(gone, theirs[seat].big.instanceId)?.seat).toBe(seat);
  });

  it('a human controller picks one per opponent; two of one opponent\'s are refused', () => {
    const grasp = card('Grasp of Fate', 'player');
    const a1 = card('Serra Angel', 'ai'), a2 = card('Hill Giant', 'ai'), b1 = card('Serra Angel', 'ai2'), c1 = card('Mind Stone', 'ai3');
    const s = human(board('player', { playerHand: [grasp], playerManaPool: pool({ W: 2, C: 1 }), aiBattlefield: [a1, a2], ai2Battlefield: [b1], ai3Battlefield: [c1] }), 'player');
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: grasp.instanceId }));
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player' });
    const item = asked.stack.find(i => i.instanceId === asked.pendingZoneTarget.stackItemId);
    expect(zoneTargetCandidates(asked, announcedTriggerSpec(item), 'player').map(c => c.instanceId).sort()).toEqual([a1, a2, b1, c1].map(c => c.instanceId).sort());
    expect(chooseZoneTriggerTarget(asked, [a1.instanceId, a2.instanceId])).toBe(asked);
    const chosen = chooseZoneTriggerTarget(asked, [a2.instanceId, b1.instanceId]);
    expect(chosen.pendingZoneTarget).toBeFalsy();
    const done = drain(chosen);
    expect(inExile(done, a2.instanceId)).toBe(true);
    expect(inExile(done, b1.instanceId)).toBe(true);
    expect(on(done, a1.instanceId)).toBeTruthy();
    expect(on(done, c1.instanceId)).toBeTruthy();
  });
});

describe('Dismantling Wave and Desecrate Reality (EDHREC cluster 276)', () => {
  it.each(ENGINE)('%s: one artifact or enchantment of each opponent is destroyed; two of one opponent\'s are refused', who => {
    const wave = card('Dismantling Wave', who);
    const theirs = Object.fromEntries(others(who).map(seat => [seat, [card('Mind Stone', seat), card('Sol Ring', seat), card('Banishing Light', seat)]]));
    const s = board(who, { [who + 'Hand']: [wave], [who + 'ManaPool']: pool({ W: 1, C: 2 }), [who + 'Battlefield']: [card('Arcane Signet', who)],
      ...Object.fromEntries(others(who).map(seat => [seat + 'Battlefield', theirs[seat]])) });
    const [foe] = others(who);
    expect(fixedTargetSelection(s, wave, who, [theirs[foe][0].instanceId, theirs[foe][1].instanceId])).toBe(false);
    expect(fixedTargetSelection(s, wave, who, others(who).map(seat => theirs[seat][0].instanceId))).toBe(true);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: wave.instanceId, targetCardIds: others(who).map(seat => theirs[seat][2].instanceId) }));
    expect(done.stack).toHaveLength(0);
    for (const seat of others(who)) {
      expect(on(done, theirs[seat][2].instanceId)).toBeFalsy();
      expect(on(done, theirs[seat][0].instanceId)).toBeTruthy();
    }
    expect(done[who + 'Battlefield'].some(c => c.name === 'Arcane Signet')).toBe(true);
  });

  // Its adamant sentence is still unread, so the spell is not served; its
  // target words are ("with an even mana value", zero is even).
  it("Desecrate Reality's target words admit only even mana values", () => {
    const desecrate = card('Desecrate Reality', 'ai'), spec = compileAbilities(desecrate)[0].effects[0];
    const stone = card('Mind Stone', 'ai2'), ring = card('Sol Ring', 'ai3'), wastes = card('Wastes', 'player'), own = card('Arcane Signet', 'ai');
    const s = board('ai', { aiHand: [desecrate], aiBattlefield: [own], ai2Battlefield: [stone], ai3Battlefield: [ring], playerBattlefield: [wastes] });
    expect(fixedTargetLegal(s, desecrate, 'ai', stone.instanceId, spec)).toBe(true);
    expect(fixedTargetLegal(s, desecrate, 'ai', ring.instanceId, spec)).toBe(false);
    expect(fixedTargetLegal(s, desecrate, 'ai', wastes.instanceId, spec)).toBe(true);
    expect(fixedTargetLegal(s, desecrate, 'ai', own.instanceId, spec)).toBe(false);
  });
});

// The chapter N trigger: N−1 lore counters, then one more.
const chapter = (s, who, saga, n) => drain(applyMutations({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === saga.instanceId ? { ...c, counters: { lore: n - 1 } } : c) },
  [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));

describe('Riptide Gearhulk (EDHREC cluster 276)', () => {
  it.each(ENGINE)("%s: each opponent's best nonland permanent goes into its owner's library third from the top", who => {
    const gearhulk = card('Riptide Gearhulk', who);
    const theirs = Object.fromEntries(others(who).map(seat => [seat, [card('Serra Angel', seat), card('Llanowar Elves', seat), card('Island', seat)]]));
    const s = board(who, { [who + 'Hand']: [gearhulk], [who + 'ManaPool']: pool({ W: 2, U: 2, C: 1 }),
      ...Object.fromEntries(others(who).map(seat => [seat + 'Battlefield', theirs[seat]])) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: gearhulk.instanceId }));
    expect(done.stack).toHaveLength(0);
    for (const seat of others(who)) {
      expect(on(done, theirs[seat][0].instanceId)).toBeFalsy();
      expect(done[seat + 'Library'][2].instanceId).toBe(theirs[seat][0].instanceId);
      expect(done[seat + 'Library']).toHaveLength(9);
      expect(on(done, theirs[seat][1].instanceId)).toBeTruthy();
    }
  });
});

describe('Sheoldred // The True Scriptures (EDHREC cluster 276)', () => {
  it.each(ENGINE)('%s: chapter I destroys one creature or planeswalker per opponent; II discards and mills three; III takes every graveyard\'s creatures and returns Sheoldred', who => {
    const saga = transformFace(card('Sheoldred // The True Scriptures', who), 1);
    expect(saga.name).toBe('The True Scriptures');
    const theirs = Object.fromEntries(others(who).map(seat => [seat, [card('Jace Beleren', seat), card('Grizzly Bears', seat), card('Sol Ring', seat)]]));
    const hands = Object.fromEntries(others(who).map(seat => [seat + 'Hand', Array.from({ length: 4 }, () => card('Island', seat))]));
    const graves = Object.fromEntries(SEATS.map(seat => [seat + 'Graveyard', [card('Hill Giant', seat)]]));
    let s = board(who, { [who + 'Battlefield']: [saga], ...hands, ...graves, ...Object.fromEntries(others(who).map(seat => [seat + 'Battlefield', theirs[seat]])) });
    s = chapter(s, who, saga, 1);
    expect(s.stack).toHaveLength(0);
    for (const seat of others(who)) {
      expect(on(s, theirs[seat][2].instanceId)).toBeTruthy();
      // One of the two (the planeswalker, the bigger) is destroyed, not both.
      expect([theirs[seat][0], theirs[seat][1]].filter(c => on(s, c.instanceId))).toHaveLength(1);
    }
    s = chapter(s, who, saga, 2);
    for (const seat of others(who)) {
      expect(s[seat + 'Hand']).toHaveLength(1);
      expect(s[seat + 'Library']).toHaveLength(5);
    }
    const graveCreatures = SEATS.flatMap(seat => s[seat + 'Graveyard'].filter(c => /\bcreature\b/i.test(c.typeLine)));
    expect(graveCreatures.length).toBeGreaterThan(0);
    s = chapter(s, who, saga, 3);
    expect(s.stack).toHaveLength(0);
    for (const c of graveCreatures) expect(on(s, c.instanceId)?.seat).toBe(who);
    const back = s[who + 'Battlefield'].find(c => c.instanceId === saga.instanceId);
    expect(back?.name).toBe('Sheoldred // The True Scriptures');
    expect(back?.typeLine).toMatch(/Creature/);
  });
});

describe('Hammers of Moradin (EDHREC cluster 276)', () => {
  it('attacking, it taps an untapped creature of each opponent', () => {
    const hammers = card('Hammers of Moradin', 'ai');
    const theirs = Object.fromEntries(others('ai').map(seat => [seat, [card('Serra Angel', seat, { tapped: true }), card('Grizzly Bears', seat)]]));
    const s = { ...board('ai', { aiBattlefield: [hammers], ...Object.fromEntries(others('ai').map(seat => [seat + 'Battlefield', theirs[seat]])) }), currentPhase: 'declareAttackers' };
    const attack = act(s, 'ai', { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: hammers.instanceId, target: 'ai2' }] });
    const done = drain(attack);
    for (const seat of others('ai')) expect(on(done, theirs[seat][1].instanceId)?.card.tapped).toBe(true);
  });
});

describe('the steals (EDHREC cluster 276)', () => {
  it.each(ENGINE)('%s: Blatant Thievery takes one permanent from each opponent; a selection that skips one is refused', who => {
    const thievery = card('Blatant Thievery', who);
    const theirs = Object.fromEntries(others(who).map(seat => [seat, [card('Serra Angel', seat), card('Mind Stone', seat)]]));
    const s = board(who, { [who + 'Hand']: [thievery], [who + 'ManaPool']: pool({ U: 3, C: 4 }),
      ...Object.fromEntries(others(who).map(seat => [seat + 'Battlefield', theirs[seat]])) });
    expect(fixedTargetSelection(s, thievery, who, others(who).slice(1).map(seat => theirs[seat][0].instanceId))).toBe(false);
    const ids = others(who).map(seat => theirs[seat][1].instanceId);
    expect(fixedTargetSelection(s, thievery, who, ids)).toBe(true);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: thievery.instanceId, targetCardIds: ids }));
    for (const id of ids) expect(on(done, id)?.seat).toBe(who);
  });

  it.each(ENGINE)("%s: In the Darkness Bind Them's chapter IV borrows one creature of each opponent's, untapped and hasty", who => {
    const saga = card('In the Darkness Bind Them', who);
    const theirs = Object.fromEntries(others(who).map(seat => [seat, card('Serra Angel', seat, { tapped: true })]));
    let s = board(who, { [who + 'Battlefield']: [saga], ...Object.fromEntries(others(who).map(seat => [seat + 'Battlefield', [theirs[seat]]])) });
    s = chapter(s, who, saga, 4);
    for (const seat of others(who)) {
      const hit = on(s, theirs[seat].instanceId);
      expect(hit?.seat).toBe(who);
      expect(hit.card.tapped).toBe(false);
      expect(hit.card.haste).toBe(true);
      expect(hit.card.controlUntilEndOfTurn).toBe(true);
    }
  });

  it("Hideous Taskmaster's cast trigger: the borrowed creatures gain trample, haste and annihilator 1", () => {
    const taskmaster = card('Hideous Taskmaster', 'ai');
    const theirs = Object.fromEntries(others('ai').map(seat => [seat, card('Serra Angel', seat)]));
    const s = board('ai', { aiHand: [taskmaster], aiManaPool: pool({ R: 1, C: 6 }), ...Object.fromEntries(others('ai').map(seat => [seat + 'Battlefield', [theirs[seat], card('Plains', seat)]])) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: taskmaster.instanceId }));
    for (const seat of others('ai')) {
      const hit = on(done, theirs[seat].instanceId);
      expect(hit?.seat).toBe('ai');
      expect(hit.card.tempGrants).toContain('trample');
      expect(hit.card.tempKeywordGrants).toEqual(expect.arrayContaining([expect.objectContaining({ keyword: 'annihilator', amount: 1 })]));
    }
    // Attacking, a borrowed Angel's annihilator triggers.
    const angel = theirs.ai2.instanceId;
    const attack = act({ ...done, currentPhase: 'declareAttackers', priorityPlayer: 'ai' }, 'ai', { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: angel, target: 'ai3' }] });
    expect(attack.stack.some(i => /annihilator/i.test(i.card.ability?.raw || '') && i.card.ability?.grantedAnnihilator)).toBe(true);
  });
});

describe('"that player controls" at resolution (EDHREC cluster 276)', () => {
  it('a target that changed controller before resolution is illegal; the others still resolve', () => {
    const wave = card('Dismantling Wave', 'ai');
    const a = card('Mind Stone', 'ai2'), b = card('Sol Ring', 'ai3');
    const s = board('ai', { aiHand: [wave], aiManaPool: pool({ W: 1, C: 2 }), ai2Battlefield: [a], ai3Battlefield: [b] });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: wave.instanceId, targetCardIds: [a.instanceId, b.instanceId] });
    expect(cast.stack.at(-1).fixedTargetRefs).toEqual([expect.objectContaining({ cardId: a.instanceId, seat: 'ai2' }), expect.objectContaining({ cardId: b.instanceId, seat: 'ai3' })]);
    // ai3 takes ai2's Mind Stone before the Wave resolves.
    const moved = applyMutations(cast, [{ type: 'GAIN_CONTROL', cardId: a.instanceId, controller: 'ai3' }], 'ai3');
    const done = drain(moved);
    expect(on(done, a.instanceId)?.seat).toBe('ai3');
    expect(on(done, b.instanceId)).toBeFalsy();
  });
});

describe('Sepulchral Primordial (EDHREC cluster 276)', () => {
  const graves = who => Object.fromEntries(others(who).map(seat => [seat + 'Graveyard', [card('Serra Angel', seat), card('Grizzly Bears', seat), card('Sol Ring', seat)]]));
  it.each(ENGINE)("%s: the biggest creature card of each opponent's graveyard enters under its control", who => {
    const primordial = card('Sepulchral Primordial', who), g = graves(who);
    const s = board(who, { [who + 'Hand']: [primordial], [who + 'ManaPool']: pool({ B: 2, C: 5 }), [who + 'Graveyard']: [card('Hill Giant', who)], ...g });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: primordial.instanceId }));
    expect(done.stack).toHaveLength(0);
    for (const seat of others(who)) {
      const [angel, bears, ring] = g[seat + 'Graveyard'];
      expect(on(done, angel.instanceId)?.seat).toBe(who);
      expect(done[seat + 'Graveyard'].map(c => c.instanceId)).toEqual([bears.instanceId, ring.instanceId]);
    }
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Hill Giant']);
  });

  it('a human controller targets one per graveyard, then chooses which to put; a target that left is skipped; the choice survives a save', async () => {
    const { canRestorePendingRequests } = await import('../../services/captureEligibility');
    const primordial = card('Sepulchral Primordial', 'player'), g = graves('player');
    const s = human(board('player', { playerHand: [primordial], playerManaPool: pool({ B: 2, C: 5 }), ...g }), 'player');
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: primordial.instanceId }));
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player' });
    const [a1, a2] = g.aiGraveyard, [b1] = g.ai2Graveyard, [c1] = g.ai3Graveyard;
    expect(chooseZoneTriggerTarget(asked, [a1.instanceId, a2.instanceId])).toBe(asked);
    // A noncreature card is not a legal target.
    expect(chooseZoneTriggerTarget(asked, [g.aiGraveyard[2].instanceId])).toBe(asked);
    const chosen = chooseZoneTriggerTarget(asked, [a2.instanceId, b1.instanceId, c1.instanceId]);
    expect(chosen.stack.at(-1).fixedTargetRefs).toEqual([
      expect.objectContaining({ cardId: a2.instanceId, seat: 'ai' }), expect.objectContaining({ cardId: b1.instanceId, seat: 'ai2' }), expect.objectContaining({ cardId: c1.instanceId, seat: 'ai3' })]);
    // ai3's Angel leaves its graveyard before the trigger resolves.
    const moved = applyMutations(chosen, [{ type: 'MOVE_CARD', cardId: c1.instanceId, to: 'exile' }], 'ai3');
    const question = drain(moved);
    expect(question.pendingResolutionChoice).toMatchObject({ resumeKey: 'perOpponentGraveyard', kind: 'cards', min: 0, max: 2 });
    expect(question.pendingResolutionChoice.cards.map(c => c.instanceId)).toEqual([a2.instanceId, b1.instanceId]);
    expect(canRestorePendingRequests(JSON.parse(JSON.stringify(question)))).toBe(true);
    const done = drain(answerResolutionChoice(question, [b1.instanceId]));
    expect(on(done, b1.instanceId)?.seat).toBe('player');
    expect(done.aiGraveyard.some(c => c.instanceId === a2.instanceId)).toBe(true);
    expect(inExile(done, c1.instanceId)).toBe(true);
  });
});

describe('a copy of a per-opponent spell (EDHREC cluster 276)', () => {
  it("a new target for the copy is still an opponent's permanent", async () => {
    const { copyTargetSlots, copyTargetCandidates } = await import('../copyTargets');
    const wave = card('Dismantling Wave', 'ai'), mine = card('Arcane Signet', 'ai'), theirs = card('Mind Stone', 'ai2'), other = card('Sol Ring', 'ai3');
    const s = board('ai', { aiHand: [wave], aiManaPool: pool({ W: 1, C: 2 }), aiBattlefield: [mine], ai2Battlefield: [theirs], ai3Battlefield: [other] });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: wave.instanceId, targetCardIds: [theirs.instanceId] });
    const original = cast.stack.at(-1), [slot] = copyTargetSlots(original);
    const ids = copyTargetCandidates(cast, original, 'ai', slot, { forCopy: true }).map(c => c.instanceId);
    expect(ids).toEqual(expect.arrayContaining([theirs.instanceId, other.instanceId]));
    expect(ids).not.toContain(mine.instanceId);
  });
});

describe('a stacked trigger with an unread sentence is not served (EDHREC cluster 276)', () => {
  it("The Great Work's chapter III returns the Saga but its casts are unread; the True Scriptures' is whole", async () => {
    const { decisionServedTrigger } = await import('../abilities');
    const chapterThree = text => compileAbilities({ name: 'Saga', typeLine: 'Enchantment — Saga', rulesText: `(As this Saga enters and after your draw step, add a lore counter.)\nI — Create three Treasure tokens.\nII — Create three Treasure tokens.\nIII — ${text}` })
      .filter(a => a.kind === 'triggered').at(-1);
    const greatWork = chapterThree('Until end of turn, you may cast instant and sorcery spells from any graveyard. If a spell cast this way would be put into a graveyard, exile it instead. Exile this Saga, then return it to the battlefield (front face up).');
    expect(greatWork.effects.map(e => e.kind)).toEqual(['unparsed', 'unparsed', 'exileReturnSelf']);
    expect(decisionServedTrigger(greatWork)).toBe(false);
    const scriptures = chapterThree('Put all creature cards from all graveyards onto the battlefield under your control. Exile this Saga, then return it to the battlefield (front face up).');
    expect(decisionServedTrigger(scriptures)).toBe(true);
  });
});
