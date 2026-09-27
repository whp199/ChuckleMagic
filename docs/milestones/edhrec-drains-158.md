# EDHREC cluster 158 — drains and compound riders

The life drains and the "… and you …" riders whose halves the compiler read
on their own but never together.

**"<a sentence> and you <a sentence>".** When no template reads a sentence
whole, a trailing "and you draw / gain / lose / scry / …" is read as a second
sentence the controller does: Midnight Reaper's "this creature deals 1 damage
to you and you draw a card", Sword of Fire and Ice's "this Equipment deals 2
damage to any target and you draw a card" (the any-target question, the draw
riding whichever target is chosen), Sword of War and Peace (damage equal to
the damaged player's hand, life for the controller's), Sword of Light and
Shadow (the life, then "you may return up to one target creature card"),
Kambal, Consul of Allocation ("that player loses 2 life and you gain 2
life"), Quintorius Kand's cast trigger, Aurelia's second trigger, Y'shtola.

**Every player.** "Each player loses N life" (Summon: Primal Odin, and
Stormfist Crusader's "each player draws a card and loses 1 life" through the
subject the draw names) — every live seat, APNAP.

**The event's player.** In a trigger that targets nothing, "that creature's
controller" / "its controller" is the controller of the creature the event
named (Revenge of Ravens' attacker, Parasitic Impetus's enchanted creature,
Hissing Miasma) — resolved as the trigger resolves instead of waiting on a
stack target that never exists — and only the head of "… loses 1 life and you
gain 1 life" is theirs. "You may have that player lose 1 life" (Suture
Priest, Blood Seeker) is the event's player, at the controller's option.

**The entering creature's toughness.** "You gain life equal to that
creature's toughness" / "its toughness" on an entry trigger (Righteous
Valkyrie, Verdant Sun's Avatar, Wolverine Riders): the creature that entered
(`subjectToughness`).

**Kaervek the Merciless.** "Kaervek deals damage equal to that spell's mana
value to any target" — the flat any-target trigger, sized by the cast spell
(its X included).

**Dark Confidant and Yuriko.** "Reveal the top card of your library and put
that card into your hand" — a move, not a draw — then life lost equal to its
mana value, by the controller (Dark Confidant, Dark Tutelage) or by each
opponent (Yuriko).

**Drive.** `scripts/drive-drains-158.mjs`: the human Murders their own Bears
beside Midnight Reaper (1 damage, a card); the human's Lightning Bolt with an
opponent's Kambal (−2 for the human, +2 for Kambal's controller); the human's
equipped Bears connect and the human aims Sword of Fire and Ice's 2 damage at
the defender and draws.

**Not done.** Creeping Bloodsucker's "the damage dealt this way", The Scarab
God's "and you scry X", Valley Rotcaller's creature-type list, Debt to the
Deathless's "two times X", Generous Plunderer's and Sunspine Lynx's per-player
damage, Guide of Souls' energy.
