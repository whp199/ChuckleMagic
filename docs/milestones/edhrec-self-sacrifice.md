# EDHREC cluster 83 — self-sacrifice triggers

Self-sacrifice instructions now recognize all permanent card types, including
Underworld Breach's "sacrifice this enchantment". They go onto the stack and
allow responses. Resolution sacrifices only the original object, still
controlled by the ability's controller and not phased out. A source that
left and returned cannot be sacrificed by an older trigger.

Eight focused cases cover every seat, another player's end step, countering
the trigger, blink/phasing/control changes, ability loss, copies and exact
capture. The browser scenario advances to the end step, verifies the
response window, captures/restores it and sacrifices the original source.

The fixed audit reaches 948 executable buckets and 1,720/1,833 served rows;
88 cards still have gaps. The full suite passes 11,075 tests plus one
expected failure across 597 files. Twenty-two browser scenarios pass;
lint and production build pass with existing warnings.

This checkpoint serves Breach's sacrifice, not its escape grant. Grant
support follows in a separate cluster.

Harnesses: `scripts/drive-self-sacrifice.mjs` and
`src/engine/__tests__/edhrec-self-sacrifice.test.js`.
