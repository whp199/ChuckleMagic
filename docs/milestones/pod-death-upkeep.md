# False token-death triggers and mandatory upkeep sacrifice

A fresh game exposed three phantom Ogre Slumlord triggers on token deaths.
The legacy observer now honors the printed nontoken restriction before creating
a stack object. Slumlord still observes other nontoken creatures in a simultaneous
wipe, including when it dies with them, and its Rats receive deathtouch.

Eldrazi Monument requires sacrificing a creature when one is available. Its
controller cannot choose to sacrifice the Monument instead. The requirement
remains after the Monument leaves, and a returned or newly controlled Monument
is not the original source to sacrifice. Human choices survive capture and
reject empty answers. Gitrog’s optional sacrifice remains optional.

Validation: 14 targeted tests, four browser scenarios and the existing Gitrog
regressions pass. The full suite passes 9,810 tests plus one expected failure
across 525 files; the subsequent capture-range fix passes targeted tests and
browser capture/resume. Lint/build pass with standing warnings. A new fresh-pod
run exposed a combat declaration scheduling issue, tracked in combat-priority;
do not label that run clean.

The Slumlord wording is also recorded in the official
[Commander Masters release notes](https://media.wizards.com/2023/downloads/CMM_Release_Notes/EN_MTGCMM_ReleaseNotes_20230616.pdf).

After the combat scheduler fix, the fresh four-seat pod completed in 126 seconds
with zero stalls or validator refusals. Its full 2,122-line log contains no
unresolved-effect fallbacks, and the game/chat audit passed.
