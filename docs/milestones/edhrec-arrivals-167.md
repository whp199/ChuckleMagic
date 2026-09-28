# EDHREC cluster 167 — entering and dying qualifiers

**The creature the event named.** "It gets +2/+0 and gains haste until end
of turn" (Enduring Courage, Weathered Sentinels) pumps the trigger's subject;
"it gains haste until your next turn" (Chainer) is cluster 110's grant that
outlives the turn; "untap it" untaps the subject when no control change
carries it (Amulet of Vigor).

**What it was.** The death observer now checks the dying creature's
qualifiers: a creature subtype ("another Zombie you control", Wilhelt — which
fired on every death before), "without flying" (Luminous Broodmoth), "with a
-1/-1 counter on it" (Necroskitter). The entry observer checks "enters
tapped" (Amulet of Vigor). New intervening conditions on the subject:
"if it had no counters on it" (Unstoppable Slasher), "if it didn't have
decayed" (Wilhelt), "if its toughness was less than 1" (Massacre Girl, Known
Killer), "if you didn't cast it from your hand" (Chainer — a permanent
spell's entry now records the zone it was cast from); a death trigger's
condition is checked as it triggers.

**Returns.** "Return it to the battlefield [tapped] under its owner's control
[with N … counters on it]" on a death trigger, for the card itself
(Unstoppable Slasher's two stun counters) or one an observer watched
(Luminous Broodmoth's flying counter), and Necroskitter's "return that card to
the battlefield under your control", through the departure link — now
stamped whenever a permanent on the battlefield watches deaths to return
them. Liesa, Forgotten Archangel's "return that card to its owner's hand at
the beginning of the next end step".

**Energy and experience.** "You get {E}{E}{E}" and "you get an experience
counter" add player counters (Guide of Souls, Chthonian Nightmare,
Aethersquall Ancient, Meren). An energy cost — "{E}" in a cost or "Pay eight
{E}" — is now checked against the controller's energy and paid off it; before
this, energy costs were free.

**The rest.** Intruder Alarm (every player's creatures untap; its static
keeps creatures tapped in their controllers' untap steps), Junk Winder's
"It doesn't untap during its controller's next untap step", Hero's Blade and
Thornbite Staff attaching to the creature that entered, Lord Skitter's "exile
up to one target card from an opponent's graveyard".

**Drive.** `scripts/drive-arrivals-167.mjs`: Enduring Courage pumps a cast
Grizzly Bears; Luminous Broodmoth returns a Bolted Grizzly Bears with a
flying counter; Amulet of Vigor untaps Dismal Backwater. The drive helper
now answers a trigger-order question in printed order.

**Not done.** Meren's end-step return, Guide of Souls' reflexive energy
payment, Mari's hit counters, Emiel's paid counter, Warden of the Grove's
endure, Hazel's Brewmaster.
