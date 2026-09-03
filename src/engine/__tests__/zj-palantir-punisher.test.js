// 0.7.15 ZJ — "target opponent may…" is the OPPONENT's decision, and Palantír
// of Orthanc never offered it.
//
// Reported live: "opponent had Palantír of Orthanc and I was not asked if I'd
// like them to mill or draw." The engine already asks correctly for the sibling
// card — Combustible Gearhulk reaches the punisher rung and opens a
// `chooseOne who:'player'` — so nothing new is built here. Palantír simply
// never reached it: all three of its sentences compiled `unparsed`, so
// `decisionServedTrigger` was false and the whole trigger fell to the LLM
// enactor, whose vocabulary has no verb for handing a non-card-pick decision
// to a human. The model therefore resolved the punisher FOR the player.
//
// Four independent parser blockers, each fixed at its own altitude and each
// pinned below:
//
//   B1  the counter template's target capture was greedy `(.+)$`, so it ate
//       "…and scry 2". The 0.6.2 G8 guard then correctly refused the whole
//       sentence — and Palantír is the worked example in G8's own comment.
//       Fixed by stopping the capture at the boundary G8 detects.
//   B2  `parseSentence` had no leading-"Then" strip at the sentence HEAD, though
//       three places downstream strip one. "Then target opponent may have you
//       draw a card" missed a `^`-anchored template by one word.
//   B3  `millSetDamage` was pinned to Gearhulk's literal wording — a printed
//       count and "deals damage". Palantír's is a counter-derived X and life
//       loss. One additive template; the rung has always emitted CHANGE_LIFE
//       for both (the 0.6.0 E7b limitation), so it is one atom kind, not two.
//   B4  `solePunisher` demanded EXACTLY two effects. Its sibling
//       `soleVillainous` has taken readable PRE-ATOMS since 0.6.0 E10a; this
//       never got the treatment. The shared predicate also had to stop reading
//       `e.target` as a flag — the field holds the subject PHRASE and a
//       SELF-reference fills it too, which is verbatim the rule the counter
//       emitter states in its own comment.
//
// The may-gate is NOT implicated and was checked: `soleMayGateShape` rejects
// every RUNG_ONLY_EFFECT_KIND including `punisherDraw`. The choice was never
// misrouted to the controller — it was never offered by anyone.
//
// Corpus sweeps over all 760 cached cards: the counter narrowing moves ONE
// card, the "Then" strip moves TWO (Palantír and Nissa's Pilgrimage's shuffle),
// and the decision-served answer moves ONE.
//
// Every oracle string below is verbatim Scryfall.

import { describe, it, expect } from 'vitest';
import { compileAbilities, solePunisher, decisionServedTrigger } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

const PALANTIR_TEXT = "At the beginning of your end step, put an influence counter on Palantír of Orthanc and scry 2. Then target opponent may have you draw a card. If that player doesn't, you mill X cards, where X is the number of influence counters on Palantír of Orthanc, and that player loses life equal to the total mana value of those cards.";
const GEARHULK_TEXT = 'When this creature enters, target opponent may have you draw three cards. If the player doesn\'t, you mill three cards, then this creature deals damage to that player equal to the total mana value of those cards.';

const palantir = (over = {}) => ({
  instanceId: 'zj_pal', owner: 'ai', name: 'Palantír of Orthanc',
  typeLine: 'Legendary Artifact', rulesText: PALANTIR_TEXT,
  counters: 0, tapped: false, cmc: 3, ...over
});
const libCard = (i, cmc) => ({
  instanceId: `zj_l${i}`, name: `Library ${i}`, typeLine: 'Creature — Bear',
  rulesText: '', cmc, owner: 'ai'
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'ai', ...over
});

const triggerItem = (source, controller) => ({
  instanceId: 'zj_item', controller, isTrigger: true, countered: false, targetCardId: null,
  card: {
    name: `${source.name} End Step Trigger`, typeLine: 'Triggered Ability',
    rulesText: source.rulesText, instanceId: `${source.instanceId}_endstep_trigger`,
    isTrigger: true, originalCard: source
  },
  triggerContext: { eventType: 'endStep', subjectName: source.name, subjectController: controller }
});

const trig = (card) => compileAbilities(card).find(a => a.kind === 'triggered');

