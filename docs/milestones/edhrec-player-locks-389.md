# EDHREC cluster 389 — Player locks and exchanges

Statics that lock a player's life, targeting or counters, and life totals
exchanged with a creature's toughness:
- Platinum Emperion: "Your life total can't change.";
- Solitary Confinement: "At the beginning of your upkeep, sacrifice this
  enchantment unless you discard a card." and "You have shroud.";
- Grievous Wound: "Enchanted player can't gain life.";
- Spider-Punk: "Spells and abilities can't be countered.";
- Solemnity: "Players can't get counters." and "Counters can't be put on
  artifacts, creatures, enchantments, or lands.";
- Tree of Perdition: "{T}: Exchange target opponent's life total with this
  creature's toughness.";
- Tree of Redemption: "{T}: Exchange your life total with this creature's
  toughness.".

**Reads.** "Your life total can't change" on a permanent locks its
controller's life, as Teferi's Protection does for a turn: no gain, no loss,
damage changes nothing. "You have shroud" keeps every spell and ability from
targeting the player, their own included. An Aura on a player can keep that
player from gaining life. "Spells and abilities can't be countered" shields
abilities on the stack as well as spells. Solemnity keeps counters off
players and off artifacts, creatures, enchantments and lands — placed,
proliferated, or entered with — but not loyalty on a planeswalker. A ransom
can be paid in a discard: an engine seat discards while it has a card, and a
human is asked. The Trees' exchange sets the player's life to the creature's
toughness and the creature's toughness to the old life total, for as long as
it stays on the battlefield; a life total that can't change, or a gain its
player can't take, exchanges nothing.

**Validation.** 21 focused tests at three engine seats:
- Platinum Emperion's controller neither losing nor gaining life, a
  Lightning Bolt at them included;
- Solitary Confinement refusing an opponent's Lightning Bolt at its
  controller, kept for a discarded Island, and sacrificed with an empty hand;
- Grievous Wound's player gaining nothing while its controller gains;
- Spider-Punk keeping a spell and an ability on the stack from being
  countered;
- Solemnity keeping +1/+1 counters off a Grizzly Bears and poison off a
  player, letting Ajani Goldmane's loyalty grow, and Servant of the Scale
  entering with no counter and dying;
- Tree of Perdition setting one opponent to 13 life at toughness 40;
- Tree of Redemption setting its controller to 13 at toughness 7, and
  exchanging nothing beside Platinum Emperion.

The browser drive `scripts/drive-keywords-389-398.mjs` (scenario
`keywords-389-398`) adds two flows:
- the human's Tree of Redemption exchanging their 7 life and its 13
  toughness;
- the human's own Lightning Bolt at themselves leaving their life total
  unchanged beside Platinum Emperion.

The full suite passes 16,666 tests plus one expected failure across 946 files.
A fresh four-seat Practice game finishes in 114 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,810 to 2,811 executable
buckets and from 5,552 to 5,553 served rows (Tree of Perdition); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,442 to 4,446 executable buckets and from 8,984 to 8,993 served rows.

This is the first of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
