# EDHREC cluster 171 — keyword mechanics

**Outlast {cost}** compiles as the ability it abbreviates: "{cost}, {T}: Put
a +1/+1 counter on this creature. Activate only as a sorcery." (Abzan
Falconer, Envoy of the Ancestors).

**Afflict N**: "Whenever this creature becomes blocked, defending player
loses N life" (Neheb, the Eternal). The becomes-blocked event now carries its
defender on the payload, so a stacked trigger knows the defending player.

**Living weapon and For Mirrodin!**: the Equipment's entry trigger makes the
0/0 black Phyrexian Germ (or the 2/2 red Rebel) and attaches the Equipment to
it (Nettlecyst, Kaldra Compleat, Bitterthorn).

**Umbra armor** (totem armor): if the enchanted creature would be destroyed —
by a destroy instruction, a wipe or lethal damage — the damage is removed and
the Aura is destroyed instead (Bear Umbra, Snake Umbra, Hyena Umbra).

**Offspring {cost}**: the squad-shaped optional cost, paid at most once, and
a 1/1 token copy on entry (Coruscation Mage, Agate Instigator, Starscape
Cleric, Iridescent Vinelasher). Both the human's cast walk and the AI's cast
cap it at one payment.

**Modal heads**: "choose any number —" groups its bullets (Rankle), and "Each
player loses 1 life and draws a card" reads; Rankle's trigger still waits on
its decision modes.

**Drive.** `scripts/drive-keywords-171.mjs`: Wrath of God destroys Bear Umbra
instead of the creature wearing it; Nettlecyst makes a Germ and attaches.

**Not done.** Reconfigure, Soulbond, Foretell, Plot, Modular, Devour,
Buyback.
