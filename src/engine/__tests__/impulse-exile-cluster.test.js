// 0.7.19 — the impulse-exile / play-from-exile cluster, at the COMPILER.
//
// Thirteen cards across the seven shipping preset decks were refused for
// thirteen different reasons, and every one of them ends in the same place: a
// card that grants permission to play something from exile. That is the one
// grant this engine cannot take back — by the time a permission is wrong the
// card is already exiled — so every shape here is anchored on the WHOLE printed
// sentence, every atom is rung-only, and the refusals that guard the cluster's
// edges are pinned as hard as the wins.
//
// The rung behaviour lives in impulse-exile-rungs.test.js. This file is what
// the compiler reads and, just as importantly, what it still declines to read.
//
// EVERY oracle string below is verbatim Scryfall text (the .scryfall-cache is
// gitignored, so the strings are embedded rather than loaded).

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  compileAbilities, compiledSpellEffects,
  soleSelfImpulse, soleApexShape, soleLinkedImpulse, soleEachImpulse,
  soleOpponentImpulse, soleThief, soleOpponentLookSteal, soleChaosDig, soleDamagedPlayerImpulse,
  soleStealMilled, soleLookPick,
  decisionServedTrigger, decisionServedActivated, graveyardCastOption
} from '../abilities';

const LIGHT_UP = 'Spectacle {R} (You may cast this spell for its spectacle cost rather than its mana cost if an opponent lost life this turn.)\nExile the top two cards of your library. Until the end of your next turn, you may play those cards.';
const IGNITE = 'Exile the top three cards of your library. Until the end of your next turn, you may play those cards. If this spell was cast from a graveyard, you may play cards this way without paying their mana costs.\nFlashback {7}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)';
const APEX = 'Exile the top seven cards of your library. Until end of turn, you may cast spells from among them.\nIf this spell was cast from your hand, add ten mana of any one color.';
const ETALI = "Whenever Etali attacks, exile the top card of each player's library, then you may cast any number of spells from among those cards without paying their mana costs.";
const THEATER = 'At the beginning of your upkeep, exile the top card of your library.\nDuring your turn, if an opponent lost life this turn, you may play lands and cast spells from among cards exiled with this enchantment.\n{3}{R}: This enchantment deals 1 damage to target opponent or planeswalker.';
const DREAM_PILLAGER = 'Flying\nWhenever this creature deals combat damage to a player, exile that many cards from the top of your library. Until end of turn, you may cast spells from among those exiled cards.';
const SPINEROCK = 'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add {R}.\n{R}, {T}: You may play the exiled card without paying its mana cost if an opponent was dealt 7 or more damage this turn.';
const MOSSWORT = 'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add {G}.\n{G}, {T}: You may play the exiled card without paying its mana cost if creatures you control have total power 10 or greater.';
const GONTI = "Deathtouch\nWhen Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.";
const FIEND = 'Flying\nWhenever this creature deals combat damage to a player, that player exiles a card from their hand. You may play that card for as long as it remains exiled.\nSacrifice a Human: Regenerate this creature.';
const BRAINSTEALER = "Flying\nAt the beginning of your end step, exile the top card of each opponent's library. You may play those cards for as long as they remain exiled. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.\nWhenever a nonland permanent an opponent owns enters the battlefield under your control, they lose life equal to its mana value.";
const CHAOS_WAND = "{4}, {T}: Target opponent exiles cards from the top of their library until they exile an instant or sorcery card. You may cast that card without paying its mana cost. Then put the exiled cards that weren't cast this way on the bottom of that library in a random order.";
const NGHATHROD = "Horrors you control have menace.\nWhenever a Horror you control deals combat damage to a player, that player mills that many cards.\nAt the beginning of your end step, choose target artifact or creature card in an opponent's graveyard that was put there from their library this turn. Put it onto the battlefield under your control.";

