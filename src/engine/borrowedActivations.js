// EDHREC cluster 415 — "has all activated abilities of …": a permanent that
// has the activated abilities of other objects, for as long as they qualify.
//   "Marvin has all activated abilities of creatures you control that don't
//    have the same name as this creature."          (Marvin, Murderous Mimic)
//   "As long as this creature is on the battlefield, it has all activated
//    abilities of all creature cards in all graveyards."      (Necrotic Ooze)
//   "Drana and Linvala has all activated abilities of all creatures your
//    opponents control. You may spend mana as though it were mana of any
//    color to activate those abilities."                  (Drana and Linvala)
// statics.js stamps each donor's printed activated ability on the host as a
// granted activation; compileAbilities compiles it as the host, the donor's
// name read as the host's. Printed lines only: two borrowers never borrow
// from each other. A leaf.

const namesSelf = (ref, card) => /^(?:this (?:creature|artifact)|it)$/i.test(ref) ||
  [card?.name, String(card?.name || '').split(',')[0]].some(n => n && n.toLowerCase() === String(ref).toLowerCase());

/** The borrowing a line prints, or null: whose abilities, and any spending permission. */
export const borrowedActivationsOf = (line, card) => {
  const s = String(line || '').trim();
  if (!/\bha(?:s|ve) all activated abilities of\b/i.test(s)) return null;
  // EDHREC cluster 416 — other hosts, and the creature cards linked to the
  // source's exile (CR 607.2a): Agatha's Soul Cauldron's creatures with +1/+1
  // counters, Hazel's Brewmaster's Foods.
  let o = s.match(/^creatures you control with \+1\/\+1 counters on them have all activated abilities of all creature cards exiled with (.+?)\.?$/i);
  if (o && namesSelf(o[1], card)) return { hosts: 'yourCountered', donors: 'linkedExile' };
  o = s.match(/^foods you control have all activated abilities of all creature cards exiled with (.+?)\.?$/i);
  if (o && namesSelf(o[1], card)) return { hosts: 'yourFoods', donors: 'linkedExile' };
  let m = s.match(/^(.+?) has all activated abilities of creatures you control that don['’]t have the same name as this creature\.?$/i);
  if (m && namesSelf(m[1], card)) return { donors: 'yourOtherNames' };
  m = s.match(/^as long as (.+?) is on the battlefield, it has all activated abilities of all creature cards in all graveyards\.?$/i);
  if (m && namesSelf(m[1], card)) return { donors: 'graveyardCreatureCards' };
  m = s.match(/^(.+?) has all activated abilities of all creatures your opponents control\. You may spend mana as though it were mana of any color to activate those abilities\.?$/i);
  if (m && namesSelf(m[1], card)) return { donors: 'opponentCreatures', anyColor: true };
  return null;
};

// A printed activated ability: a cost, a colon, an effect — never a trigger,
// a loyalty ability or a mana ability (those are served elsewhere).
const ACTIVATED = /^(?!(?:when|whenever|at)\b)(?![+−-]?\d+:)[^"]*?(?:\{[^}]+\}|\bsacrifice\b|\bpay\b|\bdiscard\b|\bexile\b|\bremove\b|\btap\b|\breturn\b)[^"]*?:\s+(?!add\b)\S/i;

/** A donor's printed activated ability lines, [index, text], its name read as the host's. */
export const borrowableLinesOf = (donor, host) => String(donor?.rulesText || '').split('\n')
  .map((line, index) => [index, line.replace(/\([^)]*\)/g, '').trim()])
  .filter(([, line]) => line && ACTIVATED.test(line))
  .map(([index, line]) => [index, [donor.name, String(donor.name || '').split(',')[0]].filter(Boolean)
    .reduce((text, name) => text.split(name).join(host.name), line)]);

/** EDHREC cluster 416 — "You may spend mana as though it were mana of any color to activate abilities of creatures you control." (Agatha's Soul Cauldron) */
export const anyColorCreatureActivationLine = line => /^you may spend mana as though it were mana of any color to activate abilities of creatures you control\.?$/i.test(String(line || '').trim());

/** EDHREC cluster 416 — a source whose text reads the cards "exiled with" it: its graveyard exiles are linked to it. */
export const linksExile = card => [/\bexiled with this (?:creature|artifact|permanent)\b/i, card?.name ? new RegExp(`\\bexiled with ${card.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') : null]
  .some(re => re && re.test(String(card?.rulesText || '')));