describe('ZJ — Palantír compiles, all four blockers cleared', () => {
  it('reads every sentence — it used to be three unparsed atoms', () => {
    const t = trig(palantir());
    expect(t.effects.map(e => e.kind)).toEqual(['counter', 'scry', 'punisherDraw', 'ifTheyDont']);
    expect(t.effects.some(e => e.kind === 'unparsed')).toBe(false);
  });

  it('B1 — the counter keeps the CARD as its target, not the swallowed scry', () => {
    expect(trig(palantir()).effects[0])
      .toMatchObject({ kind: 'counter', counterType: 'influence', amount: 1, target: 'Palantír of Orthanc' });
  });

  it('B3 — the penalty is counter-derived, not a printed count', () => {
    expect(trig(palantir()).effects[3].then[0])
      .toMatchObject({ kind: 'millSetDamage', millFromCounters: 'influence' });
  });

  it('B4 — the shape carries its pre-atoms and is decision-served', () => {
    const shape = solePunisher(trig(palantir()));
    expect(shape.pre.map(e => e.kind)).toEqual(['counter', 'scry']);
    expect(shape).toMatchObject({ draw: 1, millFromCounters: 'influence' });
    expect(decisionServedTrigger(trig(palantir()))).toBe(true);
  });

  it('still refuses to emit INLINE — the decision belongs to the rung', () => {
    expect(compiledTriggerMutations(palantir(), 'endStep', {
      controller: 'ai', subjectController: 'ai', subject: palantir(), state: baseState()
    })).toEqual([]);
  });
});

