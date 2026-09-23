// EDHREC cluster 129 — the other face: an adventurer cast as its Adventure
// (CR 715: exiled on an adventure when it resolves, its permanent cast from
// exile afterwards) and a modal double-faced card cast as its nonland back
// face (CR 712.12). Every oracle string in the fixture is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-other-face.json';
import { fourSeatState, human } from './deckd.fixture';
import { castableFaces, needsFaceChoice, castFaceOf, faceForCast, faceChoicesOf, restoreCastFace, isAdventureSpell,
  adventureExileCard, castZoneWord, withinManaValueCap } from '../castFaces';
import { generateDummyActions } from '../../services/dummyAi';
import { returnAiCommanders, commanderReturnChoices } from '../commanderReturn';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { castableFromExile, playableExiledLands, compiledSpellTargetSpec } from '../abilities';
import { respondableOptions } from '../priority';
import { validateAiAction } from '../../services/aiValidation';
import { buildCompleteCard } from '../../services/deckImport';
import { modalFaceCard, restoreModalZoneFaces } from '../modalFaces';

const ctx = { tokensData: [] };
let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} //`));
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const spellItem = (spell, controller, extra = {}) => ({ instanceId: 'stack_' + spell.instanceId + '_' + (++seq), card: spell, controller, targetCardId: null, countered: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const log = s => s.logHistory.join('\n');
const onAdventure = (c, by = 'player') => ({ ...c, castPermission: { by, adventure: true, sourceName: 'x' } });

describe('which faces a cast may be', () => {
  it('an adventurer: its card or its Adventure from the hand, only its card once exiled on an adventure, both under another permission', () => {
    const rider = card('Murderous Rider');
    expect(castableFaces(rider, 'hand')).toEqual([0, 1]);
    expect(castableFaces(rider, 'aiCommandZone')).toEqual([0, 1]);
    expect(castableFaces(onAdventure(rider), 'playerExile')).toEqual([0]);
    expect(castableFaces({ ...rider, castPermission: { by: 'player' } }, 'exile')).toEqual([0, 1]);
    expect(needsFaceChoice(rider, 'hand')).toBe(true);
    expect(needsFaceChoice(onAdventure(rider), 'exile')).toBe(false);
  });
  it('a Town: its land is played, only its Adventure is cast; nothing is cast once it is on an adventure', () => {
    const midgar = card('Midgar, City of Mako');
    expect(midgar.manaCost).toBe('');
    expect(castableFaces(midgar, 'hand')).toEqual([1]);
    expect(needsFaceChoice(midgar, 'hand')).toBe(false);
    expect(castFaceOf(midgar, 'hand')).toMatchObject({ name: 'Reactor Raid', manaCost: '{2}{B}', castFace: 1 });
    expect(castableFaces(onAdventure(midgar), 'exile')).toEqual([]);
  });
  it('a modal double-faced card: each nonland face; a land face is played, not cast', () => {
    expect(castableFaces(card('Birgi, God of Storytelling'), 'hand')).toEqual([0, 1]);
    expect(castableFaces(card('Esika, God of the Tree'), 'command')).toEqual([0, 1]);
    expect(castableFaces(card('Shatterskull Smashing'), 'hand')).toEqual([0]);
    expect(needsFaceChoice(card('Shatterskull Smashing'), 'hand')).toBe(false);
  });
  it('a split card keeps its halves, a plain card has none, and every spelling of a zone reads as one word', () => {
    expect(castableFaces(card('Wear // Tear'), 'hand')).toEqual([0, 1]);
    expect(castableFaces(card('Sol Ring'), 'hand')).toEqual([]);
    expect(['hand', 'aiHand', 'playerGraveyard', 'ai2Exile', 'aiLibrary', 'aiCommandZone', undefined].map(castZoneWord))
      .toEqual(['hand', 'hand', 'graveyard', 'exile', 'library', 'command', 'hand']);
  });
});

describe('a face as the card on the stack', () => {
  it('an Adventure is its own name, cost, mana value, colour and text over the whole card', () => {
    const stomp = castFaceOf(card('Bonecrusher Giant'), 'hand', 1);
    expect(stomp).toMatchObject({ name: 'Stomp', manaCost: '{1}{R}', cmc: 2, typeLine: 'Instant — Adventure', colors: ['R'], castFace: 1 });
    expect(stomp.splitPhysical).toMatchObject({ name: 'Bonecrusher Giant // Stomp', layout: 'adventure' });
    expect(isAdventureSpell(stomp)).toBe(true);
    expect(isAdventureSpell({ ...stomp, isCopy: true })).toBe(false);
    expect(compiledSpellTargetSpec(castFaceOf(card('Murderous Rider'), 'hand', 1))).toMatchObject({ hint: expect.stringMatching(/creature or planeswalker/i) });
    expect(restoreCastFace(stomp)).toMatchObject({ name: 'Bonecrusher Giant // Stomp', layout: 'adventure', manaCost: '{2}{R}' });
    expect(restoreCastFace(stomp).castFace).toBeUndefined();
  });
  it("an adventurer's card is the physical card, never stamped", () => {
    const rider = card('Murderous Rider');
    const front = castFaceOf({ ...rider, chosenHalf: 0 }, 'hand');
    expect(front).toMatchObject({ name: rider.name, manaCost: '{1}{B}{B}', layout: 'adventure' });
    expect(front.castFace).toBeUndefined();
    expect(front.chosenHalf).toBeUndefined();
  });
  it("a modal back face is the card as that face, with the front kept to come back to", () => {
    const harnfel = castFaceOf(card('Birgi, God of Storytelling'), 'hand', 1);
    expect(harnfel).toMatchObject({ name: 'Harnfel, Horn of Bounty', manaCost: '{4}{R}', cmc: 5, typeLine: 'Legendary Artifact', castFace: 1, modalFaceIndex: 1 });
    expect(harnfel.modalFront.name).toBe('Birgi, God of Storytelling // Harnfel, Horn of Bounty');
    const swept = restoreModalZoneFaces({ playerGraveyard: [harnfel] }).playerGraveyard[0];
    expect(swept).toMatchObject({ name: 'Birgi, God of Storytelling // Harnfel, Horn of Bounty', manaCost: '{2}{R}' });
    expect(swept.castFace).toBeUndefined();
    expect(modalFaceCard(card('Birgi, God of Storytelling'), 1).castFace).toBeUndefined();
  });
  it('the face rows a prompt shows: name, cost, type and text without reminder text', () => {
    expect(faceChoicesOf(card('Murderous Rider'), 'hand')).toEqual([
      { index: 0, name: 'Murderous Rider', manaCost: '{1}{B}{B}', typeLine: 'Creature — Zombie Knight', rulesText: expect.stringMatching(/^Lifelink/), adventure: false },
      { index: 1, name: 'Swift End', manaCost: '{1}{B}{B}', typeLine: 'Instant — Adventure', rulesText: 'Destroy target creature or planeswalker. You lose 2 life.', adventure: true }
    ]);
  });
});

describe('an Adventure leaving the stack', () => {
  const swiftEnd = () => {
    const rider = card('Murderous Rider'), dragon = card('Shivan Dragon', 'ai');
    const face = castFaceOf(rider, 'hand', 1);
    const s = human(fourSeatState({ aiBattlefield: [dragon], stack: [spellItem(face, 'player', { targetCardId: dragon.instanceId })] }), 'player');
    return { rider, dragon, face, s };
  };
  it('resolved, it is exiled on an adventure with the permission to cast its creature, and is not in the graveyard', () => {
    const { rider, s } = swiftEnd();
    const a = resolveScriptedItem(s, s.stack[0], ctx).state;
    expect(names(a.aiGraveyard)).toEqual(['Shivan Dragon']);
    expect(a.playerLife).toBe(s.playerLife - 2);
    expect(a.playerGraveyard.some(c => c.instanceId === rider.instanceId)).toBe(false);
    const exiled = a.playerExile.find(c => c.instanceId === rider.instanceId);
    expect(exiled).toMatchObject({ name: 'Murderous Rider // Swift End', layout: 'adventure', castPermission: { by: 'player', adventure: true } });
    expect(castableFromExile(exiled, a, 'player')).toBe(true);
    expect(castableFaces(exiled, 'exile')).toEqual([0]);
    expect(log(a)).toMatch(/goes on an adventure/);
  });
  it('countered, it goes to the graveyard as the whole card with no permission', () => {
    const { rider, s } = swiftEnd();
    const a = applyMutations(s, [{ type: 'COUNTER_STACK_ITEM', stackItemId: s.stack[0].instanceId }], 'ai', ctx);
    const filed = a.playerGraveyard.find(c => c.instanceId === rider.instanceId);
    expect(filed).toMatchObject({ name: 'Murderous Rider // Swift End', layout: 'adventure' });
    expect(filed.castPermission).toBeUndefined();
    expect(a.playerExile || []).toEqual([]);
  });
  it('fizzled, its target gone, it goes to the graveyard', () => {
    const { rider, s } = swiftEnd();
    const gone = { ...s, aiBattlefield: [] };
    const a = resolveScriptedItem(gone, gone.stack[0], ctx).state;
    expect(a.playerGraveyard.map(c => c.instanceId)).toContain(rider.instanceId);
    expect((a.playerExile || []).some(c => c.instanceId === rider.instanceId)).toBe(false);
  });
  it('a copy of it ceases to exist', () => {
    const { rider, face, dragon, s } = swiftEnd();
    const copy = { ...face, instanceId: 'copy_1', isCopy: true };
    const st = { ...s, stack: [spellItem(copy, 'player', { targetCardId: dragon.instanceId })] };
    const a = resolveScriptedItem(st, st.stack[0], ctx).state;
    expect([...(a.playerExile || []), ...(a.playerGraveyard || [])].some(c => c.instanceId === 'copy_1' || c.instanceId === rider.instanceId)).toBe(false);
  });
  it("a Town's Adventure leaves its land to be played from exile", () => {
    const midgar = card('Midgar, City of Mako');
    const exiled = adventureExileCard(castFaceOf(midgar, 'hand'), 'player');
    expect(exiled.castPermission).toMatchObject({ by: 'player', adventure: true, includeLands: true });
    const s = fourSeatState({ playerExile: [exiled] });
    expect(playableExiledLands(s, 'player').map(c => c.instanceId)).toEqual([midgar.instanceId]);
  });
});

describe('a modal back face on the battlefield', () => {
  it('Harnfel resolves as Harnfel and dies as Birgi', () => {
    const birgi = card('Birgi, God of Storytelling');
    const harnfel = castFaceOf(birgi, 'hand', 1);
    const s = human(fourSeatState({ stack: [spellItem(harnfel, 'player')] }), 'player');
    const a = resolveScriptedItem(s, s.stack[0], ctx).state;
    const onField = a.playerBattlefield.find(c => c.instanceId === birgi.instanceId);
    expect(onField).toMatchObject({ name: 'Harnfel, Horn of Bounty', typeLine: 'Legendary Artifact' });
    const b = applyMutations(a, [{ type: 'MOVE_CARD', cardId: birgi.instanceId, to: 'graveyard', controller: 'player' }], 'player', ctx);
    const filed = b.playerGraveyard.find(c => c.instanceId === birgi.instanceId);
    expect(filed).toMatchObject({ name: 'Birgi, God of Storytelling // Harnfel, Horn of Bounty', manaCost: '{2}{R}' });
    expect(filed.modalFront).toBeUndefined();
  });
  it('a resolved modal sorcery face is filed as the whole card', () => {
    const archaic = card('Wandering Archaic');
    const explore = castFaceOf(archaic, 'hand', 1);
    expect(explore).toMatchObject({ name: 'Explore the Vastlands', manaCost: '{3}', cmc: 3, typeLine: 'Sorcery', castFace: 1 });
    const a = applyMutations(fourSeatState({}), [], 'player', { ...ctx, resolvingCard: explore });
    const filed = a.playerGraveyard.find(c => c.instanceId === archaic.instanceId);
    expect(filed).toMatchObject({ name: 'Wandering Archaic // Explore the Vastlands', manaCost: '{5}', layout: 'modal_dfc' });
    expect(filed.castFace).toBeUndefined();
    expect(filed.modalFront).toBeUndefined();
  });
});

describe('an engine seat names the face', () => {
  const table = (hand = [], exile = []) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: hand, aiExile: exile,
    aiManaPool: { B: 3, C: 3 }, playerBattlefield: [card('Grizzly Bears')] });
  it('the validator reads the Adventure face and its targets', () => {
    const rider = card('Murderous Rider', 'ai');
    const s = table([rider]);
    const bears = s.playerBattlefield[0];
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: rider.instanceId, castFace: 1, targetCardId: bears.instanceId }).ok).toBe(true);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: rider.instanceId, faceIndex: 1, targetCardId: bears.instanceId }).ok).toBe(true);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: rider.instanceId }).ok).toBe(true);
  });
  it('an adventurer on an adventure is cast only as its card', () => {
    const rider = onAdventure(card('Murderous Rider', 'ai'), 'ai');
    const s = table([], [rider]);
    const refused = validateAiAction(s, { type: 'CAST_SPELL', cardId: rider.instanceId, castFace: 1, targetCardId: s.playerBattlefield[0].instanceId });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toMatch(/on an adventure/);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: rider.instanceId }).ok).toBe(true);
  });
  it('a land face named for a cast is sent to PLAY_LAND', () => {
    const smash = card('Shatterskull Smashing', 'ai');
    const refused = validateAiAction(table([smash]), { type: 'CAST_SPELL', cardId: smash.instanceId, castFace: 1 });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toMatch(/PLAY_LAND/);
  });
});

