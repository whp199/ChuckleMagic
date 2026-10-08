# EDHREC cluster 384 — One-line spells and abilities

One-line spells and abilities, each one sentence the parser had not read:
- Aether Gale: "Return six target nonland permanents to their owners'
  hands.";
- Argoth, Sanctum of Nature: "Create a 2/2 green Bear creature token, then
  mill three cards. Activate only as a sorcery.";
- Reckoner's Bargain: "You gain life equal to the sacrificed permanent's mana
  value. Draw two cards.";
- Restless Cottage: "Whenever this land attacks, create a Food token and
  exile up to one target card from a graveyard.";
- Lembas: "When this artifact is put into a graveyard from the battlefield,
  its owner shuffles it into their library.";
- Ghostway: "Exile each creature you control. Return those cards to the
  battlefield under their owner's control at the beginning of the next end
  step.";
- Barkform Harvester: "Put target card from your graveyard on the bottom of
  your library.";
- Open the Vaults: "Return all artifact and enchantment cards from all
  graveyards to the battlefield under their owners' control.";
- Children of Korlis: "You gain life equal to the life you've lost this
  turn.";
- Noxious Ghoul: "Whenever this creature or another Zombie enters, all
  non-Zombie creatures get -1/-1 until end of turn.";
- Roadside Reliquary: "Draw a card if you control an artifact. Draw a card if
  you control an enchantment.".

**Reads.** A count of targets in words ("six target nonland permanents")
asks for that many. "The sacrificed permanent" reads the additional cost's
creature or artifact. A token "then" a mill is two effects in order. A Food
and a graveyard exile ride one attack trigger. A card put into its owner's
graveyard from the battlefield can shuffle itself home. A mass exile of its
caster's creatures returns them at the next end step, and a graveyard card
can go to the bottom of its owner's library. A mass return from every
graveyard puts each card under its owner's control. "The life you've lost
this turn" is the turn's tally. "This creature or another Zombie enters" is
one trigger for both, and each conditional draw checks its own permanent
type.

**Validation.** 33 focused tests at three engine seats:
- Aether Gale returning six permanents from two opponents;
- Argoth making a Bear, then milling three;
- Reckoner's Bargain gaining a Hill Giant's 4 and drawing two;
- Restless Cottage's Food and graveyard exile;
- Lembas shuffled into its owner's library;
- Ghostway's two creatures exiled and back at the end step, an opponent's
  creature untouched;
- Barkform Harvester putting a Hill Giant on the bottom;
- Open the Vaults returning an opponent's Sol Ring to its owner and leaving a
  Bear;
- Children of Korlis regaining seven life;
- Noxious Ghoul shrinking every non-Zombie creature, its own side's too;
- Roadside Reliquary drawing one for an artifact and none for a missing
  enchantment.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Noxious Ghoul killing the AI's Llanowar Elves, shrinking their
  Hill Giant and sparing the human's Walking Corpse;
- the human's Lembas sacrificed for 3 life and shuffled into their library.

The full suite passes 16,548 tests plus one expected failure across 941 files.
A fresh four-seat Practice game finishes in 116 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,546 to 5,547 served
rows (Mistveil Plains); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,418 to 4,425 executable
buckets and from 8,939 to 8,951 served rows.

This is the sixth of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
