# EDHREC cluster 466 — Exalted granted

Exalted given to other permanents:
- Sublime Archangel: "Exalted. Other creatures you control have exalted.";
- Rammas Echor, Ancient Shield: "At the beginning of combat on your turn,
  creatures you control with defender gain exalted until end of turn.".

**Triggers.** Exalted is now a keyword a static or an effect may grant.
Each granted instance triggers when a creature its controller controls
attacks alone, and gives that creature +1/+1 until end of turn
(`engine/grantedKeywordTriggers.js`, beside granted prowess and melee). A
grant until end of turn counts once per grant, unless a later loss of all
abilities took it away.

**Fixed.** Reminder text is no longer read as an attack trigger. Rammas
Echor's "(Whenever a creature you control attacks alone, …)" put a trigger
of its own on the stack for each lone attacker.

**Validation.** 9 focused tests at three engine seats:
- with Sublime Archangel, a lone Grizzly Bears getting +3/+3 from the
  Angel's exalted, its own and a Hill Giant's, and two attackers getting
  none;
- an opponent's Sublime Archangel giving nothing;
- Rammas Echor's trigger on its controller's turn only, the Wall of Omens'
  exalted pumping a lone attacker, and gone the next turn.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: with the human's Sublime Archangel and
Hill Giant, their Grizzly Bears attacks alone and gets +3/+3.

The full suite passes 17,328 tests plus one expected failure across 1,023
files. A fresh four-seat Practice game finishes in 215 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,171 to 9,172
served rows; its 4,539 executable buckets are unchanged.

This is the eighth of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
