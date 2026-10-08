# EDHREC cluster 408 — Triggers with several targets

What a trigger aimed at up to two targets does:
- Reveillark: "When this creature leaves the battlefield, return up to two
  target creature cards with power 2 or less from your graveyard to the
  battlefield.";
- Smile at Death: "At the beginning of your upkeep, return up to two target
  creature cards with power 2 or less from your graveyard to the
  battlefield. Put a +1/+1 counter on each of those creatures.";
- Marang River Regent: "When this creature enters, return up to two other
  target nonland permanents to their owners' hands.".

**Reads.** The graveyard target session that served each opponent's
graveyard (Sepulchral Primordial) now serves the controller's own: the
targets are announced with the trigger, each followed as that card in that
graveyard, and each still of the printed power when it returns, with a
+1/+1 counter where the card says so. A trigger's bounce of several targets
can say "other", never its own source. An engine seat returns its own best
cards and bounces the opposition's.

**Validation.** 9 focused tests at three engine seats:
- Reveillark's death returning Grizzly Bears and Ornithopter but not Hill
  Giant;
- Smile at Death returning both with a +1/+1 counter each, and never a card
  from another player's graveyard;
- Marang River Regent returning an opponent's Serra Angel and Hill Giant,
  leaving their Island and itself.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human Bolts their Reveillark and returns their Grizzly Bears and
  Ornithopter, the Hill Giant not offered;
- the human's Marang River Regent returns AI's Serra Angel and Hill Giant to
  AI's hand.

The full suite passes 16,961 tests plus one expected failure across 965 files.
A fresh four-seat Practice game finishes in 142 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,489 to 4,492
executable buckets and from 9,070 to 9,073 served rows.

Not yet served: Unlicensed Hearse's two cards from a single graveyard and its
size, Angel of Serenity's three targets from the battlefield and graveyards,
and Pit of Offerings' mana of the exiled cards' colours.

This is the last of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
