// "As ~ enters, choose …" — CR 614.12. 0.5.0 B2.
//
// This is a REPLACEMENT effect, not a triggered ability, and the distinction
// is the whole reason it lives here rather than on the trigger bus:
//
//   * a trigger uses the stack, can be responded to, and leaves a window in
//     which Cavern of Souls is on the battlefield with no chosen type;
//   * an as-enters choice is applied AS the permanent enters, so that window
//     does not exist.
//
// So it is stamped inside `enterBattlefield`, the single battlefield-entry
// path, right beside `seedEnterCounters` — which is CR 614.1c and has been
// doing exactly this since 0.2.x.
//
// ---------------------------------------------------------------------------
// How the player gets asked, given that enterBattlefield is synchronous
// ---------------------------------------------------------------------------
//
// It cannot await a prompt: it is a pure function called from a dozen sites.
// So the card is stamped with a deterministic default AND a
// `pendingAsEntersChoice` is left on state for the component layer to service
// — the same shape `pendingDiscardRequest` has used since 0.3.3 U2.
//
// That ordering matters: the permanent is NEVER on the battlefield without a
// chosen value, and the player changes it rather than supplying it from
// nothing. A default that can be corrected is a very different thing from the
// engine quietly deciding, which is what 0.4.3 existed to stop.

// Architecture rule 12: match BOTH oracle templatings, forever — the offline
// fallback and old saves carry the pre-2024 "enters the battlefield" wording.
const CREATURE_TYPE = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a creature type\b/i;
const COLOR = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a color\b/i;
// 0.6.5 K2 — a NAMED mode: "As this enchantment enters, choose Khans or
// Dragons." Unlike the two above, the options are printed on the card rather
// than drawn from a fixed list, and the answer gates which of the card's
// abilities exist at all (see `abilityIsLive`). Outpost Siege is the corpus
// card; the shape is the same one Sagas and Classes use one rung over.
const MODE = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose ([A-Za-z]+) or ([A-Za-z]+)\b/i;

export const COLORS = ['White', 'Blue', 'Black', 'Red', 'Green'];

/** What this card asks as it enters, or null. */
export const asEntersChoice = (card) => {
  const text = String(card?.rulesText || '');
  if (CREATURE_TYPE.test(text)) return { kind: 'creatureType' };
  if (COLOR.test(text)) return { kind: 'color' };
  const mode = MODE.exec(text);
  // Checked LAST: "choose a color" would also satisfy a loose two-word read,
  // and the two above own their wordings.
  if (mode) return { kind: 'mode', options: [mode[1], mode[2]] };
  return null;
};

/**
 * Creature types worth offering, drawn from what that side actually has.
 *
 * Offering the whole 250-entry creature-type list would be unusable, and
 * offering a fixed handful would be wrong for most decks. What a player wants
 * to name is nearly always a type already in their deck.
 */
export const creatureTypeOptions = (state, side) => {
  const zones = side === 'player'
    ? ['playerBattlefield', 'playerHand', 'playerLibrary', 'playerGraveyard']
    : ['aiBattlefield', 'aiHand', 'aiLibrary', 'aiGraveyard'];

  const counts = new Map();
  zones.forEach(z => (state?.[z] || []).forEach(c => {
    const line = String(c?.typeLine || '');
    if (!/creature/i.test(line)) return;
    // "Legendary Creature — Elf Noble" → ["Elf", "Noble"]
    const dash = line.split(/[—-]/)[1];
    if (!dash) return;
    dash.trim().split(/\s+/).forEach(t => {
      const type = t.replace(/[^A-Za-z']/g, '');
      if (type.length > 1) counts.set(type, (counts.get(type) || 0) + 1);
    });
  }));

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  // A deck with no creatures still has to be able to answer.
  return ranked.length > 0 ? ranked.slice(0, 8) : ['Human', 'Elf', 'Goblin', 'Zombie'];
};

/**
 * The default, and the AI's answer — the same function, deliberately.
 *
 * The most common creature type that side owns, or the colour it has most of.
 * Not clever, but reproducible, which is what a scripted game needs, and it is
 * the right answer far more often than not: you name the type your deck is
 * built around.
 */
export const defaultAsEntersAnswer = (state, side, kindOrChoice) => {
  // 0.6.5 K2 — accepts the whole choice now, because a named mode's options are
  // printed on the CARD and cannot be derived from the kind alone. A bare kind
  // string still works, so the older call sites are unchanged.
  const choice = typeof kindOrChoice === 'string' ? { kind: kindOrChoice } : (kindOrChoice || {});
  const kind = choice.kind;
  // A mode has no "most common" to reason from — the two options are equal
  // rules objects and the card gives no basis to prefer either. First printed
  // is the reproducible answer, and the player is prompted to change it.
  if (kind === 'mode') return (choice.options || [])[0] || null;
  if (kind === 'creatureType') return creatureTypeOptions(state, side)[0];

  const zones = side === 'player'
    ? ['playerBattlefield', 'playerHand', 'playerLibrary']
    : ['aiBattlefield', 'aiHand', 'aiLibrary'];
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  zones.forEach(z => (state?.[z] || []).forEach(c => {
    String(c?.manaCost || '').replace(/\{([WUBRG])\}/g, (_, p) => { pips[p] += 1; return ''; });
  }));
  const best = Object.entries(pips).sort((a, b) => b[1] - a[1])[0];
  const NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  return best && best[1] > 0 ? NAMES[best[0]] : 'Green';
};

/** Stamp the chosen value onto the card. */
export const withAsEntersChoice = (card, kind, answer) => {
  if (!kind || !answer) return card;
  if (kind === 'creatureType') return { ...card, chosenType: answer };
  if (kind === 'mode') return { ...card, chosenMode: answer };
  return { ...card, chosenColor: answer };
};

/** What a permanent chose as it entered, if anything. */
export const chosenValueOf = (card) =>
  card?.chosenType || card?.chosenColor || card?.chosenMode || null;
