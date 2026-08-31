// 0.7.15 ZL — the AI aimed every targeted mode at the OPPONENT's board without
// asking whether the mode was removal or a gift.
//
// `dummyAi` built one array from `playerBattlefield`, called it `threats`, and
// pointed every spec-legal mode at it — before anything had looked at what the
// mode DOES. The measured landmine is Boros Charm mode 2, "Target creature
// gains double strike until end of turn": spec-legal on the player's creature,
// and casting it there hands them the game's best combat trick. Printed order
// was the only thing keeping it out of reach, which is not a guard — it is a
// coincidence that a later release reorders.
//
// TWO THINGS THIS MILESTONE IS HONEST ABOUT.
//
// FIRST, the polarity guard changes the chosen mode of ZERO cards in the
// 760-card cache today. Six cards compile to a sole modal clause; eight of
// their modes carry a spec, seven are `destroy` (which aims where it always
// did) and the eighth is Boros Charm mode 2 — unreachable because mode 0 is a
// fine play that is never vetoed. It is a latent guard, and the roadmap said so:
// closing it is the precondition for RANKING modes, which is what mass bounce
// is blocked behind. Arming the landmine and then ranking is the order that
// ships a self-harming wipe.
//
// SECOND, the measurable half of this change is `canTarget`, which the loop
// never called while `aiValidation` enforces it — so the two disagreed and the
// validator dropped the whole cast. The BEHAVIOUR sweep (real chooser, five
// fixture boards, every cached card, 3819 decision rows) found 22 changes and
// every one is that: the AI stops aiming at a hexproof permanent and aims at a
// legal one sitting next to it. Eighteen instant-speed removal spells, plus
// Casualties of War and Rip Apart. Zero cards newly hold.
//
// A COMPILE SWEEP CANNOT SEE A CHOICE, which is why that sweep is the gate here
// and not the routing one.
//
// Every oracle string below is verbatim Scryfall.

import { describe, it, expect } from 'vitest';
import { POLARITY, atomPolarity, aimedPolarity, aimOrder, aimFieldKeys } from '../polarity';
import { compileAbilities, soleModalClause, modalTargetSpecs } from '../abilities';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';

const BOROS_CHARM = 'Choose one —\n• Boros Charm deals 4 damage to target player or planeswalker.\n• Permanents you control gain indestructible until end of turn.\n• Target creature gains double strike until end of turn.';

describe('ZL — the polarity table, one arm per measured shape', () => {
  it('calls removal HARM', () => {
    ['destroy', 'exileTarget', 'bounce', 'gainControl', 'wipe']
      .forEach(kind => expect({ kind, p: atomPolarity({ kind }) }).toEqual({ kind, p: POLARITY.HARM }));
  });

  it('reads the untap FLAG, not the atom kind', () => {
    // Thousand-Year Elixir prints "{1}, {T}: Untap target creature", and the
    // compiler writes it as `tapTarget` with `untap: true` — the same kind as
    // Dispatch's tap. Classifying by kind alone calls a pure gift removal and
    // aims it at the opponent forever.
    expect(atomPolarity({ kind: 'tapTarget', untap: false })).toBe(POLARITY.HARM);
    expect(atomPolarity({ kind: 'tapTarget', untap: true })).toBe(POLARITY.GIFT);
  });

  it('reads the SIGN on a pump, not the name', () => {
    // Chittering Witch (-2/-2) and Pia Nalaar (+1/+0) share this kind.
    expect(atomPolarity({ kind: 'pump', power: -2, toughness: -2 })).toBe(POLARITY.HARM);
    expect(atomPolarity({ kind: 'pump', power: -3, toughness: -3 })).toBe(POLARITY.HARM);
    expect(atomPolarity({ kind: 'pump', power: 1, toughness: 0 })).toBe(POLARITY.GIFT);
  });

  it('only +1/+1 counters are a gift — the rest are UNKNOWN, not assumed', () => {
    expect(atomPolarity({ kind: 'counter', counterType: '+1/+1' })).toBe(POLARITY.GIFT);
    // Sludge Monster's slime counter is a DEBUFF (a non-Horror becomes a 2/2
    // with no abilities). Calling it a gift would aim it at the AI's own board.
    expect(atomPolarity({ kind: 'counter', counterType: 'slime' })).toBe(POLARITY.UNKNOWN);
    ['charge', 'gold', 'influence', 'quest', 'storage'].forEach(counterType =>
      expect({ counterType, p: atomPolarity({ kind: 'counter', counterType }) })
        .toEqual({ counterType, p: POLARITY.UNKNOWN }));
  });

  it('a keyword grant is a gift, and an unmodelled shape is UNKNOWN', () => {
    expect(atomPolarity({ kind: 'targetGrant', keywords: ['double strike'] })).toBe(POLARITY.GIFT);
    expect(atomPolarity({ kind: 'targetGrant', keywords: ['unblockable'] })).toBe(POLARITY.GIFT);
    // Rite of Replication's copy belongs to the CASTER, so the biggest creature
    // anywhere is the right aim and opponent-first is already correct.
    expect(atomPolarity({ kind: 'tokenCopyOfTarget' })).toBe(POLARITY.UNKNOWN);
    expect(atomPolarity({ kind: 'somethingAddedLater' })).toBe(POLARITY.UNKNOWN);
  });
});

