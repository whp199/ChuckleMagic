// EDHREC cluster 536 — prevention shields, read as printed (CR 615):
//
//   "Prevent all (combat) damage that would be dealt to <A> (this turn)."
//   "… dealt by <B> …", "… dealt to <A> by <B> …", "… dealt to and dealt by <C> …"
//
// with "this turn" (an effect that lasts the turn), "Until your next turn, …"
// (it lasts until its controller's next turn begins), or neither (a static
// line; "During your turn, …" applies on its controller's turns only).
//
// <A>, <B> and <C> are GROUPS, lists of alternatives:
//   { p: 'you' | 'any' }          a player: the effect's controller, or anyone;
//   { ref: 'target' | 'self' | 'it' | 'host' }
//                                 one object: the ability's target, its source,
//                                 the object the text calls "it", or the
//                                 creature an Aura or Equipment is attached to;
//   { c: { … }, ctrl, other }     a class of permanents or sources: creatures,
//                                 creature tokens, attacking Soldiers, sources
//                                 you don't control, creatures with flying, …
// The damage layer asks each event against them (replacements.js shieldApplies).
// A phrase outside this grammar reads as nothing: the sentence stays unread.
// A LEAF but for the creature type catalog.
import { CREATURE_TYPES } from './creatureTypeEffects';

const COLOR = 'white|blue|black|red|green';
const CLASS_RE = new RegExp(`^(other )?(attacking |unblocked |blocked )?(non(?:${COLOR}) |artifact |colorless )?(creature tokens|creatures|permanents|sources|[a-z]+s)` +
  `( with flying| without flying)?( you control| you don['’]t control)?$`, 'i');
// The targets a shield may name: what the target filter reads (abilities.js legalForFilter).
const TARGET_RE = new RegExp(`^(another )?target ((?:legendary |attacking |attacking or blocking |artifact |multicolored |(?:${COLOR}) )?(?:creature|permanent)(?: you control| an opponent controls)?(?: with power \\d+ or (?:greater|less))?)$`, 'i');