describe('ZJ — the reported symptom: the PLAYER is asked', () => {
  const resolve = (over = {}) => {
    const src = palantir(over.source || {});
    const st = baseState({ aiBattlefield: [src], aiLibrary: over.library || [], ...over.state });
    return resolveScriptedItem({ ...st, stack: [triggerItem(src, 'ai')] }, triggerItem(src, 'ai'), 'ai', {});
  };

  it('opens a chooseOne addressed to the PLAYER', () => {
    const res = resolve({ library: [libCard(1, 4)] });
    expect(res.handled).toBe(true);
    expect(res.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', min: 1, max: 1 });
    expect(res.requests[0].labels).toHaveLength(2);
  });

  it('every label names WHO acts — 0.7.13 ZA\'s rule', () => {
    const labels = resolve({ library: [libCard(1, 4)] }).requests[0].labels;
    labels.forEach(l => expect(l).toMatch(/the AI/i));
    // …and it says "1 card", not "1 cards".
    expect(labels[0]).toMatch(/draw 1 card\b/);
  });

  it('NEITHER branch can drop the pre-atoms', () => {
    // The cheapest guard against re-introducing the E1 swallowed-remainder
    // failure: the counter and the scry are the card's printed text and must
    // happen whichever way the player chooses.
    const [drawBranch, punishBranch] = resolve({ library: [libCard(1, 4)] }).requests[0].optionMutations;
    [drawBranch, punishBranch].forEach(branch => {
      expect(branch[0]).toMatchObject({ type: 'ADD_COUNTER', counterType: 'influence', amount: 1 });
      expect(branch[1]).toMatchObject({ type: 'LOOK_TOP', mode: 'scry', amount: 2 });
    });
  });

  it('X is read AFTER the counter this trigger adds', () => {
    // Two counters already on it, plus the one the pre-atom lands = mill THREE.
    const punish = resolve({
      source: { counters: { influence: 2 } },
      library: [libCard(1, 4), libCard(2, 5), libCard(3, 6), libCard(4, 99)]
    }).requests[0].optionMutations[1];
    expect(punish).toContainEqual({ type: 'MILL', controller: 'ai', amount: 3 });
  });

  it('with no counters yet, the first trigger mills exactly one', () => {
    expect(resolve({ library: [libCard(1, 7), libCard(2, 9)] }).requests[0].optionMutations[1])
      .toContainEqual({ type: 'MILL', controller: 'ai', amount: 1 });
  });

  it('the life loss equals the mana value of the cards ACTUALLY milled', () => {
    // The invariant, asserted rather than a hard-coded total — and it is the
    // one that is easy to get wrong here, because the SCRY sits between the
    // counter and the mill and legitimately reorders the library. The preview
    // is computed from a staged state carrying the same pre-atoms in the same
    // order, so the cards priced at ask-time are the cards milled at
    // resolution. Hard-coding "4 + 5 + 6" would assert the pre-scry order and
    // pass only by accident.
    const library = [libCard(1, 4), libCard(2, 5), libCard(3, 6), libCard(4, 99)];
    const src = palantir({ counters: { influence: 2 } });
    const st = baseState({ aiBattlefield: [src], aiLibrary: library });
    const item = triggerItem(src, 'ai');
    const punish = resolveScriptedItem({ ...st, stack: [item] }, item, 'ai', {})
      .requests[0].optionMutations[1];

    const after = applyMutations(st, punish, 'ai', {});
    const milledIds = new Set((after.aiGraveyard || []).map(c => c.instanceId));
    const milledMv = library.filter(c => milledIds.has(c.instanceId))
      .reduce((n, c) => n + c.cmc, 0);
    expect(milledIds.size).toBe(3);
    const life = punish.find(m => m.type === 'CHANGE_LIFE');
    // Wave-1 1E (§0.4 M6): the life target is the lowercase seat id now.
    expect(life).toMatchObject({ target: 'player' });
    expect(-life.amount).toBe(milledMv);
  });
});

describe('ZJ — the AI side decides for itself, and Gearhulk is unchanged', () => {
  it('a PLAYER-controlled Palantír resolves inline with no request', () => {
    const src = palantir({ owner: 'player', instanceId: 'zj_pal_p' });
    const st = baseState({ playerBattlefield: [src], playerLibrary: [libCard(1, 4)], activePlayer: 'player' });
    const item = triggerItem(src, 'player');
    const res = resolveScriptedItem({ ...st, stack: [item] }, item, 'player', {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    // The pre-atoms land on this branch too.
    expect(res.state.playerBattlefield[0].counters).toMatchObject({ influence: 1 });
    expect(res.state.logHistory.join('\n')).toMatch(/AI (allows|declines) the draw/);
  });

  it('Combustible Gearhulk is byte-identical — printed mill, no pre-atoms', () => {
    const gh = {
      instanceId: 'zj_gh', owner: 'ai', name: 'Combustible Gearhulk',
      typeLine: 'Artifact Creature — Construct', rulesText: GEARHULK_TEXT,
      counters: 0, tapped: false, cmc: 6
    };
    expect(solePunisher(trig(gh))).toEqual({ pre: [], draw: 3, mill: 3, millFromCounters: null });
    const st = baseState({ aiBattlefield: [gh], aiLibrary: [libCard(1, 2), libCard(2, 3), libCard(3, 4)] });
    const item = { ...triggerItem(gh, 'ai'), triggerContext: { eventType: 'etb', subjectName: gh.name, subjectController: 'ai' } };
    const res = resolveScriptedItem({ ...st, stack: [item] }, item, 'ai', {});
    expect(res.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player' });
    expect(res.requests[0].optionMutations[0]).toEqual([{ type: 'DRAW_CARDS', controller: 'ai', amount: 3 }]);
    // Wave-1 1E (§0.4 M6): the life target is the lowercase seat id now —
    // the only byte of this rung that moved.
    expect(res.requests[0].optionMutations[1]).toEqual([
      { type: 'MILL', controller: 'ai', amount: 3 },
      { type: 'CHANGE_LIFE', target: 'player', amount: -9 }
    ]);
  });
});

describe('ZJ — the refusals that keep this honest', () => {
  it('an UNPARSED pre-atom is still refused whole', () => {
    // The E1/G8 rule, enforced by test rather than by comment: resolving the
    // punisher while silently dropping an unreadable pre-atom is the exact
    // failure the swallowed-clause guard exists to prevent.
    const t = trig(palantir());
    const faked = { ...t, effects: [{ kind: 'unparsed', raw: 'something this engine cannot read' }, ...t.effects] };
    expect(solePunisher(faked)).toBeNull();
  });

  it('a pre-atom needing a CHOSEN target is still refused', () => {
    const t = trig(palantir());
    const faked = { ...t, effects: [{ kind: 'destroy', target: 'target creature' }, ...t.effects] };
    expect(solePunisher(faked)).toBeNull();
  });

  it('…but a SELF-referencing one is not — the field holds a phrase, not a flag', () => {
    const t = trig(palantir());
    const faked = { ...t, effects: [{ kind: 'counter', counterType: 'charge', amount: 1, target: 'this artifact' }, ...t.effects] };
    expect(solePunisher(faked)).not.toBeNull();
  });
});
