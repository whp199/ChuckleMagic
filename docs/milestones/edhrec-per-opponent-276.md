# EDHREC cluster 276 — per-opponent targets

"For each opponent, … up to one target … that player controls" did nothing:
- Grasp of Fate: "When this enchantment enters, for each opponent, exile up
  to one target nonland permanent that player controls until this
  enchantment leaves the battlefield.";
- The True Scriptures, Sheoldred's back face: chapter I "For each opponent,
  destroy up to one target creature or planeswalker that player controls.",
  and its other chapters, "Each opponent discards three cards, then mills
  three cards." and "Put all creature cards from all graveyards onto the
  battlefield under your control. Exile this Saga, then return it to the
  battlefield (front face up).";
- Sepulchral Primordial: "When this creature enters, for each opponent, you
  may put up to one target creature card from that player's graveyard onto
  the battlefield under your control.";
- deeper in the pool: Riptide Gearhulk ("… into its owner's library third
  from the top"), Bronzebeak Foragers (exile until it leaves), Dismantling
  Wave (destroy), Hammers of Moradin (tap), Blatant Thievery ("gain control
  of target permanent that player controls"), and In the Darkness Bind
  Them's chapter IV and Hideous Taskmaster (gain control until end of turn,
  untap, haste; the Taskmaster's trample and annihilator 1).

**The session.** Each sentence is one fixed-target session with a
per-opponent rule (`engine/fixedTargets.js`): the targets' controllers are
different opponents, and a required target (Blatant Thievery's) names one
for each opponent who controls a legal one. Each target remembers the seat
it was chosen from. At resolution a target that has changed controller is
illegal ("that player controls"), and the others still resolve.
- An engine seat takes each opponent's highest-mana-value candidate.
- A human casting the spell clicks the board; a second target from one
  opponent is refused with a note. A human's trigger opens the target
  picker, one tile per seat, where a second pick from a seat replaces the
  first.
- The actions: exile until the source leaves (linked to it; if it has
  already left, nothing is exiled), into each owner's library at a depth,
  and the steals (until end of turn, untapped, with haste; other keywords
  until end of turn, and annihilator through its granted attack trigger).
  Destroy, exile and tap are the session's own.
- A copy that chooses new targets keeps to its controller's opponents'
  permanents.

**Graveyards** (`engine/perOpponentGraveyard.js`). Sepulchral Primordial's
targets are one creature card in each opponent's graveyard, each followed
as that object in that graveyard. At resolution the cards still there are
the legal targets. Each "you may" is the controller's: a human chooses
which of them to put onto the battlefield (a question that survives save
and resume), and an engine seat puts them all.

**The Scriptures' other chapters.** "Each opponent discards three cards,
then mills three cards." reads as its two instructions. "Put all creature
cards from all graveyards …" reads inside a chapter as it did alone. "Exile
this Saga, then return it to the battlefield" returns it front face up,
under its owner's control.

**A coverage correction.** A trigger that must use the stack because of one
of its atoms (a scry, a surveil, an exile and return, the Ring's temptation)
was counted served on that alone, even with an unread sentence beside it.
It is now served only when every atom is read. Two rows are no longer
counted: There and Back Again's chapter I ("can't block for as long as you
control this Saga") and Grave Researcher's upkeep trigger ("… becomes
prepared"). The Great Work's chapter III, whose "Exile this Saga, then
return it" now reads, is not counted either, because its graveyard casts
are still unread.

**Validation.** 30 focused tests:
- the reads;
- Grasp of Fate at three engine seats (each opponent's best nonland
  permanent exiled, lands and smaller permanents left; all return when the
  Grasp leaves), and a human controller refused two targets from one
  opponent;
- Dismantling Wave at three engine seats, with a selection naming one
  opponent twice refused; Desecrate Reality's target words;
- Riptide Gearhulk at three engine seats (third from the top);
- the True Scriptures' three chapters at three engine seats;
- Hammers of Moradin's attack; Blatant Thievery and In the Darkness Bind
  Them at three engine seats; Hideous Taskmaster's riders and its borrowed
  creature's annihilator trigger;
- a target that changed controller before resolution;
- Sepulchral Primordial at three engine seats, and a human controller
  (targets, a target that left, the restorable question, a partial answer);
- a copy's new target;
- the coverage guard (The Great Work's chapter III unserved, the True
  Scriptures' served).

The browser drive adds three flows to `scripts/drive-keywords-274-278.mjs`:
- the human's Grasp of Fate: in the picker, the AI's Hill Giant replaces its
  Serra Angel, AI2's Mind Stone joins, and both return after Disenchant;
- the human's Dismantling Wave on the board: a second AI artifact is
  refused;
- the human's Sepulchral Primordial: a creature card from two graveyards,
  then only AI2's Hill Giant is put onto the battlefield.

The full suite passes 14,493 tests plus one expected failure across 833
files. A fresh four-seat Practice game finishes in 156 seconds with zero
stalls or validator refusals.

The top 3,000 goes from 2,706 to 2,707 executable buckets and from 5,330
to 5,333 served rows. Grasp of Fate, Sheoldred // The True Scriptures (all
three chapters) and Sepulchral Primordial gain; the correction above removes
There and Back Again's and Grave Researcher's over-claimed rows. The fixed
top 1,000, the presets and the supplied corpus are unchanged.

Not yet served: Desecrate Reality (its adamant sentence), Bronzebeak
Foragers' {X}{W} ability, The Balrog of Moria's reflexive "When you do",
Diluvian Primordial's casts, Tasha's page counters, and "for each player"
(Nils, Discipline Enforcer).

This is the third cluster toward 0.59.0. Arbitrary valid Commander deck
support remains in progress.
