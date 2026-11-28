// This is a deck-construction permission, not an ability that resolves.
export const printedCommanderPermission=(card,text=card?.rulesText)=>String(text||'').split('\n')
 .some(line=>line.trim().toLowerCase()===`${card?.name} can be your commander.`.toLowerCase());

export const chooseBackground = card => String(card?.rulesText || '').split('\n')
 .some(line => /^Choose a Background(?:\s*\([^]*\))?\s*$/i.test(line.trim()));

export const isBackground = card => /\blegendary\b/i.test(card?.typeLine || '')
 && /\benchantment\b/i.test(card?.typeLine || '') && /[—–-][^]*\bBackground\b/i.test(card?.typeLine || '');

export const canLeadDeck = card => !isBackground(card) && (printedCommanderPermission(card)
 || /\blegendary\b/i.test(card?.typeLine || '') && (/\bcreature\b/i.test(card.typeLine)
   || /\b(?:Vehicle|Spacecraft)\b/i.test(card.typeLine) && card.power != null && card.toughness != null));

export const backgroundPair = (commander, background) => canLeadDeck(commander)
 && chooseBackground(commander) && isBackground(background) && commander.name !== background.name;

export const backgroundChoices = (deck, commander) => [...new Map((deck || [])
 .filter(card => backgroundPair(commander, card)).map(card => [card.name, card])).values()];

