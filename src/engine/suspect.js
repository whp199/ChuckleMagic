// EDHREC cluster 237 — suspect (CR 701.60). A suspected creature has menace
// and "This creature can't block" (statics.js) for as long as it is
// suspected: until it leaves the battlefield (the zone-change scrub,
// mutations.js) or an effect says it is no longer suspected. The
// designation is the object's `suspected` stamp; suspecting a suspected
// creature changes nothing.

// The creatures a suspect may be aimed at: the printed filters.
const FILTER_RE = /^creature(?: you control| an opponent controls| you don't control)?$/;

/**
 * The atom for one sentence, or null:
 * - "Suspect it" / "that creature": the object the ability already names —
 *   its target, else the event's subject (the creature entering, returned or
 *   taken by the same ability);
 * - "Suspect this creature" / "enchanted creature" (an Aura's host);
 * - "Suspect [up to one] [other] target <creature filter>": the ability's
 *   target (`targetMin: 0` for "up to one");
 * - "All suspected creatures are no longer suspected" (Absolving Lammasu).
 */
export const suspectAtom = (sentence) => {
  const text = String(sentence || '').trim().replace(/\.$/, '');
  if (/^all suspected creatures are no longer suspected$/i.test(text)) return { kind: 'unsuspectAll', raw: text };
  const m = /^suspect (.+)$/i.exec(text);
  if (!m) return null;
  const phrase = m[1].trim().toLowerCase();
  if (/^(?:it|that creature)$/.test(phrase)) return { kind: 'suspect', scope: 'it', raw: text };
  if (phrase === 'this creature') return { kind: 'suspect', scope: 'self', raw: text };
  if (phrase === 'enchanted creature') return { kind: 'suspect', scope: 'host', raw: text };
  const t = phrase.match(/^(up to one )?(?:(another|other) )?target (.+)$/);
  if (!t || !FILTER_RE.test(t[3])) return null;
  return { kind: 'suspect', target: `${t[2] ? 'another ' : ''}${t[3]}`, ...(t[1] ? { targetMin: 0 } : {}), raw: text };
};

/**
 * Whole effects that branch on the designation:
 * - Agrus Kos: "Choose up to one target creature. If it's suspected, exile
 *   it. Otherwise, suspect it.";
 * - Repeat Offender: "If this creature is suspected, put a +1/+1 counter on
 *   it. Otherwise, suspect it.".
 */
export const suspectBranchOf = (text) => {
  const t = String(text || '').trim();
  if (/^choose up to one target creature\. If it['’]s suspected, exile it\. Otherwise, suspect it\.?$/i.test(t))
    return { kind: 'suspectOrExile', target: 'creature', targetMin: 0, raw: t };
  if (/^If this creature is suspected, put a \+1\/\+1 counter on it\. Otherwise, suspect it\.?$/i.test(t))
    return { kind: 'suspectOrCounter', raw: t };
  return null;
};
