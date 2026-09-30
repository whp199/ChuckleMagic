# 0.45.0 — Masks and Madness

Five Commander rules clusters serve six keyword mechanics that were unread
before: face-down creatures (morph, megamorph, disguise), manifest, manifest
dread and cloak, madness, foretell and plot. Together they cover about 475
Commander-legal cards, most outside the audited top 3,000, which is where
arbitrary decklists need them.

## 209 — Face-down creatures: morph, megamorph and disguise

A card with morph, megamorph or disguise can be cast face down from the hand
for {3}. The face-down spell and permanent is a 2/2 creature with no name,
text, colour, subtypes or mana cost; its printed card is kept hidden on the
object and every rule reads the face-down values. Disguise gives ward {2}.
Its controller may turn it face up any time they have priority by paying its
morph, megamorph or disguise cost: a special action that keeps its counters,
damage, tapped state and attachments. Megamorph adds a +1/+1 counter; "When
this creature is turned face up" abilities and observers such as Secret Plans
trigger. A countered face-down spell, or a face-down permanent leaving the
battlefield, is its printed card again; a blinked one returns face up.

Only the controller may look at a face-down permanent. The table shows other
seats a card back labelled "Face down", its controller sees the card; the log
and other seats' model prompts never name it. Face-down permanents do not
stack with identical permanents. "Face-down creatures you control get +0/+1"
and "… have menace" read the new face-down subject.

## 210 — Manifest, manifest dread and cloak

Manifest and cloak put cards from any zone onto the battlefield face down
(cloak with ward {2}); a manifested creature card turns face up for its mana
cost or its morph cost. Manifest dread looks at the top two cards, manifests
one and puts the other into the graveyard — the human chooses in the card
panel, which survives capture. Reality Shift manifests for the exiled
creature's controller. Kadena, Trail of Mystery, They Came from the Pipes,
Threats Around Every Corner and Yarus read face-down entries, face-down casts
and face-down combat damage. Dream Chisel and Obscuring Aether no longer
discount every creature spell.

## 211 — Madness

A discarded madness card goes to exile instead of the graveyard through every
discard path, and its trigger lets its owner cast it for the madness cost or
put it into the graveyard. Anje Falkenrath untaps only for madness cards.

## 212 — Foretell

During their turn a player may pay {2} and exile a foretell card face down; it
stays hidden from other seats and is cast from a later turn for its foretell
cost, with its normal timing — Saw It Coming answers from exile. "If this
spell was foretold / cast from exile" riders are read, including Delayed
Blast Fireball's "instead".

## 213 — Plot

A player may pay a card's plot cost and exile it face up at sorcery speed;
from a later turn it is cast without paying its mana cost, only as a sorcery.
"When this card becomes plotted" triggers, Aven Interrupter plots the spell it
exiles, and Doc Aurlock discounts plotting.

## Every seat

The card menu offers Cast face down, Turn face up, Foretell and Plot with
their costs, and the manual payment panel resumes each. Model seats have
`"faceDown": true` on CAST_SPELL and three new actions — TURN_FACE_UP,
FORETELL_CARD and PLOT_CARD — each described in the prompt with its cost and
timing. The practice AI casts face down, foretells or plots when it cannot
cast anything for its printed cost, turns face-down creatures up and casts
madness, foretold and plotted cards. The new special actions count as open
plays for priority stops.

## Verification

Focused suites cover all four seats for each mechanism: 20 tests for
face-down casting, 19 for manifest, 11 for madness, 9 for foretell and 10 for
plot, including hidden information, capture and seat transposition. The
browser driver `scripts/drive-face-down-209-213.mjs` (scenario
`face-down-209-213`) exercises all six flows through the table: the card menu
casts face down and turns face up, a model seat's face-down cast stays hidden,
manifest dread is chosen in the panel after a mid-choice capture, madness
casts a discarded Fiery Temper from a restored window, foretell and plot are
taken from the menu and their cards cast from the hand fan on a later turn.
Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 13,251 tests plus one expected failure across 740 files.
Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons have no card or ability regressions. The fixed
top 1,000 moves from 987 to 988 executable buckets and 1,807 to 1,808 served
rows out of 1,823 (Reality Shift). The top 3,000 moves from 2,653 to 2,657
buckets and 5,229 to 5,233 served rows; keyword lines that describe how a
card is cast leave the per-ability count, as dash and suspend do, so its
total falls from 5,917 to 5,909. The supplied corpus (298/310, 546/584) and
the seven presets are unchanged.

A pre-existing over-claim was corrected: "Face-down creature spells you cast
cost {1} less" had discounted every creature spell. Two entry-trigger readings
no longer mistake a land or type word in the effect for the trigger's subject,
and qualified combat-damage batch triggers now read the attackers that
connected.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for morph and megamorph (702.37),
disguise (702.168), face-down objects (708), manifest (701.40), cloak
(701.58), manifest dread (701.62), madness (702.35), foretell (702.143) and
plot (702.170).

Not yet served: non-mana morph, disguise and madness costs; turning
permanents face down (Ixidron); cloak- and manifest-then-attach Equipment;
Yarus' face-down death return; foretell and plot granted by other cards; and
"it becomes plotted" from the hand. Classifier coverage is an inventory, not
proof of arbitrary-deck support. Continue with five clusters per release,
starting with 214–218.
