# EDHREC cluster 404 — Sweeps and riders

What a sweep or a rider adds:
- Nibelheim Aflame: "Choose target creature you control. It deals damage
  equal to its power to each other creature. If this spell was cast from a
  graveyard, discard your hand and draw four cards." (with flashback);
- Witch's Oven: "{T}, Sacrifice a creature: Create a Food token. If the
  sacrificed creature's toughness was 4 or greater, create two Food tokens
  instead.";
- Sire of Stagnation: "Whenever a land an opponent controls enters, that
  player exiles the top two cards of their library and you draw two
  cards.";
- Exalted Flamer of Tzeentch: "At the beginning of your upkeep, return an
  instant or sorcery card at random from your graveyard to your hand.".

**Reads.** Chandra's Ignition's sweep can spare the players, and cast from a
graveyard it can end with a new hand. A token mint can be larger by the
sacrificed creature's toughness or power, read off the cost as it was paid.
"That player" exiles from the top of their own library when the event named
them. A card of the named types returns from its controller's graveyard at
random.

**Validation.** 15 focused tests at three engine seats:
- Nibelheim Aflame's Hill Giant killing the Grizzly Bears on both sides and
  sparing the Serra Angel and every player, and cast from a graveyard
  discarding its controller's hand for four new cards;
- Witch's Oven making two Foods for a Serra Angel and one for Grizzly Bears;
- Sire of Stagnation exiling an opponent's top two cards and drawing two,
  and waking for no land of its controller's own;
- Exalted Flamer of Tzeentch returning a Lightning Bolt but no creature
  card, and nothing from a graveyard without an instant or sorcery.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's Nibelheim Aflame: their Hill Giant kills AI's Grizzly Bears
  and no player is dealt damage;
- the human's Witch's Oven: they sacrifice their Serra Angel and make two
  Food tokens.

The full suite passes 16,923 tests plus one expected failure across 961 files.
A fresh four-seat Practice game finishes in 174 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,820 to 2,821 executable
buckets and from 5,567 to 5,568 served rows (Sire of Stagnation); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,483 to 4,486 executable buckets and from 9,056 to 9,060 served
rows.

Not yet served: Pain for All's enchanted creature dealing its power, Soul's
Fire's and Hunter's Talent's two targets, and Grab the Prize's discarded
card.

This is the sixth of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
