# EDHREC cluster 536 — Prevented, redirected, regenerated

A family measured over every Commander-legal card: five sentences printed on
291 cards, most of them ranked past 5,000, each read once for every card that
prints it.

- "Prevent all (combat) damage that would be dealt to/by <something> (this
  turn)." — served on 78 of the 134 cards that print it: Diamond Weapon,
  Loyal Unicorn, Kiora, the Crashing Wave, Dovin, Hand of Control, Ethereal
  Haze.
- "Prevent the next N damage that would be dealt to any target this turn." —
  50 of 58: Bandage, Barrenton Medic, Healing Salve, D'Avenant Healer,
  Kitsune Healer.
- "Regenerate target/enchanted/equipped creature." — 24 of 51: Ring of
  Xathrid, Blessing of Leeches, Dark Privilege, Vital Splicer, Regeneration.
- "Prevent the next N damage that would be dealt to target creature / you /
  this creature this turn." — 24 of 35: Squee's Toy, Palliation Accord,
  Oasis, Abuna's Chant, Abuna Acolyte.
- "The next N damage that would be dealt to X this turn is dealt to Y
  instead." — 11 of 15: Nomads en-Kor, Shaman en-Kor, Warrior en-Kor,
  Outrider en-Kor, Spirit en-Kor.

**Reads — prevent all.** The sentence is read whole: who would be dealt the
damage, what would deal it, or one thing for both ("to and dealt by"), and
for how long — "this turn", "Until your next turn," (Kiora, Dovin, Gideon of
the Trials: it lasts until its controller's next turn begins), or no duration
at all, a static line ("During your turn, …" applies on its controller's
turns only). The recipients read are you, players, creatures, creatures you
control, you and creatures or permanents you control, artifact creatures,
creature tokens you control, (other) attacking creatures of a type you
control, this creature (by its name and behind an ability word), the
creature an Aura or Equipment is attached to, "it", and a target. The
sources read are creatures, attacking or unblocked creatures, creatures of a
type, not of a colour, with or without flying, other than the target, the
creatures it is blocking or that block it, sources you control or don't,
artifact or colourless sources, a target, and the enchanted creature. A
human aims a targeted one by the usual click; an engine seat gives a shield
on damage dealt to its target to its own creature — the one about to die
first — and aims one on damage dealt by its target at an opponent's. Damage
that can't be prevented is dealt.

**Reads — the next N, any target.** A shield of N on the creature,
planeswalker or player chosen through the any-target picker, used up by what
it prevents from any sources and gone with the turn: as a spell, as a spell's
mode, behind every kind of cost, on an entry trigger, and as the quoted
ability an Aura or Equipment grants. An engine seat shields its creature that
is about to die — of combat as it is declared, or of an opponent's damage
aimed at it on the stack — and otherwise its own face; the practice seat
keeps an instant that is nothing but a shield out of its own main phase.

**Reads — regenerate.** The shield goes on the creature the source is
attached to (as it last was, when the Aura's own sacrifice paid for it), on
a Golem its controller controls, or on a target the filter reads: a colour,
an artifact creature, a creature with a +1/+1 counter or with power N or
greater, a permanent. An engine seat regenerates its creature that an
opponent's "destroy" or lethal damage is about to kill. Unattached, the
ability resolves and regenerates nothing.

**Reads — the next N, one recipient.** The same shield on a target creature
(any creature, or one the filter narrows), on its controller, on its source,
or on the creature its Aura enchants.

**Reads — redirection.** A shield of N (CR 614.9) that changes who is dealt
the damage, not what deals it: from the source, from the creature its Aura
enchants or from a target, to a target creature, to its controller, to the
source or to any target. It is no prevention, so "damage can't be prevented"
does not stop it; with the new recipient gone, it does nothing and the damage
is dealt as it would have been.

**Validation.** 71 focused tests at the three engine seats and the human's:
- Ethereal Haze stops a Craw Wurm in combat, not a Lightning Bolt, and
  nothing under Sunspine Lynx; Fleeting Flight's counter, flying and combat
  shield on "it";
- Kiora's +1 is aimed at an opponent's permanent only, holds through their
  turn and ends as her controller's next turn begins;
- Loyal Unicorn shields its controller's creatures in combat with their
  commander, and does nothing without it;
- the static lines: Diamond Weapon, Gideon Blackblade on his own turn,
  Temporal Isolation, Rescue Retriever's other attacking Soldiers, Wall of
  Shadows against the creature it blocks;
- Bandage, Barrenton Medic, Dawnfluke and Healing Salve at a face and at a
  creature, the shield spent by what it prevents, the target gone, the policy
  aim with and without a Shock on the stack;
- the human is offered every player, creature and planeswalker by the
  any-target picker for the spell, the ability and the trigger;
- Ring of Xathrid, Blessing of Leeches, Carapace and Vital Splicer
  regenerate from a Murder and from lethal combat damage; Wrath of God and
  Swords to Plowshares are not stopped;
- Squee's Toy, Palliation Accord, Ethereal Champion and Fylgja;
- Nomads en-Kor, Zhalfirin Crusader and Vassal's Duty: the damage redirected
  in combat and out of it, the recipient gone, under Sunspine Lynx;
- what stays unread: a source or colour of your choice, "this combat",
  riders on the damage prevented, two-target lines (Azorius Ploy, Carom), a
  "you may" at any target, an ability's shield mode (Balm of Restoration),
  Seedling Charm's Aura mode.

On the family's own list of 291 cards, the cards with an executable rung go
from 58 to 197, the cards with every row served from 0 to 162, and the rows
served from 159 to 349 of 533.

No wording was skipped. Within them, these stay refusing: the Gideons'
"Prevent all damage that would be dealt to him this turn" (their animation
is unread), conditions ("As long as you have a full party"), a source or a
colour of your choice, payoffs on the damage prevented, lines with two
targets, quoted grants that last a turn (Martyrdom, Run Wild), and
regeneration with a rider ("When it regenerates this way").

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds three flows: the human blocks AI's Craw Wurm with
Diamond Weapon, which is dealt none of its 6 combat damage, while a Lightning
Bolt still marks 3; in response to AI's Shock the human taps Barrenton Medic,
is offered every player and creature by the any-target picker and shields
their Grizzly Bears, which take 1 and live; and the human activates Nomads
en-Kor twice, is refused AI's Craw Wurm, names their Hill Giant, and the
Shock's 2 damage is dealt to the Giant instead.

The full suite passes 18,556 tests plus one expected failure across 1,098
files. A fresh four-seat Practice game finishes in 107 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 is unchanged: 4,608
executable buckets and 9,313 served rows.

This is the eighth of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
