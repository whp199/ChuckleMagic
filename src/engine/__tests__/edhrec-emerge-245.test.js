import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-emerge-245.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, additionalCastManaCost } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { emergeOf, emergeCandidates, bestEmergeSacrifice } from '../emerge';
import { restoreCastFace } from '../castFaces';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_em_${++seq}`, owner, summoningSickness: false, enteredAt: seq, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const inZone = (s, key, id) => (s[key] || []).some(c => c.instanceId === id);

describe('emerge (EDHREC cluster 245)', () => {
  it('reads printed emerge, emerge from artifact, and Herigast\'s grant to its controller\'s creature spells only', () => {
    expect(emergeOf(card('Elder Deep-Fiend', 'ai'))).toEqual({ cost: '{5}{U}{U}', from: 'creature' });
    expect(emergeOf(card('Crabomination', 'ai'))).toEqual({ cost: '{5}{B}{B}', from: 'artifact' });
    expect(compileAbilities(card('Elder Deep-Fiend', 'ai')).find(a => a.property === 'emerge')).toMatchObject({ kind: 'property' });
    expect(compileAbilities(card('Herigast, Erupting Nullkite', 'ai')).filter(a => a.property === 'emergeGrant')).toHaveLength(1);
    const angel = card('Serra Angel', 'ai');
    const s = board('ai', { aiBattlefield: [card('Herigast, Erupting Nullkite', 'ai')] });
    expect(emergeOf(angel)).toBeNull();
    expect(emergeOf(angel, s, 'ai')).toEqual({ cost: '{3}{W}{W}', from: 'creature', granted: true });
    expect(emergeOf(card('Serra Angel', 'ai2'), s, 'ai2')).toBeNull();
    expect(emergeOf(card('Counterspell', 'ai'), s, 'ai')).toBeNull();
    // Both: the cheaper (Adipose Offspring's printed {5}{W} against its {3}{W}).
    expect(emergeOf(card('Adipose Offspring', 'ai'), s, 'ai')).toMatchObject({ cost: '{3}{W}', granted: true });
  });

  it('the sacrifice takes its mana value off the generic mana only', () => {
    const fiend = { ...card('Elder Deep-Fiend', 'ai'), emerged: true };
    const dragon = card('Shivan Dragon', 'ai');
    const s = board('ai', { aiHand: [fiend], aiBattlefield: [dragon, card('Sol Ring', 'ai')] });
    expect(emergeCandidates(fiend, s, 'ai').map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(additionalCastManaCost(fiend, s, 'ai', null, { sacrificeIds: [dragon.instanceId] })).toMatchObject({ generic: -6 });
    // {5}{U}{U} less 6: {U}{U} — a pool of {U} and five colorless cannot pay it.
    const blocked = act({ ...s, aiManaPool: pool({ U: 1, C: 5 }) }, 'ai', { type: 'CAST_SPELL', cardId: fiend.instanceId, emerged: true, sacrificeIds: [dragon.instanceId] });
    expect(inZone(blocked, 'aiHand', fiend.instanceId)).toBe(true);
    expect(live(blocked, 'ai', dragon.instanceId)).toBeTruthy();
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Elder Deep-Fiend emerges for {1}{U}{U} over a Hill Giant and its cast trigger taps up to four of an opponent\'s permanents', who => {
    const fiend = card('Elder Deep-Fiend', who);
    const giant = card('Hill Giant', who);
    const foe = who === 'ai' ? 'ai2' : 'ai';
    const theirs = [card('Grizzly Bears', foe), card('Serra Angel', foe)];
    const s = board(who, { [who + 'Hand']: [fiend], [who + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ U: 2, C: 1 }), [foe + 'Battlefield']: theirs });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: fiend.instanceId, emerged: true, sacrificeIds: [giant.instanceId] });
    expect(inZone(cast, who + 'Graveyard', giant.instanceId)).toBe(true);
    expect(cast.stack.find(i => i.card?.instanceId === fiend.instanceId)?.card).toMatchObject({ emerged: true, emergeSacrificed: { name: 'Hill Giant', manaValue: 4 } });
    const done = drain(cast);
    expect(live(done, who, fiend.instanceId)).toMatchObject({ emerged: true });
    expect(theirs.every(c => live(done, foe, c.instanceId)?.tapped)).toBe(true);
  });

  it('a model seat that names no sacrifice pays with the one taking the most off; casting without a creature to sacrifice is refused', () => {
    const gryff = card('Wretched Gryff', 'ai3');
    const elves = card('Llanowar Elves', 'ai3'), giant = card('Hill Giant', 'ai3');
    const s = board('ai3', { ai3Hand: [gryff], ai3Battlefield: [elves, giant], ai3ManaPool: pool({ U: 1, C: 1 }) });
    expect(bestEmergeSacrifice(gryff, s, 'ai3').name).toBe('Hill Giant');
    const done = act(s, 'ai3', { type: 'CAST_SPELL', cardId: gryff.instanceId, emerged: true });
    expect(inZone(done, 'ai3Graveyard', giant.instanceId)).toBe(true);
    expect(live(done, 'ai3', elves.instanceId)).toBeTruthy();
    const bare = board('ai', { aiHand: [card('Wretched Gryff', 'ai')], aiManaPool: pool({ U: 6 }) });
    expect(validateAiAction(bare, { type: 'CAST_SPELL', cardId: bare.aiHand[0].instanceId, emerged: true })).toMatchObject({ ok: false });
    const mine = card('Wretched Gryff', 'ai');
    const both = board('ai', { aiHand: [mine], aiBattlefield: [card('Hill Giant', 'ai')], aiManaPool: pool({ U: 6 }) });
    expect(validateAiAction(both, { type: 'CAST_SPELL', cardId: mine.instanceId, emerged: true, warped: true })).toMatchObject({ ok: false });
    expect(validateAiAction(both, { type: 'CAST_SPELL', cardId: mine.instanceId, emerged: true })).toMatchObject({ ok: true });
  });

  it('Adipose Offspring emerged over a Serra Angel makes four Aliens; cast normally, one; the stamps leave with the spell', () => {
    const offspring = card('Adipose Offspring', 'ai2');
    const angel = card('Serra Angel', 'ai2');
    const s = board('ai2', { ai2Hand: [offspring], ai2Battlefield: [angel], ai2ManaPool: pool({ W: 1 }) });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: offspring.instanceId, emerged: true, sacrificeIds: [angel.instanceId] }));
    expect(done.ai2Battlefield.filter(c => c.name === 'Alien Token')).toHaveLength(4);
    const plain = drain(act(board('ai2', { ai2Hand: [offspring], ai2Battlefield: [angel], ai2ManaPool: pool({ W: 1, C: 3 }) }), 'ai2', { type: 'CAST_SPELL', cardId: offspring.instanceId }));
    expect(plain.ai2Battlefield.filter(c => c.name === 'Alien Token')).toHaveLength(1);
    expect(live(plain, 'ai2', angel.instanceId)).toBeTruthy();
    expect(restoreCastFace({ ...offspring, emerged: true, emergeSacrificed: { toughness: 4 } })).not.toHaveProperty('emerged');
    // Reanimated, it was not cast: no emerge, one Alien.
    const back = drain(applyMutations(board('ai2', { ai2Graveyard: [{ ...offspring, emerged: true, emergeSacrificed: { toughness: 4 } }] }),
      [{ type: 'MOVE_CARD', cardId: offspring.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2'));
    expect(back.ai2Battlefield.filter(c => c.name === 'Alien Token')).toHaveLength(1);
  });

  it('Herigast gives the seat\'s creature spells emerge at their mana cost, and its cast trigger trades a short hand for three cards', () => {
    const herigast = card('Herigast, Erupting Nullkite', 'ai');
    const elves = card('Llanowar Elves', 'ai');
    const opt = card('Opt', 'ai');
    const s = board('ai', { aiHand: [herigast, opt], aiBattlefield: [elves], aiManaPool: pool({ R: 2, C: 5 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: herigast.instanceId, emerged: true, sacrificeIds: [elves.instanceId] }));
    expect(live(done, 'ai', herigast.instanceId)).toBeTruthy();
    expect(inZone(done, 'aiExile', opt.instanceId)).toBe(true);
    expect(done.aiHand).toHaveLength(3);
    const angel = card('Serra Angel', 'ai'), bears = card('Grizzly Bears', 'ai');
    const t = board('ai', { aiHand: [angel], aiBattlefield: [herigast, bears], aiManaPool: pool({ W: 2, C: 1 }) });
    const angelDone = drain(act(t, 'ai', { type: 'CAST_SPELL', cardId: angel.instanceId, emerged: true, sacrificeIds: [bears.instanceId] }));
    expect(live(angelDone, 'ai', angel.instanceId)).toBeTruthy();
    expect(inZone(angelDone, 'aiGraveyard', bears.instanceId)).toBe(true);
  });

  it('Cresting Mosasaurus returns each non-Dinosaur creature — a changeling stays — and Twisted Riddlekeeper and Lashweed Lurker\'s cast triggers', () => {
    const mosa = card('Cresting Mosasaurus', 'ai');
    const dreadmaw = card('Colossal Dreadmaw', 'ai2'), outcast = card('Changeling Outcast', 'ai2'), bears = card('Grizzly Bears', 'ai3');
    const s = board('ai', { aiHand: [mosa], aiManaPool: pool({ U: 2, C: 6 }), ai2Battlefield: [dreadmaw, outcast], ai3Battlefield: [bears] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: mosa.instanceId }));
    expect(live(done, 'ai', mosa.instanceId)).toBeTruthy();
    expect(live(done, 'ai2', dreadmaw.instanceId) && live(done, 'ai2', outcast.instanceId)).toBeTruthy();
    expect(inZone(done, 'ai3Hand', bears.instanceId)).toBe(true);

    const keeper = card('Twisted Riddlekeeper', 'ai3');
    const angel = card('Serra Angel', 'player'), giant = card('Hill Giant', 'player');
    const k = drain(act(board('ai3', { ai3Hand: [keeper], ai3ManaPool: pool({ U: 1, C: 7 }), playerBattlefield: [angel, giant] }), 'ai3', { type: 'CAST_SPELL', cardId: keeper.instanceId }));
    for (const c of [angel, giant]) expect(live(k, 'player', c.instanceId)).toMatchObject({ tapped: true, counters: { stun: 1 } });

    const lurker = card('Lashweed Lurker', 'ai2');
    const ring = card('Sol Ring', 'ai');
    const l = drain(act(board('ai2', { ai2Hand: [lurker], ai2ManaPool: pool({ G: 1, U: 1, C: 6 }), aiBattlefield: [ring] }), 'ai2', { type: 'CAST_SPELL', cardId: lurker.instanceId }));
    expect(l.aiLibrary[0].instanceId).toBe(ring.instanceId);

    // The same tuck as a spell (Griptide): the target, on top of its owner's library.
    const grip = card('Griptide', 'ai'), angel2 = card('Serra Angel', 'ai3');
    const g = drain(act(board('ai', { aiHand: [grip], aiManaPool: pool({ U: 1, C: 3 }), ai3Battlefield: [angel2] }), 'ai', { type: 'CAST_SPELL', cardId: grip.instanceId, targetCardId: angel2.instanceId }));
    expect(g.ai3Library[0].instanceId).toBe(angel2.instanceId);
  });

  it('Distended Mindbender: the engine seat takes the costliest card each pick allows; the human picks one at a time', () => {
    const hand = who => [card('Opt', who), card('Counterspell', who), card('Shivan Dragon', who), card('Forest', who)];
    const mind = card('Distended Mindbender', 'ai');
    const theirs = hand('ai2');
    const s = board('ai', { aiHand: [mind], aiManaPool: pool({ B: 2, C: 6 }), ai2Hand: theirs, playerHand: [card('Opt', 'player')] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: mind.instanceId }));
    expect(done.ai2Graveyard.map(c => c.name).sort()).toEqual(['Counterspell', 'Shivan Dragon']);
    expect(done.ai2Hand.map(c => c.name).sort()).toEqual(['Forest', 'Opt']);

    const mine = card('Distended Mindbender', 'player');
    const target = hand('ai');
    let h = human(board('player', { playerHand: [mine], playerManaPool: pool({ B: 2, C: 6 }), aiHand: target }), 'player');
    const cast = act(h, 'player', { type: 'CAST_SPELL', cardId: mine.instanceId });
    const trigger = cast.stack.find(i => i.card?.isTrigger);
    expect(trigger).toBeTruthy();
    const aimed = { ...cast, pendingZoneTarget: null, stack: cast.stack.map(i => i === trigger ? { ...i, targetCardId: 'ai', awaitingZoneTarget: false, zoneTargetAnnounced: true } : i) };
    let r = resolveScriptedItem(aimed, aimed.stack.find(i => i.card?.isTrigger));
    let req = r.state.pendingResolutionChoice;
    expect(req.cards.map(c => c.name).sort()).toEqual(['Counterspell', 'Opt']);
    let next = resumeRequest(r.state, req, [req.cards.find(c => c.name === 'Opt').instanceId]).state;
    req = next.pendingResolutionChoice;
    expect(req.cards.map(c => c.name)).toEqual(['Shivan Dragon']);
    next = resumeRequest(next, req, [req.cards[0].instanceId]).state;
    expect(next.aiGraveyard.map(c => c.name).sort()).toEqual(['Opt', 'Shivan Dragon']);
    expect(next.aiHand.map(c => c.name).sort()).toEqual(['Counterspell', 'Forest']);
  });

  it('Drownyard Behemoth has hexproof the turn it entered only', () => {
    const behemoth = card('Drownyard Behemoth', 'ai', { enteredTurn: 5 });
    const s = board('ai', { aiBattlefield: [behemoth] });
    const now = { ...s, aiBattlefield: [{ ...behemoth, enteredTurn: undefined }] };
    const entered = applyMutations(board('ai', { aiHand: [behemoth] }), [{ type: 'MOVE_CARD', cardId: behemoth.instanceId, to: 'battlefield', controller: 'ai' }], 'ai');
    const onField = live(entered, 'ai', behemoth.instanceId);
    expect(hasKeywordWithStatics(onField, 'hexproof', computeStatics(entered))).toBe(true);
    const later = { ...entered, turnNumber: entered.turnNumber + 1, turnCount: (entered.turnCount || 0) + 1 };
    expect(hasKeywordWithStatics(live(later, 'ai', behemoth.instanceId), 'hexproof', computeStatics(later))).toBe(false);
    expect(now).toBeTruthy();
  });

  it('the practice AI emerges when it cannot pay the full cost, over a creature smaller than the one emerging', () => {
    const gryff = card('Wretched Gryff', 'ai');
    const giant = card('Hill Giant', 'ai');
    const islands = [card('Island', 'ai'), card('Island', 'ai')];
    const s = board('ai', { aiHand: [gryff], aiBattlefield: [giant, ...islands] });
    const cast = generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === gryff.instanceId);
    expect(cast).toMatchObject({ emerged: true, sacrificeIds: [giant.instanceId] });
    const dragon = card('Shivan Dragon', 'ai');
    const big = board('ai', { aiHand: [gryff], aiBattlefield: [dragon, ...islands] });
    expect(generateDummyActions(big).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === gryff.instanceId)).toBeUndefined();
  });
});
