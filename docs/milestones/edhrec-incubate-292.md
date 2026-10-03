# EDHREC cluster 292 — incubate

Incubate (CR 701.53: "create an Incubator token with N +1/+1 counters on it
and "{2}: Transform this token." It transforms into a 0/0 Phyrexian artifact
creature.") was unread:
- Chrome Host Seedshark: "Whenever you cast a noncreature spell, incubate X,
  where X is that spell's mana value.";
- Sunfall: "Exile all creatures. Incubate X, where X is the number of
  creatures exiled this way.";
- Brimaz, Blight of Oreskos: "Whenever you cast a Phyrexian creature or
  artifact creature spell, incubate X, where X is that spell's mana value.";
- Converter Beast (incubate 5), Norn's Inquisitor and Sculpted Perfection
  (incubate 2 as they enter), Essence of Orthodoxy (as it or another
  Phyrexian enters), Injector Crocodile and Infected Defector (incubate 3 as
  they die), Bloated Processor ("When this creature dies, incubate X, where
  X is its power.") and Merciless Repurposing ("Exile target creature.
  Incubate 3.").

**The Incubator.** A transforming token (CR 111.10j): its front is an
Incubator artifact with "{2}: Transform this token.", its back a 0/0
Phyrexian artifact creature. It enters with its counters, so the Phyrexian
it becomes is as big as the number incubated. "Transform this token" is the
token's own ability. A count read after the instruction before it — Sunfall's
"the number of creatures exiled this way" — sizes the counters.

**Validation.** 10 focused tests:
- the reads and their counts;
- at three engine seats: Converter Beast's Incubator with five counters, not
  a creature, transforming for {2} into a 5/5 Phyrexian artifact creature;
- at three engine seats: Chrome Host Seedshark's three for a Divination,
  Sunfall's three for three creatures exiled across the table, and Merciless
  Repurposing's exile and three;
- at three engine seats: Injector Crocodile's three as it dies, and Bloated
  Processor's its power.

The browser drive `scripts/drive-keywords-289-293.mjs` adds one flow: the
human casts Converter Beast and transforms its Incubator into a 5/5
Phyrexian.

The full suite passes 14,719 tests plus one expected failure across
849 files. A fresh four-seat Practice game finishes in 83
seconds with zero stalls or validator refusals.

Coverage has no regressions. These cards rank past 3,000, so the fixed top
1,000, the top 3,000, the presets and the supplied corpus are unchanged; the
top 5,000 goes from 4,084 to 4,086 executable buckets and from 8,255 to
8,257 served rows (Chrome Host Seedshark and Sunfall). The other incubate
cards above rank past 5,000.

Not yet served: Sunder the Gateway's "then transform an Incubator token you
control", Assimilate Essence's incubate after a paid tax, Norn's
Inquisitor's "Whenever a permanent you control transforms into a
Phyrexian", and Elesh Norn's chapter I.

This is the fourth cluster toward 0.62.0. Arbitrary valid Commander deck
support remains in progress.
