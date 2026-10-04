# EDHREC cluster 337 — Until your next turn

Grants until their controller's next turn that did nothing:
- Vivien, Champion of the Wilds: "+1: Until your next turn, up to one
  target creature gains reach and vigilance.";
- Dihada, Binder of Wills: "+2: Up to one target legendary creature gains
  vigilance, lifelink, and indestructible until your next turn.";
- Emeria's Call: "Create two 4/4 white Angel Warrior creature tokens with
  flying. Non-Angel creatures you control gain indestructible until your
  next turn.";
- Venat, Heart of Hydaelyn's back face, Hydaelyn, the Mothercrystal: "put a
  +1/+1 counter on another target creature you control. Until your next
  turn, it gains indestructible. If that creature is legendary, draw a
  card.";
- Ral, Leyline Prodigy: "+1: Until your next turn, instant and sorcery
  spells you cast cost {1} less to cast."

**Reads.** A grant until its controller's next turn may aim at up to one
target, may name the duration first, and may spare a creature type. "If
that creature is legendary" reads the ability's target as it resolves. A
spell discount may last until its controller's next turn, like the spell
tax before it. One older defect is fixed: a one-shot whose sentence read
like a static grant ("Non-Angel creatures you control gain indestructible
until your next turn") was filed as a static on a sorcery and did nothing;
only "until end of turn" kept such sentences out before.

**Validation.** 17 focused tests, most at three engine seats:
- the reads;
- Vivien's reach and vigilance on Grizzly Bears, carried past the turn;
- Dihada's grants on a legendary creature, and a nonlegendary target
  refused;
- Emeria's Call's two Angels and its indestructible Bears, not its Angels;
- Hydaelyn's counter, indestructibility and draw for a legend, and no draw
  for a Bear;
- Ral's {1} discount on its controller's instant, none on a creature or an
  opponent's instant;
- a human offered Vivien's +1 with up to one target.

The browser drive `scripts/drive-keywords-334-338.mjs` adds two flows:
- the human's Vivien gives their Grizzly Bears reach and vigilance until
  their next turn;
- the human's Emeria's Call makes two Angels and makes their Grizzly Bears
  indestructible until their next turn.

The full suite passes 15,628 tests plus one expected failure across 894 files.
A fresh four-seat Practice game finishes in 82 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,779 to 2,780 executable
buckets and from 5,487 to 5,489 served rows (Emeria's Call and Venat, Heart of
Hydaelyn); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,264 to 4,267 executable buckets and from
8,609 to 8,613 served rows.

Not yet served: the animations until their controller's next turn (Karn,
the Great Creator, Wrenn and Realmbreaker, Nissa, Vital Force), Song of
Freyalise's mana until its controller's next turn, and the locks and
damage changes until a player's next turn (Avatar's Wrath, Hope of
Ghirapur, Lightning, Army of One, Jeska, Thrice Reborn).

This is the fourth cluster toward 0.71.0. Arbitrary valid Commander deck
support remains in progress.