describe('responses and the import', () => {
  it("an instant Adventure is a response while its creature is not", () => {
    const giant = card('Bonecrusher Giant');
    const s = human(fourSeatState({ activePlayer: 'ai', currentPhase: 'main1', playerHand: [giant], playerManaPool: { R: 2 } }), 'player');
    const found = respondableOptions(s, 'player').spells.map(o => [o.card.name, o.card.castFace ?? null]);
    expect(found).toEqual([['Stomp', 1]]);
  });
  it('an imported card keeps its faces, and an adventurer costs its own face', () => {
    const faces = [{ name: 'Midgar, City of Mako', typeLine: 'Land — Town', manaCost: '', rulesText: 'This land enters tapped.\n{T}: Add {B}.' },
      { name: 'Reactor Raid', typeLine: 'Sorcery — Adventure', manaCost: '{2}{B}', rulesText: 'You may sacrifice an artifact or creature. If you do, draw two cards.' }];
    const built = buildCompleteCard('Midgar, City of Mako // Reactor Raid', { name: 'Midgar, City of Mako // Reactor Raid', layout: 'adventure', cardFaces: faces,
      backRulesText: 'x', manaCost: '{2}{B}', typeLine: 'Land — Town', rulesText: 'This land enters tapped.' });
    expect(built).toMatchObject({ layout: 'adventure', cardFaces: faces, backRulesText: 'x', manaCost: '' });
    const mdfc = buildCompleteCard('Birgi', { ...card('Birgi, God of Storytelling') });
    expect(mdfc.layout).toBe('modal_dfc');
    expect(mdfc.cardFaces).toHaveLength(2);
    expect(faceForCast(mdfc, 1)).toMatchObject({ name: 'Harnfel, Horn of Bounty' });
  });
});

