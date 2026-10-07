import {canTransform} from './transform';
// Token copies (0.7.1 Q1). One place that answers "what does a token copy of
// this permanent look like?".
//
// Before this module the answer was written out by hand at THREE call sites,
// each rebuilding the same six-field literal:
//
//   abilities.js  `case 'tokenCopyOfSubject'`  (0.6.0 E8, Mirrorworks)
//   mutations.js  the Squad ETB                 (0.6.2 G5)
//   triggers.js   Scute Swarm's registry entry  (hardcoded, see below)
//
// Three copies of one rule is how a rule drifts — 0.5.1's first lesson, and the
// reason `extraTriggerTimes` and `advanceStepFrom` were funnelled. Nothing here
// changes what those sites produce; it gives them one definition to share
// before 0.7.1 adds four more callers.
//
// This module deliberately imports NOTHING. Both `abilities.js` and
// `mutations.js` need it and neither imports the other; routing through
// `mutations.js` would have closed the loop
// abilities → mutations → events → abilityTriggers → abilities.

/**
 * The CREATE_TOKEN mutation for a token copy of `source`.
 *
 * WHAT IT COPIES: name, type line, mana cost/value, printed keywords,
 * printed power/toughness, colour, rules
 * text — and the art (0.7.3 S6: a copy that renders as a CSS placeholder
 * frame reads as a different object than the thing it copies). That is the copiable set this engine can carry today, and the parts it
 * DROPS are dropped correctly rather than by omission — counters, `tempPower`,
 * `tempToughness`, granted-flag booleans and control are all separate fields on
 * the card object (`getStats` keeps `card.power` printed and adds counters,
 * temp deltas and statics only on READ), so lifting `source.power` is
 * CR 707-faithful for P/T.
 *
 * WHAT IT DOES NOT COPY BY RULE, corrected in 0.9.2:
 *  · as-enters choices (`chosenType`, `chosenColor`). This entry used to sit
 *    in the list above, reading "which CR 707.2 says ARE copiable" — the wrong
 *    direction, and it closed the second of the two routes to a chosen type
 *    while the entry funnel had closed the first. The CONCLUSION has been right
 *    since that fix; the stated REASON was wrong twice, so here is the rule as
 *    it is actually printed, read off the Comprehensive Rules effective
 *    2026-08-07 rather than recalled. CR 707.2's copiable values are the
 *    printed values "as modified by other copy effects, by its face-down
 *    status, and by 'as . . . enters' and 'as . . . is turned face up'
 *    abilities that set power and toughness (and may also set additional
 *    characteristics)". THE GATE IS POWER AND TOUGHNESS — not characteristics
 *    in general, which is what the two earlier glosses here said. CR 613.2a
 *    says it a second time on its own authority: those abilities "generate
 *    copiable effects if they set power and toughness, even if they also
 *    define other characteristics". "As this enters, choose a creature type"
 *    sets neither power nor toughness, so it generates no copiable effect at
 *    all and the choice is not copiable.
 *
 *    The misquote was not merely imprecise, it argued the wrong way: a chosen
 *    type DOES reach a characteristic in this engine (`effectiveTypeLine` adds
 *    it in layer 4), so on the wording "abilities that set characteristics"
 *    one could have argued the choice across. On the printed wording one
 *    cannot. And the parenthetical is the reason the gate is worded that way:
 *    an ability may set additional characteristics and still be copiable, but
 *    ONLY if it sets P/T too.
 *
 *    The authority for what this engine does is CR 614.12's own worked
 *    example, which is about a TOKEN — stronger evidence than the Adaptive
 *    Automaton rulings an earlier draft of this comment cited for it, which do
 *    not mention copies at all:
 *      "Voice of All says 'As this creature enters, choose a color' … An
 *       effect creates a token that's a copy of Voice of All. As that token
 *       is created, the token's controller chooses a color for it."
 *    So the split this engine implements:
 *      – a permanent that ENTERS as a copy makes its OWN choice as it enters,
 *        so the token is asked (or stamped by policy) by `stampEntering`, the
 *        shared entry chain the token minter now runs;
 *      – a permanent that BECOMES a copy while already on the battlefield does
 *        not enter, so no "as … enters" replacement applies to it at all: CR
 *        614.1c/614.12 are about a permanent ENTERING, and CR 707.4 says the
 *        change "doesn't cause enters-the-battlefield … abilities to
 *        trigger". It gets no choice and no chosen type (`BECOME_COPY` copies
 *        neither, and nothing prompts).
 *    Inheriting the source's answer would be wrong in both halves.
 *  · its own ETB, which is not this module's to give: `mutations.js`
 *    CREATE_TOKEN fires one `etb` per token (0.7.6 V4) after the mint.
 *
 * A missing source returns null rather than a token of nothing — silence is the
 * safe answer, and every caller already branches on it.
 */
