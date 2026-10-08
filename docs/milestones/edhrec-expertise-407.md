# EDHREC cluster 407 — The Expertise cycle

What comes before an Expertise's free spell:
- Sram's Expertise: "Create three 1/1 colorless Servo artifact creature
  tokens. You may cast a spell with mana value 3 or less from your hand
  without paying its mana cost.";
- Kari Zev's Expertise: "Gain control of target creature or Vehicle until
  end of turn. Untap it. It gains haste until end of turn. You may cast a
  spell with mana value 2 or less from your hand without paying its mana
  cost.";
- Baral's Expertise: "Return up to three target artifacts and/or creatures to
  their owners' hands. You may cast a spell with mana value 4 or less from
  your hand without paying its mana cost.".

**Reads.** The hand-cast window that followed a draw (Rishkar's Expertise)
now follows tokens made, a target stolen, untapped and hasted, or up to
three targets bounced. The targets are chosen as the spell is cast and
checked again as it resolves: a lone target that has become illegal stops
the spell (no free spell either), and of several, those still legal go to
their owners' hands before the window opens.

**Validation.** 9 focused tests at three engine seats:
- Sram's Expertise making three Servos and then casting Grizzly Bears free;
- Kari Zev's Expertise taking an opponent's tapped Serra Angel untapped, then
  casting Grizzly Bears free;
- Baral's Expertise returning an opponent's Grizzly Bears and Hill Giant,
  then casting its controller's Hill Giant free.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's Kari Zev's Expertise steals AI's Serra Angel untapped and
  casts Grizzly Bears free, the only card of mana value 2 or less offered;
- the human's Baral's Expertise returns AI's Grizzly Bears and Hill Giant and
  casts their own Hill Giant free.

The full suite passes 16,952 tests plus one expected failure across 964 files.
A fresh four-seat Practice game finishes in 103 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,488 to 4,489
executable buckets and from 9,068 to 9,070 served rows.

Not yet served: the activated and loyalty forms of several targets (Tamiyo,
Field Researcher's −2, Chandra, Hope's Beacon's −X), and Marang River
Regent's two other targets.

This is the ninth of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
