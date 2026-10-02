# EDHREC cluster 241 — control Auras

Forty-two Commander-legal cards are Auras whose controller controls the
permanent they enchant: "You control enchanted creature" (Control Magic,
Mind Control, Treachery, Persuasion, Enslave, Spirit Away), "… enchanted
permanent" (Confiscate, In Bolas's Clutches, Volition Reins), "… enchanted
artifact / land / enchantment / Equipment / artifact creature" (Steal
Artifact, Annex, Steal Enchantment, Carry Away, Domineer). None of them
took anything before this cluster: the line compiled as unread text, and in
Practice Mode the Aura sat on the creature while its owner kept it.

- **The static applies.** Control here is the battlefield a permanent sits
  on, so the static is a state-based sweep beside the other control checks.
  A permanent enchanted by a control Aura moves to the Aura controller's
  battlefield. It is linked to the Aura and gets summoning sickness, as any
  change of control does. The log says who took what with which Aura.
- **It ends as printed.** The permanent goes home when the Aura:
  - leaves the battlefield;
  - changes sides (and the Aura's new controller then takes it);
  - stops enchanting it (an Aura moved to another permanent takes the new
    one and returns the old one).
- **Two control Auras on one permanent:** the later one wins. When it
  leaves, the older one takes the permanent back.
- **Another effect already running** on the permanent, such as a turn's
  theft or another linked control effect, is left to run its course. The
  Aura takes over once it ends.
- **A bestowed Hypnotic Siren** steals its creature. Cast as a creature, it
  takes nothing.
- **The practice AI** treats a control Aura as one for an opponent's best
  permanent, as it does "gain control" Auras.

Riders that already compiled keep working beside the control line:
Treachery untaps five lands, Abduction untaps the creature, Kitnap's gift
form applies, and the pump and keyword statics apply (Spirit Away,
Yavimaya's Embrace).

**Validation.** 11 focused tests:
- the compiled control static;
- Control Magic at each of the four seats, and the return when the Aura is
  destroyed;
- Confiscate on an artifact, Annex on a land, Steal Artifact;
- two Auras (the later wins, the older takes it back);
- stealing the Aura itself;
- an Aura moved to another creature;
- a running theft left alone and taken over when it ends;
- Treachery's untap, and the bestowed and cast Hypnotic Siren;
- the practice AI's target.

The browser drive casts Control Magic from the hand on the AI's Serra
Angel. The Angel moves to the player's battlefield, enchanted and summoning
sick. The full suite passes
14,055 tests plus one expected failure across 798 files. A fresh four-seat
Practice game finishes in 116 seconds with zero stalls or validator
refusals.

Coverage has no regressions. The control Auras rank below the audited top
3,000 (Control Magic is about 7,000th), so those numbers do not move.
Measured on the 42 cards, 40 execute (15 before) and 102 of their 121
ability rows are served (61 before).

Not yet served, each a rider beside the control line:
- In Bolas's Clutches making its permanent legendary;
- Enslave's upkeep damage to the owner;
- Abduction's return when its creature dies;
- Tractor Beam's tap and its "doesn't untap";
- Illusory Gains' trigger that moves it;
- Volition Reins' conditional untap and Carry Away's unattach;
- Domestication's and Mark of the Oni's end-step sacrifice, and Binding
  Grasp's, Vapor Snare's and Krovikan Whispers' upkeep costs;
- Soul Ransom's opponent activation, and the "can't choose an untapped
  permanent" casting restriction (Dream Leash, Enthralling Hold);
- Coerced to Kill's base power and toughness;
- Dominating Licid becoming an Aura, and Mishra's Domination, which has no
  control line.

This is the third cluster toward 0.52.0. Arbitrary valid Commander deck
support remains in progress.
