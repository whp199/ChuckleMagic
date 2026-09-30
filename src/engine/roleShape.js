// EDHREC cluster 230 — Role tokens (Wilds of Eldraine; CR 111.10p, 303.7):
// "Create a Monster Role token attached to target creature you control."
// A Role is an Aura enchantment token whose text the game defines; the
// statics engine reads each one's line like any Aura's. Only the newest Role
// a player controls on a permanent stays (engine/roles.js, the SBA).
//
// This module is the leaf: the seven Roles' texts and the sentence reader.
// abilities.js spreads ROLE_TOKENS into PREDEFINED_TOKENS and compiles the
// sentence to a `roleToken` atom; toMutations emits CREATE_TOKEN with the
// host as `attachedTo`, which the Aura entry planner attaches.

const ROLE_TEXT = {
  cursed: 'Enchanted creature has base power and toughness 1/1.',
  monster: 'Enchanted creature gets +1/+1 and has trample.',
  royal: 'Enchanted creature gets +1/+1 and has ward {1}.',
  sorcerer: 'Enchanted creature gets +1/+1 and has "Whenever this creature attacks, scry 1."',
  virtuous: 'Enchanted creature gets +1/+1 for each enchantment you control.',
  wicked: 'Enchanted creature gets +1/+1.\nWhen this Aura is put into a graveyard from the battlefield, each opponent loses 1 life.',
  'young hero': 'Enchanted creature has "Whenever this creature attacks, if its toughness is 3 or less, put a +1/+1 counter on it."'
};

const titleCase = words => words.replace(/\b[a-z]/g, ch => ch.toUpperCase());

/** PREDEFINED_TOKENS rows, keyed as the token parser keys them ("monster role"). */
export const ROLE_TOKENS = Object.fromEntries(Object.entries(ROLE_TEXT).map(([role, text]) => [`${role} role`, {
  name: `${titleCase(role)} Role`, subtype: `${titleCase(role)} Role`, typeLine: 'Token Enchantment — Aura Role',
  color: null, colors: [], power: null, toughness: null, keywords: ['Enchant'],
  rulesText: `Enchant creature\n${text}`
}]));

/** Is this permanent a Role token? */
export const isRoleToken = card => !!card?.isToken && /\bAura\b/.test(String(card.typeLine || '')) && /\bRole\b/.test(String(card.typeLine || ''));

const ROLE_WORDS = '(cursed|monster|royal|sorcerer|virtuous|wicked|young hero)';
const CREATE_RE = new RegExp(`^create an? ${ROLE_WORDS} role token attached to (.+?)\\.?$`, 'i');
const EACH_RE = new RegExp(`^for each (creature your opponents control|creature an opponent controls|creature you control|rat you control), create an? ${ROLE_WORDS} role token attached to that (?:creature|rat)\\.?$`, 'i');
// The creatures a Role may be aimed at: the printed filters on the Role cards.
const FILTER_RE = /^(?:attacking )?creature(?: you control| an opponent controls| you don't control)?$/;

/**
 * The `roleToken` atom for one sentence, or null:
 * - "… attached to [up to one] [another|other] target <creature filter>" — the
 *   ability's target (`target` holds the filter, `targetMin: 0` for "up to one");
 * - "… attached to it" / "that creature" — the object the ability already
 *   names: its target, else the event's subject (an entering creature);
 * - "For each creature your opponents control, create … attached to that
 *   creature" (Asinine Antics) — one Role on each.
 */
export const roleTokenAtom = (sentence) => {
  const text = String(sentence || '').trim();
  const each = EACH_RE.exec(text);
  if (each) {
    const who = each[1].toLowerCase();
    return { kind: 'roleToken', role: each[2].toLowerCase(), each: { side: /opponent/.test(who) ? 'opponents' : 'own', subtype: /^rat\b/.test(who) ? 'Rat' : null }, raw: text };
  }
  const m = CREATE_RE.exec(text);
  if (!m) return null;
  const role = m[1].toLowerCase(), phrase = m[2].trim().toLowerCase();
  if (/^(?:it|that creature)$/.test(phrase)) return { kind: 'roleToken', role, attach: 'it', raw: text };
  const t = phrase.match(/^(up to one )?(?:(another|other) )?target (.+)$/);
  if (!t || !FILTER_RE.test(t[3])) return null;
  return { kind: 'roleToken', role, target: `${t[2] ? 'another ' : ''}${t[3]}`, ...(t[1] ? { targetMin: 0 } : {}), raw: text };
};