export const tokenCopySpec = (source, { controller, amount = 1, copyingSpell = false } = {}) => {
  if (!source) return null;
  if (source.bestowOriginal && !copyingSpell) source = { ...source, ...source.bestowOriginal };
  // 0.7.10 Y1 — the PRINTED values, which is what a copy takes (CR 707.2).
  // The `original*` stamps are how this engine records "a durational effect
  // changed me": crew (0.7.0 P7) writes originalTypeLine, animation
  // (ANIMATE_PERMANENT) writes all three. Reading the LIVE fields minted a
  // token that was permanently a crewed Vehicle — or, once animation existed,
  // a permanent 4/4 Sol Ring — with no stamp of its own, so nothing could ever
  // restore it. Neither crew nor animation is copiable, and a token's line is
  // written once at creation with no layer to thread.
  // 0.8.4 S16 — except a source that IS an until-end-of-turn copy (a Cursed
  // Mirror being Grave Titan): a copy effect is part of the copiable values
  // (CR 707.3), so its live values are what a copy of it takes.
  // `temporaryCopy` is the discriminator; applyCloneOnto reads it the same way.
  const live = !!source.temporaryCopy;
  const printedType = String((live ? source.typeLine : source.originalTypeLine ?? source.typeLine) ?? '');
  const printedPower = !live && source.originalPower !== undefined ? source.originalPower : source.power;
  const printedToughness = !live && source.originalToughness !== undefined ? source.originalToughness : source.toughness;
  return {
    type: 'CREATE_TOKEN',
    controller,
    name: source.name,
    ...(source.cardFaces ? {cardFaces:source.cardFaces} : {}),
    ...(source.layout ? {layout:source.layout} : {}),
    ...(canTransform(source)?{transformingToken:true,transformFaceIndex:source.transformFaceIndex||0,
      ...(source.transformFront?{transformFront:source.transformFront}:{})}:{}),
    ...(copyingSpell && source.bestowed ? { bestowed: true, bestowOriginal: { ...source.bestowOriginal } } : {}),
    // A copy of a token is still a token, and must not become "Token Token …".
    typeLine: /^token\b/i.test(printedType) ? printedType : `Token ${printedType}`.trim(),
    power: printedPower ?? null,
    toughness: printedToughness ?? null,
    color: source.color || '',
    ...(source.manaCost !== undefined ? { manaCost: source.manaCost } : {}),
    ...(source.cmc !== undefined ? { cmc: source.transformFaceIndex===1&&!canTransform(source)?0:source.cmc } : {}),
    ...(Array.isArray(source.colors) ? { colors: [...source.colors] } : {}),
    ...(Array.isArray(source.keywords) ? { keywords: [...source.keywords] } : {}),
    rulesText: source.rulesText || '',
    ...(source.copyAddedAbilities?.length ? {copyAddedAbilities:[...source.copyAddedAbilities]} : {}),
    imageUrl: source.imageUrl || '',
    // 0.9.2 — PRINTED LOYALTY, a copiable value (CR 707.2) that the mint had
    // no field for. A token copy of a planeswalker therefore reached the
    // battlefield with no loyalty counters at all, and `hasKnownLoyalty` reads
    // that as "we never learned its loyalty" rather than zero — so the SBA
    // sweep left it alone forever, which is the immortal walker
    // planeswalkers.js's own header warns about. `withStartingLoyalty` in the
    // shared entry chain stamps it now; this is the value it stamps from.
    ...(source.loyalty !== undefined && source.loyalty !== null ? { loyalty: source.loyalty } : {}),
    amount,
    custom: true
  };
};

/** Embalm/eternalize exceptions become copiable values of the new token. */
export const graveyardTokenCopySpec = (source,controller,{eternalize}) => {
  const copy=tokenCopySpec(source,{controller});
  if(!copy)return null;
  const hasZombie=/\bZombie\b/i.test(copy.typeLine.split('—')[1]||'');
  // EDHREC cluster 363 — marked embalmed, for Vizier of Many Faces' rider.
  return {...copy,manaCost:'',cmc:0,colors:[eternalize?'B':'W'],color:eternalize?'black':'white',...(eternalize?{}:{embalmed:true}),
    typeLine:hasZombie?copy.typeLine:copy.typeLine.includes('—')?`${copy.typeLine} Zombie`:`${copy.typeLine} — Zombie`,
    ...(eternalize?{power:4,toughness:4}:{})};
};

/**
 * Add card types to a type line, before the em dash so subtypes and supertypes
 * survive: "Token Creature — Satyr" + Artifact -> "Token Artifact Creature —
 * Satyr". Idempotent per type.
 *
 * 0.7.1 Q3 — this is what serves an "except it's an <X> in addition to its
 * other types" rider on a token copy, and note why it is REAL here where the
 * same phrase on an Aura (0.7.0 P6 `addedTypes`) is not: a minted token's type
 * line is written once, at creation, and every consumer reads it as the
 * printed line. There is no layer to thread and nothing to restore.
 */
export const addTypesToLine = (typeLine, types = []) => {
  const line = String(typeLine || '');
  const dash = line.indexOf('—');
  const head = dash === -1 ? line : line.slice(0, dash).trim();
  const tail = dash === -1 ? '' : ` ${line.slice(dash)}`;
  const missing = types.filter(t =>
    !new RegExp(`\\b${String(t).replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}\\b`, 'i').test(head));
  if (missing.length === 0) return line;
  // A copy's added types go before "Creature" the way Wizards prints them
  // ("Artifact Creature"), which keeps the line readable in the UI.
  const words = head.split(/\s+/).filter(Boolean);
  const at = words.findIndex(w => /^creature$/i.test(w));
  const insertAt = at === -1 ? words.length : at;
  words.splice(insertAt, 0, ...missing);
  return `${words.join(' ')}${tail}`.trim();
};