// The three the design DEFERRED BY NAME, plus three near-misses in the same
// corpus. Each is a fence, and the fences are the reason the wins are safe.
const SHARE_SPOILS = "When this enchantment enters and whenever an opponent loses the game, exile the top card of each player's library.\nDuring each player's turn, that player may play a land or cast a spell from among cards exiled with this enchantment, and they may spend mana as though it were mana of any color to cast that spell. When they do, exile the top card of their library.";
const PRISONERS = 'Choose one —\n• Break Their Chains — Destroy target artifact.\n• Interrogate Them — Exile the top three cards of target opponent\'s library. Choose one of them. Until the end of your next turn, you may play that card, and you may spend mana as though it were mana of any color to cast it.';
const NIGHT_MINISTER = "Whenever a player casts a spell they don't own, that player creates a Treasure token.\nWhenever a creature deals combat damage to one of your opponents, its controller looks at the top card of that opponent's library and exiles it face down. They may play that card for as long as it remains exiled. Mana of any type can be spent to cast a spell this way.";
const FEVERED = 'Each opponent exiles cards from the top of their library until they exile a nonland card. You may cast any number of spells from among those nonland cards without paying their mana costs.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)';
const VALGAVOTH = 'Flying, lifelink\nWard—Sacrifice three nonland permanents.\nIf a card you didn\'t control would be put into an opponent\'s graveyard from anywhere, exile it instead.\nDuring your turn, you may play cards exiled with Valgavoth. If you cast a spell this way, pay life equal to its mana value rather than pay its mana cost.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `ic_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText,
  manaCost: over.manaCost || '', cmc: over.cmc ?? 3,
  counters: 0, tapped: false, ...over
});

const kinds = (ability) => (ability.effects || []).map(e => e.kind);

// ─────────────────────────────────────────────────── P1: compiler widenings

describe('0.7.19 — Spectacle is an alternative cost, like overload', () => {
  it('classifies the bare keyword line and lets the impulse through', () => {
    const abilities = compileAbilities(card('Light Up the Stage', 'Sorcery', LIGHT_UP));
    expect(abilities).toHaveLength(2);
    // EDHREC cluster 254 — a way to cast now (engine/surge.js), offered while
    // an opponent lost life this turn.
    expect(abilities[0]).toMatchObject({ kind: 'property', property: 'spectacle', confidence: 'exact' });
    // The whole point: the unreadable keyword line used to sink the readable
    // impulse with it under the all-or-nothing gate.
    const spells = compiledSpellEffects(card('Light Up the Stage', 'Sorcery', LIGHT_UP));
    expect(spells).toHaveLength(1);
    expect(soleSelfImpulse(spells[0]))
      .toEqual({ amount: 2, fromX: false, duration: 'endOfNextTurn', verb: 'play', free: false });
  });

  it('the line carries no effects; the cost is read off the card where the cast offers it', () => {
    const [alt] = compileAbilities(card('Light Up the Stage', 'Sorcery', LIGHT_UP));
    expect(alt.spectacleCost).toBeUndefined();
    expect(alt.effects).toEqual([]);
  });
});

describe('0.7.19 — Ignite the Future’s graveyard rider', () => {
  const ignite = card('Ignite the Future', 'Sorcery', IGNITE, { manaCost: '{3}{R}', cmc: 4 });

  it('is the optional third member of the self-impulse shape', () => {
    const spells = compiledSpellEffects(ignite);
    expect(spells).toHaveLength(1);
    expect(kinds(spells[0])).toEqual(['exileTopSelf', 'playExiledWindow', 'windowFreeIfGraveyard']);
    expect(soleSelfImpulse(spells[0])).toEqual({
      amount: 3, fromX: false, duration: 'endOfNextTurn', verb: 'play',
      free: false, freeIfGraveyard: true
    });
  });

  it('does not disturb the two-atom shape every other card has', () => {
    // The `hideaway` precedent: a member present only when true, or a dozen
    // toEqual pins in g1-impulse-window break while saying nothing.
    const lightUp = compiledSpellEffects(card('Light Up the Stage', 'Sorcery', LIGHT_UP));
    expect(soleSelfImpulse(lightUp[0])).not.toHaveProperty('freeIfGraveyard');
    expect(soleSelfImpulse(lightUp[0])).not.toHaveProperty('fromDamage');
  });

  it('makes the flashback option appear, through the X6 gate unchanged', () => {
    // X6 offers a graveyard cast only for a card whose disposal provably goes
    // through the compiled-spell path. Ignite now passes that same gate because
    // it compiles, not because anything about flashback changed.
    expect(graveyardCastOption(ignite)).toMatchObject({ keyword: 'flashback', exileOnResolve: true });
  });
});

