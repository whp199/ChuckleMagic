# EDHREC cluster 379 — Granted activated abilities

Abilities in quotation marks that a card gives other permanents:
- The Odd Acorn Gang: "Squirrels you control have "{T}: Target Squirrel gets
  +2/+2 and gains trample until end of turn. Activate only as a sorcery."";
- Squirrel Nest: "Enchanted land has "{T}: Create a 1/1 green Squirrel
  creature token."";
- Rain of Filth: "Until end of turn, lands you control gain "Sacrifice this
  land: Add {B}."";
- Retraction Helix: "Until end of turn, target creature gains "{T}: Return
  target nonland permanent to its owner's hand."";
- Song of Freyalise's chapters I and II: "Until your next turn, creatures you
  control gain "{T}: Add one mana of any color."";
- The Grand Evolution's chapter III: "Until end of turn, creatures you control
  gain "{1}: This creature fights target creature you don't control."";
- Skittering Invasion and Spawning Bed: Eldrazi tokens that "have "Sacrifice
  this token: Add {C}."".

**Reads.** A plural creature type ("Squirrels you control have …") is a
class grant to that type's creatures its controller controls, and an Aura's
"Enchanted land has …" is its land's. A grant for a while compiles the quote
as the permanent's own ability: to each of its controller's lands or
creatures as the effect resolves, or to the target. "Until end of turn" ends
with the turn; "until your next turn" ends as that turn begins, through every
opponent's turn between. "Create … tokens. They have "…"" is the "with" form.
A target of one creature type ("target Squirrel") now restricts the target to
that type; before, it restricted nothing.

**Validation.** 21 focused tests at three engine seats:
- The Odd Acorn Gang's Squirrels pumping the Gang at sorcery speed, and no
  grant for a Bear or an opponent's Squirrel, nor a Bear as the target;
- Squirrel Nest's land making a Squirrel, and no grant for another land;
- Rain of Filth's land sacrificed for {B}, and the grant gone next turn;
- Retraction Helix's creature bouncing an opponent's Sol Ring;
- Song of Freyalise's creatures tapping for any color through three
  opponents' turns, and not after;
- The Grand Evolution's fight for {1}, and the Saga back as Vorinclex;
- Skittering Invasion's five Spawn and Spawning Bed's three Scions.

The browser drive `scripts/drive-keywords-379-388.mjs` (scenario
`keywords-379-388`) starts with two flows:
- the human's Ravenous Squirrel pumping The Odd Acorn Gang;
- the human's Rain of Filth and a Forest sacrificed for {B}.

The full suite passes 16,427 tests plus one expected failure across 936 files.
A fresh four-seat Practice game finishes in 159 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,400 to 4,404
executable buckets and from 8,895 to 8,904 served rows.

Not yet served: Ichormoon Gauntlet's loyalty grants, Mm'menon's restricted
mana, Ygra's Food grant, Toralf's Hammer, and the lord-granted triggers
(Danny Pink, Dionus, Unctus, Spiteful Sliver).

This is the first of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
