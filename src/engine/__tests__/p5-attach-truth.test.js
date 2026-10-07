// 0.7.0 P5 — the attached-permanent scan tells the truth, in both directions.
//
// Two defects, opposite signs, same cause: the attach loop swept ATTACH_RE
// globally over the whole card instead of walking sentences, so it inherited
// none of the guards `staticClauses` applies to every other static in the file.
//
//   OVER-claim   no `for each` guard. Measured with a real host on an
//                otherwise empty board, Ancestral Mask granted +2/+2 with zero
//                other enchantments, Blackblade Reforged +1/+1 with zero lands,
//                Conqueror's Flail +1/+1 for zero colours.
//   UNDER-claim  `overclaimsKeyword` was a whole-clause veto, so one keyword
//                nobody can serve threw away the readable grant printed beside
//                it — Dragonfire Blade's +2/+2, Power Fist's trample, Winged
//                Boots' flying.
//
// The judgement call, made deliberately: the cards whose grant is now REAL do
// not become executable, because half of each printed sentence still does
// nothing. `unclaimedStaticRestriction` names both new shapes so the report
// keeps refusing the CARD while the GRANT lands. Flipping them without that
// guard recreates the Aether Tunnel shape 0.6.0 E1 was written to close.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, unclaimedStaticRestriction } from '../statics';

const HOST = {
  instanceId: 'p5_host', name: 'Bear', typeLine: 'Creature — Bear',
  rulesText: '', power: 2, toughness: 2, counters: 0, owner: 'player'
};

const attached = (name, typeLine, rulesText) => ({
  instanceId: 'p5_src', owner: 'player', name, typeLine, rulesText,
  counters: 0, tapped: false, attachedTo: 'p5_host'
});

/** What the attached source grants the host, on a board holding only the two. */
const grants = (source, alsoOnBoard = []) => {
  const rec = computeStatics({
    playerBattlefield: [source, HOST, ...alsoOnBoard], aiBattlefield: []
  }).get('p5_host');
  if (!rec) return 'nothing';
  const pt = `${rec.powerDelta >= 0 ? '+' : ''}${rec.powerDelta}/${rec.toughnessDelta >= 0 ? '+' : ''}${rec.toughnessDelta}`;
  const kw = rec.grantedKeywords.length ? ` [${rec.grantedKeywords.join(',')}]` : '';
  return (pt === '+0/+0' && !kw) ? 'nothing' : pt + kw;
};

