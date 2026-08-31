// 0.6.8 N2 — "add one mana of any color" on a TRIGGER (Lotus Cobra's landfall).
//
// Reported from a real game: the AI plays its land, and the Cobra's mana never
// appears. The player's guess was that the harness forced a land-first ordering.
// It does not — there is no ordering rule in the prompt and no sorting in the
// executor. Playing the land first is the CORRECT play with a Cobra, and the
// mana was missing whichever order it was played in.
//
// The cause: the colour is a CHOICE, and `toMutations`' mana arm refuses every
// choice-shaped production outright —
//     if (!e.produces || e.variable || e.choice || e.anyColor) break;
// — because guessing a colour is the confident-wrong-answer failure this
// codebase names one function away. That refusal is right and stays. What was
// missing is anybody to ASK.
//
// The ACTIVATED half always had an asker: the click flow prompts before charging
// the cost. A trigger has no click, so the decision has to ride GAME state
// through the chooseOne channel — a decision the step funnel cannot see is a
// decision the game walks over, learned three times now.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleAnyColorMana, preferredManaColor, decisionServedTrigger } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const COBRA = 'Landfall — Whenever a land you control enters, add one mana of any color.';
const HARBINGER = '{T}: Add one mana of any color.';
const SIGNET = '{T}: Add one mana of any color in your commander\'s color identity.';

const cobra = (owner) => ({
  instanceId: 'n2_cobra', owner, name: 'Lotus Cobra',
  typeLine: 'Creature — Snake', rulesText: COBRA, manaCost: '{1}{G}', cmc: 2, counters: 0
});

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  ...over
});

const item = (controller) => ({
  instanceId: 'n2_t',
  card: {
    name: 'Lotus Cobra Landfall Trigger', typeLine: 'Triggered Ability',
    rulesText: COBRA, instanceId: 'n2_tc', isTrigger: true,
    originalCard: cobra(controller)
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: { eventType: 'landfall', subjectName: null, payload: null, subject: null }
});

describe('N2 — the shape, narrowed', () => {
  it('claims a triggered any-colour mana', () => {
    const [ability] = compileAbilities(cobra('ai'));
    expect(soleAnyColorMana(ability)).toEqual({ amount: 1 });
    expect(decisionServedTrigger(ability)).toBe(true);
  });

  it('does NOT claim a fixed-symbol production', () => {
    // `mana` is a multi-member kind. Claiming it outright would have this rung
    // swallow abilities it cannot serve — the lesson E12b and G1 each paid for.
    expect(soleAnyColorMana({ effects: [{ kind: 'mana', produces: '{G}' }] })).toBeNull();
  });

  it('does NOT claim a variable production', () => {
    expect(soleAnyColorMana({ effects: [{ kind: 'mana', variable: 'your devotion' }] })).toBeNull();
  });

  it('does not claim an ability with a sibling effect', () => {
    expect(soleAnyColorMana({ effects: [{ kind: 'mana', anyColor: 1 }, { kind: 'draw', amount: 1 }] })).toBeNull();
  });
});

describe('N2 — the ACTIVATED half is untouched', () => {
  // Eleven of the fourteen any-colour cards in the corpus are activated and
  // already worked through the click flow's prompt. This rung must not start
  // claiming them: they are not triggers, and a trigger rung claiming an
  // activated ability would be the over-claim direction.
  it('an activated any-colour mana ability is not decision-served as a trigger', () => {
    const harbinger = {
      instanceId: 'n2_h', owner: 'player', name: 'Elvish Harbinger',
      typeLine: 'Creature — Elf Druid', rulesText: HARBINGER, manaCost: '{2}{G}', cmc: 3, counters: 0
    };
    compileAbilities(harbinger).forEach(a => expect(decisionServedTrigger(a)).toBe(false));
  });

  it('and neither is a commander-identity one', () => {
    const signet = {
      instanceId: 'n2_s', owner: 'player', name: 'Arcane Signet',
      typeLine: 'Artifact', rulesText: SIGNET, manaCost: '{2}', cmc: 2, counters: 0
    };
    compileAbilities(signet).forEach(a => expect(decisionServedTrigger(a)).toBe(false));
  });
});

describe('N2 — the colour policy', () => {
  it('takes the colour that side\'s own cards want most', () => {
    const s = state({ aiHand: [{ manaCost: '{G}{G}' }, { manaCost: '{G}' }, { manaCost: '{U}' }] });
    expect(preferredManaColor(s, 'ai')).toBe('G');
  });

  it('falls back to green on a colourless board rather than guessing wildly', () => {
    expect(preferredManaColor(state(), 'ai')).toBe('G');
  });

  it('reads the asking side only', () => {
    const s = state({ aiHand: [{ manaCost: '{R}{R}' }], playerHand: [{ manaCost: '{W}{W}{W}' }] });
    expect(preferredManaColor(s, 'ai')).toBe('R');
  });
});

describe('N2 — the rung', () => {
  it('the AI adds mana by policy, with no modal', () => {
    const it0 = item('ai');
    const res = resolveScriptedItem(
      { ...state({ aiBattlefield: [cobra('ai')], aiHand: [{ manaCost: '{G}{G}' }] }), stack: [it0] }, it0, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeFalsy();
    expect(res.state.aiManaPool.G).toBe(1);
  });

  it('the player is ASKED, and gets all five colours', () => {
    const it0 = item('player');
    const res = resolveScriptedItem(
      { ...state({ playerBattlefield: [cobra('player')] }), stack: [it0] }, it0, {});
    expect(res.requests?.[0]?.type).toBe('chooseOne');
    expect(res.requests[0].labels).toEqual([
      'Add 1×{W} (White)', 'Add 1×{U} (Blue)', 'Add 1×{B} (Black)',
      'Add 1×{R} (Red)', 'Add 1×{G} (Green)'
    ]);
  });

  it('each option adds exactly that colour', () => {
    const it0 = item('player');
    const res = resolveScriptedItem(
      { ...state({ playerBattlefield: [cobra('player')] }), stack: [it0] }, it0, {});
    expect(res.requests[0].optionMutations[3])
      .toEqual([{ type: 'ADD_MANA', controller: 'player', mana: { R: 1 } }]);
  });
});
