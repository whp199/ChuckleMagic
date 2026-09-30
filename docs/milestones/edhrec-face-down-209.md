# EDHREC cluster 209 — face-down creatures: morph, megamorph and disguise

Morph, megamorph and disguise were unread keywords: about 227 Commander-legal
cards (153 morph, 43 disguise, 31 megamorph) could only be cast face up. They
can now be cast face down from the hand for {3}. The face-down spell is a 2/2
creature with no name, text, subtypes, colour or mana cost (mana value 0). It
uses its own timing, so a morph creature with flash is still cast face down at
sorcery speed. Casting face down is an alternative cost: it cannot be combined
with dash, warp, evoke, pitch, bestow, impending, a gift or a free permission.

A face-down permanent keeps its hidden card in `faceDownFront`
(engine/faceDown.js). Every rule reads the face-down values from the object:
abilities, types, power, colour and name matching all see a vanilla 2/2. A
disguised creature has ward {2}. A countered face-down spell, and a face-down
permanent leaving the battlefield for any zone, becomes its printed card
again; a blinked permanent returns face up. Copies of a face-down creature
take its face-down values and never its hidden card. Identical-permanent
stacking never groups face-down permanents, because whether two would stack
is itself hidden information.

Its controller may turn it face up any time they have priority by paying its
morph, megamorph or disguise cost (engine/faceDownAction.js). This special
action does not use the stack. The permanent keeps its counters, damage,
tapped state and attachments; megamorph adds a +1/+1 counter. Its "When this
creature is turned face up" abilities then trigger, as do observers such as
Secret Plans' "Whenever a permanent you control is turned face up". A mana
face-up cost is required; the thirteen other face-up costs (reveal a colour,
pay life, discard, a self-reducing disguise cost) are not read, and those
cards are not offered face down.

"Face-down creatures you control get +0/+1" (Secret Plans) and grants to
face-down creatures ("… have menace", Roshan) read the new subject qualifier.

**Hidden information.** The human sees an opponent's face-down permanent as a
card back labelled "Face down"; their own shows "Face down · <name>", and the
hover preview shows the card with a note. The log names only a face-down
creature until it is turned face up. Model prompts describe another seat's
face-down permanent as a nameless 2/2 and tell the controlling seat what its
own is and how to turn it face up; the prompt asks it not to name the card.

**Every seat.** The card menu offers Cast face down (with the face-down cost
and the keyword's cost) and Turn face up (with its cost). A model seat casts
face down with `"faceDown": true` on CAST_SPELL and turns face up with the new
TURN_FACE_UP action (`kind` names the way when there are two). The practice
AI casts a card face down when it cannot cast anything for its printed cost,
and turns a permanent face up when it has nothing else to cast. Face-up
special actions count as open plays for priority stops.

Rules: CR 702.37 (morph, megamorph), 702.168 (disguise), 708 (face-down
spells and permanents).

**Validation.** 20 focused tests cover all four seats: face-down casting and
refusals, validator timing, the countered spell, turning face up with and
without megamorph's counter, the turned-face-up trigger resolving, Secret
Plans' draw and anthem, Roshan's grant, disguise's ward, leaving the battlefield and
blinking, capture and seat transposition. The browser drive
`scripts/drive-face-down-209-213.mjs` (scenario `face-down-209-213`) casts
Exalted Angel face down from the card menu, checks the badge and the log,
restores a capture, turns it face up from the menu and resolves Secret
Plans; then a model seat casts Ainok Survivalist face down unseen and turns
it face up, destroying Sol Ring. A fresh four-seat Practice game finishes in
123 seconds with zero stalls or validator refusals.

Coverage has no card or ability regressions. Keyword lines that describe
how a card is cast are not counted as abilities (as for dash and suspend), so
the top 3,000's row total falls by one (Grim Haruspex's morph line) and the
fixed top 1,000 is unchanged at 987/1,000 and 1,807/1,823. Most morph and
disguise cards sit outside the top 3,000; the gain is in arbitrary decklists.

This is the first cluster toward 0.45.0. Arbitrary valid Commander deck
support remains in progress.