describe('0.7.19 — Apex of Power’s cast-from-hand ritual', () => {
  it('is a CARD-level shape, both abilities or neither', () => {
    const spells = compiledSpellEffects(card('Apex of Power', 'Sorcery', APEX, { cmc: 10 }));
    expect(spells).toHaveLength(2);
    expect(kinds(spells[1])).toEqual(['handCastMana']);
    expect(soleApexShape(spells)).toEqual({
      impulse: { amount: 7, fromX: false, duration: 'endOfTurn', verb: 'cast', free: false },
      mana: 10
    });
  });

  it('refuses when the impulse half is X-sized — no stack item supplies both', () => {
    const madeUp = compileAbilities(card('Not Apex', 'Sorcery',
      'Exile the top X cards of your library. Until end of turn, you may cast spells from among them.\nIf this spell was cast from your hand, add ten mana of any one color.'));
    expect(soleApexShape(madeUp)).toBeNull();
  });
});

describe('0.7.19 — Dream Pillager’s damage-sized impulse', () => {
  const pillager = card('Dream Pillager', 'Creature — Dragon', DREAM_PILLAGER, { cmc: 7 });

  it('reads "exile that many" as a NAMED count, never as a number', () => {
    const trigger = compileAbilities(pillager).find(a => a.kind === 'triggered');
    expect(kinds(trigger)).toEqual(['exileTopSelf', 'playExiledWindow']);
    const shape = soleSelfImpulse(trigger);
    // `amount: null` is the whole guard. A count coerced to a number would be
    // NaN, slice zero cards, and report success.
    expect(shape).toEqual({
      amount: null, fromX: false, duration: 'endOfTurn', verb: 'cast',
      free: false, fromDamage: true
    });
    expect(decisionServedTrigger(trigger)).toBe(true);
  });

  it('is NOT claimed by the fixed-count arm’s narrowing', () => {
    const trigger = compileAbilities(pillager).find(a => a.kind === 'triggered');
    const shape = soleSelfImpulse(trigger);
    // What resolution.js's G1 trigger arm asks. A bare `fromX === false` would
    // have matched here and exiled `null` cards.
    expect(shape.fromX === false && !shape.fromDamage).toBe(false);
  });
});

describe('0.7.19 — the hideaway lands, condition-aware', () => {
  it('Spinerock Knoll expands, and its payoff carries a damage condition', () => {
    const abilities = compileAbilities(card('Spinerock Knoll', 'Land', SPINEROCK, { cmc: 0 }));
    const hide = abilities.find(a => a.keyword === 'hideaway');
    expect(soleLookPick(hide)).toMatchObject({ amount: 4, to: 'exile', hideaway: true });
    const payoff = abilities.find(a => kinds(a).includes('playHideaway'));
    // 3D — "if AN opponent was dealt 7 or more damage this turn" is a set
    // condition over every live opponent: the additive `scope: 'each'`.
    expect(payoff.effects[0].condition).toEqual({ kind: 'damageDealt', who: 'opponent', scope: 'each', min: 7 });
  });

  it('Mosswort Bridge expands, and its payoff carries a total-power condition', () => {
    const abilities = compileAbilities(card('Mosswort Bridge', 'Land', MOSSWORT, { cmc: 0 }));
    expect(abilities.find(a => a.keyword === 'hideaway')).toBeTruthy();
    const payoff = abilities.find(a => kinds(a).includes('playHideaway'));
    expect(payoff.effects[0].condition).toEqual({ kind: 'totalPower', min: 10 });
  });

  it('REFUSAL FENCE: an unreadable trailing condition still refuses the keyword whole', () => {
    // The 0.7.7 one-card-loss guard. Exiling is hideaway's COST half; a payoff
    // nothing can evaluate never fires, and the enactor may not grant play
    // permissions, so the card would be gone for good.
    const bogus = card('Bogus Knoll', 'Land',
      'Hideaway 4\nThis land enters tapped.\n{T}: Add {R}.\n{R}, {T}: You may play the exiled card without paying its mana cost if the stars are right.');
    expect(compileAbilities(bogus).find(a => a.keyword === 'hideaway')).toBeUndefined();
    const payoff = compileAbilities(bogus).find(a => a.kind === 'activated');
    expect(kinds(payoff)).toEqual(['unparsed']);
  });

  it('leaves Cemetery Tampering’s LEADING condition exactly as it was', () => {
    const tampering = card('Cemetery Tampering', 'Enchantment',
      'Hideaway 5 (When this enchantment enters, look at the top five cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nAt the beginning of your upkeep, you may mill three cards. Then if there are twenty or more cards in your graveyard, you may play the exiled card without paying its mana cost.');
    const hide = compileAbilities(tampering).find(a => a.keyword === 'hideaway');
    expect(soleLookPick(hide)).toEqual({
      amount: 5, filter: { any: true }, to: 'exile', tapped: false, optional: false, hideaway: true
    });
  });
});

