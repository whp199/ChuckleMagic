// Data-driven ETB / landfall trigger registry. Effects emit the SAME mutation
// vocabulary as the AI enactor (CREATE_TOKEN / ADD_COUNTER / DRAW_CARDS /
// CHANGE_LIFE / LOG_MESSAGE), so Tabletop applies everything through the one
// validated applier. Deliberately small: unknown triggered cards still route
// through the generic stack-trigger + LLM enactor path.
//
// Four-seat series, step 1D: every CHANGE_LIFE target is a LOWERCASE seat id
// (the controller itself for a self-target) — the capitalised 'Player'/'AI'
// tokens un-swap onto the wrong seat in a third seat's view (§0.4 M6). Every
// label in a log line or a prompt is the seat's log token (`labelFor`). The
// effect ctx carries `state` so "the opponent" can be read from the table; a
// caller without one gets the two-seat answer.
//
// Wave-3 3E (§9.3, §0.4 R13): "each opponent" (Zulaport Cutthroat) is EVERY
// live opponent — one CHANGE_LIFE per opponent and exactly ONE gain; "target
// player" (Blood Artist) is a registry effect that cannot ask, so it decides
// by policy for every controller: the live opponent with the LOWEST life,
// ties to the earlier seat in turn order after the controller — the `drain`
// family's core, stated here rather than imported from engine/threat.js
// because threat.js reads statics.js, which imports this module, and this
// module stays a LEAF (seats.js imports nothing) for statics.js and the
// compiler. The persona knobs do not reach a registry effect — a documented
// limit (§14.2). The `(policy: lowest life)` suffix and the "each opponent"
// wording appear only when more than one opponent is live; a two-seat table
// reads today's lines byte for byte (§0.4 M14).

import { opponentsOf, labelFor, zoneKey } from '../engine/seats';
import { liveStationText } from '../engine/station';
import { classGatedLines } from '../engine/classLevels';
import { selfNamesOf } from '../engine/cardNames';

/** The live opponent with the lowest life; ties to turn order after the controller. */
const lowestLifeOpponent = (state, controller) => {
  const opponents = opponentsOf(state, controller);
  let best = null;
  let bestLife = Infinity;
  for (const seat of opponents) {
    const life = Number.isFinite(state?.[zoneKey(seat, 'Life')]) ? state[zoneKey(seat, 'Life')] : 40;
    if (life < bestLife) { best = seat; bestLife = life; }
  }
  return best;
};

const countLands = (battlefield) =>
  battlefield.filter(c => (c.typeLine || '').toLowerCase().includes('land')).length;

