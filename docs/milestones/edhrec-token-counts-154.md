# EDHREC cluster 154 — token counts

The token makers whose count, body or kind the compiler did not read: an
{X} spell's bare "Create X …", a threshold on X, a large printed number, two
different tokens in one sentence, a count of the turn's deaths or of another
player's board, and three game-defined artifact tokens.

**The bare X.** "Create X 1/1 white Warrior creature tokens" with no
where-tail is the X of the card's own cost (`bareXTokenSpec`, bound to the
spell's X only where the mana cost prints {X}): Secure the Wastes, Grand
Crescendo, Song of Totentanz, White Sun's Twilight, Finale of Glory. "Create
twice X …" is two per unit. Awaken the Woods' "Forest Dryad land creature
tokens" are Land Creatures (`Token Land Creature — Forest Dryad`) whose Forest
subtype taps for {G}.

**If X is N or more.** Finale of Glory's "If X is 10 or more, also create X
4/4 … Angels" gates the second mint on the spell's X (`xMin`, read by a
general gate in the emitter). White Sun's Twilight's "If X is 5 or more,
destroy all other creatures" is moved before its Mites, so "other" spares the
tokens — the reading Martial Coup's registry entry has always had.

**The grant that follows the mint.** "Creatures you control gain
indestructible until end of turn" after a mint reaches the tokens it made
(Grand Crescendo, Song of Totentanz's haste): each mint carries the grant as
the token factory's end-of-turn keyword.

**Counts and bodies.** "Create thirteen tapped …" (Army of the Damned: any
printed count before "tapped"); Wurmcoil Engine's deathtouch Wurm "and" its
lifelink Wurm (the token group, joined by "and" as well as by a comma);
Mahadi's "a Treasure token for each creature that died this turn" (the turn's
death tally, `creaturesDiedThisTurn`, counted per death event and cleared
with the turn); Cavern-Hoard Dragon's "for each artifact that player
controls" (the damaged player's board, `countSeat: 'eventPlayer'`); Goldvein
Hydra's "tapped Treasure tokens equal to its power" (its power as it last
existed); Aura Mutation's "where X is that enchantment's mana value" (the
destroyed enchantment's, off the casualty ledger — `casualtyStatOf`);
Urabrask's Forge's X/1 Horror (an X power over a printed toughness), whose
end-step sacrifice now reaches a mint sized after the oil counter.

**Gold, Blood and Lander.** Their game-defined abilities compile whole on
the token (Curse of Opulence, Voldaren Estate, Horizon Explorer). A token's
rules text is no longer read by the "swallowed clause" guard (the Lander's
"…, then shuffle.").

**Drive.** `scripts/drive-token-counts-154.mjs`: the human pays X = 3 for
Secure the Wastes; White Sun's Twilight at X = 5 gains 5 life, destroys an
opponent's Dreadmaw and leaves five Mites; the human Murders their own
Wurmcoil Engine and gets both Wurms; ai2's Cavern-Hoard Dragon hits the
human and makes a Treasure for each of the human's two artifacts.

**Not done.** Tempt with Vengeance and Tempt with Bunnies (a tempting offer
of tokens), the attacked-curse cycle (Curse of Opulence's "Each opponent
attacking that player does the same"), Pest Infestation's X targets, Call the
Coppercoats, Quartzwood Crasher's damage-sized Dinosaur, Anim Pakal, Insidious
Roots' graveyard-leave trigger, Voldaren Estate's cost reduction, Horizon
Explorer's "Lands you control enter untapped", Hell to Pay's excess damage,
Shark Typhoon's cycling X.
