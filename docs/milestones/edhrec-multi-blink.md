# EDHREC cluster 62 — the multi-target blink and the mass phase-out

Ghostly Flicker, Eerie Interlude and Clever Concealment play whole, and with
them Displace, Brago's combat-damage trigger and Guardian of Faith's entry.
"Exile two target artifacts, creatures, and/or lands you control, then
return those cards to the battlefield under your control", "up to two …
under their owner's control", "any number of target nonland permanents you
control, then return …", "Exile any number of target creatures you control.
Return those cards to the battlefield under their owner's control at the
beginning of the next end step" and "Any number of target nonland
permanents you control phase out" compile to the fixed-target atom the
Curse of the Swine session opened (`src/engine/abilities.js`): the count
words ("two", "up to two", "any number of" — which may be zero, CR 601.2c),
the type list from a closed vocabulary that now includes "nonland
permanent" and "permanent", "you control" as an own-side spec, and "other"
as the source's exclusion. A type word outside the list refuses the
sentence. Every surface reads the one spec: the human's click session and
its count, the validator's selection check, the LLM validator, the practice
seat's aim on a trigger (its own permanents, which the spec marks
beneficial), and the rung.

The rung (`src/engine/resolution.js`) re-checks each announced target at
resolution — a target that left is skipped, and with every target gone the
spell fizzles — then: the blink exiles every target and returns every one
(under the caster for Ghostly Flicker, under its owner for Displace and
Brago, so a stolen creature goes home), each a new object whose entry
trigger fires again, an attacker no longer attacking (CR 400.7 — the
declared defender is scrubbed on entry now, beside the attack flag); the
end-step form exiles them and records one delayed return per card, keyed
to the object in exile, that the next end step's delayed trigger returns
under its owner's control (a card that left exile in between is a new
object the record no longer names); the phase-out phases them out
together. The records ride the same list dash, unearth and the put riders
use, and survive a save, a capture and the seat transposition. Rules
reference: [official Comprehensive Rules](https://magic.wizards.com/en/rules).

Fifteen focused tests cover the compile of every form and its refusals,
the candidate lists and selection counts (exactly two for Ghostly Flicker,
only creatures for Displace, no lands for Clever Concealment), the blink
from every seat with the entry trigger and the land untapped, the stolen
creature under each wording, the skipped and the fizzled target, Eerie
Interlude's exile, records, end-step return and entry trigger, the card
that left exile, the capture and the authored save, Clever Concealment's
phase-out, Brago's trigger with the practice seat's picks, and Guardian of
Faith's entry for the practice seat and as the human's question. A browser
drive (`scripts/drive-multi-blink.mjs`, `scenarios/multi-blink.json`) plays
the human's three casts through the real table: two targets in the
fixed-target session, the delayed return at the end step, and the
phase-out through convoke's payment picker.
