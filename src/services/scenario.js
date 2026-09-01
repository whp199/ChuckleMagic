// Scenarios (0.4.2 Y2a) — author a board state instead of playing to it.
//
// A scenario is a small JSON document describing a game state by CARD NAME.
// `loadScenario` turns it into a real `gameState`, which the same code path
// 0.4.1 uses for resume then hands straight to `Tabletop`.
//
// Why it exists: reaching the board state a bug lives in used to take 6–10
// steps of clicking and synthetic-state injection, and the injected state was
// hand-written — which meant hand-written oracle text (the exact thing §6 of
// PROJECT_STATE warns against, because a fixture written from memory
// reproduces the assumption rather than the card) and hand-written
// instanceIds (which collided, and spewed React key errors for a whole
// session). Both are designed out here:
//
//   - every card is resolved by NAME through `fetchCardDetails`, the same
//     cache → Scryfall → cardDatabase path the real deck importer uses. A
//     scenario file never contains oracle text, so it cannot contain WRONG
//     oracle text, and CR rule-12's two templatings stay somebody else's
//     problem.
//   - the loader mints every `instanceId` itself and stamps `owner`
//     (architecture rule 8: owner is stamped, never inferred). Ids in the
//     spec, if any, are ignored.
//
// The format, with everything optional except `name`:
//
//   {
//     "name": "combat-priority-deadlock",
//     "note": "why this scenario exists",
//     "turn": 5,
//     "phase": "declareAttackers",
//     "activePlayer": "ai",
//     "priority": "ai",
//     "passedInSuccession": 0,
//     "player": {
//       "life": 40,
//       "commander": "Lathril, Blade of the Elves",
//       "mana": { "G": 2 },
//       "hand": ["Swords to Plowshares"],
//       "battlefield": [
//         "Grizzly Bears",
//         { "name": "Llanowar Elves", "tapped": true },
//         { "name": "Serra Angel", "attacking": true, "counters": 2 },
//         { "name": "Zombie", "isToken": true }
//       ],
//       "graveyard": [], "exile": [], "library": ["Forest", "Island"]
//     },
//     "ai": { ... same shape ... },
//     "stack": [
//       { "card": "Lightning Greaves", "controller": "ai" },
//       { "card": "Counterspell", "controller": "player", "target": "Grizzly Bears" },
//       { "card": "Combustible Gearhulk", "controller": "ai", "etbTrigger": true }
//     ]
//   }
//
// `etbTrigger: true` builds the entry as that card's enters trigger (the
// events.js buildStackItem shape), so trigger-rung scenarios can start with
// an AI-controlled trigger already waiting.

import { fetchCardDetails } from './scryfall';
import { generateInstanceId, createEmptyManaPool } from './gameEngine';
import { STEPS, normalizeStep } from '../engine/phases';
import { asEntersChoice, defaultAsEntersAnswer, withAsEntersChoice, chosenValueOf } from '../engine/asEnters';
import { withStartingLoyalty } from '../engine/planeswalkers';

const SIDES = ['player', 'ai'];

/** A zone entry is either a bare name or `{ name, ...modifiers }`. */
const entryName = (entry) => (typeof entry === 'string' ? entry : entry?.name);
const entryMods = (entry) => (typeof entry === 'string' ? {} : { ...entry, name: undefined });

/**
 * Every distinct card name a scenario mentions, so they can be fetched once
 * and in parallel rather than per-zone. Scryfall is rate-limited and
 * `fetchCardDetails` caches in localStorage, so a repeat load is free.
 */
const namesIn = (spec) => {
  const names = new Set();
  const add = (n) => { if (n) names.add(n); };
  SIDES.forEach(side => {
    const s = spec[side] || {};
    ['hand', 'battlefield', 'graveyard', 'exile', 'library'].forEach(zone =>
      (s[zone] || []).forEach(e => add(entryName(e))));
    add(s.commander);
  });
  (spec.stack || []).forEach(item => add(item?.card));
  return [...names];
};