describe('P5 — a magnitude nobody can compute grants NOTHING', () => {
  it('Ancestral Mask does not give +2/+2 for zero other enchantments', () => {
    expect(grants(attached('Ancestral Mask', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature gets +2/+2 for each other enchantment on the battlefield.')))
      .toBe('nothing');
  });

  it('Blackblade Reforged does not give +1/+1 for zero lands', () => {
    expect(grants(attached('Blackblade Reforged', 'Legendary Artifact — Equipment',
      'Equipped creature gets +1/+1 for each land you control.\nEquip legendary creature {3}\nEquip {7}')))
      .toBe('nothing');
  });

  it("Conqueror's Flail does not give +1/+1 for zero colours", () => {
    expect(grants(attached("Conqueror's Flail", 'Artifact — Equipment',
      'Equipped creature gets +1/+1 for each color among permanents you control.\nAs long as this Equipment is attached to a creature, your opponents can\'t cast spells during your turn.\nEquip {2}')))
      .toBe('nothing');
  });

  it('and grants exactly the count once the count is readable (0.8.0 S5)', () => {
    // P5 refused these because the magnitude could not be computed; S5 put
    // "for each <count>" into the shared count vocabulary, so the grant is
    // now the count — zero on an empty board (the three cases above), and
    // the real number otherwise. The Mask never counts itself.
    const extra = { instanceId: 'p5_ench', name: 'Other', typeLine: 'Enchantment', rulesText: '', counters: 0 };
    expect(grants(attached('Ancestral Mask', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature gets +2/+2 for each other enchantment on the battlefield.'), [extra]))
      .toBe('+2/+2');
  });
});

describe('P5 — a keyword nobody can serve is dropped, not the whole sentence', () => {
  it('Dragonfire Blade grants its +2/+2 and NOT plain hexproof', () => {
    expect(grants(attached('Dragonfire Blade', 'Artifact — Equipment',
      'Equipped creature gets +2/+2 and has hexproof from monocolored.\nEquip {4}. This ability costs {1} less to activate for each color of the creature it targets.')))
      .toBe('+2/+2');
  });

  it('Power Fist grants its trample and not the quoted triggered ability', () => {
    expect(grants(attached('Power Fist', 'Artifact — Equipment',
      'Equipped creature has trample and "Whenever this creature deals combat damage to a player, put that many +1/+1 counters on it."\nEquip {2}')))
      .toBe('+0/+0 [trample]');
  });

  it('Winged Boots grants its flying and not a ward nothing charges', () => {
    expect(grants(attached('Winged Boots', 'Artifact — Equipment',
      'Equipped creature has flying and ward {4}. (Whenever equipped creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {4}.)\nEquip {1}')))
      .toBe('+0/+0 [flying]');
  });

  it('Demonic Embrace grants its flying, through the COMMA form', () => {
    expect(grants(attached('Demonic Embrace', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature gets +3/+1, has flying, and is a Demon in addition to its other types.\nYou may cast this card from your graveyard by paying 3 life and discarding a card in addition to paying its other costs.')))
      .toBe('+3/+1 [flying]');
  });

  it('a CONDITIONAL tail still refuses the whole sentence', () => {
    // The sharpest edge in the release. A condition governs the +X/+Y exactly
    // as much as the keyword, so this must not become an unconditional +2/+2.
    expect(grants(attached('Probe Blade', 'Artifact — Equipment',
      'Equipped creature gets +2/+2 and has flying if you control an Island.\nEquip {2}')))
      .toBe('nothing');
  });
});

describe('P5 — what lands is still not what the CARD is scored on', () => {
  it('names the quoted ability and the parameterised keyword as unclaimed', () => {
    // EDHREC cluster 359 — Dragonfire Blade's "hexproof from monocolored" is
    // read now; an unread quality keeps this check.
    const dragonfire = attached('Dragonfire Blade', 'Artifact — Equipment',
      'Equipped creature gets +2/+2 and has hexproof from Dragons.\nEquip {4}');
    const powerFist = attached('Power Fist', 'Artifact — Equipment',
      'Equipped creature has trample and "Whenever this creature deals combat damage to a player, put that many +1/+1 counters on it."\nEquip {2}');
    expect(unclaimedStaticRestriction(dragonfire)).toMatch(/hexproof from Dragons/);
    // EDHREC cluster 141 — Power Fist's quoted trigger is served now (the
    // granted combat-damage trigger, damageTokenShape.js): nothing unclaimed.
    expect(unclaimedStaticRestriction(powerFist)).toBeFalsy();
  });

  it('does NOT name a fragment of a triggered ability as a static claim', () => {
    // Animate Dead's ETB line is one long sentence with quotation marks and
    // periods INSIDE the quotes. A raw split cut it into fragments, and one
    // fragment carried both "enchanted creature" and a stray quote mark from
    // the cut — so the card was called a partial static claim for a piece of
    // its trigger. Asking about a sentence the grant scan never reads is asking
    // about a sentence the card does not have.
    const animateDead = attached('Animate Dead', 'Enchantment — Aura',
      'Enchant creature card in a graveyard\nWhen this Aura enters, if it\'s on the battlefield, it loses "enchant creature card in a graveyard" and gains "enchant creature put onto the battlefield with this Aura." Return enchanted creature card to the battlefield under your control and attach this Aura to it. When this Aura leaves the battlefield, that creature\'s controller sacrifices it.\nEnchanted creature gets -1/-0.');
    expect(unclaimedStaticRestriction(animateDead)).toBeNull();
    expect(grants(animateDead)).toBe('-1/+0');
  });

  it('leaves a fully expressible Equipment alone', () => {
    expect(grants(attached('Leyline Axe', 'Artifact — Equipment',
      'If this card is in your opening hand, you may begin the game with it on the battlefield.\nEquipped creature gets +1/+1 and has double strike and trample.\nEquip {3}')))
      .toBe('+1/+1 [double strike,trample]');
    expect(grants(attached('Lightning Greaves', 'Artifact — Equipment',
      'Equipped creature has haste and shroud.\nEquip {0}')))
      .toBe('+0/+0 [haste,shroud]');
  });
});
