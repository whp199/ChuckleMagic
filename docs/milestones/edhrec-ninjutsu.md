# EDHREC cluster 124 — ninjutsu

CR 702.49: "Ninjutsu [cost]" means "[Cost], Reveal this card from your hand,
Return an unblocked attacking creature you control to its owner's hand: Put
this card onto the battlefield from your hand tapped and attacking." Until now
the line compiled to nothing. In the live top 3,000: Nashi, Moon Sage's Scion,
Fallen Shinobi, Yuriko, the Tiger's Shadow (commander ninjutsu), Prosperous
Thief, Thousand-Faced Shadow, Silent-Blade Oni, Silver-Fur Master and Ink-Eyes,
Servant of Oni.

**The ability** (abilities.js). A hand ability — commander ninjutsu works from
the command zone too — whose costs are the mana and a returned creature (the
`returnToHand` cost atom with `unblockedAttacker`: an attacking creature no
blocker named), open by the `ninjutsuWindow` condition once blockers are
declared, through the end of combat. Every activation surface asks the one
check (`validateCosts`). Paying the cost records whom the returned creature was
attacking (its stored defender, the controller of the planeswalker it
attacked, or the other player at two seats) on the stack item.

**The entry** (`NINJUTSU_ENTER`). As the ability resolves, the card — if it is
still in its owner's hand, or in the command zone for commander ninjutsu —
enters tapped and attacking that player, unblocked, and never declared as an
attacker, so no attack trigger fires; it deals its combat damage as usual. A
ninja that left the hand in response does not enter; a commander leaves the
command zone without commander tax. Silver-Fur Master's "Ninjutsu abilities you
activate cost {1} less to activate" takes {1} of generic mana off each one.

**Every seat.** The human activates it from the hand card's menu (the
cycle-style button, "Ninjutsu" in its tooltip) or, for Yuriko, the command zone
button once blockers are declared, and picks the attacker to return in the cost
picker, which offers only unblocked attackers; the declare blockers step stops
for it. The engine seat is asked in its own declare blockers step when it holds
a ninjutsu it can pay for, and swaps its weakest unblocked attacker — nontoken
first, a token only at 1 power, never its commander — for a ninja that hits
harder or has a combat-damage trigger. A model seat uses CYCLE_CARD with
`returnCardId`; the prompt explains ninjutsu when one is listed.

Not read: the ninjas' other abilities that were already unserved (Nashi's and
Fallen Shinobi's impulse exile, Yuriko's reveal-and-drain, Silent-Blade Oni's
free cast from a hand, Thousand-Faced Shadow's copy of another attacker,
Ink-Eyes' graveyard steal) — their ninjutsu row is served, the rest remains.

Twelve tests (`src/engine/__tests__/edhrec-ninjutsu.test.js`, fixture
`edhrec-ninjutsu.json`): the compile for every ninja, the discount, the window
(after blocks only, an unblocked attacker only), the cost and its recorded
defender (four seats and two), the entry and its combat damage, a ninja gone
from hand, Yuriko from the command zone without tax, the engine seat's plan and
its refusals, the validator, the prompt, and the priority walk. Driven in the
browser through the real controls (`scripts/drive-ninjutsu.mjs`,
`scenarios/ninjutsu.json`), three scenes: the human's unblocked Grizzly Bears
returned for Ninja of the Deep Hours, which enters attacking and deals 2;
Yuriko through the command zone button; an engine seat swapping its unblocked
Bears for its own Ninja.