/**
 * Build one card instance. `owner` is stamped here and nowhere else, and the
 * instanceId is always minted — a scenario that supplies one is ignored,
 * because two entries sharing an id is a React key collision that looks like
 * a rendering bug three hours later.
 */
const mintCard = (data, owner, mods = {}) => {
  const card = {
    ...data,
    instanceId: generateInstanceId(owner),
    owner,
    tapped: !!mods.tapped,
    counters: mods.counters ?? 0,
    // A permanent placed by a scenario is assumed to have been there a while.
    // Anything testing summoning sickness says so explicitly.
    summoningSickness: mods.summoningSickness ?? false
  };
  if (mods.attacking) card.attacking = true;
  if (mods.blocking) card.blocking = mods.blocking;
  // 0.5.0 B3 — an as-enters choice (CR 614.12) is part of the BOARD, not of
  // the card, so a scenario has to be able to state it. The loader mints
  // straight onto the battlefield and never goes through enterBattlefield, so
  // without this a Cavern of Souls loaded by a scenario has no chosen type and
  // its restricted mana can pay for nothing at all.
  if (mods.chosenType) card.chosenType = mods.chosenType;
  if (mods.chosenColor) card.chosenColor = mods.chosenColor;
  if (mods.chosenMode) card.chosenMode = mods.chosenMode;   // 0.6.5 K2
  if (mods.isCommander) card.isCommander = true;
  // 0.7.13 — token-ness is board state the same way the as-enters choice above
  // is, and for the same reason: a scenario about tokens cannot exist without
  // it. Tokens are minted by CREATE_TOKEN and never named in a decklist, so
  // before this the loader could not put one on a battlefield at all — which
  // made the token-stack view (services/stackPermanents.js) unreachable from a
  // scenario and therefore unverifiable in the running app.
  if (mods.isToken) card.isToken = true;
  // 0.7.2 — an impulse window (E12a/G1) is board state the same way an
  // as-enters choice is: the stamp lives on the card, and a scenario about
  // "castable from exile" cannot exist without it. Copied, not referenced,
  // so two scenario cards never share one stamp object. Taken verbatim, like
  // every other zone here: the loader trusts its author, so a hand-written
  // stamp can state a window the engine itself would never grant (EXILE_TOP
  // enforces maxMv/includeLands only at stamp TIME) — that is the authoring
  // freedom, not a leak.
  if (mods.castPermission) card.castPermission = { ...mods.castPermission };
  return card;
};

/** Turn a `{ W: 1, G: 2 }` shorthand into a full mana pool. */
const poolFrom = (mana) => ({ ...createEmptyManaPool(), ...(mana || {}) });

/**
 * spec → gameState. Async because card data is resolved through the real
 * Scryfall path; every name in the scenario is fetched once, in parallel.
 *
 * Returns { state, warnings }. A name that cannot be resolved still produces
 * a card (fetchCardDetails falls back to a placeholder) but is reported, so a
 * typo in a scenario surfaces instead of silently becoming a blank card that
 * makes the test look broken.
 */