// EDHREC cluster 550 — the partner abilities (CR 702.124), each read off the
// card's own line the way chooseBackground reads its line, the reminder text
// set aside: "Partner" (702.124a), "Partner with <name>" (702.124c), a
// "Partner—<group>" line such as Friends forever or Character select, which
// pairs only with the same group (702.124k), and "Doctor's companion"
// (702.124m). A card may print two (Amy Pond: "Partner with Rory Williams"
// and "Doctor's companion"), and a pair stands when any ability of one pairs
// it with the other.
const ownLines = card => String(card?.rulesText || '').split('\n')
 .map(line => line.replace(/\s*\([^()]*\)\s*$/, '').trim());
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const abilityOfLine = line => {
  if (/^Partner$/i.test(line)) return { kind: 'partner' };
  const named = line.match(/^Partner with (\S[^]*)$/i);
  if (named) return { kind: 'with', name: named[1].trim() };
  const group = line.match(/^Partner\s*[—–]\s*(\S[^]*)$/i);
  if (group) return { kind: 'group', group: group[1].trim() };
  if (/^Doctor['’]s companion$/i.test(line)) return { kind: 'companion' };
  return null;
};

/** Every partner ability the card prints, in printed order. */
export const partnerAbilities = card => ownLines(card).map(abilityOfLine).filter(Boolean);

/** The first partner ability the card prints, or null (the "Partner with" trigger reads its line by this). */
export const partnerAbility = card => partnerAbilities(card)[0] || null;

// 702.124m — the other commander is "a legendary Time Lord Doctor creature
// card that has no other creature types".
export const isTimeLordDoctor = card => {
  const face = String(card?.typeLine || '').split('//')[0];
  if (!/\blegendary\b/i.test(face) || !/\bcreature\b/i.test(face)) return false;
  const subtypes = face.split(/[—–]/)[1] || '';
  return /\bTime Lord\b/.test(subtypes) && /\bDoctor\b/.test(subtypes)
    && !subtypes.replace(/\bTime Lord\b/, '').replace(/\bDoctor\b/, '').trim();
};

/** Whether a commander may have a second one beside it at all: a Background, a partner, a companion. */
export const takesSecondCommander = card => canLeadDeck(card)
 && (chooseBackground(card) || !!partnerAbility(card) || isTimeLordDoctor(card));

/** What the second seat is called beside this commander: 'Background' or 'Partner'. */
export const secondCommanderLabel = card => (chooseBackground(card) ? 'Background' : 'Partner');

// One ability of each card: whether they pair the two (the same ability, 702.124).
const abilitiesPair = (a, b, first, second) => {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'partner') return true;
  if (a.kind === 'with') return same(a.name, second.name) && same(b.name, first.name);
  return a.kind === 'group' && same(a.group, b.group);
};

const partnersPair = (first, second) => {
  if (!canLeadDeck(first) || !canLeadDeck(second) || same(first.name, second.name)) return false;
  const a = partnerAbilities(first), b = partnerAbilities(second);
  // 702.124m — a Doctor's companion asks only that the other be a Time Lord Doctor.
  if (a.some(one => one.kind === 'companion') && isTimeLordDoctor(second)) return true;
  if (b.some(one => one.kind === 'companion') && isTimeLordDoctor(first)) return true;
  return a.some(one => b.some(other => one.kind !== 'companion' && abilitiesPair(one, other, first, second)));
};

/**
 * Whether two cards may share the command zone, the first leading: a
 * commander and its Background exactly as backgroundPair says, or two
 * commanders whose partner abilities pair them.
 */
export const commandPair = (first, second) => !!first && !!second
 && (backgroundPair(first, second) || partnersPair(first, second));

const pairsWith = ability => ability.kind === 'partner' ? 'a card with partner'
  : ability.kind === 'group' ? `a card with Partner—${ability.group}` : ability.kind === 'with' ? ability.name : 'a Time Lord Doctor';

const abilityWords = ability => ability.kind === 'partner' ? 'partner'
  : ability.kind === 'group' ? `Partner—${ability.group}` : ability.kind === 'with' ? `Partner with ${ability.name}` : "Doctor's companion";

/**
 * The one plain sentence for a pair that may not share the command zone, or
 * null for one that may. `called` names a card (its name by default).
 */
export const pairRefusal = (first, second, called = card => card?.name) => {
  if (commandPair(first, second)) return null;
  if (!first) return `${called(second)} needs a commander to stand beside.`;
  const one = called(first), two = called(second);
  if (isBackground(second)) return chooseBackground(first) ? `${two} cannot stand beside ${one}.` : `${one} does not choose a Background.`;
  if (!canLeadDeck(first)) return `${one} cannot lead a deck by the rules, so it takes no second commander.`;
  if (same(first.name, second?.name)) return `${one} cannot stand beside itself.`;
  if (chooseBackground(first)) return `${one} chooses a Background, and ${two} is not one.`;
  if (!canLeadDeck(second)) return `${two} cannot be a commander.`;
  // A card with two partner abilities is answered by everything it pairs with.
  const many = [[one, partnerAbilities(first)], [two, partnerAbilities(second)]].find(([, list]) => list.length > 1);
  if (many) return `${many[0]} partners only with ${many[1].map(pairsWith).join(' or ')}.`;
  const a = partnerAbility(first), b = partnerAbility(second);
  if (a?.kind === 'companion' || b?.kind === 'companion') {
    const [companion, other] = a?.kind === 'companion' ? [one, two] : [two, one];
    return `${companion} is a Doctor's companion — it stands beside a Time Lord Doctor, and ${other} is not one.`;
  }
  if (!a) return isTimeLordDoctor(first) ? `${two} is not a Doctor's companion.` : `${one} has no partner ability, so it leads alone.`;
  if (!b) return `${two} has no partner ability.`;
  if (a.kind === 'with') return `${one} partners only with ${a.name}.`;
  if (b.kind === 'with') return `${two} partners only with ${b.name}.`;
  return `${one} has ${abilityWords(a)} and ${two} has ${abilityWords(b)} — only the same partner ability pairs.`;
};

/** The cards of a deck that may stand beside this commander, each name once (backgroundChoices, generalised). */
export const secondCommanderChoices = (deck, commander) => [...new Map((deck || [])
 .filter(card => commandPair(commander, card)).map(card => [card.name, card])).values()];
