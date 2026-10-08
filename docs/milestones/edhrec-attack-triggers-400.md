# EDHREC cluster 400 — Attack triggers

What five attack triggers do:
- Drakuseth, Maw of Flames: "Whenever Drakuseth attacks, it deals 4 damage
  to any target and 3 damage to each of up to two other targets.";
- Phelia, Exuberant Shepherd: "Whenever Phelia attacks, exile up to one other
  target nonland permanent. At the beginning of the next end step, return
  that card to the battlefield under its owner's control. If it entered
  under your control, put a +1/+1 counter on Phelia.";
- Hazel's Brewmaster: "Whenever this creature enters or attacks, exile up to
  one target card from a graveyard and create a Food token.";
- Star Athlete: "Whenever this creature attacks, choose up to one target
  nonland permanent. Its controller may sacrifice it. If they don't, this
  creature deals 5 damage to that player.";
- Kroxa, Titan of Death's Hunger: "Whenever Kroxa enters or attacks, each
  opponent discards a card, then each opponent who didn't discard a nonland
  card this way loses 3 life.".

**Reads.** Damage to "any target and … each of up to two other targets" is
the fixed-target session with an amount for each target in the order chosen:
players as well as permanents, and an engine seat aims the optional ones only
at the opposition. A player chosen by an engine seat now survives the
identity check its targets get at resolution. A delayed return can carry a
counter for its source, put when the card comes back under the ability's
controller. The punisher can face a target permanent's controller with that
permanent as its one option. A graveyard exile of "up to one" target makes
its tokens even when no card is chosen. Kroxa's discard is each opponent's
own choice: an engine seat keeps its spells unless it has life to spare and
four lands out, and a human's loss waits on the card they pick.

**Validation.** 30 focused tests at three engine seats:
- Drakuseth killing a Serra Angel, Hill Giant and Grizzly Bears, and aiming
  its other two targets at opponents rather than its controller's creature;
- Phelia's exile returning an opponent's Serra Angel under its owner with no
  counter, and its controller's Hill Giant with the counter;
- Hazel's Brewmaster exiling a Lightning Bolt from a graveyard, and making
  its Food with every graveyard empty;
- Star Athlete's target controller taking the 5 damage at 40 life and
  sacrificing the Serra Angel at 12, and a human being asked;
- Kroxa: a spell discarded at no cost, a lone land and an empty hand costing
  3 life each, a seat with lands to spare giving one, and a human's loss
  waiting on their discard.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's attacking Drakuseth dealing 4 damage to the Serra Angel they
  choose first and 3 to each of AI2 and AI3;
- an engine seat's attacking Kroxa: the human discards an Island and loses
  3 life, and AI2 and AI3, empty-handed, lose 3 each.

The full suite passes 16,856 tests plus one expected failure across 957 files.
A fresh four-seat Practice game finishes in 125 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,814 to 2,817 executable
buckets and from 5,560 to 5,563 served rows (Drakuseth, Maw of Flames, Phelia,
Exuberant Shepherd and Hazel's Brewmaster); the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,472 to 4,476
executable buckets and from 9,037 to 9,042 served rows.

Not yet served: Hazel's Brewmaster's Foods with the exiled creature cards'
activated abilities; Hakbal of the Surging Soul's "If you don't, draw a
card", and Bonny Pall, Clearcutter's land from a hand or graveyard.

This is the second of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
