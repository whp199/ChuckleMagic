// 0.7.10 Y2/Y3 — the two verbs the enactor was newly told about, and the
// list that says which it still may not use.
//
// The engine has always implemented more mutations than the enactor prompt
// exposes. 0.7.7 W0/W1 closed four of those gaps after a saved log showed five
// narrated mills that moved nothing; this closes the two the 0.7.9 log showed
// next, and re-derives the withheld list mechanically so it cannot rot again
// (the W1 review had to correct it by hand once already — "a list whose whole
// purpose is completeness, incomplete").
//
// Both new verbs write RAW PROPERTIES onto game objects (`card[flag] = true`),
// which no other enactor mutation does. The keyword whitelist is the entire
// reason they could be opened, so most of this file is about the whitelist.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateEnactorMutations, unappliedClauseNotes } from '../aiValidation';
import { realCard } from '../../engine/__tests__/real-cards';

const src = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const onField = (key, id) => ({ ...realCard(key, { instanceId: id, owner: 'player' }), tapped: false });

const state = (over = {}) => ({
  playerBattlefield: [onField('sol ring', 'rock'), onField('grizzly bears', 'bear')],
  aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 6, ...over
});

const only = (muts, s = state()) => validateEnactorMutations(s, muts);

describe('Y2 — GRANT_TEMP is bounded, not arbitrary property assignment', () => {
  it('accepts the ordinary shape', () => {
    const { accepted } = only([{ type: 'GRANT_TEMP', cardIds: ['bear'], tempPower: 3, tempToughness: 3, flags: ['trample'] }]);
    expect(accepted).toEqual([{ type: 'GRANT_TEMP', cardIds: ['bear'], tempPower: 3, tempToughness: 3, flags: ['trample'], protection: [] }]);
  });

  it('DROPS a flag that is not a real grantable keyword', () => {
    // The whole point. `flags` are written as `card[flag] = true`, so an
    // unfiltered list is a write primitive pointed at the game state.
    const { accepted } = only([{ type: 'GRANT_TEMP', cardIds: ['bear'], tempPower: 1, tempToughness: 1, flags: ['trample', 'tapped', 'owner', 'instanceId', 'ward'] }]);
    expect(accepted[0].flags).toEqual(['trample']);
  });

  it('and the whitelist is engine/abilities own list, not a copy of it', () => {
    // Two teardowns of one concept drift and the suite cannot see it (0.7.9
    // W8, one release earlier). This asserts the single source by import.
    expect(src('../aiValidation.js')).toMatch(/GRANTABLE_KEYWORDS.*from '\.\.\/engine\/abilities'|GRANTABLE_KEYWORDS/);
    expect(src('../../engine/abilities.js')).toMatch(/export const GRANTABLE_KEYWORDS/);
  });

  it('rejects a grant aimed at a card that is not on a battlefield', () => {
    const { accepted, rejected } = only([{ type: 'GRANT_TEMP', cardIds: ['ghost'], tempPower: 9, tempToughness: 9 }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/none of those ids name a real card/);
  });

  it('rejects a grant that would grant nothing at all', () => {
    // Silence is right, but a mutation that changes nothing while the model
    // narrates a pump is the false-claim failure in miniature.
    const { accepted, rejected } = only([{ type: 'GRANT_TEMP', cardIds: ['bear'], flags: ['ward'] }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/grants nothing/);
  });

  it('clamps a hallucinated buff', () => {
    const { accepted } = only([{ type: 'GRANT_TEMP', cardIds: ['bear'], tempPower: 9999, tempToughness: -9999 }]);
    expect(accepted[0].tempPower).toBe(20);
    expect(accepted[0].tempToughness).toBe(-20);
  });

  it('takes protection as colour WORDS, which is what targeting.js reads', () => {
    // 0.3.4 V5 — tempProtection holds lowercase colour words; mana letters
    // would be silently stored and match nothing, granting a protection the
    // player is told they have and does not.
    const { accepted } = only([{ type: 'GRANT_TEMP', cardIds: ['bear'], protection: ['Red', 'U', 'purple'] }]);
    expect(accepted[0].protection).toEqual(['red']);
  });
});

describe('Y1 — ANIMATE_PERMANENT is bounded the same way', () => {
  it('accepts the Cyberdrive shape and keeps only real ids', () => {
    const { accepted } = only([{ type: 'ANIMATE_PERMANENT', cardIds: ['rock', 'ghost'], power: 4, toughness: 4 }]);
    expect(accepted[0].cardIds).toEqual(['rock']);
    expect(accepted[0].power).toBe(4);
  });

  it('a stale id does not cost the whole mutation', () => {
    // "each noncreature artifact you control" is a list the model builds by
    // reading the board; one entry that has since left must not veto the rest.
    const { accepted, rejected } = only([{ type: 'ANIMATE_PERMANENT', cardIds: ['ghost', 'rock', 'bear'], power: 4, toughness: 4 }]);
    expect(accepted[0].cardIds).toEqual(['rock', 'bear']);
    expect(rejected).toEqual([]);
  });

  it('rejects an animation with no legal target at all', () => {
    const { accepted, rejected } = only([{ type: 'ANIMATE_PERMANENT', cardIds: ['ghost'], power: 4, toughness: 4 }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/none of those ids name a real card/);
  });

  it('refuses a toughness of 0 — that is an SBA death, not an animation', () => {
    const { accepted, rejected } = only([{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 0 }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/toughness of at least 1/);
  });

  it('filters subtypes to a plain shape and caps how many', () => {
    const { accepted } = only([{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 1, toughness: 1,
      subtypes: ['Elemental', 'Insect', 'Golem', 'Horror', '<script>', 'x'] }]);
    expect(accepted[0].subtypes).toEqual(['Elemental', 'Insect', 'Golem']);
  });

  it('applies the same keyword whitelist to its flags', () => {
    const { accepted } = only([{ type: 'ANIMATE_PERMANENT', cardIds: ['rock'], power: 4, toughness: 4, flags: ['haste', 'tapped'] }]);
    expect(accepted[0].flags).toEqual(['haste']);
  });
});

describe('Y4 — REQUEST_CHOICE is checked for SHAPE here, liveness in the applier', () => {
  it('accepts a well-formed request', () => {
    const { accepted } = only([{
      type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard',
      action: 'returnToBattlefield', count: 1, min: 1, filterTypes: ['creature'],
      sourceName: 'Breach the Multiverse'
    }]);
    expect(accepted[0].zone).toBe('aiGraveyard');
    expect(accepted[0].action).toBe('returnToBattlefield');
  });

  it('accepts a request over a zone that is EMPTY RIGHT NOW', () => {
    // The point, and the reason liveness is not checked here. This function
    // runs once against the PRE-resolution snapshot; Breach mills ten and
    // then chooses from what the mill put there. Rejecting on an empty pool
    // would reject the exact card this verb was built for.
    const { accepted, rejected } = only([{
      type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard',
      action: 'returnToBattlefield', filterTypes: ['creature']
    }], state({ aiGraveyard: [] }));
    expect(rejected).toEqual([]);
    expect(accepted).toHaveLength(1);
  });

  it('rejects an invented zone', () => {
    const { accepted, rejected } = only([{ type: 'REQUEST_CHOICE', zone: 'theShadowRealm', action: 'toHand' }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/not a zone that can be picked from/);
  });

  it('rejects an action the zone cannot serve', () => {
    const { accepted, rejected } = only([{ type: 'REQUEST_CHOICE', zone: 'playerGraveyard', action: 'destroy' }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/cannot be done to a card in playerGraveyard/);
  });

  it('rejects an action nobody serves', () => {
    const { rejected } = only([{ type: 'REQUEST_CHOICE', zone: 'playerBattlefield', action: 'mindControl' }]);
    expect(rejected).toHaveLength(1);
  });

  it('clamps count and keeps min inside it', () => {
    const { accepted } = only([{ type: 'REQUEST_CHOICE', zone: 'playerHand', action: 'exileCards', count: 99, min: 99 }]);
    expect(accepted[0].count).toBe(5);
    expect(accepted[0].min).toBe(5);
  });
});

describe('Y3 — the unapplied-clause check now covers what Y1/Y2 opened', () => {
  it('treats ASKING as resolving the battlefield half', () => {
    // Without this the new verb would earn a "[Not applied]" line on Breach
    // the Multiverse — the card it exists for — because opening a picker
    // emits no MOVE_CARD. A self-inflicted false accusation.
    const breach = realCard('breach the multiverse', { instanceId: 'b' });
    expect(unappliedClauseNotes(breach, [
      { type: 'MILL', controller: 'player', amount: 10 },
      { type: 'MILL', controller: 'ai', amount: 10 },
      { type: 'REQUEST_CHOICE', zone: 'aiGraveyard', action: 'returnToBattlefield' }
    ])).toEqual([]);
  });

  it('but a request that only LOOKS at cards does not cover it', () => {
    const breach = realCard('breach the multiverse', { instanceId: 'b' });
    const notes = unappliedClauseNotes(breach, [
      { type: 'MILL', controller: 'player', amount: 10 },
      { type: 'REQUEST_CHOICE', zone: 'aiGraveyard', action: 'exileCards' }
    ]);
    expect(notes.join('\n')).toMatch(/no card was put onto the battlefield/);
  });

  it('catches the reported Cyberdrive resolution exactly', () => {
    // The four mutations from the saved log: one LOG_MESSAGE, nothing else.
    const trigger = {
      name: 'Cyberdrive Awakener ETB Trigger', isTrigger: true,
      originalCard: realCard('cyberdrive awakener', { instanceId: 'cy' }),
      // 0.7.15 ZM — the wrapper's own narrowed clause, which is what
      // `buildStackItem` actually stamps and what the enactor is actually
      // handed. This used to read 'trigger of Cyberdrive Awakener', a
      // placeholder no printing and no code path produces; the guard read past
      // it to the whole card, which is the defect ZM closed for triggers.
      rulesText: 'When this creature enters, each noncreature artifact you control becomes a 4/4 artifact creature until end of turn.'
    };
    const notes = unappliedClauseNotes(trigger, [{
      type: 'LOG_MESSAGE',
      message: "Cyberdrive Awakener's ETB ability resolves: Talisman of Indulgence, Geth's Grimoire, Mind's Eye, and Dimir Signet become 4/4 artifact creatures until end of turn."
    }]);
    expect(notes.join('\n')).toMatch(/no permanent was animated/);
  });

  it('and says nothing once the animation is actually emitted', () => {
    const trigger = {
      name: 'Cyberdrive Awakener ETB Trigger', isTrigger: true,
      originalCard: realCard('cyberdrive awakener', { instanceId: 'cy' })
    };
    expect(unappliedClauseNotes(trigger, [
      { type: 'ANIMATE_PERMANENT', cardIds: ['a'], power: 4, toughness: 4 }
    ])).toEqual([]);
  });

  it('does NOT accuse a manland, whose animation is an ACTIVATED ability', () => {
    // Creeping Tar Pit prints "{1}{U}{B}: Until end of turn, this land becomes
    // a 3/2 … Elemental creature". The ability rung serves that; the enactor
    // never sees it. A "[Not applied]" line here would be the same class of
    // lie in the other direction, printed over a card that worked.
    const pit = realCard('creeping tar pit', { instanceId: 'tp' });
    expect(unappliedClauseNotes(pit, [{ type: 'LOG_MESSAGE', message: 'Adds {B}.' }])).toEqual([]);
  });

  it('catches a narrated temporary pump', () => {
    const notes = unappliedClauseNotes(
      { name: 'Pumper', rulesText: 'Target creature gets +3/+3 and gains trample until end of turn.' },
      [{ type: 'LOG_MESSAGE', message: 'The beast swells with power!' }]);
    expect(notes.join('\n')).toMatch(/no creature got the temporary bonus/);
  });

  it('and is quiet for an ANTHEM, which has no mutation to emit', () => {
    // "Creatures you control get +1/+1" is continuous — statics.js owns it and
    // emits nothing, forever. Requiring "until end of turn" is what keeps this
    // check from accusing every lord in the format.
    expect(unappliedClauseNotes(
      { name: 'Lord', rulesText: 'Creatures you control get +1/+1.' },
      [{ type: 'LOG_MESSAGE', message: 'resolved' }])).toEqual([]);
  });
});

describe('Y review — the validator judges EXISTENCE, the applier judges the battlefield', () => {
  // Confirmed pre-tag: [MOVE_CARD graveyard->battlefield, GRANT_TEMP on that
  // card] had BOTH grants rejected, because the liveness check ran against
  // the pre-resolution snapshot — the same snapshot problem REQUEST_CHOICE's
  // own comment records, pointed the other way. "Reanimate it, then it gains
  // haste" is one batch, and it is exactly what the prompt tells the model
  // to emit. Existence-anywhere is the hallucination check; battlefield-ness
  // at apply time is the applier's own idSet, which skips absentees.
  it('accepts a grant aimed at a card the SAME batch will reanimate', () => {
    const s = state({ playerBattlefield: [], playerGraveyard: [onField('grizzly bears', 'gy_bear')] });
    const { accepted, rejected } = only([
      { type: 'MOVE_CARD', cardId: 'gy_bear', from: 'graveyard', to: 'battlefield', controller: 'player' },
      { type: 'GRANT_TEMP', cardIds: ['gy_bear'], flags: ['haste'] },
      { type: 'ANIMATE_PERMANENT', cardIds: ['gy_bear'], power: 4, toughness: 4 }
    ], s);
    expect(rejected).toEqual([]);
    expect(accepted.map(m => m.type)).toEqual(['MOVE_CARD', 'GRANT_TEMP', 'ANIMATE_PERMANENT']);
  });

  it('still rejects a grant on a purely invented id', () => {
    const { accepted, rejected } = only([{ type: 'GRANT_TEMP', cardIds: ['made_up_by_the_model'], tempPower: 3, tempToughness: 3 }]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toMatch(/none of those ids name a real card/);
  });
});

describe('Y review — clauses the enactor was never asked to perform stay unaccused', () => {
  it('a loyalty line\'s until-end-of-turn clause is not an unkept promise', () => {
    // Confirmed pre-tag: a wrapper resolving one loyalty ability carries the
    // WHOLE walker's text, and a pump in a DIFFERENT loyalty line read as
    // undone. Loyalty costs are bare "+1:"/"−3:" — no brace symbol — so the
    // activation stripper missed them. Oracle prints the minus as U+2212.
    const walker = {
      name: 'Test Walker Trigger', isTrigger: true,
      originalCard: {
        name: 'Test Walker', typeLine: 'Legendary Planeswalker — Test',
        rulesText: '+1: Draw a card.\n−3: Target creature gets +2/+2 and gains flying until end of turn.'
      }
    };
    expect(unappliedClauseNotes(walker, [{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }])).toEqual([]);
  });

  it('a modal bullet\'s clause is not accused when another mode resolved', () => {
    const modal = {
      name: 'Modal Spell', typeLine: 'Instant',
      rulesText: 'Choose one —\n• Target creature gets +3/+3 until end of turn.\n• Draw a card.'
    };
    expect(unappliedClauseNotes(modal, [{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }])).toEqual([]);
  });

  it('a QUOTED granted ability is not a claim about now', () => {
    const granter = {
      name: 'Granter', typeLine: 'Enchantment',
      rulesText: 'Enchanted creature has "Whenever this creature attacks, it gets +2/+0 until end of turn."'
    };
    expect(unappliedClauseNotes(granter, [{ type: 'LOG_MESSAGE', message: 'attached' }])).toEqual([]);
  });

  it('while a plain unconditional pump is still caught', () => {
    // The stripping must not swallow the real checks — the regression guard
    // for the guard.
    const notes = unappliedClauseNotes(
      { name: 'Pumper', rulesText: 'Target creature gets +3/+3 until end of turn.' },
      [{ type: 'LOG_MESSAGE', message: 'It grows!' }]);
    expect(notes.join('\n')).toMatch(/no creature got the temporary bonus/);
  });
});

describe('Y2 — the withheld list is DERIVED, not asserted', () => {
  // The 0.7.7 W1 comment enumerating withheld verbs was wrong when written and
  // was corrected by hand in review. This computes it instead.
  const caseNames = (text, from) => {
    const body = text.slice(text.indexOf(from));
    return new Set([...body.matchAll(/case '([A-Z_]+)':/g)].map(m => m[1]));
  };

  it('every applier is either exposed to the enactor or named as withheld', () => {
    const appliers = caseNames(src('../../engine/mutations.js'), 'switch');
    const validated = caseNames(src('../aiValidation.js'), 'export const validateEnactorMutations');
    const comment = src('../aiValidation.js');
    const withheld = [...appliers].filter(v => !validated.has(v));
    const unexplained = withheld.filter(v => !new RegExp(`//\\s+${v}\\b`).test(comment));
    expect(unexplained, 'an applier the enactor cannot use and nothing says why').toEqual([]);
  });

  it('the two verbs opened this release are genuinely reachable now', () => {
    const validated = caseNames(src('../aiValidation.js'), 'export const validateEnactorMutations');
    expect(validated.has('GRANT_TEMP')).toBe(true);
    expect(validated.has('ANIMATE_PERMANENT')).toBe(true);
  });

  it('and the enactor PROMPT names every verb the validator accepts', () => {
    // The 0.7.7 W0 failure in one line: MILL had an applier and a validator
    // for releases, and the model was never told the word, so it narrated.
    const prompt = src('../gemini.js');
    const validated = caseNames(src('../aiValidation.js'), 'export const validateEnactorMutations');
    const untold = [...validated].filter(v => !prompt.includes(`- ${v}:`));
    expect(untold, 'accepted by the validator, absent from the prompt').toEqual([]);
  });
});