describe('ZL — folding a mode\'s atoms', () => {
  it('ignores atoms that aim at nothing', () => {
    expect(aimedPolarity([{ kind: 'draw', amount: 1 }, { kind: 'destroy', target: 'creature' }]))
      .toBe(POLARITY.HARM);
  });

  it('a mode that both helps and hurts its target has no right side', () => {
    expect(aimedPolarity([
      { kind: 'destroy', target: 'creature' },
      { kind: 'counter', counterType: '+1/+1', target: 'creature' }
    ])).toBe(POLARITY.UNKNOWN);
  });

  it('no aimed atom at all is UNKNOWN', () => {
    expect(aimedPolarity([])).toBe(POLARITY.UNKNOWN);
    expect(aimedPolarity([{ kind: 'draw', amount: 2 }])).toBe(POLARITY.UNKNOWN);
  });
});

describe('ZL — aimOrder ORDERS, it never restricts', () => {
  // The load-bearing invariant. `legalTargetsForSpec` is the LEGALITY answer
  // and is shared with the human's click-to-target UI, where making your
  // opponent's creature unblockable is a legal (if odd) play the p4 suite
  // already pins. And for the AI, letting a gift fall through to the opponent
  // is what lets `modeVeto` refuse it with a stated reason — "only improves the
  // opponent" — rather than the candidate silently disappearing.
  const SHAPES = [
    [{ kind: 'destroy', target: 'creature' }],
    [{ kind: 'targetGrant', keywords: ['double strike'], target: 'creature' }],
    [{ kind: 'counter', counterType: 'slime', target: 'creature' }],
    [],
  ];

  it('always returns BOTH sides when the card prints no restriction', () => {
    SHAPES.forEach(effects => {
      expect(aimOrder(null, effects, 'ai').slice().sort()).toEqual(['ai', 'player']);
      expect(aimOrder({ opponentOnly: false, ownSideOnly: false }, effects, 'player').slice().sort())
        .toEqual(['ai', 'player']);
    });
  });

  it('puts the AI\'s own board first for a GIFT and the opponent\'s first for HARM', () => {
    expect(aimOrder(null, [{ kind: 'targetGrant', keywords: ['double strike'], target: 'creature' }], 'ai'))
      .toEqual(['ai', 'player']);
    expect(aimOrder(null, [{ kind: 'destroy', target: 'creature' }], 'ai'))
      .toEqual(['player', 'ai']);
  });

  it('UNKNOWN keeps the order it always had — "cast it as before"', () => {
    expect(aimOrder(null, [{ kind: 'counter', counterType: 'slime', target: 'creature' }], 'ai'))
      .toEqual(['player', 'ai']);
  });

  it('a PRINTED restriction outranks the preference — it is a rule, this is a taste', () => {
    const gift = [{ kind: 'targetGrant', keywords: ['double strike'], target: 'creature' }];
    expect(aimOrder({ opponentOnly: true }, gift, 'ai')).toEqual(['player']);
    const harm = [{ kind: 'destroy', target: 'creature' }];
    expect(aimOrder({ ownSideOnly: true }, harm, 'ai')).toEqual(['ai']);
  });

  it('answers in battlefield keys too, in the same order', () => {
    expect(aimFieldKeys(null, [{ kind: 'destroy', target: 'creature' }], 'ai'))
      .toEqual(['playerBattlefield', 'aiBattlefield']);
  });
});

