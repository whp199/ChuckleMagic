// 0.7.14 — the AI chooses a mode by what it would DO, not by printed order.
//
// It used to take the first mode that needed no target, unconditionally. Every
// untargeted mode the engine served before 0.7.13 was own-side upside, so that
// was accidentally right and nobody noticed. Two cards then made it visibly
// wrong, in two DIFFERENT ways:
//
//   CLEANSING NOVA — a regression introduced by 0.7.13, which made the card
//   compile for the first time. Its first mode is a SYMMETRIC wipe. Measured
//   against the real generateDummyActions: the AI, holding a 5/2 and a 4/2
//   against the player's lone 1/2, cast the Nova and destroyed all three,
//   trading two of its own for one. It never looked at mode 1.
//
//   RIP APART — older than 0.7.13 and nobody had noticed. Its first mode is
//   "deals 3 damage to target creature or planeswalker", and `damage` has been
//   deliberately outside TARGETING_KINDS since 0.6.3 H7a — so the mode scores
//   UNTARGETED, the AI supplies no target, and the emitter produces zero
//   mutations. Two mana for nothing, every turn, while mode 1 sat unreachable.
//
// A compile-level routing sweep cannot see either: both cards compile fine. The
// defect is in the CHOICE, so these tests drive the real AI over real boards.

