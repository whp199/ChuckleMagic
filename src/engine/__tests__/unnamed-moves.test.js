// A card that goes from one hidden zone to another is named in the public log
// only when the card's text reveals it. A look at the top of a library, a
// private search, a hand card put into a library and a face-down exile say
// that a card moved, and nothing about which.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { completeLibraryEntry } from '../libraryEntry';
import { resolveScriptedItem } from '../resolution';

const SECRET = 'Quillthorn Vexmark';
const card = (name, over = {}) => ({ instanceId: `id_${name.replace(/\W/g, '')}`, owner: 'ai', name, typeLine: 'Artifact', rulesText: '', manaCost: '{2}', cmc: 2, counters: 0, tapped: false, ...over });
const board = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false }, aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai', turnNumber: 3, ...over
});
const said = (state) => state.logHistory.join('\n');

describe('a card taken after a look at the top of a library', () => {
  const lookPick = (verb, controller) => {
    const source = card('Tinker Scout', { owner: controller, typeLine: 'Creature — Human', power: 1, toughness: 1,
      rulesText: `When this creature enters, look at the top five cards of your library. ${verb} Put the rest on the bottom of your library in a random order.` });
    const item = { instanceId: 'etb', controller, card: { ...source, isTrigger: true, originalCard: source, typeLine: 'Triggered Ability' }, triggerContext: { eventType: 'etb' }, countered: false };
    const library = [card(SECRET, { owner: controller }), card('Forest', { owner: controller, typeLine: 'Basic Land — Forest', cmc: 0 })];
    return resolveScriptedItem(board({ [`${controller}Library`]: library, stack: [item] }), item, {});
  };

  it('is not named when the text only puts it into the hand', () => {
    const res = lookPick('You may put an artifact card from among them into your hand.', 'ai');
    expect(res.state.aiHand.map(c => c.name)).toEqual([SECRET]);
    expect(said(res.state)).toContain('AI puts a card into their hand');
    expect(said(res.state)).not.toContain(SECRET);
  });

  it('is named when the text reveals it, for an AI seat and in the question put to the human', () => {
    const revealed = 'You may reveal an artifact card from among them and put it into your hand.';
    expect(said(lookPick(revealed, 'ai').state)).toContain(`AI puts "${SECRET}" into their hand`);
    expect(lookPick(revealed, 'player').requests[0]).toMatchObject({ type: 'lookPick', reveal: true });
    expect(lookPick('You may put an artifact card from among them into your hand.', 'player').requests[0].reveal).toBeUndefined();
  });
});

describe('a searched card put into a hand', () => {
  const found = (reveal) => {
    const wanted = card(SECRET, { owner: 'player' });
    return said(completeLibraryEntry(board({ playerLibrary: [wanted] }), { controller: 'player', assignments: { hand: [wanted] }, newLibrary: [],
      request: { sourceCardName: 'Whispered Errand', reveal, slotConfig: [{ id: 'hand' }] } }));
  };

  it('is named only when the search reveals it', () => {
    expect(found(false)).toContain('PLAYER puts a card into their hand.');
    expect(found(false)).not.toContain(SECRET);
    expect(found(true)).toContain(`PLAYER puts "${SECRET}" into their hand.`);
  });
});

describe('moves the table is not shown', () => {
  const move = (from, mutation) => applyMutations(board({ [from]: [card(SECRET)] }), [{ type: 'MOVE_CARD', cardId: `id_${SECRET.replace(/\W/g, '')}`, ...mutation }], 'ai', {});

  it('name no card on the way into a library or a hand', () => {
    for (const [from, mutation] of [
      ['aiHand', { to: 'library', unrevealed: true }],
      ['aiHand', { to: 'library', position: 'bottom', unrevealed: true }],
      ['aiHand', { to: 'library', position: 2, unrevealed: true }],
      ['aiLibrary', { to: 'library', position: 'bottom', unrevealed: true }],
      ['aiLibrary', { to: 'hand', unrevealed: true }],
      ['aiLibrary', { to: 'hand', unrevealed: 'unsearched' }]
    ]) {
      const after = move(from, mutation);
      expect(said(after).length, JSON.stringify(mutation)).toBeGreaterThan(0);
      expect(said(after), JSON.stringify(mutation)).not.toContain(SECRET);
      expect([...after.aiHand, ...after.aiLibrary].map(c => c.name)).toEqual([SECRET]);
    }
  });

  it('exile a card face down without saying which', () => {
    const after = move('aiLibrary', { to: 'exile', unrevealed: true, hiddenAway: { sourceId: 'src', by: 'ai' } });
    expect(after.aiExile).toHaveLength(1);
    expect(said(after)).toContain('face down');
    expect(said(after)).not.toContain(SECRET);
  });

  it('still name a card everyone saw move', () => {
    expect(said(move('aiGraveyard', { to: 'hand' }))).toContain(SECRET);
  });

  it('do not say what a hand is made of when nothing is chosen from it', () => {
    const after = applyMutations(board({ playerHand: [card(SECRET, { owner: 'player' })] }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'playerHand', action: 'returnToBattlefield', filterTypes: ['creature'], count: 1, sourceName: 'Harsh Question' }], 'ai', {});
    expect(said(after)).toContain("no card is chosen from PLAYER's hand.");
    expect(said(after)).not.toMatch(/no legal card/);
  });
});
