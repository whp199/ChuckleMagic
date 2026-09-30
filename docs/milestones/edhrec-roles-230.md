# EDHREC cluster 230 — Role tokens

Thirty-eight Commander-legal cards create Role tokens (Wilds of Eldraine).
A Role is an Aura enchantment token created attached to a creature, and the
game defines its text. None of these sentences were read. The seven Roles are
now game-defined tokens (Cursed, Monster, Royal, Sorcerer, Virtuous, Wicked
and Young Hero), and the statics engine reads their lines like any Aura's:
- Cursed sets base power and toughness 1/1;
- Monster gives +1/+1 and trample;
- Royal gives +1/+1 and ward {1};
- Virtuous gives +1/+1 for each enchantment its controller controls.

The Role sentences compile in three forms:
- "Create a Monster Role token attached to target creature you control" and
  its variants ("another", "up to one", "an opponent controls", "attacking")
  aim at the ability's target (Diminisher Witch, Syr Armont, Ellivere of the
  Wild Court, Protective Parents).
- "… attached to it" or "… that creature" attaches to the object the ability
  already names. That is its target (Monstrous Rage, Royal Treatment), or the
  creature that entered (Cursed Courtier, Faunsbane Troll).
- "For each creature your opponents control, create a Cursed Role token
  attached to that creature" puts one on each (Asinine Antics), and so does
  Twisted Sewer-Witch's "for each Rat you control".

Only a player's newest Role on a permanent stays. When a second one attaches,
the older one is put into the graveyard and, as a token, ceases to exist. A
Role another player controls stays. Wicked Role's "When this Aura is put into
a graveyard" trigger fires however it leaves, and each opponent loses 1 life.
Young Hero Role's attack trigger puts a +1/+1 counter on the attacking
creature while its current toughness is 3 or less. Sorcerer Role's attack
trigger scries 1. An engine seat aims the buff Roles at its own creatures.

A Role sentence aimed at a second target stays unread, rather than borrowing
the target the spell was cast with. That covers Shatter the Oath's destroy,
Eriette's Whisper's opponent, and Cut In's and Twisted Fealty's own first
paragraphs.

**Validation.** 20 focused tests:
- the compiled forms, and the refusals;
- Monstrous Rage at each of the four seats (a 5/3 trampler);
- a newer Role replacing the older one at each seat, while another
  player's Role stays;
- Lord Skitter's Blessing's Wicked Role at each seat, and its life loss when
  a Lightning Bolt kills its creature;
- Asinine Antics, Cursed Courtier and Syr Armont;
- Young Hero Role at each seat, with and without its counter;
- Sorcerer Role's scry.

The browser drive casts Monstrous Rage at the player's own Grizzly Bears, and
a Monster Role attaches. Royal Treatment on the same Bears then attaches a
Royal Role, and the Monster Role is gone. The full suite passes 13,453 tests
plus one expected failure across 757 files. A fresh four-seat Practice game
finishes in 109 seconds with zero stalls or validator refusals.

Coverage has no regressions. The Role cards all rank below the audited top
3,000 (Royal Treatment and Monstrous Rage sit just past it), so those numbers
do not move. Measured on their own, 27 of the 38 now execute (46 of 61
served rows). The four adventure halves are among them (Croaking Curse,
Guard Change, Betroth the Beast, Price of Beauty).

Not yet served:
- a Role beside a second target (Shatter the Oath, Eriette's Whisper, Cut
  In, Twisted Fealty, Become Brutes, Curse of the Werefox's fight);
- Witch's Mark, whose optional discard beside another paragraph keeps the
  whole spell unread;
- "You may pay {1}. When you do, create …" (Merry Bards, Spellbook Vendor);
- a Role on a creature returned from the graveyard (Return Triumphant) or
  given to a dying creature (Not Dead After All).

This is the second cluster toward 0.49.0. Arbitrary valid Commander deck
support remains in progress.
