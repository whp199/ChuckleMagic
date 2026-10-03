# EDHREC cluster 296 — reflexive triggers after a payment or an instruction

Cluster 294 served "When you do" after a sacrifice or a discard. These were
the reflexive abilities (CR 603.12) after a payment or an instruction, and
were dead:
- Electro, Assaulting Battery: "When Electro leaves the battlefield, you may
  pay {X}. When you do, he deals X damage to target player.";
- Leyline Tyrant: "When this creature dies, you may pay any amount of {R}.
  When you do, it deals that much damage to any target.";
- Guide of Souls: "Whenever you attack, you may pay {E}{E}{E}. When you do,
  put two +1/+1 counters and a flying counter on target attacking creature.
  It becomes an Angel in addition to its other types.";
- Generous Plunderer: "At the beginning of your upkeep, you may create a
  Treasure token. When you do, target opponent creates a tapped Treasure
  token.";
- The Balrog of Moria: "When The Balrog of Moria dies, you may exile it.
  When you do, for each opponent, exile up to one target creature that
  player controls.";
- Ajani, Nacatl Avenger: "0: Create a 2/1 white Cat Warrior creature token.
  When you do, if you control a red permanent other than Ajani, he deals
  damage equal to the number of creatures you control to any target.";
- Earthbender Ascension: "Landfall — … put a quest counter on this
  enchantment. When you do, if it has four or more quest counters on it, put
  a +1/+1 counter on target creature you control. It gains trample until end
  of turn."

**Payments its payer sizes.** "You may pay {X}" and "any amount of {R}" ask
the human how much, from the most their mana covers down to one, or Decline;
"you may pay {E}{E}{E}" asks whether. An engine seat pays the most it can
when the payoff would find something to aim at. The reflexive ability's X
and "that much" are the amount paid.

**Instructions.** A may's payoff triggers once its instruction did
something: the Treasure created, the Balrog exiled from its graveyard ("it"
of a dies trigger is its card there). After a mandatory instruction (Ajani's
token, the Ascension's quest counter) the payoff always triggers. "When you
do, if …" is an intervening "if" (CR 603.4), checked as it triggers, after
the instruction, and again as it resolves.

Reads that came with them: "two +1/+1 counters and a flying counter on target
attacking creature" is one target; "It becomes an Angel in addition to its
other types" changes that target; "it deals that much damage to any target";
"if you control a red permanent other than Ajani"; "if it has four or more
quest counters on it"; and "target opponent creates a tapped Treasure token"
inside a reflexive ability.

**Validation.** 24 focused tests:
- the reads;
- at three engine seats: Electro paying {X} = 3 for 3 damage to an
  opponent; Leyline Tyrant's floating {R}{R} for 2; Guide of Souls' three
  energy for the counters and the Angel, and no payment with two;
- at three engine seats: Generous Plunderer's two Treasures; the Balrog
  exiled with each opponent's Hill Giant; Ajani's Cat Warrior, with damage
  only beside a red permanent; Earthbender Ascension's fourth quest counter,
  and nothing at its second;
- the human asked Electro's X, paying 2, and choosing the player; declining
  Guide of Souls' energy, which triggers nothing.

The browser drive `scripts/drive-keywords-294-298.mjs` adds two flows:
- the human's Lightning Bolt kills their own Electro; they pay {X} = 3 and
  choose AI2, which takes 3;
- the human attacks with Guide of Souls out and pays three energy: two +1/+1
  counters and a flying counter on the Grizzly Bears, now an Angel.

The full suite passes 14,797 tests plus one expected failure across
853 files. A fresh four-seat Practice game finishes in 70
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,736 to 2,739 executable
buckets and from 5,392 to 5,398 served rows (Electro, Assaulting Battery,
Guide of Souls, Generous Plunderer, Earthbender Ascension, Leyline Tyrant and
Qarsi Revenant); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,093 to 4,097 executable buckets and from
8,273 to 8,281 served rows across those, The Balrog of Moria and Kheru
Goldkeeper (counters of several kinds on one target).

Ajani, Nacatl Avenger's 0 works once the face is out, but the coverage
report cannot reach that face yet: the front face's "Whenever one or more
other Cats you control die, you may exile Ajani, then return him …
transformed" is unread.

Not yet served: Caesar, Legion's Emperor's reflexive modes, Swashbuckler
Extraordinaire's "one or more Treasures", Rose Room Treasurer's counted
resolutions, and the d20 reflexive abilities (Ancient Bronze and Brass
Dragons).

This is the third cluster toward 0.63.0. Arbitrary valid Commander deck
support remains in progress.