describe('0.7.19 — Theater of Horrors: two clauses welded at the card level', () => {
  const theater = card('Theater of Horrors', 'Enchantment', THEATER, { cmc: 3 });

  it('files the standing sentence as a property another rung owns', () => {
    const abilities = compileAbilities(theater);
    const prop = abilities.find(a => a.kind === 'property');
    expect(prop).toMatchObject({ confidence: 'exact', linkedExilePermission: true });
    expect(prop.effects).toEqual([]);
  });

  it('appends the permission atom to the upkeep exile, and only to that', () => {
    const trigger = compileAbilities(theater).find(a => a.kind === 'triggered');
    expect(kinds(trigger)).toEqual(['exileTopSelf', 'linkedExilePermission']);
    expect(soleLinkedImpulse(trigger)).toEqual({
      amount: 1, requiresOpponentLostLife: true, duringControllersTurn: true, includeLands: true
    });
    expect(decisionServedTrigger(trigger)).toBe(true);
  });

  it('a bare upkeep exile does not acquire a standing play permission', () => {
    // Cluster 75 serves standalone exile as printed; only the linked shape
    // may grant a permission to play the exiled card.
    const bare = card('Bare Theater', 'Enchantment',
      'At the beginning of your upkeep, exile the top card of your library.');
    const trigger = compileAbilities(bare).find(a => a.kind === 'triggered');
    expect(kinds(trigger)).toEqual(['exileTopSelf']);
    expect(soleLinkedImpulse(trigger)).toBeNull();
    expect(decisionServedTrigger(trigger)).toBe(true);
  });
});

// ─────────────────────────────────────────────── P2/P3: the new rung shapes