import { describe, it, expect } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { modeVeto, allowedModes } from '../modeChoice';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `zd_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine, rulesText, manaCost: over.manaCost || '', cmc: over.cmc ?? 4,
  power: over.power ?? null, toughness: over.toughness ?? null, tapped: false, ...over
});

// Real Scryfall text.
const NOVA = card('Cleansing Nova', 'Sorcery',
  'Choose one —\n• Destroy all creatures.\n• Destroy all artifacts and enchantments.',
  { manaCost: '{3}{W}{W}', cmc: 5 });
// Rip Apart is printed as a sorcery; the AI holds instants for the opponent's
// turn, which is separate pre-existing behaviour and would mask this test.
const RIP = card('Rip Apart', 'Sorcery',
  'Choose one —\n• Rip Apart deals 3 damage to target creature or planeswalker.\n• Destroy target artifact or enchantment.',
  { manaCost: '{2}', cmc: 2 });

const plains = (i) => card(`Plains${i}`, 'Basic Land — Plains', '({T}: Add {W}.)', { instanceId: `zd_l${i}`, cmc: 0 });
const bear = (side, i, power) => card(`Bear${side}${i}`, 'Creature — Bear', '',
  { instanceId: `zd_${side}b${i}`, owner: side, power: String(power), toughness: '2', summoningSickness: false });
const rock = (side, i) => card(`Rock${side}${i}`, 'Artifact', '', { instanceId: `zd_${side}r${i}`, owner: side });

const board = (hand, aiField, playerField) => ({
  aiHand: hand, playerHand: [],
  aiBattlefield: [plains(1), plains(2), plains(3), plains(4), plains(5), plains(6), ...aiField],
  playerBattlefield: playerField,
  aiGraveyard: [], playerGraveyard: [], aiExile: [], playerExile: [],
  aiLibrary: [], playerLibrary: [], aiLife: 40, playerLife: 40,
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai', turnNumber: 6,
  hasPlayedLandThisTurn: true,
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerCommandZone: { commander: null, taxCount: 0, inZone: false }
});

const castOf = (state) => (generateDummyActions(state).actions || []).find(a => a.type === 'CAST_SPELL');

describe('0.7.14 — a symmetric wipe is not a play just because it is printed first', () => {
  it('does NOT wipe when the wipe costs it more than the player', () => {
    // The exact reported board: AI 5/2 and 4/2, player 1/2. Two for one, and it
    // used to take it every time.
    expect(castOf(board([NOVA], [bear('ai', 1, 5), bear('ai', 2, 4)], [bear('player', 1, 1)])))
      .toBeUndefined();
  });

  it('DOES wipe when it is behind on board', () => {
    const cast = castOf(board([NOVA], [bear('ai', 1, 2)],
      [bear('player', 1, 4), bear('player', 2, 4), bear('player', 3, 4)]));
    expect(cast.chosenModes).toEqual([0]);
  });

  it('takes the OTHER mode when that is the one that does something', () => {
    // Only the player has artifacts; mode 0 would be a blank wipe and mode 1
    // is a two-for-nothing. Printed order would have taken mode 0.
    const cast = castOf(board([NOVA], [], [rock('player', 1), rock('player', 2)]));
    expect(cast.chosenModes).toEqual([1]);
  });

  it('holds the card when NO mode would do anything', () => {
    expect(castOf(board([NOVA], [], []))).toBeUndefined();
  });
});

describe('0.7.14 — a mode that emits nothing is not a play either', () => {
  it('skips the blank damage mode and destroys the artifact instead', () => {
    const cast = castOf(board([RIP], [], [rock('player', 1)]));
    expect(cast.chosenModes).toEqual([1]);
    expect(cast.targetCardIds).toEqual(['zd_playerr1']);
  });

  it('holds Rip Apart when there is nothing to destroy', () => {
    // It used to cast it for two mana and do nothing, every turn.
    expect(castOf(board([RIP], [], []))).toBeUndefined();
  });
});

describe('0.7.14 — what must NOT change', () => {
  it('still picks several modes on a choose-one-or-more spell', () => {
    const cas = card('Casualties of War', 'Sorcery',
      'Choose one or more —\n• Destroy target artifact.\n• Destroy target creature.\n• Destroy target enchantment.\n• Destroy target land.\n• Destroy target planeswalker.',
      { manaCost: '{2}{B}{B}{G}{G}', cmc: 6 });
    const victim = (n, tl, i) => card(n, tl, '', { instanceId: `zd_v${i}`, owner: 'player', power: '2', toughness: '2' });
    const state = board([cas], [],
      [victim('Rock', 'Artifact', 1), victim('Bear', 'Creature — Bear', 2),
       victim('Aura', 'Enchantment', 3), victim('Isle', 'Land', 4)]);
    // {2}{B}{B}{G}{G} needs black and green, not the board helper's Plains.
    state.aiBattlefield = [
      ...['Swamp1', 'Swamp2', 'Swamp3'].map((n, i) =>
        card(n, 'Basic Land — Swamp', '({T}: Add {B}.)', { instanceId: `zd_s${i}`, cmc: 0 })),
      ...['Forest1', 'Forest2', 'Forest3'].map((n, i) =>
        card(n, 'Basic Land — Forest', '({T}: Add {G}.)', { instanceId: `zd_g${i}`, cmc: 0 }))
    ];
    const cast = castOf(state);
    expect(cast.chosenModes.length).toBeGreaterThan(1);
    // CR 601.2c — one distinct permanent per mode.
    expect(new Set(cast.targetCardIds).size).toBe(cast.targetCardIds.length);
  });
});

describe('0.7.14 — a body count is not a valuation', () => {
  // Caught by adversarial review of the first implementation, which scored
  // permanents one apiece and therefore happily traded an 8/8 for a 1/1.
  const big = card('Titan', 'Creature — Giant', '', { instanceId: 'zd_big', owner: 'ai', power: '8', toughness: '8' });
  const small = card('Runt', 'Creature — Goblin', '', { instanceId: 'zd_small', owner: 'player', power: '1', toughness: '1' });
  const wipe = [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' }, exile: false }];
  const state = (ai, pl) => ({
    aiBattlefield: ai, playerBattlefield: pl, aiHand: [], playerHand: [],
    aiGraveyard: [], playerGraveyard: [], aiExile: [], playerExile: [],
    aiLife: 40, playerLife: 40, stack: [], logHistory: []
  });

  it('refuses to trade an 8/8 for a 1/1', () => {
    expect(modeVeto(state([big], [small]), wipe, 'ai').selfHarm).toBe(true);
  });

  it('takes the same wipe when the sizes are reversed', () => {
    const myRunt = { ...small, instanceId: 'zd_myrunt', owner: 'ai' };
    const theirTitan = { ...big, instanceId: 'zd_theirtitan', owner: 'player' };
    const veto = modeVeto(state([myRunt], [theirTitan]), wipe, 'ai');
    expect(veto.selfHarm).toBe(false);
    expect(veto.blank).toBe(false);
  });

  it('refuses an EVEN trade — a card spent to break even is a card behind', () => {
    const mine = { ...small, instanceId: 'zd_m', owner: 'ai' };
    expect(modeVeto(state([mine], [small]), wipe, 'ai').selfHarm).toBe(true);
  });
});

describe('0.7.14 — the two landmines printed order currently hides', () => {
  // Both are unreachable today only because an earlier mode sorts first. They
  // are the reason this is a veto and not a ranking — and they are vetoed
  // anyway, so reaching them would still be safe.
  const state = () => ({
    aiBattlefield: [card('Mine', 'Creature — Bear', '', { instanceId: 'zd_mine', owner: 'ai', power: '2', toughness: '2' })],
    playerBattlefield: [card('Theirs', 'Creature — Bear', '', { instanceId: 'zd_theirs', owner: 'player', power: '2', toughness: '2' })],
    aiHand: [], playerHand: [], aiGraveyard: [], playerGraveyard: [],
    aiExile: [], playerExile: [], aiLife: 40, playerLife: 40, stack: [], logHistory: []
  });

  it('refuses a mode whose only effect is to BUFF the opponent', () => {
    // Boros Charm mode 2, "Target creature gains double strike", which the
    // caster's target loop would aim at the player's board.
    const gift = [{ type: 'GRANT_TEMP', cardIds: ['zd_theirs'], flags: ['double strike'], protection: [] }];
    expect(modeVeto(state(), gift, 'ai').selfHarm).toBe(true);
  });

  it('refuses a mode that only damages its own controller', () => {
    // Rakdos Charm mode 2, "Each creature deals 1 damage to its controller",
    // which compiles to a single CHANGE_LIFE against the caster.
    const selfBurn = [{ type: 'CHANGE_LIFE', target: 'ai', amount: -1 }];
    expect(modeVeto(state(), selfBurn, 'ai').selfHarm).toBe(true);
  });

  it('still allows the same grant aimed at its OWN creature', () => {
    const buff = [{ type: 'GRANT_TEMP', cardIds: ['zd_mine'], flags: ['double strike'], protection: [] }];
    const veto = modeVeto(state(), buff, 'ai');
    expect(veto.selfHarm).toBe(false);
    expect(veto.blank).toBe(false);
  });
});

describe('0.7.14 — modeVeto, the unit underneath', () => {
  const state = () => ({
    aiBattlefield: [bear('ai', 1, 3)], playerBattlefield: [bear('player', 1, 3)],
    aiHand: [], playerHand: [], aiGraveyard: [], playerGraveyard: [],
    aiExile: [], playerExile: [], aiLife: 40, playerLife: 40, stack: [], logHistory: []
  });

  it('an empty mutation list is a blank', () => {
    expect(modeVeto(state(), [], 'ai')).toMatchObject({ blank: true, selfHarm: false });
  });

  it('a wipe with nothing to wipe is a blank — which counting mutations cannot see', () => {
    // DESTROY_ALL emits unconditionally, so `muts.length > 0` reads it as busy.
    // Simulating is what tells the difference.
    const empty = { ...state(), aiBattlefield: [], playerBattlefield: [] };
    const wipe = [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' }, exile: false }];
    expect(modeVeto(empty, wipe, 'ai').blank).toBe(true);
  });

  it('sees an IN-PLACE change, which counting alone would miss', () => {
    // Akroma's Will grants its own team keywords: no permanent moves, no life
    // changes, no card is drawn.
    const grant = [{ type: 'GRANT_TEMP', cardIds: ['zd_aib1'], flags: ['flying'], protection: [] }];
    expect(modeVeto(state(), grant, 'ai').blank).toBe(false);
  });

  it('an UNRECOGNISED mutation reads as a blank, because that is what it is', () => {
    // `applyMutations` ignores a type it does not know, so the board genuinely
    // does not move. Calling that "unevaluable, cast anyway" would be the
    // cautious-sounding answer rather than the true one. The distinction was
    // measured after an earlier version of this file asserted the opposite.
    const weird = [{ type: 'SOMETHING_FROM_THE_FUTURE', payload: 1 }];
    expect(() => modeVeto(state(), weird, 'ai')).not.toThrow();
    expect(modeVeto(state(), weird, 'ai')).toMatchObject({ blank: true, selfHarm: false });
  });

  it('an applier that THROWS leaves the mode alone, and it is cast as before', () => {
    // The real "I cannot tell" case: a choice, not a claim about a card, so the
    // safe direction is today's behaviour rather than a refusal.
    const exploding = [{ get type() { throw new Error('boom'); } }];
    expect(modeVeto(state(), exploding, 'ai')).toMatchObject({ blank: false, selfHarm: false });
  });
});

describe('0.7.14 — allowedModes never REORDERS', () => {
  const state = () => ({
    aiBattlefield: [bear('ai', 1, 3)], playerBattlefield: [],
    aiHand: [], playerHand: [], aiGraveyard: [], playerGraveyard: [],
    aiExile: [], playerExile: [], aiLife: 40, playerLife: 40, stack: [], logHistory: []
  });

  it('keeps printed order among the modes it allows', () => {
    const grant = (flag) => [{ type: 'GRANT_TEMP', cardIds: ['zd_aib1'], flags: [flag], protection: [] }];
    expect(allowedModes(state(), [
      { index: 0, mutations: grant('flying') },
      { index: 1, mutations: grant('lifelink') }
    ], 'ai').map(r => r.index)).toEqual([0, 1]);
  });

  it('a LATER mode is only reached because the earlier one was refused', () => {
    const allowed = allowedModes(state(), [
      { index: 0, mutations: [] },
      { index: 1, mutations: [{ type: 'GRANT_TEMP', cardIds: ['zd_aib1'], flags: ['flying'], protection: [] }] }
    ], 'ai');
    expect(allowed.map(r => r.index)).toEqual([1]);
  });

  it('says WHY a mode was refused, so the reason is inspectable', () => {
    const state2 = state();
    const blank = allowedModes(state2, [{ index: 0, mutations: [] }], 'ai');
    expect(blank).toEqual([]);
    expect(modeVeto(state2, [], 'ai').reason).toMatch(/emits nothing/);
  });
});
