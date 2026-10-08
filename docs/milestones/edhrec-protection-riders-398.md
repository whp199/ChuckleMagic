# EDHREC cluster 398 — Protection and riders

Protection of a colour or from opponents, and the riders beside it:
- Shelter: "Target creature you control gains protection from the color of
  your choice until end of turn." and "Draw a card.";
- Gods Willing: the same protection, and "Scry 1.";
- Sorin, Imperious Bloodlord: "+1: Target creature you control gains
  deathtouch and lifelink until end of turn. If it's a Vampire, put a +1/+1
  counter on it.";
- Dauntless Dismantler: "{X}{X}{W}, Sacrifice this creature: Destroy each
  artifact with mana value X.";
- Absolute Virtue: "You have protection from each of your opponents.".

**Reads.** A protection-from-a-colour spell can draw or scry after the
colour is chosen. A grant can carry a counter for one creature type, read as
it resolves. A sweep can take the permanents of exactly X mana value, X the
activation's. A player can have protection from each of their opponents:
their opponents' spells and abilities can't target them, their opponents'
Auras can't enchant them, and damage from their opponents' sources is
prevented, while their own may do all three.

**Validation.** 15 focused tests at three engine seats:
- Shelter protecting a Grizzly Bears and drawing a card;
- Gods Willing protecting a Grizzly Bears and scrying 1;
- Sorin's +1 putting a +1/+1 counter on a Vampire Nighthawk but not on a
  Grizzly Bears, which still gains deathtouch;
- Dauntless Dismantler at X=2 destroying a Mind Stone but not a Sol Ring or
  an Ornithopter;
- Absolute Virtue refusing an opponent's Lightning Bolt at its controller,
  allowing their own, and preventing an opponent's Hill Giant's combat
  damage.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Shelter giving their Grizzly Bears protection from red and a
  card;
- the human's Sorin +1 giving their Vampire Nighthawk a +1/+1 counter.

The full suite passes 16,813 tests plus one expected failure across 955 files.
A fresh four-seat Practice game finishes in 171 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,466 to 4,470
executable buckets and from 9,028 to 9,033 served rows.

Not yet served: Orcish Medicine's choice of keyword for a target, Hakbal's
"if you don't, draw a card", and Lulu's stun counter once per attack.

This is the tenth of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