describe('0.7.19 — the new cluster shapes compile and are decision-served', () => {
  it('Etali, Primal Storm — one atom, because the exile and the free cast are one grant', () => {
    const trigger = compileAbilities(card('Etali, Primal Storm', 'Legendary Creature — Elder Dinosaur', ETALI, { cmc: 6 }))
      .find(a => a.kind === 'triggered');
    expect(kinds(trigger)).toEqual(['impulseEachFree']);
    expect(soleEachImpulse(trigger)).toEqual({ amount: 1 });
    expect(decisionServedTrigger(trigger)).toBe(true);
  });

  it('Brainstealer Dragon — exile, unbounded permission, any-colour rider', () => {
    const abilities = compileAbilities(card('Brainstealer Dragon', 'Creature — Dragon Horror', BRAINSTEALER, { cmc: 7 }));
    const endStep = abilities.find(a => soleOpponentImpulse(a));
    expect(kinds(endStep)).toEqual(['exileTopOpponents', 'playExiledUnbounded', 'anyColorRider']);
    expect(soleOpponentImpulse(endStep)).toEqual({ amount: 1, anyColor: true });
    expect(decisionServedTrigger(endStep)).toBe(true);
    // Its entry drain now has a separate stacked effect.
    const drain = abilities.find(a => /nonland permanent an opponent owns/i.test(a.trigger || ''));
    expect(kinds(drain)).toEqual(['subjectOwnerManaLoss']);
  });

  it('Fiend of the Shadows — hand exile plus the same unbounded permission', () => {
    const abilities = compileAbilities(card('Fiend of the Shadows', 'Creature — Vampire Wizard', FIEND, { cmc: 5 }));
    const thief = abilities.find(a => soleThief(a));
    expect(kinds(thief)).toEqual(['exileHandOfDamaged', 'playExiledUnbounded']);
    expect(soleThief(thief)).toEqual({ includeLands: true });
    expect(decisionServedTrigger(thief)).toBe(true);
    // The separate activated ability creates a regeneration shield.
    const regen = abilities.find(a => a.kind === 'activated');
    expect(kinds(regen)).toEqual(['regenerateSelf']);
  });

  it('Gonti, Lord of Luxury — four atoms chained across one comma-joined sentence', () => {
    const etb = compileAbilities(card('Gonti, Lord of Luxury', 'Legendary Creature — Aetherborn Rogue', GONTI, { cmc: 4 }))
      .find(a => a.kind === 'triggered');
    expect(kinds(etb)).toEqual(['lookTopN', 'takeLooked', 'bottomRest', 'grantExiledCast']);
    expect(soleOpponentLookSteal(etb)).toEqual({
      amount: 4, filter: { any: true }, free: false, anyColor: true, anyType: true
    });
    expect(decisionServedTrigger(etb)).toBe(true);
  });

  it('Chaos Wand — the dig trio, on an ACTIVATED ability', () => {
    const activated = compileAbilities(card('Chaos Wand', 'Artifact', CHAOS_WAND, { cmc: 3 }))
      .find(a => a.kind === 'activated');
    expect(kinds(activated)).toEqual(['digToInstantSorcery', 'castDugFree', 'bottomUncastDug']);
    expect(soleChaosDig(activated)).toEqual({ free: true });
    expect(decisionServedActivated(activated)).toBe(true);
    expect(decisionServedTrigger(activated)).toBe(false);   // it is not a trigger
  });

  it("Captain N'ghathrod — the end-step steal, two sentences and two atoms", () => {
    const abilities = compileAbilities(card("Captain N'ghathrod", 'Legendary Creature — Horror Pirate', NGHATHROD, { cmc: 5 }));
    const steal = abilities.find(a => soleStealMilled(a));
    expect(kinds(steal)).toEqual(['stealMilled', 'putChosenUnderYourControl']);
    expect(soleStealMilled(steal)).toEqual({ filter: ['artifact', 'creature'] });
    expect(decisionServedTrigger(steal)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────── the refusal fences

describe('0.7.19 — REFUSAL FENCES: what this cluster deliberately does NOT claim', () => {
  it('Share the Spoils — uses its complete shared-pool path, not a generic impulse exile', () => {
    // "exile the top card of each player's library" is one word away from
    // Etali's sentence, and serving it without the shared, once-per-turn,
    // re-exiling permission would be the hideaway anti-pattern exactly.
    const abilities = compileAbilities(card('Share the Spoils', 'Enchantment', SHARE_SPOILS, { cmc: 2 }));
    expect(abilities.some(a => soleEachImpulse(a))).toBe(false);
    expect(abilities.every(a => decisionServedTrigger(a))).toBe(true);
    expect(abilities.map(a=>a.sharedExileTop||a.sharedExilePlay)).toEqual([true,true]);
  });

  it('You Find Some Prisoners — a mode that must open a picker has no channel', () => {
    const c = card('You Find Some Prisoners', 'Instant', PRISONERS, { cmc: 2 });
    expect(compiledSpellEffects(c)).toEqual([]);
  });

  it('Gonti, Night Minister — "THEY may play that card" is the creature’s controller, and none of these shapes', () => {
    // One word from Fiend's permission sentence. "They" is the controller of
    // the creature that dealt the damage, not necessarily this ability's
    // controller, and guessing hands the card to the wrong player. EDHREC
    // cluster 532 reads it whole: the damaged-player impulse, its permission
    // for the event's subject's controller (`bySubject`), the card face down.
    const abilities = compileAbilities(card('Gonti, Night Minister', 'Legendary Creature — Aetherborn Rogue', NIGHT_MINISTER, { cmc: 6 }));
    expect(abilities.some(a => (a.effects || []).some(e => e.kind === 'unparsed'))).toBe(false);
    expect(abilities.map(a => soleDamagedPlayerImpulse(a)).find(Boolean)).toMatchObject({ bySubject: true, faceDown: true, verb: 'play', duration: 'unbounded' });
    expect(abilities.some(a => soleThief(a))).toBe(false);
    expect(abilities.some(a => soleOpponentLookSteal(a))).toBe(false);
  });

  it('Fevered Suspicion has its own opponent nonland casting shape, separate from Chaos Warp', () => {
    const c = card('Fevered Suspicion', 'Sorcery', FEVERED, { cmc: 5 });
    expect(compiledSpellEffects(c).flatMap(a => a.effects).map(e => e.kind)).toEqual(['opponentNonlandFreeCast']);
    expect(compileAbilities(c).some(a => soleChaosDig(a))).toBe(false);
  });

  it('Valgavoth, Terror Eater — its play permission is not one of these shapes', () => {
    const abilities = compileAbilities(card('Valgavoth, Terror Eater', 'Legendary Creature — Elder Demon', VALGAVOTH, { cmc: 9 }));
    expect(abilities.some(a => soleOpponentImpulse(a) || soleThief(a) || soleLinkedImpulse(a))).toBe(false);
  });
});

// ───────────────────────────────────── the chooseOne intake's new disposal

describe('0.7.19 — Apex is the FIRST real card to reach the chooseOne channel', () => {
  // The concentrated risk of P3.2: `handleCompleteResolveRequests`' chooseOne
  // intake pops the stack and, until this release, disposed of nothing —
  // correct while every asker was a trigger or ability WRAPPER, and a lost card
  // the moment one was not. The component is not loadable by this suite (no DOM
  // runner), so the claim "only wrappers reached it before" is checked where it
  // is actually true: in the rung file that raises the requests.
  //
  // If a future rung raises a chooseOne for a real spell without the disposal
  // branch, this test is what says so.
  it('every OTHER chooseOne site in resolution.js is inside an isTrigger guard', () => {
    const src = readFileSync(
      fileURLToPath(new URL('../resolution.js', import.meta.url)), 'utf8').split('\n');
    const sites = [];
    src.forEach((line, i) => {
      if (/type:\s*'chooseOne'/.test(line)) sites.push(i);
    });
    expect(sites.length).toBeGreaterThan(5);
    const unguarded = sites.filter(i => {
      // Walk back to the nearest enclosing `if (card.isTrigger …` or to the
      // Apex arm, whichever comes first.
      for (let j = i; j >= 0 && j > i - 200; j--) {
        if (/card\.isTrigger && card\.originalCard/.test(src[j])) return false;
        // EDHREC cluster 247 — or an activated ability's wrapper carrying a
        // choice (Lunar Avenger): a wrapper, like a trigger's, never a card.
        if (/card\.isTrigger \|\| \(card\.isAbility && soleChoiceAtom\(card\.ability\)\)\) && card\.originalCard/.test(src[j])) return false;
        // EDHREC cluster 268 — Liliana of the Dark Realms' −3: a loyalty
        // ability's wrapper choosing its sign, never a card.
        if (/card\.isAbility && card\.ability\?\.effects\?\.length === 1 && card\.ability\.effects\[0\]\.kind === 'pumpOrShrinkX'/.test(src[j])) return false;
        if (/soleApexShape\(compiledSpellEffects\(card\)\)/.test(src[j])) return false;
        // The type-choice spell rung has behavioral and browser disposal
        // coverage in precon-type-choice and drive-precon.
        if (/soleCreatureTypePump\(compiledSpellEffects\(card\)\)/.test(src[j])) return false;
        // EDHREC cluster 315 — the protection-colour rung (Mother of Runes'
        // tap, Sejiri Shelter's spell) has behavioral coverage of a real
        // spell's colour choice in edhrec-protection-color.test.js.
        if (/soleChosenColorProtection\(compiledSpellEffects\(card\)\)/.test(src[j])) return false;
        // EDHREC cluster 463 — the keyword-choice rung (Orcish Medicine's
        // spell) has behavioral coverage of a real spell's keyword choice in
        // edhrec-keyword-choice-463.test.js and the 463a browser flow.
        if (/keywordChoiceShape\(compiledSpellEffects\(card\)\)/.test(src[j])) return false;
        // Wave-4 4B — a rung whose request BUILDER is hoisted to module scope
        // (the villainous walk's `decide`, which the resumer rebuilds from a
        // serialised request and so cannot live inside the rung) has no
        // enclosing guard to walk back to. The marker is the pin: a new
        // unguarded site still fails this test unless whoever wrote it says,
        // in the source, that a trigger rung is its only caller.
        if (/chooseOne raised only from a trigger rung/.test(src[j])) return false;
      }
      return true;
    });
    expect(unguarded, 'a chooseOne raised for something that may be a real card').toEqual([]);
  });
});
