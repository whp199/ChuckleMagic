// EDHREC cluster 251 — the locks an Aura puts on what it enchants:
//   "Enchanted creature can't attack or block." (Pacifism), "… can't
//    attack." (Forced Worship), "… can't block." (Sluggishness);
//   "…, and its activated abilities can't be activated" (Arrest), "… unless
//    they're mana abilities" (Faith's Fetters), "… its activated abilities
//    with {T} in their costs can't be activated" (Serra Bestiary);
//   "Enchanted creature doesn't untap during its controller's untap step."
//    (Claustrophobia), with "if it has a sleep counter on it" / "if this
//    Aura has a net counter on it" / "unless that player is the monarch",
//    and "during your untap step" on an Aura for your own creature (Cocoon).
// "Enchanted permanent" reads the same (Faith's Fetters on an artifact or a
// planeswalker). The statics scan stamps the host (statics.js): cantAttack
// and cantBlock (combat refuses the declaration), activationProhibitedBy
// (every activation boundary), doesntUntap (the untap step). A leaf.

const norm = s => String(s || '').trim().replace(/[‘’]/g, "'").replace(/\.$/, '');
const LOCK = /^enchanted (?:creature|permanent) can't (attack or block|attack|block)(?<abilities>,? and its activated abilities(?<tap> with \{T\} in their costs)? can't be activated(?<mana> unless they're mana abilities)?)?$/i;
// The lock may share its sentence with a bonus ("gets +1/+1 and doesn't untap …", Dance of the Dead), on an Equipment too.
const UNTAP = /^(?:enchanted|equipped) (?:creature|permanent) (?:gets [+-]\d+\/[+-]\d+ and )?doesn't untap during (?:its controller's|your) untap step(?: if (it|this aura) has an? ([\w+/-]+) counter on it|( unless that player is the monarch))?$/i;

/**
 * The lock one attach sentence puts on the host, or null:
 * { attack, block, activations: 'all' | 'nonmana' | 'tap' } or
 * { untap, counter?, counterOn?: 'host' | 'source', unlessMonarch? }.
 */
export const hostLockOf = sentence => {
  const s = norm(sentence);
  const m = LOCK.exec(s);
  if (m) return {
    attack: /attack/i.test(m[1]), block: /block/i.test(m[1]),
    ...(m.groups.abilities ? { activations: m.groups.tap ? 'tap' : m.groups.mana ? 'nonmana' : 'all' } : {})
  };
  if (/^enchanted creature\b[^"]* can't become untapped$/i.test(s)) return { untap: true };
  const u = UNTAP.exec(s);
  if (u) return { untap: true, ...(u[2] ? { counter: u[2].toLowerCase(), counterOn: /aura/i.test(u[1]) ? 'source' : 'host' } : {}), ...(u[3] ? { unlessMonarch: true } : {}) };
  return null;
};

// "Enchanted creature loses all abilities and can't become untapped." (Frozen
// in Ice): not in the untap step, nor by any effect.
const NEVER = /^enchanted creature\b[^."]* can['’]t become untapped\b/im;
export const neverUntaps = (state, card) => Object.keys(state || {}).some(key => /Battlefield$/.test(key) &&
  (state[key] || []).some(a => a.attachedTo === card.instanceId && !a.phasedOut && NEVER.test(a.rulesText || '')));