describe('ZL — the landmine itself', () => {
  const charm = {
    instanceId: 'zl_bc', owner: 'ai', name: 'Boros Charm', typeLine: 'Instant',
    rulesText: BOROS_CHARM, cmc: 2, manaCost: '{R}{W}', counters: 0, tapped: false
  };

  it('Boros Charm mode 2 now aims at the AI\'s OWN board first', () => {
    const modal = soleModalClause(charm);
    const specs = modalTargetSpecs(charm) || [];
    // Mode 2 is the only one carrying a spec, and it prints no restriction —
    // so nothing in the spec could ever have saved it. Only the effect KIND can.
    expect(specs[2]).toBeTruthy();
    expect(specs[2].opponentOnly).toBeFalsy();
    expect(specs[2].ownSideOnly).toBeFalsy();
    expect(aimFieldKeys(specs[2], modal.modes[2].effects, 'ai'))
      .toEqual(['aiBattlefield', 'playerBattlefield']);
  });

  it('…and the opponent stays REACHABLE, so the veto can still speak', () => {
    const modal = soleModalClause(charm);
    const specs = modalTargetSpecs(charm) || [];
    expect(aimFieldKeys(specs[2], modal.modes[2].effects, 'ai')).toContain('playerBattlefield');
  });

  it('its removal mode is unmoved — this changes nothing it was doing right', () => {
    const ripApart = {
      instanceId: 'zl_ra', owner: 'ai', name: 'Rip Apart', typeLine: 'Sorcery',
      rulesText: 'Choose one —\n• Rip Apart deals 3 damage to target creature or planeswalker.\n• Destroy target artifact or enchantment.',
      cmc: 2, manaCost: '{R}{W}', counters: 0, tapped: false
    };
    const modal = soleModalClause(ripApart);
    const specs = modalTargetSpecs(ripApart) || [];
    const destroyMode = specs.findIndex(s => s);
    expect(aimFieldKeys(specs[destroyMode], modal.modes[destroyMode].effects, 'ai')[0])
      .toBe('playerBattlefield');
  });

  it('compiles the grant as a real aimed atom, not prose', () => {
    // The whole argument for an IR classifier over another closed prose list
    // (`DETRIMENTAL_AURA`) rests on the IR already saying this.
    const modal = soleModalClause(charm);
    const aimed = modal.modes[2].effects.filter(e => e.target);
    expect(aimed).toHaveLength(1);
    expect(aimed[0].kind).toBe('targetGrant');
    expect(compileAbilities(charm).length).toBeGreaterThan(0);
  });
});