const classOf = (phrase, asSource) => {
  if (/^creatures other than target creature$/i.test(phrase)) return asSource ? [{ c: { type: 'creature', exceptTarget: true } }] : null;
  // "creatures it's blocking" (Wall of Shadows), "creatures blocking it" (Armored Transport).
  { const rel = asSource && phrase.match(/^creatures (it['’]s blocking|blocking it)$/i);
    if (rel) return [{ c: { type: 'creature', rel: /^blocking/i.test(rel[1]) ? 'blockingIt' : 'blockedByIt' } }]; }
  const m = phrase.match(CLASS_RE);
  if (!m) return null;
  const noun = m[4].toLowerCase(), plain = ['creature tokens', 'creatures', 'permanents', 'sources'].includes(noun);
  const subtype = plain ? null : CREATURE_TYPES.find(t => `${t}s`.toLowerCase() === noun) || null;
  if (!plain && !subtype) return null;
  const quality = (m[3] || '').trim().toLowerCase();
  // A source may be anything; "permanents" names only its controller's own ("you and permanents you control").
  if (noun === 'sources' ? !asSource || m[1] || m[2] || m[5] : noun === 'permanents' && (asSource || !m[6] || /don/i.test(m[6]) || m[1] || m[2] || m[3] || m[5])) return null;
  return [{ c: { type: noun === 'sources' ? 'source' : noun === 'permanents' ? 'permanent' : 'creature',
    ...(noun === 'creature tokens' ? { token: true } : {}), ...(subtype ? { subtype } : {}),
    ...(m[2] ? { combat: m[2].trim().toLowerCase() } : {}),
    ...(quality === 'artifact' ? { artifact: true } : quality === 'colorless' ? { colorless: true } : quality ? { notColor: quality.slice(3) } : {}),
    ...(m[5] ? { flying: !/without/i.test(m[5]) } : {}) },
  ...(m[6] ? { ctrl: /don/i.test(m[6]) ? 'notYou' : 'you' } : {}), ...(m[1] ? { other: true } : {}) }];
};

/** The group a phrase names, or null. `asSource`: the phrase names what deals the damage. */
const groupOf = (phrase, asSource = false) => {
  const text = String(phrase || '').trim();
  if (!asSource && /^you$/i.test(text)) return [{ p: 'you' }];
  if (!asSource && /^players$/i.test(text)) return [{ p: 'any' }];
  { const and = !asSource && text.match(/^you and (.+)$/i), rest = and ? classOf(and[1], false) : null;
    if (and) return rest ? [{ p: 'you' }, ...rest] : null; }
  if (/^this (?:creature|permanent|token)$/i.test(text)) return [{ ref: 'self' }];
  if (/^(?:it|that creature|that permanent)$/i.test(text)) return [{ ref: 'it' }];
  if (/^(?:enchanted|equipped) creature$/i.test(text)) return [{ ref: 'host' }];
  { const target = text.match(TARGET_RE);
    if (target) return [{ ref: 'target', target: `${target[1] ? 'another ' : ''}${target[2]}` }]; }
  return classOf(text, asSource);
};

const atomsOf = shape => [...(shape.to || []), ...(shape.by || []), ...(shape.both || [])];
/** Does a shield's wording name this kind of object? */
export const shieldNames = (shape, ref) => atomsOf(shape).some(a => a.ref === ref || (ref === 'target' && a.c?.exceptTarget));

/**
 * "Prevent all (combat) damage that would be dealt …", read whole:
 * `{ combat, to, by, both, duration: 'turn' | 'yourNextTurn' | 'static', during }`, or null.
 */
export const preventAllShape = (sentence) => {
  let text = String(sentence || '').trim().replace(/\.$/, ''), duration = 'static', during = false;
  const lead = text.match(/^(until your next turn|during your turn), /i);
  if (lead) { text = text.slice(lead[0].length); if (/^until/i.test(lead[1])) duration = 'yourNextTurn'; else during = true; }
  if (/ during your turn$/i.test(text)) { text = text.replace(/ during your turn$/i, ''); during = true; }
  // "Until your next turn, prevent all damage target permanent would deal." (Gideon of the Trials) is "… dealt by target permanent".
  if (duration === 'yourNextTurn') text = text.replace(/^(prevent all (?:combat )?damage) (target .+?) would deal$/i, '$1 that would be dealt by $2');
  const m = text.match(/^prevent all (combat )?damage that would be dealt (.+)$/i);
  if (!m) return null;
  let rest = m[2];
  if (/ this turn\b/i.test(rest)) { if (duration !== 'static' || during) return null; duration = 'turn'; rest = rest.replace(/ this turn\b/i, ''); }
  const both = rest.match(/^to and dealt by (.+)$/i), to = !both && rest.match(/^to (.+?)(?: by (.+))?$/i), by = !both && !to && rest.match(/^by (.+)$/i);
  const shape = both ? { both: groupOf(both[1]) } : to ? { to: groupOf(to[1]), ...(to[2] ? { by: groupOf(to[2], true) } : {}) } : by ? { by: groupOf(by[1], true) } : null;
  if (!shape || Object.values(shape).some(group => !group)) return null;
  // "to and dealt by" names objects or creatures, never a player; one target at most.
  if (shape.both?.some(a => a.p) || atomsOf(shape).filter(a => a.ref === 'target' || a.c?.exceptTarget).length > 1) return null;
  // "creatures it's blocking" is said of the one creature the damage is dealt to.
  if (atomsOf(shape).some(a => a.c?.rel) && !(shape.to?.length === 1 && ['self', 'it', 'host'].includes(shape.to[0].ref))) return null;
  if (duration === 'static' ? atomsOf(shape).some(a => ['target', 'it'].includes(a.ref) || a.c?.exceptTarget) : during || shieldNames(shape, 'host')) return null;
  return { ...(m[1] ? { combat: true } : {}), ...shape, duration, ...(during ? { during: true } : {}) };
};

/**
 * The effect atom of a "this turn" or "until your next turn" sentence: a
 * `combatShield` carrying the shape, the target it must be aimed at, and which
 * way the target is named (`aim`: damage dealt TO it is a gift, BY it a harm).
 */
export const preventAllAtom = (sentence) => {
  const shape = preventAllShape(sentence);
  if (!shape || shape.duration === 'static') return null;
  // "… dealt to you this turn" alone is the older reader's (Riot Control, Druid's Deliverance).
  if (shape.duration === 'turn' && !shape.by && shape.to?.length === 1 && shape.to[0].p === 'you') return null;
  const named = atomsOf(shape).find(a => a.ref === 'target'), spared = atomsOf(shape).some(a => a.c?.exceptTarget);
  const gift = spared || (shape.to || []).some(a => a.ref === 'target'), harm = (shape.by || []).some(a => a.ref === 'target');
  return { kind: 'combatShield', shield: { ...(shape.to ? { to: shape.to } : {}), ...(shape.by ? { by: shape.by } : {}), ...(shape.both ? { both: shape.both } : {}) },
    ...(shape.combat ? {} : { allDamage: true }), ...(shape.duration === 'yourNextTurn' ? { untilNextTurn: true } : {}),
    ...(named ? { target: named.target } : spared ? { target: 'creature' } : {}), ...(gift ? { aim: 'to' } : harm ? { aim: 'by' } : {}) };
};

/** A static line's shield (replacements.js collects it), or null: `{ shield, combatOnly, during }`. */
export const staticShieldOf = (line) => {
  const shape = preventAllShape(String(line || '').replace(/^[A-Z][a-z]+(?: [a-z]+)? — /, ''));
  if (!shape || shape.duration !== 'static') return null;
  return { shield: { ...(shape.to ? { to: shape.to } : {}), ...(shape.by ? { by: shape.by } : {}), ...(shape.both ? { both: shape.both } : {}) },
    ...(shape.combat ? { combatOnly: true } : {}), ...(shape.during ? { during: true } : {}) };
};

/**
 * "Prevent the next N damage that would be dealt to <any target | target … |
 * you | this creature | enchanted creature> this turn." (Bandage, Barrenton
 * Medic, Squee's Toy, Thought Lash, Rock Hydra, Fylgja): a shield of N on the
 * one recipient, from any source, used up by what it prevents (CR 615.7).
 */
export const preventNextAtom = (sentence) => {
  const m = String(sentence || '').trim().match(/^prevent the next (\d+) damage that would be dealt to (.+?) this turn\.?$/i);
  if (!m || !(Number(m[1]) > 0)) return null;
  const to = /^any target$/i.test(m[2]) ? [{ ref: 'any' }] : groupOf(m[2]);
  if (to?.length !== 1 || !(to[0].ref ? ['any', 'target', 'self', 'host'].includes(to[0].ref) : to[0].p === 'you')) return null;
  return { kind: 'combatShield', allDamage: true, next: Number(m[1]), scope: to[0].p ? 'toSeat' : 'toObject',
    ...(to[0].ref === 'target' ? { target: to[0].target } : to[0].ref === 'any' ? { anyTarget: true } : to[0].p ? { you: true } : { [to[0].ref]: true }) };
};

/**
 * "The next N damage that would be dealt to <this creature | enchanted
 * creature | target …> this turn is dealt to <target … | you | this creature |
 * any target> instead." (the en-Kor, Zhalfirin Crusader, Vassal's Duty,
 * Daughter of Autumn): a redirection shield of N (CR 614.9) — the recipient
 * changes, the source does not. One target at most, on either side.
 */
export const redirectNextAtom = (sentence) => {
  const m = String(sentence || '').trim().match(/^the next (\d+) damage that would be dealt to (.+?) this turn is dealt to (.+?) instead\.?$/i);
  if (!m || !(Number(m[1]) > 0)) return null;
  const from = groupOf(m[2]), named = !/^(?:any target|you)$/i.test(m[3]) && /^[A-Z]/.test(m[3]) && !/^(?:This|Target|Another|Enchanted|Equipped)\b/.test(m[3]);
  const to = /^any target$/i.test(m[3]) ? [{ ref: 'any' }] : named ? [{ ref: 'self', on: m[3] }] : groupOf(m[3]);
  if (from?.length !== 1 || to?.length !== 1 || !['self', 'host', 'target'].includes(from[0].ref) || !(to[0].p === 'you' || ['any', 'target', 'self'].includes(to[0].ref))) return null;
  if ((from[0].ref === 'target' && ['target', 'any'].includes(to[0].ref)) || (from[0].ref === to[0].ref)) return null;
  const aimed = from[0].ref === 'target' ? from[0] : to[0].ref === 'target' ? to[0] : null;
  return { kind: 'redirectShield', next: Number(m[1]), from: from[0].ref, to: to[0].p ? 'you' : to[0].ref,
    ...(aimed ? { target: aimed.target } : {}), ...(to[0].ref === 'any' ? { anyTarget: true } : {}), ...(to[0].on ? { on: to[0].on } : {}) };
};
