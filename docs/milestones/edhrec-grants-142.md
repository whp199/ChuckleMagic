# EDHREC cluster 142 — quoted granted abilities, part one

An ability printed in quotation marks belongs to whatever gets it: a token
created "with" it, a creature that "gains" it until end of turn, the creature
an Aura or Equipment is attached to. This part serves the three places where
the object is the receiver: Beledros Witherbloom, Sedgemoor Witch, Circle of
Power, Mage Siege, Fable of the Mirror-Breaker, Freyalise, Llanowar's Fury,
Undying Malice, Feign Death, Supernatural Stamina, Fake Your Own Death,
Combat Research, Sticky Fingers, Kaldra Compleat, Bear Umbra, Diamond
Pick-Axe and Snake Umbra.

## Tokens created with an ability

"Create a 1/1 black and green Pest creature token with "When this token dies,
you gain 1 life."": the quote is the token's own printed line, beside its
keywords ("Flying" on a line of its own). The token then has the ability the
way any card does — the trigger bus reads it, the mana solver reads "{T}: Add
{G}." (Freyalise's Elf Druid), and a copy of the token has it too. A quote is
taken only when it compiles whole as the token's own trigger, activated
ability or mana ability; anything else refuses the token, and the older shapes
(can't block, toxic, the Spawn's mana, a defined power and toughness) keep
their own readers.

The creator's text no longer reads as the creator's: Sedgemoor Witch and
Beledros Witherbloom had been observing every Pest's death through the quote
in their own text.

## Until end of turn, "When this creature dies, return it"

One reading for the family: "Until end of turn, target creature [you control]
[gets +N/+M and] gains "When this creature dies, return it to the battlefield
tapped under its owner's control[ with a +1/+1 counter on it][ and you create
a Treasure token].""; Malakir Rebirth's "Choose target creature. You lose 2
life." is the same grant. The pump lands with it (Supernatural Stamina), the
counter comes back on the creature (Undying Malice, Feign Death), and the
Treasure is created whether or not the card could return (Fake Your Own
Death).

## An Aura's or Equipment's trigger for its creature

"Enchanted creature has "Whenever this creature deals combat damage to a
player, draw a card."" (Combat Research) and "has menace and "…"" (Sticky
Fingers) never fired: combat damage to a player was delivered only to the
creature itself. The Aura now watches its host. A quote after a keyword list
is read (Sticky Fingers, Kaldra Compleat), and Kaldra's "exile that creature"
exiles the creature its host damaged. The damage-token grant (The Reaver
Cleaver, Power Fist) keeps its own channel, with no second trigger beside it.

The audit counts such a sentence only when every quote in it is a trigger the
bus delivers for the host (it attacks, deals or is dealt damage, becomes the
target or blocked) and its effect does not name the creature itself — the
trigger resolves as the Aura, so Security Bypass's "it connives" stays
unclaimed.

## Also

"Wizards you control get +1/+0 and gain lifelink until end of turn": one
creature type in place of the noun, with or without keywords (Circle of
Power's second line, which made the whole spell castable; Elvish Warmaster's
and Lathliss, Dragon Queen's pumps). A creature a spell creates on its first
line is not in the set its later line pumps: every line is emitted against
the board the spell started on.

## The three seats

- The practice seat holds a death-return spell in its own main phase and
  casts it in answer to an opponent's spell that destroys, or deals lethal
  damage to, one of its creatures (it had cast Malakir Rebirth on an
  opponent's Craterhoof Behemoth, and Undying Malice with no target).
- An Aura that helps its creature (Rancor, Combat Research) goes only on the
  seat's own; with none it is held, where it had gone on an opponent's
  creature.
- A model reads the tokens' abilities from their rules text, and a creature
  carrying a death-return grant says so in its line.
- The human targets the death-return spells and attaches the Auras as before;
  the trigger fires for the creature.

## Not done

- Class grants ("Creatures you control have "…"", "Commander creatures you
  own have "…"", "Elves you control have "…""), mana and activated grants
  (Paradise Mantle, Abundant Growth, Insidious Roots, Bootleggers' Stash,
  Zombie Master, Umbral Mantle, Thornbite Staff) and emblems: cluster 143.
- A trigger an Aura grants still resolves as the Aura ("you" is the Aura's
  controller), so it fires only while the Aura's controller controls the
  creature, never on a quote that names the creature itself (Security
  Bypass's "it connives"), and "dies" or "enters" quotes are not delivered
  for a host.
- Circle of Power's new Wizard does not get its own +1/+0 and lifelink.
- Herd Heirloom's and Vorpal Sword's temporary quoted triggers; Not Dead After
  All's Wicked Role; Pest Infestation's "twice X"; Song of Totentanz's X Rats;
  Smaug's named token.

## The review

Two reviewers (the engine and the audit; the seats and the live paths)
found:

- Security Bypass's "it connives" delivered to the Aura (its +1/+1 counter on
  the Aura), Mari, the Killing Quill losing her own combat trigger, and an
  Aura on another player's creature paying the Aura's controller — the new
  delivery is now limited to an Aura's or Equipment's grant, for its own
  controller's creature, whose effect does not name the creature;
- quotes of grants to other permanents (Agent of the Iron Throne, Thornbite
  Staff, Sephiroth's emblem) silenced for the enactor — only a created
  token's quote is skipped now;
- a keyword list before a quote read across ordinary words, and not read by
  the attack observer; a token quote granting a keyword giving it to the
  token;
- Kaldra's "exile that creature" handed to the enactor when first strike had
  killed it (it now does nothing, as Mikaeus's "destroy it" does when the
  Human is gone);
- the practice seat never casting the death-return spells, and Auras that
  help going on opponents' creatures; the model not told of a death-return
  grant; the audit still leaving Combat Research's quoted line dead, and
  crediting a soulbond quote.

All are fixed with tests.

## Validation

12,303 passing tests plus one expected failure across 667 files (23 new).
The live top 3,000 reads 2,403/3,000 and 4,750/5,935 (+6 cards, +20 rows, no
regression); the fixed top 1,000 gains Bear Umbra's line (977/1,000,
1,783/1,825); the supplied corpus reads 294/310 and 538/586; the Golgari
Elves preset gains Elvish Warmaster's pump. Three scenes were driven through
the table (`scripts/drive-grants-142.mjs`) — the drive found the Witch
observing its own Pests' deaths. Four-seat Practice pods passed in 89 s,
86 s and 98 s with no stalls, refusals or fallbacks.
