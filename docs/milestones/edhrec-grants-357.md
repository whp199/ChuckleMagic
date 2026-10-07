# EDHREC cluster 357 — Granted keywords

Keyword grants that did nothing:
- Cyberman Patrol: "Artifact creatures you control have afflict 3.";
- Lost Monarch of Ifnir: "Other Zombies you control have afflict 3.";
- Adriana, Captain of the Guard: "Other creatures you control have melee.";
- Depthshaker Titan: "Each artifact creature you control has melee,
  trample, and haste.";
- Skyhunter Strike Force: "Lieutenant — As long as you control your
  commander, other creatures you control have melee.";
- Marchesa, the Black Rose: "Other creatures you control have dethrone.";
- Spider-Punk: "Other Spiders you control have riot.";
- Behind the Scenes: "Creatures you control have skulk."

**Reads.** A granted melee, dethrone or afflict triggers for the creature
that has it, as a printed one does. Each grant of melee or dethrone is its
own instance. Melee counts the opponents attacked this combat. Dethrone
triggers only on an attack at the player with the most life or tied for it,
checked as it triggers and again as it resolves. Afflict triggers as the
creature becomes blocked, and the defending player loses that much life.
Skulk keeps creatures with greater power from blocking. "Each artifact
creature you control has" is the same grant as "Artifact creatures you
control have". Skyhunter Strike Force's melee applies only while its
controller controls their commander. A Spider entering under the controller
of Spider-Punk gets riot, so its controller chooses a +1/+1 counter or
haste.

**Validation.** 16 focused tests, most at three engine seats:
- each grant line served;
- Adriana's melee taking an attacking Grizzly Bears to 3/3, and Depthshaker
  Titan giving an Ornithopter melee, trample and haste but not a Bear;
- Marchesa's dethrone counter at the player with the most life, and none at
  a player with less;
- afflict 3 from Cyberman Patrol on a blocked Ornithopter and from Lost
  Monarch on a blocked Walking Corpse, and none for a Bear;
- Behind the Scenes' skulk refusing a Hill Giant's block and allowing a
  Llanowar Elves', and Skyhunter Strike Force's melee only with the
  commander on the battlefield;
- Spider-Punk's riot on an entering Giant Spider, and not on a Bear.

The browser drive `scripts/drive-keywords-354-358.mjs` adds two flows:
- the human's Grizzly Bears, with melee from Adriana, connects with the AI
  for 3;
- the human casts Giant Spider with Spider-Punk on the battlefield and takes
  riot's +1/+1 counter.

The full suite passes 16,007 tests plus one expected failure across 914 files.
A fresh four-seat Practice game finishes in 96 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,799 to 2,800 executable
buckets and from 5,523 to 5,524 served rows (Cyberman Patrol); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,335 to 4,336 executable buckets and from 8,737 to 8,745 served rows.

Not yet served: Cayth, Famed Mechanist's fabricate for each nontoken
creature, and K-9, Mark I's ward while it is untapped.

This is the fourth cluster toward 0.75.0. Arbitrary valid Commander deck
support remains in progress.
