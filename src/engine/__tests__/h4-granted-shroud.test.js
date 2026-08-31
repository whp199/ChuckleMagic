// 0.6.3 H4 — granted shroud and hexproof are real, and a card that HANDS OUT
// a keyword no longer reads as HAVING it.
//
// Two defects, opposite in direction, both on the same card:
//
//   UNDER-CLAIM  Lightning Greaves grants shroud, computeStatics recorded it,
//                and targeting.js never asked. Opponent removal resolved on a
//                creature that cannot legally be targeted at all. H1 delivered
//                the haste half of this card; this is the other half.
//
//   OVER-CLAIM   hasKeyword's last resort is a word-boundary regex over the
//                card's own rules text, so the GREAVES read as having shroud
//                and could not be Naturalized. Measured across the corpus that
//                is 114 wrong answers, including Dwynen, Gilt-Leaf Daen reading
//                as a FLIER because her Reach reminder text says "can block
//                creatures with flying".
//
// The fix for the second is that Scryfall's `keywords` array is authoritative:
// it lists what a card HAS and never what it grants. Lightning Greaves is
// ["Equip"]. Eldrazi Monument is []. Avacyn is ["Flying","Indestructible",
// "Vigilance"]. An EMPTY array is an answer, not a missing one.
//
// Every oracle string below is real Scryfall text, and every `keywords` array
// below is the real one from the Scryfall API.