export const TRIGGER_REGISTRY = [
  {
    name: 'Lathril, Blade of the Elves',
    event: 'combatDamageToPlayer',
    effect: ({ controller, damage, card }) => {
      if (!damage || damage <= 0) return [];
      return [
        { type: 'LOG_MESSAGE', message: `[Trigger] ${card.name} dealt ${damage} combat damage: creating ${damage} 1/1 Elf Warrior token(s) for ${labelFor(controller)}.` },
        { type: 'CREATE_TOKEN', controller, name: 'Elf Warrior', typeLine: 'Token Creature — Elf Warrior', power: 1, toughness: 1, amount: damage, rulesText: '1/1 green Elf Warrior creature token.' }
      ];
    }
  },
  {
    name: 'Avenger of Zendikar',
    event: 'etb',
    effect: ({ battlefield, controller, card }) => {
      const lands = countLands(battlefield);
      if (lands === 0) return [];
      return [
        { type: 'LOG_MESSAGE', message: `[ETB] ${card.name}: creating ${lands} 0/1 Plant token(s) for ${labelFor(controller)}.` },
        { type: 'CREATE_TOKEN', controller, name: 'Plant Token', typeLine: 'Token Creature — Plant', power: 0, toughness: 1, amount: lands, rulesText: '0/1 green Plant creature token.' }
      ];
    }
  },
  {
    name: 'Avenger of Zendikar',
    event: 'landfall',
    effect: ({ battlefield, controller, copies }) => {
      const plants = battlefield.filter(c =>
        (c.name || '').toLowerCase().includes('plant') || (c.typeLine || '').toLowerCase().includes('plant'));
      if (plants.length === 0) return [];
      return [
        { type: 'LOG_MESSAGE', message: `[Landfall] Avenger of Zendikar: +1/+1 counter${copies > 1 ? 's' : ''} on each of ${labelFor(controller)}'s ${plants.length} Plant(s).` },
        ...plants.map(p => ({ type: 'ADD_COUNTER', cardId: p.instanceId, counterType: '+1/+1', amount: copies }))
      ];
    }
  },
  {
    name: 'Scute Swarm',
    event: 'landfall',
    effect: ({ battlefield, controller, copies }) => {
      const lands = countLands(battlefield);
      const mutations = [{
        type: 'LOG_MESSAGE',
        message: `[Landfall] Scute Swarm: creating ${copies} ${lands >= 6 ? 'copy(ies) of Scute Swarm' : '1/1 Insect token(s)'} for ${labelFor(controller)}.`
      }];
      if (lands >= 6) {
        mutations.push({
          type: 'CREATE_TOKEN', controller, name: 'Scute Swarm', typeLine: 'Token Creature — Insect',
          power: 1, toughness: 1, amount: copies,
          rulesText: 'Landfall — Whenever a land enters the battlefield under your control, create a 1/1 green Insect creature token. If you control six or more lands, create a token that\'s a copy of Scute Swarm instead.'
        });
      } else {
        mutations.push({
          type: 'CREATE_TOKEN', controller, name: 'Insect Token', typeLine: 'Token Creature — Insect',
          power: 1, toughness: 1, amount: copies, rulesText: '1/1 green Insect creature token.'
        });
      }
      return mutations;
    }
  },
  {
    name: 'Aesi, Tyrant of Gyre Strait',
    event: 'landfall',
    effect: ({ controller, copies }) => [
      { type: 'LOG_MESSAGE', message: `[Landfall] Aesi: ${labelFor(controller)} draws ${copies} card(s).` },
      { type: 'DRAW_CARDS', controller, amount: copies }
    ],
    statics: { extraLands: 1 }
  },
  {
    name: 'Tatyova, Benthic Druid',
    event: 'landfall',
    effect: ({ controller, copies }) => [
      { type: 'LOG_MESSAGE', message: `[Landfall] Tatyova: ${labelFor(controller)} gains ${copies} life and draws ${copies} card(s).` },
      { type: 'CHANGE_LIFE', target: controller, amount: copies },
      { type: 'DRAW_CARDS', controller, amount: copies }
    ]
  },

  // --- Upkeep / end-step triggers (N4a) ---
  {
    name: 'Phyrexian Arena',
    event: 'upkeep',
    effect: ({ controller }) => [
      { type: 'LOG_MESSAGE', message: `[Upkeep] Phyrexian Arena: ${labelFor(controller)} draws a card and loses 1 life.` },
      { type: 'DRAW_CARDS', controller, amount: 1 },
      // The controller's OWN loss — never "the other side of a two-seat pair".
      { type: 'CHANGE_LIFE', target: controller, amount: -1 }
    ]
  },
  // Verdant Force's registry entry is GONE (0.5.2 review): the card says
  // "at the beginning of EACH upkeep" and the entry fired only on the upkeep
  // player's scan — and credited the token to the upkeep player, not the
  // card's controller. The compiled rung reads the printed text exactly and
  // fires on both upkeeps for the right side; an exact override that is
  // wrong twice over is worse than no override.

  // --- Death triggers (0.2.1 P2) ---
  {
    name: 'Blood Artist',
    event: 'dies',
    // 0.6.0 E11b review — "Whenever ~ or another CREATURE dies". The bus
    // now reports every permanent's battlefield→graveyard move (it always
    // did through DESTROY_ALL, which is how this fired off wiped
    // artifacts), so the type gate has to be stated here.
    when: ({ subject }) => (subject?.typeLine || '').toLowerCase().includes('creature'),
    effect: ({ state, controller, subject }) => {
      // "Target player" decided by policy (see the header): the lowest-life
      // live opponent, named with the policy only when there was a choice.
      const opponents = opponentsOf(state, controller);
      const foe = lowestLifeOpponent(state, controller);
      if (!foe) return [{ type: 'LOG_MESSAGE', message: `[Trigger] Blood Artist: "${subject?.name || 'a creature'}" died — no opponent to target.` }];
      const who = opponents.length > 1 ? `${labelFor(foe)} loses 1 life (policy: lowest life)` : 'opponent loses 1 life';
      return [
        { type: 'LOG_MESSAGE', message: `[Trigger] Blood Artist: "${subject?.name || 'a creature'}" died — ${who}, ${labelFor(controller)} gains 1.` },
        { type: 'CHANGE_LIFE', target: foe, amount: -1 },
        { type: 'CHANGE_LIFE', target: controller, amount: 1 }
      ];
    }
  },
  {
    name: 'Zulaport Cutthroat',
    event: 'dies',
    // Only own-side CREATURE deaths ("Whenever ~ or another creature you
    // control dies") — see the Blood Artist note on the type half.
    when: ({ controller, subjectController, subject }) =>
      subjectController === controller &&
      (subject?.typeLine || '').toLowerCase().includes('creature'),
    effect: ({ state, controller, subject }) => {
      // "Each opponent loses 1 life and you gain 1 life": one loss per LIVE
      // opponent and exactly ONE gain — the gain never scales (§0.4 R13).
      const opponents = opponentsOf(state, controller);
      const who = opponents.length > 1 ? 'each opponent loses 1 life' : 'opponent loses 1 life';
      return [
        { type: 'LOG_MESSAGE', message: `[Trigger] Zulaport Cutthroat: "${subject?.name || 'a creature'}" died — ${who}, ${labelFor(controller)} gains 1.` },
        ...opponents.map(foe => ({ type: 'CHANGE_LIFE', target: foe, amount: -1 })),
        { type: 'CHANGE_LIFE', target: controller, amount: 1 }
      ];
    }
  },

  // --- Intervention ("unless … pays") triggers (0.2.1 P3) ---
  // `intervention` replaces `effect`: the event's ACTOR gets a pay/decline
  // choice (player → modal; AI → affordability heuristic). onPay/onDecline
  // emit the usual mutation vocabulary; `controller` in their ctx is the
  // intervention card's controller (the beneficiary).
  {
    name: 'Rhystic Study',
    event: 'cast',
    // Only opponents' casts
    when: ({ controller, subjectController }) => subjectController !== controller,
    intervention: {
      cost: { generic: 1 },
      prompt: ({ controller }) =>
        `Rhystic Study: pay {1} for your spell, or ${labelFor(controller)} draws a card.`,
      onPay: () => [
        { type: 'LOG_MESSAGE', message: '[Rhystic Study] The tax is paid — no card drawn.' }
      ],
      onDecline: ({ controller }) => [
        { type: 'LOG_MESSAGE', message: `[Rhystic Study] Tax declined — ${labelFor(controller)} draws a card.` },
        { type: 'DRAW_CARDS', controller, amount: 1 }
      ]
    },
    effect: () => []
  },
  {
    name: 'Mystic Remora',
    event: 'cast',
    when: ({ controller, subjectController, subject }) =>
      subjectController !== controller && !((subject?.typeLine || '').toLowerCase().includes('creature')),
    intervention: {
      cost: { generic: 4 },
      prompt: ({ controller }) =>
        `Mystic Remora: pay {4} for your noncreature spell, or ${labelFor(controller)} draws a card.`,
      onPay: () => [
        { type: 'LOG_MESSAGE', message: '[Mystic Remora] The tax is paid — no card drawn.' }
      ],
      onDecline: ({ controller }) => [
        { type: 'LOG_MESSAGE', message: `[Mystic Remora] Tax declined — ${labelFor(controller)} draws a card.` },
        { type: 'DRAW_CARDS', controller, amount: 1 }
      ]
    },
    effect: () => []
  },
  {
    name: 'Smothering Tithe',
    event: 'cast',
    when: ({ controller, subjectController }) => subjectController !== controller,
    intervention: {
      cost: { generic: 2 },
      prompt: ({ controller }) =>
        `Smothering Tithe: pay {2}, or ${labelFor(controller)} creates a Treasure token.`,
      onPay: () => [
        { type: 'LOG_MESSAGE', message: '[Smothering Tithe] The tax is paid — no Treasure created.' }
      ],
      onDecline: ({ controller }) => [
        { type: 'LOG_MESSAGE', message: `[Smothering Tithe] Tax declined — ${labelFor(controller)} creates a Treasure token.` },
        { type: 'CREATE_TOKEN', controller, name: 'Treasure', typeLine: 'Token Artifact — Treasure', power: null, toughness: null, amount: 1, rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.', custom: true }
      ]
    },
    effect: () => []
  }
];

const matchesCard = (entry, card) =>
  (card.name || '').toLowerCase().includes(entry.name.toLowerCase());

/**
 * Collects mutations for all registry triggers of `event` on `battlefield`.
 * ctx.card is the entering card for 'etb'. Multiple copies of a landfall
 * permanent fire once with copies=n (matches the previous behavior).
 * 'upkeep'/'endStep' scan the controller's battlefield once per matching
 * permanent (like landfall, copies = number of that permanent).
 * ctx.state is the game state the event is observed on — an entry that names
 * "the opponent" reads the table from it; absent, the two-seat answer stands.
 */
export const fireTriggers = (event, { state, battlefield, controller, card, damage, subject, subjectController, payload, extraCopies }) => {
  const mutations = [];

  if (event === 'etb' || event === 'combatDamageToPlayer' ||
      event === 'dies' || event === 'cast' || event === 'attack') {
    TRIGGER_REGISTRY
      .filter(entry => entry.event === event && card && matchesCard(entry, card))
      .filter(entry => !entry.when || entry.when({ state, battlefield, controller, card, subject, subjectController, payload }))
      .forEach(entry => {
        mutations.push(...entry.effect({ state, battlefield, controller, card, damage, subject, subjectController, payload, copies: 1 }));
      });
    return mutations;
  }

  if (event === 'landfall' || event === 'upkeep' || event === 'endStep') {
    TRIGGER_REGISTRY
      .filter(entry => entry.event === event)
      .forEach(entry => {
        // 0.5.1: a permanent whose trigger is replaced to fire an additional
        // time (Roaming Throne, CR 614) contributes 1 + extra to `copies` —
        // the caller supplies the count, this module knows no replacements.
        const copies = battlefield
          .filter(c => matchesCard(entry, c))
          .reduce((n, c) => n + 1 + (extraCopies ? extraCopies(c) : 0), 0);
        if (copies > 0) {
          mutations.push(...entry.effect({ state, battlefield, controller, copies }));
        }
      });
    return mutations;
  }

  return mutations;
};

/**
 * Static extra-land allowance from permanents on the battlefield
 * (e.g. Aesi grants one additional land drop per turn).
 */
// EDHREC cluster 170 — "Each player may play an additional land on each of
// their turns." (Rites of Flourishing): read off every battlefield when the
// caller hands the whole state.
const EACH_PLAYER_EXTRA_LAND_RE = /\beach player may play an additional land on each of their turns\b/i;
export const eachPlayerExtraLandServed = (sentence) => EACH_PLAYER_EXTRA_LAND_RE.test(String(sentence || ''));
const everyBattlefield = state => Object.keys(state || {}).filter(k => /^(?:player|ai\d*)Battlefield$/.test(k)).flatMap(k => state[k] || []);
export const getExtraLandAllowance = (battlefield, state = null) =>
  (battlefield || []).reduce((extra, card) => {
    const entry = TRIGGER_REGISTRY.find(t => t.statics?.extraLands && matchesCard(t, card));
    // A registry entry is an exact override; the printed sentence is read only
    // where there is none, so Aesi is never counted twice.
    return extra + (entry ? entry.statics.extraLands : extraLandsPerTurnOf(card));
  }, 0) + (state ? everyBattlefield(state).filter(c => !c?.phasedOut && EACH_PLAYER_EXTRA_LAND_RE.test(String(c?.rulesText || ''))).length : 0);

/**
 * 0.7.20 ZD — "You may play an additional land on each of your turns."
 * (Icetill Explorer, The Gitrog Monster, Oracle of Mul Daya, Exploration),
 * "two additional lands" (Azusa). Read off the printed text so the static
 * needs no registry entry — the five most-played cards blocked on this
 * sentence had none. Lives in this leaf module (no imports) so statics.js,
 * the compiler's classifier and the coverage report can all ask it without a
 * cycle. Returns the number of EXTRA drops per turn, 0 when unreadable.
 */
const EXTRA_LANDS_RE = /\byou may play (an|two|three) additional lands? (?:on|during) each of your turns\b/i;
const LAND_WORDS = { an: 1, two: 2, three: 3 };
export const extraLandsPerTurnOf = (card) => {
  // EDHREC cluster 119 — Exploration Broodship's is a station band's (3+).
  const m = EXTRA_LANDS_RE.exec(liveStationText(card));
  return m ? (LAND_WORDS[m[1].toLowerCase()] || 0) : 0;
};
/** The shared answer to "is this sentence the extra-land static?" */
export const extraLandStaticServed = (sentence) => EXTRA_LANDS_RE.test(String(sentence || ''));

/**
 * 0.7.22 ZM — "You may play lands from your graveyard." (Ramunap Excavator,
 * Crucible of Worlds, Icetill Explorer, Conduit of Worlds, Ancient
 * Greenwarden). A static permission, read off the printed text like the
 * extra-land one above and consulted by the ghost hand, the player's land
 * play and the AI's PLAY_LAND. Same leaf, same reason.
 */
const LANDS_FROM_GRAVEYARD_RE = /\byou may play (?:lands|land cards) from your graveyard\b/i;
export const graveyardLandPlayServed = (sentence) => LANDS_FROM_GRAVEYARD_RE.test(String(sentence || ''));
export const canPlayLandsFromGraveyard = (battlefield) =>
  (battlefield || []).some(c => LANDS_FROM_GRAVEYARD_RE.test(String(c?.rulesText || '')));

/**
 * 0.8.0 S6 — "You may play lands from the top of your library." (Oracle of
 * Mul Daya, Courser of Kruphix; the land half of Bolas's Citadel's "play
 * lands and cast spells"). The same permission shape as the graveyard one,
 * over the library's top card. Its companions — "Play with the top card of
 * your library revealed" and "You may look at the top card of your library
 * any time" — are information statics: the engine keeps no hidden
 * information from either seat's own reader, so they are served by the
 * library's top card being SHOWN (the ghost hand lists it, the prompt names
 * it) and claimed as statics on that basis.
 */
// EDHREC cluster 176 — and "… and cast Bird spells …" (Traveling Chocobo).
// EDHREC cluster 304 — and Glarb's "spells with mana value 4 or greater", and
// Fortune Teller's Talent's "play cards" (lands among them).
const LANDS_FROM_TOP_RE = /\byou may play (?:lands(?: and cast (?:[A-Z][a-z]+ )?spells(?: with mana value \d+ or greater)?)?|cards) from the top of your library\b/i;
const TOP_REVEALED_RE = /\b(?:play with the top card of your library revealed|you may look at the top card of your library any time)\b/i;
export const topLandPlayServed = (sentence) => LANDS_FROM_TOP_RE.test(String(sentence || ''));
export const topRevealedServed = (sentence) => TOP_REVEALED_RE.test(String(sentence || ''));
// EDHREC cluster 219 — a line conditioned on the source being attached (The
// Reality Chip) grants it only while it is.
// EDHREC cluster 262 — and Crystal Skull's historic lands, for a historic `card`.
const HISTORIC_FROM_TOP_RE = /^you may play historic lands and cast historic spells from the top of your library\b/i;
// EDHREC cluster 304 — a Class's lines up to its level, and "As long as you've
// cast a spell this turn" asked of the game when the caller hands it over.
export const canPlayLandsFromTop = (battlefield, card = null, { state = null, controller = null } = {}) =>
  (battlefield || []).some(c => classGatedLines(c).some(line => LANDS_FROM_TOP_RE.test(line) &&
    (!/^as long as .+? is attached to a creature,/i.test(line.trim()) || !!c.attachedTo) &&
    (!/^as long as you['’]ve cast a spell this turn,/i.test(line.trim()) || (Number(state?.spellsCastThisTurn?.[controller]?.all) || 0) > 0) ||
    !!card && HISTORIC_FROM_TOP_RE.test(line.trim()) && /\b(?:artifact|legendary|saga)\b/i.test(card.typeLine || '')));
export const topCardRevealed = (battlefield) =>
  (battlefield || []).some(c => TOP_REVEALED_RE.test(String(c?.rulesText || '')) || LANDS_FROM_TOP_RE.test(String(c?.rulesText || '')));

/**
 * 0.8.0 S7 — the untap-step statics, read by gameEngine's untap step off the
 * printed text (the same leaf the land-play permissions use):
 *   "This artifact doesn't untap during your untap step."   (Mana Vault, the Monoliths)
 *   "Untap this artifact during each other player's untap step."  (Bender's Waterskin)
 * A permanent that has lost its abilities untaps normally; the untap step
 * asks `hasLostAllAbilities` itself before asking these.
 */
const STAYS_TAPPED_RE = /\bthis (?:artifact|creature|permanent|land|enchantment) doesn't untap during your untap step\b/i;
const UNTAPS_ON_OTHERS_RE = /\buntap this (?:artifact|creature|permanent|land) during each other player's untap step\b/i;
// EDHREC — Seedborn Muse / Murkfiend Liege's whole-board form: "Untap all
// permanents you control during each other player's untap step." — and the
// class forms, Unwinding Clock's "Untap all artifacts you control during each
// other player's untap step" (the untap step reads the class word).
// EDHREC cluster 170 — and "Untap each creature you control …" (Dazzling Theater).
// EDHREC cluster 282 — and a colour-qualified class: Murkfiend Liege's "all
// green and/or blue creatures you control" (`untapsAllColorsOf`).
const UNTAPS_ALL_ON_OTHERS_RE = /^untap (?:all|each) (?:((?:white|blue|black|red|green)(?:(?:,| and\/or| or| and) (?:white|blue|black|red|green))*) )?(permanents?|artifacts?|creatures?|lands?) you control during each other player['’]s untap step\.?$/i;
// EDHREC cluster 334 — "As long as there are four or more quest counters on
// this enchantment, untap all creatures you control during each other
// player's untap step." (Quest for Renewal): the class only while the source
// holds that many counters.
const COUNTER_GATE_RE = /^as long as there are (\w+) or more ([\w+/-]+) counters on this (?:enchantment|artifact|creature|permanent), (.+)$/i;
const GATE_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const gatedLine = (line, card = null) => {
  const text = String(line || '').trim(), m = text.match(COUNTER_GATE_RE);
  if (!m) return text;
  const need = GATE_WORDS[m[1].toLowerCase()] ?? Number(m[1]);
  if (!Number.isFinite(need)) return null;
  if (!card) return m[3];
  const counters = card.counters && typeof card.counters === 'object' ? Number(card.counters[m[2].toLowerCase()]) || 0 : 0;
  return counters >= need ? m[3] : null;
};
export const untapsAllOnOthersServed = (sentence) => UNTAPS_ALL_ON_OTHERS_RE.test(gatedLine(sentence) || '');
/** The class word ('permanents' | 'artifacts' | 'creatures' | 'lands') the card untaps at each other player's untap step, or null. */
export const untapsAllDuringOthersUntap = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = (gatedLine(line, card) || '').match(UNTAPS_ALL_ON_OTHERS_RE);
    if (m) return m[2].toLowerCase().replace(/s?$/, 's');
  }
  return null;
};
/** The colours that class is limited to ([] when none): Murkfiend Liege's green and/or blue. */
export const untapsAllColorsOf = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = (gatedLine(line, card) || '').match(UNTAPS_ALL_ON_OTHERS_RE);
    if (m) return m[1] ? m[1].toLowerCase().match(/white|blue|black|red|green/g) : [];
  }
  return [];
};
export const staysTappedServed = (sentence) => STAYS_TAPPED_RE.test(String(sentence || ''));
// EDHREC cluster 553 — Bombur, Gentle Dreamer: "Bombur doesn't untap during
// your untap step unless you have an enduring story." — the untap step asks
// its controller's enduring story (engine/storied.js).
const STORY_STAYS_TAPPED_RE = /^(this creature|[A-Z][\w' ,-]*?) doesn['’]t untap during your untap step unless you have an enduring story\.?$/;
export const storyStaysTappedServed = (sentence, card = null) => { const m = String(sentence || '').trim().match(STORY_STAYS_TAPPED_RE);
  return !!m && (m[1] === 'this creature' || !card || selfNamesOf(card).includes(m[1])); };
export const staysTappedUnlessStory = (card) => String(card?.rulesText || '').split('\n').some(line => storyStaysTappedServed(line, card));
// EDHREC cluster 167 — Intruder Alarm's "Creatures don't untap during their
// controllers' untap steps": every seat's permanents of the class stay tapped.
// EDHREC cluster 176 — and "Creatures with power 3 or greater …" (Meekstone):
// the class word carries the power floor as "creatures>=3".
const UNTAP_LOCK_RE = /^(creatures|artifacts|lands|permanents)(?: with power (\d+) or greater)? don['’]?t untap during their controllers['’]? untap steps\.?$/i;
export const untapLockServed = (sentence) => UNTAP_LOCK_RE.test(String(sentence || '').trim());
/** The class word a card locks at every untap step, or null. */
export const untapLockClassOf = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = line.trim().match(UNTAP_LOCK_RE);
    if (m) return m[2] ? `${m[1].toLowerCase()}>=${m[2]}` : m[1].toLowerCase();
  }
  return null;
};
export const untapsOnOthersServed = (sentence) => UNTAPS_ON_OTHERS_RE.test(String(sentence || ''));
export const staysTappedInUntap = (card) => STAYS_TAPPED_RE.test(String(card?.rulesText || ''));
export const untapsDuringOthersUntap = (card) => UNTAPS_ON_OTHERS_RE.test(String(card?.rulesText || ''));