export const loadScenario = async (spec) => {
  if (!spec || typeof spec !== 'object') {
    throw new Error('Scenario must be an object.');
  }
  const warnings = [];
  const names = namesIn(spec);
  const resolved = {};
  await Promise.all(names.map(async (n) => {
    const data = await fetchCardDetails(n);
    if (!data || /could not be retrieved|^Unknown$/i.test(data.rulesText || '') && data.typeLine === 'Unknown') {
      warnings.push(`Could not resolve "${n}" — it will be a placeholder card.`);
    }
    resolved[n] = data;
  }));

  const phase = STEPS.includes(normalizeStep(spec.phase)) ? normalizeStep(spec.phase) : 'main1';
  const activePlayer = SIDES.includes(spec.activePlayer) ? spec.activePlayer : 'player';

  const state = {
    stack: [],
    currentPhase: phase,
    activePlayer,
    // 0.7.20 ZC — a scenario that places attackers on the active side has,
    // by construction, already made the declaration (CR 508.1); without the
    // stamp the step would still owe its turn-based action and refuse every
    // instant the scenario was built to test.
    attackersDeclared: (spec[activePlayer]?.battlefield || []).some(entry =>
      entry && typeof entry === 'object' && entry.attacking === true),
    ...(spec.attackersDeclared !== undefined ? { attackersDeclared: !!spec.attackersDeclared } : {}),
    // `priority: null` is legal and meaningful (untap grants none, CR 117.5),
    // so only an ABSENT key defaults to the active player.
    priorityPlayer: 'priority' in spec ? spec.priority : activePlayer,
    passedInSuccession: spec.passedInSuccession ?? 0,
    turnNumber: spec.turn ?? 1,
    hasPlayedLandThisTurn: !!spec.hasPlayedLandThisTurn,
    landsPlayedThisTurn: spec.landsPlayedThisTurn ?? 0,
    commanderDamage: { player: {}, ai: {} },
    playerDeckedOut: false,
    aiDeckedOut: false,
    gameOver: null,
    // Load straight into play. The phase automation halts entirely while
    // `mulliganPhase` is true, which from outside looks exactly like a hang —
    // a scenario that started there would waste the first minute of every run.
    mulliganPhase: false,
    playerMulliganCount: 0,
    aiMulliganCount: 0,
    playerMulliganState: 'kept',
    aiMulliganState: 'kept',
    logHistory: [`Scenario "${spec.name || 'unnamed'}" loaded.`]
  };

  SIDES.forEach(side => {
    const s = spec[side] || {};
    const cap = side === 'player' ? 'player' : 'ai';
    const zone = (key) => (s[key] || []).map(e => mintCard(resolved[entryName(e)], side, entryMods(e)));

    state[`${cap}Hand`] = zone('hand');
    state[`${cap}Battlefield`] = zone('battlefield');
    state[`${cap}Graveyard`] = zone('graveyard');
    state[`${cap}Exile`] = zone('exile');
    state[`${cap}Library`] = zone('library');
    state[`${cap}Life`] = s.life ?? 40;
    state[`${cap}ManaPool`] = poolFrom(s.mana);
    state[`${cap}CommandZone`] = {
      commander: s.commander
        ? mintCard(resolved[s.commander], side, { isCommander: true, summoningSickness: true })
        : null,
      taxCount: s.commanderTax ?? 0,
      inZone: s.commanderInZone ?? true
    };
  });

  // The stack is built last so `target` can be resolved against the minted
  // battlefield ids — a scenario refers to targets by NAME, like everything
  // else, and never by an id it would have had to invent.
  const findByName = (name) => [...state.playerBattlefield, ...state.aiBattlefield]
    .find(c => c.name === name || c.name?.toLowerCase() === String(name).toLowerCase());

  // 0.6.0 E6 — attachments, by NAME like blocks: `attachedToName` on an aura
  // or equipment entry resolves to the SAME side's minted id, so a scenario
  // can state "Aqueous Form on Grizzly Bears" and the statics scan sees it.
  SIDES.forEach(side => {
    const cap = side === 'player' ? 'player' : 'ai';
    const entries = (spec[side]?.battlefield || []);
    entries.forEach((entry, i) => {
      const hostName = entryMods(entry).attachedToName;
      if (!hostName) return;
      const host = state[`${cap}Battlefield`].find(c =>
        c.name?.toLowerCase() === String(hostName).toLowerCase());
      if (host) state[`${cap}Battlefield`][i] = { ...state[`${cap}Battlefield`][i], attachedTo: host.instanceId };
    });
  });

  // 0.4.3 Z2 — declared blocks, by NAME, for the same reason. A block is the
  // one piece of combat state a scenario could not express: `attacking` lives
  // on the attacker, but `blockedBy` is a list of the OTHER side's minted ids,
  // so it has to be resolved here rather than in mintCard. Without it a
  // multi-block board can only be reached by driving the AI's blocker
  // heuristic, which is exactly the nondeterminism scenarios exist to remove.
  SIDES.forEach(side => {
    const cap = side === 'player' ? 'player' : 'ai';
    const entries = (spec[side]?.battlefield || []);
    entries.forEach((entry, i) => {
      const names = entryMods(entry).blockedBy;
      if (!Array.isArray(names) || names.length === 0) return;
      const attacker = state[`${cap}Battlefield`][i];
      const ids = [];
      names.forEach(n => {
        const hit = findByName(n);
        if (hit) ids.push(hit.instanceId);
        else warnings.push(`"${attacker?.name}" is blocked by "${n}", which is not on either battlefield.`);
      });
      if (attacker) attacker.blockedBy = ids;
    });
  });

  state.stack = (spec.stack || []).map(item => {
    const data = resolved[item.card];
    const controller = SIDES.includes(item.controller) ? item.controller : 'player';
    let targetCardId = null;
    if (item.target) {
      const hit = findByName(item.target);
      if (hit) targetCardId = hit.instanceId;
      else warnings.push(`Stack item "${item.card}" targets "${item.target}", which is not on either battlefield.`);
    }
    // 0.6.0 E8c — `etbTrigger: true` builds the entry as a REAL enters
    // trigger of its card, shaped exactly like events.js's buildStackItem
    // (wrapper card, originalCard, triggerContext with a subject snapshot),
    // so the trigger resolution rungs recognise it. Without this a scenario
    // could only reach an AI-controlled trigger by hoping the practice AI
    // casts the card. The subject is the card itself — the self-enter case.
    if (item.etbTrigger || item.triggerEvent) {
      // 0.6.0 E10a — `triggerEvent` generalises etbTrigger to any event
      // ('endStep', 'upkeep', …): the entry becomes that card's REAL
      // trigger wrapper. The wrapper's originalCard must BE the
      // battlefield instance when the spec also lists the card there — a
      // freshly minted ghost breaks riders addressed by instanceId
      // (Demonic Junker's counters, found driving).
      const eventType = item.triggerEvent || 'etb';
      const onField = (state[`${controller}Battlefield`] || []).find(c => c.name === item.card);
      const original = onField || { ...data, instanceId: generateInstanceId(controller), owner: controller };
      return {
        instanceId: generateInstanceId('stack'),
        card: {
          name: `${data.name} ${eventType === 'etb' ? 'ETB' : eventType} Trigger`,
          typeLine: 'Triggered Ability', manaCost: '', cmc: 0,
          rulesText: `Triggered ability of ${data.name}: ${data.rulesText || ''}`,
          instanceId: `${original.instanceId}_${eventType}_trigger`,
          isTrigger: true,
          originalCard: original
        },
        controller, targetCardId, countered: !!item.countered, isTrigger: true,
        triggerContext: {
          eventType, subjectName: data.name, payload: null,
          subject: {
            name: data.name, typeLine: data.typeLine || '',
            power: data.power ?? null, toughness: data.toughness ?? null,
            rulesText: data.rulesText || '', manaCost: data.manaCost || '',
            cmc: data.cmc || 0, color: data.color || ''
          }
        }
      };
    }
    return {
      instanceId: generateInstanceId('stack'),
      card: { ...data, instanceId: generateInstanceId(controller), owner: controller },
      controller,
      targetCardId,
      countered: !!item.countered,
      ...(item.isAbility ? { isAbility: true } : {}),
      ...(item.isTrigger ? { isTrigger: true } : {})
    };
  });

  // 0.5.1 — B2's invariant holds on THIS entry path too: an as-enters
  // permanent (CR 614.12) is never on the battlefield without its choice.
  // The loader mints straight onto the battlefield without enterBattlefield,
  // so a Cavern of Souls whose spec supplies no `chosenType` used to arrive
  // unstamped — its restricted mana then refused every spell, which reads as
  // a mana-payment bug and misleads exactly the investigations scenarios
  // exist to speed up. Stamp the same default enterBattlefield would, and
  // say so: a scenario author who wanted a specific type should hear that
  // one was picked for them.
  //
  // 0.6.4 J2b — STARTING LOYALTY is the same class of gap, found the same way.
  // A planeswalker minted straight onto the battlefield carries its printed
  // `loyalty` string and no loyalty COUNTERS, and `loyaltyOf` reads that as
  // zero. Measured: Shivan Hellkite's {1}{R} killed a 3-loyalty Daretti in one
  // activation, logging «loses 1 loyalty (0 remaining)». The combat path had
  // the identical hole and nobody had damaged a scenario-loaded walker before.
  // `damagePlaneswalker` is now defensive about it too, in the layer that owns
  // the answer; this closes the door it came through, so the walker's own
  // loyalty abilities and the HUD read correctly as well.
  ['player', 'ai'].forEach(side => {
    const fieldKey = `${side}Battlefield`;
    state[fieldKey] = (state[fieldKey] || []).map(card => {
      const stamped = withStartingLoyalty(card);
      const choice = asEntersChoice(stamped);
      if (!choice || chosenValueOf(stamped)) return stamped;
      const answer = defaultAsEntersAnswer(state, side, choice);
      warnings.push(`"${stamped.name}" has an as-enters choice the scenario did not state — defaulted to ${answer} (set \`chosenType\`/\`chosenColor\` to control it).`);
      return withAsEntersChoice(stamped, choice.kind, answer);
    });
  });

  return { state, warnings };
};