import { describe, it, expect } from 'vitest';
import { computeStatics } from '../statics';
import { canTarget, hasShroud, hasHexproof, wardCost, protectionFrom } from '../targeting';
import { hasKeyword } from '../../services/rules';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `h4_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const AESI = () => card('Aesi, Tyrant of Gyre Strait', 'Legendary Creature — Serpent',
  'Whenever you play a land, draw a card.\nYou may play an additional land on each of your turns.',
  { power: 6, toughness: 6, keywords: [], manaCost: '{4}{G}{U}' });

const GREAVES = (hostId) => card('Lightning Greaves', 'Artifact — Equipment',
  "Equipped creature has haste and shroud. (It can't be the target of spells or abilities.)\nEquip {0}",
  { keywords: ['Equip'], attachedTo: hostId, manaCost: '{2}' });

const BOOTS = (hostId) => card('Swiftfoot Boots', 'Artifact — Equipment',
  "Equipped creature has hexproof and haste. (It can't be the target of spells or abilities your opponents control.)\nEquip {1}",
  { keywords: ['Equip'], attachedTo: hostId, manaCost: '{2}' });

const MURDER = card('Murder', 'Instant', 'Destroy target creature.',
  { keywords: [], manaCost: '{1}{B}{B}' });
const NATURALIZE = card('Naturalize', 'Instant', 'Destroy target artifact or enchantment.',
  { keywords: [], manaCost: '{1}{G}' });
const GIANT_GROWTH = card('Giant Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.',
  { keywords: [], manaCost: '{G}' });

const boardOf = (playerField, aiField = []) => ({
  playerBattlefield: playerField, aiBattlefield: aiField
});

describe('0.6.3 H4 — granted shroud is a real targeting restriction', () => {
  it('the opponent cannot target a creature wearing Lightning Greaves', () => {
    const aesi = AESI();
    const field = [aesi, GREAVES(aesi.instanceId)];
    const statics = computeStatics(boardOf(field));

    expect(hasShroud(aesi)).toBe(false);                    // statics-blind: unprotected
    expect(hasShroud(aesi, statics)).toBe(true);
    expect(canTarget(MURDER, 'ai', aesi, 'player')).toBe(true);
    expect(canTarget(MURDER, 'ai', aesi, 'player', statics)).toBe(false);
  });

  it('and neither can its own controller — shroud is not hexproof', () => {
    // The consequence worth calling out: no pump spell, no aura, no SECOND
    // Equipment onto it. Correct MTG, and the reason Greaves is a commitment.
    const aesi = AESI();
    const statics = computeStatics(boardOf([aesi, GREAVES(aesi.instanceId)]));
    expect(canTarget(GIANT_GROWTH, 'player', aesi, 'player', statics)).toBe(false);
  });

  it('Swiftfoot Boots grants HEXPROOF, which binds only the opponent', () => {
    const aesi = AESI();
    const statics = computeStatics(boardOf([aesi, BOOTS(aesi.instanceId)]));
    expect(hasHexproof(aesi, statics)).toBe(true);
    expect(canTarget(MURDER, 'ai', aesi, 'player', statics)).toBe(false);
    // …and its controller may still pump it.
    expect(canTarget(GIANT_GROWTH, 'player', aesi, 'player', statics)).toBe(true);
  });

  it('an unattached Equipment protects nobody', () => {
    const aesi = AESI();
    const loose = card('Lightning Greaves', 'Artifact — Equipment',
      'Equipped creature has haste and shroud.\nEquip {0}', { keywords: ['Equip'] });
    const statics = computeStatics(boardOf([aesi, loose]));
    expect(canTarget(MURDER, 'ai', aesi, 'player', statics)).toBe(true);
  });

  it('an aura on an OPPONENT\'s creature protects it too', () => {
    const victim = card('Grizzly Bears', 'Creature — Bear', '',
      { power: 2, toughness: 2, keywords: [], owner: 'ai' });
    const aura = card('Veil of Secrecy', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature has shroud.', { keywords: ['Enchant'], attachedTo: victim.instanceId });
    const statics = computeStatics({ playerBattlefield: [aura], aiBattlefield: [victim] });
    expect(canTarget(MURDER, 'player', victim, 'ai', statics)).toBe(false);
  });
});

describe('0.6.3 H4 — the EQUIPMENT is not the thing that has shroud', () => {
  it('you can Naturalize the Greaves off your own creature', () => {
    const aesi = AESI();
    const greaves = GREAVES(aesi.instanceId);
    const statics = computeStatics(boardOf([aesi, greaves]));
    expect(hasShroud(greaves, statics)).toBe(false);
    expect(canTarget(NATURALIZE, 'ai', greaves, 'player', statics)).toBe(true);
  });

  it('and MOVING it is legal, because equip targets the destination', () => {
    // The rule that is easy to get backwards: Equip reads "attach this
    // Equipment to target creature you control". The target is the creature it
    // is moving TO, which has no shroud yet — so the Greaves always comes off.
    // A check that read the CURRENT host would strand every shroud Equipment on
    // its first target.
    const aesi = AESI();
    const bear = card('Grizzly Bears', 'Creature — Bear', '',
      { power: 2, toughness: 2, keywords: [] });
    const greaves = GREAVES(aesi.instanceId);
    const statics = computeStatics(boardOf([aesi, bear, greaves]));

    expect(canTarget(greaves, 'player', bear, 'player', statics)).toBe(true);   // move it here: legal
    expect(canTarget(greaves, 'player', aesi, 'player', statics)).toBe(false);  // a SECOND one onto Aesi: refused
  });
});

describe('0.6.3 H4 — a card that GRANTS a keyword does not HAVE it', () => {
  const cases = [
    ['Lightning Greaves', ['Equip'],
      'Equipped creature has haste and shroud.\nEquip {0}', ['shroud', 'haste']],
    ['Swiftfoot Boots', ['Equip'],
      'Equipped creature has hexproof and haste.\nEquip {1}', ['hexproof', 'haste']],
    ['Eldrazi Monument', [],
      'Creatures you control get +1/+1 and have flying and indestructible.', ['flying', 'indestructible']],
    ['Heroic Intervention', [],
      'Permanents you control gain hexproof and indestructible until end of turn.', ['hexproof', 'indestructible']],
    ['Plaxcaster Frogling', ['Graft'],
      '{2}: Target creature with a +1/+1 counter on it gains shroud until end of turn.', ['shroud']],
    // Reminder text, not a grant — and the one that shows how wide this went.
    ['Dwynen, Gilt-Leaf Daen', ['Reach'],
      'Reach (This creature can block creatures with flying.)\nOther Elf creatures you control get +1/+1.', ['flying']]
  ];
  cases.forEach(([name, keywords, rulesText, notHad]) => {
    it(`${name} does not have ${notHad.join('/')}`, () => {
      const c = card(name, 'Artifact', rulesText, { keywords });
      notHad.forEach(kw => expect([kw, hasKeyword(c, kw)]).toEqual([kw, false]));
    });
  });

  it('…while a card that really HAS them still reads true', () => {
    const avacyn = card('Avacyn, Angel of Hope', 'Legendary Creature — Angel',
      'Flying, vigilance\nOther permanents you control have indestructible.',
      { keywords: ['Flying', 'Indestructible', 'Vigilance'], power: 8, toughness: 8 });
    ['flying', 'vigilance', 'indestructible'].forEach(kw =>
      expect([kw, hasKeyword(avacyn, kw)]).toEqual([kw, true]));
  });

  it('a card with NO keywords array keeps the text fallback', () => {
    // Engine-made tokens and hand-written fixtures, whose whole text IS the
    // keyword. Removing the fallback would silently unground every token.
    const token = card('Thopter', 'Token Artifact Creature — Thopter', 'Flying',
      { power: 1, toughness: 1, isToken: true });
    expect(hasKeyword(token, 'flying')).toBe(true);
  });

  it('a granted until-end-of-turn FLAG still wins over the array', () => {
    // Heroic Intervention sets card.indestructible; the flag is read before
    // the array is consulted, or the grant would evaporate.
    const bear = card('Grizzly Bears', 'Creature — Bear', '',
      { power: 2, toughness: 2, keywords: [], indestructible: true });
    expect(hasKeyword(bear, 'indestructible')).toBe(true);
  });
});

describe('0.6.3 H4 — ward and protection are gated on possession too', () => {
  it('an Equipment that GRANTS ward is not itself warded', () => {
    const helm = card('Champion\'s Helm', 'Artifact — Equipment',
      'Equipped creature gets +1/+1 and has ward {2}.\nEquip {2}', { keywords: ['Equip'] });
    expect(wardCost(helm)).toBe(0);
  });

  it('a card that really has Ward {2} still charges it', () => {
    const guardian = card('Bronze Guardian', 'Artifact Creature — Golem',
      'Ward {2}\nOther artifacts you control have ward {2}.',
      { keywords: ['Ward', 'Double strike'], power: 3, toughness: 4 });
    expect(wardCost(guardian)).toBe(2);
  });

  it('an artifact that GRANTS protection from red is not protected from red', () => {
    const banner = card('Grant Banner', 'Artifact',
      'Creatures you control have protection from red.', { keywords: [] });
    expect(protectionFrom(banner)).toEqual([]);
  });

  it('a card that really has protection still reads it, and tempProtection always does', () => {
    const paladin = card('Paladin en-Vec', 'Creature — Human Knight',
      'First strike, protection from black and from red',
      { keywords: ['First strike', 'Protection'], power: 2, toughness: 2 });
    expect(protectionFrom(paladin).sort()).toEqual(['black', 'red']);

    const granted = card('Bear', 'Creature — Bear', '',
      { keywords: [], power: 2, toughness: 2, tempProtection: ['blue'] });
    expect(protectionFrom(granted)).toEqual(['blue']);
  });
});