/**
 * 0.8.0 S11 — "~ attacks each combat if able." (Toski, Bearer of Secrets;
 * Chaos Dragon). A static the attack declaration reads: an able creature
 * with this text is declared whether or not it was named. The name form and
 * the "this creature" form are both printed.
 */
// EDHREC cluster 333 — and "attacks or blocks each combat if able" (Khârn the
// Betrayer), whose block half engine/blockRequirements.js reads.
const MUST_ATTACK_RE = /\b(?:this creature|[A-Z][\w' ,-]*?) attacks (?:or blocks )?each combat if able\b/;
const MUST_BLOCK_RE = /\b(?:this creature|[A-Z][\w' ,-]*?) (?:attacks or )?blocks each combat if able\b/;
// EDHREC cluster 63 — "Other Goblin creatures you control attack each combat
// if able" (Goblin Rabblemaster): a static about the OTHER creatures of a
// type, read by the same declaration.
const OTHERS_MUST_ATTACK_RE = /\bother ([A-Z][\w-]*) creatures you control attack each combat if able\b/i;
// EDHREC cluster 152 — the claim covers the sentence's sibling restrictions
// too, and only those the engine reads (engine/selfRestrictions.js: Alexios'
// "can't be sacrificed, and can't attack its owner"); an unread sibling
// leaves the sentence unclaimed rather than silently dropped.
const MUST_ATTACK_SIBLINGS_RE = /^(?:,? (?:and )?can['’]t (?:be sacrificed|attack its owner))*\.?$/i;
export const mustAttackServed = (sentence) => {
  const text = String(sentence || '').trim();
  const m = MUST_ATTACK_RE.exec(text);
  if (m) return MUST_ATTACK_SIBLINGS_RE.test(text.slice(m.index + m[0].length));
  return OTHERS_MUST_ATTACK_RE.test(text);
};
export const othersMustAttackTypeOf = (card) => { const m = String(card?.rulesText || '').replace(/\([^()]*\)/g, '').match(OTHERS_MUST_ATTACK_RE); return m ? m[1] : null; };
export const mustAttackEachCombat = (card) => MUST_ATTACK_RE.test(String(card?.rulesText || '').replace(/\([^()]*\)/g, ''));
/** EDHREC cluster 333 — a printed requirement on the creature's own block. */
export const mustBlockEachCombat = (card) => MUST_BLOCK_RE.test(String(card?.rulesText || '').replace(/\([^()]*\)/g, ''));

/** Whether a card has a registry-known trigger for the given event. */
export const hasRegisteredTrigger = (event, card) =>
  TRIGGER_REGISTRY.some(entry => entry.event === event && matchesCard(entry, card));

/**
 * 0.7.6 V5 — may this entry fire because SOMETHING ELSE did the thing?
 *
 * An observed event asks two different questions of the registry: "did the
 * subject's own trigger fire" (the subject half) and "is this listener
 * watching what just happened to somebody else" (the observer half). Only the
 * second is an OBSERVER, and the discriminator is already in the data: every
 * observer entry in this file declares a `when` filter that reasons about the
 * subject (Blood Artist, Zulaport, the four cast taxes), while every
 * self-trigger entry has none (Avenger's etb, Lathril's combat damage).
 *
 * Without this split the observer loop fired a listener's OWN enters-trigger
 * whenever anything else entered: measured, a plain Grizzly Bears entering
 * made Avenger of Zendikar create a Plant, and once tokens gained their own
 * etb (0.7.6 V4) that became a chain, one Plant per token per entry.
 */
export const hasRegisteredObserverTrigger = (event, card) =>
  TRIGGER_REGISTRY.some(entry =>
    entry.event === event && matchesCard(entry, card) && !!entry.when);

/**
 * Intervention ("unless … pays") entry for a listener card, with its `when`
 * filter applied against the event ctx. Returns the entry or null.
 */
export const getInterventionEntry = (event, card, ctx = {}) =>
  TRIGGER_REGISTRY.find(entry =>
    entry.event === event && entry.intervention && matchesCard(entry, card) &&
    (!entry.when || entry.when(ctx))) || null;

/** Look an intervention entry back up by its card name (requests store names,
 * not functions, so undo's JSON snapshots stay clean). */
export const getInterventionByName = (name) =>
  TRIGGER_REGISTRY.find(entry => entry.intervention && name && matchesCard(entry, { name })) || null;

// ---------------------------------------------------------------------------
// 0.4.2 Y5 — compiling an intervention from oracle text
// ---------------------------------------------------------------------------
//
// The three entries above are hand-written cards, which is what 0.3.0 set out
// to stop doing. The MACHINERY is already generic — `events.js` only wants
// `{ cost, prompt, onPay, onDecline }` — so what was missing is a reader.
//
// The shape, as printed:
//
//   Whenever an opponent casts <filter> spell[ each turn], <effect>
//   unless that player pays <cost>.
//
// Esper Sentinel adds two things no card here needed before: "their FIRST
// noncreature spell each turn" (a per-turn count, which `spellsCastThisTurn`
// now carries) and a cost of "{X}, where X is this creature's power" (read off
// the listener at fire time, so a pumped Sentinel really does tax more).
//
// Anything it cannot read returns null and the card keeps falling through to
// the enactor. An intervention that misreads its own cost is worse than none:
// it charges the wrong player the wrong amount for a spell they already cast.
const INTERVENTION_RE =
  /whenever an opponent casts (?:their\s+)?(first\s+)?(noncreature\s+|creature\s+|artifact\s+|instant or sorcery\s+)?spell(?:\s+each turn)?,\s*(.+?)\s+unless that player pays\s+(.+?)\.?$/i;

/** "{2}" → 2 · "{X}, where X is this creature's power" → power of the source. */
const parseInterventionCost = (raw, listener) => {
  const text = String(raw || '').trim();
  const fixed = text.match(/^\{(\d+)\}$/);
  if (fixed) return parseInt(fixed[1], 10);
  if (/^\{X\},?\s*where X is this creature'?s power$/i.test(text)) {
    const p = parseInt(listener?.power, 10);
    return Number.isFinite(p) ? Math.max(0, p) : null;
  }
  return null;
};

/** The effect half — only shapes the mutation vocabulary already covers. */
const parseInterventionEffect = (raw) => {
  const text = String(raw || '').trim().toLowerCase();
  const draw = text.match(/^draw (a|one|two|three|\d+) cards?$/);
  if (draw) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[draw[1]] ?? parseInt(draw[1], 10);
    return Number.isFinite(n)
      ? { describe: `draw${n === 1 ? ' a card' : ` ${n} cards`}`, mutate: (side) => [{ type: 'DRAW_CARDS', controller: side, amount: n }] }
      : null;
  }
  if (/^creates? a treasure token$/.test(text)) {
    return {
      describe: 'create a Treasure token',
      mutate: (side) => [{
        type: 'CREATE_TOKEN', controller: side, name: 'Treasure',
        typeLine: 'Token Artifact — Treasure', power: null, toughness: null, amount: 1,
        rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.', custom: true
      }]
    };
  }
  return null;
};

/**
 * An intervention entry compiled from `card`'s own text, or null.
 * Same shape the registry entries use, so `events.js` needs no new branch.
 */
// EDHREC cluster 272 — Wandering Archaic: "Whenever an opponent casts an
// instant or sorcery spell, they may pay {2}. If they don't, you may copy
// that spell. You may choose new targets for the copy." The same actor's
// choice as the taxes above; declined, a copy trigger for that spell goes on
// the stack (mutations.js STACK_SPELL_COPY) and its controller may copy it.
const MAY_PAY_COPY_RE =
  /whenever an opponent casts an? (noncreature |creature |artifact |instant or sorcery )?spell, they may pay \{(\d+)\}\. if they don['’]t, you may copy that spell\. you may choose new targets for the copy\.?/i;

/** The cast-filter half every compiled intervention shares. */
const interventionWhen = (filterWord, firstOnly) => {
  const filter = (filterWord || '').trim().toLowerCase();
  return ({ controller, subjectController, subject, state }) => {
    if (subjectController === controller) return false;    // opponents only
    if (filter === 'noncreature' && /\bcreature\b/i.test(subject?.typeLine || '')) return false;
    if (filter === 'creature' && !/\bcreature\b/i.test(subject?.typeLine || '')) return false;
    if (filter === 'artifact' && !/\bartifact\b/i.test(subject?.typeLine || '')) return false;
    if (filter === 'instant or sorcery' && !/\b(instant|sorcery)\b/i.test(subject?.typeLine || '')) return false;
    if (firstOnly) {
      // The cast is already counted (events.js counts before firing), so the
      // FIRST such spell reads exactly 1.
      const counts = state?.spellsCastThisTurn?.[subjectController];
      const n = filter === 'noncreature' ? counts?.noncreature : counts?.all;
      if (n !== 1) return false;
    }
    return true;
  };
};

const compileCopyIntervention = (card, text) => {
  const m = text.match(MAY_PAY_COPY_RE);
  if (!m) return null;
  const cost = parseInt(m[2], 10), name = card?.name || 'This permanent';
  if (!(cost > 0)) return null;
  return {
    event: 'cast',
    when: interventionWhen(m[1], false),
    intervention: {
      cost: { generic: cost },
      prompt: ({ controller }) => `${name}: pay {${cost}} for your spell, or ${labelFor(controller)} may copy it.`,
      onPay: () => [{ type: 'LOG_MESSAGE', message: `[${name}] The tax is paid.` }],
      onDecline: ({ controller, subject }) => [
        { type: 'LOG_MESSAGE', message: `[${name}] Tax declined — ${labelFor(controller)} may copy the spell.` },
        ...(subject?.instanceId ? [{ type: 'STACK_SPELL_COPY', controller, spellId: subject.instanceId, sourceName: name, sourceId: card?.instanceId || null }] : [])
      ]
    }
  };
};

// EDHREC cluster 412 — Kazuul, Tyrant of the Cliffs: "Whenever a creature an
// opponent controls attacks, if you're the defending player, create a 3/3 red
// Ogre creature token unless that creature's controller pays {3}." The same
// actor's choice as a cast tax, on the attack event: the attacking creature's
// controller pays, or the defending player gets the token.
const ATTACK_TAX_RE =
  /whenever a creature an opponent controls attacks, if you['’]re the defending player, create an? (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) creature token unless that creature['’]s controller pays \{(\d+)\}\.?/i;
const compileAttackTax = (card, text) => {
  const m = text.match(ATTACK_TAX_RE);
  if (!m) return null;
  const cost = parseInt(m[5], 10), name = card?.name || 'This permanent';
  if (!(cost > 0)) return null;
  const token = { type: 'CREATE_TOKEN', name: `${m[4]} Token`, typeLine: `Token Creature — ${m[4]}`, power: Number(m[1]), toughness: Number(m[2]),
    color: m[3].toLowerCase(), amount: 1, rulesText: `${m[1]}/${m[2]} ${m[3].toLowerCase()} ${m[4]} creature token.`, custom: true };
  return {
    event: 'attack',
    when: ({ controller, subjectController, defender }) => subjectController !== controller && defender === controller,
    intervention: {
      cost: { generic: cost },
      prompt: ({ controller, subject }) => `${name}: pay {${cost}} for "${subject?.name || 'your attacker'}", or ${labelFor(controller)} creates a ${m[1]}/${m[2]} ${m[4]} token.`,
      onPay: () => [{ type: 'LOG_MESSAGE', message: `[${name}] The tax is paid.` }],
      onDecline: ({ controller }) => [{ type: 'LOG_MESSAGE', message: `[${name}] Tax declined — ${labelFor(controller)} creates a ${m[1]}/${m[2]} ${m[4]} token.` },
        { ...token, controller }]
    }
  };
};

export const compileIntervention = (card) => {
  const text = String(card?.rulesText || '').replace(/\([^)]*\)/g, ' ');
  const m = text.match(INTERVENTION_RE);
  if (!m) return compileCopyIntervention(card, text) || compileAttackTax(card, text);
  const [, firstOnly, filterWord, effectRaw, costRaw] = m;

  const cost = parseInterventionCost(costRaw, card);
  if (cost === null || cost <= 0) return null;      // a free tax is not a tax
  const effect = parseInterventionEffect(effectRaw);
  if (!effect) return null;

  const name = card?.name || 'This permanent';

  return {
    event: 'cast',
    when: interventionWhen(filterWord, firstOnly),
    intervention: {
      cost: { generic: cost },
      prompt: ({ controller }) =>
        `${name}: pay {${cost}} for your spell, or ${labelFor(controller)} will ${effect.describe}.`,
      onPay: () => [{ type: 'LOG_MESSAGE', message: `[${name}] The tax is paid.` }],
      onDecline: ({ controller }) => [
        { type: 'LOG_MESSAGE', message: `[${name}] Tax declined — ${labelFor(controller)} will ${effect.describe}.` },
        ...effect.mutate(controller)
      ]
    }
  };
};