/**
 * gameState → spec. The inverse, for "save the board I'm looking at as a
 * scenario" — deliberately lossy: it records names and the handful of
 * modifiers the loader understands, not the whole card object. A scenario
 * that round-trips through Scryfall is the point.
 */
export const toScenario = (state, { name = 'captured', note = '' } = {}) => {
  if (!state) return null;
  const describe = (card) => {
    const mods = {};
    if (card.tapped) mods.tapped = true;
    if (card.counters) mods.counters = card.counters;
    if (card.attacking) mods.attacking = true;
    if (card.summoningSickness) mods.summoningSickness = true;
    // 0.5.1 — the round trip must keep an as-enters choice (CR 614.12), or
    // capturing a correctly-stamped Cavern and reloading it reproduces the
    // unstamped board state without any author error.
    if (card.chosenType) mods.chosenType = card.chosenType;
    if (card.chosenMode) mods.chosenMode = card.chosenMode;
    if (card.chosenColor) mods.chosenColor = card.chosenColor;
    // 0.7.2 R3 — same reasoning, for the impulse stamp: capture a live
    // impulse-window board and the reload must still show its ghosts.
    if (card.castPermission) mods.castPermission = { ...card.castPermission };
    return Object.keys(mods).length > 0 ? { name: card.name, ...mods } : card.name;
  };
  const side = (key) => ({
    life: state[`${key}Life`],
    commander: state[`${key}CommandZone`]?.commander?.name || undefined,
    commanderTax: state[`${key}CommandZone`]?.taxCount || undefined,
    mana: Object.fromEntries(Object.entries(state[`${key}ManaPool`] || {}).filter(([, v]) => v > 0)),
    hand: (state[`${key}Hand`] || []).map(describe),
    battlefield: (state[`${key}Battlefield`] || []).map(describe),
    graveyard: (state[`${key}Graveyard`] || []).map(describe),
    exile: (state[`${key}Exile`] || []).map(describe),
    // Libraries are long and rarely the point; the first few are enough to
    // make draws deterministic, which is what a scenario actually needs.
    library: (state[`${key}Library`] || []).slice(0, 10).map(describe)
  });

  return {
    name,
    note,
    turn: state.turnNumber,
    phase: state.currentPhase,
    activePlayer: state.activePlayer,
    priority: state.priorityPlayer,
    passedInSuccession: state.passedInSuccession || 0,
    player: side('player'),
    ai: side('ai'),
    stack: (state.stack || []).map(i => ({
      card: i.card?.name,
      controller: i.controller,
      ...(i.countered ? { countered: true } : {}),
      ...(i.isAbility || i.card?.isAbility ? { isAbility: true } : {}),
      ...(i.isTrigger || i.card?.isTrigger ? { isTrigger: true } : {})
    }))
  };
};
