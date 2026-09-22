# The card menu (0.28.0)

Reported for the next release: "the tiny little menu when clicking a card —
tap, attack, etc — is ugly and doesn't respect context. Needs fixing."

**What it was.** A row of 14px icons drawn inside the card's own box, so it
shrank with every lane's scale (a land in an unfocused pod lane is drawn at
0.30). It offered the same row everywhere: on a battlefield card Tap, Attack,
Block, Flip, Activate, +1/+1 counter, Return to hand, Exile and Destroy — on a
creature in a main phase, on an opponent's permanent, with the rules enforced;
in hand Cast or Play, the first hand ability only, Suspend and Discard. Only
the tooltips said what the icons were.

**What it is.** A labelled popover (`components/CardActionMenu.jsx`), drawn in
a portal at full size beside the card — above a hand card, to the right or
left of a permanent — themed by the app's colour variables. The card's name
and type line head it, with its state (Tapped, Summoning sick, Attacking,
Marked to attack, Blocking). Arrow keys move through it, Enter presses,
Escape or a click elsewhere closes it; one menu is open at a time; a
permanent's menu follows the card when its lane moves (a pod lane widening as
it takes focus).

**What it offers** is decided by `components/cardMenuModel.js`, which asks the
questions the click handlers ask, so the menu offers what a click would do:

- **In hand**: Play land (or "Play from graveyard" for a permitted ghost card)
  and the back face's land; Cast with the mana cost; every hand ability named
  by its printed keyword (Cycling, Swampcycling, Channel, Transmute, Ninjutsu,
  Exile for mana) with its cost; Suspend N with its cost.
- **Your permanent**: Tap for mana with what it floats ("{G}", "{W} or {U}"),
  or Untap to take back what it floated; every activated ability, listed with
  its cost and its effect (a planeswalker's loyalty abilities among them), and
  clicking one activates that ability rather than opening the picker; Attack
  or Remove from attack in your own declare attackers step before the
  declaration; Block…, Cancel block when you are one of the attacked seats in
  the declare blockers step.
- **Always**: Show back face / Show front face for a double-faced card.
- **Sandbox mode only**: Tap/Untap any permanent, add or remove a +1/+1
  counter, Return to hand, Exile, Put into graveyard, Discard — and the +/−
  on a card's counter chip. With the rules on these were never legal actions.

Something the card would normally offer but cannot do right now is shown
greyed out with the reason: the land drop is used, a sorcery on another
player's turn, a sorcery-speed ability outside your main phase, a loyalty
ability without the loyalty, summoning sickness, a tapped would-be blocker,
blocks declared in APNAP order. What never applies here is left out: combat
outside its step, anything on another seat's card. A card with nothing to
offer opens nothing.

Double-clicking a hand card still plays or casts it. Double-clicking a
permanent runs its menu's tap — a mana source's Tap for mana or Untap — and
with the rules on does nothing to a creature or to another seat's permanent
(it used to tap either). The combat panel's instructions name the new items
("click a creature and choose Attack", "choose Block…, then click the
attacker"). Fixed on the way: the manual tap and counter tools looked for a
pod seat's permanent on the `ai` seat's battlefield, so they did nothing to
the third and fourth seats' cards in sandbox mode; `describeCost` names a
self-discard "Discard this card".

Sixteen tests (`src/components/__tests__/card-menu-model.test.js`): the land
play and the cast with their gates, the opponent's-turn instant and sorcery,
the sandbox-only Discard, a hand ability's printed name and cost, a
land-only ghost card, a seat the human does not play, the mana tap and the
refund untap, a creature in a main phase offering nothing, Attack / its
refusal / Remove from attack, Block / its refusal / Cancel block, the pod's
APNAP block order, an activated ability's cost and a sorcery-speed refusal,
another seat's permanent with the rules on and in sandbox, the back face, the
state line, the floated-mana text. Driven in the browser through the real
table (`scripts/drive-card-menu.mjs`, `scenarios/card-menu.json`), five
scenes: the hand (Play land, then the used land drop named; Cycling; Cast);
permanents (Tap for mana then Untap; a creature and an opponent's permanent
opening nothing; Daretti's loyalty abilities with the −10 refused for want of
loyalty; Equip); the declare attackers step; the declare blockers step; and
sandbox mode on another seat's permanent in a scaled pod lane — the menu full
size beside it. The drives that press the menu's items (transmute, channel,
suspend, modal lands, shared exile) pass unchanged.
