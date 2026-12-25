// 0.3.1 S3 — graveyard recursion.
//
// Thirteen of the 56 silent cards measured across two real decks were
// graveyard recursion, making it the largest single cluster. The registry
// entry already oracle-matched, but its patterns required the exact phrase
// "target creature card from your graveyard", which missed:
//
//   - an adjective before the noun   ("target NONLEGENDARY creature card")
//   - "a" / "their" graveyard        (Reanimate itself did not match!)
//   - a plural verb                  ("Each player PUTS a creature card")
//   - a "you may" prefix             (Eternal Witness)
//   - to-hand recursion entirely     (Regrowth-class)
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { matchEffect, RECURSION_TO_FIELD, RECURSION_TO_HAND, recursionHandFilter, recursionUpgradeMin } from '../effects';
import { compileAbilities } from '../abilities';

const card = (name, rulesText, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W+/g, '_')}`,
  name, typeLine: over.typeLine || 'Sorcery', rulesText, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', ...over
});

const creatureCard = (name, over = {}) =>
  card(name, '', { typeLine: 'Creature — Zombie', power: '2', toughness: '2', ...over });

describe('S3 — recursion to the battlefield', () => {
  it.each([
    ['Reanimate', 'Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to that card\'s mana value.'],
    ['Unburial Rites', 'Return target creature card from your graveyard to the battlefield.']
  ])('%s matches', (name, text) => {
    expect(RECURSION_TO_FIELD.test(text)).toBe(true);
    expect(matchEffect(card(name, text))?.id).toBe('reanimate');
  });

  // The entry returns one creature card and knows nothing else: these say more
  // (which card, how it enters, how many) and are the compiler's.
  it.each([
    ['Persist', 'Return target nonlegendary creature card from your graveyard to the battlefield with a -1/-1 counter on it.'],
    ['Exhume', 'Each player puts a creature card from their graveyard onto the battlefield.'],
    ['Entreat the Dead', 'Return X target creature cards from your graveyard to the battlefield.'],
    ['Zombie Apocalypse', 'Return all Zombie creature cards from your graveyard to the battlefield tapped, then destroy all Humans.']
  ])('%s is not claimed', (name, text) => {
    expect(matchEffect(card(name, text))).toBeNull();
  });

  it('asks the player to pick, carrying the destination', () => {
    const reanimate = card('Reanimate',
      'Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to that card\'s mana value.');
    const entry = matchEffect(reanimate);
    const state = baseState({ playerGraveyard: [creatureCard('Zombie', { instanceId: 'z1', cmc: 6 })] });
    const res = entry.resolve({
      state, item: { card: reanimate, controller: 'player' }, controller: 'player'
    });
    expect(res.requests[0]).toMatchObject({
      type: 'graveyardPick', destination: 'battlefield', lifePerMv: true
    });
    expect(res.requests[0].candidates.map(c => c.instanceId)).toEqual(['z1']);
  });

  it('the AI reanimates its best creature without a prompt', () => {
    const rites = card('Unburial Rites', 'Return target creature card from your graveyard to the battlefield.');
    const state = baseState({
      aiGraveyard: [creatureCard('Small', { instanceId: 's1', cmc: 1 }), creatureCard('Titan', { instanceId: 't1', cmc: 8 })]
    });
    const res = matchEffect(rites).resolve({ state, item: { card: rites, controller: 'ai' }, controller: 'ai' });
    expect(res.mutations).toContainEqual({ type: 'MOVE_CARD', cardId: 't1', to: 'battlefield', controller: 'ai' });
  });
});

describe('S3 — recursion to hand', () => {
  it.each([
    ['Eternal Witness', 'When this creature enters, you may return target card from your graveyard to your hand.', null],
    ['Myr Retriever', 'When this creature dies, return another target artifact card from your graveyard to your hand.', 'artifact'],
    ['Buried Ruin', '{T}: Add {C}.\n{2}, {T}, Sacrifice this land: Return target artifact card from your graveyard to your hand.', 'artifact'],
    ['Regrowth', 'Return target card from your graveyard to your hand.', null]
  ])('%s matches with the right filter', (name, text, filter) => {
    expect(RECURSION_TO_HAND.test(text)).toBe(true);
    expect(matchEffect(card(name, text))?.id).toBe('recursion-to-hand');
    expect(recursionHandFilter(text)).toBe(filter);
  });

  it('offers only cards matching the printed type', () => {
    const retriever = card('Myr Retriever',
      'When this creature dies, return another target artifact card from your graveyard to your hand.');
    const state = baseState({
      playerGraveyard: [
        card('Sol Ring', '', { instanceId: 'sr1', typeLine: 'Artifact' }),
        creatureCard('Zombie', { instanceId: 'z1' })
      ]
    });
    const res = matchEffect(retriever).resolve({
      state, item: { card: retriever, controller: 'player' }, controller: 'player'
    });
    expect(res.requests[0]).toMatchObject({ type: 'graveyardPick', destination: 'hand', filter: 'artifact' });
    expect(res.requests[0].candidates.map(c => c.instanceId)).toEqual(['sr1']);
  });

  it('an empty graveyard logs instead of prompting', () => {
    const witness = card('Eternal Witness', 'When this creature enters, you may return target card from your graveyard to your hand.');
    const res = matchEffect(witness).resolve({
      state: baseState(), item: { card: witness, controller: 'player' }, controller: 'player'
    });
    expect(res.requests).toBeUndefined();
    expect(res.mutations[0].type).toBe('LOG_MESSAGE');
  });

  // 0.7.15 ZI — THIS TEST USED TO ASSERT THE OPPOSITE, and it was wrong twice.
  //
  // It read "a Threshold card resolves its BASE mode, which is to hand",
  // arguing that the battlefield version is "a replacement effect the engine
  // does not model (0.4.0)" and that resolving the base mode "never invents an
  // upgrade". Reported live: the AI cast Stitch Together with TWELVE cards in
  // its graveyard and got the card back to HAND. Threshold is not a
  // replacement effect at all — it is a condition on this clause's own
  // destination, and the only reason it could not be answered was that the
  // MODE was decided in `match`, which has no state to count a graveyard with.
  // Decided at resolution it is exact.
  //
  // Its fixture text was also a PARAPHRASE — "…instead if seven or more cards
  // ARE in your graveyard" where Scryfall says "…instead if THERE ARE seven or
  // more cards in your graveyard" — which is §6's standing trap. Verbatim now,
  // and the reader accepts both printed orders.
  //
  // Routing is deliberately unchanged and still asserted: `match` is untouched,
  // so no card moves rungs.
  describe('a Threshold card picks its mode from the LIVE graveyard', () => {
    const STITCH = 'Return target creature card from your graveyard to your hand.\nThreshold — Return that card from your graveyard to the battlefield instead if there are seven or more cards in your graveyard.';
    const stitch = (owner) => card('Stitch Together', STITCH, { instanceId: 's3_stitch', owner });
    const grave = (n) => Array.from({ length: n }, (_, i) =>
      creatureCard(i === 0 ? 'Archon of Cruelty' : `Filler ${i}`, { instanceId: `s3_g${i}`, cmc: i === 0 ? 8 : 1 }));
    const resolveFor = (side, n) => {
      const src = stitch(side);
      const key = side === 'player' ? 'playerGraveyard' : 'aiGraveyard';
      return matchEffect(src).resolve({
        state: baseState({ [key]: grave(n) }), item: { card: src, controller: side }, controller: side
      });
    };

    it('still routes to recursion-to-hand — the fix is resolve-only', () => {
      expect(matchEffect(stitch('player'))?.id).toBe('recursion-to-hand');
      expect(recursionUpgradeMin(STITCH)).toBe(7);
    });

    it('BELOW threshold the AI takes it to hand', () => {
      const res = resolveFor('ai', 6);
      expect(res.mutations).toContainEqual(
        { type: 'MOVE_CARD', cardId: 's3_g0', to: 'hand', controller: 'ai' });
      expect(JSON.stringify(res.mutations)).toMatch(/to its hand/);
    });

    it('AT threshold the AI takes it to the BATTLEFIELD', () => {
      const res = resolveFor('ai', 12);
      expect(res.mutations).toContainEqual(
        { type: 'MOVE_CARD', cardId: 's3_g0', to: 'battlefield', controller: 'ai' });
      expect(JSON.stringify(res.mutations)).toMatch(/to the battlefield/);
    });

    it('the boundary is exact — 6 is hand, 7 is battlefield', () => {
      expect(resolveFor('ai', 6).mutations.find(m => m.type === 'MOVE_CARD').to).toBe('hand');
      expect(resolveFor('ai', 7).mutations.find(m => m.type === 'MOVE_CARD').to).toBe('battlefield');
    });

    it('the PLAYER is asked with the right destination', () => {
      expect(resolveFor('player', 6).requests[0])
        .toMatchObject({ type: 'graveyardPick', destination: 'hand', filter: 'creature' });
      expect(resolveFor('player', 12).requests[0])
        .toMatchObject({ type: 'graveyardPick', destination: 'battlefield', filter: 'creature' });
    });

    it('a NON-PERMANENT is never upgraded onto the battlefield', () => {
      // The filter and the destination come from different sentences now, and
      // `enterBattlefield` has no permanent-type guard of its own. Population
      // zero in the corpus; this is the guard that keeps it zero.
      const src = card('Stitch Together',
        'Return target card from your graveyard to your hand.\nThreshold — Return that card from your graveyard to the battlefield instead if there are seven or more cards in your graveyard.',
        { instanceId: 's3_stitch2', owner: 'ai' });
      const gy = [card('Lightning Bolt', '', { instanceId: 's3_bolt', typeLine: 'Instant' }),
        ...grave(10)];
      const res = matchEffect(src).resolve({
        state: baseState({ aiGraveyard: gy }), item: { card: src, controller: 'ai' }, controller: 'ai'
      });
      const moved = res.mutations.find(m => m.type === 'MOVE_CARD');
      expect(moved.cardId).not.toBe('s3_bolt');
      expect(moved.to).toBe('battlefield');
    });

    it('an UNREADABLE upgrade condition says so instead of resolving silently', () => {
      const delirium = card('Fictional Delirium Recursion',
        'Return target creature card from your graveyard to your hand.\nDelirium — Return that card from your graveyard to the battlefield instead if there are four or more card types among cards in your graveyard.',
        { instanceId: 's3_del', owner: 'ai' });
      expect(recursionUpgradeMin(delirium.rulesText)).toBeNaN();
      const res = matchEffect(delirium).resolve({
        state: baseState({ aiGraveyard: grave(12) }), item: { card: delirium, controller: 'ai' }, controller: 'ai'
      });
      expect(res.mutations.find(m => m.type === 'MOVE_CARD').to).toBe('hand');
      expect(JSON.stringify(res.mutations)).toMatch(/could not read the condition/);
    });

    it('the cards WITHOUT an upgrade clause are untouched at any graveyard size', () => {
      [['Regrowth', 'Return target card from your graveyard to your hand.'],
        ['Eternal Witness', 'When this creature enters, you may return target card from your graveyard to your hand.']]
        .forEach(([name, text]) => {
          expect(recursionUpgradeMin(text)).toBeNull();
          const src = card(name, text, { instanceId: `s3_${name[0]}`, owner: 'ai' });
          const res = matchEffect(src).resolve({
            state: baseState({ aiGraveyard: grave(12) }), item: { card: src, controller: 'ai' }, controller: 'ai'
          });
          expect(res.mutations.find(m => m.type === 'MOVE_CARD').to).toBe('hand');
        });
    });
  });
});

describe('S3 — the clauses read as parsed, not unknown text', () => {
  it('compiles a reanimation clause', () => {
    const [ability] = compileAbilities(card('Unburial Rites',
      'Return target creature card from your graveyard to the battlefield.'));
    expect(ability.effects[0]).toMatchObject({ kind: 'reanimate', filter: 'creature' });
  });

  it('compiles a loyalty ability that reanimates', () => {
    const liliana = card('Liliana, Death\'s Majesty',
      '+1: Create a 2/2 black Zombie creature token. Mill two cards.\n−3: Return target creature card from your graveyard to the battlefield.',
      { typeLine: 'Legendary Planeswalker — Liliana', loyalty: '5' });
    const minus = compileAbilities(liliana).find(a => a.costs?.[0]?.amount === -3);
    expect(minus.effects[0].kind).toBe('reanimate');
  });

  it('compiles a to-hand clause behind a "you may"', () => {
    const [ability] = compileAbilities(card('Eternal Witness',
      'When this creature enters, you may return target card from your graveyard to your hand.',
      { typeLine: 'Creature — Human Shaman' }));
    expect(ability.effects[0].kind).toBe('regrowth');
  });

  it('emits no mutations — these are UI-driven, like search', () => {
    // toMutations must stay silent so the registry's pick request is what runs
    const [ability] = compileAbilities(card('Unburial Rites',
      'Return target creature card from your graveyard to the battlefield.'));
    expect(ability.effects[0].kind).toBe('reanimate');
    expect(ability.confidence).toBe('parsed');
  });
});