describe('ZL — the measurable half: the AI stops aiming at what it cannot target', () => {
  // The loop never called `canTarget` while `aiValidation` enforces it, so the
  // two disagreed: the AI emitted a cast at a hexproof permanent, the validator
  // returned `{ok:false}`, and the turn was spent doing nothing with a legal
  // target sitting next to it. Driven here rather than reasoned about — the
  // real chooser, on a real board.
  const board = () => {
    const land = (i, side) => ({
      instanceId: `${side}_L${i}`, owner: side, name: 'Wastes', typeLine: 'Basic Land',
      rulesText: '{T}: Add {C}.', tapped: false, counters: 0, summoningSickness: false
    });
    const perm = (id, side, name, typeLine, rulesText, over = {}) => ({
      instanceId: id, owner: side, name, typeLine, rulesText,
      tapped: false, counters: 0, summoningSickness: false, ...over
    });
    return {
      playerBattlefield: [
        ...[1, 2, 3, 4].map(i => land(i, 'player')),
        perm('pl_hex', 'player', 'Hexy Rock', 'Artifact', 'Hexproof'),
        perm('pl_plain', 'player', 'Plain Rock', 'Artifact', '')
      ],
      aiBattlefield: [
        ...[1, 2, 3, 4].map(i => land(i, 'ai')),
        perm('ai_mine', 'ai', 'AI Knight', 'Creature — Knight', '', { power: '3', toughness: '3' })
      ],
      playerHand: [],
      aiHand: [{
        instanceId: 'zl_hand', owner: 'ai', name: 'Rip Apart', typeLine: 'Sorcery',
        rulesText: 'Choose one —\n• Rip Apart deals 3 damage to target creature or planeswalker.\n• Destroy target artifact or enchantment.',
        cmc: 2, manaCost: '{R}{W}', counters: 0, tapped: false
      }],
      playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
      playerExile: [], aiExile: [], playerLife: 40, aiLife: 40,
      stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
      turnNumber: 6, hasPlayedLandThisTurn: true,
      playerManaPool: { W: 10, U: 10, B: 10, R: 10, G: 10, C: 10 },
      aiManaPool: { W: 10, U: 10, B: 10, R: 10, G: 10, C: 10 },
      spellsCastThisTurn: { player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } }
    };
  };

  it('aims Rip Apart\'s destroy at the PLAIN artifact, not the hexproof one', () => {
    const cast = (generateDummyActions(board()).actions || [])
      .find(a => a.type === 'CAST_SPELL' && a.cardId === 'zl_hand');
    expect(cast).toBeTruthy();
    expect(cast.targetCardIds).toEqual(['pl_plain']);
  });

  it('and the validator now AGREES with it — that is the whole point', () => {
    const state = board();
    const cast = (generateDummyActions(state).actions || [])
      .find(a => a.type === 'CAST_SPELL' && a.cardId === 'zl_hand');
    expect(validateAiAction(state, cast).ok).toBe(true);
  });

  it('the instant-speed responder takes the attacker it may lawfully aim at', () => {
    const st = board();
    st.currentPhase = 'declareBlockers';
    st.playerBattlefield = [
      ...st.playerBattlefield.filter(c => c.typeLine === 'Basic Land'),
      { instanceId: 'pl_hexa', owner: 'player', name: 'Hexy Attacker', typeLine: 'Creature — Bear',
        rulesText: 'Hexproof', power: '6', toughness: '6', attacking: true, tapped: false, counters: 0 },
      { instanceId: 'pl_plaina', owner: 'player', name: 'Plain Attacker', typeLine: 'Creature — Bear',
        rulesText: '', power: '3', toughness: '3', attacking: true, tapped: false, counters: 0 }
    ];
    st.aiHand = [{
      instanceId: 'zl_stp', owner: 'ai', name: 'Swords to Plowshares', typeLine: 'Instant',
      rulesText: 'Exile target creature. Its controller gains life equal to its power.',
      cmc: 1, manaCost: '{W}', counters: 0, tapped: false
    }];
    const res = generateDummyResponse(st);
    const cast = (res.actions || []).find(a => a.type === 'CAST_SPELL');
    // The BIGGER attacker is hexproof, so the policy "biggest attacker" has to
    // mean "biggest it may lawfully aim at".
    expect(cast.targetCardId).toBe('pl_plaina');
    expect(validateAiAction(st, cast).ok).toBe(true);
  });
});