describe('the review fixes', () => {
  it('a mana-value cap on an exile permission is read face by face', () => {
    const capped = (c, maxMv) => ({ ...c, castPermission: { by: 'player', free: true, maxMv } });
    expect(castableFaces(capped(card('Birgi, God of Storytelling'), 3), 'exile')).toEqual([0]);
    expect(castableFaces(capped(card('Birgi, God of Storytelling'), 5), 'exile')).toEqual([0, 1]);
    expect(castableFaces(capped(card('Beanstalk Giant'), 3), 'exile')).toEqual([1]);
    expect(withinManaValueCap(card('Beanstalk Giant'), 3)).toBe(true);
    expect(withinManaValueCap(card('Beanstalk Giant'), 2)).toBe(false);
    expect(withinManaValueCap(card('Sol Ring'), 1)).toBe(true);
    // EXILE_TOP stamps a card any of whose faces is within the cap.
    const giant = card('Beanstalk Giant');
    const s = applyMutations(fourSeatState({ playerLibrary: [giant, card('Island')] }), [{ type: 'EXILE_TOP', from: 'player', amount: 1,
      castPermission: { by: 'player', free: true, maxMv: 3 } }], 'player', ctx);
    expect(s.playerExile.find(c => c.instanceId === giant.instanceId)?.castPermission).toMatchObject({ maxMv: 3 });
  });
  it('a creature-only top-of-library permission does not reach an instant Adventure', () => {
    const giant = card('Bonecrusher Giant', 'ai'), vizier = card('Vizier of the Menagerie', 'ai');
    const s = fourSeatState({ activePlayer: 'player', currentPhase: 'main1', aiBattlefield: [vizier], aiLibrary: [giant, card('Island', 'ai')], aiManaPool: { R: 3, C: 3 } });
    expect(respondableOptions(s, 'ai').spells.map(o => o.card.name)).toEqual([]);
    const main = { ...s, activePlayer: 'ai', priorityPlayer: 'ai' };
    const refused = validateAiAction(main, { type: 'CAST_SPELL', cardId: giant.instanceId, castFace: 1, targetCardId: 'player' });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toMatch(/top of your library/);
  });
  it('the practice seat plays a real land before a modal spell\'s land back', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [card('Shatterskull Smashing', 'ai'), card('Mountain', 'ai')] });
    const plan = generateDummyActions(s);
    expect(plan.actions[0]).toMatchObject({ type: 'PLAY_LAND', cardId: s.aiHand[1].instanceId });
    expect(plan.actions[0].faceIndex).toBeUndefined();
  });
  it('an older cached record without face costs keeps no faces, and an adventurer keeps its own cost', () => {
    const legacy = buildCompleteCard('Bonecrusher Giant // Stomp', { name: 'Bonecrusher Giant // Stomp', layout: 'adventure', manaCost: '{2}{R} // {1}{R}',
      typeLine: 'Creature — Giant', rulesText: 'x', cardFaces: [{ name: 'Bonecrusher Giant', typeLine: 'Creature — Giant' }, { name: 'Stomp', typeLine: 'Instant — Adventure' }] });
    expect(legacy.cardFaces).toBeUndefined();
    expect(legacy.manaCost).toBe('{2}{R}');
    expect(castableFaces(legacy, 'hand')).toEqual([]);
    // And the face rules refuse faces without costs even if they reach a card.
    expect(castableFaces({ ...card('Birgi, God of Storytelling'), cardFaces: [{ name: 'a', typeLine: 'Legendary Creature — God' }, { name: 'b', typeLine: 'Legendary Artifact' }] }, 'hand')).toEqual([]);
  });
  it("an AI commander left on an adventure does not hold up another seat's return", () => {
    const rider = { ...onAdventure(card('Murderous Rider', 'ai'), 'ai'), isCommander: true };
    const mine = { ...card('Grizzly Bears'), isCommander: true };
    const s = human(fourSeatState({ aiExile: [rider], playerGraveyard: [mine] }), 'player');
    const next = returnAiCommanders(s);
    expect(next.aiExile.find(c => c.instanceId === rider.instanceId).zoneChoiceMade).toBe(true);
    expect(commanderReturnChoices(next).map(c => c.controller)).toEqual(['player']);
  });
});
