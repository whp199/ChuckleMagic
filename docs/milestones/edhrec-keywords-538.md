# EDHREC cluster 538 — Seven old keywords

A family measured over every Commander-legal card: keywords whose rules
text is fixed, each printed on many cards, most of them ranked past 5,000.
One reader per keyword serves every card that prints it.

- "Soulshift N" — 26 cards (Thief of Hope, He Who Hungers, Elder Pine of
  Jukai, Harbinger of Spring, Forked-Branch Garami).
- "Replicate {cost}" — 16 cards (Changing Loyalty, Hatchery Sliver, Consign
  to Memory, Shattering Spree, Super Combo).
- "Enlist" — 12 cards (Yavimaya Steelcrusher, Aradesh, the Founder,
  Guardian of New Benalia, Keldon Flamesage, Coalition Warbrute).
- "Champion a Merfolk", "… a Goblin or Shaman", "… a creature" — 12 cards
  (Wanderwine Prophets, Mistbind Clique, Wren's Run Packmaster, Changeling
  Berserker, Lightning Crafter).
- "Phasing" — 12 cards (Taniwha, Teferi's Isle, Katabatic Winds, Shimmering
  Efreet, Ertai's Familiar).
- "Reinforce N—{cost}" — 9 of 11 cards (Brighthearth Banneret, Hunting
  Triad, Break Ties, Fowl Strike, Rustic Clachan).
- "Rampage N" — 9 cards (Chromium, Craw Giant, Wolverine Pack, Marhault
  Elsdragon, Aerathi Berserker).

**Reads.** Soulshift N (CR 702.46) is the death trigger "you may return
target Spirit card with mana value N or less from your graveyard to your
hand": its target is announced as the trigger goes on the stack, from its
controller's own graveyard, and the return is a "may". A changeling card is
a Spirit there (CR 702.73a), which every subtype-narrowed graveyard return
now reads. "Soulshift 4, soulshift 4" is two triggers, and an engine seat
aims the second past the card the first took.

**Reads.** Replicate {cost} (CR 702.56) is paid any number of times as the
spell is cast; the copy trigger that already served the one tap-cost
replicate goes on the stack above the spell and makes that many copies, each
with new targets if its controller likes. The human is asked how many times
to pay (as many as their mana allows) and then each copy's targets. An
engine seat pays once for each further target it would aim a copy at — an
opponent's for a harm, its own for a gift — any number of times for a spell
with no target, and never for a target it cannot judge. A replicated
permanent spell's copies become tokens.

**Reads.** Enlist (CR 702.154) is read, like exert, as an attack trigger
whose cost is the tap: its controller may tap an untapped creature that
isn't attacking and isn't summoning-sick (or has haste), and the attacker
gets +X/+0 until end of turn, X that creature's power. The human is shown
the creatures and picks one or none; an engine seat enlists its strongest
idle creature. "Whenever this creature enlists a creature" (Guardian of New
Benalia) is its own event.

**Reads.** Champion an [object] (CR 702.72) is two linked triggers. Entering,
its controller exiles another permanent of the named type — a changeling is
every creature type — or sacrifices the champion: the human chooses the
permanent or none, an engine seat exiles its cheapest and holds a champion
it has nothing to exile for. Leaving, it returns the exiled card to the
battlefield under its owner's control; a leave trigger with no exiled card
now resolves to nothing instead of falling through.

**Reads.** Phasing (CR 702.26a) acts as its controller's untap step begins:
each phased-in permanent with phasing that player controls phases out, at
the moment the ones that phased out earlier phase in, before anything
untaps. The engine's holding zones (Teferi's Protection) carry it, with
whatever is attached.

**Reads.** Reinforce N—{cost} (CR 702.77) compiles as the ability it
abbreviates, "{cost}, Discard this card: Put N +1/+1 counters on target
creature", activated from the hand like channel, on a creature, a land, an
instant or a sorcery card, whose own text still resolves when it is cast.
"Reinforce X—{X}…" (Wren's Run Hydra, Swell of Courage) keeps refusing: a
hand activation announces no X.

**Reads.** Rampage N (CR 702.23) triggers when the creature becomes blocked
and gives +N/+N until end of turn for each creature blocking it beyond the
first, counted once as the trigger resolves.

**Validation.** 59 focused tests at the three engine seats and the human's:
- soulshift returns a Spirit that fits, not a dearer Spirit or a Bears;
  Garami's two triggers take two cards; the human aims it at a changeling
  and may decline;
- an engine seat pays Shattering Spree's {R} twice for two further
  artifacts and spares its own; Train of Thought is paid while mana lasts;
  a spell with one target, a two-creature spell and an Aura are cast once;
  the human's copies each ask a target;
- Yavimaya Steelcrusher enlists the Hill Giant, never a summoning-sick or
  attacking creature, until end of turn; Guardian of New Benalia scries only
  when it enlists; the human may tap one or none;
- Wanderwine Prophets exiles a Merfolk and gets it back on death; a
  creature it only controlled returns to its owner; with nothing to exile
  it is sacrificed; a champion gone before its trigger resolves exiles
  nothing;
- Sandbar Crocodile and Teferi's Isle phase out, sit out other turns, and
  phase in untapped;
- Hunting Triad is discarded for three counters, or cast for three Elves;
  the discard is paid even when the target is gone;
- Craw Giant blocked by three creatures gets +4/+4, by one nothing; a
  blocker gone before the trigger resolves is not counted.

Over the family's 140 cards, executable cards go from 34 to 92, cards with
every row served from 0 to 76, and rows served from 118 of 297 to 214 of
294 (a replicate line is a way to cast and leaves the count; a champion is
two rows).

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds four flows: the human reinforces from their hand
with Brighthearth Banneret and aims the counter; is asked how many times to
pay Shattering Spree's replicate, pays twice and aims each copy; attacking
with Yavimaya Steelcrusher, is offered their idle creatures and taps one;
and, casting Wanderwine Prophets, is asked which other Merfolk to exile.

Not served: Haunt (10 cards) needs a card in exile watching the creature it
haunts, a link the engine does not have; Ripple (6), Recover (5) and Epic
(5) each need a subsystem of their own (casting revealed cards of the same
name, a graveyard listener that exiles when unpaid, a spell copied every
upkeep with casting locked); Provoke (8) needs a block requirement tied to
one attacker, where the engine has only "blocks this turn if able"; Amplify
(9) was not reached. Their rows keep refusing, as do the linked lines
"When a Faerie is championed with this creature" and "Whenever this
creature phases in".

The full suite passes 18,672 tests plus one expected failure across 1,100
files. A fresh four-seat Practice game finishes in 170 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 is unchanged: 4,610
executable buckets and 9,315 served rows.

This is the last of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
