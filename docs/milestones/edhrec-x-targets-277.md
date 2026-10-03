# EDHREC cluster 277 — X-count targets

A target count of X did nothing outside Curse of the Swine and one modal
form:
- Pest Infestation: "Destroy up to X target artifacts and/or enchantments.
  Create twice X 1/1 black and green Pest creature tokens with 'When this
  token dies, you gain 1 life.'";
- Crackle with Power: "Crackle with Power deals five times X damage to each
  of up to X targets.";
- Heliod's Intervention: "Choose one — • Destroy X target artifacts and/or
  enchantments. • Target player gains twice X life.";
- Silkguard: "Put a +1/+1 counter on each of up to X target creatures you
  control. Auras, Equipment, and modified creatures you control gain
  hexproof until end of turn.";
- Doppelgang: "For each of X target permanents, create X tokens that are
  copies of that permanent."

**The count.** These are the fixed-target session with X for a count, exactly
X or up to X. The spell's X decides it (`fixedSpellTargetSpec`): the stack
item's card at resolution, the card being cast at validation. Until X is
known the count stays "X", so the table asks for the targets once X is paid.
- A human clicks the board, and "Finish Targets" ends an "up to" session
  early. When a player may be a target (Crackle with Power's "each of up to X
  targets"), the picker offers the players' faces with the creatures and
  planeswalkers.
- The engine seat plans its largest affordable X, no more than its targets
  when the count is exact. It aims a destroy at the opponents' most expensive
  artifacts and enchantments, Crackle's damage first at what it kills and
  then at the opponents' faces (lowest life first), Doppelgang's copies at
  the most expensive nonlegendary nonland permanents, and Silkguard's
  counters at its own creatures.
- The actions: destroy, exile and counters as before; X token copies of
  each target; and "five times X" damage to each target, a face or a
  permanent. Untargeted sentences after (the Pests, Silkguard's hexproof)
  happen after the targets, with the spell's X.

**Heliod's Intervention.** The modal "destroy" form now reads exactly X as
well as up to X: an exact mode with fewer candidates than X is not offered to
the engine seat, and a human is asked for exactly X. "Target player gains
twice X life" asks for a player and gives that player the life.

**Silkguard's grant.** "Auras, Equipment, and modified creatures you control"
had been read as a filter that matched nothing. It is now the Auras and
Equipment the caster controls and the caster's modified creatures (CR 700.9:
a creature with a counter on it, equipped, or enchanted by an Aura its
controller controls), counted after the counters are placed.

**Where X is not the spell's.** The count is read only on an instant or
sorcery with {X} in its cost. Inside a mode, or on an ability, "up to X
target …" stays unread (a modal ability has no X to read), and "Target
player gains X life" stays unread on a card without {X}.

**Validation.** 19 focused tests:
- the reads (Curse of the Swine keeps its own session; the count resolves
  from X);
- Pest Infestation at three engine seats, with a selection over X refused;
  no targets (the Pests still come) and every target gone (the spell does
  nothing); the engine seat's own cast for its largest X;
- Crackle with Power at three engine seats (a creature and a face), and the
  engine seat's aim (what dies, then the lowest face);
- Doppelgang at three engine seats, with a selection under X refused;
- Heliod's Intervention at three engine seats: exactly X targets (one short
  refused) and a target player's life;
- Silkguard at three engine seats: counters on its own creatures only, then
  hexproof on the Equipment, the Aura, and the modified creatures only.

The browser drive adds three flows to `scripts/drive-keywords-274-278.mjs`:
- Pest Infestation for X=2: one target clicked, then Finish Targets;
- Crackle with Power for X=2: the AI's Serra Angel and AI2's face from the
  picker;
- Heliod's Intervention's first mode for X=2: exactly two targets.

The full suite passes 14,512 tests plus one expected failure across 834
files. A fresh four-seat Practice game finishes in 164 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,707 to 2,712
executable buckets and from 5,333 to 5,339 served rows: Pest Infestation,
Crackle with Power, Heliod's Intervention, Silkguard (both rows) and
Doppelgang. The fixed top 1,000, the presets and the supplied corpus are
unchanged.

Not yet served: March of Swirling Mist ("exile any number of blue cards …
costs {2} less for each"), Dance of the Manse, Kozilek's Command, and
Shigeki's channel.

This is the fourth cluster toward 0.59.0. Arbitrary valid Commander deck
support remains in progress.
